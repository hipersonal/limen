import { converter, differenceEuclidean, parse } from 'culori';
import { describe, expect, it } from 'vitest';

import {
  generatePalette,
  generateRamp,
  KEY_TONE,
  LIMEN_PALETTES,
  limenKeyColor,
  PALETTE_TONES,
  paletteVar,
  parsePalette,
  samePalette,
  type PaletteFamily,
} from './palette';

const toRgb = converter('rgb');
const difference = differenceEuclidean('oklab');

/** ΔE in OkLab, scaled by 100 so one unit is roughly one just-noticeable
 *  difference — the same scale the tolerances below are quoted in. */
function deltaE(a: string, b: string): number {
  return 100 * difference(parse(a)!, parse(b)!);
}

function lstar(hex: string): number {
  const { r, g, b } = toRgb(parse(hex)!)!;
  const lin = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const y = 0.2126729 * lin(r) + 0.7151522 * lin(g) + 0.072175 * lin(b);
  return y > 216 / 24389 ? 116 * Math.cbrt(y) - 16 : (24389 / 27) * y;
}

describe('the tone scale', () => {
  // The invariant the whole generator is built on, and the one that keeps
  // contrast ratios predictable: a tone number IS a CIE lightness. Asserted
  // on a seed Limen does not use, so it is the algorithm being checked and
  // not a coincidence of the committed values.
  // Not exact: the solve runs in continuous OkLab but the answer is an
  // 8-bit hex, and near black one byte is worth about a tenth of an L* unit.
  // 0.25 is comfortably inside that and comfortably tighter than the
  // committed families, whose own tone 4 sits a full unit low.
  it('puts tone N at CIE L* = N, whatever the seed', () => {
    for (const seed of ['#c0392b', '#2d9c5a', '#3b4a6b', '#808080', '#000000']) {
      const ramp = generateRamp('neutral', seed)!;
      for (const tone of PALETTE_TONES.neutral) {
        expect(Math.abs(lstar(ramp[tone]) - tone), `${seed} tone ${tone}`).toBeLessThan(0.25);
      }
    }
  });

  it('pins the ends of every ramp to black and white', () => {
    const ramp = generateRamp('primary', '#3745ed')!;
    expect(ramp[0]).toBe('#000000');
    expect(ramp[100]).toBe('#ffffff');
  });
});

describe('regenerating Limen from its own key colours', () => {
  // The design system's own palettes were built in Figma, not by this code,
  // so these are not round-trip tautologies — they are the measurement that
  // says the generator belongs to the same family of ramps. The tolerances
  // are the measured worst case per family; tightening one is welcome, and
  // a change that loosens one has moved the palette.
  const tolerance: Record<PaletteFamily, number> = {
    primary: 2.5,
    // The committed amber and green exceed their own seed's chroma at the
    // light end — they were pushed to the gamut edge by hand. Material's own
    // TonalPalette misses them by about as much, so the slack is in the
    // committed ramps rather than in this algorithm.
    secondary: 5.5,
    tertiary: 8.5,
    neutral: 1.5,
    'neutral-variant': 1.0,
    error: 2.0,
  };

  for (const family of Object.keys(tolerance) as PaletteFamily[]) {
    it(`reproduces ${family} within ${tolerance[family]} ΔE`, () => {
      const own = LIMEN_PALETTES[family];
      const ramp = generateRamp(family, own[KEY_TONE])!;
      for (const tone of PALETTE_TONES[family]) {
        expect(deltaE(own[tone], ramp[tone]), `tone ${tone}`).toBeLessThanOrEqual(
          tolerance[family]
        );
      }
    });
  }

  it('returns the key colour itself at the key tone', () => {
    for (const family of Object.keys(tolerance) as PaletteFamily[]) {
      const seed = limenKeyColor(family);
      expect(deltaE(generateRamp(family, seed)![KEY_TONE], seed)).toBeLessThan(0.5);
    }
  });
});

