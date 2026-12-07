import { useIsFocused } from 'expo-router';
import { useId, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';

import { makeStyles, useTheme } from '../theme/theme';
import { radius, spacing } from '../theme/tokens';
import { GlintLoop } from './glint';

/**
 * « Ardoise » (Cristal) : hero sombre identique en clair et en sombre — dégradé ardoise, halo en
 * haut à droite et reflet diagonal repris du logo. Un seul par écran (Accueil ; Admin en violet).
 * Les textes posés dessus utilisent les tokens `onSlate*` (contraste ≥ 4,5:1).
 * Atelier : le reflet passe lentement (cycle de 5 s), en pause quand l'écran n'est pas affiché et
 * absent si les animations sont réduites.
 */
export function SlateCard({
  children,
  tone = 'accent',
  style,
  testID,
}: {
  children: ReactNode;
  tone?: 'accent' | 'admin';
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  const styles = useStyles();
  const { colors } = useTheme();
  const focused = useIsFocused();
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const admin = tone === 'admin';
  const [from, to] = admin
    ? [colors.slateAdminFrom, colors.slateAdminTo]
    : [colors.slateRaised, colors.slate];
  const halo = admin ? 'rgba(123, 110, 255, 0.55)' : 'rgba(47, 107, 255, 0.5)';
  return (
    <View style={[styles.card, admin ? styles.adminShadow : styles.shadow, style]} testID={testID}>
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <Svg width="100%" height="100%" preserveAspectRatio="none">
          <Defs>
            <LinearGradient id={`slate-${uid}`} x1="0.1" y1="0" x2="0.9" y2="1">
              <Stop offset="0" stopColor={from} />
              <Stop offset="1" stopColor={to} />
            </LinearGradient>
            <RadialGradient id={`halo-${uid}`} cx="1" cy="0" rx="0.7" ry="0.8" fx="1" fy="0">
              <Stop offset="0" stopColor={halo} />
              <Stop offset="1" stopColor={halo} stopOpacity="0" />
            </RadialGradient>
            <LinearGradient id={`glint-${uid}`} x1="0" y1="0.15" x2="1" y2="0.85">
              <Stop offset="0.40" stopColor="#FFFFFF" stopOpacity="0" />
              <Stop offset="0.49" stopColor="#FFFFFF" stopOpacity="0.10" />
              <Stop offset="0.56" stopColor="#FFFFFF" stopOpacity="0.02" />
              <Stop offset="0.62" stopColor="#FFFFFF" stopOpacity="0" />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill={`url(#slate-${uid})`} />
          <Rect x="0" y="0" width="100%" height="100%" fill={`url(#halo-${uid})`} />
          <Rect x="0" y="0" width="100%" height="100%" fill={`url(#glint-${uid})`} />
        </Svg>
      </View>
      <GlintLoop paused={!focused} radius={radius.xxl} />
      {children}
    </View>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  card: {
    borderRadius: radius.xxl,
    overflow: 'hidden',
    padding: spacing.xl,
    gap: 14,
    backgroundColor: colors.slate,
  },
  shadow: {
    boxShadow: '0px 18px 36px rgba(14, 20, 36, 0.22), inset 0px 1px 0px rgba(255, 255, 255, 0.12)',
  },
  adminShadow: {
    boxShadow: '0px 18px 36px rgba(40, 30, 110, 0.28), inset 0px 1px 0px rgba(255, 255, 255, 0.12)',
  },
}));
