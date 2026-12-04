import { ChevronRight, type LucideIcon } from 'lucide-react-native';
import { Children, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { makeStyles, useTheme } from '../theme/theme';
import { radius, spacing } from '../theme/tokens';
import { Enter } from './enter';
import { PressableScale } from './pressable-scale';
import { Text } from './text';

export type ListRowProps = {
  title: string;
  subtitle?: string;
  icon?: LucideIcon;
  /** Élément de tête personnalisé (initiales…) à la place du pictogramme. */
  leading?: ReactNode;
  trailing?: ReactNode;
  onPress?: () => void;
  destructive?: boolean;
  /**
   * Couleur du pictogramme (Cristal) : neutre par défaut ; « accent » (bleu) réservé à une action,
   * « admin » (violet) dans l'espace SNOWOLF.
   */
  tone?: 'neutral' | 'accent' | 'admin';
  showChevron?: boolean;
  /** Libellé VoiceOver ; par défaut titre + sous-titre (préciser si un badge porte l'information). */
  accessibilityLabel?: string;
  testID?: string;
};

export function ListRow({
  title,
  subtitle,
  icon: Icon,
  leading,
  trailing,
  onPress,
  destructive,
  tone = 'neutral',
  showChevron = !!onPress,
  accessibilityLabel,
  testID,
}: ListRowProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  const content = (
    <View style={styles.row} testID={onPress ? undefined : testID}>
      {leading}
      {!leading && Icon ? (
        <View
          style={[
            styles.iconWrap,
            tone === 'admin' ? styles.iconAdmin : tone === 'accent' ? styles.iconAccent : null,
            destructive ? styles.iconDanger : null,
          ]}>
          <Icon
            size={18}
            color={
              destructive
                ? colors.danger
                : tone === 'admin'
                  ? colors.adminText
                  : tone === 'accent'
                    ? colors.accentText
                    : colors.textSecondary
            }
            strokeWidth={2}
          />
        </View>
      ) : null}
      <View style={styles.texts}>
        {/* Codes (commande, référence) : réduits plutôt que tronqués sur iPhone SE. */}
        <Text
          variant="bodyStrong"
          color={destructive ? 'danger' : 'text'}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.8}>
          {title}
        </Text>
        {subtitle ? (
          <Text variant="footnote" color="textSecondary" numberOfLines={2}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {trailing}
      {showChevron ? <ChevronRight size={18} color={colors.textTertiary} /> : null}
    </View>
  );
  if (!onPress) return content;
  return (
    <PressableScale
      onPress={onPress}
      pressedScale={0.985}
      accessibilityLabel={accessibilityLabel ?? (subtitle ? `${title}, ${subtitle}` : title)}
      testID={testID}>
      {content}
    </PressableScale>
  );
}

/** Groupe de lignes dans une carte (rayon 20), séparées par des traits fins ; entrée en cascade. */
export function ListGroup({ children, title }: { children: ReactNode; title?: string }) {
  const styles = useStyles();
  const items = Children.toArray(children).filter(Boolean);
  return (
    <View style={styles.groupContainer}>
      {title ? (
        <Text
          variant="caption"
          color="textTertiary"
          style={styles.groupTitle}
          accessibilityRole="header">
          {title}
        </Text>
      ) : null}
      <View style={styles.group}>
        {items.map((child, index) => (
          <Enter key={index} index={index}>
            {index > 0 ? <View style={styles.separator} /> : null}
            {child}
          </Enter>
        ))}
      </View>
    </View>
  );
}

const useStyles = makeStyles(({ colors, shadows }) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 58,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: radius.md - 1,
    backgroundColor: colors.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconDanger: { backgroundColor: colors.dangerSoft },
  iconAccent: { backgroundColor: colors.accentSoft },
  iconAdmin: { backgroundColor: colors.adminSoft },
  texts: { flex: 1, gap: 2 },
  groupContainer: { gap: spacing.sm },
  groupTitle: { paddingHorizontal: spacing.xs },
  group: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    overflow: 'hidden',
    ...shadows.card,
  },
  separator: { height: StyleSheet.hairlineWidth, backgroundColor: colors.hairline, marginLeft: 64 },
}));
