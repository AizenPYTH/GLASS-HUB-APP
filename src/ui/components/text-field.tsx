import { Eye, EyeOff, type LucideIcon } from 'lucide-react-native';
import { useEffect, useState, type Ref } from 'react';
import {
  Platform,
  Pressable,
  TextInput,
  View,
  type TextInputInstance,
  type TextInputProps,
} from 'react-native';
import Animated, {
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { makeStyles, useTheme } from '../theme/theme';
import { fontFamily, radius, spacing } from '../theme/tokens';
import { motion } from '../theme/motion';
import { Text } from './text';

export type TextFieldProps = Omit<TextInputProps, 'style'> & {
  label: string;
  error?: string | null;
  hint?: string;
  icon?: LucideIcon;
  /** Champ mot de passe avec bouton afficher / masquer. */
  secure?: boolean;
  ref?: Ref<TextInputInstance>;
};

/**
 * Champ de saisie à label flottant : le libellé occupe le champ tant qu'il est vide, puis se
 * place en haut (11 pt) au focus ou dès qu'une valeur est saisie. Hauteur 60 pt.
 */
export function TextField({
  label,
  error,
  hint,
  icon: Icon,
  secure = false,
  onFocus,
  onBlur,
  onChangeText,
  placeholder,
  ref,
  ...inputProps
}: TextFieldProps) {
  const theme = useTheme();
  const styles = useStyles();
  const reduceMotion = useReducedMotion();
  const [focused, setFocused] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [typed, setTyped] = useState(String(inputProps.defaultValue ?? ''));
  const hasValue = (inputProps.value ?? typed).length > 0;
  const floating = focused || hasValue;

  const progress = useSharedValue(floating ? 1 : 0);
  useEffect(() => {
    const target = floating ? 1 : 0;
    progress.set(reduceMotion ? target : withTiming(target, { duration: motion.fast + 40 }));
  }, [floating, reduceMotion, progress]);

  const labelStyle = useAnimatedStyle(() => {
    const p = progress.get();
    return {
      transform: [
        { translateY: interpolate(p, [0, 1], [15, 0]) },
        { scale: interpolate(p, [0, 1], [16 / 11, 1]) },
      ],
    };
  });

  const borderColor = error
    ? theme.colors.danger
    : focused
      ? theme.colors.accent
      : theme.isDark
        ? theme.colors.border
        : 'transparent';

  return (
    <View style={styles.container}>
      <View
        style={[
          styles.field,
          { borderColor },
          !focused && !error ? styles.rest : null,
          focused && !error ? styles.focusHalo : null,
          error ? styles.errorHalo : null,
        ]}>
        {Icon ? (
          <Icon size={18} color={focused ? theme.colors.accentText : theme.colors.textTertiary} />
        ) : null}
        <View style={styles.inputArea}>
          <Animated.View
            pointerEvents="none"
            style={[styles.labelWrap, labelStyle]}
            importantForAccessibility="no-hide-descendants"
            accessibilityElementsHidden>
            <Text
              variant="caption"
              color={error ? 'danger' : focused ? 'accentText' : 'textSecondary'}
              style={styles.label}
              numberOfLines={1}>
              {label}
            </Text>
          </Animated.View>
          <TextInput
            ref={ref}
            placeholder={floating ? placeholder : undefined}
            placeholderTextColor={theme.colors.textTertiary}
            selectionColor={theme.colors.accent}
            keyboardAppearance={theme.keyboardAppearance}
            accessibilityLabel={label}
            secureTextEntry={secure && !revealed}
            autoCapitalize={secure ? 'none' : inputProps.autoCapitalize}
            {...inputProps}
            onChangeText={(text) => {
              setTyped(text);
              onChangeText?.(text);
            }}
            onFocus={(event) => {
              setFocused(true);
              onFocus?.(event);
            }}
            onBlur={(event) => {
              setFocused(false);
              onBlur?.(event);
            }}
            style={styles.input}
          />
        </View>
        {secure ? (
          <Pressable
            onPress={() => setRevealed((value) => !value)}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel={revealed ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}>
            {revealed ? (
              <EyeOff size={19} color={theme.colors.textSecondary} />
            ) : (
              <Eye size={19} color={theme.colors.textSecondary} />
            )}
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <Text
          variant="footnote"
          color="danger"
          accessibilityLiveRegion="polite"
          style={styles.helper}>
          {error}
        </Text>
      ) : hint ? (
        <Text variant="footnote" color="textTertiary" style={styles.helper}>
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles(({ colors, shadows }) => ({
  container: { gap: spacing.xs + 2 },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 62,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    backgroundColor: colors.surface,
  },
  // Cristal : au repos, carte posée ; au focus, liseré 1,5 px + halo 5 px.
  rest: { ...shadows.card },
  focusHalo: { boxShadow: `0px 0px 0px 5px ${colors.accentSoft}` },
  errorHalo: { boxShadow: `0px 0px 0px 5px ${colors.dangerSoft}` },
  inputArea: { flex: 1, justifyContent: 'center', paddingTop: 18, paddingBottom: 6 },
  labelWrap: {
    position: 'absolute',
    top: 9,
    left: 0,
    right: 0,
    transformOrigin: 'left center',
  },
  label: { letterSpacing: 0.6, textTransform: 'none', fontFamily: fontFamily.medium },
  input: {
    color: colors.text,
    fontFamily: fontFamily.regular,
    fontSize: 16,
    paddingVertical: 4,
    paddingHorizontal: 0,
    ...(Platform.OS === 'web' ? { outlineStyle: 'solid', outlineWidth: 0 } : null),
  },
  helper: { paddingHorizontal: spacing.xs },
}));
