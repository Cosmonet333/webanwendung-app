# 02: Boards-Liste

## User-Story
Als angemeldete:r Nutzer:in sehe ich meine Boards in derselben Reihenfolge wie im Web, aktualisiere per Pull-to-Refresh, öffne ein Board per Tap und lege über den Plus-Button ein neues Board an.

## Abhängigkeiten
- Spec 01 (Auth, `(app)`-Group).
- Web-Schema `boards` und RPC `create_board_with_default_lists` (`../Webanwendung/supabase/migrations/20261211184522_05_default_lists.sql`).

## Scope
**Drin:** Liste, Pull-to-Refresh, Empty-State, Board-Create-Modal, Fehler- und Loading-States, gemeinsame Infrastruktur (`database.types.ts`, `positions.ts`).
**Nicht drin:** Board umbenennen, löschen, sortieren (Web).

## Schema (Ist-Stand Web, nicht ändern)
`boards`: `id uuid`, `user_id uuid` (Default `auth.uid()`), **`title`** text 1–100 (getrimmt), **`position`** text collate "C" (Pflicht, unique je User), `created_at`, `updated_at`.
Achtung: Das Kickoff-Briefing nannte `name` und `owner_id`. **Die gibt es nicht.**

## Routing
```
app/(app)/
  index.tsx              Boards-Liste (ersetzt Platzhalter aus Spec 01)
  new-board.tsx          presentation: 'modal'
  board/[id].tsx         Ziel von Spec 03 (hier nur Platzhalter mit Board-Titel im Header)
```
- Header von `index.tsx`: Titel „Boards“. Rechts Plus-Button (`router.push('/new-board')`, `accessibilityLabel="Board anlegen"`), links bzw. im Overflow Sign-Out.

## Komponenten
- `src/lib/database.types.ts`: **kopiert** aus `../Webanwendung/src/types/database.types.ts`, nicht neu generiert und nicht verändert. Herkunft steht im Dateikopf. `createClient<Database>` in `supabase.ts` typisieren.
- `src/lib/positions.ts`: Port von `../Webanwendung/src/server/positions.ts` (`keyAtEnd`, `keysAtEnd`, `keyForPlacement`, `UNIQUE_VIOLATION = '23505'`). Dependency: `npx expo install fractional-indexing` (pure JS, Version wie im Web ^4).
  - **Sortierung byteweise** (`a < b`), nie `localeCompare`, weil die Spalte collate "C" ist.
- `src/components/board-row.tsx`: `Pressable` mit Titel, Pressed-State `bg-muted`, `accessibilityRole="button"`.
- `src/components/empty-state.tsx`: Icon, Text „Noch keine Boards“, CTA „Board anlegen“ (wiederverwendbar).

## Datenfluss
1. **Laden:**
   - Query `supabase.from('boards').select('id, title, position').order('position')` und zusätzlich clientseitig byteweise sortieren.
   - Hook `src/hooks/use-boards.ts` liefert `{ boards, isLoading, isRefreshing, error, refresh }`.
2. **Liste und Refresh:** `FlatList` mit `refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={refresh} />}`. Der erste Load zeigt einen zentrierten Spinner, nicht das RefreshControl.
3. **Fokus:** `useFocusEffect` lädt nach Rückkehr aus `new-board` bzw. einem Board neu.
4. **Tap:** `router.push({ pathname: '/board/[id]', params: { id } })`.
5. **Create (`new-board.tsx`):**
   - `TextInput` „Board-Name“ mit `autoFocus`, `maxLength={100}`, `returnKeyType="done"` und `onSubmitEditing` für Submit.
   - Button „Erstellen“ ist disabled, solange der Titel nach Trim leer ist oder der Request läuft.
   - Position: `keyAtEnd(letzte Position der geladenen Boards)`.
   - Aufruf `supabase.rpc('create_board_with_default_lists', { p_title: title.trim(), p_position })`. Die RPC legt das Board plus die Lists „Zu tun“, „In Arbeit“ und „Erledigt“ an.
   - Bei `23505`: einmal die letzte Position frisch laden, Key neu berechnen und erneut versuchen.
   - Erfolg: Modal schließen und `router.replace` zum neuen Board.
   - Fehler: Inline-Fehlertext, das Modal bleibt offen.
6. **Kein Optimistic UI** hier, weil der Create über die RPC kurz genug ist.

## Acceptance-Criteria
- [ ] Boards erscheinen in derselben Reihenfolge wie im Web.
- [ ] Pull-to-Refresh lädt neu und zeigt den nativen Spinner.
- [ ] Empty-State mit CTA bei 0 Boards.
- [ ] Tap öffnet `board/[id]` mit dem Board-Titel im Header.
- [ ] Neues Board ist danach im Web mit 3 Default-Lists sichtbar.
- [ ] Leerer bzw. nur aus Leerzeichen bestehender Titel lässt sich nicht absenden. 101 Zeichen sind nicht eingebbar.
- [ ] Doppeltipp auf „Erstellen“ erzeugt genau ein Board.
- [ ] Netzwerkfehler beim Laden: Fehler-State mit „Erneut versuchen“.
- [ ] `tsc` und `lint` grün.

## Review-Fokus (Claude)
- RPC statt Direkt-Insert.
- Positionsberechnung identisch zum Web.
- Byteweise Sortierung.
- `database.types.ts` unverändert kopiert.
