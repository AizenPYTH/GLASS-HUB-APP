import { useId } from 'react';
import { View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { makeStyles } from '../theme/theme';
import { spacing } from '../theme/tokens';
import { Text } from './text';

/** Emblème GlassHub (identique à l'icône de l'app) : une protection de verre au liseré bleu électrique. */
export function LogoMark({ size = 40 }: { size?: number }) {
  // Identifiants uniques : un même id répété (ou défini dans un écran masqué) n'est pas rendu par
  // certains navigateurs.
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const bg = `gh-bg-${uid}`;
  const frame = `gh-frame-${uid}`;
  const shine = `gh-shine-${uid}`;
  const reflet = `gh-reflet-${uid}`;
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48" accessibilityLabel="GlassHub">
      <Defs>
        <LinearGradient id={bg} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#14254F" />
          <Stop offset="1" stopColor="#07080A" />
        </LinearGradient>
        <LinearGradient id={frame} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#5A8CFF" />
          <Stop offset="1" stopColor="#2347D9" />
        </LinearGradient>
        <LinearGradient id={shine} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#FFFFFF" stopOpacity="0.85" />
          <Stop offset="1" stopColor="#FFFFFF" stopOpacity="0.1" />
        </LinearGradient>
        {/* Reflet « Cristal » : bande diagonale à 115°, reprise sur l'Ardoise. */}
        <LinearGradient id={reflet} x1="0.05" y1="0.29" x2="0.95" y2="0.71">
          <Stop offset="0.4" stopColor="#FFFFFF" stopOpacity="0" />
          <Stop offset="0.49" stopColor="#FFFFFF" stopOpacity="0.1" />
          <Stop offset="0.56" stopColor="#FFFFFF" stopOpacity="0.02" />
          <Stop offset="0.62" stopColor="#FFFFFF" stopOpacity="0" />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="48" height="48" rx="12" fill={`url(#${bg})`} />
      <Rect x="0" y="0" width="48" height="48" rx="12" fill={`url(#${reflet})`} />
      <Rect
        x="14"
        y="8.5"
        width="20"
        height="31"
        rx="4.5"
        fill="#2F6BFF"
        fillOpacity="0.22"
        stroke={`url(#${frame})`}
        strokeWidth="2.2"
      />
      <Path d="M16.5 14 L19 11 L31.5 32 L29.5 35.5 Z" fill={`url(#${shine})`} />
    </Svg>
  );
}

/** Logo complet : emblème + « GlassHub » + mention PRO. */
export function Logo({ size = 40, showPro = true }: { size?: number; showPro?: boolean }) {
  const styles = useStyles();
  return (
    <View style={styles.row} accessible accessibilityLabel="GlassHub Pro">
      <LogoMark size={size} />
      <Text variant="title2" style={{ fontSize: size * 0.55, lineHeight: size * 0.7 }}>
        GlassHub
      </Text>
      {showPro ? (
        <View style={styles.pro}>
          <Text variant="caption" color="accentText">
            PRO
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm + 2 },
  pro: {
    borderWidth: 1,
    borderColor: colors.accentBorder,
    backgroundColor: colors.accentSoft,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
}));
