import { Pressable, Text, View } from 'react-native';

type ListHeaderProps = { title: string; count: number; onGenerate?: () => void; onMenu?: () => void };

/** Abschnittskopf einer List. Nicht ziehbar. Optional KI-Vorschläge (Spec 05) und Listen-Menü. */
export function ListHeader({ title, count, onGenerate, onMenu }: ListHeaderProps) {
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
      <View className="ml-auto flex-row items-center gap-1">
        {onGenerate ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`KI-Vorschläge für ${title}`}
            onPress={onGenerate}
            hitSlop={8}
            className="rounded-md px-2 py-1 active:bg-muted"
          >
            <Text className="text-sm text-muted-foreground">✨ Vorschläge</Text>
          </Pressable>
        ) : null}
        {onMenu ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Aktionen für Liste ${title}`}
            onPress={onMenu}
            hitSlop={8}
            className="rounded-md px-2 py-1 active:bg-muted"
          >
            <Text className="text-lg leading-5 text-muted-foreground">⋯</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}
