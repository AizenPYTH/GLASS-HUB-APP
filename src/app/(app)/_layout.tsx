import { Stack } from 'expo-router';

import { useSession } from '@/features/auth/session-provider';
import { useTheme } from '@/ui';

export const unstable_settings = { anchor: '(tabs)' };

export default function AppLayout() {
  const { isPlatformStaff } = useSession();
  const { colors } = useTheme();

  return (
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
  );
}
