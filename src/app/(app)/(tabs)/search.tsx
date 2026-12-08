import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { QrCode, SearchX, Smartphone } from 'lucide-react-native';
import { useCallback, useRef, useState } from 'react';
import { FlatList, ScrollView, StyleSheet, View, type TextInputInstance } from 'react-native';

import { useSession } from '@/features/auth/session-provider';
import { useBrands, useCatalogSearch, useShopPrices } from '@/features/catalog/api';
import { brandColor } from '@/features/catalog/brand-colors';
import { useRecentSearches } from '@/features/catalog/recent-searches';
import { CatalogHitCard } from '@/features/catalog/catalog-hit-card';
import { needsCheck } from '@/features/catalog/flag-reasons';
import { PriceSheet } from '@/features/catalog/price-sheet';
import { CustomerModelPanel } from '@/features/model-finder/customer-model-panel';
import { prettyModelName } from '@/features/stock/cell-identity';
import { toUserMessage } from '@/lib/errors';
import { plural } from '@/lib/format';
import { useDebouncedValue } from '@/lib/use-debounced-value';
import {
  Badge,
  Button,
  Card,
  Dialog,
  Chip,
  EmptyState,
  IconButton,
  ErrorState,
  Screen,
  ScreenHeader,
  SearchField,
  SkeletonList,
  Text,
  Enter,
  screenPadding,
  spacing,
  useFloatingBarInset,
  useWebLayout,
  desktopMetrics,
} from '@/ui';

/** Exemples de saisie : modèles grand public courants (aucune donnée propre au fournisseur). */
const EXAMPLES = ['A12', 'Redmi Note 13', 'iPhone 15'];
const RESULT_LIMIT = 80;

