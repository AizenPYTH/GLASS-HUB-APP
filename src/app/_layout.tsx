import { QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import {
  DarkTheme,
  DefaultTheme,
  Stack,
  ThemeProvider as NavigationThemeProvider,
} from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { SessionRevokedWatcher } from '@/features/auth/session-revoked-watcher';
import { SessionProvider, useSession } from '@/features/auth/session-provider';
import { ConfigurationRequired } from '@/features/system/configuration-required';
import { env } from '@/lib/env';
import { queryClient } from '@/lib/query-client';
import { ThemeProvider, ToastProvider, useTheme, type Theme } from '@/ui';
import { appFonts } from '@/ui/theme/fonts';

void SplashScreen.preventAutoHideAsync();

/** Thème des écrans de navigation (fonds pendant les transitions), assorti au thème actif. */
function navigationTheme(theme: Theme) {
  const base = theme.isDark ? DarkTheme : DefaultTheme;
  return {
    ...base,
    colors: {
      ...base.colors,
      primary: theme.colors.accent,
      background: theme.colors.background,
      card: theme.colors.surface,
      text: theme.colors.text,
      border: theme.colors.border,
      notification: theme.colors.danger,
    },
  };
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(appFonts);
  const ready = fontsLoaded || !!fontError;

  if (!ready) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemeProvider>
        <ThemedRoot />
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}

function ThemedRoot() {
  const theme = useTheme();
  return (
    <NavigationThemeProvider value={navigationTheme(theme)}>
      <StatusBar style={theme.isDark ? 'light' : 'dark'} />
      {env.isSupabaseConfigured ? (
        <QueryClientProvider client={queryClient}>
          <SessionProvider>
            <ToastProvider>
              <RootNavigator />
            </ToastProvider>
          </SessionProvider>
        </QueryClientProvider>
      ) : (
        <ConfigurationRequired onReady={() => void SplashScreen.hideAsync()} />
      )}
    </NavigationThemeProvider>
  );
}

function RootNavigator() {
  const { colors } = useTheme();
  const { status, context, contextLoading, isPlatformStaff } = useSession();
  const signedIn = status === 'signedIn';
  // Première connexion : tant que le code provisoire n'est pas remplacé, seul cet écran s'ouvre.
  const mustChangePassword = signedIn && !!context?.account?.must_change_password;
  const hasWorkspace = isPlatformStaff || (context?.memberships.length ?? 0) > 0;
  const workspaceReady = signedIn && context !== null && hasWorkspace && !mustChangePassword;

  // Démarrage à froid : on attend la session ET le contexte (boutiques, rôles) avant de monter la
  // navigation, sinon les gardes redirigent trop tôt et un lien profond (fiche, QR…) serait perdu.
  const booting = status === 'loading' || (signedIn && contextLoading);
  const [booted, setBooted] = useState(false);
  if (!booting && !booted) setBooted(true);

  useEffect(() => {
    if (!booting) void SplashScreen.hideAsync();
  }, [booting]);

  // La surveillance des sessions révoquées est active dès le démarrage : au démarrage à froid,
  // c'est souvent la première requête (contexte) qui apprend que la session a été fermée.
  if (!booted) return <SessionRevokedWatcher />;

  return (
    <>
      <SessionRevokedWatcher />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
          animation: 'fade',
        }}>
        {/* Redirections explicites : on ne dépend jamais du « premier écran disponible ». */}
        <Stack.Protected guard={!signedIn} redirectTo="/">
          <Stack.Screen name="(auth)" />
        </Stack.Protected>

        <Stack.Protected
          guard={workspaceReady}
          redirectTo={!signedIn ? '/welcome' : mustChangePassword ? '/first-login' : '/pending'}>
          <Stack.Screen name="(app)" />
        </Stack.Protected>

        <Stack.Protected guard={mustChangePassword} redirectTo="/">
          <Stack.Screen name="first-login" />
        </Stack.Protected>

        <Stack.Protected guard={signedIn && !mustChangePassword && !workspaceReady} redirectTo="/">
          <Stack.Screen name="pending" />
        </Stack.Protected>

        {/* Toujours accessibles : scan du QR commun et lien de connexion (glasshub://connexion). */}
        <Stack.Screen
          name="scan"
          options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }}
        />
        <Stack.Screen name="connexion" />
      </Stack>
    </>
  );
}
