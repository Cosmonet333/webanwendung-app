import { Link, type Href } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, ScrollView, Text, TextInput, View } from 'react-native';

import { Button } from '@/src/components/ui/button';
import { TextField } from '@/src/components/ui/text-field';
import { getAuthErrorMessage } from '@/src/lib/auth-errors';
import { supabase } from '@/src/lib/supabase';

export default function SignInScreen() {
  const inFlightRef = useRef(false);
  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [unconfirmed, setUnconfirmed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [notice, setNotice] = useState('');

  async function signIn() {
    if (inFlightRef.current) return;
    if (!email.trim() || !password) {
      setError('Bitte E-Mail und Passwort eingeben.');
      return;
    }
    inFlightRef.current = true;
    Keyboard.dismiss();
    setError(''); setNotice(''); setUnconfirmed(false); setLoading(true);
    try {
      const { error: authError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (authError) {
        setError(getAuthErrorMessage(authError));
        setUnconfirmed(authError.code === 'email_not_confirmed');
      }
    } finally {
      setLoading(false);
      inFlightRef.current = false;
    }
  }

  async function resendConfirmation() {
    if (inFlightRef.current) return;
    if (!email.trim()) return;
    inFlightRef.current = true;
    setError(''); setNotice(''); setResending(true);
    try {
      const { error: resendError } = await supabase.auth.resend({ type: 'signup', email: email.trim() });
      if (resendError) setError(getAuthErrorMessage(resendError));
      else setNotice('Bestätigungsmail wurde erneut gesendet.');
    } finally {
      setResending(false);
      inFlightRef.current = false;
    }
  }

  return (
    <KeyboardAvoidingView className="flex-1 bg-background" behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView contentContainerClassName="flex-grow justify-center px-6 py-10" keyboardShouldPersistTaps="handled">
        <View className="mx-auto w-full max-w-md gap-6">
          <View className="gap-2"><Text className="text-3xl font-bold text-foreground">Bei Kartenfluss anmelden</Text><Text className="text-base text-muted-foreground">Melde dich mit deinem bestehenden Konto an.</Text></View>
          <View className="gap-4">
            <TextField label="E-Mail" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" textContentType="emailAddress" returnKeyType="next" onSubmitEditing={() => passwordRef.current?.focus()} blurOnSubmit={false} />
            <TextField ref={passwordRef} label="Passwort" value={password} onChangeText={setPassword} secureTextEntry autoComplete="password" textContentType="password" returnKeyType="go" onSubmitEditing={signIn} />
            {error ? <Text accessibilityRole="alert" className="text-sm text-destructive">{error}</Text> : null}
            {notice ? <Text accessibilityRole="status" className="text-sm text-muted-foreground">{notice}</Text> : null}
            <Button title="Anmelden" loading={loading} onPress={signIn} />
            {unconfirmed ? <Button title="Bestätigungsmail erneut senden" variant="ghost" loading={resending} disabled={!email.trim()} onPress={resendConfirmation} /> : null}
          </View>
          <Text className="text-center text-base text-muted-foreground">Noch kein Konto? <Link href={'/sign-up' as Href} className="font-semibold text-foreground">Konto erstellen</Link></Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