describe('generatePalette', () => {
  it('regenerates only the families an operator can seed', () => {
    const palette = generatePalette({
      primary: '#c0392b',
      secondary: '#2d9c5a',
      neutral: '#3b4a6b',
    });
    expect(Object.keys(palette).sort()).toEqual([
      'neutral',
      'neutral-variant',
      'primary',
      'secondary',
    ]);
    // The barter accent and the destructive colour carry meaning a brand
    // does not get to reassign.
    expect(palette.tertiary).toBeUndefined();
    expect(palette.error).toBeUndefined();
  });

  it('leaves a family alone when its seed is blank or absent', () => {
    expect(generatePalette({})).toEqual({});
    expect(Object.keys(generatePalette({ primary: '', secondary: '#2d9c5a' }))).toEqual([
      'secondary',
    ]);
  });

  it('builds both neutral families from the one neutral seed', () => {
    const palette = generatePalette({ neutral: '#3b4a6b' });
    expect(palette.neutral).toBeDefined();
    expect(palette['neutral-variant']).toBeDefined();
    // Same hue family, and the outline ramp is the more saturated of the two.
    const tone = 50;
    expect(palette['neutral-variant']![tone]).not.toBe(palette.neutral![tone]);
    expect(
      deltaE(palette['neutral-variant']![tone], '#808080')
    ).toBeGreaterThan(deltaE(palette.neutral![tone], '#808080'));
  });

  it('caps how much of a vivid neutral seed reaches the surfaces', () => {
    // A strongly saturated "neutral" is a request for a tint, not for
    // coloured surfaces: a surface that reads as a colour makes every
    // foreground token on it a contrast problem.
    const vivid = generatePalette({ neutral: '#c0392b' });
    const gentle = generatePalette({ neutral: '#6b6b60' });
    // The vivid seed is ~28x the chroma of the gentle one; after the cap the
    // surfaces it produces are nowhere near that far from grey.
    const spread = (p: typeof vivid) => deltaE(p.neutral![50], '#777777');
    expect(spread(vivid)).toBeLessThan(4 * spread(gentle));
  });

  it('accepts a seed with no hue at all', () => {
    const palette = generatePalette({ primary: '#808080', neutral: '#808080' });
    expect(palette.primary![40]).toBeDefined();
    // A grey seed has zero chroma, so its ramp is the grey axis.
    expect(deltaE(palette.primary![50], '#777777')).toBeLessThan(1);
  });

  it('refuses anything that is not #rrggbb', () => {
    for (const seed of ['red', '#fff', '#12345', 'c0392b', '#1234567', '#gggggg']) {
      expect(generatePalette({ primary: seed }), seed).toEqual({});
    }
  });
});

describe('parsePalette', () => {
  const good = generatePalette({ primary: '#c0392b' });

  it('keeps a complete, well-formed ramp', () => {
    expect(parsePalette(JSON.parse(JSON.stringify(good)))).toEqual(good);
  });

  it('drops a family whole rather than applying half of it', () => {
    // Half a ramp would render as some tones branded and some Limen's, which
    // reads as a rendering bug rather than as a rejected input.
    const partial = JSON.parse(JSON.stringify(good));
    delete partial.primary[70];
    expect(parsePalette(partial)).toEqual({});
  });

  it('drops a family with a malformed tone', () => {
    for (const bad of ['red', '#fff', 'c0392b', '', 42, null, ['#ffffff']]) {
      const tainted = JSON.parse(JSON.stringify(good));
      tainted.primary[70] = bad;
      expect(parsePalette(tainted), String(bad)).toEqual({});
    }
  });

  it('ignores families the design system does not have', () => {
    const extra = { ...JSON.parse(JSON.stringify(good)), brand: { 40: '#ffffff' } };
    expect(parsePalette(extra)).toEqual(good);
  });

  it('normalises case so a stored palette compares equal to a generated one', () => {
    const upper = Object.fromEntries(
      Object.entries(good.primary!).map(([tone, hex]) => [tone, hex.toUpperCase()])
    );
    expect(parsePalette({ primary: upper })).toEqual(good);
  });

  it('survives anything that is not a palette', () => {
    for (const junk of [null, undefined, 0, 'x', [], [{ primary: {} }], { primary: 7 }]) {
      expect(parsePalette(junk)).toEqual({});
    }
  });
});

describe('samePalette', () => {
  it('is true for the same seeds and false once one moves', () => {
    const seeds = { primary: '#c0392b', neutral: '#3b4a6b' };
    expect(samePalette(generatePalette(seeds), generatePalette(seeds))).toBe(true);
    expect(
      samePalette(generatePalette(seeds), generatePalette({ ...seeds, primary: '#c0392c' }))
    ).toBe(false);
  });

  it('is false when a family is added or removed', () => {
    expect(samePalette({}, generatePalette({ primary: '#c0392b' }))).toBe(false);
    expect(samePalette({}, {})).toBe(true);
  });
});

describe('paletteVar', () => {
  it('matches the custom property Style Dictionary emits', () => {
    expect(paletteVar('primary', 40)).toBe('--palette-primary-40');
    expect(paletteVar('neutral-variant', 99)).toBe('--palette-neutral-variant-99');
  });
});
