# 03: Cards-Liste (Board-Screen) plus DnD

## User-Story
Als Nutzer:in sehe ich in einem Board alle Lists mit ihren Cards untereinander, lege per Quick-Add schnell Cards an, öffne eine Card per Tap und verschiebe Cards per Long-Press plus Drag innerhalb einer List und zwischen Lists.

## Abhängigkeiten
- Spec 02 (Routing `board/[id]`, `positions.ts`, `database.types.ts`).
- Sparring-Entscheidung: **`react-native-reorderable-list`** mit **flacher Liste**.
- Web-Referenz: `../Webanwendung/src/server/cards.ts` (`createCard`, `moveCard`).

## Scope
**Drin:** Lists als Sections (dynamisch aus der DB), Cards als Rows, Quick-Add je List, Tap zu Card-Detail, Reorder plus Cross-List-Move per Drag, Action-Sheet-Fallback „Verschieben nach…“, Pull-to-Refresh.
**Nicht drin:** Lists anlegen, umbenennen oder sortieren. Card löschen (kommt mit Spec 04 nur, falls trivial; sonst Backlog). Labels und Priority editieren (nur anzeigen). FTS, Focus-Mode.

## Korrekturen zum Briefing
- Es gibt **keine 4 festen Sections**. Lists sind Rows pro Board. Neue Boards haben „Zu tun“, „In Arbeit“ und „Erledigt“, User können im Web weitere anlegen. Sections = `lists` des Boards, nach `position` sortiert.
- Es gibt **keine RPC `move_card`**. Der Move ist wie im Web ein Single-Row-`UPDATE cards SET list_id, position WHERE id`. Das ist atomar, Unique-Konflikte fängt `cards_list_position_key` ab.

## Routing
- `app/(app)/board/[id].tsx`: Header-Titel = Board-Titel. Tap auf eine Card führt zu `router.push({ pathname: '/card/[id]', params: { id } })` (Spec 04).

## Komponenten
- `src/hooks/use-board.ts`:
  - Lädt Board, Lists und Cards. Spalten der Cards: `id, list_id, title, position, description, due_date, completed_at, priority, updated_at`.
  - State normalisiert: `lists: List[]` und `cardsById: Map<string, Card>`.
  - Selektor `cardsByList(listId)` sortiert byteweise.
  - Liefert `refresh`, `quickAdd`, `moveCard` und den Pending-Set, den Spec 06 braucht.
- `src/lib/board-rows.ts`: baut die flache Row-Liste.
  ```ts
  type Row =
    | { kind: 'header'; key: string; list: List }
    | { kind: 'card'; key: string; card: Card }
    | { kind: 'quick-add'; key: string; listId: string };
  ```
  Reihenfolge je List: `header`, dann Cards, dann `quick-add`. Dazu `resolveDrop(rows, toIndex)`: liefert die Ziel-`listId` (nächster Header oberhalb) sowie `prevId` und `nextId`, die Card-Nachbarn in dieser List.
- `src/components/board/card-row.tsx`:
  - Titel, Due-Date-Badge (locale-formatiert), Priority-Punkt bei high/urgent (`label-*`-Farben optional).
  - `onPress` öffnet das Detail.
  - `onLongPress` startet den Drag (`useReorderableDrag`).
  - Zweite Long-Press-Option über das Action-Sheet, siehe unten.
- `src/components/board/list-header.tsx`: List-Titel plus Card-Anzahl. Nicht draggable.
- `src/components/board/quick-add-row.tsx`: Plus-Button „Card hinzufügen“, beim Tap ein Mini-`TextInput` (`autoFocus`, `returnKeyType="done"`, `blurOnSubmit={false}`, damit mehrere Cards nacheinander möglich sind). Enter erzeugt die Card, leere Eingabe plus Blur schließt das Feld.
- Dependencies:
  - `npx expo install react-native-reorderable-list react-native-gesture-handler`
  - `GestureHandlerRootView` im Root-Layout.
  - Reanimated 4 ist vorhanden. Kompatibilität mit RN 0.88 als Erstes in einem Spike prüfen und das Ergebnis im PR notieren.

## Datenfluss
### Laden
- Drei parallele Queries mit `eq('board_id', id)`.
- Pull-to-Refresh über `refreshControl` an der `ReorderableList`.
- `useFocusEffect` lädt nach Rückkehr aus dem Card-Detail neu.

