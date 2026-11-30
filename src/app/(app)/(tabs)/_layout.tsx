import { Tabs } from 'expo-router';
import { Boxes, House, Search, ShoppingCart, User } from 'lucide-react-native';
import { StyleSheet } from 'react-native';

import { useSession } from '@/features/auth/session-provider';
import { colors, fontFamily } from '@/ui';

export default function TabsLayout() {
  const { can, display } = useSession();
  const showOrders = !!display && can('order.manage');

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.accentText,
        tabBarInactiveTintColor: colors.textTertiary,
        tabBarStyle: styles.tabBar,
        tabBarLabelStyle: styles.label,
        sceneStyle: { backgroundColor: colors.background },
      }}>
      <Tabs.Screen
        name="index"
        options={{ title: 'Accueil', tabBarIcon: ({ color, size }) => <House color={color} size={size - 2} /> }}
      />
      <Tabs.Screen
        name="search"
        options={{ title: 'Recherche', tabBarIcon: ({ color, size }) => <Search color={color} size={size - 2} /> }}
      />
      <Tabs.Screen
        name="stock"
        options={{ title: 'Stock', tabBarIcon: ({ color, size }) => <Boxes color={color} size={size - 2} /> }}
      />
      <Tabs.Screen
        name="orders"
        options={{
          title: 'Commandes',
          href: showOrders ? undefined : null,
          tabBarIcon: ({ color, size }) => <ShoppingCart color={color} size={size - 2} />,
        }}
      />
      <Tabs.Screen
        name="account"
        options={{ title: 'Compte', tabBarIcon: ({ color, size }) => <User color={color} size={size - 2} /> }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    backgroundColor: '#0A0B0E',
    borderTopColor: colors.border,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  label: { fontFamily: fontFamily.medium, fontSize: 11 },
});
