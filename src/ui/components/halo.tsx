import { useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';

import { useTheme } from '../theme/theme';

/**
 * Halo lumineux en haut d'écran (connexion, accueil, activation) : un dégradé radial très doux de
 * bleu électrique, ou de violet pour l'espace SNOWOLF. Purement décoratif.
 */
export function Halo({
  tone = 'accent',
  height = 420,
}: {
  tone?: 'accent' | 'admin';
  height?: number;
}) {
  const { colors, isDark } = useTheme();
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const color = tone === 'admin' ? colors.adminSolid : colors.accent;
  return (
    <View
      pointerEvents="none"
      style={[styles.halo, { height }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      <Svg width="100%" height="100%">
        <Defs>
          <RadialGradient id={id} cx="50%" cy="0%" rx="75%" ry="85%" fx="50%" fy="0%">
            <Stop offset="0" stopColor={color} stopOpacity={isDark ? 0.32 : 0.2} />
            <Stop offset="0.55" stopColor={color} stopOpacity={isDark ? 0.08 : 0.05} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  halo: { position: 'absolute', top: 0, left: 0, right: 0 },
});
