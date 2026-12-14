import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import type { CardRowRemote, RemoteEvent } from '@/src/hooks/use-board-realtime';
import { buildRows, type BoardCard, type BoardList } from '@/src/lib/board-rows';
import { UNIQUE_VIOLATION, comparePositions, keyAtEnd, keyForPlacement } from '@/src/lib/positions';
import { supabase } from '@/src/lib/supabase';

const CARD_COLUMNS = 'id, list_id, title, position, description, due_date, completed_at, priority, updated_at';
const NOTICE_MS = 4000;

const CREATE_ERROR = 'Die Karte konnte nicht angelegt werden.';
const MOVE_ERROR = 'Verschieben fehlgeschlagen.';

export type BoardStatus = 'loading' | 'ready' | 'missing' | 'error';

type LoadResult =
  | { kind: 'ok'; title: string; lists: BoardList[]; cards: BoardCard[] }
  | { kind: 'missing' }
  | { kind: 'error' };

/** Board, Lists und Cards in drei parallelen Abfragen, sortiert wie im Web. Wirft nie. */
async function fetchBoard(boardId: string): Promise<LoadResult> {
  try {
    const [board, lists, cards] = await Promise.all([
      supabase.from('boards').select('title').eq('id', boardId).maybeSingle(),
      supabase
        .from('lists')
        .select('id, title, position')
        .eq('board_id', boardId)
        .order('position', { ascending: true })
        .order('created_at', { ascending: true })
        .order('id', { ascending: true }),
      supabase
        .from('cards')
        .select(CARD_COLUMNS)
        .eq('board_id', boardId)
        .order('position', { ascending: true })
        .order('created_at', { ascending: true })
        .order('id', { ascending: true }),
    ]);
    if (board.error || lists.error || cards.error) return { kind: 'error' };
    if (!board.data) return { kind: 'missing' };
    return {
      kind: 'ok',
      title: board.data.title,
      lists: [...lists.data].sort(comparePositions),
      cards: cards.data,
    };
  } catch {
    return { kind: 'error' };
  }
}

/** Cards einer List aus der Map, byteweise sortiert (stabile Sortierung behält die DB-Tie-Breaker). */
function sortedCardsOf(cards: Map<string, BoardCard>, listId: string, excludeId?: string): BoardCard[] {
  const result: BoardCard[] = [];
  for (const card of cards.values()) {
    if (card.list_id === listId && card.id !== excludeId) result.push(card);
  }
  return result.sort(comparePositions);
}

let tempCounter = 0;

function toBoardCard(row: CardRowRemote, clientKey?: string): BoardCard {
  const { id, list_id, title, position, description, due_date, completed_at, priority, updated_at } = row;
  return { id, list_id, title, position, description, due_date, completed_at, priority, updated_at, clientKey };
}

/**
 * Board-Screen-State: Lists, Cards (normalisiert als Map), flache Rows für die ReorderableList.
 * Quick-Add und Verschieben laufen optimistisch; Cards mit laufender Mutation stehen im Pending-Set
 * (Spec 06 puffert dafür Realtime-Events) und werden beim Nachladen nicht überschrieben.
 */
