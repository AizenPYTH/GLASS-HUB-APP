import { Tabs } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/tabs';
import {
  Boxes,
  History,
  House,
  Search,
  ShoppingCart,
  User,
  type LucideIcon,
} from 'lucide-react-native';

import { useSession } from '@/features/auth/session-provider';
import { useStockRealtime } from '@/features/stock/use-stock-realtime';
import { FloatingBarInsetProvider, GlassTabBar, useGlassTabBarInset, useTheme } from '@/ui';

const tabIcons: Record<string, LucideIcon> = {
  index: House,
  stock: Boxes,
  orders: ShoppingCart,
  search: Search,
  history: History,
  account: User,
};

/** Barre d'onglets boutique : verre givré flottant, onglet actif en bleu électrique. */
function ShopTabBar({ state, descriptors, emitter, navigateToTab }: BottomTabBarProps) {
  const items = state.routes
    .map((route, index) => ({ route, index, options: descriptors[route.key]?.options }))
    .filter(({ options }) => options && !options.hidden)
    .map(({ route, index, options }) => ({
      key: route.key,
      label: options?.title ?? route.name,
      icon: tabIcons[route.name] ?? House,
      focused: index === state.index,
      testID: `tab-${route.name}`,
      onPress: () => {
        const event = emitter.emit({
          type: 'tabPress',
          target: route.key,
          canPreventDefault: true,
        });
        if (index !== state.index && !event.defaultPrevented) navigateToTab(route.key);
      },
      onLongPress: () => emitter.emit({ type: 'tabLongPress', target: route.key }),
    }));
  return <GlassTabBar items={items} accessibilityLabel="Navigation principale" />;
}

/** Six espaces : Accueil, Présentoir, Commandes, Recherche, Historique, Compte. */
export default function TabsLayout() {
  const { can, display } = useSession();
  const { colors } = useTheme();
  const showOrders = !!display && can('order.manage');
  const inset = useGlassTabBarInset();
  // Quantités synchronisées en direct entre les téléphones de la boutique.
  useStockRealtime(display?.id);

  return (
    <FloatingBarInsetProvider inset={inset}>
      <Tabs
        tabBar={(props) => <ShopTabBar {...props} />}
        screenOptions={{
          headerShown: false,
          sceneStyle: { backgroundColor: colors.background },
          animation: 'fade',
        }}>
        <Tabs.Screen name="index" options={{ title: 'Accueil' }} />
        <Tabs.Screen name="stock" options={{ title: 'Présentoir' }} />
        <Tabs.Screen
          name="orders"
          options={{ title: 'Commandes', href: showOrders ? undefined : null }}
        />
        <Tabs.Screen name="search" options={{ title: 'Recherche' }} />
        <Tabs.Screen name="history" options={{ title: 'Historique' }} />
        <Tabs.Screen name="account" options={{ title: 'Compte' }} />
      </Tabs>
    </FloatingBarInsetProvider>
  );
}