export default function SearchScreen() {
  const { display, shop, can } = useSession();
  const prices = useShopPrices(shop?.shop_id);
  const canEditPrice = !!shop && can('price.manage');
  const [priceTarget, setPriceTarget] = useState<{
    productId: string;
    label: string;
    priceCents: number | null;
  } | null>(null);
  const barInset = useFloatingBarInset();
  const [query, setQuery] = useState('');
  const inputRef = useRef<TextInputInstance>(null);
  const recentSearches = useRecentSearches();
  // Site (> 1240 px) : carte « Le client ne connaît pas son modèle ? » fixe à droite ; sur le site
  // (> 860 px), le QR s'ouvre dans une boîte de dialogue au lieu d'un écran plein.
  const { desktop, split } = useWebLayout();
  // Site sur ordinateur : le champ est prêt à la saisie en arrivant (aucun clavier à l'écran).
  // Sur iPhone, le clavier ne s'ouvre pas tout seul : le vendeur touche le champ quand il veut.
  useFocusEffect(
    useCallback(() => {
      if (!desktop || query.trim()) return undefined;
      const timer = setTimeout(() => inputRef.current?.focus(), 300);
      return () => clearTimeout(timer);
    }, [desktop, query]),
  );
  const [brandId, setBrandId] = useState<string | null>(null);
  const [qrOpen, setQrOpen] = useState(false);
  const openModelFinder = () => (desktop ? setQrOpen(true) : router.push('/modele-client'));
  // Modèle trouvé par le QR du client (écran « Modèle du client ») : recherche pré-remplie.
  const params = useLocalSearchParams<{ q?: string; t?: string }>();
  const paramKey = params.q ? `${params.q}|${params.t ?? ''}` : null;
  const [appliedParam, setAppliedParam] = useState<string | null>(null);
  if (paramKey && paramKey !== appliedParam) {
    setAppliedParam(paramKey);
    setQuery(params.q ?? '');
    setBrandId(null);
  }
  const debouncedQuery = useDebouncedValue(query);
  const brands = useBrands();
  const search = useCatalogSearch(debouncedQuery, brandId, display?.id ?? null);
  const active = debouncedQuery.trim().length >= 2 || !!brandId;
  const results = active ? (search.data ?? []) : [];
  const flagged = results.filter((hit) =>
    needsCheck(hit.compatibilityStatus, hit.flagReasons),
  ).length;
  // Un même modèle peut convenir à plusieurs cases : chaque résultat rappelle les autres références.
  const codesByModel = new Map<string, string[]>();
  for (const hit of results) {
    if (!hit.productCode) continue;
    codesByModel.set(hit.deviceModelId, [
      ...(codesByModel.get(hit.deviceModelId) ?? []),
      hit.productCode,
    ]);
  }

  const brandChips = (
    <>
      <Chip label="Toutes les marques" selected={!brandId} onPress={() => setBrandId(null)} />
      {(brands.data ?? []).map((brand) => (
        <Chip
          key={brand.id}
          label={brand.name}
          dotColor={brandColor(brand.name)}
          selected={brandId === brand.id}
          onPress={() => setBrandId(brandId === brand.id ? null : brand.id)}
        />
      ))}
    </>
  );
  const header = (
    <View style={styles.header}>
      <ScreenHeader
        title="Recherche"
        subtitle="Touchez un résultat pour voir sa case."
        accessory={
          <IconButton
            icon={QrCode}
            variant="filled"
            accessibilityLabel="Le client ne connaît pas son modèle : afficher un QR code"
            onPress={openModelFinder}
            testID="search-model-qr"
          />
        }
      />
      <SearchField
        ref={inputRef}
        value={query}
        onChangeText={setQuery}
        prominent
        placeholder="A12, Redmi Note 13, iPhone 15…"
        autoCapitalize="characters"
        returnKeyType="search"
        accessibilityLabel="Rechercher un modèle de téléphone"
        testID="search-input"
      />
      {desktop ? (
        <View style={[styles.chips, styles.chipsWrap]}>{brandChips}</View>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chips}
          keyboardShouldPersistTaps="handled">
          {brandChips}
        </ScrollView>
      )}
      {active && search.data && !search.error ? (
        <View style={styles.summary} accessibilityLiveRegion="polite">
          <Text variant="subhead" color="textSecondary" style={styles.flex}>
            {results.length >= RESULT_LIMIT
              ? `${RESULT_LIMIT} premiers résultats`
              : plural(results.length, 'résultat')}
            {display ? ` · stock ${display.code}` : ''}
          </Text>
          {flagged > 0 ? <Badge label={`${flagged} à vérifier`} tone="warning" /> : null}
        </View>
      ) : null}
    </View>
  );

  const list = (
    <FlatList
      data={results}
      keyExtractor={(hit) => `${hit.deviceModelId}:${hit.productId}`}
      ListHeaderComponent={header}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      contentContainerStyle={
        desktop
          ? styles.listDesktop
          : [styles.list, { paddingBottom: Math.max(spacing.huge, barInset) }]
      }
      scrollIndicatorInsets={{ bottom: barInset }}
      initialNumToRender={8}
      windowSize={7}
      ItemSeparatorComponent={() => <View style={styles.separator} />}
      renderItem={({ item, index }) => (
        <Enter index={index} duration={280} maxStagger={8}>
          <CatalogHitCard
            hit={item}
            alsoFor={(codesByModel.get(item.deviceModelId) ?? []).filter(
              (code) => code !== item.productCode,
            )}
            showStock={!!display}
            highlight={debouncedQuery}
            priceCents={prices.data?.get(item.productId) ?? null}
            onEditPrice={
              canEditPrice
                ? () =>
                    setPriceTarget({
                      productId: item.productId,
                      label: item.productCode ?? 'Référence',
                      priceCents: prices.data?.get(item.productId) ?? null,
                    })
                : undefined
            }
            onPress={() => {
              recentSearches.remember(debouncedQuery);
              // Parcours principal : la case est montrée sur le présentoir, prête pour « Vendu ».
              const focus = item.slotNumber
                ? String(item.slotNumber)
                : item.productStatus === 'unnumbered'
                  ? '17AIR'
                  : null;
              if (display && focus) {
                router.navigate({
                  pathname: '/stock',
                  params: {
                    focus,
                    model: prettyModelName(item.modelName, item.brandName),
                    mid: item.deviceModelId,
                    t: String(Date.now()),
                  },
                });
              } else {
                router.push({
                  pathname: '/product/[productId]',
                  params: { productId: item.productId },
                });
              }
            }}
          />
        </Enter>
      )}
      ListFooterComponent={
        results.length >= RESULT_LIMIT ? (
          <Text variant="footnote" color="textTertiary" align="center" style={styles.footer}>
            Seuls les {RESULT_LIMIT} premiers résultats sont affichés : précisez le modèle ou
            choisissez une marque.
          </Text>
        ) : undefined
      }
      ListEmptyComponent={
        !active ? (
          <View style={styles.idle}>
            <EmptyState
              icon={Smartphone}
              title="Quel téléphone ?"
              message="Saisissez au moins 2 caractères du modèle ou choisissez une marque. Les noms d’origine du fichier fournisseur (y compris chinois) sont reconnus."
            />
            {split ? null : <ModelFinderCard onPress={openModelFinder} />}
            <Text variant="caption" color="textTertiary" style={styles.examplesTitle}>
              {recentSearches.recent.length > 0 ? 'Recherches récentes' : 'Exemples'}
            </Text>
            <View style={styles.examples}>
              {(recentSearches.recent.length > 0 ? recentSearches.recent : EXAMPLES).map(
                (example) => (
                  <Chip key={example} label={example} onPress={() => setQuery(example)} />
                ),
              )}
            </View>
            {recentSearches.recent.length > 0 ? (
              <Chip label="Effacer l’historique" onPress={recentSearches.clear} />
            ) : null}
          </View>
        ) : search.error ? (
          <ErrorState
            message={toUserMessage(search.error)}
            onRetry={() => void search.refetch()}
            retrying={search.isRefetching}
          />
        ) : search.isLoading || query !== debouncedQuery ? (
          <SkeletonList rows={4} label="Recherche…" />
        ) : (
          <View style={styles.idle}>
            <EmptyState
              icon={SearchX}
              title="Aucun modèle trouvé"
              message="Vérifiez l’orthographe ou essayez une partie du nom (ex. « A12 »). Seules les compatibilités du fichier fournisseur sont proposées."
            />
            {split ? null : <ModelFinderCard onPress={openModelFinder} />}
          </View>
        )
      }
    />
  );

  const priceSheet = (
    <PriceSheet
      target={priceTarget && shop ? { ...priceTarget, shopId: shop.shop_id } : null}
      onClose={() => setPriceTarget(null)}
    />
  );

  if (desktop) {
    return (
      <Screen scroll={false} padded={false}>
        <Dialog
          visible={qrOpen}
          onClose={() => setQrOpen(false)}
          title="Modèle du client"
          width={780}
          testID="model-dialog">
          {shop ? (
            <CustomerModelPanel
              wide
              shopId={shop.shop_id}
              onShowResults={(found) => {
                setQrOpen(false);
                router.navigate({
                  pathname: '/search',
                  params: { q: found, t: String(Date.now()) },
                });
              }}
            />
          ) : null}
        </Dialog>
        <View style={[styles.desktopRow, split ? styles.desktopRowSplit : null]}>
          <View style={styles.flex}>{list}</View>
          {split ? (
            <View style={styles.sidePanel}>
              <ModelFinderCard onPress={openModelFinder} />
            </View>
          ) : null}
        </View>
        {priceSheet}
      </Screen>
    );
  }

  return (
    <Screen scroll={false} padded={false}>
      {list}
      {priceSheet}
    </Screen>
  );
}

