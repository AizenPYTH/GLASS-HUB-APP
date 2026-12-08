import type { Href } from 'expo-router';
import {
  Boxes,
  History,
  House,
  Search,
  ShoppingCart,
  User,
  type LucideIcon,
} from 'lucide-react-native';

import { useOrders } from '@/features/orders/api';

export type ShopSectionName = 'index' | 'stock' | 'orders' | 'search' | 'history' | 'account';

/** Les six espaces de la boutique, dans l'ordre de la barre d'onglets (mobile) et latérale (site). */
export const shopSections: {
  name: ShopSectionName;
  title: string;
  icon: LucideIcon;
  href: Href;
}[] = [
  { name: 'index', title: 'Accueil', icon: House, href: '/' },
  { name: 'stock', title: 'Présentoir', icon: Boxes, href: '/stock' },
  { name: 'orders', title: 'Commandes', icon: ShoppingCart, href: '/orders' },
  { name: 'search', title: 'Recherche', icon: Search, href: '/search' },
  { name: 'history', title: 'Historique', icon: History, href: '/history' },
  { name: 'account', title: 'Compte', icon: User, href: '/account' },
];

const sectionPaths: [RegExp, ShopSectionName][] = [
  [/^\/$/, 'index'],
  [/^\/stock\/?$/, 'stock'],
  [/^\/(orders|order\/)/, 'orders'],
  [/^\/(search|modele-client)/, 'search'],
  [/^\/history\/?$/, 'history'],
  [/^\/(account|team|prices|change-password|delete-account|inviter-equipe)/, 'account'],
];

/** Section d'une adresse (la fiche référence garde la section d'où l'on vient : null). */
export function sectionForPath(pathname: string): ShopSectionName | null {
  return sectionPaths.find(([pattern]) => pattern.test(pathname))?.[1] ?? null;
}

/** Pastille « Commandes » : nombre de références au panier (même requête que l'écran). */
export function useCartCount(displayId: string | null | undefined) {
  const orders = useOrders(displayId ?? null);
  return orders.data?.find((order) => order.status === 'draft')?.order_items?.length ?? 0;
}
