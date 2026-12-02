import { extractDisplayToken } from '@/features/displays/qr';

import {
  DEMO_DISPLAY_QR,
  DEMO_DISPLAY_TOKEN,
  isDemoDisplay,
  isDemoPayload,
  isDemoToken,
} from '../demo-display';

describe('QR du présentoir de démonstration', () => {
  it('utilise exactement le format des étiquettes réelles', () => {
    expect(DEMO_DISPLAY_QR).toBe(`glasshub://d/${DEMO_DISPLAY_TOKEN}`);
    expect(extractDisplayToken(DEMO_DISPLAY_QR)).toBe(DEMO_DISPLAY_TOKEN);
  });

  it('ne peut jamais désigner un présentoir réel (jetons réels : 24 caractères)', () => {
    expect(DEMO_DISPLAY_TOKEN).toHaveLength(30);
    expect(DEMO_DISPLAY_TOKEN).not.toHaveLength(24);
  });

  it('est reconnu uniquement sur son contenu exact', () => {
    expect(isDemoPayload(DEMO_DISPLAY_QR)).toBe(true);
    expect(isDemoPayload(`  ${DEMO_DISPLAY_QR}\n`)).toBe(true);
    expect(isDemoPayload(`https://exemple.fr/d/${DEMO_DISPLAY_TOKEN}`)).toBe(false);
    expect(isDemoPayload(`glasshub://d/${DEMO_DISPLAY_TOKEN}?x=1`)).toBe(false);
    expect(isDemoPayload(DEMO_DISPLAY_TOKEN)).toBe(false);
    expect(isDemoPayload(DEMO_DISPLAY_QR.toUpperCase())).toBe(false);
    expect(isDemoToken(DEMO_DISPLAY_TOKEN)).toBe(true);
    expect(isDemoToken('GH001-DEMO-glasshub-presentoiR')).toBe(false);
  });

  it('identifie le présentoir de démonstration sans confusion avec un identifiant réel', () => {
    expect(isDemoDisplay('demo-gh-001')).toBe(true);
    expect(isDemoDisplay('8e1f0b4c-2b8e-4a7e-9a0c-1f2e3d4c5b6a')).toBe(false);
    expect(isDemoDisplay(null)).toBe(false);
  });
});

describe('contenu scanné quelconque', () => {
  it('n’est jamais interprété comme une adresse ou une commande', () => {
    const hostile = [
      'https://exemple.fr/paiement',
      'http://exemple.fr/d/abcdefghijklmnop',
      'javascript:alert(document.cookie)',
      'tel:+33100000000',
      'sms:+33100000000?body=x',
      'WIFI:T:WPA;S:reseau;P:motdepasse;;',
      'rm -rf / ; echo pwned',
      'glasshub://admin/delete',
      'glasshub://d/../../etc/passwd',
      `glasshub://d/${'a'.repeat(65)}`,
      'GH-001',
    ];
    for (const raw of hostile) {
      expect(extractDisplayToken(raw)).toBeNull();
      expect(isDemoPayload(raw)).toBe(false);
    }
  });
});
