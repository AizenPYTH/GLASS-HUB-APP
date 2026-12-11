/**
 * Filigrane de traçabilité : 4 premiers caractères de l'identifiant de la boutique, puis de
 * l'utilisateur (« 1a2b·3c4d »). Il n'empêche pas une capture d'écran ou une photo, mais permet à
 * SNOWOLF de retrouver la boutique et le compte d'origine d'une fuite (Administration →
 * Protection du catalogue → « Identifier un filigrane »). Aucune donnée personnelle lisible.
 */
export function catalogTrace(
  shopId: string | null | undefined,
  userId: string | null | undefined,
): string | null {
  const part = (id: string | null | undefined) => (id ?? '').replace(/-/g, '').slice(0, 4).toLowerCase();
  const shop = part(shopId);
  const user = part(userId);
  if (shop.length < 4 && user.length < 4) return null;
  return `${shop || '0000'}·${user || '0000'}`;
}
