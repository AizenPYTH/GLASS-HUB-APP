import { buildTones, planColors, themeColors, type ColorScheme, type ColorToken } from '../tokens';

/** Couleur « #RRGGBB » ou « rgba(r, g, b, a) » → composantes 0-1 et opacité. */
function parse(color: string): { rgb: [number, number, number]; alpha: number } {
  if (color.startsWith('#')) {
    const hex = color.slice(1);
    return {
      rgb: [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [
        number,
        number,
        number,
      ],
      alpha: 1,
    };
  }
  const parts = color.match(/[\d.]+/g)!.map(Number);
  return { rgb: [parts[0]! / 255, parts[1]! / 255, parts[2]! / 255], alpha: parts[3] ?? 1 };
}

/** Couleur translucide posée sur un fond opaque. */
function over(color: string, background: string): [number, number, number] {
  const fg = parse(color);
  const bg = parse(background).rgb;
  return fg.rgb.map((c, i) => c * fg.alpha + bg[i]! * (1 - fg.alpha)) as [number, number, number];
}

function luminance([r, g, b]: [number, number, number]) {
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function contrast(a: [number, number, number], b: [number, number, number]) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

const textTokens: ColorToken[] = [
  'text',
  'textSecondary',
  'textTertiary',
  'accentText',
  'adminText',
  'success',
  'warning',
  'danger',
];

describe.each(['light', 'dark'] as ColorScheme[])(
  'contraste du thème %s (WCAG AA ≥ 4,5:1)',
  (scheme) => {
    const c = themeColors[scheme];

    it.each(textTokens)('%s sur le fond et sur les cartes', (token) => {
      for (const background of [c.background, c.surface]) {
        expect(contrast(over(c[token], background), parse(background).rgb)).toBeGreaterThanOrEqual(
          4.5,
        );
      }
    });

    it('textes de chaque ton sur leur pastille teintée (badges, bandeaux)', () => {
      const tones = buildTones(c);
      for (const tone of Object.values(tones)) {
        const tint = over(tone.soft, c.surface);
        expect(contrast(over(c[tone.foreground], c.surface), tint)).toBeGreaterThanOrEqual(4.5);
      }
    });

    it('libellé blanc des fonds pleins (puces, boutons bleu et violet, milieu des dégradés)', () => {
      const white = parse(c.textOnAccent).rgb;
      const middle = (from: string, to: string) =>
        parse(from).rgb.map((v, i) => (v + parse(to).rgb[i]!) / 2) as [number, number, number];
      expect(contrast(white, parse(c.accentSolid).rgb)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(white, parse(c.adminSolid).rgb)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(white, middle(c.gradientFrom, c.gradientTo))).toBeGreaterThanOrEqual(4.5);
      expect(
        contrast(white, middle(c.adminGradientFrom, c.adminGradientTo)),
      ).toBeGreaterThanOrEqual(4.5);
    });

    it('Cristal : textes sur ardoise, étiquette jaune, chiffres blancs des cases', () => {
      const white = parse('#FFFFFF').rgb;
      for (const slate of [c.slate, c.slateRaised, c.slateAdminFrom, c.slateAdminTo]) {
        const bg = parse(slate).rgb;
        for (const token of [
          'onSlate',
          'onSlateMuted',
          'onSlateAccent',
          'onSlateAdmin',
          'onSlateDanger',
          'onSlateWarning',
          'onSlateChipText',
        ] as ColorToken[]) {
          expect(contrast(over(c[token], slate), bg)).toBeGreaterThanOrEqual(4.5);
        }
      }
      expect(contrast(parse(c.labelStripText).rgb, parse(c.labelStrip).rgb)).toBeGreaterThanOrEqual(
        4.5,
      );
      for (const fill of [c.stockOk, c.stockLow, c.stockOut, c.stockNone]) {
        expect(contrast(white, parse(fill).rgb)).toBeGreaterThanOrEqual(4.5);
      }
    });

    it('puces de l’Ardoise (verre fumé) et pastille du panier', () => {
      for (const slate of [c.slate, c.slateRaised]) {
        const chip = over(c.onSlateChip, slate);
        for (const token of ['onSlateChipText', 'onSlateAccent', 'onSlateAdmin'] as ColorToken[]) {
          expect(contrast(over(c[token], slate), chip)).toBeGreaterThanOrEqual(4.5);
        }
      }
      expect(contrast(parse(c.textOnAccent).rgb, parse(c.gradientTo).rgb)).toBeGreaterThanOrEqual(
        4.5,
      );
    });

    it('libellés de la barre d’onglets givrée', () => {
      const bar = over(c.tabBar, c.background);
      for (const token of ['textTertiary', 'accentText', 'adminText'] as ColorToken[]) {
        expect(contrast(parse(c[token]).rgb, bar)).toBeGreaterThanOrEqual(4.5);
      }
    });
  },
);

describe('plan du présentoir (identique en clair et en sombre)', () => {
  const frame = parse(planColors.frame).rgb;
  it('chiffres blancs sur les cases pleines', () => {
    for (const fill of [planColors.ok, planColors.low, planColors.out, planColors.neutral]) {
      expect(contrast(parse(planColors.onFill).rgb, parse(fill).rgb)).toBeGreaterThanOrEqual(4.5);
    }
  });
  it('règle des colonnes, numéros de rangée et bande d’étiquette', () => {
    for (const color of [planColors.ruler, planColors.rulerActive, planColors.rowLabel]) {
      expect(contrast(over(color, planColors.frame), frame)).toBeGreaterThanOrEqual(4.5);
    }
    const band = over(planColors.rowBand, planColors.frame);
    expect(contrast(parse(planColors.rulerActive).rgb, band)).toBeGreaterThanOrEqual(4.5);
    expect(
      contrast(parse(planColors.stripText).rgb, parse(planColors.strip).rgb),
    ).toBeGreaterThanOrEqual(4.5);
  });
});
