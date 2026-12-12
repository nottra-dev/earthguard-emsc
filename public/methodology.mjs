// Standalone methodology page. No network, no storage writes beyond the
// language preference, no catalogue request.
import {LANGS, isRTL, translate} from './i18n.mjs';
import {VERSION, RELEASE} from './version.mjs';

const get = key => { try { return localStorage.getItem('earthguard.1.' + key); } catch { return null; } };
const put = (key, value) => { try { localStorage.setItem('earthguard.1.' + key, value); } catch {} };
const text = {
  it: {
    kicker: 'Metodologia', title: 'Metodologia e limiti', lead: 'Come EARTHGUARD legge i cataloghi sismici, cosa non può sapere e perché non fonde le fonti. Questa pagina descrive il comportamento dell’app, non è un bollettino sismico.',
    back: 'Torna all’app', lang: 'Lingua', footer: 'Non è un servizio di allerta', skip: 'Vai alla metodologia', version: 'Versione',
    sections: [
      ['Cosa fa e cosa non fa', ['EARTHGUARD mostra gli epicentri e i campi dichiarati da cataloghi pubblici, con la loro provenienza e i loro limiti. Non prevede terremoti, non stima la probabilità di un evento, non calcola scuotimento, danni o sicurezza di un luogo e non sostituisce autorità, bollettini o allerte ufficiali.', 'Un’assenza nell’elenco non significa assenza di attività: la fonte può non aver ancora pubblicato un evento, oppure l’evento può cadere fuori dalla finestra o dal filtro scelto.']],
      ['Cataloghi e finestre', ['Le fonti sono tenute separate. Ogni scheda mostra il catalogo, il link ufficiale, l’ora di origine e l’ora di ricezione. Le finestre sono quelle dichiarate dalle fonti, non una copertura globale continua.', 'USGS: feed globale settimanale con completezza variabile per area e magnitudo. INGV: area italiana (35–48°N, 5–20°E), magnitudo minima 2, ultimi 7 giorni, massimo 200 record; il formato semplificato non dichiara stato di revisione né ora di pubblicazione. EMSC: 7 giorni, magnitudo minima 4, massimo 200 record, area europea e mediterranea; lo stato di revisione non è dichiarato e lastupdate è l’ultimo aggiornamento dichiarato.']],
      ['Nessuna fusione automatica', ['Due osservazioni vicine non vengono mai unite in un solo evento. Il confronto tra cataloghi è solo advisory: mostra un possibile candidato con le finestre usate (120 secondi, 150 km, differenza di magnitudo 1,0) e le differenze di tempo, distanza e magnitudo. Queste soglie sono provvisorie e non sono una validazione scientifica.', '“Stesso evento possibile” è un’ipotesi da verificare su bollettini o dati strumentali ufficiali. Una coppia di cataloghi non è una conferma indipendente.']],
      ['Incertezza e provenienza', ['Per ogni evento l’app distingue l’ora di origine (quando è avvenuto secondo la fonte) dall’ora di ricezione (quando il browser ha scaricato il dato) e mostra l’età della copia. Lo stato reviewed/preliminary è mostrato solo quando la fonte lo dichiara; altrimenti è indicato come non dichiarato.', 'Se la fonte raggiunge il limite di record, la lista è segnalata come incompleta. Se la copia salvata è più vecchia della soglia, lo stato diventa “feed in ritardo” e l’interfaccia non la presenta come fresca.']],
      ['Revisioni osservate', ['Quando una nuova copia dello stesso evento differisce dalla precedente, l’app registra le modifiche (magnitudo, profondità, coordinate, stato e altri campi) in una timeline. Le copie sono conservate solo su questo dispositivo, per un massimo di 240 eventi, 8 passaggi per evento e 10 giorni.', 'La timeline è un confronto tra copie locali, non lo storico ufficiale della fonte: non inventa versioni mancanti e non unisce eventi diversi.']],
      ['Luoghi salvati e privacy', ['I luoghi salvati restano in localStorage, senza account e senza sincronizzazione. Contengono nome, coordinate, raggio e soglia di magnitudo scelti dalla persona. Il filtro locale calcola solo la distanza epicentrale: non misura scuotimento o rischio.', '“Nuovi dall’ultima visita” confronta gli eventi ricevuti con l’ultima visita registrata. La visita avanza solo fino all’evento più recente già ricevuto, così un evento in ritardo non viene nascosto.']],
      ['Notifiche caute', ['Le notifiche sono opt-in e riguardano solo nuovi eventi sopra soglia nei luoghi salvati. Vengono raggruppate (al massimo tre eventi per lotto), sono silenziose e non usano un tono di allerta. Non sono un sistema di allerta pubblica e possono arrivare in ritardo o non arrivare.']],
      ['Offline e aggiornamenti', ['Il service worker conserva la shell statica e la serve offline. Una copia salvata è sempre etichettata come tale, con la sua età e il riferimento della finestra: l’app non mostra mai dati vecchi come freschi. Una cache danneggiata viene eliminata e ricostruita alla visita successiva.', 'Una nuova versione si installa accanto alla precedente e richiede una ricarica esplicita: nessun aggiornamento forza il ricaricamento durante la consultazione.']],
      ['Accessibilità e lingue', ['L’interfaccia punta a WCAG 2.2 AA: collegamenti di salto, regioni live, etichette esplicite, focus visibile, controlli con bersaglio di almeno 44 px (i collegamenti dentro il testo seguono il flusso della riga), rispetto di prefers-reduced-motion e layout che non richiede scorrimento orizzontale fino a 280 px di larghezza. Le lingue disponibili sono italiano, inglese e arabo con direzione RTL.', 'La verifica automatica non sostituisce un test con lettori di schermo reali e dispositivi reali.']],
      ['Licenze e attribuzione', ['USGS Earthquake Hazards Program: dati pubblici statunitensi. INGV/ISIDe: CC BY 4.0, citazione ISIDe Working Group (2007). EMSC-CSEM SeismicPortal: CC BY 4.0 con attribuzione. La cartografia di base è Natural Earth. EARTHGUARD non è affiliato a USGS, INGV o EMSC.', 'I dati sono mostrati come pubblicati: nessuna conversione tra scale di magnitudo e nessuna stima di intensità.']],
      ['Fuori perimetro', ['Non sono operativi: previsione, allerte push di emergenza, scuotimento, danni, frane, incendi, alluvioni, storico oltre il feed e ricerca globale multi-disastro. Un backend e ulteriori cataloghi sono possibili estensioni documentate, non funzioni attive in questa build.']],
    ],
  },
  en: {
    kicker: 'Methodology', title: 'Methodology and limits', lead: 'How EARTHGUARD reads seismic catalogues, what it cannot know and why it never merges sources. This page describes the app, not a seismic bulletin.',
    back: 'Back to the app', lang: 'Language', footer: 'Not an alert service', skip: 'Skip to the methodology', version: 'Version',
    sections: [
      ['What it does and does not do', ['EARTHGUARD shows epicentres and the fields declared by public catalogues, together with their provenance and limits. It does not predict earthquakes, estimate the probability of an event, compute shaking, damage or the safety of a place, or replace authorities, bulletins or official warnings.', 'An empty list does not mean there is no activity: the source may not have published an event yet, or the event may fall outside the chosen window or filter.']],
      ['Catalogues and windows', ['Sources stay separate. Every sheet shows the catalogue, the official link, the origin time and the received time. Windows are those declared by the sources, not continuous global coverage.', 'USGS: global weekly feed with completeness varying by place and magnitude. INGV: Italian area (35–48°N, 5–20°E), minimum magnitude 2, past 7 days, at most 200 records; the simplified format declares neither review state nor publication time. EMSC: 7 days, minimum magnitude 4, at most 200 records, European and Mediterranean area; review state is not declared and lastupdate is the declared last update.']],
      ['No automatic merge', ['Two nearby observations are never merged into one event. Catalogue comparison is advisory only: it shows a possible candidate with the windows used (120 seconds, 150 km, magnitude difference 1.0) and the time, distance and magnitude differences. These thresholds are provisional and are not a scientific validation.', '“Possible same event” is a hypothesis to verify against official bulletins or instrumental data. A catalogue pair is not independent confirmation.']],
      ['Uncertainty and provenance', ['For each event the app separates origin time (when it happened according to the source) from received time (when the browser downloaded the record) and shows the age of the copy. Reviewed/preliminary state is shown only when the source declares it; otherwise it is reported as undeclared.', 'If the source reaches its record limit, the list is marked incomplete. If the saved copy is older than the threshold, the status becomes “feed delayed” and the interface does not present it as fresh.']],
      ['Observed revisions', ['When a new copy of the same event differs from the previous one, the app records the changes (magnitude, depth, coordinates, status and other fields) in a timeline. Copies are kept only on this device, for at most 240 events, 8 steps per event and 10 days.', 'The timeline compares local copies, not the official source history: it does not invent missing versions and does not merge different events.']],
      ['Saved places and privacy', ['Saved places stay in localStorage, with no account and no sync. They hold the name, coordinates, radius and magnitude threshold chosen by the person. The local filter only computes epicentral distance: it does not measure shaking or risk.', '“New since last visit” compares received events with the recorded last visit. The visit only advances to the newest event already received, so a delayed event is not hidden.']],
      ['Cautious notifications', ['Notifications are opt-in and cover only new events above threshold in saved places. They are grouped (at most three events per batch), silent and use no alert tone. They are not a public alerting system and may arrive late or not at all.']],
      ['Offline and updates', ['The service worker keeps the static shell and serves it offline. A saved copy is always labelled as such, with its age and the window reference: the app never presents old data as fresh. A damaged cache is deleted and rebuilt on the next visit.', 'A new version installs alongside the previous one and requires an explicit reload: no update forces a reload while the visitor is reading.']],
      ['Accessibility and languages', ['The interface targets WCAG 2.2 AA: skip links, live regions, explicit labels, visible focus, controls with targets of at least 44 px (links inside running text follow the text flow), respect for prefers-reduced-motion and a layout that does not require horizontal scrolling down to 280 px wide. Languages are Italian, English and Arabic with RTL direction.', 'Automated checks do not replace testing with real screen readers and devices.']],
      ['Licences and attribution', ['USGS Earthquake Hazards Program: public US data. INGV/ISIDe: CC BY 4.0, cite ISIDe Working Group (2007). EMSC-CSEM SeismicPortal: CC BY 4.0 with attribution. Base cartography is Natural Earth. EARTHGUARD is not affiliated with USGS, INGV or EMSC.', 'Data are shown as published: no conversion between magnitude scales and no intensity estimate.']],
      ['Out of scope', ['Not operational: prediction, emergency push alerts, shaking, damage, landslides, wildfires, floods, history beyond the feed and global multi-hazard search. A backend and further catalogues are documented possible extensions, not active features in this build.']],
    ],
  },
  ar: {
    kicker: 'المنهجية', title: 'المنهجية والحدود', lead: 'كيف يقرأ EARTHGUARD الكتالوجات الزلزالية، وما لا يمكنه معرفته، ولماذا لا يدمج المصادر. هذه الصفحة تصف التطبيق وليست نشرة زلزالية.',
    back: 'العودة إلى التطبيق', lang: 'اللغة', footer: 'ليست خدمة إنذار', skip: 'الانتقال إلى المنهجية', version: 'الإصدار',
    sections: [
      ['ما يفعله وما لا يفعله', ['يعرض EARTHGUARD المراكز السطحية والحقول التي تعلنها الكتالوجات العامة مع مصدرها وحدودها. لا يتوقع الزلازل ولا يقدّر احتمال حدث ولا يحسب الاهتزاز أو الأضرار أو سلامة مكان، ولا يحل محل السلطات أو النشرات أو الإنذارات الرسمية.', 'قائمة فارغة لا تعني غياب النشاط: قد لا يكون المصدر قد نشر حدثاً بعد، أو قد يقع الحدث خارج النافذة أو المرشح المختار.']],
      ['الكتالوجات والنوافذ', ['تبقى المصادر منفصلة. تعرض كل بطاقة الكتالوج والرابط الرسمي ووقت الأصل ووقت الاستلام. النوافذ هي المعلنة من المصادر وليست تغطية عالمية مستمرة.', 'USGS: تغذية عالمية أسبوعية يتفاوت اكتمالها حسب المكان والقوة. INGV: المنطقة الإيطالية (35–48° شمالاً، 5–20° شرقاً)، أدنى قوة 2، آخر 7 أيام، 200 سجل كحد أقصى؛ التنسيق المبسط لا يذكر حالة المراجعة ولا وقت النشر. EMSC: 7 أيام، أدنى قوة 4، 200 سجل كحد أقصى، أوروبا والبحر المتوسط؛ حالة المراجعة غير مذكورة وlastupdate هو آخر تحديث معلن.']],
      ['لا دمج تلقائي', ['لا يُدمج رصدان متقاربان في حدث واحد. مقارنة الكتالوجات استشارية فقط: تعرض مرشحاً محتملاً مع النوافذ المستخدمة (120 ثانية، 150 كم، فرق قوة 1.0) وفروق الوقت والمسافة والقوة. هذه العتبات مؤقتة وليست تحققاً علمياً.', '«حدث واحد محتمل» فرضية يجب التحقق منها في النشرات الرسمية أو البيانات الآلية. زوج من الكتالوجات ليس تأكيداً مستقلاً.']],
      ['عدم اليقين والمصدر', ['يفصل التطبيق لكل حدث بين وقت الأصل (وفق المصدر) ووقت الاستلام (عند تنزيل المتصفح للسجل) ويعرض عمر النسخة. تُعرض حالة reviewed/preliminary فقط عندما يعلنها المصدر، وإلا تُذكر كغير معلنة.', 'إذا بلغ المصدر حد السجلات تُعلَّم القائمة كغير كاملة. وإذا كانت النسخة المحفوظة أقدم من العتبة تصبح الحالة «التغذية متأخرة» ولا تعرضها الواجهة كحديثة.']],
      ['المراجعات المرصودة', ['عندما تختلف نسخة جديدة من الحدث نفسه عن السابقة يسجل التطبيق التغييرات (القوة والعمق والإحداثيات والحالة وحقولاً أخرى) في خط زمني. تُحفظ النسخ على هذا الجهاز فقط، بحد أقصى 240 حدثاً و8 خطوات لكل حدث و10 أيام.', 'الخط الزمني مقارنة بين نسخ محلية وليس سجل المصدر الرسمي: لا يخترع نسخاً مفقودة ولا يدمج أحداثاً مختلفة.']],
      ['الأماكن المحفوظة والخصوصية', ['تبقى الأماكن المحفوظة في localStorage بلا حساب وبلا مزامنة. تحتوي الاسم والإحداثيات والنطاق وحد القوة الذي اختاره الشخص. المرشح المحلي يحسب المسافة إلى المركز السطحي فقط: لا يقيس الاهتزاز أو الخطر.', '«جديد منذ آخر زيارة» يقارن الأحداث المستلمة بآخر زيارة مسجلة. تتقدم الزيارة فقط إلى أحدث حدث مستلم، حتى لا يُخفى حدث متأخر.']],
      ['إشعارات حذرة', ['الإشعارات اختيارية وتخص فقط الأحداث الجديدة فوق الحد في الأماكن المحفوظة. تُجمَّع (ثلاثة أحداث كحد أقصى لكل دفعة) وتكون صامتة وبلا نبرة إنذار. ليست نظام إنذار عاماً وقد تصل متأخرة أو لا تصل.']],
      ['العمل دون اتصال والتحديثات', ['يحتفظ service worker بالواجهة الثابتة ويقدمها دون اتصال. النسخة المحفوظة تُوسم دائماً بذلك مع عمرها ومرجع النافذة: لا يعرض التطبيق بيانات قديمة كحديثة. التخزين التالف يُحذف ويُعاد بناؤه في الزيارة التالية.', 'تُثبَّت النسخة الجديدة بجانب السابقة وتتطلب إعادة تحميل صريحة: لا تحديث يفرض إعادة التحميل أثناء القراءة.']],
      ['إمكانية الوصول واللغات', ['تستهدف الواجهة WCAG 2.2 AA: روابط تخطٍّ ومناطق مباشرة وتسميات صريحة وتركيز ظاهر وعناصر تحكم بأهداف لا تقل عن 44 بكسل (تتبع الروابط داخل النص تدفق السطر) واحترام prefers-reduced-motion وتخطيطاً بلا تمرير أفقي حتى عرض 280 بكسل. اللغات: الإيطالية والإنجليزية والعربية باتجاه RTL.', 'الفحص الآلي لا يغني عن الاختبار بقارئات شاشة وأجهزة حقيقية.']],
      ['الرخص والإسناد', ['USGS Earthquake Hazards Program: بيانات أمريكية عامة. INGV/ISIDe: CC BY 4.0 مع ذكر ISIDe Working Group (2007). EMSC-CSEM SeismicPortal: CC BY 4.0 مع الإسناد. الخرائط الأساسية من Natural Earth. EARTHGUARD غير تابع لـ USGS أو INGV أو EMSC.', 'تُعرض البيانات كما نُشرت: بلا تحويل بين مقاييس القوة وبلا تقدير للشدة.']],
      ['خارج النطاق', ['غير متاح: التنبؤ وإنذارات الطوارئ والاهتزاز والأضرار والانهيارات والحرائق والفيضانات والسجل الأقدم من التغذية والبحث العالمي متعدد المخاطر. الخادم والكتالوجات الإضافية امتدادات موثقة محتملة وليست ميزات نشطة في هذا الإصدار.']],
    ],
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
  document.querySelectorAll('[data-i]').forEach(e => e.textContent = translate(lang, e.dataset.i));
  document.title = translate(lang, 'methodology_title_full');
  (document.querySelector('meta[name="description"]') || {}).setAttribute('content', translate(lang, 'methodology_description'));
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
}
$('language').addEventListener('change', event => {
  const next = event.target.value;
  lang = LANGS.includes(next) ? next : 'it';
  put('lang', lang);
  render();
});
try { document.documentElement.dataset.theme = get('theme') || 'system'; } catch {}
render();
