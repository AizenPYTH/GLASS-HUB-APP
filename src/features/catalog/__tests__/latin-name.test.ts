import { hasChinese, latinName, latinRegion } from '../latin-name';

// Noms fictifs construits sur le modèle du fichier fournisseur.
const cases: [string, string][] = [
  ['红米A0', 'Redmi A0'],
  ['红米NOTE0 4G(国外版）', 'Redmi NOTE0 4G'],
  ['荣耀X0 5G', 'Honor X0 5G'],
  ['荣耀畅玩00', 'Honor Play 00'],
  ['华为畅享00PRO', 'Huawei Enjoy 00PRO'],
  ['Hi畅享00', 'Hi Enjoy 00'],
  ['小米 POCO M0(国外)', 'Xiaomi POCO M0'],
  ['小米00青春 4G/5G', 'Xiaomi 00 Youth 4G/5G'],
  ['一加NORD N00', 'OnePlus NORD N00'],
  ['传音HOT 00 LITE', 'Infinix HOT 00 LITE'],
  ['黒鲨0S PRO', 'Black Shark 0S PRO'],
  ['SAM S00 PLUS解锁版', 'SAM S00 PLUS'],
  ['SAM A00印度版', 'SAM A00'],
  ['IQOO0(印度版)', 'IQOO0'],
  ['REALME0I(INDIA版)', 'REALME0I'],
  ['K00 5G国内版', 'K00 5G'],
  ['SMART0 印度', 'SMART0'],
  ['K00至尊版', 'K00 Ultra'],
  ['红米K00游戏增强版', 'Redmi K00 Gaming'],
  ['REALME GT大师版', 'REALME GT Master Edition'],
  ['RENO 00X （变焦版）', 'RENO 00X (Zoom)'],
  ['V00 PRO(前置指纹)', 'V00 PRO (empreinte avant)'],
  ['VIVO T0(骁龙000)', 'VIVO T0 (Snapdragon 000)'],
  ['TCL 雷鸟 F00', 'TCL FFalcon F00'],
  ['OPPO A0 活力版', 'OPPO A0 Vitality'],
  ['IP 00 6.1寸', 'IP 00 6.1″'],
  ['0.0寸（一体防尘）', '0.0″ (anti-poussière)'],
  ['IP 00 PRO（000厚胶）', 'IP 00 PRO (colle épaisse 000)'],
  ['不用编号', 'Sans numéro'],
  ['Galaxy A00 5G', 'Galaxy A00 5G'],
];

describe('latinName', () => {
  it.each(cases)('%s → %s', (input, expected) => {
    expect(latinName(input)).toBe(expected);
    expect(hasChinese(latinName(input))).toBe(false);
  });

  it('ne laisse jamais de caractère chinois, même inconnu', () => {
    expect(latinName('X0 某某')).toBe('X0');
  });

  it('garde null', () => {
    expect(latinName(null)).toBeNull();
  });
});

describe('latinRegion', () => {
  it('traduit l’ancien libellé « débloqué » et garde les libellés français', () => {
    expect(latinRegion('Version « 解锁版 » (à confirmer)')).toBe('Débloquée (à confirmer)');
    expect(latinRegion('Inde')).toBe('Inde');
    expect(latinRegion(null)).toBeNull();
  });
});
