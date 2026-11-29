/**
 * The shape of Limen's tonal palettes — GENERATED, do not edit.
 *
 * Written by scripts/build-palette-families.mjs from
 * tokens/primitive/color.json. Change the token JSON and run
 * `npm run build:tokens`.
 */

/** A tonal palette in the primitive tier. */
export type PaletteFamily =
  | 'primary'
  | 'secondary'
  | 'tertiary'
  | 'neutral'
  | 'neutral-variant'
  | 'error';

/** A family's ramp: tone number to #rrggbb. */
export type Ramp = Readonly<Record<number, string>>;

/** Every family, in token order. */
export const PALETTE_FAMILIES = ['primary', 'secondary', 'tertiary', 'neutral', 'neutral-variant', 'error'] as const satisfies readonly PaletteFamily[];

/**
 * The tone that is a family's key colour. Tone N sits at CIE L* = N, so
 * 40 is the mid-dark end of the ramp — the tone the light scheme uses for
 * `primary` and the one the branding panel edits.
 */
export const KEY_TONE = 40;

/**
 * The tones each family declares. Deliberately not one shared list:
 * `neutral` carries extra stops for dark-mode elevation that the
 * chromatic families have no use for.
 */
export const PALETTE_TONES: Readonly<Record<PaletteFamily, readonly number[]>> = {
  primary: [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 95, 99, 100],
  secondary: [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 95, 99, 100],
  tertiary: [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 95, 99, 100],
  neutral: [0, 4, 6, 10, 12, 17, 20, 22, 24, 30, 40, 50, 60, 70, 80, 87, 90, 92, 94, 95, 96, 98, 99, 100],
  'neutral-variant': [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 95, 99, 100],
  error: [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 95, 99, 100],
};

/** Limen's own ramps: what is in force when a deployment sets no seed. */
export const LIMEN_PALETTES: Readonly<Record<PaletteFamily, Ramp>> = {
  primary: {
    0: '#000000',
    10: '#000668',
    20: '#000ea4',
    30: '#1223d7',
    40: '#3745ed',
    50: '#5665ff',
    60: '#7985ff',
    70: '#9ca4ff',
    80: '#bdc2ff',
    90: '#e0e0ff',
    95: '#f1efff',
    99: '#fffbff',
    100: '#ffffff',
  },
  secondary: {
    0: '#000000',
    10: '#291800',
    20: '#452b00',
    30: '#633f00',
    40: '#825500',
    50: '#a36c00',
    60: '#c58300',
    70: '#e79c19',
    80: '#ffb951',
    90: '#ffddb3',
    95: '#ffeedc',
    99: '#fffbff',
    100: '#ffffff',
  },
  tertiary: {
    0: '#000000',
    10: '#002106',
    20: '#00390f',
    30: '#00531a',
    40: '#006e25',
    50: '#008a31',
    60: '#00a73d',
    70: '#00c649',
    80: '#37e360',
    90: '#6cff81',
    95: '#c7ffc4',
    99: '#f6fff0',
    100: '#ffffff',
  },
  neutral: {
    0: '#000000',
    4: '#0b0b0a',
    6: '#11110e',
    10: '#1c1c18',
    12: '#20201c',
    17: '#2b2b27',
    20: '#31312d',
    22: '#353531',
    24: '#3a3a36',
    30: '#474743',
    40: '#5f5f5b',
    50: '#777773',
    60: '#91918d',
    70: '#acaca6',
    80: '#c7c7c1',
    87: '#dbdbd5',
    90: '#e3e3dd',
    92: '#e9e9e3',
    94: '#efefea',
    95: '#f2f2ed',
    96: '#f5f5f0',
    98: '#fafaf4',
    99: '#fdfdf8',
    100: '#ffffff',
  },
  'neutral-variant': {
    0: '#000000',
    10: '#1d1c14',
    20: '#323229',
    30: '#48483f',
    40: '#5f5f55',
    50: '#78786e',
    60: '#929288',
    70: '#acaca2',
    80: '#c8c8bc',
    90: '#e4e4d8',
    95: '#f2f2e7',
    99: '#fdfdf8',
    100: '#ffffff',
  },
  error: {
    0: '#000000',
    10: '#410002',
    20: '#690005',
    30: '#93000a',
    40: '#ba1a1a',
    50: '#de3730',
    60: '#ff5449',
    70: '#ff897d',
    80: '#ffb4ab',
    90: '#ffdad6',
    95: '#ffedea',
    99: '#fffbff',
    100: '#ffffff',
  },
};
