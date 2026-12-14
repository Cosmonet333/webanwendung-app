import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';

import { Button } from '@/src/components/ui/button';
import { TextField } from '@/src/components/ui/text-field';
import { UNIQUE_VIOLATION, keyAtEnd } from '@/src/lib/positions';
import { supabase } from '@/src/lib/supabase';

const TITLE_MAX = 100;
const CREATE_ERROR = 'Das Board konnte nicht angelegt werden. Bitte versuche es erneut.';

type CreateResult = { ok: true; id: string } | { ok: false; conflict: boolean };

/** Wie im Web (`createBoard`): letzte Position frisch lesen, Schlüssel dahinter, Board plus Default-Lists per RPC. */
async function attemptCreate(title: string): Promise<CreateResult> {
  const { data: last, error: lastError } = await supabase
    .from('boards')
    .select('position')
    .order('position', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (lastError) return { ok: false, conflict: false };

  let position: string;
  try {
    position = keyAtEnd(last?.position ?? null);
  } catch {
    return { ok: false, conflict: false };
  }

  const { data, error } = await supabase.rpc('create_board_with_default_lists', { p_title: title, p_position: position });
  if (error) return { ok: false, conflict: error.code === UNIQUE_VIOLATION };
  return { ok: true, id: data.id };
}

export default function NewBoardScreen() {
  const inFlightRef = useRef(false);
  const [title, setTitle] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const trimmed = title.trim();

  async function create() {
    if (inFlightRef.current || !trimmed) return;
    inFlightRef.current = true;
    setError('');
    setLoading(true);
    try {
      // Bei einer Positions-Kollision (gleichzeitiges Anlegen) genau einmal mit frisch gelesener Position wiederholen.
      let result = await attemptCreate(trimmed);
      if (!result.ok && result.conflict) result = await attemptCreate(trimmed);

      if (result.ok) {
        // Modal schließen und das neue Board öffnen; inFlightRef bleibt gesetzt, damit kein zweiter Submit durchgeht.
        router.dismiss();
        router.push({ pathname: '/board/[id]', params: { id: result.id, title: trimmed } });
        return;
      }
      setError(CREATE_ERROR);
    } catch {
      setError(CREATE_ERROR);
    }
    setLoading(false);
    inFlightRef.current = false;
  }

  return (
    <KeyboardAvoidingView className="flex-1 bg-background" behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView contentContainerClassName="gap-4 p-6" keyboardShouldPersistTaps="handled">
        <TextField
          label="Board-Name"
          value={title}
          onChangeText={setTitle}
          autoFocus
          maxLength={TITLE_MAX}
          returnKeyType="done"
          onSubmitEditing={create}
          placeholder="z. B. Projekt Sommer"
        />
        <View className="flex-row justify-end">
          <Text className="text-xs text-muted-foreground">{title.length}/{TITLE_MAX}</Text>
        </View>
        {error ? <Text accessibilityRole="alert" className="text-sm text-destructive">{error}</Text> : null}
        <Button title="Erstellen" loading={loading} disabled={!trimmed} onPress={create} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
