import { Pencil, Plus, TriangleAlert } from 'lucide-react-native';
import { View } from 'react-native';

import { prettyModelName } from '@/features/stock/cell-identity';
import { slotPosition } from '@/features/stock/physical-layout';
import { getStockStatus, stockStatusTone } from '@/features/stock/stock-status';
import { formatPrice } from '@/lib/format';
import { PressableScale, Text, fontFamily, makeStyles, radius, spacing, useTheme } from '@/ui';

import type { CatalogHit } from './api';
import { brandColor } from './brand-colors';
import { needsCheck } from './flag-reasons';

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

/** Hauteur fixe : toutes les cartes ont la même taille, quel que soit le nombre de modèles. */
const CARD_HEIGHT = 112;
const CASE_WIDTH = 104;

/**
 * Résultat de recherche : modèle du client → case du présentoir (étiquette, rangée), stock et
 * prix de la boutique. Toucher la carte montre la case sur le présentoir.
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
  const tone = theme.tones[stockStatusTone[status]];
  const flagged = needsCheck(hit.compatibilityStatus, hit.flagReasons);
  const position = slotPosition(hit.slotNumber);
  const caseLabel = hit.productCode ?? (hit.productStatus === 'unnumbered' ? '17AIR' : 'Sans case');
  const model = prettyModelName(hit.modelName, hit.brandName);
  const where = position
    ? position.row === 1
      ? `Rangée du haut · ${position.column}e case`
      : `Rangée ${position.row} · ${position.column}e case`
    : hit.productStatus === 'unnumbered'
      ? 'Rangée du haut · stock non suivi'
      : 'Case à confirmer';
  const info = flagged
    ? 'À vérifier avant la pose'
    : alsoFor.length > 0
      ? `Aussi : ${alsoFor.join(', ')}`
      : hit.regionVariant
        ? `Version ${hit.regionVariant}`
        : ' ';
  const quantity = hit.stockQuantity;

  const priceButton = onEditPrice ? (
    <PressableScale
      onPress={onEditPrice}
      pressedScale={0.94}
      accessibilityLabel={
        priceCents === null
          ? `Ajouter un prix de vente pour ${caseLabel}`
          : `Modifier le prix de ${caseLabel} : ${formatPrice(priceCents)}`
      }
      testID={`price-${caseLabel}`}
      style={[styles.price, styles.priceEditable]}>
      {priceCents === null ? (
        <Plus size={13} color={theme.colors.accentText} />
      ) : (
        <Pencil size={12} color={theme.colors.accentText} />
      )}
      <Text variant="footnote" color="accentText" numberOfLines={1}>
        {priceCents === null ? 'Prix' : formatPrice(priceCents)}
      </Text>
    </PressableScale>
  ) : (
    <View style={styles.price}>
      <Text
        variant="footnote"
        color={priceCents === null ? 'textTertiary' : 'text'}
        numberOfLines={1}>
        {priceCents === null ? 'Prix non fixé' : formatPrice(priceCents)}
      </Text>
    </View>
  );

  return (
    <View style={[styles.card, flagged ? styles.flagged : null]}>
      <PressableScale
        onPress={onPress}
        accessibilityLabel={`${hit.brandName ?? ''} ${model}, case ${caseLabel}, ${where}${
          showStock && quantity !== null ? `, ${quantity} en stock` : ''
        }. Montrer sur le présentoir.`}
        testID={`hit-${caseLabel}`}
        style={styles.main}>
        <View style={styles.texts}>
          <View style={styles.brandRow}>
            {brandColor(hit.brandName) ? (
              <View style={[styles.brandDot, { backgroundColor: brandColor(hit.brandName)! }]} />
            ) : null}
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
        <View
          style={[
            styles.case,
            showStock ? { borderColor: tone.border, backgroundColor: tone.soft } : null,
          ]}>
          <Text
            style={styles.caseLabel}
            numberOfLines={2}
            adjustsFontSizeToFit
            minimumFontScale={0.8}>
            {caseLabel}
          </Text>
          {showStock ? (
            <Text variant="footnote" color={tone.foreground} style={styles.stock} numberOfLines={1}>
              {quantity === null ? '—' : quantity === 0 ? 'Vide' : `${quantity} en stock`}
            </Text>
          ) : null}
        </View>
      </PressableScale>
      <View style={styles.priceSlot}>{priceButton}</View>
    </View>
  );
}

const useStyles = makeStyles(({ colors, shadows, isDark }) => ({
  card: {
    height: CARD_HEIGHT,
    borderRadius: radius.card,
    backgroundColor: colors.surface,
    borderWidth: isDark ? 1 : 0,
    borderColor: colors.border,
    ...shadows.card,
  },
  flagged: { borderWidth: 1, borderColor: colors.warningBorder },
  main: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: spacing.md,
    padding: spacing.md,
    paddingLeft: spacing.lg,
    // Place laissée au bouton de prix, posé à côté (jamais à l'intérieur) de la zone principale.
    paddingBottom: spacing.md + 30,
  },
  texts: { flex: 1, justifyContent: 'center', gap: 2, marginBottom: -30 },
  priceSlot: {
    position: 'absolute',
    right: spacing.md,
    bottom: spacing.md,
    width: CASE_WIDTH,
  },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  match: { fontFamily: fontFamily.bold, color: colors.accentText },
  brandDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    borderWidth: isDark ? 1 : 0,
    borderColor: 'rgba(255, 255, 255, 0.35)',
  },
  flex: { flex: 1 },
  case: {
    width: CASE_WIDTH,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xs,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceRaised,
  },
  caseLabel: {
    fontFamily: fontFamily.mono,
    fontSize: 14,
    lineHeight: 17,
    textAlign: 'center',
    color: colors.text,
  },
  stock: { fontFamily: fontFamily.semibold },
  price: {
    height: 26,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceRaised,
  },
  priceEditable: { backgroundColor: colors.accentSurface },
}));
