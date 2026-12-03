import {
  ArrowDownLeft,
  ArrowUpRight,
  PackageCheck,
  PackagePlus,
  ScanBarcode,
  Truck,
} from 'lucide-react-native';
import { displayCode } from '@/features/stock/physical-layout';
import { StyleSheet, View } from 'react-native';

import { formatDateTime, formatRelative } from '@/lib/format';
import { Text, radius, spacing, useTheme, type Tone } from '@/ui';

import { movementLabels, type StockMovement } from './api';

const icons = {
  initial: PackagePlus,
  sale: ScanBarcode,
  manual_in: ArrowDownLeft,
  manual_out: ArrowUpRight,
  adjustment: PackageCheck,
  order_receipt: Truck,
} as const;

function toneFor(movement: StockMovement): Tone {
  if (movement.movement_type === 'sale') return 'accent';
  if (movement.quantity_delta > 0) return 'success';
  if (movement.quantity_delta < 0) return 'warning';
  return 'neutral';
}

/** Ligne d'historique : type, référence, variation signée, stock après, motif et date. */
export function MovementRow({
  movement,
  showProduct = true,
}: {
  movement: StockMovement;
  showProduct?: boolean;
}) {
  const theme = useTheme();
  const tone = theme.tones[toneFor(movement)];
  const Icon = icons[movement.movement_type] ?? PackageCheck;
  const delta =
    movement.quantity_delta > 0 ? `+${movement.quantity_delta}` : String(movement.quantity_delta);
  const label = movementLabels[movement.movement_type] ?? movement.movement_type;
  const code = displayCode(movement.products?.code) ?? 'Référence';
  return (
    <View
      style={styles.row}
      accessible
      accessibilityLabel={`${label}${movement.model ? ` ${movement.model}` : ''}${showProduct ? ` ${code}` : ''}, ${delta}, stock ${movement.quantity_after}, ${formatDateTime(
        movement.performed_at,
      )}${movement.reason ? `, motif : ${movement.reason}` : ''}`}>
      <View style={[styles.icon, { backgroundColor: tone.soft }]}>
        <Icon size={17} color={theme.colors[tone.foreground]} strokeWidth={2.1} />
      </View>
      <View style={styles.texts}>
        {/* Vente faite depuis la Recherche : le modèle vendu en premier, la case à côté. */}
        <Text variant="bodyStrong" numberOfLines={1}>
          {movement.model
            ? `${movement.model} · ${label}`
            : showProduct
              ? `${code} · ${label}`
              : label}
        </Text>
        <Text variant="footnote" color="textSecondary" numberOfLines={2}>
          {movement.model && showProduct ? `Case ${code} · ` : ''}
          {formatRelative(movement.performed_at)}
          {movement.reason ? ` · ${movement.reason}` : ''}
        </Text>
      </View>
      <View style={styles.numbers}>
        <Text variant="code" color={tone.foreground}>
          {delta}
        </Text>
        <Text variant="footnote" color="textTertiary" style={styles.tabular}>
          stock {movement.quantity_after}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    minHeight: 60,
  },
  icon: {
    width: 36,
    height: 36,
    borderRadius: radius.md - 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  texts: { flex: 1, gap: 2 },
  numbers: { alignItems: 'flex-end', gap: 2 },
  tabular: { fontVariant: ['tabular-nums'] },
});
