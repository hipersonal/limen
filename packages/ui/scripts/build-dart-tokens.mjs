/**
 * Emit apps/flutter/lib/theme/tokens.dart from the resolved token JSON that
 * the `dartJson` platform writes into build/dart/.
 *
 * Why a second stage (mirroring combine-css.mjs): Style Dictionary emits one
 * dictionary per instance, but Dart wants light and dark side by side in a
 * single library. This reads both and writes the pair.
 *
 * Dart has no `var()`, so every value here is a literal. That is the whole
 * point of the dartJson platform resolving references — change a token at
 * source and both platforms move together on the next `npm run build:tokens`.
 */
import { readFile, writeFile, mkdir, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = dirname(fileURLToPath(import.meta.url));
const dartDir = join(root, '..', 'build', 'dart');
const outFile = join(root, '..', '..', '..', 'apps', 'flutter', 'lib', 'theme', 'tokens.dart');

/** Root font size the web tokens assume; rem values are relative to it. */
const REM_PX = 16;

/** Identifiers Dart will not accept as bare member names. */
const RESERVED = new Set([
  'new', 'class', 'const', 'default', 'switch', 'this', 'true', 'false', 'null',
  'if', 'else', 'for', 'in', 'is', 'var', 'void', 'while', 'with', 'return',
  'super', 'enum', 'extends', 'final', 'try', 'catch', 'throw', 'do', 'break',
  'continue', 'assert', 'rethrow', 'static', 'abstract', 'operator', 'part',
]);

/** kebab tail -> camelCase, guarded against digits and reserved words. */
function member(name, prefix) {
  const tail = name.slice(prefix.length).replace(/^-/, '');
  let id = tail.replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase());
  if (/^\d/.test(id) || RESERVED.has(id)) id = `s${id[0].toUpperCase()}${id.slice(1)}`;
  return id;
}

/** `#rrggbb` / `#rrggbbaa` -> Dart ARGB literal. Returns null if unparseable. */
function toColor(value) {
  if (typeof value !== 'string') return null;
  const hex = value.trim().replace('#', '');
  if (!/^[0-9a-fA-F]+$/.test(hex)) return null;
  let r, g, b, a = 'ff';
  if (hex.length === 3) [r, g, b] = [...hex].map((c) => c + c);
  else if (hex.length === 6) [r, g, b] = [hex.slice(0, 2), hex.slice(2, 4), hex.slice(4, 6)];
  else if (hex.length === 8) [r, g, b, a] = [hex.slice(0, 2), hex.slice(2, 4), hex.slice(4, 6), hex.slice(6, 8)];
  else return null;
  return `Color(0x${(a + r + g + b).toUpperCase()})`;
}

/** `16px` / `1rem` / `0` -> logical pixels. `em` is font-relative, so skipped. */
function toDouble(value) {
  if (typeof value === 'number') return value;
  if (typeof value !== 'string') return null;
  const v = value.trim();
  if (v.endsWith('em') && !v.endsWith('rem')) return null;
  const m = /^(-?[\d.]+)(px|rem)?$/.exec(v);
  if (!m) return null;
  const n = Number(m[1]);
  if (!Number.isFinite(n)) return null;
  return m[2] === 'rem' ? n * REM_PX : n;
}

/** Trailing `.0` keeps the literal unambiguously a double. */
const dartDouble = (n) => (Number.isInteger(n) ? `${n}.0` : String(n));

function colorClass(name, tokens, doc) {
  const lines = [`/// ${doc}`, `abstract final class ${name} {`];
  for (const [key, value] of Object.entries(tokens)) {
    if (!key.startsWith('color-')) continue;
    const color = toColor(value);
    if (!color) continue;
    lines.push(`  static const Color ${member(key, 'color')} = ${color};`);
  }
  lines.push('}');
  return lines.join('\n');
}

function doubleClass(name, tokens, prefix, doc) {
  const lines = [`/// ${doc}`, `abstract final class ${name} {`];
  for (const [key, value] of Object.entries(tokens)) {
    if (!key.startsWith(`${prefix}-`)) continue;
    const n = toDouble(value);
    if (n === null) continue;
    lines.push(`  static const double ${member(key, prefix)} = ${dartDouble(n)};`);
  }
  lines.push('}');
  return lines.join('\n');
}

