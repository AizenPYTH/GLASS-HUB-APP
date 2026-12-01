import * as Linking from 'expo-linking';
import { z } from 'zod';

import { supabase } from '@/lib/supabase/client';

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

export async function signInWithPassword(email: string, password: string) {
  const { error } = await supabase.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  });
  if (error) throw error;
}

/** Envoie l'e-mail de réinitialisation ; le lien rouvre l'application. */
export async function requestPasswordReset(email: string) {
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
    redirectTo: Linking.createURL('/auth/callback'),
  });
  if (error) throw error;
}

export async function updatePassword(password: string) {
  const { error } = await supabase.auth.updateUser({ password });
  if (error) throw error;
}

type EmailOtpType = 'invite' | 'recovery' | 'magiclink' | 'email' | 'email_change' | 'signup';
const otpTypes: readonly EmailOtpType[] = [
  'invite',
  'recovery',
  'magiclink',
  'email',
  'email_change',
  'signup',
];

/**
 * Finalise un lien reçu par e-mail (activation, invitation, réinitialisation).
 * Accepte les trois formats possibles : token_hash (recommandé), code PKCE, ou jetons dans le fragment.
 * Renvoie le type de lien pour orienter l'utilisateur.
 */
export async function completeAuthLink(url: string): Promise<EmailOtpType | null> {
  const parsed = new URL(url.replace(/^([a-z0-9+.-]+):\/\/\//i, '$1://host/'));
  const params = new URLSearchParams(parsed.search);
  const fragment = new URLSearchParams(parsed.hash.replace(/^#/, ''));

  const errorDescription = params.get('error_description') ?? fragment.get('error_description');
  if (errorDescription) throw new Error(errorDescription);

  const rawType = params.get('type') ?? fragment.get('type');
  const type = otpTypes.find((t) => t === rawType) ?? null;

  const tokenHash = params.get('token_hash');
  if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
    if (error) throw error;
    return type;
  }

  const code = params.get('code');
  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) throw error;
    return type;
  }

  const accessToken = fragment.get('access_token');
  const refreshToken = fragment.get('refresh_token');
  if (accessToken && refreshToken) {
    const { error } = await supabase.auth.setSession({
      access_token: accessToken,
      refresh_token: refreshToken,
    });
    if (error) throw error;
    return type;
  }

  throw new Error('GH_INVALID_LINK');
}
