import type { RealtimeChannel, RealtimePostgresChangesPayload } from '@supabase/supabase-js';
import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import type { Database } from '@/src/lib/database.types';
import { supabase } from '@/src/lib/supabase';

type Tables = Database['public']['Tables'];
export type CardRowRemote = Tables['cards']['Row'];
export type ListRowRemote = Tables['lists']['Row'];

/** Ein Realtime-Event, auf das Nötige reduziert. DELETE trägt ohne REPLICA IDENTITY FULL nur die ID. */
export type RemoteEvent =
  | { table: 'cards'; type: 'upsert'; row: CardRowRemote }
  | { table: 'lists'; type: 'upsert'; row: ListRowRemote }
  | { table: 'cards' | 'lists'; type: 'delete'; id: string };

export type RealtimeHandlers = {
  /** Gebündelte Events (~300 ms), ein State-Update pro Bündel. */
  onEvents: (events: RemoteEvent[]) => void;
  /** Nach jedem SUBSCRIBED: kein Replay bei Postgres-Changes, daher einmal nachladen. */
  onSubscribed: () => void;
};

const BATCH_MS = 300;
const BANNER_DELAY_MS = 2000;
const BACKOFF_MS = [1000, 2000, 5000, 10000, 30000];

let channelCounter = 0;

/**
 * Ein Kanal pro geöffnetem Board. Getrennt im Hintergrund, beim Verlassen und beim Abmelden;
 * bei Fehlern Neuaufbau mit Backoff. Der Effekt hängt nur von `boardId` ab, Handler laufen über eine Ref.
 * Liefert, ob der Verbindungshinweis angezeigt werden soll (erst nach ≥ 2 s ohne SUBSCRIBED).
 */
export function useBoardRealtime(boardId: string, handlers: RealtimeHandlers): boolean {
  const handlersRef = useRef(handlers);
  useEffect(() => {
    handlersRef.current = handlers;
  });

  const [showBanner, setShowBanner] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let channel: RealtimeChannel | null = null;
    let attempt = 0;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let bannerTimer: ReturnType<typeof setTimeout> | null = null;
    let batchTimer: ReturnType<typeof setTimeout> | null = null;
    let batch: RemoteEvent[] = [];

    const flush = () => {
      batchTimer = null;
      if (cancelled || batch.length === 0) return;
      const events = batch;
      batch = [];
      handlersRef.current.onEvents(events);
    };

    const push = (event: RemoteEvent) => {
      batch.push(event);
      if (!batchTimer) batchTimer = setTimeout(flush, BATCH_MS);
    };

    const onCard = (payload: RealtimePostgresChangesPayload<CardRowRemote>) => {
      if (payload.eventType === 'DELETE') {
        if (payload.old.id) push({ table: 'cards', type: 'delete', id: payload.old.id });
      } else {
        push({ table: 'cards', type: 'upsert', row: payload.new });
      }
    };

    const onList = (payload: RealtimePostgresChangesPayload<ListRowRemote>) => {
      if (payload.eventType === 'DELETE') {
        if (payload.old.id) push({ table: 'lists', type: 'delete', id: payload.old.id });
      } else {
        push({ table: 'lists', type: 'upsert', row: payload.new });
      }
    };

    const clearTimer = (timer: ReturnType<typeof setTimeout> | null) => {
      if (timer) clearTimeout(timer);
      return null;
    };

    const markDisconnected = () => {
      if (!bannerTimer) bannerTimer = setTimeout(() => !cancelled && setShowBanner(true), BANNER_DELAY_MS);
    };

    const markConnected = () => {
      bannerTimer = clearTimer(bannerTimer);
      setShowBanner(false);
    };

    const teardown = () => {
      reconnectTimer = clearTimer(reconnectTimer);
      if (channel) {
        void supabase.removeChannel(channel);
        channel = null;
      }
    };

    const scheduleReconnect = () => {
      if (reconnectTimer || cancelled) return;
      const delay = BACKOFF_MS[Math.min(attempt, BACKOFF_MS.length - 1)];
      attempt += 1;
      reconnectTimer = setTimeout(() => {
        reconnectTimer = null;
        if (cancelled || AppState.currentState === 'background') return;
        teardown();
        connect();
      }, delay);
    };

    const filter = `board_id=eq.${boardId}`;
    function connect() {
      if (cancelled || channel) return;
      // Eindeutiger Topic-Name: schnelles Öffnen/Schließen erzeugt nie zwei Kanäle mit gleichem Namen.
      const next = supabase
        .channel(`board:${boardId}:${++channelCounter}`)
        .on<CardRowRemote>('postgres_changes', { event: 'INSERT', schema: 'public', table: 'cards', filter }, onCard)
        .on<CardRowRemote>('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'cards', filter }, onCard)
        .on<ListRowRemote>('postgres_changes', { event: 'INSERT', schema: 'public', table: 'lists', filter }, onList)
        .on<ListRowRemote>('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'lists', filter }, onList)
        // DELETE ohne Filter (greift ohne REPLICA IDENTITY FULL nicht); use-board wendet nur bekannte IDs an.
        .on<CardRowRemote>('postgres_changes', { event: 'DELETE', schema: 'public', table: 'cards' }, onCard)
        .on<ListRowRemote>('postgres_changes', { event: 'DELETE', schema: 'public', table: 'lists' }, onList);
      channel = next;
      markDisconnected();
      next.subscribe((status) => {
        if (cancelled || channel !== next) return;
        if (status === 'SUBSCRIBED') {
          attempt = 0;
          reconnectTimer = clearTimer(reconnectTimer);
          markConnected();
          handlersRef.current.onSubscribed();
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          markDisconnected();
          // supabase-js versucht selbst einen Rejoin; bleibt der aus, baut der Backoff den Kanal neu auf.
          scheduleReconnect();
        }
      });
    }

    const appStateSub = AppState.addEventListener('change', (state) => {
      if (state === 'background') {
        // Kein offener Kanal im Hintergrund (Akku, Daten). `inactive` bewusst ignorieren (iOS: nur kurz).
        teardown();
        bannerTimer = clearTimer(bannerTimer);
      } else if (state === 'active' && !channel) {
        // Erst die Session sicherstellen (Token ggf. erneuert), dann neu verbinden.
        void supabase.auth.getSession().then(() => {
          if (!cancelled && AppState.currentState === 'active') connect();
        });
      }
    });

    const { data: authSub } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') {
        cancelled = true;
        teardown();
      }
    });

    if (AppState.currentState !== 'background') connect();

    return () => {
      cancelled = true;
      teardown();
      bannerTimer = clearTimer(bannerTimer);
      batchTimer = clearTimer(batchTimer);
      appStateSub.remove();
      authSub.subscription.unsubscribe();
    };
  }, [boardId]);

  return showBanner;
}
