// Sources and licences page. Static text, no network, no catalogue request.
import {LANGS, isRTL} from './i18n.mjs';
import {VERSION, RELEASE} from './version.mjs';

const get = key => { try { return localStorage.getItem('earthguard.1.' + key); } catch { return null; } };
const put = (key, value) => { try { localStorage.setItem('earthguard.1.' + key, value); } catch {} };

const text = {
  it: {
    skip: 'Vai alle fonti', lang: 'Lingua', back: 'Torna all’app', footer: 'Non è un servizio di allerta',
    kicker: 'Fonti e licenze', title: 'Fonti e licenze',
    lead: 'Chi fornisce i dati, con quale licenza, con quale attribuzione e con quali limiti di richiesta. Condizioni lette il 12 dicembre 2026.',
    version: 'Versione',
    sections: [
      ['Codice e dati sono separati', ['Il codice di EARTHGUARD è open source con licenza MIT: puoi usarlo, modificarlo e ridistribuirlo citando Nottra.', 'I dati sismici e la cartografia non sono MIT. Restano dei rispettivi proprietari, con le licenze e le attribuzioni elencate qui sotto.']],
      ['USGS Earthquake Hazards Program', ['Dati prodotti dal USGS: pubblico dominio negli Stati Uniti. Nessun divieto di uso commerciale. Il USGS chiede una citazione come cortesia: “Credit: U.S. Geological Survey”.', 'Il nome e il logo USGS sono protetti come marchio. L’app non usa il logo e non dichiara affiliazione con il USGS. Il feed usato è quello globale settimanale in GeoJSON; il USGS non dichiara un tetto di richieste e l’app chiede una volta al minuto.']],
      ['INGV · ISIDe', ['Licenza CC BY 4.0: attribuzione obbligatoria, uso commerciale consentito. Citazione: ISIDe Working Group (2007), INGV, DOI 10.13127/ISIDE.', 'Il servizio FDSN dell’INGV applica un limite di richieste per indirizzo IP e risponde 429 con l’intestazione X-RateLimit-Reset. L’app legge Retry-After e aspetta almeno 60 secondi prima di chiedere di nuovo.']],
      ['EMSC-CSEM · SeismicPortal', ['Dati CC BY 4.0, uso commerciale consentito con attribuzione: “EMSC-CSEM SeismicPortal, https://www.seismicportal.eu”.', 'Il sito, i servizi e i database EMSC non sono coperti da CC BY 4.0: copiarli in blocco o rispecchiarli richiede un permesso scritto. L’app interroga un servizio con finestra di 7 giorni e 200 record e non replica il servizio.']],
      ['Natural Earth', ['Contorni delle terre alla scala 1:110m, pubblico dominio. Citazione consigliata: Natural Earth, naturalearthdata.com. Le forme servono solo a orientarsi: non sono confini amministrativi né aree di impatto.']],
      ['Dati personali e cookie', ['Nessun account, nessun server dell’app, nessun cookie e nessuna profilazione. Preferenze, luoghi salvati e copie degli eventi restano in localStorage su questo dispositivo.', 'Il pulsante “Usa posizione” chiede le coordinate al browser e le tiene sul dispositivo: non le invia a nessuno. Le richieste ai cataloghi partono dal browser verso USGS, INGV o EMSC.']],
      ['Nessuna garanzia, nessuna allerta', ['I dati sono mostrati come pubblicati dalla fonte, possono essere in ritardo, incompleti o revisionati. EARTHGUARD non garantisce l’accuratezza, non prevede terremoti e non sostituisce la Protezione Civile, i bollettini o le allerte ufficiali.']],
    ],
    links: 'Collegamenti', code: 'Codice MIT', notice: 'Avviso su dati e marchi',
  },
  en: {
    skip: 'Skip to the sources', lang: 'Language', back: 'Back to the app', footer: 'Not an alert service',
    kicker: 'Sources and licences', title: 'Sources and licences',
    lead: 'Who provides the data, with which licence, with which attribution and with which request limits. Terms read on 12 December 2026.',
    version: 'Version',
    sections: [
      ['Code and data are separate', ['The EARTHGUARD code is open source under the MIT licence: you can use it, change it and redistribute it with credit to Nottra.', 'Seismic data and base cartography are not MIT. They stay with their owners, under the licences and attributions listed below.']],
      ['USGS Earthquake Hazards Program', ['Data produced by the USGS are in the public domain in the United States. No ban on commercial use. The USGS asks for a credit as a courtesy: “Credit: U.S. Geological Survey”.', 'The USGS name and logo are protected as trademarks. The app uses neither the logo nor a claim of affiliation. The feed is the global weekly GeoJSON summary; the USGS declares no request cap and the app asks once a minute.']],
      ['INGV · ISIDe', ['CC BY 4.0 licence: attribution required, commercial use allowed. Citation: ISIDe Working Group (2007), INGV, DOI 10.13127/ISIDE.', 'The INGV FDSN service applies a per-IP request limit and answers 429 with an X-RateLimit-Reset header. The app reads Retry-After and waits at least 60 seconds before asking again.']],
      ['EMSC-CSEM · SeismicPortal', ['Data are CC BY 4.0, commercial use allowed with attribution: “EMSC-CSEM SeismicPortal, https://www.seismicportal.eu”.', 'The EMSC website, services and databases are not covered by CC BY 4.0: bulk copying or mirroring them needs written permission. The app queries a service with a 7-day window and 200 records and does not replicate it.']],
      ['Natural Earth', ['Land outlines at 1:110m scale, public domain. Suggested credit: Natural Earth, naturalearthdata.com. The shapes are orientation only: not administrative borders and not impact areas.']],
      ['Personal data and cookies', ['No account, no app server, no cookie and no profiling. Preferences, saved places and event copies stay in localStorage on this device.', 'The “Use location” button asks the browser for coordinates and keeps them on the device: it sends them nowhere. Catalogue requests go from the browser to USGS, INGV or EMSC.']],
      ['No warranty, no alert', ['Data are shown as published by the source and may be late, incomplete or revised. EARTHGUARD does not guarantee accuracy, does not predict earthquakes and does not replace civil protection, bulletins or official warnings.']],
    ],
    links: 'Links', code: 'MIT code', notice: 'Data and trademark notice',
  },
  ar: {
    skip: 'الانتقال إلى المصادر', lang: 'اللغة', back: 'العودة إلى التطبيق', footer: 'ليست خدمة إنذار',
    kicker: 'المصادر والرخص', title: 'المصادر والرخص',
    lead: 'من يوفّر البيانات، وبأي رخصة، وبأي إسناد، وبأي حدود للطلبات. قُرئت الشروط في 12 ديسمبر 2026.',
    version: 'الإصدار',
    sections: [
      ['الكود والبيانات منفصلان', ['كود EARTHGUARD مفتوح المصدر برخصة MIT: يمكنك استخدامه وتعديله وإعادة توزيعه مع ذكر Nottra.', 'البيانات الزلزالية والخرائط الأساسية ليست MIT. تبقى لأصحابها بالرخص والإسنادات المذكورة أدناه.']],
      ['USGS Earthquake Hazards Program', ['بيانات USGS في الملك العام داخل الولايات المتحدة. لا منع للاستخدام التجاري. ويطلب USGS ذكراً كمجاملة: «Credit: U.S. Geological Survey».', 'اسم USGS وشعاره محميان كعلامة تجارية. لا يستخدم التطبيق الشعار ولا يدّعي انتساباً إلى USGS. التغذية المستخدمة أسبوعية عالمية بصيغة GeoJSON؛ ويطلب التطبيق مرة كل دقيقة.']],
      ['INGV · ISIDe', ['رخصة CC BY 4.0: الإسناد إلزامي والاستخدام التجاري مسموح. الاقتباس: ISIDe Working Group (2007), INGV, DOI 10.13127/ISIDE.', 'تطبّق خدمة FDSN في INGV حداً للطلبات لكل عنوان IP وترد 429 مع ترويسة X-RateLimit-Reset. يقرأ التطبيق Retry-After وينتظر 60 ثانية على الأقل قبل الطلب التالي.']],
      ['EMSC-CSEM · SeismicPortal', ['البيانات برخصة CC BY 4.0 والاستخدام التجاري مسموح مع الإسناد: «EMSC-CSEM SeismicPortal, https://www.seismicportal.eu».', 'موقع EMSC وخدماته وقواعد بياناته ليست تحت CC BY 4.0: نسخها بالجملة أو نسخها المتطابق يحتاج إذناً كتابياً. يستعلم التطبيق خدمة بنافذة 7 أيام و200 سجل ولا ينسخ الخدمة.']],
      ['Natural Earth', ['حدود اليابسة بمقياس 1:110m، ملك عام. الإسناد المقترح: Natural Earth, naturalearthdata.com. الأشكال للاسترشاد فقط: ليست حدوداً إدارية ولا مناطق تأثير.']],
      ['البيانات الشخصية وملفات تعريف الارتباط', ['لا حساب ولا خادم للتطبيق ولا ملفات تعريف ارتباط ولا تتبع. تبقى التفضيلات والأماكن المحفوظة ونسخ الأحداث في localStorage على هذا الجهاز.', 'زر «استخدم الموقع» يطلب الإحداثيات من المتصفح ويحفظها على الجهاز ولا يرسلها إلى أي جهة. تخرج طلبات الكتالوج من المتصفح إلى USGS أو INGV أو EMSC.']],
      ['لا ضمان ولا إنذار', ['تُعرض البيانات كما نشرها المصدر وقد تكون متأخرة أو ناقصة أو مراجعة. لا يضمن EARTHGUARD الدقة ولا يتوقع الزلازل ولا يحل محل الحماية المدنية أو النشرات أو الإنذارات الرسمية.']],
    ],
    links: 'روابط', code: 'كود MIT', notice: 'تنبيه عن البيانات والعلامات',
  },
};

