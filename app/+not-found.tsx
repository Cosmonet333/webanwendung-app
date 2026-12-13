import { Link, Stack } from 'expo-router';
import { Text, View } from 'react-native';

export default function NotFoundScreen() {
  return (
    <View className="flex-1 items-center justify-center gap-4 bg-background p-6">
      <Stack.Screen options={{ title: 'Seite nicht gefunden' }} />
      <Text className="text-xl font-bold text-foreground">Diese Seite gibt es nicht.</Text>
      <Link href="/" className="text-accent-foreground font-semibold">Zur Startseite</Link>
    </View>
  );
}
