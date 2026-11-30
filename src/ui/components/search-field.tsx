import { Search, X } from 'lucide-react-native';
import { useState } from 'react';
import { Platform, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { colors, fontFamily, radius, spacing } from '../theme/tokens';
import { IconButton } from './icon-button';

export type SearchFieldProps = Omit<TextInputProps, 'style' | 'value' | 'onChangeText'> & {
  value: string;
  onChangeText: (value: string) => void;
  /** Libellé lu par VoiceOver (le texte indicatif ne suffit pas). */
  accessibilityLabel: string;
  /** Champ principal (recherche du modèle) : plus haut et souligné en bleu. */
  prominent?: boolean;
};

/** Champ de recherche unique de l'application : loupe, saisie, bouton « effacer », focus visible. */
export function SearchField({
  value,
  onChangeText,
  accessibilityLabel,
  prominent = false,
  onFocus,
  onBlur,
  ...inputProps
}: SearchFieldProps) {
  // Le focus est signalé par la bordure bleue du champ entier (remplace le contour du navigateur).
  const [focused, setFocused] = useState(false);
  return (
    <View style={[styles.field, prominent ? styles.prominent : null, focused ? styles.focused : null]}>
      <Search
        size={prominent ? 20 : 18}
        color={focused ? colors.accentText : prominent ? colors.textSecondary : colors.textTertiary}
        style={styles.icon}
      />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholderTextColor={colors.textTertiary}
        selectionColor={colors.accent}
        keyboardAppearance="dark"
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
        <IconButton icon={X} variant="plain" accessibilityLabel="Effacer" onPress={() => onChangeText('')} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 48,
    paddingLeft: spacing.md,
    paddingRight: spacing.xxs,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  prominent: { minHeight: 56, paddingLeft: spacing.lg, borderColor: colors.accentBorder },
  focused: { borderColor: colors.accent },
  icon: { flexShrink: 0 },
  input: {
    flex: 1,
    minWidth: 0,
    color: colors.text,
    fontFamily: fontFamily.medium,
    fontSize: 16,
    paddingVertical: spacing.sm,
    ...(Platform.OS === 'web' ? { outlineWidth: 0 } : null),
  },
  inputProminent: { fontSize: 17 },
});