/** Font families arrive as a CSS stack; Flutter wants the first real family. */
function familyClass(tokens) {
  const lines = ['/// Type families. The CSS stacks collapse to their first family —', '/// Flutter resolves fallbacks itself.', 'abstract final class LimenFontFamily {'];
  for (const [key, value] of Object.entries(tokens)) {
    if (!key.startsWith('type-family-')) continue;
    const first = String(value).split(',')[0].trim().replace(/^['"]|['"]$/g, '');
    lines.push(`  static const String ${member(key, 'type-family')} = '${first}';`);
  }
  lines.push('}');
  return lines.join('\n');
}

/** CSS numeric font-weight -> Flutter's FontWeight constant. */
const fontWeight = (v) => `FontWeight.w${Math.min(9, Math.max(1, Math.round(Number(v) / 100))) * 100}`;

/** A CSS font stack collapses to its first family; Flutter resolves fallbacks. */
function firstFamily(value) {
  return String(value)
    .replace(/^\[|\]$/g, '')
    .split(',')[0]
    .trim()
    .replace(/^['"]|['"]$/g, '');
}

/**
 * One typographic role -> a const TextStyle.
 *
 * Two unit conversions happen here rather than at call sites, which is the
 * whole reason call sites can stay free of numbers:
 *   - `line-height` is absolute in CSS but a multiplier in Flutter (`height`).
 *   - `tracking` is em in CSS but logical pixels in Flutter (`letterSpacing`).
 */
function textStyle(tokens, prefix) {
  const size = toDouble(tokens[`${prefix}-size`]);
  if (size === null) return null;
  const family = tokens[`${prefix}-family`];
  const lineHeight = toDouble(tokens[`${prefix}-line-height`]);
  const weight = tokens[`${prefix}-weight`];
  const trackingEm = /^(-?[\d.]+)em$/.exec(String(tokens[`${prefix}-tracking`] ?? '').trim());

  const args = [`fontSize: ${dartDouble(size)}`];
  if (family) args.push(`fontFamily: '${firstFamily(family)}'`);
  if (lineHeight !== null) args.push(`height: ${dartDouble(Number((lineHeight / size).toFixed(4)))}`);
  if (weight) args.push(`fontWeight: ${fontWeight(weight)}`);
  if (trackingEm) {
    args.push(`letterSpacing: ${dartDouble(Number((Number(trackingEm[1]) * size).toFixed(4)))}`);
  }
  return `const TextStyle(${args.join(', ')})`;
}

/** Semantic type scale. Colour is deliberately absent — that comes from the
 *  ColorScheme at the call site, so one style serves both schemes. */
function typeClass(tokens) {
  const roles = [...new Set(
    Object.keys(tokens)
      .filter((k) => k.startsWith('typography-') && k.endsWith('-size'))
      .map((k) => k.slice(0, -'-size'.length))
  )];
  const lines = [
    '/// Semantic type scale.',
    '///',
    '/// Colour is intentionally not set: it belongs to the ColorScheme, so one',
    '/// style serves light and dark. Compose with `.copyWith(color: ...)`.',
    'abstract final class LimenType {',
  ];
  for (const role of roles) {
    const style = textStyle(tokens, role);
    if (style) {
      lines.push(`  static const TextStyle ${member(role, 'typography')} = ${style.replace('const ', '')};`);
    }
  }
  lines.push('}');
  return lines.join('\n');
}

/** Component-scoped type. Same conversions, but the component token layer owns
 *  the values, so a component never reaches past its own tokens. */
function componentTypeClass(tokens) {
  const groups = [...new Set(
    Object.keys(tokens)
      .filter((k) => k.startsWith('component-') && k.endsWith('-font-size'))
      .map((k) => k.slice(0, -'-font-size'.length))
  )];
  const lines = ['/// Component-scoped type, from the component token layer.', 'abstract final class LimenComponentType {'];
  for (const group of groups) {
    // These use `font-size`/`font-family`/`font-weight` rather than the bare
    // names the semantic layer uses.
    const shim = {
      [`${group}-size`]: tokens[`${group}-font-size`],
      [`${group}-family`]: tokens[`${group}-font-family`],
      [`${group}-weight`]: tokens[`${group}-font-weight`],
      [`${group}-line-height`]: tokens[`${group}-line-height`],
      [`${group}-tracking`]: tokens[`${group}-tracking`],
    };
    const style = textStyle(shim, group);
    if (style) lines.push(`  static const TextStyle ${member(group, 'component')} = ${style.replace('const ', '')};`);
  }
  lines.push('}');
  return lines.join('\n');
}

/** A DTCG shadow list -> a const List<BoxShadow>. */
function shadowList(value) {
  if (!Array.isArray(value)) return null;
  const parts = [];
  for (const shadow of value) {
    const color = toColor(shadow.color);
    const dx = toDouble(shadow.offsetX) ?? 0;
    const dy = toDouble(shadow.offsetY) ?? 0;
    const blur = toDouble(shadow.blur) ?? 0;
    const spread = toDouble(shadow.spread) ?? 0;
    if (!color) return null;
    parts.push(
      `BoxShadow(color: ${color}, offset: Offset(${dartDouble(dx)}, ${dartDouble(dy)}), ` +
        `blurRadius: ${dartDouble(blur)}, spreadRadius: ${dartDouble(spread)})`
    );
  }
  return `<BoxShadow>[${parts.join(', ')}]`;
}

function elevationClass(tokens) {
  const lines = ['/// Elevation, as ready-to-use shadow lists.', 'abstract final class LimenElevation {'];
  for (const [key, value] of Object.entries(tokens)) {
    if (!key.startsWith('elevation-')) continue;
    const list = shadowList(value);
    if (!list) continue;
    lines.push(`  static const List<BoxShadow> ${member(key, 'elevation')} = ${list};`);
  }
  lines.push('}');
  return lines.join('\n');
}

/** CSS easing keywords -> the nearest Flutter curve. */
const CURVES = {
  ease: 'Curves.ease',
  'ease-in': 'Curves.easeIn',
  'ease-out': 'Curves.easeOut',
  'ease-in-out': 'Curves.easeInOut',
  linear: 'Curves.linear',
};

/** `cubic-bezier(a, b, c, d)` -> Dart's `Cubic`, which takes the same four
 *  control points in the same order. The keyword curves above cover the
 *  common cases; a token that names its own curve is doing so because none of
 *  them has the shape it wants, and dropping it would silently substitute
 *  one that does not. */
function toCubic(value) {
  const m = /^cubic-bezier\(\s*([-\d.]+)\s*,\s*([-\d.]+)\s*,\s*([-\d.]+)\s*,\s*([-\d.]+)\s*\)$/.exec(
    String(value).trim()
  );
  if (!m) return null;
  return `Cubic(${m.slice(1, 5).map((n) => dartDouble(Number(n))).join(', ')})`;
}

function motionClass(tokens) {
  const lines = ['/// Motion. Durations and curves, so animations are tokenised too.', 'abstract final class LimenMotion {'];
  for (const [key, value] of Object.entries(tokens)) {
    if (!key.startsWith('motion-')) continue;
    const ms = /^([\d.]+)ms$/.exec(String(value).trim());
    if (ms) {
      lines.push(`  static const Duration ${member(key, 'motion')} = Duration(milliseconds: ${Math.round(Number(ms[1]))});`);
      continue;
    }
    const curve = CURVES[String(value).trim()] ?? toCubic(value);
    if (curve) lines.push(`  static const Curve ${member(key, 'motion')} = ${curve};`);
  }
  lines.push('}');
  return lines.join('\n');
}

function borderClass(tokens) {
  const lines = ['/// Border widths.', 'abstract final class LimenBorder {'];
  for (const [key, value] of Object.entries(tokens)) {
    if (!key.startsWith('border-')) continue;
    const n = toDouble(value);
    if (n === null) continue;
    lines.push(`  static const double ${member(key, 'border')} = ${dartDouble(n)};`);
  }
  lines.push('}');
  return lines.join('\n');
}

/** Component dimensions — scheme-independent, so one class serves both. */
function componentSizingClass(tokens) {
  const lines = [
    '/// Component dimensions, straight from the component token layer.',
    '///',
    '/// A component widget reads these and nothing else — no literal padding,',
    '/// radius or gap should appear in lib/ui/**.',
    'abstract final class LimenComponentSizing {',
  ];
  for (const [key, value] of Object.entries(tokens)) {
    if (!key.startsWith('component-')) continue;
    if (/-(font-family|font-size|font-weight|line-height|tracking)$/.test(key)) continue;
    if (toColor(value)) continue;
    const n = toDouble(value);
    if (n === null) continue;
    lines.push(`  static const double ${member(key, 'component')} = ${dartDouble(n)};`);
  }
  lines.push('}');
  return lines.join('\n');
}

/** ColorScheme's own colour getters, spelled as Dart spells them.
 *
 *  A component colour whose token points at one of these can be re-resolved
 *  against any scheme at runtime. One that points anywhere else — a raw
 *  primitive such as `palette.transparent` — cannot, and keeps its literal. */
const SCHEME_COLORS = new Set([
  'primary', 'onPrimary', 'primaryContainer', 'onPrimaryContainer',
  'secondary', 'onSecondary', 'secondaryContainer', 'onSecondaryContainer',
  'tertiary', 'onTertiary', 'tertiaryContainer', 'onTertiaryContainer',
  'error', 'onError', 'errorContainer', 'onErrorContainer',
  'surface', 'onSurface', 'surfaceDim', 'surfaceBright',
  'surfaceContainerLowest', 'surfaceContainerLow', 'surfaceContainer',
  'surfaceContainerHigh', 'surfaceContainerHighest', 'onSurfaceVariant',
  'outline', 'outlineVariant', 'inverseSurface', 'onInverseSurface',
  'inversePrimary', 'scrim', 'shadow', 'surfaceTint',
]);

const camel = (s) => s.replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase());

/**
 * Maps each component colour token onto the semantic colour role it
 * references: `component-card-background` -> `surfaceContainerLowest`.
 *
 * Read from the token SOURCE, not from the built output, and that is the
 * whole point. The dartJson platform resolves every reference to a literal —
 * which is what makes the const instances below possible, and what throws
 * away the one fact needed to resolve them against a DIFFERENT scheme. A
 * deployment's brand colours are exactly that different scheme, so the
 * reference has to be recovered here.
 *
 * Tokens whose value is not a `{color.*}` reference are absent from the map;
 * they are pinned to a primitive and must not move with a brand.
 */
async function componentColorRoles() {
  const dir = join(root, '..', 'tokens', 'component');
  const roles = new Map();
  const walk = (node, path) => {
    for (const [key, value] of Object.entries(node)) {
      if (!value || typeof value !== 'object') continue;
      if ('$value' in value) {
        if (value.$type !== 'color') continue;
        const ref = /^\{color\.([a-z0-9-]+)\}$/.exec(String(value.$value));
        if (!ref) continue;
        const role = camel(ref[1]);
        if (SCHEME_COLORS.has(role)) roles.set([...path, key].join('-'), role);
      } else {
        walk(value, [...path, key]);
      }
    }
  };
  for (const file of await readdir(dir)) {
    if (!file.endsWith('.json')) continue;
    walk(JSON.parse(await readFile(join(dir, file), 'utf8')), []);
  }
  return roles;
}

/** Roles whose Dart name on [ColorScheme] differs from the token name. */
const SCHEME_ALIASES = { inverseOnSurface: 'onInverseSurface' };

/**
 * Maps each semantic colour role onto the palette tone it is built from:
 * `color-primary` -> `('primary', 40)`.
 *
 * The tier-up twin of componentColorRoles, read from the token SOURCE for
 * the same reason: the built output has resolved `{palette.primary.40}` to
 * a literal, and that literal is no use when the primary ramp is a
 * deployment's rather than Limen's. On the web nothing needs this — CSS
 * keeps the reference as `var(--palette-primary-40)` and re-resolves it for
 * free when the custom property is replaced. Dart has no such indirection,
 * so the mapping has to be carried across explicitly or branding would stop
 * at the primitive tier.
 */
async function semanticColorRoles(file) {
  const source = JSON.parse(
    await readFile(join(root, '..', 'tokens', 'semantic', file), 'utf8')
  );
  const roles = new Map();
  for (const [name, node] of Object.entries(source.color ?? {})) {
    if (!node || typeof node !== 'object' || !('$value' in node)) continue;
    const ref = /^\{palette\.([a-z0-9-]+)\.(\d+)\}$/.exec(String(node.$value));
    if (!ref) continue;
    const role = camel(name);
    const field = SCHEME_ALIASES[role] ?? role;
    if (SCHEME_COLORS.has(field)) roles.set(field, { family: ref[1], tone: Number(ref[2]) });
  }
  return roles;
}

/**
 * Limen's own ColorSchemes, and the same schemes rebuilt against a
 * deployment's palette.
 *
 * Generated rather than hand-written in app_theme.dart, because every line
 * of it was a transcription of the semantic token files and could drift from
 * them silently. `branded` is the transcription the other way round: it
 * applies the role-to-tone mapping the token files declare, which is exactly
 * what the CSS cascade does on the web.
 */
/** Which tones of each family the light and dark schemes read between them. */
function tonesByFamily(...roleMaps) {
  const families = new Map();
  for (const roles of roleMaps) {
    for (const { family, tone } of roles.values()) {
      if (!families.has(family)) families.set(family, new Set());
      families.get(family).add(tone);
    }
  }
  return families;
}

function schemeClass(lightRoles, darkRoles) {
  const scheme = (name, brightness, roles, constants, branded) => {
    const lines = [`    brightness: Brightness.${brightness},`];
    for (const [field, { family, tone }] of roles) {
      const own = `${constants}.${field === 'onInverseSurface' ? 'inverseOnSurface' : field}`;
      lines.push(
        branded
          ? `    ${field}: tone('${family}', ${tone}) ?? ${own},`
          : `    ${field}: ${own},`
      );
    }
    return [
      `  static ${branded ? '' : 'const '}ColorScheme ${name}${branded ? '(PaletteTone tone)' : ''} =${branded ? '>' : ''} ColorScheme(`,
      ...lines,
      '  );',
    ].join('\n');
  };

  return [
    '/// A deployment\'s colour for one palette tone, or null to keep Limen\'s.',
    '///',
    '/// Takes the family and tone as data rather than as 89 named getters',
    '/// because that is the shape a server sends and the shape the token',
    '/// files reference.',
    'typedef PaletteTone = Color? Function(String family, int tone);',
    '',
    '/// The semantic colour tier as a Material [ColorScheme].',
    '///',
    '/// Limen\'s colour roles follow the Material names, so the mapping is',
    '/// close to 1:1 and the whole widget library inherits the design system',
    '/// by reading [Theme.of].',
    'abstract final class LimenSchemes {',
    scheme('light', 'light', lightRoles, 'LimenColorsLight', false),
    '',
    scheme('dark', 'dark', darkRoles, 'LimenColorsDark', false),
    '',
    '  /// Limen\'s light scheme with every role a deployment has rebranded',
    '  /// replaced, and every other role left exactly as above.',
    scheme('brandedLight', 'light', lightRoles, 'LimenColorsLight', true),
    '',
    '  /// As [brandedLight], for the dark scheme.',
    scheme('brandedDark', 'dark', darkRoles, 'LimenColorsDark', true),
    '',
    '  /// Every tone the two branded schemes read, by family.',
    '  ///',
    '  /// A deployment\'s ramp is applied only where it covers all of them,',
    '  /// so half a ramp cannot half-brand a scheme — the light and dark',
    '  /// schemes draw on different tones of the same family, and a palette',
    '  /// that satisfied one but not the other would leave the two modes',
    '  /// disagreeing about the brand.',
    '  static const Map<String, Set<int>> schemeTones = {',
    ...[...tonesByFamily(lightRoles, darkRoles)].map(
      ([family, tones]) => `    '${family}': {${[...tones].sort((a, b) => a - b).join(', ')}},`
    ),
    '  };',
    '}',
  ].join('\n');
}

/**
 * Component colours.
 *
 * These are the only component tokens that differ by scheme, so they are
 * emitted as an instance class with one const instance per scheme and a
 * single `of(context)` accessor. That keeps every call site scheme-agnostic —
 * a component reads `LimenComponentColors.of(context).chipPesosBackground`
 * and never branches on brightness itself.
 *
 * A ThemeExtension rather than a plain value class, so `of(context)` can
 * return an instance resolved for THIS theme. Without that, the component
 * tier would be frozen to the two const instances and a deployment's brand
 * colours could never reach a button, chip or sheet — see `fromScheme`.
 */
function componentColorClass(light, dark, roles) {
  const keys = Object.keys(light).filter((k) => k.startsWith('component-') && toColor(light[k]));
  const fields = keys.map((k) => member(k, 'component'));

  const instance = (tokens, indent) =>
    keys.map((k) => `${indent}${member(k, 'component')}: ${toColor(tokens[k])},`).join('\n');

  return [
    '/// Component colours, resolved per scheme.',
    '///',
    '/// Call sites use `LimenComponentColors.of(context)` and stay unaware of',
    '/// which scheme is active.',
    '@immutable',
    'class LimenComponentColors extends ThemeExtension<LimenComponentColors> {',
    '  const LimenComponentColors({',
    ...fields.map((f) => `    required this.${f},`),
    '  });',
    '',
    ...fields.map((f) => `  final Color ${f};`),
    '',
    '  static const LimenComponentColors light = LimenComponentColors(',
    instance(light, '    '),
    '  );',
    '',
    '  static const LimenComponentColors dark = LimenComponentColors(',
    instance(dark, '    '),
    '  );',
    '',
    '  /// Re-resolves against [scheme] every component colour whose token',
    '  /// references the semantic tier, leaving the rest as the token source',
    '  /// pinned them.',
    '  ///',
    '  /// This is how a deployment\'s brand colours reach the component layer:',
    '  /// AppTheme derives a ColorScheme from them and hands it here, so a',
    '  /// branded button and the surface behind it move together. Given',
    '  /// Limen\'s own scheme the result is [light] / [dark] exactly.',
    '  static LimenComponentColors fromScheme(ColorScheme scheme) {',
    '    final base = scheme.brightness == Brightness.dark ? dark : light;',
    '    return LimenComponentColors(',
    ...keys.map((k) => {
      const f = member(k, 'component');
      const role = roles.get(k);
      return `      ${f}: ${role ? `scheme.${role}` : `base.${f}`},`;
    }),
    '    );',
    '  }',
    '',
    '  /// Resolved for the active theme, falling back to the token constants',
    '  /// when no extension is installed (a bare ThemeData, as in a widget',
    '  /// test that builds its own).',
    '  static LimenComponentColors of(BuildContext context) {',
    '    final theme = Theme.of(context);',
    '    return theme.extension<LimenComponentColors>() ??',
    '        (theme.brightness == Brightness.dark ? dark : light);',
    '  }',
    '',
    '  /// Resolved wholesale from a scheme, never patched field by field.',
    '  @override',
    '  LimenComponentColors copyWith() => this;',
    '',
    '  @override',
    '  LimenComponentColors lerp(LimenComponentColors? other, double t) {',
    '    if (other == null) return this;',
    '    return LimenComponentColors(',
    ...fields.map((f) => `      ${f}: Color.lerp(${f}, other.${f}, t)!,`),
    '    );',
    '  }',
    '}',
  ].join('\n');
}

/** Component elevations, as shadow lists. */
function componentElevationClass(tokens) {
  const lines = ['/// Component elevations.', 'abstract final class LimenComponentElevation {'];
  for (const [key, value] of Object.entries(tokens)) {
    if (!key.startsWith('component-') || !key.endsWith('-elevation')) continue;
    const list = shadowList(value);
    if (!list) continue;
    lines.push(`  static const List<BoxShadow> ${member(key, 'component')} = ${list};`);
  }
  lines.push('}');
  return lines.join('\n');
}

const light = JSON.parse(await readFile(join(dartDir, 'tokens.light.json'), 'utf8'));
const dark = JSON.parse(await readFile(join(dartDir, 'tokens.dark.json'), 'utf8'));

const banner = `// Limen design tokens — tokens.dart
// Generated from packages/ui/tokens/** via \`npm run build:tokens\`.
// Do not edit directly — change the token JSON at source and rebuild.
// The web app reads the same tokens through packages/ui/src/styles/tokens.css.
//
// \`dart format\` is disabled below on purpose: formatting a generated file
// makes every rebuild churn, and requiring the Dart SDK inside \`build:tokens\`
// would break it for web-only contributors who have no Flutter toolchain.
// dart format off

import 'package:flutter/material.dart';`;

// Ordered primitives -> semantics -> components, the same tiering the token
// source uses (packages/ui/tokens/{primitive,semantic,component}).
const parts = [
  banner,
  // --- primitives ---
  doubleClass('LimenSpacing', light, 'space', 'Spacing scale, in logical pixels.'),
  doubleClass('LimenRadius', light, 'radius', 'Corner radii, in logical pixels.'),
  borderClass(light),
  elevationClass(light),
  motionClass(light),
  familyClass(light),
  // --- semantics ---
  colorClass('LimenColorsLight', light, 'Semantic colours — light scheme.'),
  colorClass('LimenColorsDark', dark, 'Semantic colours — dark scheme.'),
  schemeClass(
    await semanticColorRoles('colour-light.json'),
    await semanticColorRoles('colour-dark.json')
  ),
  typeClass(light),
  // --- components ---
  componentSizingClass(light),
  componentTypeClass(light),
  componentElevationClass(light),
  componentColorClass(light, dark, await componentColorRoles()),
];

await mkdir(dirname(outFile), { recursive: true });
await writeFile(outFile, parts.join('\n\n') + '\n', 'utf8');

const count = (s) => (s.match(/static const/g) || []).length;
console.log(
  `✓ dart tokens → apps/flutter/lib/theme/tokens.dart ` +
    `(${count(parts.slice(1).join(''))} constants)`
);
