import { useState } from 'react';
import { Alert, Text, View } from 'react-native';

import { Button } from '@/src/components/ui/button';
import { supabase } from '@/src/lib/supabase';

export default function BoardsPlaceholderScreen() {
  const [loading, setLoading] = useState(false);

  async function signOut() {
    setLoading(true);
    const { error } = await supabase.auth.signOut({ scope: 'local' });
    setLoading(false);
    if (error) Alert.alert('Abmelden fehlgeschlagen', 'Bitte versuche es erneut.');
  }

  return (
    <View className="flex-1 items-center justify-center gap-6 bg-background p-6">
      <Text className="text-3xl font-bold text-foreground">Boards</Text>
      <Text className="text-center text-base text-muted-foreground">Deine Boards erscheinen hier.</Text>
      <Button title="Abmelden" variant="ghost" loading={loading} onPress={signOut} />
    </View>
  );
}