let lang = LANGS.includes(get('lang')) ? get('lang') : 'it';
const $ = id => document.getElementById(id);

function render() {
  const doc = text[lang] ?? text.it;
  document.documentElement.lang = lang;
  document.documentElement.dir = isRTL(lang) ? 'rtl' : 'ltr';
  $('kicker').textContent = doc.kicker;
  $('doc-title').textContent = doc.title;
  $('doc-lead').textContent = doc.lead;
  $('lang-label').textContent = doc.lang;
  $('back').textContent = doc.back;
  $('footer').textContent = doc.footer;
  $('skip').textContent = doc.skip;
  $('release').textContent = `${doc.version} ${VERSION} · ${RELEASE}`;
  $('language').value = lang;
  document.title = `EARTHGUARD · ${doc.title}`;
  (document.querySelector('meta[name="description"]') || {}).setAttribute?.('content', doc.lead);
  const host = $('doc');
  host.replaceChildren();
  for (const [heading, paragraphs] of doc.sections) {
    const section = document.createElement('section');
    const h2 = document.createElement('h2');
    h2.textContent = heading;
    section.append(h2);
    for (const paragraph of paragraphs) {
      const p = document.createElement('p');
      p.textContent = paragraph;
      section.append(p);
    }
    host.append(section);
  }
  const links = document.createElement('section');
  const linksTitle = document.createElement('h2');
  linksTitle.textContent = doc.links;
  links.append(linksTitle);
  const list = document.createElement('ul');
  for (const [label, href] of [
    ['USGS · GeoJSON feed', 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/geojson.php'],
    ['USGS · Copyrights and credits', 'https://www.usgs.gov/information-policies-and-instructions/copyrights-and-credits'],
    ['INGV · Legal notes', 'https://data.ingv.it/docs/legal-notes.html'],
    ['INGV · ISIDe', 'https://doi.org/10.13127/ISIDE'],
    ['CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/'],
    ['EMSC · Terms', 'https://www.seismicportal.eu/terms.html'],
    ['EMSC · FDSN event service', 'https://www.seismicportal.eu/fdsn-wsevent.html'],
    ['Natural Earth · Terms of use', 'https://www.naturalearthdata.com/about/terms-of-use/'],
    ['Protezione Civile', 'https://www.protezionecivile.gov.it/'],
    [doc.code, './LICENSE.txt'],
    [doc.notice, './NOTICE.txt'],
  ]) {
    const item = document.createElement('li');
    const anchor = document.createElement('a');
    anchor.href = href;
    anchor.textContent = label;
    if (/^https?:/.test(href)) anchor.rel = 'noreferrer';
    item.append(anchor);
    list.append(item);
  }
  links.append(list);
  host.append(links);
}

$('language').addEventListener('change', event => {
  const next = event.target.value;
  lang = LANGS.includes(next) ? next : 'it';
  put('lang', lang);
  render();
});
try { document.documentElement.dataset.theme = get('theme') || 'system'; } catch {}
render();
