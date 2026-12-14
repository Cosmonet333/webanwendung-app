import { Text, View } from 'react-native';

// Platzhalter bis Spec 04 (Card-Detail). Existiert, damit der Tap aus dem Board-Screen eine gültige Route hat.
export default function CardScreen() {
  return (
    <View className="flex-1 items-center justify-center bg-background p-6">
      <Text className="text-center text-base text-muted-foreground">Die Kartendetails folgen mit dem nächsten Ausbauschritt.</Text>
    </View>
  );
}
