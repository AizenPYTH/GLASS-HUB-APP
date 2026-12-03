import { Search, X } from 'lucide-react-native';
import { useState } from 'react';
import type { Ref } from 'react';
import {
  Platform,
  TextInput,
  View,
  type TextInputInstance,
  type TextInputProps,
} from 'react-native';

import { makeStyles, useTheme } from '../theme/theme';
import { fontFamily, radius, spacing } from '../theme/tokens';
import { IconButton } from './icon-button';

export type SearchFieldProps = Omit<TextInputProps, 'style' | 'value' | 'onChangeText'> & {
  value: string;
  onChangeText: (value: string) => void;
  /** Libellé lu par VoiceOver (le texte indicatif ne suffit pas). */
  accessibilityLabel: string;
  /** Champ principal (recherche du modèle) : plus haut et plus contrasté. */
  prominent?: boolean;
  ref?: Ref<TextInputInstance>;
};

/**
 * Champ de recherche unique de l'application : loupe, saisie, bouton « effacer ». Au focus, la
 * bordure passe au bleu électrique avec un halo de 4 pt (remplace le contour du navigateur).
 */
export function SearchField({
  value,
  onChangeText,
  accessibilityLabel,
  prominent = false,
  onFocus,
  onBlur,
  ref,
  ...inputProps
}: SearchFieldProps) {
  const theme = useTheme();
  const styles = useStyles();
  const [focused, setFocused] = useState(false);
  return (
    <View
      style={[styles.field, prominent ? styles.prominent : null, focused ? styles.focused : null]}>
      <Search
        size={prominent ? 20 : 18}
        color={focused ? theme.colors.accentText : theme.colors.textTertiary}
        style={styles.icon}
        strokeWidth={2.2}
      />
      <TextInput
        ref={ref}
        value={value}
        onChangeText={onChangeText}
        placeholderTextColor={theme.colors.textTertiary}
        selectionColor={theme.colors.accent}
        keyboardAppearance={theme.keyboardAppearance}
        autoCorrect={false}
        clearButtonMode="never"
        accessibilityLabel={accessibilityLabel}
        style={[styles.input, prominent ? styles.inputProminent : null]}
        {...inputProps}
        onFocus={(event) => {
          setFocused(true);
          onFocus?.(event);
        }}
        onBlur={(event) => {
          setFocused(false);
          onBlur?.(event);
        }}
      />
      {value ? (
        <IconButton
          icon={X}
          variant="plain"
          accessibilityLabel="Effacer"
          onPress={() => onChangeText('')}
        />
      ) : null}
    </View>
  );
}

const useStyles = makeStyles(({ colors, shadows }) => ({
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 50,
    paddingLeft: spacing.md + 2,
    paddingRight: spacing.xxs,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: 'transparent',
    ...shadows.card,
  },
  prominent: { minHeight: 58, paddingLeft: spacing.lg, borderRadius: radius.card },
  // Cristal : liseré 1,5 px bleu + halo 5 px au focus.
  focused: {
    borderColor: colors.accent,
    boxShadow: `0px 0px 0px 5px ${colors.accentSoft}`,
  },
  icon: { flexShrink: 0 },
  input: {
    flex: 1,
    minWidth: 0,
    color: colors.text,
    fontFamily: fontFamily.medium,
    fontSize: 16,
    paddingVertical: spacing.sm,
    ...(Platform.OS === 'web' ? { outlineStyle: 'solid', outlineWidth: 0 } : null),
  },
  inputProminent: { fontSize: 17 },
}));
