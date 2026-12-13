import { ActivityIndicator, Pressable, Text, type PressableProps } from 'react-native';

type ButtonProps = Omit<PressableProps, 'children'> & {
  title: string;
  variant?: 'primary' | 'ghost';
  loading?: boolean;
};

export function Button({ title, variant = 'primary', loading = false, disabled, className = '', ...props }: ButtonProps) {
  const primary = variant === 'primary';
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled || loading}
      className={`min-h-12 flex-row items-center justify-center rounded-lg px-4 ${primary ? 'bg-primary' : 'bg-transparent'} ${disabled || loading ? 'opacity-60' : ''} ${className}`}
      {...props}
    >
      {loading ? <ActivityIndicator color={primary ? '#082016' : '#222222'} /> : (
        <Text className={`text-base font-semibold ${primary ? 'text-primary-foreground' : 'text-foreground'}`}>{title}</Text>
      )}
    </Pressable>
  );
}
