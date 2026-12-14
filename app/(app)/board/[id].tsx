import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import ReorderableList, { type ReorderableListReorderEvent } from 'react-native-reorderable-list';

import { CardMenuModal, showCardMenuIOS } from '@/src/components/board/card-menu';
import { CardRow } from '@/src/components/board/card-row';
import { ConnectionBanner } from '@/src/components/board/connection-banner';
import { ListHeader } from '@/src/components/board/list-header';
import { QuickAddRow } from '@/src/components/board/quick-add-row';
import { Button } from '@/src/components/ui/button';
import { useBoard } from '@/src/hooks/use-board';
import { useBoardRealtime } from '@/src/hooks/use-board-realtime';
import { resolveDrop, type BoardCard, type BoardList, type Row } from '@/src/lib/board-rows';

export default function BoardScreen() {
  const { id, title: initialTitle } = useLocalSearchParams<{ id: string; title?: string }>();
  const {
    status,
    title,
    lists,
    rows,
    isRefreshing,
    notice,
    refresh,
    retry,
    quickAdd,
    moveCard,
    moveCardToEnd,
    deleteList,
    resetRows,
    applyRemote,
    refetch,
  } = useBoard(id);
  // Live-Änderungen aus dem Web oder von anderen Geräten (Spec 06).
  const showConnectionBanner = useBoardRealtime(id, { onEvents: applyRemote, onSubscribed: refetch });
  const [menuCard, setMenuCard] = useState<BoardCard | null>(null);

  const openCard = useCallback((card: BoardCard) => {
    router.push({ pathname: '/card/[id]', params: { id: card.id } });
  }, []);

  const moveToList = useCallback((card: BoardCard, listId: string) => void moveCardToEnd(card.id, listId), [moveCardToEnd]);

  const openMenu = useCallback(
    (card: BoardCard) => {
      if (Platform.OS === 'ios') showCardMenuIOS(card, lists, { onOpen: openCard, onMove: moveToList });
      else setMenuCard(card);
    },
    [lists, moveToList, openCard],
  );

  const handleReorder = useCallback(
    ({ from, to }: ReorderableListReorderEvent) => {
      const target = resolveDrop(rows, from, to);
      if (target) void moveCard(target.cardId, target.listId, target.prevId, target.nextId);
      // Immer neu ausgeben: bei verworfenem Drop (über dem ersten Header) oder unveränderten Nachbarn
      // ändert sich der State nicht, die Liste muss trotzdem auf den echten Stand zurückschnappen.
      resetRows();
    },
    [moveCard, resetRows, rows],
  );

  const openGenerate = useCallback(
    (listId: string, listTitle: string) => {
      router.push({ pathname: '/generate', params: { boardId: id, listId, listTitle } });
    },
    [id],
  );

  /** Wie im Web: leere Lists ohne Rückfrage löschen, sonst mit Kartenzahl nachfragen. */
  const confirmDeleteList = useCallback(
    (list: BoardList, count: number) => {
      const remove = () => void deleteList(list.id);
      if (count === 0) {
        remove();
        return;
      }
      const cardsLabel = count === 1 ? '1 Karte' : `${count} Karten`;
      const message = `Die Liste enthält ${cardsLabel}. Alle Karten werden mitgelöscht. Das lässt sich nicht rückgängig machen.`;
      if (Platform.OS === 'web') {
        if (window.confirm(`Liste „${list.title}“ löschen?\n\n${message}`)) remove();
        return;
      }
      Alert.alert(`Liste „${list.title}“ löschen?`, message, [
        { text: 'Abbrechen', style: 'cancel' },
        { text: 'Endgültig löschen', style: 'destructive', onPress: remove },
      ]);
    },
    [deleteList],
  );

  const openListMenu = useCallback(
    (list: BoardList, count: number) => {
      if (Platform.OS === 'web') {
        confirmDeleteList(list, Math.max(count, 1));
        return;
      }
      Alert.alert(`Liste „${list.title}“`, undefined, [
        { text: 'Abbrechen', style: 'cancel' },
        { text: 'Umbenennen', onPress: () => router.push({ pathname: '/list', params: { listId: list.id, title: list.title } }) },
        { text: 'Liste löschen', style: 'destructive', onPress: () => confirmDeleteList(list, count) },
      ]);
    },
    [confirmDeleteList],
  );

  const openNewList = useCallback(() => router.push({ pathname: '/list', params: { boardId: id } }), [id]);

  const renderItem = useCallback(
    ({ item }: { item: Row }) => {
      if (item.kind === 'header') {
        return (
          <ListHeader
            title={item.list.title}
            count={item.count}
            onGenerate={() => openGenerate(item.list.id, item.list.title)}
            onMenu={() => openListMenu(item.list, item.count)}
          />
        );
      }
      if (item.kind === 'quick-add') return <QuickAddRow listId={item.listId} onAdd={quickAdd} />;
      return <CardRow card={item.card} onOpen={openCard} onMenu={openMenu} />;
    },
    [openCard, openGenerate, openListMenu, openMenu, quickAdd],
  );

  // Pull-to-Refresh nur auf iOS: auf Android blockiert ein refreshControl mit Gesture Handler 3 das Ziehen
  // (react-native-reorderable-list Issue #78, Stand 0.18.3). Dort gibt es stattdessen einen Knopf im Header.
  const usePullToRefresh = Platform.OS === 'ios';

  const header = (
    <Stack.Screen
      options={{
        title: title || initialTitle || '',
        headerRight:
          usePullToRefresh || status !== 'ready'
            ? undefined
            : () =>
                isRefreshing ? (
                  <ActivityIndicator accessibilityLabel="Board wird aktualisiert" style={styles.headerSpinner} />
                ) : (
                  <Pressable accessibilityRole="button" accessibilityLabel="Board aktualisieren" onPress={refresh} hitSlop={8} className="px-2">
                    <Text className="text-2xl leading-7 text-foreground">↻</Text>
                  </Pressable>
                ),
      }}
    />
  );

  if (status === 'loading') {
    return (
      <View className="flex-1 items-center justify-center bg-background">
        {header}
        <ActivityIndicator size="large" accessibilityLabel="Board wird geladen" />
      </View>
    );
  }

  if (status === 'missing' || status === 'error') {
    return (
      <View className="flex-1 items-center justify-center gap-4 bg-background p-6">
        {header}
        <Text accessibilityRole="alert" className="text-center text-base text-muted-foreground">
          {status === 'missing' ? 'Dieses Board wurde nicht gefunden.' : 'Board konnte nicht geladen werden.'}
        </Text>
        {status === 'error' ? <Button title="Erneut versuchen" onPress={retry} /> : null}
      </View>
    );
  }

  return (
    <KeyboardAvoidingView className="flex-1 bg-background" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {header}
      {showConnectionBanner ? <ConnectionBanner /> : null}
      {notice ? (
        <View className="border-b border-border bg-secondary px-4 py-2">
          <Text accessibilityRole="alert" accessibilityLiveRegion="polite" className="text-sm text-destructive">
            {notice}
          </Text>
        </View>
      ) : null}
      <ReorderableList
        data={rows}
        keyExtractor={(row) => row.key}
        renderItem={renderItem}
        onReorder={handleReorder}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.content}
        refreshControl={usePullToRefresh ? <RefreshControl refreshing={isRefreshing} onRefresh={refresh} /> : undefined}
        ListFooterComponent={
          <Pressable
            accessibilityRole="button"
            onPress={openNewList}
            className="mt-6 items-center rounded-lg border border-dashed border-border py-3 active:bg-muted"
          >
            <Text className="text-base text-muted-foreground">+ Liste hinzufügen</Text>
          </Pressable>
        }
      />
      {Platform.OS !== 'ios' ? (
        <CardMenuModal card={menuCard} lists={lists} onOpen={openCard} onMove={moveToList} onClose={() => setMenuCard(null)} />
      ) : null}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  // Abstand per Padding in den Zeilen-Wrappern statt `gap`, damit die Drag-Berechnung der Library exakt bleibt.
  content: { padding: 16, paddingBottom: 48 },
  headerSpinner: { paddingHorizontal: 8 },
});
