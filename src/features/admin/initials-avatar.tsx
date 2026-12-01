import { View } from 'react-native';

import { Text, makeStyles, radius } from '@/ui';

/** Initiales d'une boutique ou d'une personne (2 lettres), en chiffres à chasse fixe. */
export function initialsOf(name: string | null | undefined) {
  return (name ?? '')
    .split(/[\s@.\-–—]+/)
    .filter((part) => /[\p{L}\p{N}]/u.test(part))
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');
}

export function InitialsAvatar({
  name,
  tone = 'admin',
}: {
  name: string;
  tone?: 'accent' | 'admin';
}) {
  const styles = useStyles();
  return (
    <View
      style={[styles.avatar, tone === 'admin' ? styles.admin : styles.accent]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      <Text
        variant="code"
        color={tone === 'admin' ? 'adminText' : 'accentText'}
        style={styles.text}>
        {initialsOf(name) || '··'}
      </Text>
    </View>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  avatar: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  admin: { backgroundColor: colors.adminSoft },
  accent: { backgroundColor: colors.accentSoft },
  text: { fontSize: 14, lineHeight: 18 },
}));
