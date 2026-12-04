import {
  formatCode,
  formatCodeInput,
  invitationMessage,
  loginEmailFor,
  normalizePassword,
  normalizeShopCode,
} from '../login';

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
    expect(formatCode('7KQ29XMB')).toBe('7KQ2-9XMB');
  });

  it('prépare un message d’invitation court : code boutique, code d’activation, identifiant', () => {
    const message = invitationMessage({
      shopName: 'Atelier Test',
      shopCode: 'K7P4-M2QX',
      loginId: 'lea-1234',
      code: 'ABCD2345',
    });
    expect(message).toContain('K7P4-M2QX');
    expect(message).toContain('ABCD-2345');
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

describe('saisie d’un code avec tiret automatique', () => {
  it('ajoute le tiret après le 4e caractère, en majuscules', () => {
    let value = '';
    for (const ch of 'k7p4m2qx') value = formatCodeInput(value + ch, value);
    expect(value).toBe('K7P4-M2QX');
    expect(formatCodeInput('abc', 'ab')).toBe('ABC');
    expect(formatCodeInput('abcd', 'abc')).toBe('ABCD-');
  });

  it('accepte un code collé sous toutes ses formes et limite à 8 caractères', () => {
    expect(formatCodeInput('k7p4 m2qx')).toBe('K7P4-M2QX');
    expect(formatCodeInput('K7P4-M2QX')).toBe('K7P4-M2QX');
    expect(formatCodeInput('K7P4M2QX99')).toBe('K7P4-M2QX');
    expect(formatCodeInput('ABCD--', 'ABCD-')).toBe('ABCD-');
  });

  it('ne bloque jamais l’effacement', () => {
    expect(formatCodeInput('ABCD', 'ABCD-')).toBe('ABCD');
    expect(formatCodeInput('ABCD-', 'ABCD-E')).toBe('ABCD');
    expect(formatCodeInput('ABC', 'ABCD')).toBe('ABC');
    expect(formatCodeInput('', 'A')).toBe('');
  });
});
