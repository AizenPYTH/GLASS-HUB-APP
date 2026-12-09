import * as Updates from 'expo-updates';
import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import { useToast, type ToastInput } from '@/ui';

/** Intervalle minimal entre deux vérifications quand l'app revient au premier plan. */
const CHECK_INTERVAL_MS = 30 * 60 * 1000;

/**
 * Mises à jour à distance (EAS Update). Au lancement, l'app télécharge en arrière-plan la dernière
 * mise à jour publiée pour sa version ; elle s'applique au lancement suivant. Comme l'app reste
 * souvent ouverte toute la journée en boutique, on vérifie aussi au retour au premier plan (au
 * plus toutes les 30 min). Quand une mise à jour est prête, on propose de redémarrer : jamais de
 * redémarrage imposé au milieu d'une vente.
 */
export function UpdateWatcher() {
  const toast = useToast();
  const toastRef = useRef<(input: ToastInput) => void>(toast);
  const announced = useRef(false);
  const { isUpdatePending } = Updates.useUpdates();

  useEffect(() => {
    toastRef.current = toast;
  }, [toast]);

  useEffect(() => {
    if (!isUpdatePending || announced.current) return;
    announced.current = true;
    toastRef.current({
      tone: 'info',
      title: 'Mise à jour prête',
      message: 'Redémarrez l’app pour l’installer (quelques secondes).',
      duration: 15000,
      action: { label: 'Redémarrer', onPress: () => void Updates.reloadAsync() },
    });
  }, [isUpdatePending]);

  useEffect(() => {
    if (__DEV__ || !Updates.isEnabled) return undefined;
    let lastCheck = Date.now(); // la vérification du lancement est faite par expo-updates
    let busy = false;

    const check = async () => {
      if (busy || announced.current || Date.now() - lastCheck < CHECK_INTERVAL_MS) return;
      busy = true;
      lastCheck = Date.now();
      try {
        const result = await Updates.checkForUpdateAsync();
        // Le téléchargement passe isUpdatePending à vrai : le message s'affiche alors.
        if (result.isAvailable) await Updates.fetchUpdateAsync();
      } catch {
        // Hors ligne ou serveur indisponible : nouvel essai au prochain retour au premier plan.
        lastCheck = 0;
      } finally {
        busy = false;
      }
    };

    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void check();
    });
    return () => subscription.remove();
  }, []);

  return null;
}
