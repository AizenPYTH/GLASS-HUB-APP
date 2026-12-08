import { Stack, router, usePathname } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';

import { useSession } from '@/features/auth/session-provider';
import { ShopSideBar } from '@/features/navigation/shop-side-bar';
import { takeTeamOnboarding } from '@/features/team/onboarding';
import { useTheme, useWebLayout } from '@/ui';

export const unstable_settings = { anchor: '(tabs)' };

export default function AppLayout() {
  const { isPlatformStaff } = useSession();
  const { colors } = useTheme();
  const { desktop } = useWebLayout();
  // Site (> 860 px) : barre latérale fixe, présente aussi sur les écrans secondaires. L'espace
  // SNOWOLF a la sienne. L'arbre reste le même quelle que soit la largeur (la pile est conservée).
  const pathname = usePathname();
  const sideBar = desktop && !pathname.startsWith('/admin');

  return (
    <View style={{ flex: 1, flexDirection: 'row', backgroundColor: colors.background }}>
      <TeamOnboardingGate />
      {sideBar ? <ShopSideBar /> : null}
      <View style={{ flex: 1 }}>
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.background },
            animation: 'slide_from_right',
          }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="product/[productId]" />
          {/* Administration SNOWOLF : réservée à l'équipe SNOWOLF (contrôle réel côté serveur). */}
          <Stack.Protected guard={isPlatformStaff}>
            <Stack.Screen name="admin" />
          </Stack.Protected>
        </Stack>
      </View>
    </View>
  );
}

/** Juste après sa première connexion, le responsable voit une fois « Invitez votre équipe ». */
function TeamOnboardingGate() {
  const { session, shop } = useSession();
  const userId = session?.user.id;
  const isOwner = !!shop?.is_owner;
  useEffect(() => {
    if (!userId || !isOwner) return;
    let active = true;
    void takeTeamOnboarding(userId).then((pending) => {
      if (pending && active) router.push('/inviter-equipe');
    });
    return () => {
      active = false;
    };
  }, [userId, isOwner]);
  return null;
}
