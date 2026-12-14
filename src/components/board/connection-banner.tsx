import { Text, View } from 'react-native';

/** Dezenter Hinweis, wenn die Live-Verbindung seit ≥ 2 s fehlt. */
export function ConnectionBanner() {
  return (
    <View className="border-b border-border bg-muted px-4 py-2">
      <Text accessibilityRole="alert" accessibilityLiveRegion="polite" className="text-sm text-muted-foreground">
        Keine Live-Verbindung. Änderungen von anderen Geräten erscheinen später.
      </Text>
    </View>
  );
}
