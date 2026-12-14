import { Stack } from 'expo-router';

export default function AppLayout() {
  return (
    <Stack screenOptions={{ headerShown: true }}>
      <Stack.Screen name="index" options={{ title: 'Boards' }} />
      <Stack.Screen name="new-board" options={{ title: 'Neues Board', presentation: 'modal' }} />
      <Stack.Screen name="board/[id]" options={{ title: '' }} />
      <Stack.Screen name="card/[id]" options={{ title: 'Karte', presentation: 'modal' }} />
      <Stack.Screen name="list" options={{ title: 'Liste', presentation: 'modal' }} />
      <Stack.Screen name="generate" options={{ title: 'Vorschläge', presentation: 'modal' }} />
    </Stack>
  );
}
