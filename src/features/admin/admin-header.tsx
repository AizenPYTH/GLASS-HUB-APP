import { NavBar, ScreenHeader } from '@/ui';

/**
 * En-tête des écrans d'administration SNOWOLF : retour unifié et sur-titre violet, qui distingue
 * d'un coup d'œil l'espace SNOWOLF de l'espace boutique.
 */
export function AdminHeader({
  title,
  subtitle,
  back = true,
}: {
  title: string;
  subtitle?: string;
  /** Faux pour les écrans racines de la barre d'onglets SNOWOLF. */
  back?: boolean;
}) {
  return (
    <>
      {back ? <NavBar fallbackHref="/admin" /> : null}
      <ScreenHeader
        eyebrow="Administration SNOWOLF"
        title={title}
        subtitle={subtitle}
        tone="admin"
      />
    </>
  );
}
