/**
 * Emit MapLibre style JSON for the Flutter app.
 *
 *   npm run gen:map --workspace @workspace/flutter
 *
 * There is one style definition in the repo — `buildMapStyle` in
 * apps/web/src/components/limen-map/map-style.ts — and this imports it
 * directly (Node strips the TypeScript), so web and mobile can never drift.
 *
 * Why the platforms differ in *how* they consume it: the web app calls
 * `buildMapStyle(readMapTokens(), isDark)` at runtime, reading live custom
 * properties off `<html>`. That is deliberate — a theme flip re-styles the map
 * with no tile refetch. Flutter has no DOM and no CSS custom properties, so it
 * needs the styles resolved ahead of time, one JSON per scheme.
 *
 * Colours come from packages/ui/build/dart/tokens.{light,dark}.json — the same
 * resolved token output that feeds lib/theme/tokens.dart, so the map skin and
 * the widget theme are guaranteed to agree.
 */
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import {
  buildMapStyle,
  mapTokensFrom,
  MAP_TOKEN_NAMES,
} from '../../web/src/components/limen-map/map-style.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const tokensDir = join(root, '..', '..', 'packages', 'ui', 'build', 'dart');
const outDir = join(root, 'assets', 'map');

const load = async (name) => {
  try {
    return JSON.parse(await readFile(join(tokensDir, name), 'utf8'));
  } catch {
    throw new Error(
      `Missing ${name}. Run \`npm run build:tokens --workspace @workspace/ui\` first.`
    );
  }
};

const light = await load('tokens.light.json');
const dark = await load('tokens.dark.json');

/** Token JSON keys are kebab with no `--` prefix; the style asks for the CSS name. */
const strip = (name) => name.replace(/^--/, '');

/** Dark only carries the semantics it overrides, so fall through to light. */
const resolverFor = (scheme) => (name) => {
  const key = strip(name);
  return scheme === 'dark' ? (dark[key] ?? light[key]) : light[key];
};

await mkdir(outDir, { recursive: true });
const written = [];
for (const scheme of ['light', 'dark']) {
  const resolve = resolverFor(scheme);

  const unresolved = MAP_TOKEN_NAMES.filter((n) => !resolve(n));
  if (unresolved.length) {
    throw new Error(`Unresolved map tokens in ${scheme}: ${unresolved.join(', ')}`);
  }

  const style = buildMapStyle(mapTokensFrom(resolve), scheme === 'dark');
  const file = `map-style-${scheme}.json`;
  await writeFile(join(outDir, file), JSON.stringify(style, null, 2) + '\n', 'utf8');
  written.push(`${file} (${style.layers.length} layers)`);
}

console.log(`✓ map style → assets/map/ — ${written.join(', ')}`);
