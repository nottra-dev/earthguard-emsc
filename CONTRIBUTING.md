# Contributing to EARTHGUARD

Thanks for helping. This project is MIT licensed and the data keeps its own
licence (see [CREDITS.md](CREDITS.md)).

## Local setup

```sh
node --version        # must be >=24 <25
npm run setup         # install, build, ci, verify and axe in one command
npm run serve         # http://127.0.0.1:8787/
```

Before a pull request, run:

```sh
npm run ci            # lint, CSP, local links, unit tests
npm run verify        # browser suites with synthetic fixtures
npm run build         # deterministic dist/ and manifest.json
```

## Rules that are not negotiable

1. **Catalogues stay separate.** No automatic merge between USGS, INGV and EMSC,
   and no identity verdict. A comparison is advisory and always shows the
   original values.
2. **No invented data.** No placeholder rows, no simulated counters, no estimated
   probability that the source did not publish. A missing value is displayed as
   "not reported".
3. **No silent failure.** A saved copy is labelled with its age and window. A
   source error is shown, not hidden.
4. **Every visible string goes in the dictionary.** Add the key to `it`, `en` and
   `ar` in `public/i18n.mjs`. `tests/no-hardcoded-it.test.mjs` and
   `tests/i18n-integrity.test.mjs` must stay green.
5. **A new function needs a test that runs offline.** Pure logic goes in its own
   module under `public/` and gets a `*.test.mjs` file.
6. **No dependency is added to the runtime.** The app ships no framework, no
   analytics, no hosted font and no tracking script.

## Adding a source or a function

Read [docs/architecture.md](docs/architecture.md) and the checklist at the end of
the README. Keep query windows bounded, validate identifiers, and state the limit
on the page when a source declares one.

## Reporting a problem

Open an issue with: the catalogue, the event identifier if visible, the browser
and version, the exact label you see, and the steps to reproduce. Do not paste
personal data, saved coordinates of someone else, or tokens. For a security
problem read [SECURITY.md](SECURITY.md) first.

## Pull requests

- One change per pull request, with its test.
- Say what you measured and what you could not check.
- Do not reformat unrelated files.

## Licence of your contribution

By contributing you agree that your code is released under the MIT licence of
this repository. Data from third parties is never relicensed.
