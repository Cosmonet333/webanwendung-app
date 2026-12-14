import { Link, type Href } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, ScrollView, Text, TextInput, View } from 'react-native';

import { Button } from '@/src/components/ui/button';
import { TextField } from '@/src/components/ui/text-field';
import { getAuthErrorMessage } from '@/src/lib/auth-errors';
import { supabase } from '@/src/lib/supabase';

export default function SignUpScreen() {
  const inFlightRef = useRef(false);
  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [confirmationNeeded, setConfirmationNeeded] = useState(false);
  const [loading, setLoading] = useState(false);

  async function signUp() {
    if (inFlightRef.current) return;
    if (!email.trim() || !password) {
      setError('Bitte E-Mail und Passwort eingeben.');
      return;
    }
    inFlightRef.current = true;
    Keyboard.dismiss();
    setError(''); setLoading(true);
    try {
      const { data, error: authError } = await supabase.auth.signUp({ email: email.trim(), password });
      if (authError) setError(getAuthErrorMessage(authError));
      else if (!data.session) setConfirmationNeeded(true);
    } finally {
      setLoading(false);
      inFlightRef.current = false;
    }
  }

  return (
    <KeyboardAvoidingView className="flex-1 bg-background" behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView contentContainerClassName="flex-grow justify-center px-6 py-10" keyboardShouldPersistTaps="handled">
        <View className="mx-auto w-full max-w-md gap-6">
          {confirmationNeeded ? (
            <View className="gap-4">
              <Text className="text-3xl font-bold text-foreground">E-Mail bestätigen</Text>
              <Text className="text-base leading-6 text-muted-foreground">Bitte bestätige deine E-Mail-Adresse über den Link in deinem Postfach. Danach kannst du dich hier anmelden.</Text>
              <Text className="text-sm text-muted-foreground">Der Bestätigungslink öffnet die Flow Board Web-App.</Text>
              <Link href={'/sign-in' as Href} className="text-center font-semibold text-foreground">Zur Anmeldung</Link>
            </View>
          ) : (
            <>
              <View className="gap-2"><Text className="text-3xl font-bold text-foreground">Konto erstellen</Text><Text className="text-base text-muted-foreground">Registriere dich für Kartenfluss.</Text></View>
              <View className="gap-4">
                <TextField label="E-Mail" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" textContentType="emailAddress" returnKeyType="next" onSubmitEditing={() => passwordRef.current?.focus()} blurOnSubmit={false} />
                <TextField ref={passwordRef} label="Passwort" value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" textContentType="newPassword" returnKeyType="go" onSubmitEditing={signUp} />
                {error ? <Text accessibilityRole="alert" className="text-sm text-destructive">{error}</Text> : null}
                <Button title="Konto erstellen" loading={loading} onPress={signUp} />
              </View>
              <Text className="text-center text-base text-muted-foreground">Schon ein Konto? <Link href={'/sign-in' as Href} className="font-semibold text-foreground">Anmelden</Link></Text>
            </>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
