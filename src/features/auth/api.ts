import { z } from 'zod';

import { supabase } from '@/lib/supabase/client';

import { loginEmailFor, normalizePassword, normalizeShopCode } from './login';

export const emailSchema = z
  .string()
  .trim()
  .min(1, 'Saisissez votre adresse e-mail.')
  .email('Adresse e-mail invalide.');

/** Règles alignées sur la configuration Supabase (supabase/config.jsonc). */
export const passwordSchema = z
  .string()
  .min(10, '10 caractères minimum.')
  .regex(/[a-z]/, 'Ajoutez au moins une minuscule.')
  .regex(/[A-Z]/, 'Ajoutez au moins une majuscule.')
  .regex(/[0-9]/, 'Ajoutez au moins un chiffre.');

/** Connexion avec un identifiant (« julien-4821 ») ou, pour l'équipe SNOWOLF, une adresse e-mail. */
export async function signInWithLogin(login: string, password: string) {
  const email = loginEmailFor(login);
  if (!email) throw new Error('GH_INVALID_LOGIN');
  const { error } = await supabase.auth.signInWithPassword({
    email,
    password: normalizePassword(password),
  });
  if (error) throw error;
}

export type FoundShop = {
  name: string;
  address: string | null;
  postalCode: string | null;
  city: string | null;
  shopCode: string;
  displayCount: number;
};

/** Reconnaissance de la boutique par son code (nom, adresse, présentoirs), avant connexion. */
export async function findShop(input: string): Promise<FoundShop | null> {
  const code = normalizeShopCode(input);
  if (!code) return null;
  const { data, error } = await supabase.rpc('find_shop', { p_code: code });
  if (error) throw error;
  if (!data) return null;
  const value = data as {
    name: string;
    address?: string | null;
    postal_code?: string | null;
    city: string | null;
    shop_code: string;
    display_count?: number;
  };
  return {
    name: value.name,
    address: value.address ?? null,
    postalCode: value.postal_code ?? null,
    city: value.city,
    shopCode: value.shop_code,
    displayCount: value.display_count ?? 0,
  };
}

/**
 * Première connexion sans identifiant : code boutique + code d'activation → compte en attente de
 * la boutique, connecté avec ce code (l'écran « Première connexion » s'ouvre ensuite).
 */
export async function activateWithCode(shopCode: string, code: string): Promise<string> {
  const { data, error } = await supabase.rpc('resolve_activation', {
    p_shop_code: shopCode,
    p_code: code,
  });
  if (error) throw error;
  if (!data) throw new Error('GH_ACTIVATION_CODE_INVALID');
  await signInWithLogin(data, code);
  return data;
}

export async function updatePassword(password: string) {
  const { error } = await supabase.auth.updateUser({ password });
  if (error) throw error;
}

/** Première connexion : le mot de passe vient d'être changé ; enregistre l'adresse e-mail. */
export async function completeFirstLogin(email: string) {
  const { error } = await supabase.rpc('complete_first_login', {
    p_email: email.trim().toLowerCase(),
  });
  if (error) throw error;
}
