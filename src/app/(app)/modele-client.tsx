import { Redirect, router } from 'expo-router';

import { useSession } from '@/features/auth/session-provider';
import { CustomerModelPanel } from '@/features/model-finder/customer-model-panel';
import { Halo, NavBar, Screen } from '@/ui';

/**
 * « Modèle du client » en plein écran (iPhone et site étroit). Sur le site large, le même contenu
 * s'ouvre dans une boîte de dialogue depuis la Recherche.
 */
export default function CustomerModelScreen() {
  const { shop } = useSession();
  if (!shop) return <Redirect href="/" />;
  return (
    <Screen edges={['top', 'bottom']} maxWidth={640} backdrop={<Halo height={360} />}>
      <NavBar title="Modèle du client" fallbackHref="/search" />
      <CustomerModelPanel
        shopId={shop.shop_id}
        onShowResults={(query) =>
          router.navigate({ pathname: '/search', params: { q: query, t: String(Date.now()) } })
        }
      />
    </Screen>
  );
}
