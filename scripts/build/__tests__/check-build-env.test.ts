// eslint-disable-next-line @typescript-eslint/no-require-imports
const { checkBuildEnv } = require('../check-build-env.cjs');

const fakeJwt = (role: string) =>
  `xxx.${Buffer.from(JSON.stringify({ role })).toString('base64url')}.yyy`;

const publicKey = 'sb_publishable_cle-publique-fictive-0000';

describe('checkBuildEnv', () => {
  it('refuse toujours une clé secrète dans une variable publique, quel que soit le profil', () => {
    for (const profile of ['development', 'preview', 'production']) {
      expect(
        checkBuildEnv({
          EAS_BUILD_PROFILE: profile,
          EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_secret_fictif-0000',
        }).ok,
      ).toBe(false);
      expect(
        checkBuildEnv({ EAS_BUILD_PROFILE: profile, EXPO_PUBLIC_AUTRE: fakeJwt('service_role') })
          .ok,
      ).toBe(false);
    }
  });

  it('accepte une configuration TestFlight en https avec clé publique', () => {
    const result = checkBuildEnv({
      EAS_BUILD_PROFILE: 'production',
      EXPO_PUBLIC_SUPABASE_URL: 'https://exemple-fictif.supabase.co',
      EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: publicKey,
    });
    expect(result).toMatchObject({ ok: true, errors: [], warnings: [] });
  });

  it('signale une adresse avec chemin (/rest/v1) sans bloquer la compilation', () => {
    const result = checkBuildEnv({
      EAS_BUILD_PROFILE: 'production',
      EXPO_PUBLIC_SUPABASE_URL: 'https://exemple-fictif.supabase.co/rest/v1/',
      EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: publicKey,
    });
    expect(result.ok).toBe(true);
    expect(result.warnings.join(' ')).toMatch(/rest\/v1/);
  });

  it('refuse en production un serveur absent, en http ou sur le réseau local', () => {
    expect(checkBuildEnv({ EAS_BUILD_PROFILE: 'production' }).ok).toBe(false);
    for (const url of [
      'http://exemple-fictif.supabase.co',
      'https://192.168.1.20:54321',
      'http://127.0.0.1:54321',
      'https://mon-pc.local:54321',
    ]) {
      expect(
        checkBuildEnv({
          EAS_BUILD_PROFILE: 'production',
          EXPO_PUBLIC_SUPABASE_URL: url,
          EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: publicKey,
        }).ok,
      ).toBe(false);
    }
  });

  it('autorise explicitement un build « sans serveur », mais jamais une clé secrète', () => {
    expect(
      checkBuildEnv({ EAS_BUILD_PROFILE: 'production', GLASSHUB_ALLOW_UNCONFIGURED_BACKEND: '1' }),
    ).toMatchObject({
      ok: true,
      errors: [],
    });
    expect(
      checkBuildEnv({
        EAS_BUILD_PROFILE: 'production',
        GLASSHUB_ALLOW_UNCONFIGURED_BACKEND: '1',
        EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_secret_fictif-0000',
      }).ok,
    ).toBe(false);
  });

  it('applique les règles App Store au profil « testflight-sans-serveur » (clé secrète toujours refusée)', () => {
    expect(checkBuildEnv({ EAS_BUILD_PROFILE: 'testflight-sans-serveur' }).ok).toBe(false);
    expect(
      checkBuildEnv({
        EAS_BUILD_PROFILE: 'testflight-sans-serveur',
        GLASSHUB_ALLOW_UNCONFIGURED_BACKEND: '1',
      }).ok,
    ).toBe(true);
    expect(
      checkBuildEnv({
        EAS_BUILD_PROFILE: 'testflight-sans-serveur',
        GLASSHUB_ALLOW_UNCONFIGURED_BACKEND: '1',
        EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_secret_fictif-0000',
      }).ok,
    ).toBe(false);
  });

  it('n’impose rien aux profils de développement et d’aperçu (serveur local permis)', () => {
    expect(
      checkBuildEnv({
        EAS_BUILD_PROFILE: 'development',
        EXPO_PUBLIC_SUPABASE_URL: 'http://192.168.1.20:54321',
      }).ok,
    ).toBe(true);
  });
});
