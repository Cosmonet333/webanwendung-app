# 01: Auth

## User-Story
Als Nutzer:in von Flow Board melde ich mich in der App mit demselben Account an wie im Web, bleibe angemeldet und kann mich abmelden, ohne dass meine Web-Sitzung endet.

## Abhängigkeiten
- WP 00 (Skeleton): `src/lib/supabase.ts`, NativeWind, Tokens.
- Discovery §1 (`references/discovery.md`).

## Scope
**Drin:** Sign-Up, Sign-In, Sign-Out (E-Mail plus Passwort), Session-Bootstrap mit Splash, geschützte Routen, AppState-Auto-Refresh, Template-Aufräumen.
**Nicht drin:** OAuth, Magic Link, Deep-Linking für Bestätigungsmails, Passwort-Reset (Link zur Web-App reicht), expo-secure-store.

## Routing
```
app/
  _layout.tsx            AuthProvider, SplashScreenController, Root-Stack mit Stack.Protected
  (auth)/
    _layout.tsx          Stack, headerShown false
    sign-in.tsx
    sign-up.tsx
  (app)/
    _layout.tsx          Stack (Header an), Ziel für Spec 02 ff.
    index.tsx            Platzhalter "Boards" plus Sign-Out-Button (Spec 02 ersetzt ihn)
```
- Root-Layout: `<Stack.Protected guard={!!session}>` für `(app)`, `<Stack.Protected guard={!session}>` für `(auth)`. Kein `<Redirect>`, die Umleitung beim Guard-Wechsel macht Expo Router.
- **Template-Aufräumen:** `app/(tabs)/`, `app/modal.tsx`, `components/EditScreenInfo.tsx`, `components/Themed.tsx`, `constants/Colors.ts` und die SpaceMono-Font entfernen, soweit danach unbenutzt. `useColorScheme` darf bleiben.

## Komponenten
- `src/providers/auth-provider.tsx`: Context `{ session: Session | null; isLoading: boolean }` plus Hook `useAuth()`.
- `src/components/splash-screen-controller.tsx`: ruft `SplashScreen.hide()`, sobald `!isLoading`.
- `src/components/ui/text-field.tsx`: gestyltes `TextInput` (Label, Fehlertext, `className`-Tokens `border-input`, `rounded-lg`, `bg-background`).
- `src/components/ui/button.tsx`: `Pressable` mit Varianten `primary` und `ghost`, `loading` zeigt `ActivityIndicator` und deaktiviert den Button.
- `src/lib/auth-errors.ts`: Mapping `error.code` → deutsche Meldung (`invalid_credentials`, `email_not_confirmed`, `user_already_exists`, `weak_password`, `over_request_rate_limit`, Fallback).

## Datenfluss
1. `AuthProvider` abonniert in `useEffect` `supabase.auth.onAuthStateChange((event, session) => { setSession(session); setIsLoading(false); })`. `INITIAL_SESSION` übernimmt den Bootstrap. Der Callback bleibt **synchron**, keine `await supabase.*` darin. Cleanup: `subscription.unsubscribe()`.
2. **Ergänzung `src/lib/supabase.ts`:**
   - Beim Modulstart zusätzlich `if (AppState.currentState === 'active') supabase.auth.startAutoRefresh()` aufrufen, weil der Kaltstart kein `change`-Event liefert.
   - `storage: AsyncStorage` nur bei `Platform.OS !== 'web'` setzen.
3. **Sign-In:**
   - Aufruf `signInWithPassword({ email, password })`.
   - Bei Erfolg wechselt der Guard, Expo Router navigiert dann selbst.
   - Bei `email_not_confirmed` Hinweis anzeigen plus Button „Bestätigungsmail erneut senden“ (`auth.resend({ type: 'signup', email })`).
4. **Sign-Up:**
   - Aufruf `signUp({ email, password })`.
   - Ist `data.session === null`, folgt ein Hinweis-State „Bitte E-Mail bestätigen, danach hier anmelden“. Der Link führt zur Web-App.
5. **Sign-Out:** `supabase.auth.signOut({ scope: 'local' })`. **Nie global**, sonst endet auch die Web-Session.
6. **Mobile-Eingabe-Paket** auf beiden Screens:
   - E-Mail-Feld: `keyboardType="email-address"`, `autoCapitalize="none"`, `autoCorrect={false}`, `autoComplete="email"`, `textContentType="emailAddress"`.
   - Passwort-Feld: `secureTextEntry`, `autoComplete="password"` bzw. `"new-password"`.
   - `returnKeyType="next"` bzw. `"go"` mit Fokus-Kette.
   - `KeyboardAvoidingView` plus `ScrollView` mit `keyboardShouldPersistTaps="handled"`.

## Acceptance-Criteria
- [ ] Kaltstart ohne Session: Splash, dann Sign-In. Kein Flackern zu `(app)`.
- [ ] Kaltstart mit gespeicherter Session: Splash, dann direkt `(app)`.
- [ ] Sign-In mit falschem Passwort zeigt eine deutsche Fehlermeldung, der Button ist während des Requests disabled und zeigt einen Spinner.
- [ ] Sign-Up mit aktiver Mail-Bestätigung zeigt den Hinweis-State und landet nicht in einem Fehler.
- [ ] Unbestätigte Mail beim Sign-In: Hinweis plus Resend-Button funktioniert.
- [ ] Sign-Out führt zurück zu Sign-In, der Back-Swipe führt nicht zurück in `(app)`. Die Web-Session desselben Users bleibt gültig.
- [ ] App 1 h im Hintergrund, dann Foreground: Session wird erneuert, kein Logout.
- [ ] Mobile-Eingabe-Paket vollständig: keine Auto-Großschreibung, keine Autokorrektur, E-Mail-Tastatur.
- [ ] Template-Reste entfernt, `npx tsc --noEmit` und `npx expo lint` sind grün.

## Review-Fokus (Claude)
- `signOut` mit `scope: 'local'`.
- Kein `await` im `onAuthStateChange`-Callback.
- Guard-Logik ohne Race beim Bootstrap.
- Keine Keys oder `.env`-Werte in Logs.
