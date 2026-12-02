import { z } from 'zod';

import { supabase } from '@/lib/supabase/client';

import { loginEmailFor, normalizePassword } from './login';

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

export async function updatePassword(password: string) {
  const { error } = await supabase.auth.updateUser({ password });
  if (error) throw error;
}

/** Première connexion : le mot de passe vient d'être changé ; enregistre l'adresse e-mail. */
export async function completeFirstLogin(email: string) {
  const { error } = await supabase.rpc('complete_first_login', { p_email: email.trim().toLowerCase() });
  if (error) throw error;
}
