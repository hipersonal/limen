/**
 * Combine the light, dark and zero-one theme layers into the single,
 * committed src/styles/tokens.css that the UI package loads.
 *
 * theme.light.css defines every primitive plus the light semantics on :root;
 * theme.dark.css overrides only the colour semantics under .dark;
 * theme.zero-one.css overrides them under [data-limen-theme="zero-one"].
 * Order matters twice over: light first (defines the primitives the other
 * layers reference), and zero-one LAST — it shares specificity (0,1,0) with
 * .dark, so source order is what lets the light-only ZeroOne admin theme win
 * even while the site-wide .dark class is set. Do not reorder.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = dirname(fileURLToPath(import.meta.url));
const cssDir = join(root, '..', 'build', 'css');
const outFile = join(root, '..', 'src', 'styles', 'tokens.css');

const light = await readFile(join(cssDir, 'theme.light.css'), 'utf8');
const dark = await readFile(join(cssDir, 'theme.dark.css'), 'utf8');
const zeroOne = await readFile(join(cssDir, 'theme.zero-one.css'), 'utf8');

const banner = [
  '/**',
  ' * Limen design tokens — tokens.css',
  ' * Combined light (:root) + dark (.dark) + zero-one',
  ' * ([data-limen-theme="zero-one"]) layers.',
  ' * Generated from packages/ui/tokens/** via `npm run build:tokens`.',
  ' * Do not edit directly — change the token JSON at source and rebuild.',
  ' */',
  '',
].join('\n');

await writeFile(outFile, banner + light + '\n' + dark + '\n' + zeroOne, 'utf8');

console.log('✓ combined → src/styles/tokens.css');
