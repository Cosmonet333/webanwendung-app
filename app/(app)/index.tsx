import { Stack, router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Platform, Pressable, RefreshControl, Text, View } from 'react-native';

import { BoardRow } from '@/src/components/board-row';
import { EmptyState } from '@/src/components/empty-state';
import { Button } from '@/src/components/ui/button';
import { useBoards } from '@/src/hooks/use-boards';
import { supabase } from '@/src/lib/supabase';

export default function BoardsScreen() {
  const { boards, isLoading, isRefreshing, error, refresh, retry } = useBoards();
  const [signingOut, setSigningOut] = useState(false);

  const openNewBoard = () => router.push('/new-board');

  async function signOut() {
    if (signingOut) return;
    setSigningOut(true);
    // Nur lokal abmelden: die Web-Session desselben Users bleibt gültig.
    const { error: signOutError } = await supabase.auth.signOut({ scope: 'local' });
    setSigningOut(false);
    if (signOutError) {
      if (Platform.OS === 'web') window.alert('Abmelden fehlgeschlagen. Bitte versuche es erneut.');
      else Alert.alert('Abmelden fehlgeschlagen', 'Bitte versuche es erneut.');
    }
  }

  const header = (
    <Stack.Screen
      options={{
        headerLeft: () => (
          <Pressable accessibilityRole="button" onPress={signOut} disabled={signingOut} hitSlop={8} className="px-2 py-1">
            <Text className="text-base text-foreground">{signingOut ? 'Abmelden …' : 'Abmelden'}</Text>
          </Pressable>
        ),
        headerRight: () => (
          <Pressable accessibilityRole="button" accessibilityLabel="Board anlegen" onPress={openNewBoard} hitSlop={8} className="px-2">
            <Text className="text-3xl font-light leading-8 text-foreground">+</Text>
          </Pressable>
        ),
      }}
    />
  );

  if (isLoading) {
    return (
      <View className="flex-1 items-center justify-center bg-background">
        {header}
        <ActivityIndicator size="large" accessibilityLabel="Boards werden geladen" />
      </View>
    );
  }

  if (error && boards.length === 0) {
    return (
      <View className="flex-1 items-center justify-center gap-4 bg-background p-6">
        {header}
        <Text accessibilityRole="alert" className="text-center text-base text-destructive">{error}</Text>
        <Button title="Erneut versuchen" onPress={retry} />
      </View>
    );
  }

  return (
    <View className="flex-1 bg-background">
      {header}
      <FlatList
        data={boards}
        keyExtractor={(board) => board.id}
        renderItem={({ item }) => (
          <BoardRow title={item.title} onPress={() => router.push({ pathname: '/board/[id]', params: { id: item.id, title: item.title } })} />
        )}
        contentContainerClassName="flex-grow gap-3 p-4"
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={refresh} />}
        ListHeaderComponent={error ? <Text accessibilityRole="alert" className="text-sm text-destructive">{error}</Text> : undefined}
        ListEmptyComponent={
          <EmptyState title="Noch keine Boards" description="Lege dein erstes Board an." actionTitle="Board anlegen" onAction={openNewBoard} />
        }
      />
    </View>
  );
}
