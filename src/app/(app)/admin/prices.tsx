import { Euro } from 'lucide-react-native';
import { useState } from 'react';

import { AdminHeader } from '@/features/admin/admin-header';
import { useAdminProducts, useSetProductPrices } from '@/features/admin/api';
import { useSession } from '@/features/auth/session-provider';
import { compactSearchKey } from '@/features/catalog/search-key';
import { toUserMessage } from '@/lib/errors';
import { formatDate, formatPrice, parsePriceInput, priceToInput } from '@/lib/format';
import {
  Badge,
  ConfirmSheet,
  EmptyState,
  ErrorState,
  ListGroup,
  ListRow,
  Notice,
  Screen,
  SearchField,
  SegmentedControl,
  SkeletonList,
  TextField,
  useToast,
} from '@/ui';

type Target = { id: string; code: string; unit: number | null; retail: number | null };

function priceSummary(
  unit: number | null,
  retail: number | null,
  updatedAt: string | null,
): string {
  if (unit === null && retail === null) return 'Aucun prix saisi';
  const part = (label: string, cents: number | null) =>
    `${label} ${cents === null ? 'à définir' : formatPrice(cents)}`;
  return `${part('Achat HT', unit)} · ${part('conseillé', retail)}${updatedAt ? ` · ${formatDate(updatedAt)}` : ''}`;
}

/**
 * Prix SNOWOLF : saisie explicite, valeurs « Prix à définir » tant qu'aucune n'est saisie,
 * chaque modification tracée (auteur, date, avant/après) côté serveur.
 */
export default function AdminPricesScreen() {
  const { isPlatformAdmin } = useSession();
  const products = useAdminProducts();
  const save = useSetProductPrices();
  const toast = useToast();
  const [filter, setFilter] = useState<'missing' | 'all'>('missing');
  const [query, setQuery] = useState('');
  const [target, setTarget] = useState<Target | null>(null);
  const [unit, setUnit] = useState('');
  const [retail, setRetail] = useState('');
  const [error, setError] = useState<string | null>(null);

  const all = (products.data ?? []).filter((p) => p.status !== 'cancelled');
  const missing = all.filter(
    (p) => p.unit_price_cents === null || p.recommended_retail_price_cents === null,
  );
  const key = compactSearchKey(query);
  const shown = (filter === 'missing' ? missing : all).filter(
    (p) => !key || compactSearchKey(p.code).includes(key),
  );

  async function submit() {
    if (!target) return;
    const unitCents = parsePriceInput(unit);
    const retailCents = parsePriceInput(retail);
    if (unitCents === undefined || retailCents === undefined) {
      setError('Montant invalide : utilisez un format comme 3,50 (maximum 1 000 €).');
      return;
    }
    if (unitCents !== null && retailCents !== null && retailCents < unitCents) {
      setError('Le prix de vente conseillé est inférieur au prix d’achat HT : vérifiez la saisie.');
      return;
    }
    setError(null);
    try {
      await save.mutateAsync({
        productId: target.id,
        unitPriceCents: unitCents,
        retailPriceCents: retailCents,
      });
      toast({
        tone: 'success',
        title: 'Prix enregistrés',
        message: `${target.code} · achat ${formatPrice(unitCents)} · conseillé ${formatPrice(retailCents)}`,
      });
      setTarget(null);
    } catch (e) {
      setError(toUserMessage(e));
    }
  }

  return (
    <Screen
      maxWidth={900}
      refreshing={products.isRefetching}
      onRefresh={() => void products.refetch()}
      keyboardAware>
      <AdminHeader title="Prix" subtitle="Prix d’achat HT et prix de vente conseillés" />
      <SegmentedControl
        options={[
          { value: 'missing', label: 'À compléter', count: missing.length },
          { value: 'all', label: 'Toutes', count: all.length },
        ]}
        value={filter}
        onChange={setFilter}
        accessibilityLabel="Filtrer les références"
      />
      <SearchField
        value={query}
        onChangeText={setQuery}
        placeholder="AI-16"
        autoCapitalize="characters"
        accessibilityLabel="Rechercher une référence"
      />
      {!isPlatformAdmin ? (
        <Notice tone="info" message="Accès support : consultation uniquement." />
      ) : null}
      {products.error ? (
        <ErrorState
          message={toUserMessage(products.error)}
          onRetry={() => void products.refetch()}
        />
      ) : products.isLoading ? (
        <SkeletonList rows={6} />
      ) : shown.length === 0 ? (
        <EmptyState
          icon={Euro}
          title="Tout est renseigné"
          message="Toutes les références de cette liste ont leurs deux prix."
        />
      ) : (
        <ListGroup>
          {shown.map((p) => {
            const complete =
              p.unit_price_cents !== null && p.recommended_retail_price_cents !== null;
            return (
              <ListRow
                key={p.id}
                title={p.code ?? 'Sans numéro'}
                subtitle={priceSummary(
                  p.unit_price_cents,
                  p.recommended_retail_price_cents,
                  p.prices_updated_at,
                )}
                trailing={
                  <Badge
                    label={complete ? 'Renseigné' : 'À compléter'}
                    tone={complete ? 'success' : 'warning'}
                    dot
                  />
                }
                onPress={
                  isPlatformAdmin
                    ? () => {
                        setError(null);
                        setUnit(priceToInput(p.unit_price_cents));
                        setRetail(priceToInput(p.recommended_retail_price_cents));
                        setTarget({
                          id: p.id,
                          code: p.code ?? 'Sans numéro',
                          unit: p.unit_price_cents,
                          retail: p.recommended_retail_price_cents,
                        });
                      }
                    : undefined
                }
                testID={`price-${p.code ?? p.id}`}
              />
            );
          })}
        </ListGroup>
      )}

      <ConfirmSheet
        visible={!!target}
        onClose={() => setTarget(null)}
        title={`Prix · ${target?.code ?? ''}`}
        message="Laissez un champ vide pour « Prix à définir ». Les commandes déjà envoyées gardent leurs prix."
        icon={Euro}
        confirmLabel="Enregistrer les prix"
        loading={save.isPending}
        error={error}
        onConfirm={() => void submit()}
        testID="price-save">
        <TextField
          label="Prix d’achat HT (€)"
          value={unit}
          onChangeText={setUnit}
          keyboardType="decimal-pad"
          placeholder="Prix à définir"
          testID="price-unit"
        />
        <TextField
          label="Prix de vente conseillé (€)"
          value={retail}
          onChangeText={setRetail}
          keyboardType="decimal-pad"
          placeholder="Prix à définir"
          testID="price-retail"
        />
      </ConfirmSheet>
    </Screen>
  );
}
