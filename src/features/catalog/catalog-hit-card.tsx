import { Pencil, Plus, TriangleAlert } from 'lucide-react-native';
import { View } from 'react-native';

import { prettyModelName } from '@/features/stock/cell-identity';
import { slotPosition } from '@/features/stock/physical-layout';
import { getStockStatus } from '@/features/stock/stock-status';
import { formatPrice } from '@/lib/format';
import {
  PressableScale,
  PriceText,
  StockTile,
  Text,
  fontFamily,
  makeStyles,
  radius,
  spacing,
  useTheme,
} from '@/ui';

import type { CatalogHit } from './api';
import { brandColor } from './brand-colors';
import { needsCheck } from './flag-reasons';

/** Ordinal français abrégé : 1re, 2e, 3e… */
function ordinal(n: number) {
  return n === 1 ? '1re' : `${n}e`;
}

/** Découpe le nom pour mettre en gras la partie recherchée (insensible à la casse). */
export function highlightParts(text: string, query: string) {
  const needle = query.trim().toLowerCase();
  const index = needle.length >= 2 ? text.toLowerCase().indexOf(needle) : -1;
  if (index < 0) return [{ text, match: false }];
  return [
    { text: text.slice(0, index), match: false },
    { text: text.slice(index, index + needle.length), match: true },
    { text: text.slice(index + needle.length), match: false },
  ].filter((part) => part.text.length > 0);
}

/**
 * Résultat de recherche « Cristal » : à gauche le modèle (marque, nom, rangée et rang de la case),
 * à droite la même case étiquetée que sur le présentoir ; en pied, le prix de la boutique et, pour
 * le propriétaire, le bouton « Modifier » / « Ajouter ». Toucher la carte montre la case.
 */
