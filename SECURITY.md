# Security policy

## Supported versions

| Version | Supported |
| --- | --- |
| 1.1.x | yes |
| older | no |

## Scope

EARTHGUARD is a static site: no backend, no account, no database, no API key.
The attack surface is the browser.

In scope:

- injection through catalogue fields (place names, authors, identifiers) into the
  DOM, the SVG map, the CSV/JSON export and the image card;
- bypass of the Content-Security-Policy of `public/index.html`;
- service-worker cache poisoning or a cache that serves one catalogue as another;
- disclosure of saved places or the last position stored in `localStorage`;
- a permalink that reads an arbitrary URL or identifier.

Out of scope:

- availability, latency or accuracy of the USGS, INGV and EMSC services;
- the absence of an official alert system: the app is not one, by design;
- the browser's own handling of notifications or geolocation permissions.

## Reporting a vulnerability

Report it privately to the repository maintainer through the private channel of
the repository host (security advisory) or by direct message. Do not open a
public issue with reproduction details.

Include: the affected page, the browser, the exact input, and the observed
effect. A proof of concept in plain HTML or a short script is enough.

You can expect an answer within seven days. Once a fix is released, the report
can be described publicly without personal data.

## What the project already does

- Strict CSP with `default-src 'self'`, `object-src 'none'`, `base-uri 'none'`,
  `form-action 'none'` and only the three catalogue origins in `connect-src`.
- Event identifiers and permalinks are validated against an allowlist.
- Catalogue responses are validated; malformed records are dropped and counted.
- `localStorage` holds saved places and copies only. Nothing is sent to a server.
- No credentials, tokens or personal data are stored in the repository; tests use
  synthetic fixtures and loopback only.
