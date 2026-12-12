import { Text, View } from 'react-native';

// Phase-0b-Testview: prüft den Token-Sync zu Web (bg-background, text-foreground, primary, accent, border, radius).
export default function TabOneScreen() {
  return (
    <View className="flex-1 items-center justify-center gap-4 bg-background p-6">
      <Text className="text-2xl font-bold text-foreground">Flow Board</Text>
      <View className="w-full rounded-lg border border-border bg-card p-4">
        <Text className="text-foreground">Card auf bg-card mit border-border und rounded-lg</Text>
      </View>
      <View className="rounded-lg bg-primary px-4 py-3">
        <Text className="font-semibold text-primary-foreground">Primary-Button</Text>
      </View>
      <View className="rounded-lg bg-accent px-4 py-3">
        <Text className="text-accent-foreground">Accent-Fläche</Text>
      </View>
    </View>
  );
}
