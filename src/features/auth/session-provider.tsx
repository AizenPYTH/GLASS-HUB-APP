import type { Session } from '@supabase/supabase-js';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as SecureStore from 'expo-secure-store';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';

import { demoDisplaySummary } from '@/features/demo/demo-display';
import { stopDemo } from '@/features/demo/demo-store';
import { useDemoMode } from '@/features/demo/use-demo';
import { supabase } from '@/lib/supabase/client';

import {
  myContextSchema,
  type DisplaySummary,
  type Membership,
  type MyContext,
} from './context-schema';
import type { Permission } from './permissions';

type AuthStatus = 'loading' | 'signedOut' | 'signedIn';

type SessionContextValue = {
  status: AuthStatus;
  session: Session | null;
  context: MyContext | null;
  contextLoading: boolean;
  contextError: unknown;
  isPlatformStaff: boolean;
  isPlatformAdmin: boolean;
  /** Boutique et présentoir actifs. */
  shop: Membership | null;
  display: DisplaySummary | null;
  selectDisplay: (displayId: string) => void;
  can: (permission: Permission) => boolean;
  refreshContext: () => Promise<void>;
  signOut: () => Promise<void>;
};

const SessionContext = createContext<SessionContextValue | null>(null);
const SELECTION_KEY = 'glasshub.selected-display';

async function readSelection(): Promise<string | null> {
  if (Platform.OS === 'web') return globalThis.localStorage?.getItem(SELECTION_KEY) ?? null;
  return SecureStore.getItemAsync(SELECTION_KEY);
}

async function writeSelection(displayId: string | null) {
  if (Platform.OS === 'web') {
    if (displayId) globalThis.localStorage?.setItem(SELECTION_KEY, displayId);
    else globalThis.localStorage?.removeItem(SELECTION_KEY);
    return;
  }
  if (displayId) await SecureStore.setItemAsync(SELECTION_KEY, displayId);
  else await SecureStore.deleteItemAsync(SELECTION_KEY);
}

async function fetchMyContext(): Promise<MyContext> {
  // Lecture seule : le chargement de session ne rattache JAMAIS l'utilisateur à une boutique.
  // Les invitations s'acceptent une par une, explicitement (src/features/invitations).
  const { data, error } = await supabase.rpc('get_my_context');
  if (error) throw error;
  return myContextSchema.parse(data);
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [session, setSession] = useState<Session | null>(null);
  const [selectedDisplayId, setSelectedDisplayId] = useState<string | null>(null);
  const demo = useDemoMode();

  useEffect(() => {
    let mounted = true;
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!mounted) return;
        setSession(data.session);
        setStatus(data.session ? 'signedIn' : 'signedOut');
      })
      .catch(() => mounted && setStatus('signedOut'));
    void readSelection().then((value) => mounted && setSelectedDisplayId(value));

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setStatus(nextSession ? 'signedIn' : 'signedOut');
      if (!nextSession) {
        stopDemo();
        queryClient.clear();
      }
    });
    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [queryClient]);

  const userId = session?.user.id ?? null;
  const contextQuery = useQuery({
    queryKey: ['my-context', userId],
    queryFn: fetchMyContext,
    enabled: status === 'signedIn' && !!userId,
    staleTime: 60_000,
  });

  const context = contextQuery.data ?? null;

  // Mémoïsation assurée par le React Compiler (experiments.reactCompiler dans app.json).
  const memberships = context?.memberships ?? [];
  let shop: Membership | null = memberships[0] ?? null;
  let display: DisplaySummary | null = shop?.displays[0] ?? null;
  for (const membership of memberships) {
    const match = membership.displays.find((d) => d.id === selectedDisplayId);
    if (match) {
      shop = membership;
      display = match;
      break;
    }
  }
  // Démonstration : le présentoir GH-001 simulé devient le présentoir actif. La boutique, le rôle
  // et les droits restent ceux du compte (aucun droit n'est ajouté pour la démonstration).
  if (demo.active) display = demoDisplaySummary;

  function selectDisplay(displayId: string) {
    stopDemo();
    setSelectedDisplayId(displayId);
    void writeSelection(displayId);
  }

  function can(permission: Permission) {
    return context?.platform_role === 'admin' || (shop?.permissions.includes(permission) ?? false);
  }

  async function refreshContext() {
    await queryClient.invalidateQueries({ queryKey: ['my-context'] });
  }

  /** Déconnexion de CET appareil uniquement (les autres appareils restent connectés). */
  async function signOut() {
    stopDemo();
    await supabase.auth.signOut({ scope: 'local' });
    await writeSelection(null);
    setSelectedDisplayId(null);
    queryClient.clear();
  }

  const value: SessionContextValue = {
    status,
    session,
    context,
    contextLoading: contextQuery.isLoading,
    contextError: contextQuery.error,
    isPlatformStaff: !!context?.platform_role,
    isPlatformAdmin: context?.platform_role === 'admin',
    shop,
    display,
    selectDisplay,
    can,
    refreshContext,
    signOut,
  };

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionContextValue {
  const value = useContext(SessionContext);
  if (!value) throw new Error('useSession doit être utilisé dans <SessionProvider>.');
  return value;
}
