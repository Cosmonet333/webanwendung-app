# Implementierungsplan Flow Board Native

React-Native-App (Expo SDK 58, Expo Router, NativeWind v4) auf derselben Supabase-DB wie die Web-App `../Webanwendung`: gleiche Auth, gleiche RLS, gleiches Schema, keine Migration. AI-Endpunkte bleiben im Web und werden per Bearer-Token aufgerufen.

**Rollen (Reverse-Pattern):** Codex baut je Spec in einer eigenen Session, Claude reviewt.
**Grundlagen:** `references/discovery.md` (§0 enthält die verbindlichen Korrekturen am Kickoff-Briefing), `AGENTS.md` (Expo-Regeln).

## Arbeitspakete

| Nr | Arbeitspaket | Spec | Repo | Abhängig von | Status |
|---|---|---|---|---|---|
| 00 | Skeleton, Token-Sync, Supabase-Client, Deny-Rule | – | Native | – | fertig |
| 01 | Auth plus geschützte Routen plus AppState-Refresh | `specs/01-auth.md` | Native | 00 | fertig |
| 02 | Boards-Liste plus Board-Create | `specs/02-boards-liste.md` | Native | 01 | fertig |
| 03 | Board-Screen: Lists, Cards, Quick-Add, DnD | `specs/03-cards-liste.md` | Native | 02 | fertig |
| 04 | Card-Detail-Modal | `specs/04-card-detail.md` | Native | 03 | fertig |
| W1 | Bearer-Auth im Route Handler `/api/ai/generate-cards` | `specs/05-smart-card-gen.md` (Abschnitt W1) | **Web** | – | fertig |
| 05 | Smart-Card-Generation | `specs/05-smart-card-gen.md` | Native | 03, **W1 deployt** | in Arbeit |
| 06 | Realtime pro Board | `specs/06-realtime.md` | Native | 03 (04/05 empfohlen) | fertig |

Status-Werte: offen / in Arbeit / fertig

## Reihenfolge-Begründung
- 01 → 02 → 03 ist eine harte Kette: Routing-Gruppen, dann Typen und Positions-Port, dann Board-State.
- 04 baut auf dem Card-Typ und der Navigation aus 03 auf.
- W1 ist von Native unabhängig und kann parallel im Web-Workflow laufen. Er muss deployt sein, bevor 05 startet.
- 06 kommt zuletzt, weil es alle Mutationspfade (Quick-Add, Drag, Save, Generate) gegen das Echo absichern muss.

## Querschnittsregeln (für jede Spec)
- `npx expo install` statt `npm install`. Vor „fertig“ müssen `npx tsc --noEmit`, `npx expo lint` und `npx expo-doctor` grün sein.
- Keine neuen State-Libraries (kein Redux/Zustand), kein React-Navigation direkt, keine eigenen Gesture-Systeme.
- Schema ist Ist-Stand Web: `database.types.ts` wird kopiert, nie verändert. Positionen über den Port von `fractional-indexing`, Sortierung byteweise.
- `signOut({ scope: 'local' })`. Keine Tokens oder `.env`-Werte in Logs, Output oder Commits.
- Test unter Windows: Expo Go auf dem Gerät. Für native Module, die Expo Go nicht enthält, ein EAS-Dev-Build.
- Je Spec: eigener Branch, PR, Claude-Review gegen den Abschnitt „Review-Fokus“ der Spec, danach Status hier aktualisieren.

## Offene Punkte
- Dark-Mode-Tokens (Web `.dark`) sind noch nicht gespiegelt, nur das Light-Theme.
- App-Icon: Platzhalter aus dem Template. Ein 1024×1024-PNG vom User steht aus.
- Supabase-Dashboard: Site URL und Redirect-URLs für Bestätigungsmails prüfen (Spec 01).
- `.env` legt der User an (`EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`, `EXPO_PUBLIC_WEB_API_URL`).
