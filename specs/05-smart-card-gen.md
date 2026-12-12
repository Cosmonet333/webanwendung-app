# 05: Smart-Card-Generation

## User-Story
Als Nutzer:in beschreibe ich in einer List kurz mein Vorhaben, sehe die KI-Vorschläge nacheinander erscheinen, wähle die passenden aus und übernehme sie als Cards. Ich nutze dafür denselben Endpunkt und dasselbe Kontingent wie im Web.

## Abhängigkeiten
- Spec 03 (Board-Screen, `positions.ts`, Quick-Add-Pfad).
- **Vorbedingung WP W1 (Web-Repo):** Bearer-Auth im Route Handler, siehe unten. Ohne W1 antwortet der Endpunkt der Native-App mit 401.
- Sparring: Named Import `import { fetch } from 'expo/fetch'`.
- Web-Referenz: `../Webanwendung/src/app/api/ai/generate-cards/route.ts`, `src/server/ai/generate-cards.ts`, `src/types/ai.ts`, `src/lib/validation/ai.ts`.

## Korrekturen zum Briefing
| Briefing | Ist |
|---|---|
| `/api/cards/generate` | **`POST ${EXPO_PUBLIC_WEB_API_URL}/api/ai/generate-cards`** |
| Plain-Text-Stream | **NDJSON** (`application/x-ndjson`), eine JSON-Zeile pro Event |
| Endpunkt legt Cards an | Endpunkt liefert **Vorschläge**. Übernehmen macht der Client (Web: `createCardsBulk`) |
| Bearer funktioniert | **Noch nicht**, siehe W1 |

## Vertrag (Ist-Stand Web)
- Request: `{ listId: uuid, prompt: string }`. Der Prompt wird whitespace-normalisiert, 3–300 Zeichen. Header `Content-Type: application/json`, `Authorization: Bearer <access_token>`.
- Fehler **vor** dem Stream: JSON `{ error: string }` mit Status 400, 401, 403, 404 oder 429 usw. Die Meldung ist bereits deutsch, also direkt anzeigen.
- Stream-Events (`GenerateCardsEvent`):
  - `{ type: 'card', card: { title, description: string | null, priority } }`
  - `{ type: 'done', remaining: number, notice: string | null }`
  - `{ type: 'error', error: string }`
- `maxDuration` 60 s, `supportsCancellation` aktiv. Ein Abort auf dem Client bricht serverseitig ab.

## Vorbedingung W1 (Web-Repo `../Webanwendung`, kein Schema, keine Migration)
- `src/lib/supabase/server.ts` bzw. `src/server/auth.ts`:
  - Ist `Authorization: Bearer <jwt>` gesetzt, einen Supabase-Client mit `global.headers.Authorization` erzeugen, damit RLS und `consume_ai_quota` als dieser User laufen.
  - `getCurrentUser` prüft per `auth.getClaims(token)`. Ohne Header bleibt das bisherige Cookie-Verhalten unverändert.
- Scope: mindestens `POST /api/ai/generate-cards`, idealerweise generisch für alle Route Handler.
- Tests im Web-Repo: gültiger Bearer → 200-Stream, abgelaufener oder manipulierter Token → 401, Cookie-Pfad unverändert.
- CORS ist für Native nicht nötig, kein `Access-Control-*`-Header einführen.
- **Läuft im Web-Workflow** (eigener Branch, Web-Review, Deploy). Erst danach startet Spec 05.

## Routing
- `app/(app)/generate.tsx`, `presentation: 'modal'`, Params `{ boardId, listId }`.
- Einstieg: im List-Header (Spec 03) ein Button „✨ Vorschläge“.

## Komponenten
- `src/lib/auth-fetch.ts`:
  - Holt `supabase.auth.getSession()` und setzt `Authorization: Bearer`.
  - Bei 401 genau einmal `refreshSession()` und Retry. Danach lokal abmelden (`signOut({ scope: 'local' })`).
  - Nutzt `fetch` aus `expo/fetch`.
- `src/lib/ndjson.ts`: `async function* readNdjson(body: ReadableStream<Uint8Array>)`. Arbeitet mit `getReader()` und `TextDecoder` (`stream: true`), puffert Zeilen bis `\n`, ignoriert leere Zeilen, `JSON.parse` je Zeile. Eine kaputte Zeile → Event `error`.
- `src/hooks/use-card-generation.ts`: State `idle | streaming | done | error`, `suggestions[]`, `remaining`, `notice`, `start(prompt)`, `cancel()`.
  - `AbortController` in einer Ref, `abort()` im Effect-Cleanup (Unmount bzw. Modal-Schließen).
  - **Doppel-Tap-Schutz:** `inFlightRef` (sofort gesetzt, vor jedem `await`) **plus** disabled Button.
- `src/components/generate/suggestion-row.tsx`:
  - Checkbox (standardmäßig an), editierbarer Titel, Beschreibung gekürzt, Priority-Badge.
  - **Stagger-Animation** mit Reanimated: `entering={FadeInDown.delay(index * 60).springify()}`.
  - `useReducedMotion()` → keine Animation.

## Datenfluss
1. Eingabe: Prompt-Feld (`maxLength={300}`, Zähler), Button „Vorschläge erzeugen“.
2. `start` → `authFetch` mit `signal`.
   - Ist `!response.ok`, `{ error }` lesen und anzeigen.
   - Ist der Content-Type ndjson, `readNdjson(response.body)` lesen.
   - Event `card` → an `suggestions` anhängen. Die Animation startet automatisch über `entering`.
   - Event `done` → `remaining` und `notice` anzeigen (z. B. „Noch 7 Generierungen heute“).
   - Event `error` → Meldung. Bereits gestreamte Vorschläge bleiben auswählbar.
3. **Übernehmen:**
   - Gewählte Vorschläge per `cards.insert([...])` mit `positions = keysAtEnd(letzte Position der List, n)`, Felder `list_id, board_id, title, description, priority`.
   - Bei `23505` einmal mit frischer Position wiederholen.
   - Danach Modal schließen, das Board lädt neu bzw. bekommt die Rows gemergt.
4. **Abbrechen und Schließen:** `abort()`, kein State-Update nach Unmount.

## Acceptance-Criteria
- [ ] W1 ist im Web deployt. Ein Request mit Bearer liefert einen Stream, ohne Token 401.
- [ ] Vorschläge erscheinen einzeln und gestaffelt, nicht alle am Ende.
- [ ] Doppel-Tap auf „Erzeugen“ führt zu genau einem Request (Netzwerk-Log).
- [ ] Modal während des Streams schließen bricht den Request ab, es gibt keine Warnung über State-Updates nach Unmount.
- [ ] Prompt mit 2 Zeichen → Button disabled. Server-400 wird angezeigt.
- [ ] Kontingent aufgebraucht → 429-Meldung aus dem Web wird angezeigt.
- [ ] Übernommene Cards stehen am Ende der List in Vorschlagsreihenfolge, im Web identisch.
- [ ] Abgelaufener Access-Token (App lange im Hintergrund) → Refresh plus Retry ohne Logout.
- [ ] Reduced Motion → keine Stagger-Animation.
- [ ] `tsc` und `lint` grün.

## Review-Fokus (Claude)
- NDJSON-Parser mit Chunk-Grenzen mitten in einer Zeile bzw. einem UTF-8-Zeichen.
- Abort-Cleanup.
- `inFlightRef` wird vor dem ersten `await` gesetzt.
- Token taucht nie in Logs auf.
- W1 ändert das Cookie-Verhalten nicht.
