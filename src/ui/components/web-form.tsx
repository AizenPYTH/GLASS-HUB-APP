import { createElement, type ReactNode } from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

export type WebFormProps = {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  /**
   * Identifiant du compte, quand la page n'a pas de champ identifiant (nouveau mot de passe) :
   * le gestionnaire de mots de passe du navigateur enregistre le mot de passe sous ce nom.
   */
  username?: string | null;
  testID?: string;
};

const hiddenInput = {
  position: 'absolute',
  width: 1,
  height: 1,
  opacity: 0,
  overflow: 'hidden',
  pointerEvents: 'none',
} as const;

/**
 * Site : regroupe les champs dans un vrai formulaire HTML, pour que le navigateur reconnaisse
 * la connexion (remplissage automatique, proposition d'enregistrer le mot de passe). L'envoi
 * reste fait par les boutons et la touche Entrée de l'écran : le formulaire n'envoie rien
 * lui-même. Sur iPhone : simple conteneur.
 */
export function WebForm({ children, style, username, testID }: WebFormProps) {
  if (Platform.OS !== 'web') {
    return (
      <View style={style} testID={testID}>
        {children}
      </View>
    );
  }
  return createElement(
    'form',
    {
      noValidate: true,
      autoComplete: 'on',
      'data-testid': testID,
      onSubmit: (event: { preventDefault: () => void }) => event.preventDefault(),
      style: { display: 'flex', flexDirection: 'column', ...StyleSheet.flatten(style) },
    },
    username
      ? createElement('input', {
          key: 'username',
          type: 'text',
          name: 'username',
          autoComplete: 'username',
          value: username,
          readOnly: true,
          tabIndex: -1,
          'aria-hidden': true,
          style: hiddenInput,
        })
      : null,
    children,
  );
}
