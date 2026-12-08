import { Tabs } from 'expo-router';
import { Easing } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import type { BottomTabBarProps } from 'expo-router/tabs';
import { House } from 'lucide-react-native';

import { useSession } from '@/features/auth/session-provider';
import { shopSections, useCartCount } from '@/features/navigation/shop-sections';
import { useStockRealtime } from '@/features/stock/use-stock-realtime';
import {
  FloatingBarInsetProvider,
  GlassTabBar,
  useGlassTabBarInset,
  useTheme,
  useWebLayout,
} from '@/ui';

const tabIcons = Object.fromEntries(shopSections.map((section) => [section.name, section.icon]));

/**
 * Changement d'onglet « Atelier » : fondu (≈ 140 ms) et montée de 10 pt, 320 ms courbe « posée ».
 * Animations réduites : fondu de 120 ms, sans déplacement.
 */
type SceneProgress = Parameters<
  NonNullable<
    NonNullable<React.ComponentProps<typeof Tabs>['screenOptions']> extends infer O
      ? O extends { sceneStyleInterpolator?: infer I }
        ? I
        : never
      : never
  >
>[0];
const settle = Easing.bezier(0.2, 0.8, 0.2, 1);
function tabTransition(reduceMotion: boolean) {
  if (reduceMotion) {
    return {
      transitionSpec: { animation: 'timing' as const, config: { duration: 120 } },
      sceneStyleInterpolator: ({ current }: SceneProgress) => ({
        sceneStyle: {
          opacity: current.progress.interpolate({ inputRange: [-1, 0, 1], outputRange: [0, 1, 0] }),
        },
      }),
    };
  }
  return {
    transitionSpec: { animation: 'timing' as const, config: { duration: 320, easing: settle } },
    sceneStyleInterpolator: ({ current }: SceneProgress) => ({
      sceneStyle: {
        // Avec la courbe « posée », l'opacité est pleine après ≈ 140 ms.
        opacity: current.progress.interpolate({
          inputRange: [-1, -0.25, 0, 0.25, 1],
          outputRange: [0, 0.6, 1, 0.6, 0],
        }),
        transform: [
          {
            translateY: current.progress.interpolate({
              inputRange: [-1, 0, 1],
              outputRange: [10, 0, 10],
            }),
          },
        ],
      },
    }),
  };
}

/** Barre d'onglets boutique : verre givré flottant, onglet actif en bleu électrique. */
function ShopTabBar({ state, descriptors, emitter, navigateToTab }: BottomTabBarProps) {
  const { can, display } = useSession();
  const canOrder = !!display && can('order.manage');
  // Pastille « Commandes » : nombre de références au panier (même requête que l'écran).
  const cartCount = useCartCount(canOrder ? display?.id : null);
  const items = state.routes
    .map((route, index) => ({ route, index, options: descriptors[route.key]?.options }))
    .filter(({ options }) => options && !options.hidden)
    .map(({ route, index, options }) => ({
      key: route.key,
      label: options?.title ?? route.name,
      icon: tabIcons[route.name] ?? House,
      focused: index === state.index,
      testID: `tab-${route.name}`,
      name: route.name,
      badge: route.name === 'orders' ? cartCount : undefined,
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
  const mobileInset = useGlassTabBarInset();
  const reduceMotion = useReducedMotion();
  // Site (> 860 px) : la barre latérale de (app)/_layout remplace la barre d'onglets.
  const { desktop } = useWebLayout();
  const inset = desktop ? 0 : mobileInset;
  // Quantités synchronisées en direct entre les téléphones de la boutique.
  useStockRealtime(display?.id);

  return (
    <FloatingBarInsetProvider inset={inset}>
      <Tabs
        tabBar={(props) => (desktop ? null : <ShopTabBar {...props} />)}
        screenOptions={{
          headerShown: false,
          sceneStyle: { backgroundColor: colors.background },
          animation: 'fade',
          ...tabTransition(reduceMotion),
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
