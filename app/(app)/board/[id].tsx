import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';

import { supabase } from '@/src/lib/supabase';

// Platzhalter bis Spec 03: zeigt nur den Board-Titel. Der Titel aus den Params erscheint sofort,
// der aus der DB ist maßgeblich (z. B. bei direktem Aufruf über einen Link).
export default function BoardScreen() {
  const { id, title: initialTitle } = useLocalSearchParams<{ id: string; title?: string }>();
  const [title, setTitle] = useState(initialTitle ?? '');
  const [status, setStatus] = useState<'loading' | 'ready' | 'missing' | 'error'>('loading');

  useEffect(() => {
    let active = true;
    supabase
      .from('boards')
      .select('title')
      .eq('id', id)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!active) return;
        if (error) setStatus('error');
        else if (!data) setStatus('missing');
        else {
          setTitle(data.title);
          setStatus('ready');
        }
      });
    return () => {
      active = false;
    };
  }, [id]);

  return (
    <View className="flex-1 items-center justify-center gap-3 bg-background p-6">
      <Stack.Screen options={{ title }} />
      {status === 'loading' && !title ? <ActivityIndicator /> : null}
      {status === 'missing' ? <Text className="text-base text-muted-foreground">Dieses Board wurde nicht gefunden.</Text> : null}
      {status === 'error' ? <Text accessibilityRole="alert" className="text-base text-destructive">Board konnte nicht geladen werden.</Text> : null}
      {status === 'ready' || (status === 'loading' && title) ? (
        <Text className="text-center text-base text-muted-foreground">Listen und Karten folgen mit dem nächsten Ausbauschritt.</Text>
      ) : null}
    </View>
  );
}
