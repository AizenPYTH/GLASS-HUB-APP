import { Platform, Text as NativeText, View } from 'react-native';

import { useSession } from '@/features/auth/session-provider';
import { makeStyles, useTheme } from '@/ui';

import { catalogTrace } from './trace';

const ROWS = 16;
const COLUMNS = 4;

/**
 * Filigrane discret et individualisé posé sur les résultats de compatibilité (boutique ·
 * utilisateur). Purement visuel : il ne capte aucun toucher et n'est pas lu par VoiceOver.
 */
export function CatalogWatermark() {
  const { session, shop } = useSession();
  const { colors } = useTheme();
  const styles = useStyles();
  const trace = catalogTrace(shop?.shop_id, session?.user.id);
  if (!trace) return null;
  return (
    <View
      pointerEvents="none"
      style={styles.layer}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID="catalog-watermark">
      <View style={styles.grid}>
        {Array.from({ length: ROWS }, (_, row) => (
          <View key={row} style={[styles.row, row % 2 ? styles.rowShift : null]}>
            {Array.from({ length: COLUMNS }, (_, column) => (
              <NativeText
                key={column}
                style={[styles.mark, { color: colors.text }]}
                selectable={false}
                allowFontScaling={false}>
                {trace}
              </NativeText>
            ))}
          </View>
        ))}
      </View>
    </View>
  );
}

const useStyles = makeStyles(() => ({
  layer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    overflow: 'hidden',
    zIndex: 5,
  },
  grid: {
    position: 'absolute',
    top: -80,
    left: -80,
    right: -80,
    bottom: -80,
    justifyContent: 'space-around',
    transform: [{ rotate: '-24deg' }],
  },
  row: { flexDirection: 'row', justifyContent: 'space-around' },
  rowShift: { paddingLeft: 90 },
  mark: {
    fontSize: 11,
    letterSpacing: 1.5,
    opacity: 0.06,
    ...(Platform.OS === 'web' ? { userSelect: 'none' as const } : null),
  },
}));
