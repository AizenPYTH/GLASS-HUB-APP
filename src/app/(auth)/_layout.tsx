import { Stack } from 'expo-router';

import { AuthSplit } from '@/features/auth/auth-split';
import { useTheme } from '@/ui';

export const unstable_settings = { anchor: 'welcome' };

/**
 * Site (> 860 px) : écran partagé 50/50. À gauche l'ardoise (reflet lent), le logo et l'accueil ;
 * à droite les écrans existants (bienvenue, code boutique, connexion…) sur 400 px.
 * Sous 860 px et sur iPhone : les écrans seuls, comme avant.
 */
export default function AuthLayout() {
  const { colors } = useTheme();
  return (
    <AuthSplit>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
          animation: 'slide_from_right',
        }}
      />
    </AuthSplit>
  );
}