/** Raccourci vers « Modèle du client » : le client scanne un QR, son modèle s'affiche. */
function ModelFinderCard({ onPress }: { onPress: () => void }) {
  return (
    <Card>
      <View style={styles.finder}>
        <Text variant="title3">Le client ne connaît pas son modèle ?</Text>
        <Text variant="footnote" color="textSecondary">
          Il scanne un QR code avec son téléphone, sans rien installer : son modèle s’affiche ici.
        </Text>
        <Button
          label="Afficher le QR code"
          icon={QrCode}
          variant="secondary"
          onPress={onPress}
          testID="search-model-finder"
        />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  finder: { gap: spacing.sm },
  header: { gap: spacing.lg, marginBottom: spacing.lg },
  list: { paddingHorizontal: screenPadding },
  listDesktop: { paddingTop: spacing.xl, paddingBottom: spacing.huge },
  desktopRow: {
    flex: 1,
    width: '100%',
    maxWidth: desktopMetrics.contentMaxWidth + 2 * desktopMetrics.gutter,
    alignSelf: 'center',
    flexDirection: 'row',
    paddingHorizontal: desktopMetrics.gutter,
  },
  desktopRowSplit: { gap: spacing.xxl },
  sidePanel: { width: desktopMetrics.panelWidth, paddingTop: spacing.xl + 64 },
  separator: { height: spacing.md },
  chips: { gap: spacing.sm, paddingRight: spacing.lg },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap' },
  flex: { flex: 1 },
  summary: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.md,
  },
  idle: { gap: spacing.md },
  examplesTitle: { paddingHorizontal: spacing.xs },
  examples: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  footer: { marginTop: spacing.lg },
});