export function useBoard(boardId: string) {
  const [status, setStatus] = useState<BoardStatus>('loading');
  const [title, setTitle] = useState('');
  const [lists, setLists] = useState<BoardList[]>([]);
  const [cards, setCards] = useState<Map<string, BoardCard>>(() => new Map());
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [notice, setNotice] = useState('');
  const [rowsToken, setRowsToken] = useState(0);

  const cardsRef = useRef(cards);
  const pendingRef = useRef(new Set<string>());
  /** Realtime-Events für Cards mit laufender Mutation, angewendet nach deren Abschluss (kein Zurückspringen). */
  const bufferedRef = useRef(new Map<string, CardRowRemote>());
  const loadedRef = useRef(false);
  const requestIdRef = useRef(0);
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  /** Einzige Stelle, die Cards ändert: hält den Ref für asynchrone Pfade aktuell. */
  const updateCards = useCallback((change: (draft: Map<string, BoardCard>) => void) => {
    const next = new Map(cardsRef.current);
    change(next);
    cardsRef.current = next;
    setCards(next);
  }, []);

  const showNotice = useCallback((message: string) => {
    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    setNotice(message);
    noticeTimerRef.current = setTimeout(() => setNotice(''), NOTICE_MS);
  }, []);

  useEffect(
    () => () => {
      if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    },
    [],
  );

  const applyResult = useCallback(
    (requestId: number, result: LoadResult, isReload: boolean) => {
      if (requestId !== requestIdRef.current) return;
      setIsRefreshing(false);
      if (result.kind !== 'ok') {
        // Beim Nachladen bleibt der bekannte Stand stehen, nur die Meldung kommt.
        // Erst nach dem ersten erfolgreichen Laden: ein Realtime-Refetch kann das Erstladen überholen.
        if (isReload && loadedRef.current && result.kind === 'error') showNotice('Board konnte nicht aktualisiert werden.');
        else setStatus(result.kind);
        return;
      }
      setTitle(result.title);
      setLists(result.lists);
      updateCards((draft) => {
        const local = new Map(draft);
        draft.clear();
        // clientKey behalten, sonst würde eine per Quick-Add angelegte Zeile neu aufgebaut.
        for (const card of result.cards) draft.set(card.id, { ...card, clientKey: local.get(card.id)?.clientKey });
        // Laufende Mutationen (Temp-Cards, Drags) nicht vom Server-Stand überschreiben lassen.
        for (const id of pendingRef.current) {
          const card = local.get(id);
          if (card) draft.set(id, card);
        }
      });
      loadedRef.current = true;
      setStatus('ready');
    },
    [showNotice, updateCards],
  );

  const load = useCallback(
    async (mode: 'initial' | 'refresh' | 'silent') => {
      const requestId = ++requestIdRef.current;
      if (mode === 'initial') setStatus('loading');
      if (mode === 'refresh') setIsRefreshing(true);
      applyResult(requestId, await fetchBoard(boardId), mode !== 'initial');
    },
    [applyResult, boardId],
  );

  // Erstes Laden beim Mount (nicht über das Fokus-Event, das auf Android verspätet kommt).
  useEffect(() => {
    const requestId = ++requestIdRef.current;
    void fetchBoard(boardId).then((result) => applyResult(requestId, result, false));
  }, [applyResult, boardId]);

  // Rückkehr aus dem Card-Detail: still nachladen. Der erste Fokus ist durch den Mount abgedeckt.
  const isFirstFocusRef = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (isFirstFocusRef.current) {
        isFirstFocusRef.current = false;
        return;
      }
      void load('silent');
    }, [load]),
  );

  const rows = useMemo(() => {
    void rowsToken; // neue Array-Identität erzwingen, damit die Liste nach einem verworfenen Drop zurückschnappt
    return buildRows(lists, (listId) => sortedCardsOf(cards, listId));
  }, [lists, cards, rowsToken]);

  /** Nach einem verworfenen Drop die Rows neu ausgeben, ohne den State zu ändern. */
  const resetRows = useCallback(() => setRowsToken((value) => value + 1), []);

  /**
   * Realtime-Events übernehmen (Spec 06). Cards: Upsert nur, wenn neuer oder gleich alt (`updated_at`);
   * während einer eigenen Mutation gepuffert. DELETE nur für lokal bekannte IDs; eine gelöschte List nimmt
   * ihre Cards mit. Ohne tatsächliche Änderung kein Render (z. B. DELETEs aus anderen Boards).
   */
  const applyRemote = useCallback(
    (events: RemoteEvent[]) => {
      const next = new Map(cardsRef.current);
      let cardsChanged = false;
      const listUpserts = new Map<string, BoardList>();
      const listDeletes = new Set<string>();

      for (const event of events) {
        if (event.table === 'cards' && event.type === 'upsert') {
          const row = event.row;
          if (row.board_id !== boardId) {
            cardsChanged = next.delete(row.id) || cardsChanged;
            continue;
          }
          if (pendingRef.current.has(row.id)) {
            bufferedRef.current.set(row.id, row);
            continue;
          }
          const local = next.get(row.id);
          if (!local) {
            // Echo eines eigenen Quick-Adds, dessen Antwort noch aussteht: die Temp-Card wird gleich ersetzt.
            const isOwnEcho = [...next.values()].some(
              (card) => card.id.startsWith('temp-') && card.list_id === row.list_id && card.position === row.position,
            );
            if (isOwnEcho) continue;
          }
          if (!local || row.updated_at >= local.updated_at) {
            next.set(row.id, toBoardCard(row, local?.clientKey));
            cardsChanged = true;
          }
        } else if (event.table === 'cards' && event.type === 'delete') {
          cardsChanged = next.delete(event.id) || cardsChanged;
        } else if (event.table === 'lists' && event.type === 'upsert') {
          if (event.row.board_id !== boardId) continue;
          listUpserts.set(event.row.id, { id: event.row.id, title: event.row.title, position: event.row.position });
        } else if (event.table === 'lists' && event.type === 'delete') {
          listDeletes.add(event.id);
        }
      }

      if (listDeletes.size > 0) {
        for (const card of next.values()) {
          if (listDeletes.has(card.list_id)) {
            next.delete(card.id);
            cardsChanged = true;
          }
        }
      }

      if (cardsChanged) {
        cardsRef.current = next;
        setCards(next);
      }
      if (listUpserts.size > 0 || listDeletes.size > 0) {
        setLists((current) => {
          const known = current.some((list) => listDeletes.has(list.id)) || listUpserts.size > 0;
          if (!known) return current;
          const merged = new Map(current.filter((list) => !listDeletes.has(list.id)).map((list) => [list.id, list]));
          for (const [id, list] of listUpserts) merged.set(id, list);
          return [...merged.values()].sort(comparePositions);
        });
      }
    },
    [boardId],
  );

  /** Mutation fertig: aus dem Pending-Set nehmen und ein zwischenzeitlich gepuffertes Event anwenden. */
  const settle = useCallback(
    (cardId: string) => {
      pendingRef.current.delete(cardId);
      const buffered = bufferedRef.current.get(cardId);
      if (!buffered) return;
      bufferedRef.current.delete(cardId);
      applyRemote([{ table: 'cards', type: 'upsert', row: buffered }]);
    },
    [applyRemote],
  );

  /** Quick-Add wie `createCard` im Web, optimistisch. `false` bei Fehler, damit der Text erhalten bleibt. */
  const quickAdd = useCallback(
    async (listId: string, rawTitle: string): Promise<boolean> => {
      const cardTitle = rawTitle.trim();
      if (!cardTitle) return false;

      const tempId = `temp-${++tempCounter}`;
      let position: string;
      try {
        position = keyAtEnd(sortedCardsOf(cardsRef.current, listId).at(-1)?.position ?? null);
      } catch {
        showNotice(CREATE_ERROR);
        return false;
      }

      pendingRef.current.add(tempId);
      updateCards((draft) => {
        draft.set(tempId, {
          id: tempId,
          clientKey: tempId,
          list_id: listId,
          title: cardTitle,
          position,
          description: null,
          due_date: null,
          completed_at: null,
          priority: 'none',
          updated_at: '',
        });
      });

      const insert = (at: string) =>
        supabase.from('cards').insert({ list_id: listId, board_id: boardId, title: cardTitle, position: at }).select(CARD_COLUMNS).single();

      try {
        let result = await insert(position);
        if (result.error?.code === UNIQUE_VIOLATION) {
          // Gleichzeitig angelegt (z. B. im Web): frische letzte Position holen, genau einmal erneut versuchen.
          const { data: last, error: lastError } = await supabase
            .from('cards')
            .select('position')
            .eq('list_id', listId)
            .order('position', { ascending: false })
            .limit(1)
            .maybeSingle();
          if (!lastError) {
            position = keyAtEnd(last?.position ?? null);
            result = await insert(position);
          }
        }

        if (result.error || !result.data) throw new Error(result.error?.code ?? 'no data');
        const created = result.data;
        // Temp-Card durch die Server-Row ersetzen; clientKey bleibt, die Zeile springt nicht.
        updateCards((draft) => {
          draft.delete(tempId);
          draft.set(created.id, { ...created, clientKey: tempId });
        });
        return true;
      } catch {
        updateCards((draft) => {
          draft.delete(tempId);
        });
        showNotice(CREATE_ERROR);
        return false;
      } finally {
        settle(tempId);
      }
    },
    [boardId, settle, showNotice, updateCards],
  );

  /**
   * Verschiebt eine Card in `listId` hinter `prevId` bzw. vor `nextId` (Port von `moveCard` im Web):
   * ein Single-Row-Update, bei Positions-Konflikt einmal mit frischen Nachbarn erneut, sonst Rollback.
   */
  const moveCard = useCallback(
    async (cardId: string, listId: string, prevId: string | null, nextId: string | null) => {
      const snapshot = cardsRef.current.get(cardId);
      if (!snapshot || pendingRef.current.has(cardId)) return;

      // Gleiche Nachbarn in derselben List: nichts zu tun.
      if (snapshot.list_id === listId) {
        const current = sortedCardsOf(cardsRef.current, listId);
        const index = current.findIndex((card) => card.id === cardId);
        if ((current[index - 1]?.id ?? null) === prevId && (current[index + 1]?.id ?? null) === nextId) return;
      }

      let position: string;
      try {
        position = keyForPlacement(sortedCardsOf(cardsRef.current, listId, cardId), prevId, nextId);
      } catch {
        showNotice(MOVE_ERROR);
        return;
      }

      pendingRef.current.add(cardId);
      const place = (at: string) =>
        updateCards((draft) => {
          const card = draft.get(cardId);
          if (card) draft.set(cardId, { ...card, list_id: listId, position: at });
        });
      place(position);

      const update = (at: string) =>
        supabase.from('cards').update({ list_id: listId, position: at }).eq('id', cardId).select('id, list_id, position, updated_at').single();

      try {
        let result = await update(position);
        if (result.error?.code === UNIQUE_VIOLATION) {
          // Position inzwischen vergeben: Nachbarn der Ziel-List frisch vom Server, Schlüssel neu, einmal erneut.
          const { data: siblings, error: siblingsError } = await supabase
            .from('cards')
            .select('id, position')
            .eq('list_id', listId)
            .neq('id', cardId)
            .order('position', { ascending: true })
            .order('id', { ascending: true });
          if (!siblingsError) {
            position = keyForPlacement(siblings, prevId, nextId);
            place(position);
            result = await update(position);
          }
        }

        if (result.error || !result.data) throw new Error(result.error?.code ?? 'no data');
        const saved = result.data;
        updateCards((draft) => {
          const card = draft.get(cardId);
          if (card) draft.set(cardId, { ...card, ...saved });
        });
      } catch {
        // Rollback auf den Stand vor dem Drag.
        updateCards((draft) => {
          if (draft.has(cardId)) draft.set(cardId, snapshot);
        });
        showNotice(MOVE_ERROR);
      } finally {
        settle(cardId);
      }
    },
    [settle, showNotice, updateCards],
  );

  /** „Verschieben nach…“: ans Ende der gewählten List. */
  const moveCardToEnd = useCallback(
    (cardId: string, listId: string) => {
      const last = sortedCardsOf(cardsRef.current, listId, cardId).at(-1);
      return moveCard(cardId, listId, last?.id ?? null, null);
    },
    [moveCard],
  );

  /**
   * List löschen wie `deleteList` im Web, optimistisch: List und ihre Cards verschwinden sofort,
   * die DB löscht die Cards per Kaskade mit. Bei Fehler kommt beides zurück.
   */
  const deleteList = useCallback(
    async (listId: string) => {
      const removedList = lists.find((list) => list.id === listId);
      if (!removedList) return;
      const removedCards = sortedCardsOf(cardsRef.current, listId);

      setLists((current) => current.filter((list) => list.id !== listId));
      updateCards((draft) => {
        for (const card of removedCards) draft.delete(card.id);
      });

      try {
        // Keine Row zurück heißt: schon anderswo gelöscht. Das Ziel ist erreicht.
        const { error } = await supabase.from('lists').delete().eq('id', listId).select('id').maybeSingle();
        if (error) throw new Error(error.code);
      } catch {
        setLists((current) =>
          current.some((list) => list.id === listId) ? current : [...current, removedList].sort(comparePositions),
        );
        updateCards((draft) => {
          for (const card of removedCards) if (!draft.has(card.id)) draft.set(card.id, card);
        });
        showNotice('Die Liste konnte nicht gelöscht werden.');
      }
    },
    [lists, showNotice, updateCards],
  );

  /** Für Event-Handler (nicht im Render verwenden): läuft für die Card gerade eine Mutation? */
  const isPending = useCallback((cardId: string) => pendingRef.current.has(cardId), []);

  const refresh = useCallback(() => load('refresh'), [load]);
  /** Stilles Nachladen nach (erneutem) Realtime-SUBSCRIBED. */
  const refetch = useCallback(() => void load('silent'), [load]);
  const retry = useCallback(() => load('initial'), [load]);

  return {
    status,
    title,
    lists,
    rows,
    isRefreshing,
    notice,
    refresh,
    retry,
    quickAdd,
    moveCard,
    moveCardToEnd,
    deleteList,
    resetRows,
    isPending,
    applyRemote,
    refetch,
  };
}
