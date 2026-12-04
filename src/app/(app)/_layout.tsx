import { Stack, router } from 'expo-router';
import { useEffect } from 'react';

import { useSession } from '@/features/auth/session-provider';
import { takeTeamOnboarding } from '@/features/team/onboarding';
import { useTheme } from '@/ui';

export const unstable_settings = { anchor: '(tabs)' };

export default function AppLayout() {
  const { isPlatformStaff } = useSession();
  const { colors } = useTheme();

  return (
    <>
      <TeamOnboardingGate />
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
    </>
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
