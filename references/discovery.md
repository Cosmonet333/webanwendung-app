# Discovery – Flow Board Native

Stand: 2026-12-12 · Stack: Expo SDK 58, RN 0.88, React 19.3, Expo Router ~58, supabase-js ^2.120, NativeWind 4.2
Quellen: Context7 (`/supabase/supabase`, `/websites/supabase`), Expo-Docs (Router Protected/Authentication), Web-Repo `../Webanwendung`.
Kennzeichnung: **[Doc]** belegt · **[Web]** im Web-Repo gelesen · **[Einschätzung]** nicht belegt, auf Gerät verifizieren.

---

## 0. Korrekturen am Kickoff-Briefing (Web-Repo-Abgleich)

Diese Befunde sind verbindlich für alle Specs. Sie ersetzen die Annahmen aus dem Briefing.

| Briefing-Annahme | Realität im Web-Repo | Konsequenz Native |
|---|---|---|
| Web-Repo `../flow-board-web` | `../Webanwendung` (package `flow-board`) | Alle Pfade auf `../Webanwendung` |
| Endpunkt `/api/cards/generate` | `POST /api/ai/generate-cards`, Body `{ listId, prompt }` (prompt 3–300 Zeichen) | Spec 05 nutzt den echten Pfad |
| Plain-Text-Stream | **NDJSON**: je Zeile `{type:"card",card}` · `{type:"done",remaining,notice}` · `{type:"error",error}`. Fehler vor Start als JSON mit Status (401/400/429 …) | Zeilenpuffer plus `JSON.parse` je Zeile |
| Route Handler akzeptiert Bearer | **Nein.** `getCurrentUser()` nutzt `@supabase/ssr` mit `cookies()` | **Web-Änderung nötig** (kein Schema): Route Handler muss `Authorization: Bearer` lesen und per `getClaims(token)` prüfen |
| AI legt Cards an | Endpunkt liefert nur **Vorschläge**; Anlegen im Web per Server Action `createCardsBulk` | Native legt übernommene Vorschläge per `cards.insert` mit `keysAtEnd` an |
| RPC `move_card` | **Existiert nicht.** `moveCard` = ein `UPDATE cards SET list_id, position` (Single-Row, damit atomar), Retry einmal bei `23505` | Native macht dasselbe direkt per supabase-js |
| `boards.insert({ name, owner_id })` | Spalten `title`, `user_id` (Default `auth.uid()`), `position` Pflicht. Web nutzt RPC `create_board_with_default_lists(p_title, p_position)` | Native ruft dieselbe RPC auf |
| 4 feste Lists (Backlog/Diese Woche/In Arbeit/Done) | Lists sind **dynamische Rows pro Board**; neue Boards bekommen „Zu tun“, „In Arbeit“, „Erledigt“ (`a0`–`a2`) | Sections = Lists des Boards, sortiert nach `position` |
| Due-Date als ISO-String | `cards.due_date` ist `date` | Speichern als `YYYY-MM-DD`, kein Timestamp (Zeitzonenfalle!) |
| — | Positionen: `fractional-indexing` (`text collate "C"`), Unique je Bereich (`cards_list_position_key` …) | Native nutzt dieselbe Library, Sortierung byteweise (`<`, nicht `localeCompare`) |
| — | Weitere Card-Felder: `priority` (enum none/low/medium/high/urgent), `completed_at` (Server-Trigger), Labels | Lite-Scope: anzeigen ja, editieren nur Title/Description/Due-Date |
| Anon-Key | Web nutzt „publishable key“-Benennung | Wert identisch nutzbar; Name `EXPO_PUBLIC_SUPABASE_ANON_KEY` bleibt |

Realtime-Publication `supabase_realtime` enthält boards, lists, cards, labels, card_labels **[Web]** (`supabase/migrations/20261212084433_13_realtime.sql`). **Kein `REPLICA IDENTITY FULL`.**

---

## 1. Auth in Expo plus AppState-Lifecycle

