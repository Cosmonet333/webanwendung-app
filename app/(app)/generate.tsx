import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { SuggestionRow } from '@/src/components/generate/suggestion-row';
import { Button } from '@/src/components/ui/button';
import { TextField } from '@/src/components/ui/text-field';
import { useCardGeneration, type Suggestion } from '@/src/hooks/use-card-generation';
import { UNIQUE_VIOLATION, keysAtEnd } from '@/src/lib/positions';
import { supabase } from '@/src/lib/supabase';

const PROMPT_MIN = 3;
const PROMPT_MAX = 300;
const TITLE_MAX = 200;
const ACCEPT_ERROR = 'Die Karten konnten nicht angelegt werden. Bitte versuche es erneut.';

type InsertResult = { ok: true } | { ok: false; conflict: boolean };

/** Wie `createCardsBulk` im Web: frische letzte Position, n Schlüssel dahinter, ein Insert (alle oder keine). */
async function insertSuggestions(boardId: string, listId: string, cards: Suggestion[]): Promise<InsertResult> {
  const { data: last, error: lastError } = await supabase
    .from('cards')
    .select('position')
    .eq('list_id', listId)
    .order('position', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (lastError) return { ok: false, conflict: false };

  let positions: string[];
  try {
    positions = keysAtEnd(last?.position ?? null, cards.length);
  } catch {
    return { ok: false, conflict: false };
  }

  const rows = cards.map((card, index) => ({
    list_id: listId,
    board_id: boardId,
    title: card.title.trim(),
    description: card.description,
    priority: card.priority,
    position: positions[index],
  }));
  const { error } = await supabase.from('cards').insert(rows);
  if (error) return { ok: false, conflict: error.code === UNIQUE_VIOLATION };
  return { ok: true };
}

export default function GenerateScreen() {
  const { boardId, listId, listTitle } = useLocalSearchParams<{ boardId: string; listId: string; listTitle?: string }>();
  const { status, suggestions, remaining, notice, error, start, toggle, rename } = useCardGeneration(listId);
  const [prompt, setPrompt] = useState('');
  const [accepting, setAccepting] = useState(false);
  const [acceptError, setAcceptError] = useState('');
  const acceptingRef = useRef(false);

  const normalizedPrompt = prompt.replace(/\s+/g, ' ').trim();
  const streaming = status === 'streaming';
  const canGenerate = normalizedPrompt.length >= PROMPT_MIN && !streaming && !accepting;

  const selected = suggestions.filter((item) => item.selected);
  const selectionValid = selected.every((item) => {
    const title = item.title.trim();
    return title.length >= 1 && title.length <= TITLE_MAX;
  });
  const canAccept = selected.length > 0 && selectionValid && !streaming && !accepting;

  async function accept() {
    if (!canAccept || acceptingRef.current) return;
    acceptingRef.current = true;
    setAccepting(true);
    setAcceptError('');
    try {
      // Positions-Kollision (gleichzeitig angelegt): genau einmal mit frischer Position wiederholen.
      let result = await insertSuggestions(boardId, listId, selected);
      if (!result.ok && result.conflict) result = await insertSuggestions(boardId, listId, selected);
      if (result.ok) {
        // Board lädt beim Zurückkehren neu und erhält die Cards zusätzlich per Realtime.
        router.back();
        return;
      }
      setAcceptError(ACCEPT_ERROR);
    } catch {
      setAcceptError(ACCEPT_ERROR);
    }
    acceptingRef.current = false;
    setAccepting(false);
  }

  return (
    <KeyboardAvoidingView className="flex-1 bg-background" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Stack.Screen
        options={{
          title: listTitle ? `Vorschläge für „${listTitle}“` : 'Vorschläge',
          // Schließen bricht einen laufenden Stream über den Unmount-Cleanup ab.
          headerLeft: () => (
            <Pressable accessibilityRole="button" onPress={() => router.back()} hitSlop={8} className="px-2 py-1">
              <Text className="text-base text-foreground">Schließen</Text>
            </Pressable>
          ),
        }}
      />
      <ScrollView contentContainerClassName="gap-4 p-6" keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive">
        <View className="gap-1">
          <TextField
            label="Was hast du vor?"
            value={prompt}
            onChangeText={setPrompt}
            maxLength={PROMPT_MAX}
            multiline
            textAlignVertical="top"
            placeholder="z. B. Umzug in die neue Wohnung im März planen"
            className="min-h-20 py-3"
            editable={!streaming}
          />
          <Text className="self-end text-xs text-muted-foreground">
            {prompt.length}/{PROMPT_MAX}
          </Text>
        </View>
        <Button title="Vorschläge erzeugen" loading={streaming} disabled={!canGenerate} onPress={() => void start(normalizedPrompt)} />

        {error ? (
          <Text accessibilityRole="alert" className="rounded-lg bg-secondary px-3 py-2 text-sm text-destructive">
            {error}
          </Text>
        ) : null}

        {suggestions.length > 0 ? (
          <View className="gap-3">
            {suggestions.map((suggestion, index) => (
              <SuggestionRow key={suggestion.key} suggestion={suggestion} index={index} onToggle={toggle} onRename={rename} />
            ))}
          </View>
        ) : null}

        {streaming ? (
          <View className="flex-row items-center gap-2">
            <ActivityIndicator style={styles.inlineSpinner} />
            <Text className="text-sm text-muted-foreground">Vorschläge werden erstellt …</Text>
          </View>
        ) : null}

        {notice || remaining !== null ? (
          <Text className="text-sm text-muted-foreground">
            {[notice, remaining !== null ? `Noch ${remaining} Generierungen heute.` : null].filter(Boolean).join(' ')}
          </Text>
        ) : null}

        {suggestions.length > 0 ? (
          <View className="gap-2">
            {acceptError ? (
              <Text accessibilityRole="alert" className="text-sm text-destructive">
                {acceptError}
              </Text>
            ) : null}
            {!selectionValid ? <Text className="text-sm text-destructive">Jeder gewählte Vorschlag braucht einen Titel.</Text> : null}
            <Button
              title={selected.length === 1 ? '1 Karte übernehmen' : `${selected.length} Karten übernehmen`}
              loading={accepting}
              disabled={!canAccept}
              onPress={accept}
            />
          </View>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  inlineSpinner: { transform: [{ scale: 0.8 }] },
});
