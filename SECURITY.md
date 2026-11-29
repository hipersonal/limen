# Security policy

## Reporting a vulnerability

Please **do not open a public issue** for a security problem.

Report it privately through GitHub: on this repository, go to **Security →
Report a vulnerability**
(<https://github.com/hipersonal/limen/security/advisories/new>). Include what
you found, how to reproduce it, and which version or commit you tested.

We aim to acknowledge a report within a week and to keep you informed until it
is fixed. Please give us a reasonable time to fix it before you disclose it
yourself. We are glad to credit you in the advisory if you want.

## What is in scope

Limen is a self-hosted marketplace platform: a Django API (`apps/api`), a web
app (`apps/web`) and a Flutter app (`apps/flutter`). Reports about any of them
are welcome, in particular:

- authentication and sign-in, including the two-factor flow and sessions;
- authorisation (anything an operator-only endpoint lets a non-operator do);
- injection, cross-site scripting, request forgery and file-upload handling;
- unsafe defaults that put a deployment at risk.

Problems that come from how someone configured or hosted their own deployment
(an exposed `.env`, `DEBUG` left on, a missing TLS certificate) are not
vulnerabilities in Limen, but tell us if our documentation led you astray.

## Supported versions

Fixes go into the latest release. Limen is early software: run the most recent
release and read the **Upgrade notes** in the [changelog](CHANGELOG.md) before
you update.

## How fixes are published

We publish a fix and its security advisory **together**, as a new release. We
do not give advance notice to individual deployments, so that no one is
protected before anyone else.

To hear about fixes as soon as they exist, watch this repository: **Watch →
Custom → Releases** and **Security alerts**.
