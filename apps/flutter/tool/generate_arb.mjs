/**
 * Generate Flutter ARB files from the web app's i18n dictionaries.
 *
 *   node tool/generate_arb.mjs        (then: flutter gen-l10n)
 *   npm run gen:l10n --workspace @workspace/flutter   does both
 *
 * apps/web/src/i18n/{es,en}.json stays the single source of copy. This reads
 * them and writes lib/l10n/app_{locale}.arb — never edit the ARB by hand.
 *
 * EXCLUDED NAMESPACES
 * The `admin.*` namespace (150+ keys and growing) is the operator console's
 * copy. Mobile has no admin surface, so shipping it would bloat every bundle
 * with strings no screen renders — and that namespace is actively being
 * extended by the admin work in apps/web/src/pages/admin/**, so importing it
 * would mean re-generating on every unrelated admin change. Filtered out.
 */
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const i18nDir = join(root, '..', 'web', 'src', 'i18n');
const outDir = join(root, 'lib', 'l10n');

const LOCALES = ['es', 'en'];
/** Spanish is where the copy is authored, so it is the template. */
const TEMPLATE = 'es';
/** Top-level namespaces mobile does not render. */
const EXCLUDE = new Set(['admin', 'webListing', 'market']);

/** `nav.drawer.greeting` -> `navDrawerGreeting` (gen-l10n needs identifiers). */
const toKey = (path) =>
  path
    .split('.')
    .map((seg, i) => {
      const c = seg.replace(/[^A-Za-z0-9]+(.)?/g, (_, ch) => (ch ? ch.toUpperCase() : ''));
      return i === 0 ? c[0].toLowerCase() + c.slice(1) : c[0].toUpperCase() + c.slice(1);
    })
    .join('');

function flatten(obj, prefix = '') {
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    if (k.startsWith('$')) continue;
    if (!prefix && EXCLUDE.has(k)) continue;
    const path = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) Object.assign(out, flatten(v, path));
    else if (typeof v === 'string') out[path] = v;
  }
  return out;
}

const placeholdersIn = (value) => [
  ...new Set([...value.matchAll(/\{([A-Za-z_][A-Za-z0-9_]*)\}/g)].map((m) => m[1])),
];

const built = {};
for (const locale of LOCALES) {
  const raw = JSON.parse(await readFile(join(i18nDir, `${locale}.json`), 'utf8'));
  const flat = flatten(raw);

  const arb = { '@@locale': locale };
  const seen = new Map();
  for (const [path, value] of Object.entries(flat)) {
    const key = toKey(path);
    if (seen.has(key)) {
      throw new Error(
        `ARB key collision: "${path}" and "${seen.get(key)}" both map to "${key}". ` +
          `Rename one in apps/web/src/i18n/${locale}.json.`
      );
    }
    seen.set(key, path);
    arb[key] = value;

    // Only the template carries metadata; gen-l10n reads placeholders there.
    if (locale === TEMPLATE) {
      const names = placeholdersIn(value);
      arb[`@${key}`] = {
        description: path,
        ...(names.length
          ? { placeholders: Object.fromEntries(names.map((n) => [n, { type: 'String' }])) }
          : {}),
      };
    }
  }
  built[locale] = { arb, count: Object.keys(flat).length };
}

// Every locale must expose the same keys or gen-l10n emits untranslated warnings.
const keysOf = (l) => Object.keys(built[l].arb).filter((k) => !k.startsWith('@')).sort();
const [base, ...rest] = LOCALES;
for (const other of rest) {
  const a = keysOf(base);
  const b = keysOf(other);
  const missing = a.filter((k) => !b.includes(k));
  const extra = b.filter((k) => !a.includes(k));
  if (missing.length || extra.length) {
    console.warn(
      `⚠ ${other} differs from ${base}: ${missing.length} missing, ${extra.length} extra` +
        (missing.length ? `\n  missing: ${missing.slice(0, 8).join(', ')}` : '') +
        (extra.length ? `\n  extra: ${extra.slice(0, 8).join(', ')}` : '')
    );
  }
}

await mkdir(outDir, { recursive: true });
for (const locale of LOCALES) {
  await writeFile(
    join(outDir, `app_${locale}.arb`),
    JSON.stringify(built[locale].arb, null, 2) + '\n',
    'utf8'
  );
}

console.log(
  `✓ arb → lib/l10n/ (${LOCALES.map((l) => `${l}: ${built[l].count}`).join(', ')} keys; ` +
    `excluded: ${[...EXCLUDE].join(', ')})`
);
