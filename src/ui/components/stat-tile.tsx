import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { makeStyles } from '../theme/theme';
import { motion, radius, spacing, type ColorToken } from '../theme/tokens';
import { Text } from './text';

export type StatTileProps = {
  label: string;
  value: string;
  tone?: 'default' | 'success' | 'warning' | 'danger';
  caption?: string;
};

const toneColor: Record<NonNullable<StatTileProps['tone']>, ColorToken> = {
  default: 'text',
  success: 'success',
  warning: 'warning',
  danger: 'danger',
};

/** Entier affiché avec séparateurs de milliers (« 1 234 ») ; null si la valeur n'est pas un entier. */
function parseCount(value: string): number | null {
  const digits = value.replace(/[\s  ]/g, '');
  return /^\d{1,7}$/.test(digits) ? Number(digits) : null;
}

/**
 * Compteur animé (320 ms) au premier affichage d'une valeur entière ; les mises à jour suivantes
 * (actualisation, vente) s'affichent directement. Aucune animation si « Réduire les animations »
 * est activé. VoiceOver lit toujours la valeur finale.
 */
function useCountUp(value: string): string {
  const reduceMotion = useReducedMotion();
  const target = parseCount(value);
  const [frame, setFrame] = useState<{ target: number; shown: number } | null>(null);
  const [settled, setSettled] = useState(false);
  const animate = target !== null && target > 0 && !reduceMotion && !settled;

  useEffect(() => {
    if (!animate || target === null) return undefined;
    const start = Date.now();
    let handle = 0;
    const tick = () => {
      const progress = Math.min(1, (Date.now() - start) / motion.slow);
      const eased = 1 - (1 - progress) ** 3;
      setFrame({ target, shown: Math.round(target * eased) });
      if (progress < 1) handle = requestAnimationFrame(tick);
      else setSettled(true);
    };
    handle = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(handle);
  }, [animate, target]);

  if (!animate || target === null) return value;
  const shown = frame && frame.target === target ? frame.shown : 0;
  return shown === target ? value : new Intl.NumberFormat('fr-FR').format(shown);
}

/** Indicateur chiffré (stock, ruptures, ventes…) : valeur en chiffres à chasse fixe. */
export function StatTile({ label, value, tone = 'default', caption }: StatTileProps) {
  const styles = useStyles();
  const display = useCountUp(value);
  return (
    <View style={styles.tile} accessible accessibilityLabel={`${label} : ${value}`}>
      <Text variant="caption" color="textTertiary" numberOfLines={1}>
        {label}
      </Text>
      <Text variant="stat" color={toneColor[tone]} numberOfLines={1} adjustsFontSizeToFit>
        {display}
      </Text>
      {caption ? (
        <Text variant="footnote" color="textSecondary" numberOfLines={2}>
          {caption}
        </Text>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles(({ colors, shadows, isDark }) => ({
  tile: {
    flex: 1,
    minWidth: 140,
    gap: spacing.xs + 2,
    padding: spacing.lg,
    borderRadius: radius.card,
    backgroundColor: colors.surface,
    borderWidth: isDark ? StyleSheet.hairlineWidth : 0,
    borderColor: colors.border,
    ...shadows.card,
  },
}));
