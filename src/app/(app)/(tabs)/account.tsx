import { router } from 'expo-router';
import {
  BarChart3,
  FileText,
  KeyRound,
  LifeBuoy,
  LayoutGrid,
  LogOut,
  MonitorSmartphone,
  Moon,
  Smartphone,
  Sun,
  ShieldCheck,
  Store,
  Tags,
  Trash2,
  Users,
} from 'lucide-react-native';
import { useState } from 'react';
import { Platform, View } from 'react-native';

import { roleLabels } from '@/features/auth/permissions';
import { signOutEverywhere } from '@/features/account/api';
import { openAppStore, openLegalPage } from '@/features/legal/links';
import { appVersionLabel } from '@/features/system/app-version';
import { useSession } from '@/features/auth/session-provider';
import { useShopCode } from '@/features/team/api';
import { toUserMessage } from '@/lib/errors';

import {
  Badge,
  Card,
  ConfirmSheet,
  ListGroup,
  ListRow,
  Screen,
  ScreenHeader,
  SegmentedControl,
  SlateCard,
  SlateChip,
  Text,
  makeStyles,
  radius,
  spacing,
  useThemePreference,
  useToast,
  type ThemePreference,
} from '@/ui';

const themeOptions = [
  { value: 'system', label: 'Système', icon: Smartphone },
  { value: 'light', label: 'Clair', icon: Sun },
  { value: 'dark', label: 'Sombre', icon: Moon },
] as const satisfies readonly { value: ThemePreference; label: string; icon: typeof Sun }[];

export default function AccountScreen() {
  const { context, shop, display, selectDisplay, can, isPlatformStaff, signOut } = useSession();
  const versionLabel = appVersionLabel();
  const shopCode = useShopCode(shop?.shop_id);
  const [confirm, setConfirm] = useState<'signout' | 'everywhere' | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const toast = useToast();
  const styles = useStyles();
  const { preference, setPreference } = useThemePreference();
  const loginId = context?.account?.login_id ?? null;
  const name = context?.profile?.full_name ?? loginId ?? context?.profile?.email ?? 'Mon compte';
  const initials = name
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');

  return (
    <Screen maxWidth={640}>
      <ScreenHeader title="Compte" />

      {/* Atelier : l'Ardoise de l'écran Compte (identité), textes `onSlate*`. */}
      <SlateCard>
        <View style={styles.profile}>
          <View style={styles.avatar}>
            <Text variant="code" color="textOnAccent" style={styles.initials}>
              {initials || 'GH'}
            </Text>
          </View>
          <View style={styles.flex}>
            <Text variant="title3" numberOfLines={1} style={styles.onSlate}>
              {name}
            </Text>
            {loginId ? (
              <Text
                variant="footnote"
                numberOfLines={1}
                style={styles.onSlateMuted}
                testID="account-login">
                Identifiant : {loginId}
              </Text>
            ) : null}
            {context?.profile?.email ? (
              <Text variant="footnote" numberOfLines={1} style={styles.onSlateMuted}>
                {context.profile.email}
              </Text>
            ) : null}
            <View style={styles.badges}>
              {shop ? (
                <SlateChip
                  label={shop.is_owner ? 'Propriétaire' : roleLabels[shop.role]}
                  tone="accent"
                />
              ) : null}
              {isPlatformStaff ? <SlateChip label="Équipe SNOWOLF" tone="admin" /> : null}
            </View>
          </View>
        </View>
      </SlateCard>

      {shop ? (
        <ListGroup title="Ma boutique">
          <ListRow
            icon={Store}
            title={shop.shop_name}
            subtitle={shopCode.data ? `Code boutique : ${shopCode.data}` : undefined}
            testID="account-shop"
          />
          {shop.displays.map((d) => (
            <ListRow
              key={d.id}
              icon={LayoutGrid}
              title={d.name ? `${d.code} · ${d.name}` : d.code}
              subtitle={d.id === display?.id ? undefined : 'Toucher pour l’utiliser'}
              onPress={d.id === display?.id ? undefined : () => selectDisplay(d.id)}
              trailing={d.id === display?.id ? <Badge label="Actif" tone="success" /> : undefined}
            />
          ))}
          <ListRow
            icon={Tags}
            title="Prix de vente"
            subtitle={
              can('price.manage')
                ? 'Même prix pour toutes les vitres, en un geste'
                : 'Prix de chaque vitre'
            }
            onPress={() => router.push('/prices')}
            testID="account-prices"
          />
          {can('activity.read') ? (
            <ListRow
              icon={BarChart3}
              title="Statistiques et export"
              subtitle="Chiffre d’affaires, meilleurs modèles, fichier pour le comptable"
              onPress={() => router.push('/stats')}
              testID="account-stats"
            />
          ) : null}
          {can('team.invite') ? (
            <ListRow
              icon={Users}
              title="Équipe"
              subtitle="Inviter vos salariés"
              onPress={() => router.push('/team')}
              testID="account-team"
            />
          ) : null}
        </ListGroup>
      ) : null}

      <View style={styles.section}>
        <Text
          variant="caption"
          color="textTertiary"
          style={styles.sectionTitle}
          accessibilityRole="header">
          Apparence
        </Text>
        <Card>
          <SegmentedControl
            options={themeOptions}
            value={preference}
            onChange={setPreference}
            accessibilityLabel="Thème de l’application"
          />
        </Card>
      </View>

      <ListGroup title="Sécurité">
        <ListRow
          icon={KeyRound}
          title="Changer le mot de passe"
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
            tone="admin"
            title="Administration"
            subtitle="Boutiques, présentoirs, catalogue, commandes"
            onPress={() => router.push('/admin')}
          />
        </ListGroup>
      ) : null}

      <ListGroup title="Informations">
        <ListRow
          icon={LifeBuoy}
          title="Aide et contact"
          onPress={() => openLegalPage('support')}
          testID="account-support"
        />
        <ListRow
          icon={FileText}
          title="Politique de confidentialité"
          onPress={() => openLegalPage('privacy')}
          testID="account-privacy"
        />
        {Platform.OS === 'web' ? (
          <ListRow
            icon={Smartphone}
            title="Application iPhone"
            subtitle="Télécharger GlassHub Pro sur l’App Store"
            onPress={openAppStore}
            testID="account-app-store"
          />
        ) : null}
      </ListGroup>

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
      {versionLabel ? (
        <Text variant="caption" color="textTertiary" align="center" testID="account-version">
          {versionLabel}
        </Text>
      ) : null}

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

const useStyles = makeStyles(({ colors, shadows }) => ({
  flex: { flex: 1, gap: spacing.xxs },
  profile: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: radius.xl,
    backgroundColor: colors.gradientTo,
    experimental_backgroundImage: `linear-gradient(180deg, ${colors.gradientFrom}, ${colors.gradientTo})`,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.accent,
  },
  initials: { fontSize: 20, lineHeight: 26 },
  onSlate: { color: colors.onSlate },
  onSlateMuted: { color: colors.onSlateMuted },
  badges: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xs, flexWrap: 'wrap' },
  section: { gap: spacing.sm },
  sectionTitle: { paddingHorizontal: spacing.xs },
  themeHint: { marginTop: spacing.sm, paddingHorizontal: spacing.xs },
}));
