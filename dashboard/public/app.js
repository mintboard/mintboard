import { t, t as tr, T, lingua, locale, loc, LINGUE } from './lingua.js';   // per primo: mette la lingua su ogni chiamata al server
import { accendiSuoni } from './suoni.js';
import { esc, md, parseCSV, toCSV, findTable, replaceTableRows, frontmatter, section, slugify, oggi, consiglioModo, celleAccese } from './lib.js';
import { viewCaselle } from './caselle.js';
import { cartellaCarte, viewEditorCarte, esempiStile, hovAzioni, hovStrette, rifaiCarteSegnate } from './carte.js';
import { viewEditorPlancia, nuovaPlancia } from './plance.js';
import { viewVetrina } from './vetrina.js';
import { dialogStampa3D } from './stampa3d.js';
import { valuta as valutaTV, avvisi as avvisiTV, formato as formatoTV } from './tavolo-vero.js';

// Immagini che mancano: prima la riserva (data-riserva), poi quello che dice data-err. Un ascoltatore solo: la pagina non ammette script scritti negli attributi
document.addEventListener('error', (ev) => {
  const i = ev.target, d = i?.dataset;
  if (i?.tagName !== 'IMG') return;
  if (d.riserva) { const via = d.riserva; delete d.riserva; i.src = via; return; }
  if (d.err === 'nascondi') i.style.visibility = 'hidden';
  else if (d.err === 'vuota') i.replaceWith(Object.assign(document.createElement(i.closest('button, a, p, span') ? 'span' : 'div'), { className: d.errClasse || 'dig-vuota', textContent: d.errTesto || '' }));
  else if (d.err) { if (d.err === 'padre') i.parentNode.classList.add('vuota'); i.remove(); }
}, true);
document.addEventListener('click', (ev) => { if (ev.target.closest?.('[data-ricarica]')) location.reload(); });

/* ---------- dati ---------- */
const enc = encodeURIComponent;
async function api(url, opt = {}) {
  const r = await fetch(url, opt);
  const d = await r.json().catch(() => ({}));
  if (r.status === 428 && d.codice && await confermaCodice(d.codice)) return api(url, opt);
  if (!r.ok) throw Object.assign(new Error(d.errore || t('x.app.errore_n', { n: r.status })), { stato: r.status });
  return d;
}
/** Il codice del gioco può toccare il PC: si mostrano le righe e, con l'ok, si riprova. Vale finché i file non cambiano. */
async function confermaCodice({ g, impronta, trovate }) {
  const ok = await scegli(t('codice.titolo'), `${esc(t('codice.testo', { g }))}<br><br>${trovate.slice(0, 12).map((x) => `<code>${esc(x)}</code>`).join('<br>')}${trovate.length > 12 ? `<br>+${trovate.length - 12}` : ''}`, [{ id: 'si', testo: t('codice.ok'), pericolo: true }]);
  if (ok) await api(`/api/digital/consenti?g=${enc(g)}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ impronta }) });
  return Boolean(ok);
}
const q = (g, p) => `g=${enc(g)}&p=${enc(p)}`;
const read = (g, p) => api(`/api/file?${q(g, p)}&facoltativo=1`).then((d) => d.text).catch(() => '');
const write = (g, p, text) => api(`/api/file?${q(g, p)}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text }) });
const ls = (g, p) => api(`/api/ls?${q(g, p)}`).catch(() => []);
const raw = (g, p) => `/raw?${q(g, p)}`;
// M17: nelle gallerie la miniatura (480 px, webp in cache sul server); l'originale resta per Ispeziona e le viste grandi
const mini = (u) => (u ? `${u}${u.includes('?') ? '&' : '?'}w=480` : u);
const upload = (g, dir, file) => file.size > 400 * 1048576 ? Promise.reject(new Error(t('x.app.file_troppo_grande'))) : api(`/api/upload?${q(g, dir)}&name=${enc(file.name)}`, { method: 'POST', body: file });
const readJSON = async (g, p, fallback) => { try { return JSON.parse(await read(g, p)); } catch { return fallback; } };
const createGame = (nome, template = '') => api('/api/giochi', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ nome, template }) }).then((d) => d.slug);

const IMG = /\.(png|jpe?g|webp|gif|svg)$/i;
const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
const STATI = ['idea', 'prototipo', 'playtest', 'rifinitura', 'pitch', 'firmato'];
const TIPI = ['competitivo', 'cooperativo', 'semi-cooperativo', 'solitario', 'a squadre', 'party'];
const nomeTipoGioco = (s) => ({ competitivo: t('x.app.tipo_competitivo'), cooperativo: t('x.app.tipo_cooperativo'), 'semi-cooperativo': t('x.app.tipo_semi'), solitario: t('x.app.tipo_solitario'), 'a squadre': t('x.app.tipo_squadre'), party: t('x.app.tipo_party') })[s] || s;
const NOTE_STATI = ['aperta', 'in lavoro', 'fatta', 'scartata'];
// Gli stessi piani della landing. Online prezzo e crediti arrivano dal database (/_mb/io), questi valgono solo se manca
const PIANI = [
  { id: 'free', nome: 'Open source', euro: 0, crediti: 0, punti: [t('piano.computer'), t('piano.tua_ai'), t('piano.senza_online')] },
  { id: 'pro', nome: 'Pro', euro: 20, crediti: 2000, punti: [t('piano.app_online'), t('piano.modelli'), t('piano.immagini'), t('piano.privati')] },
  { id: 'pro-plus', nome: 'Pro+', euro: 60, crediti: 6000, punti: [t('piano.tutto_pro'), t('piano.volte_pro', { n: 3 })] },
  { id: 'ultra', nome: 'Ultra', euro: 200, crediti: 20000, punti: [t('piano.tutto_pro'), t('piano.volte_pro', { n: 10 }), t('piano.anteprima'), t('piano.supporto')] },
];
/** Online: piano, crediti e listino veri dell'account, dalla porta. Si rileggono a ogni pagina, al massimo ogni 15 secondi. */
let contoLetto = 0;
async function aggiornaConto(subito) {
  if (!S.imp?.online || (!subito && Date.now() - contoLetto < 15_000)) return;
  contoLetto = Date.now();
  const c = await fetch('/_mb/io', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  if (!c || (S.conto?.saldo === c.saldo && S.conto?.piano === c.piano)) return;
  S.conto = c; renderSide(); renderTop();
  if ($('[data-piani]')) { $('[data-piani]').innerHTML = schedePiani(); $('[data-email]').textContent = c.email; }
}
const pianoMio = () => PIANI.find((p) => p.id === (S.conto?.piano || 'free')) || PIANI[0];
const schedePiani = () => PIANI.filter((p) => !S.imp?.online || p.id !== 'free').map((p) => {   // online il piano gratuito sul PC non serve: chi è qui ha già un piano
  const v = S.conto?.piani?.find((x) => x.id === p.id), mio = S.imp?.online ? S.conto && p === pianoMio() : p.id === 'free', cr = v ? v.crediti_mese : p.crediti;
  return `<div class="plan" aria-current="${Boolean(mio)}"><h3>${p.nome}</h3><div class="price">${numCr(v ? v.euro_mese : p.euro)} €<small> ${t('imp.al_mese')}</small></div>
    <div class="mono hint">${cr ? t('imp.crediti', { n: numCr(cr) }) : t('piano.gratis')}</div><ul>${p.punti.map((x) => `<li>${x}</li>`).join('')}</ul>
    ${mio ? `<span class="plan-mio">${t('imp.piano_attuale')}</span>` : S.imp?.online && S.conto && PIANI.indexOf(p) > PIANI.indexOf(pianoMio()) ? `<a class="btn small" href="/account#piani">${t('imp.passa_a', { nome: p.nome })}</a>` : ''}</div>`;
}).join('');
const S = { giochi: [], stato: null, personas: null, dirty: false, route: [] };

/* ---------- icone (SVG disegnate, tratto unico) ---------- */
const PATHS = {
  home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
  shelf: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.8c1.8.7 3 2.5 3.5 5.2"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>',
  layout: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M9 9v11"/>',
  fileUp: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M12 17v-6M9.5 13.5 12 11l2.5 2.5"/>',
  book: '<path d="M4 19V5a2 2 0 0 1 2-2h13v15H6a2 2 0 0 0 0 4h13"/><path d="M8 7h7"/>',
  flow: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/><path d="M6.5 10v4a2 2 0 0 0 2 2H14M17.5 14v-4a2 2 0 0 0-2-2H10"/>',
  cards: '<rect x="8" y="3" width="12" height="16" rx="2"/><path d="M5.5 6.2 4.4 7a2 2 0 0 0-.5 2.7l5.6 9.6a2 2 0 0 0 2.7.7l1.3-.8"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-5-5L5 21"/>',
  note: '<path d="M15 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10z"/><path d="M15 21v-4a2 2 0 0 1 2-2h4M7 8h10M7 12h6"/>',
  dice: '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8" cy="8" r="1" fill="currentColor"/><circle cx="16" cy="8" r="1" fill="currentColor"/><circle cx="12" cy="12" r="1" fill="currentColor"/><circle cx="8" cy="16" r="1" fill="currentColor"/><circle cx="16" cy="16" r="1" fill="currentColor"/>',
  speaker: '<path d="M3 10v4a1 1 0 0 0 1 1h3l6 4V5L7 9H4a1 1 0 0 0-1 1z"/><path d="M17 8.5a5 5 0 0 1 0 7M19.5 6a8.5 8.5 0 0 1 0 12"/>',
  history: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',   // M59.4: Lucide link
  'link-esterno': '<path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',   // M43.1: Lucide external-link
  lampadina: '<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5M9 18h6M10 22h4"/>',
  testo: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/>',
  upload: '<path d="M12 15V4M7.5 8.5 12 4l4.5 4.5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>',
  play: '<path d="M7 4.5v15l12-7.5z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  panel: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/>',
  tag: '<path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9z"/><circle cx="7.5" cy="7.5" r="1.3"/>',
  alert: '<path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17h.01"/>',
  alertc: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.5v.01"/>',
  arrowUp: '<path d="M12 19V5M5.5 11.5 12 5l6.5 6.5"/>',
  refresh: '<path d="M21 12a9 9 0 1 1-2.6-6.4L21 8"/><path d="M21 3v5h-5"/>',
  leaf: '<path d="M5 19c0-8 5-14 15-14 0 10-6 15-14 15"/><path d="M5 19 13 11"/>',
  bot: '<path d="M12 8V4H8"/><rect width="16" height="12" x="4" y="8" rx="2"/><path d="M2 14h2M20 14h2M15 13v2M9 13v2"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
  clip: '<path d="m20.5 11.5-8.4 8.4a5 5 0 0 1-7.1-7.1l8.4-8.4a3.3 3.3 0 0 1 4.7 4.7l-8.4 8.4a1.7 1.7 0 0 1-2.4-2.4l7.7-7.7"/>',
  cube: '<path d="M12 2.5 20.5 7v10L12 21.5 3.5 17V7z"/><path d="M3.5 7 12 11.5 20.5 7M12 11.5v10"/>',
  brush: '<path d="M18.4 2.6a2 2 0 0 1 2.9 2.9L11 15.8 8.2 13z"/><path d="M8.2 13c-2.5 0-4 1.7-4 4 0 1.4-.7 2.5-2 3 4.5 1.3 8.8-.3 8.8-4.2z"/>',
  trash: '<path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13M10 11v6M14 11v6"/>',
  userPlus: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5M19 8v6M16 11h6"/>',
};
/** M42.1: schermo intero come nei video: quattro L staccate, tratto squadrato; dentro = L verso il centro (Esci). */
const ICONA_FS = (dentro) => `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="square" stroke-linejoin="miter" aria-hidden="true"><path d="${dentro ? 'M9 4v5H4 M15 4v5h5 M20 15h-5v5 M4 15h5v5' : 'M4 9V4h5 M15 4h5v5 M20 15v5h-5 M9 20H4v-5'}"/></svg>`;
const schermoIntero = () => {
  if (document.fullscreenElement) return document.exitFullscreen();
  const f = $('.lov-schermo iframe');
  if (!f) return;
  (f.requestFullscreen?.() || Promise.reject()).then(() => f.focus(), () => toast(t('x.app.no_schermo_intero'), true));
};
document.addEventListener('fullscreenchange', () => {
  const b = $('[data-schermo-intero]'), on = !!document.fullscreenElement, et = on ? t('x.app.esci_schermo') : t('x.app.schermo_f');
  if (b) { b.innerHTML = ICONA_FS(on); b.title = et; b.setAttribute('aria-label', et); }
});
document.addEventListener('keydown', (e) => {
  if ((e.key === 'f' || e.key === 'F') && !e.ctrlKey && !e.metaKey && !e.altKey && !e.target.closest?.('input, textarea, select, [contenteditable]') && $('.lov-schermo iframe')) { e.preventDefault(); schermoIntero(); }   // M59.9: F resta, senza il suo bottone
});
const icon = (n) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${PATHS[n]}</svg>`;
// M65.4: il Dado-menta; le due varianti si alternano col tema (CSS .tema-chiaro / .tema-scuro)
const mark = () => '<span class="brand-mark" aria-hidden="true"><img class="tema-chiaro" src="marchio/simbolo-chiaro.svg" alt=""><img class="tema-scuro" src="marchio/simbolo-scuro.svg" alt=""></span>';

const SEZIONI = [
  ['chat', t('nav.chat'), 'chat'], ['import', t('x.app.sez_import'), 'upload'], ['panoramica', t('x.app.sez_panoramica'), 'layout'], ['fonti', t('x.app.sez_fonti'), 'fileUp'], ['regolamento', t('x.app.sez_regolamento'), 'book'],
  ['meccaniche', t('x.app.sez_meccaniche'), 'flow'], ['caselle', t('x.app.sez_caselle'), 'layout'], ['materiali', t('x.app.sez_materiali'), 'cards'], ['asset', t('x.app.sez_asset'), 'image'],
  ['note', t('x.app.sez_note'), 'note'], ['playtest', t('x.app.sez_playtest'), 'dice'], ['digital', t('x.app.sez_digital'), 'play'], ['strategia', t('x.app.sez_strategia'), 'lampadina'], ['pitch', t('x.app.sez_pitch'), 'speaker'], ['memoria', t('x.app.sez_memoria'), 'history'],
];
// file scritto dal co-designer → scheda che lo mostra
const SCHEDA = [[/^gioco\.json$/, 'panoramica'], [/^regolamento/, 'regolamento'], [/^meccaniche/, 'meccaniche'], [/^materiali\//, 'materiali'],
  [/^asset\//, 'asset'], [/^digital\//, 'digital'], [/^caselle-bozza/, 'caselle'], [/^note/, 'note'], [/^playtest\//, 'playtest'], [/^pitch\//, 'pitch'], [/^memoria/, 'memoria']];
const schedaDi = (f) => SCHEDA.find(([re]) => re.test(f))?.[1];
// un gioco di sole carte non ha la scheda Caselle (richiesta 19): lo dice il co-designer (tabellone: "nessuno") o le meccaniche
const soloCarte = (g) => g?.tabellone === 'nessuno' || (g?.tabellone !== 'si' && consiglioModo([...(g?.meccaniche || []), ...(g?.meccaniche_di_partenza || [])]).modo === 'nessuno');

/* ---------- utilità di interfaccia ---------- */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
let toastTimer;
let controlloVersione = false;
function toast(msg, err = false, azione = null) {
  const t = $('#toast'); t.textContent = msg; t.className = `toast show${err ? ' err' : ''}`;
  // un'azione accanto al messaggio ("Apri"): il toast resta di più
  // più azioni: «Carta creata · Apri · Annulla» (azione.altre)
  if (azione?.fn) for (const a of [azione, ...(azione.altre || [])]) { const bt = Object.assign(document.createElement('button'), { className: 'toast-az', textContent: a.testo }); bt.addEventListener('click', () => { t.className = 'toast'; a.fn(); }, { once: true }); t.append(' ', bt); }
  else if (azione?.href) t.insertAdjacentHTML('beforeend', ` <a href="${esc(azione.href)}">${esc(azione.testo)}</a>`);
  clearTimeout(toastTimer); toastTimer = setTimeout(() => (t.className = 'toast'), azione?.durata || (azione ? 6000 : 2600));
  // con un'azione il toast si ferma finché il mouse ci sta sopra
  t.onmouseenter = azione ? () => clearTimeout(toastTimer) : null;
  t.onmouseleave = azione ? () => { clearTimeout(toastTimer); toastTimer = setTimeout(() => (t.className = 'toast'), 2000); } : null;
}
// M58.5 (richiesta 31 §6): la card del risultato dell'AI editor nella chat della Digital; Annulla e Mostra le carte riaprono le Carte
const correttoAI = (m, storico) => m.ruolo === 'designer' && m.turno && storico.some((x) => x.ruolo === 'stato' && x.turno === m.turno && x.esito === 'corretta');
const cardAI = (m, slug, storico) => {
  const e = storico.filter((x) => x.turno && x.turno === m.turno).at(-1)?.esito, st = e === 'annullate' ? 'Annullata' : e === 'corretta' ? 'Corretta' : e === 'proposta' ? 'Proposta' : e === 'scartata' ? 'Non approvata' : 'Applicata', vai = (fai, t) => `<a href="#/crea/2d/carte/${enc(slug)}" data-ai-vai="${fai}" data-g="${esc(slug)}" data-turno="${esc(m.turno || '')}">${t}</a>`;
  return `<div class="chat-ai-card"><ul>${m.riassunto.map((r) => `<li>${esc(r)}</li>`).join('')}</ul>${st === 'Applicata' && m.turno ? vai('annulla', tr('x.app.annulla_azione')) : ''}<span class="mono hint">${{ Annullata: tr('x.app.ai_annullata'), Corretta: tr('x.app.ai_corretta'), Proposta: tr('x.app.ai_proposta'), 'Non approvata': tr('x.app.ai_non_approvata'), Applicata: tr('x.app.ai_applicata') }[st]}</span></div>`;
};
document.addEventListener('click', (ev) => { const a = ev.target.closest('[data-ai-vai]'); if (a) sessionStorage.setItem('reiner.carte.ai-vai', JSON.stringify({ g: a.dataset.g, turno: a.dataset.turno, fai: a.dataset.aiVai })); });
const head = (title, desc, actions = '') => `<div class="head"><div><h1>${esc(title)}</h1>${desc ? `<p>${desc}</p>` : ''}</div>${actions ? `<div class="row">${actions}</div>` : ''}</div>`;
const nomeGioco = (g) => g.nome || g.slug;
const range = (g) => esc(g.giocatori ? (g.giocatori.min === g.giocatori.max ? `${g.giocatori.min}` : `${g.giocatori.min}–${g.giocatori.max}`) : '?');
const statoTag = (s) => `<span class="tag stato s-${esc(s || 'idea')}">${esc(T[`stato.${s || 'idea'}`] ? t(`stato.${s || 'idea'}`) : s)}</span>`;
/* M51.9: sezioni richiudibili (Componenti, cartelle di un progetto in Asset 2D); stato per chiave nelle preferenze locali */
/** M51.4: quali asset del gioco vanno nelle cartelle Plance e Risorse (per nome). */
const DI_CARTELLA = { plance: (a) => /planc/i.test(a.nome), risorse: (a) => /risors|segnalin|icona|token|gettone/i.test(a.nome) };
const chiuseDi = (k) => new Set(JSON.parse(localStorage.getItem(`reiner.sezioni.${k}`) || '[]'));
const sezRichiudibile = (chiuse, id, titolo, n, html) => `<section class="comp-sez${chiuse.has(id) ? ' chiusa' : ''}" id="sez-${id}"><h2 class="sez-titolo"><button type="button" class="sez-apri" data-apri="${id}" aria-expanded="${!chiuse.has(id)}" aria-controls="corpo-${id}"><svg class="sez-freccia" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6l4 4 4-4"/></svg><span>${esc(titolo)}</span>${n == null ? '' : `<span class="sez-n">· ${n}</span>`}</button></h2><div class="sez-corpo" id="corpo-${id}">${html}</div></section>`;
const linkTutte = () => `<p class="sez-tutte"><button type="button" class="link" data-tutte="0">${tr('sez.chiudi_tutto')}</button> / <button type="button" class="link" data-tutte="1">${tr('sez.apri_tutto')}</button></p>`;
/** Collega frecce e "Chiudi/Apri tutto"; restituisce apri(id, aperta). */
const collegaRichiudibili = (page, k) => {
  const chiuse = chiuseDi(k);
  const apri = (id, aperta) => {
    const sz = $(`#sez-${id}`, page);
    if (!sz) return;
    sz.classList.toggle('chiusa', !aperta); $('[data-apri]', sz).setAttribute('aria-expanded', String(aperta));
    if (aperta) chiuse.delete(id); else chiuse.add(id);
    localStorage.setItem(`reiner.sezioni.${k}`, JSON.stringify([...chiuse]));
  };
  $$('[data-apri]', page).forEach((b) => b.addEventListener('click', () => apri(b.dataset.apri, b.getAttribute('aria-expanded') !== 'true')));
  $$('[data-tutte]', page).forEach((b) => b.addEventListener('click', () => $$('[data-apri]', page).forEach((x) => apri(x.dataset.apri, b.dataset.tutte === '1'))));
  return apri;
};
const initial = (g) => `<span class="initial">${esc(nomeGioco(g)[0]?.toUpperCase() || '?')}</span>`;
// righe di contenuto vero, senza titoli, commenti, citazioni, intestazioni e righe vuote del template
function filled(text) {
  const lines = text.replace(/<!--[\s\S]*?-->/g, '').split('\n').map((l) => l.trim());
  const tableRowFilled = (l) => l.replace(/^\||\|$/g, '').split('|').filter((c) => c.trim()).length >= 2;
  return lines.filter((l, i) => l && !/^(#|>|-$|\|[\s|:-]+\|$)/.test(l) && !/^\|[\s|:-]+\|$/.test(lines[i + 1] || '') && (!l.startsWith('|') || tableRowFilled(l))).length;
}
function dropzone(el, onFiles) {
  el.addEventListener('dragover', (e) => { e.preventDefault(); el.classList.add('over'); });
  el.addEventListener('dragleave', () => el.classList.remove('over'));
  el.addEventListener('drop', (e) => { e.preventDefault(); el.classList.remove('over'); onFiles([...e.dataTransfer.files]); });
  $('input[type=file]', el)?.addEventListener('change', (e) => onFiles([...e.target.files]));
}
async function uploadAll(g, dir, files) {
  let n = 0;
  let mockup = null;
  for (const f of files) {
    if (dir === 'fonti' && /\.pdf$/i.test(f.name)) toast(tr('x.app.leggo_file', { nome: f.name }), false, { durata: 10 * 60 * 1000 });
    try { const d = await upload(g, dir, f); n++; if (d.carte) mockup = d; } catch (e) { toast(`${f.name}: ${e.message}`, true); }
  }
  // M26: un mockup di carte caricato nelle fonti: il confronto con le carte del gioco parte dalla chat con un clic
  if (mockup) toast(`${mockup.name}: ${mockup.nota}`, false, { testo: t('x.app.confronta_in_chat'), durata: 30000, fn: () => askAI(g, `${t('x.app.mockup_msg')}\n\n${t('x.app.allegati_leggili', { file: `fonti/${mockup.testo} (${mockup.nota})` })}`) });
  else if (n) toast(n === 1 ? t('x.app.file_caricato') : t('x.app.file_caricati', { n }));
}
const dropHTML = (accept, label) => `<div class="drop">${icon('upload')}<div>${t('x.app.trascina_qui', { cosa: label })} <label>${t('x.app.sfoglia')}<input type="file" multiple hidden ${accept ? `accept="${accept}"` : ''}></label></div></div>`;

// Composer: la pillola del prompt. Invio manda, Maiusc+Invio va a capo.
function composerHTML(placeholder, label = t('comp.label')) {
  return `<form class="composer" data-composer><label class="sr" for="prompt">${label}</label>
    <div class="allegati" data-allegati hidden></div>
    <label class="clip" title="${t('comp.allega.info')}">${icon('clip')}<span class="sr">${t('comp.allega')}</span><input type="file" multiple hidden data-file accept="image/*,.pdf,.txt,.md,.csv,.docx,.xlsx,.pptx,.odt,.json"></label>
    <textarea id="prompt" rows="1" placeholder="${esc(placeholder)}"></textarea>
    ${Speech ? `<button type="button" class="mic" data-mic aria-label="${t('comp.mic')}" aria-pressed="false">${icon('mic')}</button>` : ''}
    <button type="button" class="stop" data-stop hidden aria-label="${t('comp.stop')}" title="${t('comp.stop.info')}">${icon('x')}</button>
    <span class="mod-ai" data-modelli-ai hidden></span>
    <button class="send" aria-label="${t('comp.invia')}" disabled>${icon('arrowUp')}</button></form>`;
}
// Online (pagina servita dalla porta): il modello AI e il ragionamento si scelgono dal campo della chat, come in Perplexity.
// Sul PC /_mb/modelli non esiste: il menu resta nascosto.
let modelliAI = null;
const caricaModelliAI = () => (modelliAI ||= fetch('/_mb/modelli', { cache: 'no-store' }).then((r) => (r.ok && /json/.test(r.headers.get('content-type') || '') ? r.json() : null)).catch(() => null));
const ICONE_AI = { anthropic: 'claude-color', openai: 'openai', google: 'gemini-color', deepseek: 'deepseek-color', xai: 'grok' };
const PRODUTTORI_AI = { anthropic: 'Claude', openai: 'OpenAI', google: 'Gemini', deepseek: 'DeepSeek', xai: 'Grok' };
const COSTO_AI = { economico: [t('x.app.costo_meno'), 'meno'], standard: [t('x.app.costo_medio'), 'medio'], top: [t('x.app.costo_piu'), 'piu'] };
const icoAI = (p) => `<span class="ico-ai" style="--ico:url(/_mb/icona-${ICONE_AI[p] || 'openai'}.svg)" aria-hidden="true"></span>`;
/** «−17 crediti · restano 1.983» (null se la risposta non ha i crediti della porta). */
const numCr = (n) => new Intl.NumberFormat(locale(), { useGrouping: 'always' }).format(Math.round(n || 0));   // «1.983» anche sotto 10.000
/** Quello che il totale del turno comprende oltre alla risposta: traduzione, riassunto della chat, modello di partenza, domande sulle strategie. */
const compresi = (u) => { const l = [...(u.inglese ? [{ nome: 'inglese', ...u.inglese }] : []), ...(u.altri || [])].filter((x) => x.crediti > 0).map((x) => tr(`di.${x.nome}_cr`, { n: numCr(x.crediti) })); return l.length ? ` (${l.join(', ')})` : ''; };
const creditiTesto = (u) => (u?.crediti > 0 ? `${tr('x.app.crediti_meno', { n: numCr(u.crediti) })}${compresi(u)}${u.saldo != null ? ` · ${tr('x.app.restano', { n: numCr(u.saldo) })}` : ''}` : null);
/** Il totale della conversazione: in crediti online, in token e USD sul PC. */
const totaleConv = (usi) => (!usi.length ? '' : usi.some((u) => u.crediti != null) ? tr('x.app.conv_crediti', { n: numCr(usi.reduce((s, u) => s + (u.crediti || 0), 0)) }) : tr('x.app.conv_token', { letti: num(usi.reduce((s, u) => s + contesto(u), 0)), scritti: num(usi.reduce((s, u) => s + u.output, 0)), usd: usd(usi.reduce((s, u) => s + u.costo_usd, 0)) }));
async function menuModelli(form) {
  const box = $('[data-modelli-ai]', form);
  const d = box && await caricaModelliAI();
  if (!d?.modelli?.length) return;
  const auto = d.modelli.find((m) => m.id === d.predefinito);
  const attuale = () => d.modelli.find((m) => m.id === d.scelto) || { nome: t('x.app.automatico'), provider: auto?.provider || 'anthropic' };
  const salva = (corpo) => fetch('/_mb/modello', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) })
    .then(async (r) => { if (!r.ok) throw new Error((await r.json().catch(() => ({}))).errore || t('x.app.errore_n', { n: r.status })); });
  const voce = (id, nome, p, costo, m) => `<button type="button" role="menuitemradio" class="mod-voce" data-mod-id="${esc(id)}" aria-checked="${(d.scelto || '') === id}"${m && !m.sbloccato ? ` disabled title="${tr('x.app.dal_piano', { piano: esc(m.piano) })}"` : ''}>${icoAI(p)}<span class="mod-nome">${esc(nome)}</span>${costo ? `<span class="mod-costo ${costo[1]}">${costo[0]}</span>` : ''}${m && !m.sbloccato ? `<span class="mod-lucchetto">🔒 ${esc(m.piano)}</span>` : ''}</button>`;
  const disegna = () => {
    const a = attuale();
    box.innerHTML = `<button type="button" class="mod-scelta" aria-haspopup="menu" aria-expanded="false" title="${t('x.app.modello_ragionamento')}">${icoAI(a.provider)}<span>${esc(a.nome)}</span><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button>
      <div class="mod-menu" role="menu" hidden>
        ${voce('', auto ? t('x.app.automatico_nome', { nome: auto.nome }) : t('x.app.automatico'), auto?.provider || 'anthropic', COSTO_AI.standard)}
        ${[...new Set(d.modelli.map((m) => m.provider))].map((p) => `<div class="mod-gruppo">${esc(PRODUTTORI_AI[p] || p)}</div>${d.modelli.filter((m) => m.provider === p).map((m) => voce(m.id, m.nome, p, COSTO_AI[m.livello], m)).join('')}`).join('')}
        <div class="mod-gruppo">${t('x.app.ragionamento')}</div>
        <div class="mod-sforzo" role="radiogroup" aria-label="${t('x.app.ragionamento')}">${['basso', 'medio', 'alto'].map((s) => `<button type="button" role="radio" data-mod-sforzo="${s}" aria-checked="${d.sforzo === s}">${{ basso: t('x.app.basso'), medio: t('x.app.medio'), alto: t('x.app.alto') }[s]}</button>`).join('')}</div>
      </div>`;
    const btn = $('.mod-scelta', box), menu = $('.mod-menu', box);
    btn.addEventListener('click', () => apri(menu.hidden));
    $$('[data-mod-id]', menu).forEach((b) => b.addEventListener('click', () => {
      const prima = d.scelto;
      d.scelto = b.dataset.modId || null; disegna();
      salva({ id: d.scelto }).catch((e) => { d.scelto = prima; disegna(); toast(e.message, true); });
    }));
    $$('[data-mod-sforzo]', menu).forEach((b) => b.addEventListener('click', () => {
      const prima = d.sforzo;
      d.sforzo = b.dataset.modSforzo; $$('[data-mod-sforzo]', menu).forEach((x) => x.setAttribute('aria-checked', String(x === b)));
      salva({ sforzo: d.sforzo }).catch((e) => { d.sforzo = prima; disegna(); toast(e.message, true); });
    }));
  };
  const apri = (si) => { const menu = $('.mod-menu', box); if (!menu) return; menu.hidden = !si; $('.mod-scelta', box).setAttribute('aria-expanded', String(si));
    // si apre dove c'è più posto e non esce mai dallo schermo (72 = barra in alto)
    const r = box.getBoundingClientRect(), su = r.top - 72, giu = innerHeight - r.bottom - 16;
    menu.classList.toggle('giu', giu > su); menu.style.maxHeight = `${Math.min(innerHeight * .6, Math.max(su, giu) - 8)}px`; };
  box.addEventListener('keydown', (e) => { if (e.key === 'Escape') { apri(false); $('.mod-scelta', box).focus(); } });
  document.addEventListener('click', (e) => { if (box.isConnected && !box.contains(e.target)) apri(false); });
  disegna();
  box.hidden = false;
}
function wireComposer(root, onSend, onStop) {
  const form = $('[data-composer]', root), ta = $('textarea', form), btn = $('.send', form), stop = $('[data-stop]', form);
  menuModelli(form);
  // M27: mentre il co-designer risponde si può scrivere e inviare (va in coda); Ferma annulla il turno
  const fit = () => { ta.style.height = 'auto'; ta.style.height = `${Math.min(ta.scrollHeight, 220)}px`; btn.disabled = !ta.value.trim() && !files.length; btn.setAttribute('aria-label', t(form.dataset.busy === '1' ? 'comp.coda' : 'comp.invia')); };
  stop?.addEventListener('click', () => onStop?.());
  ta.addEventListener('input', fit);
  ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); } });
  // Dettatura: riconoscimento vocale del browser (Chrome/Edge, l'audio passa dal servizio del browser), il testo si aggiunge al campo.
  const mic = $('[data-mic]', form);
  let rec = null;
  const stopMic = () => { rec?.stop(); };
  mic?.addEventListener('click', () => {
    if (rec) return stopMic();
    rec = new Speech(); rec.lang = locale(); rec.continuous = true; rec.interimResults = true;
    const base = ta.value ? `${ta.value.replace(/\s*$/, '')} ` : '';
    let finale = '';
    rec.onresult = (e) => {
      let parziale = '';
      for (let i = e.resultIndex; i < e.results.length; i++) (e.results[i].isFinal ? (finale += e.results[i][0].transcript) : (parziale += e.results[i][0].transcript));
      ta.value = base + finale + parziale; fit();
    };
    rec.onerror = (e) => toast(e.error === 'not-allowed' ? t('x.app.mic_bloccato') : t('x.app.dettatura_interrotta', { errore: e.error }), true);
    rec.onend = () => { rec = null; mic.setAttribute('aria-pressed', 'false'); ta.focus(); };
    rec.start(); mic.setAttribute('aria-pressed', 'true');
  });
  // Allegati: documenti e immagini di riferimento, scelti con la graffetta o trascinati sul campo.
  let files = [];
  const box = $('[data-allegati]', form);
  const paintFiles = () => {
    box.hidden = !files.length;
    box.innerHTML = files.map((f, i) => `<span class="allegato">${icon(IMG.test(f.name) ? 'image' : 'fileUp')}${esc(f.name)}<button type="button" data-via="${i}" aria-label="${tr('x.app.togli_nome', { nome: esc(f.name) })}">${icon('x')}</button></span>`).join('');
    $$('[data-via]', box).forEach((b) => b.addEventListener('click', () => { files.splice(Number(b.dataset.via), 1); paintFiles(); }));
    fit();
  };
  const aggiungi = (lista) => { files = [...files, ...lista].slice(0, 10); paintFiles(); };
  $('[data-file]', form).addEventListener('change', (e) => { aggiungi([...e.target.files]); e.target.value = ''; });
  form.addEventListener('dragover', (e) => { e.preventDefault(); form.classList.add('over'); });
  form.addEventListener('dragleave', () => form.classList.remove('over'));
  form.addEventListener('drop', (e) => { e.preventDefault(); form.classList.remove('over'); aggiungi([...e.dataTransfer.files]); });

  // Comandi /mechanics e /template: un menu con ricerca (frecce, Invio, Esc) che mette nel testo un gettone ⟨Nome⟩.
  // All'invio il gettone porta l'id (⟨Nome|meccanica:id⟩): il co-designer legge la scheda giusta.
  const gettoni = {};   // nome mostrato → "meccanica:id" o "template:id"
  const menu = document.createElement('div');
  menu.className = 'cmd-menu'; menu.hidden = true; menu.setAttribute('role', 'listbox');
  form.append(menu);
  let voci = [], scelta = 0, comando = null, giro = 0;
  const elenchi = {};
  const fonti = {
    mechanics: async () => (S.templates = S.templates || loc(await api('/api/template').catch(() => []))).map((t) => ({ tipo: 'meccanica', id: t.id, nome: t.nome, sotto: `${t.nome_bgg} · ${t.famiglia}` })),
    template: async () => (loc(await fetch('/template-giochi/catalogo.json').then((r) => r.json()).catch(() => ({}))).template || []).map((t) => ({ tipo: 'template', id: t.id, nome: t.nome, sotto: `${t.formato} · ${t.genere}` })),
  };
  const chiudi = () => { menu.hidden = true; comando = null; };
  const disegna = () => {
    menu.innerHTML = voci.length ? voci.map((v, i) => `<div class="cmd-voce" role="option" aria-selected="${i === scelta}" data-i="${i}"><b>${esc(v.nome)}</b><span class="mono">${esc(v.sotto)}</span></div>`).join('') : `<div class="cmd-vuoto">${tr('x.app.nessun_risultato')}</div>`;
    $$('.cmd-voce', menu).forEach((el) => el.addEventListener('mousedown', (e) => { e.preventDefault(); scegli(Number(el.dataset.i)); }));
    menu.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
  };
  const scegli = (i) => {
    const v = voci[i];
    if (!v || !comando) return;
    gettoni[v.nome] = `${v.tipo}:${v.id}`;
    const prima = ta.value.slice(0, comando.inizio), dopo = ta.value.slice(ta.selectionStart);
    ta.value = `${prima}⟨${v.nome}⟩ ${dopo.replace(/^\s+/, '')}`;
    const pos = prima.length + v.nome.length + 3;
    ta.setSelectionRange(pos, pos); chiudi(); fit(); ta.focus();
  };
  ta.addEventListener('input', async () => {
    const m = ta.value.slice(0, ta.selectionStart).match(/(^|\s)\/(mechanics|meccaniche|template)(?:\s([^\n⟨]*))?$/);
    if (!m) return chiudi();
    const tipo = m[2] === 'template' ? 'template' : 'mechanics';
    comando = { inizio: ta.selectionStart - m[0].length + m[1].length };
    const q = (m[3] || '').trim().toLowerCase();
    const mio = ++giro;   // si scrive più in fretta di quanto arrivino gli elenchi: vale solo l'ultima ricerca
    elenchi[tipo] = elenchi[tipo] || await fonti[tipo]();
    if (mio !== giro) return;
    voci = elenchi[tipo].filter((v) => !q || `${v.nome} ${v.sotto} ${v.id}`.toLowerCase().includes(q)).slice(0, 40);
    scelta = 0; menu.hidden = false; disegna();
  });
  ta.addEventListener('keydown', (e) => {
    if (menu.hidden) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); e.stopImmediatePropagation(); scelta = (scelta + (e.key === 'ArrowDown' ? 1 : -1) + voci.length) % Math.max(1, voci.length); disegna(); }
    else if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); e.stopImmediatePropagation(); scegli(scelta); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); chiudi(); }
  }, true);
  ta.addEventListener('blur', () => setTimeout(chiudi, 150));
  form.addEventListener('submit', (e) => {
    e.preventDefault(); stopMic();
    const t = ta.value.trim().replace(/⟨([^⟩|]+)⟩/g, (x, nome) => (gettoni[nome] ? `⟨${nome}|${gettoni[nome]}⟩` : x));
    if (!t && !files.length) return;
    const inviati = files; files = []; paintFiles();
    ta.value = ''; fit(); onSend(t || tr('x.app.allego_file'), inviati);
  });
  return { set: (t) => { ta.value = t; fit(); ta.focus(); ta.setSelectionRange(t.length, t.length); }, busy: (b) => { form.dataset.busy = b ? '1' : ''; if (stop) stop.hidden = !b || !onStop; fit(); }, focus: () => ta.focus(),
    // il testo di un messaggio annullato torna nel campo, davanti a quello che si stava scrivendo
    rimetti: (t) => { ta.value = [t, ta.value.trim()].filter(Boolean).join('\n\n'); fit(); ta.focus(); } };
}

/** Carica gli allegati nel gioco (immagini in asset/riferimenti, documenti in fonti) e aggiunge al messaggio i percorsi da leggere. */
async function conAllegati(slug, testo, files = [], modo = '') {
  // M23: un link a un Google Sheet o Doc pubblico nel messaggio diventa un allegato (csv o testo in fonti/)
  const link = [...new Set(String(testo).match(/https:\/\/docs\.google\.com\/(?:spreadsheets|document)\/d\/[\w-]{20,}[^\s)]*/g) || [])];
  const daLink = [];
  for (const u of link) {
    try { const { file } = await api(`/api/allegato/google?g=${enc(slug)}&url=${enc(u)}`, { method: 'POST' }); daLink.push(file); } catch (e) { toast(e.message, true); }
  }
  if (!files.length) return daLink.length ? `${testo}\n\n${tr('x.app.allegati_leggili', { file: daLink.join(', ') })}` : testo;
  const percorsi = [...daLink];
  for (const f of files) {
    // nella chat Digital le immagini diventano illustrazioni del gioco digitale (digital/immagini/)
    const dir = IMG.test(f.name) ? (modo === 'digital' ? 'digital/immagini' : 'asset/riferimenti') : 'fonti';
    // PDF, Word, Excel e PowerPoint: il server li legge e il co-designer riceve il testo o la scheda estratta (l'originale resta in fonti/)
    const daLeggere = dir === 'fonti' && /\.(pdf|docx|xlsx|pptx|odt)$/i.test(f.name);
    if (daLeggere) toast(tr('x.app.leggo_file', { nome: f.name }), false, { durata: 10 * 60 * 1000 });
    try {
      const { name, testo: t, nota } = await upload(slug, dir, f);
      percorsi.push(`${dir}/${t || name}${nota ? ` (${nota})` : ''}`);
      if (daLeggere) toast(nota ? `${f.name}: ${nota}` : tr('x.app.nome_letto', { nome: f.name }));
    } catch (e) { toast(`${f.name}: ${e.message}`, true); }
  }
  return percorsi.length ? `${testo}\n\n${tr('x.app.allegati_leggili', { file: percorsi.join(', ') })}` : testo;
}


// Porta un messaggio nella chat del gioco: send=true lo invia, altrimenti lo lascia da completare.
function askAI(slug, text, send = true) {
  sessionStorage.setItem('reiner.pending', JSON.stringify({ g: slug, text, send }));
  if (location.hash === `#/g/${slug}/chat`) render(); else location.hash = `#/g/${slug}/chat`;
}

/* ---------- cornice ---------- */
function renderSide() {
  const g = S.game, [a, , c] = S.route;
  const cur = (cond) => (cond ? ' aria-current="page"' : '');
  // M56.2: Asset 2D non apre una pagina, si apre sotto (come Componenti sotto Digital version); aperto da sé dentro le sue pagine
  const pref2d = localStorage.getItem('reiner.side.asset2d'), aperto2d = pref2d === '1' || (pref2d !== '0' && a === 'crea' && S.route[1] !== '3d');
  $('#side').innerHTML = `
    <a class="brand" href="#/" aria-label="Mintboard"><span class="brand-logo" aria-hidden="true"><img class="tema-chiaro" src="marchio/logo-orizzontale-chiaro.svg" alt=""><img class="tema-scuro" src="marchio/logo-orizzontale-scuro.svg" alt=""></span>${mark()}</a>
    <nav class="nav" aria-label="${t('nav.principale')}">
      <a href="#/"${cur(!a)}>${icon('home')}${t('nav.home')}<span class="count">${S.giochi.length}</span></a>
      <a href="#/chat"${cur(a === 'chat')}>${icon('chat')}${t('nav.chat')}</a>
      <div class="side-chats">
        <button class="side-new" data-nuova-chat>${icon('plus')}${t('nav.nuova_chat')}</button>
        ${(S.chats || []).filter((x) => x.messaggi).slice(0, 6).map((x) => `<a href="#/g/${enc(x.slug)}/chat"${cur(a === 'g' && S.game?.slug === x.slug && (c || 'chat') === 'chat')} title="${esc(x.nome)}">${esc(x.nome)}</a>`).join('')}
      </div>
      <a href="#/digital"${cur(a === 'digital' || (a === 'g' && c === 'digital'))}>${icon('play')}${t('nav.digital')}</a>
      <a class="side-sub" href="#/componenti"${cur(a === 'componenti')}>${icon('cards')}${t('nav.componenti')}</a>
      <a class="side-sub" href="#/ai-playtest"${cur(a === 'ai-playtest')}>${icon('bot')}${t('nav.ai_playtest')}${S.allenando?.length ? `<span class="side-pallino" title="${esc(t('ia.allenamento_di', { g: S.allenando.map(nomeDaSlug).join(', ') }))}"></span>` : ''}</a>
      <a href="#/asset"${cur(a === 'asset')}>${icon('image')}${t('nav.miei_asset')}</a>
      ${S.imp?.online ? `<a href="#/link"${cur(a === 'link')}>${icon('link')}${t('nav.miei_link')}${S.nLink ? `<span class="count">${S.nLink}</span>` : ''}</a>` : ''}
      <span class="nav-label">${t('nav.crea_asset')}</span>
      <button type="button" class="side-gruppo" data-side-2d aria-expanded="${aperto2d}">${icon('brush')}${t('nav.asset2d')}<span class="side-freccia" aria-hidden="true">${aperto2d ? '▾' : '▸'}</span></button>
      ${aperto2d ? VOCI_2D.map(([h, k, ic, su]) => `<a class="side-sub" href="${h}"${cur(a === 'crea' && su(S.route[1], c))}>${icon(ic)}${t(k)}</a>`).join('') : ''}
      <a href="#/crea/3d"${cur(a === 'crea' && S.route[1] === '3d')}>${icon('cube')}${t('nav.asset3d')}</a>
      <span class="nav-label">${t('nav.altro')}</span>
      <a href="#/personas"${cur(a === 'personas')}>${icon('users')}${t('nav.personas')}</a>
      <a href="#/team"${cur(a === 'team')}>${icon('userPlus')}${t('nav.team')}</a>
      <a href="#/impostazioni"${cur(a === 'impostazioni')}>${icon('settings')}${t('impostazioni')}</a>
    </nav>
    ${g ? `<div class="side-game"><strong title="${esc(nomeGioco(g))}">${esc(nomeGioco(g))}</strong><span>v${esc(g.versione || '0.1')}</span></div>
    <nav class="nav" aria-label="${t('x.app.gioco')}">${SEZIONI.filter(([id]) => id !== 'caselle' || !soloCarte(g)).map(([id, label, ic]) => `<a href="#/g/${g.slug}/${id}"${cur((c || 'chat') === id)}>${icon(ic)}${label}${id === 'note' && g.noteAperte ? `<span class="count">${g.noteAperte}</span>` : ''}</a>`).join('')}</nav>` : ''}
    ${!S.imp?.online ? `<div class="side-card"><b>Open source</b><p>${t('side.locale')}</p></div>` : S.conto ? `<a class="side-card side-conto" href="/account" data-conto><b>${t('side.piano', { nome: pianoMio().nome })}</b><p>${t('side.crediti', { n: numCr(S.conto.saldo) })}</p><span>${t('side.account')}</span></a>` : ''}`;
  $('[data-side-2d]').addEventListener('click', () => { localStorage.setItem('reiner.side.asset2d', aperto2d ? '0' : '1'); renderSide(); if (!aperto2d) $('#side .side-sub[href="#/crea/2d/carte"]')?.focus(); });
}
/** M56.2: le voci sotto Asset 2D: href, nome, icona, quando è la pagina corrente (route[1], route[2]). */
const VOCI_2D = [
  ['#/crea/2d/carte', 'nav.carte', 'cards', (b, c) => b === '2d' && (c === 'carte' || c === 'progetti')],
  ['#/crea/2d/plance', 'nav.plance', 'panel', (b, c) => b === '2d' && ['plance', 'plancia'].includes(c)],
  ['#/crea/2d/risorse', 'nav.risorse', 'leaf', (b, c) => b === '2d' && c === 'risorse'],
  ['#/crea/mappa', 'nav.mappe', 'layout', (b) => b === 'mappa'],
  ['#/crea/2d/immagine', 'nav.crea_immagine', 'image', (b, c) => b === '2d' && ['immagine', 'esempi'].includes(c)],
];
function renderTop() {
  const [a, b, c] = S.route, g = S.game;
  const crumbs = a === 'g' && g ? `<a href="#/">${t('nav.home')}</a><span>/</span><a href="#/g/${g.slug}/chat">${esc(nomeGioco(g))}</a><span>/</span><b>${esc(SEZIONI.find((s) => s[0] === (c || 'chat'))?.[1] || '')}</b>`
    : a === 'personas' ? `<a href="#/personas">Personas</a>${b ? `<span>/</span><b>${esc(b)}</b>` : ''}`
    : a === 'impostazioni' ? `<b>${t('impostazioni')}</b>`
    : a === 'chat' ? `<b>${t('nav.chat')}</b>`
    : a === 'ai-playtest' ? `<a href="#/digital">${t('nav.digital')}</a><span>/</span>${b ? `<a href="#/ai-playtest">${t('nav.ai_playtest')}</a><span>/</span><b>${esc(nomeDaSlug(b))}</b>` : `<b>${t('nav.ai_playtest')}</b>`}`
    : a === 'componenti' && b === 'template' ? `<a href="#/componenti">${t('nav.componenti')}</a><span>/</span>${c ? `<a href="#/componenti/template">${t('d.template')}</a><span>/</span><b>${esc((S.tg?.template || []).find((x) => x.id === c)?.nome || c)}</b>` : `<b>${t('d.template')}</b>`}`
    : a === 'componenti' ? `<a href="#/digital">${t('nav.digital')}</a><span>/</span><b>${t('nav.componenti')}</b>`
    : a === 'digital' ? `<a href="#/digital">${t('nav.digital')}</a>${b ? `<span>/</span><b>${esc(nomeGioco(S.giochi.find((x) => x.slug === b) || { slug: b }))}</b>` : ''}`
    : a === 'meccaniche' ? `<a href="#/meccaniche">${t('d.meccaniche')}</a>${b === 'tabella' ? `<span>/</span><b>${t('crumb.tabella')}</b>` : b ? `<span>/</span><b>${esc((S.templates || []).find((x) => x.id === b)?.nome || b)}</b>` : ''}`
    : a === 'categorie' ? `<a href="#/meccaniche">${t('d.meccaniche')}</a><span>/</span><b>${t('crumb.categorie')}</b>`
    : a === 'asset' ? (S.route[2] ? `<a href="#/asset">${t('nav.miei_asset')}</a><span>/</span><b>${esc(S.assetNome || S.route[2])}</b>` : `<b>${t('nav.miei_asset')}</b>`)
    : a === 'crea' && b === '3d' ? `<b>${t('crumb.crea3d')}</b>`
    : a === 'crea' && b === '2d' && c === 'carte' && S.route[3] ? `<span>${t('nav.asset2d')}</span><span>/</span><a href="#/crea/2d/carte">${t('nav.carte')}</a><span>/</span><b>${esc(nomeGioco(S.giochi.find((x) => x.slug === S.route[3]) || { slug: S.route[3] }))}</b>`
    : a === 'crea' ? `<span>${t('nav.asset2d')}</span><span>/</span><b>${esc(t(b === 'mappa' ? 'nav.mappe' : c === 'esempi' ? 'crumb.esempi' : VOCI_2D.find((v) => v[3](b, c))?.[1] || 'nav.carte'))}</b>`
    : a === 'link' ? `<a href="#/link">${tr('nav.miei_link')}</a>${b ? `<span>/</span><b>${esc(nomeGioco(S.giochi.find((x) => x.slug === b) || { slug: b }))}</b>` : ''}`
    : a === 'vetrina' ? `<a href="#/digital/${enc(b || '')}">${esc(nomeGioco(S.giochi.find((x) => x.slug === b) || { slug: b || '' }))}</a><span>/</span><b>${tr('x.app.vetrina')}</b>`
    : a === 'team' ? `<b>${t('nav.team')}</b>` : `<b>${t('nav.home')}</b>`;
  $('#topbar').innerHTML = `
    <button class="btn ghost icon" data-menu aria-label="${t('top.menu')}">${icon('panel')}</button>
    <nav class="crumbs" aria-label="${t('top.percorso')}">${crumbs}</nav><span class="spacer"></span>
    ${scritteModello()}
    ${S.imp?.online && S.conto ? `<a class="credits" href="/account">${t('top.crediti')}: <b>${numCr(S.conto.saldo)}</b></a>
    ${S.conto.piano === 'ultra' ? '' : `<a class="btn ink small" href="/account#piani">${t('top.upgrade')}</a>`}` : ''}`;
}

/* ---------- Home ---------- */
const gameCard = (g) => `
  <a class="game" href="#/g/${g.slug}/chat" data-stato="${esc(g.stato || 'idea')}" data-q="${esc(`${nomeGioco(g)} ${g.pitch || ''}`.toLowerCase())}">
    <div class="cover">${g.copertina ? `<img src="${mini(`${raw(g.slug, g.copertina)}`)}" alt="" loading="lazy">` : initial(g)}</div>
    <div class="game-body">
      <h3>${esc(nomeGioco(g))}</h3>
      <p>${esc(g.pitch || t('gioco.nopitch'))}</p>
      <div class="facts"><span>${icon('users')}${range(g)}</span><span>${icon('clock')}${esc(g.durata_minuti || '?')} min</span><span>${icon('tag')}v${esc(g.versione || '0.1')}</span></div>
      <div class="game-foot">${statoTag(g.stato)}<span class="hint">${g.noteAperte ? t('gioco.note', { n: g.noteAperte }) : g.ultimoReport ? t('gioco.report') : ''}</span></div>
    </div>
  </a>`;

async function viewHome(page) {
  const ultimo = [...S.giochi].sort((a, b) => (b.aggiornato || '').localeCompare(a.aggiornato || ''))[0];
  page.innerHTML = `
    <section class="hero">
      <h1>${t('home.titolo')}</h1>
      <p>${t('home.sotto')}</p>
      ${composerHTML(t('home.composer'), t('home.composer.label'))}
      ${modalitaHTML(modalitaScelta())}
      <div class="tiles">
        <button class="tile" data-tile="vuoto"><span class="box">${icon('plus')}</span>${t('home.vuoto')}</button>
        <a class="tile" href="#/componenti/template"><span class="box">${icon('shelf')}</span>${t('home.template')}</a>
        <button class="tile" data-tile="fonti"><span class="box">${icon('fileUp')}</span>${t('home.importa')}</button>
        ${ultimo ? `<a class="tile" href="#/g/${ultimo.slug}/chat"><span class="box">${icon('chat')}</span>${t('home.riprendi', { nome: esc(nomeGioco(ultimo)) })}</a>` : ''}
        <a class="tile" href="#/personas"><span class="box">${icon('users')}</span>${t('nav.personas')}</a>
      </div>
    </section>
    <div class="section-head"><h2>${t('home.miei')} <span class="muted mono">${S.giochi.length}</span></h2>
      ${S.giochi.length > 3 ? `<div class="row"><label class="search">${icon('search')}<input type="search" aria-label="${t('home.cerca')}" data-search></label>
        <select aria-label="${t('home.filtro')}" data-filter><option value="">${t('home.tutti_stati')}</option>${[...new Set(S.giochi.map((g) => g.stato || 'idea'))].map((s) => `<option value="${esc(s)}">${esc(T[`stato.${s}`] ? t(`stato.${s}`) : s)}</option>`).join('')}</select></div>` : ''}</div>
    ${S.giochi.length ? `<div class="shelf">${[...S.giochi].sort((a, b) => (b.aggiornato || '').localeCompare(a.aggiornato || '')).map(gameCard).join('')}</div><p class="hint" data-none hidden>${t('home.nessuno')}</p>`
      : `<p class="empty-line">${t('home.vuota')}</p>`}`;
  const c = wireComposer(page, async (text, files) => {
    try { const slug = await createGame(t('prog.nuovo_gioco')); await impostaModalita(slug, modalitaScelta()); askAI(slug, await conAllegati(slug, text, files)); } catch (e) { toast(e.message, true); }
  });
  collegaModalita(page, null);
  c.focus();
  $('[data-tile="vuoto"]', page).addEventListener('click', async () => {
    try { const slug = await createGame(t('prog.nuovo_gioco')); await impostaModalita(slug, modalitaScelta()); askAI(slug, t('home.ciao'), false); } catch (e) { toast(e.message, true); }
  });
  $('[data-tile="fonti"]', page).addEventListener('click', async () => {
    try { const slug = await createGame(t('prog.nuovo_gioco')); location.hash = `#/g/${slug}/import`; } catch (e) { toast(e.message, true); }
  });
  const s = $('[data-search]', page), f = $('[data-filter]', page);
  const apply = () => {
    let shown = 0;
    $$('.game', page).forEach((el) => { const ok = el.dataset.q.includes(s.value.toLowerCase()) && (!f.value || el.dataset.stato === f.value); el.hidden = !ok; shown += ok; });
    $('[data-none]', page).hidden = shown > 0;
  };
  s?.addEventListener('input', apply); f?.addEventListener('change', apply);
}

/* ---------- Modalità di lavoro: brainstorming (intervista, consigliata) o rapida (come Lovable) ---------- */
const modalitaScelta = () => { try { return localStorage.getItem('reiner.modalita') === 'rapida' ? 'rapida' : 'brainstorming'; } catch { return 'brainstorming'; } };
const modalitaHTML = (m) => `<div class="modalita" role="radiogroup" aria-label="${t('mod.aria')}">
  <button type="button" role="radio" aria-checked="${m === 'brainstorming'}" data-modalita="brainstorming"><b>${t('mod.brain')} <span class="tag">${t('mod.consigliata')}</span></b><span>${t('mod.brain.info')}</span></button>
  <button type="button" role="radio" aria-checked="${m === 'rapida'}" data-modalita="rapida"><b>${t('mod.rapida')}</b><span>${t('mod.rapida.info')}</span></button></div>`;
/** Salva la modalità nel gioco (gioco.json) e come preferenza per i giochi nuovi. */
async function impostaModalita(slug, m) {
  try { localStorage.setItem('reiner.modalita', m); } catch { /* preferenza non salvata: si usa quella del gioco */ }
  if (!slug) return;
  const g = await readJSON(slug, 'gioco.json', {});
  if (g.modalita === m) return;
  g.modalita = m;
  await write(slug, 'gioco.json', JSON.stringify(g, null, 2) + '\n');
}
function collegaModalita(box, slug, dopo) {
  $$('[data-modalita]', box).forEach((b) => b.addEventListener('click', async () => {
    $$('[data-modalita]', box).forEach((x) => x.setAttribute('aria-checked', String(x === b)));
    try { await impostaModalita(slug, b.dataset.modalita); dopo?.(b.dataset.modalita); } catch (e) { toast(e.message, true); }
  }));
}

/* ---------- Gioco · Chat ---------- */
const PROMPT_HO_REGOLE = t('x.app.pr_regolamento');
const PROMPTS_RAPIDA = [
  t('x.app.pr_pirati'),
  PROMPT_HO_REGOLE,
  t('x.app.pr_everdell'),
];
const PROMPTS_ESISTENTE = [t('x.app.pr_cambia'), t('x.app.pr_rivediamo'), t('x.app.pr_domande')];   // un gioco che ha già il regolamento
const PROMPTS = [
  t('x.app.pr_intervistami'),
  t('x.app.pr_da_zero'),
  PROMPT_HO_REGOLE,
  t('x.app.pr_domande'),
];
function aiMessage(m) {
  const slug = m.slug || S.game?.slug;   // la chat Digital non ha S.game: lo slug arriva con il messaggio
  const chips = (m.file || []).map((f) => [f, schedaDi(f)]).filter(([, s]) => s);
  const schede = [...new Map(chips.map(([f, s]) => [s, f])).entries()];
  return `<article class="msg-ai"><div class="who">${mark()}Co-designer</div>
    ${m.testo ? `<div class="prose">${azioniIn(md(m.testo), slug)}</div>` : ''}
    ${/❓|➡/.test(m.testo || '') ? `<div class="consigli"><span class="mono" data-conto>${tr('x.app.n_di_m_risposte', { n: 0, tot: (m.testo.match(/❓/g) || []).length || '?' })}</span><button type="button" class="btn ink small" data-invia-risposte disabled>${tr('x.app.invia_risposte')}</button><button type="button" class="btn small" data-consigli>${tr('x.app.accetta_consigli')}</button></div>` : ''}
    ${m.errore ? `<div class="msg-err">${esc(m.errore)}${/crediti finiti/i.test(m.errore) ? ` <a href="/account">${tr('x.app.vai_account')}</a>` : ''}</div>` : ''}
    ${slug && (m.file || []).includes('digital/tema/tema.json') ? `<div class="tema-card" data-tema-card="${esc(slug)}"></div>` : ''}
    ${slug && (m.file || []).includes('digital/aspetto.json') ? `<div class="ris-card" data-ris-card="${esc(slug)}"></div>` : ''}
    ${m.anteprima && slug ? `<figure class="msg-anteprima"><img src="${raw(slug, m.anteprima)}" alt="${tr('x.app.anteprima_alt')}" loading="lazy"><figcaption>${tr('x.app.anteprima_dida')}</figcaption></figure>` : ''}
    ${schede.length ? `<div class="touched">${tr('x.app.aggiornati')} ${schede.map(([s, f]) => `<a href="#/g/${slug}/${s}" title="${esc(f)}">${icon('check')}${esc(SEZIONI.find((x) => x[0] === s)[1])}</a>`).join('')}</div>` : ''}
    ${usoLine(m.uso)}
  </article>`;
}
/* M26: il co-designer scrive [[azione:id]] e la chat mostra un bottone che porta lì o lo fa; un id sconosciuto resta testo. */
const vai = (slug, sez) => () => { location.hash = `#/g/${slug}/${sez}`; };
// si prova il gioco nella Digital version (con le immagini): se non c'è ancora, si va alla pagina Digital dove si crea
const giocaDigital = async (slug) => {
  const d = await api(`/api/digital?g=${enc(slug)}`).catch(() => ({ file: [] }));
  if (!(d.file || []).includes('regole.gd')) {   // non c'è ancora: si costruisce da regolamento, carte e immagini, e si seguono i passi
    const r = await api(`/api/digital/costruisci?g=${enc(slug)}`, { method: 'POST' }).then(() => null, (e) => e);
    if (r && /aspetto da scegliere/.test(r.message)) { askAI(slug, t('x.app.aspetto_prima')); return; }
    if (r && !/in corso/.test(r.message)) { toast(r.message, true); return; }
    vai(slug, 'import')();
    toast(t('x.app.costruisco'), false, { durata: 8000 });
    return;
  }
  if (!(await applicaPrima(slug, d))) return;
  api(`/api/digital/apri?interfaccia=${interfacciaStudio()}&g=${enc(slug)}&modo=menu`, { method: 'POST' }).then(() => toast(t('x.app.si_apre_godot')), (e) => toast(e.message, true));
};
/** M40.1: le modifiche segnate dalla chat si applicano una volta sola, qui, con l'avviso. false se non è andata. */
const applicaPrima = async (slug, d, soloRegole = false) => {   // M59.9: soloRegole = senza riesportare la build del gioco (Apri sul web usa il pacchetto)
  // M58.7: prima le immagini delle carte rimaste da rifare (editor chiuso prima della quiete); se non si riesce, si gioca con quelle di prima
  try { if (await rifaiCarteSegnate(slug, { api, enc, raw }, () => toast(t('x.app.aggiorno_carte'), false, { durata: 600000 }))) toast(t('x.app.carte_aggiornate')); }
  catch (e) { toast(t('x.app.carte_restano', { errore: e.message }), true); }
  if (!d?.da_applicare && (soloRegole || !d?.web_vecchia)) return true;
  toast(t('x.app.sto_aggiornando'), false, { durata: 600000 });
  try { await api(`/api/digital/applica?g=${enc(slug)}${soloRegole ? '&web=0' : ''}`, { method: 'POST' }); toast(t('x.app.gioco_aggiornato')); return true; }
  catch (e) { if (e.stato !== 502) { toast(e.message, true); return false; } toast(`${e.message} ${tr('di.di_prima')}`, true); return true; }   // 502: l'AI non ha finito (crediti, errore)
};
const AZIONI = {
  'gioca-digital': [t('x.app.prova_gioco'), 'play', giocaDigital],
  'tavolo-pronto': [t('x.app.prova_gioco'), 'play', giocaDigital],   // il tavolo 3D di Playtest non si propone più: il proprietario prova nella Digital
  'confronta-carte': [t('x.app.confronta_carte'), 'cards', (slug) => askAI(slug, t('x.app.confronta_msg'))],
  ...Object.fromEntries(SEZIONI.filter(([k]) => k !== 'chat').map(([k, t, ic]) => [k, [tr('x.app.apri_sez', { sezione: t }), ic, (slug) => vai(slug, k)()]])),
};
// i messaggi scritti prima dei marcatori: il percorso di menu del tavolo pronto diventa lo stesso bottone
const azioniIn = (html, slug) => (slug ? html.replace(/(?:<strong>)?Playtest\s*(?:→|-&gt;|&gt;)\s*(?:<strong>)?Apri il tavolo pronto(?:<\/strong>)?/g, '<span class="wikilink">azione:tavolo-pronto</span>').replace(/<span class="wikilink">azione:([\w-]+)<\/span>/g, (x, id) => (AZIONI[id]
  ? `<button type="button" class="btn small" data-azione="${id}" data-slug="${esc(slug)}">${icon(AZIONI[id][1])}${AZIONI[id][0]}</button>`
  : esc(id.replace(/-/g, ' ')))) : html);
document.addEventListener('click', (e) => { const b = e.target.closest?.('[data-azione]'); if (b && AZIONI[b.dataset.azione]) AZIONI[b.dataset.azione][2](b.dataset.slug); });
// un turno fatto dal motore (costruzione, aggiornamento in background): una riga, il testo completo si apre a richiesta
const motoreMessage = (t) => `<details class="msg-motore"><summary>${tr('x.app.motore_aggiorna')}</summary><div class="prose">${md(t)}</div></details>`;
const meMessage = (t) => `<div class="msg-me">${esc(t)}</div>`;
const num = (n) => Math.round(n || 0).toLocaleString(locale());
const usd = (n) => `${(n || 0).toLocaleString(locale(), { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: false })} USD`;
const contesto = (u) => (u.input || 0) + (u.cache_lettura || 0) + (u.cache_scrittura || 0);
const usoLine = (u) => (creditiTesto(u) ? `<div class="uso">${creditiTesto(u)}</div>` : u ? `<div class="uso" title="${tr('x.app.uso_titolo', { nuovi: num(u.input), cache: num(u.cache_lettura), messi: num(u.cache_scrittura) })}">${tr('x.app.uso_riga', { letti: num(contesto(u)), scritti: num(u.output), usd: usd(u.costo_usd) })}${u.risparmio && u.risparmio !== 'off' ? ` · ${tr('x.app.uso_risparmio', { livello: esc(T[`liv.${u.risparmio}`] ? tr(`liv.${u.risparmio}`).toLowerCase() : u.risparmio) })}` : ''}</div>` : '');
// M61.4: tabelle calcolate al caricamento; cambiare lingua ricarica la pagina
const LIVELLI = [['off', t('liv.off')], ['poco', t('liv.poco')], ['tanto', t('liv.tanto')], ['tantissimo', t('liv.tantissimo')]];
const LIVELLI_INFO = { off: t('liv.off.info'), poco: t('liv.poco.info'), tanto: t('liv.tanto.info'), tantissimo: t('liv.tantissimo.info') };
// Alias di Claude Code: puntano sempre all'ultima versione di ogni famiglia.
/** La scritta in testata: solo modello e ragionamento scelti (non i predefiniti), con la loro etichetta. */
const scritteModello = () => {
  if (S.imp?.online) return '';   // online il modello si vede e si sceglie nel menu della chat
  const p = [S.imp?.modello ? t('top.modello', { nome: MODELLI_NOME[S.imp.modello] }) : '', S.imp?.effort ? t('top.effort', { nome: EFFORT_NOME[S.imp.effort].toLowerCase() }) : ''].filter(Boolean);
  return p.length ? `<a class="credits" href="#/impostazioni" title="${t('top.modello.info')}">${esc(p.join(' · '))}</a>` : '';
};
const MODELLI_NOME = { '': t('imp.predefinito'), fable: 'Claude Fable', opus: 'Claude Opus', sonnet: 'Claude Sonnet', haiku: 'Claude Haiku' };
const MODELLI_INFO = { '': t('modello.pred.info'), fable: t('modello.fable.info'), opus: t('modello.opus.info'), sonnet: t('modello.sonnet.info'), haiku: t('modello.haiku.info') };
const EFFORT_NOME = { '': t('imp.predefinito'), low: t('effort.low'), medium: t('effort.medium'), high: t('effort.high'), xhigh: t('effort.xhigh'), max: t('effort.max') };
const EFFORT_INFO = { '': t('effort.pred.info'), low: t('effort.low.info'), medium: t('effort.medium.info'), high: t('effort.high.info'), xhigh: t('effort.xhigh.info'), max: t('effort.max.info') };
async function saveImp(patch) {
  try { S.imp = await api('/api/impostazioni', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...S.imp, ...patch }) }); toast(t('imp.salvata')); } catch (e) { toast(e.message, true); }
}

async function viewChat(page, g, modo = '', opz = {}) {
  const qc = `g=${enc(g.slug)}${modo ? `&modo=${modo}` : ''}`;
  const { storico, occupato } = await api(`/api/chat?${qc}`).catch(() => ({ storico: [], occupato: false }));
  const pending = modo ? null : JSON.parse(sessionStorage.getItem('reiner.pending') || 'null');
  if (pending?.g === g.slug) sessionStorage.removeItem('reiner.pending');
  $('#main').classList.add('flush');

  // un gioco che ha già un regolamento (scritto o importato) non riceve la card dell'import né il "Raccontami"
  const giaScritto = modo !== 'digital' && ((await read(g.slug, 'regolamento.md').catch(() => '')).replace(/<!--[\s\S]*?-->/g, '').replace(/^\s*(#|>).*$/gm, '').trim().length > 200
    || Boolean((await readJSON(g.slug, 'gioco.json', {})).regolamento_originale?.file));
  const paintEmpty = () => {
    if (modo === 'digital') {
      page.innerHTML = `<section class="hero">
      <h1>${t('x.app.digital_di', { nome: esc(nomeGioco(g)) })}</h1>
      <p>${t('x.app.digital_descrivi')}</p>
      ${composerHTML('')}
      <div class="prompts">${PROMPTS_DIGITAL.map((p) => `<button type="button" data-prompt="${esc(p)}">${esc(p)}</button>`).join('')}</div>
    </section>`;
      return;
    }
    const mod = g.modalita || modalitaScelta();
    const suggerimenti = giaScritto ? PROMPTS_ESISTENTE : mod === 'rapida' ? PROMPTS_RAPIDA : PROMPTS;
    page.innerHTML = `<section class="hero">
      ${giaScritto || leggiLocale(`reiner.import.no.${g.slug}`, '') ? '' : cardImportHTML()}
      <h1>${giaScritto ? t('x.app.cosa_cambiare', { nome: esc(nomeGioco(g)) }) : g.nome && !['Nuovo gioco', t('prog.nuovo_gioco')].includes(g.nome) ? t('x.app.raccontami_nome', { nome: esc(g.nome) }) : t('x.app.raccontami_gioco')}</h1>
      <p>${giaScritto ? t('x.app.sotto_esistente') : mod === 'rapida' ? t('x.app.sotto_rapida') : t('x.app.sotto_brain')}</p>
      ${composerHTML('')}
      ${modalitaHTML(mod)}
      <div class="prompts">${suggerimenti.filter((p) => giaScritto || leggiLocale(`reiner.import.no.${g.slug}`, '') || p !== PROMPT_HO_REGOLE).map((p) => `<button type="button" data-prompt="${esc(p)}">${esc(p)}</button>`).join('')}</div>
    </section>`;
    collegaModalita(page, g.slug, (m) => { g.modalita = m; paintEmpty(); aggiungiPannello(); wire(); });
    collegaCardImport(page, g.slug);
  };
  const paintThread = () => {
    const usi = storico.map((m) => m.uso).filter(Boolean);
    page.innerHTML = `<div class="chat-view">
      <div class="chat-tools">
        <label class="saver" title="${t('x.app.risparmio_titolo')}">${icon('leaf')}${t('imp.risparmio')}
          <select data-saver aria-label="${t('imp.livello.aria')}">${LIVELLI.map(([v, l]) => `<option value="${v}"${v === S.imp.risparmio ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
        <span class="uso" data-tot>${totaleConv(usi)}</span>
        <span class="spacer"></span>
        ${modo === 'digital' ? `<button class="btn ghost small" data-insegna title="${t('x.app.insegna_titolo')}">${icon('lampadina')}${t('x.app.insegna')}</button>` : ''}
        <button class="btn ghost small" data-reset>${icon('refresh')}${t('x.app.nuova_conversazione')}</button>
        ${modo ? '' : `<button class="btn ghost small danger" data-elimina>${icon('trash')}${t('x.app.elimina_chat')}</button>`}</div>
      <div class="thread" data-thread>${storico.filter((m) => m.ruolo !== 'stato').map((m) => (correttoAI(m, storico) ? '<div class="chat-corretta">' : '<div>') + (m.origine === 'editor' ? `<a class="mono hint chat-da-editor" href="#/crea/2d/carte/${enc(g.slug)}">${tr('x.app.dal_ai_editor')}</a>` : '') + (m.ruolo === 'designer' ? (m.interna || /^(Costruisci la versione digitale|Importa il regolamento di questo gioco|Il designer ha cambiato in chat|Il designer chiede per il gioco digitale|La verifica della versione digitale)/.test(m.testo) ? motoreMessage(m.testo) : meMessage(m.testo)) : aiMessage({ ...m, slug: g.slug })) + (m.origine === 'editor' && m.riassunto ? cardAI(m, g.slug, storico) : '') + '</div>' + (correttoAI(m, storico) ? `<span class="mono hint chat-corretta-et">${tr('x.app.ai_corretta')}</span>` : '')).join('')}</div>
      <div class="dock">${composerHTML('')}<p class="composer-note">${t('x.app.nota_composer', { cartella: `<code>giochi/${esc(g.slug)}/</code>` })}</p></div>
    </div>`;
  };
  // il pannello "Il tuo gioco" accanto alla chat del co-designer (non nella chat Digital)
  let pannello = null;
  const aggiungiPannello = () => {
    if (modo) return;
    page.classList.add('con-pannello');
    pannello = Object.assign(document.createElement('aside'), { className: 'tuo-gioco' });
    pannello.setAttribute('aria-label', t('x.app.il_tuo_gioco'));
    page.append(pannello);
    pannelloGioco(pannello, g, (t) => send(t));
  };
  const aggiornaPannello = () => { if (pannello?.isConnected) pannelloGioco(pannello, g, (t) => send(t)); };
  storico.length || occupato ? paintThread() : paintEmpty();
  aggiungiPannello();

  let composer, inCorso = false;
  const coda = [];   // M27: i messaggi scritti mentre il co-designer risponde; partono insieme a fine turno
  const bottom = () => { const m = page.closest('.digital-chat') || $('#main'); m.scrollTop = m.scrollHeight; };
  const paintCoda = () => {
    const thread = $('[data-thread]', page);
    $$('[data-coda]', thread).forEach((x) => x.remove());
    thread?.insertAdjacentHTML('beforeend', coda.map((t, i) => `<div class="msg-me in-coda" data-coda="${i}">${esc(t)}<div class="coda-az"><span>${tr('x.app.in_coda')}</span><button type="button" class="link" data-coda-mod="${i}">${tr('x.app.modifica')}</button><button type="button" class="link" data-coda-via="${i}">${tr('x.app.togli')}</button></div></div>`).join(''));
    $$('[data-coda-mod]', thread).forEach((b) => b.addEventListener('click', () => { composer.rimetti(coda.splice(Number(b.dataset.codaMod), 1)[0]); paintCoda(); }));
    $$('[data-coda-via]', thread).forEach((b) => b.addEventListener('click', () => { coda.splice(Number(b.dataset.codaVia), 1); paintCoda(); }));
    bottom();
  };
  const ferma = () => api(`/api/chat/ferma?${qc}`, { method: 'POST' }).catch((e) => toast(e.message, true));
  const send = async (text, files = []) => {
    if (files.length) text = await conAllegati(g.slug, text, files, modo);
    if (inCorso) { coda.push(text); paintCoda(); return; }
    inCorso = true;
    if (!$('[data-thread]', page)) { paintThread(); aggiungiPannello(); wire(); }
    const thread = $('[data-thread]', page);
    thread.insertAdjacentHTML('beforeend', meMessage(text));
    const mio = thread.lastElementChild;
    mio.insertAdjacentHTML('beforeend', `<div class="coda-az"><button type="button" class="link" data-annulla>${tr('x.app.annulla_modifica')}</button></div>`);
    $('[data-annulla]', mio).addEventListener('click', ferma);
    thread.insertAdjacentHTML('beforeend', `<article class="msg-ai" data-live><div class="who">${mark()}Co-designer</div><div class="prose"></div><div class="activity"><span class="dots"><i></i><i></i><i></i></span><span data-act>${tr('x.app.sto_leggendo')}</span></div></article>`);
    const live = $('[data-live]', thread), prose = $('.prose', live), act = $('[data-act]', live);
    composer.busy(true); bottom();
    let testo = '', raf = 0;
    const paint = () => { raf = 0; prose.innerHTML = md(testo); bottom(); };
    try {
      const r = await fetch(`/api/chat?${qc}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ testo: text }) });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).errore || tr('x.app.errore_n', { n: r.status }));
      const reader = r.body.getReader(), dec = new TextDecoder();
      let buf = '', fine = null;
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        let i;
        while ((i = buf.indexOf('\n')) >= 0) {
          const ev = JSON.parse(buf.slice(0, i)); buf = buf.slice(i + 1);
          if (ev.t === 'testo') { testo += ev.d; raf ||= requestAnimationFrame(paint); }
          else if (ev.t === 'strumento') {
            const az = { Read: tr('x.app.az_legge'), Write: tr('x.app.az_scrive'), Edit: tr('x.app.az_modifica'), Glob: tr('x.app.az_cerca'), Grep: tr('x.app.az_cerca') }[ev.nome];
            act.textContent = az ? `${az} ${ev.file}` : ev.nome;
          }
          else if (ev.t === 'fine') fine = ev;
        }
      }
      if (fine?.annullato) {
        // annullato: via il messaggio e la risposta a metà; il testo (e quelli in coda) torna nel campo da modificare
        live.remove(); mio.remove();
        composer.rimetti([text, ...coda.splice(0)].join('\n\n')); paintCoda();
        toast(tr('x.app.msg_annullato'));
        composer.busy(false); inCorso = false;
        return;
      }
      $('.coda-az', mio)?.remove();
      live.outerHTML = aiMessage({ slug: g.slug, testo, file: fine?.file || [], uso: fine?.uso, anteprima: fine?.anteprima, errore: fine ? fine.errore : tr('x.app.risposta_interrotta') });
      if (fine?.uso) { storico.push({ ruolo: 'co-designer', uso: fine.uso }); $('[data-tot]', page).textContent = totaleConv(storico.map((m) => m.uso).filter(Boolean)); }
      if (fine?.file?.length) {
        S.giochi = await api('/api/giochi').catch(() => S.giochi);
        S.game = S.giochi.find((x) => x.slug === g.slug) || S.game; renderSide(); renderTop();
      }
      aggiornaPannello();
      opz.dopo?.(fine?.file || []);
    } catch (e) {
      $('.coda-az', mio)?.remove();
      live.outerHTML = aiMessage({ slug: g.slug, testo, errore: e.message });
    }
    composer.busy(false); composer.focus(); bottom();
    inCorso = false;
    if (coda.length) { const t = coda.splice(0).join('\n\n'); paintCoda(); send(t); }
  };
  // Intervista: le opzioni delle domande (D1, D2…) sono bottoni; quelle premute diventano la risposta nel campo.
  if (!page.dataset.scelte) {
    page.dataset.scelte = '1';
    page.addEventListener('click', (e) => {
      const isp = e.target.closest('[data-isp-chat]');
      if (isp) { catalogoComp().then((c) => { const m = c.mazzo.find((x) => x.id === isp.dataset.ispChat); if (m) ispezionaMazzo(m.mazzo); }); return; }
      const b = e.target.closest('.scelta');
      if (b) {
        b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') === 'true' ? 'false' : 'true');
        const per = new Map();
        $$('.scelta[aria-pressed="true"]', b.closest('.msg-ai')).forEach((x) => per.set(x.dataset.d, [...(per.get(x.dataset.d) || []), x.dataset.v]));
        composer?.set([...per].map(([d, v]) => `${d ? `${d}: ` : ''}${v.join(', ')}`).join('\n'));
        // la barra sotto il messaggio dice quante domande hanno una scelta e abilita "Invia le risposte"
        const msg = b.closest('.msg-ai');
        const tot = $$('.domanda', msg).length || new Set($$('.scelta', msg).map((x) => x.dataset.d)).size;
        const conto = $('[data-conto]', msg);
        if (conto) conto.textContent = tr('x.app.n_di_m_risposte', { n: per.size, tot });
        const invia = $('[data-invia-risposte]', msg);
        if (invia) invia.disabled = !per.size;
        $$('.domanda', msg).forEach((q) => q.classList.toggle('risposta', !!$('.scelta[aria-pressed="true"]', q)));
        // scegliere un componente con la figura lo scrive subito in digital/aspetto.json (M1, memoria condivisa)
        if (b.dataset.componente && b.getAttribute('aria-pressed') === 'true') {
          const [chiave, id] = b.dataset.componente.split(':');
          const [k, sotto] = chiave.split('.');
          api(`/api/digital/scelte?g=${enc(g.slug)}`, { method: 'POST', body: JSON.stringify({ [k]: sotto ? { [sotto]: id } : id }) })
            .then(() => { toast(tr('x.app.scelto_per', { id })); aggiornaPannello(); }).catch((err) => toast(err.message, true));
        }
        return;
      }
      if (e.target.closest('[data-consigli]')) { composer?.set(t('x.app.si_consigli')); $('[data-composer]', page)?.requestSubmit(); }
      if (e.target.closest('[data-invia-risposte]')) $('[data-composer]', page)?.requestSubmit();
    });
  }
  const wire = () => {
    composer = wireComposer(page, send, ferma);
    $$('[data-prompt]', page).forEach((b) => b.addEventListener('click', () => composer.set(`${b.dataset.prompt}: `)));
    $('[data-saver]', page)?.addEventListener('change', (e) => saveImp({ risparmio: e.target.value }));
    $('[data-insegna]', page)?.addEventListener('click', () => insegnaAI(g.slug));
    $('[data-reset]', page)?.addEventListener('click', async () => {
      if (!confirm(t('x.app.conferma_nuova'))) return;
      try { await api(`/api/chat?${qc}`, { method: 'DELETE' }); render(); } catch (e) { toast(e.message, true); }
    });
    $('[data-elimina]', page)?.addEventListener('click', () => eliminaChat(g.slug, nomeGioco(g)));
  };
  wire();
  if (!modo) avvisiChatTV(page, g.slug, storico.filter((m) => m.ruolo === 'designer').at(-1)?.testo);
  if (occupato) { composer.busy(true); $('[data-thread]', page).insertAdjacentHTML('beforeend', '<p class="activity"><span class="dots"><i></i><i></i><i></i></span>' + t('x.app.sta_rispondendo') + '</p>'); }
  requestAnimationFrame(bottom);
  if (pending?.g === g.slug) pending.send ? send(pending.text) : composer.set(pending.text);
  else composer.focus();
  return { scrivi: (t) => composer.set(t) };
}

/* ---------- Digital version: il videogioco del gioco da tavolo, in stile Lovable ---------- */
const dataWeb = (d) => (d.web_data ? `${t('x.app.versione_web_del_2', { data: `<span class="mono">${esc(new Date(d.web_data).toLocaleString(locale(), { dateStyle: 'short', timeStyle: 'short' }))}</span>` })}${d.web_vecchia ? ` ${t('x.app.da_aggiornare')}` : ''}` : '');
const notaWeb = dataWeb;   // nella versione da scaricare il gioco resta su questo computer
const PROMPTS_DIGITAL = [
  t('x.app.dg_trasforma'),
  t('x.app.dg_domande'),
];
const statoDigitale = (d) => (!d.pronto ? [t('x.app.st_da_iniziare'), 'vuoto'] : d.web ? [t('x.app.st_online'), 'ok'] : d.ok ? [t('x.app.st_funziona'), 'ok'] : d.verifica ? [t('x.app.st_correggere'), 'err'] : [t('x.app.st_verificare'), 'vuoto']);

/** Pagina Digital version: tutti i progetti con la loro versione digitale. */
async function viewDigitali(page) {
  const [tuttiR, modelli] = await Promise.all([api('/api/digital/tutti').catch(() => []), api('/api/digital/modelli').then(loc).catch(() => [])]);
  const tutti = tuttiR.sort((a, b) => Number(b.pronto) - Number(a.pronto));
  page.innerHTML = `${head(t('nav.digital'), t('x.app.dg_desc'), `<button class="btn ink" data-nuovo>${icon('plus')}${t('x.app.dg_nuovo')}</button>`)}
    <div class="dig-grid">${tutti.map((d) => { const [st, cl] = statoDigitale(d); return `<div class="dig-card-w"><a class="dig-card" href="#/digital/${enc(d.slug)}">
      ${d.anteprima ? `<img src="${mini(`${raw(d.slug, d.anteprima)}&v=${d.anteprima_v}`)}" alt="" loading="lazy">` : `<span class="dig-vuota">${icon('play')}</span>`}
      <div><h3>${esc(d.nome)}</h3><span class="stato-dig ${cl}">${st}</span></div></a>
      ${d.pronto ? `<button class="btn icon ghost danger dig-cestino" data-elimina="${esc(d.slug)}" data-nome="${esc(d.nome)}" title="${tr('x.app.dg_elimina')}" aria-label="${tr('x.app.dg_elimina_di', { nome: esc(d.nome) })}">${icon('trash')}</button>` : ''}</div>`; }).join('')}
    </div>
    <h2 class="sez-titolo">${t('x.app.modelli_partenza')}</h2>
    <p class="muted">${t('x.app.modelli_partenza_info')}</p>
    ${grigliaModelli(modelli)}`;
  $('[data-nuovo]', page).addEventListener('click', async () => {
    try { const slug = await createGame(t('prog.nuovo_gioco')); location.hash = `#/digital/${slug}`; } catch (e) { toast(e.message, true); }
  });
  $$('[data-elimina]', page).forEach((b) => b.addEventListener('click', () => eliminaDigital(b.dataset.elimina, b.dataset.nome, () => viewDigitali(page))));
  collegaModelli(page, null);
}

/* ---------- Template di gioco "in stile" (template-giochi/: catalogo, guide, copertine) ---------- */
const getJSON = (u, fb) => fetch(u).then((r) => (r.ok ? r.json() : fb)).catch(() => fb);
const getCat = (u, fb) => getJSON(u, fb).then(loc);   // i cataloghi nella lingua di chi guarda
const caricaTG = async () => (S.tg = S.tg || loc(await getJSON('/template-giochi/catalogo.json', { categorie: [], template: [] })));
// copertina del template; finché manca (la genera il proprietario) si vede l'ambiente del suo tema
const copertinaTG = (t, cls = '') => `<img class="tg-cop ${cls}" src="${mini(`/template-giochi/${enc(t.id)}/${enc(t.copertina || 'copertina.png')}`)}" alt="" loading="lazy" data-err="vuota" data-err-classe="dig-vuota tg-cop ${cls}" data-err-testo="${tr('x.app.copertina_arrivo')}" data-riserva="/temi/${enc(t.tema)}/ambiente.png">`;   // copertina → ambiente del tema → riquadro vuoto
const metaTG = (t) => `<p class="tg-num mono" title="${tr('x.app.tg_num', { g: esc(t.giocatori), d: esc(t.durata), p: esc(t.peso) })}">${esc(t.giocatori)} · ${esc(t.durata)} · ${esc(t.peso)}</p>`;
const bottoniTG = (t, dettagli = true) => `<div class="row tg-azioni"><button class="btn ink small" data-usa-tg="${esc(t.id)}">${tr('d.usa_questo_template')}</button>${t.modello_digitale ? `<button class="btn small" data-prova-tg="${esc(t.modello_digitale)}" title="${tr('d.apre_la_partita_d_esempio_contro_l_ai_in')}">${icon('play')}${tr('x.app.prova_partita')}</button>` : ''}${dettagli ? `<a class="btn small" href="#/componenti/template/${enc(t.id)}">${tr('d.dettagli_2')}</a>` : ''}${t.github ? `<a class="btn small" href="${esc(t.github)}" target="_blank" rel="noopener">GitHub</a>` : ''}${t.download ? `<a class="btn small" href="${esc(t.download)}">${tr('d.scarica')}</a>` : ''}</div>`;
const cardTG = (t) => `<article class="tg-card" data-cat="${esc(t.categoria)}" data-q="${esc([t.nome, t.formato, t.genere, t.categoria, t.descrizione, ...(t.ispirato_a || [])].join(' ').toLowerCase())}">
  <a href="#/componenti/template/${enc(t.id)}" tabindex="-1">${copertinaTG(t)}</a>
  <div class="tg-corpo"><h3>${esc(t.nome)}</h3><p class="tg-meta">${esc(t.formato)} · ${esc(t.genere)}</p><p>${esc(t.descrizione)}</p>${bottoniTG(t)}</div></article>`;   // niente riga delle statistiche nelle card (M9, richiesta del proprietario)
/** Galleria con le pillole delle categorie; filtra le card dentro box. */
function galleriaTG(tg) {
  return `<div class="tabs-pill tg-cat" role="tablist"><button role="tab" aria-selected="true" data-cat="">${tr('d.tutte')}</button>${tg.categorie.map((c) => `<button role="tab" aria-selected="false" data-cat="${esc(c.nome || c)}">${esc(c.nome || c)}</button>`).join('')}</div>
    <div class="tg-grid">${tg.template.map(cardTG).join('')}</div>`;
}
function collegaTG(box) {
  $$('.tg-cat [data-cat]', box).forEach((b) => b.addEventListener('click', () => {
    $$('.tg-cat [data-cat]', box).forEach((x) => x.setAttribute('aria-selected', String(x === b)));
    $$('.tg-card', box).forEach((c) => { c.dataset.fuoriCat = b.dataset.cat && c.dataset.cat !== b.dataset.cat ? '1' : ''; c.hidden = c.dataset.fuoriCat === '1' || c.dataset.fuoriRicerca === '1'; });
  }));
  $$('[data-usa-tg]', box).forEach((b) => b.addEventListener('click', () => usaTG(b.dataset.usaTg)));
  // M9: la partita d'esempio del template (digital/giochi/<modello>) si apre contro l'AI
  $$('[data-prova-tg]', box).forEach((b) => b.addEventListener('click', async () => {
    try { await api(`/api/digital/apri?interfaccia=${interfacciaStudio()}&g=${enc(b.dataset.provaTg)}&modo=ai`, { method: 'POST' }); toast(tr('x.app.partita_godot')); } catch (e) { toast(e.message, true); }
  }));
}
/** Usa questo template: gioco nuovo con i campi del template nel brief, chat aperta con il messaggio pronto. */
async function usaTG(id) {
  const t = (await caricaTG()).template.find((x) => x.id === id);
  if (!t) return;
  try {
    const slug = await createGame(tr('tg.mio', { x: t.nome.replace(/^Stile |\s+style$/gi, '') }));   // M61.5: «Stile Root» o «Root style»
    const g = await readJSON(slug, 'gioco.json', {});
    Object.assign(g, { template_gioco: t.id, meccaniche_di_partenza: t.meccaniche, tema: t.tema, stile_carte: t.stile_carte, plancia: t.plancia, tavolo: t.tavolo });
    await write(slug, 'gioco.json', JSON.stringify(g, null, 2) + '\n');
    if (t.modello_digitale) await api(`/api/digital/modello?g=${enc(slug)}&m=${enc(t.modello_digitale)}`, { method: 'POST' }).catch((e) => toast(e.message, true));
    // gli elementi del template vanno subito in digital/aspetto.json (M1): la chat Digital non li richiede
    await api(`/api/digital/scelte?g=${enc(slug)}`, { method: 'POST', body: JSON.stringify({ tema: t.tema, carte: { stile: t.stile_carte, ...(t.mazzo ? { mazzo: t.mazzo } : {}) }, plance: { stile: t.plancia } }) }).catch((e) => toast(e.message, true));
    askAI(slug, tr('x.app.parto_template', { nome: t.nome, id: t.id, mecc: t.meccaniche.join(', '), tema: t.tema, carte: t.stile_carte, plancia: t.plancia, tavolo: t.tavolo }), false);
  } catch (e) { toast(e.message, true); }
}
/** I prompt d'esempio per gli asset: 5 per tema, uno per illustrazione delle carte, copertina e guida dei template. */
async function esempiAsset() {
  if (S.esempi) return S.esempi;
  const [temi, ill, tg] = await Promise.all([getCat('/temi/temi.json', {}), getCat('/componenti/illustrazioni/illustrazioni.json', {}), caricaTG()]);
  const out = [];
  const lista = (v) => (v || []).map((x) => `${x[0]} (${x[1]})`).join('; ');
  for (const t of temi.temi || []) {
    const stile = `Style: ${t.stile}. Palette: ${t.palette}. No text, no letters, no logos.`;
    out.push({ fonte: `tema:${t.id}/ambiente`, gruppo: tr('x.app.es_tema', { nome: t.nome }), nome: tr('d.ambiente_del_tavolo'), tipo: 'tabellone', formato: '16:9', anteprima: `/temi/${t.id}/ambiente.png`, stile: t.stile, prompt: `${t.ambiente}. The center stays calm and empty for the game board. ${stile}` });
    out.push({ fonte: `tema:${t.id}/plancia`, gruppo: tr('x.app.es_tema', { nome: t.nome }), nome: tr('d.materiale_delle_plance'), tipo: 'plancia', formato: tr('x.app.es_1a1_ripetibile'), anteprima: `/temi/${t.id}/plancia.png`, stile: t.stile, prompt: `Seamless tileable texture seen from straight above: ${t.plancia}. ${stile}` });
    out.push({ fonte: `tema:${t.id}/dorso`, gruppo: tr('x.app.es_tema', { nome: t.nome }), nome: tr('d.dorso_delle_carte'), tipo: 'dorso', formato: '5:7', anteprima: `/temi/${t.id}/dorso.png`, stile: t.stile, prompt: `Card back design, symmetrical: ${t.dorso}. ${stile}` });
    out.push({ fonte: `tema:${t.id}/terreni`, gruppo: tr('x.app.es_tema', { nome: t.nome }), nome: tr('x.app.es_terreni'), tipo: 'tessera', formato: tr('x.app.es_foglio'), anteprima: `/temi/${t.id}/terreni.png`, stile: t.stile, prompt: `A 4x2 sheet of 8 square map tiles seen from above, separated by white gutters, in this order: ${lista(t.terreni)}. ${stile}` });
    out.push({ fonte: `tema:${t.id}/segnalini`, gruppo: tr('x.app.es_tema', { nome: t.nome }), nome: tr('x.app.es_segnalini'), tipo: 'segnalino', formato: tr('x.app.es_foglio'), anteprima: `/temi/${t.id}/segnalini.png`, stile: t.stile, prompt: `A 4x2 sheet of 8 game tokens, each on its own flat light grey square (#D0D0D0) on a white sheet, each with a darker outline and a soft shadow, in this order: ${lista(t.segnalini)}. ${stile}` });
  }
  for (const i of ill.illustrazioni || []) out.push({ fonte: `illustrazione:${i.stile}`, gruppo: tr('d.illustrazioni_delle_carte'), nome: tr('x.app.es_come', { soggetto: i.soggetto_it, come: i.come }), tipo: 'carta', formato: tr('x.app.es_soggetto'), anteprima: `/componenti/carte/${i.stile}.png`, stile: i.tratto, prompt: `${i.soggetto}. ${i.tratto}. Square image, the subject inside the central 70%. No text.` });
  for (const t of tg.template || []) out.push({ fonte: `template:${t.id}/copertina`, gruppo: tr('d.template_di_gioco'), nome: tr('x.app.es_copertina', { nome: t.nome }), tipo: 'scatola', formato: '16:10', anteprima: `/template-giochi/${t.id}/${t.copertina || 'copertina.png'}`, anteprima2: `/temi/${t.tema}/ambiente.png`, stile: '', prompt: `${t.prompt_copertina}. 16:10, no text.` });
  return (S.esempi = out);
}
const apriInEditor = (es) => { sessionStorage.setItem('reiner.esempio', JSON.stringify(es)); location.hash = '#/crea/2d/immagine'; };
const copia = async (t) => { try { await navigator.clipboard.writeText(t); toast(tr('d.prompt_copiato')); } catch { toast(tr('d.copia_non_riuscita_selezionalo_e_copialo'), true); } };

/** La galleria dei template a pagina intera (#/componenti/template). */
async function viewGalleriaTG(page) {
  const tg = await caricaTG();
  page.innerHTML = `${head(tr('d.template'), tr('d.giochi_in_stile_pronti_da_cui_partire_me'))}${galleriaTG(tg)}`;
  collegaTG(page);
}
/** Il dettaglio di un template di gioco (#/componenti/template/<id>). */
async function viewDettaglioTG(page, id) {
  const tg = await caricaTG();
  renderTop();   // le briciole ora conoscono il nome del template
  const t = tg.template.find((x) => x.id === id);
  if (!t) { page.innerHTML = `${head(tr('d.template_non_trovato'), '')}<a class="btn" href="#/componenti/template">${tr('d.tutti_i_template')}</a>`; return; }
  S.templates = S.templates || loc(await api('/api/template').catch(() => []));
  const guida = await fetch(`/template-giochi/${enc(t.id)}/${enc(t.guida || 'guida.md')}`).then((r) => (r.ok ? r.text() : '')).catch(() => '');
  const sez10 = (guida.split(/^## /m).find((s) => /^10\b/.test(s)) || '').replace(/^[^\n]*\n/, '').trim();   // §10: il frammento di prompt della guida
  const temi = await getCat('/temi/temi.json', {});
  const tema = (temi.temi || []).find((x) => x.id === t.tema);
  const es = (await esempiAsset()).filter((e) => e.fonte === `template:${t.id}/copertina` || e.fonte.startsWith(`tema:${t.tema}/`));
  if (sez10) es.splice(1, 0, { fonte: `template:${t.id}/guida`, gruppo: tr('d.template_di_gioco'), nome: tr('d.frammento_della_guida_10'), tipo: 'carta', formato: '', stile: sez10, prompt: sez10 });
  // i nomi del catalogo dei componenti (l'id resta nel tooltip)
  const catC = loc(await api('/api/componenti').catch(() => ({})));
  const nomeC = (sez, id) => (catC[sez] || []).find((x) => x.id === id)?.nome || id;
  const comp = (src, nome, sotto, href = '', id = '') => `<figure class="tg-comp"${id ? ` title="${esc(id)}"` : ''}>${href ? `<a href="${href}">` : ''}<img src="${mini(`${src}`)}" alt="" loading="lazy" data-err="vuota" data-err-testo="${tr('tg.anteprima')}">${href ? '</a>' : ''}<figcaption><b>${esc(nome)}</b><span>${esc(sotto)}</span></figcaption></figure>`;
  // la guida con i campioni dei colori accanto ai codici #hex
  const guidaHTML = md(guida.replace(/^# .*\n/, '')).replace(/(#[0-9A-Fa-f]{6})\b/g, '<span class="campione" style="background:$1"></span>$1');
  const correlati = tg.template.filter((x) => x.categoria === t.categoria && x.id !== t.id).slice(0, 3);
  // il mazzo del template, se ne ha uno (campo mazzo = id in digital/componenti/mazzi/mazzi.json): si può ispezionare
  // il tabellone del template (campo tabellone = id in digital/componenti/tabelloni/tabelloni.json); fino a M8 l'anteprima è quella del tipo di base
  const tabellone = t.tabellone ? ((await getCat('/componenti/tabelloni/tabelloni.json', {})).tabelloni || []).find((x) => x.id === t.tabellone) : null;
  const mazzo = t.mazzo ? ((await getCat('/componenti/mazzi/mazzi.json', {})).mazzi || []).find((m) => m.id === t.mazzo) : null;
  page.innerHTML = `<div class="tg-testata">${copertinaTG(t, 'grande')}<div>
      <h1>${esc(t.nome)}</h1><p class="tg-meta">${esc(t.formato)} · ${esc(t.genere)} · ${esc(t.categoria)}</p><p>${esc(t.descrizione)}</p>${metaTG(t)}
      ${(t.ispirato_a || []).length ? `<p class="muted small">${tr('tg.ispirato', { x: esc(t.ispirato_a.join(', ')) })}</p>` : ''}${bottoniTG(t, false)}${riquadroOriginale(t.gioco_originale)}</div></div>
    <h2 class="sez-titolo">${tr('d.cosa_contiene')}</h2>
    <p class="tg-etichetta">${tr('d.meccaniche')}</p>
    <div class="chips">${t.meccaniche.map((m) => `<a class="tag" href="#/meccaniche/${enc(m)}">${esc(S.templates.find((x) => x.id === m)?.nome || m)}</a>`).join('')}</div>
    <p class="tg-etichetta">${tr('d.componenti')}</p>
    <div class="comp-grid tavoli">
      ${comp(`/temi/${enc(t.tema)}/ambiente.png`, tr('x.app.tema_n', { nome: tema?.nome || t.tema }), tema?.atmosfera || '')}
      ${t.stile_carte ? comp(`/componenti/carte/${enc(t.stile_carte)}.png`, tr('x.app.carte_n', { nome: nomeC('carte', t.stile_carte) }), tr('x.app.stile_carte'), '#/componenti', t.stile_carte) : ''}
      ${t.plancia ? comp(`/componenti/plance/${enc(t.plancia)}.png`, tr('x.app.plancia_n', { nome: nomeC('plance', t.plancia) }), tr('x.app.stile_plancia'), '#/componenti', t.plancia) : ''}
      ${tabellone ? comp(`/componenti/tabelloni/anteprime/${enc(tabellone.id)}.png`, tr('x.app.tabellone_n', { nome: tabellone.nome }), tr('x.app.come_lista', { lista: (tabellone.ispirato_a || []).join(', ') }), '#/componenti', tabellone.id).replace('</figcaption>', `<button class="btn small" data-isp-tab="${esc(tabellone.id)}">${tr('d.ispeziona')}</button></figcaption>`) : ''}
      ${t.tavolo ? comp(`/componenti/tavoli/${enc(t.tavolo)}.png`, tr('x.app.tavolo_n', { nome: nomeC('tavoli', t.tavolo) }), tr('x.app.tavolo_mappa'), '#/componenti', t.tavolo) : ''}
      ${t.tavolo_mercato ? comp(`/componenti/tavoli/${enc(t.tavolo_mercato)}.png`, tr('x.app.secondo_tavolo_n', { nome: nomeC('tavoli', t.tavolo_mercato) }), tr('x.app.secondo_tavolo'), '#/componenti', t.tavolo_mercato) : ''}
      ${mazzo ? `<figure class="tg-comp"><img src="${mini(`/componenti/mazzi/anteprime/${enc(mazzo.id)}.png`)}" alt="" loading="lazy"><figcaption><b>${tr('x.app.mazzo_n', { nome: esc(mazzo.nome) })}</b><span>mazzo: ${esc(mazzo.id)}</span><button class="btn small" data-ispeziona="${esc(mazzo.id)}">${tr('d.ispeziona')}</button></figcaption></figure>` : ''}
      ${t.modello_digitale ? `<figure class="tg-comp">${`<img src="${mini(`/modelli/${enc(t.modello_digitale)}.png`)}" alt="" loading="lazy">`}<figcaption><b>${tr('d.modello_giocabile')}</b><span>${esc(t.modello_digitale)}</span><button class="btn small" data-prova="${esc(t.modello_digitale)}">${icon('play')}${tr('x.app.prova')}</button></figcaption></figure>` : ''}
    </div>
    <h2 class="sez-titolo">${tr('d.guida_grafica')}</h2>
    ${guida ? `<div class="panel prose">${guidaHTML}</div>` : `<p class="hint">${tr('d.la_guida_grafica_di_questo_template_arri')}</p>`}
    <h2 class="sez-titolo">${tr('d.prompt_per_gli_asset')}</h2>
    <div class="tg-prompt">${es.map((e, i) => `<div class="panel"><b>${esc(e.nome)}</b> <span class="muted small">${esc(e.formato || '')}</span><pre>${esc(e.prompt)}</pre><div class="row"><button class="btn small" data-copia="${i}">${icon('note')}${tr('x.app.copia')}</button><button class="btn small" data-editor="${i}">${tr('d.apri_nell_editor_degli_asset')}</button></div></div>`).join('')}</div>
    ${correlati.length ? `<h2 class="sez-titolo">${tr('d.template_correlati')}</h2><div class="tg-grid">${correlati.map(cardTG).join('')}</div>` : ''}`;
  collegaTG(page);
  $$('[data-copia]', page).forEach((b) => b.addEventListener('click', () => copia(es[Number(b.dataset.copia)].prompt)));
  $$('[data-editor]', page).forEach((b) => b.addEventListener('click', () => apriInEditor(es[Number(b.dataset.editor)])));
  $$('[data-prova]', page).forEach((b) => b.addEventListener('click', async () => { try { await api(`/api/digital/apri?interfaccia=${interfacciaStudio()}&g=${enc(b.dataset.prova)}&modo=ai`, { method: 'POST' }); toast(tr('d.il_modello_si_apre_in_una_finestra_di_go')); } catch (e) { toast(e.message, true); } }));
  $('[data-ispeziona]', page)?.addEventListener('click', () => ispezionaMazzo(mazzo));
  $('[data-isp-tab]', page)?.addEventListener('click', () => ispezionaTabellone(tabellone));
}

/** Il catalogo dei componenti della versione digital: pezzi 3D, stili di carte, tavoli e mappe (digital/componenti/). */
async function viewComponenti(page) {
  const [c, tg] = await Promise.all([api('/api/componenti').then(loc).catch(() => ({ pezzi: [], carte: [], tavoli: [] })), caricaTG()]);
  const temi = (await getCat('/temi/temi.json', {})).temi || [];
  const mazzi = (await getCat('/componenti/mazzi/mazzi.json', {})).mazzi || [];   // i mazzi a tema per i giochi di prese (digital/componenti/mazzi/)
  const src = (ref) => `/componenti/${ref.replace('componente:', '')}.png`;
  // un tema senza ambiente.png (asset non ancora generati) mostra il riquadro vuoto del tavolo
  const q = (x) => `data-q="${esc([x.nome, x.come, x.per, x.uso, x.id].filter(Boolean).join(' ').toLowerCase())}"`;
  const chiuse = chiuseDi('componenti');
  const sezioni = [];   // [id, titolo, html, quanti]: l'ordine della pagina e delle pillole in alto
  const sez = (id, titolo, classe, voci, fig) => sezioni.push([id, titolo, `<div class="comp-grid ${classe}">${voci.map(fig).join('')}</div>`, voci.length]);
  sezioni.push(['template', tr('d.template'), `${galleriaTG(tg)}<p style="margin-top:10px"><a href="#/componenti/template">${tr('d.apri_la_galleria_dei_template')}</a></p>`, (tg.template || []).length]);
  sez('carte', tr('d.stili_delle_carte'), 'carte', c.carte, (x) => `<figure ${q(x)}><img src="${mini(`${src(x.immagine)}`)}" alt="" loading="lazy"><figcaption><b>${esc(x.nome)}</b><span>${esc(x.come)}</span><code>${esc(x.id)}</code></figcaption></figure>`);
  const comp_mazzo = (x) => `${tr('x.app.mazzo_semi', { n: x.semi.length })}, ${(x.valori || []).join('-')}${x.speciali ? ` + ${x.speciali.nome} ${(x.speciali.valori || []).join('-')}` : ''}`;
  sez('mazzi', tr('d.mazzi'), 'carte', mazzi, (x) => `<figure ${q({ nome: x.nome, come: (x.ispirato_a || []).join(' '), per: x.semi.map((s) => s[0]).join(' '), id: x.id })}><div class="mazzo-fig"><img src="${mini(`/componenti/mazzi/anteprime/${enc(x.id)}.png`)}" alt="" loading="lazy"><img class="mazzo-dorso" src="${mini(`/componenti/mazzi/${enc(x.dorso || '')}`)}" alt="${tr('x.app.dorso')}" title="${tr('d.dorso_2')}" loading="lazy" data-err="togli"></div><figcaption><b>${esc(x.nome)}</b><span>${tr('x.app.come_lista', { lista: esc((x.ispirato_a || []).join(', ')) })} · ${esc(comp_mazzo(x))}</span><code>mazzo: ${esc(x.id)}</code><button class="btn small" type="button" data-ispeziona="${esc(x.id)}">${tr('d.ispeziona')}</button></figcaption></figure>`);
  const tabelloni = (await getCat('/componenti/tabelloni/tabelloni.json', {})).tabelloni || [];
  sez('tabelloni', tr('d.tabelloni'), 'tavoli', tabelloni, (x) => `<figure ${q({ nome: x.nome, come: (x.ispirato_a || []).join(' '), per: x.tipo_base, id: x.id })}><img src="${mini(`/componenti/tabelloni/anteprime/${enc(x.id)}.png`)}" alt="" loading="lazy" data-err="vuota" data-err-testo="${tr('tg.asset')}"><figcaption><b>${esc(x.nome)}</b><span>${tr('x.app.come_lista', { lista: esc((x.ispirato_a || []).join(', ')) })} · ${esc(x.giocatori || '')}</span><code>tabellone: ${esc(x.id)}</code><button class="btn small" type="button" data-isp-tab="${esc(x.id)}">${tr('d.ispeziona')}</button></figcaption></figure>`);
  sez('plance', tr('d.stili_delle_plance'), 'tavoli', c.plance || [], (x) => `<figure ${q(x)}><img src="${mini(`${src(x.immagine)}`)}" alt="" loading="lazy"><figcaption><b>${esc(x.nome)}</b><span>${esc(x.come)} · ${esc(x.per)}</span><code>${esc(x.id)}</code></figcaption></figure>`);
  sez('temi', tr('d.temi'), 'tavoli', temi, (x) => `<figure ${q({ nome: x.nome, come: x.ambientazione, per: (x.giochi || []).join(' '), uso: x.atmosfera, id: x.id })}><img src="${mini(`/temi/${enc(x.id)}/ambiente.png`)}" alt="" loading="lazy" data-err="vuota" data-err-testo="${tr('tg.asset')}"><figcaption><b>${esc(x.nome)}</b><span>${esc(x.atmosfera)} · ${esc((x.giochi || []).join(', '))}</span><code>${esc(x.id)}</code></figcaption></figure>`);
  const [vesti, mat] = await cataloghiVesti();   // M76.4
  const figVeste = (x) => `<figure ${q({ ...x, come: x.famiglia })}><img src="${mini(x.img)}" alt="" loading="lazy"><figcaption><b>${esc(x.nome)}</b>${x.famiglia ? `<span>${tr(`ve.f.${x.famiglia}`)}</span>` : ''}<code>${esc(x.id)}</code></figcaption></figure>`;
  if (vesti.length) sez('vesti', tr('ve.vesti'), 'tavoli', vesti, figVeste);
  if (mat.length) sez('materiali', tr('ve.materiali'), 'tavoli', mat, figVeste);
  sez('tavoli', tr('d.tavoli_e_mappe'), 'tavoli', c.tavoli, (x) => `<figure ${q(x)}><img src="${mini(`${src(x.immagine)}`)}" alt="" loading="lazy"><figcaption><b>${esc(x.nome)}</b><span>${esc(x.come)}</span><code>${esc(x.id)}</code></figcaption></figure>`);
  c.pezzi.forEach((cat, i) => sez(`pezzi-${i}`, cat.categoria, 'pezzi', cat.voci, (x) => `<figure title="${esc(x.uso)}" ${q({ ...x, come: cat.categoria })}><img src="${mini(`${src(x.immagine)}`)}" alt="" loading="lazy"><figcaption><b>${esc(x.nome)}</b><code>${esc(x.id)}</code></figcaption></figure>`));
  page.innerHTML = `${head(tr('d.componenti'), tr('d.tutto_quello_che_puo_comparire_sul_tavol'))}
    <nav class="comp-salti" aria-label="${tr('d.sezioni')}">${sezioni.map(([id, t]) => `<a class="tag" href="#/componenti" data-salta="${id}">${esc(t)}</a>`).join('')}</nav>
    <div class="row" style="margin:16px 0"><label class="search">${icon('search')}<input type="search" aria-label="${tr('d.cerca_componenti_e_template')}" data-cerca></label><span class="hint mono" data-n></span></div>
    ${linkTutte()}${sezioni.map(([id, t, html, n]) => sezRichiudibile(chiuse, id, t, n, html)).join('')}
    <p class="muted" data-vuoto hidden>${tr('d.nessun_componente_trovato')}</p>`;
  collegaTG(page);
  // M51.9: ogni sezione si richiude dalla freccia accanto al titolo; il catalogo è unico, lo stato anche
  const apri = collegaRichiudibili(page, 'componenti');
  $$('[data-ispeziona]', page).forEach((b) => b.addEventListener('click', () => ispezionaMazzo(mazzi.find((m) => m.id === b.dataset.ispeziona))));
  $$('[data-isp-tab]', page).forEach((b) => b.addEventListener('click', () => ispezionaTabellone(tabelloni.find((t) => t.id === b.dataset.ispTab))));
  $$('[data-salta]', page).forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); apri(a.dataset.salta, true); $(`#sez-${a.dataset.salta}`, page).scrollIntoView({ behavior: 'smooth', block: 'start' }); }));
  // la pillola della sezione in vista è attiva
  const attiva = (id) => $$('[data-salta]', page).forEach((a) => a.setAttribute('aria-current', String(a.dataset.salta === id)));
  // è attiva l'ultima sezione la cui cima ha superato il bordo alto (più un margine)
  const main = $('#main');
  const segui = () => {
    const bordo = main.getBoundingClientRect().top + 120;
    const visibili = $$('.comp-sez:not([hidden])', page);
    const infondo = main.scrollTop + main.clientHeight >= main.scrollHeight - 4;   // a fondo pagina l'ultima sezione non arriva in cima
    const passate = infondo ? visibili : visibili.filter((s) => s.getBoundingClientRect().top <= bordo);
    attiva((passate.at(-1) || $('.comp-sez', page)).id.replace('sez-', ''));
  };
  main.addEventListener('scroll', segui, { passive: true });
  window.addEventListener('hashchange', () => main.removeEventListener('scroll', segui), { once: true });
  segui();
  const cerca = $('[data-cerca]', page), n = $('[data-n]', page);
  const filtra = () => {
    page.classList.toggle('cercando', Boolean(cerca.value.trim()));   // cercando, anche le sezioni chiuse mostrano i risultati
    // senza la vocale finale «dado» trova anche «dadi», «carta» anche «carte»
    const parole = cerca.value.trim().toLowerCase().split(/\s+/).filter(Boolean).map((p) => (p.length > 3 ? p.replace(/[aeio]$/, '') : p));
    const ok = (el) => parole.every((p) => el.dataset.q.includes(p));
    $$('.comp-grid figure', page).forEach((el) => { el.hidden = !ok(el); });
    $$('.tg-card', page).forEach((el) => { el.dataset.fuoriRicerca = ok(el) ? '' : '1'; el.hidden = el.dataset.fuoriRicerca === '1' || el.dataset.fuoriCat === '1'; });
    $$('.comp-sez', page).forEach((s) => { s.hidden = !$$('figure, .tg-card', s).some((el) => !el.hidden); });
    const tot = $$('.comp-grid figure:not([hidden]), .tg-card:not([hidden])', page).length;
    n.textContent = tr('comp.n', { n: tot });
    $('[data-vuoto]', page).hidden = tot > 0;
  };
  cerca.addEventListener('input', filtra); filtra();
}

/** Le schede dei modelli di partenza (digital/modelli.json), con anteprima, «Prova» e «Usa». */
function grigliaModelli(modelli, conUsa = true) {
  return `<div class="dig-grid modelli">${modelli.map((m) => `<div class="dig-card modello">
    <img src="${mini(`/modelli/${enc(m.id)}.png`)}" alt="" loading="lazy">
    <div><h3>${esc(m.nome)}</h3><span class="stato-dig vuoto">${esc(m.genere)}</span><p class="muted small">${tr('tg.come', { come: esc(m.come), g: `<span class="mono">${esc(m.giocatori)}</span>` })}</p><p class="small">${esc(m.descrizione)}</p>
    <div class="row"><button class="btn small" data-prova="${esc(m.id)}">${icon('play')}${tr('x.app.prova')}</button>${conUsa ? `<button class="btn ink small" data-usa="${esc(m.id)}" data-nome-m="${esc(m.nome)}">${tr('d.usa_come_base')}</button>` : ''}</div></div></div>`).join('')}</div>`;
}
/** Collega i bottoni dei modelli: Prova apre il modello in Godot; Usa lo copia nel progetto g (o in un progetto nuovo). */
function collegaModelli(box, g, dopo) {
  $$('[data-prova]', box).forEach((b) => b.addEventListener('click', async () => {
    try { await api(`/api/digital/apri?interfaccia=${interfacciaStudio()}&g=${enc(b.dataset.prova)}&modo=ai`, { method: 'POST' }); toast(tr('d.il_modello_si_apre_in_una_finestra_di_go')); } catch (e) { toast(e.message, true); }
  }));
  $$('[data-usa]', box).forEach((b) => b.addEventListener('click', async () => {
    try {
      let slug = g?.slug;
      if (slug) {
        const st = await api(`/api/digital?g=${enc(slug)}`);
        if (st.pronto && await scegli(tr('tg.riparti', { x: b.dataset.nomeM }), tr('tg.riparti.testo'), [{ id: 'si', testo: tr('d.riparti_dal_modello'), pericolo: true }]) !== 'si') return;
      } else slug = await createGame(b.dataset.nomeM);
      toast(tr('d.copio_il_modello_e_il_computer_lo_prova'));
      await api(`/api/digital/modello?g=${enc(slug)}&m=${enc(b.dataset.usa)}`, { method: 'POST' });
      if (dopo) dopo(b.dataset.usa, b.dataset.nomeM); else location.hash = `#/digital/${slug}`;
    } catch (e) { toast(e.message, true); }
  }));
}
/** Elimina la versione digital di un progetto: solo i file del gioco digitale, o anche la chat Digital. */
async function eliminaDigital(slug, nome, dopo) {
  const scelta = await scegli(tr('tg.elimina', { x: nome }), tr('tg.elimina.testo'),
    [{ id: 'solo', testo: tr('d.elimina'), pericolo: true }, { id: 'chat', testo: tr('d.elimina_anche_la_chat_digital'), pericolo: true }]);
  if (!scelta) return;
  try { await api(`/api/digital?g=${enc(slug)}${scelta === 'chat' ? '&chat=1' : ''}`, { method: 'DELETE' }); toast(tr('x.app.versione_cestino')); dopo?.(); } catch (e) { toast(e.message, true); }
}

/** Richiesta 22: il prototipo parte chiaro o scuro come lo studio ("sistema" si risolve qui). */
function interfacciaStudio() {
  const t = localStorage.getItem('reiner.tema') || 'sistema';
  return t === 'sistema' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'scuro' : 'chiaro') : t;
}

/** La pagina Digital divisa: il divisore si trascina (o frecce da tastiera), i bottoni mostrano solo la chat, entrambi o solo il gioco.
 *  La scelta resta per ogni gioco (localStorage: solo una comodità di chi guarda). */
function vistaDivisa(el, slug) {
  const chiave = `reiner-vista-${slug}`;
  let st = { vista: 'entrambi', larghezza: 0 };
  try { st = { ...st, ...JSON.parse(localStorage.getItem(chiave) || '{}') }; } catch { /* storage non disponibile */ }
  const salva = () => { try { localStorage.setItem(chiave, JSON.stringify(st)); } catch { /* idem */ } };
  const applica = () => {
    el.dataset.vista = st.vista;
    if (st.larghezza) el.style.setProperty('--lov-chat', `${st.larghezza}px`); else el.style.removeProperty('--lov-chat');
    $$('[data-vista]', seg).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.vista === st.vista)));
  };
  // i bottoni vanno nella barra in alto (il contenitore della pagina taglia quello che esce): via quando si cambia pagina
  const seg = $('.lov-viste', el), bar = $('.topbar');
  if (bar) { $$('.lov-viste', bar).forEach((x) => x.remove()); bar.append(seg); addEventListener('hashchange', () => seg.remove(), { once: true }); }
  const limita = (w) => Math.round(Math.max(240, Math.min(el.getBoundingClientRect().width - 320, w)));
  $$('[data-vista]', seg).forEach((b) => b.addEventListener('click', () => { st.vista = b.dataset.vista; applica(); salva(); }));
  const div = $('.lov-divisore', el);
  div.addEventListener('pointerdown', (e) => {
    e.preventDefault(); div.setPointerCapture(e.pointerId); el.classList.add('trascina');
    const x0 = el.getBoundingClientRect().left;
    const muovi = (ev) => { st.larghezza = limita(ev.clientX - x0); applica(); };
    const fine = () => { el.classList.remove('trascina'); div.removeEventListener('pointermove', muovi); salva(); };
    div.addEventListener('pointermove', muovi);
    div.addEventListener('pointerup', fine, { once: true });
    div.addEventListener('pointercancel', fine, { once: true });
  });
  div.addEventListener('keydown', (e) => {
    if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    e.preventDefault();
    st.larghezza = limita((st.larghezza || $('.lov-chat', el).getBoundingClientRect().width) + (e.key === 'ArrowRight' ? 32 : -32));
    applica(); salva();
  });
  div.addEventListener('dblclick', () => { st.larghezza = 0; applica(); salva(); });
  applica();
}

/** M30.3: la griglia dei ritagli delle carte di un mockup. Si sceglie una carta, si vede la sua pagina con il riquadro:
 *  si trascinano gli angoli (o tutto il riquadro) e si salva; il server rifà il ritaglio dal PDF. */
async function apriRitagli(slug) {
  const r = await api(`/api/carte/ritagli?g=${enc(slug)}`).catch((e) => { toast(e.message, true); return null; });
  if (!r) return;
  let v = Date.now();
  const dlg = document.createElement('dialog');
  dlg.className = 'ritagli';
  document.body.append(dlg);
  dlg.addEventListener('close', () => dlg.remove());
  const griglia = () => {
    dlg.innerHTML = `<header><h2>${tr('d.ritagli_delle_carte')}</h2><p class="hint">${tr('x.app.ritagli_info', { n: r.carte.length })}</p><button class="btn small ghost" data-chiudi>${tr('d.chiudi')}</button></header>
      <div class="rit-griglia">${r.carte.map((c, i) => `<button type="button" data-carta="${i}"><img loading="lazy" src="${raw(slug, `digital/immagini/carte/${c.file}`)}&v=${v}" alt=""><span>${esc(c.titolo || c.file)}</span></button>`).join('')}</div>`;
    $('[data-chiudi]', dlg).addEventListener('click', () => dlg.close());
    $$('[data-carta]', dlg).forEach((b) => b.addEventListener('click', () => editor(Number(b.dataset.carta))));
  };
  const editor = async (i) => {
    const c = r.carte[i];
    const pag = await api(`/api/carte/pagina?g=${enc(slug)}&n=${c.pagina}`, { method: 'POST' }).catch((e) => { toast(e.message, true); return null; });
    if (!pag) return;
    const [W, H] = r.misure[c.pagina - 1];
    let q = [c.rect[0] / W, c.rect[1] / H, c.rect[2] / W, c.rect[3] / H];   // il riquadro in frazioni della pagina
    dlg.innerHTML = `<header><h2>${esc(c.titolo || c.file)}</h2><p class="hint">${tr('d.trascina_gli_angoli_o_il_riquadro_intero')}</p></header>
      <div class="rit-pagina"><img src="${raw(slug, pag.file)}" alt="${tr('x.app.pagina_mockup', { n: c.pagina })}" draggable="false"><div class="rit-box" data-box>${['nw', 'ne', 'sw', 'se'].map((h) => `<i data-h="${h}"></i>`).join('')}</div></div>
      <footer><button class="btn small ghost" data-indietro>${tr('d.indietro')}</button><button class="btn small ink" data-salva>${tr('d.salva_il_ritaglio')}</button></footer>`;
    const area = $('.rit-pagina', dlg), box = $('[data-box]', dlg);
    const metti = () => Object.assign(box.style, { left: `${q[0] * 100}%`, top: `${q[1] * 100}%`, width: `${(q[2] - q[0]) * 100}%`, height: `${(q[3] - q[1]) * 100}%` });
    metti();
    box.addEventListener('pointerdown', (e) => {
      e.preventDefault(); box.setPointerCapture(e.pointerId);
      const h = e.target.dataset.h || 'tutto', q0 = [...q], a = area.getBoundingClientRect(), x0 = e.clientX, y0 = e.clientY;
      const muovi = (ev) => {
        const dx = (ev.clientX - x0) / a.width, dy = (ev.clientY - y0) / a.height, cl = (x) => Math.min(1, Math.max(0, x));
        if (h === 'tutto') { const w = q0[2] - q0[0], hh = q0[3] - q0[1]; const nx = cl(q0[0] + dx), ny = cl(q0[1] + dy); q = [Math.min(nx, 1 - w), Math.min(ny, 1 - hh), Math.min(nx, 1 - w) + w, Math.min(ny, 1 - hh) + hh]; }
        else {
          q = [...q0];
          if (h.includes('w')) q[0] = cl(Math.min(q0[0] + dx, q[2] - 0.02)); else q[2] = cl(Math.max(q0[2] + dx, q[0] + 0.02));
          if (h.includes('n')) q[1] = cl(Math.min(q0[1] + dy, q[3] - 0.02)); else q[3] = cl(Math.max(q0[3] + dy, q[1] + 0.02));
        }
        metti();
      };
      box.addEventListener('pointermove', muovi);
      box.addEventListener('pointerup', () => box.removeEventListener('pointermove', muovi), { once: true });
    });
    $('[data-indietro]', dlg).addEventListener('click', griglia);
    $('[data-salva]', dlg).addEventListener('click', async () => {
      const rect = [q[0] * W, q[1] * H, q[2] * W, q[3] * H];
      try {
        await api(`/api/carte/ritaglia?g=${enc(slug)}`, { method: 'POST', body: JSON.stringify({ file: c.file, rect }) });
        c.rect = rect; v = Date.now(); toast(tr('d.ritaglio_salvato_il_gioco_lo_usa_al_pros')); griglia();
      } catch (e) { toast(e.message, true); }
    });
  };
  griglia();
  dlg.showModal();
}

/** Un progetto in Digital version: chat a sinistra, il gioco a destra (versione web giocabile o anteprima), comandi in alto. */

async function viewDigital(page, g) {
  $('#main').classList.add('flush');
  page.innerHTML = `<div class="lovable"><section class="lov-chat"><div class="page" data-chat></div></section><div class="lov-divisore" role="separator" aria-orientation="vertical" aria-label="${t('x.app.larghezza_chat')}" tabindex="0" title="${t('x.app.trascina_allargare')}"></div><section class="lov-anteprima" data-anteprima></section>
    <div class="seg lov-viste" role="group" aria-label="${t('x.app.cosa_vedere')}">${[['chat', t('x.app.solo_chat')], ['entrambi', t('x.app.chat_e_gioco')], ['gioco', t('x.app.solo_gioco')]].map(([k, t]) => `<button type="button" data-vista="${k}">${t}</button>`).join('')}</div></div>`;
  vistaDivisa($('.lovable', page), g.slug);
  const box = $('[data-anteprima]', page);
  let chat = null, verificando = false;
  let attesaWeb = 0;
  // la versione web si sta facendo: si ridisegna solo quando arriva l'anteprima o il gioco
  const guardaWeb = async (v) => {
    if (!page.isConnected) return;
    const d = await api(`/api/digital?g=${enc(g.slug)}`).catch(() => null);
    if (!d || (d.in_preparazione && !d.web_qui && d.anteprima_v === v)) { attesaWeb = setTimeout(guardaWeb, 3000, v); return; }
    paint();
  };
  let ultimaAnteprima = null;   // quando l'anteprima cambia (dopo un cambio di componente) entra con una dissolvenza breve
  const modelli = await api('/api/digital/modelli').then(loc).catch(() => []);
  const azione = async (url, msg) => { try { const r = await api(url, { method: 'POST' }); if (msg) toast(msg); return r; } catch (e) { toast(e.message, true); return null; } };
  const paint = async () => {
    const d = await api(`/api/digital?g=${enc(g.slug)}`).catch(() => ({ file: [], pronto: false }));
    const v = d.verifica;
    const [st, cl] = verificando ? [t('x.app.provando'), 'vuoto'] : statoDigitale(d);
    const errori = v && !v.ok ? [...(v.risultato?.errori || []), ...(v.errori_script || [])].slice(0, 8) : [];
    const disab = d.pronto && v?.ok ? '' : 'disabled';
    const secondari = (cl) => `<button class="btn small ${cl}" data-modelli title="${tr('x.app.riparti_genere')}">${tr('x.app.modelli')}</button>`;
    box.innerHTML = `<div class="lov-barra">
        <b>${esc(nomeGioco(g))}</b><span class="stato-dig ${cl}">${verificando ? '<span class="dots"><i></i><i></i><i></i></span>' : ''}${st}</span><span class="spacer"></span>
        ${d.web ? `<button class="btn small" data-apri-web aria-label="${t('x.app.apri_web')}" title="${location.origin}/gioca/${g.slug}/${d.web_data ? ` · ${t('x.app.versione_web_del', { data: new Date(d.web_data).toLocaleString(locale(), { dateStyle: 'short', timeStyle: 'short' }) })}` : ''}">${icon('link-esterno')}<span class="lov-lbl">${t('x.app.apri_web')}</span></button><button class="btn small" data-apri-intero title="${t('x.app.schermo_intero')} · F">${ICONA_FS(false)}<span class="lov-lbl">${t('x.app.schermo_intero')}</span></button>` : ''}
        ${d.pronto ? `<a class="btn small" href="#/ai-playtest/${enc(g.slug)}/allena" title="${esc(t('ia.allena_le_ai'))}">${icon('bot')}<span class="lov-lbl">${t('ia.allena_le_ai')}</span></a>` : ''}
        ${d.pronto && S.imp?.online ? `<button class="btn small" data-crea-link title="${tr('lk.crea_per_editore')}">${icon('link')}<span class="lov-lbl">${tr('lk.crea_per_editore')}</span></button><span data-riassunto-link></span><a class="btn small" href="#/vetrina/${enc(g.slug)}" title="${tr('x.app.vetrina_titolo')}">${icon('image')}<span class="lov-lbl">${tr('x.app.vetrina')}</span></a>` : ''}
        ${secondari('lov-sec')}
        <details class="lov-altro"><summary class="btn small" aria-label="${tr('x.app.altro')}" title="${tr('x.app.altro')}">⋯</summary><div class="lov-pop">${secondari('lov-sec')}
        ${d.ritagli ? `<button class="btn small" data-ritagli>${tr('x.app.ritagli_carte')}</button>` : ''}
        ${d.pronto ? `<button class="btn small" data-partite>${tr('x.app.partite_giocate')}</button>` : ''}
        ${d.collezioni ? `<fieldset class="lov-coll" data-coll><legend>${tr('x.app.carte_nel_mazzo')}</legend>${[{ id: 'base', nome: tr('x.app.carte_senza_coll') }, ...d.collezioni].map((c) => `<label><input type="checkbox" value="${esc(c.id)}"${!d.nel_mazzo.length || d.nel_mazzo.includes(c.id) ? ' checked' : ''}>${esc(c.nome)}</label>`).join('')}</fieldset>` : ''}
        ${typeof d.suoni === 'boolean' ? `<fieldset class="lov-coll"><label><input type="checkbox" data-suoni${d.suoni ? ' checked' : ''}>${t('su.titolo')}</label><p class="lov-suoni-info">${t('su.info')}</p></fieldset>` : ''}
        ${d.pronto ? `<button class="btn small ghost danger lov-elimina" data-elimina-dig>${icon('trash')}${tr('x.app.elimina_digital')}</button>` : ''}</div></details></div>
      <div class="comp-gettoni" data-gettoni aria-label="${t('x.app.componenti_del_gioco')}"></div>
      ${d.web && (d.web_vecchia || d.da_applicare) ? `<p class="lov-nota lov-da-applicare">${icon('alert')}${t('x.app.modifiche_non_nel_gioco')} <button type="button" class="btn small" data-applica>${t('x.app.aggiorna_gioco')}</button></p>` : ''}${d.in_preparazione && !d.web_qui ? `<p class="lov-nota" role="status"><span class="dots"><i></i><i></i><i></i></span> ${tr('dig.preparo_web')}</p>` : ''}<div class="lov-schermo">${d.web && d.web_qui ? `<iframe src="/gioca/${enc(g.slug)}/?interfaccia=${interfacciaStudio()}&designer=1" title="${t('x.app.versione_digital_di', { nome: esc(nomeGioco(g)) })}" allow="fullscreen"></iframe>`
        : d.anteprima ? `<img${ultimaAnteprima !== null && ultimaAnteprima !== d.anteprima_v ? ' class="dissolvi"' : ''} src="${raw(g.slug, d.anteprima)}&v=${d.anteprima_v}" alt="${t('x.app.anteprima_digital_di', { nome: esc(nomeGioco(g)) })}">`
        : d.in_preparazione ? '<div class="lov-vuoto"></div>'
        : `<div class="lov-vuoto lov-modelli"><h2>${t('x.app.da_dove_parti')}</h2><p>${t('x.app.da_dove_parti_info')}</p>${grigliaModelli(modelli)}</div>`}</div>
      ${errori.length ? `<div class="lov-errori"><b>${icon('alert')}${t('x.app.da_correggere')}</b><ul>${errori.map((e) => `<li>${esc(e)}</li>`).join('')}</ul><button class="btn small" data-correggi>${t('x.app.chiedi_correggere')}</button></div>` : ''}
      <p class="lov-nota">${d.web ? notaWeb(d, g)
        : d.anteprima ? t('x.app.anteprima_info')
        : ''} ${d.modelli_web ? '' : t('x.app.servono_modelli')}</p>`;
    if (d.anteprima) ultimaAnteprima = d.anteprima_v;
    clearTimeout(attesaWeb);
    if (d.in_preparazione && !d.web_qui) attesaWeb = setTimeout(guardaWeb, 3000, d.anteprima_v);
    // la fila delle schede: sfumatura a destra finché c'è altro da scorrere
    const fila = $('[data-gettoni]', box);
    const sfuma = () => fila.classList.toggle('piu', fila.scrollLeft + fila.clientWidth < fila.scrollWidth - 1);
    fila.addEventListener('scroll', sfuma, { passive: true });
    new ResizeObserver(sfuma).observe(fila);
    Promise.resolve(gettoniComponenti(fila, g, () => { if (d.pronto) verifica(); })).then(sfuma);
    // M36.1: niente Verifica a mano (costava token e bloccava): la verifica resta automatica dopo le modifiche
    // M36.2: il gioco dell'anteprima a tutto schermo
    // M20.1: le scelte fatte nel menu dell'anteprima (giocatori, livello, personas) le scrive Godot web nel localStorage
    const scelte = () => { try { const s = localStorage.getItem(`reiner-scelte-${g.slug}`); return s ? `&scelte=${enc(s)}` : ''; } catch { return ''; } };
    // la finestra si apre subito (i browser bloccano quelle aperte dopo un'attesa), poi riceve il link aggiornato
    // M59.9: la scheda mostra subito l'attesa (mai bianca) e, se qualcosa va storto, l'errore; «Schermo intero» = la stessa pagina a tutto schermo
    const apriWeb = (intero) => async () => {
      const w = window.open(`/attesa-web.html?nome=${enc(nomeGioco(g))}`, '_blank');
      const q = `interfaccia=${interfacciaStudio()}&designer=1${scelte()}${intero ? '&schermo=intero' : ''}`;   // M40.5: il designer vede Modifica anche nel link aperto
      const errore = (m) => { if (w) w.location = `/attesa-web.html?errore=${enc(m)}&g=${enc(g.slug)}&q=${enc(q)}`; toast(m, true); };
      try {
        if (!(await applicaPrima(g.slug, d, true))) { errore(t('x.app.non_aggiornato_modifiche')); return; }
        const r = await api(`/api/digital/web?g=${enc(g.slug)}`, { method: 'POST' });
        if (w) w.location = `${r.link}${r.link.includes('?') ? '&' : '?'}${q}`;   // M59.10: /motore/?pacchetto=… oppure /gioca/<g>/ (server non ancora riavviato)
        if (r.rifatta) paint();
      } catch (e) { errore(e.message); }
    };
    $('[data-apri-web]', box)?.addEventListener('click', apriWeb(false));
    $('[data-apri-intero]', box)?.addEventListener('click', apriWeb(true));
    // l'anteprima nella scheda: se la build è vecchia si rifà da sola, poi si ridisegna
    // M40.1: niente rifacimenti in background; "Aggiorna il gioco" (o Prova il gioco, Gioca) applica le modifiche una volta
    $('[data-applica]', box)?.addEventListener('click', async () => { if (await applicaPrima(g.slug, d)) paint(); });
    collegaModelli(box, g, (id, nome) => { paint(); chat?.scrivi(t('x.app.partito_modello', { nome, id })); });
    $('[data-ritagli]', box)?.addEventListener('click', () => apriRitagli(g.slug));
    // M57.8c: quali collezioni di carte vanno nel mazzo della Digital (tutte spuntate = nessun filtro)
    $('[data-coll]', box)?.addEventListener('change', async (e) => {
      const tutte = [...$('[data-coll]', box).querySelectorAll('input')], scelte = tutte.filter((x) => x.checked).map((x) => x.value);
      if (!scelte.length) { e.target.checked = true; toast(t('x.app.serve_collezione'), true); return; }
      try { await api(`/api/digital/scelte?g=${enc(g.slug)}`, { method: 'POST', body: JSON.stringify({ tavolo: { collezioni: scelte.length === tutte.length ? [] : scelte } }) }); }
      catch (err) { toast(err.message, true); return; }
      if (d.pronto) verifica();   // il mazzo cambia: si riprova e si riesporta, come dopo un cambio di componente
    });
    $('[data-suoni]', box)?.addEventListener('change', async (e) => {   // M77.3: niente verifica, le regole non cambiano; "Aggiorna il gioco" lo porta nell'anteprima
      try { await accendiSuoni(g.slug, api, e.target.checked); } catch (err) { e.target.checked = !e.target.checked; toast(err.message, true); return; }
      paint();
    });
    $$('[data-modelli]', box).forEach((b) => b.addEventListener('click', () => { box.querySelector('.lov-schermo').innerHTML = `<div class="lov-vuoto lov-modelli"><h2>${t('x.app.modelli_partenza')}</h2><p>${t('x.app.ripartire_modello_info')}</p>${grigliaModelli(modelli)}</div>`; collegaModelli(box, g, (id, nome) => { paint(); chat?.scrivi(t('x.app.ripartito_modello', { nome, id })); }); }));
    $('[data-elimina-dig]', box)?.addEventListener('click', () => eliminaDigital(g.slug, nomeGioco(g), paint));
    $('[data-partite]', box)?.addEventListener('click', () => partiteGiocate(g.slug, box.querySelector('.lov-schermo')));
    $$('.lov-pop button', box).forEach((b) => b.addEventListener('click', () => { b.closest('details').open = false; }));
    $('[data-correggi]', box)?.addEventListener('click', () => chat?.scrivi(`${t('x.app.verifica_problemi')}\n${errori.map((e) => `- ${e}`).join('\n')}`));
  };
  let webInCorso = false;
  const verifica = async () => { verificando = true; await paint(); await azione(`/api/digital/verifica?g=${enc(g.slug)}`); verificando = false; paint(); };
  await paint();
  chat = await viewChat($('[data-chat]', page), g, 'digital', { dopo: (file) => { if (file.some((x) => x.startsWith('digital/'))) verifica(); } });
}

/* ---------- il tuo gioco: i componenti scelti, memoria condivisa tra le due chat (richiesta 15 §A, M1) ---------- */
/** I cinque componenti del pannello: [tipo, titolo, chiave in aspetto.json]. */
// le righe del pannello che si salvano in I miei asset: tipo della libreria e campo di aspetto.json che deve esserci
const LIB_DA_RIGA = { tema: ['tema', 'tema'], mazzo: ['mazzo', 'carte'], plance: ['plancia', 'plance'] };
const COMPONENTI = [['tema', t('x.app.comp_tema'), 'tema'], ['mazzo', t('x.app.comp_carte'), 'carte.mazzo'], ['dorso', t('x.app.comp_dorso'), 'carte.dorso'], ['stile', t('x.app.comp_stile'), 'carte.stile'], ['tabellone', t('x.app.comp_tabellone'), 'tabellone.modello'], ['plance', t('x.app.comp_plance'), 'plance.stile']];
// M76.4: facoltativi, fuori dal conteggio «n su 6»; senza catalogo (repo pubblico) non compaiono
const VESTI = [['veste', 've.veste', 'interfaccia'], ['materiale', 've.materiale', 'materiale']];
const vestiDi = (cat) => VESTI.filter(([k]) => cat[k].length).map(([k, n, c]) => [k, tr(n), c]);
const cataloghiVesti = async () => (await Promise.all([getJSON('/componenti/interfacce/interfacce.json', {}), getJSON('/componenti/interfacce/materiali.json', {})])).map((d) => (loc(d).vesti || loc(d).materiali || []).filter((x) => !x.bozza)
  .map((x) => ({ ...x, img: `/componenti/interfacce/${x.pezzi ? `${enc(x.id)}/${enc(x.anteprima)}` : `materiali/${enc(x.file)}`}` })));
/** Le voci sceglibili di ogni componente, dai cataloghi (temi, componenti, mazzi, tabelloni). */
async function catalogoComp() {
  if (S.catComp) return S.catComp;
  const [vesti, mat] = await cataloghiVesti();
  const [temi, cat, mazzi, tab, stili] = await Promise.all([getCat('/temi/temi.json', {}), api('/api/componenti').then(loc).catch(() => ({})),
    getCat('/componenti/mazzi/mazzi.json', {}), getCat('/componenti/tabelloni/tabelloni.json', {}), api('/api/stili/basi').catch(() => ({ basi: [] }))]);
  const come = (x) => tr('x.app.come_lista', { lista: (x.ispirato_a || []).join(', ') });
  return (S.catComp = {
    veste: [{ id: '', nome: 'Mintboard', come: tr('ve.nessuna_veste') }, ...vesti.map((x) => ({ ...x, come: '' }))].filter((_, i, l) => l.length > 1),
    materiale: [{ id: '', nome: tr('ve.nessuno'), come: tr('ve.nessun_materiale') }, ...mat.map((x) => ({ ...x, come: tr(`ve.f.${x.famiglia}`) }))].filter((_, i, l) => l.length > 1),
    tema: [...(temi.temi || []).map((x) => ({ id: x.id, nome: x.nome, come: x.atmosfera || '', img: `/temi/${enc(x.id)}/ambiente.png` })),
      ...stili.basi.map((b) => ({ id: `base-${b.id}`, nome: b.nome, come: tr('x.app.base_sfondo'), img: b.base, base: b.base }))],   // D10
    mazzo: (mazzi.mazzi || []).map((x) => ({ id: x.id, nome: x.nome, come: come(x), img: `/componenti/mazzi/anteprime/${enc(x.id)}.png`, mazzo: x })),
    // M30.2: i dorsi dei mazzi del catalogo, da usare anche da soli
    dorso: (mazzi.mazzi || []).filter((x) => x.dorso).map((x) => ({ id: x.id, nome: tr('x.app.dorso_nome', { nome: x.nome }), come: come(x), img: `/componenti/mazzi/${enc(x.dorso)}`, dorso: `res://componenti/mazzi/${x.dorso}` })),
    stile: (cat.carte || []).map((x) => ({ id: x.id, nome: x.nome, come: x.come || '', img: `/componenti/carte/${enc(x.id)}.png` })),
    tabellone: (tab.tabelloni || []).map((x) => ({ id: x.id, nome: x.nome, come: come(x), img: `/componenti/tabelloni/anteprime/${enc(x.id)}.png`, tabellone: x })),
    plance: (cat.plance || []).map((x) => ({ id: x.id, nome: x.nome, come: x.come || '', img: `/componenti/plance/${enc(x.id)}.png` })),
  });
}
const valoreComp = (aspetto, chiave) => chiave.split('.').reduce((o, k) => o?.[k], aspetto);
const sceltaComp = (chiave, id) => { const [k, s] = chiave.split('.'); return { [k]: s ? { [s]: id } : id }; };
const scriviScelta = (slug, chiave, id) => api(`/api/digital/scelte?g=${enc(slug)}`, { method: 'POST', body: JSON.stringify(sceltaComp(chiave, id)) });

/** Dialog per scegliere un componente dal catalogo: "Usa nel mio gioco" scrive subito aspetto.json. */
async function scegliComponente(slug, tipo, dopo) {
  const cat = (await catalogoComp())[tipo] || [];
  const [, titolo, chiave] = [...COMPONENTI, ...vestiDi(await catalogoComp())].find((c) => c[0] === tipo);
  const d = document.createElement('dialog');
  d.className = 'mazzo-dialog comp-dialog';
  d.innerHTML = `<header class="mazzo-testa"><div><h2>${t('x.app.scegli_per_gioco', { titolo: esc(titolo) })}</h2><p class="hint">${t('x.app.scegli_info')}${tipo === 'tema' ? ` ${t('x.app.scegli_info_tema')}` : tipo === 'dorso' ? ` ${t('x.app.scegli_info_dorso')}` : ''}</p></div>
      ${tipo === 'tema' || tipo === 'dorso' ? `<label class="btn small">${icon('upload')}${t('x.app.carica_immagine')}<input type="file" hidden accept="image/png,image/jpeg" data-carica></label>` : ''}<button class="btn ghost small" data-chiudi>${t('x.app.chiudi')}</button></header>
    <div class="row mazzo-filtri"><label class="search">${icon('search')}<input type="search" placeholder="${t('x.app.cerca')}" aria-label="${t('x.app.cerca')}" data-cerca></label></div>
    <div class="mazzo-corpo"><div class="comp-grid ${tipo === 'stile' || tipo === 'mazzo' ? 'carte' : 'tavoli'}">${cat.map((x) => `<figure data-q="${esc(`${x.nome} ${x.come} ${x.id}`.toLowerCase())}">${x.id === '' ? '<div class="dig-vuota"></div>' : `<img src="${mini(`${x.img}`)}" alt="" loading="lazy" data-err="vuota" data-err-testo="${tr('tg.anteprima')}">`}<figcaption><b>${esc(x.nome)}</b><span>${esc(x.come)}</span><div class="row"><button class="btn ink small" data-usa="${esc(x.id)}">${t('x.app.usa_nel_gioco')}</button>${x.mazzo || x.tabellone ? `<button class="btn small" data-isp="${esc(x.id)}">${t('x.app.ispeziona')}</button>` : ''}</div></figcaption></figure>`).join('') || `<p class="hint">${t('x.app.catalogo_vuoto')}</p>`}</div></div>`;
  document.body.append(d);
  $('[data-cerca]', d).addEventListener('input', (e) => { const v = e.target.value.trim().toLowerCase(); $$('figure', d).forEach((f) => { f.hidden = Boolean(v) && !f.dataset.q.includes(v); }); });
  d.addEventListener('click', async (e) => {
    if (e.target.closest('[data-chiudi]')) { d.close(); return; }
    const isp = e.target.closest('[data-isp]');
    if (isp) { const v = cat.find((x) => x.id === isp.dataset.isp); if (v.mazzo) ispezionaMazzo(v.mazzo); else ispezionaTabellone(v.tabellone); return; }
    const usa = e.target.closest('[data-usa]');
    if (!usa) return;
    const scelto = cat.find((x) => x.id === usa.dataset.usa);
    try {
      if (tipo === 'dorso') await api(`/api/digital/scelte?g=${enc(slug)}`, { method: 'POST', body: JSON.stringify({ carte: { dorso: { immagine: scelto.dorso } } }) });
      else if (scelto?.base) await api(`/api/digital/immagine?g=${enc(slug)}&uso=tavolo&est=jpg`, { method: 'POST', body: await (await fetch(scelto.base)).blob() });   // D10: la base di stile come immagine del tavolo, come Carica immagine
      else await scriviScelta(slug, chiave, usa.dataset.usa);
      toast(`${titolo}: ${scelto?.nome || usa.dataset.usa}`); d.close(); dopo?.();
    } catch (err) { toast(err.message, true); }
  });
  $('[data-carica]', d)?.addEventListener('change', async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    if (f.size > 30 * 1048576) { toast(t('x.app.immagine_grande'), true); return; }
    try {
      await api(`/api/digital/immagine?g=${enc(slug)}&uso=${tipo === 'tema' ? 'tavolo' : 'dorso'}&est=${enc((f.name.split('.').pop() || 'png').toLowerCase())}`, { method: 'POST', body: f });
      toast(tipo === 'tema' ? t('x.app.immagine_tavolo') : t('x.app.dorso_coperte')); d.close(); dopo?.();
    } catch (err) { toast(err.message, true); }
  });
  const via = () => { if (d.open) d.close(); };
  window.addEventListener('hashchange', via, { once: true });
  d.addEventListener('close', () => { window.removeEventListener('hashchange', via); d.remove(); });
  d.showModal();
}

/* ---------- richiesta 24: il regolamento breve in cima al pannello ---------- */
const VOCI_BREVE = [['scopo', t('x.app.br_scopo')], ['preparazione', t('x.app.br_prepara')], ['turno', t('x.app.br_turno')], ['fine', t('x.app.br_fine')], ['vittoria', t('x.app.br_vince')]];
const breveInCorso = new Set();   // giochi con un riallineamento in corso (bottoni Aggiorna)
const leggiLocale = (k, d) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } };
const scriviLocale = (k, v) => { try { localStorage.setItem(k, v); } catch { /* niente memoria: va bene */ } };

function sezioneBreve(g, dati, modifica = false) {
  const b = dati.breve;
  if (!b) {
    return `<section class="tdg-breve"><div class="tdg-breve-testa"><span class="nav-label">${t('x.app.regolamento')}</span></div>
      ${dati.stato === 'manca' ? `<p class="hint">${t('x.app.br_manca')}</p><button class="btn small" data-breve-fai>${t('x.app.br_fai')}</button>`
        : `<p class="hint">${t('x.app.br_intervista')} <a href="#" data-breve-chat>${t('x.app.br_racconta')}</a>.</p>`}</section>`;
  }
  const tutto = leggiLocale('reiner.breve.tutto', '1') === '1';
  const toccate = new Set(b.toccate || []);
  const testa = `<div class="tdg-breve-testa"><span class="nav-label">${t('x.app.regolamento')}</span><span class="mono tdg-breve-info">${esc([b.giocatori && tr('x.app.br_giocatori', { n: b.giocatori }), b.durata].filter(Boolean).join(' · '))}</span></div>`;
  if (modifica) {
    return `<section class="tdg-breve modifica">${testa}<form data-breve-form>
      ${VOCI_BREVE.map(([k, t]) => `<label class="tdg-voce"><span class="nav-label">${t}</span>${k === 'turno'
        ? `<span class="tdg-passi">${(b.turno || []).map((p, i) => `<span class="tdg-passo"><span class="mono">${i + 1}</span><textarea name="turno" rows="1">${esc(p)}</textarea><button type="button" class="btn ghost small icon" data-togli-passo aria-label="${tr('x.app.br_togli_passo')}">${icon('trash')}</button></span>`).join('')}<button type="button" class="btn ghost small" data-aggiungi-passo>${tr('x.app.br_aggiungi_passo')}</button></span>`
        : `<textarea name="${k}" rows="1">${esc(b[k] || '')}</textarea>`}</label>`).join('')}
      <p class="mono tdg-conta" data-conta></p>
      <p class="hint">${t('x.app.br_salva_info')}</p>
      <div class="row"><button class="btn ink small" type="submit">${t('x.app.salva')}</button><button class="btn ghost small" type="button" data-breve-annulla>${t('x.app.annulla')}</button></div></form></section>`;
  }
  const voci = VOCI_BREVE.filter(([k]) => tutto || k === 'scopo' || k === 'turno');
  const o = dati.originale;
  const avviso = {
    prototipo_indietro: [t('x.app.av_proto'), t('x.app.av_proto_btn'), 'proto'],
    regolamento_indietro: [t('x.app.av_reg'), t('x.app.av_reg_btn'), 'reg'],
    breve_indietro: [t('x.app.av_breve'), t('x.app.av_breve_btn'), 'breve'],
  }[dati.stato];
  return `<section class="tdg-breve">${testa}
    ${chipOrigine(dati)}
    <span class="nav-label tdg-riassunto">${t('x.app.br_riassunto')}</span>
    ${(b.cambiato || []).length ? `<p class="tdg-cambiato">${t('x.app.br_cambiato', { cosa: esc(b.cambiato.join(' · ')) })}</p>` : ''}
    <dl class="tdg-voci">${voci.map(([k, t]) => `<div class="tdg-voce${toccate.has(k) ? ' toccata' : ''}" data-voce="${k}"><dt class="nav-label">${t}</dt><dd>${k === 'turno'
      ? `<ol>${(b.turno || []).map((p, i) => `<li><span class="mono">${i + 1}</span>${esc(p)}</li>`).join('')}</ol>` : esc(b[k] || '')}</dd></div>`).join('')}</dl>
    <button class="btn ghost small tdg-mostra" data-breve-tutto>${tutto ? t('x.app.br_meno') : t('x.app.br_tutto')}</button>
    ${dati.errori.length ? `<p class="hint" title="${esc(dati.errori.join('; '))}">${t('x.app.br_sfora')}</p>` : ''}
    ${breveInCorso.has(g.slug) ? `<p class="tdg-avviso"><span class="dots"><i></i><i></i><i></i></span> ${t('x.app.br_aggiorno')}</p>`
      : avviso ? `<p class="tdg-avviso">${avviso[0]} <button class="btn small" data-breve-allinea="${avviso[2]}">${avviso[1]}</button></p>` : ''}
    <div class="row">${o ? `<button class="btn small" data-breve-apri="originale">${t('x.app.br_apri_originale')}</button><button class="btn ghost small" data-breve-apri="reiner">${t('x.app.versione_mb')}</button>`
      : `<button class="btn small" data-breve-apri="reiner">${t('x.app.br_apri_regolamento')}</button>`}<button class="btn ghost small" data-breve-modifica>${t('x.app.modifica')}</button></div></section>`;
}

/** Da dove viene il regolamento: "▤ Originale · file · 12 pag." oppure "✎ Scritto in chat · aggiornato alle 14:32". */
function chipOrigine(dati) {
  const o = dati.originale;
  if (o) {
    const nome = o.file.split('/').pop();
    return `<span class="tdg-origine" title="${esc(o.file)}">${icon(o.tipo === 'pdf' ? 'book' : 'note')}${tr('x.app.originale')} · <span class="mono">${esc(nome)}${o.pagine && o.tipo === 'pdf' ? ` · ${tr('x.app.pag', { n: o.pagine })}` : ''}</span></span>`;
  }
  if (!dati.aggiornato) return '';
  const d = new Date(dati.aggiornato);
  const oggi = d.toDateString() === new Date().toDateString();
  const quando = oggi ? tr('x.app.aggiornato_alle', { ora: d.toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' }) }) : tr('x.app.aggiornato_il', { data: d.toLocaleDateString(locale(), { day: 'numeric', month: 'short' }) });
  return `<span class="tdg-origine">${icon('chat')}${tr('x.app.scritto_in_chat')} · <span class="mono">${quando}</span></span>`;
}

/** Il regolamento in un foglio laterale di 560 px sopra la chat. In cima la fascia d'identità dice cosa si guarda:
 *  l'Originale (il file in fonti/, così com'è) o la Versione di Mintboard (regolamento.md, quella che il prototipo gioca). */
async function foglioRegolamento(g, dati = {}, vista = 'reiner') {
  document.querySelector('.foglio-reg')?.remove();
  const o = dati.originale;
  if (!o) vista = 'reiner';
  const f = Object.assign(document.createElement('aside'), { className: 'foglio-reg' });
  f.setAttribute('aria-label', t('x.app.regolamento'));
  const chiudi = () => f.remove();
  const disegna = async (v) => {
    const fascia = v === 'originale'
      ? `<div class="reg-fascia orig">${icon(o.tipo === 'pdf' ? 'book' : 'note')}<span><b>${t('x.app.originale')}</b> · ${t('x.app.fascia_originale')} <span class="mono">${esc(o.file.split('/').pop())}</span></span><span class="spacer"></span><a class="btn ghost small" href="${raw(g.slug, o.file)}" download>${t('x.app.scarica')}</a></div>`
      : `<div class="reg-fascia reiner">${icon('note')}<span><b>${t('x.app.versione_mb')}</b> · ${t('x.app.fascia_mb')}</span><span class="spacer"></span><a class="btn ghost small" href="#/g/${enc(g.slug)}/regolamento">${t('x.app.modifica_a_mano')}</a></div>`;
    const tab = o ? `<div class="seg reg-tab" role="group" aria-label="${t('x.app.quale_regolamento')}">${[['originale', t('x.app.originale')], ['reiner', t('x.app.versione_mb')]].map(([k, l]) => `<button data-reg-vista="${k}" aria-pressed="${k === v}">${l}</button>`).join('')}</div>` : '';
    const diff = o && v === 'reiner' && dati.differenze > 0
      ? `<p class="reg-diff">${dati.differenze === 1 ? t('x.app.diff_una') : t('x.app.diff_n', { n: dati.differenze })} <a href="#" data-reg-diff>${t('x.app.vedi')}</a></p>` : '';
    f.innerHTML = `<header><b>${t('x.app.regolamento')}</b>${tab}<span class="spacer"></span><button class="btn ghost small icon" data-chiudi aria-label="${t('x.app.chiudi')}">${icon('x')}</button></header>${fascia}${diff}<div class="reg-corpo"><p class="hint" style="padding:16px">${t('x.app.apro')}</p></div>`;
    const corpo = $('.reg-corpo', f);
    corpo.innerHTML = v === 'originale' ? await vistaOriginale(g, o) : await vistaReiner(g);
    f.querySelector('[data-chiudi]').addEventListener('click', chiudi);
    $$('[data-reg-vista]', f).forEach((b) => b.addEventListener('click', () => disegna(b.dataset.regVista)));
    $('[data-reg-diff]', f)?.addEventListener('click', (e) => {
      e.preventDefault();
      chiudi();
      location.hash = `#/g/${enc(g.slug)}/import`;
      let n = 0;
      const t = setInterval(() => { const el = document.getElementById('rap-differenze'); if (el || ++n > 30) { clearInterval(t); el?.scrollIntoView({ behavior: 'smooth', block: 'start' }); } }, 100);
    });
    $$('[data-vai]', f).forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); f.querySelector('#' + a.dataset.vai)?.scrollIntoView({ behavior: 'smooth' }); }));
    $('[data-stampa]', f)?.addEventListener('click', () => window.print());
  };
  document.body.append(f);
  f.addEventListener('keydown', (e) => { if (e.key === 'Escape') chiudi(); });
  await disegna(vista);
  f.tabIndex = -1;
  f.focus();
}

/** L'Originale: il PDF nel visore del browser; Word (e gli altri) come documento in sola lettura impaginato dal server. */
async function vistaOriginale(g, o) {
  const url = raw(g.slug, o.file);
  if (o.tipo === 'pdf') return `<iframe class="reg-pdf" src="${url}#toolbar=1" title="${tr('x.app.originale_di', { file: esc(o.file) })}"></iframe><p class="hint reg-nuova">${tr('x.app.non_si_vede')} <a href="${url}" target="_blank" rel="noopener">${tr('x.app.apri_scheda')}</a></p>`;
  const r = await api(`/api/originale?g=${enc(g.slug)}`).catch(() => ({}));
  if (!r.html) return `<p class="hint" style="padding:16px">${tr('x.app.non_mostro')} <a href="${url}" download>${tr('x.app.scaricalo')}</a>.</p>`;
  return `<div class="reg-carta-fondo">${r.semplificata ? `<p class="hint reg-semplice">${tr('x.app.vista_semplificata')}</p>` : ''}<article class="reg-carta word prose">${r.html}</article></div>`;
}

/** La Versione di Mintboard impaginata come un documento: sommario a sinistra, foglio di 68ch con capitoli numerati, Stampa. */
async function vistaReiner(g) {
  const grezzo = await read(g.slug, 'regolamento.md');
  // il titolo (# …) e le note del modello per il co-designer (citazioni prima del primo capitolo) nel foglio non servono
  const primo = grezzo.search(/^##\s/m);
  const testo = (primo > 0 ? grezzo.slice(0, primo).replace(/^#\s.*$/m, '').replace(/^>.*$/gm, '').replace(/<!--[\s\S]*?-->/g, '') + grezzo.slice(primo) : grezzo).trim();
  const titoli = [...testo.matchAll(/^(#{1,3})\s+(.+)$/gm)].map((m, i) => ({ liv: m[1].length, t: m[2].trim(), i }));
  let n = 0, cap = 0;
  // i capitoli (##) prendono il numero; il titolo del gioco in display in cima al foglio
  const html = md(testo).replace(/<h([1-3])>/g, (m, l) => `<h${l} id="reg-${n++}">${l === '2' ? `<span class="mono reg-num">${++cap}</span>` : ''}`);
  if (!testo.trim()) return `<p class="hint" style="padding:16px">${tr('x.app.regolamento_vuoto')}</p>`;
  return `<div class="foglio-corpo"><nav>${titoli.map((x) => `<a href="#" data-vai="reg-${x.i}" class="liv${x.liv}">${esc(x.t)}</a>`).join('')}</nav>
    <div class="reg-carta-fondo"><article class="reg-carta prose"><h1 class="reg-titolo">${esc(nomeGioco(g))}</h1>${html}<p class="reg-stampa"><button class="btn small" data-stampa>${tr('x.app.stampa')}</button></p></article></div></div>`;
}

/** La chat Digital lavora in sottofondo (Aggiorna il prototipo): si legge lo stream fino alla fine. */
async function chiediDigital(g, testo) {
  const r = await fetch(`/api/chat?g=${enc(g)}&modo=digital`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ testo }) });
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).errore || tr('x.app.chat_digital_muta'));
  const rd = r.body.getReader();
  while (!(await rd.read()).done) { /* aspetta la fine del turno */ }
}

function collegaBreve(box, g, dati, chiedi, ridisegna) {
  const b = dati.breve;
  const sez = $('.tdg-breve', box);
  if (!sez) return;
  // il lampo verde sulle voci toccate, una volta per versione del breve
  if (b?.aggiornato && (b.toccate || []).length && leggiLocale(`reiner.breve.visto.${g.slug}`, '') !== b.aggiornato) {
    $$('.tdg-voce.toccata', sez).forEach((v) => v.classList.add('lampo'));
    scriviLocale(`reiner.breve.visto.${g.slug}`, b.aggiornato);
  }
  $('[data-breve-chat]', sez)?.addEventListener('click', (e) => { e.preventDefault(); $('textarea', box.closest('.page') || document)?.focus(); });
  $('[data-breve-fai]', sez)?.addEventListener('click', () => chiedi(t('x.app.br_scrivi_brevi')));
  $('[data-breve-tutto]', sez)?.addEventListener('click', () => { scriviLocale('reiner.breve.tutto', leggiLocale('reiner.breve.tutto', '1') === '1' ? '0' : '1'); ridisegna(); });
  $$('[data-breve-apri]', sez).forEach((x) => x.addEventListener('click', () => foglioRegolamento(g, dati, x.dataset.breveApri)));
  $('[data-breve-modifica]', sez)?.addEventListener('click', () => { sez.outerHTML = sezioneBreve(g, dati, true); collegaModifica(box, g, dati, chiedi, ridisegna); });
  $('[data-breve-allinea]', sez)?.addEventListener('click', async (e) => {
    const cosa = e.currentTarget.dataset.breveAllinea;
    breveInCorso.add(g.slug);
    ridisegna();
    try {
      if (cosa === 'proto') await chiediDigital(g.slug, `${t('x.app.br_aggiorna_proto')}\n${(b.cambiato || []).map((c) => `- ${c}`).join('\n') || t('x.app.br_vedi_reg')}`);
      else if (cosa === 'reg') await chiedi(t('x.app.br_aggiorna_reg'));
      else await chiedi(t('x.app.br_riscrivi'));
    } catch (err) { toast(err.message, true); }
    breveInCorso.delete(g.slug);
    ridisegna();
  });
}

function collegaModifica(box, g, dati, chiedi, ridisegna) {
  const form = $('[data-breve-form]', box);
  const b = dati.breve;
  const passo = () => `<span class="tdg-passo"><span class="mono">·</span><textarea name="turno" rows="1"></textarea><button type="button" class="btn ghost small icon" data-togli-passo aria-label="${tr('x.app.br_togli_passo')}">${icon('trash')}</button></span>`;
  form.addEventListener('click', (e) => {
    if (e.target.closest('[data-togli-passo]')) { e.target.closest('.tdg-passo').remove(); conta(); }
    if (e.target.closest('[data-aggiungi-passo]')) { e.target.closest('[data-aggiungi-passo]').insertAdjacentHTML('beforebegin', passo()); conta(); }
    if (e.target.closest('[data-breve-annulla]')) ridisegna();
  });
  // ogni area cresce con il testo, da 1 a 3 righe; sotto il conto delle parole (ambra oltre 110)
  const cresci = (t) => { t.style.height = 'auto'; const max = 3 * 22 + 12, h = t.scrollHeight; t.style.height = `${Math.min(h, max) + 2}px`; t.style.overflowY = h > max ? 'auto' : 'hidden'; };   // + 2: il bordo
  const conta = () => {
    const n = $$('textarea', form).reduce((tot, t) => tot + t.value.trim().split(/\s+/).filter(Boolean).length, 0);
    const c = $('[data-conta]', form);
    c.textContent = tr('x.app.n_parole', { n });
    c.classList.toggle('oltre', n > 110);
  };
  form.addEventListener('input', (e) => { if (e.target.matches('textarea')) cresci(e.target); conta(); });
  $$('textarea', form).forEach(cresci);
  conta();
  form.querySelector('textarea')?.focus();
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const nuovo = { turno: fd.getAll('turno').map((x) => String(x).trim()).filter(Boolean) };
    for (const [k] of VOCI_BREVE) if (k !== 'turno') nuovo[k] = String(fd.get(k) || '').trim();
    const diff = VOCI_BREVE.filter(([k]) => JSON.stringify(nuovo[k]) !== JSON.stringify(b[k]));
    if (!diff.length) { ridisegna(); return; }
    const frase = { scopo: (v) => tr('x.app.cambiato_scopo', { v }), preparazione: (v) => tr('x.app.cambiato_preparazione', { v }), turno: (v) => tr('x.app.cambiato_turno', { v }), fine: (v) => tr('x.app.cambiato_fine', { v }), vittoria: (v) => tr('x.app.cambiato_vittoria', { v }) };
    const righe = diff.map(([k]) => frase[k](k === 'turno' ? nuovo.turno.join(' / ') : nuovo[k]));
    chiedi(`${righe.join('\n')}\n${tr('x.app.aggiorna_reg_proto')}`);
    ridisegna();
  });
}

/** Il pannello "Il tuo gioco" accanto alla chat del co-designer: avanzamento, i cinque componenti con Cambia, Scegli
 *  (chiede al co-designer di proporre) e Ispeziona, e Apri il prototipo. chiedi(testo) scrive in chat. */
async function pannelloGioco(box, g, chiedi) {
  const [aspetto, mecc, regole, cat, bozza, breve] = await Promise.all([readJSON(g.slug, 'digital/aspetto.json', {}), read(g.slug, 'meccaniche.md'), read(g.slug, 'digital/regole.gd'), catalogoComp(), readJSON(g.slug, 'caselle-bozza.json', null), api(`/api/regole-brevi?g=${enc(g.slug)}`).catch(() => ({ breve: null, errori: [], stato: 'vuoto' }))]);
  const nCaselle = (aspetto.caselle || []).length;
  const nBozza = (bozza?.caselle || []).length + (bozza?.contenitori || []).filter((k) => k.modo === 'griglia').reduce((t, k) => t + celleAccese(k).length, 0);
  const nonApplicate = bozza && (!bozza.applicata || bozza.modificata > bozza.applicata);
  const temaSM = aspetto.tema === 'su-misura' ? await api(`/api/tema?g=${enc(g.slug)}`).catch(() => null) : null;
  const ambSM = temaSM?.righe?.find((r) => r.tipo === 'ambiente')?.file;
  const facoltativi = vestiDi(cat), eFac = (r) => facoltativi.some(([k]) => k === r.tipo);
  const righe = [...COMPONENTI, ...facoltativi].map(([tipo, titolo, chiave]) => {
    let id = valoreComp(aspetto, chiave);
    // il dorso è {immagine}: un dorso del catalogo o un'immagine caricata dal designer
    if (tipo === 'dorso') { const v = (cat.dorso || []).find((d) => d.dorso === id?.immagine); return { tipo, titolo, id: v?.id || (id?.immagine ? tr('x.app.tua_immagine') : ''), x: v || (id?.immagine && !String(id.immagine).startsWith('res://') ? { nome: tr('x.app.tua_immagine_m'), img: raw(g.slug, `digital/${id.immagine}`) } : null) }; }
    return { tipo, titolo, id, x:tipo === 'tema' && id === 'su-misura' ? { nome: temaSM?.voce?.nome || tr('x.app.tema_su_misura'), sotto: tr('x.app.su_misura_n', { n: temaSM?.completi || 0 }), img: ambSM ? raw(g.slug, ambSM) : temaSM?.riserva ? `/temi/${temaSM.riserva.id}/ambiente.png` : '' } : id ? (cat[tipo] || []).find((v) => v.id === id) : null }; });
  const scelti = righe.filter((r) => r.id && !eFac(r)).length;
  // quanto ha scritto davvero il co-designer: senza titoli, commenti e citazioni del modello della scheda
  const righeM = mecc.replace(/<!--[\s\S]*?-->/g, '').split('\n');
  const sep = (l) => /^\s*\|[\s|:-]+\|\s*$/.test(l || '');   // le intestazioni delle tabelle vuote del modello non contano
  const scritto = righeM.filter((l, i) => l.trim() && !/^\s*(#|>)/.test(l) && !sep(l) && !sep(righeM[i + 1])).join(' ').trim().length;
  const regoleOk = scritto > 300 || Boolean(breve?.originale) || Boolean(breve?.stato && breve.stato !== 'vuoto');   // regolamento scritto o importato conta come regole fatte
  const pronto = regoleOk && aspetto.tema && (aspetto.carte?.mazzo || aspetto.carte?.stile);
  const stato = (ok, corso) => (ok ? 'fatto' : corso ? 'corso' : 'dafare');
  box.innerHTML = `<h2 class="nav-label">${t('x.app.il_tuo_gioco')}</h2><p class="tdg-nome">${esc(nomeGioco(g))}</p>
    <ul class="tdg-stati">
      <li class="${stato(regoleOk, scritto)}">${t('x.app.tdg_regole')}<b>${regoleOk ? t('x.app.tdg_fatte') : scritto ? t('x.app.tdg_in_corso') : t('x.app.tdg_da_fare')}</b></li>
      <li class="${stato(scelti === COMPONENTI.length, scelti)}">${t('x.app.tdg_componenti')}<b>${t('x.app.tdg_n_su', { n: scelti, tot: COMPONENTI.length })}</b></li>
      <li class="${stato(regole.trim(), pronto)}">${t('x.app.tdg_prototipo')}<b>${regole.trim() ? t('x.app.tdg_costruito') : pronto ? t('x.app.tdg_pronto') : t('x.app.tdg_da_fare')}</b></li></ul>
    ${sezioneBreve(g, breve)}
    <div class="tdg-righe">${righe.map((r) => `<div class="tdg-riga${r.x?.sotto ? ' doppia' : ''}"><span class="nav-label">${esc(r.titolo)}</span>
      <span class="tdg-cosa">${r.x ? `<img src="${mini(`${r.x.img}`)}" alt="" data-err="vuota" data-err-classe="tdg-vuota">${r.x.sotto ? `<span class="tdg-due"><b title="${esc(r.x.nome)}">${esc(r.x.nome)}</b><small class="mono">${esc(r.x.sotto)}</small></span>` : `<b title="${esc(r.x.nome)}">${esc(r.x.nome)}</b>`}` : `<span class="tdg-vuota"></span><span class="tdg-manca"${r.id ? ` title="${t('x.app.tdg_non_catalogo', { id: esc(r.id) })}"` : ''}>${r.id ? t('x.app.tdg_non_ancora') : r.tipo === 'veste' ? 'Mintboard' : eFac(r) ? tr('ve.nessuno') : t('x.app.tdg_da_scegliere')}</span>`}</span>
      <span class="tdg-azioni">${r.id || eFac(r) ? `<button class="btn ghost small" data-cambia="${r.tipo}">${t('x.app.cambia')}</button>${r.tipo === 'mazzo' && r.x ? `<button class="btn ghost small icon" data-isp-p="${esc(r.id)}" title="${t('x.app.ispeziona')}" aria-label="${t('x.app.ispeziona_mazzo')}">${icon('eye')}</button>` : ''}` : `<button class="btn small" data-proponi="${r.tipo}">${t('x.app.scegli')}</button>`}${r.x?.sotto ? `<button class="btn ghost small icon" data-asset2d title="${t('x.app.apri_asset2d')}" aria-label="${t('x.app.apri_asset2d')}">${icon('brush')}</button>` : ''}${LIB_DA_RIGA[r.tipo] && valoreComp(aspetto, LIB_DA_RIGA[r.tipo][1]) && !r.x?.sotto ? `<button class="btn ghost small icon" data-salva-asset="${LIB_DA_RIGA[r.tipo][0]}" title="${t('x.app.salva_asset_titolo')}" aria-label="${t('x.app.salva_asset_di', { nome: esc(r.titolo) })}">${icon('shelf')}</button>` : ''}</span></div>`).join('')}
      <div class="tdg-riga${nCaselle || nBozza ? ' doppia' : ''}"><span class="nav-label">${t('x.app.caselle')}</span><span class="tdg-cosa">${nCaselle || nBozza ? `<span class="tdg-num${nonApplicate ? '' : ' tdg-ok'}"><b class="mono">${nonApplicate ? nBozza : nCaselle}</b> ${nonApplicate ? t('x.app.in_bozza') : t('x.app.n_caselle')}</span>` : `<span class="tdg-manca">${soloCarte(g) ? t('x.app.nessuno_carte') : t('x.app.da_disegnare')}</span>`}</span>
        <span class="tdg-azioni"><a class="btn ${nCaselle || nBozza ? 'ghost ' : ''}small" href="#/g/${enc(g.slug)}/caselle">${nCaselle || nBozza ? t('x.app.modifica_caselle') : soloCarte(g) ? t('x.app.aggiungi_tabellone') : t('x.app.disegna')}</a></span></div></div>
    <a class="btn ink tdg-apri" href="#/g/${enc(g.slug)}/digital"${pronto || regole.trim() ? '' : ' aria-disabled="true" data-presto'}>${icon('play')}${t('x.app.apri_prototipo')}</a>
    ${pronto || regole.trim() ? '' : `<p class="hint tdg-mancano">${t('x.app.mancano', { cosa: [!regoleOk && t('x.app.manca_regole'), !aspetto.tema && t('x.app.manca_tema'), !(aspetto.carte?.mazzo || aspetto.carte?.stile) && t('x.app.manca_carte')].filter(Boolean).join(', ') })}</p>`}`;
  const ridisegna = () => pannelloGioco(box, g, chiedi);
  collegaBreve(box, g, breve, chiedi, ridisegna);
  const apri = $('.tdg-apri', box);
  if (apri && breve.stato === 'prototipo_indietro') apri.title = t('x.app.versione_di_prima');
  $$('[data-cambia]', box).forEach((b) => b.addEventListener('click', () => scegliComponente(g.slug, b.dataset.cambia, ridisegna)));
  $('[data-asset2d]', box)?.addEventListener('click', () => { sessionStorage.setItem('reiner.asset.gioco', g.slug); location.hash = '#/crea/2d/plance'; });
  $$('[data-salva-asset]', box).forEach((b) => b.addEventListener('click', () => salvaInAsset(g.slug, b.dataset.salvaAsset, { nome: { tema: tr('x.app.lib_tema', { nome: nomeGioco(g) }), mazzo: tr('x.app.lib_mazzo', { nome: nomeGioco(g) }), plancia: tr('x.app.lib_plancia', { nome: nomeGioco(g) }) }[b.dataset.salvaAsset] })));
  $$('[data-proponi]', box).forEach((b) => b.addEventListener('click', () => { const n = [...COMPONENTI, ...facoltativi].find((c) => c[0] === b.dataset.proponi)[1]; chiedi(tr('x.app.proponimi', { cosa: lingua() === 'de' ? n : n.toLowerCase() })); }));
  $('[data-isp-p]', box)?.addEventListener('click', () => ispezionaMazzo(righe.find((r) => r.tipo === 'mazzo').x.mazzo));
  $('[data-presto]', box)?.addEventListener('click', (e) => { e.preventDefault(); toast(t('x.app.prima_base')); });
}

/** I gettoni dei componenti sopra l'anteprima della Digital version: Cambia apre lo stesso dialog, poi si riverifica. */
async function gettoniComponenti(box, g, dopo) {
  const [aspetto, cat] = await Promise.all([readJSON(g.slug, 'digital/aspetto.json', {}), catalogoComp()]);
  box.innerHTML = [...COMPONENTI, ...vestiDi(cat)].map(([tipo, titolo, chiave]) => {
    let id = valoreComp(aspetto, chiave);
    let x = id ? (cat[tipo] || []).find((v) => v.id === id) : null;
    // M30.1-2: il dorso è un oggetto {immagine}; il tema può essere sostituito da un'immagine del designer sul tavolo
    const propria = tipo === 'tema' ? aspetto.tavolo?.immagine : tipo === 'dorso' ? id?.immagine : '';
    if (tipo === 'dorso') { x = (cat.dorso || []).find((v) => v.dorso === id?.immagine) || null; id = x ? x.id : ''; }
    if (!x && propria && !String(propria).startsWith('res://')) x = { nome: tr('x.app.tua_immagine_m'), img: raw(g.slug, `digital/${propria}`) };
    return `<button type="button" class="gettone-comp" data-cambia="${tipo}" title="${tr('x.app.cambia_cosa', { cosa: esc(lingua() === 'de' ? titolo : titolo.toLowerCase()) })}">${x ? `<img src="${mini(`${x.img}`)}" alt="" data-err="togli">` : ''}<span class="nav-label">${esc(titolo)}</span><span class="gc-v">${esc(x?.nome || id || (tipo === 'veste' ? 'Mintboard' : tipo === 'materiale' ? tr('ve.nessuno') : tr('x.app.tdg_da_scegliere')))}</span></button>`;
  }).join('');
  $$('[data-cambia]', box).forEach((b) => b.addEventListener('click', () => scegliComponente(g.slug, b.dataset.cambia, () => { gettoniComponenti(box, g, dopo); dopo?.(); })));
}

/* ---------- il gioco a cui va un componente (Ispeziona) ---------- */
/** Le voci del menu del gioco: "Nuovo gioco" (predefinito), poi il gioco aperto, poi gli altri dal più recente. */
const opzioneNuovo = () => `<option value="__nuovo__" selected>${tr('x.app.nuovo_gioco')}</option>`;
function opzioniGiochi() {
  const altri = [...(S.giochi || [])].filter((g) => g.slug !== S.game?.slug).sort((x, y) => (y.aggiornato || '').localeCompare(x.aggiornato || ''));
  return [opzioneNuovo(), ...(S.game ? [S.game] : []), ...altri].map((g) => (typeof g === 'string' ? g : `<option value="${esc(g.slug)}">${esc(nomeGioco(g))}</option>`)).join('');
}
/** Lo slug del gioco scelto; con "Nuovo gioco" lo crea con quel nome. */
async function giocoDestinazione(valore, nomeNuovo) {
  if (valore !== '__nuovo__') return valore;
  const slug = await createGame(nomeNuovo);
  S.giochi = await api('/api/giochi').catch(() => S.giochi);
  return slug;
}

/* ---------- il gioco originale (F4) ---------- */
/** Il riquadro con i dati del gioco pubblicato a cui si ispira un template, un mazzo o un tabellone (campo
 *  gioco_originale, scritto dalla ricerca F3). Dice chiaramente che non sono i dati del template. */
function riquadroOriginale(go) {
  if (!go?.nome) return '';
  const autori = (go.autori || []).length ? go.autori.join(', ') : tr('orig.tradizionale');
  const riga = (k, v) => `<dt>${k}</dt><dd>${esc(v ?? '—')}</dd>`;
  return `<aside class="originale" aria-label="${tr('orig.titolo')}">
    <p class="originale-titolo">${tr('orig.titolo')}</p>
    <p class="originale-nota">${tr('orig.nota')}</p>
    <dl>${riga(tr('orig.gioco'), go.nome)}${riga(tr('orig.autori'), autori)}${riga(tr('orig.anno'), go.anno)}${riga(tr('orig.editore'), go.editore)}${riga(tr('orig.tipo'), go.tipo)}</dl>
    ${go.fonte ? `<a class="originale-fonte" href="${esc(go.fonte)}" target="_blank" rel="noopener">${tr('orig.bgg')}</a>` : ''}
  </aside>`;
}

/* ---------- ispezionare un tabellone (M8) ---------- */
/** M66.1: le partite finite del designer nella Digital (archiviate da Godot) e la cronaca di una, rigiocata.
 *  shortcut: elenco minimo nello schermo della Digital; il pannello «Allena l'AI» (M66.5) lo sostituisce. */
async function partiteGiocate(slug, schermo) {
  const { partite } = await api(`/api/partite?g=${enc(slug)}`).catch(() => ({ partite: [] }));
  const chi = (p) => p.posti.map((x) => esc(x.tipo === 'ai' ? tr('x.app.p_ai', { nome: x.nome, livello: x.livello }) : x.nome)).join(' · ');
  schermo.innerHTML = `<div class="lov-vuoto lov-partite"><h2>${tr('x.app.partite_giocate')}</h2>${partite.length
    ? `<ul>${partite.map((p) => `<li><button class="btn small ghost" data-f="${esc(p.file)}">${tr('x.app.p_riga', { data: esc(p.data), mosse: p.mosse, punti: esc(p.punti.join('–')) })}</button> <span class="muted">${chi(p)}</span></li>`).join('')}</ul>`
    : `<p>${tr('x.app.p_nessuna')}</p>`}<pre class="lov-cronaca" hidden></pre></div>`;
  const pre = schermo.querySelector('.lov-cronaca');
  schermo.querySelectorAll('[data-f]').forEach((b) => b.addEventListener('click', async () => {
    pre.hidden = false; pre.textContent = tr('x.app.p_rigioco');
    try { const r = await api(`/api/partite/cronaca?g=${enc(slug)}&f=${enc(b.dataset.f)}`); pre.textContent = (r.ok ? '' : `${tr('x.app.p_attenzione')}\n\n`) + r.cronaca; }
    catch (e) { pre.textContent = e.message; }
  }));
}

/** Il tabellone grande come lo disegna il motore, con i suoi spazi, i tracciati sul bordo e quello che il motore non fa
 *  ancora; "Usa questo tabellone nel mio gioco" scrive tabellone.modello in aspetto.json. Esc chiude. */
function ispezionaTabellone(tb) {
  const d = document.createElement('dialog');
  d.className = 'mazzo-dialog';
  const spazi = (tb.spazi || []).map((s) => `<tr><td>${esc(String(s.tipo || '').replaceAll('_', ' '))}</td><td class="mono">${esc(String(s.quanti ?? ''))}</td><td>${esc(String(s.posti ?? ''))}</td><td>${esc(String(s.costo ?? '—'))}</td><td>${esc(String(s.premio ?? ''))}</td></tr>`).join('');
  d.innerHTML = `<header class="mazzo-testa"><div><h2>${esc(tb.nome)}</h2><p class="hint">${tr('x.app.come_lista', { lista: esc((tb.ispirato_a || []).join(', ')) })} · ${tr('x.app.tab_base', { tipo: esc(tb.tipo_base) })} · ${esc(tb.giocatori || '')} · <code>tabellone: ${esc(tb.id)}</code></p></div><button class="btn ghost small" data-chiudi>${tr('x.app.chiudi')}</button></header>
    <div class="mazzo-corpo tab-isp">
      ${riquadroOriginale(tb.gioco_originale)}
      <img class="tab-grande" src="/componenti/tabelloni/anteprime/${enc(tb.id)}.png" alt="${esc(tb.nome)}" data-err="vuota" data-err-testo="${tr('tg.anteprima')}">
      <h3 class="nav-label">${tr('x.app.spazi')}</h3>
      <div class="table-wrap"><table><thead><tr><th>${tr('x.app.spazio')}</th><th>${tr('x.app.quanti')}</th><th>${tr('x.app.posti')}</th><th>${tr('x.app.costo')}</th><th>${tr('x.app.premio')}</th></tr></thead><tbody>${spazi}</tbody></table></div>
      ${(tb.tracciati_bordo || []).length ? `<h3 class="nav-label">${tr('x.app.tracciati_bordo')}</h3><ul>${tb.tracciati_bordo.map((t) => `<li>${esc(t.tipo)} ${esc(String(t.da ?? ''))}–${esc(String(t.a ?? ''))}: ${esc(t.posizione || '')}</li>`).join('')}</ul>` : ''}
      ${(tb.manca || []).length ? `<h3 class="nav-label">${tr('x.app.non_nel_motore')}</h3><ul class="hint">${tb.manca.map((m) => `<li>${esc(m)}</li>`).join('')}</ul>` : ''}
    </div>
    <footer class="row mazzo-piede"><select class="pill" data-gioco aria-label="${tr('x.app.gioco')}">${opzioniGiochi()}</select>
      <button class="btn ink" data-usa>${tr('x.app.usa_tabellone')}</button></footer>`;
  document.body.append(d);
  d.addEventListener('click', async (e) => {
    if (e.target.closest('[data-chiudi]')) { d.close(); return; }
    if (e.target.closest('[data-usa]')) {
      try { const g = await giocoDestinazione($('[data-gioco]', d).value, tr('x.app.mio_tabellone', { nome: tb.nome })); await api(`/api/digital/scelte?g=${enc(g)}`, { method: 'POST', body: JSON.stringify({ tabellone: { modello: tb.id } }) }); toast(tr('x.app.tabellone_di', { nome: tb.nome, gioco: g })); d.close(); } catch (err) { toast(err.message, true); }
    }
  });
  const via = () => { if (d.open) d.close(); };
  window.addEventListener('hashchange', via, { once: true });
  d.addEventListener('close', () => { window.removeEventListener('hashchange', via); d.remove(); });
  d.showModal();
}

/* ---------- ispezionare un mazzo (richiesta 13) ---------- */
/** Tutte le carte generate dal motore per un mazzo del catalogo: il foglio e il suo indice li produce
 *  digital/strumenti/catalogo.gd (componenti/mazzi/anteprime/<id>-carte.png e .json). Esc chiude. */
async function ispezionaMazzo(m) {
  const [idx0, esempi] = await Promise.all([getJSON(`/componenti/mazzi/anteprime/${enc(m.id)}-carte.json`, null), esempiStile(m.id, api).catch(() => '')]);
  if (!idx0 && !esempi) { toast(tr('x.app.mazzo_non_generato'), true); return; }
  const idx = idx0 || { carte: [], v: 0 };   // D11: un pacchetto di stile può avere solo le carte d'esempio
  const foglio = `/componenti/mazzi/anteprime/${enc(m.id)}-carte.png?v=${idx.v || 0}`;   // v cambia a ogni rigenerazione: niente foglio vecchio in cache
  const nomeSeme = Object.fromEntries((m.semi || []).map((s) => [s[0], s[0]])), semeIn = (s) => m.nomi_semi?.[s] || s;
  const semi = [...new Set(idx.carte.map((c) => c.seme))];
  const sc = idx.scala || 1;   // il foglio è a risoluzione doppia: si mostra a metà, la carta ingrandita resta nitida
  const carta = (c, i) => `<button type="button" class="mazzo-carta" data-i="${i}" data-seme="${esc(c.seme)}" data-valore="${esc(String(c.valore))}" aria-label="${esc(`${semeIn(c.seme)} ${c.valore}`)}" title="${esc(`${semeIn(c.seme)} ${c.valore}`)}" style="--x:${c.x / sc}px;--y:${c.y / sc}px;--w:${c.w / sc}px;--h:${c.h / sc}px;--fw:${idx.foglio[0] / sc}px;--fh:${idx.foglio[1] / sc}px;background-image:url('${foglio}')"></button>`;
  const d = document.createElement('dialog');
  d.className = 'mazzo-dialog';
  d.innerHTML = `<header class="mazzo-testa">
      <img class="mazzo-dorso-grande" src="/componenti/mazzi/${enc(m.dorso || '')}" alt="${tr('x.app.dorso')}" data-err="togli">
      <div><h2>${esc(m.nome)}</h2><p class="hint">${tr('x.app.come_lista', { lista: esc((m.ispirato_a || []).join(', ')) })} · ${idx.carte.length ? tr('x.app.mazzo_generate', { n: idx.carte.length }) : tr('x.app.mazzo_esempio')} · <code>mazzo: ${esc(m.id)}</code></p></div>
      <button class="btn ghost small" data-chiudi aria-label="${tr('x.app.chiudi')}">${tr('x.app.chiudi')}</button></header>
    ${riquadroOriginale(m.gioco_originale)}
    <div class="row mazzo-filtri"${idx.carte.length ? '' : ' hidden'}><select class="pill" data-seme aria-label="${tr('x.app.seme')}"><option value="">${tr('x.app.tutti_semi')}</option>${semi.map((s) => `<option value="${esc(s)}">${esc(nomeSeme[s] ? semeIn(s) : tr('x.app.speciali_suffisso', { seme: semeIn(s) }))}</option>`).join('')}</select>
      <label class="search">${icon('search')}<input type="search" placeholder="${tr('x.app.valore')}" aria-label="${tr('x.app.cerca_valore')}" data-valore></label></div>
    <div class="mazzo-corpo">${esempi ? `<section class="mazzo-esempi-sez"><h3 class="nav-label">${tr('x.app.esempi_stile')}</h3><div class="mazzo-esempi">${esempi}</div></section>` : ''}${semi.map((s) => `<section data-sez="${esc(s)}"><h3 class="nav-label">${esc(nomeSeme[s] ? semeIn(s) : tr('x.app.speciali_prefisso', { seme: semeIn(s) }))}</h3><div class="mazzo-riga" style="--cw:${(idx.carte[0]?.w || 110) / sc}px">${idx.carte.map((c, i) => (c.seme === s ? carta(c, i) : '')).join('')}</div></section>`).join('')}</div>
    <footer class="row mazzo-piede"><select class="pill" data-gioco aria-label="${tr('x.app.gioco')}">${opzioniGiochi()}</select>
      <button class="btn ink" data-usa>${tr('x.app.usa_mazzo')}</button></footer>
    <div class="mazzo-grande" hidden></div>`;
  document.body.append(d);
  const filtra = () => {
    const s = $('[data-seme]', d).value;
    const v = $('[data-valore]', d).value.trim();
    $$('[data-sez]', d).forEach((sez) => { sez.hidden = Boolean(s) && sez.dataset.sez !== s; });
    $$('.mazzo-carta', d).forEach((b) => { b.hidden = Boolean(v) && b.dataset.valore !== v; });
  };
  $('[data-seme]', d).addEventListener('change', filtra);
  $('[data-valore]', d).addEventListener('input', filtra);
  const grande = $('.mazzo-grande', d);
  d.addEventListener('click', async (e) => {
    if (e.target.closest('[data-chiudi]')) { d.close(); return; }
    if (e.target.closest('.mazzo-grande')) { grande.hidden = true; return; }
    const b = e.target.closest('.mazzo-corpo .mazzo-carta');
    if (b) { grande.innerHTML = b.outerHTML; grande.hidden = false; return; }
    if (e.target.closest('[data-usa]')) {
      try { const g = await giocoDestinazione($('[data-gioco]', d).value, tr('x.app.mio_mazzo', { nome: m.nome })); await api(`/api/digital/mazzo?g=${enc(g)}&mazzo=${enc(m.id)}`, { method: 'POST' }); toast(tr('x.app.mazzo_di_scritto', { nome: m.nome, gioco: g })); d.close(); } catch (err) { toast(err.message, true); }
    }
  });
  const via = () => { if (d.open) d.close(); };   // cambiando pagina il dialog si chiude, non resta sopra il prossimo
  window.addEventListener('hashchange', via, { once: true });
  d.addEventListener('close', () => { window.removeEventListener('hashchange', via); d.remove(); });
  d.showModal();
}

/* ---------- eliminare chat e progetti ---------- */
/** Una scelta in una finestra: restituisce l'id dell'opzione premuta, o null. */
function scegli(titolo, testo, opzioni) {
  return new Promise((resolve) => {
    const d = document.createElement('dialog');
    d.className = 'scelta-dialog';
    d.innerHTML = `<h2>${esc(titolo)}</h2><p>${testo}</p><div class="row scelta-azioni"><button class="btn ghost" data-id="" autofocus>${t('x.app.annulla')}</button>${opzioni.map((o) => `<button class="btn ${o.pericolo ? 'pericolo' : ''}" data-id="${esc(o.id)}">${esc(o.testo)}</button>`).join('')}</div>`;
    document.body.append(d);
    d.addEventListener('click', (e) => { const b = e.target.closest('[data-id]'); if (b) { d.close(); d.remove(); resolve(b.dataset.id || null); } });
    d.addEventListener('cancel', () => { d.remove(); resolve(null); });
    d.showModal();
  });
}
async function eliminaProgetto(slug, nome) {
  try {
    await api(`/api/giochi?g=${enc(slug)}`, { method: 'DELETE' });
    toast(t('x.app.nel_cestino', { nome }));
    if (S.game?.slug === slug || location.hash.includes(slug)) location.hash = '#/chat'; else render();
  } catch (e) { toast(e.message, true); }
}
/** Il cestino di una chat: con messaggi si sceglie se togliere solo la chat o tutto il progetto; senza messaggi c'è solo il progetto. */
async function eliminaChat(slug, nome, haMessaggi = true) {
  const scelta = await scegli(haMessaggi ? t('x.app.eliminare_q', { nome }) : t('x.app.eliminare_progetto_q', { nome }),
    haMessaggi ? t('x.app.eliminare_scelta')
      : t('x.app.eliminare_vuota'),
    haMessaggi ? [{ id: 'chat', testo: t('x.app.elimina_solo_chat') }, { id: 'progetto', testo: t('x.app.elimina_tutto'), pericolo: true }] : [{ id: 'progetto', testo: t('x.app.elimina_progetto'), pericolo: true }]);
  if (scelta === 'progetto') return eliminaProgetto(slug, nome);
  if (scelta !== 'chat') return;
  try {
    await api(`/api/chat?g=${enc(slug)}&elimina=1`, { method: 'DELETE' });
    toast(t('x.app.chat_eliminata'));
    if (location.hash === '#/chat') render(); else location.hash = '#/chat';
  } catch (e) { toast(e.message, true); }
}

/* ---------- Gioco · Panoramica ---------- */
async function viewPanoramica(page, g) {
  const [scheda, mat, reg, mec, fonti, finali, report, carte, pitch] = await Promise.all([
    readJSON(g.slug, 'gioco.json', {}), readJSON(g.slug, 'materiali/materiali.json', { componenti: [] }), read(g.slug, 'regolamento.md'),
    read(g.slug, 'meccaniche.md'), ls(g.slug, 'fonti'), ls(g.slug, 'asset/finali'), ls(g.slug, 'playtest/report'),
    read(g.slug, 'materiali/carte.csv'), read(g.slug, 'pitch/pitch.md')]);
  const comp = mat.componenti || [];
  const nCarte = Math.max(0, parseCSV(carte).length - 1);
  const daDecidere = section(mec, 'Da decidere').split('\n').filter((l) => /^\s*[-*]\s*\S/.test(l)).length;
  const fontiN = fonti.filter((f) => !f.dir && f.name !== 'README.md').length;
  const finaliN = finali.filter((f) => !f.dir).length;
  const passi = [
    ['fonti', t('x.app.fonti_caricate'), fontiN > 0, fontiN === 1 ? t('x.app.n_file1', { n: fontiN }) : t('x.app.n_file', { n: fontiN })],
    ['regolamento', t('x.app.regolamento_scritto'), filled(reg) > 3, filled(reg) === 1 ? t('x.app.n_righe1', { n: 1 }) : t('x.app.n_righe', { n: filled(reg) })],
    ['meccaniche', t('x.app.meccaniche_strutturate'), filled(mec) > 3, daDecidere ? t('x.app.n_da_decidere', { n: daDecidere }) : filled(mec) === 1 ? t('x.app.n_righe1', { n: 1 }) : t('x.app.n_righe', { n: filled(mec) })],
    ['materiali', t('x.app.materiali_carte'), comp.length + nCarte > 0, t('x.app.comp_carte_n', { c: comp.length, k: nCarte })],
    ['asset', t('x.app.asset_finali'), finaliN > 0, finaliN === 1 ? t('x.app.n_immagini1', { n: 1 }) : t('x.app.n_immagini', { n: finaliN })],
    ['playtest', t('x.app.primo_report'), report.length > 0, report.length === 1 ? t('x.app.n_report1', { n: 1 }) : t('x.app.n_report', { n: report.length })],
    ['pitch', t('x.app.pitch_editori'), filled(pitch) > 3, ''],
  ];
  const gi = scheda.giocatori || {};
  page.innerHTML = `
    <div class="overview">
      <div class="cover">${g.copertina ? `<img src="${raw(g.slug, g.copertina)}" alt="${t('x.app.copertina_di', { nome: esc(nomeGioco(g)) })}">` : initial(g)}</div>
      <div>
        <div class="row">${statoTag(scheda.stato)}<span class="tag">${esc(scheda.tipo ? nomeTipoGioco(scheda.tipo) : t('x.app.tipo_da_definire'))}</span></div>
        <h1 style="margin-top:12px">${esc(scheda.nome || g.slug)}</h1>
        <p class="muted" style="max-width:62ch">${esc(scheda.pitch || t('x.app.manca_pitch'))}</p>
        <dl class="stats"><div><dt>${t('x.app.giocatori')}</dt><dd>${range(scheda)}${gi.ideale ? ` <span class="muted">(${esc(gi.ideale)})</span>` : ''}</dd></div>
          <div><dt>${t('x.app.durata')}</dt><dd>${esc(scheda.durata_minuti || '?')} min</dd></div><div><dt>${t('x.app.eta')}</dt><dd>${scheda.eta_minima ? `${esc(scheda.eta_minima)}+` : '?'}</dd></div>
          <div><dt>${t('x.app.versione')}</dt><dd>v${esc(scheda.versione || '0.1')}</dd></div></dl>
        ${(scheda.meccaniche || []).length ? `<div class="chips">${scheda.meccaniche.map((m) => `<span class="tag">${esc(m)}</span>`).join('')}</div>` : ''}
        <div class="row" style="margin-top:16px"><a class="btn ink" href="#/g/${g.slug}/chat">${icon('chat')}${t('x.app.continua_chat')}</a>
          <a class="btn" href="#/digital/${g.slug}">${icon('play')}${t('nav.digital')}</a>
          <button class="btn ghost danger" data-elimina-progetto>${icon('trash')}${t('x.app.elimina_progetto')}</button>
          ${g.copertina ? '' : `<span class="hint">${t('x.app.copertina_carica', { asset: `<a href="#/g/${g.slug}/asset">${t('x.app.sez_asset')}</a>` })}</span>`}</div>
      </div>
    </div>
    <div class="grid-2" style="margin-top:28px">
      <form class="panel" data-scheda>
        <h2>${t('x.app.scheda_gioco')}</h2>
        <div class="form-grid">
          <label class="field half">${t('x.app.f_nome')}<input name="nome" value="${esc(scheda.nome)}" required></label>
          <label class="field">${t('x.app.f_stato')}<select name="stato">${STATI.map((s) => `<option value="${s}"${s === scheda.stato ? ' selected' : ''}>${tr(`stato.${s}`)}</option>`).join('')}</select></label>
          <label class="field">${t('x.app.f_tipo')}<select name="tipo">${TIPI.map((s) => `<option value="${s}"${s === scheda.tipo ? ' selected' : ''}>${nomeTipoGioco(s)}</option>`).join('')}</select></label>
          <label class="field wide">Pitch<textarea name="pitch" rows="2" placeholder="${t('x.app.f_pitch_ph')}">${esc(scheda.pitch)}</textarea></label>
          <label class="field">${t('x.app.f_min')}<input type="number" name="min" min="1" max="10" value="${esc(gi.min ?? 1)}"></label>
          <label class="field">${t('x.app.f_max')}<input type="number" name="max" min="1" max="10" value="${esc(gi.max ?? 4)}"></label>
          <label class="field">${t('x.app.f_ideali')}<input type="number" name="ideale" min="1" max="10" value="${esc(gi.ideale ?? '')}"></label>
          <label class="field">${t('x.app.f_durata')}<input type="number" name="durata_minuti" min="0" step="5" value="${esc(scheda.durata_minuti || '')}"></label>
          <label class="field">${t('x.app.f_eta')}<input type="number" name="eta_minima" min="0" value="${esc(scheda.eta_minima || '')}"></label>
          <label class="field">${t('x.app.f_peso')}<input type="number" name="peso" min="0" max="5" step="0.1" value="${esc(scheda.peso || '')}"></label>
          <label class="field half">${t('x.app.versione')}<input name="versione" value="${esc(scheda.versione || '0.1')}" class="mono"></label>
          <label class="field wide">${t('x.app.f_meccaniche')}<input name="meccaniche" value="${esc((scheda.meccaniche || []).join(', '))}" placeholder="${t('x.app.f_meccaniche_ph')}"></label>
        </div>
        <div class="row" style="margin-top:16px"><button class="btn ink">${t('x.app.salva_scheda')}</button><span class="hint">${t('x.app.scrive_file', { file: '<code>gioco.json</code>' })}</span></div>
      </form>
      <div>
        <section class="panel"><h2>${t('x.app.stato_lavoro')}</h2>
          <ul class="checklist">${passi.map(([id, label, ok, info]) => `<li class="${ok ? 'done' : ''}"><a href="#/g/${g.slug}/${id}"><span class="dot">${ok ? icon('check') : ''}</span>${label}<small>${info}</small></a></li>`).join('')}</ul>
        </section>
        <section class="panel"><h2>${t('x.app.tdg_componenti')}</h2>
          ${comp.length ? `<ul class="files" style="margin:0">${comp.slice(0, 8).map((c) => `<li><span>${esc(c.nome || c.id)}</span><small>${esc(c.tipo || '')} × ${esc(c.quantita ?? '?')}</small></li>`).join('')}</ul>${comp.length > 8 ? `<p class="hint">${t('x.app.e_altri', { n: comp.length - 8 })}</p>` : ''}`
            : `<p class="hint">${t('x.app.nessun_componente', { chat: `<a href="#/g/${g.slug}/chat">${t('x.app.chat_min')}</a>`, materiali: `<a href="#/g/${g.slug}/materiali">${t('x.app.sez_materiali')}</a>` })}</p>`}
        </section>
      </div>
    </div>`;
  $('[data-scheda]', page).addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    const num = (v) => (v === '' ? 0 : Number(v));
    if (num(f.min) > num(f.max)) return toast(t('x.app.min_supera'), true);
    const next = {
      ...scheda, nome: f.nome.trim(), pitch: f.pitch.trim(), tipo: f.tipo, stato: f.stato, versione: f.versione.trim() || '0.1',
      giocatori: { min: num(f.min), max: num(f.max), ideale: num(f.ideale) }, durata_minuti: num(f.durata_minuti), eta_minima: num(f.eta_minima), peso: num(f.peso),
      meccaniche: f.meccaniche.split(',').map((s) => s.trim()).filter(Boolean), aggiornato: oggi(),
    };
    try { await write(g.slug, 'gioco.json', JSON.stringify(next, null, 2) + '\n'); toast(t('x.app.scheda_salvata')); render(); } catch (err) { toast(err.message, true); }
  });
}

/* ---------- editor markdown (regolamento, meccaniche, pitch, personas) ---------- */
async function mdEditor(page, base, p, { title, desc, top }) {
  let saved = await read(base, p), text = saved;
  page.innerHTML = `${head(title, desc)}<div data-top></div>
    <div class="editor"><div class="editor-bar"><div class="tabs" role="tablist">
      <button role="tab" data-tab="view">${t('x.app.md_anteprima')}</button><button role="tab" data-tab="edit">${t('x.app.modifica')}</button></div>
      <span class="status" data-status></span><button class="btn ink small" data-save disabled>${t('x.app.salva')}</button></div>
      <div data-body></div></div>`;
  const body = $('[data-body]', page), status = $('[data-status]', page), save = $('[data-save]', page);
  const paintTop = () => { if (top) $('[data-top]', page).innerHTML = top(saved); };
  const dirty = () => { S.dirty = text !== saved; save.disabled = !S.dirty; status.textContent = S.dirty ? t('x.app.non_salvate') : t('x.app.salvato_in', { file: p }); };
  const show = (tab) => {
    $$('[data-tab]', page).forEach((b) => b.setAttribute('aria-selected', b.dataset.tab === tab));
    if (tab === 'edit') {
      body.innerHTML = `<textarea spellcheck="true" aria-label="${t('x.app.testo_md')}"></textarea>`;
      const ta = $('textarea', body); ta.value = text; ta.focus();
      ta.addEventListener('input', () => { text = ta.value; dirty(); });
    } else body.innerHTML = `<div class="prose">${md(text) || `<p class="muted">${t('x.app.md_vuoto')}</p>`}</div>`;
  };
  const doSave = async () => {
    try { await write(base, p, text); saved = text; dirty(); paintTop(); toast(t('x.app.salvato')); } catch (e) { toast(e.message, true); }
  };
  $$('[data-tab]', page).forEach((b) => b.addEventListener('click', () => show(b.dataset.tab)));
  save.addEventListener('click', doSave);
  page.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); if (S.dirty) doSave(); } });
  paintTop(); dirty(); show(filled(text) > 3 ? 'view' : 'edit');
}

const chatLink = (g, label = t('x.app.raccontalo')) => `<a class="btn small" href="#/g/${g.slug}/chat">${icon('chat')}${label}</a>`;
// M24 (proposta 3): dopo un import la Versione di Mintboard completa non c'è ancora: si scrive la prima volta che il designer apre la pagina
async function viewRegolamento(page, g) {
  const [reg, testo] = await Promise.all([read(g.slug, 'regolamento.md'), read(g.slug, 'import/testo.txt')]);
  const apri = () => mdEditor(page, g.slug, 'regolamento.md', { title: t('x.app.regolamento'), desc: t('x.app.reg_desc') });
  if (filled(reg) > 3 || !testo.trim()) return apri();
  let st = await api(`/api/regolamento/scrivi?g=${enc(g.slug)}`).catch(() => ({}));
  if (!st.in_corso) st = await api(`/api/regolamento/scrivi?g=${enc(g.slug)}`, { method: 'POST' }).catch((e) => { toast(e.message, true); return {}; });
  if (!st.in_corso) return apri();
  page.innerHTML = `${head(t('x.app.regolamento'), t('x.app.reg_desc_breve'))}<p class="hint"><span class="dots"><i></i><i></i><i></i></span> ${t('x.app.reg_scrivendo')}</p>`;
  const giro = setInterval(async () => {
    if (!page.isConnected) return clearInterval(giro);
    const s = await api(`/api/regolamento/scrivi?g=${enc(g.slug)}`).catch(() => ({}));
    if (!s.in_corso) { clearInterval(giro); apri(); }
  }, 4000);
}
const viewMeccaniche = (page, g) => mdEditor(page, g.slug, 'meccaniche.md', {
  title: t('x.app.sez_meccaniche'), desc: t('x.app.mec_desc'),
  top: (t) => { const d = section(t, 'Da decidere'); return d && d.replace(/^\s*[-*]\s*$/gm, '').trim()
    ? `<div class="callout"><h2>${icon('alert')}${tr('x.app.da_decidere')}</h2><div class="prose">${md(d)}</div><div class="row" style="margin-top:10px"><button class="btn small" data-decidi>${icon('chat')}${tr('x.app.decidiamo')}</button></div></div>` : ''; },
}).then(() => page.addEventListener('click', (e) => { if (e.target.closest('[data-decidi]')) askAI(g.slug, t('x.app.riprendiamo')); }));
async function viewPitch(page, g) {
  await mdEditor(page, g.slug, 'pitch/pitch.md', { title: t('x.app.sez_pitch'), desc: t('x.app.pitch_desc') });
  const altri = (await ls(g.slug, 'pitch')).filter((f) => !f.dir && f.name !== 'pitch.md');
  page.insertAdjacentHTML('beforeend', `<div class="section-head"><h2>${t('x.app.materiali_pitch')}</h2></div>${dropHTML('', t('x.app.pdf_img_video'))}
    ${altri.length ? `<ul class="files">${altri.map((f) => `<li><a href="${raw(g.slug, `pitch/${f.name}`)}" target="_blank">${esc(f.name)}</a><small>${f.mtime}</small></li>`).join('')}</ul>` : ''}`);
  dropzone($('.drop', page), async (files) => { await uploadAll(g.slug, 'pitch', files); viewPitch(page, g); });
}

/* ---------- Fonti ---------- */
async function viewFonti(page, g) {
  const files = (await ls(g.slug, 'fonti')).filter((f) => !f.dir && f.name !== 'README.md');
  const orig = (await readJSON(g.slug, 'gioco.json', {})).regolamento_originale?.file || '';
  page.innerHTML = `${head(t('x.app.sez_fonti'), t('x.app.fonti_desc'),
    `<button class="btn ink" data-import ${files.length ? '' : `disabled title="${t('x.app.carica_prima')}"`}>${icon('chat')}${t('x.app.fai_leggere')}</button>`)}
    ${dropHTML('.pdf,.doc,.docx,.md,.txt,.odt,.rtf,.html', t('x.app.fonti_formati'))}
    ${files.length ? `<ul class="files">${files.map((f) => `<li>${icon('fileUp')}<a href="${raw(g.slug, `fonti/${f.name}`)}" target="_blank">${esc(f.name)}</a><small>${(f.size / 1024).toFixed(0)} KB · ${f.mtime}</small>${orig === `fonti/${f.name}` ? `<span class="tdg-origine">${t('x.app.originale')}</span>`
      : /\.(pdf|docx?|odt|md|txt)$/i.test(f.name) ? `<button class="btn ghost small" data-originale="${esc(f.name)}" title="${tr('x.app.diventa_originale')}">${tr('x.app.e_regolamento')}</button>` : ''}</li>`).join('')}</ul>`
      : `<p class="hint" style="margin-top:14px">${t('x.app.fonti_vuote')}</p>`}`;
  dropzone($('.drop', page), async (fs) => { await uploadAll(g.slug, 'fonti', fs); viewFonti(page, g); });
  $$('[data-originale]', page).forEach((b) => b.addEventListener('click', async () => {
    try { await api(`/api/originale?g=${enc(g.slug)}&file=${enc(`fonti/${b.dataset.originale}`)}`, { method: 'POST' }); toast(t('x.app.ora_originale', { file: b.dataset.originale })); viewFonti(page, g); } catch (e) { toast(e.message, true); }
  }));
  $('[data-import]', page).addEventListener('click', () => askAI(g.slug, t('x.app.leggi_fonti')));
}

/* ---------- Materiali ---------- */
function sheet(columns, rows, { thumb } = {}) {
  return `<div class="sheet"><table><thead><tr>${thumb ? '<th></th>' : ''}${columns.map((c) => `<th>${esc(c)}</th>`).join('')}<th><span class="sr">${t('x.app.rimuovi')}</span></th></tr></thead>
    <tbody>${rows.map((r, i) => `<tr data-i="${i}">${thumb ? `<td class="thumb">${thumb(r)}</td>` : ''}${columns.map((c, j) => `<td><input aria-label="${esc(c)}" data-j="${j}" value="${esc(r[j])}"></td>`).join('')}
      <td class="del"><button class="btn ghost icon" data-del aria-label="${t('x.app.rimuovi_riga')}">${icon('x')}</button></td></tr>`).join('')}</tbody></table></div>`;
}
const readSheet = (el) => $$('tbody tr', el).map((tr) => $$('input', tr).map((i) => i.value));

async function viewMateriali(page, g) {
  const mat = await readJSON(g.slug, 'materiali/materiali.json', { componenti: [] });
  const comp = mat.componenti || [];
  const arrayKeys = new Set(comp.flatMap((c) => Object.keys(c).filter((k) => Array.isArray(c[k]))));
  const ccols = [...new Set(['id', 'tipo', 'nome', 'quantita', 'misure_mm', 'asset', 'note', ...comp.flatMap(Object.keys)])];
  let crows = comp.map((c) => ccols.map((k) => (Array.isArray(c[k]) ? c[k].join(', ') : typeof c[k] === 'object' && c[k] ? JSON.stringify(c[k]) : c[k] ?? '')));
  const csv = parseCSV(await read(g.slug, 'materiali/carte.csv'));
  const kcols = csv[0] || ['id', 'mazzo', 'nome', 'quantita', 'costo', 'effetto', 'testo', 'asset'];
  let krows = csv.slice(1);
  const ai = kcols.indexOf('asset');
  const thumb = (r) => (r[ai] && IMG.test(r[ai]) ? `<img src="${mini(`${raw(g.slug, r[ai])}`)}" alt="" loading="lazy" data-err="togli">` : '');
  const sync = () => { const c = $('[data-c] .sheet', page), k = $('[data-k] .sheet', page); if (c) crows = readSheet(c); if (k) krows = readSheet(k); };

  const paint = () => {
    page.innerHTML = `${head(t('x.app.sez_materiali'), t('x.app.materiali_desc'), chatLink(g, t('x.app.descrivi_comp')))}
      <div class="section-head"><h2>${t('x.app.tdg_componenti')} <span class="muted mono">${crows.length}</span></h2>
        <div class="row"><button class="btn small" data-add="c">${icon('plus')}${t('x.app.componente')}</button><button class="btn ink small" data-save="c">${t('x.app.salva_componenti')}</button></div></div>
      <div data-c>${crows.length ? sheet(ccols, crows) : `<p class="empty-line">${t('x.app.nessun_comp_vuoto')}</p>`}</div>
      <div class="section-head"><h2>${t('nav.carte')} <span class="muted mono">${krows.length}</span></h2>
        <div class="row"><button class="btn small" data-add="k">${icon('plus')}${t('x.app.carta')}</button><button class="btn ink small" data-save="k">${t('x.app.salva_carte')}</button></div></div>
      <div data-k>${krows.length ? sheet(kcols, krows, { thumb: ai >= 0 && thumb }) : `<p class="empty-line">${t('x.app.nessuna_carta')}</p>`}</div>`;
    $$('[data-add]', page).forEach((b) => b.addEventListener('click', () => { sync(); if (b.dataset.add === 'c') crows.push(ccols.map(() => '')); else krows.push(kcols.map(() => '')); S.dirty = true; paint(); }));
    $$('[data-del]', page).forEach((b) => b.addEventListener('click', () => { sync(); (b.closest('[data-c]') ? crows : krows).splice(Number(b.closest('tr').dataset.i), 1); S.dirty = true; paint(); }));
    $$('input', page).forEach((i) => i.addEventListener('input', () => (S.dirty = true)));
    $('[data-save="c"]', page).addEventListener('click', async () => {
      sync();
      const out = crows.filter((r) => r.some(Boolean)).map((r) => Object.fromEntries(ccols.map((k, j) => [k, r[j]]).filter(([, v]) => v !== '')
        .map(([k, v]) => [k, arrayKeys.has(k) ? v.split(',').map((s) => s.trim()).filter(Boolean) : /^\d+$/.test(v) ? Number(v) : v])));
      try { await write(g.slug, 'materiali/materiali.json', JSON.stringify({ ...mat, componenti: out }, null, 2) + '\n'); S.dirty = false; toast(t('x.app.componenti_salvati')); } catch (e) { toast(e.message, true); }
    });
    $('[data-save="k"]', page).addEventListener('click', async () => {
      sync();
      try { await write(g.slug, 'materiali/carte.csv', toCSV([kcols, ...krows.filter((r) => r.some(Boolean))])); S.dirty = false; toast(t('x.app.carte_salvate')); } catch (e) { toast(e.message, true); }
    });
  };
  paint();
}

/* ---------- Asset ---------- */
const CARTELLE = [['caricate', t('x.app.c_caricate')], ['riferimenti', t('x.app.c_riferimenti')], ['generate', t('x.app.c_generate')], ['finali', t('x.app.c_finali')]];
async function viewAsset(page, g, cartella = 'caricate') {
  const [files, palette, fonts, registro] = await Promise.all([ls(g.slug, `asset/${cartella}`), readJSON(g.slug, 'asset/palette.json', {}), ls(g.slug, 'asset/font'), read(g.slug, 'asset/registro.md')]);
  const imgs = files.filter((f) => !f.dir && IMG.test(f.name)), altri = files.filter((f) => !f.dir && !IMG.test(f.name));
  const key = S.stato?.chiavi?.GEMINI_API_KEY;
  const gruppi = Object.keys(palette).length ? Object.keys(palette) : ['primari', 'secondari', 'giocatori'];
  page.innerHTML = `${head(t('x.app.sez_asset'), t('x.app.asset_desc'),
    `<button class="btn" data-asset-ai>${icon('chat')}${t('x.app.chiedi_asset')}</button>`)}
    ${key ? '' : `<p class="hint" style="margin-top:-12px">${t('x.app.senza_gemini')}</p>`}
    <div class="grid-2">
      <div>
        <div class="row" style="justify-content:space-between"><div class="seg" role="group" aria-label="${t('x.app.cartella')}">${CARTELLE.map(([id, l]) => `<button data-dir="${id}" aria-pressed="${id === cartella}">${l}</button>`).join('')}</div>
          <span class="hint mono">${imgs.length === 1 ? t('x.app.n_immagini1', { n: 1 }) : t('x.app.n_immagini', { n: imgs.length })}</span></div>
        <div style="margin-top:14px">${dropHTML('image/*', t('x.app.immagini_in', { cartella: `<b>${cartella}</b>` }))}</div>
        ${imgs.length ? `<div class="gallery">${imgs.map((f) => `<figure><a href="${raw(g.slug, `asset/${cartella}/${f.name}`)}" target="_blank"><img src="${mini(`${raw(g.slug, `asset/${cartella}/${f.name}`)}`)}" alt="${esc(f.name)}" loading="lazy"></a><figcaption title="${esc(f.name)}">${esc(f.name)}</figcaption></figure>`).join('')}</div>`
          : `<p class="hint" style="margin-top:14px">${t('x.app.cartella_vuota')}</p>`}
        ${altri.length ? `<ul class="files">${altri.map((f) => `<li><a href="${raw(g.slug, `asset/${cartella}/${f.name}`)}" target="_blank">${esc(f.name)}</a><small>${f.mtime}</small></li>`).join('')}</ul>` : ''}
      </div>
      <div>
        <section class="panel"><h2>Palette</h2>
          ${gruppi.map((k) => `<div class="palette-label">${esc({ primari: t('x.app.pal_primari'), secondari: t('x.app.pal_secondari'), giocatori: t('x.app.pal_giocatori') }[k] || k)}</div>
            <div class="swatches">${(palette[k] || []).map((c, i) => `<button class="swatch" style="background:${esc(c)}" data-rm="${esc(k)}:${i}" aria-label="${t('x.app.rimuovi_colore', { colore: esc(c) })}" title="${esc(c)}"></button>`).join('')}
              <span class="swatch-add"><input type="color" value="#2547d0" aria-label="${t('x.app.colore_da_aggiungere', { gruppo: esc(k) })}" data-color="${esc(k)}"><button class="btn small" data-addc="${esc(k)}">${icon('plus')}${t('x.app.aggiungi')}</button></span></div>`).join('')}
        </section>
        <section class="panel"><h2>Font</h2>
          ${fonts.filter((f) => !f.dir).length ? `<ul class="files" style="margin:0 0 12px">${fonts.filter((f) => !f.dir).map((f) => `<li><span>${esc(f.name)}</span></li>`).join('')}</ul>` : `<p class="hint">${t('x.app.nessun_font')}</p>`}
          <div class="drop" data-fontdrop>${icon('upload')}<div>Font <label>${t('x.app.sfoglia')}<input type="file" multiple hidden accept=".ttf,.otf,.woff,.woff2"></label></div></div>
        </section>
      </div>
    </div>
    ${filled(registro) ? `<div class="section-head"><h2>${t('x.app.registro')}</h2></div><div class="prose" style="padding:0;max-width:none">${md(registro.replace(/^# .*$/m, ''))}</div>` : ''}`;
  $$('[data-dir]', page).forEach((b) => b.addEventListener('click', () => viewAsset(page, g, b.dataset.dir)));
  dropzone($('.drop', page), async (fs) => { await uploadAll(g.slug, `asset/${cartella}`, fs.filter((f) => IMG.test(f.name))); viewAsset(page, g, cartella); });
  dropzone($('[data-fontdrop]', page), async (fs) => { await uploadAll(g.slug, 'asset/font', fs); viewAsset(page, g, cartella); });
  const savePalette = async () => { await write(g.slug, 'asset/palette.json', JSON.stringify(palette, null, 2) + '\n'); viewAsset(page, g, cartella); };
  $$('[data-addc]', page).forEach((b) => b.addEventListener('click', () => { const k = b.dataset.addc; (palette[k] ||= []).push($(`[data-color="${k}"]`, page).value.toUpperCase()); savePalette(); }));
  $$('[data-rm]', page).forEach((b) => b.addEventListener('click', () => { const [k, i] = b.dataset.rm.split(':'); palette[k].splice(Number(i), 1); savePalette(); }));
  $('[data-asset-ai]', page).addEventListener('click', () => askAI(g.slug, t('x.app.mi_serve_asset'), false));
}

/* ---------- Note ---------- */
async function viewNote(page, g) {
  // i valori salvati nella tabella restano in italiano: qui solo le scritte
  const scritte = { migliorare: tr('x.app.n_migliorare'), tenere: tr('x.app.n_tenere'), 'bug di regola': tr('x.app.n_bug'), idea: tr('x.app.n_idea'), domanda: tr('x.app.n_domanda'), design: tr('x.app.o_design'), playtest: tr('x.app.o_playtest'), aperta: tr('x.app.s_aperta'), 'in lavoro': tr('x.app.s_lavoro'), fatta: tr('x.app.s_fatta'), scartata: tr('x.app.s_scartata') };
  const scritta = (v) => scritte[v] || v;
  const text = await read(g.slug, 'note.md');
  const t = findTable(text, 'ID');
  if (!t) { page.innerHTML = `${head(tr('x.app.sez_note'))}<p>${tr('x.app.note_no_tabella', { file: '<code>note.md</code>', inizio: '<code>| ID |</code>' })}</p>`; return; }
  const rows = t.rows.map((r) => Array.from({ length: 7 }, (_, i) => r[i] ?? ''));
  const save = async (msg) => { try { await write(g.slug, 'note.md', replaceTableRows(t, rows)); toast(msg); render(); } catch (e) { toast(e.message, true); } };
  page.innerHTML = `${head(tr('x.app.sez_note'), tr('x.app.note_desc'),
    `<button class="btn ink" data-work>${icon('chat')}${tr('x.app.lavora_note')}</button>`)}
    <form class="note-form" data-add>
      <label class="field">${tr('x.app.nuova_nota')}<input name="nota" required placeholder="${tr('x.app.nota_ph')}"></label>
      <label class="field">${tr('x.app.f_tipo')}<select name="tipo">${['migliorare', 'tenere', 'bug di regola', 'idea', 'domanda'].map((s) => `<option value="${s}">${scritta(s)}</option>`).join('')}</select></label>
      <label class="field">${tr('x.app.origine')}<select name="origine">${['design', 'playtest'].map((s) => `<option value="${s}">${scritta(s)}</option>`).join('')}</select></label>
      <button class="btn">${icon('plus')}${tr('x.app.aggiungi')}</button>
    </form>
    <div class="board">${NOTE_STATI.map((st) => { const list = rows.map((r, i) => [r, i]).filter(([r]) => (r[5] || 'aperta') === st);
      return `<section class="col" aria-label="${scritta(st)}"><h3>${scritta(st)}<span>${list.length}</span></h3>
        ${list.map(([r, i]) => `<article class="note"><div class="meta"><span>${esc(r[0])}</span><span>${esc(r[1])}</span><span>${esc(scritta(r[3]))}</span>${st === 'aperta' ? `<input type="checkbox" data-pick="${esc(r[0])}" aria-label="${tr('x.app.scegli_nota', { id: esc(r[0]) })}">` : ''}</div>
          <p>${esc(r[4])}</p>
          ${st === 'fatta' || st === 'scartata' ? `<input class="esito" data-esito="${i}" value="${esc(r[6])}" placeholder="${st === 'fatta' ? tr('x.app.versione_ph') : tr('x.app.motivo')}" aria-label="${tr('x.app.esito')}">` : r[6] ? `<span class="esito">${esc(r[6])}</span>` : ''}
          <select data-move="${i}" aria-label="${tr('x.app.sposta_nota')}">${NOTE_STATI.map((s) => `<option value="${s}"${s === st ? ' selected' : ''}>${scritta(s)}</option>`).join('')}</select></article>`).join('') || `<p class="hint" style="margin:4px">${tr('x.app.nessuna_nota')}</p>`}</section>`; }).join('')}</div>`;
  $('[data-add]', page).addEventListener('submit', (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    const next = Math.max(0, ...rows.map((r) => Number(String(r[0]).replace(/\D/g, '')) || 0)) + 1;
    rows.push([String(next), oggi(), f.origine, f.tipo, f.nota.trim(), 'aperta', '']);
    save(tr('x.app.nota_aggiunta'));
  });
  $$('[data-move]', page).forEach((s) => s.addEventListener('change', () => { rows[s.dataset.move][5] = s.value; save(tr('x.app.nota_spostata', { stato: scritta(s.value) })); }));
  $$('[data-esito]', page).forEach((s) => s.addEventListener('change', () => { rows[s.dataset.esito][6] = s.value; save(tr('x.app.esito_salvato')); }));
  $('[data-work]', page).addEventListener('click', () => {
    const ids = $$('[data-pick]:checked', page).map((c) => c.dataset.pick);
    askAI(g.slug, tr('x.app.lavora_msg', { ids: ids.length ? ` ${ids.join(', ')}` : '' }));
  });
}

/* ---------- Playtest ---------- */
async function personas() { return (S.personas ||= await api('/api/persone').catch(() => [])); }
async function viewPlaytest(page, g) {
  const [pp, tavoliFiles, report, partite] = await Promise.all([personas(), ls(g.slug, 'playtest/tavoli'), ls(g.slug, 'playtest/report'), ls(g.slug, 'playtest/partite')]);
  const locali = (await ls(g.slug, 'playtest/persone')).filter((f) => f.name.endsWith('.md')).map((f) => ({ slug: f.name.replace(/\.md$/, ''), nome: tr('x.app.del_gioco', { nome: f.name.replace(/\.md$/, '') }) }));
  const tutte = [{ slug: 'umano', nome: tr('x.app.tu_umano') }, ...locali, ...[...pp].sort((a, b) => (a.nome || '').localeCompare(b.nome || ''))];
  const tavoli = await Promise.all(tavoliFiles.filter((f) => f.name.endsWith('.json')).map(async (f) => ({ file: f.name, ...(await readJSON(g.slug, `playtest/tavoli/${f.name}`, {})) })));
  const nomeP = (s) => tutte.find((p) => p.slug === s)?.nome || s;
  let posti = ['umano', 'novizio', 'novizio', 'casual-sociale'];
  const opts = (sel) => tutte.map((p) => `<option value="${esc(p.slug)}"${p.slug === sel ? ' selected' : ''}>${esc(p.nome)}</option>`).join('');
  const espandi = (t) => (t.posti || []).flatMap((p) => Array(p.quanti || 1).fill(p.persona));
  const descrivi = (t) => (t.posti || []).map((p) => `${p.quanti > 1 ? `${p.quanti}× ` : ''}${nomeP(p.persona)}`).join(', ');

  page.innerHTML = `${head(tr('x.app.sez_playtest'), tr('x.app.pt_desc'))}
    <div class="grid-2">
      <form class="panel" data-builder><h2>${tr('x.app.costruisci_tavolo')}</h2>
        <div class="form-grid"><label class="field half">${tr('x.app.nome_tavolo')}<input name="nome" required placeholder="${tr('x.app.tavolo_ph')}"></label>
          <div class="field half"><span>${tr('x.app.posti')}</span><div class="range"><input type="range" min="1" max="10" name="n" value="${posti.length}" aria-label="${tr('x.app.num_posti')}"><output>${posti.length}</output></div></div></div>
        <label class="row" style="margin-top:14px;font-size:.9rem"><input type="checkbox" name="uguali">${tr('x.app.tutti_uguali')}</label>
        <div class="seats" data-seats></div>
        <div class="row"><button class="btn ink">${tr('x.app.salva_tavolo')}</button><span class="hint">${tr('x.app.scrive_file', { file: '<code>playtest/tavoli/</code>' })}</span></div>
      </form>
      <div>
        <section class="panel"><h2>${tr('x.app.gioca')}</h2>
          <div class="row"><button class="btn ink" type="button" data-digital>${icon('play')}${tr('x.app.prova_digital')}</button><button class="btn" data-pt type="button">${icon('chat')}${tr('x.app.partita_commentata')}</button></div>
          <p class="hint">${tr('x.app.pt_info')}</p>
        </section>
        <section class="panel"><h2>${tr('x.app.tavoli_salvati')}</h2>
          <div class="tavoli">${tavoli.map((t, i) => `<div class="tavolo"><div><b>${esc(t.nome || t.file)}</b><br><small>${esc(descrivi(t))}</small></div><button class="btn small" type="button" data-load="${i}">${tr('x.app.carica')}</button></div>`).join('') || `<p class="hint">${tr('x.app.nessun_tavolo')}</p>`}</div>
        </section>
      </div>
    </div>
    <div class="section-head"><h2>${tr('x.app.report')}</h2><span class="hint mono">${partite.filter((f) => !f.dir).length === 1 ? tr('x.app.partite_registrate1', { n: 1 }) : tr('x.app.partite_registrate', { n: partite.filter((f) => !f.dir).length })}</span></div>
    ${report.length ? `<ul class="files">${report.sort((a, b) => b.name.localeCompare(a.name)).map((f) => `<li><a href="${raw(g.slug, `playtest/report/${f.name}`)}" target="_blank">${esc(f.name)}</a><small>${f.mtime}</small></li>`).join('')}</ul>` : `<p class="empty-line">${tr('x.app.nessun_report')}</p>`}`;

  const form = $('[data-builder]', page), seats = $('[data-seats]', page);
  const paintSeats = () => {
    seats.innerHTML = form.uguali.checked ? `<div class="seat" style="grid-column:1/-1"><b>${tr('x.app.posti_stessa', { n: posti.length })}</b><select data-seat="all" aria-label="${tr('x.app.persona_tutti')}">${opts(posti[0])}</select></div>`
      : posti.map((p, i) => `<div class="seat"><b>${tr('x.app.posto_n', { n: i + 1 })}</b><select data-seat="${i}" aria-label="${tr('x.app.persona_posto', { n: i + 1 })}">${opts(p)}</select></div>`).join('');
    $$('[data-seat]', seats).forEach((s) => s.addEventListener('change', () => { if (s.dataset.seat === 'all') posti = posti.map(() => s.value); else posti[s.dataset.seat] = s.value; }));
  };
  form.n.addEventListener('input', () => { const n = Number(form.n.value); $('output', form).textContent = n; posti = Array.from({ length: n }, (_, i) => posti[i] ?? (form.uguali.checked ? posti[0] : 'novizio')); paintSeats(); });
  form.uguali.addEventListener('change', () => { if (form.uguali.checked) posti = posti.map(() => posti[0]); paintSeats(); });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const compressi = posti.reduce((acc, p) => { const last = acc[acc.length - 1]; if (last && last.persona === p) last.quanti = (last.quanti || 1) + 1; else acc.push({ persona: p }); return acc; }, []);
    const file = `${slugify(form.nome.value) || 'tavolo'}.json`;
    try { await write(g.slug, `playtest/tavoli/${file}`, JSON.stringify({ nome: form.nome.value.trim(), posti: compressi }) + '\n'); toast(tr('x.app.tavolo_salvato', { file })); viewPlaytest(page, g); } catch (err) { toast(err.message, true); }
  });
  $$('[data-load]', page).forEach((b) => b.addEventListener('click', () => {
    const t = tavoli[b.dataset.load]; posti = espandi(t); if (!posti.length) posti = ['umano'];
    form.nome.value = t.nome || ''; form.n.value = posti.length; $('output', form).textContent = posti.length;
    form.uguali.checked = new Set(posti).size === 1 && posti.length > 1; paintSeats();
  }));
  $('[data-digital]', page)?.addEventListener('click', () => giocaDigital(g.slug));
  $('[data-pt]', page)?.addEventListener('click', () => askAI(g.slug, tr('x.app.simula_msg')));
  paintSeats();
}


/* ---------- Memoria e versioni ---------- */
async function viewMemoria(page, g) {
  const [mem, versioni, scheda] = await Promise.all([read(g.slug, 'memoria.md'), api(`/api/versioni?g=${enc(g.slug)}`).catch(() => []), readJSON(g.slug, 'gioco.json', {})]);
  page.innerHTML = `${head(t('x.app.sez_memoria'), t('x.app.memoria_desc'))}
    <div class="grid-2">
      <div class="panel" style="padding:0"><div class="prose">${md(mem.replace(/^# .*$/m, ''))}</div></div>
      <section class="panel"><h2>${t('x.app.versioni')}</h2><p class="hint">${t('x.app.versione_attuale', { v: `<b class="mono">v${esc(scheda.versione || '0.1')}</b>` })}</p>
        ${versioni.length ? `<ul class="files">${versioni.map((v) => `<li><span class="mono hint">${esc(v.hash)}</span><span>${esc(v.msg)}</span><small>${esc(v.data)}</small></li>`).join('')}</ul>` : `<p class="hint">${t('x.app.nessun_commit')}</p>`}
      </section>
    </div>`;
}

/* ---------- Personas ---------- */
const PARAMS = [['forza', t('x.app.par_forza')], ['casualita', t('x.app.par_casualita')], ['rischio', t('x.app.par_rischio')], ['interazione', t('x.app.par_interazione')], ['errori_regole', t('x.app.par_errori')]];
async function viewPersonas(page) {
  S.personas = null;
  const pp = [...(await personas())].sort((a, b) => (a.nome || '').localeCompare(b.nome || ''));
  page.innerHTML = `${head('Personas', t('x.app.personas_desc', { n: pp.length }))}
    <form class="row" data-new style="margin-bottom:22px"><input name="nome" required placeholder="${t('x.app.nome_persona_nuova')}" aria-label="${t('x.app.nome_persona_nuova')}" style="min-width:260px"><button class="btn ink">${icon('plus')}${t('x.app.nuova_persona')}</button></form>
    <div class="people">${pp.map((p) => `<a class="person" href="#/personas/${esc(p.slug)}"><header><h3>${esc(p.nome || p.slug)}</h3><span class="hint">${esc(p.eta || '')}</span></header>
      <div class="bars">${PARAMS.map(([k, l]) => { const v = Math.max(0, Math.min(1, Number(p[k]) || 0)); return `<div class="bar">${l}<i style="--v:${v * 100}%"></i><span>${v.toFixed(2)}</span></div>`; }).join('')}</div>
      <span class="hint">${esc(p.esperienza ? tr('x.app.esperienza', { livello: { nessuna: tr('x.app.es_nessuna'), bassa: tr('x.app.es_bassa'), media: tr('x.app.es_media'), alta: tr('x.app.es_alta') }[p.esperienza] || p.esperienza }) : '')}${p.secondi_per_mossa ? ` · ${tr('x.app.s_per_mossa', { n: esc(p.secondi_per_mossa) })}` : ''}</span></a>`).join('')}</div>`;
  $('[data-new]', page).addEventListener('submit', async (e) => {
    e.preventDefault();
    const nome = e.target.nome.value.trim(), slug = slugify(nome);
    if (!slug) return;
    if (pp.some((p) => p.slug === slug)) return toast(t('x.app.esiste_gia', { slug }), true);
    const base = await read('@persone', 'novizio.md');
    const text = base.replace(/^nome:.*$/m, `nome: ${nome}`).replace(/^# .*$/m, `# ${nome}`);
    try { await write('@persone', `${slug}.md`, text); location.hash = `#/personas/${slug}`; } catch (err) { toast(err.message, true); }
  });
}
const viewPersona = (page, slug) => mdEditor(page, '@persone', `${slug}.md`, { title: slug, desc: t('x.app.persona_desc') });

/* ---------- Impostazioni ---------- */
async function viewSettings(page) {
  const tema = localStorage.getItem('reiner.tema') || 'sistema';
  const k = S.stato?.chiavi || {};
  const pill = (on) => `<span class="pill ${on ? 'on' : 'off'}">${on ? t('imp.trovata') : t('imp.assente')}</span>`;
  page.innerHTML = `${head(t('impostazioni'))}
    <div class="settings">
      <section class="panel"><h2>${t('imp.aspetto')}</h2>
        <div class="set-row"><div><b>${t('imp.tema')}</b><p>${t('imp.tema.info')}</p></div>
          <div class="seg" role="group" aria-label="${t('imp.tema')}">${[['chiaro', t('imp.chiaro')], ['scuro', t('imp.scuro')], ['sistema', t('imp.sistema')]].map(([v, l]) => `<button data-tema="${v}" aria-pressed="${v === tema}">${l}</button>`).join('')}</div></div>
        ${LINGUE.length > 1 ? `<div class="set-row"><div><b>${t('imp.lingua')}</b><p>${t('imp.lingua.info')}</p></div><select data-lingua aria-label="${t('imp.lingua')}">${LINGUE.map(([v, l]) => `<option value="${v}"${v === lingua() ? ' selected' : ''}>${l}</option>`).join('')}</select></div>` : ''}
      </section>
      <section class="panel" id="risparmio"><h2>${t('imp.risparmio')}</h2>
        <div class="set-row"><div><b>${t('imp.livello')}</b><p data-livinfo>${LIVELLI_INFO[S.imp.risparmio] || ''}</p></div>
          <div class="seg" role="group" aria-label="${t('imp.livello.aria')}">${LIVELLI.map(([v, l]) => `<button data-liv="${v}" aria-pressed="${v === S.imp.risparmio}">${l}</button>`).join('')}</div></div>
        <div class="set-row"><div><b>${t('imp.passi')}</b><p>${t('imp.passi.info')}</p></div>
          <input type="checkbox" class="switch" data-stile="passi" aria-label="${t('imp.passi')}"${S.imp.stili?.passi ? ' checked' : ''}></div>
        <div class="set-row"><div><b>${t('imp.minimo')}</b><p>${t('imp.minimo.info')}</p></div>
          <input type="checkbox" class="switch" data-stile="minimo" aria-label="${t('imp.minimo')}"${S.imp.stili?.minimo ? ' checked' : ''}></div>
        <p class="hint">${t('imp.risparmio.nota')}</p>
      </section>
      <section class="panel" id="modello"><h2>${t('imp.modello_ai')}</h2>
        ${S.imp.online ? `<div class="set-row"><div><b>${t('x.app.modello_ragionamento')}</b></div><span class="mod-ai" data-modelli-ai hidden></span></div>` : `<div class="set-row"><div><b>${t('imp.modello')}</b><p>${esc(MODELLI_INFO[S.imp.modello || ''])}</p></div>
          <select data-modello aria-label="${t('imp.modello')}">${Object.keys(MODELLI_INFO).map((v) => `<option value="${v}"${v === (S.imp.modello || '') ? ' selected' : ''}>${MODELLI_NOME[v]}</option>`).join('')}</select></div>
        <div class="set-row"><div><b>Effort</b><p>${esc(EFFORT_INFO[S.imp.effort || ''])}</p></div>
          <div class="seg" role="group" aria-label="Effort">${Object.keys(EFFORT_INFO).map((v) => `<button data-effort="${v}" aria-pressed="${v === (S.imp.effort || '')}">${EFFORT_NOME[v]}</button>`).join('')}</div></div>
        <p class="hint">${t('imp.modello.nota')}</p>`}
      </section>
      ${typeof S.imp.suoni === 'boolean' ? `<section class="panel"><h2>${t('x.app.sez_playtest')}</h2>
        <div class="set-row"><div><b>${t('su.nuovi')}</b><p>${t('su.nuovi.info')}</p></div>
          <input type="checkbox" class="switch" data-suoni-nuovi aria-label="${t('su.nuovi')}"${S.imp.suoni ? ' checked' : ''}></div>
      </section>` : ''}
      <section class="panel"><h2>${t('imp.consumo')}</h2><div data-consumo><p class="hint">${t('imp.calcolo')}</p></div></section>
      ${S.imp.online ? '' : `<section class="panel"><h2>Co-designer</h2>
        <div class="set-row"><div><b>${t('imp.locale')}</b><p>${t('imp.locale.info')}</p></div><span class="pill on">${t('imp.attivo')}</span></div>
      </section>
      <section class="panel"><h2>${t('imp.cartella')}</h2>
        <div class="set-row"><div><b class="mono" style="word-break:break-all">${esc(S.stato?.giochi || 'giochi/')}</b><p>${t('imp.cartella.info')}</p></div></div>
      </section>
      <section class="panel"><h2>${t('imp.chiavi')}</h2>
        <div class="set-row"><div><b>${t('imp.immagini_ai')}</b> <code>GEMINI_API_KEY</code><p>${t('imp.gemini.info')}</p></div>${pill(k.GEMINI_API_KEY)}</div>
        <div class="set-row"><div><b>${t('imp.chat_online')}</b> <code>ANTHROPIC_API_KEY</code><p>${t('imp.anthropic.info')}</p></div>${pill(k.ANTHROPIC_API_KEY)}</div>
        <p class="hint">${t('imp.chiavi.nota')}</p>
      </section>`}
      <section class="panel"><h2>${t('imp.piano')}</h2>
        <p class="hint">${t(S.imp.online ? 'imp.piano.online' : 'imp.piano.locale')}</p>
        <div class="plans" data-piani>${schedePiani()}</div>
      </section>
      <section class="panel"><h2>${t('x.app.account')}</h2>
        ${S.imp.online ? `<div class="set-row"><div><b data-email>${esc(S.conto?.email || '')}</b><p>${t('imp.account.online')}</p></div><a class="btn small" href="/account">${t('side.account')}</a></div>` : `<div class="set-row"><div><b>${t('imp.designer_locale')}</b><p>${t('imp.account.info')}</p></div></div>`}
      </section>
    </div>`;
  $('[data-lingua]', page)?.addEventListener('change', (e) => { localStorage.setItem('reiner.lingua', e.target.value); location.reload(); });   // M61.1: ogni schermata si ridisegna nella lingua nuova
  $$('[data-tema]', page).forEach((b) => b.addEventListener('click', () => { localStorage.setItem('reiner.tema', b.dataset.tema); document.documentElement.dataset.theme = b.dataset.tema; viewSettings(page); }));
  $$('[data-liv]', page).forEach((b) => b.addEventListener('click', async () => {
    await saveImp({ risparmio: b.dataset.liv });
    $$('[data-liv]', page).forEach((x) => x.setAttribute('aria-pressed', x === b)); $('[data-livinfo]', page).textContent = LIVELLI_INFO[b.dataset.liv];
  }));
  $$('[data-stile]', page).forEach((c) => c.addEventListener('change', () => saveImp({ stili: { ...S.imp.stili, [c.dataset.stile]: c.checked } })));
  $('[data-suoni-nuovi]', page)?.addEventListener('change', (e) => saveImp({ suoni: e.target.checked }));
  if (S.imp.online) menuModelli(page);
  $('[data-modello]', page)?.addEventListener('change', async (e) => { await saveImp({ modello: e.target.value }); e.target.closest('.set-row').querySelector('p').textContent = MODELLI_INFO[e.target.value]; renderTop(); });
  $$('[data-effort]', page).forEach((b) => b.addEventListener('click', async () => {
    await saveImp({ effort: b.dataset.effort });
    $$('[data-effort]', page).forEach((x) => x.setAttribute('aria-pressed', x === b)); b.closest('.set-row').querySelector('p').textContent = EFFORT_INFO[b.dataset.effort]; renderTop();
  }));
  api('/api/consumo').then((rows) => {
    const usati = rows.filter((r) => r.risposte);
    const tot = usati.reduce((s, r) => ({ risposte: s.risposte + r.risposte, letti: s.letti + contesto(r), output: s.output + r.output, costo: s.costo + r.costo_usd }), { risposte: 0, letti: 0, output: 0, costo: 0 });
    $('[data-consumo]', page).innerHTML = usati.length ? `<div class="table-wrap"><table><thead><tr><th>${t('imp.c.gioco')}</th><th>${t('imp.c.risposte')}</th><th>${t('imp.c.letti')}</th><th>${t('imp.c.scritti')}</th><th>${t('imp.c.costo')}</th></tr></thead><tbody>
      ${usati.map((r) => `<tr><td>${esc(nomeGioco(S.giochi.find((g) => g.slug === r.slug) || r))}</td><td class="mono">${num(r.risposte)}</td><td class="mono">${num(contesto(r))}</td><td class="mono">${num(r.output)}</td><td class="mono">≈ ${usd(r.costo_usd)}</td></tr>`).join('')}
      <tr><td><b>${t('imp.c.totale')}</b></td><td class="mono"><b>${num(tot.risposte)}</b></td><td class="mono"><b>${num(tot.letti)}</b></td><td class="mono"><b>${num(tot.output)}</b></td><td class="mono"><b>≈ ${usd(tot.costo)}</b></td></tr></tbody></table></div>
      <p class="hint">${t(S.imp?.online ? 'imp.consumo.nota.online' : 'imp.consumo.nota')}</p>`
      : `<p class="hint">${t('imp.consumo.vuoto')}</p>`;
  });
}

/* ---------- Chat: tutte le conversazioni ---------- */
const quando = (iso) => (iso ? new Date(iso).toLocaleDateString(locale(), { day: 'numeric', month: 'short' }) : '');
async function nuovaChat(template = '') {
  try {
    const slug = await createGame(t('prog.nuovo_gioco'), template);
    askAI(slug, template ? tr('x.app.parto_meccanica', { nome: (S.templates || []).find((x) => x.id === template)?.nome || template }) : t('home.ciao'), Boolean(template));
  } catch (e) { toast(e.message, true); }
}
async function viewChats(page) {
  const chats = S.chats || [];
  page.innerHTML = `${head(t('nav.chat'), t('x.app.chats_desc'), `<button class="btn ink" data-nuova>${icon('plus')}${t('nav.nuova_chat')}</button><a class="btn" href="#/componenti/template">${icon('shelf')}${t('home.template')}</a>`)}
    ${chats.length ? `<div class="chat-list">${chats.map((c) => `<div class="chat-item"><a class="chat-row" href="#/g/${enc(c.slug)}/chat">
      <span class="chat-title">${esc(c.nome)}</span>
      <span class="chat-prev">${c.ultimo ? `${c.ruolo === 'designer' ? t('x.app.tu') : ''}${esc(c.ultimo.replace(/\s+/g, ' '))}` : `<span class="muted">${t('x.app.nessun_messaggio')}</span>`}</span>
      <span class="chat-meta">${c.messaggi ? (c.messaggi === 1 ? t('x.app.n_messaggi1', { n: 1, quando: quando(c.quando) }) : t('x.app.n_messaggi', { n: c.messaggi, quando: quando(c.quando) })) : ''}${c.archivio ? ` · ${t('x.app.n_archiviate', { n: c.archivio })}` : ''}</span></a>
      <button class="btn ghost icon danger" data-elimina="${esc(c.slug)}" data-nome="${esc(c.nome)}" data-messaggi="${c.messaggi || c.archivio ? 1 : 0}" aria-label="${t('x.app.elimina_nome', { nome: esc(c.nome) })}" title="${t('x.app.elimina')}">${icon('trash')}</button></div>`).join('')}</div>`
      : `<p class="empty-line">${t('x.app.nessuna_chat')}</p>`}`;
  $('[data-nuova]', page).addEventListener('click', () => nuovaChat());
  $$('[data-elimina]', page).forEach((b) => b.addEventListener('click', () => eliminaChat(b.dataset.elimina, b.dataset.nome, b.dataset.messaggi === '1')));
}

/* ---------- Template: le schede delle meccaniche, e le categorie ---------- */
const schedeTemplate = (attiva) => `<div class="tabs-pill" role="tablist"><a role="tab" href="#/meccaniche" aria-selected="${attiva === 'meccaniche'}">${t('x.app.sez_meccaniche')} <span class="mono">200</span></a><a role="tab" href="#/categorie" aria-selected="${attiva === 'categorie'}">${t('x.app.categorie')} <span class="mono">85</span></a></div>`;
const immagineTpl = (t) => (t.immagine ? `<img class="tpl-img" src="${esc(t.immagine.url)}" alt="${esc(t.nome)}" loading="lazy">` : '');
async function viewTemplates(page) {
  S.templates = (loc(await api('/api/template').catch(() => []))).sort((x, y) => (x.ordine ?? 0) - (y.ordine ?? 0));
  const famiglie = [...new Set(S.templates.map((t) => t.famiglia))];
  page.innerHTML = `${head(t('x.app.sez_meccaniche'), t('x.app.mecc_desc'), `<a class="btn" href="#/meccaniche/tabella">${icon('book')}${t('x.app.tabella_link')}</a>`)}
    ${schedeTemplate('meccaniche')}
    <div class="row" style="margin:16px 0"><label class="search">${icon('search')}<input type="search" aria-label="${tr('x.app.cerca_meccaniche')}" data-cerca></label>
      <select class="pill" data-fam aria-label="${tr('x.app.famiglia')}"><option value="">${tr('x.app.tutte_famiglie')}</option>${famiglie.map((f) => `<option>${esc(f)}</option>`).join('')}</select>
      <label class="check"><input type="checkbox" data-avvio> ${t('x.app.solo_avvio')}</label><span class="hint mono" data-n></span></div>
    ${famiglie.map((f) => `<section class="tpl-fam" data-famiglia="${esc(f)}"><h2>${esc(f)}</h2><div class="tpl-grid">${S.templates.filter((t) => t.famiglia === f).map((t) => `<a class="tpl" href="#/meccaniche/${enc(t.id)}" data-q="${esc(`${t.nome} ${t.nome_bgg} ${t.descrizione} ${t.giochi.join(' ')}`.toLowerCase())}" data-avvio="${t.avvio ? 1 : 0}">
      ${immagineTpl(t)}
      <h3>${esc(t.nome)}</h3>
      <p class="mono muted">${esc(t.nome_bgg)}</p>
      <p>${esc(t.descrizione)}</p>
      <p class="muted">${esc(t.giochi.slice(0, 3).join(' · '))}</p>
      ${t.avvio ? `<span class="tag">${tr('x.app.avvio_pronto')}</span>` : ''}</a>`).join('')}</div></section>`).join('')}
    <p class="hint" data-none hidden>${t('x.app.nessuna_meccanica')}</p>`;
  const cerca = $('[data-cerca]', page), fam = $('[data-fam]', page), avvio = $('[data-avvio]', page), n = $('[data-n]', page);
  const filtra = () => {
    const qv = cerca.value.trim().toLowerCase();
    let k = 0;
    $$('.tpl', page).forEach((el) => { const ok = (!qv || el.dataset.q.includes(qv)) && (!avvio.checked || el.dataset.avvio === '1'); el.hidden = !ok; k += ok; });
    $$('.tpl-fam', page).forEach((s) => { s.hidden = (fam.value && s.dataset.famiglia !== fam.value) || !$$('.tpl', s).some((el) => !el.hidden); });
    k = $$('.tpl-fam:not([hidden]) .tpl:not([hidden])', page).length;
    n.textContent = k === 1 ? tr('x.app.n_meccaniche1', { n: 1 }) : tr('x.app.n_meccaniche', { n: k }); $('[data-none]', page).hidden = k > 0;
  };
  [cerca, fam, avvio].forEach((x) => x.addEventListener(x === cerca ? 'input' : 'change', filtra)); filtra();
}
/** Richiesta 27: le meccaniche collegate («Racconto (**Storytelling**): `../storytelling/guida.md`», il percorso è per il co-designer) si vedono come link col solo nome. */
const guidaMeccanica = (text) => md(text.replace(/^# .*\n/, '')).replace(/<li>([^<>]+?) \(<strong>[^<]*<\/strong>\): <code>\.\.\/([a-z0-9-]+)\/guida\.md<\/code>/g, '<li><a href="#/meccaniche/$2">$1</a>');
async function viewTemplate(page, id) {
  S.templates = S.templates || loc(await api('/api/template').catch(() => []));
  const t = S.templates.find((x) => x.id === id);
  renderTop();
  if (!t) { page.innerHTML = `${head(tr('x.app.scheda_non_trovata'), '')}<a class="btn" href="#/meccaniche">${tr('x.app.tutte_meccaniche')}</a>`; return; }
  const { text } = await api(`/api/template/guida?id=${enc(id)}`).catch(() => ({ text: '' }));
  page.innerHTML = `${head(t.nome, `${esc(t.nome_bgg)} · ${tr('x.app.famiglia_di', { nome: esc(t.famiglia) })}`, `<button class="btn ink" data-crea>${icon('plus')}${tr('x.app.crea_con_meccanica')}</button>`)}
    <div class="wiki">
      <div class="panel prose">${guidaMeccanica(text)}</div>
      <aside class="wiki-side">${immagineTpl(t)}
        <h3>${tr('x.app.collegate')}</h3><div class="chips">${t.collegate.map((k) => { const c = S.templates.find((x) => x.nome_bgg === k); return c ? `<a class="tag" href="#/meccaniche/${enc(c.id)}">${esc(c.nome)}</a>` : ''; }).join('')}</div>
        <p class="hint">${t.avvio ? tr('x.app.avvio_si') : tr('x.app.avvio_no')}</p></aside>
    </div>`;
  $('[data-crea]', page).addEventListener('click', () => nuovaChat(id));
}
async function viewCategorie(page) {
  const cat = loc(await api('/api/categorie').catch(() => []));
  const gruppi = [...new Set(cat.map((c) => c.gruppo))];
  page.innerHTML = `${head(t('x.app.categorie'), t('x.app.cat_desc'))}
    ${schedeTemplate('categorie')}
    <div class="row" style="margin:16px 0"><label class="search">${icon('search')}<input type="search" aria-label="${t('x.app.cerca_categorie')}" data-cerca></label><span class="hint mono" data-n></span></div>
    ${gruppi.map((g) => `<section class="tpl-fam"><h2>${esc(g)}</h2><div class="cat-grid">${cat.filter((c) => c.gruppo === g).map((c) => `<div class="cat" data-q="${esc(`${c.nome} ${c.nome_bgg} ${c.descrizione} ${c.esempi.join(' ')}`.toLowerCase())}">
      <h3>${esc(c.nome)}</h3><p class="mono muted">${esc(c.nome_bgg)}</p><p>${esc(c.descrizione)}</p><p class="muted">${esc(c.esempi.join(' · '))}</p>
      <button class="btn small" data-nuovo="${esc(c.nome)}">${icon('plus')}${tr('x.app.nuovo_gioco')}</button></div>`).join('')}</div></section>`).join('')}`;
  const cerca = $('[data-cerca]', page), n = $('[data-n]', page);
  const filtra = () => {
    const qv = cerca.value.trim().toLowerCase();
    $$('.cat', page).forEach((el) => { el.hidden = qv && !el.dataset.q.includes(qv); });
    $$('.tpl-fam', page).forEach((s) => { s.hidden = !$$('.cat', s).some((el) => !el.hidden); });
    const k = $$('.cat:not([hidden])', page).length;
    n.textContent = k === 1 ? tr('x.app.n_categorie1', { n: 1 }) : tr('x.app.n_categorie', { n: k });
  };
  cerca.addEventListener('input', filtra); filtra();
  $$('[data-nuovo]', page).forEach((b) => b.addEventListener('click', async () => {
    try { const slug = await createGame(t('prog.nuovo_gioco')); askAI(slug, t('x.app.categoria_msg', { nome: b.dataset.nuovo }), true); } catch (e) { toast(e.message, true); }
  }));
}
async function viewConoscenza(page, cerca = '') {
  const { text } = await api('/api/conoscenza').catch(() => ({ text: '' }));
  page.innerHTML = `${head(t('x.app.tabella_link'), t('x.app.tabella_desc'))}
    <label class="search" style="margin-bottom:16px">${icon('search')}<input type="search" aria-label="${t('x.app.cerca_meccaniche')}" placeholder="${t('x.app.cerca_meccanica_ph')}" data-cerca value="${esc(cerca)}"></label>
    <div class="prose" data-testo>${md(text.replace(/^[\s\S]*?(?=^## Famiglie)/m, ''))}</div>`;   // richiesta 27: l'introduzione e le note per il co-designer restano nel file
  const box = $('[data-testo]', page), input = $('[data-cerca]', page);
  const filtra = () => {
    const qv = input.value.trim().toLowerCase();
    $$('tbody tr', box).forEach((tr) => { tr.hidden = qv && !tr.textContent.toLowerCase().includes(qv); });
  };
  input.addEventListener('input', filtra); filtra();
}


/* ---------- Richiesta 21: il tema su misura nell'Asset 2D ---------- */
const NOMI_TEMA = { ambiente: t('x.app.tm_ambiente'), plancia: t('x.app.tm_plancia'), dorso: t('x.app.tm_dorso'), terreni: t('x.app.tm_terreni'), segnalini: t('x.app.tm_segnalini') };
const NOTE_TEMA = { ambiente: t('x.app.tm_nota_ambiente'), terreni: '4×2', segnalini: '4×2' };
const nomeStatoTema = (s) => ({ 'da fare': t('x.app.tm_da_fare'), 'in generazione': t('x.app.tm_in_gen'), 'da approvare': t('x.app.tm_da_approvare'), approvato: t('x.app.tm_approvato'), errore: t('x.app.tm_errore') })[s] || s;
const ICONA_STATO = { 'da fare': '○', 'in generazione': '◌', 'da approvare': '◐', approvato: '✓', errore: '✕' };

/** La sezione in cima all'Asset 2D per il gioco scelto: si vede se il gioco ha digital/tema/tema.json. */
async function sezioneTema(box, g) {
  const st = await api(`/api/tema?g=${enc(g)}`).catch(() => null);
  if (!st?.voce) { box.innerHTML = ''; return; }
  const v = st.voce;
  const occupata = st.righe.find((r) => ['in generazione', 'da approvare'].includes(r.stato));
  const riserva = st.riserva ? st.riserva.nome : '';
  const mancanti = 5 - st.completi;
  box.innerHTML = `<section class="tema-sm${st.completi === 5 ? ' completo' : ''}">
    <header class="tema-sm-testa"><h2>${tr('x.app.tema_su_misura')} · ${esc(v.nome || v.id || '')}</h2><span class="spacer"></span>${riserva ? `<span class="hint">${tr('x.app.tm_riserva', { nome: esc(riserva) })}</span>` : ''}</header>
    <div class="row tema-sm-sotto"><span class="tema-sm-atm">${esc(String(v.atmosfera || '').split(',').map((x) => x.trim()).filter(Boolean).join(' · '))}</span><span class="spacer"></span><button type="button" class="btn ghost small" data-voce>${tr('x.app.tm_modifica_voce')}</button></div>
    ${st.errori.length ? `<ul class="tema-sm-errori">${st.errori.map((e) => `<li>${esc(e)}</li>`).join('')}</ul>` : ''}
    <div class="tema-righe">${st.righe.map((r) => rigaTema(g, r, { spento: st.errori.length > 0, occupata })).join('')}</div>
    <footer class="row tema-sm-piede"><button type="button" class="btn${st.completi === 5 ? ' ink' : ''}" data-usa-tema ${st.completi ? '' : `disabled title="${tr('x.app.tm_approva_prima')}"`}>${tr('x.app.tm_usa')}</button>${st.completi === 5 ? `<span class="tema-sm-ok">${tr('x.app.tm_completo')}</span>` : ''}<span class="hint"><span class="mono">${tr('x.app.tm_n_su_5', { n: st.completi })}</span>${mancanti && riserva ? ` · ${tr('x.app.tm_vengono', { nome: esc(riserva) })}` : mancanti ? ` · ${tr('x.app.tm_restano')}` : ''}</span>
      <span class="spacer"></span>${st.completi === 5 ? `<button type="button" class="btn ghost" data-proponi-tema>${tr('x.app.tm_proponi')}</button>` : ''}</footer>
  </section>`;
  const ridisegna = () => sezioneTema(box, g);
  const chiama = async (url, opz = {}, msg = '') => {
    try { await api(url, { method: 'POST', ...opz }); if (msg) toast(msg); } catch (e) { toast(e.message, true); }
    ridisegna();
  };
  $$('[data-tema-genera]', box).forEach((b) => b.addEventListener('click', () => {
    const r = b.closest('[data-riga]');
    r.querySelector('.tema-stato').innerHTML = `<span class="dots"><i></i><i></i><i></i></span> ${nomeStatoTema('in generazione')}`;
    $$('[data-tema-genera]', box).forEach((x) => { x.disabled = true; });
    chiama(`/api/tema/genera?g=${enc(g)}&tipo=${b.dataset.temaGenera}`);
  }));
  $$('[data-tema-ok]', box).forEach((b) => b.addEventListener('click', () => chiama(`/api/tema/approva?g=${enc(g)}&tipo=${b.dataset.temaOk}`)));
  $$('[data-tema-modifica]', box).forEach((b) => b.addEventListener('click', () => {
    const r = b.closest('[data-riga]');
    if (r.querySelector('.tema-mod')) return;
    r.insertAdjacentHTML('beforeend', `<form class="row tema-mod"><input class="pill" name="m" placeholder="${tr('x.app.tm_correzione_ph')}" aria-label="${tr('x.app.tm_correzione')}" required><button class="btn ink small">${tr('x.app.invia')}</button><button type="button" class="btn ghost small" data-annulla-mod>${tr('x.app.annulla')}</button></form>`);
    const f = r.querySelector('.tema-mod');
    f.m.focus();
    f.querySelector('[data-annulla-mod]').addEventListener('click', () => f.remove());
    f.addEventListener('submit', (e) => { e.preventDefault(); r.querySelector('.tema-stato').innerHTML = `<span class="dots"><i></i><i></i><i></i></span> ${nomeStatoTema('in generazione')}`; chiama(`/api/tema/genera?g=${enc(g)}&tipo=${b.dataset.temaModifica}&modifica=${enc(f.m.value)}`); });
  }));
  $$('[data-tema-prompt]', box).forEach((b) => b.addEventListener('click', () => {
    const r = b.closest('[data-riga]'), p = r.querySelector('.tema-prompt');
    p.hidden = !p.hidden;
    b.setAttribute('aria-expanded', String(!p.hidden));
  }));
  $$('[data-copia-prompt]', box).forEach((b) => b.addEventListener('click', () => copia(st.righe.find((r) => r.tipo === b.dataset.copiaPrompt).prompt)));
  // Carica: si controlla il formato prima di inviare (tolleranza del 5%)
  $$('[data-tema-carica]', box).forEach((inp) => inp.addEventListener('change', async () => {
    const file = inp.files[0];
    if (!file) return;
    const tipo = inp.dataset.temaCarica;
    const url = URL.createObjectURL(file);
    const img = await new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = url; });
    URL.revokeObjectURL(url);
    if (!img) { toast(tr('x.app.tm_non_leggo'), true); return; }
    const [a, b] = FORMATI_TEMA_UI[tipo];
    const r = img.naturalWidth / img.naturalHeight;
    const invia = () => chiama(`/api/tema/carica?g=${enc(g)}&tipo=${tipo}&est=${/jpe?g$/i.test(file.type) ? 'jpg' : 'png'}`, { body: file }, tr('x.app.tm_caricato', { nome: NOMI_TEMA[tipo] }));
    if (Math.abs(r / (a / b) - 1) <= 0.05) return invia();
    const riga = inp.closest('[data-riga]');
    riga.querySelector('.tema-avviso')?.remove();
    riga.insertAdjacentHTML('beforeend', `<div class="tema-avviso">${tr('x.app.tm_formato', { ha: formatoVicino(r), serve: `${a}:${b}` })} <button type="button" class="btn small" data-stesso>${tr('x.app.tm_usa_lo_stesso')}</button><button type="button" class="btn ghost small" data-annulla-car>${tr('x.app.annulla')}</button></div>`);
    riga.querySelector('[data-stesso]').addEventListener('click', invia);
    riga.querySelector('[data-annulla-car]').addEventListener('click', () => { riga.querySelector('.tema-avviso').remove(); inp.value = ''; });
  }));
  $('[data-voce]', box).addEventListener('click', () => moduloVoceTema(g, v, ridisegna));
  $('[data-usa-tema]', box).addEventListener('click', async () => {
    try { await api(`/api/tema/usa?g=${enc(g)}`, { method: 'POST' }); toast(tr('x.app.tm_veste'), false, { testo: tr('x.app.apri_prototipo'), href: `#/g/${enc(g)}/digital` }); } catch (e) { toast(e.message, true); }
  });
  $('[data-proponi-tema]', box)?.addEventListener('click', () => chiama(`/api/tema/proponi?g=${enc(g)}`, {}, tr('x.app.tm_proposto')));
}
const FORMATI_TEMA_UI = { ambiente: [16, 9], plancia: [1, 1], dorso: [5, 7], terreni: [2, 1], segnalini: [2, 1] };
const formatoVicino = (r) => [[16, 9], [4, 3], [3, 2], [1, 1], [2, 1], [5, 7], [3, 4], [2, 3], [9, 16]].reduce((m, [a, b]) => (Math.abs(a / b - r) < Math.abs(m[0] / m[1] - r) ? [a, b] : m)).join(':');

function rigaTema(g, r, { spento, occupata }) {
  const fermo = spento || (occupata && occupata.tipo !== r.tipo);   // un'immagine alla volta
  const img = r.file ? `<img src="${raw(g, r.file)}&v=${r.v}" alt="">` : '';
  const attesa = r.attesa && r.stato === 'da fare';
  const stato = attesa ? tr('x.app.tm_attesa') : `${ICONA_STATO[r.stato] || ''} ${nomeStatoTema(r.stato)}`;
  const carica = `<label class="btn small${r.stato === 'da fare' ? '' : ' ghost'}">${tr('x.app.carica_file')}<input type="file" accept="image/png,image/jpeg" data-tema-carica="${r.tipo}" hidden></label>`;
  let azioni = '';
  if (r.stato === 'in generazione') azioni = '';
  else if (attesa) azioni = carica;
  else if (r.stato === 'da approvare') azioni = `<button type="button" class="btn ink small" data-tema-ok="${r.tipo}">${tr('x.app.tm_va_bene')}</button><button type="button" class="btn small" data-tema-genera="${r.tipo}">${tr('x.app.tm_rifai')}</button><button type="button" class="btn ghost small" data-tema-modifica="${r.tipo}">${tr('x.app.tm_modifica')}</button>`;
  else if (r.stato === 'da fare') azioni = `<button type="button" class="btn ink small" data-tema-genera="${r.tipo}" ${fermo ? 'disabled' : ''}>${tr('x.app.tm_genera')}</button>${carica}`;
  else azioni = `<button type="button" class="btn small" data-tema-genera="${r.tipo}" ${fermo ? 'disabled' : ''}>${tr('x.app.tm_rifai')}</button>${carica}`;
  if (r.prompt) azioni += `<button type="button" class="btn ghost small" data-tema-prompt aria-expanded="false">Prompt ▾</button>`;
  return `<div class="tema-riga" data-riga="${r.tipo}">
    <div class="tema-min${img ? '' : ' vuota'}">${img}</div>
    <div class="tema-info"><div class="row"><span class="nav-label">${NOMI_TEMA[r.tipo]}</span><span class="mono hint">${r.formato}${NOTE_TEMA[r.tipo] && r.tipo !== 'ambiente' ? ` · ${NOTE_TEMA[r.tipo]}` : ''}</span><span class="tema-stato s-${r.stato.replace(/ /g, '-')}">${stato}</span></div>
      ${r.tipo === 'ambiente' ? `<p class="hint">${NOTE_TEMA.ambiente}</p>` : ''}
      ${r.errore ? `<p class="tema-err">${esc(r.errore)}</p>` : ''}</div>
    <div class="row tema-azioni">${azioni}</div>
    ${r.prompt ? `<div class="tema-prompt" hidden><pre class="mono">${esc(r.prompt)}</pre><button type="button" class="btn small" data-copia-prompt="${r.tipo}">${tr('x.app.copia')}</button></div>` : ''}
    ${r.ritagli.length ? `<div class="tema-ritagli${r.tipo === 'segnalini' ? ' scacchi' : ''}">${r.ritagli.map((x) => `<figure><img src="${raw(g, x.file)}&v=${r.v}" alt=""><figcaption>${esc(x.nome)}</figcaption></figure>`).join('')}</div>` : ''}
  </div>`;
}

/** Modifica voce: i campi della tabella di tema-su-misura.md; terreni e segnalini una riga per coppia "nome | descrizione". */
function moduloVoceTema(g, v, dopo) {
  const d = document.createElement('dialog');
  d.className = 'lib-dialog tema-voce';
  const campo = (k, t, area = false) => `<label class="nav-label" for="tv-${k}">${t}</label>${area ? `<textarea id="tv-${k}" name="${k}" rows="2">${esc(v[k] || '')}</textarea>` : `<input id="tv-${k}" class="pill" name="${k}" value="${esc(Array.isArray(v[k]) ? v[k].join(', ') : v[k] || '')}">`}`;
  const coppie = (k) => `<label class="nav-label" for="tv-${k}">${k === 'terreni' ? tr('x.app.tm_terreni') : tr('x.app.tm_segnalini')} <span class="hint">${tr('x.app.tv_righe')}</span></label><textarea id="tv-${k}" name="${k}" rows="8" class="mono">${esc((v[k] || []).map((c) => `${c[0]} | ${c[1]}`).join('\n'))}</textarea>`;
  d.innerHTML = `<form method="dialog" data-f><h2>${tr('x.app.tv_voce')}</h2>
    ${campo('nome', tr('x.app.tv_nome'))}${campo('id', tr('x.app.tv_id'))}${campo('riserva', tr('x.app.tv_riserva'))}${campo('ambientazione', tr('x.app.tv_ambientazione'), true)}${campo('atmosfera', tr('x.app.tv_atmosfera'))}${campo('giochi', tr('x.app.tv_giochi'))}
    ${campo('stile', tr('x.app.tv_stile'), true)}${campo('palette', tr('x.app.tv_palette'))}${campo('ambiente', tr('x.app.tv_ambiente'), true)}${campo('plancia', tr('x.app.tv_plancia'), true)}${campo('dorso', tr('x.app.tv_dorso'), true)}
    ${coppie('terreni')}${coppie('segnalini')}
    <div class="row lib-dialog-piede"><button type="button" class="btn ghost" data-annulla>${tr('x.app.annulla')}</button><button class="btn ink">${tr('x.app.salva')}</button></div></form>`;
  document.body.append(d);
  const f = $('[data-f]', d);
  $('[data-annulla]', d).addEventListener('click', () => d.close());
  d.addEventListener('close', () => d.remove());
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(f);
    const voce = { ...v };
    for (const k of ['nome', 'id', 'riserva', 'ambientazione', 'atmosfera', 'stile', 'palette', 'ambiente', 'plancia', 'dorso']) voce[k] = String(fd.get(k) || '').trim();
    voce.giochi = String(fd.get('giochi') || '').split(',').map((x) => x.trim()).filter(Boolean);
    for (const k of ['terreni', 'segnalini']) voce[k] = String(fd.get(k) || '').split('\n').map((l) => l.split('|').map((x) => x.trim())).filter((c) => c[0]);
    try { const st = await api(`/api/tema?g=${enc(g)}`, { method: 'PUT', body: JSON.stringify(voce) }); d.close(); toast(st.errori.length === 1 ? tr('x.app.tv_errori1', { n: 1 }) : st.errori.length ? tr('x.app.tv_errori', { n: st.errori.length }) : tr('x.app.tv_salvata'), st.errori.length > 0); dopo(); } catch (err) { toast(err.message, true); }
  });
  d.showModal();
}

/* ---------- I miei asset (richiesta 23): la libreria personale con le categorie, più le immagini dei giochi ---------- */
const TIPI_LIB = [['mappa', t('x.app.lib_mappe'), t('x.app.lib_mappa1')], ['mazzo', t('x.app.lib_mazzi'), t('x.app.lib_mazzo1')], ['tema', t('x.app.lib_temi'), t('x.app.lib_tema1')], ['plancia', t('x.app.lib_plance'), t('x.app.lib_plancia1')], ['immagine', t('x.app.lib_immagini'), t('x.app.lib_immagine1')]];
const VUOTO_ASSET = {
  mappa: t('x.app.vuoto_mappa', { mappe: `<a href="#/crea/mappa">${t('nav.mappe')}</a>` }),
  mazzo: t('x.app.vuoto_mazzo'),
  tema: t('x.app.vuoto_tema'),
  plancia: t('x.app.vuoto_plancia'),
};
const nomeTipo = (t) => (TIPI_LIB.find((x) => x[0] === t) || [, , t])[2];
const giocoNome = (slug) => nomeGioco((S.giochi || []).find((g) => g.slug === slug) || { slug });

/** La mappa in miniatura: regioni dei territori in grigi per gruppo, caselle come rettangoli o cerchi, nella tela neutra. */
function svgMappa(b, adatta = true) {
  const box = [];   // i riquadri disegnati: con adatta, la vista li centra con un margine dell'8%
  const k = (b?.contenitori || [])[0] || { w: 960, h: 600 };
  const tt = (b?.contenitori || []).find((x) => x.modo === 'territori' && x.territori?.regioni?.length)?.territori;
  let vb = `0 0 ${k.w || 960} ${k.h || 600}`, corpo = '';
  if (tt) {
    const vv = Object.values(tt.vertici);
    const x0 = Math.min(...vv.map((p) => p[0])), y0 = Math.min(...vv.map((p) => p[1])), x1 = Math.max(...vv.map((p) => p[0])), y1 = Math.max(...vv.map((p) => p[1]));
    const m = Math.max(x1 - x0, y1 - y0) * 0.06;
    vb = `${x0 - m} ${y0 - m} ${x1 - x0 + 2 * m} ${y1 - y0 + 2 * m}`;
    const gi = Object.fromEntries((tt.gruppi || []).map((g, i) => [g.id, i]));
    const grigi = ['#D9D9DC', '#C4C4C9', '#AFAFB6', '#E6E6E8', '#9C9CA4'];
    corpo = tt.regioni.map((r) => `<path d="${r.anelli.map((an) => `M${an.map((v) => tt.vertici[v].join(',')).join('L')}Z`).join('')}" fill="${grigi[(gi[r.gruppo] ?? 3) % 5]}" stroke="#FFFFFF" stroke-width="${(x1 - x0) / 300}"/>`).join('');
  } else {
    for (const g of (b?.contenitori || []).filter((x) => x.modo === 'griglia')) {
      const accese = g.griglia ? celleAccese(g) : Object.keys(g.celle || {});   // M19.2: una griglia appena creata ha le celle accese ma nessun terreno
      const n = accese.length, lato = Math.ceil(Math.sqrt(n || 1)), s = Math.min(k.w || 960, k.h || 600) / (lato + 1);
      accese.forEach((_, i) => box.push([(i % lato + 0.5) * s, (Math.floor(i / lato) + 0.5) * s, s * 0.9, s * 0.9]));
      corpo += accese.map((_, i) => `<rect x="${(i % lato + 0.5) * s}" y="${(Math.floor(i / lato) + 0.5) * s}" width="${s * 0.9}" height="${s * 0.9}" rx="${s * 0.12}" fill="#D9D9DC"/>`).join('');
    }
    const qui = (b?.caselle || []).filter((c) => (c.contenitore || 'tabellone') === (k.id || 'tabellone') && !c.da_posizionare);
    qui.forEach((c) => box.push([c.x, c.y, c.w || 120, c.h || 80]));
    if (adatta && box.length) { const x0 = Math.min(...box.map((r) => r[0])), y0 = Math.min(...box.map((r) => r[1])), x1 = Math.max(...box.map((r) => r[0] + r[2])), y1 = Math.max(...box.map((r) => r[1] + r[3])); const m = Math.max(x1 - x0, y1 - y0) * 0.08; vb = `${x0 - m} ${y0 - m} ${x1 - x0 + 2 * m} ${y1 - y0 + 2 * m}`; }
    corpo += qui.map((c) => c.forma === 'cerchio'
      ? `<circle cx="${c.x + (c.w || 80) / 2}" cy="${c.y + (c.h || 80) / 2}" r="${(c.w || 80) / 2}" fill="#D9D9DC" stroke="#B5B5BC" stroke-width="3"/>`
      : `<rect x="${c.x}" y="${c.y}" width="${c.w || 120}" height="${c.h || 80}" rx="14" fill="#D9D9DC" stroke="#B5B5BC" stroke-width="3"/>`).join('');
  }
  return `<svg class="asset-svg" viewBox="${vb}" preserveAspectRatio="xMidYMid meet" aria-hidden="true">${corpo}</svg>`;
}

/** Cinque carte di semi diversi dal foglio del mazzo, ognuna ritagliata con background-position (percentuali del foglio). */
function ventaglioMazzo(f) {
  if (!f?.carte?.length) return '';
  const W = Math.max(...f.carte.map((c) => c.x + c.w)) + 16, H = Math.max(...f.carte.map((c) => c.y + c.h)) + 16;
  const scelte = [...new Map(f.carte.map((c) => [c.seme, c])).values()].slice(0, 5);
  const n = scelte.length;
  return `<span class="ventaglio-vero">${scelte.map((c, i) => `<i style="--r:${(i - (n - 1) / 2) * 9}deg;--dx:${(i - (n - 1) / 2) * 22}%;aspect-ratio:${c.w}/${c.h};background-image:url('${f.png}');background-size:${(W / c.w) * 100}% ${(H / c.h) * 100}%;background-position:${(c.x / (W - c.w)) * 100}% ${(c.y / (H - c.h)) * 100}%"></i>`).join('')}</span>`;
}
/** Quello che serve all'anteprima oltre l'indice: il contenuto di una mappa, il foglio delle carte di un mazzo del catalogo. */
async function preparaAnteprima(v) {
  if (!v || v.mancante) return v;
  if (v.tipo === 'mappa' && !v.contenuto) v = { ...v, contenuto: (await api(`/api/libreria/voce?id=${enc(v.id)}&tipo=mappa`).catch(() => ({}))).contenuto };
  const m = v.tipo === 'mazzo' && String(v.anteprima || '').match(/^\/componenti\/mazzi\/anteprime\/([a-z0-9_-]+)\.png$/);
  if (m) v = { ...v, foglio: { png: `/componenti/mazzi/anteprime/${m[1]}-carte.png`, carte: (await getJSON(`/componenti/mazzi/anteprime/${m[1]}-carte.json`, {})).carte || [] } };
  return v;
}

/** L'anteprima nel formato del tipo: mappa 16:10, mazzo a ventaglio, tema con l'ambiente, plancia, immagine. */
function anteprimaAsset(v) {
  if (v.mancante) return `<div class="asset-prev mancante"><span>${tr('x.app.file_mancanti')}</span></div>`;
  if (v.tipo === 'mappa') return `<div class="asset-prev mappa">${v.anteprima ? `<img class="asset-base" src="${mini(v.anteprima)}" alt="" loading="lazy" data-err="togli">` : ''}${svgMappa(v.contenuto, !v.anteprima)}</div>`;   // M19.2: un progetto da un tabellone mostra la sua base
  if (v.tipo === 'mazzo') return `<div class="asset-prev mazzo">${ventaglioMazzo(v.foglio) || '<span class="ventaglio"><i></i><i></i><i></i></span>'}</div>`;
  return `<div class="asset-prev ${v.tipo}">${v.anteprima ? `<img src="${mini(v.anteprima)}" alt="" loading="lazy" data-err="padre">` : ''}</div>`;
}

function cardAsset(v) {
  const uso = v.usato_in?.length || 0;
  return `<article class="lib-card${v.mancante ? ' rotta' : ''}" data-lib="${esc(v.id)}" data-lib-tipo="${esc(v.tipo)}" data-q="${esc(`${v.nome} ${(v.tag || []).join(' ')} ${giocoNome(v.da_gioco || '')}`.toLowerCase())}">
    <a class="lib-card-img" href="#/asset/${enc(v.tipo)}/${enc(v.id)}" tabindex="-1">${anteprimaAsset(v)}</a>
    <div class="lib-azioni"><button class="btn ink small" data-lib-usa ${v.mancante ? 'disabled' : ''}>${t('x.app.usa_in_gioco')}</button><button class="btn small icon" data-lib-menu aria-label="${t('x.app.altre_azioni')}" aria-haspopup="menu">⋯</button></div>
    <div class="lib-card-testo"><div class="lib-card-titolo"><a href="#/asset/${enc(v.tipo)}/${enc(v.id)}"><b>${esc(v.nome)}</b></a><span class="nav-label">${esc(nomeTipo(v.tipo))}</span></div>
      <p class="mono lib-riassunto">${esc(v.riassunto || '')}</p>
      ${v.mancante ? `<p class="lib-rotta">${t('x.app.file_mancanti')}</p>` : (v.da_gioco || v.origine?.gioco) ? `<p class="hint">${t('x.app.da_gioco', { nome: esc(giocoNome(v.da_gioco || v.origine?.gioco)) })}</p>` : ''}
      <p class="mono lib-uso">${uso ? (uso === 1 ? t('x.app.usato_in_1', { n: uso }) : t('x.app.usato_in_n', { n: uso })) : t('x.app.non_usato')}</p></div></article>`;
}

/** Il menu ⋯ di una card o del dettaglio: Apri, Rinomina, Duplica, Apri nell'editor (mappe), Elimina. */
function menuAsset(btn, v, dopo) {
  document.querySelector('.lib-menu')?.remove();
  const m = Object.assign(document.createElement('div'), { className: 'lib-menu' });
  m.setAttribute('role', 'menu');
  const voci = [['apri', tr('x.app.apri')], ['rinomina', tr('x.app.rinomina')], ['duplica', tr('x.app.duplica')], ...(v.tipo === 'mappa' && !v.mancante ? [['editor', tr('x.app.apri_editor')]] : []), ['elimina', tr('x.app.elimina')]];
  m.innerHTML = voci.map(([k, t]) => `<button role="menuitem" data-az="${k}"${k === 'elimina' ? ' class="pericolo"' : ''}>${t}</button>`).join('');
  document.body.append(m);
  const r = btn.getBoundingClientRect();
  Object.assign(m.style, { top: `${r.bottom + window.scrollY + 4}px`, left: `${Math.max(8, r.right - 180)}px` });
  const chiudi = (e) => { if (!m.contains(e.target)) { m.remove(); document.removeEventListener('click', chiudi, true); } };
  setTimeout(() => document.addEventListener('click', chiudi, true));
  m.querySelector('button').focus();
  m.addEventListener('keydown', (e) => { if (e.key === 'Escape') { m.remove(); btn.focus(); } });
  m.addEventListener('click', async (e) => {
    const az = e.target.closest('[data-az]')?.dataset.az;
    if (!az) return;
    m.remove();
    const q = `id=${enc(v.id)}&tipo=${enc(v.tipo)}`;
    try {
      if (az === 'apri') location.hash = `#/asset/${enc(v.tipo)}/${enc(v.id)}`;
      if (az === 'rinomina') { const n = prompt(tr('x.app.nuovo_nome'), v.nome); if (n?.trim()) { await api(`/api/libreria?${q}`, { method: 'PATCH', body: JSON.stringify({ nome: n }) }); toast(t('prog.rinominato')); dopo(); } }
      if (az === 'duplica') { const c = await api(`/api/libreria/duplica?${q}`, { method: 'POST' }); toast(tr('x.app.copia_in_asset', { nome: c.nome })); dopo(); }
      if (az === 'editor') apriMappaInEditor(v);
      if (az === 'elimina') {
        const n = v.usato_in?.length || 0;
        if (confirm(n === 1 ? tr('x.app.conferma_usato_1', { n, nome: v.nome }) : n ? tr('x.app.conferma_usato_n', { n, nome: v.nome }) : tr('x.app.conferma_asset', { nome: v.nome }))) {
          await api(`/api/libreria?${q}`, { method: 'DELETE' }); toast(tr('x.app.eliminato_asset'));
          if (location.hash.startsWith('#/asset/')) location.hash = '#/asset'; else dopo();
        }
      }
    } catch (err) { toast(err.message, true); }
  });
}

/** Una mappa salvata nell'editor: si sceglie il gioco con la finestra Usa (che la applica), poi si apre l'editor. */
const apriMappaInEditor = (v) => { S.progettoNome = v.nome; location.hash = `#/crea/mappa/${enc(v.id)}`; };   // M19.2: la mappa è un progetto di Crea mappa

async function viewMieiAsset(page, route = []) {
  if (route[1] && route[2]) return viewDettaglioAsset(page, route[1], route[2]);
  const [tutti, lib] = await Promise.all([api('/api/asset-tutti').catch(() => []), api('/api/libreria').catch(() => ({ voci: [] }))]);
  // le mappe si disegnano dal contenuto (poche voci: si chiedono tutte insieme)
  const voci = await Promise.all(lib.voci.map(preparaAnteprima));
  const conta = Object.fromEntries(TIPI_LIB.map(([t]) => [t, t === 'immagine' ? tutti.length : voci.filter((v) => v.tipo === t).length]));
  let cat = leggiLocale('reiner.asset.cat', 'tutti');
  let ordine = leggiLocale('reiner.asset.ordine', 'recenti');
  const giochi = [...new Map(tutti.map((a) => [a.g, a.gioco])).entries()];
  const CART = { generate: tr('x.app.g_generati'), finali: tr('x.app.c_finali'), caricate: tr('x.app.g_caricati'), riferimenti: tr('x.app.c_riferimenti') };
  const ridisegna = () => viewMieiAsset(page, route);
  const paint = () => {
    const ordinate = [...voci].sort(ordine === 'nome' ? (a, b) => a.nome.localeCompare(b.nome, 'it') : ordine === 'usati' ? (a, b) => (b.usato_in?.length || 0) - (a.usato_in?.length || 0) : (a, b) => (b.creato || '').localeCompare(a.creato || ''));
    const mostra = cat === 'tutti' ? ordinate : ordinate.filter((v) => v.tipo === cat);
    const immagini = cat === 'tutti' || cat === 'immagine';
    page.innerHTML = `${head(t('nav.miei_asset'), t('x.app.asset_miei_desc'), `<a class="btn ink" href="#/crea/2d/immagine">${icon('plus')}${t('x.app.crea_asset')}</a>`)}
      <div class="lib-barra"><div class="lib-cat" role="tablist" aria-label="${t('x.app.categorie')}">${[['tutti', t('x.app.tutti')], ...TIPI_LIB.map(([t, p]) => [t, p])].map(([t, p]) => `<button role="tab" class="pill-tab" aria-selected="${t === cat}" data-cat="${t}">${p} <span class="mono">${t === 'tutti' ? voci.length + tutti.length : conta[t]}</span></button>`).join('')}</div>
        <span class="spacer"></span><input type="search" class="pill" data-cerca placeholder="${t('x.app.cerca_punti')}" aria-label="${t('x.app.cerca_nome_tag')}">
        <select class="pill" data-ordine aria-label="${t('x.app.ordine')}">${[['recenti', t('x.app.o_recenti')], ['nome', t('x.app.tv_nome')], ['usati', t('x.app.o_usati')]].map(([k, l]) => `<option value="${k}"${k === ordine ? ' selected' : ''}>${l}</option>`).join('')}</select></div>
      ${cat !== 'immagine' ? (voci.length ? '' : `<div class="lib-invito">${t('x.app.lib_invito')}</div>`) : ''}
      ${cat !== 'immagine' && cat !== 'tutti' && !mostra.length ? `<p class="empty-line">${VUOTO_ASSET[cat]}</p>` : ''}
      ${mostra.length ? `<div class="lib-griglia">${mostra.map(cardAsset).join('')}</div>` : ''}
      ${immagini ? `${cat === 'tutti' ? `<h2 class="sez-titolo">${t('x.app.lib_immagini')}</h2>` : ''}<div class="row lib-filtri">
        <select class="pill" data-g aria-label="${t('x.app.gioco')}"><option value="">${t('x.app.tutti_giochi')}</option>${giochi.map(([g, n]) => `<option value="${esc(g)}">${esc(n)}</option>`).join('')}</select>
        <select class="pill" data-c aria-label="${t('x.app.cartella')}"><option value="">${t('x.app.tutte_cartelle')}</option>${Object.entries(CART).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select>
        <span class="hint mono" data-n></span></div>
        ${tutti.length ? `<div class="asset-grid">${tutti.map((a) => `<a class="asset-card" href="${raw(a.g, a.p)}" target="_blank" rel="noopener" data-g="${esc(a.g)}" data-c="${esc(a.cartella)}" data-q="${esc(`${a.nome} ${a.gioco}`.toLowerCase())}" title="${esc(a.nome)}">
          <img src="${mini(`${raw(a.g, a.p)}`)}" alt="${esc(a.nome)}" loading="lazy"><span>${esc(a.nome)}</span><small>${esc(a.gioco)} · ${esc(CART[a.cartella] || a.cartella)}</small></a>`).join('')}</div>`
          : `<p class="empty-line">${t('x.app.asset_vuoto')}</p>`}` : ''}`;
    $$('[data-cat]', page).forEach((b) => b.addEventListener('click', () => { cat = b.dataset.cat; scriviLocale('reiner.asset.cat', cat); paint(); }));
    $('[data-ordine]', page).addEventListener('change', (e) => { ordine = e.target.value; scriviLocale('reiner.asset.ordine', ordine); paint(); });
    const sg = $('[data-g]', page), sc = $('[data-c]', page), n = $('[data-n]', page), cerca = $('[data-cerca]', page);
    const filtra = () => {
      const q = cerca.value.trim().toLowerCase();
      $$('.lib-card', page).forEach((el) => { el.hidden = Boolean(q) && !el.dataset.q.includes(q); });
      let k = 0;
      $$('.asset-card', page).forEach((el) => { const ok = (!sg?.value || el.dataset.g === sg.value) && (!sc?.value || el.dataset.c === sc.value) && (!q || el.dataset.q.includes(q)); el.hidden = !ok; k += ok; });
      if (n) n.textContent = k === 1 ? tr('x.app.n_immagini1', { n: 1 }) : tr('x.app.n_immagini', { n: k });
    };
    sg?.addEventListener('change', filtra); sc?.addEventListener('change', filtra); cerca.addEventListener('input', filtra); filtra();
  };
  paint();
  page.addEventListener('click', (e) => {
    const card = e.target.closest('.lib-card');
    if (!card) return;
    const v = voci.find((x) => x.id === card.dataset.lib && x.tipo === card.dataset.libTipo);
    if (e.target.closest('[data-lib-usa]')) usaAssetDialog(v, { dopo: ridisegna });
    if (e.target.closest('[data-lib-menu]')) menuAsset(e.target.closest('[data-lib-menu]'), v, ridisegna);
  });
}

/** Il dettaglio di un asset (#/asset/<tipo>/<id>): anteprima grande, nome e descrizione modificabili, tag, dove è usato. */
async function viewDettaglioAsset(page, tipo, id) {
  const v = await preparaAnteprima(await api(`/api/libreria/voce?id=${enc(id)}&tipo=${enc(tipo)}`).catch(() => null));
  if (!v) { page.innerHTML = `${head(t('x.app.asset_non_trovato'), '')}<a class="btn" href="#/asset">${t('nav.miei_asset')}</a>`; return; }
  S.assetNome = v.nome;
  renderTop();
  const ridisegna = () => viewDettaglioAsset(page, tipo, id);
  // per una mappa, le righe del rapporto di equilibrio (come nell'editor)
  const tt = tipo === 'mappa' ? (v.contenuto?.contenitori || []).find((k) => k.modo === 'territori' && k.territori?.regioni?.length)?.territori : null;
  const righe = tt ? (await import('./lib.js')).rapportoEquilibrio(tt, v.contenuto.partita?.giocatori || 4).righe : [];
  page.innerHTML = `<div class="lib-dett">
    <div class="lib-dett-img">${anteprimaAsset(v)}</div>
    <div class="lib-dett-info">
      <span class="nav-label">${esc(nomeTipo(v.tipo))}</span>
      <input class="lib-dett-nome" data-campo="nome" value="${esc(v.nome)}" aria-label="${t('x.app.tv_nome')}">
      <textarea class="lib-dett-desc" data-campo="descrizione" rows="2" placeholder="${t('x.app.desc_ph')}" aria-label="${t('x.app.descrizione')}">${esc(v.descrizione || '')}</textarea>
      <p class="mono lib-riassunto">${esc(v.riassunto || '')}</p>
      ${righe.length ? `<ul class="lib-equilibrio">${righe.map((r) => `<li class="${esc(r.stato)}">${esc(r.frase)}</li>`).join('')}</ul>` : ''}
      <label class="nav-label" for="lib-tag">${t('x.app.tag')}</label><input id="lib-tag" class="pill" data-campo="tag" value="${esc((v.tag || []).join(', '))}" placeholder="${t('x.app.tag_ph')}">
      <p class="hint">${t('x.app.da_maiusc', { nome: esc(giocoNome(v.da_gioco || v.origine?.gioco || '')) })}${v.creato ? `, ${new Date(v.creato).toLocaleDateString(locale(), { day: 'numeric', month: 'short' })}` : ''}</p>
      <p class="nav-label">${t('x.app.usato_in_titolo')}</p>
      ${v.usato_in?.length ? `<ul class="lib-usato">${v.usato_in.map((g) => `<li><a href="#/g/${enc(g)}/digital">${esc(giocoNome(g))}</a></li>`).join('')}</ul>` : `<p class="hint">${t('x.app.non_usato_frase')}</p>`}
      <div class="row"><button class="btn ink" data-lib-usa ${v.mancante ? 'disabled' : ''}>${t('x.app.usa_in_gioco')}</button><button class="btn icon" data-lib-menu aria-label="${t('x.app.altre_azioni')}">⋯</button></div>
    </div></div>`;
  // nome, descrizione e tag si salvano quando si esce dal campo
  $$('[data-campo]', page).forEach((el) => el.addEventListener('change', async () => {
    const k = el.dataset.campo;
    try { await api(`/api/libreria?id=${enc(id)}&tipo=${enc(tipo)}`, { method: 'PATCH', body: JSON.stringify({ [k]: k === 'tag' ? el.value.split(',') : el.value }) }); toast(t('x.app.salvato')); } catch (err) { toast(err.message, true); }
  }));
  $('[data-lib-usa]', page).addEventListener('click', () => usaAssetDialog(v, { dopo: ridisegna }));
  $('[data-lib-menu]', page).addEventListener('click', (e) => menuAsset(e.currentTarget, v, ridisegna));
}

/** Salva in I miei asset: nome precompilato, descrizione e tag facoltativi. Con un nome già usato: Sostituisci o Salva come nuovo. */
function salvaInAsset(slug, tipo, { nome = '', contenitore = '' } = {}) {
  const d = document.createElement('dialog');
  d.className = 'lib-dialog';
  d.innerHTML = `<form method="dialog" data-f><h2>${tr('x.app.salva_titolo')}</h2>
    <label class="nav-label" for="la-nome">${tr('x.app.tv_nome')}</label><input id="la-nome" name="nome" class="pill" required value="${esc(nome)}">
    <label class="nav-label" for="la-desc">${tr('x.app.descrizione')} <span class="hint">${tr('x.app.facoltativa')}</span></label><input id="la-desc" name="descrizione" class="pill" placeholder="${tr('x.app.una_riga')}">
    <label class="nav-label" for="la-tag">${tr('x.app.tag')} <span class="hint">${tr('x.app.facoltativi_virgola')}</span></label><input id="la-tag" name="tag" class="pill" placeholder="${tr('x.app.tag_ph')}">
    <p class="lib-conflitto" data-conf hidden></p>
    <div class="row lib-dialog-piede"><button type="button" class="btn ghost" data-annulla>${tr('x.app.annulla')}</button><span data-scelte></span><button class="btn ink" data-salva>${tr('x.app.salva')}</button></div></form>`;
  document.body.append(d);
  const f = $('[data-f]', d);
  const invia = async (extra = '') => {
    const fd = new FormData(f);
    const q = new URLSearchParams({ g: slug, tipo, nome: fd.get('nome'), descrizione: fd.get('descrizione'), tag: fd.get('tag'), ...(contenitore ? { contenitore } : {}) });
    const r = await fetch(`/api/libreria?${q}${extra}`, { method: 'POST' });
    const j = await r.json().catch(() => ({}));
    if (r.status === 409) {
      $('[data-conf]', d).hidden = false;
      $('[data-conf]', d).textContent = j.errore || tr('x.app.gia_asset');
      $('[data-scelte]', d).innerHTML = `<button type="button" class="btn" data-sost>${tr('x.app.sostituisci')}</button><button type="button" class="btn" data-nuovo>${tr('x.app.salva_nuovo')}</button>`;
      $('[data-salva]', d).hidden = true;
      $('[data-sost]', d).addEventListener('click', () => invia('&sostituisci=1'));
      $('[data-nuovo]', d).addEventListener('click', () => invia('&nuovo=1'));
      return;
    }
    if (!r.ok) { toast(j.errore || tr('x.app.non_salvo'), true); return; }
    d.close();
    toast(tr('x.app.copia_in_asset', { nome: j.nome }), false, { testo: tr('x.app.apri'), href: `#/asset/${enc(j.tipo)}/${enc(j.id)}` });
  };
  f.addEventListener('submit', (e) => { e.preventDefault(); invia(); });
  $('[data-annulla]', d).addEventListener('click', () => d.close());
  d.addEventListener('close', () => d.remove());
  d.showModal();
  $('#la-nome', d).select();
}

/** Usa "<nome>" in un gioco: gioco (o uno nuovo), dove (mappe), il conflitto con quello che il gioco ha già, cosa si scrive. */
async function usaAssetDialog(v, { dopo, poi, gioco } = {}) {
  const d = document.createElement('dialog');
  d.className = 'lib-dialog';
  const pre = gioco || S.game?.slug || '';
  d.innerHTML = `<form method="dialog" data-f><h2>${tr('x.app.usa_titolo', { nome: esc(v.nome) })}</h2>
    <label class="nav-label" for="lu-g">${tr('x.app.gioco')}</label>
    <div class="row"><select id="lu-g" class="pill" data-g>${opzioniGiochi().replace(opzioneNuovo(), '').replace(pre ? `value="${esc(pre)}"` : '§', `value="${esc(pre)}" selected`)}<option value="__nuovo__">${tr('x.app.gioco_nuovo_opz')}</option></select>
      <input class="pill" data-nuovo-nome placeholder="${tr('x.app.nome_gioco_nuovo')}" aria-label="${tr('x.app.nome_gioco_nuovo')}" hidden></div>
    ${v.tipo === 'mappa' ? `<p class="nav-label">${tr('x.app.dove')}</p><div class="seg" role="group" aria-label="${tr('x.app.dove')}">${[['tabellone', tr('x.app.tabellone_comune')], ['plancia', tr('x.app.plancia_giocatore')]].map(([k, l], i) => `<button type="button" data-dove="${k}" aria-pressed="${i === 0}">${l}</button>`).join('')}</div>` : ''}
    <div class="lib-conflitto" data-conf hidden></div>
    <p class="hint" data-cosa></p>
    <div class="row lib-dialog-piede"><button type="button" class="btn ghost" data-annulla>${tr('x.app.annulla')}</button><button class="btn ink" data-usa>${tr('x.app.usa')}</button></div></form>`;
  document.body.append(d);
  let modo = 'sostituisci', dove = 'tabellone', conf = { ha: false };
  const sel = $('[data-g]', d), nn = $('[data-nuovo-nome]', d);
  const cosa = () => {
    const dove_t = dove === 'plancia' ? tr('x.app.la_plancia') : tr('x.app.il_tabellone');
    $('[data-cosa]', d).textContent = v.tipo === 'mappa'
      ? tr('x.app.scrive_mappa', { dove: modo === 'aggiungi' ? tr('x.app.un_contenitore') : dove_t, riassunto: v.riassunto })
      : tr('x.app.scrive_aspetto', { dove: { mazzo: 'carte', tema: 'tema', plancia: 'plance' }[v.tipo], riassunto: v.riassunto });
  };
  const controlla = async () => {
    const g = sel.value;
    nn.hidden = g !== '__nuovo__';
    conf = g === '__nuovo__' ? { ha: false } : await api(`/api/libreria/conflitto?g=${enc(g)}&tipo=${enc(v.tipo)}`).catch(() => ({ ha: false }));
    const box = $('[data-conf]', d);
    box.hidden = !conf.ha;
    if (conf.ha) {
      modo = v.tipo === 'mappa' ? 'aggiungi' : 'sostituisci';
      box.innerHTML = `<p>⚠ ${esc(giocoNome(g))} ${esc(conf.testo)}.</p>${v.tipo === 'mappa' ? `<div class="seg" role="group" aria-label="${tr('x.app.cosa_fare')}">${[['sostituisci', tr('x.app.sostituisci')], ['aggiungi', tr('x.app.aggiungi_contenitore')]].map(([k, l]) => `<button type="button" data-modo="${k}" aria-pressed="${k === modo}">${l}</button>`).join('')}</div>` : `<p class="hint">${tr('x.app.si_sostituisce')}</p>`}`;
      $$('[data-modo]', box).forEach((b) => b.addEventListener('click', () => { modo = b.dataset.modo; $$('[data-modo]', box).forEach((x) => x.setAttribute('aria-pressed', String(x === b))); cosa(); }));
    } else modo = 'sostituisci';
    cosa();
  };
  $$('[data-dove]', d).forEach((b) => b.addEventListener('click', () => { dove = b.dataset.dove; $$('[data-dove]', d).forEach((x) => x.setAttribute('aria-pressed', String(x === b))); cosa(); }));
  sel.addEventListener('change', controlla);
  $('[data-annulla]', d).addEventListener('click', () => d.close());
  d.addEventListener('close', () => d.remove());
  $('[data-f]', d).addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      if (sel.value === '__nuovo__' && !nn.value.trim()) { nn.focus(); return; }
      const g = await giocoDestinazione(sel.value, nn.value.trim());
      const r = await api(`/api/libreria/usa?g=${enc(g)}&id=${enc(v.id)}&tipo=${enc(v.tipo)}&modo=${modo}${v.tipo === 'mappa' && modo !== 'aggiungi' ? `&dove=${dove}` : ''}`, { method: 'POST' });
      d.close();
      if (r.applicata === false) toast(tr('x.app.in_editor', { nome: v.nome, gioco: giocoNome(g), errore: r.errori?.[0] || tr('x.app.da_sistemare') }), true, { testo: tr('x.app.apri_leditor'), href: `#/g/${enc(g)}/caselle` });
      else toast(tr('x.app.e_in_gioco', { nome: v.nome, gioco: giocoNome(g) }), false, { testo: tr('x.app.apri_prototipo'), href: `#/g/${enc(g)}/digital` });
      if (poi) poi(g); else dopo?.();
    } catch (err) { toast(err.message, true); }
  });
  d.showModal();
  await controlla();
}
window.salvaInAsset = salvaInAsset;
/* La card "Tema su misura" in chat: nome, 3 parole d'atmosfera, il tema di riserva con la figura, Apri nell'Asset 2D. */
async function idrataTemi() {
  for (const el of $$('.tema-card:not([data-pronta])')) {
    el.dataset.pronta = '1';
    const g = el.dataset.temaCard;
    const st = await api(`/api/tema?g=${enc(g)}`).catch(() => null);
    if (!st?.voce) { el.remove(); continue; }
    const v = st.voce;
    el.innerHTML = `${st.riserva ? `<img src="${mini(`/temi/${st.riserva.id}/ambiente.png`)}" alt="" loading="lazy">` : '<span class="tema-card-vuota"></span>'}
      <span class="tema-card-testo"><span class="nav-label">${tr('x.app.tema_su_misura')}</span><b>${esc(v.nome || v.id || '')}</b><span class="hint">${esc(String(v.atmosfera || '').split(',').map((x) => x.trim()).filter(Boolean).join(' · '))}</span>
        ${st.riserva ? `<span class="mono hint">${tr('x.app.tm_riserva', { nome: esc(st.riserva.nome) })}</span>` : ''}${st.errori.length ? `<span class="tema-err">${st.errori.length === 1 ? tr('x.app.card_errori1', { n: 1 }) : tr('x.app.card_errori', { n: st.errori.length })}</span>` : ''}</span>
      <button type="button" class="btn ink small" data-apri-asset>${tr('x.app.apri_asset2d')}</button>`;
    el.querySelector('[data-apri-asset]').addEventListener('click', () => { sessionStorage.setItem('reiner.asset.gioco', g); location.hash = '#/crea/2d/plance'; });
  }
}
new MutationObserver(() => { if (document.querySelector('.tema-card:not([data-pronta])')) idrataTemi(); }).observe(document.body, { childList: true, subtree: true });
/* M46: quando la chat tocca le risorse del gioco, per ognuna le immagini della libreria (D13 risorse, D12 costi) come bottoni. */
async function idrataRisorse() {
  for (const el of $$('.ris-card:not([data-pronta])')) {
    el.dataset.pronta = '1';
    const g = el.dataset.risCard;
    const [st, cr, cc] = await Promise.all([api(`/api/digital/risorse-libreria?g=${enc(g)}`).catch(() => null), getCat('/componenti/risorse/risorse.json', {}), getCat('/componenti/costi/costi.json', {})]);
    const righe = (st?.risorse || []).filter((r) => r.proposte.length);
    if (!righe.length) { el.remove(); continue; }
    // M47.2: tutta la libreria (D13 risorse, D12 costi) in ordine alfabetico, per la ricerca di ogni riga
    const tutte = [...(cr.risorse || []).map((v) => ({ ...v, lib: 'risorse' })), ...(cc.costi || []).map((v) => ({ ...v, lib: 'costi' }))]
      .map((v) => ({ lib: v.lib, id: v.id, nome: v.nome, stile: v.stile || '', src: `/componenti/${v.lib}/${v.file}`, q: [v.nome, v.id, ...(v.sinonimi || []), String(v.stile || '').replace(/-/g, ' ')].join(' ').toLowerCase() }))
      .sort((x, y) => x.nome.localeCompare(y.nome, 'it') || !!x.stile - !!y.stile || x.stile.localeCompare(y.stile));
    const di = (p) => `immagini/risorse/${p.lib}-${p.id}${p.stile ? `--${p.stile}` : ''}.png`;
    const bottone = (r, p) => `<button type="button" class="ris-img" aria-pressed="${r.immagine === di(p)}" data-ris-k="${esc(r.k)}" data-ris-lib="${p.lib}" data-ris-id="${esc(p.id)}" data-ris-stile="${esc(p.stile)}" title="${tr('x.app.ris_titolo', { nome: esc(p.nome), lib: p.lib })}${p.stile ? ` · ${tr('x.app.ris_stile', { stile: esc(p.stile) })}` : ''}"><img src="${mini(p.src)}" alt="" loading="lazy"><span>${esc(p.nome)}</span></button>`;
    el.innerHTML = `<span class="nav-label">${tr('x.app.ris_immagini')}</span>${righe.map((r, i) => `<div class="ris-riga" data-ris-riga="${i}"><span class="ris-nome">${r.immagine ? `<img src="${raw(g, `digital/${r.immagine}`)}" alt="" title="${tr('x.app.quella_adesso')}">` : ''}<b>${esc(r.etichetta)}</b>
        <input type="search" class="ris-cerca" placeholder="${tr('x.app.cerca_risorsa')}" aria-label="${tr('x.app.cerca_risorsa_per', { nome: esc(r.etichetta) })}" data-ris-cerca></span>
      <div class="ris-opz">${r.proposte.map((p) => bottone(r, p)).join('')}</div></div>`).join('')}`;
    el.addEventListener('input', (e) => {
      const c = e.target.closest('[data-ris-cerca]');
      if (!c) return;
      const riga = c.closest('.ris-riga'), r = righe[+riga.dataset.risRiga], v = c.value.trim().toLowerCase();
      const lista = v ? tutte.filter((p) => p.q.includes(v)) : r.proposte;
      riga.querySelector('.ris-opz').innerHTML = lista.slice(0, 24).map((p) => bottone(r, p)).join('') + (lista.length > 24 ? `<span class="hint">${tr('x.app.ris_altre', { n: lista.length - 24 })}</span>` : '') || `<span class="hint">${tr('x.app.ris_nessuna')}</span>`;
    });
    el.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-ris-k]');
      if (!b) return;
      try {
        const r = await api(`/api/digital/risorsa-immagine?g=${enc(g)}&k=${enc(b.dataset.risK)}&lib=${b.dataset.risLib}&id=${enc(b.dataset.risId)}&stile=${enc(b.dataset.risStile)}`, { method: 'POST' });
        const riga = b.closest('.ris-riga');
        righe[+riga.dataset.risRiga].immagine = r.immagine;
        $$('[data-ris-k]', riga).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        const nome = riga.querySelector('.ris-nome');
        nome.querySelector('img')?.remove();
        nome.insertAdjacentHTML('afterbegin', `<img src="${raw(g, `digital/${r.immagine}`)}" alt="" title="${tr('x.app.quella_adesso')}">`);
        toast(tr('x.app.ris_scelta', { nome: riga.querySelector('b').textContent }));
      } catch (err) { toast(err.message, true); }
    });
  }
}
new MutationObserver(() => { if (document.querySelector('.ris-card:not([data-pronta])')) idrataRisorse(); }).observe(document.body, { childList: true, subtree: true });

/* Le card degli asset in chat (![Nome](libreria:tipo/id)): il markdown mette il segnaposto, qui si completa con
 * anteprima, tipo, riassunto, Usa (la finestra già sul gioco aperto) e Ispeziona (il dettaglio). */
const _vociLib = new Map();
const vocePerFig = (k) => {
  if (!_vociLib.has(k)) { const [tipo, id] = k.split('/'); _vociLib.set(k, api(`/api/libreria/voce?id=${enc(id)}&tipo=${enc(tipo)}`).catch(() => null)); }
  return _vociLib.get(k);
};
async function idrataFigure(root = document) {
  for (const el of $$('.lib-fig:not([data-pronta])', root)) {
    el.dataset.pronta = '1';
    const v = await preparaAnteprima(await vocePerFig(el.dataset.libFig));
    if (!v) { el.classList.add('persa'); el.title = tr('x.app.non_piu_asset'); continue; }
    el.innerHTML = `${anteprimaAsset(v)}<span class="lib-fig-testo"><b>${esc(v.nome)}</b><span class="nav-label">${esc(nomeTipo(v.tipo))}</span><span class="mono">${esc(v.riassunto || '')}</span></span>
      <span class="row"><button type="button" class="btn ink small" data-fig-usa ${v.mancante ? 'disabled' : ''}>${tr('x.app.usa')}</button><a class="btn ghost small" href="#/asset/${enc(v.tipo)}/${enc(v.id)}">${tr('x.app.ispeziona')}</a></span>`;
    $('[data-fig-usa]', el)?.addEventListener('click', () => usaAssetDialog(v, { gioco: S.game?.slug, dopo: () => _vociLib.clear() }));
  }
}
new MutationObserver(() => { if (document.querySelector('.lib-fig:not([data-pronta])')) idrataFigure(); }).observe(document.body, { childList: true, subtree: true });
   // l'editor delle caselle (caselle.js) lo chiama dal ⋯ e dal banner

/* ---------- Crea mappa (M19.2): i progetti di mappa, cioè le mappe di I miei asset ---------- */
const INIZIA_MAPPA = [
  ['vuoto', t('x.app.mp_vuoto'), t('x.app.mp_tela'), '<rect x="5" y="6" width="22" height="20" rx="2"/>'],
  ['griglia', t('x.app.mp_griglia'), t('x.app.mp_righe_col'), '<path d="M5 6h22v20H5zM5 13h22M5 19h22M12 6v20M19 6v20"/>'],
  ['esagoni', t('x.app.mp_esagoni'), t('x.app.mp_anelli'), '<path d="M16 5l9 5v10l-9 5-9-5V10z"/>'],
  ['territori', t('x.app.mp_territori'), t('x.app.mp_regioni'), '<path d="M5 10l8-5 9 2 5 8-3 9-9 3-8-4-3-7zM13 5l2 9-10 1M15 14l9 9M15 14l11-2"/>'],
];
async function viewCreaMappa(page) {
  const [lib, cat, stili] = await Promise.all([api('/api/libreria').catch(() => ({ voci: [] })), getCat('/componenti/tabelloni/tabelloni.json', {}), api('/api/stili/basi').catch(() => ({ basi: [] }))]);
  const tabelloni = [...(cat.tabelloni || []), ...stili.basi.map((b) => ({ id: b.id, nome: b.nome, tipo_base: t('x.app.base_di_stile') }))];   // D10
  let voci = await Promise.all(lib.voci.filter((v) => v.tipo === 'mappa').map(preparaAnteprima));
  let ordine = leggiLocale('reiner.mappe.ordine', 'recenti');
  let cerca = '', tutti = false, nuovo = '';
  const data = (v) => new Date(v.modificato || v.creato || 0).toLocaleDateString(locale(), { day: 'numeric', month: 'short' });
  const card = (v) => {
    const uso = v.usato_in?.length || 0;
    return `<article class="lib-card mp-card${v.id === nuovo ? ' mp-nuovo' : ''}" data-prog="${esc(v.id)}">
      <a class="lib-card-img" href="#/crea/mappa/${enc(v.id)}" tabindex="-1">${anteprimaAsset(v)}</a>
      <div class="lib-azioni"><a class="btn ink small" href="#/crea/mappa/${enc(v.id)}">${tr('x.app.apri')}</a><button class="btn small icon" data-mp-menu aria-label="${tr('x.app.altre_azioni')}" aria-haspopup="menu">⋯</button></div>
      <div class="lib-card-testo"><div class="lib-card-titolo"><b data-mp-titolo>${esc(v.nome)}</b><span class="nav-label">${tr('x.app.lib_mappa1')}</span></div>
        <p class="mono lib-riassunto">${tr('x.app.mp_modificato', { data: esc(data(v)) })}</p>
        <p class="mono lib-uso">${uso ? (uso === 1 ? t('x.app.usato_in_1', { n: uso }) : t('x.app.usato_in_n', { n: uso })) : t('x.app.non_usato')}</p></div></article>`;
  };
  const paint = () => {
    const q = cerca.toLowerCase();
    const mostra = voci.filter((v) => !q || v.nome.toLowerCase().includes(q))
      .sort(ordine === 'nome' ? (a, b) => a.nome.localeCompare(b.nome, 'it') : (a, b) => (b.modificato || b.creato || '').localeCompare(a.modificato || a.creato || ''));
    if (nuovo) mostra.sort((a, b) => (b.id === nuovo) - (a.id === nuovo));
    page.innerHTML = `${head(tr('nav.mappe'), tr('x.app.mp_desc'), `<button class="btn ink" data-mp-avvio="vuoto">${icon('plus')}${tr('x.app.nuovo_progetto')}</button>`)}
      <h2 class="nav-label mp-sez">${tr('x.app.mp_inizia')}</h2>
      <div class="mp-inizia">${INIZIA_MAPPA.map(([id, n, d, svg], i) => `<button type="button" class="mp-tile${i ? '' : ' predefinito'}" data-mp-avvio="${id}"><svg viewBox="0 0 32 32" aria-hidden="true">${svg}</svg><b>${n}</b><span>${d}${i ? '' : `<br>${tr('x.app.mp_predefinito')}`}</span></button>`).join('')}</div>
      <div class="mp-sez-riga"><h2 class="nav-label mp-sez">${tr('x.app.mp_da_tab')}</h2>${tutti ? '' : `<button class="btn ghost small icon mp-freccia" data-mp-scorri="-1" aria-label="${tr('x.app.mp_prec')}">‹</button><button class="btn ghost small icon mp-freccia" data-mp-scorri="1" aria-label="${tr('x.app.mp_succ')}">›</button>`}<button class="btn ghost small" data-mp-tutti>${tutti ? tr('x.app.br_meno') : tr('x.app.mp_vedi_tutti', { n: tabelloni.length })}</button></div>
      <div class="mp-catalogo-box${tutti ? ' tutti' : ''}"><div class="mp-catalogo${tutti ? ' tutti' : ''}">${tabelloni.map((t) => `<button type="button" class="mp-tab" data-mp-da="${esc(t.id)}" title="${tr('x.app.mp_crea_da', { nome: esc(t.nome) })}"><img src="${mini(`/componenti/tabelloni/${enc(t.id)}-base.jpg`)}" alt="" loading="lazy" data-riserva="${mini(`/componenti/tabelloni/anteprime/${enc(t.id)}.png`)}"><b>${esc(t.nome)}</b><span class="mono">${esc(t.tipo_base || '')}</span></button>`).join('')}</div></div>
      <div class="mp-sez-riga"><h2 class="nav-label mp-sez">${tr('x.app.mp_tuoi')} <span class="mono">${voci.length}</span></h2>
        ${voci.length ? `<input class="pill" type="search" data-mp-cerca placeholder="${tr('x.app.cerca_punti')}" aria-label="${tr('x.app.mp_cerca')}" value="${esc(cerca)}"><select class="pill" data-mp-ordine aria-label="${tr('x.app.ordine')}"><option value="recenti"${ordine === 'recenti' ? ' selected' : ''}>${tr('x.app.o_recenti')}</option><option value="nome"${ordine === 'nome' ? ' selected' : ''}>${tr('x.app.tv_nome')}</option></select>` : ''}</div>
      ${voci.length ? `<div class="lib-griglia">${mostra.map(card).join('')}</div>` : `<div class="mp-vuoto">${tr('x.app.mp_vuoto_lista')}</div>`}`;
    const riga = $('.mp-catalogo', page);
    const frecce = () => { const fine = riga.scrollLeft + riga.clientWidth >= riga.scrollWidth - 2; $('[data-mp-scorri="-1"]', page)?.toggleAttribute('disabled', riga.scrollLeft <= 2); $('[data-mp-scorri="1"]', page)?.toggleAttribute('disabled', fine); riga.parentNode.classList.toggle('alla-fine', fine); };
    riga.addEventListener('scroll', frecce, { passive: true }); frecce();
    const c = $('[data-mp-cerca]', page);
    c?.addEventListener('input', () => { cerca = c.value; const pos = c.selectionStart; paint(); const c2 = $('[data-mp-cerca]', page); c2.focus(); c2.setSelectionRange(pos, pos); });
    $('[data-mp-ordine]', page)?.addEventListener('change', (e) => { ordine = e.target.value; scriviLocale('reiner.mappe.ordine', ordine); paint(); });
  };
  const ricarica = async () => { voci = await Promise.all((await api('/api/libreria')).voci.filter((v) => v.tipo === 'mappa').map(preparaAnteprima)); paint(); };
  const crea = async (qs) => { try { const v = await api(`/api/mappe/progetto?${qs}`, { method: 'POST' }); S.progettoNome = v.nome; location.hash = `#/crea/mappa/${enc(v.id)}`; } catch (e) { toast(e.message, true); } };
  // Rinomina sul titolo della card: Invio salva, Esc annulla
  const rinomina = (v) => {
    const b = $(`[data-prog="${CSS.escape(v.id)}"] [data-mp-titolo]`, page);
    const inp = Object.assign(document.createElement('input'), { className: 'mp-rinomina', value: v.nome });
    inp.setAttribute('aria-label', tr('x.app.nuovo_nome'));
    b.replaceWith(inp); inp.focus(); inp.select();
    let fatto = false;
    const fine = async (salva) => {
      if (fatto) return; fatto = true;
      const n = inp.value.trim();
      if (salva && n && n !== v.nome) { try { await api(`/api/libreria?id=${enc(v.id)}&tipo=mappa`, { method: 'PATCH', body: JSON.stringify({ nome: n }) }); v.nome = n; } catch (e) { toast(e.message, true); } }
      paint();
    };
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') fine(true); if (e.key === 'Escape') fine(false); });
    inp.addEventListener('blur', () => fine(true));
  };
  const elimina = async (v) => {
    const ok = await scegli(tr('x.app.eliminare_q', { nome: v.nome }), tr('x.app.mp_elimina_testo', { nome: esc(v.nome) }), [{ id: 'si', testo: tr('x.app.sposta_cestino'), pericolo: true }]);
    if (ok !== 'si') return;
    try {
      const r = await api(`/api/libreria?id=${enc(v.id)}&tipo=mappa`, { method: 'DELETE' });
      voci = voci.filter((x) => x !== v); paint();
      toast(tr('x.app.nel_cestino_breve', { nome: v.nome }), false, { testo: tr('x.app.annulla_azione'), durata: 5000, fn: async () => { try { await api(`/api/libreria/ripristina?cestino=${enc(r.cestino)}`, { method: 'POST' }); await ricarica(); } catch (e) { toast(e.message, true); } } });
    } catch (e) { toast(e.message, true); }
  };
  const menu = (btn, v) => {
    document.querySelector('.lib-menu')?.remove();
    const m = Object.assign(document.createElement('div'), { className: 'lib-menu' });
    m.setAttribute('role', 'menu');
    m.innerHTML = [['rinomina', t('prog.rinomina')], ['duplica', t('prog.duplica')], ['elimina', t('prog.elimina')]].map(([k, l]) => `<button role="menuitem" data-az="${k}"${k === 'elimina' ? ' class="pericolo"' : ''}>${l}</button>`).join('');
    document.body.append(m);
    const r = btn.getBoundingClientRect();
    Object.assign(m.style, { top: `${r.bottom + window.scrollY + 4}px`, left: `${Math.max(8, r.right - 180)}px` });
    const chiudi = (e) => { if (!m.contains(e.target)) { m.remove(); document.removeEventListener('click', chiudi, true); } };
    setTimeout(() => document.addEventListener('click', chiudi, true));
    m.querySelector('button').focus();
    m.addEventListener('keydown', (e) => { if (e.key === 'Escape') { m.remove(); btn.focus(); } });
    m.addEventListener('click', async (e) => {
      const az = e.target.closest('[data-az]')?.dataset.az; if (!az) return;
      m.remove();
      if (az === 'rinomina') rinomina(v);
      if (az === 'elimina') elimina(v);
      if (az === 'duplica') { try { const c = await api(`/api/libreria/duplica?id=${enc(v.id)}&tipo=mappa`, { method: 'POST' }); nuovo = c.id; await ricarica(); setTimeout(() => { nuovo = ''; $('.mp-nuovo', page)?.classList.remove('mp-nuovo'); }, 1600); } catch (err) { toast(err.message, true); } }
    });
  };
  page.addEventListener('click', (e) => {
    const av = e.target.closest('[data-mp-avvio]'); if (av) return crea(`avvio=${enc(av.dataset.mpAvvio)}`);
    const da = e.target.closest('[data-mp-da]'); if (da) return crea(`da=${enc(da.dataset.mpDa)}`);
    if (e.target.closest('[data-mp-tutti]')) { tutti = !tutti; return paint(); }
    const sc = e.target.closest('[data-mp-scorri]'); if (sc) { const riga = $('.mp-catalogo', page); riga.scrollBy({ left: Number(sc.dataset.mpScorri) * riga.clientWidth * 0.9, behavior: 'smooth' }); return; }
    const mb = e.target.closest('[data-mp-menu]'); if (mb) { const v = voci.find((x) => x.id === mb.closest('[data-prog]').dataset.prog); if (v) menu(mb, v); }
  });
  // M58.11: come i progetti di Asset 2D, anche tasto destro e doppio clic sul nome
  page.addEventListener('contextmenu', (e) => {
    const c = e.target.closest('[data-prog]'), v = c && voci.find((x) => x.id === c.dataset.prog);
    if (!v) return;
    e.preventDefault();
    menu({ getBoundingClientRect: () => ({ bottom: e.clientY - 4, right: e.clientX + 180 }), focus: () => c.querySelector('[data-mp-menu]')?.focus() }, v);
  });
  page.addEventListener('dblclick', (e) => { const t = e.target.closest('[data-mp-titolo]'), v = t && voci.find((x) => x.id === t.closest('[data-prog]').dataset.prog); if (v) rinomina(v); });
  paint();
}

/* ---------- Crea asset 2D e 3D (la generazione non è ancora collegata) ---------- */
const TIPI_ASSET = {
  '2d': [['carta', t('tipo.carta'), t('tipo.carta.d')], ['dorso', t('tipo.dorso'), t('tipo.dorso.d')], ['tabellone', t('tipo.tabellone'), t('tipo.tabellone.d')], ['plancia', t('tipo.plancia'), t('tipo.plancia.d')], ['tessera', t('tipo.tessera'), t('tipo.tessera.d')], ['segnalino', t('tipo.segnalino'), t('tipo.segnalino.d')], ['personaggio', t('tipo.personaggio'), t('tipo.personaggio.d')], ['icona', t('tipo.icona'), t('tipo.icona.d')], ['scatola', t('tipo.scatola'), t('tipo.scatola.d')]],
  '3d': [['miniatura', t('tipo.miniatura'), t('tipo.miniatura.d')], ['pedina', t('tipo.pedina'), t('tipo.pedina.d')], ['edificio', t('tipo.edificio'), t('tipo.edificio.d')], ['risorsa', t('tipo.risorsa'), t('tipo.risorsa.d')], ['dado', t('tipo.dado'), t('tipo.dado.d')], ['scenario', t('tipo.scenario'), t('tipo.scenario.d')], ['veicolo', t('tipo.veicolo'), t('tipo.veicolo.d')]],
};
/** M56.2: le pagine di Asset 2D; #/crea/2d da solo (link vecchi) va a Carte. */
const SEZ_2D = { carte: [t('nav.carte'), t('sez.carte.info')], plance: [t('nav.plance'), t('sez.plance.info')], risorse: [t('nav.risorse'), t('sez.risorse.info')], immagine: [t('nav.crea_immagine'), t('sez.immagine.info')] };
/** M56.3: tutti gli esempi in una pagina loro, caricati solo quando la apri; un clic compila il modulo di Crea immagine. */
async function viewEsempi2d(page) {
  page.innerHTML = `${head(t('crumb.esempi'), t('es.info'), `<a class="btn" href="#/crea/2d/immagine">${t('nav.crea_immagine')}</a>`)}<p class="hint" data-caricando>${t('es.caricando')}</p>`;
  const esempi = await esempiAsset(), gruppi = [...new Set(esempi.map((e) => e.gruppo))];
  if (!page.isConnected) return;
  page.innerHTML = `${head(t('crumb.esempi'), t('es.info'), `<a class="btn" href="#/crea/2d/immagine">${t('nav.crea_immagine')}</a>`)}
    <div class="row" style="margin:8px 0"><select class="pill" data-gruppo aria-label="${t('es.fonte')}"><option value="">${t('crumb.esempi')}</option>${gruppi.map((x) => `<option>${esc(x)}</option>`).join('')}</select><span class="hint mono" data-n-es></span></div>
    <div class="es-grid">${esempi.map((e, i) => `<button type="button" class="es-card" data-es="${i}" data-gruppo-es="${esc(e.gruppo)}"><img src="${mini(`${esc(e.anteprima)}`)}" alt="" loading="lazy" ${e.anteprima2 ? `data-riserva="${esc(e.anteprima2)}"` : 'data-err="nascondi"'}><b>${esc(e.nome)}</b><span>${esc(e.gruppo)}</span></button>`).join('')}</div>`;
  const filtra = () => { const gv = $('[data-gruppo]', page).value; let k = 0; $$('.es-card', page).forEach((b) => { b.hidden = Boolean(gv) && b.dataset.gruppoEs !== gv; k += !b.hidden; }); $('[data-n-es]', page).textContent = t('es.n', { n: k }); };
  $('[data-gruppo]', page).addEventListener('change', filtra); filtra();
  $$('[data-es]', page).forEach((b) => b.addEventListener('click', () => apriInEditor(esempi[Number(b.dataset.es)])));
}
/* M58.10/M58.11: Rinomina · Duplica · Elimina di un progetto, uguali in ogni lista (selettore di Asset 2D, briciole dentro il progetto) */
function rinominaProgetto(b, x, dopo) {
  const inp = Object.assign(document.createElement('input'), { className: 'ca-rinomina', value: nomeGioco(x) });
  inp.setAttribute('aria-label', t('prog.nome'));
  b.replaceWith(inp); inp.focus(); inp.select();
  let fatto = false;
  const fine = async (salva) => {
    if (fatto) return; fatto = true;
    const n = inp.value.trim();
    if (!salva || !n || n === nomeGioco(x)) { inp.replaceWith(b); return; }
    try { await api(`/api/giochi/rinomina?g=${enc(x.slug)}`, { method: 'POST', body: JSON.stringify({ nome: n }) }); toast(t('prog.rinominato')); dopo(); } catch (e) { toast(e.message, true); inp.replaceWith(b); }
  };
  ['click', 'dblclick', 'keydown'].forEach((ev) => inp.addEventListener(ev, (e) => e.stopPropagation()));
  inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') fine(true); if (e.key === 'Escape') fine(false); });
  inp.addEventListener('blur', () => fine(true));
}
/** opz: rinomina() (in linea), dopo() (ridisegna), eliminato() (se il progetto aperto sparisce), ritorno (il fuoco all'Esc) */
function menuProgetto(x, dove, { rinomina, dopo, eliminato = dopo, ritorno }) {
  document.querySelector('.lib-menu')?.remove();
  const m = Object.assign(document.createElement('div'), { className: 'lib-menu' });
  m.setAttribute('role', 'menu');
  m.innerHTML = [['rinomina', t('prog.rinomina')], ['duplica', t('prog.duplica')], ['elimina', t('prog.elimina')]].map(([k, l]) => `<button role="menuitem" data-az="${k}"${k === 'elimina' ? ' class="pericolo"' : ''}>${l}</button>`).join('');
  document.body.append(m);
  Object.assign(m.style, { top: `${dove.y + window.scrollY}px`, left: `${Math.max(8, Math.min(dove.x, innerWidth - 196)) + window.scrollX}px` });
  const chiudi = (e) => { if (!m.contains(e.target)) { m.remove(); document.removeEventListener('mousedown', chiudi, true); } };
  setTimeout(() => document.addEventListener('mousedown', chiudi, true));
  m.querySelector('button').focus();
  m.addEventListener('keydown', (e) => { if (e.key === 'Escape') { m.remove(); ritorno?.focus(); } });
  m.addEventListener('click', (e) => {
    const az = e.target.closest('[data-az]')?.dataset.az;
    if (!az) return;
    m.remove();
    azioneProgetto(az, x, { rinomina, dopo, eliminato });
  });
}
/* M58.14: la stessa azione dal menu, dai bottoni al passaggio del mouse e dal tasto destro */
async function azioneProgetto(az, x, { rinomina, dopo, eliminato = dopo }) {
    const nome = nomeGioco(x);
    try {
      if (az === 'rinomina') rinomina();
      if (az === 'duplica') { const c = await api(`/api/giochi/duplica?g=${enc(x.slug)}`, { method: 'POST' }); toast(t('prog.creato', { nome: c.nome })); if (c.slug) sessionStorage.setItem('reiner.progetto.acceso', c.slug); dopo(); }
      if (az === 'elimina' && confirm(t('prog.elimina.conferma', { nome }))) {
        const r = await api(`/api/giochi?g=${enc(x.slug)}`, { method: 'DELETE' });
        if (localStorage.getItem('reiner.asset.progetto') === x.slug) localStorage.removeItem('reiner.asset.progetto');
        S.giochi = S.giochi.filter((y) => y.slug !== x.slug);
        toast(t('prog.cestino', { nome }), false, { testo: t('prog.annulla'), durata: 8000, fn: async () => { try { await api(`/api/giochi/ripristina?cestino=${enc(r.cestino)}`, { method: 'POST' }); toast(t('prog.tornato', { nome })); S.giochi = await api('/api/giochi').catch(() => S.giochi); render(); } catch (err) { toast(err.message, true); } } });
        eliminato();
      }
    } catch (err) { toast(err.message, true); }
}
async function viewCreaAsset(page, dim = '2d', cartella = '') {
  dim = dim === '3d' ? '3d' : '2d';
  if (dim === '2d' && cartella === 'esempi') return viewEsempi2d(page);
  if (dim === '2d' && !SEZ_2D[cartella] && cartella !== 'progetti') { location.replace('#/crea/2d/carte'); return; }
  if (dim === '2d' && cartella !== 'progetti') sessionStorage.setItem('reiner.asset.torna', cartella);   // il selettore dei progetti torna qui
  let giochi = [...S.giochi].sort((a, b) => (b.aggiornato || '').localeCompare(a.aggiornato || ''));
  // M51.4: Asset 2D parte dalle cartelle dei progetti (l'ultimo aperto si riapre); dentro, Carte · Plance · Risorse solo sue
  let schede = '';
  if (dim === '2d') {
    const daFuori = sessionStorage.getItem('reiner.asset.gioco');   // "Apri nell'Asset 2D" dalla chat o dal gioco
    sessionStorage.removeItem('reiner.asset.gioco');
    if (daFuori && giochi.some((x) => x.slug === daFuori)) localStorage.setItem('reiner.asset.progetto', daFuori);
    const progetto = cartella === 'progetti' || cartella === 'carte' ? null :   // M62.7: Carte apre sempre i progetti
 giochi.find((x) => x.slug === localStorage.getItem('reiner.asset.progetto'));
    const torna = sessionStorage.getItem('reiner.asset.torna');
    const tutti = await api('/api/asset-tutti').catch(() => []);
    const conta = async (slug) => { const L = (await api(`/api/carte-editor?g=${enc(slug)}`).catch(() => ({}))).carte || []; return { ventaglio: L.filter((c) => c.immagine).slice(0, 3).map((c) => raw(slug, c.immagine)), carte: L.length, plance: tutti.filter((a) => a.g === slug && DI_CARTELLA.plance(a)).length, risorse: tutti.filter((a) => a.g === slug && DI_CARTELLA.risorse(a)).length }; };
    const quanti = (n, uno, molti) => t(n === 1 ? uno : molti, { n });
    if (cartella === 'immagine') { if (progetto) giochi = [progetto, ...giochi.filter((x) => x !== progetto)]; }   // Crea immagine: tutti i giochi, il progetto aperto per primo
    else if (!progetto) {
      // M58.14: la copia appena fatta sta subito dopo l'originale (per data sarebbe altrove)
      const acc = sessionStorage.getItem('reiner.progetto.acceso'), copiaP = giochi.find((x) => x.slug === acc), orig = acc && giochi.find((x) => x.slug === acc.replace(/-copia(-\d+)?$/, ''));
      if (copiaP && orig && orig !== copiaP) { giochi = giochi.filter((x) => x !== copiaP); giochi.splice(giochi.indexOf(orig) + 1, 0, copiaP); }
      // M54.1: da #/crea/2d/carte la destinazione è lo stesso hash, che non scatta: si ridisegna a mano
      const apri = () => { const h = `#/crea/2d/${SEZ_2D[torna] && torna !== 'immagine' ? torna : 'carte'}`; if (location.hash === h) render(); else location.hash = h; };
      const conti = await Promise.all(giochi.map((x) => conta(x.slug)));
      page.innerHTML = `${head(SEZ_2D[torna]?.[0] && torna !== 'immagine' ? SEZ_2D[torna][0] : t('nav.carte'), t('prog.scegli'))}
        <div class="ca-progetti"><button type="button" class="ca-progetto ca-nuovo" data-nuovo-progetto>${icon('plus')}<b>${t('prog.nuovo')}</b></button>${giochi.map((x, i) => `<div class="ca-progetto hov-host" role="button" tabindex="0" data-progetto="${esc(x.slug)}">${hovAzioni(['duplica', 'rinomina', 'elimina'], nomeGioco(x))}<div class="ca-cop">${conti[i].ventaglio.length ? `<span class="ca-ventaglio">${conti[i].ventaglio.map((u, j, L) => `<img src="${mini(u)}" alt="" loading="lazy" style="--r:${(j - (L.length - 1) / 2) * 8}deg;--x:${(j - (L.length - 1) / 2) * 24}px">`).join('')}</span>` : x.copertina ? `<img src="${mini(raw(x.slug, x.copertina))}" alt="" loading="lazy">` : `<span>${esc(nomeGioco(x)[0]?.toUpperCase() || '?')}</span>`}</div><b data-progetto-nome title="${t('prog.rinomina.info')}">${esc(nomeGioco(x))}</b><span class="ca-conti">${quanti(conti[i].carte, 'prog.carta', 'prog.carte')} · ${quanti(conti[i].plance, 'prog.plancia', 'prog.plance')} · ${quanti(conti[i].risorse, 'prog.risorsa', 'prog.risorse')}${x.aggiornato ? ` · ${esc(x.aggiornato)}` : ''}</span></div>`).join('')}</div>`;
      // M58.10: ⋯ (al passaggio del mouse) e tasto destro aprono Rinomina · Duplica · Elimina; doppio clic sul nome rinomina
      const aggiorna = async () => { S.giochi = await api('/api/giochi').catch(() => S.giochi); render(); };
      let attesa = null;
      const nomeDi = (card) => $('[data-progetto-nome]', card), giocoDi = (card) => giochi.find((y) => y.slug === card.dataset.progetto);
      const menu = (card, dove) => menuProgetto(giocoDi(card), dove, { rinomina: () => rinominaProgetto(nomeDi(card), giocoDi(card), aggiorna), dopo: aggiorna, ritorno: card });
      $$('[data-progetto]', page).forEach((card) => {
        // M62.7: dalle Carte il progetto apre le sue carte in fila (Dati); vuoto, apre Design con la guida
        const apriQui = () => { localStorage.setItem('reiner.asset.progetto', card.dataset.progetto); if ((torna || 'carte') !== 'carte') return apri(); const n = conti[giochi.indexOf(giocoDi(card))]?.carte; location.hash = `#/crea/2d/carte/${enc(card.dataset.progetto)}/nuova${n ? '/mazzo' : ''}`; };
        card.addEventListener('click', (e) => {
          const hb = e.target.closest('[data-hov]');
          if (hb) { if (hb.dataset.hov === 'piu') { const r = hb.getBoundingClientRect(); menu(card, { x: r.right - 180, y: r.bottom + 4 }); } else azioneProgetto(hb.dataset.hov, giocoDi(card), { rinomina: () => rinominaProgetto(nomeDi(card), giocoDi(card), aggiorna), dopo: aggiorna }); return; }
          // sul nome si aspetta un attimo: un doppio clic rinomina invece di aprire
          if (e.target.closest('[data-progetto-nome]')) { clearTimeout(attesa); attesa = setTimeout(apriQui, 260); return; }
          apriQui();
        });
        card.addEventListener('dblclick', (e) => { if (e.target.closest('[data-progetto-nome]')) { clearTimeout(attesa); rinominaProgetto(nomeDi(card), giocoDi(card), aggiorna); } });
        card.addEventListener('contextmenu', (e) => { e.preventDefault(); menu(card, { x: e.clientX, y: e.clientY }); });
        card.addEventListener('keydown', (e) => { if (e.target === card && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); apriQui(); } if (e.target === card && e.key === 'F2') rinominaProgetto(nomeDi(card), giocoDi(card), aggiorna); });
      });
      hovStrette(page);
      const acceso = sessionStorage.getItem('reiner.progetto.acceso'); sessionStorage.removeItem('reiner.progetto.acceso');
      if (acceso) page.querySelector(`[data-progetto="${CSS.escape(acceso)}"]`)?.classList.add('hov-acceso');
      $('[data-nuovo-progetto]', page).addEventListener('click', async () => {
        try { const slug = await createGame(t('prog.nuovo_gioco')); S.giochi = await api('/api/giochi').catch(() => S.giochi); localStorage.setItem('reiner.asset.progetto', slug); if ((torna || 'carte') === 'carte') location.hash = `#/crea/2d/carte/${enc(slug)}/nuova`; else apri(); } catch (e) { toast(e.message, true); }
      });
      return;
    }
    else {
      giochi = [progetto];
      const n = await conta(progetto.slug);
      schede = `<nav class="ca-briciole" aria-label="${t('top.percorso')}"><a href="#/crea/2d/progetti">${t('prog.progetti')}</a> › <b data-progetto-nome title="${t('prog.rinomina.info')}">${esc(nomeGioco(progetto))}</b> <span class="muted">· ${cartella === 'carte' ? n.carte : cartella === 'plance' ? n.plance : n.risorse}</span></nav>${cartella === 'carte' ? '<div data-carte></div>' : `<div data-cartella="${cartella}"></div>`}`;
    }
  }
  const tipi = TIPI_ASSET[dim];
  const chiave = !!S.stato?.chiavi?.GEMINI_API_KEY;
  const gemini = dim === '2d';   // M10: nel pilota l'Asset 2D genera con il bridge Gemini (abbonamento AI Pro, 0 € a immagine)
  const esempi = [];   // M56.3: gli esempi stanno in #/crea/2d/esempi, caricati solo lì
  const sez = dim === '2d' ? SEZ_2D[cartella] : null, modulo = dim === '3d' || cartella === 'immagine';
  const gruppi = [...new Set(esempi.map((e) => e.gruppo))];
  page.innerHTML = `${sez ? head(sez[0], sez[1], cartella === 'immagine' ? `<a class="btn" href="#/crea/2d/esempi" data-tutti-es>${t('crumb.esempi')}</a>` : '') : head(t('crumb.crea3d'), t('a3d.info'), `<button class="btn" data-stampa3d>${icon('cube')}${t('s3.esporta')}</button>`)}
    ${schede}
    ${modulo ? `    <p class="notice">${icon('alert')}<span>${gemini ? t('asset.gemini') : chiave ? t('asset.coda.info') : t('asset.nogen')}</span></p>
    ${dim === '2d' ? '<div data-tema-sm></div>' : ''}
    ${esempi.length ? `<section class="esempi"><h2 class="sez-titolo">${t('es.parti')}</h2>
      <p class="hint">${t('es.info.modulo')}</p>
      <div class="row" style="margin:8px 0"><select class="pill" data-gruppo aria-label="${t('es.fonte')}"><option value="">${t('crumb.esempi')}</option>${gruppi.map((x) => `<option>${esc(x)}</option>`).join('')}</select><span class="hint mono" data-n-es></span></div>
      <div class="es-grid">${esempi.map((e, i) => `<button type="button" class="es-card" data-es="${i}" data-gruppo-es="${esc(e.gruppo)}"><img src="${mini(`${esc(e.anteprima)}`)}" alt="" loading="lazy" ${e.anteprima2 ? `data-riserva="${esc(e.anteprima2)}"` : 'data-err="nascondi"'}><b>${esc(e.nome)}</b><span>${esc(e.gruppo)}</span></button>`).join('')}</div></section>` : ''}
    ${giochi.length ? `<form class="panel form-asset" data-form>
      <label${giochi.length > 1 ? '' : ' hidden'}>${t('asset.gioco')}<select name="g">${giochi.map((g) => `<option value="${esc(g.slug)}">${esc(nomeGioco(g))}</option>`).join('')}</select></label>
      <fieldset><legend>${t('asset.cosa')}</legend><div class="tipo-grid">${tipi.map(([id, n, d], i) => `<label class="tipo"><input type="radio" name="tipo" value="${id}"${i ? '' : ' checked'}><b>${n}</b><span>${d}</span></label>`).join('')}</div></fieldset>
      <label>${t('asset.nome')}<input name="nome" required placeholder="${dim === '2d' ? t('asset.nome.es2d') : t('asset.nome.es3d')}"></label>
      <label>${t('asset.descrizione')}<textarea name="descrizione" rows="4" required placeholder="${t('asset.descrizione.ph')}"></textarea></label>
      <div class="grid-2"><label>${t('asset.stile')}<input name="stile" placeholder="${t('asset.stile.ph')}"></label>
        <label>${dim === '2d' ? t('asset.formato') : t('asset.altezza')}<input name="formato" placeholder="${dim === '2d' ? t('asset.formato.ph') : t('asset.altezza.ph')}"></label></div>
      <fieldset><legend>${t('asset.rif')} <span class="muted">${t('asset.dal_gioco')}</span></legend><div class="rif" data-rif></div></fieldset>
      <div class="row"><button class="btn ink" data-genera>${gemini ? `${icon('plus')}${t('asset.genera')}` : chiave ? `${icon('plus')}${t('asset.crea')}` : t('asset.copia')}</button><button type="button" class="btn" data-prompt>${icon('chat')}${t('asset.prompt_cd')}</button></div>
    </form>
    ${gemini ? '<div data-ultima></div>' : ''}<h2 style="margin-top:28px">${t('asset.in_coda')}</h2><div data-coda></div>` : `<p class="empty-line">${t('asset.no_gioco')}</p>`}` : ''}`;
  // M58.11: dentro il progetto, ⋯ e doppio clic sul nome nelle briciole; eliminato si torna ai progetti
  const br = $('.ca-briciole', page);
  if (br && giochi[0]) {
    const x = giochi[0], aggiorna = async () => { S.giochi = await api('/api/giochi').catch(() => S.giochi); render(); };
    const opz = { rinomina: () => rinominaProgetto($('[data-progetto-nome]', br), x, aggiorna), dopo: aggiorna, eliminato: () => { location.hash = '#/crea/2d/progetti'; }, ritorno: $('[data-progetto-nome]', br) };
    $('[data-progetto-nome]', br).addEventListener('dblclick', opz.rinomina);
    br.addEventListener('contextmenu', (e) => { e.preventDefault(); menuProgetto(x, { x: e.clientX, y: e.clientY }, opz); });
  }
  // la galleria degli esempi: filtro per fonte; un clic compila il modulo (o, senza giochi, copia il prompt)
  const filtraEs = () => { const gv = $('[data-gruppo]', page)?.value || ''; let k = 0; $$('.es-card', page).forEach((b) => { b.hidden = gv && b.dataset.gruppoEs !== gv; k += !b.hidden; }); const n = $('[data-n-es]', page); if (n) n.textContent = t('es.n', { n: k }); };
  $('[data-gruppo]', page)?.addEventListener('change', filtraEs); filtraEs();
  let fonte = null;   // l'esempio da cui parte l'asset: si salva con il prompt in richieste.json
  const compila = (e) => {
    fonte = e;
    if (!giochi.length) return copia(e.prompt);
    const tp = tipi.find((x) => x[0] === e.tipo);
    if (tp) form.tipo.value = tp[0];
    form.nome.value = e.nome; form.descrizione.value = e.prompt; form.stile.value = e.stile ? e.stile.slice(0, 200) : ''; form.formato.value = e.formato || '';
    form.scrollIntoView({ behavior: 'smooth', block: 'start' }); form.descrizione.focus();
    toast(t('es.compilato', { nome: e.nome }));
  };
  $$('[data-es]', page).forEach((b) => b.addEventListener('click', () => compila(esempi[Number(b.dataset.es)])));
  $('[data-stampa3d]', page)?.addEventListener('click', () => dialogStampa3D({ api, toast, gioco: S.game ? nomeGioco(S.game) : '' }));   // M73.2
  if (!giochi.length) return;
  const form = $('[data-form]', page);
  const g = () => (form ? form.g.value : giochi[0].slug);
  // M45: le cartelle Plance e Risorse mostrano i loro asset; + Nuova apre il modulo di generazione con il tipo già scelto
  if (dim === '2d') {
    if ($('[data-carte]', page)) cartellaCarte($('[data-carte]', page), { api, enc, raw, mini }, giochi.map((x) => ({ slug: x.slug, nome: nomeGioco(x) })));
    const dipingi = async (box) => {
      const k = box.dataset.cartella;
      const lib = k === 'risorse' ? ((await getCat('/componenti/risorse/risorse.json', {})).risorse || []).map((v) => ({ src: `/componenti/risorse/${v.file}`, nome: v.nome })) : [];
      const editor = k === 'plance' ? ((await api(`/api/plance?g=${enc(g())}`).catch(() => ({}))).voci || []).map((v) => ({ src: `${raw(g(), v.anteprima)}&v=${enc(v.modificata)}`, nome: v.nome, href: `#/crea/2d/plancia/${enc(g())}/${enc(v.id)}` })) : [];
      const delGioco = [...editor, ...(await api('/api/asset-tutti').catch(() => [])).filter((a) => a.g === g() && DI_CARTELLA[k](a)).map((a) => ({ src: mini(raw(a.g, a.p)), nome: a.nome }))];
      const griglia = (voci) => `<div class="ce-griglia ca-griglia">${voci.map((v) => (v.href ? `<a class="ce-mini" href="${esc(v.href)}" title="${t('asset.apri_editor')}">` : '<figure class="ce-mini">') + `<div class="ce-mini-img"><img src="${esc(v.src)}" alt="" loading="lazy"></div><b>${esc(v.nome)}</b>` + (v.href ? '</a>' : '</figure>')).join('')}</div>`;
      // prima gli asset del progetto (il conteggio della sezione), poi la libreria comune a parte
      box.innerHTML = `<div class="row ce-cartella-testa">${k === 'plance' ? `<button class="btn ink" data-nuova-plancia>${t('asset.nuova_plancia')}</button><button class="btn ghost" data-nuova>${t('asset.genera_ai')}</button>` : `<button class="btn ink" data-nuova>${t('asset.nuova')}</button>`}<span class="hint">${k === 'plance' ? t('asset.plance_prog') : t('asset.risorse_prog')}</span></div>
        ${delGioco.length ? griglia(delGioco) : `<div class="mp-vuoto">${k === 'plance' ? t('asset.plance_vuoto') : t('asset.risorse_vuoto')}</div>`}
        ${lib.length ? `<h3 class="ca-libreria">${t('asset.libreria', { n: lib.length })}</h3>${griglia(lib)}` : ''}`;
      $('[data-nuova-plancia]', box)?.addEventListener('click', () => nuovaPlancia(g()));
      $('[data-nuova]', box).addEventListener('click', () => { sessionStorage.setItem('reiner.asset.tipo', k === 'plance' ? 'plancia' : 'icona'); localStorage.setItem('reiner.asset.progetto', g()); location.hash = '#/crea/2d/immagine'; });   // M56.4: la generazione sta in Crea immagine
    };
    $$('[data-cartella]', page).forEach(dipingi);
  }
  if (!form) return;
  const tipoPronto = sessionStorage.getItem('reiner.asset.tipo');   // da «Genera con l'AI» di Plance o «+ Nuova» di Risorse
  if (tipoPronto) { sessionStorage.removeItem('reiner.asset.tipo'); if (tipi.some((t) => t[0] === tipoPronto)) form.tipo.value = tipoPronto; form.nome.focus(); }
  const rif = async () => {
    const tutti = (await api('/api/asset-tutti').catch(() => [])).filter((a) => a.g === g());
    $('[data-rif]', page).innerHTML = tutti.length ? tutti.slice(0, 24).map((a) => `<label class="rif-img" title="${esc(a.nome)}"><input type="checkbox" name="rif" value="${esc(a.p)}"><img src="${mini(`${raw(a.g, a.p)}`)}" alt=""></label>`).join('') : `<span class="hint">${t('asset.no_rif')}</span>`;
  };
  const coda = async () => {
    const lista = await readJSON(g(), 'asset/richieste.json', []);
    if (gemini) { const attesa = lista.find((r) => r.stato === 'da approvare'); ultima(attesa || null); }
    $('[data-coda]', page).innerHTML = lista.length ? `<div class="table-wrap"><table><thead><tr><th>${t('asset.c.data')}</th><th>${t('asset.c.tipo')}</th><th>${t('asset.c.nome')}</th><th>${t('asset.c.stato')}</th></tr></thead><tbody>${[...lista].reverse().map((r) => `<tr><td>${esc(r.data)}</td><td>${esc(r.dimensione)} · ${esc(r.tipo)}</td><td>${esc(r.nome)}</td><td>${esc({ 'in generazione': tr('x.app.rq_in_gen'), 'da approvare': tr('x.app.rq_da_approvare'), approvata: tr('x.app.rq_approvata'), approvato: tr('x.app.rq_approvata'), scartata: tr('x.app.rq_scartata'), 'in coda': tr('x.app.rq_in_coda'), 'prompt copiato: da generare fuori e caricare': tr('x.app.rq_copiato'), errore: tr('x.app.rq_errore') }[r.stato] || r.stato)}</td></tr>`).join('')}</tbody></table></div>` : `<p class="hint">${t('asset.no_richieste')}</p>`;
  };
  const dati = () => ({ dimensione: dim.toUpperCase(), tipo: tipi.find((t) => t[0] === form.tipo.value)?.[1] || form.tipo.value, nome: form.nome.value.trim(), descrizione: form.descrizione.value.trim(), stile: form.stile.value.trim(), formato: form.formato.value.trim(), riferimenti: $$('input[name=rif]:checked', form).map((x) => x.value) });
  const tema = () => { const b = $('[data-tema-sm]', page); if (b) sezioneTema(b, g()); };
  form.g.addEventListener('change', () => { rif(); coda(); tema(); });
  tema();
  // M10: l'ultima immagine generata, con Va bene / Rifai / Modifica (una alla volta: finché non rispondi, niente altre)
  const ultima = (r, inCorso = '') => {
    const box = $('[data-ultima]', page);
    if (!box) return;
    $('[data-genera]', page).disabled = Boolean(inCorso || r);
    if (inCorso) { box.innerHTML = `<div class="panel gen-ultima"><div class="gen-attesa" aria-live="polite">${icon('brush')}<span>${esc(inCorso)}</span></div></div>`; return; }
    if (!r) { box.innerHTML = ''; return; }
    box.innerHTML = `<div class="panel gen-ultima"><h2>${esc(r.nome)} <span class="muted small">${t('asset.versione', { n: r.versioni })}</span></h2>
      <img src="${raw(g(), r.file)}?v=${r.versioni}" alt="${esc(r.nome)}">
      <p class="hint">${esc(r.prompt_ultimo || r.prompt)}</p>
      <div class="row"><button class="btn ink" data-ok>${t('asset.ok')}</button><button class="btn" data-rifai>${t('asset.rifai')}</button><button class="btn ghost" data-scarta>${t('asset.scarta')}</button></div>
      <div class="row"><input name="correzione" placeholder="${t('asset.correzione.ph')}" aria-label="${t('asset.correzione')}"><button class="btn" data-modifica>${t('asset.modifica')}</button></div></div>`;
    const esito = async (e) => { try { await api(`/api/asset/esito?g=${enc(g())}&id=${enc(r.id)}&esito=${e}`, { method: 'POST' }); toast(e === 'ok' ? t('asset.approvata') : t('asset.scartata')); coda(); } catch (err) { toast(err.message, true); } };
    $('[data-ok]', box).addEventListener('click', () => esito('ok'));
    $('[data-scarta]', box).addEventListener('click', () => esito('scarta'));
    $('[data-rifai]', box).addEventListener('click', () => genera(r, r.prompt, false));
    $('[data-modifica]', box).addEventListener('click', () => { const x = $('[name=correzione]', box).value.trim(); if (x) genera(r, x, true); else $('[name=correzione]', box).focus(); });
  };
  const genera = async (r, prompt, correzione) => {
    ultima(null, correzione ? t('asset.corregge') : t('asset.disegna'));
    try { const nuovo = await api(`/api/asset/genera?g=${enc(g())}`, { method: 'POST', body: JSON.stringify({ id: r.id, nome: r.nome, prompt, ref: r.riferimenti || [], correzione }) }); ultima(nuovo); coda(); if (creditiTesto(nuovo.uso)) toast(creditiTesto(nuovo.uso)); }
    catch (err) { toast(err.message, true); coda(); }
  };
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = dati();
    const prompt = [d.descrizione, d.stile && !d.descrizione.includes(d.stile) ? `Style: ${d.stile}.` : '', d.formato ? `Format: ${d.formato}.` : ''].filter(Boolean).join(' ');
    if (gemini) {
      const r = { id: Date.now().toString(36), data: oggi(), ...d, prompt, ...(fonte ? { fonte: fonte.fonte } : {}), stato: 'in generazione' };
      const lista = await readJSON(g(), 'asset/richieste.json', []);
      lista.push(r);
      try { await write(g(), 'asset/richieste.json', JSON.stringify(lista, null, 2) + '\n'); } catch (err) { toast(err.message, true); return; }
      fonte = null;
      return genera(r, prompt, false);
    }
    if (!chiave) await copia(prompt);
    const r = { id: Date.now().toString(36), data: oggi(), ...d, prompt, ...(fonte ? { fonte: fonte.fonte } : {}), stato: chiave ? 'in coda' : 'prompt copiato: da generare fuori e caricare' };
    const lista = await readJSON(g(), 'asset/richieste.json', []);
    lista.push(r);
    try { await write(g(), 'asset/richieste.json', JSON.stringify(lista, null, 2) + '\n'); if (chiave) toast(t('asset.salvata')); form.nome.value = ''; form.descrizione.value = ''; fonte = null; coda(); } catch (err) { toast(err.message, true); }
  });
  $('[data-prompt]', page).addEventListener('click', () => {
    const d = dati();
    askAI(g(), t('asset.prompt_ai', { dim: d.dimensione, tipo: d.tipo, nome: d.nome || t('asset.senza_nome'), desc: d.descrizione, extra: (d.stile ? t('asset.p.stile', { x: d.stile }) : '') + (d.formato ? t('asset.p.formato', { x: d.formato }) : '') + (d.riferimenti.length ? t('asset.p.rif', { x: d.riferimenti.join(', ') }) : '') }), false);
  });
  rif(); coda();
  // arrivo da "Apri nell'editor degli asset" (dettaglio di un template)
  const daAprire = sessionStorage.getItem('reiner.esempio');
  if (daAprire) { sessionStorage.removeItem('reiner.esempio'); try { compila(JSON.parse(daAprire)); } catch { /* esempio illeggibile: si ignora */ } }
}

/* ---------- Invita il team (gli inviti non partono ancora) ---------- */
const RUOLI = ['co-designer', 'illustratore', 'grafico', 'playtester', 'editore', 'sviluppatore'];
async function viewTeam(page) {
  // ruoli e stato restano salvati in italiano: qui solo le scritte
  const scritte = { 'co-designer': tr('x.app.r_codesigner'), illustratore: tr('x.app.r_illustratore'), grafico: tr('x.app.r_grafico'), playtester: tr('x.app.r_playtester'), editore: tr('x.app.r_editore'), sviluppatore: tr('x.app.r_sviluppatore'), 'invito da inviare': tr('x.app.tm_invito_da_inviare') };
  let team = await api('/api/team').catch(() => ({ membri: [] }));
  const salva = async () => { try { await api('/api/team', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(team) }); } catch (e) { toast(e.message, true); } };
  const paint = () => {
    page.innerHTML = `${head(tr('x.app.tm_invita'), tr('x.app.tm_invita_desc'))}
      <p class="notice">${icon('alert')}<span>${tr('x.app.tm_avviso')}</span></p>
      <form class="panel form-asset" data-form>
        <div class="grid-2"><label>${tr('x.app.tv_nome')}<input name="nome" placeholder="${tr('x.app.nome_cognome')}"></label><label>${tr('x.app.email')}<input name="email" type="email" required placeholder="${tr('x.app.email_ph')}"></label></div>
        <div class="grid-2"><label>${tr('x.app.ruolo')}<select name="ruolo">${RUOLI.map((r) => `<option value="${r}">${scritte[r] || r}</option>`).join('')}</select></label>
          <label>${tr('x.app.gioco')}<select name="gioco"><option value="">${tr('x.app.tutti_giochi')}</option>${S.giochi.map((g) => `<option value="${esc(g.slug)}">${esc(nomeGioco(g))}</option>`).join('')}</select></label></div>
        <label>${tr('x.app.messaggio')}<textarea name="messaggio" rows="2" placeholder="${tr('x.app.facoltativo')}"></textarea></label>
        <div class="row"><button class="btn ink">${icon('plus')}${tr('x.app.tm_aggiungi')}</button></div>
      </form>
      <h2 style="margin-top:28px">${tr('x.app.team')} <span class="muted mono">${team.membri.length}</span></h2>
      ${team.membri.length ? `<div class="table-wrap"><table><thead><tr><th>${tr('x.app.tv_nome')}</th><th>${tr('x.app.email')}</th><th>${tr('x.app.ruolo')}</th><th>${tr('x.app.gioco')}</th><th>${tr('x.app.f_stato')}</th><th></th></tr></thead><tbody>${team.membri.map((m, i) => `<tr><td>${esc(m.nome || '')}</td><td>${esc(m.email)}</td><td>${esc(scritte[m.ruolo] || m.ruolo)}</td><td>${esc(m.gioco ? (S.giochi.find((g) => g.slug === m.gioco)?.nome || m.gioco) : tr('x.app.tm_tutti'))}</td><td>${esc(scritte[m.stato] || m.stato)}</td><td><button class="btn ghost small" data-togli="${i}">${icon('x')}${tr('x.app.togli')}</button></td></tr>`).join('')}</tbody></table></div>` : `<p class="hint">${tr('x.app.tm_nessuno')}</p>`}`;
    const form = $('[data-form]', page);
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      team.membri.push({ nome: form.nome.value.trim(), email: form.email.value.trim(), ruolo: form.ruolo.value, gioco: form.gioco.value, messaggio: form.messaggio.value.trim(), stato: 'invito da inviare', data: oggi() });
      await salva(); toast(tr('x.app.tm_aggiunto')); paint();
    });
    $$('[data-togli]', page).forEach((b) => b.addEventListener('click', async () => {
      if (!confirm(tr('x.app.tm_togliere', { email: team.membri[b.dataset.togli].email }))) return;
      team.membri.splice(Number(b.dataset.togli), 1); await salva(); paint();
    }));
  };
  paint();
}

/* ---------- router ---------- */
/* ---------- M18 · richiesta 25: importa un regolamento ---------- */
const _durate = {};
const breveDurata = (g) => _durate[g.slug] || '';
const PASSI = [['leggo', t('x.app.pa_leggo')], ['capisco', t('x.app.pa_capisco')], ['scelgo', t('x.app.pa_scelgo')], ['scrivo', t('x.app.pa_scrivo')], ['provo', t('x.app.pa_provo')]];
const CHIP_R9 = [['gioco', t('x.app.ch_gioco')], ['componenti', t('x.app.ch_componenti')], ['preparazione', t('x.app.ch_preparazione')], ['turno', t('x.app.ch_turno')], ['azioni', t('x.app.ch_azioni')], ['fine', t('x.app.ch_fine')], ['punteggio', t('x.app.ch_punteggio')], ['eccezioni', t('x.app.ch_eccezioni')], ['carte', t('x.app.ch_carte')]];
const SEGNO = { dafare: ['○', t('x.app.sg_dafare')], corso: ['●', t('x.app.sg_corso')], fatto: ['✓', t('x.app.sg_fatto')], avviso: ['⚠', t('x.app.sg_avviso')] };
const mmss = (n) => `${Math.floor((n || 0) / 60)}:${String((n || 0) % 60).padStart(2, '0')}`;
const decimale = (x, c) => x.toLocaleString(locale(), { minimumFractionDigits: c, maximumFractionDigits: c, useGrouping: false });
const kTok = (n) => (n >= 1e6 ? `${decimale(n / 1e6, 2)} M` : n >= 1000 ? `${decimale(n / 1000, 1)} k` : String(n || 0));

/** Carica un file di regolamento (o un link Google Doc) in fonti/ e avvia l'import; poi apre la scheda Import. */
async function avviaImportDa(slug, { file, gdoc }) {
  try {
    let rel;
    if (gdoc) rel = (await api(`/api/importa/gdoc?g=${enc(slug)}&url=${enc(gdoc)}`, { method: 'POST' })).file;
    else rel = `fonti/${(await upload(slug, 'fonti', file)).name}`;
    await api(`/api/importa?g=${enc(slug)}&file=${enc(rel)}`, { method: 'POST' });
    const h = `#/g/${enc(slug)}/import`;
    if (location.hash === h) dispatchEvent(new HashChangeEvent('hashchange'));   // dalla Home si carica già nella scheda Import: si ridisegna
    else location.hash = h;
  } catch (e) { toast(e.message, true); }
}

/** La card "Hai già un regolamento?" (prima card della chat di un gioco nuovo). */
const cardImportHTML = () => `<section class="card-import" data-card-import>
  <h2>${icon('upload')}${t('x.app.ci_titolo')}</h2>
  <p>${t('x.app.ci_testo')}</p>
  <label class="drop-import" data-drop-import>${t('x.app.ci_trascina')} <span>·</span> <span class="btn small">${t('x.app.ci_scegli')}</span><input type="file" hidden accept=".pdf,.docx,.odt,.txt,.md"></label>
  <div class="row"><button class="btn ghost small" data-gdoc>${t('x.app.ci_gdoc')}</button><span class="spacer"></span><button class="btn ghost small" data-racconto>${t('x.app.ci_racconto')}</button></div>
</section>`;

function collegaCardImport(box, slug, chiudi) {
  const c = $('[data-card-import]', box);
  if (!c) return;
  const drop = $('[data-drop-import]', c), inp = $('input', drop);
  inp.addEventListener('change', () => inp.files[0] && avviaImportDa(slug, { file: inp.files[0] }));
  drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('sopra'); });
  drop.addEventListener('dragleave', () => drop.classList.remove('sopra'));
  drop.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('sopra'); const f = e.dataTransfer.files[0]; if (f) avviaImportDa(slug, { file: f }); });
  $('[data-gdoc]', c).addEventListener('click', () => { const u = prompt(t('x.app.ci_prompt')); if (u) avviaImportDa(slug, { gdoc: u.trim() }); });
  $('[data-racconto]', c).addEventListener('click', () => { scriviLocale(`reiner.import.no.${slug}`, '1'); c.remove(); chiudi?.(); });
}

/** La scheda Import: i 5 passi, le domande, il rapporto. Si rilegge lo stato finché l'import lavora. */
async function viewImport(page, g) {
  let timer = 0, aperto = '', domandaI = 0;
  const paint = async () => {
    if (!page.isConnected) return;
    const { stato: st, in_corso, completa_in_corso } = await api(`/api/importa?g=${enc(g.slug)}`).catch(() => ({ stato: null }));
    if (!st) {
      page.innerHTML = `${head(tr('x.app.im_titolo'), tr('x.app.im_sotto'))}${cardImportHTML()}`;
      collegaCardImport(page, g.slug, () => { location.hash = `#/g/${enc(g.slug)}/chat`; });
      return;
    }
    const ex = st.estrazione || null;
    if (!(g.slug in _durate)) _durate[g.slug] = (await readJSON(g.slug, 'regole-brevi.json', {})).durata || '';
    const domande = (ex?.domande || []).filter((d) => !d.risposta);
    const finito = Boolean(st.fine);
    const chipTrovati = new Set(st.lettura?.chip || []);
    page.innerHTML = `<header class="imp-testa"><h1>${esc(nomeGioco(g))}</h1>
        <p>${tr('x.app.im_importato', { file: `<b>${esc(st.file.split('/').pop())}</b>` })}${st.lettura ? ` <span class="mono">(${st.lettura.pagine === 1 ? tr('x.app.im_pagina', { n: 1 }) : tr('x.app.im_pagine', { n: st.lettura.pagine })})</span>` : ''}</p>
        <p class="hint">${tr('x.app.im_resta')}</p></header>
      <div class="imp-cols"><div class="imp-sx">
      ${finito && domande.length ? `<div class="imp-sospeso"><p>${domande.length === 1 ? tr('x.app.im_sospesa', { n: '<b class="mono">1</b>' }) : tr('x.app.im_sospese', { n: `<b class="mono">${domande.length}</b>` })}</p><div data-domanda-box></div></div>` : ''}
      ${completa_in_corso || st.completa ? `<p class="${st.completa === 'errori' && !completa_in_corso ? 'tdg-avviso' : 'hint'}" role="status">${tr(`imp.completa_${completa_in_corso ? 'corso' : st.completa}`)}</p>` : ''}
      ${finito && st.riassunto ? riassuntoRegole(g, st.riassunto) : ''}
      ${st.fine === 'pronto' || st.fine === 'errori' ? rapportoImport(g, st, ex, await catalogoComp()) : ''}
      <details class="imp-passi" ${st.fine === 'pronto' || st.fine === 'errori' ? '' : 'open'}><summary>${finito ? tr('x.app.im_passi') : tr('x.app.im_facendo')}</summary><ol>${PASSI.map(([id, nome]) => {
        const p = st.passi[id];
        return `<li class="imp-passo ${p.stato}" data-passo="${id}"><button type="button" aria-expanded="${aperto === id}"><span class="imp-segno" aria-hidden="true">${SEGNO[p.stato][0]}</span><b>${nome}</b><span class="imp-stato">${SEGNO[p.stato][1]}</span><span class="mono imp-tempo">${p.secondi ? mmss(p.secondi) : ''}</span></button>
          <p class="imp-dett">${esc(p.dettaglio || '')}${id === 'leggo' && p.stato === 'fatto' ? '' : ''}</p>
          ${id === 'capisco' && st.lettura ? `<p class="imp-chip">${CHIP_R9.map(([c, n]) => `<span class="chip-r9${chipTrovati.has(c) || (c === 'gioco') ? '' : ' manca'}">${n}</span>`).join('')}</p>` : ''}
          ${aperto === id && p.righe.length ? `<ul class="imp-righe">${p.righe.map((r) => `<li class="mono">${esc(r)}</li>`).join('')}</ul>` : ''}</li>`;
      }).join('')}</ol></details>
      ${st.fine === 'scansione' ? `<p class="tdg-avviso">${tr('x.app.im_scansione')}</p>` : ''}
      ${st.errore ? `<p class="tdg-avviso">${tr('x.app.im_errore', { errore: esc(st.errore) })}</p>` : ''}
      <footer class="imp-piede">${domande.length && !finito ? `<button class="btn small imp-domande" data-domande>${domande.length === 1 ? tr('x.app.im_domanda_te', { n: '<span class="mono">1</span>' }) : tr('x.app.im_domande_te', { n: `<span class="mono">${domande.length}</span>` })}</button>` : ''}
        <span class="spacer"></span><span class="mono hint">${st.token.crediti != null ? `−${numCr(st.token.crediti)} ${lingua() === 'de' ? t('top.crediti') : t('top.crediti').toLowerCase()}` : tr('x.app.im_token', { n: kTok(st.token.letti + st.token.scritti) })} · ${mmss(st.secondi)}${st.token.usd ? ` · ≈ ${usd(st.token.usd)}` : ''}</span>
        ${in_corso ? `<button class="btn ghost small" data-annulla-import>${tr('x.app.annulla')}</button>` : ''}</footer>
      ${finito ? '' : '<div data-domanda-box></div>'}
      </div><aside class="imp-dx tuo-gioco" aria-label="${tr('x.app.il_tuo_gioco')}"></aside></div>`;
    pannelloGioco($('.imp-dx', page), g, (t) => askAI(g.slug, t));
    $$('[data-passo] > button', page).forEach((b) => b.addEventListener('click', () => { const id = b.parentElement.dataset.passo; aperto = aperto === id ? '' : id; paint(); }));
    $('[data-annulla-import]', page)?.addEventListener('click', async () => { await api(`/api/importa?g=${enc(g.slug)}`, { method: 'DELETE' }).catch(() => {}); toast(tr('x.app.im_fermo')); });
    $('[data-domande]', page)?.addEventListener('click', () => mostraDomanda(domande));
    if (finito && domande.length) mostraDomanda(domande);
    collegaRapporto(page, g, ex);
    clearTimeout(timer);
    if (in_corso) timer = setTimeout(paint, 1500);
    else if (completa_in_corso) timer = setTimeout(attendiCompleta, 3000);
  };
  // la pagina si ridisegna solo quando la verifica completa finisce: intanto il designer può rispondere alle domande
  const attendiCompleta = async () => {
    if (!page.isConnected) return;
    const s = await api(`/api/importa?g=${enc(g.slug)}`).catch(() => null);
    if (!s || s.completa_in_corso) { timer = setTimeout(attendiCompleta, 3000); return; }
    if (s.stato?.completa && s.stato.completa !== 'bene') toast(tr(`imp.completa_${s.stato.completa}`), s.stato.completa === 'errori');
    paint();
  };
  const mostraDomanda = (domande) => {
    const box = $('[data-domanda-box]', page);
    const d = domande[domandaI % domande.length];
    if (!d) { box.innerHTML = ''; return; }
    box.innerHTML = `<section class="card-domanda"><p class="nav-label">${tr('x.app.im_domanda_n', { n: (domandaI % domande.length) + 1, tot: domande.length })}</p>
      ${d.citazione ? `<blockquote>«${esc(d.citazione)}»${d.fonte ? ` <span class="hint">(${esc(d.fonte)})</span>` : ''}</blockquote>` : ''}
      <p class="domanda">${esc(d.domanda)}</p>
      <div class="choices">${(d.opzioni || []).map((o, i) => `<button type="button" class="scelta" aria-pressed="false" data-opz="${i}">${esc(o)}${i === (d.predefinita ?? 0) ? ` <span class="hint">${tr('x.app.im_predefinita')}</span>` : ''}</button>`).join('')}</div>
      ${d.strategia ? `<p class="hint">${tr('x.app.im_strategia_hint')}</p><textarea data-libera rows="4" placeholder="${tr('x.app.im_strategia_ph')}" aria-label="${tr('x.app.im_strategia_aria')}"></textarea>` : `<input data-libera placeholder="${tr('x.app.im_scrivi_tu')}" aria-label="${tr('x.app.im_libera')}">`}
      <div class="row"><button class="btn ghost small" data-salta>${tr('x.app.im_salta_tutte')}</button><span class="spacer"></span><button class="btn ghost small" data-decidi>${d.strategia ? tr('x.app.salta') : tr('x.app.im_decidi')}</button><button class="btn ink small" data-rispondi>${tr('x.app.im_rispondi')}</button></div></section>`;
    let scelta = null;
    $$('[data-opz]', box).forEach((b) => b.addEventListener('click', () => { scelta = d.opzioni[+b.dataset.opz]; $$('[data-opz]', box).forEach((x) => x.setAttribute('aria-pressed', String(x === b))); }));
    const manda = async (decidi, testo) => {
      try {
        const r = await api(`/api/importa/risposta?g=${enc(g.slug)}&id=${enc(d.id)}&decidi=${decidi ? 1 : 0}&risposta=${enc(testo || '')}`, { method: 'POST' });
        if (r.strategia) toast(tr('x.app.im_imparano'));
        else if (r.aggiorno) toast(tr('x.app.im_aggiorno'));
        domandaI = 0;
        paint();
      } catch (e) { toast(e.message, true); }
    };
    $('[data-decidi]', box).addEventListener('click', () => manda(true));
    $('[data-rispondi]', box).addEventListener('click', () => { const t = $('[data-libera]', box).value.trim() || scelta; if (t) manda(false, t); else toast(tr('x.app.im_scegli_risposta')); });
    $('[data-salta]', box).addEventListener('click', async () => { for (const x of domande) await api(`/api/importa/risposta?g=${enc(g.slug)}&id=${enc(x.id)}&decidi=1`, { method: 'POST' }).catch(() => {}); paint(); });
  };
  await paint();
}

/** Il rapporto finale: ho capito, ho approssimato con il catalogo, manca. */
const FAMIGLIA_CAT = { carte: 'stile', mazzi: 'mazzo', temi: 'tema', tabelloni: 'tabellone', plance: 'plance' };
/** "carte/minimale" → la voce del catalogo con nome e miniatura; aiuti, zone e regole → "nelle regole del prototipo". */
function voceCatalogo(id, cat) {
  const [fam, x] = String(id || '').split('/');
  const v = FAMIGLIA_CAT[fam] && x ? (cat[FAMIGLIA_CAT[fam]] || []).find((e) => e.id === x) : null;
  if (v) return `<span class="rap-voce" title="${esc(id)}"><img src="${mini(v.img)}" alt="" data-err="togli">${esc(v.nome)}</span>`;
  return `<span class="rap-voce" title="${esc(id)}">${tr('x.app.im_nelle_regole')}</span>`;
}

/** M81.4: le regole capite, dai dati del gioco: il designer le confronta con le sue prima di giocare. */
function riassuntoRegole(g, r) {
  return `<section class="imp-rapporto" aria-labelledby="rr-h"><h2 id="rr-h">${t('imp.capite')}</h2><p class="tdg-avviso">${t('imp.capite_nota')}</p>
    ${(r[lingua()] || (lingua() === 'it' ? r.it : r.en) || r.it).map((x) => `<div class="rap-blocco"><h3>${esc(x.titolo)}</h3><ul>${x.righe.map((y) => `<li>${esc(y)}</li>`).join('')}</ul></div>`).join('')}
    <div class="row"><a class="btn" href="#/digital/${enc(g.slug)}">${t('imp.capite_correggi')}</a></div></section>`;
}

function rapportoImport(g, st, ex, cat = {}) {
  if (!ex) return `<p class="tdg-avviso">${tr('x.app.im_rapporto_manca')}</p>`;
  const regole = ['preparazione', 'turno', 'azioni', 'fine', 'punteggio', 'eccezioni'].flatMap((k) => (Array.isArray(ex[k]) ? ex[k] : []));
  const c = ex.conteggio || { capite: regole.filter((r) => r.stato === 'capita').length, approssimate: regole.filter((r) => r.stato === 'approssimata').length, totale: regole.length };
  const appr = ex.motore?.approssimazioni || [];
  const generate = ex.carte?.origine && /generat/i.test(ex.carte.origine);
  const mancano = regole.filter((r) => r.stato === 'manca');
  const gi = ex.gioco || {};
  const risposte = (ex.domande || []).filter((d) => d.risposta);
  return `<section class="imp-rapporto"><h2>${tr('x.app.im_ecco', { nome: esc(gi.nome || nomeGioco(g)) })}</h2>
    <div class="rap-blocco"><h3><span aria-hidden="true">✓</span> ${tr('x.app.im_capito')} <span class="mono">${tr('x.app.im_n_regole', { n: (c.capite || 0) + (c.approssimate || 0), tot: c.totale || regole.length })}</span></h3>
      <p class="hint">${esc([gi.giocatori && tr('x.app.br_giocatori', { n: gi.giocatori }), gi.durata || breveDurata(g), gi.eta && tr('x.app.im_dai', { eta: gi.eta })].filter(Boolean).join(' · '))}</p>
      <p>${tr('x.app.im_componenti', { lista: esc((ex.componenti || []).filter((x) => !/regolament|rulebook|rules/i.test(`${x.nome} ${x.tipo || ''}`)).map((x) => `${x.quantita ? `${x.quantita} ` : ''}${x.nome}`).join(', ')) })}</p></div>
    <div class="rap-blocco" id="rap-differenze"><h3><span aria-hidden="true">≈</span> ${tr('x.app.im_approssimato')}</h3><ul>
      ${appr.map((a) => `<li>${esc(a.originale)} → ${voceCatalogo(a.id, cat)} <span class="hint">${esc(a.perche || '')}</span> <button class="btn ghost small" data-cambia-appr="${esc(a.originale)}">${tr('x.app.cambia')}</button></li>`).join('')}
      ${generate ? `<li>${tr('x.app.im_generate', { n: ex.carte.righe || '' })} <button class="btn ghost small" data-carica-carte>${tr('x.app.im_carica_vere')}</button></li>` : ''}
      ${risposte.map((d) => `<li>${esc(d.id)}: ${d.decisa_da === 'co-designer' ? tr('x.app.im_lasciato') : tr('x.app.im_risposto')} → «${esc(d.risposta)}» <button class="btn ghost small" data-riapri="${esc(d.id)}">${tr('x.app.cambia')}</button></li>`).join('')}
      ${appr.length || generate || risposte.length ? '' : `<li class="hint">${tr('x.app.im_niente')}</li>`}</ul></div>
    <div class="rap-blocco"><h3><span aria-hidden="true">✗</span> ${tr('x.app.im_manca')}</h3><ul>
      ${mancano.length ? mancano.map((r) => `<li>${esc(r.testo)}${r.fonte ? ` <span class="hint">(${esc(r.fonte)})</span>` : ''}</li>`).join('') : `<li>${tr('x.app.im_completo')}</li>`}</ul></div>
    ${st.fine === 'errori' ? `<p class="tdg-avviso">${tr('x.app.im_errori_prova')}</p>` : ''}
    <div class="row"><button class="btn ink" data-gioca-import ${st.fine === 'errori' ? `title="${tr('x.app.im_potrebbe')}"` : ''}>${icon('play')}${tr('x.app.im_gioca')}</button>
      <a class="btn ghost" href="#/g/${enc(g.slug)}/regolamento">${tr('x.app.im_rivedi')}</a><a class="btn ghost" href="#/digital/${enc(g.slug)}">${tr('imp.capite_correggi')}</a></div></section>`;
}

function collegaRapporto(page, g, ex) {
  $('[data-gioca-import]', page)?.addEventListener('click', async () => {
    try { await api(`/api/digital/apri?interfaccia=${interfacciaStudio()}&g=${enc(g.slug)}&modo=ai`, { method: 'POST' }); toast(tr('x.app.im_partita_godot')); } catch (e) { toast(e.message, true); }
  });
  $$('[data-cambia-appr]', page).forEach((b) => b.addEventListener('click', () => askAI(g.slug, t('x.app.im_msg_appr', { nome: b.dataset.cambiaAppr }), false)));
  $('[data-carica-carte]', page)?.addEventListener('click', () => { location.hash = `#/g/${enc(g.slug)}/fonti`; toast(t('x.app.im_toast_fonti')); });
  $$('[data-riapri]', page).forEach((b) => b.addEventListener('click', () => askAI(g.slug, t('x.app.im_msg_riapri', { id: b.dataset.riapri }), false)));
}

/* ---------- M44.1 Strategia: le fonti da cui le AI imparano a giocare (come NotebookLM) ---------- */
const quandoRel = (iso) => {
  const g = Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(iso).setHours(0, 0, 0, 0)) / 86400000);
  return g <= 0 ? tr('x.app.oggi') : g === 1 ? tr('x.app.ieri') : g < 7 ? tr('x.app.giorni_fa', { n: g }) : new Date(iso).toLocaleDateString(locale(), { day: 'numeric', month: 'short' });
};
/** M44.1 la Strategia della pagina del gioco: le fonti (pannelloFonti, lo stesso componente di AI Playtest). */
async function viewStrategia(page, g) {
  page.innerHTML = `${head(t('x.app.sez_strategia'), t('x.app.str_desc'), `<a class="btn ghost" href="#/ai-playtest/${enc(g.slug)}/trucchi">${t('ia.apri_in')}</a>`)}<div data-fonti></div>`;
  await pannelloFonti($('[data-fonti]', page), g);
}
/** Le fonti di strategia di un gioco, a due colonne (M44.1). Restituisce quante sono. */
async function pannelloFonti(page, g, aperta) {
  const { fonti } = await api(`/api/strategia?g=${enc(g.slug)}`);
  const id = aperta && fonti.some((f) => f.id === aperta) ? aperta : fonti[0]?.id;
  const f = id ? await api(`/api/strategia/fonte?g=${enc(g.slug)}&id=${enc(id)}`) : null;
  const stato = (x) => x.usata ? `<span class="str-pill ok">${tr('x.app.str_usata')}</span>` : `<span class="str-pill attesa">${tr('x.app.str_attesa')}</span>`;
  const tipoIcona = (t) => icon(t === 'testo' ? 'note' : 'testo');
  page.innerHTML = `<div class="str-cols">
      <aside class="str-lista">
        <button class="btn${page.dataset.contorno ? '' : ' ink'}" data-aggiungi>${icon('plus')}${tr('x.app.str_aggiungi')}</button>
        ${fonti.length ? `<ul>${fonti.map((x) => `<li class="${x.id === id ? 'on' : ''}"><button class="str-riga" data-apri="${esc(x.id)}">${tipoIcona(x.tipo)}<span><b>${esc(x.titolo)}</b><small>${tr('x.app.str_parole', { n: x.parole.toLocaleString(locale()) })} · ${quandoRel(x.aggiunta)}</small></span>${stato(x)}</button>
          <details class="str-menu"><summary class="btn ghost icon" aria-label="${tr('x.app.altre_azioni')}">⋯</summary><div><button class="btn ghost small pericolo-testo" data-elimina="${esc(x.id)}">${tr('x.app.elimina')}</button></div></details></li>`).join('')}</ul>`
          : `<p class="hint str-vuoto">${tr('x.app.str_vuoto')}</p>`}
      </aside>
      <article class="str-fonte">${f ? `<div class="str-fonte-testa"><div><h2>${esc(f.titolo)}</h2><small class="muted">${tr('x.app.str_parole', { n: f.parole.toLocaleString(locale()) })} · ${quandoRel(f.aggiunta)}${f.file ? ` · <a href="${raw(g.slug, f.file)}" target="_blank">${tr('x.app.str_originale')}</a>` : ''}</small></div>
        <button class="btn ghost small pericolo-testo" data-elimina="${esc(f.id)}">${tr('x.app.elimina')}</button></div><div class="prose">${md(f.tipo === 'testo' ? f.testo.replace(/\n(?!\n)/g, '\n\n') : f.testo)}</div>` : ''}</article>
    </div>`;
  $$('[data-apri]', page).forEach((b) => b.addEventListener('click', () => pannelloFonti(page, g, b.dataset.apri)));
  $$('[data-elimina]', page).forEach((b) => b.addEventListener('click', async () => {
    const x = fonti.find((y) => y.id === b.dataset.elimina);
    if (!(await scegli(tr('x.app.eliminare_q', { nome: x.titolo }), tr('x.app.str_conferma'), [{ id: 'si', testo: tr('x.app.elimina'), pericolo: true }]))) return;
    try { await api(`/api/strategia?g=${enc(g.slug)}&id=${enc(x.id)}`, { method: 'DELETE' }); toast(tr('x.app.str_eliminata')); pannelloFonti(page, g); } catch (e) { toast(e.message, true); }
  }));
  $('[data-aggiungi]', page).addEventListener('click', () => aggiungiFonteStrategia(g, (nuova) => pannelloFonti(page, g, nuova)));
  return fonti.length;
}
/** M44.4 Insegna alle AI (chat Digital): pannello scuro 420 px; il trucco, al massimo 3 domande (ognuna si salta), poi una fonte. */
function insegnaAI(slug) {
  if ($('.insegna-pan')) return;
  const p = document.createElement('section');
  p.className = 'insegna-pan';
  p.setAttribute('role', 'dialog');
  p.setAttribute('aria-label', t('x.app.insegna'));
  p.innerHTML = `<header><h2>${t('x.app.insegna')}</h2><button class="ins-btn" data-chiudi>${t('x.app.chiudi')}</button></header><div class="ins-msg" aria-live="polite"></div>
    <textarea rows="4" placeholder="${t('x.app.ins_ph')}"></textarea><div class="ins-az"><button class="ins-btn pieno" data-invia>${t('x.app.invia')}</button></div>`;
  document.body.append(p);
  motoreInsegna(p, slug, { ta: $('textarea', p), invia: $('[data-invia]', p), msg: $('.ins-msg', p), fine: t('x.app.ins_salvato') });
  $('textarea', p).addEventListener('keydown', (e) => { if (e.key === 'Escape') p.remove(); });
  $('[data-chiudi]', p).addEventListener('click', () => p.remove());
  $('textarea', p).focus();
}
/** La conversazione di Insegna alle AI (M44.4): il trucco, al massimo 3 domande (ognuna si salta), poi una fonte.
 *  Un solo motore per il pannello della Digital e per il compositore di AI Playtest (M68.4). */
function motoreInsegna(p, slug, { ta, invia, msg, fine, dopo }) {
  const st = { testo: '', storia: [], attesa: false };
  const riga = (t, cl = '') => { const d = document.createElement('p'); d.className = cl; d.textContent = t; msg.append(d); return d; };
  const manda = async (salta = false) => {
    if (st.attesa) return;
    const t = ta.value.trim();
    if (!st.testo) { if (!t) return; st.testo = t; riga(t, 'mio'); }
    else if (salta) riga(tr('x.app.ins_saltata'), 'mio');
    else { if (!t) return; st.storia.at(-1).risposta = t; riga(t, 'mio'); }
    ta.value = ''; st.attesa = true; invia.disabled = true;
    const pensa = riga(tr('x.app.ins_penso'), 'pensa');
    try {
      const r = await api(`/api/strategia/insegna?g=${enc(slug)}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ testo: st.testo, storia: st.storia }) });
      pensa.remove();
      if (r.domanda) {
        st.storia.push({ domanda: r.domanda, risposta: '' });
        riga(tr('x.app.ins_domanda', { n: st.storia.length }), 'num');
        const d = riga(r.domanda, 'domanda');
        const s = document.createElement('button'); s.className = msg.closest('.ai-domande') ? 'btn ghost small' : 'ins-btn'; s.textContent = tr('x.app.salta');
        s.addEventListener('click', () => { s.disabled = true; manda(true); });
        d.append(s); ta.focus();
      } else { riga(fine, 'ok'); if (r.senza_domande) riga(tr('ia.senza_domande'), 'num'); ta.disabled = true; dopo?.(); return; }
    } catch (e) { pensa.remove(); riga(e.message, 'err'); if (!st.storia.length) st.testo = ''; }
    st.attesa = false; invia.disabled = false;
  };
  invia.addEventListener('click', () => manda());
  ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) manda(); });
}
/* ---------- M68 AI Playtest: allenare le AI di un gioco (richiesta 39 di Design). Riusa le fonti (pannelloFonti, M44.1),
   Insegna alle AI (motoreInsegna, M44.4), gli archetipi (M44.2) e l'archivio delle partite (M66.1). ---------- */

/** Gli allenamenti in corso (il pallino nella barra): si ridisegna la barra solo se cambiano. */
async function aggiornaAllenando() {
  const att = await api('/api/ia/attivi').catch(() => []);
  if (JSON.stringify(att) !== JSON.stringify(S.allenando || [])) { S.allenando = att; renderSide(); }
}
const nomeDaSlug = (s) => nomeGioco(S.giochi.find((x) => x.slug === s) || { slug: s });
const plurale = (n, uno, tanti) => `${n} ${n === 1 ? uno : tanti}`;

/** L'elenco: un progetto (a cartella) per ogni gioco con la Digital version; gli altri in fondo, attenuati. */
async function viewAIPlaytest(page) {
  const tutti = await api('/api/ai-playtest').catch(() => []);
  const pronti = tutti.filter((x) => x.pronto), altri = tutti.filter((x) => !x.pronto);
  const img = (x) => (x.anteprima ? `<img src="${mini(`${raw(x.slug, x.anteprima)}&v=${x.anteprima_v}`)}" alt="" loading="lazy">` : `<span class="dig-vuota">${icon('bot')}</span>`);
  const pill = (x) => (x.in_corso ? `<span class="stato-dig vuoto"><span class="dots"><i></i><i></i><i></i></span>${tr('ia.in_corso')}</span>`
    : x.su10 != null ? `<span class="stato-dig ok">${tr('ia.batte', { n: x.su10 })}</span>` : `<span class="stato-dig vuoto">${tr('ia.da_allenare')}</span>`);
  page.innerHTML = `${head(tr('nav.ai_playtest'), tr('ia.sottotitolo'))}
    ${pronti.length ? `<div class="dig-grid">${pronti.map((x) => `<div class="dig-card-w"><a class="dig-card ai-cartella" href="#/ai-playtest/${enc(x.slug)}">${img(x)}
      <div><h3>${esc(x.nome)}</h3><p class="ai-conte${x.partite || x.archetipi || x.trucchi ? "" : " ai-conte-vuota"}">${[[x.partite, tr('x.app.pl_partita'), tr('x.app.pl_partite')], [x.archetipi, tr('x.app.pl_archetipo'), tr('x.app.pl_archetipi')], [x.trucchi, tr('x.app.pl_trucco'), tr('x.app.pl_trucchi')]].filter(([n]) => n).map(([n, a, b]) => plurale(n, a, b)).join(' · ') || tr('ia.niente')}</p>${pill(x)}</div></a></div>`).join('')}</div>`
    : `<div class="ai-vuoto"><p>${tr('ia.vuoto')}</p><a class="btn ink" href="#/digital">${tr('ia.vai_digital')}</a></div>`}
    ${altri.length ? `<h2 class="sez-titolo">${tr('ia.senza_digital')}</h2><div class="dig-grid">${altri.map((x) => `<div class="dig-card-w"><a class="dig-card ai-attenuata" href="#/digital/${enc(x.slug)}" title="${esc(tr('ia.prima_digital'))}">${img(x)}<div><h3>${esc(x.nome)}</h3></div></a></div>`).join('')}</div>` : ''}`;
}

/** La pagina del gioco: testata, i tre livelli, quattro schede (partite, trucchi, archetipi, allena). */
async function viewAIGioco(page, g, scheda) {
  if (!['partite', 'trucchi', 'archetipi', 'allena'].includes(scheda)) scheda = 'partite';
  const [ia, { partite }] = await Promise.all([api(`/api/ia?g=${enc(g.slug)}`).catch(() => ({})), api(`/api/partite?g=${enc(g.slug)}`).catch(() => ({ partite: [] }))]);
  const nome = nomeGioco(g);
  const tacche = (n) => `<span class="ai-tacche" aria-hidden="true">${[1, 2, 3].map((i) => `<i${i <= n ? ' class="on"' : ''}></i>`).join('')}</span>`;
  const quando = ia.data ? new Date(ia.data).toLocaleDateString(locale(), { day: 'numeric', month: 'numeric' }) : '';
  const livelli = [[1, tr('x.app.liv_facile'), tr('ia.facile')], [2, tr('x.app.liv_normale'), tr('ia.normale')], [3, tr('x.app.liv_difficile'), tr('ia.difficile')]];
  const schede = [['partite', tr('ia.partite'), partite.length], ['trucchi', tr('ia.trucchi'), 0], ['archetipi', tr('ia.archetipi'), (ia.archetipi || []).length], ['allena', tr('ia.allena'), 0]];
  page.innerHTML = `${head(nome, tr('ia.gioca_insegna', { g: nome }), `<a class="btn" href="#/digital/${enc(g.slug)}">${icon('play')}${tr('ia.apri_digital')}</a><button class="btn ink" data-registra>${tr('ia.registra')}</button>`)}
    <div class="ai-livelli">${livelli.map(([n, l, spiega]) => `<div class="ai-livello">${tacche(n)}<div><b>${l}</b><p>${spiega}</p>${n === 3 ? (ia.su10 != null
      ? `<small class="ai-ok">${tr('ia.allenato', { d: quando, n: ia.su10 })}</small>` : `<small class="muted">${tr('ia.non_allenato')}</small>`) : ''}</div></div>`).join('')}</div>
    <p class="ai-nota">${tr('ia.personalizzato')}</p>
    <div class="tabs-pill ai-schede" role="tablist">${schede.map(([id, l, n]) => `<a role="tab" href="#/ai-playtest/${enc(g.slug)}/${id}" aria-selected="${id === scheda}"${id === scheda ? '' : ' tabindex="-1"'}>${l}${n ? ` <span class="count">${n}</span>` : ''}</a>`).join('')}</div>
    <div class="ai-scheda" data-scheda></div>`;
  const tabs = $$('[role="tab"]', page);
  tabs.forEach((x, i) => x.addEventListener('keydown', (e) => {
    const k = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (k) { e.preventDefault(); const y = tabs[(i + k + tabs.length) % tabs.length]; y.focus(); location.hash = y.getAttribute('href'); }
  }));
  $('[data-registra]', page).addEventListener('click', () => dialogRegistra(g, ia));
  const box = $('[data-scheda]', page);
  if (scheda === 'partite') schedaPartite(box, g, partite);
  else if (scheda === 'trucchi') schedaTrucchi(box, g);
  else if (scheda === 'archetipi') schedaArchetipi(box, g, ia);
  else schedaAllena(box, g, ia, partite.length);
}

/** Registra una partita: quanti giocatori e il livello delle AI; con Personalizzato un archetipo per posto. Apre la Digital
 *  (Godot) contro le AI: a fine partita l'archivio la salva e l'analisi parte da sola. */
function dialogRegistra(g, ia) {
  const d = document.createElement('dialog');
  d.className = 'scelta-dialog ai-registra';
  const arch = ia.archetipi || [];
  const livelli = ['facile', 'normale', 'difficile', ...(arch.length ? ['personalizzato'] : [])];
  let liv = 'normale', n = 2;
  const disegna = () => {
    d.innerHTML = `<h2>${tr('ia.registra')}</h2><p class="muted">${tr('ia.registra_nota')}</p>
      <label class="campo">${tr('ia.giocatori')}<div class="seg">${[2, 3, 4].map((k) => `<button type="button" data-n="${k}" aria-pressed="${k === n}">${k}</button>`).join('')}</div></label>
      <div class="ai-posti"><div class="ai-posto"><b>${tr('ia.tu')}</b></div>${Array.from({ length: n - 1 }, (_, i) => `<div class="ai-posto"><b>${tr('x.app.ai_n', { n: i + 1 })}</b>${liv === 'personalizzato'
        ? `<select data-arch="${i}"><option value="">${tr('x.app.equilibrato')}</option>${arch.map((a) => `<option value="${esc(a.id)}">${esc(a.nome)}</option>`).join('')}</select>` : ''}</div>`).join('')}</div>
      <label class="campo">${tr('ia.livello_ai')}<div class="seg">${livelli.map((l) => `<button type="button" data-liv="${l}" aria-pressed="${l === liv}">${{ facile: tr('x.app.liv_facile'), normale: tr('x.app.liv_normale'), difficile: tr('x.app.liv_difficile'), personalizzato: tr('x.app.liv_personalizzato') }[l]}</button>`).join('')}</div></label>
      <div class="row scelta-azioni"><button class="btn ghost" data-chiudi>${tr('ia.annulla')}</button><button class="btn ink" data-inizia>${tr('ia.inizia')}</button></div>`;
    $$('[data-n]', d).forEach((b) => b.addEventListener('click', () => { n = Number(b.dataset.n); disegna(); }));
    $$('[data-liv]', d).forEach((b) => b.addEventListener('click', () => { liv = b.dataset.liv; disegna(); }));
    $('[data-chiudi]', d).addEventListener('click', () => { d.close(); d.remove(); });
    $('[data-inizia]', d).addEventListener('click', async () => {
      const scelte = { giocatori: n, livello: liv, ...(liv === 'personalizzato' ? { strategie: $$('[data-arch]', d).map((s) => s.value) } : {}) };
      try {
        await api(`/api/digital/apri?interfaccia=${interfacciaStudio()}&g=${enc(g.slug)}&modo=ai&registra=1&scelte=${enc(JSON.stringify(scelte))}`, { method: 'POST' });
        toast(tr('ia.registra_ok')); d.close(); d.remove();
      } catch (e) { toast(e.message, true); }
    });
  };
  disegna();
  document.body.append(d);
  d.addEventListener('cancel', () => d.remove());
  d.showModal();
}

/** Scheda Partite: l'archivio (M66.1) a sinistra, il rapporto della partita aperta a destra (M68.3). */
async function schedaPartite(box, g, partite, aperta) {
  if (!partite.length) {
    box.innerHTML = `<div class="ai-vuoto">${icon('dice')}<p>${tr('ia.partite_vuoto')}</p><button class="btn ink" data-registra2>${tr('ia.registra')}</button></div>`;
    $('[data-registra2]', box).addEventListener('click', () => $('[data-registra]')?.click());
    return;
  }
  const f = aperta && partite.some((p) => p.file === aperta) ? aperta : partite[0].file;
  const chi = (p) => {
    const ai = p.posti.filter((x) => x.tipo === 'ai'), liv = ai.map((x) => ({ facile: tr('x.app.liv_facile'), normale: tr('x.app.liv_normale'), difficile: tr('x.app.liv_difficile'), personalizzato: tr('x.app.liv_personalizzato') }[x.livello] || String(x.livello || '').replace(/^./, (c) => c.toUpperCase()))).join(', ');
    return p.posti.some((x) => x.tipo === 'umano') ? tr('x.app.tu_contro', { n: ai.length, liv }) : tr('x.app.solo_ai', { n: ai.length, liv });
  };
  const esito = (p) => {
    const tu = p.posti.findIndex((x) => x.tipo === 'umano'), altri = p.punti.filter((_, i) => i !== tu);
    if (p.vince < 0) return tr('x.app.pareggio');
    if (p.vince === tu) return tr('x.app.hai_vinto', { a: p.punti[tu], b: Math.max(...altri) });
    return tr('x.app.vince_nome', { nome: esc(p.posti[p.vince]?.nome || tr('x.app.ai_n', { n: p.vince })) });
  };
  const analisi = (p) => (p.analisi === 'pronto' ? `<span class="stato-dig ok">${tr('ia.rapporto_pronto')}</span>`
    : p.analisi === 'errore' ? `<span class="stato-dig err">${tr('ia.analisi_ko')}</span>` : `<span class="stato-dig vuoto"><span class="dots"><i></i><i></i><i></i></span>${tr('ia.analisi')}</span>`);
  box.innerHTML = `<div class="str-cols ai-partite"><aside class="str-lista"><ul>${partite.map((p) => `<li class="${p.file === f ? 'on' : ''}"><button class="str-riga ai-riga" data-f="${esc(p.file)}">
      <span><span class="ai-riga1"><span>${esc(new Date(p.ora).toLocaleString(locale(), { dateStyle: 'short', timeStyle: 'short' }))}</span><b>${esito(p)}</b></span><span class="ai-riga2"><small>${esc(chi(p))} · ${tr('x.app.n_mosse', { n: p.mosse })}</small>${analisi(p)}</span></span></button>
      <details class="str-menu"><summary class="btn ghost icon" aria-label="${tr('x.app.altre_azioni')}">⋯</summary><div><button class="btn ghost small pericolo-testo" data-elimina="${esc(p.file)}">${tr('x.app.elimina')}</button></div></details></li>`).join('')}</ul></aside>
    <article class="ai-rapporto" data-rapporto aria-live="polite"></article></div>`;
  $$('[data-f]', box).forEach((b) => b.addEventListener('click', () => schedaPartite(box, g, partite, b.dataset.f)));
  $$('[data-elimina]', box).forEach((b) => b.addEventListener('click', async () => {
    if (!(await scegli(tr('x.app.el_partita'), tr('x.app.el_partita_testo'), [{ id: 'si', testo: tr('x.app.elimina'), pericolo: true }]))) return;
    try { await api(`/api/partite/elimina?g=${enc(g.slug)}&f=${enc(b.dataset.elimina)}`, { method: 'POST' }); schedaPartite(box, g, partite.filter((p) => p.file !== b.dataset.elimina)); } catch (e) { toast(e.message, true); }
  }));
  rapportoPartita($('[data-rapporto]', box), g, partite.find((p) => p.file === f));
  // le analisi in corso: si ricontrolla finché la scheda è aperta
  if (partite.some((p) => p.analisi === 'in_corso')) setTimeout(async () => {
    if (!box.isConnected) return;
    const nuove = (await api(`/api/partite?g=${enc(g.slug)}`).catch(() => null))?.partite;
    if (nuove && box.isConnected) schedaPartite(box, g, nuove, f);
  }, 5000);
}

/** Il rapporto in tre blocchi; ogni voce con «Turno N» e un bottone a un clic che la manda nelle fonti delle AI. */
async function rapportoPartita(el, g, p) {
  const { stato, rapporto } = await api(`/api/partite/rapporto?g=${enc(g.slug)}&f=${enc(p.file)}`).catch(() => ({ stato: 'errore', rapporto: null }));
  if (stato === 'in_corso' || stato === 'da_fare') { el.innerHTML = `<p class="muted"><span class="dots"><i></i><i></i><i></i></span> ${tr('ia.analisi_attesa')}</p>`; return; }
  if (!rapporto || rapporto.errore) {
    el.innerHTML = `<p class="ai-ko">${tr('ia.analisi_ko')}${rapporto?.errore ? `: ${esc(rapporto.errore)}` : ''}</p><button class="btn small" data-riprova>${tr('ia.riprova')}</button>`;
    $('[data-riprova]', el).addEventListener('click', async () => { await api(`/api/partite/analizza?g=${enc(g.slug)}&f=${enc(p.file)}`, { method: 'POST' }).catch(() => {}); el.innerHTML = `<p class="muted">${tr('ia.analisi_attesa')}</p>`; });
    return;
  }
  const blocchi = [['errori', tr('ia.sbagliato'), 'err', tr('ia.insegnalo'), tr('ia.nessun_errore')], ['meglio', tr('ia.meglio'), 'acc', tr('ia.insegnalo'), tr('ia.niente_meglio')],
    ['strategie', tr('ia.funzionato'), 'ok', tr('ia.crea_archetipo'), tr('ia.nessuna_strategia')]];
  const voce = (x, k, i, bott) => `<li><span class="ai-turno">${x.turni ? tr('ia.turni', { n: x.turni.join(', ') }) : tr('ia.turno', { n: x.turno })}</span><span class="ai-frase">${k === 'strategie' ? `<b>${esc(x.chi)}</b>: ` : ''}${esc(x.testo)}</span>
    <button class="btn small ghost" data-manda="${k}:${i}">${bott}</button></li>`;
  // voci uguali a meno dei numeri (stessa mossa, stesso tipo) diventano una: «Ha perso punti con … (turni 24, 25)»
  const voci = {};
  for (const [k] of blocchi) {
    const gruppi = new Map();
    for (const x of [...(rapporto[k] || [])].sort((a, b) => (a.turno ?? 0) - (b.turno ?? 0))) {
      const c = `${k === "strategie" ? x.chi : ""}|${String(x.testo).replace(/[\d+.,-]+/g, '')}`;
      gruppi.has(c) ? gruppi.get(c).push(x) : gruppi.set(c, [x]);
    }
    voci[k] = [...gruppi.values()].map((v) => (v.length === 1 ? v[0] : { ...v[0], turni: v.map((x) => x.turno), testo: `${String(v[0].testo).replace(/ \d+ punti/, ' punti')}` }));
  }
  el.innerHTML = blocchi.map(([k, titolo, cl, bott, vuoto]) => {
    const v = voci[k];
    return `<section class="ai-blocco ${cl}"><h3>${titolo}</h3>${v.length ? `<ul>${v.map((x, i) => voce(x, k, i, bott)).join('')}</ul>${v.length > 5 ? `<button class="btn small ghost" data-tutte>${tr('ia.mostra_tutte', { n: v.length })}</button>` : ''}` : `<p class="muted">${vuoto}</p>`}</section>`;
  }).join('');
  $$('.ai-blocco', el).forEach((s) => $$('li', s).forEach((li, i) => { if (i >= 5) li.hidden = true; }));
  bloccoTavolo(el, g);
  $$('[data-tutte]', el).forEach((b) => b.addEventListener('click', () => { $$('li', b.closest('section')).forEach((li) => { li.hidden = false; }); b.remove(); }));
  $$('[data-manda]', el).forEach((b) => b.addEventListener('click', async () => {
    const [k, i] = b.dataset.manda.split(':'), x = voci[k][Number(i)];
    const quando = new Date(p.ora).toLocaleDateString(locale());
    const dati = { data: quando, chi: x.chi, testo: x.testo, turni: x.turni ? x.turni.join(', ') : x.turno };
    const testo = k === 'strategie' ? tr('x.app.src_strategia', dati) : k === 'errori' ? tr('x.app.src_errore', dati) : tr('x.app.src_meglio', dati);
    try {
      await api(`/api/strategia/testo?g=${enc(g.slug)}&titolo=${enc(k === 'strategie' ? tr('x.app.tit_archetipo', { data: quando }) : tr('x.app.tit_trucco', { data: quando }))}`, { method: 'POST', body: testo });
      b.outerHTML = `<span class="ai-aggiunto">${icon('check')}${tr('ia.aggiunto')}</span>`;
    } catch (e) { toast(e.message, true); }
  }));
}

/* ---------- M72.3: al tavolo vero (misure da tavolo_vero.gd, soglie da digital/tavolo-vero.json) ---------- */
const ICONA_TV = { dado: 'dice', ripeti: 'refresh', attesa: 'clock', conteggio: 'note', manutenzione: 'history', memoria: 'book' };
const lin = () => (lingua() === 'it' ? 0 : 1);   // coppie [it, en] dei dati: nelle altre lingue si mostra l'inglese
const fraseTV = (r) => String(r.def.frase?.[lin()] || '').replace('{v}', formatoTV(r.valore, r.def.unita));
/** Il testo che finisce nel campo della chat: l'avviso citato, il co-designer propone (poi Approva). */
const citaTV = (r, rimedio) => `${tr('tv.cita')}: «${fraseTV(r)}» (${formatoTV(r.valore, r.def.unita)}, ${tr('tv.soglia_ind')} ${formatoTV(r.ok, r.def.unita)}).${rimedio ? `\n${tr('tv.prova_rimedio')}: ${rimedio}` : `\n${tr('tv.chiedi_rimedi')}`}`;
function apriChatTV(g, testo) {
  sessionStorage.setItem('reiner.pending', JSON.stringify({ g, text: testo }));
  const h = `#/g/${enc(g)}/chat`;
  if (location.hash === h) dispatchEvent(new HashChangeEvent('hashchange'));   // già nella chat: si ridisegna e il testo va nel campo
  else location.hash = h;
}
/** La card avviso (richiesta 44 §1), una per chat e rapporto. bott: 'prova' (chat, un bottone per rimedio) o 'chiedi' (rapporto). */
function cardTV(r, fonte, bott) {
  const grave = r.stato === 'problema';
  const rimedi = (r.def.rimedi || []).slice(0, 3).map((x) => x[lin()]);
  return `<article class="tv-card ${grave ? 'err' : 'warn'}" data-tv="${esc(r.chiave)}">
    <header class="tv-testa">${icon(ICONA_TV[r.def.icona] || 'alert')}<span class="tv-label mono">${tr('tv.al_tavolo')}</span>
      <span class="tv-grav">${icon(grave ? 'alertc' : 'alert')}${tr(grave ? 'tv.da_rivedere' : 'tv.da_tenere')}</span></header>
    <p class="tv-frase">${esc(fraseTV(r))}</p>
    <p class="tv-misura mono">${esc(formatoTV(r.valore, r.def.unita))}${r.def.unita !== '%' && r.def.unita !== 'min' ? ` ${esc(r.def.unita)}` : ''} · ${tr('tv.soglia_ind')} ${esc(formatoTV(r.ok, r.def.unita))} · ${esc(fonte)}</p>
    ${rimedi.length ? `<p class="tv-puoi">${tr('tv.puoi')}</p><ul class="tv-rimedi">${rimedi.map((x, i) => `<li><span>${esc(x)}</span>${bott === 'prova' ? `<button class="btn small ghost" data-tv-prova="${i}">${tr('tv.prova')}</button>` : ''}</li>`).join('')}</ul>` : ''}
    <footer class="tv-piede"><a class="tv-fonte" href="https://github.com/mintboard/mintboard/blob/main/conoscenza/problemi-tavolo-reale.md#${esc(r.def.sezione || '')}" target="_blank" rel="noopener">${tr('tv.da_dove')}</a>
      ${bott === 'chiedi' ? `<button class="btn small" data-tv-chiedi>${tr('tv.chiedi')}</button>` : ''}<button class="btn small ghost" data-tv-chiudi>${tr('tv.non_problema')}</button></footer></article>`;
}
/** Collega i bottoni delle card dentro el: Prova questa / Chiedi al co-designer aprono la chat col testo, Non è un problema chiude per quel gioco. */
function collegaTV(el, g, righe, chiusi, dopo) {
  $$('[data-tv]', el).forEach((c) => {
    const r = righe.find((x) => x.chiave === c.dataset.tv);
    $$('[data-tv-prova]', c).forEach((b) => b.addEventListener('click', () => apriChatTV(g, citaTV(r, r.def.rimedi[Number(b.dataset.tvProva)][lin()]))));
    $('[data-tv-chiedi]', c)?.addEventListener('click', () => apriChatTV(g, citaTV(r)));
    $('[data-tv-chiudi]', c).addEventListener('click', () => {
      chiusi[r.chiave] = r.valore;   // vale per il gioco, su ogni browser
      api(`/api/tavolo-vero/chiudi?g=${enc(g)}&chiave=${enc(r.chiave)}&valore=${r.valore}`, { method: 'POST' }).catch((e) => toast(e.message, true));
      c.innerHTML = `<p class="tv-chiusa muted">${icon('check')}${tr('tv.ok_non_ripeto')}</p>`;
      setTimeout(() => { c.remove(); dopo?.(); }, 2000);
    });
  });
}
/** Il quarto blocco del rapporto di AI Playtest (richiesta 44 §3). */
async function bloccoTavolo(el, g) {
  const d = await api(`/api/tavolo-vero?g=${enc(g.slug)}`).catch(() => null);
  if (!d || d.stato === 'senza_regole') return;
  const box = document.createElement('section');
  box.className = 'ai-blocco warn tv-blocco';
  el.append(box);
  if (d.stato === 'in_corso') { box.innerHTML = `<h3>${tr('tv.titolo')}</h3><p class="muted"><span class="dots"><i></i><i></i><i></i></span> ${tr('tv.in_corso')}</p>`; return; }
  if (d.stato === 'errore') { box.innerHTML = `<h3>${tr('tv.titolo')}</h3><p class="muted">${tr('tv.non_riuscito')}${d.misure?.errore ? `: ${esc(d.misure.errore)}` : ''}</p>`; return; }
  const righe = valutaTV(d.misure.misure, d.config, d.peso);
  const fonte = tr('tv.fonte', { n: d.misure.partite || d.config.partite });
  const stato = (r) => r.stato === 'non_misurabile' ? `<span class="tv-st muted">${tr('tv.st_non')}</span>`
    : `<span class="tv-st ${r.stato}">${icon(r.stato === 'ok' ? 'check' : r.stato === 'problema' ? 'alertc' : 'alert')}${tr(`tv.st_${r.stato}`)}</span>`;
  const disegna = () => {
    const av = avvisiTV(righe, d.chiusi);
    box.innerHTML = `<h3>${tr('tv.titolo')}</h3><p class="muted">${tr('tv.sotto', { fonte })}</p>
      <table class="tv-tabella"><thead><tr><th>${tr('tv.misura')}</th><th>${tr('tv.valore')}</th><th>${tr('tv.soglia')}</th><th>${tr('tv.stato')}</th></tr></thead><tbody>
      ${righe.map((r) => `<tr><td>${esc(r.def.nome?.[lin()] || r.chiave)}</td><td class="mono">${esc(formatoTV(r.valore, r.def.unita))}${r.valore != null && r.def.unita !== '%' && r.def.unita !== 'min' ? ` <span class="muted">${esc(r.def.unita)}</span>` : ''}</td><td class="mono muted">${esc(formatoTV(r.ok, r.def.unita))}</td><td>${stato(r)}</td></tr>`).join('')}
      </tbody></table>
      ${av.length ? `<div class="tv-carte">${av.map((r, i) => cardTV(r, fonte, 'chiedi').replace('<article', `<article${i >= 3 ? ' hidden' : ''}`)).join('')}</div>${av.length > 3 ? `<button class="btn small ghost" data-tv-tutte>${tr('ia.mostra_tutte', { n: av.length })}</button>` : ''}`
        : `<p class="muted">${tr('tv.tutto_ok')}</p>`}`;
    collegaTV(box, g.slug, righe, d.chiusi, disegna);
    $('[data-tv-tutte]', box)?.addEventListener('click', (e) => { $$('.tv-card', box).forEach((c) => { c.hidden = false; }); e.currentTarget.remove(); });
  };
  disegna();
}

/** Richiesta 44 §2: nella chat di co-design, dentro l'ultima risposta del co-designer, gli avvisi nuovi (massimo 2, il resto in «Altri n avvisi»).
 *  Si mostrano quando le misure cambiano (regola modificata o nuove partite simulate); lo stesso gruppo di avvisi non torna due volte di fila. */
// la domanda del designer richiama gli avvisi anche se li ha già visti
const CHIEDE_TAVOLO = /problem\w*\b.{0,30}\btavol|tavolo vero|al tavolo\?|problems?\b.{0,30}\btable|real table/i;
async function avvisiChatTV(page, g, ultimaDomanda = '') {
  const d = await api(`/api/tavolo-vero?g=${enc(g)}`).catch(() => null);
  if (d?.stato !== 'pronto') return;
  const righe = valutaTV(d.misure.misure, d.config, d.peso), av = avvisiTV(righe, d.chiusi);
  const firma = av.map((r) => `${r.chiave}:${r.stato}`).join(',');
  const chiave = `reiner.tv.visti.${g}`;
  const ultimo = $$('.msg-ai:not([data-live])', page).at(-1);
  if (!av.length || !ultimo) { if (!av.length) localStorage.removeItem(chiave); return; }
  const chiesto = CHIEDE_TAVOLO.test(ultimaDomanda || '');
  if (!chiesto && sessionStorage.getItem(chiave) !== firma && localStorage.getItem(chiave) === firma) return;   // già visto: in questa scheda resta finché non cambia
  localStorage.setItem(chiave, firma);
  sessionStorage.setItem(chiave, firma);
  const fonte = tr('tv.fonte', { n: d.misure.partite || d.config.partite });
  ultimo.insertAdjacentHTML('beforeend', `<div class="tv-carte">${av.map((r, i) => cardTV(r, fonte, 'prova').replace('<article', `<article${i >= 2 ? ' hidden' : ''}`)).join('')}${av.length > 2 ? `<button class="btn small ghost" data-tv-altri>${tr('tv.altri', { n: av.length - 2 })}</button>` : ''}</div>`);
  const box = $('.tv-carte', ultimo);
  collegaTV(box, g, righe, d.chiusi);
  $('[data-tv-altri]', box)?.addEventListener('click', (e) => { $$('.tv-card', box).forEach((c) => { c.hidden = false; }); e.currentTarget.remove(); });
}

/** Scheda Trucchi e strategie: il compositore (testo, dettatura, .md), le domande di Insegna alle AI, poi le fonti. */
function schedaTrucchi(box, g) {
  const SR = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;
  box.innerHTML = `<div class="ai-compositore"><textarea rows="3" data-ta placeholder="${tr('x.app.ins_ph')}" aria-label="${tr('ia.trucchi')}"></textarea>
      <p class="ai-ascolto muted" aria-live="polite" data-ascolto></p>
      <div class="row"><button class="btn ghost small" data-detta${SR ? '' : ` disabled title="${esc(tr('ia.detta_no'))}"`}>${icon('mic')}<span>${tr('ia.detta')}</span></button>
        <label class="btn ghost small">${icon('upload')}${tr('ia.carica_md')}<input type="file" hidden accept=".md,.txt,.docx" data-file></label><span class="spacer"></span><button class="btn ink" data-invia>${tr('ia.invia')}</button></div>
      <div class="ins-msg ai-domande" aria-live="polite"></div></div>
    <h2 class="sez-titolo" data-titolo-fonti>${tr('ia.fonti_titolo', { n: '…' })}</h2><div data-fonti></div>`;
  const ta = $('[data-ta]', box), ascolto = $('[data-ascolto]', box), detta = $('[data-detta]', box);
  const cresci = () => { ta.style.height = 'auto'; ta.style.height = `${Math.min(ta.scrollHeight, 10 * 24 + 16)}px`; };
  ta.addEventListener('input', cresci);
  const fonti = $('[data-fonti]', box);
  fonti.dataset.contorno = '1';
  const ridisegna = async (aperta) => { const n = await pannelloFonti(fonti, g, aperta); $('[data-titolo-fonti]', box).textContent = tr('ia.fonti_titolo', { n }); };
  ridisegna();
  motoreInsegna(box, g.slug, { ta, invia: $('[data-invia]', box), msg: $('.ai-domande', box), fine: tr('ia.salvato_fonti'), dopo: () => ridisegna() });
  $('[data-file]', box).addEventListener('change', async (e) => {
    for (const file of e.target.files) {
      try { const j = await api(`/api/strategia/file?g=${enc(g.slug)}&name=${enc(file.name)}`, { method: 'POST', body: file }); toast(tr('x.app.aggiunta', { titolo: j.titolo })); ridisegna(j.id); } catch (err) { toast(`${file.name}: ${err.message}`, true); }
    }
    e.target.value = '';
  });
  // dettatura con la Web Speech API del browser (gratis): il testo confermato va nell'area, il provvisorio nella riga sotto
  let rec = null;
  const ferma = () => { rec?.stop(); };
  detta.addEventListener('click', () => {
    if (rec) { ferma(); return; }
    rec = new SR();
    rec.lang = locale();
    rec.interimResults = true;
    rec.continuous = true;
    const base = ta.value.trim();
    rec.onresult = (e) => {
      let fin = '', prov = '';
      for (const r of e.results) { if (r.isFinal) fin += r[0].transcript; else prov += r[0].transcript; }
      ta.value = [base, fin.trim()].filter(Boolean).join(' '); cresci();
      ascolto.textContent = `${tr('ia.ascolto')}${prov ? ` «${prov.trim()}»` : ''}`;
    };
    rec.onend = () => { rec = null; detta.classList.remove('ai-detta-on'); $('span', detta).textContent = tr('ia.detta'); ascolto.textContent = ''; };
    rec.onerror = (e) => { toast(e.error === 'not-allowed' ? tr('ia.detta_permesso') : e.error, true); };
    rec.start();
    detta.classList.add('ai-detta-on'); $('span', detta).textContent = tr('ia.ferma'); ascolto.textContent = tr('ia.ascolto');
  });
  ta.addEventListener('keydown', (e) => { if (e.key === 'Escape' && rec) ferma(); });
}

/** Scheda Archetipi: Equilibrato (l'AI base) in testa, poi quelli nati dalle fonti, con la misura contro Equilibrato. */
function schedaArchetipi(box, g, ia) {
  const arch = ia.archetipi || [];
  const misura = (a) => {
    if (a.base) return `<span class="ai-misura">${tr('ia.ai_base')}</span>`;
    if (a.vittorie == null || !a.partite) return `<span class="ai-misura">${tr('ia.non_misurato')}</span>`;
    const n = Math.round((100 * a.vittorie) / a.partite);
    return `<span class="ai-misura ${n < 40 ? 'ai-ko' : n > 55 ? 'ai-ok' : ''}">${tr('ia.vince_pct', { n, p: a.partite }).replace(/\bil (0|1|8|11|8\d)%/, (_, x) => (x === '0' ? 'lo 0%' : `l'${x}%`))}${n < 40 ? ` · ${tr('ia.non_funziona')}` : ''}</span>`;
  };
  const card = (a) => `<div class="ai-arch"><h3>${esc(a.nome)}${a.base ? icon('lock') : ''}</h3><p>${esc(a.descrizione)}</p>
    <div class="row">${a.base ? '' : `<span class="stato-dig">${tr('ia.da_fonte')}</span>`}${misura(a)}</div>
    ${a.base ? '' : `<a class="ai-fonte-link" href="#/ai-playtest/${enc(g.slug)}/trucchi">${tr('ia.mostra_fonte')}</a>`}</div>`;
  box.innerHTML = `<p class="ai-nota">${tr('ia.arch_nota')}</p><div class="ai-arch-grid">${card({ nome: tr('x.app.equilibrato'), descrizione: tr('ia.equilibrato'), base: true })}
    ${arch.map((a) => card({ ...a, descrizione: a.competitivo ? tr('ia.competitivo') : tr('ia.da_trucchi') })).join('')}</div>
    ${arch.length ? '' : `<p class="muted">${tr('ia.arch_vuoto')} <a href="#/ai-playtest/${enc(g.slug)}/trucchi">${tr('ia.insegna_trucco')}</a></p>`}`;
}

/** Scheda Allena: prima (bottone), durante (avanzamento, Ferma), dopo (X/10 o «non migliora»), lo storico. */
function schedaAllena(box, g, ia, nPartite) {
  const a = ia.allenamento;
  const nome = nomeGioco(g);
  const chip = `<div class="row ai-chip"><span class="stato-dig">${plurale(nPartite, tr('x.app.pl_partita'), tr('x.app.pl_partite'))}</span><span class="stato-dig">${plurale((ia.archetipi || []).length, tr('x.app.pl_archetipo'), tr('x.app.pl_archetipi'))}</span><span class="stato-dig">${plurale(ia.trucchi || 0, tr('x.app.pl_trucco'), tr('x.app.pl_trucchi'))}</span></div>`;
  const storia = (ia.storia || []).length ? `<h3 class="sez-titolo">${tr('ia.storico')}</h3><ul class="ai-storia">${ia.storia.map((s) => `<li><span>${esc(new Date(s.data).toLocaleString(locale(), { dateStyle: 'short', timeStyle: 'short' }))}</span><span>${tr(s.salvato ? 'ia.storia_riga' : 'ia.storia_non_tenuto', { v: s.versione ?? 1, k: !s.passati ? tr('ia.versione_iniziale') : tr(s.passati === 1 ? 'ia.campione_passato' : 'ia.campioni_passati', { n: s.passati }), s: tr('ia.salvato_si') })}</span></li>`).join('')}</ul>` : '';
  let corpo;
  if (a?.in_corso) {
    const tot = a.passi + 1, fatto = Math.min(tot, a.passo + 1), pct = Math.round((100 * fatto) / tot);   // M69: l'ultimo passo è la verifica finale
    const fase = a.passo >= a.passi - 1 ? tr('ia.fase_confronta') : tr('ia.fase_prova', { n: a.passo + 1, k: a.passi - 1 });
    const resto = a.passo > 0 ? Math.max(1, Math.round(((a.secondi / fatto) * (tot - fatto)) / 60)) : null;
    corpo = `<div class="ai-allena"><h2>${tr('ia.allena_titolo', { g: nome })}</h2><div class="row ai-fase"><span>${fase}</span><span class="mono">${resto ? tr('ia.circa_min', { n: resto }) : ''}</span></div>
      <div class="ai-barra" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}" aria-label="${esc(fase)}"><i style="width:${pct}%"></i></div>
      <button class="btn ghost" data-ferma>${tr('ia.ferma')}</button></div>`;
  } else {
    const es = a?.esito;
    const ancora = `<button class="btn ghost" data-allena>${tr('ia.allena_ancora')}</button>`;
    const normale = es?.controllo === 'normale';   // il motivo vero: peggiora contro il Normale, o perde contro un membro della lega
    const c = es?.controllo === 'lega' && es.contro;
    const motivo = !es ? '' : normale ? tr('ia.non_migliora_normale', { p: es.p ?? 0, n: es.n ?? 0, q: es.q ?? 0, v: es.v ?? 1 })
      : c ? tr('ia.non_migliora_contro', { chi: c.archetipo ? tr('ia.chi_archetipo', { nome: c.nome }) : tr('ia.chi_versione', { k: c.versione }), p: c.p, v: es.v ?? 1 })
      : tr('ia.non_migliora', { p: es.p ?? 0, v: es.v ?? 1 });
    const dopo = es && !es.tenuti ? `<p class="ai-non-migliora">${motivo}</p><p class="muted">${tr(normale ? 'ia.riprova_breve' : 'ia.riprova_consiglio')}</p><div class="row ai-azioni">${ancora}</div>`
      : ia.su10 != null ? `<div class="ai-numero">${ia.p}%</div><p>${tr('ia.batte_frase', { p: ia.p })}</p><p class="muted">${tr('ia.batte_sotto', { n: ia.su10, v: ia.versione })}</p>
        <p class="muted">${tr('ia.salvato_gioco')}</p><div class="row ai-azioni"><button class="btn" data-prova>${tr('ia.prova_difficile')}</button>${ancora}</div>` : '';
    corpo = dopo ? `<div class="ai-allena">${dopo}</div>` : `<div class="ai-allena">${a?.errore && !a.esito ? `<p class="ai-ko">${esc(a.errore)}</p>` : ''}<h2>${tr('ia.allena_titolo', { g: nome })}</h2><p>${tr('ia.allena_spiega')}</p>${chip}
      <button class="btn ink lg" data-allena>${icon('bot')}${tr('ia.allena_le_ai')}</button><p class="muted">${tr('ia.gira_piano')}</p></div>`;
  }
  box.innerHTML = corpo + storia;
  $('[data-allena]', box)?.addEventListener('click', async () => {
    try { await api(`/api/ia/allena?g=${enc(g.slug)}`, { method: 'POST' }); aggiornaAllenando(); schedaAllena(box, g, await api(`/api/ia?g=${enc(g.slug)}`), nPartite); } catch (e) { toast(e.message, true); }
  });
  $('[data-ferma]', box)?.addEventListener('click', async () => {
    if (!(await scegli(tr('ia.ferma_titolo'), tr('ia.ferma_testo'), [{ id: 'si', testo: tr('ia.ferma'), pericolo: true }]))) return;
    await api(`/api/ia/allena/ferma?g=${enc(g.slug)}`, { method: 'POST' }).catch(() => {});
  });
  $('[data-prova]', box)?.addEventListener('click', () => api(`/api/digital/apri?interfaccia=${interfacciaStudio()}&g=${enc(g.slug)}&modo=ai&scelte=${enc(JSON.stringify({ livello: 'difficile' }))}`, { method: 'POST' })
    .then(() => toast(tr('ia.registra_ok')), (e) => toast(e.message, true)));
  if (a?.in_corso) setTimeout(async () => {
    if (!box.isConnected) return;
    const nuovo = await api(`/api/ia?g=${enc(g.slug)}`).catch(() => null);
    if (nuovo && box.isConnected) { schedaAllena(box, g, nuovo, nPartite); if (!nuovo.allenamento?.in_corso) aggiornaAllenando(); }
  }, 3000);
}

/** La finestra Aggiungi fonte: due schede, Incolla testo e Carica file. */
function aggiungiFonteStrategia(g, dopo) {
  const d = document.createElement('dialog');
  d.className = 'scelta-dialog str-dialog';
  d.innerHTML = `<h2>${t('x.app.str_aggiungi')}</h2>
    <div class="seg"><button data-tab="testo" aria-pressed="true">${t('x.app.str_incolla')}</button><button data-tab="file" aria-pressed="false">${t('x.app.str_carica_file')}</button></div>
    <div data-pan="testo"><label class="campo">${t('x.app.str_titolo')}<input data-titolo placeholder="${t('x.app.str_titolo_ph')}"></label><label class="campo">${t('x.app.str_testo')}<textarea data-testo rows="10" placeholder="${t('x.app.str_testo_ph')}"></textarea></label></div>
    <div data-pan="file" hidden><label class="drop str-drop">${icon('upload')}<span>${t('x.app.str_trascina', { scegli: `<u>${t('x.app.str_sceglilo')}</u>` })}</span><small>.md .txt .pdf .docx</small><input type="file" hidden accept=".md,.txt,.pdf,.docx"></label></div>
    <div class="row scelta-azioni"><button class="btn ghost" data-chiudi>${t('x.app.annulla')}</button><button class="btn ink" data-salva>${t('x.app.aggiungi')}</button></div>`;
  document.body.append(d);
  let tab = 'testo';
  const chiudi = () => { d.close(); d.remove(); };
  $$('[data-tab]', d).forEach((b) => b.addEventListener('click', () => {
    tab = b.dataset.tab;
    $$('[data-tab]', d).forEach((x) => { x.setAttribute('aria-pressed', String(x === b)); });
    $$('[data-pan]', d).forEach((p) => { p.hidden = p.dataset.pan !== tab; });
    $('[data-salva]', d).style.display = tab === 'file' ? 'none' : '';
  }));
  const carica = async (files) => {
    for (const file of files) {
      try {
        const j = await api(`/api/strategia/file?g=${enc(g.slug)}&name=${enc(file.name)}`, { method: 'POST', body: file });
        toast(tr('x.app.aggiunta', { titolo: j.titolo })); chiudi(); dopo(j.id);
      } catch (e) { toast(`${file.name}: ${e.message}`, true); }
    }
  };
  dropzone($('.str-drop', d), carica);
  $('[data-chiudi]', d).addEventListener('click', chiudi);
  d.addEventListener('cancel', () => d.remove());
  $('[data-salva]', d).addEventListener('click', async () => {
    const testo = $('[data-testo]', d).value.trim();
    if (!testo) { toast(t('x.app.str_prima'), true); return; }
    try { const j = await api(`/api/strategia/testo?g=${enc(g.slug)}&titolo=${enc($('[data-titolo]', d).value.trim())}`, { method: 'POST', body: testo }); chiudi(); dopo(j.id); } catch (e) { toast(e.message, true); }
  });
  d.showModal();
}

const VIEWS = { strategia: viewStrategia, chat: viewChat, import: viewImport, panoramica: viewPanoramica, fonti: viewFonti, regolamento: viewRegolamento, meccaniche: viewMeccaniche, materiali: viewMateriali,
  asset: (p, g) => viewAsset(p, g), digital: (p, g) => { location.replace(`#/digital/${g.slug}`); }, note: viewNote, playtest: viewPlaytest, pitch: viewPitch, memoria: viewMemoria,
  caselle: (p, g) => viewCaselle(p, g, { api, toast, icon, enc, vestiTema: (slug, dopo) => scegliComponente(slug, 'tema', dopo) }) };
let lastHash = location.hash;

async function render() {
  S.route = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  const [a, b, c] = S.route;
  if (!controlloVersione) {
    // M58.11: una scheda rimasta aperta mentre l'interfaccia cambiava si ricarica da sola al ritorno (se non ci sono modifiche in sospeso)
    controlloVersione = true;
    addEventListener('focus', async () => {
      const v = (await api('/api/stato').catch(() => null))?.versione;
      if (v && S.stato?.versione && v !== S.stato.versione && !S.dirty) location.reload();
    });
  }
  [S.giochi, S.stato, S.imp, S.chats] = await Promise.all([api('/api/giochi').catch((e) => { toast(e.message, true); return []; }), S.stato || api('/api/stato').catch(() => null),
    S.imp || api('/api/impostazioni').catch(() => ({ risparmio: 'off', stili: {}, modello: '' })), api('/api/chats').catch(() => [])]);
  S.game = a === 'g' ? S.giochi.find((x) => x.slug === b) : null;
  S.dirty = false;
  // M57.2/M58.1/M58.6: nella schermata Carte la barra parte nascosta; il suo bottone la fa ricomparire come rotaia d'icone (scelta ricordata a parte)
  S.inCarte = a === 'crea' && b === '2d' && c === 'carte' && Boolean(S.route[3]);
  lato();
  renderSide(); renderTop(); aggiornaConto();
  $('#side').classList.remove('open');
  const main = $('#main');
  main.classList.remove('flush', 'editor-pieno');
  main.innerHTML = '<div class="page"></div>';
  const page = main.firstChild;
  aggiornaAllenando();   // M68: il pallino dell'allenamento nella barra
  try {
    if (a === 'g' && S.game) await (VIEWS[c] || viewChat)(page, S.game);
    else if (a === 'g') page.innerHTML = `${head(t('x.app.gioco_non_trovato'), t('x.app.non_esiste', { percorso: `<code>giochi/${esc(b)}</code>` }))}<a class="btn" href="#/">${t('x.app.torna_home')}</a>`;
    else if (a === 'personas') await (b ? viewPersona(page, b) : viewPersonas(page));
    else if (a === 'impostazioni') await viewSettings(page);
    else if (a === 'chat') await viewChats(page);
    else if (a === 'digital' && b) { const gd = S.giochi.find((x) => x.slug === b); if (gd) await viewDigital(page, gd); else page.innerHTML = `${head(t('x.app.progetto_non_trovato'), '')}<a class="btn" href="#/digital">${t('x.app.torna_digital')}</a>`; }
    else if (a === 'digital') await viewDigitali(page);
    else if (a === 'ai-playtest') { const gd = b && S.giochi.find((x) => x.slug === b); await (gd ? viewAIGioco(page, gd, c || 'partite') : viewAIPlaytest(page)); }
    else if (a === 'componenti' && b === 'template') await (c ? viewDettaglioTG(page, c) : viewGalleriaTG(page));
    else if (a === 'componenti') await viewComponenti(page);
    else if (a === 'template') { location.replace(`#/meccaniche${b ? `/${b}` : ''}`); return; }   // le vecchie rotte: Template ora si chiama Meccaniche
    else if (a === 'meccaniche' && b === 'tabella') await viewConoscenza(page, c || '');
    else if (a === 'meccaniche') await (b ? viewTemplate(page, b) : viewTemplates(page));
    else if (a === 'categorie') await viewCategorie(page);
    else if (a === 'asset') await viewMieiAsset(page, S.route);
    else if (a === 'crea' && b === 'mappa' && c) await VIEWS.caselle(page, { slug: '', progetto: c, nome: S.progettoNome || '' });
    else if (a === 'crea' && b === 'mappa') await viewCreaMappa(page);
    else if (a === 'crea' && b === '2d' && c === 'carte' && S.route[3]) await viewEditorCarte(page, S.route[3], S.route[4] || 'nuova', S.route[5] === 'mazzo', { api, toast, enc, raw, icon, scegliDorso: (slug, dopo) => scegliComponente(slug, 'dorso', dopo) });
    else if (a === 'crea' && b === '2d' && c === 'plancia' && S.route[3]) await viewEditorPlancia(page, S.route[3], S.route[4] || 'nuova', { api, toast, raw, giocaDigital, nomeGioco: (s) => nomeGioco(S.giochi.find((x) => x.slug === s) || { slug: s }) });
    else if (a === 'crea') await viewCreaAsset(page, b, c);
    else if (a === 'team') await viewTeam(page);
    else if (a === 'vetrina' && b) await viewVetrina(page, b, { api, head, toast, raw, upload });   // M60.1
    else await viewHome(page);
  } catch (e) {
    console.error(e);
    page.innerHTML = `${head(t('x.app.qualcosa_ko'), esc(e.message))}<button class="btn" data-ricarica>${t('x.app.ricarica')}</button>`;
  }
  if (c !== 'chat' && !(a === 'g' && !c)) main.scrollTop = 0;
  document.title = `${S.game ? `${nomeGioco(S.game)} · ` : ''}Mintboard`;
}

window.addEventListener('hashchange', () => {
  if ($('#toast .toast-az')) $('#toast').className = 'toast';   // un toast con un'azione (Annulla) vale solo nella sua schermata
  if (S.dirty && !confirm(t('x.app.uscire'))) { history.replaceState(null, '', lastHash || '#/'); return; }
  lastHash = location.hash; render();
});
window.addEventListener('beforeunload', (e) => { if (S.dirty) e.preventDefault(); });
document.addEventListener('click', (e) => {
  if (e.target.closest('[data-nuova-chat]')) { nuovaChat(); return; }
  if (e.target.closest('[data-elimina-progetto]') && S.game) {
    const g = S.game;
    scegli(t('x.app.eliminare_progetto_q', { nome: nomeGioco(g) }), t('x.app.el_progetto_testo'), [{ id: 'progetto', testo: t('x.app.elimina_progetto'), pericolo: true }]).then((x) => { if (x === 'progetto') eliminaProgetto(g.slug, nomeGioco(g)); });
    return;
  }
  if (!e.target.closest('[data-menu]')) return;
  if (matchMedia('(max-width: 760px)').matches) $('#side').classList.toggle('open');
  else { localStorage.setItem(S.inCarte ? 'reiner.carte.side' : 'reiner.side', $('#shell').classList.contains('collapsed') ? '1' : '0'); lato(); }
});

function lato() {
  // M58.6: aprendo una carta la barra è nascosta (vista grande) finché il bottone non la fa ricomparire
  const via = S.inCarte ? localStorage.getItem('reiner.carte.side') !== '1' : localStorage.getItem('reiner.side') === '0';
  $('#shell').classList.toggle('rotaia', Boolean(S.inCarte) && !via);
  $('#shell').classList.toggle('collapsed', via);
}
lato();
render();
