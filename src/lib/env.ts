/**
 * Configuration publique de l'application.
 * Seules des valeurs PUBLIQUES sont lues ici (préfixe EXPO_PUBLIC_, embarquées dans l'app).
 * Aucun secret (clé service_role, mot de passe de base…) ne doit jamais transiter par ce fichier.
 */
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim() ?? '';
const supabasePublishableKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ?? '';

function isValidUrl(value: string) {
  return /^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(value);
}

/** Garde-fou : refuse une clé secrète placée par erreur dans la configuration publique. */
function looksLikeSecretKey(value: string) {
  if (value.startsWith('sb_secret_')) return true;
  const payload = value.split('.')[1];
  if (!payload) return false;
  try {
    const json = JSON.parse(globalThis.atob(payload.replace(/-/g, '+').replace(/_/g, '/')));
    return json?.role === 'service_role';
  } catch {
    return false;
  }
}

export const env = {
  supabaseUrl,
  supabasePublishableKey,
  isSupabaseConfigured:
    isValidUrl(supabaseUrl) &&
    supabasePublishableKey.length > 20 &&
    !looksLikeSecretKey(supabasePublishableKey),
  usesSecretKeyByMistake: looksLikeSecretKey(supabasePublishableKey),
} as const;
