import { Text, View } from 'react-native';

type ListHeaderProps = { title: string; count: number };

/** Abschnittskopf einer List. Nicht ziehbar. */
export function ListHeader({ title, count }: ListHeaderProps) {
  return (
    <View accessibilityRole="header" className="flex-row items-baseline gap-2 px-1 pb-1 pt-4">
      <Text className="shrink text-lg font-semibold text-foreground" numberOfLines={1}>
        {title}
      </Text>
      <Text className="text-sm text-muted-foreground" accessibilityLabel={`${count} Karten`}>
        {count}
      </Text>
    </View>
  );
}
