import { memo, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { COLORS } from '@/src/lib/theme';

const TITLE_MAX = 200;

type QuickAddRowProps = {
  listId: string;
  onAdd: (listId: string, title: string) => Promise<boolean>;
};

/** „Karte hinzufügen“: Feld bleibt nach Enter offen (mehrere Cards nacheinander), leer plus Blur schließt es. */
export const QuickAddRow = memo(function QuickAddRow({ listId, onAdd }: QuickAddRowProps) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');

  async function submit() {
    const title = text.trim();
    if (!title) return;
    // Sofort leeren, die Card erscheint optimistisch. Bei Fehler den Text zurückholen, falls nichts Neues getippt wurde.
    setText('');
    const ok = await onAdd(listId, title);
    if (!ok) setText((current) => (current ? current : title));
  }

  if (!open) {
    return (
      <Pressable
        accessibilityRole="button"
        onPress={() => setOpen(true)}
        className="min-h-11 flex-row items-center gap-2 rounded-lg px-3 active:bg-muted"
      >
        <Text className="text-lg leading-6 text-muted-foreground">+</Text>
        <Text className="text-base text-muted-foreground">Karte hinzufügen</Text>
      </Pressable>
    );
  }

  return (
    <View className="rounded-lg border border-input bg-background">
      <TextInput
        value={text}
        onChangeText={setText}
        autoFocus
        maxLength={TITLE_MAX}
        returnKeyType="done"
        submitBehavior="submit"
        onSubmitEditing={submit}
        onBlur={() => {
          if (!text.trim()) setOpen(false);
        }}
        placeholder="Titel der Karte"
        placeholderTextColor={COLORS.mutedForeground}
        accessibilityLabel="Titel der neuen Karte"
        className="min-h-11 px-3 text-base text-foreground"
      />
    </View>
  );
});
