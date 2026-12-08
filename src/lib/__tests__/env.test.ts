import { normalizeSupabaseUrl } from '../env';

describe('normalizeSupabaseUrl', () => {
  it('garde l’adresse du projet telle quelle', () => {
    expect(normalizeSupabaseUrl('https://exemple-fictif.supabase.co')).toBe(
      'https://exemple-fictif.supabase.co',
    );
  });

  it('retire l’adresse « REST » du tableau de bord, les barres finales et les espaces', () => {
    for (const value of [
      'https://exemple-fictif.supabase.co/',
      'https://exemple-fictif.supabase.co/rest/v1',
      'https://exemple-fictif.supabase.co/rest/v1/',
      ' https://exemple-fictif.supabase.co/auth/v1/ ',
    ]) {
      expect(normalizeSupabaseUrl(value)).toBe('https://exemple-fictif.supabase.co');
    }
  });

  it('renvoie une chaîne vide sans configuration', () => {
    expect(normalizeSupabaseUrl(undefined)).toBe('');
  });
});