export function CatalogHitCard({
  hit,
  onPress,
  showStock,
  alsoFor = [],
  priceCents,
  onEditPrice,
  highlight = '',
}: {
  hit: CatalogHit;
  onPress: () => void;
  showStock: boolean;
  /** Autres cases indiquées pour ce même modèle (normal : plusieurs cases possibles). */
  alsoFor?: readonly string[];
  /** Prix de vente de la boutique (null = pas encore fixé). */
  priceCents: number | null;
  /** Présent seulement pour le propriétaire : ajouter ou modifier le prix. */
  onEditPrice?: () => void;
  /** Texte recherché : la partie correspondante du nom est mise en gras. */
  highlight?: string;
}) {
  const theme = useTheme();
  const styles = useStyles();
  const status = getStockStatus(hit.stockQuantity, hit.alertThreshold);
  const flagged = needsCheck(hit.compatibilityStatus, hit.flagReasons);
  const position = slotPosition(hit.slotNumber);
  const caseLabel = hit.productCode ?? (hit.productStatus === 'unnumbered' ? '17AIR' : 'Sans case');
  const model = prettyModelName(hit.modelName, hit.brandName);
  const where = position
    ? position.row === 1
      ? `Rangée du haut · ${ordinal(position.column)} case`
      : `Rangée ${position.row} · ${ordinal(position.column)} case`
    : hit.productStatus === 'unnumbered'
      ? 'Rangée du haut · stock non suivi'
      : 'Hors présentoir';
  const info = flagged
    ? 'À vérifier'
    : alsoFor.length > 0
      ? `Aussi : ${alsoFor.join(', ')}`
      : hit.regionVariant
        ? `Version ${hit.regionVariant}`
        : ' ';
  const quantity = hit.stockQuantity;
  const dot = brandColor(hit.brandName);

  return (
    <View style={[styles.card, flagged ? styles.flagged : null]}>
      <PressableScale
        onPress={onPress}
        accessibilityLabel={`${hit.brandName ?? ''} ${model}, case ${caseLabel}, ${where}${
          showStock && quantity !== null ? `, ${quantity} en stock` : ''
        }${priceCents !== null ? `, prix ${formatPrice(priceCents)}` : ''}. Montrer sur le présentoir.`}
        testID={`hit-${caseLabel}`}
        style={styles.body}>
        <View style={styles.texts}>
          <View style={styles.brandRow}>
            {dot ? <View style={[styles.brandDot, { backgroundColor: dot }]} /> : null}
            <Text variant="caption" color="textTertiary" numberOfLines={1}>
              {hit.brandName ?? 'Marque ?'}
            </Text>
          </View>
          <Text variant="title3" numberOfLines={1}>
            {highlightParts(model, highlight).map((part, index) =>
              part.match ? (
                <Text key={index} variant="title3" style={styles.match}>
                  {part.text}
                </Text>
              ) : (
                part.text
              ),
            )}
          </Text>
          <Text variant="footnote" color="textSecondary" numberOfLines={1}>
            {where}
          </Text>
          <View style={styles.infoRow}>
            {flagged ? <TriangleAlert size={13} color={theme.colors.warning} /> : null}
            <Text
              variant="footnote"
              color={flagged ? 'warning' : 'textTertiary'}
              numberOfLines={1}
              style={styles.flex}>
              {info}
            </Text>
          </View>
        </View>
        <StockTile
          size="md"
          code={caseLabel}
          quantity={showStock ? (quantity ?? '—') : '—'}
          status={showStock ? (status === 'unknown' ? 'unknown' : status) : 'unknown'}
          caption={
            showStock && quantity !== null ? (quantity === 0 ? 'vide' : 'en stock') : undefined
          }
        />
      </PressableScale>
      <View style={styles.footer}>
        <View style={styles.priceGroup}>
          <Text variant="caption" color="textTertiary">
            Prix
          </Text>
          <PriceText cents={priceCents} style={styles.price} testID={`price-value-${caseLabel}`} />
        </View>
        {onEditPrice ? (
          <PressableScale
            onPress={onEditPrice}
            pressedScale={0.94}
            hitSlop={5}
            accessibilityLabel={
              priceCents === null
                ? `Ajouter un prix de vente pour ${caseLabel}`
                : `Modifier le prix de ${caseLabel} : ${formatPrice(priceCents)}`
            }
            testID={`price-${caseLabel}`}
            style={styles.edit}>
            {priceCents === null ? (
              <Plus size={14} color={theme.colors.accentText} strokeWidth={2.4} />
            ) : (
              <Pencil size={13} color={theme.colors.accentText} strokeWidth={2.2} />
            )}
            <Text variant="footnote" color="accentText" style={styles.editLabel}>
              {priceCents === null ? 'Ajouter' : 'Modifier'}
            </Text>
          </PressableScale>
        ) : null}
      </View>
    </View>
  );
}

const useStyles = makeStyles(({ colors, shadows }) => ({
  card: {
    borderRadius: radius.card,
    overflow: 'hidden',
    backgroundColor: colors.surface,
    ...shadows.card,
  },
  flagged: { boxShadow: `0px 0px 0px 1px ${colors.warningBorder}, ${shadows.card.boxShadow}` },
  body: {
    flexDirection: 'row',
    gap: 14,
    paddingTop: 14,
    paddingRight: 14,
    paddingBottom: spacing.md,
    paddingLeft: spacing.lg,
  },
  texts: { flex: 1, minWidth: 0, justifyContent: 'center', gap: 3 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  brandDot: { width: 8, height: 8, borderRadius: 4 },
  match: { fontFamily: fontFamily.bold, color: colors.accentText },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 17 },
  flex: { flex: 1 },
  footer: {
    height: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: spacing.lg,
    paddingRight: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.hairline,
    backgroundColor: colors.surfaceMuted,
  },
  priceGroup: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm },
  edit: {
    height: 34,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.accentSurface,
  },
  editLabel: { fontFamily: fontFamily.semibold },
  // Atelier : prix en mono 15 pt (chiffres tabulaires).
  price: { fontSize: 15, lineHeight: 20 },
}));
