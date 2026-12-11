import { router, Stack, usePathname, type Href } from 'expo-router';
import { LayoutDashboard, MonitorSmartphone, ShoppingCart, Store, User } from 'lucide-react-native';
import { View } from 'react-native';

import { useAdminOverview } from '@/features/admin/api';
import { useAdminRealtime } from '@/features/admin/use-admin-realtime';

import {
  FloatingBarInsetProvider,
  GlassTabBar,
  LogoMark,
  SideBar,
  Text,
  spacing,
  useGlassTabBarInset,
  useTheme,
  useWebLayout,
  type GlassTabItem,
} from '@/ui';

type AdminTab = {
  key: string;
  label: string;
  icon: GlassTabItem['icon'];
  href: Href;
  match: RegExp;
};

/**
 * Onglets de l'espace SNOWOLF. Les écrans gardent leurs routes : la barre ne fait que naviguer
 * dans la pile d'administration (le garde d'accès reste celui de (app)/_layout).
 */
const tabs: AdminTab[] = [
  {
    key: 'dashboard',
    label: 'Tableau',
    icon: LayoutDashboard,
    href: '/admin',
    match: /^\/admin\/?$/,
  },
  {
    key: 'orders',
    label: 'Commandes',
    icon: ShoppingCart,
    href: '/admin/orders',
    match: /^\/admin\/orders/,
  },
  { key: 'shops', label: 'Boutiques', icon: Store, href: '/admin/shops', match: /^\/admin\/shops/ },
  {
    key: 'displays',
    label: 'Présentoirs',
    icon: MonitorSmartphone,
    href: '/admin/displays',
    match: /^\/admin\/display/,
  },
];

function AdminTabBar({ desktop }: { desktop: boolean }) {
  const pathname = usePathname();
  const ordersToProcess = useAdminOverview().data?.orders_submitted ?? 0;
  const active = tabs.find((tab) => tab.match.test(pathname))?.key ?? 'dashboard';
  const items: GlassTabItem[] = [
    ...tabs.map((tab) => ({
      key: tab.key,
      label: tab.label,
      icon: tab.icon,
      focused: tab.key === active,
      testID: `admin-tab-${tab.key}`,
      badge: tab.key === 'orders' ? ordersToProcess : undefined,
      onPress: () => {
        if (tab.match.test(pathname) && pathname === String(tab.href)) return;
        if (tab.key === 'dashboard' || pathname !== '/admin') router.dismissTo(tab.href);
        else router.push(tab.href);
      },
    })),
    {
      key: 'account',
      label: 'Compte',
      icon: User,
      focused: false,
      testID: 'admin-tab-account',
      onPress: () => router.navigate('/account'),
    },
  ];
  if (desktop) {
    // Site (> 860 px) : mêmes entrées dans une barre latérale violette.
    return (
      <SideBar
        items={items}
        tone="admin"
        accessibilityLabel="Navigation SNOWOLF"
        header={
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
            <LogoMark size={36} />
            <View style={{ flex: 1 }}>
              <Text variant="title3">GlassHub Pro</Text>
              <Text variant="footnote" color="adminText">
                Espace SNOWOLF
              </Text>
            </View>
          </View>
        }
      />
    );
  }
  return <GlassTabBar items={items} tone="admin" accessibilityLabel="Navigation SNOWOLF" />;
}

export default function AdminLayout() {
  const { colors } = useTheme();
  // Commandes et ventes en direct dans tout l'espace SNOWOLF.
  useAdminRealtime();
  const mobileInset = useGlassTabBarInset();
  const { desktop } = useWebLayout();
  return (
    <FloatingBarInsetProvider inset={desktop ? 0 : mobileInset}>
      <View
        style={{
          flex: 1,
          flexDirection: desktop ? 'row-reverse' : 'column',
          backgroundColor: colors.background,
        }}>
        <View style={{ flex: 1 }}>
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: colors.background },
              animation: 'slide_from_right',
            }}
          />
        </View>
        <AdminTabBar desktop={desktop} />
      </View>
    </FloatingBarInsetProvider>
  );
}
