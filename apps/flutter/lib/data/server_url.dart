/// Parsing and validation for a user-typed Limen server address.
///
/// Deliberately free of Flutter imports so it unit-tests without a widget
/// tree. This is the app's only trust boundary for the address itself:
/// everything downstream assumes the origin here is well-formed and that
/// plaintext HTTP was allowed only where it is already protected.
library;

/// Why an address was refused. Each maps to its own message on the connect
/// screen — "that isn't a URL" and "that URL isn't safe" are different
/// problems and a single "invalid" would hide which one happened.
enum ServerUrlProblem {
  empty,
  malformed,
  unsupportedScheme,

  /// Plain HTTP to a host that is not already on a private network.
  insecure,
}

/// A parsed address, or the reason it was refused. Exactly one is non-null.
class ServerUrlResult {
  const ServerUrlResult._(this.origin, this.problem);

  const ServerUrlResult.ok(Uri origin) : this._(origin, null);
  const ServerUrlResult.failed(ServerUrlProblem problem)
    : this._(null, problem);

  /// Scheme, host and port only — never a path.
  final Uri? origin;
  final ServerUrlProblem? problem;

  bool get isValid => origin != null;
}

/// Normalizes a typed address to a bare origin.
///
/// Accepts what a person actually types — `limen.example.org`,
/// `https://limen.example.org/`, a trailing path — and reduces it to
/// scheme + host + port. Returns null for anything refused; use
/// [parseServerUrl] when the reason matters.
Uri? normalizeServerUrl(String input) => parseServerUrl(input).origin;

/// [normalizeServerUrl] with the reason for a refusal.
ServerUrlResult parseServerUrl(String input) {
  final trimmed = input.trim();
  if (trimmed.isEmpty) {
    return const ServerUrlResult.failed(ServerUrlProblem.empty);
  }

  // Nobody types a scheme. Without one, `Uri.parse` reads the whole string as
  // a path and the host comes back empty, so assume the secure scheme — the
  // check below still rejects it if the host turns out to need HTTP.
  final candidate = trimmed.contains('://') ? trimmed : 'https://$trimmed';

  final Uri parsed;
  try {
    parsed = Uri.parse(candidate);
  } on FormatException {
    return const ServerUrlResult.failed(ServerUrlProblem.malformed);
  }

  // Uri lowercases scheme and host during parsing.
  if (parsed.scheme != 'http' && parsed.scheme != 'https') {
    return const ServerUrlResult.failed(ServerUrlProblem.unsupportedScheme);
  }
  if (!_isPlausibleHost(parsed.host)) {
    return const ServerUrlResult.failed(ServerUrlProblem.malformed);
  }
  // `https://real-looking-host@attacker.example` renders as the first host to
  // a reader and connects to the second. Refuse rather than silently strip:
  // a legitimate Limen address never carries credentials.
  if (parsed.userInfo.isNotEmpty) {
    return const ServerUrlResult.failed(ServerUrlProblem.malformed);
  }

  if (parsed.scheme == 'http' && !isPrivateHost(parsed.host)) {
    return const ServerUrlResult.failed(ServerUrlProblem.insecure);
  }

  return ServerUrlResult.ok(
    Uri(
      scheme: parsed.scheme,
      host: parsed.host,
      // `Uri.port` reports the scheme default when none was given; passing
      // that back would print `:443` into every origin.
      port: parsed.hasPort ? parsed.port : null,
    ),
  );
}

/// Whether [host] could be a real host.
///
/// `Uri.parse` does not reject a malformed authority — it percent-encodes it,
/// so `https://not a url at all` parses with the host `not%20a%20url%20at%20all`
/// and a bare `host.isEmpty` check waves it through. Typos have to be caught
/// here or they become confusing connection failures instead of "check the
/// address".
bool _isPlausibleHost(String host) {
  if (host.isEmpty) return false;
  // Percent-encoding in an authority means it was not a hostname.
  if (host.contains('%')) return false;

  // IPv6 literal — Uri strips the brackets.
  if (host.contains(':')) {
    return RegExp(r'^[0-9a-f:]+$').hasMatch(host);
  }

  if (!RegExp(r'^[a-z0-9_]([a-z0-9._-]*[a-z0-9_])?$').hasMatch(host)) {
    return false;
  }

  // A single label is a typo in every realistic case except loopback: a real
  // server is named by a domain or an IP. `nas.local` works; `nas` does not.
  return host.contains('.') || host == 'localhost';
}

/// A stable key for this origin, for namespacing per-server stored data.
///
/// Two servers must never share a cache entry — see state/layout_cache.dart.
String serverKey(Uri origin) =>
    origin.hasPort ? '${origin.host}_${origin.port}' : origin.host;

/// Whether a host is on a network where plaintext HTTP is already protected.
///
/// This is what lets development work against a Tailscale address without
/// weakening anything public: traffic inside a tailnet is WireGuard-encrypted
/// before HTTP is involved, so requiring TLS on top would buy nothing and
/// cost the whole workflow. A plaintext *public* address is still refused.
bool isPrivateHost(String host) {
  final name = host.toLowerCase();

  if (name == 'localhost' ||
      name.endsWith('.localhost') ||
      // mDNS, e.g. a NAS at `limen.local`.
      name.endsWith('.local')) {
    return true;
  }
  // IPv6 loopback, with or without the brackets Uri strips.
  if (name == '::1' || name == '[::1]') return true;

  final octets = _ipv4Octets(name);
  if (octets == null) return false;
  final [a, b, _, _] = octets;

  return switch (a) {
    127 => true, // 127.0.0.0/8   loopback
    10 => true, // 10.0.0.0/8    RFC1918
    192 => b == 168, // 192.168.0.0/16 RFC1918
    172 => b >= 16 && b <= 31, // 172.16.0.0/12  RFC1918
    100 => b >= 64 && b <= 127, // 100.64.0.0/10  CGNAT — Tailscale
    169 => b == 254, // 169.254.0.0/16 link-local
    _ => false,
  };
}

/// The four octets of a dotted-quad, or null if [host] is not one.
List<int>? _ipv4Octets(String host) {
  final parts = host.split('.');
  if (parts.length != 4) return null;

  final octets = <int>[];
  for (final part in parts) {
    final value = int.tryParse(part);
    if (value == null || value < 0 || value > 255) return null;
    octets.add(value);
  }
  return octets;
}
