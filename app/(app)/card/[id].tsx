import { Stack, router, useLocalSearchParams, usePreventRemove } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { DueDateField } from '@/src/components/card/due-date-field';
import { Button } from '@/src/components/ui/button';
import { TextField } from '@/src/components/ui/text-field';
import { useCard, type CardDetail, type CardPatch } from '@/src/hooks/use-card';

const TITLE_MAX = 200;
const DESCRIPTION_MAX = 10_000;
const SAVE_ERROR = 'Änderungen nicht gespeichert. Bitte versuche es erneut.';
const DELETE_ERROR = 'Die Karte konnte nicht gelöscht werden. Bitte versuche es erneut.';

const PRIORITY_LABELS: Record<CardDetail['priority'], string | null> = {
  none: null,
  low: 'Niedrig',
  medium: 'Mittel',
  high: 'Hoch',
  urgent: 'Dringend',
};

export default function CardScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { status, card, retry, save, remove } = useCard(id);

  if (status === 'ready' && card) return <CardForm card={card} save={save} remove={remove} />;

  return (
    <View className="flex-1 items-center justify-center gap-4 bg-background p-6">
      <Stack.Screen options={{ headerLeft: () => <HeaderButton label="Schließen" onPress={() => router.back()} /> }} />
      {status === 'loading' ? <ActivityIndicator size="large" accessibilityLabel="Karte wird geladen" /> : null}
      {status === 'missing' ? <Text className="text-center text-base text-muted-foreground">Karte nicht gefunden.</Text> : null}
      {status === 'error' ? (
        <>
          <Text accessibilityRole="alert" className="text-center text-base text-destructive">
            Karte konnte nicht geladen werden.
          </Text>
          <Button title="Erneut versuchen" onPress={retry} />
        </>
      ) : null}
    </View>
  );
}

type CardFormProps = { card: CardDetail; save: (patch: CardPatch) => Promise<boolean>; remove: () => Promise<boolean> };

/** Formular erst nach dem Laden, damit die Startwerte direkt aus der Card kommen. */
function CardForm({ card, save, remove }: CardFormProps) {
  const [title, setTitle] = useState(card.title);
  const [description, setDescription] = useState(card.description ?? '');
  const [dueDate, setDueDate] = useState(card.due_date);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [error, setError] = useState('');

  // Nur geänderte Felder; Vergleich getrimmt, leere Beschreibung wird null.
  const patch: CardPatch = {};
  const trimmedTitle = title.trim();
  const normalizedDescription = description.trim() || null;
  if (trimmedTitle !== card.title.trim()) patch.title = trimmedTitle;
  if (normalizedDescription !== (card.description?.trim() || null)) patch.description = normalizedDescription;
  if (dueDate !== card.due_date) patch.due_date = dueDate;

  const isDirty = Object.keys(patch).length > 0;
  const isValid = trimmedTitle.length >= 1 && trimmedTitle.length <= TITLE_MAX && description.length <= DESCRIPTION_MAX;

  // Swipe-Down, „Abbrechen“ und Android-Zurück: bei ungespeicherten Änderungen erst nachfragen.
  const disablePrevention = usePreventRemove(isDirty && !saving && !leaving, ({ repeat }) => {
    const discard = () => {
      setLeaving(true);
      repeat();
    };
    if (Platform.OS === 'web') {
      if (window.confirm('Änderungen verwerfen?')) discard();
      return;
    }
    Alert.alert('Änderungen verwerfen?', 'Deine Änderungen an dieser Karte gehen verloren.', [
      { text: 'Bleiben', style: 'cancel' },
      { text: 'Verwerfen', style: 'destructive', onPress: discard },
    ]);
  });

  async function submit() {
    if (!isDirty || !isValid || saving) return;
    setSaving(true);
    setError('');
    // Modal bleibt bis zur Antwort offen: bei Fehler stehen die Eingaben noch da, nichts geht still verloren.
    const ok = await save(patch);
    if (ok) {
      setLeaving(true);
      disablePrevention();
      router.back();
      return;
    }
    setSaving(false);
    setError(SAVE_ERROR);
  }

  async function deleteCard() {
    if (saving || deleting) return;
    setDeleting(true);
    setError('');
    const ok = await remove();
    if (ok) {
      setLeaving(true);
      disablePrevention();
      router.back();
      return;
    }
    setDeleting(false);
    setError(DELETE_ERROR);
  }

  function confirmDelete() {
    if (Platform.OS === 'web') {
      if (window.confirm('Karte löschen? Das lässt sich nicht rückgängig machen.')) void deleteCard();
      return;
    }
    Alert.alert('Karte löschen?', 'Das lässt sich nicht rückgängig machen.', [
      { text: 'Abbrechen', style: 'cancel' },
      { text: 'Löschen', style: 'destructive', onPress: () => void deleteCard() },
    ]);
  }

  const priority = PRIORITY_LABELS[card.priority];

  return (
    <KeyboardAvoidingView className="flex-1 bg-background" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Stack.Screen
        options={{
          headerLeft: () => <HeaderButton label="Abbrechen" onPress={() => router.back()} />,
          headerRight: () =>
            saving ? (
              <ActivityIndicator accessibilityLabel="Wird gespeichert" style={styles.headerSpinner} />
            ) : (
              <HeaderButton label="Sichern" onPress={submit} disabled={!isDirty || !isValid} strong />
            ),
        }}
      />
      <ScrollView contentContainerClassName="gap-5 p-6" keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive">
        {error ? (
          <Text accessibilityRole="alert" className="rounded-lg bg-secondary px-3 py-2 text-sm text-destructive">
            {error}
          </Text>
        ) : null}
        <View className="gap-1">
          <TextField
            label="Titel"
            value={title}
            onChangeText={setTitle}
            maxLength={TITLE_MAX}
            returnKeyType="done"
            error={trimmedTitle ? undefined : 'Der Titel darf nicht leer sein.'}
          />
          <Text className="self-end text-xs text-muted-foreground">{title.length}/{TITLE_MAX}</Text>
        </View>
        <View className="gap-1">
          <TextField
            label="Beschreibung"
            value={description}
            onChangeText={setDescription}
            maxLength={DESCRIPTION_MAX}
            multiline
            textAlignVertical="top"
            placeholder="Optional"
            className="min-h-32 py-3"
          />
          <Text className="self-end text-xs text-muted-foreground">
            {description.length.toLocaleString('de-DE')}/{DESCRIPTION_MAX.toLocaleString('de-DE')}
          </Text>
        </View>
        <DueDateField value={dueDate} onChange={setDueDate} />
        {priority ? (
          <View className="gap-2">
            <Text className="text-sm font-medium text-foreground">Priorität</Text>
            <Text className="text-base text-muted-foreground">{priority}</Text>
          </View>
        ) : null}
        <View className="mt-4 border-t border-border pt-4">
          <Button title="Karte löschen" variant="ghost" loading={deleting} disabled={saving} onPress={confirmDelete} />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function HeaderButton({ label, onPress, disabled, strong }: { label: string; onPress: () => void; disabled?: boolean; strong?: boolean }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} disabled={disabled} hitSlop={8} className={`px-2 py-1 ${disabled ? 'opacity-40' : ''}`}>
      <Text className={`text-base text-foreground ${strong ? 'font-semibold' : ''}`}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  headerSpinner: { paddingHorizontal: 8 },
});
