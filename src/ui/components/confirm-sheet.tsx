import type { LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { spacing } from '../theme/tokens';
import { Button } from './button';
import { Notice } from './feedback';
import { Sheet } from './sheet';

export type ConfirmSheetProps = {
  visible: boolean;
  onClose: () => void;
  title: string;
  message?: string;
  confirmLabel: string;
  cancelLabel?: string;
  onConfirm: () => void;
  /** « danger » pour une action destructrice ou irréversible. */
  tone?: 'primary' | 'danger';
  icon?: LucideIcon;
  loading?: boolean;
  /** Message d'erreur affiché sans fermer la feuille. */
  error?: string | null;
  /** Détails supplémentaires (récapitulatif, saisie de motif…). */
  children?: ReactNode;
  confirmDisabled?: boolean;
  /** Contenu long (récapitulatif de commande…) : défilement dans la feuille. */
  scrollable?: boolean;
  testID?: string;
};

/** Confirmation des actions sensibles : récapitulatif clair, bouton d'action explicite, annulation. */
export function ConfirmSheet({
  visible,
  onClose,
  title,
  message,
  confirmLabel,
  cancelLabel = 'Annuler',
  onConfirm,
  tone = 'primary',
  icon,
  loading = false,
  error,
  children,
  confirmDisabled = false,
  scrollable,
  testID,
}: ConfirmSheetProps) {
  return (
    <Sheet
      visible={visible}
      onClose={loading ? () => undefined : onClose}
      title={title}
      subtitle={message}
      icon={icon}
      scrollable={scrollable}
      tone={tone === 'danger' ? 'danger' : 'accent'}>
      {children}
      {error ? <Notice tone="danger" message={error} /> : null}
      <View style={styles.actions}>
        <Button
          label={confirmLabel}
          variant={tone === 'danger' ? 'danger' : 'primary'}
          onPress={onConfirm}
          loading={loading}
          disabled={confirmDisabled}
          testID={testID}
        />
        <Button label={cancelLabel} variant="ghost" onPress={onClose} disabled={loading} />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  actions: { gap: spacing.xs, marginTop: spacing.xs },
});
