import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

import { env } from '../env';
import type { Database } from './database.types';
import { secureStorage } from './secure-storage';

/**
 * Client Supabase unique de l'application.
 * Utilise uniquement l'URL et la clé PUBLIQUE : la protection des données est assurée
 * par les règles RLS et les fonctions serveur (cf. supabase/migrations).
 *
 * Si la configuration est absente, le client pointe vers une adresse neutre et
 * l'application affiche un écran « Configuration requise » au lieu de planter.
 */
export const supabase = createClient<Database>(
  env.isSupabaseConfigured ? env.supabaseUrl : 'http://127.0.0.1:54321',
  env.isSupabaseConfigured ? env.supabasePublishableKey : 'not-configured',
  {
    auth: {
      storage: secureStorage,
      storageKey: 'glasshub.auth',
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
    global: {
      headers: { 'x-client-info': 'glasshub-pro' },
    },
  },
);

// Rafraîchit le jeton uniquement quand l'app est au premier plan (recommandation Supabase).
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') {
      void supabase.auth.startAutoRefresh();
    } else {
      void supabase.auth.stopAutoRefresh();
    }
  });
}