### Sign-Up / Sign-In / Sign-Out
- **[Doc]** `signUp` liefert bei aktivem „Confirm email“ `session === null` → Hinweis-Screen „E-Mail bestätigen, dann einloggen“.
- **[Doc]** `signInWithPassword` mit unbestätigter Mail → `error.code === 'email_not_confirmed'`. Fehler über `error.code` mappen, nicht über `message`.
- **[Einschätzung]** Bestätigungslink zeigt auf die Web-Domain (Site URL). Kein Deep-Linking in Spec 01 nötig. Optional „Mail erneut senden“ via `auth.resend`.
- **[Doc]** `signOut()` hat Default-Scope **`global`** und meldet damit auch die Web-Session ab. **Native nutzt `signOut({ scope: 'local' })`.**

### Session-Bootstrap
- **[Doc]** `onAuthStateChange` feuert `INITIAL_SESSION`, sobald die Session aus AsyncStorage geladen ist. Das deckt den Bootstrap ab.
- **[Doc]** Callback synchron halten, keine `await supabase.*`-Ketten darin (Events werden sequenziell abgearbeitet).
- Pattern: `AuthProvider` mit `{ session, isLoading }`, Cleanup `subscription.unsubscribe()`.

### Routing-Schutz (Expo Router SDK 58)
- **[Doc]** `Stack.Protected guard={bool}` im Root-Layout. Wechselt der Guard während der Sitzung, entfernt Expo Router die History und leitet automatisch um. `<Redirect>` ist nicht mehr das empfohlene Pattern.
- **[Doc]** Splash: `SplashScreen.preventAutoHideAsync()` plus `SplashScreenController`, der bei `!isLoading` `SplashScreen.hide()` aufruft.

```tsx
<Stack screenOptions={{ headerShown: false }}>
  <Stack.Protected guard={!!session}><Stack.Screen name="(app)" /></Stack.Protected>
  <Stack.Protected guard={!session}><Stack.Screen name="(auth)" /></Stack.Protected>
</Stack>
```

### Auto-Refresh
- **[Doc]** AppState-Listener `active → startAutoRefresh`, sonst `stopAutoRefresh`, einmalig auf Modulebene (ist in `src/lib/supabase.ts` umgesetzt).
- **[Einschätzung]** Beim Kaltstart kommt oft kein `change → active`. **Ergänzen:** beim Modulstart `if (AppState.currentState === 'active') supabase.auth.startAutoRefresh()`.
- **[Doc]** Refresh-Tokens sind einmalig gültig (10 s Reuse-Toleranz). Offline bleibt die Session im Storage, `SIGNED_OUT` kommt nur bei ungültigem oder widerrufenem Token.
- **[Einschätzung]** `storage: AsyncStorage` nur für `Platform.OS !== 'web'` setzen, sonst bricht ein Web-Export (`window is not defined`). Niedrige Prio, Web ist kein Ziel.

### Cookie (Web) vs. AsyncStorage (Native)
- Gleiche Accounts, aber **getrennte Sessions** pro Plattform. Keine Middleware in Native, die Sicherheit kommt allein aus RLS.
- AsyncStorage ist unverschlüsselt. Tradeoff gegenüber `expo-secure-store` (Größenlimit erfordert Chunking) ist bewusst entschieden. Keine weiteren Secrets in AsyncStorage ablegen.

### Bearer-Token für Web-Endpunkt
- **[Doc]** Zum Weiterreichen `getSession()` (lokal, refresht abgelaufenen Token selbst), nicht `getUser()`.
- Helper `authFetch`: Token holen, `Authorization: Bearer …`, bei 401 einmal `refreshSession()` und Retry, danach lokal abmelden.
- Server prüft per `getClaims(token)`. Das erfordert die Web-Änderung aus §0.

---

## 2. Realtime in React Native

### API
- **[Doc]** `supabase.channel(topic)` gibt bei gleichem Topic den vorhandenen Kanal zurück. Alle `.on('postgres_changes', …)` vor `.subscribe((status, err) => …)` registrieren. Status: `SUBSCRIBED` · `CHANNEL_ERROR` · `TIMED_OUT` · `CLOSED`. Cleanup `supabase.removeChannel(channel)`.
- Typisierung: `RealtimePostgresChangesPayload<Row>` (`eventType`, `new`, `old`).

