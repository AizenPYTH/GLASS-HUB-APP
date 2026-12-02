/**
 * Couleur d'identification de chaque marque (pastille à côté du nom, jamais seule : le nom est
 * toujours écrit). Couleurs proches de celles des marques, sans logo.
 */
const BRAND_COLORS: Record<string, string> = {
  apple: '#1D1D1F',
  samsung: '#1428A0',
  xiaomi: '#FF6900',
  redmi: '#E4312B',
  poco: '#F5B800',
  oppo: '#1BA784',
  realme: '#FFC915',
  oneplus: '#EB0028',
  vivo: '#415FFF',
  iqoo: '#2B53E8',
  huawei: '#CF0A2C',
  honor: '#0F5EF7',
  motorola: '#5C92FA',
  google: '#4285F4',
  nokia: '#124191',
  infinix: '#00B140',
  tecno: '#0072CE',
  zte: '#008ED3',
  tcl: '#E0001B',
};

export function brandColor(name: string | null | undefined): string | null {
  if (!name) return null;
  return BRAND_COLORS[name.trim().toLowerCase()] ?? null;
}
