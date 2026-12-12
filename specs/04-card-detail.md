# 04: Card-Detail

## User-Story
Als Nutzer:in öffne ich eine Card als Modal, bearbeite Titel, Beschreibung und Fälligkeitsdatum, speichere mit sofortigem Feedback und werde gewarnt, wenn ich ungespeicherte Änderungen per Swipe-Down verwerfen würde.

## Abhängigkeiten
- Spec 03 (Navigation aus der Card-Row, Card-Typ).
- Sparring-Entscheidungen: `presentation: 'modal'`, `TextInput` plus `useState` (kein react-hook-form).
- Bereits entschieden: `@react-native-community/datetimepicker`.

## Scope
**Drin:** Title, Description (multiline), Due-Date setzen und entfernen, Save mit Optimistic UI plus Rollback, Unsaved-Changes-Guard.
**Nicht drin:** Priority, Labels, Completed-Toggle, Card löschen, Move (läuft über Spec 03). Read-only-Anzeige von Priority ist ok.

## Schema (Ist-Stand)
`cards.title` text 1–200 (getrimmt), `cards.description` text ≤ 10 000 oder null, **`cards.due_date` ist `date`**.
**Speichern als `YYYY-MM-DD`**, nie `toISOString()`, sonst verrutscht der Tag in UTC-Zeitzonen. Locale-Formatierung (`Intl.DateTimeFormat('de-DE', { dateStyle: 'medium' })`) nur in der Anzeige.

## Routing
- `app/(app)/card/[id].tsx`, im `(app)/_layout.tsx` als `<Stack.Screen name="card/[id]" options={{ presentation: 'modal', title: 'Card' }} />`.
- Header: links „Abbrechen“, rechts „Sichern“ (disabled, wenn nicht dirty oder ungültig, Spinner während des Requests).

## Komponenten
- `src/hooks/use-card.ts`: lädt die Card per ID (`select('id, board_id, list_id, title, description, due_date, priority, updated_at')`), liefert `save(patch)`.
- `src/lib/dates.ts`:
  - `toDateOnly(d: Date): string` (lokale Komponenten, nicht UTC)
  - `fromDateOnly(s: string): Date` (lokal Mitternacht)
  - `formatDue(s): string`
- `src/components/card/due-date-field.tsx`:
  - Zeigt das Datum oder „Kein Datum“, dazu einen Button „Entfernen“.
  - iOS: `DateTimePicker` `mode="date"` inline bzw. compact.
  - Android: imperativ `DateTimePickerAndroid.open(...)`.
  - Installation: `npx expo install @react-native-community/datetimepicker`.
- Form-State: `useState` je Feld plus `initial` (Ref beim Laden). `isDirty` = getrimmter Vergleich gegen `initial`. `isValid` = Titel nach Trim 1–200 und Beschreibung ≤ 10 000.

## Datenfluss
1. **Laden:**
   - Der Spinner erscheint im Modal.
   - Card nicht gefunden (gelöscht oder fremd, RLS) → Meldung „Card nicht gefunden“ plus Schließen.
2. **Save (Optimistic plus Rollback):**
   - Patch = nur geänderte Felder.
   - Beschreibung: leer nach Trim → `null`.
   - Die neuen Werte sofort als neuer `initial`-Stand übernehmen, damit der Guard nicht mehr feuert, und das Modal schließen (`router.back()`).
   - Request `cards.update(patch).eq('id', id).select('updated_at').single()`.
   - Board-Screen: zeigt die Werte über den geteilten Cache bzw. das Rückgabe-Event sofort. Minimal-Variante: `use-board` lädt per `useFocusEffect` neu, und der Card-Patch wird vor dem Request optimistisch an den Board-State gegeben (z. B. über einen kleinen Event-Emitter oder ein Context-Setter aus `use-board`). **Kein Zustand/Redux.** Codex wählt die schlankste Lösung und begründet sie im PR.
   - Fehler: Rollback des Board-States auf den Snapshot, Toast „Änderungen nicht gespeichert“ mit Aktion „Erneut öffnen“.
   - Alternative, falls Optimistic-plus-Close zu fragil ist: Modal bleibt bis zur Antwort offen (Spinner), bei Fehler Inline-Fehler und die Eingaben bleiben stehen. **Entscheidung im PR begründen.**
3. **Unsaved-Changes-Guard:**
   - `navigation.addListener('beforeRemove', e => { if (!isDirty || isSaving) return; e.preventDefault(); Alert.alert('Änderungen verwerfen?', …, [Bleiben, Verwerfen → navigation.dispatch(e.data.action)]) })`.
   - Greift für Swipe-Down, Abbrechen und Android-Back.
   - Optional iOS zusätzlich `gestureEnabled: !isDirty`.
   - API-Namen gegen die Expo-Router-Doku für SDK 58 prüfen (`usePreventRemove` ist eine Alternative).
4. **Tastatur:** `KeyboardAvoidingView` bzw. `ScrollView` mit `keyboardDismissMode="interactive"`. Die Description hat `multiline`, `textAlignVertical="top"` und eine Mindesthöhe.

## Acceptance-Criteria
- [ ] Tap auf eine Card öffnet das Modal mit den aktuellen Werten.
- [ ] Titel ändern plus Sichern: Board zeigt den neuen Titel sofort, im Web nach Reload ebenfalls.
- [ ] Due-Date setzen auf den 31.12.: in der DB steht `YYYY-12-31` (in Europa/Berlin und auch bei UTC-Gerätezeit). Entfernen setzt `null`.
- [ ] Leerer Titel → „Sichern“ disabled.
- [ ] Änderung plus Swipe-Down → Dialog. „Bleiben“ behält die Eingaben, „Verwerfen“ schließt ohne Speichern.
- [ ] Ohne Änderung schließt Swipe-Down ohne Dialog. Nach erfolgreichem Save erscheint kein Dialog.
- [ ] Android-Hardware-Back mit Änderungen → Dialog.
- [ ] Speicherfehler (Netz aus) → Rollback sichtbar plus Meldung. Es gehen keine Daten still verloren.
- [ ] `tsc` und `lint` grün.

## Review-Fokus (Claude)
- Datumsbehandlung ohne UTC-Verschiebung.
- Guard ohne Endlosschleife (`dispatch` der ursprünglichen Action).
- Patch enthält nur Diffs.
- Rollback-Pfad.
