import 'package:flutter_test/flutter_test.dart';

import 'package:limen/data/server_url.dart';

void main() {
  group('normalizeServerUrl', () {
    test('assumes https for a bare domain', () {
      expect(
        normalizeServerUrl('limen.example.org').toString(),
        'https://limen.example.org',
      );
    });

    test('reduces anything typed to a bare origin', () {
      for (final input in [
        'https://limen.example.org/',
        'https://limen.example.org/some/path',
        'https://limen.example.org/path?q=1#frag',
        '  https://limen.example.org  ',
        'HTTPS://Limen.Example.ORG',
      ]) {
        expect(
          normalizeServerUrl(input).toString(),
          'https://limen.example.org',
          reason: input,
        );
      }
    });

    test('keeps an explicit port but never a default one', () {
      expect(
        normalizeServerUrl('http://localhost:8000').toString(),
        'http://localhost:8000',
      );
      expect(
        normalizeServerUrl('https://example.org:443').toString(),
        'https://example.org',
      );
    });

    test('refuses junk', () {
      for (final input in ['', '   ', 'https://', 'ftp://example.org']) {
        expect(normalizeServerUrl(input), isNull, reason: input);
      }
    });

    test('refuses an address carrying credentials', () {
      // Reads as limen.example.org, connects to attacker.example.
      expect(
        normalizeServerUrl('https://limen.example.org@attacker.example'),
        isNull,
      );
    });
  });

  group('plaintext HTTP', () {
    test('is refused for a public host', () {
      expect(
        parseServerUrl('http://limen.example.org').problem,
        ServerUrlProblem.insecure,
      );
    });

    test('is allowed where the network already protects it', () {
      for (final host in [
        'localhost',
        'limen.local',
        '127.0.0.1',
        '10.0.0.5',
        '192.168.1.20',
        '172.16.0.9',
        '172.31.255.254',
        // Tailscale hands out CGNAT addresses — this is the dev workflow.
        '100.64.0.1',
        '100.101.102.103',
      ]) {
        expect(parseServerUrl('http://$host').isValid, isTrue, reason: host);
      }
    });

    test('does not mistake adjacent ranges for private ones', () {
      for (final host in [
        '11.0.0.1',
        '192.169.1.1',
        '172.15.0.1',
        '172.32.0.1',
        // 100.0.0.0/8 is public; only 100.64/10 is CGNAT.
        '100.63.255.255',
        '100.128.0.1',
      ]) {
        expect(
          parseServerUrl('http://$host').problem,
          ServerUrlProblem.insecure,
          reason: host,
        );
      }
    });

    test('a public host over https is fine either way', () {
      expect(parseServerUrl('https://limen.example.org').isValid, isTrue);
    });
  });

  group('serverKey', () {
    test('separates hosts and ports so caches cannot collide', () {
      expect(serverKey(normalizeServerUrl('https://a.example')!), 'a.example');
      expect(serverKey(normalizeServerUrl('https://b.example')!), 'b.example');
      expect(
        serverKey(normalizeServerUrl('http://localhost:8000')!),
        'localhost_8000',
      );
      expect(
        serverKey(normalizeServerUrl('http://localhost:9000')!),
        'localhost_9000',
      );
    });
  });
}
