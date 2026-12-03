import { MapPin, Plus, Store, UserRound } from 'lucide-react-native';
import { useState } from 'react';

import { AdminHeader } from '@/features/admin/admin-header';
import { InitialsAvatar } from '@/features/admin/initials-avatar';
import { shopStatusLabels, useAdminShops, useCreateShop } from '@/features/admin/api';
import { useSession } from '@/features/auth/session-provider';
import { useRenewCode, type NewCredentials } from '@/features/team/api';
import { CredentialsView } from '@/features/team/credentials-view';
import { toUserMessage } from '@/lib/errors';
import {
  Badge,
  Button,
  EmptyState,
  ListGroup,
  ListRow,
  LoadingState,
  Notice,
  Screen,
  Sheet,
  TextField,
} from '@/ui';

export default function AdminShopsScreen() {
  const { isPlatformAdmin } = useSession();
  const shops = useAdminShops();
  const createShop = useCreateShop();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const renew = useRenewCode();
  const [credentials, setCredentials] = useState<(NewCredentials & { shopName: string }) | null>(
    null,
  );
  const [city, setCity] = useState('');
  const [error, setError] = useState<string | null>(null);

  function closeSheet() {
    setOpen(false);
    setCredentials(null);
    setError(null);
  }

  async function submit() {
    setError(null);
    if (name.trim().length < 2) {
      setError('Indiquez le nom de la boutique.');
      return;
    }
    if (ownerName.trim().length < 2) {
      setError('Indiquez le prénom et le nom du propriétaire.');
      return;
    }
    try {
      const result = await createShop.mutateAsync({
        name: name.trim(),
        ownerName: ownerName.trim(),
        city: city.trim() || undefined,
      });
      // Identifiants affichés dans la MÊME feuille (iOS n'enchaîne pas deux feuilles).
      setCredentials({ ...result, shopName: name.trim() });
      setName('');
      setOwnerName('');
      setCity('');
    } catch (e) {
      setError(toUserMessage(e));
    }
  }

  return (
    <Screen refreshing={shops.isRefetching} onRefresh={() => void shops.refetch()}>
      <AdminHeader title="Boutiques" subtitle={`${shops.data?.length ?? 0} boutique(s)`} />
      {isPlatformAdmin ? (
        <Button
          label="Préparer une boutique"
          variant="admin"
          icon={Plus}
          onPress={() => setOpen(true)}
        />
      ) : null}
      {shops.isLoading ? <LoadingState /> : null}
      {shops.error ? <Notice tone="danger" message={toUserMessage(shops.error)} /> : null}
      {error && !open ? <Notice tone="danger" message={error} /> : null}
      {isPlatformAdmin && (shops.data?.length ?? 0) > 0 ? (
        <Notice
          tone="info"
          message="Touchez une boutique pour donner un nouveau code à son propriétaire."
        />
      ) : null}
      {shops.data && shops.data.length === 0 ? (
        <EmptyState
          icon={Store}
          title="Aucune boutique"
          message="Préparez la première boutique avant la livraison de son présentoir."
        />
      ) : null}
      {shops.data && shops.data.length > 0 ? (
        <ListGroup>
          {shops.data.map((shop) => (
            <ListRow
              key={shop.id}
              onPress={
                isPlatformAdmin
                  ? () => {
                      const owner = shop.shop_members?.find((m) => m.is_owner);
                      if (!owner) return;
                      renew.mutate(owner.id, {
                        onSuccess: (result) => setCredentials({ ...result, shopName: shop.name }),
                        onError: (e) => setError(toUserMessage(e)),
                      });
                    }
                  : undefined
              }
              leading={<InitialsAvatar name={shop.name} />}
              title={shop.name}
              subtitle={[
                shop.shop_code,
                shop.city,
                shop.displays.map((d) => d.code).join(', ') || 'Aucun présentoir',
              ]
                .filter(Boolean)
                .join(' · ')}
              trailing={
                <Badge
                  label={shopStatusLabels[shop.status] ?? shop.status}
                  tone={
                    shop.status === 'active'
                      ? 'success'
                      : shop.status === 'suspended'
                        ? 'danger'
                        : 'warning'
                  }
                />
              }
            />
          ))}
        </ListGroup>
      ) : null}

      <Sheet
        visible={open || !!credentials}
        onClose={closeSheet}
        title={credentials ? 'Identifiants du propriétaire' : 'Préparer une boutique'}
        icon={Store}
        tone="admin"
        subtitle={
          credentials
            ? credentials.shopName
            : 'Un identifiant et un code sont créés pour le propriétaire, à remettre avec la livraison.'
        }>
        {credentials ? (
          <CredentialsView
            credentials={credentials}
            shopName={credentials.shopName}
            onDone={closeSheet}
          />
        ) : (
          <>
            <TextField
              label="Nom de la boutique"
              icon={Store}
              value={name}
              onChangeText={setName}
              maxLength={120}
              testID="admin-shop-name"
            />
            <TextField
              label="Propriétaire (prénom et nom)"
              icon={UserRound}
              value={ownerName}
              onChangeText={setOwnerName}
              autoCapitalize="words"
              maxLength={80}
              testID="admin-owner-name"
            />
            <TextField
              label="Ville"
              icon={MapPin}
              value={city}
              onChangeText={setCity}
              maxLength={80}
            />
            {error ? <Notice tone="danger" message={error} /> : null}
            <Button
              label="Créer la boutique"
              variant="admin"
              onPress={submit}
              loading={createShop.isPending}
              testID="admin-create-shop"
            />
          </>
        )}
      </Sheet>
    </Screen>
  );
}
