/**
 * Generate the Dart API client from the Django OpenAPI schema.
 *
 *   node tool/generate_api_client.mjs                # from the committed snapshot
 *   node tool/generate_api_client.mjs --refresh      # re-fetch the snapshot first
 *
 * Emits lib/api/models.dart and lib/api/api_client.dart. Both are generated —
 * never hand-edit them; change apps/api and re-run.
 *
 * Why a local generator rather than openapi-generator: the official `dart-dio`
 * generator is a Java program, and this is an open-source repo people clone and
 * redeploy — a JVM is a heavy thing to require just to regenerate a client.
 * The pure-Dart alternatives don't fit either (swagger_dart_code_generator
 * emits chopper, not dio; retrofit_generator reads hand-written interfaces
 * rather than a spec). The schema here is flat — no allOf/oneOf, no
 * discriminators, no inheritance — so a focused emitter covers it, and it
 * mirrors packages/ui/scripts/build-dart-tokens.mjs, the codegen pattern this
 * repo already uses. Revisit if the contract grows polymorphic types.
 */
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const specFile = join(root, 'openapi.json');
const outDir = join(root, 'lib', 'api');
const SPEC_URL = process.env.OPENAPI_URL ?? 'http://localhost:8000/api/openapi.json';

/** Module prefixes django-ninja bakes into operationIds. */
const OP_PREFIXES = [/^accounts_api_/, /^layouts_api_/, /^[a-z0-9]+_api_/];

const RESERVED = new Set([
  'default', 'class', 'const', 'new', 'is', 'in', 'if', 'else', 'for', 'this',
  'true', 'false', 'null', 'var', 'void', 'switch', 'return', 'super', 'enum',
  'extends', 'final', 'try', 'catch', 'throw', 'do', 'break', 'continue', 'part',
]);

const camel = (s) => s.replace(/[_-]([a-z0-9])/g, (_, c) => c.toUpperCase());
const safe = (s) => (RESERVED.has(s) ? `${s}_` : s);
const refName = (ref) => ref.split('/').pop();

/**
 * Map an OpenAPI schema node to a Dart type.
 * django-ninja renders `str | None` as anyOf[{string},{null}] — unwrap that to
 * a nullable Dart type rather than emitting a union.
 */
function dartType(schema) {
  if (!schema) return { type: 'dynamic', nullable: true, kind: 'dynamic' };

  if (schema.anyOf) {
    const nonNull = schema.anyOf.filter((s) => s.type !== 'null');
    const isNullable = schema.anyOf.length !== nonNull.length;
    const inner = nonNull.length === 1 ? dartType(nonNull[0]) : { type: 'dynamic', kind: 'dynamic' };
    return { ...inner, nullable: isNullable || inner.nullable };
  }
  if (schema.$ref) return { type: refName(schema.$ref), nullable: false, kind: 'model' };
  if (schema.type === 'array') {
    const item = dartType(schema.items);
    return { type: `List<${item.type}>`, nullable: false, kind: 'list', item };
  }
  if (schema.type === 'object' || schema.additionalProperties) {
    return { type: 'Map<String, dynamic>', nullable: false, kind: 'map' };
  }
  if (schema.type === 'string') {
    if (schema.format === 'date-time') return { type: 'DateTime', nullable: false, kind: 'datetime' };
    return { type: 'String', nullable: false, kind: 'scalar' };
  }
  if (schema.type === 'integer') return { type: 'int', nullable: false, kind: 'scalar' };
  if (schema.type === 'number') return { type: 'double', nullable: false, kind: 'scalar' };
  if (schema.type === 'boolean') return { type: 'bool', nullable: false, kind: 'scalar' };
  return { type: 'dynamic', nullable: true, kind: 'dynamic' };
}

/** Expression decoding `json[key]` into the Dart type. */
function decode(t, expr) {
  switch (t.kind) {
    case 'model': return `${t.type}.fromJson(${expr} as Map<String, dynamic>)`;
    case 'datetime': return `DateTime.parse(${expr} as String)`;
    case 'map': return `Map<String, dynamic>.from(${expr} as Map)`;
    case 'list': return `(${expr} as List<dynamic>).map((e) => ${decode(t.item, 'e')}).toList()`;
    case 'dynamic': return expr;
    default: return `${expr} as ${t.type}`;
  }
}

