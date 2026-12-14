import { useCallback, useEffect, useState } from 'react';

import type { Database } from '@/src/lib/database.types';
import { supabase } from '@/src/lib/supabase';

type CardTable = Database['public']['Tables']['cards'];

export type CardDetail = Pick<
  CardTable['Row'],
  'id' | 'board_id' | 'list_id' | 'title' | 'description' | 'due_date' | 'priority' | 'updated_at'
>;

export type CardPatch = Partial<Pick<CardTable['Update'], 'title' | 'description' | 'due_date'>>;

export type CardStatus = 'loading' | 'ready' | 'missing' | 'error';

type LoadResult = { kind: 'ok'; card: CardDetail } | { kind: 'missing' } | { kind: 'error' };

async function fetchCard(cardId: string): Promise<LoadResult> {
  try {
    const { data, error } = await supabase
      .from('cards')
      .select('id, board_id, list_id, title, description, due_date, priority, updated_at')
      .eq('id', cardId)
      .maybeSingle();
    if (error) return { kind: 'error' };
    // Gelöscht oder fremd (RLS liefert dann nichts).
    if (!data) return { kind: 'missing' };
    return { kind: 'ok', card: data };
  } catch {
    return { kind: 'error' };
  }
}

/** Lädt eine Card und speichert Änderungen. `save` liefert `false` bei Fehler und wirft nie. */
export function useCard(cardId: string) {
  const [status, setStatus] = useState<CardStatus>('loading');
  const [card, setCard] = useState<CardDetail | null>(null);

  const applyResult = useCallback((result: LoadResult) => {
    if (result.kind === 'ok') {
      setCard(result.card);
      setStatus('ready');
    } else {
      setStatus(result.kind);
    }
  }, []);

  useEffect(() => {
    let active = true;
    void fetchCard(cardId).then((result) => {
      if (active) applyResult(result);
    });
    return () => {
      active = false;
    };
  }, [applyResult, cardId]);

  const retry = useCallback(async () => {
    setStatus('loading');
    applyResult(await fetchCard(cardId));
  }, [applyResult, cardId]);

  const save = useCallback(
    async (patch: CardPatch): Promise<boolean> => {
      try {
        const { data, error } = await supabase.from('cards').update(patch).eq('id', cardId).select('updated_at').single();
        if (error || !data) return false;
        setCard((current) => (current ? { ...current, ...patch, updated_at: data.updated_at } : current));
        return true;
      } catch {
        return false;
      }
    },
    [cardId],
  );

  /** Löscht die Card. `false` bei Fehler; wirft nie. */
  const remove = useCallback(async (): Promise<boolean> => {
    try {
      const { data, error } = await supabase.from('cards').delete().eq('id', cardId).select('id');
      // RLS: fremde oder schon gelöschte Cards liefern keine Zeile.
      return !error && data.length === 1;
    } catch {
      return false;
    }
  }, [cardId]);

  return { status, card, retry, save, remove };
}
