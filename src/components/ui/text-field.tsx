import { forwardRef } from 'react';
import { Text, TextInput, View, type TextInputProps } from 'react-native';
import type { ComponentRef } from 'react';

import { COLORS } from '@/src/lib/theme';

type TextFieldProps = TextInputProps & { label: string; error?: string; containerClassName?: string };

export const TextField = forwardRef<ComponentRef<typeof TextInput>, TextFieldProps>(function TextField({ label, error, className = '', containerClassName = '', ...props }, ref) {
  return (
    <View className={`gap-2 ${containerClassName}`}>
      <Text className="text-sm font-medium text-foreground">{label}</Text>
      <TextInput
        ref={ref}
        className={`min-h-12 rounded-lg border border-input bg-background px-3 text-base text-foreground ${error ? 'border-destructive' : ''} ${className}`}
        placeholderTextColor={COLORS.mutedForeground}
        accessibilityLabel={label}
        {...props}
      />
      {error ? <Text accessibilityRole="alert" className="text-sm text-destructive">{error}</Text> : null}
    </View>
  );
});
