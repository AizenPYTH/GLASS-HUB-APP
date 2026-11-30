import { ScreenHeader, NavBar } from '@/ui';

/** En-tête des écrans d'administration SNOWOLF : retour unifié + mention de l'espace. */
export function AdminHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <>
      <NavBar fallbackHref="/admin" />
      <ScreenHeader eyebrow="Administration SNOWOLF" title={title} subtitle={subtitle} />
    </>
  );
}
