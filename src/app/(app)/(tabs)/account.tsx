import { router } from 'expo-router';
import {
  KeyRound,
  LayoutGrid,
  LogOut,
  MonitorSmartphone,
  ScanQrCode,
  ShieldCheck,
  Store,
  Trash2,
  Users,
} from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { roleLabels } from '@/features/auth/permissions';
import { signOutEverywhere } from '@/features/account/api';
import { useSession } from '@/features/auth/session-provider';
import { toUserMessage } from '@/lib/errors';
import {
  Badge,
  Card,
  ConfirmSheet,
  ListGroup,
  ListRow,
  Screen,
  ScreenHeader,
  Text,
  colors,
  radius,
  spacing,
  useToast,
} from '@/ui';

const shopStatus: Record<string, string> = {
  provisioned: 'En attente',
  active: 'Active',
  suspended: 'Suspendue',
};

export default function AccountScreen() {
  const { context, shop, display, selectDisplay, can, isPlatformStaff, signOut } = useSession();
  const [confirm, setConfirm] = useState<'signout' | 'everywhere' | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const toast = useToast();
  const name = context?.profile?.full_name ?? context?.profile?.email ?? 'Mon compte';
  const initials = name
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');

  return (
    <Screen>
      <ScreenHeader title="Compte" />

      <Card>
        <View style={styles.profile}>
          <View style={styles.avatar}>
            <Text variant="title3" color="accentText">
              {initials || 'GH'}
            </Text>
          </View>
          <View style={styles.flex}>
            <Text variant="title3" numberOfLines={1}>
              {name}
            </Text>
            {context?.profile?.email ? (
              <Text variant="footnote" color="textSecondary" numberOfLines={1}>
                {context.profile.email}
              </Text>
            ) : null}
            <View style={styles.badges}>
              {shop ? (
                <Badge
                  label={shop.is_owner ? 'Propriétaire' : roleLabels[shop.role]}
                  tone="accent"
                />
              ) : null}
              {isPlatformStaff ? <Badge label="Équipe SNOWOLF" tone="success" /> : null}
            </View>
          </View>
        </View>
      </Card>

      {shop ? (
        <ListGroup title="Ma boutique">
          <ListRow
            icon={Store}
            title={shop.shop_name}
            subtitle={`Statut : ${shopStatus[shop.shop_status] ?? shop.shop_status}`}
          />
          {shop.displays.map((d) => (
            <ListRow
              key={d.id}
              icon={LayoutGrid}
              title={d.name ? `${d.code} · ${d.name}` : d.code}
              subtitle={d.id === display?.id ? 'Présentoir actif' : 'Toucher pour l’utiliser'}
              onPress={d.id === display?.id ? undefined : () => selectDisplay(d.id)}
              trailing={
                d.id === display?.id ? <Badge label="Actif" tone="success" dot /> : undefined
              }
            />
          ))}
          <ListRow
            icon={ScanQrCode}
            title="Scanner un présentoir"
            onPress={() => router.push('/scan')}
          />
          {can('team.manage') ? (
            <ListRow
              icon={Users}
              title="Équipe"
              subtitle="Membres et rôles"
              onPress={() => router.push('/team')}
            />
          ) : null}
        </ListGroup>
      ) : null}

      <ListGroup title="Sécurité">
        <ListRow
          icon={KeyRound}
          title="Modifier le mot de passe"
          onPress={() => router.push('/change-password')}
        />
        <ListRow
          icon={MonitorSmartphone}
          title="Déconnecter tous mes appareils"
          subtitle="En cas de perte ou de vol d’un iPhone"
          onPress={() => {
            setError(null);
            setConfirm('everywhere');
          }}
        />
      </ListGroup>

      {isPlatformStaff ? (
        <ListGroup title="SNOWOLF">
          <ListRow
            icon={ShieldCheck}
            title="Administration"
            subtitle="Boutiques, présentoirs, catalogue, commandes"
            onPress={() => router.push('/admin')}
          />
        </ListGroup>
      ) : null}

      <ListGroup>
        <ListRow
          icon={LogOut}
          title="Se déconnecter"
          destructive
          onPress={() => setConfirm('signout')}
        />
        <ListRow
          icon={Trash2}
          title="Supprimer mon compte"
          destructive
          onPress={() => router.push('/delete-account')}
          testID="account-delete"
        />
      </ListGroup>

      <Text variant="footnote" color="textTertiary" align="center">
        GlassHub Pro · SNOWOLF
      </Text>

      <ConfirmSheet
        visible={confirm === 'signout'}
        onClose={() => setConfirm(null)}
        title="Se déconnecter ?"
        message="Vous devrez saisir à nouveau votre mot de passe sur cet iPhone. Vos autres appareils restent connectés."
        icon={LogOut}
        tone="danger"
        confirmLabel="Se déconnecter"
        onConfirm={() => void signOut()}
      />
      <ConfirmSheet
        visible={confirm === 'everywhere'}
        onClose={() => setConfirm(null)}
        title="Déconnecter tous les appareils ?"
        message="Toutes les sessions de votre compte sont fermées immédiatement, y compris celle-ci : chaque appareil devra se reconnecter. Les autres membres de l’équipe ne sont pas concernés."
        icon={MonitorSmartphone}
        tone="danger"
        confirmLabel="Tout déconnecter"
        loading={busy}
        error={error}
        onConfirm={() =>
          void (async () => {
            setBusy(true);
            try {
              await signOutEverywhere();
              toast({ tone: 'success', title: 'Tous les appareils sont déconnectés' });
              await signOut();
            } catch (e) {
              setError(toUserMessage(e));
            } finally {
              setBusy(false);
            }
          })()
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: spacing.xxs },
  profile: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: radius.lg,
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: colors.accentBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badges: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xs, flexWrap: 'wrap' },
});
