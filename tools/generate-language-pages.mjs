import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {join, resolve} from 'node:path';
import {strings} from '../public/i18n.mjs';

const root = resolve(process.argv[2] || 'public');
const source = await readFile(join(root, 'index.html'), 'utf8');
const base = 'https://earthguard-one.vercel.app';

for (const lang of ['it', 'en', 'ar']) {
  let html = source;
  const dirAttr = lang === 'ar' ? ' dir="rtl"' : '';
  html = html.replace(/<html lang="[^"]*">/, `<html lang="${lang}"${dirAttr}>`);

  const title = strings[lang].brandTitle || 'EARTHGUARD';
  html = html.replace(/<title><\/title>/, `<title>${title}</title>`);

  const description = strings[lang].appSummary || '';
  html = html.replace(/<meta name="description" content="[^"]*">/, `<meta name="description" content="${description.replace(/"/g, '&quot;')}">`);

  const canonicalPath = lang === 'it' ? '/' : `/${lang}`;
  html = html.replace(/<\/title>/, `</title><link rel="canonical" href="${base}${canonicalPath}">`);

  // Translate initial text content for elements that use data-i.
  html = html.replace(/data-i="([^"]+)"([^>]*)>([^<]*)</g, (match, key, attrs, text) => {
    const translated = strings[lang][key];
    if (translated == null) return match;
    return `data-i="${key}"${attrs}>${translated}<`;
  });

  await writeFile(join(root, `${lang}.html`), html);
  console.log(`Generated ${lang}/index.html`);
}