### Doppelte Mounts / Fast Refresh
- **[Einschätzung]** Mount → Cleanup → Mount kann einen gerade asynchron entfernten Kanal erwischen. Abhilfe: genau **ein Kanal pro Board-Screen**, Effekt hängt nur von `boardId` ab, Callbacks via Ref, `cancelled`-Flag wie im Web (`src/components/realtime/realtime-provider.tsx`).

### AppState
- **[Doc]** Heartbeat 25 s, Auto-Rejoin bei `CHANNEL_ERROR`. **Kein Replay** für Postgres-Changes.
- **[Einschätzung]** iOS und Android frieren JS im Hintergrund ein, der Socket stirbt, Events gehen verloren.
- **Empfehlung:** bei `background` Kanal entfernen, bei `active` zuerst die Session sicherstellen, dann neu abonnieren und nach `SUBSCRIBED` **einmal refetchen**. Ebenso nach jedem Re-`SUBSCRIBED` nach Fehlern. Das spart Akku und Daten.

### Auth
- **[Web/Doc]** supabase-js ruft `realtime.setAuth` bei `SIGNED_IN`/`TOKEN_REFRESHED`/`INITIAL_SESSION` selbst auf. Bei abgelaufenem Token schließt der Server den Kanal **ohne** Auto-Resubscribe, deshalb bei `CLOSED`/`CHANNEL_ERROR` selbst neu verbinden. Bei `SIGNED_OUT` alle Kanäle entfernen.
- **[Doc]** Jedes Event wird gegen die SELECT-RLS des Abonnenten geprüft.

### Filter
- **[Doc]** Operatoren `eq, neq, lt, lte, gt, gte, in (≤100), like, ilike, is, …`. Mehrere `.on()` (cards plus lists) in einem Kanal möglich.
- **Native:** Kanal `board:${boardId}`, `cards` und `lists` mit `filter: board_id=eq.${boardId}` für INSERT/UPDATE. Das Web filtert pro User (`user_id=eq`), Native pro Board, weil das weniger mobilen Traffic erzeugt.

### DELETE
- **[Doc]** Ohne `REPLICA IDENTITY FULL` greifen Filter bei DELETE nicht. RLS gilt bei DELETE nicht, `old` enthält nur den PK.
- **Native:** eigene Deletes lokal-optimistisch. Fremde Deletes über einen ungefilterten DELETE-Listener, der nur `old.id` auswertet, die lokal bekannt sind (wie im Web). Kaskade beim Löschen einer List beachten (viele Card-DELETEs auf einmal).

### Idempotenz / Optimistic UI
- State als `Map<id, Card>`, Upsert per ID. Event nur übernehmen, wenn `new.updated_at >= local.updated_at` (Trigger `set_updated_at` existiert).
- Cards mit laufender Mutation (Pending-Set) puffern Events bis zur Server-Bestätigung („hold“ wie im Web), besonders während eines Drags.
- Ein Move erzeugt genau ein UPDATE-Event (Single-Row). Events trotzdem ~300 ms bündeln.

---

## 3. Offene Risiken
1. Socket-Verhalten im Background ist nicht dokumentiert, Test auf echten Geräten nötig (Windows-Dev: Expo Go auf dem iPhone oder ein EAS-Dev-Build).
2. Ein initialer `startAutoRefresh` beim Kaltstart ist nicht im Quellcode verifiziert. Ihn trotzdem aufzurufen ist harmlos.
3. Bestätigungslinks hängen von Site URL und Redirect-URLs im Supabase-Dashboard ab (ungeprüft).
4. Die Bearer-Unterstützung im Web-Route-Handler ist ein Vorbedingungs-Paket für Spec 05.
5. Ungefilterte DELETE-Events verraten fremde UUIDs (gering).
6. `signUp` kann je nach Confirm-Einstellung verraten, dass eine E-Mail schon registriert ist.
