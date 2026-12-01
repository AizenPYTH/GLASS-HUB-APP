import { Mail, MapPin, Plus, Store } from 'lucide-react-native';
import { useState } from 'react';

import { AdminHeader } from '@/features/admin/admin-header';
import { InitialsAvatar } from '@/features/admin/initials-avatar';
import { shopStatusLabels, useAdminShops, useCreateShop } from '@/features/admin/api';
import { emailSchema } from '@/features/auth/api';
import { useSession } from '@/features/auth/session-provider';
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
  const [ownerEmail, setOwnerEmail] = useState('');
  const [city, setCity] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function submit() {
    setError(null);
    if (name.trim().length < 2) {
      setError('Indiquez le nom de la boutique.');
      return;
    }
    const email = emailSchema.safeParse(ownerEmail);
    if (!email.success) {
      setError('Adresse e-mail du propriétaire invalide.');
      return;
    }
    try {
      await createShop.mutateAsync({
        name: name.trim(),
        ownerEmail: email.data,
        city: city.trim() || undefined,
      });
      setSuccess(
        `Boutique « ${name.trim()} » préparée. L’invitation du propriétaire est enregistrée.`,
      );
      setName('');
      setOwnerEmail('');
      setCity('');
      setOpen(false);
    } catch (e) {
      setError(toUserMessage(e));
    }
  }

  return (
    <Screen refreshing={shops.isRefetching} onRefresh={() => void shops.refetch()}>
      <AdminHeader title="Boutiques" subtitle={`${shops.data?.length ?? 0} boutique(s)`} />
      {success ? <Notice tone="info" message={success} /> : null}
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
              leading={<InitialsAvatar name={shop.name} />}
              title={shop.name}
              subtitle={[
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
        visible={open}
        onClose={() => setOpen(false)}
        title="Préparer une boutique"
        icon={Store}
        tone="admin"
        subtitle="Le propriétaire recevra son invitation d’activation et définira lui-même son mot de passe.">
        <TextField
          label="Nom de la boutique"
          icon={Store}
          value={name}
          onChangeText={setName}
          maxLength={120}
        />
        <TextField
          label="E-mail du propriétaire"
          icon={Mail}
          value={ownerEmail}
          onChangeText={setOwnerEmail}
          autoCapitalize="none"
          keyboardType="email-address"
        />
        <TextField label="Ville" icon={MapPin} value={city} onChangeText={setCity} maxLength={80} />
        {error ? <Notice tone="danger" message={error} /> : null}
        <Button
          label="Créer la boutique"
          variant="admin"
          onPress={submit}
          loading={createShop.isPending}
        />
      </Sheet>
    </Screen>
  );
}
