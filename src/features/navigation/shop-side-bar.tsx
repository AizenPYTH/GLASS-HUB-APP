import { router, usePathname } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { useSession } from '@/features/auth/session-provider';
import { LogoMark, SideBar, Text, fontFamily, makeStyles, radius, spacing } from '@/ui';

import { sectionForPath, shopSections, useCartCount, type ShopSectionName } from './shop-sections';

/**
 * Barre latérale de la boutique (site, > 860 px) : logo et boutique, les six espaces (même ordre,
 * mêmes libellés et `testID` que les onglets mobiles), pastille du panier, carte utilisateur.
 * Elle reste en place sur les écrans secondaires (fiche, commande, équipe…).
 */
export function ShopSideBar() {
  const styles = useStyles();
  const pathname = usePathname();
  const { can, display, shop, context } = useSession();
  const showOrders = !!display && can('order.manage');
  const cartCount = useCartCount(showOrders ? display?.id : null);

  // Fiche référence : la section d'où l'on vient reste allumée.
  const current = sectionForPath(pathname);
  const [lastSection, setLastSection] = useState<ShopSectionName>(current ?? 'index');
  if (current && current !== lastSection) setLastSection(current);
  const active = current ?? lastSection;

  const loginId = context?.account?.login_id ?? null;
  const name = context?.profile?.full_name ?? loginId ?? context?.profile?.email ?? 'Mon compte';
  const initials = name
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');

  const items = shopSections
    .filter((section) => section.name !== 'orders' || showOrders)
    .map((section) => ({
      key: section.name,
      label: section.title,
      icon: section.icon,
      focused: section.name === active,
      testID: `tab-${section.name}`,
      name: section.name,
      badge: section.name === 'orders' ? cartCount : undefined,
      onPress: () => {
        if (section.name !== current || pathname !== String(section.href)) {
          router.navigate(section.href);
        }
      },
    }));

  return (
    <SideBar
      items={items}
      accessibilityLabel="Navigation principale"
      header={
        <View style={styles.brand}>
          <LogoMark size={36} />
          <View style={styles.flex}>
            <Text variant="title3" numberOfLines={1}>
              GlassHub Pro
            </Text>
            {shop ? (
              <Text variant="footnote" color="textSecondary" numberOfLines={1}>
                {shop.shop_name}
              </Text>
            ) : null}
          </View>
        </View>
      }
      footer={
        <View style={styles.user}>
          <View style={styles.avatar}>
            <Text variant="code" color="textOnAccent" style={styles.initials}>
              {initials || 'GH'}
            </Text>
          </View>
          <Text variant="footnote" numberOfLines={1} style={styles.flex}>
            {display ? `${name} · ${display.code}` : name}
          </Text>
        </View>
      }
    />
  );
}

const useStyles = makeStyles(({ colors }) => ({
  flex: { flex: 1, minWidth: 0 },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.xs,
  },
  user: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.sm,
    borderRadius: radius.lg,
    backgroundColor: colors.surfaceMuted,
  },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.gradientTo,
  },
  initials: { fontFamily: fontFamily.monoBold, fontSize: 12 },
}));
