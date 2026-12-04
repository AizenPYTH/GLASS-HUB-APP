import { inviteLink } from '../share-links';

const message = 'Rejoins Atelier & Co sur GlassHub Pro.\n2. Code boutique : K7P4-M2QX';

describe('liens d’envoi d’une invitation', () => {
  it('prépare WhatsApp, SMS et e-mail avec le message complet, encodé', () => {
    const encoded = encodeURIComponent(message);
    expect(inviteLink('whatsapp', message)).toBe(`https://wa.me/?text=${encoded}`);
    expect(inviteLink('sms', message, 'ios')).toBe(`sms:&body=${encoded}`);
    expect(inviteLink('sms', message, 'android')).toBe(`sms:?body=${encoded}`);
    expect(inviteLink('email', message)).toBe(
      `mailto:?subject=Invitation%20GlassHub%20Pro&body=${encoded}`,
    );
  });

  it('ne laisse passer aucun caractère qui casserait le lien', () => {
    for (const channel of ['whatsapp', 'sms', 'email'] as const) {
      const link = inviteLink(channel, message, 'ios');
      expect(link).not.toMatch(/\s/);
      expect(decodeURIComponent(link.split(/text=|body=/)[1] ?? '')).toBe(message);
    }
  });
});
