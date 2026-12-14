import { Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Platform } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import * as SplashScreen from 'expo-splash-screen';
import 'react-native-reanimated';
import '../global.css';

import { SplashScreenController } from '@/src/components/splash-screen-controller';
import { COLORS, NAVIGATION_THEME } from '@/src/lib/theme';
import { AuthProvider, useAuth } from '@/src/providers/auth-provider';

SplashScreen.preventAutoHideAsync();

export { ErrorBoundary } from 'expo-router';

export default function RootLayout() {
  return (
    // GestureHandlerRootView für das Ziehen von Cards (react-native-reorderable-list, Spec 03).
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: COLORS.background }}>
      {/* Dunkles Theme wie im Web (<html class="dark">): Kopfzeilen, Screens, Statusleiste. */}
      <ThemeProvider value={NAVIGATION_THEME}>
        <StatusBar style="light" />
        <AuthProvider>
          <SplashScreenController />
          <RootNavigator />
        </AuthProvider>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}

function RootNavigator() {
  const { session, isLoading } = useAuth();
  // Web hat keinen Splash Screen: bis die Session geladen ist nichts rendern, sonst blitzt die Anmeldung kurz auf.
  if (Platform.OS === 'web' && isLoading) return null;
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={!!session}>
        <Stack.Screen name="(app)" />
      </Stack.Protected>
      <Stack.Protected guard={!session}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
    </Stack>
  );
}
