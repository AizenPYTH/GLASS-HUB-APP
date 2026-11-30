import { StyleSheet, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';

import { qrMatrix, qrPath } from '@/lib/qr-matrix';

import { radius } from '../theme/tokens';

export type QrCodeProps = {
  value: string;
  size?: number;
  /** Description pour VoiceOver (le contenu brut du QR n'est pas lu). */
  accessibilityLabel: string;
};

const QUIET_ZONE = 4;

/** QR code noir sur blanc avec marge de silence réglementaire (lisible par tous les lecteurs). */
export function QrCode({ value, size = 220, accessibilityLabel }: QrCodeProps) {
  const matrix = qrMatrix(value);
  const count = matrix.length + QUIET_ZONE * 2;
  return (
    <View
      style={[styles.frame, { width: size, height: size }]}
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}>
      <Svg width={size} height={size} viewBox={`0 0 ${count} ${count}`}>
        <Rect x={0} y={0} width={count} height={count} fill="#FFFFFF" />
        <Path
          d={qrPath(matrix)}
          fill="#000000"
          transform={`translate(${QUIET_ZONE} ${QUIET_ZONE})`}
        />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { borderRadius: radius.md, overflow: 'hidden', backgroundColor: '#FFFFFF' },
});
