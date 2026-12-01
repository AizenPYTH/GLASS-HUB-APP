import { router, Stack, usePathname, type Href } from 'expo-router';
import { LayoutDashboard, MonitorSmartphone, ShoppingCart, Store, User } from 'lucide-react-native';
import { View } from 'react-native';

import {
  FloatingBarInsetProvider,
  GlassTabBar,
  useGlassTabBarInset,
  useTheme,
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

function AdminTabBar() {
  const pathname = usePathname();
  const active = tabs.find((tab) => tab.match.test(pathname))?.key ?? 'dashboard';
  const items: GlassTabItem[] = [
    ...tabs.map((tab) => ({
      key: tab.key,
      label: tab.label,
      icon: tab.icon,
      focused: tab.key === active,
      testID: `admin-tab-${tab.key}`,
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
  return <GlassTabBar items={items} tone="admin" accessibilityLabel="Navigation SNOWOLF" />;
}

export default function AdminLayout() {
  const { colors } = useTheme();
  const inset = useGlassTabBarInset();
  return (
    <FloatingBarInsetProvider inset={inset}>
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.background },
            animation: 'slide_from_right',
          }}
        />
        <AdminTabBar />
      </View>
    </FloatingBarInsetProvider>
  );
}
