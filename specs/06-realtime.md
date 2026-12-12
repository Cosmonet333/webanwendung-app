# 06: Realtime

## User-Story
Als Nutzer:in sehe ich Änderungen an Cards und Lists aus dem Web oder von einem zweiten Gerät live im offenen Board, ohne dass meine eigenen Änderungen doppelt erscheinen oder springen. Im Hintergrund verbraucht die App weder Akku noch Daten dafür.

## Abhängigkeiten
- Spec 03 (`use-board` mit `cardsById`, Pending-Set), Spec 04 und 05 (weitere Mutationen).
- Discovery §2. Publication `supabase_realtime` enthält boards, lists, cards, labels und card_labels (`../Webanwendung/supabase/migrations/20261212084433_13_realtime.sql`). **Kein `REPLICA IDENTITY FULL`.**
- Web-Referenz: `../Webanwendung/src/components/realtime/realtime-provider.tsx`.

## Scope
**Drin:** ein Kanal pro geöffnetem Board, INSERT und UPDATE auf `cards` und `lists` mit Filter, DELETE über bekannte IDs, Idempotenz gegen das Echo, AppState-Lifecycle, Refetch nach Reconnect, dezenter Verbindungshinweis.
**Nicht drin:** Realtime auf der Boards-Liste (Pull-to-Refresh reicht), Labels, Presence, Broadcast, Offline-Queue.

## Komponenten
- `src/hooks/use-board-realtime.ts` (`boardId`, Handler-Ref), wird von `board/[id].tsx` genutzt.
- Erweiterung `use-board`: `applyRemote(event)`, `removeKnown(id)`, `refetch()`.
- `src/components/board/connection-banner.tsx`: erscheint erst nach ≥ 2 s ohne `SUBSCRIBED`.

## Datenfluss
### Kanal
```ts
const channel = supabase
  .channel(`board:${boardId}`)
  .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'cards', filter: `board_id=eq.${boardId}` }, onCard)
  .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'cards', filter: `board_id=eq.${boardId}` }, onCard)
  .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'lists', filter: `board_id=eq.${boardId}` }, onList)
  .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'lists', filter: `board_id=eq.${boardId}` }, onList)
  .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'cards' }, onDelete)   // ohne Filter, s. u.
  .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'lists' }, onDelete)
  .subscribe((status, err) => { … });
```
- **Filter `board_id=eq.${boardId}` ist Pflicht** für INSERT und UPDATE. Das spart Traffic gegenüber dem User-Kanal des Webs.
- **DELETE ohne Filter:** Ohne `REPLICA IDENTITY FULL` greifen Filter bei DELETE nicht, `old` enthält nur `id`. Deshalb nur `old.id` auswerten, die **lokal bekannt** sind, alles andere ignorieren. Eigene Deletes laufen lokal-optimistisch.
- Typisierung `RealtimePostgresChangesPayload<Tables<'cards'>>` aus `database.types.ts`.
- Cleanup im `useEffect`-Return: `cancelled = true; void supabase.removeChannel(channel)`. Der Effekt hängt **nur** von `boardId` ab. Handler laufen über eine Ref, damit kein Resubscribe pro Render passiert.

### Idempotenz und Optimistic UI
- Merge per ID in `cardsById`:
  - Upsert nur, wenn `!local || remote.updated_at >= local.updated_at`.
  - Temp-Cards aus dem Quick-Add (`temp-*`) werden durch die Server-Antwort ersetzt. Ein INSERT-Echo mit derselben echten ID ist dann ein No-op.
- **Pending-Set:** Für Cards mit laufender Mutation (Drag, Save) Events puffern und nach Abschluss der Mutation den neuesten Stand anwenden. So springt nichts zurück.
- Events ~300 ms bündeln, dann ein State-Update. Bei einer Lösch-Kaskade (List gelöscht → viele Card-DELETEs) reicht ein einziger Render.
- Eine List wird gelöscht → ihre Cards lokal mitentfernen.
- **Card wechselt per UPDATE das Board** (`board_id` ≠ aktuelles Board): kommt wegen des Filters nicht an. Der Refetch beim Foreground fängt das ab, das ist akzeptiert.

### AppState-Lifecycle
- `AppState` `background` → `removeChannel`. `inactive` ignorieren: auf iOS ist es oft nur kurz (Kontrollzentrum, App-Switcher), ein Trennen würde unnötige Reconnects erzeugen.
- `active` → zuerst sicherstellen, dass die Session gültig ist (`getSession()`), dann den Kanal neu aufbauen. Nach `SUBSCRIBED` **einmal `refetch()`**, weil es für Postgres-Changes kein Replay gibt.
- `CHANNEL_ERROR`, `TIMED_OUT` oder `CLOSED` (z. B. abgelaufenes Token): Banner nach 2 s. supabase-js versucht selbst einen Rejoin. Bleibt der aus, nach Backoff (1 s, 2 s, 5 s, max 30 s) den Kanal neu aufbauen. Jedes erneute `SUBSCRIBED` löst `refetch()` aus.
- `SIGNED_OUT` → alle Kanäle entfernen (`supabase.removeAllChannels()`).
- Kein eigenes `realtime.setAuth`, supabase-js erledigt das bei Token-Refresh.

## Acceptance-Criteria
- [ ] Card im Web anlegen, umbenennen oder verschieben → in der App innerhalb von ~1 s sichtbar, an richtiger Stelle.
- [ ] Eigene Quick-Add-Card erscheint genau einmal (kein Echo-Duplikat).
- [ ] Eigener Drag: kein Zurückspringen durch das Echo, auch bei langsamem Netz.
- [ ] Card im Web löschen → verschwindet in der App. List im Web löschen → List und Cards verschwinden.
- [ ] Änderungen in einem **anderen** Board lösen keinen Render bzw. Fetch im offenen Board aus.
- [ ] App 5 min im Hintergrund, im Web Cards ändern, dann Foreground → nach Resubscribe ist alles aktuell.
- [ ] Im Hintergrund ist kein offener Kanal vorhanden (Log bzw. Supabase-Realtime-Inspector).
- [ ] Board verlassen → Kanal entfernt. Board zweimal schnell öffnen und schließen → kein doppelter Kanal und kein Fehler „duplicate filter“.
- [ ] Netz kurz aus → Banner nach ≥ 2 s, nach Reconnect verschwindet es plus Refetch.
- [ ] `tsc` und `lint` grün.

## Review-Fokus (Claude)
- Cleanup in jedem Pfad (Unmount, AppState, Sign-Out).
- DELETE wird nur auf bekannte IDs angewendet.
- `updated_at`-Vergleich und Pending-Set.
- Kein Resubscribe pro Render.
- Refetch nach jedem erneuten `SUBSCRIBED`.
