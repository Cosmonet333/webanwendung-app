import { Text, View } from 'react-native';

import { Button } from '@/src/components/ui/button';

type EmptyStateProps = {
  icon?: string;
  title: string;
  description?: string;
  actionTitle?: string;
  onAction?: () => void;
};

/** Hinweis für leere Bereiche mit optionaler Handlung (wiederverwendbar für Boards, Lists, Cards). */
export function EmptyState({ icon = '📋', title, description, actionTitle, onAction }: EmptyStateProps) {
  return (
    <View className="flex-1 items-center justify-center gap-3 p-6">
      <Text className="text-5xl" accessibilityElementsHidden importantForAccessibility="no">
        {icon}
      </Text>
      <Text className="text-center text-xl font-semibold text-foreground">{title}</Text>
      {description ? <Text className="text-center text-base text-muted-foreground">{description}</Text> : null}
      {actionTitle && onAction ? <Button title={actionTitle} onPress={onAction} className="mt-2 self-stretch" /> : null}
    </View>
  );
}
