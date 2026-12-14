import { Pressable, Text } from 'react-native';

type BoardRowProps = { title: string; onPress: () => void };

export function BoardRow({ title, onPress }: BoardRowProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint="Öffnet das Board"
      onPress={onPress}
      className="min-h-14 justify-center rounded-lg border border-border bg-card px-4 py-3 active:bg-muted"
    >
      <Text className="text-base font-medium text-card-foreground" numberOfLines={2}>
        {title}
      </Text>
    </Pressable>
  );
}
