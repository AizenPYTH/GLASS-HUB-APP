import { router } from 'expo-router';
import { Search, Smartphone, X } from 'lucide-react-native';
import { useState } from 'react';
import { FlatList, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { useBrands, useCatalogSearch } from '@/features/catalog/api';
import { CatalogHitCard } from '@/features/catalog/catalog-hit-card';
import { useSession } from '@/features/auth/session-provider';
import { toUserMessage } from '@/lib/errors';
import {
  Chip,
  EmptyState,
  LoadingState,
  Notice,
  PressableScale,
  Screen,
  ScreenHeader,
  colors,
  fontFamily,
  radius,
  screenPadding,
  spacing,
} from '@/ui';

export default function SearchScreen() {
  const { display } = useSession();
  const [query, setQuery] = useState('');
  const [brandId, setBrandId] = useState<string | null>(null);
  const brands = useBrands();
  const search = useCatalogSearch(query, brandId, display?.id ?? null);
  const active = query.trim().length >= 2 || !!brandId;

  const header = (
    <View style={styles.header}>
      <ScreenHeader title="Recherche" subtitle="Trouvez la protection compatible et sa case." />
      <View style={styles.searchField}>
        <Search size={20} color={colors.textSecondary} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Modèle : A12, Redmi Note 13, iPhone 15…"
          placeholderTextColor={colors.textTertiary}
          selectionColor={colors.accent}
          keyboardAppearance="dark"
          autoCorrect={false}
          autoCapitalize="characters"
          returnKeyType="search"
          clearButtonMode="never"
          accessibilityLabel="Rechercher un modèle de téléphone"
          style={styles.input}
          testID="search-input"
        />
        {query ? (
          <PressableScale onPress={() => setQuery('')} accessibilityLabel="Effacer la recherche" hitSlop={10}>
            <X size={18} color={colors.textSecondary} />
          </PressableScale>
        ) : null}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        <Chip label="Toutes les marques" selected={!brandId} onPress={() => setBrandId(null)} />
        {(brands.data ?? []).map((brand) => (
          <Chip
            key={brand.id}
            label={brand.name}
            selected={brandId === brand.id}
            onPress={() => setBrandId(brandId === brand.id ? null : brand.id)}
          />
        ))}
      </ScrollView>
      {search.error ? <Notice tone="danger" message={toUserMessage(search.error)} /> : null}
    </View>
  );

  return (
    <Screen scroll={false} padded={false}>
      <FlatList
        data={active ? (search.data ?? []) : []}
        keyExtractor={(hit) => `${hit.deviceModelId}:${hit.productId}`}
        ListHeaderComponent={header}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={styles.list}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        renderItem={({ item }) => (
          <CatalogHitCard
            hit={item}
            onPress={() => router.push({ pathname: '/product/[productId]', params: { productId: item.productId } })}
          />
        )}
        ListEmptyComponent={
          !active ? (
            <EmptyState
              icon={Smartphone}
              title="Quel téléphone ?"
              message="Choisissez une marque ou saisissez au moins 2 caractères du modèle. Les compatibilités affichées sont celles du fichier fournisseur."
            />
          ) : search.isLoading ? (
            <LoadingState label="Recherche…" />
          ) : (
            <EmptyState
              icon={Search}
              title="Aucun modèle trouvé"
              message="Vérifiez l’orthographe ou essayez une partie du nom (ex. « A12 »). Seules les compatibilités du fournisseur sont proposées."
            />
          )
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: spacing.lg, marginBottom: spacing.lg },
  list: { paddingHorizontal: screenPadding, paddingBottom: spacing.huge },
  separator: { height: spacing.md },
  searchField: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 52,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
  },
  input: { flex: 1, color: colors.text, fontFamily: fontFamily.medium, fontSize: 16, paddingVertical: spacing.md },
  chips: { gap: spacing.sm, paddingRight: spacing.lg },
});
