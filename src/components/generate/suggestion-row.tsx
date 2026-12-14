import { memo } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import Animated, { FadeInDown, useReducedMotion } from 'react-native-reanimated';

import type { Suggestion } from '@/src/hooks/use-card-generation';

const PRIORITY_LABELS: Record<Suggestion['priority'], string | null> = {
  none: null,
  low: 'Niedrig',
  medium: 'Mittel',
  high: 'Hoch',
  urgent: 'Dringend',
};

type SuggestionRowProps = {
  suggestion: Suggestion;
  index: number;
  onToggle: (key: string) => void;
  onRename: (key: string, title: string) => void;
};

/** Ein KI-Vorschlag: Auswahl, editierbarer Titel, gekürzte Beschreibung, Priorität. Gestaffelt eingeblendet. */
export const SuggestionRow = memo(function SuggestionRow({ suggestion, index, onToggle, onRename }: SuggestionRowProps) {
  const reducedMotion = useReducedMotion();
  const priority = PRIORITY_LABELS[suggestion.priority];
  const titleEmpty = !suggestion.title.trim();

  return (
    <Animated.View entering={reducedMotion ? undefined : FadeInDown.delay(index * 60).springify()}>
      <View className={`flex-row gap-3 rounded-lg border bg-card p-3 ${suggestion.selected ? 'border-primary' : 'border-border'}`}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: suggestion.selected }}
        accessibilityLabel={`Vorschlag ${suggestion.title} übernehmen`}
        onPress={() => onToggle(suggestion.key)}
        hitSlop={8}
        className={`mt-1 h-6 w-6 items-center justify-center rounded-md border ${suggestion.selected ? 'border-primary bg-primary' : 'border-input bg-background'}`}
      >
        {suggestion.selected ? <Text className="text-sm font-bold text-primary-foreground">✓</Text> : null}
      </Pressable>
      <View className="flex-1 gap-1">
        <TextInput
          value={suggestion.title}
          onChangeText={(title) => onRename(suggestion.key, title)}
          maxLength={200}
          multiline
          accessibilityLabel="Titel des Vorschlags"
          className={`p-0 text-base font-medium ${titleEmpty ? 'text-destructive' : 'text-card-foreground'}`}
        />
        {suggestion.description ? (
          <Text className="text-sm text-muted-foreground" numberOfLines={2}>
            {suggestion.description}
          </Text>
        ) : null}
        {priority ? <Text className="self-start rounded-sm bg-secondary px-1.5 py-0.5 text-xs text-secondary-foreground">{priority}</Text> : null}
      </View>
      </View>
    </Animated.View>
  );
});