/** Expression encoding a Dart field back to JSON. */
function encode(t, expr, nullable) {
  const q = nullable ? '?' : '';
  switch (t.kind) {
    case 'model': return `${expr}${q}.toJson()`;
    case 'datetime': return `${expr}${q}.toIso8601String()`;
    case 'list': return `${expr}${q}.map((e) => ${encode(t.item, 'e', false)}).toList()`;
    default: return expr;
  }
}

function buildModel(name, schema) {
  const required = new Set(schema.required ?? []);
  const fields = Object.entries(schema.properties ?? {}).map(([key, node]) => {
    const t = dartType(node);
    const nullable = t.nullable || !required.has(key);
    return { key, name: safe(camel(key)), t, nullable, hasDefault: 'default' in node };
  });

  const L = [];
  L.push(`/// Generated from the \`${name}\` OpenAPI schema.`);
  L.push(`class ${name} {`);
  L.push(`  const ${name}({`);
  for (const f of fields) {
    L.push(`    ${f.nullable ? '' : 'required '}this.${f.name},`);
  }
  L.push(`  });`);
  L.push('');
  for (const f of fields) {
    L.push(`  final ${f.t.type}${f.nullable ? '?' : ''} ${f.name};`);
  }
  L.push('');
  // fromJson
  L.push(`  factory ${name}.fromJson(Map<String, dynamic> json) => ${name}(`);
  for (const f of fields) {
    const raw = `json['${f.key}']`;
    L.push(
      f.nullable
        ? `        ${f.name}: ${raw} == null ? null : ${decode(f.t, raw)},`
        : `        ${f.name}: ${decode(f.t, raw)},`
    );
  }
  L.push(`      );`);
  L.push('');
  // toJson — omit nulls so PATCH-ish payloads stay minimal
  L.push(`  Map<String, dynamic> toJson() => <String, dynamic>{`);
  for (const f of fields) {
    const enc = encode(f.t, f.name, f.nullable);
    L.push(
      f.nullable
        ? `        if (${f.name} != null) '${f.key}': ${enc},`
        : `        '${f.key}': ${enc},`
    );
  }
  L.push(`      };`);
  L.push(`}`);
  return L.join('\n');
}

function methodName(op, method, path) {
  let id = op.operationId ?? `${method}_${path.replace(/[^a-z0-9]+/gi, '_')}`;
  for (const p of OP_PREFIXES) if (p.test(id)) { id = id.replace(p, ''); break; }
  return safe(camel(id));
}

