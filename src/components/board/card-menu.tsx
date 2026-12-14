import { useState } from 'react';
import { ActionSheetIOS, Modal, Pressable, ScrollView, Text, View } from 'react-native';

import type { BoardCard, BoardList } from '@/src/lib/board-rows';

type MenuActions = {
  onOpen: (card: BoardCard) => void;
  onMove: (card: BoardCard, listId: string) => void;
};

/** iOS: zweistufiges System-ActionSheet (Aktion, dann Ziel-List). */
export function showCardMenuIOS(card: BoardCard, lists: BoardList[], { onOpen, onMove }: MenuActions) {
  ActionSheetIOS.showActionSheetWithOptions(
    { title: card.title, options: ['Öffnen', 'Verschieben nach…', 'Abbrechen'], cancelButtonIndex: 2 },
    (index) => {
      if (index === 0) onOpen(card);
      if (index !== 1) return;
      const targets = lists.filter((list) => list.id !== card.list_id);
      ActionSheetIOS.showActionSheetWithOptions(
        { title: 'Verschieben nach', options: [...targets.map((list) => list.title), 'Abbrechen'], cancelButtonIndex: targets.length },
        (targetIndex) => {
          const target = targets[targetIndex];
          if (target) onMove(card, target.id);
        },
      );
    },
  );
}

type CardMenuModalProps = MenuActions & {
  card: BoardCard | null;
  lists: BoardList[];
  onClose: () => void;
};

/** Android und Web: einfaches Modal-Menü, gleiche zwei Stufen wie auf iOS. */
export function CardMenuModal({ card, lists, onOpen, onMove, onClose }: CardMenuModalProps) {
  const [step, setStep] = useState<'actions' | 'lists'>('actions');

  function close() {
    setStep('actions');
    onClose();
  }

  const targets = card ? lists.filter((list) => list.id !== card.list_id) : [];

  return (
    <Modal visible={!!card} transparent animationType="fade" onRequestClose={close}>
      <Pressable accessibilityLabel="Menü schließen" onPress={close} className="flex-1 justify-end bg-black/40 p-4">
        {/* Klicks im Menü nicht an den Hintergrund durchreichen. */}
        <Pressable onPress={() => undefined} className="max-h-[70%] overflow-hidden rounded-xl bg-background">
          <Text className="border-b border-border px-4 py-3 text-sm text-muted-foreground" numberOfLines={2}>
            {step === 'actions' ? card?.title : 'Verschieben nach'}
          </Text>
          <ScrollView>
            {step === 'actions' ? (
              <>
                <MenuItem
                  label="Öffnen"
                  onPress={() => {
                    if (card) onOpen(card);
                    close();
                  }}
                />
                <MenuItem label="Verschieben nach…" onPress={() => setStep('lists')} disabled={targets.length === 0} />
              </>
            ) : (
              targets.map((list) => (
                <MenuItem
                  key={list.id}
                  label={list.title}
                  onPress={() => {
                    if (card) onMove(card, list.id);
                    close();
                  }}
                />
              ))
            )}
          </ScrollView>
          <View className="border-t border-border">
            <MenuItem label="Abbrechen" onPress={close} muted />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function MenuItem({ label, onPress, disabled, muted }: { label: string; onPress: () => void; disabled?: boolean; muted?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      className={`min-h-12 justify-center px-4 active:bg-muted ${disabled ? 'opacity-40' : ''}`}
    >
      <Text className={`text-base ${muted ? 'text-muted-foreground' : 'text-foreground'}`}>{label}</Text>
    </Pressable>
  );
}
