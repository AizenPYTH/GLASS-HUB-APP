import { TriangleAlert } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { getStockStatus, stockStatusLabel, stockStatusTone } from '@/features/stock/stock-status';
import { Badge, Card, Text, colors, radius, spacing } from '@/ui';

import type { CatalogHit } from './api';

/** Résultat de recherche : modèle → référence AI, case et stock du présentoir actif. */
export function CatalogHitCard({ hit, onPress }: { hit: CatalogHit; onPress: () => void }) {
  const status = getStockStatus(hit.stockQuantity, hit.alertThreshold);
  const flagged = hit.compatibilityStatus === 'flagged';
  const reference = hit.productCode ?? 'Sans n°';

  return (
    <Card
      onPress={onPress}
      accessibilityLabel={`${hit.brandName ?? ''} ${hit.modelName}, référence ${reference}${
        hit.slotNumber ? `, case ${hit.slotNumber}` : ''
      }, ${stockStatusLabel(status, hit.stockQuantity)}`}>
      <View style={styles.row}>
        <View style={styles.model}>
          <Text variant="caption" color="textTertiary" numberOfLines={1}>
            {hit.brandName ?? 'Marque non renseignée'}
          </Text>
          <Text variant="title3" numberOfLines={2}>
            {hit.modelName}
          </Text>
          {hit.regionVariant ? <Badge label={hit.regionVariant} tone="accent" /> : null}
        </View>
        <View style={styles.reference}>
          <Text variant="code" style={styles.code}>
            {reference}
          </Text>
          <Text variant="footnote" color="textSecondary">
            {hit.slotNumber ? `Case ${hit.slotNumber}` : 'Case à confirmer'}
          </Text>
        </View>
      </View>
      <View style={styles.footer}>
        <Badge label={stockStatusLabel(status, hit.stockQuantity)} tone={stockStatusTone[status]} dot />
        {hit.productStatus === 'cancelled' ? <Badge label="Référence annulée" tone="danger" /> : null}
      </View>
      {flagged ? (
        <View style={styles.flag}>
          <TriangleAlert size={14} color={colors.warning} />
          <Text variant="footnote" color="warning" style={styles.flagText}>
            Compatibilité à vérifier avant la pose
          </Text>
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.md },
  model: { flex: 1, gap: spacing.xs },
  reference: {
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: spacing.xxs,
    paddingLeft: spacing.md,
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderLeftColor: colors.border,
  },
  code: { fontSize: 20, lineHeight: 26, color: colors.accentText },
  footer: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md, flexWrap: 'wrap' },
  flag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.md,
    padding: spacing.sm,
    borderRadius: radius.sm,
    backgroundColor: colors.warningSoft,
  },
  flagText: { flex: 1 },
});
