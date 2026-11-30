import { ChevronRight, type LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { colors, radius, spacing } from '../theme/tokens';
import { PressableScale } from './pressable-scale';
import { Text } from './text';

export type ListRowProps = {
  title: string;
  subtitle?: string;
  icon?: LucideIcon;
  trailing?: ReactNode;
  onPress?: () => void;
  destructive?: boolean;
  showChevron?: boolean;
  /** Libellé VoiceOver ; par défaut titre + sous-titre (préciser si un badge porte l'information). */
  accessibilityLabel?: string;
  testID?: string;
};

export function ListRow({
  title,
  subtitle,
  icon: Icon,
  trailing,
  onPress,
  destructive,
  showChevron = !!onPress,
  accessibilityLabel,
  testID,
}: ListRowProps) {
  const content = (
    <View style={styles.row}>
      {Icon ? (
        <View style={[styles.iconWrap, destructive ? styles.iconDanger : null]}>
          <Icon size={18} color={destructive ? colors.danger : colors.accentText} />
        </View>
      ) : null}
      <View style={styles.texts}>
        <Text variant="bodyStrong" color={destructive ? 'danger' : 'text'} numberOfLines={1}>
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
      pressedScale={0.99}
      accessibilityLabel={accessibilityLabel ?? (subtitle ? `${title}, ${subtitle}` : title)}
      testID={testID}>
      {content}
    </PressableScale>
  );
}

/** Groupe de lignes dans une carte, séparées par de fins traits. */
export function ListGroup({ children, title }: { children: ReactNode; title?: string }) {
  const items = Array.isArray(children) ? children.filter(Boolean) : [children];
  return (
    <View style={styles.groupContainer}>
      {title ? (
        <Text variant="caption" color="textTertiary" style={styles.groupTitle}>
          {title}
        </Text>
      ) : null}
      <View style={styles.group}>
        {items.map((child, index) => (
          <View key={index}>
            {index > 0 ? <View style={styles.separator} /> : null}
            {child}
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 56,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  iconWrap: {
    width: 34,
    height: 34,
    borderRadius: radius.sm + 2,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconDanger: { backgroundColor: colors.dangerSoft },
  texts: { flex: 1, gap: 2 },
  groupContainer: { gap: spacing.sm },
  groupTitle: { paddingHorizontal: spacing.xs },
  group: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  separator: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginLeft: 62 },
});
