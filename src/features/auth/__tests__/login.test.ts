import {
  CONNECTION_QR_VALUE,
  formatCode,
  invitationMessage,
  isConnectionQr,
  loginEmailFor,
  normalizePassword,
  normalizeShopCode,
} from '../login';

describe('QR commun de connexion', () => {
  it('reconnaît uniquement le QR GlassHub de connexion', () => {
    expect(isConnectionQr(CONNECTION_QR_VALUE)).toBe(true);
    expect(isConnectionQr(' glasshub://connexion/ ')).toBe(true);
    expect(isConnectionQr('glasshub://connexion?login=julien-4821')).toBe(true);
    for (const other of [
      'https://exemple.fr/connexion',
      'glasshub://d/abcdefghijklmnopqrstuvwx',
      'glasshub://connexion/../admin',
      'javascript:alert(1)',
      '',
      null,
    ]) {
      expect(isConnectionQr(other)).toBe(false);
    }
  });
});

describe('identifiant de connexion', () => {
  it('transforme un identifiant en adresse technique et garde une adresse e-mail', () => {
    expect(loginEmailFor(' Julien-4821 ')).toBe('julien-4821@id.glasshub.invalid');
    expect(loginEmailFor('admin@glasshub.test')).toBe('admin@glasshub.test');
    expect(loginEmailFor('a')).toBeNull();
    expect(loginEmailFor('nom avec espace')).toBeNull();
    expect(loginEmailFor('x@y')).toBeNull();
  });

  it('remet en forme un code provisoire sans toucher aux vrais mots de passe', () => {
    expect(normalizePassword('7kq2 9xmb')).toBe('7KQ29XMB');
    expect(normalizePassword('7KQ2-9XMB')).toBe('7KQ29XMB');
    expect(normalizePassword('MonMotDePasse2026')).toBe('MonMotDePasse2026');
    expect(normalizePassword('abcd efgh ij')).toBe('abcd efgh ij');
    expect(formatCode('7KQ29XMB')).toBe('7KQ2 9XMB');
  });

  it('prépare un message d’invitation court : code boutique, code d’activation, identifiant', () => {
    const message = invitationMessage({
      shopName: 'Atelier Test',
      shopCode: 'K7P4-M2QX',
      loginId: 'lea-1234',
      code: 'ABCD2345',
    });
    expect(message).toContain('K7P4-M2QX');
    expect(message).toContain('ABCD 2345');
    expect(message).toContain('lea-1234');
    expect(message.split('\n').length).toBeLessThanOrEqual(8);
  });

  it('remet en forme le code boutique saisi librement', () => {
    expect(normalizeShopCode('k7p4 m2qx')).toBe('K7P4-M2QX');
    expect(normalizeShopCode('K7P4M2QX')).toBe('K7P4-M2QX');
    expect(normalizeShopCode(' k7p4-m2qx ')).toBe('K7P4-M2QX');
    expect(normalizeShopCode('K7P4')).toBeNull();
    expect(normalizeShopCode('julie-4821')).toBeNull();
  });
});