### Quick-Add (Optimistic)
1. Temporäre Card mit `id = 'temp-' + uuid` und `position = keyAtEnd(letzte Card der List)` lokal einfügen.
2. `cards.insert({ list_id, board_id, title: title.trim(), position }).select(...).single()`.
3. Erfolg: Temp-Card durch die Server-Row ersetzen (gleiche Stelle).
4. Fehler `23505`: frische letzte Position holen und einmal neu versuchen. Anderer Fehler: Temp-Card entfernen, Toast oder Inline-Fehler, Eingabetext wiederherstellen.
5. Titel 1–200 Zeichen (`maxLength={200}`).

### Drag (Optimistic plus Rollback)
1. `onReorder({ from, to })`: Header- und Quick-Add-Rows sind nicht draggable. Ein Drop oberhalb des ersten Headers wird verworfen und schnappt zurück.
2. `resolveDrop` liefert `listId`, `prevId` und `nextId`. Daraus `keyForPlacement(siblingsOhneBewegteCard, prevId, nextId)`. **Positions-Logik ist der Port des Webs**, nicht neu erfinden.
3. Snapshot der betroffenen Card merken, lokal `list_id` und `position` setzen, Card-ID in den Pending-Set aufnehmen.
4. `cards.update({ list_id, position }).eq('id', cardId).select('id, list_id, position, updated_at').single()`.
5. Bei `23505`: Siblings der Ziel-List frisch laden, Key neu berechnen, **einmal** erneut versuchen.
6. Fehler: Snapshot zurückschreiben (Rollback), Toast „Verschieben fehlgeschlagen“.
7. Danach die Card aus dem Pending-Set entfernen, in jedem Fall.
8. Haptik: `expo-haptics` `impactAsync(Light)` bei Drag-Start (optional, in Expo Go enthalten).

### Action-Sheet-Fallback „Verschieben nach…“
- Long-Press-Menü auf einer Card mit „Öffnen“, „Verschieben nach…“ und „Abbrechen“.
- Zum Verschieben eine List wählen, die Card landet am Ende der List (`keyAtEnd`).
- Läuft über denselben `moveCard`-Pfad.
- iOS: `ActionSheetIOS`. Android: einfaches Modal-Menü. Keine zusätzliche Library.
- Wie Long-Press-Drag und Long-Press-Menü zusammen funktionieren, entscheidet Codex. Vorschlag: Long-Press plus Bewegung zieht, Long-Press ohne Bewegung öffnet nach dem Loslassen das Menü. Alternativ ein „⋯“-Button in der Row für das Menü.
- Entscheidung im PR begründen.

## Acceptance-Criteria
- [ ] Alle Lists des Boards erscheinen in Web-Reihenfolge, Cards darin byteweise sortiert. Leere Lists zeigen Header plus Quick-Add.
- [ ] Quick-Add: Card erscheint sofort, nach Server-Antwort ohne Springen. Bei Fehler verschwindet sie und der Text bleibt erhalten.
- [ ] Mehrere Quick-Adds hintereinander, ohne dass die Tastatur zugeht.
- [ ] Reorder in einer List bleibt nach Pull-to-Refresh und im Web identisch.
- [ ] Drag in eine andere List setzt `list_id` und die Position korrekt. Im Web sichtbar.
- [ ] Drag ganz nach oben bzw. unten in eine List, auch in eine leere List, funktioniert.
- [ ] Netz aus und dann Drag: Rollback auf die Ursprungsposition plus Meldung.
- [ ] Action-Sheet-Move funktioniert auf iOS und Android.
- [ ] Tap öffnet das Card-Detail, ein Long-Press öffnet nicht zusätzlich das Detail.
- [ ] Liste mit 200 Cards scrollt flüssig. `keyExtractor` stabil (`row.key`).
- [ ] `tsc` und `lint` grün.

## Review-Fokus (Claude)
- `resolveDrop` an den Rändern: erste oder letzte Position, leere List, Drop direkt unter einem Header.
- Positionsberechnung ohne die bewegte Card.
- Rollback vollständig.
- Pending-Set wird in jedem Pfad geleert.
- Keine Gesture-Eigenbauten.
