import { Children, type ReactNode } from 'react';
import { View } from 'react-native';

import { spacing } from '../theme/tokens';

/**
 * Site (> 860 px) : blocs côte à côte, à parts égales (un bloc absent laisse toute la largeur à
 * l'autre). Utilisé seulement quand la mise en page « site » est active.
 */
export function DesktopColumns({
  children,
  gap = spacing.xl,
}: {
  children: ReactNode;
  gap?: number;
}) {
  const items = Children.toArray(children);
  if (items.length === 0) return null;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap }}>
      {items.map((child, index) => (
        <View key={index} style={{ flex: 1, minWidth: 0, gap: spacing.lg }}>
          {child}
        </View>
      ))}
    </View>
  );
}
