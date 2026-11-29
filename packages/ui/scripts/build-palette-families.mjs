/**
 * Emit src/lib/palette-families.ts — the shape of Limen's tonal palettes, in
 * TypeScript, from the same token JSON the CSS and Dart builds read.
 *
 * The palette generator (src/lib/palette.ts) needs two things it must not
 * guess at: which tones each family declares, and what Limen's own ramps are.
 * The tone lists are not uniform — `neutral` carries eleven extra stops for
 * dark elevation that no other family has — so a hand-written list would
 * silently stop matching the committed families the first time one changes.
 * Limen's own ramps come along because the branding panel shows them as the
 * palette in force while no seed is set, and because they are what the
 * generator is checked against.
 *
 * Run through `npm run build:tokens`; the output is committed.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = dirname(fileURLToPath(import.meta.url));
const source = join(root, '..', 'tokens', 'primitive', 'color.json');
const outFile = join(root, '..', 'src', 'lib', 'palette-families.ts');

/** The tone that is a family's key colour: the one the branding panel edits
 *  and the one every other tone is generated from. */
const KEY_TONE = 40;

const tokens = JSON.parse(await readFile(source, 'utf8'));

/**
 * A family is a palette entry whose children are numeric tones. That rules
 * out `transparent` and `scrim`, which sit beside the families as single
 * values and belong to no ramp.
 */
const families = Object.entries(tokens.palette)
  .map(([name, node]) => {
    if (typeof node !== 'object' || node === null || '$value' in node) return null;
    const tones = Object.keys(node)
      .filter((key) => /^\d+$/.test(key))
      .map(Number)
      .sort((a, b) => a - b);
    if (tones.length === 0) return null;
    return { name, tones, ramp: new Map(tones.map((t) => [t, node[String(t)].$value])) };
  })
  .filter((family) => family !== null);

for (const family of families) {
  if (!family.ramp.has(KEY_TONE)) {
    throw new Error(
      `palette.${family.name} declares no tone ${KEY_TONE}; every family needs a key colour`
    );
  }
}

const quoted = (name) => (/^[a-z][a-z0-9]*$/.test(name) ? name : `'${name}'`);

const lines = [
  '/**',
  ' * The shape of Limen\'s tonal palettes — GENERATED, do not edit.',
  ' *',
  ' * Written by scripts/build-palette-families.mjs from',
  ' * tokens/primitive/color.json. Change the token JSON and run',
  ' * `npm run build:tokens`.',
  ' */',
  '',
  '/** A tonal palette in the primitive tier. */',
  `export type PaletteFamily =${families.map((f) => `\n  | '${f.name}'`).join('')};`,
  '',
  '/** A family\'s ramp: tone number to #rrggbb. */',
  'export type Ramp = Readonly<Record<number, string>>;',
  '',
  '/** Every family, in token order. */',
  `export const PALETTE_FAMILIES = [${families
    .map((f) => `'${f.name}'`)
    .join(', ')}] as const satisfies readonly PaletteFamily[];`,
  '',
  '/**',
  ' * The tone that is a family\'s key colour. Tone N sits at CIE L* = N, so',
  ' * 40 is the mid-dark end of the ramp — the tone the light scheme uses for',
  ' * `primary` and the one the branding panel edits.',
  ' */',
  `export const KEY_TONE = ${KEY_TONE};`,
  '',
  '/**',
  ' * The tones each family declares. Deliberately not one shared list:',
  ' * `neutral` carries extra stops for dark-mode elevation that the',
  ' * chromatic families have no use for.',
  ' */',
  'export const PALETTE_TONES: Readonly<Record<PaletteFamily, readonly number[]>> = {',
  ...families.map((f) => `  ${quoted(f.name)}: [${f.tones.join(', ')}],`),
  '};',
  '',
  '/** Limen\'s own ramps: what is in force when a deployment sets no seed. */',
  'export const LIMEN_PALETTES: Readonly<Record<PaletteFamily, Ramp>> = {',
  ...families.flatMap((f) => [
    `  ${quoted(f.name)}: {`,
    ...f.tones.map((t) => `    ${t}: '${f.ramp.get(t)}',`),
    '  },',
  ]),
  '};',
  '',
];

await writeFile(outFile, lines.join('\n'), 'utf8');

console.log(
  `✓ palette families → src/lib/palette-families.ts (${families.length} families, ${families.reduce(
    (n, f) => n + f.tones.length,
    0
  )} tones)`
);
