import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';

import { Button } from '@/src/components/ui/button';
import { TextField } from '@/src/components/ui/text-field';
import { UNIQUE_VIOLATION, keyAtEnd } from '@/src/lib/positions';
import { supabase } from '@/src/lib/supabase';

const TITLE_MAX = 100;
const CREATE_ERROR = 'Die Liste konnte nicht angelegt werden. Bitte versuche es erneut.';
const RENAME_ERROR = 'Die Liste konnte nicht umbenannt werden. Bitte versuche es erneut.';

type Result = { ok: true } | { ok: false; conflict: boolean };

/** Wie `createList` im Web: letzte Position des Boards frisch lesen, neue List dahinter. */
async function attemptCreate(boardId: string, title: string): Promise<Result> {
  const { data: last, error: lastError } = await supabase
    .from('lists')
    .select('position')
    .eq('board_id', boardId)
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

  const { error } = await supabase.from('lists').insert({ board_id: boardId, title, position });
  if (error) return { ok: false, conflict: error.code === UNIQUE_VIOLATION };
  return { ok: true };
}

/** Wie `renameList` im Web. Keine Row zurück heißt: Liste gibt es nicht mehr. */
async function attemptRename(listId: string, title: string): Promise<Result> {
  const { data, error } = await supabase.from('lists').update({ title }).eq('id', listId).select('id').maybeSingle();
  return error || !data ? { ok: false, conflict: false } : { ok: true };
}

/**
 * Liste anlegen (`boardId`) oder umbenennen (`listId` + `title`). Nach dem Schließen lädt der
 * Board-Screen beim Fokus still nach; Realtime liefert die Änderung zusätzlich.
 */
export default function ListScreen() {
  const params = useLocalSearchParams<{ boardId?: string; listId?: string; title?: string }>();
  const isRename = Boolean(params.listId);
  const initialTitle = params.title ?? '';

  const inFlightRef = useRef(false);
  const [title, setTitle] = useState(initialTitle);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const trimmed = title.trim();

  async function submit() {
    if (inFlightRef.current || !trimmed) return;
    if (isRename && trimmed === initialTitle.trim()) {
      router.back();
      return;
    }
    inFlightRef.current = true;
    setError('');
    setLoading(true);
    try {
      let result: Result;
      if (isRename) {
        result = await attemptRename(params.listId!, trimmed);
      } else {
        // Positions-Kollision (gleichzeitig angelegt): genau einmal mit frischer Position wiederholen.
        result = await attemptCreate(params.boardId!, trimmed);
        if (!result.ok && result.conflict) result = await attemptCreate(params.boardId!, trimmed);
      }
      if (result.ok) {
        // inFlightRef bleibt gesetzt, damit bis zum Schließen kein zweiter Submit durchgeht.
        router.back();
        return;
      }
      setError(isRename ? RENAME_ERROR : CREATE_ERROR);
    } catch {
      setError(isRename ? RENAME_ERROR : CREATE_ERROR);
    }
    setLoading(false);
    inFlightRef.current = false;
  }

  return (
    <KeyboardAvoidingView className="flex-1 bg-background" behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <Stack.Screen options={{ title: isRename ? 'Liste umbenennen' : 'Neue Liste' }} />
      <ScrollView contentContainerClassName="gap-4 p-6" keyboardShouldPersistTaps="handled">
        <TextField
          label="Listen-Name"
          value={title}
          onChangeText={setTitle}
          autoFocus
          selectTextOnFocus={isRename}
          maxLength={TITLE_MAX}
          returnKeyType="done"
          onSubmitEditing={submit}
          placeholder="z. B. In Arbeit"
        />
        <View className="flex-row justify-end">
          <Text className="text-xs text-muted-foreground">{title.length}/{TITLE_MAX}</Text>
        </View>
        {error ? <Text accessibilityRole="alert" className="text-sm text-destructive">{error}</Text> : null}
        <Button title={isRename ? 'Speichern' : 'Anlegen'} loading={loading} disabled={!trimmed} onPress={submit} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