function buildOperation(path, method, op) {
  // A body this emitter can't encode (a multipart file upload, say) would
  // produce a method that compiles and then sends nothing. Leave it out.
  if (op.requestBody && !op.requestBody.content?.['application/json']) {
    console.log(`  skipped ${method.toUpperCase()} ${path}: non-JSON request body`);
    return null;
  }
  const params = op.parameters ?? [];
  const pathParams = params.filter((p) => p.in === 'path');
  const queryParams = params.filter((p) => p.in === 'query');
  const bodySchema = op.requestBody?.content?.['application/json']?.schema;
  const bodyType = bodySchema ? dartType(bodySchema) : null;

  const ok = op.responses?.['200']?.content?.['application/json']?.schema
    ?? op.responses?.['201']?.content?.['application/json']?.schema;
  const okType = ok ? dartType(ok) : null;
  const ret = okType ? okType.type : 'void';

  const args = [];
  for (const p of pathParams) args.push(`required ${dartType(p.schema).type} ${safe(camel(p.name))}`);
  if (bodyType) args.push(`required ${bodyType.type} body`);
  for (const p of queryParams) {
    const t = dartType(p.schema);
    args.push(`${p.required ? 'required ' : ''}${t.type}${p.required ? '' : '?'} ${safe(camel(p.name))}`);
  }

  // Path template -> Dart interpolation. Bare `$name` for simple identifiers;
  // the analyzer flags `${name}` as unnecessary braces.
  const dartPath = path.replace(/\{([^}]+)\}/g, (_, n) => `\$${safe(camel(n))}`);

  const L = [];
  const doc = op.summary || op.description;
  if (doc) L.push(`  /// ${String(doc).split('\n')[0]}`);
  L.push(`  /// \`${method.toUpperCase()} ${path}\``);
  L.push(`  Future<${ret}> ${methodName(op, method, path)}(${args.length ? `{\n    ${args.join(',\n    ')},\n  }` : ''}) async {`);

  if (queryParams.length) {
    L.push(`    final query = <String, dynamic>{`);
    for (const p of queryParams) {
      const n = safe(camel(p.name));
      // Null-aware element (`?value`) drops the entry when null — the analyzer
      // prefers this over `if (x != null)` for a bare identifier.
      L.push(p.required ? `      '${p.name}': ${n},` : `      '${p.name}': ?${n},`);
    }
    L.push(`    };`);
  }

  const callArgs = [`'${dartPath}'`];
  if (bodyType) callArgs.push('data: body.toJson()');
  if (queryParams.length) callArgs.push('queryParameters: query');

  const respGeneric = okType ? (okType.kind === 'list' ? 'List<dynamic>' : 'Map<String, dynamic>') : 'void';
  if (!okType) {
    // No response body — don't bind an unused local.
    L.push(`    await _dio.${method}<void>(${callArgs.join(', ')});`);
  } else {
    L.push(`    final response = await _dio.${method}<${respGeneric}>(${callArgs.join(', ')});`);
    // `response.data!` is already typed by the generic, so skip the cast the
    // nested decoder would add and go straight to the constructor.
    const body =
      okType.kind === 'model'
        ? `${okType.type}.fromJson(response.data!)`
        : okType.kind === 'list'
          ? `response.data!.map((e) => ${decode(okType.item, 'e')}).toList()`
          : decode(okType, 'response.data!');
    L.push(`    return ${body};`);
  }
  L.push(`  }`);
  return L.join('\n');
}

// --- run -------------------------------------------------------------------

if (process.argv.includes('--refresh')) {
  const res = await fetch(SPEC_URL);
  if (!res.ok) throw new Error(`Could not fetch ${SPEC_URL}: ${res.status}. Is \`npm run dev:api\` running?`);
  const text = JSON.stringify(await res.json(), null, 2) + '\n';
  await writeFile(specFile, text, 'utf8');
  console.log(`✓ refreshed openapi.json from ${SPEC_URL}`);
}

const spec = JSON.parse(await readFile(specFile, 'utf8'));
const schemas = spec.components?.schemas ?? {};

const header = (what) => `// GENERATED — do not edit.
// ${what}
// Source: apps/api OpenAPI schema (apps/flutter/openapi.json).
// Regenerate: npm run gen:api --workspace @workspace/flutter
`;

const models = [
  header('Data models for the Limen API.'),
  ...Object.entries(schemas).map(([n, s]) => buildModel(n, s)),
].join('\n\n') + '\n';

const operations = [];
for (const [path, item] of Object.entries(spec.paths ?? {})) {
  for (const [method, op] of Object.entries(item)) {
    if (!['get', 'post', 'put', 'patch', 'delete'].includes(method)) continue;
    const operation = buildOperation(path, method, op);
    if (operation) operations.push(operation);
  }
}

const client = `${header('Typed dio client for the Limen API.')}
import 'package:dio/dio.dart';

import 'models.dart';

/// Thin typed wrapper over [Dio]. Interceptors (auth, logging, retries) belong
/// on the injected [Dio] instance — see lib/api/dio_provider.dart — so this
/// file stays purely generated.
class LimenApiClient {
  const LimenApiClient(this._dio);

  final Dio _dio;

${operations.join('\n\n')}
}
`;

await mkdir(outDir, { recursive: true });
await writeFile(join(outDir, 'models.dart'), models, 'utf8');
await writeFile(join(outDir, 'api_client.dart'), client, 'utf8');

console.log(
  `✓ dart api client → lib/api/ ` +
    `(${Object.keys(schemas).length} models, ${operations.length} operations)`
);
