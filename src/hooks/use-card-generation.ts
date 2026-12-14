import { useCallback, useEffect, useRef, useState } from 'react';

import { authFetch, WebApiConfigError } from '@/src/lib/auth-fetch';
import type { Database } from '@/src/lib/database.types';
import { readNdjson } from '@/src/lib/ndjson';

type CardPriority = Database['public']['Enums']['card_priority'];

/** Vorschlag wie vom Web geliefert (`CardSuggestion`), plus lokaler Schlüssel und Auswahl. */
export type Suggestion = {
  key: string;
  title: string;
  description: string | null;
  priority: CardPriority;
  selected: boolean;
};

export type GenerationStatus = 'idle' | 'streaming' | 'done' | 'error';

const GENERIC_ERROR = 'Das hat nicht geklappt. Bitte versuch es noch einmal.';
const PRIORITIES = new Set<CardPriority>(['none', 'low', 'medium', 'high', 'urgent']);

type StreamEvent =
  | { type: 'card'; card: { title: string; description: string | null; priority: CardPriority } }
  | { type: 'done'; remaining: number; notice: string | null }
  | { type: 'error'; error: string };

/** Ereignis aus dem Stream prüfen; Unbekanntes wird verworfen. */
function toEvent(value: unknown): StreamEvent | null {
  if (!value || typeof value !== 'object' || !('type' in value)) return null;
  const event = value as Record<string, unknown>;
  if (event.type === 'card' && event.card && typeof event.card === 'object') {
    const card = event.card as Record<string, unknown>;
    if (typeof card.title !== 'string') return null;
    return {
      type: 'card',
      card: {
        title: card.title,
        description: typeof card.description === 'string' ? card.description : null,
        priority: PRIORITIES.has(card.priority as CardPriority) ? (card.priority as CardPriority) : 'none',
      },
    };
  }
  if (event.type === 'done') {
    return {
      type: 'done',
      remaining: typeof event.remaining === 'number' ? event.remaining : 0,
      notice: typeof event.notice === 'string' ? event.notice : null,
    };
  }
  if (event.type === 'error') return { type: 'error', error: typeof event.error === 'string' ? event.error : GENERIC_ERROR };
  if (event.type === 'parse-error') return { type: 'error', error: GENERIC_ERROR };
  return null;
}

async function readErrorMessage(response: { json: () => Promise<unknown> }): Promise<string> {
  try {
    const body = await response.json();
    if (body && typeof body === 'object' && 'error' in body && typeof body.error === 'string') return body.error;
  } catch {
    // keine JSON-Antwort
  }
  return GENERIC_ERROR;
}

let suggestionCounter = 0;

/** KI-Vorschläge über `POST /api/ai/generate-cards` (NDJSON-Stream), gleicher Endpunkt und gleiches Kontingent wie im Web. */
export function useCardGeneration(listId: string) {
  const [status, setStatus] = useState<GenerationStatus>('idle');
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState('');

  const inFlightRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);
  const mountedRef = useRef(true);

  // Modal schließen bzw. Unmount: laufenden Request abbrechen, danach kein State-Update mehr.
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      abortRef.current?.abort();
    };
  }, []);

  const start = useCallback(
    async (prompt: string) => {
      // Doppel-Tap-Schutz: vor dem ersten await setzen.
      if (inFlightRef.current) return;
      inFlightRef.current = true;
      const controller = new AbortController();
      abortRef.current = controller;
      const alive = () => mountedRef.current && !controller.signal.aborted;

      setStatus('streaming');
      setSuggestions([]);
      setError('');
      setNotice(null);

      try {
        const response = await authFetch('/api/ai/generate-cards', {
          method: 'POST',
          body: { listId, prompt },
          signal: controller.signal,
        });
        if (!alive()) return;

        if (!response.ok) {
          const message = await readErrorMessage(response);
          if (!alive()) return;
          setError(message);
          setStatus('error');
          return;
        }

        const contentType = response.headers.get('content-type') ?? '';
        if (!contentType.includes('ndjson') || !response.body) {
          setError(GENERIC_ERROR);
          setStatus('error');
          return;
        }

        let failed = false;
        for await (const value of readNdjson(response.body)) {
          if (!alive()) return;
          const event = toEvent(value);
          if (!event) continue;
          if (event.type === 'card') {
            const card = event.card;
            setSuggestions((current) => [...current, { key: `s-${++suggestionCounter}`, ...card, selected: true }]);
          } else if (event.type === 'done') {
            setRemaining(event.remaining);
            setNotice(event.notice);
          } else {
            // Bereits gestreamte Vorschläge bleiben auswählbar.
            failed = true;
            setError(event.error);
          }
        }
        if (alive()) setStatus(failed ? 'error' : 'done');
      } catch (cause) {
        if (!alive()) return;
        setError(cause instanceof WebApiConfigError ? cause.message : 'Keine Verbindung zum Server. Bitte versuch es noch einmal.');
        setStatus('error');
      } finally {
        if (abortRef.current === controller) abortRef.current = null;
        inFlightRef.current = false;
      }
    },
    [listId],
  );

  const cancel = useCallback(() => {
    abortRef.current?.abort();
    setStatus((current) => (current === 'streaming' ? 'done' : current));
  }, []);

  const toggle = useCallback((key: string) => {
    setSuggestions((current) => current.map((item) => (item.key === key ? { ...item, selected: !item.selected } : item)));
  }, []);

  const rename = useCallback((key: string, title: string) => {
    setSuggestions((current) => current.map((item) => (item.key === key ? { ...item, title } : item)));
  }, []);

  return { status, suggestions, remaining, notice, error, start, cancel, toggle, rename };
}
