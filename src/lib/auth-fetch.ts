import { isAuthApiError } from '@supabase/supabase-js';
import { fetch } from 'expo/fetch';

import { supabase } from '@/src/lib/supabase';

/** Basis-URL der Web-App (gleiche Route Handler wie im Web, z. B. `/api/ai/generate-cards`). */
const WEB_API_URL = process.env.EXPO_PUBLIC_WEB_API_URL?.replace(/\/+$/, '');

export class WebApiConfigError extends Error {
  constructor() {
    super('EXPO_PUBLIC_WEB_API_URL fehlt. Wert in .env eintragen und Metro neu starten (npx expo start -c).');
    this.name = 'WebApiConfigError';
  }
}

type AuthFetchInit = { method: 'GET' | 'POST'; body?: unknown; signal?: AbortSignal };

/**
 * Aufruf eines Web-Route-Handlers mit `Authorization: Bearer <access_token>` (W1).
 * Bei 401 genau einmal Session erneuern und wiederholen. Ist danach keine gültige Session mehr da
 * (Refresh-Token abgelaufen oder widerrufen), lokal abmelden. Netzwerkfehler beim Refresh melden nicht ab.
 * Das Token wird nie geloggt.
 */
export async function authFetch(path: string, init: AuthFetchInit) {
  if (!WEB_API_URL) throw new WebApiConfigError();

  const send = (token: string) =>
    fetch(`${WEB_API_URL}${path}`, {
      method: init.method,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(init.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
      signal: init.signal,
    });

  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) {
    await supabase.auth.signOut({ scope: 'local' });
    throw new Error('Keine Sitzung.');
  }

  const response = await send(token);
  if (response.status !== 401) return response;

  const refreshed = await supabase.auth.refreshSession();
  if (refreshed.error || !refreshed.data.session) {
    if (isAuthApiError(refreshed.error) || !refreshed.error) await supabase.auth.signOut({ scope: 'local' });
    return response;
  }

  const retried = await send(refreshed.data.session.access_token);
  if (retried.status === 401) await supabase.auth.signOut({ scope: 'local' });
  return retried;
}
