import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

import { comparePositions } from '@/src/lib/positions';
import { supabase } from '@/src/lib/supabase';

export type BoardSummary = { id: string; title: string; position: string };

const LOAD_ERROR = 'Boards konnten nicht geladen werden.';

/** Lädt die Boards; null bei Fehler. Wirft nie, damit kein Ladezustand hängen bleibt. */
async function fetchBoards(): Promise<BoardSummary[] | null> {
  try {
    // Gleiche Reihenfolge wie das Web (position, created_at, id); die stabile Sortierung behält die Tie-Breaker.
    const { data, error } = await supabase
      .from('boards')
      .select('id, title, position')
      .order('position', { ascending: true })
      .order('created_at', { ascending: true })
      .order('id', { ascending: true });
    return error ? null : [...data].sort(comparePositions);
  } catch {
    return null;
  }
}

/** Boards des angemeldeten Users, sortiert wie im Web. Lädt beim Öffnen und bei jeder Rückkehr auf den Screen. */
export function useBoards() {
  const [boards, setBoards] = useState<BoardSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState('');
  const requestIdRef = useRef(0);

  const applyResult = useCallback((requestId: number, rows: BoardSummary[] | null) => {
    // Nur die jüngste Anfrage darf den State setzen (Fokus und Pull-to-Refresh können sich überholen).
    if (requestId !== requestIdRef.current) return;
    if (rows) {
      setError('');
      setBoards(rows);
    } else {
      setError(LOAD_ERROR);
    }
    setIsLoading(false);
    setIsRefreshing(false);
  }, []);

  const load = useCallback(
    async (mode: 'initial' | 'refresh' | 'silent') => {
      const requestId = ++requestIdRef.current;
      if (mode === 'initial') setIsLoading(true);
      if (mode === 'refresh') setIsRefreshing(true);
      applyResult(requestId, await fetchBoards());
    },
    [applyResult],
  );

  // Erstes Laden beim Mount, unabhängig vom Fokus-Event (das auf Android für den Startscreen erst verspätet kam).
  // isLoading startet bereits mit true; der State wird erst nach der Antwort gesetzt.
  useEffect(() => {
    const requestId = ++requestIdRef.current;
    void fetchBoards().then((rows) => applyResult(requestId, rows));
  }, [applyResult]);

  // Bei Rückkehr auf den Screen (z. B. nach dem Anlegen) still nachladen; der erste Fokus ist durch den Mount abgedeckt.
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

  const refresh = useCallback(() => load('refresh'), [load]);
  const retry = useCallback(() => load('initial'), [load]);

  return { boards, isLoading, isRefreshing, error, refresh, retry };
}
