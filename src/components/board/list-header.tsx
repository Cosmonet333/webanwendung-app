import { Pressable, Text, View } from 'react-native';

type ListHeaderProps = { title: string; count: number; onGenerate?: () => void };

/** Abschnittskopf einer List. Nicht ziehbar. Optional Einstieg in die KI-Vorschläge (Spec 05). */
export function ListHeader({ title, count, onGenerate }: ListHeaderProps) {
  return (
    <View className="flex-row items-center gap-2 px-1 pb-1 pt-4">
      <View accessibilityRole="header" className="shrink flex-row items-baseline gap-2">
        <Text className="shrink text-lg font-semibold text-foreground" numberOfLines={1}>
          {title}
        </Text>
        <Text className="text-sm text-muted-foreground" accessibilityLabel={`${count} Karten`}>
          {count}
        </Text>
      </View>
      {onGenerate ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`KI-Vorschläge für ${title}`}
          onPress={onGenerate}
          hitSlop={8}
          className="ml-auto rounded-md px-2 py-1 active:bg-muted"
        >
          <Text className="text-sm text-muted-foreground">✨ Vorschläge</Text>
        </Pressable>
      ) : null}
    </View>
  );
}
