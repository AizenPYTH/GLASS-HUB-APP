import { toUserMessage } from '../errors';

describe('toUserMessage', () => {
  it('traduit les codes métier du serveur', () => {
    expect(toUserMessage({ message: 'GH_STOCK_INSUFFICIENT' })).toMatch(/Stock insuffisant/);
    expect(toUserMessage({ message: 'GH_FORBIDDEN', code: '42501' })).toMatch(/droits/);
  });

  it("traduit les erreurs d'authentification", () => {
    expect(
      toUserMessage({ code: 'invalid_credentials', message: 'Invalid login credentials' }),
    ).toBe('Identifiant ou mot de passe incorrect.');
  });

  it('ne montre jamais un message technique brut', () => {
    expect(toUserMessage({ message: 'relation "x" does not exist' })).toBe(
      'Une erreur est survenue. Réessayez.',
    );
    expect(toUserMessage(new TypeError('Network request failed'))).toBe(
      'Connexion impossible. Vérifiez votre réseau.',
    );
  });
});
