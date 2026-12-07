import { Easing } from 'react-native-reanimated';

import { motionTokens } from './tokens';

const [x1, y1, x2, y2] = motionTokens.settleBezier;

/**
 * Mouvement « Atelier » : durées (instant 90, fast 140, normal 220, slow 360 ms), cascade de 30 ms,
 * toast 3,2 s, courbe « posée » `settle` = cubic-bezier(0.2, 0.8, 0.2, 1) et ressort de pression
 * (raideur 420, amortissement 32, masse 1).
 */
export const motion = {
  ...motionTokens,
  settle: Easing.bezier(x1, y1, x2, y2),
} as const;
