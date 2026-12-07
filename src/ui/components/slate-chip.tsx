import { View } from 'react-native';

import { makeStyles, useTheme } from '../theme/theme';
import { fontFamily, radius } from '../theme/tokens';
import { Text } from './text';

/**
 * Puce posée sur une Ardoise (`SlateCard`) : texte clair sur verre fumé, point de couleur facultatif.
 * Le texte porte toujours l'information (jamais la couleur seule). Contraste ≥ 4,5:1.
 */
export function SlateChip({
  label,
  dot,
  tone = 'neutral',
  testID,
}: {
  label: string;
  /** Couleur du point (ex. `colors.onSlateDotDanger`). */
  dot?: string;
  /** Teinte du texte : neutre, bleu (boutique) ou violet (SNOWOLF). */
  tone?: 'neutral' | 'accent' | 'admin';
  testID?: string;
}) {
  const styles = useStyles();
  const { colors } = useTheme();
  const color =
    tone === 'accent'
      ? colors.onSlateAccent
      : tone === 'admin'
        ? colors.onSlateAdmin
        : colors.onSlateChipText;
  return (
    <View style={styles.chip} testID={testID}>
      {dot ? <View style={[styles.dot, { backgroundColor: dot }]} /> : null}
      <Text variant="footnote" style={[styles.text, { color }]} maxFontSizeMultiplier={1.2}>
        {label}
      </Text>
    </View>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
    backgroundColor: colors.onSlateChip,
    boxShadow: `inset 0px 0px 0px 1px ${colors.onSlateChipBorder}`,
  },
  dot: { width: 6, height: 6, borderRadius: 3 },
  text: { fontFamily: fontFamily.semibold, fontSize: 12, lineHeight: 16 },
}));
