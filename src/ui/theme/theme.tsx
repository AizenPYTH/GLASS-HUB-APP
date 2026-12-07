import * as SecureStore from 'expo-secure-store';
import * as SystemUI from 'expo-system-ui';
import { createContext, use, useEffect, useRef, useState, type ReactNode } from 'react';
import { Platform, StyleSheet, useColorScheme, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { motion } from './motion';
import {
  buildShadows,
  buildTones,
  planColors,
  themeColors,
  type PlanColors,
  type ColorScheme,
  type ThemeColors,
  type ThemeShadows,
  type Tone,
  type ToneColors,
} from './tokens';

type StyleDefinitions = Parameters<typeof StyleSheet.create>[0];

export type Theme = {
  scheme: ColorScheme;
  isDark: boolean;
  colors: ThemeColors;
  tones: Record<Tone, ToneColors>;
  shadows: ThemeShadows;
  /** Couleurs du plan du présentoir (identiques en clair et en sombre). */
  plan: PlanColors;
  /** Apparence du clavier iOS assortie au thème. */
  keyboardAppearance: 'light' | 'dark';
};

function buildTheme(scheme: ColorScheme): Theme {
  const colors = themeColors[scheme];
  return {
    scheme,
    isDark: scheme === 'dark',
    colors,
    tones: buildTones(colors),
    shadows: buildShadows(scheme),
    plan: planColors,
    keyboardAppearance: scheme,
  };
}

export const themes: Record<ColorScheme, Theme> = {
  light: buildTheme('light'),
  dark: buildTheme('dark'),
};

/** « system » suit le réglage d'apparence d'iOS ; le choix est mémorisé sur l'appareil. */
export type ThemePreference = 'system' | 'light' | 'dark';

const PREFERENCE_KEY = 'glasshub.theme';
const isPreference = (value: unknown): value is ThemePreference =>
  value === 'system' || value === 'light' || value === 'dark';

/** Préférence d'affichage (non sensible) : trousseau sur iPhone, localStorage sur le web. */
const preferenceStorage = {
  async read(): Promise<ThemePreference | null> {
    try {
      const value =
        Platform.OS === 'web'
          ? globalThis.localStorage?.getItem(PREFERENCE_KEY)
          : await SecureStore.getItemAsync(PREFERENCE_KEY);
      return isPreference(value) ? value : null;
    } catch {
      return null;
    }
  },
  async write(value: ThemePreference): Promise<void> {
    try {
      if (Platform.OS === 'web') globalThis.localStorage?.setItem(PREFERENCE_KEY, value);
      else await SecureStore.setItemAsync(PREFERENCE_KEY, value);
    } catch {
      // Préférence purement locale : un échec d'écriture n'empêche pas d'utiliser l'application.
    }
  },
};

type ThemeContextValue = {
  theme: Theme;
  preference: ThemePreference;
  setPreference: (preference: ThemePreference) => void;
};

const ThemeContext = createContext<ThemeContextValue>({
  theme: themes.light,
  preference: 'system',
  setPreference: () => undefined,
});

/**
 * Fournit le thème actif. Thème clair par défaut ; « Système » suit le réglage d'iOS (clair si iOS
 * ne précise rien). Le changement de thème est adouci par un fondu de 220 ms (supprimé si
 * « Réduire les animations » est activé).
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const systemScheme = useColorScheme();
  const [preference, setPreferenceState] = useState<ThemePreference>('system');
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    void preferenceStorage.read().then((stored) => {
      if (!active) return;
      if (stored) setPreferenceState(stored);
      setLoaded(true);
    });
    return () => {
      active = false;
    };
  }, []);

  const scheme: ColorScheme =
    preference === 'system' ? (systemScheme === 'dark' ? 'dark' : 'light') : preference;
  const theme = themes[scheme];

  useEffect(() => {
    if (Platform.OS !== 'web') void SystemUI.setBackgroundColorAsync(theme.colors.background);
  }, [theme]);

  const setPreference = (next: ThemePreference) => {
    setPreferenceState(next);
    void preferenceStorage.write(next);
  };

  // L'écran de démarrage reste affiché le temps de lire la préférence (quelques millisecondes) :
  // aucun éclair de mauvais thème au lancement.
  if (!loaded) return null;

  return (
    <ThemeContext value={{ theme, preference, setPreference }}>
      <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
        {children}
        <ThemeCrossFade theme={theme} />
      </View>
    </ThemeContext>
  );
}

/** Voile de la couleur de fond précédente, qui s'efface pendant que le nouveau thème apparaît. */
function ThemeCrossFade({ theme }: { theme: Theme }) {
  const reduceMotion = useReducedMotion();
  const previous = useRef(theme);
  const [veil, setVeil] = useState<string | null>(null);
  const opacity = useSharedValue(0);

  useEffect(() => {
    if (previous.current === theme) return;
    const from = previous.current.colors.background;
    previous.current = theme;
    if (reduceMotion) return;
    setVeil(from);
    opacity.set(1);
    opacity.set(
      withTiming(0, { duration: motion.normal }, (finished) => {
        if (finished) scheduleOnRN(setVeil, null);
      }),
    );
  }, [theme, reduceMotion, opacity]);

  const animatedStyle = useAnimatedStyle(() => ({ opacity: opacity.get() }));
  if (!veil) return null;
  return (
    <Animated.View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { backgroundColor: veil }, animatedStyle]}
    />
  );
}

/** Thème actif (couleurs, tons, ombres). */
export function useTheme(): Theme {
  return use(ThemeContext).theme;
}

/** Préférence de thème de l'utilisateur et son modificateur (écran Compte). */
export function useThemePreference() {
  const { preference, setPreference } = use(ThemeContext);
  return { preference, setPreference };
}

/**
 * Feuille de styles dépendante du thème, calculée une fois par thème au chargement du module :
 *   const useStyles = makeStyles((t) => ({ card: { backgroundColor: t.colors.surface } }));
 *   const styles = useStyles();
 */
export function makeStyles<S extends StyleDefinitions>(
  factory: (theme: Theme) => S,
): () => Readonly<S> {
  const sheets: Record<ColorScheme, Readonly<S>> = {
    light: StyleSheet.create(factory(themes.light)),
    dark: StyleSheet.create(factory(themes.dark)),
  };
  return function useStyles() {
    return sheets[useTheme().scheme];
  };
}

const styles = StyleSheet.create({ root: { flex: 1 } });
