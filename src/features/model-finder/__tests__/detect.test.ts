import { modelPageLink } from '../api';
import {
  androidModelName,
  detectDevice,
  displayName,
  iphoneCandidates,
  modelFromUserAgent,
  searchQueryFor,
} from '../detect';

const IPHONE_UA_17 =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
const IPHONE_UA_FROZEN =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1';
const ANDROID_REDUCED_UA =
  'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
const SAMSUNG_INTERNET_UA =
  'Mozilla/5.0 (Linux; Android 14; SAMSUNG SM-A546B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/25.0 Chrome/121.0.0.0 Mobile Safari/537.36';

const phone = { screenWidth: 393, screenHeight: 852, pixelRatio: 3, maxTouchPoints: 5 };

describe('détection du modèle (page web du client)', () => {
  it('Android récent : le code fabricant donné par le navigateur devient un nom commercial', () => {
    const result = detectDevice({ ...phone, userAgent: ANDROID_REDUCED_UA, hintModel: 'SM-A546B' });
    expect(result).toMatchObject({
      platform: 'android',
      brand: 'Samsung',
      modelCode: 'SM-A546B',
      modelName: 'Galaxy A54 5G',
      isTablet: false,
    });
    expect(displayName(result.brand, result.modelName!)).toBe('Samsung Galaxy A54 5G');
    expect(searchQueryFor(result.modelName!)).toBe('Galaxy A54');
  });

  it('Samsung Internet sans indice : le code est lu dans l’identifiant du navigateur', () => {
    expect(modelFromUserAgent(SAMSUNG_INTERNET_UA)).toBe('SM-A546B');
    expect(detectDevice({ ...phone, userAgent: SAMSUNG_INTERNET_UA }).modelName).toBe(
      'Galaxy A54 5G',
    );
  });

  it('Android sans modèle (identifiant réduit) : rien n’est inventé', () => {
    const result = detectDevice({ ...phone, userAgent: ANDROID_REDUCED_UA, hintModel: '' });
    expect(result).toMatchObject({ platform: 'android', modelCode: null, modelName: null });
  });

  it('codes connus, inconnus et noms déjà commerciaux', () => {
    expect(androidModelName('SM-S928B/DS')).toEqual({ brand: 'Samsung', name: 'Galaxy S24 Ultra' });
    expect(androidModelName('SM-A9999')).toEqual({ brand: 'Samsung', name: null });
    expect(androidModelName('VOG-L29')).toEqual({ brand: 'Huawei', name: 'P30 Pro' });
    expect(androidModelName('Pixel 8')).toEqual({ brand: 'Google', name: 'Pixel 8' });
    expect(androidModelName('moto g54 5G')).toEqual({ brand: 'Motorola', name: 'moto g54 5G' });
    expect(androidModelName('2201117TG')).toEqual({ brand: null, name: null });
  });

  it('iPhone : la taille d’écran donne les modèles possibles, le client choisit', () => {
    const result = detectDevice({ ...phone, userAgent: IPHONE_UA_FROZEN });
    expect(result.platform).toBe('ios');
    expect(result.modelName).toBeNull();
    expect(result.candidates).toEqual(['iPhone 16', 'iPhone 15 Pro', 'iPhone 15', 'iPhone 14 Pro']);
  });

  it('iPhone : une version d’iOS ancienne écarte les modèles plus récents', () => {
    expect(detectDevice({ ...phone, userAgent: IPHONE_UA_17 }).candidates).toEqual([
      'iPhone 15 Pro',
      'iPhone 15',
      'iPhone 14 Pro',
    ]);
    // Paysage ou densité arrondie : même résultat.
    expect(iphoneCandidates(852, 393, 3.0000001)).toHaveLength(4);
  });

  it('iPhone en affichage agrandi : les grands modèles récents sont proposés en premier', () => {
    // Un grand iPhone récent en affichage agrandi annonce l'écran d'un « XS Max ».
    const zoomed = iphoneCandidates(414, 896, 3);
    expect(zoomed.slice(0, 3)).toEqual(['iPhone 17 Pro Max', 'iPhone Air', 'iPhone 16 Pro Max']);
    expect(zoomed).toEqual(expect.arrayContaining(['iPhone 16 Plus', 'iPhone XS Max']));
    expect(zoomed.indexOf('iPhone 16 Plus')).toBeLessThan(zoomed.indexOf('iPhone 11 Pro Max'));
    expect(new Set(zoomed).size).toBe(zoomed.length);
    // Petit écran : iPhone 16 agrandi parmi les propositions ; l'iPhone SE agrandi aussi.
    expect(iphoneCandidates(320, 693, 3)).toContain('iPhone 16');
    expect(iphoneCandidates(320, 568, 2)).toEqual(
      expect.arrayContaining(['iPhone SE (3e génération)', 'iPhone SE (1re génération)']),
    );
  });

  it('iPhone dont la taille est unique : modèle certain', () => {
    const result = detectDevice({
      userAgent: IPHONE_UA_FROZEN,
      screenWidth: 420,
      screenHeight: 912,
      pixelRatio: 3,
      maxTouchPoints: 5,
    });
    expect(result.modelName).toBe('iPhone Air');
  });

  it('iPad et ordinateur : pas de liste, saisie du nom', () => {
    const iPad = detectDevice({
      userAgent:
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15',
      screenWidth: 820,
      screenHeight: 1180,
      pixelRatio: 2,
      maxTouchPoints: 5,
    });
    expect(iPad).toMatchObject({ platform: 'ios', isTablet: true, candidates: [] });
    const desktop = detectDevice({
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0.0.0 Safari/537.36',
      screenWidth: 1920,
      screenHeight: 1080,
      pixelRatio: 1,
      maxTouchPoints: 0,
    });
    expect(desktop.platform).toBe('other');
  });

  it('recherche dans le catalogue : sans marque, réseau ni génération', () => {
    expect(searchQueryFor('iPhone SE (3e génération)')).toBe('iPhone SE');
    expect(searchQueryFor('Samsung Galaxy S24 Ultra')).toBe('Galaxy S24 Ultra');
    expect(searchQueryFor('Galaxy A6+ (2018)')).toBe('Galaxy A6+');
    expect(displayName('Apple', 'iPhone 15')).toBe('iPhone 15');
    expect(displayName('Samsung', 'Samsung Galaxy A54')).toBe('Samsung Galaxy A54');
  });

  it('lien du QR : jeton encodé, une seule adresse', () => {
    expect(modelPageLink('ab-c_12', 'https://exemple.expo.app')).toBe(
      'https://exemple.expo.app/?c=ab-c_12',
    );
  });
});
