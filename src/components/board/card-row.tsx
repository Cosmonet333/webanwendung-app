import * as Haptics from 'expo-haptics';
import { memo } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useReorderableDrag } from 'react-native-reorderable-list';

import { formatDueDate, type BoardCard } from '@/src/lib/board-rows';

type CardRowProps = {
  card: BoardCard;
  onOpen: (card: BoardCard) => void;
  onMenu: (card: BoardCard) => void;
};

const URGENT_PRIORITIES = new Set(['high', 'urgent']);

/** Card-Zeile: Tap öffnet das Detail, Long-Press zieht, „⋯“ öffnet das Menü (Öffnen / Verschieben nach…). */
export const CardRow = memo(function CardRow({ card, onOpen, onMenu }: CardRowProps) {
  const drag = useReorderableDrag();
  // Quick-Add noch unterwegs: weder öffnen noch ziehen, die Server-ID fehlt.
  const isTemp = card.id.startsWith('temp-');
  const isDone = !!card.completed_at;

  function startDrag() {
    if (isTemp) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    drag();
  }

  return (
    <View className="pb-2">
    <View className={`flex-row items-center rounded-lg border border-border bg-card ${isTemp ? 'opacity-60' : ''}`}>
      <Pressable
        accessibilityRole="button"
        accessibilityHint="Öffnet die Karte. Lange drücken zum Verschieben."
        onPress={() => !isTemp && onOpen(card)}
        onLongPress={startDrag}
        delayLongPress={300}
        className="min-h-14 flex-1 justify-center gap-1 py-3 pl-4 pr-2 active:bg-muted"
      >
        <Text
          className={`text-base ${isDone ? 'text-muted-foreground line-through' : 'text-card-foreground'}`}
          numberOfLines={3}
        >
          {card.title}
        </Text>
        {card.due_date || URGENT_PRIORITIES.has(card.priority) ? (
          <View className="flex-row items-center gap-2">
            {URGENT_PRIORITIES.has(card.priority) ? (
              <View
                className={`h-2.5 w-2.5 rounded-full ${card.priority === 'urgent' ? 'bg-destructive' : 'bg-priority-high'}`}
                accessibilityLabel={card.priority === 'urgent' ? 'Priorität dringend' : 'Priorität hoch'}
              />
            ) : null}
            {card.due_date ? (
              <Text className="rounded-sm bg-secondary px-1.5 py-0.5 text-xs text-secondary-foreground" accessibilityLabel={`Fällig am ${formatDueDate(card.due_date)}`}>
                {formatDueDate(card.due_date)}
              </Text>
            ) : null}
          </View>
        ) : null}
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Kartenaktionen"
        disabled={isTemp}
        onPress={() => onMenu(card)}
        hitSlop={8}
        className="self-stretch justify-center px-3 active:bg-muted"
      >
        <Text className="text-xl leading-6 text-muted-foreground">⋯</Text>
      </Pressable>
    </View>
    </View>
  );
});
