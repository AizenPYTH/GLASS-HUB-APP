import { QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';

import { SessionRevokedWatcher } from '@/features/auth/session-revoked-watcher';
import { SessionProvider, useSession } from '@/features/auth/session-provider';
import { ConfigurationRequired } from '@/features/system/configuration-required';
import { env } from '@/lib/env';
import { queryClient } from '@/lib/query-client';
import { colors, ToastProvider } from '@/ui';
import { appFonts } from '@/ui/theme/fonts';

void SplashScreen.preventAutoHideAsync();

const navigationTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: colors.accent,
    background: colors.background,
    card: colors.surface,
    text: colors.text,
    border: colors.border,
    notification: colors.danger,
  },
};

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(appFonts);
  const ready = fontsLoaded || !!fontError;

  if (!ready) return null;

  return (
    <ThemeProvider value={navigationTheme}>
      <StatusBar style="light" />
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
    </ThemeProvider>
  );
}

function RootNavigator() {
  const { status, context, contextLoading, isPlatformStaff } = useSession();
  const signedIn = status === 'signedIn';
  const hasWorkspace = isPlatformStaff || (context?.memberships.length ?? 0) > 0;
  const workspaceReady = signedIn && context !== null && hasWorkspace;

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

        <Stack.Protected guard={workspaceReady} redirectTo={signedIn ? '/pending' : '/welcome'}>
          <Stack.Screen name="(app)" />
        </Stack.Protected>

        <Stack.Protected guard={signedIn && !workspaceReady} redirectTo="/">
          <Stack.Screen name="pending" />
        </Stack.Protected>

        {/* Toujours accessibles : scan de présentoir, liens reçus par e-mail, mot de passe. */}
        <Stack.Screen
          name="scan"
          options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }}
        />
        <Stack.Screen name="d/[token]" />
        <Stack.Screen name="auth/callback" />
        <Stack.Screen name="set-password" options={{ animation: 'slide_from_right' }} />
      </Stack>
    </>
  );
}
