import { router } from 'expo-router';
import { ArrowLeft } from 'lucide-react-native';
import { StyleSheet } from 'react-native';

import { PressableScale, ScreenHeader, colors, spacing } from '@/ui';

export function AdminHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <>
      <PressableScale onPress={() => router.back()} accessibilityLabel="Retour" style={styles.back}>
        <ArrowLeft size={22} color={colors.text} />
      </PressableScale>
      <ScreenHeader eyebrow="Administration SNOWOLF" title={title} subtitle={subtitle} />
    </>
  );
}

const styles = StyleSheet.create({
  back: { width: 44, height: 44, justifyContent: 'center', marginTop: spacing.sm },
});
