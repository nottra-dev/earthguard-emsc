// Verify every HTML entry point ships a strict CSP that allows exactly the
// catalogue origins the adapters use, and that no inline script is required.
import {readFile} from 'node:fs/promises';

const EXPECTED = {
  'public/index.html': ['https://earthquake.usgs.gov', 'https://webservices.ingv.it', 'https://www.seismicportal.eu'],
  'public/methodology.html': [],
  'public/fonti.html': [],
};
let failed = 0;

function fail(message) {
  failed++;
  console.error(`CSP FAIL: ${message}`);
}

for (const [file, origins] of Object.entries(EXPECTED)) {
  let html;
  try { html = await readFile(file, 'utf8'); }
  catch { fail(`${file} is missing`); continue; }
  const meta = /<meta http-equiv="Content-Security-Policy" content="([^"]+)">/.exec(html);
  if (!meta) { fail(`${file} has no CSP meta tag`); continue; }
  const csp = meta[1];
  if (!csp.includes("default-src 'self'")) fail(`${file}: default-src must be 'self'`);
  if (!csp.includes("object-src 'none'")) fail(`${file}: object-src must be 'none'`);
  if (!csp.includes("base-uri 'none'")) fail(`${file}: base-uri must be 'none'`);
  if (!csp.includes("form-action 'none'")) fail(`${file}: form-action must be 'none'`);
  if (csp.includes('unsafe-inline') || csp.includes('unsafe-eval')) fail(`${file}: unsafe directives are not allowed`);
  if (/(^|\s)\*(\s|;|$)/.test(csp)) fail(`${file}: wildcard source is not allowed`);
  const connect = /connect-src ([^;]+)/.exec(csp)?.[1] ?? '';
  for (const origin of origins) {
    if (!connect.includes(origin)) fail(`${file}: connect-src is missing ${origin}`);
  }
  const allowed = new Set(["'self'", ...origins]);
  for (const source of connect.split(/\s+/).filter(Boolean)) {
    if (!allowed.has(source)) fail(`${file}: unexpected connect-src source ${source}`);
  }
  if (origins.length === 0 && connect.trim() !== "'self'") fail(`${file}: connect-src should be 'self' only`);
  const scripts = [...html.matchAll(/<script\b([^>]*)>/g)];
  for (const [, attrs] of scripts) {
    if (!/\bsrc="/.test(attrs)) fail(`${file}: inline <script> is not allowed by the CSP`);
    if (/\bsrc="(?:https?:)?\/\//.test(attrs)) fail(`${file}: external script source is not allowed`);
  }
  console.log(`CSP OK: ${file} (${origins.length} catalogue origin${origins.length === 1 ? '' : 's'})`);
}
if (failed) process.exitCode = 1;
