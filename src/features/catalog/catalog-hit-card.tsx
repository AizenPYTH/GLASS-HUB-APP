import { CircleCheck, Layers, TriangleAlert } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { slotTitle } from '@/features/stock/physical-layout';
import { getStockStatus, stockStatusLabel, stockStatusTone } from '@/features/stock/stock-status';
import { Badge, Card, Text, makeStyles, radius, spacing, useTheme } from '@/ui';

import type { CatalogHit } from './api';
import { describeCheckReasons, needsCheck } from './flag-reasons';

/**
 * Résultat de recherche : modèle → référence AI, case et stock du présentoir actif.
 * Une compatibilité douteuse est signalée en clair, jamais présentée comme certaine.
 */
export function CatalogHitCard({
  hit,
  onPress,
  showStock,
  alsoFor = [],
}: {
  hit: CatalogHit;
  onPress: () => void;
  showStock: boolean;
  /** Autres références indiquées pour ce même modèle (normal : plusieurs cases possibles). */
  alsoFor?: readonly string[];
}) {
  const theme = useTheme();
  const styles = useStyles();
  const status = getStockStatus(hit.stockQuantity, hit.alertThreshold);
  const flagged = needsCheck(hit.compatibilityStatus, hit.flagReasons);
  const validated = hit.compatibilityStatus === 'validated';
  const reference = hit.productCode ?? 'Sans n°';
  const stockTone = theme.tones[stockStatusTone[status]];
  const supplierName =
    hit.supplierName && hit.supplierName !== hit.modelName ? hit.supplierName : null;

  return (
    <Card
      onPress={onPress}
      style={flagged ? styles.flaggedCard : null}
      accessibilityLabel={`${hit.brandName ?? ''} ${hit.modelName}, référence ${reference}${
        hit.slotNumber ? `, ${slotTitle(hit.slotNumber).toLowerCase()}` : ''
      }${showStock ? `, ${stockStatusLabel(status, hit.stockQuantity)}` : ''}${
        flagged ? ', compatibilité à vérifier avant la pose' : ''
      }`}>
      <View style={styles.row}>
        <View style={styles.model}>
          <Text variant="caption" color="textTertiary" numberOfLines={1}>
            {hit.brandName ?? 'Marque non renseignée'}
          </Text>
          <Text variant="title3" numberOfLines={2}>
            {hit.modelName}
          </Text>
          {supplierName ? (
            <Text variant="footnote" color="textTertiary" numberOfLines={1}>
              Fournisseur : {supplierName}
            </Text>
          ) : null}
          <View style={styles.badges}>
            {hit.regionVariant ? <Badge label={hit.regionVariant} tone="accent" /> : null}
            {validated ? <Badge label="Validée SNOWOLF" tone="success" /> : null}
            {hit.productStatus === 'cancelled' ? (
              <Badge label="Référence annulée" tone="danger" />
            ) : null}
          </View>
        </View>
        <View
          style={[
            styles.reference,
            showStock ? { borderColor: stockTone.border, backgroundColor: stockTone.soft } : null,
          ]}>
          <Text variant="caption" color="textTertiary">
            Réf.
          </Text>
          <Text variant="code" style={styles.code}>
            {reference}
          </Text>
          <Text variant="footnote" color="textSecondary">
            {slotTitle(hit.slotNumber)}
          </Text>
          {showStock ? (
            <Text variant="subhead" color={stockTone.foreground} style={styles.stock}>
              {hit.stockQuantity === null
                ? 'Stock ?'
                : hit.stockQuantity === 0
                  ? 'Rupture'
                  : `${hit.stockQuantity} en stock`}
            </Text>
          ) : null}
        </View>
      </View>
      {flagged ? (
        <View style={styles.flag}>
          <TriangleAlert size={16} color={theme.colors.warning} />
          <View style={styles.flagTexts}>
            <Text variant="subhead" color="warning">
              Compatibilité à vérifier avant la pose
            </Text>
            <Text variant="footnote" color="textSecondary" numberOfLines={3}>
              {describeCheckReasons(hit.flagReasons).join(' ')}
            </Text>
          </View>
        </View>
      ) : null}
      {alsoFor.length > 0 ? (
        <View style={styles.validated}>
          <Layers size={14} color={theme.colors.accentText} />
          <Text variant="footnote" color="textSecondary">
            {`Aussi indiqué pour ${alsoFor.join(', ')}`}
          </Text>
        </View>
      ) : null}
      {validated ? (
        <View style={styles.validated}>
          <CircleCheck size={14} color={theme.colors.success} />
          <Text variant="footnote" color="textSecondary">
            Compatibilité confirmée par SNOWOLF
          </Text>
        </View>
      ) : null}
    </Card>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  flaggedCard: { borderWidth: 1, borderColor: colors.warningBorder },
  row: { flexDirection: 'row', gap: spacing.md },
  model: { flex: 1, gap: spacing.xs },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  reference: {
    minWidth: 100,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceRaised,
  },
  code: { fontSize: 22, lineHeight: 28, color: colors.text },
  stock: { fontVariant: ['tabular-nums'] },
  flag: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md + 2,
    backgroundColor: colors.warningSoft,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.warningBorder,
  },
  flagTexts: { flex: 1, gap: 2 },
  validated: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginTop: spacing.md },
}));
