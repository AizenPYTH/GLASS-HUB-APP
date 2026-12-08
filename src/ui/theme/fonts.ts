import {
  JetBrainsMono_600SemiBold,
  JetBrainsMono_700Bold,
} from '@expo-google-fonts/jetbrains-mono';
import {
  SchibstedGrotesk_400Regular,
  SchibstedGrotesk_500Medium,
  SchibstedGrotesk_600SemiBold,
  SchibstedGrotesk_700Bold,
} from '@expo-google-fonts/schibsted-grotesk';
import { FontDisplay, type FontSource } from 'expo-font';
import { Platform } from 'react-native';

/** Polices embarquées (licence SIL Open Font License). Les clés correspondent à `fontFamily`. */
const files = {
  SchibstedGrotesk_400Regular,
  SchibstedGrotesk_500Medium,
  SchibstedGrotesk_600SemiBold,
  SchibstedGrotesk_700Bold,
  JetBrainsMono_600SemiBold,
  JetBrainsMono_700Bold,
};

/** Site : `font-display: swap` (le texte reste lisible pendant le chargement). */
export const appFonts: Record<keyof typeof files, FontSource> =
  Platform.OS === 'web'
    ? (Object.fromEntries(
        Object.entries(files).map(([name, uri]) => [name, { uri, display: FontDisplay.SWAP }]),
      ) as Record<keyof typeof files, FontSource>)
    : files;
