/* M45: l'editor di carte di Crea asset 2D (cartella Carte) e la vista Mazzo.
 * La carta è un SVG in unità di 0,1 mm (63 × 88 mm = 630 × 880): la stessa funzione disegna la tela, le miniature e le esportazioni.
 * Dati e grafica sono legati: gli elementi con "campo" mostrano i Dati della carta (nome, tipo, costo, attacco, difesa, testo…).
 * Salva scrive nel gioco l'immagine (JPEG 300 dpi) e la voce di carte.json; il progetto resta in asset/carte/<id>.json. */
import { esc, slugify, valoriSicuri } from './lib.js';
import { t as tr, lingua, loc, locale } from './lingua.js';   // M61.5: in questo file «t» è il turno dell'AI editor
import { apriStampa } from './stampa.js';
import { foglio, popover as menuPop, chiudiPopover, testoCella, valoreDaTesto, leggiTSV, tipoColonna, TIPI } from './foglio.js';
import { applicaOperazioni, ErroreOperazioni, contestoAI, catalogoAI, trovaImmagini } from './operazioni.js';
import { scriviZip, leggiXlsx } from './zip.js';
import { riordina, trascinaLivelli, barraOrdine } from './canva.js';
import { FORMATI_COMP, NOMI_COMP, svgOggetto, nuovoOggetto, modelloBase, areeDi, caselleTracciato, distanze } from './oggetti.js';
import { nomeFormato } from './archetipi.js';
import { VISTE, simula, coppieConfuse, contrasto, sogliaTesto, aggiustaTesto, coloriSicuri, SIMBOLI, filtriSVG, nomeColore, rgb } from './daltonismo.js';
import { ARCHETIPI, FORMATI, dimFormato, segnaposto, COLLEZIONE, modelloTemplate, stratiModello, modelliPacchetto, esempioPacchetto } from './archetipi.js';
export { ARCHETIPI, FORMATI, dimFormato, segnaposto, COLLEZIONE, modelloTemplate, stratiModello };

const W = 630, H = 880, SNAP = 4, MAGNETE = 6, ABB = 30;   // abbondanza 3 mm
const FONT = 'Schibsted Grotesk';
const PAL0 = { primario: '#2F4B7C', secondario: '#B5482F', fondo: '#F4EFE6', testo: '#1B1B1F', accento: '#E8B93A', metallo: '#8A8F98' };
const NOMI_PAL = [['primario', tr('x.carte.pal_primario')], ['secondario', tr('x.carte.pal_secondario')], ['fondo', tr('x.carte.pal_fondo')], ['testo', tr('d.testo')], ['accento', tr('x.carte.pal_accento')], ['metallo', tr('ve.f.metallo')]];
/** M53.11: i font liberi del motore (digital/fonts, serviti da /fonts/) per i testi delle carte: famiglia → varianti (peso, «i» = corsivo). */
export const FONTI = { 'Schibsted Grotesk': ['400', '500', '600'], Alegreya: ['400', '400i', '700'], 'Alegreya Sans': ['400', '700'], Anton: ['400'], Archivo: ['400', '400i', '500', '600', '700', '700i', '800', '800i'], 'Archivo Black': ['400'],
  Bangers: ['400'], Barlow: ['400', '600'], 'Barlow Condensed': ['500', '600', '700'], 'Barlow Semi Condensed': ['400', '600', '700', '700i'], 'Bebas Neue': ['400'], Bitter: ['600', '700'], Bungee: ['400'], 'Bungee Inline': ['400'],
  Cinzel: ['400', '600', '700'], 'Cormorant Garamond': ['400i', '700'], 'Cormorant SC': ['700'], 'Courier Prime': ['400'], 'Crimson Pro': ['400', '400i', '700'], 'Crimson Text': ['400'], 'EB Garamond': ['400', '400i', '600'],
  'Fjalla One': ['400'], Fraunces: ['600', '700', '700i'], Fredoka: ['700'], Grenze: ['700'], 'Josefin Sans': ['600', '700'], Lato: ['400', '700'], Lexend: ['400', '700', '800'], 'Libre Baskerville': ['700'], 'Libre Franklin': ['400'],
  'Lilita One': ['400'], Lora: ['400', '400i', '700', '700i'], 'Luckiest Guy': ['400'], Macondo: ['400'], Marcellus: ['400'], 'Marcellus SC': ['400'], Merriweather: ['400i'], Montserrat: ['400', '800'], Mulish: ['400'],
  Nunito: ['400', '700', '800', '900'], 'Nunito Sans': ['400'], Orbitron: ['600', '800'], Oswald: ['400', '500', '600', '700'], Outfit: ['800'], 'Patrick Hand': ['400'], 'Pixelify Sans': ['400', '500', '700'],
  'Playfair Display': ['700', '700i'], Poppins: ['400', '400i', '500', '600', '700', '800', '800i'], Rubik: ['800'], Rye: ['400'], 'Saira Condensed': ['700'], Silkscreen: ['400', '700'], 'Source Sans 3': ['400', '400i', '600'],
  'Source Serif 4': ['400', '400i'], 'Space Mono': ['400', '700'], Spectral: ['400', '400i'], 'Spectral SC': ['700'] };
const facceFont = (n, url) => FONTI[n].map((v) => { const p = parseInt(v, 10), s = v.endsWith('i') ? 'italic' : 'normal'; return `@font-face{font-family:'${n}';font-weight:${p};font-style:${s};src:url(${url(`/fonts/${n.toLowerCase().replace(/ /g, '-')}-latin-${p}-${s}.woff2`)}) format('woff2')}`; });
if (typeof document !== 'undefined' && !document.getElementById('ce-fonti')) document.head.append(Object.assign(document.createElement('style'), { id: 'ce-fonti', textContent: Object.keys(FONTI).filter((n) => n !== 'Schibsted Grotesk').flatMap((n) => facceFont(n, (u) => u)).join('') }));
const IC = (p) => `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const IC_LIVELLI = '<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2 2 7l10 5 10-5-10-5z"/><path d="M2 12l10 5 10-5"/><path d="M2 17l10 5 10-5"/></svg>';
const IC_OCCHIO = IC('<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>');
const IC_OCCHIO_NO = IC('<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><path d="M4 4l16 16"/>');
/** M58.14: i bottoni tondi al passaggio del mouse (Duplica · Rinomina · Elimina, ⋯ se la miniatura è stretta) */
const HOV_IC = { duplica: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>', rinomina: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>', elimina: '<path d="M6 6l12 12M18 6L6 18"/>', piu: '<circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/>' };
export const hovAzioni = (azioni, chi) => `<div class="hov-az">${[...azioni, 'piu'].map((k) => { const t = { duplica: tr('d.duplica'), rinomina: tr('d.rinomina'), elimina: tr('d.elimina'), piu: tr('ai.altro') }[k]; return `<button type="button" class="hov-b${k === 'elimina' ? ' x' : k === 'piu' ? ' piu' : ''}" data-hov="${k}" data-tip="${t}" aria-label="${t} ${esc(chi)}"${k === 'piu' ? ' aria-haspopup="menu"' : ''}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${HOV_IC[k]}</svg></button>`; }).join('')}</div>`;
export const hovStrette = (box) => box.querySelectorAll('.hov-host').forEach((n) => n.classList.toggle('stretta', n.offsetWidth > 0 && n.offsetWidth < 120));
/** L'icona di costo da disegnare: la variante del tema del gioco (lib.tema) se esiste, altrimenti la generica. «moneta--western» scritto per esteso resta forzato. */
export const iconaCosto = (lib, s) => (lib.tema && lib.costi[`${s}--${lib.tema}`]) || lib.costi[s];
export const IC_LUCCHETTO = IC('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>');
export const IC_APERTO = IC('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.6-1.8"/>');
const DATI0 = { nome: tr('campo.nuova_carta'), tipo: '', costo: [], numero: '', attacco: { on: true, v: 2 }, difesa: { on: true, v: 2 }, testo: '', ambientazione: '', autore: '', copie: 1, illustrazione: '' };
/** M53.1: i campi della carta. Il ruolo è il campo stesso (Nome = title, Arte = artwork, … come le colonne di ShuffleKit);
 *  i campi personalizzati (testo, numero, elenco, immagine) stanno nel mazzo e valgono per tutte le sue carte. */
const CAMPI_BASE = [
  { k: 'nome', tipo: 'testo', ruolo: 'title' }, { k: 'illustrazione', tipo: 'immagine', ruolo: 'artwork' },
  { k: 'tipo', tipo: 'testo', ruolo: 'subtitle' }, { k: 'costo', tipo: 'costo', ruolo: 'cost' },
  { k: 'badge', tipo: 'testo', ruolo: 'badge' }, { k: 'tratti', tipo: 'testo', ruolo: 'traits' },
  { k: 'testo', tipo: 'testo', ruolo: 'body' }, { k: 'ambientazione', tipo: 'testo', ruolo: 'flavor' },
  { k: 'attacco', tipo: 'stat', ruolo: 'stat' }, { k: 'difesa', tipo: 'stat', ruolo: 'stat' },
  { k: 'numero', tipo: 'numero' }, { k: 'autore', tipo: 'testo' },
].map((c) => ({ nome: tr(`campo.${c.k}`), ...c }));   // M61.5: il nome nella lingua dell'interfaccia (la pagina si ricarica cambiando lingua), la logica usa k
const RISERVATI = new Set([...CAMPI_BASE.map((c) => c.k), ...Object.keys(DATI0), 'gioco', 'ritaglio', 'costo_numero', 'retro']);
export const tuttiCampi = (campi = []) => [...CAMPI_BASE, ...campi];
/** M62.25: cosa la chat del co-designer ha già deciso (gioco.json e memoria.md), così l'AI editor parte sapendolo. Senza chat: null.
 *  Il genere viene dalla prima meccanica riconosciuta; le icone sono i costi e le risorse della libreria nominati nelle meccaniche o nelle decisioni. */
const GENERE_DA = [['prese', /prese|trick/i], ['deck', /deck.?building|bag.?building|costruzione del mazzo/i], ['testo', /party|parole|indovin|deduzione sociale|social deduction/i],
  ['risorse', /set collection|collezion|tableau|mercato|engine|economia/i], ['evento', /eventi|narrativ|campagna/i], ['pers', /ruoli|personagg|combattiment|schermagl|dungeon|duell/i]];
export function dallaChat(gioco = {}, memoria = '', lib = {}) {
  const decisioni = (memoria.split(/^## Decisioni/m)[1]?.split(/^## /m)[0] || '').split('\n').map((r) => r.split('|').map((c) => c.trim()))
    .filter((c) => /^\d{4}-\d\d-\d\d$/.test(c[1] || '') && c[3]).map((c) => c[3].slice(0, 200)).slice(0, 12);
  if (!gioco?.pitch && !decisioni.length) return null;
  const mecc = (gioco.meccaniche || []).map(String);
  const genere = mecc.map((m) => GENERE_DA.find(([, re]) => re.test(m))?.[0]).find(Boolean) || '';
  const testo = `${mecc.join(' ')} ${decisioni.join(' ')}`;
  const nominata = (n) => Boolean(n) && new RegExp(`(^|[^\\p{L}])${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^\\p{L}]|$)`, 'iu').test(testo);
  const icone = [...new Set([...Object.values(lib.costi || {}), ...(lib.risorse || [])].map((v) => v?.nome).filter(nominata))].slice(0, 12);
  return { nome: gioco.nome || '', pitch: gioco.pitch || '', meccaniche: mecc, genere, decisioni, icone };
}
export const nomeCampo = (k, campi) => tuttiCampi(campi).find((c) => c.k === k)?.nome || (k === '__simbolo' ? tr('dv.campo_simbolo') : k);
/** La chiave di un campo nuovo: dal nome, mai uguale a un campo di base o a un altro del mazzo. */
export function chiaveCampo(nome, campi = []) {
  const b = (slugify(nome).replace(/-/g, '_').replace(/^[^a-z]+/, '') || 'campo').slice(0, 28);
  let k = b;
  for (let n = 2; RISERVATI.has(k) || campi.some((c) => c.k === k); n++) k = `${b}_${n}`;
  return k;
}
/** M53.2: le regole dei design del mazzo, lette dall'alto in basso: la prima vera vince; il design senza regola è la Riserva.
 *  Una regola è {campo, op: 'è' | 'non è', valore}; il confronto ignora maiuscole e spazi ai lati. */
export const regolaVale = (r, dati) => { if (!r) return true; const v = String(dati?.[r.campo] ?? '').trim().toLowerCase(), w = String(r.valore ?? '').trim().toLowerCase(); return r.op === 'non è' ? v !== w : v === w; };
/** M57.7: ogni collezione ha i suoi design (x.collezione); una collezione senza design usa quelli di «Tutte le carte». */
export const designiColl = (lista, c = '') => { const L = (lista || []).filter((x) => (x.collezione || '') === c); return L.length || !c ? L : (lista || []).filter((x) => !x.collezione); };
export const designPer = (lista, dati) => { const L = designiColl(lista, dati?.collezione || ''); return L.find((x) => x.regola && regolaVale(x.regola, dati)) || L.find((x) => !x.regola) || null; };
/** M57.7: un fronte portato in un altro formato: posizioni e misure in proporzione, i corpi del testo col lato più corto. */
export const scalaVer = (v, fm) => {
  const a = dimFormato(v.formato), b = dimFormato(fm), sx = b.w / a.w, sy = b.h / a.h, s = Math.min(sx, sy);
  if (sx === 1 && sy === 1) return { ...v, formato: fm };
  return { ...v, formato: fm, elementi: (v.elementi || []).map((e) => ({ ...e, x: Math.round(e.x * sx), y: Math.round(e.y * sy), w: Math.round(e.w * sx), h: Math.round(e.h * sy), ...(e.misura ? { misura: Math.max(6, Math.round(e.misura * s)) } : {}) })) };
};
/** M58.4 (richiesta 32 §4): «Carte con Tipo Creatura · 3 carte»; senza regola «Tutte le altre carte · 8». */
export const fraseRegola = (r, campi, n) => `${r ? tr(r.op === 'non è' ? 'regola.senza' : 'regola.con', { c: nomeCampo(r.campo, campi), v: r.valore || '…' }) : tr('d.tutte_le_altre_carte')} · ${tr(n === 1 ? 'regola.n1' : 'regola.n', { n })}`;
export const testoRegola = (r, campi) => (r ? `${nomeCampo(r.campo, campi)} ${r.op === 'non è' ? '≠' : '='} ${r.valore || '…'}` : tr('d.tutte_le_altre'));
// M57.5: l'AI editor in cima alla rotaia (richiesta 32 §4), una scintilla
const IC_AI = '<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/></svg>';
const IC_DESIGN = '<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="7" y="3" width="12" height="16" rx="2"/><path d="M5 6.5V19a2 2 0 0 0 2 2h9"/></svg>';
/** M53.3: un campo è vuoto se non ha niente da mostrare (0 è un valore). */
export const campoVuoto = (v) => v === undefined || v === null || (typeof v === 'string' && !v.trim()) || (Array.isArray(v) && !v.length) || (typeof v === 'object' && !Array.isArray(v) && v.on === false);
/** M53.3: la palette della carta: quella del template, poi i colori del valore del suo campo (cp = {campo, valori: {valore: {primario, …}}}). */
export const paletteCarta = (base, cp, dati) => ({ ...base, ...(cp?.campo ? cp.valori?.[String(dati?.[cp.campo] ?? '').trim()] || {} : {}) });
/** M53.4: l'icona ripetuta. Il valore del campo (numero, o .v di una statistica) dice quante icone, fino a max (1-10);
 *  in fila (riga) o in colonna, con la spaziatura e l'allineamento. In Design si vedono tutte fino al massimo: quelle oltre il valore al 25%. */
export function iconeRipetute(el, d, design = false) {
  const max = Math.max(1, Math.min(10, Math.round(Number(el.max) || 5))), gap = Math.max(0, Number(el.gap) || 0), riga = el.dir !== 'colonna';
  const raw = el.campo ? d?.[el.campo] : max, val = raw && typeof raw === 'object' ? raw.v : raw;
  const n = Math.max(0, Math.min(max, Math.floor(Number(val) || 0))), quante = design ? max : n;
  const lungo = riga ? el.w : el.h, corto = riga ? el.h : el.w, s = Math.max(1, Math.min(corto, (lungo - gap * (max - 1)) / max));
  const tot = quante * s + Math.max(0, quante - 1) * gap, al = el.allinea || 'left';
  const via = al === 'right' ? lungo - tot : al === 'center' ? (lungo - tot) / 2 : 0, fuori = (corto - s) / 2;
  return Array.from({ length: quante }, (_, i) => { const p = via + i * (s + gap); return { x: el.x + (riga ? p : fuori), y: el.y + (riga ? fuori : p), s, alfa: i < n ? 1 : 0.25 }; });
}
const IC_PENNELLO = IC('<path d="M18.4 2.6a2 2 0 0 1 2.9 2.9L12 14.8 9.2 12z"/><path d="M8 13.2c-2.3 0-4 1.7-4 4 0 1.6-.8 2.6-2 3.2 4.4.8 9-.6 9-4.4z"/>');
/** M53.5: copia stile. Tra elementi dello stesso tipo passa tutto l'aspetto; tra tipi diversi solo colore, opacità ed effetti. */
const STILE = ['colore', 'font', 'maiuscolo', 'spaziatura', 'interlinea', 'misura', 'peso', 'grassetto', 'corsivo', 'sottolineato', 'barrato', 'regola', 'allinea', 'vallinea', 'modoTesto', 'corpoMin', 'pad', 'sfondo', 'bordo', 'bordoW', 'tratto', 'raggio', 'spessore', 'maschera', 'ombra', 'contorno', 'contornoCol', 'bagliore', 'baglioreCol', 'opacita'];
const STILE_COMUNE = ['colore', 'ombra', 'contorno', 'contornoCol', 'bagliore', 'baglioreCol', 'opacita'];
export const stileDi = (e) => Object.fromEntries(STILE.filter((k) => e[k] !== undefined).map((k) => [k, JSON.parse(JSON.stringify(e[k]))]));
export function applicaStile(e, p) {
  for (const k of p.tipo === e.tipo ? STILE : STILE_COMUNE) { if (k in p.stile) e[k] = JSON.parse(JSON.stringify(p.stile[k])); else delete e[k]; }
  return e;
}
const IC_CATENA = IC('<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>');

/* ---------- i template originali (M45 di Design, punto 3) ---------- */
const TPL = {
  creatura: { nome: tr('d.creatura'), elementi: [
    { id: 'ill', tipo: 'immagine', campo: 'illustrazione', x: 0, y: 0, w: W, h: H },
    { id: 'costo', tipo: 'costo', x: 24, y: 24, w: 420, h: 113 },
    { id: 'fascia', tipo: 'riquadro', x: 24, y: 152, w: 582, h: 64, colore: '@primario', raggio: 10 },
    { id: 'nome', tipo: 'testo', campo: 'nome', x: 44, y: 152, w: 546, h: 64, colore: '@fondo', misura: 34, peso: 600 },
    { id: 'box', tipo: 'riquadro', x: 24, y: 556, w: 582, h: 204, colore: '@fondo', opacita: 0.86, raggio: 12 },
    { id: 'testo', tipo: 'testo', campo: 'testo', x: 46, y: 570, w: 538, h: 180, colore: '@testo', misura: 24, vallinea: 'alto' },
    { id: 'att', tipo: 'stat', campo: 'attacco', forma: 'spada', x: 20, y: 772, w: 100, h: 100, colore: '@secondario' },
    { id: 'dif', tipo: 'stat', campo: 'difesa', forma: 'scudo', x: 510, y: 772, w: 100, h: 100, colore: '@primario' },
  ] },
  magia: { nome: tr('d.magia'), elementi: [
    { id: 'fondo', tipo: 'riquadro', x: 0, y: 0, w: W, h: H, colore: '@fondo' },
    { id: 'cornice', tipo: 'riquadro', x: 18, y: 18, w: 594, h: 844, colore: 'none', bordo: '@primario', spessore: 6, raggio: 18 },
    { id: 'nome', tipo: 'testo', campo: 'nome', x: 40, y: 32, w: 420, h: 60, colore: '@testo', misura: 32, peso: 600 },
    { id: 'costo', tipo: 'costo', x: 440, y: 30, w: 150, h: 60, allinea: 'right' },
    { id: 'ill', tipo: 'immagine', campo: 'illustrazione', x: 40, y: 104, w: 550, h: 396 },
    { id: 'riga', tipo: 'riquadro', x: 40, y: 510, w: 550, h: 44, colore: '@secondario', raggio: 6 },
    { id: 'tipo', tipo: 'testo', campo: 'tipo', x: 56, y: 510, w: 520, h: 44, colore: '@fondo', misura: 20, peso: 600 },
    { id: 'box', tipo: 'riquadro', x: 40, y: 566, w: 550, h: 248, colore: '#FFFFFF', opacita: 0.6, raggio: 8 },
    { id: 'testo', tipo: 'testo', campo: 'testo', x: 58, y: 580, w: 514, h: 140, colore: '@testo', misura: 22, vallinea: 'alto' },
    { id: 'amb', tipo: 'testo', campo: 'ambientazione', x: 58, y: 724, w: 514, h: 80, colore: '@testo', misura: 18, corsivo: true, opacita: 0.8, vallinea: 'alto' },
    { id: 'linea', tipo: 'linea', x: 40, y: 826, w: 550, h: 4, colore: '@testo', opacita: 0.4, spessore: 2 },
    { id: 'autore', tipo: 'testo', campo: 'autore', x: 40, y: 832, w: 550, h: 26, colore: '@testo', misura: 13, opacita: 0.7 },
  ] },
};
/** I template dei pacchetti di stile: l'impaginazione Magia sulla cornice del mazzo dello stile, con la palette dei suoi semi. */
const tplStile = (m) => ({ nome: m.nome, palette: { primario: m.semi?.[0]?.[1], secondario: m.semi?.[1]?.[1], accento: m.semi?.[3]?.[1] || m.semi?.[2]?.[1] },
  elementi: [{ id: 'base', tipo: 'immagine', src: `/componenti/mazzi/${m.base}`, x: 0, y: 0, w: W, h: H, bloccato: true }, ...(m.layout ? elementiLayout(m.layout) : TPL.magia.elementi.filter((e) => !['fondo', 'cornice'].includes(e.id)))] });
/** D11: le posizioni misurate da Design sulla cornice dello stile (mazzi.json "layout", decimi di mm): nome nella fascia,
 *  arte nella finestra, costi nei loro posti; la misura dei testi segue l'altezza del riquadro. */
function elementiLayout(L) {
  const r = (k) => ({ x: L[k].x, y: L[k].y, w: L[k].w, h: L[k].h });
  const al = (k) => (L[k].allinea === 'centro' ? 'center' : L[k].allinea === 'destra' ? 'right' : 'left');
  const testo = (id, campo, extra) => (L[campo] ? [{ id, tipo: 'testo', campo, ...r(campo), colore: L[campo].colore || '@testo', allinea: al(campo), ...extra }] : []);
  return [
    ...(L.arte ? [{ id: 'ill', tipo: 'immagine', campo: 'illustrazione', ...r('arte') }] : []),
    ...testo('nome', 'nome', { misura: Math.min(34, Math.round(L.nome?.h * 0.55)), peso: 600 }),
    ...(L.costo ? [{ id: 'costo', tipo: 'costo', ...r('costo'), allinea: Math.abs(L.costo.x + L.costo.w / 2 - W / 2) < 40 ? 'center' : 'right', ...(Array.isArray(L.costo.posti) ? { posti: L.costo.posti } : {}) }] : []),
    ...testo('tipo', 'tipo', { misura: Math.min(20, Math.round(L.tipo?.h * 0.7)), peso: 600 }),
    ...testo('testo', 'testo', { misura: 20, vallinea: 'alto' }),
    ...testo('amb', 'ambientazione', { misura: Math.min(17, Math.round(L.ambientazione?.h * 0.6)), corsivo: true, opacita: 0.8, vallinea: 'alto' }),
  ];
}

const copia = (x) => JSON.parse(JSON.stringify(x));
/** M53.11: un template con fazioni aggiunge al mazzo il campo Fazione (o ne unisce i valori) e i suoi colori per valore.
 *  M54.1: un mazzo salvato senza coloriPer (un gioco del proprietario) faceva fallire il clic sul template: la tela non cambiava. */
export function applicaFazioni(mazzo, k, t) {
  mazzo.campi ||= [];
  let c = mazzo.campi.find((x) => x.k === 'fazione');
  if (!c) mazzo.campi.push((c = { k: 'fazione', nome: tr('d.fazione'), tipo: 'elenco', valori: [] }));
  if (c.tipo === 'elenco') for (const v of Object.keys(t.fazioni)) if (!(c.valori ||= []).includes(v)) c.valori.push(v);
  (mazzo.coloriPer ||= {})[k] ||= { campo: 'fazione', valori: copia(t.fazioni) };
  return mazzo;
}
// i nomi mostrati dei tipi: nei dati e nei confronti restano le chiavi
const TIPO_NOME = { testo: tr('x.carte.tipo_testo'), numero: tr('x.carte.tipo_numero'), elenco: tr('x.carte.tipo_elenco'), immagine: tr('x.carte.tipo_immagine'), lista: tr('x.carte.tipo_lista'), oggetto: tr('x.carte.tipo_oggetto'), forma: tr('x.carte.tipo_forma'), riquadro: tr('x.carte.tipo_riquadro'), linea: tr('x.carte.tipo_linea'), freccia: tr('x.carte.tipo_freccia'), simbolo: tr('x.carte.tipo_simbolo'), costo: tr('x.carte.tipo_costo'), ripeti: tr('x.carte.tipo_ripeti'), stat: tr('x.carte.tipo_stat'), zona: tr('x.carte.tipo_zona'), tracciato: tr('x.carte.tipo_tracciato'), spazio: tr('x.carte.tipo_spazio'), strato: tr('x.carte.tipo_strato') };
const tipoNome = (t) => TIPO_NOME[t] || t;
// in tedesco i nomi restano maiuscoli anche dentro la frase
const minus = (s) => (lingua() === 'de' ? s : s.toLowerCase());
const colore = (c, pal) => String(c && c.startsWith('@') ? pal[c.slice(1)] || '#000' : c || 'none').replace(/["'<>&]/g, '');
const snap = (v) => Math.round(v / SNAP) * SNAP;
const forme = {
  spada: 'M50 0 L74 20 L74 64 L97 64 L97 75 L59 75 L59 87 L65 93 L50 100 L35 93 L41 87 L41 75 L3 75 L3 64 L26 64 L26 20 Z',   // lama larga con la punta, elsa, impugnatura, pomo
  scudo: 'M50 0 L97 15 C97 60 80 86 50 100 C20 86 3 60 3 15 Z',
};

/* ---------- disegno ---------- */
/** Il testo di un elemento: gli elementi collegati mostrano il valore della carta (M56.1: anche in Design; svgCarta riempie i vuoti con l'esempio).
 *  Nel testo libero {campo} (chiave o nome) diventa il valore della carta, fuori dalla modalità Design. */
const ROMANI = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
export const romano = (n) => { let x = Math.floor(Number(n)); if (x === 0) return '';   // senza numero il cartiglio resta vuoto
  if (!(x > 0 && x < 4000)) return String(n ?? ''); let s = ''; for (const [v, r] of ROMANI) while (x >= v) { s += r; x -= v; } return s; };
/** M53.6: il valore di un campo come testo; una statistica {on, v} mostra v (niente se spenta). */
export const valoreTesto = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? (v.on === false ? '' : String(v.v ?? '')) : String(v ?? ''));
/** M58.7: un testo misto («Costo: {costo}») a pezzi: {t} il testo fisso, {k, m} un gettone che è un campo (m com'è scritto). I gettoni ignoti restano testo. */
export function partiTesto(testo, campi, d) {
  const t = String(testo ?? ''), out = []; let i = 0;
  for (const g of t.matchAll(/\{([^{}\n]{1,40})\}/g)) {
    const n = g[1].trim(), c = tuttiCampi(campi).find((x) => x.k === n || x.nome.toLowerCase() === n.toLowerCase()), k = c?.k ?? (d && n in d ? n : null);
    if (!k) continue;
    if (g.index > i) out.push({ t: t.slice(i, g.index) });
    out.push({ k, m: g[0] }); i = g.index + g[0].length;
  }
  if (i < t.length) out.push({ t: t.slice(i) });
  return out;
}
export function testoCampo(el, d, lib = {}) {
  if (el.campo) return el.romano ? romano(valoreTesto(d[el.campo])) : valoreTesto(d[el.campo]);
  // M58.7: anche Design mostra i valori della carta; una cella vuota lascia vedere il gettone
  return partiTesto(el.testo, lib.campi, d).map((p) => (p.k ? ((v) => (lib.design && v === '' ? p.m : v))(valoreTesto(d?.[p.k])) : p.t)).join('');
}
/** M47.5: dove sta l'immagine del riquadro dell'arte: copre il riquadro (mai meno), ingrandita di z, spostata di dx,dy entro i bordi.
 *  r = d.ritaglio {a: larghezza/altezza dell'immagine, z, dx, dy}; restituisce anche dx,dy già limitati. */
export function copri(el, r) {
  const z = Math.max(1, r.z || 1);
  let w, h;
  if (r.a > el.w / el.h) { h = el.h * z; w = h * r.a; } else { w = el.w * z; h = w / r.a; }
  const mx = (w - el.w) / 2, my = (h - el.h) / 2;
  const dx = Math.max(-mx, Math.min(mx, r.dx || 0)), dy = Math.max(-my, Math.min(my, r.dy || 0));
  return { x: el.x - mx + dx, y: el.y - my + dy, w, h, z, dx, dy };
}
/** M53.5: le maschere dell'arte; senza maschera resta il rettangolo con gli angoli di sempre. */
export const MASCHERE = [['rettangolo', tr('d.rettangolo')], ['arrotondato', tr('d.arrotondato')], ['cerchio', tr('d.cerchio')], ['esagono', tr('d.esagono')], ['rombo', tr('d.rombo')], ['arco', tr('d.arco')]];
export function formaMaschera(el, attr = '') {
  const { x, y, w, h } = el, m = el.maschera, cx = x + w / 2, cy = y + h / 2;
  if (m === 'cerchio') return `<ellipse cx="${cx}" cy="${cy}" rx="${w / 2}" ry="${h / 2}" ${attr}/>`;
  if (m === 'esagono') return `<polygon points="${x + w * 0.25},${y} ${x + w * 0.75},${y} ${x + w},${cy} ${x + w * 0.75},${y + h} ${x + w * 0.25},${y + h} ${x},${cy}" ${attr}/>`;
  if (m === 'rombo') return `<polygon points="${cx},${y} ${x + w},${cy} ${cx},${y + h} ${x},${cy}" ${attr}/>`;
  if (m === 'arco') { const ry = Math.min(w / 2, h); return `<path d="M${x} ${y + h}V${y + ry}A${w / 2} ${ry} 0 0 1 ${x + w} ${y + ry}V${y + h}Z" ${attr}/>`; }
  const rx = m === 'rettangolo' ? 0 : m === 'arrotondato' ? el.raggio || Math.min(w, h) * 0.12 : el.raggio || 0;
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" ${attr}/>`;
}
/** il contorno di base stacca dal colore dell'elemento: inchiostro, o fondo se l'elemento è già inchiostro */
const contornoBase = (el) => (el.colore === '@testo' ? '@fondo' : '@testo');
/** M53.5: ombra, contorno e bagliore come un filtro SVG sull'elemento; null se non ne ha. */
export function effetti(el, pal, u) {
  const c = Math.max(0, Number(el.contorno) || 0), g = Math.max(0, Number(el.bagliore) || 0);
  if (!el.ombra && !c && !g) return null;
  const id = `${u}-fx-${esc(el.id)}`, m = 40 + 2 * g + c, f = [], strati = [];
  if (el.ombra) { f.push('<feGaussianBlur in="SourceAlpha" stdDeviation="6"/><feOffset dy="6" result="o1"/><feFlood flood-color="#000" flood-opacity=".4"/><feComposite in2="o1" operator="in" result="ombra"/>'); strati.push('ombra'); }
  if (g) { f.push(`<feGaussianBlur in="SourceAlpha" stdDeviation="${g / 2}" result="g1"/><feFlood flood-color="${colore(el.baglioreCol || '@accento', pal)}"/><feComposite in2="g1" operator="in" result="bagliore"/>`); strati.push('bagliore', 'bagliore'); }
  if (c) { f.push(`<feMorphology in="SourceAlpha" operator="dilate" radius="${c}" result="c1"/><feFlood flood-color="${colore(el.contornoCol || contornoBase(el), pal)}"/><feComposite in2="c1" operator="in" result="contorno"/>`); strati.push('contorno'); }
  const alto = el.h + 2 * m + (el.modoTesto === 'auto' ? H : 0);
  return { id, def: `<filter id="${id}" filterUnits="userSpaceOnUse" x="${el.x - m}" y="${el.y - m}" width="${el.w + 2 * m}" height="${alto}">${f.join('')}<feMerge>${strati.map((s) => `<feMergeNode in="${s}"/>`).join('')}<feMergeNode in="SourceGraphic"/></feMerge></filter>` };
}
/** M53.5: il corpo che fa entrare il testo nel riquadro (Adatta, fino a corpoMin) e l'altezza che gli serve al corpo pieno (Auto).
 *  shortcut: a capo stimato a parole con measureText (fuori dal browser 0,52 em a carattere), non il layout vero; se sbaglia, misurare il foreignObject. */
let ctxMisura;
const larghezze = new Map();   // M55.1: larghezza a 100 px per font e parola, scalata: misurare ogni parola a ogni corpo costava centinaia di ms
if (typeof document !== 'undefined') document.fonts?.addEventListener('loadingdone', () => larghezze.clear());   // misurate col font di ripiego finché quello vero non arriva
const fontDi = (el) => (el.font && FONTI[el.font] ? el.font : FONT);
/** M53.11: uno strato SVG di un modello (sotto, sopra, simboli) disegnato nel box dell'elemento: i colori var(--k, #hex) prendono la palette
 *  della carta (così le fazioni sono solo palette), gli id un prefisso (più carte nella stessa pagina); via script e gestori. */
export function stratoSvg(testo, el, pal, pre) {
  const m = String(testo || '').match(/<svg\b([^>]*)>([\s\S]*)<\/svg>/i);
  if (!m) return '';
  const vb = (m[1].match(/viewBox="([^"]+)"/) || [])[1] || `0 0 ${el.w} ${el.h}`;
  // gli attributi di stile della radice (fill, stroke, stroke-width…) valgono per tutto il disegno: vanno su un gruppo interno
  const radice = m[1].replace(/\s(xmlns(:\w+)?|viewBox|width|height|x|y|preserveAspectRatio|version|id|class)="[^"]*"/g, '');
  const corpo = `<g${radice}>${m[2]}</g>`.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/\son[a-z]+="[^"]*"/gi, '')
    .replace(/var\(--([a-z]+)\s*(?:,\s*([^)]+))?\)/g, (x, k, f) => pal[k] || (f || '#000').trim())
    .replace(/\bid="([^"]+)"/g, `id="${pre}-$1"`).replace(/url\(#([^)]+)\)/g, `url(#${pre}-$1)`).replace(/href="#([^"]+)"/g, `href="#${pre}-$1"`);
  return `<svg x="${el.x}" y="${el.y}" width="${el.w}" height="${el.h}" viewBox="${vb}" preserveAspectRatio="none" overflow="visible">${corpo}</svg>`;
}
/** il nome dello strato con i campi della carta: «emblema-{fazione}» → «emblema-mare» */
export const nomeStrato = (src, d) => String(src || '').replace(/\{(\w+)\}/g, (x, k) => { const v = slugify(String(d?.[k] ?? '')); return (k === 'tipo' && iconeTipo[v]) || v; });
/** I testi d'esempio dei template fuori dall'italiano (digital/componenti/modelli-en.json). Le fazioni restano: sono le chiavi delle palette. */
export const traduciEsempi = (x, EN) => typeof x === 'string' ? EN[x] ?? (/ \d+$/.test(x) && EN[x.replace(/ \d+$/, '')] ? EN[x.replace(/ \d+$/, '')] + x.match(/ \d+$/)[0] : x)
  : Array.isArray(x) ? x.map((v) => traduciEsempi(v, EN))
  : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, k === 'fazione' || k === 'valori' ? v : traduciEsempi(v, EN)])) : x;
const iconeTipo = {};   // slug inglese del tipo → slug italiano, che è il nome del file dell'icona
/** Le icone dei tipi si chiamano in italiano: dal nome inglese si torna al file. */
export const slugTipi = (valori, EN) => Object.fromEntries((valori || []).map((v) => [slugify(EN[v] || EN[v.charAt(0).toUpperCase() + v.slice(1)] || v), slugify(v)]));
let _en = null;
const esempiEn = () => (_en ||= lingua() === 'it' ? Promise.resolve({}) : fetch('/componenti/modelli-en.json').then((x) => (x.ok ? x.json() : {})).catch(() => ({})));
let _modelli = null;
/** M53.11: i file dei modelli della Collezione (slot, palette, strati e simboli), letti una volta per pagina. */
/** M58.12: la dettatura del browser (Chrome, Edge); senza, il microfono non compare */
const DETTA = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);
export function caricaModelli() {
  return (_modelli ||= (async () => {
    const modelli = {}, strati = {};
    // M54.7: i 12 della Collezione, poi i modelli dei pacchetti (un modello della Collezione in un pacchetto tiene i suoi esempi)
    const [pk, file] = await Promise.all(['/api/pacchetti', '/api/pacchetti/file'].map((u) => fetch(u).then((x) => (x.ok ? x.json() : null)).catch(() => null)));
    const leggi = (p, json) => { try { return file?.[p] ? (json ? JSON.parse(file[p]) : file[p]) : null; } catch { return null; } };
    const EN = await esempiEn(), pacchetti = traduciEsempi(pk?.pacchetti || [], EN);
    const lista = new Map(traduciEsempi(COLLEZIONE, EN).map((m) => [m.id, m]));
    for (const m of traduciEsempi(pacchetti.flatMap(modelliPacchetto), EN)) lista.set(m.id, lista.has(m.id) ? { ...m, ...lista.get(m.id) } : m);
    for (const m of lista.values()) {
      const slot = traduciEsempi(leggi(`${m.id}/slot.json`, true), EN), palette = leggi(`${m.id}/palette.json`, true);
      if (!slot) continue;
      Object.assign(iconeTipo, slugTipi(slot.icona_tipo?.valori, EN));
      modelli[m.id] = { m, slot, palette };
      for (const n of stratiModello(m, slot, palette)) { const t = leggi(`${n}.svg`); if (t) strati[n] = t; }
    }
    return { modelli, strati, pacchetti, EN, esistenti: pk?.simboli ? new Set(pk.simboli) : null };
  })());
}
export function misuraTesto(el, t) {
  const px = el.pad == null ? 20 : Math.max(0, Number(el.pad) || 0), py = el.pad == null ? 0 : px, L = Math.max(1, el.w - 2 * px), peso = el.grassetto ? 700 : el.peso || 400;
  // maiuscolo e spaziatura allargano la riga: la misura li conta, così «Adatta» rimpicciolisce abbastanza (M53.11)
  const largo = (s, x) => { if (el.maiuscolo) x = x.toUpperCase(); const sp = (Number(el.spaziatura) || 0) * s * x.length; if (typeof document === 'undefined') return x.length * s * (el.maiuscolo ? 0.64 : 0.52) + sp; const k = `${peso}|${fontDi(el)}|${x}`; if (!larghezze.has(k)) { if (larghezze.size > 50000) larghezze.clear(); ctxMisura ||= document.createElement('canvas').getContext('2d'); ctxMisura.font = `${peso} 100px '${fontDi(el)}', sans-serif`; larghezze.set(k, ctxMisura.measureText(x).width); } return larghezze.get(k) * s / 100 + sp; };
  const puro = String(t ?? '').replace(/\*\*|(?<!_)__(?!_)|\*/g, '');   // i segni da riempire (______) restano: non sono sottolineature
  const righe = (s) => puro.split('\n').reduce((n, par) => { let r = 1, w = 0; const sp = largo(s, ' ');
    for (const p of par.split(' ')) { const lw = largo(s, p); if (w && w + sp + lw > L) { r++; w = lw; } else w += (w ? sp : 0) + lw; while (w > L) { r++; w -= L; } }
    return n + r; }, 0);
  const alto = (s) => righe(s) * s * (Number(el.interlinea) || 1.25) + 2 * py, max = el.misura || 24, min = Math.min(max, Math.max(6, Number(el.corpoMin) || 12));
  const parolaLarga = (s) => puro.split(/\s+/).some((p) => largo(s, p) > L);   // una parola più larga del box si spezzerebbe: meglio rimpicciolire
  let s = max;
  while (s > min && (alto(s) > el.h || parolaLarga(s))) s -= 1;
  return { s, h: Math.ceil(alto(max)) };
}
const TRATTI = { tratteggio: (s) => ` stroke-dasharray="${s * 3} ${s * 2}"`, punti: (s) => ` stroke-dasharray="0 ${s * 2}" stroke-linecap="round"` };
const bordoEl = (el, pal) => (el.bordoW > 0 ? `<rect x="${el.x + el.bordoW / 2}" y="${el.y + el.bordoW / 2}" width="${Math.max(0, el.w - el.bordoW)}" height="${Math.max(0, el.h - el.bordoW)}" rx="${Math.max(0, (el.raggio || 0) - el.bordoW / 2)}" fill="none" stroke="${colore(el.bordo || '@testo', pal)}" stroke-width="${el.bordoW}"${TRATTI[el.tratto]?.(el.bordoW) || ''}/>` : '');
/** M53.5: con una maschera il bordo segue la forma: tratto doppio ritagliato dalla forma stessa, così resta tutto dentro. */
const bordoMaschera = (el, pal, u) => (el.maschera && el.bordoW > 0 ? `<clipPath id="${u}-b-${esc(el.id)}">${formaMaschera(el)}</clipPath>${formaMaschera(el, `fill="none" stroke="${colore(el.bordo || '@testo', pal)}" stroke-width="${2 * el.bordoW}"${TRATTI[el.tratto]?.(2 * el.bordoW) || ''} clip-path="url(#${u}-b-${esc(el.id)})"`)}` : bordoEl(el, pal));
/** M48.1: grassetto, sottolineato e corsivo su parte del testo: **così**, __così__, *così* (Ctrl+B/U/I nei campi). */
export const ricco = (t) => esc(t).replace(/\*\*(.+?)\*\*/gs, '<b style="font-weight:700">$1</b>').replace(/(?<!_)__(?!_)(.+?)(?<!_)__(?!_)/gs, '<u>$1</u>').replace(/\*(.+?)\*/gs, '<i>$1</i>');
const MARCHE = { b: '**', u: '__', i: '*' };
/** Ctrl+B/U/I: avvolge la selezione nel marcatore, o lo toglie se c'è già. */
function scorciatoieTesto(campo) {
  campo.addEventListener('keydown', (ev) => {
    const m = (ev.ctrlKey || ev.metaKey) && !ev.altKey && MARCHE[ev.key.toLowerCase()];
    if (!m) return;
    ev.preventDefault();
    const { selectionStart: a, selectionEnd: b, value: v } = campo;
    const prima = v.slice(0, a), sel = v.slice(a, b), dopo = v.slice(b);
    // **x** non va scambiato per *x* in corsivo: un * singolo conta solo se non fa parte di **
    const ha = prima.endsWith(m) && dopo.startsWith(m) && !(m === '*' && (prima.endsWith('**') || dopo.startsWith('**')) && !(prima.endsWith('***') && dopo.startsWith('***')));
    if (ha) { campo.value = prima.slice(0, -m.length) + sel + dopo.slice(m.length); campo.setSelectionRange(a - m.length, b - m.length); }
    else { campo.value = prima + m + sel + m + dopo; campo.setSelectionRange(a + m.length, b + m.length); }
    campo.dispatchEvent(new Event('input', { bubbles: true }));
  });
}
/** M51.7: la freccia come spezzata (dritta, curva quadratica, arco); la curva passa per la maniglia `piega` (frazioni del riquadro). */
export function puntiFreccia(el) {
  const { x, y, w, h } = el, v = el.variante || 'dritta';
  if (v === 'curva') {
    const { p0, m, p2 } = puntiCurva(el), c = [2 * m[0] - (p0[0] + p2[0]) / 2, 2 * m[1] - (p0[1] + p2[1]) / 2];
    return Array.from({ length: 41 }, (_, i) => { const t = i / 40, a = (1 - t) ** 2, b = 2 * t * (1 - t), q = t * t; return [a * p0[0] + b * c[0] + q * p2[0], a * p0[1] + b * c[1] + q * p2[1]]; });
  }
  if (v === 'circolare') {   // parte in alto e gira in senso orario per `arco` gradi (90-330)
    const arco = arcoFreccia(el) * Math.PI / 180, cx = x + w / 2, cy = y + h / 2, k = punta(el) / 2;
    return Array.from({ length: 49 }, (_, i) => { const t = -Math.PI / 2 + arco * i / 48; return [cx + Math.max(1, w / 2 - k) * Math.cos(t), cy + Math.max(1, h / 2 - k) * Math.sin(t)]; });
  }
  return [[x, y + h / 2], [x + w, y + h / 2]];
}
const puntiCurva = (el) => { const { x, y, w, h } = el, f = (q, du, dv) => [x + w * (q?.u ?? du), y + h * (q?.v ?? dv)]; return { p0: f(el.da, 0, 1), m: f(el.piega, 0.5, 0), p2: f(el.a, 1, 1) }; };
/** Rifà il riquadro della freccia curva attorno a tutta la curva (estremi e vertici della quadratica), così il clic e le guide la prendono intera. */
export function adattaCurva(el) {
  const { p0, m, p2 } = puntiCurva(el), c = [2 * m[0] - (p0[0] + p2[0]) / 2, 2 * m[1] - (p0[1] + p2[1]) / 2], pts = [p0, p2];
  for (const i of [0, 1]) { const den = p0[i] - 2 * c[i] + p2[i], t = den ? (p0[i] - c[i]) / den : -1; if (t > 0 && t < 1) pts.push([0, 1].map((j) => (1 - t) ** 2 * p0[j] + 2 * t * (1 - t) * c[j] + t * t * p2[j])); }
  const x = Math.min(...pts.map((p) => p[0])), y = Math.min(...pts.map((p) => p[1])), w = Math.max(1, Math.max(...pts.map((p) => p[0])) - x), h = Math.max(1, Math.max(...pts.map((p) => p[1])) - y);
  const fr = (p) => ({ u: Math.round((p[0] - x) / w * 1000) / 1000, v: Math.round((p[1] - y) / h * 1000) / 1000 });
  Object.assign(el, { x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h), da: fr(p0), piega: fr(m), a: fr(p2) });
}
const arcoFreccia = (el) => Math.min(330, Math.max(90, el.arco || 270));
const punta = (el) => Math.max(12, 4.5 * (el.spessore || 4));
function svgFreccia(el, c) {
  const s = el.spessore || 4, L = punta(el), pts = puntiFreccia(el).map((p) => [...p]);
  const capo = (tipo, fine) => {   // accorcia la linea sotto la punta e restituisce la punta
    if (!tipo || tipo === 'nessuna') return '';
    const a = fine ? pts[pts.length - 1] : pts[0], b = fine ? pts[pts.length - 2] : pts[1], n = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, dx = (a[0] - b[0]) / n, dy = (a[1] - b[1]) / n;
    const tip = [...a], bx = tip[0] - dx * L, by = tip[1] - dy * L, ox = -dy * L * 0.4, oy = dx * L * 0.4;   // larghezza 0,8 della lunghezza
    const via = tipo === 'triangolo' ? L * 0.8 : tipo === 'aperta' ? s * 0.7 : 0;
    if (via) { while (pts.length > 2 && Math.hypot((fine ? pts[pts.length - 2] : pts[1])[0] - tip[0], (fine ? pts[pts.length - 2] : pts[1])[1] - tip[1]) < via) fine ? pts.pop() : pts.shift(); const q = [tip[0] - dx * via, tip[1] - dy * via]; if (fine) pts[pts.length - 1] = q; else pts[0] = q; }
    if (tipo === 'triangolo') return `<path d="M${tip} L${bx + ox},${by + oy} L${bx - ox},${by - oy}Z" fill="${c}" stroke="${c}" stroke-width="${s / 2}" stroke-linejoin="round"/>`;
    if (tipo === 'aperta') return `<path d="M${bx + ox},${by + oy} L${tip} L${bx - ox},${by - oy}" fill="none" stroke="${c}" stroke-width="${s}" stroke-linecap="round" stroke-linejoin="round"/>`;
    return `<circle cx="${tip[0]}" cy="${tip[1]}" r="${Math.max(4, 1.25 * s + 2)}" fill="${c}"/>`;
  };
  const teste = capo(el.puntaI, false) + capo(el.puntaF ?? 'triangolo', true);
  return `<path d="M${pts.map((p) => p.join(',')).join(' L')}" fill="none" stroke="${c}" stroke-width="${s}" stroke-linecap="${el.tratteggio ? 'butt' : 'round'}" stroke-linejoin="round"${el.tratteggio ? ` stroke-dasharray="${s * 3} ${s * 2}"` : ''}/>${teste}`;
}
function svgEl(el, d, pal, lib, u) {
  el = valoriSicuri(el);
  const fx = effetti(el, pal, u), s = svgEl1(el, d, pal, lib, u, fx?.id);
  return fx && s ? fx.def + s : s;
}
function svgEl1(el, d, pal, lib, u, fid) {
  const cx = el.x + el.w / 2, cy = el.y + el.h / 2, fl = el.capoX || el.capoY ? ` translate(${cx} ${cy}) scale(${el.capoX ? -1 : 1} ${el.capoY ? -1 : 1}) translate(${-cx} ${-cy})` : '';   // M54.6: capovolgi attorno al centro
  const trA = `${el.rot || fl ? ` transform="${el.rot ? `rotate(${el.rot} ${cx} ${cy})` : ''}${fl}"` : ''} opacity="${el.opacita ?? 1}" data-el="${esc(el.id)}"${fid ? ` filter="url(#${fid})"` : ''}`;
  const c = colore(el.colore, pal);
  if (el.tipo === 'riquadro' || (el.tipo === 'forma' && el.forma !== 'ellisse')) {
    const gid = `${u}-g-${esc(el.id)}`, attr = `fill="${el.sfuma ? `url(#${gid})` : c}" stroke="${colore(el.bordo, pal)}" stroke-width="${el.bordo ? el.spessore || 3 : 0}"${trA}`;
    const grad = el.sfuma ? `<linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c}" stop-opacity="0"/><stop offset="1" stop-color="${c}" stop-opacity=".92"/></linearGradient>` : '';
    if (el.coda) { const k = el.h * 0.35, cy = el.y + el.h / 2; return `${grad}<polygon points="${el.x},${el.y} ${el.x + el.w},${el.y} ${el.x + el.w - k},${cy} ${el.x + el.w},${el.y + el.h} ${el.x},${el.y + el.h} ${el.x + k},${cy}" ${attr}/>`; }   // M53.6: coda di rondine
    return `${grad}<rect x="${el.x}" y="${el.y}" width="${el.w}" height="${el.h}" rx="${el.raggio || 0}" ${attr}/>`;
  }
  if (el.tipo === 'forma') return `<ellipse cx="${el.x + el.w / 2}" cy="${el.y + el.h / 2}" rx="${el.w / 2}" ry="${el.h / 2}" fill="${c}" stroke="${colore(el.bordo, pal)}" stroke-width="${el.bordo ? el.spessore || 3 : 0}"${trA}/>`;
  if (el.tipo === 'freccia') return `<g${trA}><rect x="${el.x}" y="${el.y}" width="${el.w}" height="${el.h}" fill="transparent"/>${svgFreccia(el, c)}</g>`;
  if (el.tipo === 'ripeti') {
    const [k, id] = String(el.icona || '').split(':'), v = k === 'costo' ? lib.costi?.[id] : null, sim = k === 'simbolo' ? lib.simboli?.[id] : null;
    const una = (p) => (v ? `<image href="/componenti/costi/${esc(v.file)}" x="${p.x}" y="${p.y}" width="${p.s}" height="${p.s}" opacity="${p.alfa}"/>`
      : `<svg x="${p.x}" y="${p.y}" width="${p.s}" height="${p.s}" viewBox="0 0 24 24" overflow="visible" opacity="${p.alfa}" fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${sim?.corpo || '<path d="M12 2l3 7h7l-5.5 4.5 2 7.5L12 16.5 5.5 21l2-7.5L2 9h7z"/>'}</svg>`);
    return `<g${trA}><rect x="${el.x}" y="${el.y}" width="${el.w}" height="${el.h}" fill="transparent"/>${iconeRipetute(el, d, lib.design).map(una).join('')}</g>`;
  }
  if (el.tipo === 'simbolo') return `<g${trA}><rect x="${el.x}" y="${el.y}" width="${el.w}" height="${el.h}" fill="transparent"/><svg x="${el.x}" y="${el.y}" width="${el.w}" height="${el.h}" viewBox="0 0 24 24" overflow="visible" fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${lib.simboli?.[el.simbolo]?.corpo || ''}</svg></g>`;
  if (['zona', 'tracciato', 'spazio'].includes(el.tipo)) return svgOggetto(el, c, colore(el.bordo, pal), trA, { esporta: lib.esporta, formatoCarta: el.carta, icona: el.tipo === 'spazio' && lib.costi?.[el.risorsa] ? `/componenti/costi/${lib.costi[el.risorsa].file}` : '' });   // M57.8b
  if (el.tipo === 'linea') return `<g${trA}><rect x="${el.x}" y="${el.y}" width="${el.w}" height="${el.h}" fill="transparent"/><line x1="${el.x}" y1="${el.y + el.h / 2}" x2="${el.x + el.w}" y2="${el.y + el.h / 2}" stroke="${c}" stroke-width="${el.spessore || 3}"/></g>`;
  if (el.tipo === 'immagine') {
    const src = el.campo === 'illustrazione' ? d.illustrazione : el.campo ? d[el.campo] : el.src;   // M53.1: o un campo immagine del mazzo
    if (!src && lib.esporta) return `<g${trA}><rect x="${el.x}" y="${el.y}" width="${el.w}" height="${el.h}" fill="transparent"/>${bordoEl(el, pal)}</g>`;   // senza illustrazione: nel file niente segnaposto
    if (!src) { const cx = el.x + el.w / 2, cy = el.y + el.h / 2, k = Math.min(1, el.w / 300, el.h / 200);   // M47.5: il riquadro vuoto invita a trascinarci un'immagine
      return `<g${trA}>${formaMaschera(el, 'fill="#E6E6EA"')}<g transform="translate(${cx} ${cy - 22 * k}) scale(${2.2 * k})" fill="none" stroke="#8A8A93" stroke-width="1.6" stroke-linejoin="round"><rect x="-11" y="-9" width="22" height="18" rx="2"/><circle cx="-4" cy="-3" r="2"/><path d="M-11 6 L-3 -1 L3 4 L6 1 L11 5"/></g><text x="${cx}" y="${cy + 40 * k}" text-anchor="middle" dominant-baseline="middle" font-family="${FONT}" font-size="${Math.round(22 * k)}" fill="#6B6B73">${tr('d.trascina_un_immagine')}</text>${bordoMaschera(el, pal, u)}</g>`; }
    const q = el.campo === 'illustrazione' && d.ritaglio?.a ? copri(el, d.ritaglio) : null, rg = el.regola;   // M54.6: Regola = filtri in percentuale (100 = invariato), sfocatura in px
    const flt = rg ? ` style="filter:brightness(${(rg.luminosita ?? 100) / 100}) contrast(${(rg.contrasto ?? 100) / 100}) saturate(${(rg.saturazione ?? 100) / 100})${rg.sfocatura ? ` blur(${rg.sfocatura}px)` : ''}"` : '';
    return `<g${trA}><clipPath id="${u}-${esc(el.id)}">${formaMaschera(el)}</clipPath>${q ? `<image href="${esc(src)}" x="${q.x}" y="${q.y}" width="${q.w}" height="${q.h}" preserveAspectRatio="none"${flt} clip-path="url(#${u}-${esc(el.id)})"/>` : `<image href="${esc(src)}" x="${el.x}" y="${el.y}" width="${el.w}" height="${el.h}" preserveAspectRatio="${el.adatta === 'allunga' ? 'none' : `xMidYMid ${el.adatta === 'intera' ? 'meet' : 'slice'}`}"${flt} clip-path="url(#${u}-${esc(el.id)})"/>`}${bordoMaschera(el, pal, u)}</g>`;
  }
  if (el.tipo === 'strato') {
    const t = lib.strati?.[nomeStrato(el.src, d)];
    if (!t) return '';
    if (el.ripeti) {   // M53.11: un simbolo per punto del campo (il costo come gettoni), quadrati alti quanto il box, in fila
      const v = d?.[el.ripeti], n = Math.max(0, Math.min(10, Math.floor(Number(v && typeof v === 'object' ? v.v : v) || 0))), s = el.h, passo = s * 1.1, tot = n ? s + (n - 1) * passo : 0;
      const x0 = el.allinea === 'right' ? el.x + el.w - tot : el.allinea === 'center' ? el.x + (el.w - tot) / 2 : el.x;
      return `<g${trA}>${Array.from({ length: n }, (_, i) => stratoSvg(t, { x: x0 + i * passo, y: el.y, w: s, h: s }, pal, `${u}-${esc(el.id)}-${i}`)).join('')}</g>`;
    }
    return `<g${trA}>${stratoSvg(t, el, pal, `${u}-${esc(el.id)}`)}</g>`;
  }
  if (el.tipo === 'testo') {
    const t = testoCampo(el, d, lib), mt = el.modoTesto, mis = mt === 'adatta' || mt === 'auto' ? misuraTesto(el, t) : null;
    const corpo = mt === 'adatta' ? mis.s : el.misura || 24, hh = mt === 'auto' ? Math.max(el.h, mis.h) : el.h, box = { ...el, h: hh };
    const st = `font-family:'${fontDi(el)}',sans-serif;font-size:${corpo}px;font-weight:${el.grassetto ? 700 : el.peso || 400};${el.corsivo ? 'font-style:italic;' : ''}${el.maiuscoletto ? 'font-variant:small-caps;letter-spacing:.04em;' : ''}${el.maiuscolo ? 'text-transform:uppercase;' : ''}${el.spaziatura ? `letter-spacing:${Number(el.spaziatura)}em;` : ''}${el.sottolineato || el.barrato ? `text-decoration:${[el.sottolineato && 'underline', el.barrato && 'line-through'].filter(Boolean).join(' ')};` : ''}color:${c};text-align:${el.allinea || 'left'};line-height:${Number(el.interlinea) || 1.25};display:flex;flex-direction:column;justify-content:${el.vallinea === 'alto' ? 'flex-start' : el.vallinea === 'basso' ? 'flex-end' : 'center'};width:${el.w}px;height:${hh}px;padding:${el.pad == null ? '0 20px' : `${Math.max(0, Number(el.pad) || 0)}px`};box-sizing:border-box;overflow:hidden;white-space:pre-wrap;word-wrap:break-word;margin:0`;
    return `<g${trA}><rect x="${el.x}" y="${el.y}" width="${el.w}" height="${hh}" rx="${el.raggio || 0}" fill="${el.sfondo ? colore(el.sfondo, pal) : 'transparent'}"/>${bordoEl(box, pal)}<foreignObject x="${el.x}" y="${el.y}" width="${el.w}" height="${hh}"><div xmlns="http://www.w3.org/1999/xhtml" style="${st}"><span${el.segna69 && /^[69]$/.test(t.trim()) ? ((k) => ` style="background:linear-gradient(currentColor,currentColor) no-repeat 50% 100%/60% ${k}px;padding-bottom:${k}px;line-height:1;align-self:${el.allinea === 'center' ? 'center' : el.allinea === 'right' ? 'flex-end' : 'flex-start'}"`)(Math.max(2, Math.round(corpo * 0.04))) : ''}>${ricco(t)}</span></div></foreignObject></g>`;
  }
  if (el.tipo === 'stat') {
    const s = d[el.campo];
    if (!s?.on) return `<g${trA}><rect x="${el.x}" y="${el.y}" width="${el.w}" height="${el.h}" fill="transparent"/></g>`;
    return `<g${trA}><path d="${forme[el.forma] || forme.scudo}" transform="translate(${el.x} ${el.y}) scale(${el.w / 100} ${el.h / 100})" fill="${c}" stroke="${pal.testo}" stroke-width="${300 / el.w}"/><text x="${el.x + el.w / 2}" y="${el.y + el.h * (el.forma === 'spada' ? 0.4 : 0.48)}" text-anchor="middle" dominant-baseline="central" font-family="${FONT}" font-weight="600" font-size="${el.h * (el.forma === 'spada' ? 0.36 : 0.42)}" fill="${pal.fondo}">${esc(String(s.v ?? 0))}</text></g>`;
  }
  if (el.tipo === 'costo') {
    // M57.3: l'Insieme di icone legge la sua colonna (Lista di icone [{simbolo, n}] o Icona "simbolo"); senza campo, il Costo
    const cv = d[el.campo || 'costo'], lista = typeof cv === 'string' ? (cv ? [{ simbolo: cv, n: 1 }] : []) : Array.isArray(cv) ? cv : [];
    const r = el.h / 2, simboli = lista.flatMap((x) => Array.from({ length: Math.min(el.max || 6, x.n || 1) }, () => x.simbolo));
    // M58.12 (richiesta 31 §8.5): oltre 4 icone in uno spazio di colonna si passa al Conteggio, un'icona e «×5» per simbolo
    const conta = el.campo && el.campo !== 'costo' || !d.numero ? lista.reduce((a, x) => a + (x.n || 1), 0) > 4 : false;
    // D11: una cornice con i posti dei costi (centro x,y e diametro d): una moneta per posto, in ordine, senza disco scuro
    if (Array.isArray(el.posti)) return `<g${trA}><rect x="${el.x}" y="${el.y}" width="${el.w}" height="${el.h}" fill="transparent"/>${simboli.slice(0, el.posti.length).map((s, i) => { const p = el.posti[i], v = iconaCosto(lib, s); return `<image href="${esc(v ? `/componenti/costi/${v.file}` : '')}" x="${p.x - p.d / 2}" y="${p.y - p.d / 2}" width="${p.d}" height="${p.d}"/>`; }).join('')}</g>`;
    const n = el.campo && el.campo !== 'costo' ? 0 : Number(d.numero) || 0;
    const pezzi = [];
    if (n || (!simboli.length && (!el.campo || el.campo === 'costo'))) pezzi.push((cx) => `<circle cx="${cx + r}" cy="${el.y + r}" r="${r - 3}" fill="${pal.accento}" stroke="${pal.testo}" stroke-width="5"/>${n ? `<text x="${cx + r}" y="${el.y + r}" text-anchor="middle" dominant-baseline="central" font-family="${FONT}" font-weight="600" font-size="${el.h * 0.55}" fill="${pal.testo}">${n}</text>` : ''}`);
    const lato = simboli.length && n ? el.h * 0.62 : el.h * 0.8;
    const tinta = el.tinta ? colore(d[el.tinta] || el.tinta, pal) : '';
    const ic = (s, cx) => { const v = iconaCosto(lib, s), y = el.y + (el.h - lato) / 2, img = `<image href="${esc(v ? `/componenti/costi/${v.file}` : '')}" x="${cx}" y="${y}" width="${lato}" height="${lato}"/>`;
      if (!tinta || !/^#|^rgb/.test(tinta)) return img;
      const mid = `${u}-t-${esc(el.id)}-${Math.round(cx)}`;   // M62.28: l'icona tinta del colore del seme
      return `<g style="isolation:isolate">${img}<mask id="${mid}" style="mask-type:alpha">${img}</mask><rect x="${cx}" y="${y}" width="${lato}" height="${lato}" fill="${tinta}" mask="url(#${mid})" style="mix-blend-mode:multiply"/></g>`; };   // il disegno resta, il colore lo tinge
    const extra = [];
    if (conta) for (const x of lista) { const t = `×${x.n || 1}`, tw = lato * 0.62 * t.length; extra.push(lato + tw + 4); pezzi.push((cx) => `${ic(x.simbolo, cx)}<text x="${cx + lato + 4}" y="${el.y + el.h / 2}" dominant-baseline="central" font-family="Inter, sans-serif" font-weight="700" font-size="${lato * 0.8}" fill="${pal.testo}">${t}</text>`); }
    else for (const s of simboli) pezzi.push((cx) => ic(s, cx));
    const k0 = pezzi.length - (conta ? lista.length : simboli.length);
    const larghi = pezzi.map((_, i) => (i === 0 && (n || !simboli.length) ? el.h : i >= k0 && conta ? extra[i - k0] : lato) + 6);
    const tot = larghi.reduce((a, b) => a + b, 0) - 6;
    let cx = el.allinea === 'right' ? el.x + el.w - tot : el.allinea === 'center' ? el.x + (el.w - tot) / 2 : el.x;
    const out = pezzi.map((p, i) => { const s = p(cx); cx += larghi[i]; return s; }).join('');
    // la pillola dietro le icone (spazio risorse sopra l'arte, come genera/risorse.mjs)
    const x0 = el.allinea === 'right' ? el.x + el.w - tot : el.allinea === 'center' ? el.x + (el.w - tot) / 2 : el.x, pad = el.h * 0.18;
    const pill = el.fondo === 'pillola' && pezzi.length ? `<rect x="${x0 - pad}" y="${el.y}" width="${tot + 2 * pad}" height="${el.h}" rx="${el.h / 2}" fill="${pal.fondo || '#FFFFFF'}" opacity="0.92"/>` : '';
    return `<g${trA}><rect x="${el.x}" y="${el.y}" width="${el.w}" height="${el.h}" fill="transparent"/>${pill}${out}</g>`;
  }
  return '';
}
const FRECCE = [['dritta', tr('d.dritta'), '<path d="M4 12h15m-4-4 4 4-4 4"/>'], ['curva', tr('x.carte.fr_curva'), '<path d="M4 18Q12 2 19 15m-4.8-.6 4.8.6.9-4.7"/>'], ['doppia', tr('x.carte.fr_doppia'), '<path d="M5 12h14M8 8l-4 4 4 4m8-8 4 4-4 4"/>'], ['circolare', tr('x.carte.fr_circolare'), '<path d="M12 4a8 8 0 1 1-8 8m-3-3 3 3 3-3"/>']];
const PUNTE = [['nessuna', tr('d.nessuna')], ['triangolo', tr('d.triangolo')], ['aperta', tr('d.aperta')], ['tonda', tr('d.tonda')]];
const nuovaFreccia = (v) => ({ tipo: 'freccia', variante: v, colore: '@testo', spessore: 4, puntaI: v === 'doppia' ? 'triangolo' : 'nessuna', puntaF: 'triangolo', ...(v === 'circolare' ? { x: 235, y: 360, w: 160, h: 160, arco: 270 } : v === 'curva' ? { x: 165, y: 380, w: 300, h: 120, piega: { u: 0.5, v: 0 } } : { x: 165, y: 420, w: 300, h: 40 }) });
/** La maniglia tonda della freccia curva (il punto di mezzo della curva) o circolare (la fine dell'arco). */
function manigliaFreccia(e, k) {
  if (e.tipo !== 'freccia' || (e.variante !== 'curva' && e.variante !== 'circolare')) return '';
  const pts = puntiFreccia(e), [x, y] = e.variante === 'curva' ? pts[20] : pts[pts.length - 1];
  return `<circle cx="${x}" cy="${y}" r="${7 * k}" class="ce-maniglia ce-man-freccia" data-freccia-man stroke-width="${k * 1.2}" style="cursor:grab"/>`;
}
/** La carta intera. abbondanza: gli elementi che toccano il bordo escono di 3 mm, per la stampa. */
export function svgCarta(elementi, d, pal, lib, { abbondanza = false, extra = '', classe = '', formato, angoli = false } = {}) {
  const { w: W, h: H } = dimFormato(formato);   // M53.6: poker, tarocco o orizzontale
  if (pal?.simbolo && d?.__simbolo === undefined) d = { ...d, __simbolo: pal.simbolo };   // M71.3: il simbolo del valore (Controllo colori), come un campo
  // dopo M54.4: arte vuota con del testo sopra → il segnaposto nei colori della palette (come le miniature), così un titolo chiaro resta leggibile (anche in Anteprima, dove l'arte vuota sparirebbe)
  const arte = !d?.illustrazione && !lib.esporta && elementi.find((e) => !e.nascosto && e.tipo === 'immagine' && e.campo === 'illustrazione');
  if (arte && elementi.some((e) => !e.nascosto && e.tipo === 'testo' && e.x < arte.x + arte.w && e.x + e.w > arte.x && e.y < arte.y + arte.h && e.y + e.h > arte.y)) d = { ...d, illustrazione: segnaposto(pal) };
  if (lib.design) {
    // M57.5 (richiesta 32 §4): in Design un testo senza valore mostra il nome della sua colonna, in corsivo attenuato ma leggibile;
    // gli altri elementi vuoti (icone, numeri) mostrano il valore d'esempio al 40%. In Anteprima e in stampa spariscono.
    const vuoto = (e) => e.campo && campoVuoto(d?.[e.campo]);
    if (elementi.some(vuoto)) {
      d = { ...d };
      elementi = elementi.map((e) => {
        if (!vuoto(e)) return e;
        if (e.tipo === 'testo') { d[`__vuoto_${e.campo}`] = nomeCampo(e.campo, lib.campi || []); return { ...e, campo: `__vuoto_${e.campo}`, corsivo: true, opacita: (e.opacita ?? 1) * 0.6, soloSePieno: false }; }
        if (campoVuoto(DATI0[e.campo])) return e;
        d[e.campo] = DATI0[e.campo];
        return { ...e, opacita: (e.opacita ?? 1) * 0.4 };
      });
    }
  }
  elementi = elementi.filter((e) => !e.nascosto).flatMap((e) => {
    if (!e.campo || !campoVuoto(d?.[e.campo]) || !(e.soloSePieno || lib.nascondiVuoti)) return [e];
    return lib.design && e.soloSePieno ? [{ ...e, opacita: (e.opacita ?? 1) * 0.3 }] : lib.design ? [e] : [];
  });
  const els = abbondanza ? elementi.map((e) => {
    const x = copia(e);
    if (x.x <= 0) { x.w += ABB - x.x; x.x = -ABB; }
    if (x.y <= 0) { x.h += ABB - x.y; x.y = -ABB; }
    if (x.x + x.w >= W) x.w = W + ABB - x.x;
    if (x.y + x.h >= H) x.h = H + ABB - x.y;
    return x;
  }) : elementi;
  const u = `c${Math.random().toString(36).slice(2, 8)}`;   // id unici: più carte nella stessa pagina
  const vb = abbondanza ? `${-ABB} ${-ABB} ${W + 2 * ABB} ${H + 2 * ABB}` : `0 0 ${W} ${H}`;
  // angoli: solo a video (tela e miniature) la carta ha gli angoli tondi; salvataggio, PNG, PDF e Stampa restano a spigolo vivo, identici a prima (decisione del proprietario, 2026-12-03)
  const tondi = angoli && !abbondanza ? ` clip-path="url(#${u})"` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" class="${classe}">${abbondanza ? '' : `<clipPath id="${u}"><rect width="${W}" height="${H}" rx="18"/></clipPath>`}<rect x="${abbondanza ? -ABB : 0}" y="${abbondanza ? -ABB : 0}" width="${abbondanza ? W + 2 * ABB : W}" height="${abbondanza ? H + 2 * ABB : H}" fill="#FFFFFF"${tondi}/><g${abbondanza ? '' : tondi}>${els.map((e) => svgEl(e, d, pal, lib, u)).join('')}</g>${extra}</svg>`;
}

/* ---------- esportazione: SVG → canvas → PNG / JPEG / PDF ---------- */
const comeDataURL = (blob) => new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(blob); });
const _facce = {};
/** I font dentro l'SVG da rasterizzare: quello dell'editor sempre, gli altri (M53.11) se l'SVG li usa. */
async function fontCss(svg = '') {
  const usati = Object.keys(FONTI).filter((n) => n === FONT || svg.includes(`'${n}'`));
  const dati = async (u) => { const r = await fetch(u); return r.ok ? comeDataURL(await r.blob()) : ''; };
  return (await Promise.all(usati.map((n) => (_facce[n] ||= (async () => { const urls = []; const css = facceFont(n, (u) => { urls.push(u); return `@@${urls.length - 1}@@`; }); const d = await Promise.all(urls.map(dati)); return css.filter((c, i) => d[i]).map((c) => c.replace(/@@(\d+)@@/, (x, i) => d[i])).join(''); })())))).join('');
}
/** Tutti gli href esterni diventano data URL e il font va dentro: così l'SVG si disegna su un canvas senza risorse esterne. */
const _datiLib = new Map();
async function svgAutonomo(svg) {
  const hrefs = [...new Set([...svg.matchAll(/href="([^"]+)"/g)].map((m) => m[1]).filter((h) => h && !h.startsWith('data:') && !h.startsWith('#')))];
  const mappa = {};
  await Promise.all(hrefs.map(async (h) => {
    if (_datiLib.has(h)) { mappa[h] = _datiLib.get(h); return; }
    try { const r = await fetch(h.replace(/&amp;/g, '&')); if (r.ok) mappa[h] = await comeDataURL(await r.blob()); } catch { /* resta il riferimento: l'immagine manca */ }
    // M58.16: le icone della libreria non cambiano mentre si lavora; le immagini del gioco sì (stesso nome, file nuovo), quelle si rileggono
    if (mappa[h] && h.startsWith('/componenti/')) _datiLib.set(h, mappa[h]);
  }));
  let out = svg.replace(/href="([^"]+)"/g, (m, h) => (mappa[h] ? `href="${mappa[h]}"` : m));
  return out.replace(/^<svg([^>]*)>/, `<svg$1><style>${await fontCss(svg)}</style>`);
}
export async function rasterizza(svg, px, tipo = 'image/jpeg', comeBlob = false) {
  const s = await svgAutonomo(svg);
  const vb = s.match(/viewBox="([^"]+)"/)[1].split(' ').map(Number);
  const w = px, h = Math.round(px * vb[3] / vb[2]);
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(s.replace(/^<svg /, `<svg width="${w}" height="${h}" `))}`;
  await img.decode();
  const cv = Object.assign(document.createElement('canvas'), { width: w, height: h });
  const cx = cv.getContext('2d');
  if (tipo === 'image/jpeg') { cx.fillStyle = '#FFFFFF'; cx.fillRect(0, 0, w, h); }
  cx.drawImage(img, 0, 0, w, h);
  const blob = await new Promise((ok) => cv.toBlob(ok, tipo, 0.92));
  return comeBlob ? blob : comeDataURL(blob);   // M55.1: toBlob codifica fuori dal thread principale (toDataURL lo bloccava al Salva)
}
/** PDF da stampa: una pagina con la carta più 3 mm di abbondanza, 10 mm di margine e i crocini di taglio. */
export function pdfDaJpeg(jpegDataURL, pxW, pxH, TW = 63, TH = 88) {
  const mm = 72 / 25.4, M = 10, B = 3;
  const pw = (TW + 2 * B + 2 * M) * mm, ph = (TH + 2 * B + 2 * M) * mm;
  const bin = atob(jpegDataURL.slice(jpegDataURL.indexOf(',') + 1));
  const jpeg = Uint8Array.from(bin, (ch) => ch.charCodeAt(0));
  const f = (v) => v.toFixed(2);
  const x0 = (M + B) * mm, y0 = (M + B) * mm, x1 = (M + B + TW) * mm, y1 = (M + B + TH) * mm, l = (M - 2) * mm;
  const segni = [[x0, 0, x0, l], [x1, 0, x1, l], [x0, ph - l, x0, ph], [x1, ph - l, x1, ph], [0, y0, l, y0], [0, y1, l, y1], [pw - l, y0, pw, y0], [pw - l, y1, pw, y1]];
  const contenuto = `q ${f((TW + 2 * B) * mm)} 0 0 ${f((TH + 2 * B) * mm)} ${f(M * mm)} ${f(M * mm)} cm /Im0 Do Q\n0.25 w 0 G\n${segni.map(([a, b, c, d]) => `${f(a)} ${f(b)} m ${f(c)} ${f(d)} l S`).join('\n')}\n`;
  const enc = new TextEncoder();
  const pezzi = [];
  const offs = [];
  let n = 0;
  const add = (x) => { const b = typeof x === 'string' ? enc.encode(x) : x; pezzi.push(b); n += b.length; };
  add('%PDF-1.4\n%\xC0\xC1\n');
  const obj = (i, testa, flusso) => { offs[i] = n; add(`${i} 0 obj\n${testa}\n`); if (flusso) { add('stream\n'); add(flusso); add('\nendstream\n'); } add('endobj\n'); };
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  obj(3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${f(pw)} ${f(ph)}] /TrimBox [${f(x0)} ${f(y0)} ${f(x1)} ${f(y1)}] /BleedBox [${f(M * mm)} ${f(M * mm)} ${f(pw - M * mm)} ${f(ph - M * mm)}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`);
  obj(4, `<< /Type /XObject /Subtype /Image /Width ${pxW} /Height ${pxH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>`, jpeg);
  const cb = enc.encode(contenuto);
  obj(5, `<< /Length ${cb.length} >>`, cb);
  const xref = n;
  add(`xref\n0 6\n0000000000 65535 f \n${offs.slice(1).map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(pezzi, { type: 'application/pdf' });
}
const scarica = (href, nome) => { const a = Object.assign(document.createElement('a'), { href, download: nome }); document.body.append(a); a.click(); a.remove(); };

/* ---------- librerie D12/D13 ---------- */
export async function librerie() {
  const [c, r] = await Promise.all([fetch('/componenti/costi/costi.json').then((x) => (x.ok ? x.json() : {})).then(loc).catch(() => ({})), fetch('/componenti/risorse/risorse.json').then((x) => (x.ok ? x.json() : {})).then(loc).catch(() => ({}))]);
  // M47.2: in ordine alfabetico (a pari nome prima la base, poi gli stili)
  const ordina = (a) => [...a].sort((x, y) => String(x.nome).localeCompare(String(y.nome), 'it') || !!x.stile - !!y.stile || String(x.stile || '').localeCompare(String(y.stile || '')));
  const s = await fetch('/componenti/simboli/simboli.json').then((x) => (x.ok ? x.json() : {})).then(loc).catch(() => ({}));
  const corpo = (id) => fetch(`/componenti/simboli/${id}.svg`).then((x) => (x.ok ? x.text() : '')).then((t) => t.replace(/^[\s\S]*?<svg[^>]*>|<\/svg>\s*$/g, '')).catch(() => '');
  const simboli = Object.fromEntries(await Promise.all((s.voci || []).map(async (v) => [v.id, { ...v, corpo: await corpo(v.id) }])));
  // icone a tema (stesso id, «stile» diverso): l'id resta la generica, la variante è «<id>--<stile>»; senza generica l'id prende la prima variante
  const costi = Object.fromEntries(ordina(c.costi || []).map((v) => [v.stile ? `${v.id}--${v.stile}` : v.id, v]));
  for (const v of c.costi || []) costi[v.id] ||= v;
  const mat = await fetch('/componenti/interfacce/materiali.json').then((x) => (x.ok ? x.json() : {})).catch(() => ({}));   // M76.4: assente nel repo pubblico
  return { costi, risorse: ordina(r.risorse || []), materiali: (loc(mat).materiali || []).filter((v) => !v.bozza), simboli, ...(({ strati, esistenti }) => ({ strati, esistenti }))(await caricaModelli()) };
}
async function tuttiTemplate(api) {
  const [mazzi, salvati, basi, cornici] = await Promise.all([fetch('/componenti/mazzi/mazzi.json').then((x) => x.json()).then(loc).catch(() => ({})), api('/api/carte-editor/template').catch(() => ({ template: [] })), api('/api/stili/basi').catch(() => ({ basi: [] })), fetch('/componenti/carte/cornici/cornici.json').then((x) => (x.ok ? x.json() : {})).then(loc).catch(() => ({}))]);
  const stili = new Set(basi.basi.map((b) => b.id));
  const { modelli } = await caricaModelli();
  const out = { ...traduciEsempi(copia(ARCHETIPI), await esempiEn()), ...Object.fromEntries(Object.values(modelli).map(({ m, slot, palette }) => [`coll-${m.id}`, modelloTemplate(m, slot, palette)])), ...copia(TPL) };
  for (const m of mazzi.mazzi || []) if (stili.has(m.id) && m.base) out[`stile-${m.id}`] = tplStile(m);
  // M47.6: le cornici di carta del catalogo (Magic, Minimale, …), misurate dal motore (strumenti/cornici.gd); un'illustrazione a tutta carta
  // coprirebbe la cornice: lì il riquadro dell'illustrazione non c'è, lo aggiunge il designer
  for (const [id, c] of Object.entries(cornici.cornici || {})) {
    const L = { ...c.layout };
    if (L.arte && L.arte.w * L.arte.h > W * H * 0.7) delete L.arte;
    out[`cornice-${id}`] = { nome: c.nome, elementi: [{ id: 'base', tipo: 'immagine', src: `/componenti/carte/cornici/${c.file}`, x: 0, y: 0, w: W, h: H, bloccato: true }, ...elementiLayout(L)] };
  }
  for (const t of salvati.template) out[`salvato-${t.id}`] = { nome: t.nome, elementi: t.elementi, palette: t.palette, salvato: true };
  return out;
}

/** D11: le carte d'esempio di un pacchetto di stile (template-giochi/stile-<id>/esempi.json, arte in esempi/) disegnate
 *  con il template dello stile, come le fa l'editor. Senza esempi o senza template: stringa vuota. */
export async function esempiStile(id, api) {
  const base = `/template-giochi/stile-${encodeURIComponent(id)}/`;
  const es = await fetch(`${base}esempi.json`).then((x) => (x.ok ? x.json() : null)).catch(() => null);
  if (!es?.carte?.length) return '';
  const [lib, tpl] = await Promise.all([librerie(), tuttiTemplate(api)]);
  const t = tpl[`stile-${id}`];
  if (!t) return '';
  const pal = { ...PAL0, ...Object.fromEntries(Object.entries(t.palette || {}).filter(([, v]) => v)) };
  return es.carte.map((c) => `<figure class="mazzo-esempio">${svgCarta(t.elementi, { ...copia(DATI0), ...c, attacco: { on: false, v: 0 }, difesa: { on: false, v: 0 }, illustrazione: c.arte ? base + c.arte : '' }, pal, lib, { angoli: true })}<figcaption>${esc(c.nome || '')}</figcaption></figure>`).join('');
}

/* ---------- la cartella Carte di Crea asset 2D ---------- */
export async function cartellaCarte(box, D, giochi) {
  const { api, enc, raw, mini } = D;
  let g = sessionStorage.getItem('reiner.carte.gioco') || giochi[0]?.slug || '';
  if (!giochi.some((x) => x.slug === g)) g = giochi[0]?.slug || '';
  const paint = async () => {
    const dati = g ? await api(`/api/carte-editor?g=${enc(g)}`).catch(() => ({ carte: [], progetti: {} })) : { carte: [], progetti: {} };
    box.innerHTML = `<div class="row ce-cartella-testa"><a class="btn ink" href="#/crea/2d/carte/${enc(g)}/nuova">${tr('d.nuova')}</a>
      ${giochi.length > 1 ? `<label class="hint">${tr('d.gioco')} <select class="pill" data-gioco>${giochi.map((x) => `<option value="${esc(x.slug)}"${x.slug === g ? ' selected' : ''}>${esc(x.nome || x.slug)}</option>`).join('')}</select></label>` : ''}
      <span class="spacer"></span>${dati.carte.length ? `<a class="btn ghost small" href="#/crea/2d/carte/${enc(g)}/nuova/mazzo">${tr('d.ispeziona_il_mazzo')}</a>` : ''}</div>
      ${dati.carte.length ? `<div class="ce-griglia">${dati.carte.map((c) => `<a class="ce-mini" href="#/crea/2d/carte/${enc(g)}/${enc(c.id)}"><div class="ce-mini-img">${c.immagine ? `<img src="${mini(`${raw(g, c.immagine)}`)}" alt="" loading="lazy">` : `<span>${esc(c.nome)}</span>`}${c.retro ? `<img class="ce-retro" src="${mini(raw(g, c.retro))}" alt="${tr('d.retro')}" loading="lazy"><span class="ce-badge-2" title="${tr('d.due_facce')}">2</span>` : ''}</div><b>${esc(c.nome)}</b><span class="mono">×${c.copie}</span></a>`).join('')}</div>`
        : `<div class="mp-vuoto">${tr('d.le_carte_del_gioco_appariranno_qui_crea_')}</div>`}`;
    box.querySelector('[data-gioco]')?.addEventListener('change', (e) => { g = e.target.value; sessionStorage.setItem('reiner.carte.gioco', g); paint(); });
  };
  await paint();
}

/** M58.16/M58.7: le carte segnate «immagineDaRifare» (l'editor si è chiuso prima della quiete) si rifanno prima della Digital,
 *  come salvaRiga(id, true) nell'editor: il fronte col suo design, a 300 dpi. avviso(n) parte solo se ce n'è almeno una. Restituisce quante. */
export async function rifaiCarteSegnate(g, { api, enc, raw }, avviso) {
  const base = await api(`/api/carte-editor?g=${enc(g)}`);
  const ids = Object.keys(base.progetti || {}).filter((id) => base.progetti[id]?.immagineDaRifare && base.carte.some((c) => c.id === id));
  if (!ids.length) return 0;
  avviso?.(ids.length);
  const [lib, tpl, gj] = await Promise.all([librerie(), tuttiTemplate(api), fetch(raw(g, 'gioco.json')).then((r) => r.json()).catch(() => ({}))]);
  lib.tema = typeof gj.tema === 'string' ? gj.tema : '';
  const mazzo = { palette: {}, campi: [], ...base.mazzo };
  lib.campi = mazzo.campi;
  for (const id of ids) {
    const p = base.progetti[id];
    const v = mazzo.design?.fronti?.length ? designPer(mazzo.design.fronti, p.dati) : p.versioni?.[p.attiva];
    if (!v || !String(p.dati?.nome || '').trim()) continue;
    const pal = paletteCarta({ ...PAL0, ...(tpl[v.template]?.palette || {}), ...(mazzo.palette[v.template] || {}) }, mazzo.coloriPer?.[v.template], p.dati);
    const st = new Set(v.elementi.filter((e) => e.tipo === 'stat').map((e) => e.campo));
    const dati = { ...p.dati, attacco: st.has('attacco') ? p.dati.attacco : { on: false, v: 0 }, difesa: st.has('difesa') ? p.dati.difesa : { on: false, v: 0 } };
    const immagine = await rasterizza(svgCarta(v.elementi, p.dati, pal, { ...lib, esporta: true }, { formato: v.formato }), Math.round(744 * dimFormato(v.formato).w / 630));
    await api(`/api/carte-editor/salva?g=${enc(g)}`, { method: 'POST', body: JSON.stringify({ progetto: p, dati, immagine }) });
  }
  return ids.length;
}

/* ---------- l'editor ---------- */
export async function viewEditorCarte(page, g, idCarta, vistaMazzo, D) {
  const { api, toast, enc, raw, icon } = D;
  sessionStorage.setItem('reiner.carte.gioco', g);
  localStorage.setItem('reiner.asset.progetto', g);   // M51.4: "← Carte" torna nel progetto di questa carta
  const [base, lib, tpl, gj] = await Promise.all([api(`/api/carte-editor?g=${enc(g)}`), librerie(), tuttiTemplate(api), fetch(raw(g, 'gioco.json')).then((r) => r.json()).catch(() => ({}))]);
  lib.tema = typeof gj.tema === 'string' ? gj.tema : '';   // le icone a tema del gioco (iconaCosto)
  const { pacchetti: pkRaw, EN } = await caricaModelli();   // M54.4: già letti da tuttiTemplate
  const mazzo = { ordine: [], gruppi: [], palette: {}, campi: [], ...base.mazzo };
  lib.campi = mazzo.campi;   // M53.1: i campi personalizzati del mazzo, per disegnare e per {campo}
  const esistente = base.carte.find((c) => c.id === idCarta);
  /** Il progetto di una carta che non ne ha uno (importata, scritta a mano): la sua immagine diventa lo sfondo bloccato. */
  const progetto0 = (esistente) => {
    const daCarta = esistente && esistente.immagine;
    return { id: esistente ? esistente.id : '', attiva: 0,
      versioni: [daCarta ? { template: 'esistente', elementi: [{ id: 'base', tipo: 'immagine', src: raw(g, esistente.immagine), x: 0, y: 0, w: W, h: H, bloccato: true }] } : { template: 'creatura', elementi: copia(TPL.creatura.elementi) }],
      dati: { ...copia(DATI0), ...(esistente ? { nome: esistente.nome, tipo: esistente.tipo, testo: esistente.testo, copie: esistente.copie, attacco: { on: false, v: 0 }, difesa: { on: false, v: 0 } } : {}) } };
  };
  let prog = base.progetti[idCarta] ? copia(base.progetti[idCarta]) : progetto0(esistente);
  const schema = base.schema || [];
  const vuotiGioco = () => Object.fromEntries(schema.map((x) => [x.k, copia(x.vuoto)]));
  prog.dati.gioco = { ...vuotiGioco(), ...(esistente?.gioco || {}), ...(prog.dati.gioco || {}) };
  const vuoto = (v) => v === '' || (Array.isArray(v) && !v.length) || (v && typeof v === 'object' && !Array.isArray(v) && !Object.keys(v).length);
  const campiVuoti = () => schema.filter((x) => x.tipo !== 'numero' && x.tipo !== 'si/no' && vuoto(prog.dati.gioco[x.k])).map((x) => x.k);
  let segnaVuoti = false;
  // M53.1 (Design): Design mostra {campo} sugli elementi collegati, Anteprima i valori; si parte in Anteprima se il mazzo ha già carte
  let pennello = null;   // M53.5: copia stile {da, stile, fisso}; fisso = doppio clic, finché non si preme Esc
  const pz = JSON.parse(localStorage.getItem('reiner.carte.sezioni') || '{}');   // M53.5: sezioni di Proprietà aperte/chiuse per tipo di elemento
  /* M57.8b: i comandi di zona, tracciato e spazio (data-p: li salva il gestore comune) */
  const scelta = (k, v, L) => `<label class="ce-num"><span>${L[0]}</span><select data-p="${k}">${L.slice(1).map(([x, n]) => `<option value="${x}"${(v ?? '') === x ? ' selected' : ''}>${n}</option>`).join('')}</select></label>`;
  const numero = (k, n, v, a, b) => `<label class="ce-num"><span>${n}</span><input type="number" data-p="${k}" min="${a}" max="${b}" value="${v}"></label>`;
  const propTavolo = (e) => `<label class="ce-campo"><span>${tr('d.nome')}</span><input data-p="nome" maxlength="60" value="${esc(e.nome || '')}"></label><div class="ce-griglia2">${
    e.tipo === 'zona' ? scelta('per', e.per || 'carte', [[tr('x.carte.per')], ['carte', tr('d.carte')], ['segnalini', tr('d.segnalini')]]) + scelta('disposizione', e.disposizione || 'pila', [[tr('d.come_si_mettono')], ['pila', tr('d.pila')], ['fila', tr('d.in_fila')], ['ventaglio', tr('d.ventaglio')], ['griglia', tr('d.griglia')]])
      + scelta('ruolo', e.ruolo || '', [[tr('d.ruolo')], ['', tr('d.libera')], ['mazzo', tr('d.mazzo')], ['scarti', tr('d.scarti')], ['comune', tr('d.comune')], ['giocatore', tr('d.del_giocatore')]]) + scelta('di', e.di || 'tutti', [[tr('d.chi_la_usa')], ['tutti', tr('d.di_tutti')], ['giocatore', tr('d.di_ogni_giocatore')]])
      + numero('max', tr('d.al_massimo_0_senza'), e.max || 0, 0, 999) + `</div><label class="ce-check"><input type="checkbox" data-p="coperte"${e.coperte ? ' checked' : ''}> ${tr('d.carte_coperte')}</label><div>`
    : e.tipo === 'tracciato' ? numero('caselle', tr('d.caselle'), e.caselle || 10, 2, 200) + numero('da', tr('x.carte.da_mai'), e.da ?? 0, -999, 999) + numero('passo', tr('d.passo'), e.passo || 1, -99, 99)
      + scelta('forma', e.forma || 'linea', [[tr('d.forma')], ['linea', tr('d.in_linea')], ['bordo', tr('d.lungo_il_bordo')], ['serpentina', tr('d.a_serpentina')]]) + scelta('senso', e.senso || 'orario', [[tr('d.senso')], ['orario', tr('d.orario')], ['antiorario', tr('d.antiorario')]])
      + scelta('numeri', String(e.numeri || '1'), [[tr('d.numeri')], ['1', tr('d.tutti')], ['5', tr('x.carte.ogni_5')], ['10', tr('x.carte.ogni_10')]]) + `</div><label class="ce-check"><input type="checkbox" data-p="punteggio"${e.punteggio ? ' checked' : ''}> ${tr('d.segue_il_punteggio')}</label><label class="ce-check"><input type="checkbox" data-p="alterna"${e.alterna ? ' checked' : ''}> ${tr('d.fondo_alternato')}</label><div>`
    : `<label class="ce-num"><span>${tr('d.risorsa')}</span><select data-p="risorsa"><option value="">—</option>${Object.values(lib.costi || {}).map((v) => `<option value="${esc(v.id)}"${e.risorsa === v.id ? ' selected' : ''}>${esc(v.nome)}</option>`).join('')}</select></label>`
      + numero('posti', tr('d.quanti_posti'), e.posti || 1, 1, 50) + scelta('disposizione', e.disposizione || 'riga', [[tr('d.disposizione')], ['riga', tr('d.riga')], ['colonna', tr('d.colonna')], ['griglia', tr('d.griglia')]]) + numero('max', tr('d.valore_massimo'), e.max || 0, 0, 999)
  }</div>`;
  const sez = (k, t, h) => (h.trim() ? `<details class="ce-pz" data-pz="${k}"${(pz[`${el(sel)?.tipo}:${k}`] ?? ['dati', 'aspetto'].includes(k)) ? ' open' : ''}><summary><svg class="sez-freccia" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6l4 4 4-4"/></svg>${t}</summary>${h}</details>` : '');
  let menuCampo = null, valoriAperti = null;   // M53.1 (Design): il menu ⋯ di un campo del mazzo; i valori dell'elenco in modifica
  let modo = sessionStorage.getItem('reiner.carte.modo') || 'design', nuovoCampo = false;   // M57.5: si parte in Design, l'Anteprima è il bottone in alto
  // M57.7: la collezione attiva (le schede in fondo); '' = «Tutte le carte», le carte senza collezione
  const KC = `reiner.carte.coll.${g}`, collDi = (id) => (mazzo.collezioni || []).find((c) => c.id === id);
  const NOMI_PLUR = lingua() === 'fr' ? { carte: ['carte', 'cartes'], plancia: ['plateau individuel', 'plateaux individuels'], tappetino: ['tapis de jeu', 'tapis de jeu'], segnapunti: ['piste de score', 'pistes de score'] } : lingua() === 'es' ? { carte: ['carta', 'cartas'], plancia: ['tablero individual', 'tableros individuales'], tappetino: ['tapete', 'tapetes'], segnapunti: ['marcador de puntuación', 'marcadores de puntuación'] } : lingua() === 'de' ? { carte: ['Karte', 'Karten'], plancia: ['Tableau', 'Tableaus'], tappetino: ['Spielmatte', 'Spielmatten'], segnapunti: ['Punkteleiste', 'Punkteleisten'] } : lingua() === 'en' ? { carte: ['card', 'cards'], plancia: ['player board', 'player boards'], tappetino: ['playmat', 'playmats'], segnapunti: ['score track', 'score tracks'] } : { plancia: ['plancia', 'plance'], tappetino: ['tappetino', 'tappetini'], segnapunti: ['segnapunti', 'segnapunti'] };   // M57.8b: i nomi nella stampa
  const parola = (n = 1) => (NOMI_PLUR[compDi(collAttiva)] || NOMI_PLUR.carte || ['carta', 'carte'])[n === 1 ? 0 : 1];   // richiesta asset: negli oggetti «carta» diventa il nome del componente
  const compDi = (id) => collDi(id)?.componente || 'carte', oggetto = () => compDi(collAttiva) !== 'carte';   // M57.8b
  const formatoCarte = () => (mazzo.collezioni || []).find((c) => (c.componente || 'carte') === 'carte')?.formato || mazzo.design?.fronti?.find((y) => !y.regola && !y.collezione)?.formato || 'poker';
  let collAttiva = collDi(sessionStorage.getItem(KC)) ? sessionStorage.getItem(KC) : '';
  // M57.8e: una colonna con «collezione» si vede solo lì; quelle del progetto nelle collezioni di carte. Negli oggetti delle colonne di base resta il Nome
  const campoQui = (c) => (c.collezione ? c.collezione === collAttiva : !oggetto() || c.k === 'fazione');   // la Fazione serve anche alle plance (contratto M57.8b)
  const campiQui = () => (mazzo.campi || []).filter(campoQui);
  const campiTutti = () => (oggetto() ? [tuttiCampi()[0], ...campiQui()] : tuttiCampi(campiQui()));
  const inColl = () => (collAttiva ? { collezione: collAttiva } : {});
  let designSel = sessionStorage.getItem('reiner.carte.design'), popover = null;   // M53.2: il design di mazzo in modifica; la regola aperta
  sessionStorage.removeItem('reiner.carte.modo'); sessionStorage.removeItem('reiner.carte.design');
  let faccia = 'fronte';   // M51.6: la faccia in modifica; prog.retro ha versioni e dati suoi, con la stessa forma di prog
  const lato = () => (faccia === 'retro' && prog.retro ? prog.retro : prog);
  const retroMazzo = () => faccia === 'retro' && !prog.retro && deck();   // M54.5: senza retro della carta, il Retro è il dorso del mazzo
  const dorsoDellaCarta = (x) => Boolean(x?.elementi?.some((e) => e.campo));   // un dorso coi campi della carta (la risposta di Ripasso): ogni carta ha il suo
  const d = () => (retroMazzo() ? (dorsoDellaCarta(dorsoInModifica()) ? prog.dati : dorsoInModifica().dati) : lato().dati);
  /* M53.2: con i design del mazzo (mazzo.design) il fronte di ogni carta è il primo design la cui regola vale per i suoi dati;
   * senza, ogni carta ha le sue versioni come prima. Il retro delle carte a due facce resta della carta. */
  const deck = () => Boolean(mazzo.design?.fronti?.length);
  const datiCarte = () => {
    const qui = prog.id || '__questa', out = base.carte.map((c) => ({ id: c.id, dati: c.id === qui ? prog.dati : base.progetti[c.id]?.dati || { nome: c.nome, tipo: c.tipo, testo: c.testo, ...(c.gioco || {}) } }));
    return out.some((c) => c.id === qui) ? out : [...out, { id: qui, dati: prog.dati }];
  };
  const quante = (lista) => { const n = new Map(); for (const c of datiCarte()) { const x = designPer(lista, c.dati); if (x) n.set(x.id, (n.get(x.id) || 0) + 1); } return n; };
  const designInModifica = () => mazzo.design.fronti.find((x) => x.id === designSel) || designPer(mazzo.design.fronti, prog.dati);
  let dorsoSel = null;
  const firmaDorso = (x) => { let h = 5381; for (const c of JSON.stringify([x.elementi, x.dati])) h = (h * 33 + c.charCodeAt(0)) | 0; return (h >>> 0).toString(36); };   // cambiata = l'immagine del dorso va rifatta
  /** M54.5: il dorso in modifica; un dorso di sola immagine (M53.8) diventa modificabile con l'immagine come sfondo bloccato */
  const dorsoInModifica = () => {
    const L = mazzo.design.dorsi ||= [];
    if (!L.some((y) => !y.regola)) L.push({ id: 'riserva-dorso', nome: tr('d.dorso_del_mazzo'), regola: null });
    const x = L.find((y) => y.id === dorsoSel) || designPer(L, prog.dati);
    if (!Array.isArray(x.elementi)) { const src = x.src || (x.regola ? '' : dorsoMazzo()), F = dimFormato(x.formato); x.elementi = src ? [{ id: 'base', tipo: 'immagine', src, x: 0, y: 0, w: F.w, h: F.h, bloccato: true }] : []; x.template ||= ''; }
    x.dati ||= { ...copia(DATI0), nome: '' };
    x.firma ||= firmaDorso(x);
    return x;
  };
  const ver = () => (deck() && faccia !== 'retro' ? designInModifica() : retroMazzo() ? dorsoInModifica() : lato().versioni[lato().attiva]);
  const verDi = (p) => (deck() ? designPer(mazzo.design.fronti, p.dati) : p.versioni[p.attiva]);   // il fronte con cui si salva la carta p
  const Wc = () => dimFormato(ver().formato).w, Hc = () => dimFormato(ver().formato).h;   // M53.6
  // 300 dpi per ogni formato; shortcut: plance e tappetini grandi si fermano a 4096 px sul lato lungo, per la stampa a 300 dpi si rasterizza a parte
  const pxDi = (v, px = 744) => { const F = dimFormato(v.formato); return Math.min(Math.round(px * F.w / 630), Math.round(4096 * F.w / Math.max(F.w, F.h))); };
  const palBase = (v) => ({ ...PAL0, ...(tpl[v.template]?.palette || {}), ...(mazzo.palette[v.template] || {}) });
  const palDi = (v, dati) => paletteCarta(palBase(v), mazzo.coloriPer?.[v.template], dati);   // M53.3: con i colori del valore del campo
  const giraFaccia = () => { if (!prog.retro && !deck()) return; faccia = faccia === 'retro' ? 'fronte' : 'retro'; sel = null; taglio = null; tutto(); };
  const pal = () => palDi(ver(), d());
  let tuttiValori = false;
  // M54.2: pannelli richiudibili (true = chiuso), zoom «adatta» ricalcolato sullo spazio della tela; sotto 1100 px Proprietà galleggia sopra la tela
  const pannello = { sx: false, dx: false, ...JSON.parse(localStorage.getItem('reiner.carte.pannelli') || '{}') };
  if (!prog.id) pannello.sx = false;   // M55.4: una carta nuova si apre coi template in vista
  let zoomFit = oggetto() || localStorage.getItem('reiner.carte.zoom.modo') !== 'manuale', flott = false, ultimoSel = null;
  let tutteProp = false, aiDati = Boolean(localStorage.getItem('reiner.carte.ai.dati'));   // aiDati: l'AI editor aperto nella rotaia di Dati   // M58.7: la colonna destra mostra Proprietà invece di «Questa carta»
  let vistaD = sessionStorage.getItem('reiner.carte.vista') || 'normale', colori = false, menuVista = false;   // M71: la vista della tela vale per la scheda, non si salva nel gioco
  const risolte = new Map();   // M71: le coppie risolte restano nel pannello con «Risolto» fino alla chiusura
  let sel = null, zoom = Number(localStorage.getItem('reiner.carte.zoom')) || 100, schedaSx = sessionStorage.getItem('reiner.carte.ai.segui') === (prog.id || '') ? (sessionStorage.removeItem('reiner.carte.ai.segui'), 'ai') : deck() && prog.id ? 'design' : !base.carte.length ? 'ai' : 'template',   // M62.14: aperta dall'AI editor, la carta continua la conversazione
    // M62.3: un progetto senza carte parte dalla guida dell'AI editor
  vista = vistaMazzo ? 'mazzo' : 'carta';
  // M57.3: lo strato appena aggiunto da Dati (Mostra sulla carta › nuovo strato) si apre già selezionato
  const selDaDati = () => { const x = sessionStorage.getItem('reiner.carte.sel'); sessionStorage.removeItem('reiner.carte.sel'); if (x && ver().elementi.some((e) => e.id === x)) sel = x; };
  selDaDati();
  let sporco = 0;
  const storia = [], futuro = [];
  // x.vers: le carte di cui salvare anche il design (Dati senza design del mazzo, M58.4). shortcut: copia intera delle versioni, se pesa salvare solo il fronte toccato
  const istantanea = (x) => JSON.stringify({ prog, design: mazzo.design ?? null, coloriPer: mazzo.coloriPer ?? null, ...(x?.vers ? { vers: Object.fromEntries(x.vers.filter((id) => id !== prog.id).map((id) => [id, progDi(id).versioni])) } : {}), ...(x?.ids ? { ai: x.id, campi: mazzo.campi, righe: Object.fromEntries(x.ids.filter((id) => id !== prog.id).map((id) => [id, progDi(id).dati])) } : {}) });
  const prima = (x) => { storia.push(istantanea(x)); if (storia.length > 80) storia.shift(); futuro.length = 0; };   // x = {id, ids}: il passo unico dell'AI editor (M58.5), con righe e colonne
  const el = (id) => ver().elementi.find((e) => e.id === id);

  // M57.2: la barra in alto della schermata Carte (richiesta 30 §1): Dati | Design a sinistra, salvataggio automatico a destra
  const IC_TAB = IC('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M9 4v16"/>'), IC_LAY = IC('<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 21V9"/>');
  page.closest('main')?.classList.add('editor-pieno'); page.classList.add('pagina-piena');   // M57.2: a tutta pagina, come ShuffleKit
  page.innerHTML = `<div class="ce ce57">
    <div class="ce-testa" data-testa>
      <div class="seg ce-schede" role="group" aria-label="${tr('d.vista')}"><button type="button" data-vista="mazzo">${IC_TAB}${tr('d.dati')}</button><button type="button" data-vista="carta">${IC_LAY}Design</button></div>
      <span class="ce-filetto" aria-hidden="true"></span>
      <div class="ce-testa-dati" data-solo="mazzo"><button type="button" class="btn ghost small" data-menu-top="file" aria-haspopup="menu">${IC('<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6"/>')}${tr('d.file')}</button><button type="button" class="btn ghost small" data-menu-top="vista" aria-haspopup="menu">${IC('<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>')}${tr('d.vista')}</button><button type="button" class="btn ghost small" data-menu-top="pannello" aria-haspopup="menu">${IC('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M15 4v16"/>')}${tr('d.pannello')}</button></div>
      <div class="ce-testa-design" data-solo="carta"><b class="ce-nome" data-nome-carta></b><span class="mono ce-formato" data-formato></span><div class="ce-versioni" data-versioni></div>
        <button type="button" class="btn ghost small icon" data-annulla title="${tr('d.annulla_ctrl_z')}" aria-label="${tr('d.annulla')}">${IC('<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>')}</button><button type="button" class="btn ghost small icon" data-ripeti title="${tr('d.ripeti_ctrl_maiusc_z')}" aria-label="${tr('d.ripeti')}">${IC('<path d="m15 14 5-5-5-5"/><path d="M20 9H9a5 5 0 0 0 0 10h3"/>')}</button></div>
      <span class="spacer"></span>
      <button type="button" class="ce-salvato mono" data-stato-salva data-stato="salvato" data-salvataggi="0" disabled>${tr('d.salvato')}</button>
      <button type="button" class="btn ink small" data-solo="mazzo" data-menu-top="stampa" aria-haspopup="menu">${tr('d.stampa_ed_esporta')}</button>
      <button type="button" class="btn ink small" data-solo="carta" data-anteprima-top>${tr('d.anteprima')}</button></div>
    <div class="ce-corpo" data-corpo></div>
    <nav class="ce-collezioni" aria-label="${tr('d.collezioni')}"><button type="button" class="attiva" aria-current="true">${tr('d.tutte_le_carte')}</button><button type="button" class="ce-coll-piu" data-nuova-coll aria-label="${tr('d.nuova_collezione')}" title="${tr('d.nuova_collezione')}">+</button></nav></div>`;
  const corpo = page.querySelector('[data-corpo]');
  // M49: le carte selezionate in Ispeziona (clic; Ctrl/Maiusc per più carte), per Stampa · Selezionate
  let sceltiMz = new Set();
  const stampa = async () => {
    await flushImmagini();
    const asp = await fetch(raw(g, 'digital/aspetto.json')).then((x) => (x.ok ? x.json() : {})).catch(() => ({}));
    const di = typeof asp.carte?.dorso === 'object' ? String(asp.carte.dorso.immagine || '') : '';
    const dorso = di ? (di.startsWith('res://') ? `/${di.slice(6)}` : raw(g, `digital/${di}`)) : null;
    // la carta aperta si stampa com'è adesso nell'editor, anche se non è ancora salvata
    const facciaViva = (fa) => () => { const ora = faccia; faccia = fa; const v = fa === 'fronte' ? verDi(prog) : ver(); const svg = svgCarta(v.elementi, d(), palDi(v, d()), { ...lib, esporta: true }, { formato: v.formato }); faccia = ora; return rasterizza(svg, pxDi(v)); };
    const dorsi = new Map(deck() ? datiCarte().map((c) => [c.id, designPer(mazzo.design.dorsi, c.dati)?.src || null]) : []);   // M53.2: il dorso della regola, o quello del mazzo
    const viva = facciaViva('fronte'), vivaRetro = prog.retro ? facciaViva('retro') : null;
    const qui = prog.id || '__questa';
    if (oggetto()) {   // M57.8b: plance, tappetini e segnapunti della collezione aperta, a misura reale e a 300 dpi dal disegno
      const F = dimFormato(collDi(collAttiva).formato), px = Math.round(F.w / 10 * 300 / 25.4);
      const fronte = (id) => async () => { const p = id === qui ? prog : progDi(id), v = verDi(p); return rasterizza(svgCarta(v.elementi, p.dati, palDi(v, p.dati), { ...lib, esporta: true }, { formato: v.formato }), px); };
      const ids = [...new Set([...idsRighe(), ...(vista === 'carta' ? [qui] : [])])];
      const oggetti = ids.map((id) => { const c = base.carte.find((x) => x.id === id); return { id, nome: c?.nome || prog.dati.nome || tr('d.oggetto'), copie: c?.copie || 1, mini: c?.immagine ? raw(g, c.immagine) : '', src: fronte(id) }; });
      apriStampa({ carte: oggetti, dorso: null, modo: vista === 'mazzo' && !sceltiMz.size ? 'tutto' : vista === 'mazzo' ? 'selezionate' : 'questa', selezionate: sceltiMz, questa: qui, nomeFile: slugify(`${g}-${collDi(collAttiva).nome}`) || 'oggetti', titolo: collDi(collAttiva).nome, D: { toast }, oggetto: { w: F.w / 10, h: F.h / 10, nomi: NOMI_PLUR[compDi(collAttiva)] } });
      return;
    }
    const carte = base.carte.map((c) => ({ id: c.id, nome: c.nome, copie: c.copie, mini: c.immagine ? raw(g, c.immagine) : '', src: c.id === qui ? viva : c.immagine ? raw(g, c.immagine) : null, retro: c.id === qui ? vivaRetro : c.retro ? raw(g, c.retro) : null, dorso: dorsi.get(c.id) || null }));
    if (vista !== 'mazzo' && !carte.some((c) => c.id === qui)) carte.push({ id: qui, nome: prog.dati.nome || tr('d.questa_carta'), copie: prog.dati.copie || 1, src: viva, retro: vivaRetro, dorso: dorsi.get(qui) || null });
    apriStampa({ carte, dorso, modo: vista === 'mazzo' ? (sceltiMz.size ? 'selezionate' : 'tutto') : 'questa', selezionate: sceltiMz, questa: qui, nomeFile: slugify(g) || 'carte', titolo: (await fetch(raw(g, 'gioco.json')).then((r) => r.json()).catch(() => ({}))).nome || g, D: { toast } });
  };
  /* M57.2: l'indicatore di salvataggio, «Salvato», «Salvo…» o «Non salvato · Riprova»; il clic su Riprova rifà l'ultimo salvataggio */
  let riprova = null;
  const statoSalva = (s, msg = '', rifai = null) => {
    const b = page.querySelector('[data-stato-salva]');
    if (!b) return;
    b.dataset.stato = s; b.disabled = s !== 'errore'; riprova = rifai;
    b.textContent = s === 'salvo' ? tr('d.salvo') : s === 'errore' ? tr('x.carte.non_salvato', { msg: msg ? ` · ${msg}` : '' }) : tr('d.salvato');
    b.title = s === 'errore' ? msg : '';
    if (s === 'salvato') b.dataset.salvataggi = String(Number(b.dataset.salvataggi) + 1);
  };
  page.querySelector('[data-stato-salva]').addEventListener('click', () => riprova?.());
  const testa = () => {
    page.querySelector('[data-nome-carta]').textContent = deck() && faccia !== 'retro' ? designInModifica()?.nome || 'Design' : (retroMazzo() ? prog.dati : d()).nome || tr('d.nuova_carta');
    const f = dimFormato(ver().formato);
    const fe = page.querySelector('[data-formato]'), [nf, mm] = nomeFormato(f);
    fe.textContent = nf; fe.title = `${mm} mm · ${Math.round(f.w * 300 / 25.4 / 10)} × ${Math.round(f.h * 300 / 25.4 / 10)} px ${tr('x.carte.a_300_dpi')}`;
    page.querySelector('[data-versioni]').innerHTML = deck() && !(faccia === 'retro' && prog.retro) ? '' : `<details class="ce-ver-menu"><summary class="ce-pill" title="${tr('d.versioni_di_questa_carta')}">${tr('d.versioni')}${lato().versioni.length > 1 ? ` · v${lato().attiva + 1}` : ''}</summary><div class="ce-ver-pop">${lato().versioni.map((_, i) => `<button type="button" data-ver="${i}" aria-pressed="${i === lato().attiva}">${tr('d.versione_n', { n: i + 1 })}</button>`).join('')}<button type="button" data-ver-nuova>${tr('d.nuova_versione')}</button></div></details>`;
    page.querySelectorAll('[data-vista]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.vista === vista)));
    page.querySelectorAll('[data-solo]').forEach((x) => { x.hidden = x.dataset.solo !== vista; });
    const ap = page.querySelector('[data-anteprima-top]');
    ap.setAttribute('aria-pressed', String(modo === 'anteprima')); ap.textContent = modo === 'anteprima' ? tr('d.anteprima_x') : tr('d.anteprima');
    corpo.classList.toggle('vista-dati', vista === 'mazzo');
  };
  page.querySelector('[data-versioni]').addEventListener('click', (e) => {
    const b = e.target.closest('[data-ver]');
    if (b) { lato().attiva = Number(b.dataset.ver); sel = null; tutto(); return; }
    if (e.target.closest('[data-ver-nuova]')) { prima(); lato().versioni.push(copia(ver())); lato().attiva = lato().versioni.length - 1; sel = null; tutto(); toast(tr('av.versione', { n: lato().attiva + 1 })); }
  });
  page.querySelectorAll('[data-vista]').forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.vista === vista) return;
    // M57.2: da Dati, Design apre la carta della riga attiva (come ShuffleKit: il design si vede con quella carta)
    const att = vista === 'mazzo' && fg?.attiva();
    if (att && att !== (prog.id || '__questa')) { apriInDesign(att); return; }
    vista = b.dataset.vista; sel = null; tutto();
  }));
  page.querySelector('[data-annulla]').addEventListener('click', () => annullaRipeti(false));
  page.querySelector('[data-ripeti]').addEventListener('click', () => annullaRipeti(true));
  // M57.5 (richiesta 32 §4): un solo comando per l'Anteprima, questo
  const impostaModo = (m) => { modo = m; sel = null; piu = new Set(); testa(); if (vista === 'carta' && corpo.querySelector('[data-tela]')) { destraPaint(); disegnaTela(); } };
  page.querySelector('[data-anteprima-top]').addEventListener('click', () => impostaModo(modo === 'anteprima' ? 'design' : 'anteprima'));
  /* --- M57.7: collezioni (richiesta 30 §1): + Nuova collezione con componente e formato; doppio clic rinomina; tasto destro Rinomina, Duplica, Elimina --- */
  const COMPONENTI = [['carte', tr('d.carte')], ['plancia', tr('d.plance')], ['tappetino', tr('d.tappetini')], ['segnapunti', tr('d.segnapunti')], ['', tr('d.segnalini')], ['', tr('d.dadi')], ['', 'Meeple'], ['', tr('d.schermi')], ['', tr('d.scatole')]];
  const IC_COMP = { plancia: '<rect x="3" y="6" width="18" height="12" rx="1.5"/><path d="M7 10h3v4H7zM14 10h3"/>', tappetino: '<rect x="2" y="7" width="20" height="10" rx="3"/><path d="M6 10v4M10 10v4"/>', segnapunti: '<rect x="2" y="9" width="20" height="6" rx="1"/><path d="M7 9v6M12 9v6M17 9v6"/>' };
  const icComp = (k) => (IC_COMP[k] ? `<svg class="ce-coll-ic" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">${IC_COMP[k]}</svg>` : '');
  const navColl = page.querySelector('.ce-collezioni');
  const paintColl = () => {
    navColl.innerHTML = [{ id: '', nome: tr('d.tutte_le_carte') }, ...(mazzo.collezioni || [])].map((c) => `<button type="button" data-coll="${esc(c.id)}"${c.id === collAttiva ? ' class="attiva" aria-current="true"' : ''}${c.formato ? ` title="${esc(nomeFormato(dimFormato(c.formato)).join(' · '))} mm"` : ''}>${icComp(c.componente)}${esc(c.nome)}</button>`).join('')
      + `<button type="button" class="ce-coll-piu" data-nuova-coll aria-label="${tr('d.nuova_collezione')}" title="${tr('d.nuova_collezione')}">+</button>`;
  };
  const vaiColl = async (id) => {
    await flushRighe();
    collAttiva = id; if (id) sessionStorage.setItem(KC, id); else sessionStorage.removeItem(KC);
    sel = null; designSel = null; sessionStorage.removeItem('reiner.carte.design'); paintColl();
    if (vista === 'mazzo') { fg?.paint(); return; }
    const primo = idsRighe()[0];
    if (primo) apriInDesign(primo); else page.querySelector('[data-vista="mazzo"]')?.click();
  };
  /** M57.8b: gli elementi di partenza di una plancia, un tappetino o un segnapunti: il modello base, o solo il fondo */
  const elementiOggetto = (componente, formato, modello) => {
    const L = modello ? modelloBase(componente, formato, formatoCarte()) : [{ id: 'fondo', tipo: 'riquadro', x: 0, y: 0, w: dimFormato(formato).w, h: dimFormato(formato).h, colore: '#EDEDEF' }];
    for (const e of L) if (e.tipo === 'zona') e.carta = formatoCarte();
    return L;
  };
  const creaColl = async ({ nome, formato, aggiungi, componente = 'carte', modello = false }) => {
    await flushRighe();
    const id = `c-${Date.now().toString(36)}`, da = idsRighe();
    (mazzo.collezioni ||= []).push({ id, nome, componente, formato });
    if (componente !== 'carte' && !aggiungi) {   // M57.8b (Duplica passa da sotto: design e righe copiati, stesso formato): una plancia, un tappetino o un segnapunti, col modello base o vuoto; una riga per partire
      const v = { template: 'oggetto', formato, elementi: elementiOggetto(componente, formato, modello) };
      if (deck()) mazzo.design.fronti.push({ ...v, id: `d${Date.now().toString(36)}o`, nome, collezione: id });
      salvaMazzo();
      collAttiva = id;
      try { await ctxFoglio().nuova({ versione: v, prepara: (d) => { d.nome = nome; } }); } catch (e) { toast(e.message, true); }
      await salvaMazzo.ora(); await vaiColl(id);
      return;
    }
    if (deck()) for (const k of ['fronti', 'dorsi']) {   // i design della collezione da cui si parte, portati nel nuovo formato
      const L = designiColl(mazzo.design[k] || [], collAttiva);
      mazzo.design[k].push(...L.map((x, i) => ({ ...(Array.isArray(x.elementi) && x.elementi.length ? scalaVer(copia(x), formato) : { ...copia(x), formato }), id: `${k === 'fronti' ? 'd' : 'b'}${Date.now().toString(36)}${i}`, collezione: id })));
    }
    salvaMazzo();
    if (aggiungi && da.length) {
      statoSalva('salvo');
      try { for (const cid of da) { const p = copia(progDi(cid)); p.id = ''; p.dati.collezione = id; if (!deck()) p.versioni = p.versioni.map((v) => scalaVer(v, formato)); await salvaRiga2(p); } statoSalva('salvato'); }
      catch (e) { statoSalva('errore', e.message); toast(e.message, true); }
    }
    await salvaMazzo.ora(); await vaiColl(id);
  };
  const dialogoColl = (b) => {   // M57.8b (richiesta 35 §1): Carte, Plance, Tappetini, Segnapunti; formati del componente, orientamento, modello base
    let comp = 'carte', fmt = 'poker', oriz = false;
    const quanti = (k) => (mazzo.collezioni || []).filter((c) => (c.componente || 'carte') === k).length;
    const nomeProposto = () => (comp === 'carte' ? tr('x.carte.collezione_n', { n: (mazzo.collezioni || []).length + 2 }) : `${NOMI_COMP[comp]}${quanti(comp) ? ` ${quanti(comp) + 1}` : ''}`);
    const p = menuPop(b, `<form class="ce-coll-nuova"><b>${tr('d.nuova_collezione')}</b>
      <div class="ce-coll-scelte" role="group" aria-label="${tr('d.componente')}" data-comp-lista>${COMPONENTI.map(([k, n]) => `<button type="button" data-comp="${k}" aria-pressed="${k === 'carte'}"${k ? '' : ` disabled title="${tr('x.carte.presto')}"`}>${n}</button>`).join('')}</div>
      <span class="nav-label">${tr('d.formato')}</span><div class="ce-coll-scelte" role="group" aria-label="${tr('d.formato')}" data-fmt-lista></div>
      <div class="seg ce-coll-or" role="group" aria-label="${tr('d.orientamento')}" hidden><button type="button" data-or="v" aria-pressed="true">${tr('d.verticale')}</button><button type="button" data-or="o" aria-pressed="false">${tr('d.orizzontale')}</button></div>
      <div class="ce-coll-mm" hidden><input name="w" type="number" min="20" max="1000" value="63" aria-label="${tr('d.larghezza_in_mm')}"> × <input name="h" type="number" min="20" max="1000" value="88" aria-label="${tr('d.altezza_in_mm')}"> mm</div>
      <label class="ce-campo"><span>${tr('d.nome')}</span><input name="nome" maxlength="60" value="${esc(nomeProposto())}" required></label>
      <label class="ce-check" data-solo-carte><input type="checkbox" name="aggiungi"> ${tr('d.aggiungi_le_carte_attuali')}</label>
      <label class="ce-check" data-solo-oggetti hidden><input type="checkbox" name="modello" checked> ${tr('d.parti_dal_modello_base')}</label>
      <button class="btn small ink">${tr('d.crea_collezione')}</button></form>`, 340);
    const fm = p.querySelector('form'), voce = () => FORMATI_COMP[comp].find((x) => x[0] === fmt);
    const paintFmt = () => {
      p.querySelector('[data-fmt-lista]').innerHTML = [...FORMATI_COMP[comp], ['mm', tr('d.personalizzato')]].map(([k, nm]) => `<button type="button" data-cf="${k}" aria-pressed="${k === fmt}" title="${k === 'mm' ? tr('d.misure_in_mm_da_20_a_1000') : `${nomeFormato(dimFormato(k))[1]} mm`}">${nm}</button>`).join('');
      p.querySelector('.ce-coll-mm').hidden = fmt !== 'mm';
      const or = p.querySelector('.ce-coll-or'); or.hidden = comp === 'carte' || comp === 'segnapunti' || !voce()?.[2];
      or.querySelectorAll('[data-or]').forEach((x) => x.setAttribute('aria-pressed', String((x.dataset.or === 'o') === oriz)));
      p.querySelector('[data-solo-carte]').hidden = comp !== 'carte'; p.querySelector('[data-solo-oggetti]').hidden = comp === 'carte';
      // richiesta 35: con le plance il dialogo si allunga; resta nella finestra (sale, poi scorre col bottone sempre visibile)
      const r = p.getBoundingClientRect(); if (r.bottom > innerHeight - 8) p.style.top = `${Math.max(8, innerHeight - 8 - r.height)}px`;
    };
    p.querySelector('[data-comp-lista]').addEventListener('click', (ev) => {
      const x = ev.target.closest('[data-comp]'); if (!x?.dataset.comp) return;
      comp = x.dataset.comp; fmt = FORMATI_COMP[comp][0][0]; oriz = comp === 'plancia' || comp === 'tappetino';
      p.querySelectorAll('[data-comp]').forEach((y) => y.setAttribute('aria-pressed', String(y === x)));
      fm.nome.value = nomeProposto(); paintFmt();
    });
    p.querySelector('[data-fmt-lista]').addEventListener('click', (ev) => { const x = ev.target.closest('[data-cf]'); if (x) { fmt = x.dataset.cf; paintFmt(); } });
    p.querySelector('.ce-coll-or').addEventListener('click', (ev) => { const x = ev.target.closest('[data-or]'); if (x) { oriz = x.dataset.or === 'o'; paintFmt(); } });
    paintFmt(); fm.nome.select();
    fm.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const mm = (v) => Math.max(20, Math.min(1000, Math.round(Number(v) || 0)));
      const v = voce(), F0 = dimFormato(fmt), formato = fmt === 'mm' ? `mm:${mm(fm.w.value)}x${mm(fm.h.value)}` : v?.[2] && oriz !== F0.w > F0.h ? v[2] : fmt;   // l'id base è nel suo verso; l'altro verso è v[2]
      chiudiPopover(); creaColl({ nome: fm.nome.value.trim().slice(0, 60) || nomeProposto(), formato, componente: comp, aggiungi: comp === 'carte' && fm.aggiungi.checked, modello: comp !== 'carte' && fm.modello.checked });
    });
  };
  const rinominaColl = (b) => {
    const c = collDi(b.dataset.coll), i = Object.assign(document.createElement('input'), { value: c.nome, maxLength: 60, className: 'ce-coll-input' });
    i.setAttribute('aria-label', tr('d.nome_della_collezione')); b.replaceWith(i); i.focus(); i.select();
    let fatto = false;
    const fine = (ok) => { if (fatto) return; fatto = true; if (ok && i.value.trim()) { c.nome = i.value.trim().slice(0, 60); salvaMazzo(); } paintColl(); };
    i.addEventListener('keydown', (k) => { k.stopPropagation(); if (k.key === 'Enter') fine(true); if (k.key === 'Escape') fine(false); });
    i.addEventListener('blur', () => fine(true));
  };
  const menuColl = (b) => {
    const c = collDi(b.dataset.coll);
    const p = menuPop(b, `<div class="fg-menu" role="menu"><button type="button" role="menuitem" data-cm="rinomina">${tr('d.rinomina')}</button><button type="button" role="menuitem" data-cm="duplica">${tr('d.duplica')}</button><hr><button type="button" role="menuitem" class="fg-err" data-cm="elimina">${tr('d.elimina')}</button></div>`, 180);
    p.addEventListener('click', async (ev) => {
      const az = ev.target.closest('[data-cm]')?.dataset.cm; if (!az) return;
      chiudiPopover();
      if (az === 'rinomina') rinominaColl(navColl.querySelector(`[data-coll="${CSS.escape(c.id)}"]`));
      if (az === 'duplica') { if (collAttiva !== c.id) await vaiColl(c.id); creaColl({ nome: tr('x.carte.nome_copia', { x: c.nome }).slice(0, 60), formato: c.formato, componente: c.componente || 'carte', aggiungi: true }); }
      if (az === 'elimina') {
        const ids = base.carte.map((x) => x.id).filter((id) => progDi(id).dati.collezione === c.id);
        if (!confirm(ids.length ? tr('x.carte.elimina_coll_carte', { nome: c.nome, n: ids.length }) : tr('x.carte.elimina_coll', { nome: c.nome }))) return;
        if (ids.length) await ctxFoglio().elimina(ids);
        if (mazzo.design) for (const k of ['fronti', 'dorsi']) mazzo.design[k] = (mazzo.design[k] || []).filter((x) => x.collezione !== c.id);
        mazzo.collezioni = mazzo.collezioni.filter((x) => x.id !== c.id);
        await salvaMazzo.ora(); await vaiColl('');
      }
    });
  };
  navColl.addEventListener('click', (ev) => {
    const piu = ev.target.closest('[data-nuova-coll]'); if (piu) { dialogoColl(piu); return; }
    const b = ev.target.closest('[data-coll]'); if (b && b.dataset.coll !== collAttiva) vaiColl(b.dataset.coll);
  });
  navColl.addEventListener('dblclick', (ev) => { const b = ev.target.closest('[data-coll]'); if (b?.dataset.coll) rinominaColl(b); });
  navColl.addEventListener('contextmenu', (ev) => { const b = ev.target.closest('[data-coll]'); if (!b?.dataset.coll) return; ev.preventDefault(); menuColl(b); });
  paintColl();
  page.querySelectorAll('[data-menu-top]').forEach((b) => b.addEventListener('click', () => {
    const k = b.dataset.menuTop;
    if (!fg) return;
    if (k === 'vista') fg.menuVista(b);
    else if (k === 'pannello') fg.menuPannello(b);
    else if (k === 'file') menuFile(b);
    else menuStampa(b);
  }));

  /* --- M53.2: la scheda Design, Fronti e Dorsi con le loro regole --- */
  const campiRegola = () => campiTutti().filter((c) => ['testo', 'numero', 'elenco'].includes(c.tipo) && !['testo', 'ambientazione', 'autore'].includes(c.k));
  const valoriDi = (k) => [...new Set([...(mazzo.campi.find((c) => c.k === k)?.valori || []), ...datiCarte().map((c) => String(c.dati[k] ?? '').trim()).filter(Boolean)])];
  const dorsoMazzo = () => (base.dorso ? (base.dorso.startsWith('res://') ? `/${base.dorso.slice(6)}` : raw(g, `digital/${base.dorso}`)) : '');
  const dz = (id) => [...mazzo.design.fronti, ...mazzo.design.dorsi].find((x) => x.id === id);
  const sezioneDesign = (k) => {
    const lista = designiColl(mazzo.design[k], collAttiva), n = quante(lista), fronte = k === 'fronti', attivo = fronte ? (faccia !== 'retro' ? designInModifica()?.id : null) : retroMazzo() ? dorsoInModifica().id : null;
    const mini = (x) => (fronte ? svgCarta(x.elementi, { ...DATI0, nome: x.nome, tipo: tr('d.tipo') }, palDi(x), lib, { formato: x.formato, angoli: true }) : (x.src || (x.regola ? '' : dorsoMazzo())) ? `<img src="${esc(x.src || (x.regola ? '' : dorsoMazzo()))}" alt="">` : `<span class="ce-dz-nessuno">${tr('d.nessun_dorso')}</span>`);
    const pop = (x) => `<li class="ce-dz-pop" data-dz-pop="${esc(x.id)}"><div class="ce-dz-quando"><span>${tr('d.quando')}</span><select data-dz-campo aria-label="${tr('d.campo_2')}">${campiRegola().map((c) => `<option value="${esc(c.k)}"${x.regola.campo === c.k ? ' selected' : ''}>${esc(c.nome)}</option>`).join('')}</select>
      <select data-dz-op aria-label="${tr('d.condizione')}">${[['è', tr('x.carte.op_e')], ['non è', tr('x.carte.op_non_e')]].map(([o, n]) => `<option value="${o}"${x.regola.op === o ? ' selected' : ''}>${n}</option>`).join('')}</select>
      <input data-dz-valore list="dz-v-${esc(x.id)}" value="${esc(x.regola.valore || '')}" aria-label="${tr('d.valore')}" placeholder="${tr('x.carte.valore_min')}"><datalist id="dz-v-${esc(x.id)}">${valoriDi(x.regola.campo).map((v) => `<option value="${esc(v)}">`).join('')}</datalist></div>
      <label class="ce-campo"><span>${tr('d.nome')}</span><input data-dz-nome value="${esc(x.nome)}" maxlength="60"></label><div class="row"><button class="btn small ink" data-dz-fatto>${tr('d.fatto')}</button><span class="spacer"></span><button class="btn ghost small" data-dz-via>${tr('d.elimina')}</button></div></li>`;
    const riga = (x) => {
      const c = n.get(x.id) || 0, ris = !x.regola;
      return `<li class="ce-dz hov-host${x.id === attivo ? ' attivo' : ''}${ris ? ' riserva' : ''}${c ? '' : ' vuoto'}" data-liv="${esc(x.id)}"${ris ? '' : ' draggable="true"'}>${hovAzioni(ris ? ['duplica'] : ['duplica', 'elimina'], ris ? tr('d.tutte_le_altre_carte') : x.nome)}<span class="ce-dz-mini">${mini(x)}</span><span class="ce-dz-testo"><b>${esc(x.nome || (ris ? tr('d.tutte_le_altre_carte') : ''))}</b>
        ${ris ? `<span class="ce-dz-pill fissa">${esc(fraseRegola(null, mazzo.campi, c))}</span>` : `<button type="button" class="ce-dz-pill" data-dz-regola="${esc(x.id)}" aria-expanded="${popover === x.id}">${esc(fraseRegola(x.regola, mazzo.campi, c))}</button>`}</span></li>${popover === x.id && !ris ? pop(x) : ''}`;
    };
    return `<details class="ce-dz-sez" data-dz-sez="${k}"${dzChiuse.has(k) ? '' : ' open'}><summary><svg class="sez-freccia" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6l4 4 4-4"/></svg>${fronte ? tr('d.fronti') : tr('d.dorsi')}</summary><ol class="ce-dz-lista" data-dz-lista="${k}">${lista.map(riga).join('')}</ol><div class="ce-liv-linea" data-liv-linea hidden></div>
      <button class="btn ghost small" data-dz-piu="${k}" title="${fronte ? tr('d.duplica_il_design_selezionato_con_una_re') : tr('d.un_dorso_per_le_carte_di_una_regola')}">${fronte ? tr('d.fronte_2') : tr('d.dorso')}</button>${fronte ? '' : '<input type="file" hidden accept="image/png,image/jpeg" data-dz-file>'}</details>`;
  };
  const dzChiuse = new Set();
  const nuovaRegola = () => ({ campo: 'tipo', op: 'è', valore: valoriDi('tipo').find((v) => v !== String(prog.dati.tipo || '')) || valoriDi('tipo')[0] || '' });
  const collegaDesign = (l) => {
    l.querySelector('[data-design-attiva]')?.addEventListener('click', () => {
      prima();
      const v = ver();
      mazzo.design = { fronti: [{ id: 'riserva', nome: tpl[v.template]?.nome || 'Design', regola: null, template: v.template, elementi: copia(v.elementi) }], dorsi: [{ id: 'riserva-dorso', nome: tr('d.dorso_del_mazzo'), regola: null }] };
      designSel = null; tutto();
      toast(tr('d.design_del_mazzo_vale_per_tutte_le_altre'));
    });
    if (!deck()) return;
    // M58.14: Duplica · Elimina di un design, dai bottoni al passaggio e dal tasto destro (con Annulla)
    const azDesign = (az, li) => {
      const x = dz(li.dataset.liv), k = mazzo.design.fronti.includes(x) ? 'fronti' : 'dorsi', L = mazzo.design[k];
      if (!x) return;
      prima();
      if (az === 'duplica') {
        const nuovo = { ...copia(x), id: `${k === 'fronti' ? 'd' : 'b'}${Date.now().toString(36)}`, nome: tr('x.carte.nome_copia', { x: x.regola ? x.nome : tr('d.tutte_le_altre_carte') }).slice(0, 60), regola: x.regola ? copia(x.regola) : nuovaRegola() };
        L.splice(x.regola ? L.indexOf(x) + 1 : L.length - 1, 0, nuovo);   // la Riserva resta ultima
        if (k === 'fronti') designSel = nuovo.id; tutto();
        requestAnimationFrame(() => page.querySelector(`[data-liv="${CSS.escape(nuovo.id)}"]`)?.classList.add('hov-acceso'));
        toast(tr('d.design_duplicato'));
      }
      if (az === 'elimina' && x.regola) {
        mazzo.design[k] = L.filter((y) => y !== x);
        if (designSel === x.id) designSel = null; if (dorsoSel === x.id) dorsoSel = null;
        popover = null; tutto();
        toast(tr('av.design_el', { x: x.nome }), false, { testo: tr('d.annulla'), fn: () => { annulla(); salvaMazzo(); } });
      }
    };
    l.querySelectorAll('.ce-dz').forEach((li) => {
      li.addEventListener('click', (ev) => { const hb = ev.target.closest('[data-hov]'); if (!hb) return; ev.stopImmediatePropagation(); if (hb.dataset.hov === 'piu') menuDesign(hb, li); else azDesign(hb.dataset.hov, li); }, true);
      li.addEventListener('contextmenu', (ev) => { ev.preventDefault(); menuDesign(li, li); });
    });
    const menuDesign = (ancora, li) => {
      const voci = li.classList.contains('riserva') ? [['duplica', tr('d.duplica')]] : [['duplica', tr('d.duplica')], ['elimina', tr('d.elimina')]];
      const p = menuPop(ancora, `<div class="fg-menu" role="menu">${voci.map(([k, t]) => `<button type="button" role="menuitem" data-dzm="${k}"${k === 'elimina' ? ' class="pericolo"' : ''}>${t}</button>`).join('')}</div>`, 200);
      p?.querySelectorAll?.('[data-dzm]').forEach((b) => b.addEventListener('click', () => { chiudiPopover(); azDesign(b.dataset.dzm, li); }));
    };
    l.querySelectorAll('[data-dz-sez]').forEach((s) => s.addEventListener('toggle', () => { if (s.open) dzChiuse.delete(s.dataset.dzSez); else dzChiuse.add(s.dataset.dzSez); }));
    l.querySelectorAll('[data-dz-lista="fronti"] .ce-dz').forEach((li) => li.addEventListener('click', (ev) => { if (ev.target.closest('[data-dz-regola]')) return; designSel = li.dataset.liv; sel = null; piu = new Set(); if (faccia === 'retro') faccia = 'fronte'; tutto(); }));
    l.querySelectorAll('[data-dz-lista="dorsi"] .ce-dz').forEach((li) => li.addEventListener('click', (ev) => { if (ev.target.closest('[data-dz-regola]') || prog.retro) return; dorsoSel = li.dataset.liv; sel = null; piu = new Set(); faccia = 'retro'; tutto(); }));   // M54.5
    l.querySelectorAll('[data-dz-regola]').forEach((b) => b.addEventListener('click', () => { popover = popover === b.dataset.dzRegola ? null : b.dataset.dzRegola; sinistraPaint(); }));
    const p = l.querySelector('[data-dz-pop]');
    if (p) {
      const x = dz(p.dataset.dzPop);
      const cambia = (fn) => { prima(); fn(); };
      p.querySelector('[data-dz-campo]').addEventListener('change', (ev) => { cambia(() => { x.regola.campo = ev.target.value; x.regola.valore = ''; }); sinistraPaint(); });
      p.querySelector('[data-dz-op]').addEventListener('change', (ev) => { cambia(() => { x.regola.op = ev.target.value; }); tutto(); });
      p.querySelector('[data-dz-valore]').addEventListener('change', (ev) => { cambia(() => { x.regola.valore = ev.target.value.trim().slice(0, 80); }); tutto(); });
      p.querySelector('[data-dz-nome]').addEventListener('change', (ev) => { cambia(() => { x.nome = ev.target.value.trim().slice(0, 60) || x.nome; }); tutto(); });
      p.querySelector('[data-dz-fatto]').addEventListener('click', () => { popover = null; tutto(); });
      p.querySelector('[data-dz-via]').addEventListener('click', () => {
        if (!confirm(tr('x.carte.elimina_design', { nome: x.nome }))) return;
        prima();
        for (const k of ['fronti', 'dorsi']) mazzo.design[k] = mazzo.design[k].filter((y) => y !== x);
        if (designSel === x.id) designSel = null;
        popover = null; tutto();
      });
    }
    l.querySelector('[data-dz-piu="fronti"]')?.addEventListener('click', () => {
      prima();
      const da = designInModifica(), r = nuovaRegola();
      const nuovo = { ...copia(da), id: `d${Date.now().toString(36)}`, nome: r.valore || tr('d.nuovo_fronte'), regola: r };
      mazzo.design.fronti.splice(mazzo.design.fronti.length - 1, 0, nuovo);
      designSel = nuovo.id; popover = nuovo.id; sel = null; tutto();
    });
    const fd = l.querySelector('[data-dz-file]');
    if (fd) {
      l.querySelector('[data-dz-piu="dorsi"]').addEventListener('click', () => fd.click());
      leggiFile(fd, (src) => {
        prima();
        const r = nuovaRegola(), nuovo = { id: `b${Date.now().toString(36)}`, nome: r.valore ? tr('x.carte.dorso_val', { v: r.valore }) : tr('d.nuovo_dorso'), regola: r, src };
        mazzo.design.dorsi.splice(mazzo.design.dorsi.length - 1, 0, nuovo);
        popover = nuovo.id; tutto();
      });
    }
    // la prima regola vera vince: si riordinano trascinando, la Riserva resta in fondo (come i Livelli, M52.2)
    for (const k of ['fronti', 'dorsi']) {
      const lista = l.querySelector(`[data-dz-lista="${k}"]`);
      if (lista) trascinaLivelli(lista, lista.nextElementSibling, { elenco: () => [...mazzo.design[k]].reverse(), fissi: (L) => (L[0] && !L[0].regola ? [L[0]] : []), cambia: (nuovo) => { prima(); mazzo.design[k] = nuovo.reverse(); tutto(); } });
    }
  };
  /* --- M54.4: la barra Template come ShuffleKit: ricerca, Di base, i pacchetti con la loro striscia (dorso per ultimo), Sfoglia tutti, finestra del pacchetto --- */
  const pacchetti = [
    ...pkRaw.map((p) => ({ id: p.id, nome: String(p.nome || p.id), design: (p.design || []).filter((x) => tpl[`coll-${x.modello}`]).map((x) => ({ tpl: `coll-${x.modello}`, nome: String(x.nome || ''), dati: traduciEsempi(esempioPacchetto(x.esempio, x.variante), EN), dorso: Boolean(x.dorso) })) })),
    // i modelli della Collezione senza file di pacchetto: un pacchetto ciascuno, con le carte d'esempio come design
    ...Object.entries(tpl).filter(([k, t]) => k.startsWith('coll-') && !t.pacchetto).map(([k, t]) => ({ id: k.slice(5), nome: t.nome, design: t.esempi.map((x) => ({ tpl: k, nome: x.nome, dati: x, dorso: false })) })),
  ].filter((p) => p.design.length).sort((a, b) => a.nome.localeCompare(b.nome, 'it'));
  const diBase = Object.keys(tpl).filter((k) => k.startsWith('arch-'));
  const altri = Object.keys(tpl).filter((k) => !k.startsWith('arch-') && !k.startsWith('coll-'));
  const piega = (s) => [...String(s)].map((c) => c.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()[0] || c).join('');
  const trova = (s, q) => (q ? piega(s).indexOf(piega(q)) : -1);
  const evidenzia = (s, q) => { const i = trova(s, q); return i < 0 ? esc(s) : `${esc(s.slice(0, i))}<b>${esc(s.slice(i, i + q.length))}</b>${esc(s.slice(i + q.length))}`; };
  const palMini = (k, dati) => { const t = tpl[k]; return paletteCarta({ ...PAL0, ...(t.palette || {}), ...(mazzo.palette[k] || {}) }, t.fazioni ? { campo: dati.variante && t.fazioni[dati.variante] ? 'variante' : 'fazione', valori: t.fazioni } : null, dati); };   // i colori del design (la variante), anche se l'emblema è un altro
  const datiBase = (k) => tpl[k].esempi?.[0] || { nome: tpl[k].nome, tipo: tr('d.tipo'), testo: tr('x.carte.esempio_testo'), ambientazione: tr('x.carte.esempio_amb') };
  const disegnaMini = (k, dati) => { const t = tpl[k], pp = palMini(k, dati); return svgCarta(t.elementi, { ...copia(DATI0), ...dati, illustrazione: dati.illustrazione || segnaposto(pp) }, pp, lib, { formato: t.formato, angoli: true }); };
  /* M55.1: 183 miniature disegnate tutte insieme bloccavano l'editor per secondi. Ora un segnaposto, disegnato quando entra in vista
   * (osservaMini dopo ogni innerHTML che ne contiene) e tenuto in cache per template, dati e palette del mazzo */
  const miniDa = new Map(), miniCache = new Map();
  let miniN = 0;
  const svgMini = (k, dati) => { const n = String(++miniN); miniDa.set(n, [k, dati]); return `<span class="ce-lazy" data-mini="${n}"></span>`; };
  const miniCoda = [];
  let miniInCorso = false;
  const disegnaCoda = () => {   // a pezzi di 25 ms: tante miniature in vista insieme non bloccano il clic
    const t = performance.now();
    while (miniCoda.length && performance.now() - t < 25) {
      const nodo = miniCoda.shift(), args = miniDa.get(nodo.dataset.mini);
      miniDa.delete(nodo.dataset.mini);
      if (!args || !nodo.isConnected) continue;
      const ck = `${args[0]}|${JSON.stringify(args[1])}|${JSON.stringify(mazzo.palette[args[0]] || '')}`;
      if (!miniCache.has(ck)) miniCache.set(ck, disegnaMini(...args));   // shortcut: due copie della stessa miniatura in pagina condividono gli id del clipPath; uguali, quindi innocuo
      nodo.outerHTML = miniCache.get(ck);
    }
    miniInCorso = miniCoda.length > 0;
    if (miniInCorso) setTimeout(disegnaCoda, 0);
  };
  const miniIO = new IntersectionObserver((voci) => {
    for (const v of voci) if (v.isIntersecting) { miniIO.unobserve(v.target); miniCoda.push(v.target); }
    if (!miniInCorso && miniCoda.length) { miniInCorso = true; setTimeout(disegnaCoda, 0); }
  }, { rootMargin: '300px' });
  const osservaMini = (root) => root.querySelectorAll('[data-mini]').forEach((x) => miniIO.observe(x));
  const orizz = (k) => { const F = dimFormato(tpl[k].formato); return F.w > F.h; };
  const miniBtn = (k, dati, nome, attr) => `<button type="button" class="ce-mini${orizz(k) ? ' or' : ''}" ${attr} title="${esc(nome)}">${svgMini(k, dati)}</button>`;
  const striscia = (html) => `<div class="ce-striscia-h" data-striscia-h>${html}</div>`;
  const listaTemplate = (q) => {
    q = q.trim();
    if (oggetto()) {   // richiesta 35: i template delle carte non stanno su un A4 o su un 600 × 350; solo il modello del componente e Vuoto
      const f = collDi(collAttiva).formato, c = compDi(collAttiva);
      return `<div class="ce-tpl-ogg">${[['base', tr('x.carte.tpl_di_base', { x: NOMI_COMP[c] }), true], ['vuoto', tr('d.vuoto'), false]].filter(([, n]) => !q || trova(n, q) >= 0).map(([k, n, m]) => `<button type="button" class="ce-tpl-ogg-b" data-tpl-ogg="${k}"><span class="ce-tpl-ogg-svg">${svgCarta(elementiOggetto(c, f, m), {}, {}, lib, { formato: f })}</span><b>${esc(n)}</b></button>`).join('') || `<p class="hint">${tr('x.carte.nessun_tpl', { q: esc(q) })}</p>`}</div>`;
    }
    const base = diBase.filter((k) => !q || trova(tpl[k].nome, q) >= 0);
    const pk = pacchetti.map((p, i) => ({ p, i, ds: p.design.map((x, j) => ({ x, j })).filter(({ x }) => !q || trova(p.nome, q) >= 0 || trova(x.nome, q) >= 0) })).filter((r) => r.ds.length);
    const al = altri.filter((k) => !q || trova(tpl[k].nome, q) >= 0);
    if (q && !base.length && !pk.length && !al.length) return `<p class="hint ce-tpl-nessuno">${tr('x.carte.nessun_tpl', { q: esc(q) })} <button type="button" class="link" data-sfoglia>${tr('d.sfoglia_tutti')}</button></p>`;
    let h = '';
    if (base.length) h += `<h3 class="ce-tpl-sez">${tr('d.di_base')} <span>(${base.length})</span></h3>${striscia(base.map((k) => miniBtn(k, datiBase(k), tpl[k].nome, `data-tpl="${esc(k)}"`)).join(''))}`;
    for (const { p, i, ds } of pk) {
      const d0 = p.design.findIndex((x) => x.dorso);
      h += `<div class="ce-pk"><div class="ce-pk-testa"><button type="button" class="ce-pk-nome" data-pk-apri="${i}">${evidenzia(p.nome, q)} <span>(${p.design.length})</span></button><button type="button" class="btn ghost small" data-pk-usa="${i}">${tr('d.usa_pacchetto')}</button></div>
        ${striscia(ds.map(({ x, j }) => (x.dorso ? `<span class="ce-mini-dorso">${j === d0 ? '<span class="ce-mini-filetto" aria-hidden="true"></span>' : ''}<span class="ce-mini-col">${miniBtn(x.tpl, x.dati, tr('x.carte.nome_dorso', { x: x.nome }), `data-pk="${i}" data-ds="${j}"`)}<small>${tr('d.dorso_2')}</small></span></span>` : miniBtn(x.tpl, x.dati, x.nome, `data-pk="${i}" data-ds="${j}"`))).join(''))}</div>`;
    }
    if (al.length) h += `<h3 class="ce-tpl-sez">${tr('d.altri')} <span>(${al.length})</span></h3>${striscia(al.map((k) => miniBtn(k, datiBase(k), tpl[k].nome, `data-tpl="${esc(k)}"`)).join(''))}`;
    return h;
  };
  let cercaTpl = '';
  /** le strisce scorrono trascinando (M55.1: la rotellina scorre la barra, non la striscia); la sfumatura a destra c'è finché resta altro da vedere */
  const fineIO = new IntersectionObserver((voci) => { for (const v of voci) if (v.isIntersecting) { fineIO.unobserve(v.target); v.target._fine?.(); } });
  const animaStrisce = (box) => box.querySelectorAll('[data-striscia-h]').forEach((s) => {
    const fine = () => s.classList.toggle('fine', s.scrollLeft + s.clientWidth >= s.scrollWidth - 1);
    s._fine = fine; fineIO.observe(s); s.addEventListener('scroll', fine, { passive: true });   // M55.1: misurata quando entra in vista, non tutte insieme
    let da = null;
    s.addEventListener('pointerdown', (ev) => { if (ev.button === 0 && ev.clientY < s.getBoundingClientRect().top + s.clientHeight) da = { x: ev.clientX, l: s.scrollLeft, mosso: false }; });
    s.addEventListener('pointermove', (ev) => { if (!da) return; const dx = ev.clientX - da.x; if (Math.abs(dx) > 4) da.mosso = true; if (da.mosso) s.scrollLeft = da.l - dx; });
    s.addEventListener('pointerup', () => { if (da?.mosso) s.addEventListener('click', (e) => { e.stopPropagation(); e.preventDefault(); }, { capture: true, once: true }); da = null; });
    s.addEventListener('pointerleave', () => { da = null; });
  });
  const applicaTpl = (k) => {
    prima(); const t = tpl[k]; ver().template = k; ver().elementi = copia(t.elementi); if (t.formato) ver().formato = t.formato; else delete ver().formato;
    if (t.fazioni) { applicaFazioni(mazzo, k, t); salvaMazzo(); }
    for (const c of ['attacco', 'difesa']) d()[c].on = t.elementi.some((e) => e.tipo === 'stat' && e.campo === c);
    sel = null; tutto(); toast(tr('av.template', { x: t.nome }));
  };
  const designDa = (k, extra) => { const t = tpl[k]; return { template: k, elementi: copia(t.elementi), ...(t.formato ? { formato: t.formato } : {}), ...extra }; };
  const assicuraDeck = () => {
    if (deck()) return;
    const v = ver();
    mazzo.design = { fronti: [{ id: 'riserva', nome: tpl[v.template]?.nome || 'Design', regola: null, template: v.template, elementi: copia(v.elementi), ...(v.formato ? { formato: v.formato } : {}) }], dorsi: [{ id: 'riserva-dorso', nome: tr('d.dorso_del_mazzo'), regola: null }] };
  };
  /** il dorso di un pacchetto diventa il dorso del mazzo (la Riserva dei dorsi): elementi per modificarlo, e la sua immagine per la stampa e per la Digital (M53.8) */
  const dorsoDesign = async (pk, x, extra) => {
    const t = tpl[x.tpl], svg = svgCarta(t.elementi, { ...copia(DATI0), ...x.dati, illustrazione: '' }, palMini(x.tpl, x.dati), { ...lib, esporta: true }, { formato: t.formato });
    const r0 = await api(`/api/carte-editor/immagine?g=${enc(g)}`, { method: 'POST', body: await rasterizza(svg, pxDi({ formato: t.formato }), 'image/png', true) }), src = raw(g, r0.p);   // M55.1: il PNG va dritto al server, senza ridecodificarlo e ricodificarlo
    const r = designDa(x.tpl, { nome: `${pk.nome} · ${(x.nome || tr('x.carte.dorso_min')).replace(/^Dorso\b/, 'dorso')}`, src, dati: copia(x.dati), ...extra }); r.firma = firmaDorso(r); if (dorsoDellaCarta(r)) r.perCarta = true; return r;
  };
  const dorsoAlMazzo = async (pk, x) => {
    const r = mazzo.design.dorsi.find((y) => !y.regola) || (mazzo.design.dorsi.push({ id: 'riserva-dorso', regola: null }), mazzo.design.dorsi.at(-1));
    return Object.assign(r, await dorsoDesign(pk, x));
  };
  const annulla = () => {
    if (!storia.length) return;
    futuro.push(JSON.stringify({ prog, design: mazzo.design ?? null }));
    const s = JSON.parse(storia.pop());
    prog = s.prog; if (s.design) mazzo.design = s.design; else delete mazzo.design;
    sel = null; tutto();
  };
  const applicaDesign = async (pk, x) => {
    if (!x.dorso) {
      applicaTpl(x.tpl);
      if (tpl[x.tpl].fazioni && x.dati.fazione && !String(d().fazione ?? '').trim()) { d().fazione = x.dati.fazione; tutto(); }   // la carta prende i colori del design scelto, se non ne ha già
      return;
    }
    if (prog.retro) { faccia = 'retro'; applicaTpl(x.tpl); return; }   // M54.5: carta a due facce, il dorso va sul suo Retro
    try {
      prima(); assicuraDeck(); dorsoSel = (await dorsoAlMazzo(pk, x)).id; faccia = 'retro'; salvaMazzo(); schedaSx = 'design'; tutto();
      toast(tr('av.dorso_mazzo', { x: pk.nome }), false, { testo: tr('d.annulla'), fn: () => { annulla(); salvaMazzo(); } });
    } catch (e) { toast(e.message, true); }
  };
  const quantiFronti = (fr) => { const n = new Set(fr.map((x) => x.tpl)).size; return `${tr(n === 1 ? 'av.fronte1' : 'av.fronti', { n })}${fr.length > n ? tr('av.varianti', { n: fr.length }) : ''}`; };   // un design per disposizione, le palette sono varianti
  const quantiDorsi = (n) => (n ? tr(n === 1 ? 'av.un_dorso' : 'av.dorsi', { n }) : '');
  const usaPacchetto = async (pk) => {
    if (deck() && !confirm(tr('d.sostituire_i_design_del_mazzo_le_carte_e'))) return;
    try {
      prima();
      const fr = pk.design.filter((x) => !x.dorso), ds = pk.design.filter((x) => x.dorso);
      const mod = [...new Set(fr.map((x) => x.tpl))];
      // un design per disposizione: la prima è la Riserva (in fondo), le altre con una regola da scegliere; le varianti di palette restano fazioni
      const lista = mod.map((k, i) => designDa(k, { id: i ? `d${Date.now().toString(36)}${i}` : 'riserva', nome: tpl[k].nome, regola: i ? { campo: 'tipo', op: 'è', valore: tpl[k].nome } : null }));
      mazzo.design = { fronti: [...lista.slice(1), lista[0]], dorsi: [{ id: 'riserva-dorso', nome: tr('d.dorso_del_mazzo'), regola: null }] };
      for (const k of mod) if (tpl[k].fazioni) applicaFazioni(mazzo, k, tpl[k]);
      // il primo dorso è la Riserva; gli altri con una regola da scegliere, come i fronti
      if (ds.length) mazzo.design.dorsi = [...await Promise.all(ds.slice(1).map((x, i) => dorsoDesign(pk, x, { id: `r${Date.now().toString(36)}${i}`, regola: { campo: 'tipo', op: 'è', valore: x.nome } }))), await dorsoDesign(pk, ds[0], { id: 'riserva-dorso', regola: null })];
      designSel = null; sel = null; schedaSx = 'design'; salvaMazzo(); tutto();
      toast(tr('av.pacchetto', { x: pk.nome, f: quantiFronti(fr), d: quantiDorsi(ds.length) }), false, { testo: tr('d.annulla'), fn: () => { annulla(); salvaMazzo(); } });
    } catch (e) { toast(e.message, true); }
  };
  /** la finestra del pacchetto: tutti i design, se ne sceglie uno o si usa il pacchetto */
  const finestraPacchetto = (i) => {
    const pk = pacchetti[i]; let scelto = null;
    const dlg = document.createElement('dialog'); dlg.className = 'ce-pk-dlg';
    dlg.innerHTML = `<h2>${esc(pk.nome)}</h2><p class="hint">${tr('x.carte.pk_scegli', { n: pk.design.length })}</p>
      <div class="ce-pk-griglia">${pk.design.map((x, j) => `<button type="button" class="ce-pk-scheda" data-j="${j}" aria-pressed="false"><span class="ce-pk-svg${orizz(x.tpl) ? ' or' : ''}">${svgMini(x.tpl, x.dati)}</span><b>${esc(x.nome)}</b><span class="ce-chip">${x.dorso ? tr('d.dorso_2') : tr('d.fronte')}</span></button>`).join('')}</div>
      <div class="row ce-pk-azioni"><span class="spacer"></span><button type="button" class="btn ghost" data-chiudi>${tr('d.chiudi')}</button><button type="button" class="btn ink" data-usa>${tr('d.usa_pacchetto')}</button></div>`;
    document.body.append(dlg); osservaMini(dlg);
    dlg.addEventListener('close', () => dlg.remove());
    dlg.querySelector('[data-chiudi]').addEventListener('click', () => dlg.close());
    dlg.querySelectorAll('[data-j]').forEach((b) => b.addEventListener('click', () => {
      scelto = scelto === Number(b.dataset.j) ? null : Number(b.dataset.j);
      dlg.querySelectorAll('[data-j]').forEach((y) => y.setAttribute('aria-pressed', String(Number(y.dataset.j) === scelto)));
      dlg.querySelector('[data-usa]').textContent = scelto === null ? tr('d.usa_pacchetto') : tr('d.usa_questo_design');
    }));
    dlg.querySelector('[data-usa]').addEventListener('click', () => { dlg.close(); chiudiSfoglia(); if (scelto === null) usaPacchetto(pk); else applicaDesign(pk, pk.design[scelto]); });
    dlg.showModal();
  };
  /** Sfoglia tutti: la pagina intera al posto della tela */
  let sfoglia = null;
  const chiudiSfoglia = () => { if (!sfoglia) return; sfoglia = null; corpo.querySelector('[data-sfoglia-box]')?.remove(); };
  const FILTRI = [['', tr('d.tutti_i_template')], ['base', tr('d.di_base')], ['pacchetti', tr('d.pacchetti')], ['poker', tr('x.carte.verticali')], ['orizzontale', tr('x.carte.orizzontali')], ['tarocco', tr('x.carte.fmt_tarocco')]];
  const sfogliaPaint = () => {
    let box = corpo.querySelector('[data-sfoglia-box]');
    if (!box) { box = Object.assign(document.createElement('section'), { className: 'ce-sfoglia' }); box.dataset.sfogliaBox = ''; corpo.append(box); }
    const { scheda, q, filtro } = sfoglia, fmt = (k) => tpl[k].formato || 'poker';
    const okF = (k) => !['poker', 'orizzontale', 'tarocco'].includes(filtro) || fmt(k) === filtro;
    const schedaBase = (k) => `<button type="button" class="ce-sf-base" data-sf-tpl="${esc(k)}"><span class="ce-sf-svg${orizz(k) ? ' or' : ''}">${svgMini(k, datiBase(k))}</span><b>${evidenzia(tpl[k].nome, q)}</b><span class="ce-chip">${tr('x.carte.template_uno')}</span><span class="hint">${esc(tpl[k].descrizione || tr('x.carte.mm_elementi', { w: FORMATI[fmt(k)].w / 10, h: FORMATI[fmt(k)].h / 10, n: tpl[k].elementi.length }))}</span></button>`;
    let h = '';
    if (scheda === 'layout') {
      const miei = Object.keys(tpl).filter((k) => k.startsWith('salvato-') && (!q || trova(tpl[k].nome, q) >= 0));
      h = miei.length ? `<div class="ce-sf-griglia">${miei.map(schedaBase).join('')}</div>` : `<p class="hint">${tr('d.i_layout_che_salvi_con_salva_come_templa')}</p>`;
    } else {
      const base = filtro === 'pacchetti' ? [] : diBase.filter((k) => okF(k) && (!q || trova(tpl[k].nome, q) >= 0));
      const pk = filtro === 'base' ? [] : pacchetti.map((p, i) => ({ p, i })).filter(({ p }) => (!['poker', 'orizzontale', 'tarocco'].includes(filtro) || p.design.some((x) => fmt(x.tpl) === filtro)) && (!q || trova(p.nome, q) >= 0 || p.design.some((x) => trova(x.nome, q) >= 0)));
      if (base.length) h += `<h3 class="ce-tpl-sez">${tr('d.di_base')} <span>(${base.length})</span></h3><div class="ce-sf-griglia">${base.map(schedaBase).join('')}</div>`;
      if (pk.length) h += `<h3 class="ce-tpl-sez">${tr('d.pacchetti')} <span>(${pk.length})</span></h3><div class="ce-sf-griglia pk">${pk.map(({ p, i }) => { const fr = p.design.filter((x) => !x.dorso), dd = p.design.filter((x) => x.dorso), ven = [...fr.slice(0, 3), ...dd.slice(0, 1)];
        return `<button type="button" class="ce-sf-pk" data-pk-apri="${i}"><span class="ce-ventaglio">${ven.map((x, j) => `<span class="ce-sf-svg${orizz(x.tpl) ? ' or' : ''}" style="--r:${(j - (ven.length - 1) / 2) * 6}deg;--x:${(j - (ven.length - 1) / 2) * 34}px">${svgMini(x.tpl, x.dati)}</span>`).join('')}</span><b>${evidenzia(p.nome, q)}</b><span class="hint">${quantiFronti(fr)}${quantiDorsi(dd.length)}</span></button>`; }).join('')}</div>`;
      if (!h) h = `<p class="hint">${tr('x.carte.nessun_tpl', { q: esc(q) })}</p>`;
    }
    box.innerHTML = `<div class="ce-sf-testa"><button type="button" class="btn ghost small" data-sf-esci>${tr('d.torna_all_editor')}</button><div class="seg" role="group" aria-label="${tr('d.sfoglia')}">${[['template', tr('d.template')], ['layout', tr('d.i_tuoi_layout')]].map(([k, n]) => `<button type="button" data-sf-scheda="${k}" aria-pressed="${scheda === k}">${n}</button>`).join('')}</div>
      <input class="pill ce-cerca" type="search" data-sf-cerca placeholder="${tr('d.cerca_template_e_pacchetti')}" aria-label="${tr('d.cerca_template_e_pacchetti')}" value="${esc(q)}"><select class="pill" data-sf-filtro aria-label="${tr('d.filtro')}">${FILTRI.map(([k, n]) => `<option value="${k}"${filtro === k ? ' selected' : ''}>${n}</option>`).join('')}</select></div><div class="ce-sf-corpo">${h}</div>`;
    osservaMini(box);
    box.querySelector('[data-sf-esci]').addEventListener('click', chiudiSfoglia);
    box.querySelectorAll('[data-sf-scheda]').forEach((b) => b.addEventListener('click', () => { sfoglia.scheda = b.dataset.sfScheda; sfogliaPaint(); }));
    const ci = box.querySelector('[data-sf-cerca]');
    ci.addEventListener('input', () => { sfoglia.q = ci.value; sfogliaPaint(); const n = corpo.querySelector('[data-sf-cerca]'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); });
    box.querySelector('[data-sf-filtro]').addEventListener('change', (ev) => { sfoglia.filtro = ev.target.value; sfogliaPaint(); });
    box.querySelectorAll('[data-sf-tpl]').forEach((b) => b.addEventListener('click', () => { chiudiSfoglia(); applicaTpl(b.dataset.sfTpl); }));
    box.querySelectorAll('[data-pk-apri]').forEach((b) => b.addEventListener('click', () => finestraPacchetto(Number(b.dataset.pkApri))));
  };
  const apriSfoglia = () => { sfoglia = { scheda: 'template', q: cercaTpl, filtro: '' }; sfogliaPaint(); corpo.querySelector('[data-sf-cerca]')?.focus(); };
  const collegaListaTpl = (box) => {
    box.querySelectorAll('[data-tpl-ogg]').forEach((b) => b.addEventListener('click', () => { prima(); ver().elementi = elementiOggetto(compDi(collAttiva), collDi(collAttiva).formato, b.dataset.tplOgg === 'base'); sel = null; tutto(); toast(tr('av.dati_restano', { x: b.textContent.trim() })); }));
    box.querySelectorAll('[data-tpl]').forEach((b) => b.addEventListener('click', () => applicaTpl(b.dataset.tpl)));
    box.querySelectorAll('[data-pk]').forEach((b) => b.addEventListener('click', () => { const pk = pacchetti[Number(b.dataset.pk)]; applicaDesign(pk, pk.design[Number(b.dataset.ds)]); }));
    box.querySelectorAll('[data-pk-apri]').forEach((b) => b.addEventListener('click', () => finestraPacchetto(Number(b.dataset.pkApri))));
    box.querySelectorAll('[data-pk-usa]').forEach((b) => b.addEventListener('click', async () => { b.disabled = true; b.setAttribute('aria-busy', 'true'); try { await usaPacchetto(pacchetti[Number(b.dataset.pkUsa)]); } finally { b.disabled = false; b.removeAttribute('aria-busy'); } }));
    box.querySelector('[data-sfoglia]')?.addEventListener('click', apriSfoglia);
    animaStrisce(box); osservaMini(box);
  };
  /* --- M58.5: AI editor (richiesta 31). Il modello risponde con operazioni (operazioni.js); qui si applicano in un solo passo di Ctrl+Z. --- */
  const ai = { filo: null, turni: [], lavoro: null, campo: '', correggi: null, ambito: null, el: null, solo: null };
  const nomeEl = (e) => e.nome || (e.campo ? nomeCampo(e.campo, mazzo.campi) : e.tipo === 'costo' ? tr('d.costo') : { testo: tr('d.testo'), immagine: tr('d.immagine'), riquadro: tr('d.forma'), stat: tr('d.statistica'), ripeti: tr('d.icona_ripetuta') }[e.tipo] || tipoNome(e.tipo));
  const nomeFronte = (v) => v.nome || (v.regola ? testoRegola(v.regola, mazzo.campi) : mazzo.design?.fronti?.length > 1 ? tr('d.tutte_le_altre') : tr('d.tutte_le_carte'));
  const colonneAI = () => (fg ? fg.colonne() : [...tuttiCampi(mazzo.campi).map((c) => ({ ...c, fonte: mazzo.campi.includes(c) ? 'mazzo' : 'base', stat: c.tipo === 'stat', tipo: tipoColonna(c.tipo) })),
    { k: 'copie', nome: tr('d.copie'), tipo: 'numero', fonte: 'base' }, ...schema.map((s) => ({ k: s.k, nome: s.k, tipo: s.scelte ? 'elenco' : tipoColonna(s.tipo), valori: s.scelte, fonte: 'gioco' }))]);
  const idsAI = () => base.carte.map((c) => c.id);
  const fronteAI = () => (vista === 'carta' && faccia !== 'retro' ? ver() : designRiga(fg?.attiva()));
  const ambitoAI = () => {
    if (ai.el) return ai.ambito === 'el-questa' && prog.id ? 'el-questa' : 'el-tutte';
    const a = (ai.ambito?.startsWith('el-') ? null : ai.ambito) || (sceltiMz.size ? 'scelte' : vista === 'carta' && prog.id ? 'questa' : 'tutte');
    return a === 'scelte' && !sceltiMz.size ? 'tutte' : a === 'questa' && !prog.id ? 'tutte' : a;
  };
  const nomeAmbito = (a) => (a.startsWith('el-') ? `${ai.el.ids.length > 1 ? tr('ai.n_elementi', { n: ai.el.ids.length }) : tr('ai.elemento', { nome: ai.el.nome })} · ${a === 'el-questa' ? tr('ai.questa_carta') : tr('ai.tutte_carte')}` : a === 'scelte' ? tr(sceltiMz.size === 1 ? 'ai.selezionata' : 'ai.selezionate', { n: sceltiMz.size }) : a === 'questa' ? tr('ai.Questa_carta') : tr('ai.Tutte_carte', { n: idsAI().length }));
  const esempiAI = () => {
    if (ai.el) { const t = el(ai.el.ids[0])?.tipo; return t === 'testo' ? [tr('ai.es.t1'), tr('ai.es.t2'), tr('ai.es.t3')] : t === 'costo' ? [tr('ai.es.c1'), tr('ai.es.c2'), tr('ai.es.c3')] : [tr('ai.es.e1'), tr('ai.es.e2'), tr('ai.es.e3')]; }
    const cols = colonneAI(), testo = fronteAI().elementi.find((e) => e.tipo === 'testo' && e.campo && e.campo !== 'nome');
    const scelta = cols.find((c) => c.tipo === 'elenco' && c.valori?.length), icona = Object.values(lib.costi || {})[0];
    return [testo ? tr('ai.es.campo', { campo: nomeCampo(testo.campo, mazzo.campi) }) : tr('ai.es.testo'),
      scelta && icona ? tr('ai.es.costo_in_piu', { v: scelta.valori[0], icona: icona.nome.toLowerCase() }) : tr('ai.es.nome'),
      cols.some((c) => c.k === 'costo') ? tr('ai.es.costo') : tr('ai.es.rarita')];
  };
  /* M62.3 + M62.11 (richiesta 36 §1 e §6.4): su un progetto senza carte l'AI editor guida la prima carta a tessere; il modello non serve, la carta nasce dal modello scelto con i suoi dati d'esempio */
  const GENERI = [
    { k: 'prese', file: 'prese', ha: (d) => d.costo && !d.testo, nome: tr('gen.prese'), riga: tr('gen.prese.riga'), pk: ['tombola', 'ciottolo', 'trottola'], apri: tr('gen.prese.apri') },
    { k: 'deck', file: 'deck-building', ha: (d) => d.costo && d.attacco, nome: tr('gen.deck'), riga: tr('gen.deck.riga'), pk: ['ballata', 'cappelluna', 'fiera'], apri: tr('gen.deck.apri') },
    { k: 'testo', file: 'party', ha: (d) => d.testo && !d.costo && !d.attacco, nome: tr('gen.testo'), riga: tr('gen.testo.riga'), pk: ['battuta', 'ripasso', 'scintilla'], apri: tr('gen.testo.apri') },
    { k: 'risorse', file: 'set-collection', ha: (d) => d.costo && !d.attacco && d.tipo, nome: tr('gen.risorse'), riga: tr('gen.risorse.riga'), pk: ['mercante', 'zecca', 'germogli'] },
    { k: 'evento', file: 'eventi', ha: (d) => d.tipo && d.testo && !d.attacco, nome: tr('gen.evento'), riga: tr('gen.evento.riga'), pk: ['adunata', 'cronaca', 'alba'] },
    { k: 'pers', file: 'ruoli', ha: (d) => d.attacco && d.difesa, nome: tr('gen.pers'), riga: tr('gen.pers.riga'), pk: ['araldo', 'notturno', 'codice'] },
  ];
  const pkDi = (id) => pacchetti.find((p) => p.id === id);
  const miniGuida = new Map(), svgGuida = (x) => (miniGuida.has(x) ? miniGuida.get(x) : (miniGuida.set(x, disegnaMini(x.tpl, x.dati)), miniGuida.get(x)));   // disegnate una volta: la guida si ridisegna a ogni paint
  const miniDi = (x) => (x ? `<div class="ce-ai-mini">${svgGuida(x)}</div>` : '');
  const guidaAttiva = () => Boolean(ai.guida?.rifai) || (ai.guida !== false && !idsAI().length && !ai.turni.length && !ai.el && Boolean(ai.guida ||= { passo: 0, scelte: [] }));
  // M62.19: le scelte della guida restano (per gioco), così dopo «Apri la carta» le briciole riportano ai passi e rifanno la prima carta
  const CHIAVE_GUIDA = `reiner.carte.guida.${g}`;
  const daChat = dallaChat(gj, base.memoria || '', lib);   // M62.25: il gioco nato in chat porta nome, mondo, genere, decisioni e icone
  const guidaFatta = () => { try { const x = JSON.parse(localStorage.getItem(CHIAVE_GUIDA) || 'null'); return x && base.progetti[x.carta] ? x : null; } catch { return null; } };
  const fileGenere = () => GENERI.find((x) => x.k === (ai.guida?.genere || guidaFatta()?.genere))?.file || '';
  /* M62.4 + M62.17 + M62.24 (36 §2, §7.2): dopo la prima carta, le domande del tipo di mazzo (digital/generi/carte/<tipo>.md, le prime 3),
   * poi quante carte, il mondo (non per il party game) e il retro; alla fine il mazzo nasce in locale e l'AI mette le icone su tutte le carte */
  const domandeGenere = new Map();
  let pagDorsi = 0;
  const leggiDomande = (file) => {
    if (domandeGenere.has(file)) return domandeGenere.get(file);
    domandeGenere.set(file, null);
    fetch(`/generi/carte/${file}.md`).then((r) => (r.ok ? r.text() : '')).then((md) => {
      const blocco = (lingua() !== 'it' && md.split(/^## Questions, in order/m)[1]?.split(/^## /m)[0]) || md.split(/^## Domande, in ordine/m)[1]?.split(/^## /m)[0] || '';   // M61.5: la tabella inglese, se c'è
      const righe = blocco.split('\n').map((r) => r.split('|').map((c) => c.trim())).filter((c) => /^\d+$/.test(c[1] || ''));
      domandeGenere.set(file, righe.slice(0, 3).map((c) => ({ testo: c[2], proposte: c[3].split(' · ').map((p) => p.trim()).filter(Boolean) })));
      if (aiVisibile()) sinistraPaint();
    }).catch(() => domandeGenere.set(file, []));
    return null;
  };
  const SEMI = { italiani: [tr('semi.coppe'), tr('semi.denari'), tr('semi.spade'), tr('semi.bastoni')], francesi: [tr('semi.cuori'), tr('semi.quadri'), tr('semi.fiori'), tr('semi.picche')], elementi: [tr('semi.fuoco'), tr('semi.acqua'), tr('semi.terra'), tr('semi.aria')], stagioni: [tr('semi.primavera'), tr('semi.estate'), tr('semi.autunno'), tr('semi.inverno')] };
  const SEMI_EN = { italiani: 'italian', francesi: 'french', elementi: 'element', stagioni: 'season' };   // le risposte della tabella inglese
  const semiDa = (R) => {
    const a = Object.values(R).join(' '), n = Number((Object.values(R).find((v) => /^\d$/.test(v)) || '4'));
    const par = a.match(/\(([^)]+)\)/)?.[1]?.split(',').map((x) => x.trim()).filter(Boolean);
    const base = par?.length > 1 ? par.map((x) => x[0].toUpperCase() + x.slice(1)) : SEMI[Object.keys(SEMI).find((k) => a.toLowerCase().includes(k.slice(0, 6)) || a.toLowerCase().includes(SEMI_EN[k]))] || SEMI.francesi;
    return [...base, tr('semi.stelle'), tr('semi.lune'), tr('semi.soli')].slice(0, Math.max(2, n));
  };
  const valoriDa = (R) => {
    const v = Object.values(R).find((x) => /\d+-\d+/.test(x)) || '1-10', [a, b] = v.match(/(\d+)-(\d+)/).slice(1).map(Number);
    const L = Array.from({ length: Math.max(1, b - a + 1) }, (_, i) => String(a + i));
    return /figure|face|court/i.test(v) ? [...L.slice(0, -3), tr('semi.fante'), tr('semi.cavallo'), tr('semi.re')] : L;
  };
  const passiDopo = (x) => {
    const gen = GENERI.find((y) => y.k === x.genere), D = leggiDomande(gen.file);
    if (D === null) return null;
    const R = x.dopo.risposte, L = D.map((d) => ({ ...d, k: d.testo }));
    const nPrese = gen.k === 'prese' ? semiDa(R).length * valoriDa(R).length : 0;
    L.push({ k: 'n', testo: tr('dopo.quante'), proposte: [...new Set([...(nPrese ? [String(nPrese)] : []), '20', '40', '60'])].slice(0, 3) });
    if (gen.k !== 'testo') L.push({ k: 'mondo', testo: tr('dopo.mondo'), proposte: [tr('dopo.m1'), tr('dopo.m2'), tr('dopo.m3'), tr('dopo.m4')] });
    L.push({ k: 'retro', testo: tr('dopo.retro'), dorsi: true });
    if (gen.k !== 'testo' && daChat?.pitch && !('mondo' in R)) R.mondo = daChat.pitch;   // M62.25: il mondo l'ha già detto la chat
    return L;
  };
  const htmlDopo = (x) => {
    const L = passiDopo(x);
    if (!L) return `<p class="hint">${tr('dopo.preparo')}</p>`;
    const d = L.find((y) => !(y.k in x.dopo.risposte));
    if (!d) return '';
    let tessere;
    // M62.27: i dorsi veri (template e Libreria) come immagini, 3 alla volta, con «Altre opzioni»
    if (d.dorsi) { let tutti = []; try { tutti = catDorsi().filter((y) => (y.fonte === 'pacchetti' || y.fonte === 'tema') && y.formato === formatoMazzo()); } catch { /* pacchetti non letti */ }
      const np = Math.ceil(tutti.length / 3) || 1, dr = tutti.slice((pagDorsi % np) * 3, (pagDorsi % np) * 3 + 3);
      tessere = [...dr.map((y, i) => `<div class="ce-ai-tw"><button type="button" class="ce-ai-tessera" data-dp-dorso="${esc(y.k)}"><span class="mono">${i + 1}</span><div class="ce-ai-mini">${miniDorso(y)}</div><b>${esc(y.nome)}</b></button></div>`),
        ...(np > 1 ? [`<div class="ce-ai-tw"><button type="button" class="ce-ai-tessera ce-ai-altre" data-dp-altri><span class="ce-ai-mini" aria-hidden="true">↻</span><b>${tr('guida.altre')}</b><small>${tr('guida.altri_dorsi')}</small></button></div>`] : []),
        `<div class="ce-ai-tw"><button type="button" class="ce-ai-tessera solo-testo" data-dp="${tr('dopo.no_retro')}"><b>${tr('dopo.no_retro')}</b></button></div>`].join(''); }
    else tessere = d.proposte.map((p, i) => `<div class="ce-ai-tw"><button type="button" class="ce-ai-tessera solo-testo" data-dp="${esc(p)}"><span class="mono">${i + 1}</span><b>${esc(p)}</b></button></div>`).join('');
    return `<div class="ce-ai-guida ce-ai-dopo"><h3>${esc(d.testo)}</h3><div class="ce-ai-tessere">${tessere}</div>${d.dorsi ? `<button type="button" class="ce-ai-nessuna" data-dp-carica>${tr('dopo.carico')}</button>` : ''}<button type="button" class="ce-ai-nessuna" data-dp-basta>${tr('dopo.basta')}</button></div>`;
  };
  const rispondiDopo = async (v, dorso = null) => {
    const x = guidaFatta(); if (!x?.dopo) return;
    const L = passiDopo(x), d = L?.find((y) => !(y.k in x.dopo.risposte)); if (!d) return;
    x.dopo.risposte[d.k] = v; localStorage.setItem(CHIAVE_GUIDA, JSON.stringify(x));
    if (dorso) { try { await applicaDorso(dorso); } catch (e) { toast(e.message, true); } }
    if (L.every((y) => y.k in x.dopo.risposte)) return creaMazzo(x);
    sinistraPaint(); scriviAI();
  };
  const creaMazzo = async (x) => {
    const R = x.dopo.risposte, gen = GENERI.find((y) => y.k === x.genere), n = Math.min(120, Number(R.n) || 40);
    x.dopo.fine = true; localStorage.setItem(CHIAVE_GUIDA, JSON.stringify(x));
    const prese = gen.k === 'prese', semi = prese ? semiDa(R) : [], valori = prese ? valoriDa(R) : [];
    const combo = prese ? semi.flatMap((s) => valori.map((v) => ({ s, v }))) : [];
    const cols = new Set(colonneAI().map((c) => c.k));
    const ops0 = prese && !cols.has('seme') ? [{ op: 'nuova_colonna', k: 'seme', nome: tr('campo.seme'), tipo: 'elenco', valori: semi }] : [];   // M61.5: chiave fissa, nome nella lingua (i progetti italiani hanno già k = seme)
    // M62.28: il colore di ogni seme dalla risposta sulla palette (nomi di colore), se no una palette di base; la colonna la crea la guida, non l'AI
    const TINTE = { rosso: '#C0392B', blu: '#2E6FB7', verde: '#2E8B57', giallo: '#D4A017', nero: '#2B2B2B', viola: '#7D3C98', arancio: '#E67E22', oro: '#C9A227', marrone: '#8B5A2B', grigio: '#7F8C8D', bianco: '#ECF0F1', rosa: '#D96C8A', red: '#C0392B', blue: '#2E6FB7', green: '#2E8B57', yellow: '#D4A017', black: '#2B2B2B', purple: '#7D3C98', orange: '#E67E22', gold: '#C9A227', brown: '#8B5A2B', grey: '#7F8C8D', white: '#ECF0F1', pink: '#D96C8A' };   // M61.5: anche le risposte in inglese
    const nomiTinte = Object.values(R).join(' ').toLowerCase().match(new RegExp(Object.keys(TINTE).join('|'), 'g')) || [];
    const tinte = semi.map((_, i) => TINTE[nomiTinte[i]] || ['#C0392B', '#2E6FB7', '#2E8B57', '#D4A017', '#7D3C98', '#2B2B2B'][i % 6]);
    if (prese && !cols.has('colore_seme')) ops0.push({ op: 'nuova_colonna', k: 'colore_seme', nome: tr('campo.colore_seme'), tipo: 'colore' });
    const dati = (i) => (prese ? { nome: tr('mazzo.di', { v: combo[i]?.v ?? i + 1, s: combo[i]?.s ?? semi[0] }), ...(cols.has('numero') ? { numero: combo[i]?.v ?? '' } : {}), seme: combo[i]?.s ?? semi[0], colore_seme: tinte[semi.indexOf(combo[i]?.s ?? semi[0])] } : { nome: tr('mazzo.carta', { n: i + 1 }) });
    if (prese) await chiediAI(tr('mazzo.prima'), { operazioni: [...ops0, ...Object.entries(dati(0)).map(([k, v]) => ({ op: 'cella', colonna: k, valore: v, carte: [x.carta] }))], messaggio: tr('mazzo.prima_ok') });
    for (let i = 1; i < n; i += 20) {
      const ops = Array.from({ length: Math.min(20, n - i) }, (_, j) => ({ op: 'nuova_carta', valori: dati(i + j) }));
      await chiediAI(tr('mazzo.carte', { a: i + 1, b: i + ops.length, n }), { operazioni: ops, messaggio: tr('mazzo.aggiunte', { n: ops.length }), fronte: (({ template, formato, elementi }) => ({ template, ...(formato ? { formato } : {}), elementi: copia(elementi) }))(verDi(progDi(x.carta))) });
    }
    if (gen.k === 'testo') return;
    // M62.17 + M62.23: una sola richiesta all'AI vera per le icone (semi, costi, risorse) dalle librerie, su tutto il mazzo
    ai.ambito = 'tutte';
    const risposte = Object.entries(R).map(([k, v]) => `${k}: ${v}`).join('; ');
    chiediAI(prese ? tr('mazzo.icone.prese', { mondo: R.mondo, semi: semi.join(', '), k: 'colore_seme', risposte }) : tr('mazzo.icone.altri', { mondo: R.mondo, risposte }), null, { applica: true });
  };
  const htmlBricioleFatte = (x) => `<nav class="ce-ai-briciole mono" aria-label="${tr('guida.passi')}"><span>${tr('guida.prima_carta')}</span>${x.scelte.map((s, j) => `<button type="button" data-gu-rifai="${j}" title="${tr('guida.rifai')}">${j === x.scelte.length - 1 ? '← ' : ''}${esc(s.nome.length > 24 ? `${s.nome.slice(0, 23)}…` : s.nome)}</button>`).join('<span>·</span>')}</nav>`;
  const domandaGuida = (G) => {
    const gen = GENERI.find((x) => x.k === G.genere);
    // M62.21: «Altre opzioni» (G.pag) scorre a gruppi di 3; si ricomincia dal primo gruppo
    const pagina = (L) => { const n = Math.ceil(L.length / 3) || 1, p = (G.pag || 0) % n; return { L: L.slice(p * 3, p * 3 + 3), altre: n > 1 }; };
    if (G.passo === 0) { const { L, altre } = pagina([...GENERI.filter((x) => x.apri), ...GENERI.filter((x) => !x.apri)].sort((a, b) => (b.k === daChat?.genere) - (a.k === daChat?.genere))); return { testo: tr('guida.cosa'), altro: true, altre, opzioni: L.map((x) => ({ nome: x.apri || tr('gen.creami', { nome: x.nome.toLowerCase(), riga: x.riga }), mini: miniDi(pkDi(x.pk[0])?.design[0]), briciola: x.nome, fai: () => Object.assign(G, { genere: x.k, forma: 'mazzo', passo: 3, pag: 0 }) })) }; }
    if (G.passo === 1) { const d = GENERI.map((x) => pkDi(x.pk[0])?.design[0]).filter(Boolean);
      return { testo: tr('guida.forma'), opzioni: [
        { nome: tr('guida.una'), riga: tr('guida.una.riga'), mini: miniDi(d[1]), fai: () => Object.assign(G, { forma: 'carta', passo: 2 }) },
        { nome: tr('guida.mazzo'), riga: tr('guida.mazzo.riga'), mini: `<div class="ce-ai-mini ce-ai-ventaglio">${d.slice(0, 5).map((x, j) => `<span style="--r:${(j - 2) * 8}deg">${svgGuida(x)}</span>`).join('')}</div>`, fai: () => Object.assign(G, { forma: 'mazzo', passo: 2 }) },
        { nome: tr('guida.non_so'), riga: tr('guida.non_so.riga'), fai: () => Object.assign(G, { forma: 'mazzo', passo: 2 }) }] }; }
    if (G.passo === 2) return { testo: tr('guida.servono'), altro: true, opzioni: GENERI.map((x) => ({ nome: x.nome, riga: x.riga, mini: miniDi(pkDi(x.pk[0])?.design[0]), fai: () => Object.assign(G, { genere: x.k, passo: 3 }) })) };
    if (G.passo === 3) { const { L, altre } = pagina([...new Set([...gen.pk, ...pacchetti.filter((p) => p.design[0] && gen.ha(pkRaw.find((r) => r.id === p.id)?.design?.[0]?.esempio || {})).map((p) => p.id)])].map(pkDi).filter(Boolean)); return { testo: tr('guida.aspetto'), altre, opzioni: L.map((p) => ({ nome: p.nome, mini: miniDi(p.design[0]), fai: () => Object.assign(G, { pk: p.id, passo: 'fine' }) })) }; }   // M62.20: il testo dell'effetto è dell'autore, la guida non lo indovina
    return { testo: '', opzioni: [] };
  };
  const creaDaGuida = async (G) => {
    const x = pkDi(G.pk)?.design[0];
    if (!x) return;
    if (G.rifai && base.progetti[G.rifai]) await ctxFoglio().elimina([G.rifai]);   // rifatta dalle briciole: la carta nuova prende il posto della prima
    const cols = new Set(colonneAI().filter((c) => !c.ro).map((c) => c.k));
    const valori = { nome: tr('guida.carta1'), ...(cols.has('testo') ? { testo: '' } : {}) };   // M62.20: niente testi inventati, si riempiono in Dati
    ai.guida = false;
    const n0 = ai.turni.length;
    await chiediAI(tr('guida.prima', { scelte: G.scelte.map((s) => s.nome).join(' · ') }), { operazioni: [{ op: 'nuova_carta', valori }], messaggio: tr('guida.creata', { nome: pkDi(G.pk).nome }), fronte: designDa(x.tpl) });
    const carta = ai.turni[n0]?.nuove?.[0];
    if (carta) localStorage.setItem(CHIAVE_GUIDA, JSON.stringify({ scelte: G.scelte, genere: G.genere, forma: G.forma, pk: G.pk, carta, dopo: { risposte: {} } })); if (carta) mostraNuova(carta);   // M62.22
  };
  const scegliGuida = (i) => {
    const G = ai.guida, o = G && domandaGuida(G).opzioni[i];
    if (!o || ai.lavoro) return;
    G.scelte.push({ passo: G.passo, nome: o.briciola || o.nome });
    o.fai(); G.pag = 0;
    if (G.passo === 'fine') creaDaGuida(G); else sinistraPaint();
  };
  const htmlGuida = () => {
    const G = ai.guida, d = domandaGuida(G);
    return `<div class="ce-ai-guida">${G.scelte.length ? `<nav class="ce-ai-briciole mono" aria-label="${tr('guida.passi')}">${G.scelte.map((s, j) => `<button type="button" data-gu-tor="${j}">${j === G.scelte.length - 1 ? '← ' : ''}${esc(s.nome.length > 24 ? `${s.nome.slice(0, 23)}…` : s.nome)}</button>`).join('<span>·</span>')}</nav>` : ''}<h3>${esc(d.testo)}</h3>
      ${G.passo === 0 && daChat ? `<p class="hint">${esc(tr('chat.da', { nome: daChat.nome, pitch: daChat.pitch }))}</p>` : ''}<div class="ce-ai-tessere${G.passo === 0 ? ' grandi' : ''}">${d.opzioni.map((o, i) => `<div class="ce-ai-tw"><button type="button" class="ce-ai-tessera${o.mini ? '' : ' solo-testo'}" data-gu-opz="${i}"><span class="mono">${i + 1}</span>${o.mini || ''}<b>${esc(o.nome)}</b>${o.riga ? `<small>${esc(o.riga)}</small>` : ''}</button></div>`).join('')}${d.altre ? `<div class="ce-ai-tw"><button type="button" class="ce-ai-tessera ce-ai-altre" data-gu-altre><span class="ce-ai-mini" aria-hidden="true">↻</span><b>${tr('guida.altre')}</b><small>${tr('guida.altre_proposte')}</small></button></div>` : ''}</div>
      ${d.altro ? `<button type="button" class="ce-ai-nessuna" data-gu-altro>${tr('guida.altro')}</button>` : ''}<button type="button" class="ce-ai-nessuna" data-gu-salta>${tr('guida.salta')}</button></div>`;
  };
  const leggiFilo = async () => { try { ai.filo = (await api(`/api/chat?g=${enc(g)}&modo=digital`)).storico.filter((m) => !m.interna); } catch { ai.filo = []; } if (aiVisibile()) sinistraPaint(); };
  const fmtUso = (u) => (u ? `${u.modello === 'sonnet' ? tr('ai.accurato') : tr('ai.veloce')} · ${u.crediti > 0 ? tr('x.carte.uso_crediti', { n: u.crediti }) + (u.saldo != null ? tr('x.carte.uso_restano', { s: u.saldo }) : '') : u.costo_usd ? `${u.costo_usd.toLocaleString(locale(), { minimumFractionDigits: 4, maximumFractionDigits: 4, useGrouping: false })} USD` : tr('ai.incluso')} · ${u.secondi} s` : '');
  const miniAI = (v, dati, b) => `<div class="ce-ai-mini${b ? ' ritaglio' : ''}">${svgCarta(v.elementi, dati, palDi(v, dati), lib, { formato: v.formato }).replace(/viewBox="[^"]*"/, (m) => (b ? `viewBox="${b.x} ${b.y} ${b.w} ${b.h}"` : m))}</div>`;
  const riquadroAI = (L) => { if (!L.length) return null; const x0 = Math.min(...L.map((e) => e.x)), y0 = Math.min(...L.map((e) => e.y)), x1 = Math.max(...L.map((e) => e.x + e.w)), y1 = Math.max(...L.map((e) => e.y + e.h)), m = Math.max(x1 - x0, y1 - y0) * 0.15; return { x: Math.round(x0 - m), y: Math.round(y0 - m), w: Math.round(x1 - x0 + 2 * m), h: Math.round(y1 - y0 + 2 * m) }; };
  /* Il turno t è ancora «in cima» se dopo il suo passo ci sono solo passi vuoti (un clic che seleziona fa prima() senza cambiare nulla).
   * togli = true li scarta, così Annulla e Correggi tolgono proprio quel turno. */
  const cimaAI = (id, togli = false) => {
    const i = storia.findLastIndex((x) => x.includes(`"ai":"${id}"`));
    if (i < 0) return false;
    const ora = JSON.stringify({ prog, design: mazzo.design ?? null });
    const ok = storia.slice(i + 1).every((x) => { const o = JSON.parse(x); return !o.ai && JSON.stringify({ prog: o.prog, design: o.design ?? null }) === ora; });
    if (ok && togli) storia.length = i + 1;
    return ok;
  };
  const statoTurno = (t) => {
    if (t.corretta) return 'corretta';   // M61.5: chiavi, il testo lo dà ST
    if (t.esito !== 'applicate') return t.esito === 'annullate' ? 'annullata' : '';
    return cimaAI(t.id) ? 'applicata' : storia.some((x) => x.includes(`"ai":"${t.id}"`)) ? 'superata' : 'annullata';
  };
  const rigaRisposta = (testo, uso, extra = '') => `<div class="ce-ai-r"><p>${esc(testo).replace(/\n/g, '<br>')}</p>${extra}<div class="ce-ai-az"><button type="button" class="btn ghost small" data-ai-copia="${esc(testo)}">${tr('ai.copia')}</button>${uso ? `<button type="button" class="btn ghost small icon" data-ai-info title="${esc(fmtUso(uso))}" aria-label="${tr('ai.modello_costo')}">${IC('<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>')}</button><span class="mono ce-ai-uso" hidden>${esc(fmtUso(uso))}</span>` : ''}</div></div>`;
  /* M58.12 (richiesta 31 §8.2, 33 §2): le tessere con la miniatura; le immagini si caricano solo qui, il modello lavora sugli id */
  // la variante a tema del gioco (gioco.json «tema», file <id>--<tema>) quando esiste
  /** M62.8: passando sopra una proposta la carta si vede grande (80% della finestra, al massimo 720 px: richiesta 36 §6), accanto al pannello senza coprire la tessera; il clic sceglie */
  const anteprimaOpz = (b, o) => {
    document.querySelector('.ce-anteprima-opz')?.remove();
    if (!o) return;
    const html = o.mini || (srcOpz(o) ? `<img src="${esc(srcOpz(o))}" alt="">` : ''); if (!html) return;
    const v = Object.assign(document.createElement('div'), { className: 'ce-anteprima-opz', innerHTML: `${html}<b>${esc(o.nome)}</b>` });
    v.setAttribute('aria-hidden', 'true'); document.body.append(v);
    const p = b.closest('.ce-sx, aside')?.getBoundingClientRect() || b.getBoundingClientRect(), r = b.getBoundingClientRect();
    v.style.left = `${Math.min(p.right + 12, innerWidth - v.offsetWidth - 8)}px`;
    v.style.top = `${Math.max(8, Math.min(r.top + r.height / 2 - v.offsetHeight / 2, innerHeight - v.offsetHeight - 8))}px`;
  };
  const srcOpz = (o) => { const v = o.icona ? iconaCosto(lib, o.icona) : null, r = o.immagine ? lib.risorse.find((x) => x.id === o.immagine && lib.tema && x.stile === lib.tema) || lib.risorse.find((x) => x.id === o.immagine) : null, c = o.caricato ? (caricati || []).find((x) => x.id === o.caricato) : null;
    return v ? `/componenti/costi/${v.file}` : r ? `/componenti/risorse/${r.file}` : c ? `/caricati/${c.file}` : ''; };
  const htmlDomanda = (t) => {
    const d = t.domanda;
    if (!d) return t.vuota ? `<div class="ce-ai-scelte"><button type="button" class="btn ghost small" data-ai-lib="carica">${tr('ai.carica')}</button><button type="button" class="btn ghost small" data-ai-lib="apri">${tr('ai.apri_lib')}</button></div>` : '';
    if (t.scelto != null) { const o = d.opzioni[t.scelto]; return `<div class="ce-ai-scelto">${o.mini || ''}${!o.mini && srcOpz(o) ? `<img src="${esc(srcOpz(o))}" alt="" width="32" height="32">` : ''}<span>${tr('ai.scelto')} <b>${esc(o.nome)}</b></span></div>`; }
    return `<div class="ce-ai-dom${t.scartata ? ' scartate' : ''}" data-ai-dom="${esc(t.id)}">${d.testo && d.testo !== t.risposta ? `<p>${esc(d.testo)}</p>` : ''}<div class="ce-ai-tessere">${d.opzioni.map((o, i) => `<div class="ce-ai-tw"><button type="button" class="ce-ai-tessera" data-ai-opz="${i}" data-ai-t="${esc(t.id)}"><span class="mono">${i + 1}</span>${o.mini || (srcOpz(o) ? `<img src="${esc(srcOpz(o))}" alt="" loading="lazy">` : '<i></i>')}<b>${esc(o.nome)}</b></button></div>`).join('')}</div>
      ${t.scartata ? '' : `<button type="button" class="ce-ai-nessuna" data-ai-altre="${t.id}">${tr('ai.nessuna')}</button>`}</div>`;
  };
  /** I 3 fronti proposti: quello di una carta del mazzo (se ce ne sono) e i template di base; la miniatura è la carta nuova già resa. */
  const opzioniFronte = (dn) => {
    const out = [], p0 = prog.id ? prog : idsAI().length ? progDi(idsAI()[0]) : null;
    if (p0) { const v = verDi(p0); out.push({ nome: tr('ai.come', { nome: p0.dati.nome || tr('ai.la_carta') }), fronte: { template: v.template, ...(v.formato ? { formato: v.formato } : {}), elementi: copia(v.elementi) } }); }
    for (const k of [...diBase, ...Object.keys(TPL)].filter((k) => tpl[k])) { if (out.length >= 3) break; if (!out.some((o) => o.fronte.template === k)) out.push({ nome: tpl[k].nome, fronte: designDa(k) }); }
    return out.map((o) => ({ ...o, mini: miniAI(o.fronte, { ...copia(DATI0), ...dn }, null) }));
  };
  /** ⋯ › Scelte ricordate: miniatura, nome, ✕ per dimenticare. */
  const menuRicordate = (ancora) => {
    const L = mazzo.scelteAI || [];
    const mini = (x) => (x.tipo === 'fronte' ? miniAI(x.valore, { ...copia(DATI0), nome: x.chiave }, null) : srcOpz({ [x.tipo]: x.valore }) ? `<img src="${esc(srcOpz({ [x.tipo]: x.valore }))}" alt="" width="32" height="32">` : '<i></i>');
    const p = menuPop(ancora, `<div class="fg-menu ce-ai-ricordate" role="dialog" aria-label="${tr('ai.ricordate')}"><b>${tr('ai.ricordate')}</b>${L.length ? L.map((x, i) => `<div class="ce-ai-ric">${mini(x)}<span><b>${esc(x.chiave === 'carte nuove' ? tr('x.carte.carte_nuove') : x.chiave)}</b> · ${esc(x.nome)}</span><button type="button" class="btn ghost small icon" data-ric-via="${i}" aria-label="${tr('ai.dimentica', { x: esc(x.chiave) })}">✕</button></div>`).join('') : `<p class="hint">${tr('ai.ricordate.vuoto')}</p>`}</div>`, 300);
    p?.querySelectorAll?.('[data-ric-via]').forEach((b) => b.addEventListener('click', () => { mazzo.scelteAI.splice(Number(b.dataset.ricVia), 1); salvaMazzo(); chiudiPopover(); menuRicordate(ancora); toast(tr('ai.dimenticata')); }));
  };
  const liAI = (r) => `<li>${esc(r).replace(/ · ricordato$/, ` <span class="ce-ai-ricordato">${tr('ai.ricordato')}</span>`)}</li>`;
  /* M58.8 (33 §2): le scelte ricordate, per gioco in _mazzo.json: {chiave, tipo: fronte|icona|immagine|caricato, nome, valore} */
  const piattoAI = (x) => String(x || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  const ricordata = (chiave, tipi) => (mazzo.scelteAI || []).find((x) => piattoAI(x.chiave) === piattoAI(chiave) && tipi.includes(x.tipo));
  const ricorda = (chiave, tipo, nome, valore) => {
    if (!chiave) return;
    mazzo.scelteAI = [{ chiave: String(chiave).slice(0, 60), tipo, nome: String(nome).slice(0, 60), valore }, ...(mazzo.scelteAI || []).filter((x) => !(piattoAI(x.chiave) === piattoAI(chiave) && x.tipo === tipo))].slice(0, 100);
    salvaMazzo();
  };
  const chiaveDomanda = (d) => d.cerca || d.chiave || String(d.testo || '').match(/per (?:il |la |lo |l'|i |le |gli )?«?([^»?]+?)»?\s*\?/)?.[1] || d.testo;
  const tipoOpz = (o) => (o.fronte ? 'fronte' : o.icona ? 'icona' : o.caricato ? 'caricato' : o.immagine ? 'immagine' : '');
  const scegliOpz = (t, i) => {
    const o = t?.domanda?.opzioni[i];
    if (!o || ai.lavoro || t.scelto != null) return;
    t.scelto = i;
    if (tipoOpz(o)) ricorda(chiaveDomanda(t.domanda), tipoOpz(o), o.nome, o.fronte || o[tipoOpz(o)]);
    chiediAI(tr('ai.scelgo', { nome: o.nome }), { operazioni: o.operazioni, messaggio: o.fronte ? tr('ai.fronte', { m: o.messaggio || tr('ai.carta_creata'), nome: o.nome }) : tr('ai.applicato', { nome: o.nome }), fronte: o.fronte });
  };
  const htmlTurno = (t) => {
    let h = `<div class="ce-ai-d${t.corretta ? ' corretta' : ''}"><span>${esc(t.richiesta)}</span>${t.corretta ? `<em class="mono">${tr('ai.st.corretta')}</em>` : ''}</div>`;
    if (!t.risposta) return h;
    // M58.13 (31 §9): la card Proposta, con Approva modifiche e «Lascia stare»; chiusa in grigio se non approvata
    if (t.esito === 'proposta' || t.esito === 'scartata') {
      const aperta = t.esito === 'proposta';
      const card = `<div class="ce-ai-card ce-ai-proposta${aperta ? '' : ' chiusa'}"><p class="ce-ai-sintesi"><b>${esc(t.risposta)}</b></p>
        ${t.riassunto.length ? `<ul>${t.riassunto.map((r) => liAI(r)).join('')}</ul>` : ''}
        ${t.primaDopo ? `<div class="ce-ai-pd">${t.primaDopo[0]}<span aria-hidden="true">→</span>${t.primaDopo[1]}</div>` : ''}
        <div class="ce-ai-card-az">${aperta ? `<button type="button" class="btn ink small" data-ai-approva="${t.id}">${tr('ai.approva')}</button><button type="button" class="ce-ai-lascia" data-ai-lascia="${t.id}">${tr('ai.lascia')}</button>` : `<span class="mono ce-ai-st">${tr('ai.non_approvata')}</span>`}</div></div>`;
      return h + rigaRisposta(t.risposta, t.uso, card).replace(`<p>${esc(t.risposta).replace(/\n/g, '<br>')}</p>`, '');
    }
    if (t.esito !== 'applicate' && t.esito !== 'annullate') return h + rigaRisposta(t.risposta, t.uso, (t.luogo != null ? `<div class="ce-ai-scelte"><button type="button" class="btn ghost small" data-ai-vai="${t.luogo}">${esc(LUOGHI[t.luogo].bottone || tr('ai.portami'))}</button></div>` : '') + (t.riprova && t === ai.turni.at(-1) ? `<div class="ce-ai-scelte"><button type="button" class="btn ghost small" data-ai-riprova="${t.id}">${tr('ai.riprova')}</button></div>` : '') + htmlDomanda(t) + (t.scelte?.length ? `<div class="ce-ai-scelte">${t.scelte.map((s) => `<button type="button" class="btn ghost small" data-ai-scelta="${esc(s)}" data-ai-t="${t.id}">${esc(s)}</button>`).join('')}</div>` : ''));
    const st = statoTurno(t), puoi = st !== 'corretta' && (st === 'applicata' || (st === 'annullata' && JSON.parse(futuro.at(-1) || '{}').ai === t.id));
    const riass = t.riassunto.map((r) => liAI(r)).join('');
    const [f1, ...resto] = t.risposta.split(/(?<=[.!?;])\s+/);
    const card = `<div class="ce-ai-card"><p class="ce-ai-sintesi"><b>${esc(f1)}</b>${resto.length ? ` ${esc(resto.join(' '))}` : ''}</p>
      ${t.riassunto.length > 3 ? `<details><summary><ul>${t.riassunto.slice(0, 3).map((r) => liAI(r)).join('')}</ul><span class="hint">${tr('ai.mostra_tutto')}</span></summary><ul>${t.riassunto.slice(3).map((r) => liAI(r)).join('')}</ul></details>` : `<ul>${riass}</ul>`}
      ${t.primaDopo ? `<div class="ce-ai-pd">${t.primaDopo[0]}<span aria-hidden="true">→</span>${t.primaDopo[1]}</div>` : ''}
      ${htmlNuove(t)}
      ${htmlControllo(t)}
      <div class="ce-ai-card-az">${st === 'corretta' ? '' : `<button type="button" class="btn ghost small" data-ai-annulla="${t.id}"${puoi ? '' : ` disabled title="${tr('ai.annulla_prima')}"`}>${st === 'annullata' ? tr('ai.rifai') : tr('ai.annulla')}</button>`}<button type="button" class="btn ghost small" data-ai-correggi="${t.id}">${tr('ai.modifica')}</button>
        <span class="spacer"></span>${t.uso ? `<span class="chip-r9">${t.uso.modello === 'sonnet' ? tr('ai.accurato') : tr('ai.veloce')}</span>` : ''}${st === 'applicata' || !st ? '' : `<span class="mono ce-ai-st">${tr(`ai.st.${st}`)}</span>`}</div></div>`;   // M62.10: «Applicata» non si scrive
    return h + rigaRisposta(t.risposta, t.uso, card).replace(`<p>${esc(t.risposta).replace(/\n/g, '<br>')}</p>`, '');
  };
  /* M58.8 (33 §3): la card delle carte nuove: la miniatura da 160 px (o la fila da 72 px), nome e «Nuova carta · riga N»; un clic la mostra */
  const htmlNuove = (t) => {
    const vive = (t.nuove || []).filter((id) => base.progetti[id]), L = vive.length ? vive.map((id) => ({ id, p: progDi(id) })) : (t.nuoveProg || []).map((p) => ({ id: '', p }));
    if (!L.length) return '';
    const mini = ({ id, p }) => `<button type="button" class="ce-ai-nuova-mini"${id ? ` data-ai-apri="${esc(id)}" aria-label="${tr('ai.mostra', { nome: esc(p.dati.nome) })}"` : ' disabled'}>${miniAI(verDi(p), p.dati, null)}</button>`;
    const riga = (id) => (id ? tr('ai.riga', { n: idsRighe().indexOf(id) + 1 }) : '');
    return L.length === 1 ? `<div class="ce-ai-nuove uno">${mini(L[0])}<p><b>${esc(L[0].p.dati.nome)}</b><span class="mono">${tr('ai.nuova_carta')}${riga(L[0].id)}</span>${L[0].id && L[0].id !== prog.id ? `<button type="button" class="btn ghost small" data-ai-apri="${esc(L[0].id)}">${vista === 'mazzo' ? tr('ai.in_dati') : tr('ai.in_design')}</button>` : ''}</p></div>`   // M62.14: il bottone resta nel filo e dice dove porta
      : `<div class="ce-ai-nuove"><span class="mono">${tr('ai.nuove', { n: L.length })}</span><div class="ce-ai-fila">${L.map(mini).join('')}</div></div>`;
  };
  /** Mostra una carta nuova: in Dati seleziona la riga (fondo accent-soft per 3 s), in Design la apre con il contorno accent per 1,5 s. */
  const mostraNuova = (id) => {
    if (!id || !base.progetti[id]) return;
    if (vista === 'mazzo') { fg?.scegli(id); nuoveAccese.add(id); segnaNuove(); setTimeout(() => { nuoveAccese.delete(id); corpo.querySelector(`.fg-tr[data-id="${CSS.escape(id)}"]`)?.classList.remove('ce-ai-nuova-riga'); }, 3000); return; }
    sessionStorage.setItem('reiner.carte.accendi', id); sessionStorage.setItem('reiner.carte.ai.segui', id); apriInDesign(id).then(() => accendiTela());
  };
  const nuoveAccese = new Set();
  const segnaNuove = () => nuoveAccese.forEach((id) => corpo.querySelector(`.fg-tr[data-id="${CSS.escape(id)}"]`)?.classList.add('ce-ai-nuova-riga'));
  const accendiTela = () => { if (sessionStorage.getItem('reiner.carte.accendi') !== (prog.id || '')) return; sessionStorage.removeItem('reiner.carte.accendi'); const tl = corpo.querySelector('[data-tela]'); tl?.classList.add('ce-ai-fatto'); setTimeout(() => tl?.classList.remove('ce-ai-fatto'), 1500); };
  const PASSI = [tr('ai.p1'), tr('ai.p2'), tr('ai.p3'), tr('ai.p4')];
  const htmlPassi = () => { const L = ai.lavoro; return `<ol class="ce-ai-passi">${PASSI.map((p, i) => `<li class="${i < L.passo ? 'fatto' : i === L.passo ? 'ora' : ''}">${i < L.passo ? '✓' : i === L.passo ? '<span class="ce-ai-spin" aria-hidden="true"></span>' : '·'} ${p}${i === 2 && L.passo === 2 && L.tot ? ` <span class="mono">${tr('ai.di', { a: L.fatte, b: L.tot })}</span>` : ''}</li>`).join('')}</ol>`; };
  const pannelloAI = () => {
    if (!ai.filo) { ai.filo = []; leggiFilo(); }
    const a = ambitoAI(), vuoto = !ai.filo.length && !ai.turni.length;
    const vecchi = ai.filo.filter((m) => m.ruolo !== 'stato').map((m) => (m.ruolo === 'designer' ? `<div class="ce-ai-d"><span>${esc(m.testo)}</span></div>` : rigaRisposta(m.testo, m.uso, m.origine === 'editor' ? '' : `<span class="mono ce-ai-da">${tr('ai.dalla_digital')}</span>`))).join('');
    return `<div class="ce-ai" data-ai>
      <div class="ce-ai-testa"><b>${tr('x.carte.ai_editor')}</b><button type="button" class="ce-ai-ambito" data-ai-ambito aria-haspopup="menu">${esc(nomeAmbito(a))} ▾</button><span class="spacer"></span>
        <button type="button" class="btn ghost small icon" data-ai-nuova title="${tr('ai.nuova_conv')}" aria-label="${tr('ai.nuova_conv')}">${IC('<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>')}</button>
        <button type="button" class="btn ghost small icon" data-ai-menu aria-haspopup="menu" aria-label="${tr('ai.altro')}">⋯</button>
        <button type="button" class="btn ghost small icon" data-ai-chiudi aria-label="${tr('ai.chiudi')}">✕</button></div>
      <div class="ce-ai-filo" data-ai-filo>${!guidaAttiva() && guidaFatta() ? htmlBricioleFatte(guidaFatta()) : ''}${guidaAttiva() && (vuoto || ai.guida.rifai) ? htmlGuida() : vuoto ? `<div class="ce-ai-vuoto"><h3>${tr('ai.cosa_cambiamo')}</h3>${esempiAI().map((x) => `<button type="button" class="ce-ai-es" data-ai-es="${esc(x)}">${esc(x)}</button>`).join('')}</div>` : vecchi + ai.turni.map(htmlTurno).join('') + (!ai.lavoro && guidaFatta()?.dopo && !guidaFatta().dopo.fine ? htmlDopo(guidaFatta()) : '')}</div>
      <div class="ce-ai-scrivi">${ai.lavoro ? htmlPassi() : ''}${ai.correggi ? `<div class="ce-ai-fascia">${tr('ai.correggendo', { ora: esc(ai.correggi.ora) })}<button type="button" class="btn ghost small icon" data-ai-noncorr aria-label="${tr('ai.rinuncia')}">✕</button></div>` : ''}
        <p class="ce-ai-dubbio"><span aria-hidden="true">✦</span> ${tr('ai.dubbio')}</p>
        <textarea rows="1" data-ai-campo placeholder="${tr('ai.campo')}">${esc(ai.campo)}</textarea>
        <div class="ce-ai-piede"><span class="mono hint">${tr('ai.abbonamento')}</span><span class="spacer"></span>${DETTA && !ai.lavoro ? `<button type="button" class="btn ghost small icon ce-ai-mic" data-ai-mic title="${tr('ai.detta')}" aria-label="${tr('ai.detta')}" aria-pressed="false">${IC('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>')}</button>` : ''}${ai.lavoro ? `<button type="button" class="ce-ai-invia ferma" data-ai-ferma title="${tr('ai.interrompi.info')}" aria-label="${tr('ai.interrompi')}">■</button>` : `<button type="button" class="ce-ai-invia${ai.campo.trim() ? ' pieno' : ''}" data-ai-applica title="${tr('ai.invia.info')}" aria-label="${tr('ai.invia')}">${IC('<path d="M12 19V5M5 12l7-7 7 7"/>')}</button>`}</div></div>
      <div class="ce-ai-maniglia" data-ai-largo aria-hidden="true"></div></div>`;
  };
  const scriviAI = () => { const f = corpo.querySelector('[data-ai-filo]'); if (f) f.scrollTop = f.scrollHeight; };
  const bloccoAI = (on) => {
    corpo.classList.toggle('ai-blocco', on); page.querySelector('.ce')?.classList.toggle('ai-blocco', on);
    corpo.querySelector('.ce-ai-pillola')?.remove();
    if (on) (corpo.querySelector('.ce-centro') || corpo).insertAdjacentHTML('beforeend', `<div class="ce-ai-pillola" role="status"><span>${tr('ai.al_lavoro')}</span><progress></progress><button type="button" class="btn ghost small" data-ai-ferma>${tr('ai.interrompi_btn')}</button></div>`);
    corpo.querySelector('.ce-ai-pillola [data-ai-ferma]')?.addEventListener('click', interrompiAI);
  };
  /** L'AI editor si vede: in Dati è aperto nella rotaia (aiDati), in Design è la scheda di sinistra. */
  const aiVisibile = () => (vista === 'mazzo' ? aiDati : schedaSx === 'ai');
  const passoAI = (n) => { ai.lavoro.passo = n; const s = corpo.querySelector('.ce-ai-passi'); if (s) s.outerHTML = htmlPassi(); bloccoAI(n >= 2); page.querySelector('[data-sx="ai"]')?.classList.toggle('al-lavoro', true); };
  /** Lo stato su cui il modello lavora: si rilegge a ogni passo, così le modifiche a mano fatte mentre pensa restano. */
  const libAI = () => ({ ...lib, caricati: caricati || [] });
  const catalogo = () => { let dorsi = []; try { dorsi = catDorsi(); } catch { /* pacchetti non ancora letti */ } return catalogoAI(lib, { dorsi, template: tpl, caricati: caricati || [] }); };
  /** I dati di una carta vuota: quelli di partenza più i predefiniti delle colonne. */
  const datiVuoti = () => { const d = { ...copia(DATI0), attacco: { on: false, v: 0 }, difesa: { on: false, v: 0 }, gioco: vuotiGioco() }; for (const c of mazzo.campi) if (c.predefinito !== undefined) d[c.k] = copia(c.predefinito); return d; };
  const statoAI = () => ({ carte: Object.fromEntries(idsAI().map((id) => [id, progDi(id).dati])), colonne: colonneAI(), elementi: fronteAI().elementi, formato: fronteAI().formato, nuova: datiVuoti() });
  const interrompiAI = () => {
    const L = ai.lavoro;
    if (!L) return;
    if (L.passo >= 2 && !confirm(tr('ai.interrompi.conferma'))) return;
    L.fermato = true; L.ctrl.abort();
    // M62.26: lo Stop sblocca sempre: se dopo 3 s il lavoro è ancora lì, si chiude a mano
    setTimeout(() => { const t = ai.turni.at(-1); if (ai.lavoro === L && t) { t.risposta = tr('ai.fermato'); t.riprova = true; fineAI(t, 'fermato'); } }, 3000);
  };
  const fineAI = (t, esito) => {
    t.esito = esito; ai.lavoro = null; bloccoAI(false);
    page.querySelector('[data-sx="ai"]')?.classList.remove('al-lavoro');
    // una proposta approvata è già nel filo: dopo basta la riga di stato
    if (t.postato) { if (esito === 'applicate') statoAIsalva(t.id, 'applicate'); }
    else api(`/api/ai-editor/storico?g=${enc(g)}`, { method: 'POST', body: JSON.stringify({ richiesta: t.richiesta, messaggio: t.risposta, riassunto: [...t.riassunto.map((x) => x.replace(/ · ricordato$/, ` · ${tr('ai.ricordato')}`)), ...(t.controllo ? [tr('ctrl.testa', { ok: t.controllo.voci.filter((v) => v.ok).length, n: t.controllo.voci.length }) + (t.controllo.correzioni.length ? tr('x.carte.controllo_filo_corr', { n: t.controllo.correzioni.length }) : '')] : [])], esito, uso: t.uso, ora: t.iso, turno: t.id, cambiate: t.cambiate?.length || 0 }) }).catch(() => {});
    t.postato = true;
    if (aiVisibile()) { sinistraPaint(); scriviAI(); }
  };
  /* M62.5 (36 §3): l'AI conosce l'interfaccia. «Dove sta…?» ha una risposta subito, senza modello, con «Portami lì» che porta e fa pulsare la cosa */
  const LUOGHI = [
    { re: /dors|retr|\bbacks?\b/, testo: tr('luogo.dorsi'), vista: 'carta', sx: 'caricati', seg: 'dorsi', punta: '[data-lib-seg="dorsi"]' },
    { re: /templat|modell|pacchett|\bpacks?\b/, testo: tr('luogo.template'), vista: 'carta', sx: 'template', punta: '[data-sx="template"]' },
    { re: /front|design del mazzo|regol|\brules?\b/, testo: tr('luogo.fronti'), vista: 'carta', sx: 'design', punta: '[data-sx="design"]' },
    { re: /element|icon|cost|risors|testo|form|resource|\btext|shape/, testo: tr('luogo.elementi'), vista: 'carta', sx: 'elementi', punta: '[data-sx="elementi"]' },
    { re: /immagin|librer|caric|foto|image|librar|upload|photo/, testo: tr('luogo.immagini'), vista: 'carta', sx: 'caricati', seg: 'immagini', punta: '[data-sx="caricati"]' },
    { re: /livell|layer/, testo: tr('luogo.livelli'), vista: 'carta', sx: 'livelli', punta: '[data-sx="livelli"]' },
    { re: /stamp|pdf|espor|print|export/, testo: tr('luogo.stampa'), vista: 'mazzo', punta: '[data-menu-top="stampa"]' },
    { re: /anteprim|preview/, testo: tr('luogo.anteprima'), vista: 'carta', punta: '[data-anteprima-top]' },
    { re: /version|cronolog|history/, testo: tr('luogo.versioni'), vista: 'carta', punta: '[data-versioni]' },
    { re: /dati|tabell|tutte le carte|altre carte|elenco|\bdata\b|table|all (the )?cards|\blist/, testo: tr('luogo.dati'), vista: 'mazzo', punta: '[data-vista="mazzo"]', bottone: tr('luogo.apri_dati') },
  ];
  const luogoDi = (r) => { const t = piattoAI(r); if (!/\b(dove|come (apro|trovo|vedo|arrivo)|where|how (do i |can i )?(open|find|see|get to))\b|(vedere|mostrami|fammi vedere) (tutte|le altre|piu) carte|(see|show me) (all|the other|more) (the )?cards/.test(t)) return null; return LUOGHI.find((l) => l.re.test(t)) || null; };
  const portamiLi = async (l) => {
    if (l.vista && vista !== l.vista) { page.querySelector(`[data-vista="${l.vista}"]`)?.click(); await new Promise((ok) => setTimeout(ok, 400)); }
    if (l.sx) { if (pannello.sx) giraPannello('sx'); schedaSx = l.sx; if (l.seg) libSeg = l.seg; sinistraPaint(); }
    if (l.seg) await new Promise((ok) => setTimeout(ok, 300));   // la Libreria disegna i segmenti dopo
    const x = page.querySelector(l.punta) || (l.sx && page.querySelector(`[data-sx="${l.sx}"]`));
    if (x) { x.scrollIntoView({ block: 'nearest' }); x.classList.remove('ce-pulsa'); void x.offsetWidth; x.classList.add('ce-pulsa'); setTimeout(() => x.classList.remove('ce-pulsa'), 1400); }
  };
  const chiediAI = async (richiesta, preset = null, { applica = false } = {}) => {   // applica: la tessera scelta è già l'approvazione (36 §7.2)
    richiesta = String(richiesta || '').trim();
    if (!richiesta || ai.lavoro) return;
    const luogo = !preset && luogoDi(richiesta);
    if (luogo) { ai.campo = ''; ai.turni.push({ id: `t${Date.now().toString(36)}`, richiesta, ora: new Date().toTimeString().slice(0, 5), riassunto: [], risposta: luogo.testo, luogo: LUOGHI.indexOf(luogo) }); sinistraPaint(); scriviAI(); return; }
    for (const x of ai.turni) if (x.esito === 'proposta') lasciaAI(x);   // un messaggio nuovo senza approvare: la proposta resta «Non approvata»
    let auto = applica;   // si applica senza chiedere: tessera scelta (preset) o immagine col nome esatto
    const adesso = new Date();
    const t = { id: `t${adesso.getTime().toString(36)}`, richiesta, ora: adesso.toTimeString().slice(0, 5), iso: adesso.toISOString(), riassunto: [] };
    const corr = ai.correggi; ai.correggi = null; ai.campo = '';
    ai.turni.push(t);
    ai.lavoro = { passo: 0, ctrl: new AbortController(), fermato: false };
    { const L = ai.lavoro; setTimeout(() => { if (ai.lavoro === L && L.passo < 2) { L.tempo = true; L.ctrl.abort(); } }, 140000); }   // M62.26: il server chiude a 60 s (due prove al massimo); oltre, mai bloccati
    // Correggi: il modello deve vedere il mazzo com'era prima della modifica da correggere; se poi non va, la si rifà
    const corrTolta = Boolean(corr && cimaAI(corr.id, true));
    if (corrTolta) annullaRipeti(false);
    sinistraPaint(); scriviAI();
    const a = ambitoAI(), scelte = a === 'scelte' ? [...sceltiMz] : a === 'questa' || a === 'el-questa' ? [prog.id] : null;
    const storiaAI = [...ai.filo.filter((m) => m.ruolo !== 'stato'), ...ai.turni.slice(0, -1).filter((x) => !(corrTolta && x === corr) && !x.corretta).flatMap((x) => [{ ruolo: 'designer', testo: x.richiesta }, { ruolo: 'co-designer', testo: x.risposta || '' }])].slice(-6);
    let modello = richiesta.length > 160 || /ridisegn|riorganizz|rifai|layout|impagina/i.test(richiesta) ? 'sonnet' : 'haiku', errori = [], r = null, ris = null;
    try {
      for (let prova = 0; prova < 2; prova++) {
        passoAI(0);
        const contesto = { ...contestoAI({ ...statoAI(), formato: dimFormato(fronteAI().formato), scelte }, (c, v) => testoCella(c, v, lib)), catalogo: catalogo(), ...(daChat ? { dalla_chat: daChat } : {}), ...(mazzo.scelteAI?.length ? { ricordate: mazzo.scelteAI.slice(0, 40).map((x) => `${x.chiave} = ${x.tipo} «${x.nome}»${x.tipo === 'fronte' ? '' : ` (${x.valore})`}`) } : {}), ambito: (ai.el ? `Cambia SOLO ${ai.el.ids.length > 1 ? 'gli elementi' : "l'elemento"} ${ai.el.ids.map((x) => `«${x}»`).join(', ')} del fronte (vale per tutte le carte che lo usano)${a === 'el-questa' ? '; se il designer vuole il cambio solo su questa carta, cambia le celle di questa carta invece dello stile' : ''}. ` : '') + (scelte ? `Lavora solo su queste carte (${scelte.join(', ')}), salvo che il designer chieda esplicitamente tutte.` : 'Tutte le carte.') };
        passoAI(1);
        r = preset ? { messaggio: preset.messaggio, operazioni: preset.operazioni, uso: null } : await api(`/api/ai-editor?g=${enc(g)}`, { method: 'POST', body: JSON.stringify({ genere: fileGenere(), richiesta: corrTolta ? `${richiesta}\n\n(Questa richiesta sostituisce «${corr.richiesta}»: quella modifica è già stata annullata, il contesto mostra il mazzo com'era prima. Parti dai valori del contesto.)` : richiesta, contesto, modello, errori, storia: storiaAI }), signal: ai.lavoro.ctrl.signal });
        t.uso = r.uso; t.risposta = r.messaggio; t.scelte = r.scelte;
        // M58.12 (31 §8.6): l'immagine chiesta per nome la cerca il programma; nome esatto si applica, il resto chiede conferma
        // un nome scritto in una colonna di immagini («Castello») non è un'immagine: passa dalla ricerca per nome
        const colImm = (k) => colonneAI().some((c) => c.tipo === 'immagine' && (c.k === k || c.nome?.toLowerCase() === String(k).toLowerCase()));
        const nomiImm = (r.operazioni || []).filter((o) => o?.op === 'cella' && typeof o.valore === 'string' && o.valore.trim() && !/^(\/|https?:|data:|giochi\/|digital\/)/.test(o.valore) && colImm(o.colonna));
        if (nomiImm.length && !r.immagine) { r.immagine = { cerca: nomiImm[0].valore, colonna: nomiImm[0].colonna, ...(nomiImm[0].carte ? { carte: nomiImm[0].carte } : {}) }; r.operazioni = r.operazioni.filter((o) => !nomiImm.includes(o)); }
        if (r.immagine && !r.operazioni?.length) {
          const im = r.immagine, dove = im.carte || scelte || (prog.id ? [prog.id] : 'tutte'), F = dimFormato(fronteAI().formato);
          const voci = [...lib.risorse.map((x) => ({ ...x, chiave: 'immagine', src: `/componenti/risorse/${x.file}` })), ...(caricati || []).map((x) => ({ ...x, chiave: 'caricato', src: `/caricati/${x.file}` }))];
          const ops = (x) => (im.colonna ? [{ op: 'cella', colonna: im.colonna, carte: dove, valore: x.src }]
            : [{ op: 'nuovo_elemento', tipo: 'immagine', [x.chiave === 'caricato' ? 'caricato' : 'risorsa']: x.id, set: { x: Math.round(F.w / 2 - 150), y: Math.round(F.h * 0.2), w: 300, h: 300 } }]);
          const { esatta, candidate: trovate } = trovaImmagini(im.cerca, voci), candidate = trovate.length ? trovate : esatta ? [esatta] : [];
          const piatto = (x) => String(x).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
          // si applica senza chiedere solo se il designer ha scritto proprio quel nome (il modello a volte corregge i refusi)
          const mem = ricordata(im.cerca, ['immagine', 'caricato']), daMem = mem && voci.find((x) => x.chiave === mem.tipo && x.id === mem.valore);
          if (daMem) { r.operazioni = ops(daMem); t.risposta = tr('ai.messo', { nome: daMem.nome }); t.riassunto.push(`${tr('ai.img_per', { nome: daMem.nome, cerca: im.cerca })} · ricordato`); auto = true; }
          else if (esatta && piatto(richiesta).includes(piatto(esatta.nome))) { r.operazioni = ops(esatta); t.risposta = tr('ai.messo', { nome: esatta.nome }); auto = true; }
          else if (candidate.length) { r.domanda = { cerca: im.cerca, testo: tr('ai.quale_img', { cerca: im.cerca }), opzioni: candidate.map((x) => ({ nome: x.nome, [x.chiave]: x.id, operazioni: ops(x) })) }; t.risposta = r.domanda.testo; }
          else { t.vuota = im.cerca; t.risposta = tr('ai.no_img', { cerca: im.cerca }); }
        }
        // una tessera senza immagine (il modello a volte dà solo il nome): l'icona della libreria comune con quel nome
        if (r.domanda?.opzioni) {
          const voci = [...Object.entries(lib.costi).filter(([id]) => !id.includes('--')).map(([id, v]) => ({ ...v, id, chiave: 'icona' })), ...lib.risorse.map((x) => ({ ...x, chiave: 'immagine' }))];
          for (const o of r.domanda.opzioni) if (o && !o.icona && !o.immagine && !o.caricato && o.nome) { const { esatta, candidate } = trovaImmagini(o.nome, voci), x = esatta || candidate[0]; if (x) o[x.chiave] = x.id; }
        }
        if (!r.operazioni?.length && r.domanda) t.domanda = r.domanda;
        // un caricato va nel gioco come copia (M47.4) prima di entrare in una cella
        for (const o of r.operazioni || []) if (o?.op === 'cella' && typeof o.valore === 'string' && o.valore.startsWith('/caricati/')) o.valore = await nelGioco(o.valore);
        if (!r.operazioni?.length) { if (corrTolta && JSON.parse(futuro.at(-1) || '{}').ai === corr.id) annullaRipeti(true); return fineAI(t, 'nessuna'); }
        const fuori = ai.el ? r.operazioni.filter((o) => o.elemento && !ai.el.ids.includes(o.elemento)) : [];
        try { if (fuori.length) throw new ErroreOperazioni(fuori.map((o) => `${o.op} su «${o.elemento}»: puoi toccare solo ${ai.el.ids.join(', ')}`)); ris = applicaOperazioni(statoAI(), r.operazioni, libAI()); break; } catch (e) { if (!(e instanceof ErroreOperazioni) || prova || preset) throw e; errori = e.errori; modello = 'sonnet'; }
      }
    } catch (e) {
      const fermato = ai.lavoro?.fermato || e.name === 'AbortError' || /Fermato/.test(e.message);
      if (corrTolta && !corr.corretta && JSON.parse(futuro.at(-1) || '{}').ai === corr.id) annullaRipeti(true);
      t.risposta = fermato ? tr('ai.fermato_nulla') : /credit|limit|quota|usage/i.test(e.message) ? tr('ai.crediti')
        : e instanceof ErroreOperazioni ? tr('ai.non_valida') : tr('ai.non_risposto', { e: e.message });
      if (ai.lavoro?.tempo) t.risposta = tr('ai.tempo');
      t.riprova = !fermato || Boolean(ai.lavoro?.tempo);   // M62.26: dopo un errore o un tempo scaduto, «Riprova» rifà la stessa richiesta
      if (fermato) ai.campo = richiesta;
      return fineAI(t, fermato && !ai.lavoro?.tempo ? 'fermato' : 'errore');
    }
    // M58.8 (33 §1-2): carte nuove in un mazzo senza fronti: prima si sceglie il fronte fra 3, ognuno reso con i dati della carta nuova
    if (!preset && ris.nuove?.length && !deck()) {
      const dn = ris.carte[ris.nuove[0]], chiave = dn.tipo || 'carte nuove', mem = ricordata(chiave, ['fronte']), opz = mem ? [] : opzioniFronte(dn);
      if (mem) { t.fronte = mem.valore; auto = true; t.riassunto.push(`${tr('ai.fronte_ric', { nome: mem.nome })} · ricordato`); }
      else if (opz.length >= 2) {
        t.domanda = { chiave, testo: ris.nuove.length > 1 ? tr('ai.quale_fronte_n', { n: ris.nuove.length }) : tr('ai.quale_fronte', { nome: dn.nome }), opzioni: opz.map((o) => ({ ...o, operazioni: r.operazioni, messaggio: r.messaggio })) };
        return fineAI(t, 'nessuna');
      }
    }
    // M58.13 (31 §9): le modifiche pronte diventano una Proposta; si applicano con Approva (subito solo tessera scelta o immagine col nome esatto)
    if (!preset && !auto) {
      const primaV = copia(fronteAI()), id0 = [...ris.cambiate][0] || prog.id || idsAI()[0], dati0 = id0 && copia(progDi(id0).dati);
      t.riassunto = riassuntoAI(ris, primaV, r.operazioni);
      if (id0 && (ris.cambiate.size || ris.design || !ris.nuove.length)) t.primaDopo = [miniAI(primaV, dati0, null), miniAI(ris.design ? { ...primaV, elementi: ris.elementi } : primaV, ris.carte[id0] || dati0, null)];
      t.proposta = { ops: r.operazioni, corr: corrTolta ? corr : null };
      return fineAI(t, 'proposta');
    }
    return applicaAI(t, r.operazioni, ris, { corr: corrTolta ? corr : null, preset });
  };
  /* M58.8 (33 §4): il controllo completo, 7 voci, sulle carte toccate. Corregge da solo il corpo di un testo tagliato (al massimo 2 punti,
   * dentro lo stesso passo di Annulla); quello che resta diventa una proposta «Correggi così / Lascia». */
  const lum = (hex) => { const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '').trim()); if (!m) return null; const [r, g2, b] = [0, 2, 4].map((i) => { const c = parseInt(m[1].slice(i, i + 2), 16) / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g2 + 0.0722 * b; };
  const controlloCompleto = (ids) => {
    const L = ids.slice(0, 300).map((id) => ({ id, p: progDi(id) })).filter((x) => x.p), voci = [], correzioni = [], proposte = [];
    const nomi = (a) => { const u = [...new Set(a)]; return `${u.slice(0, 3).map((n) => `«${n}»`).join(', ')}${u.length > 3 ? tr('x.carte.e_altre', { n: u.length - 3 }) : ''}`; };
    const nome = (p) => p.dati.nome || tr('fg.carta');
    const pieno = (v) => (Array.isArray(v) ? v.length > 0 : Boolean(v));
    const icone = colonneAI().filter((c) => c.tipo === 'icone' || c.tipo === 'icona');
    const spazio = (v, k) => v.elementi.some((e) => e.tipo === 'costo' && (e.campo || 'costo') === k && !e.nascosto);
    // 1-2: costo e risorse nei loro spazi, con il numero di icone chiesto
    for (const [k, chi] of [['costo', tr('ctrl.costo')], ['risorse', tr('ctrl.risorse')]]) {
      const conV = L.filter(({ p }) => pieno(p.dati[k]));
      const male = conV.filter(({ p }) => !spazio(verDi(p), k) || [].concat(p.dati[k]).some((x) => x && typeof x === 'object' && !(Number(x.n) > 0)));
      voci.push(male.length ? { ok: false, t: tr('ctrl.spazio_no', { chi, x: nomi(male.map((x) => nome(x.p))) }) } : { ok: true, t: conV.length ? tr('ctrl.spazio_ok', { chi }) : tr('ctrl.niente', { chi }) });
    }
    // 3: testi nei riquadri, con il corpo non sotto il minimo; si corregge da solo fino a 2 punti
    const misurato = (e, t) => { const sz = e.modoTesto === 'adatta' ? misuraTesto(e, t).s : e.misura || 24; return { sz, taglia: misuraTesto({ ...e, misura: sz }, t).h > e.h + 2 }; };
    const tagli = [];
    for (const { id, p } of L) for (const e of verDi(p).elementi) {
      if (e.tipo !== 'testo' || e.nascosto || e.modoTesto === 'auto' || !(e.w > 0 && e.h > 0)) continue;
      const t = String(testoCampo(e, p.dati, lib) ?? ''); if (!t.trim()) continue;
      let m = misurato(e, t); if (!m.taglia) continue;
      if (e.modoTesto !== 'adatta') {
        const da = e.misura || 24, min = Math.max(6, Number(e.corpoMin) || 8);
        for (let k = 1; k <= 2 && m.taglia && da - k >= min; k++) { e.misura = da - k; m = misurato(e, t); }
        if (!m.taglia) { correzioni.push(tr('ctrl.corpo', { el: nomeEl(e), carta: nome(p), da, a: e.misura })); continue; }
        e.misura = da;
      }
      tagli.push({ id, p, e });
    }
    voci.push(tagli.length ? { ok: false, t: tr('ctrl.esce', { x: nomi(tagli.map((x) => tr('ctrl.su', { a: nomeEl(x.e), b: nome(x.p) }))) }) } : { ok: true, t: tr('ctrl.entra') });
    for (const x of tagli.slice(0, 3)) proposte.push({ id: x.id, el: x.e.id, testo: tr('ctrl.esce_su', { el: nomeEl(x.e), carta: nome(x.p) }), domanda: tr('ctrl.adatta', { el: nomeEl(x.e) }), fai: 'adatta' });
    // 4: niente fuori dalla carta, niente sovrapposizioni fra testi, spazi di icone e statistiche pieni
    const sopra = [];
    for (const { p } of L) {
      const v = verDi(p), F = dimFormato(v.formato);
      const pieni = v.elementi.filter((e) => !e.nascosto && e.w > 0 && e.h > 0 && (e.tipo === 'testo' ? String(testoCampo(e, p.dati, lib) ?? '').trim() : e.tipo === 'costo' ? pieno(p.dati[e.campo || 'costo']) : e.tipo === 'stat' ? p.dati[e.campo]?.on : ['zona', 'tracciato', 'spazio'].includes(e.tipo) && e.w * e.h < F.w * F.h / 2));   // M57.8b: anche gli elementi del tavolo
      for (const e of v.elementi) if (!e.nascosto && e.tipo !== 'strato' && e.w > 0 && (e.x < -1 || e.y < -1 || e.x + e.w > F.w + 1 || e.y + e.h > F.h + 1)) sopra.push(tr('x.carte.fuori_su', { el: nomeEl(e), carta: nome(p) }));
      for (let i = 0; i < pieni.length; i++) for (let j = i + 1; j < pieni.length; j++) {
        const a = pieni[i], b = pieni[j], w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
        if (w > 0 && h > 0 && w * h > 0.15 * Math.min(a.w * a.h, b.w * b.h)) sopra.push(tr('x.carte.sopra_su', { a: nomeEl(a), b: nomeEl(b), carta: nome(p) }));
      }
    }
    voci.push(sopra.length ? { ok: false, t: tr('ctrl.fuori', { x: nomi(sopra) }) } : { ok: true, t: tr('ctrl.fuori_ok') });
    // 5: colonne obbligatorie piene; il fronte lo sceglie la regola (designPer), quindi va controllato solo che ci sia
    const vuote = L.flatMap(({ p }) => mazzo.campi.filter((c) => c.obbligatoria && !pieno(p.dati[c.k])).map((c) => tr('ctrl.di', { c: c.nome, carta: nome(p) })));
    const senzaFronte = L.filter(({ p }) => !verDi(p)?.elementi?.length).map((x) => nome(x.p));
    voci.push(vuote.length || senzaFronte.length ? { ok: false, t: [vuote.length ? tr('ctrl.vuote', { x: nomi(vuote) }) : '', senzaFronte.length ? tr('ctrl.senza_fronte', { x: nomi(senzaFronte) }) : ''].filter(Boolean).join(' · ') } : { ok: true, t: deck() ? tr('ctrl.valori_regole') : tr('ctrl.valori_fronte') });
    // 6: contrasto del testo sul riquadro sotto (sopra un'immagine non si misura)
    const poco = [];
    for (const { p } of L) {
      const v = verDi(p), pal = palDi(v, p.dati);
      v.elementi.forEach((e, i) => {
        if (e.tipo !== 'testo' || e.nascosto || !String(testoCampo(e, p.dati, lib) ?? '').trim()) return;
        const cx = e.x + e.w / 2, cy = e.y + e.h / 2;
        const sotto = v.elementi.slice(0, i).filter((x) => !x.nascosto && x.x <= cx && cx <= x.x + x.w && x.y <= cy && cy <= x.y + x.h && (x.tipo === 'immagine' || ((x.tipo === 'riquadro' || x.tipo === 'forma') && (x.opacita ?? 1) >= 0.5 && colore(x.colore, pal) !== 'none'))).pop();
        if (!sotto || sotto.tipo === 'immagine') return;
        const a = lum(colore(e.colore || '@testo', pal)), b = lum(colore(sotto.colore, pal));
        if (a == null || b == null) return;
        if ((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) < 3) poco.push(tr('ctrl.su', { a: nomeEl(e), b: nome(p) }));
      });
    }
    voci.push(poco.length ? { ok: false, t: tr('ctrl.contrasto', { x: nomi(poco) }) } : { ok: true, t: tr('ctrl.contrasto_ok') });
    // 7: le icone usate esistono nella libreria
    const mancano = [];
    for (const { p } of L) for (const c of icone) for (const x of [].concat(p.dati[c.k] ?? [])) { const sid = typeof x === 'string' ? x : x?.simbolo; if (sid && !iconaCosto(lib, sid)) mancano.push(`${sid} (${nome(p)})`); }
    voci.push(mancano.length ? { ok: false, t: tr('ctrl.icone', { x: nomi(mancano) }) } : { ok: true, t: tr('ctrl.icone_ok') });
    return { voci, correzioni, proposte };
  };
  const htmlControllo = (t) => {
    const c = t.controllo; if (!c) return '';
    const ok = c.voci.filter((v) => v.ok).length, male = c.voci.length - ok, aperte = c.proposte.filter((x) => !x.stato);
    const testa = `${tr('ctrl.testa', { ok, n: c.voci.length })} ${male ? '!' : '✓'}${c.correzioni.length ? ` · ${tr(c.correzioni.length === 1 ? 'ctrl.correzione' : 'ctrl.correzioni', { n: c.correzioni.length })}` : ''}`;
    return `<details class="ce-ai-ctrl${male ? ' male' : ''}"${male && aperte.length ? ' open' : ''}><summary class="mono">${esc(testa)}</summary><ul>${c.voci.map((v) => `<li class="${v.ok ? 'ok' : 'no'}">${v.ok ? '✓' : '!'} ${esc(v.t)}</li>`).join('')}${c.correzioni.map((x) => `<li class="corr">↻ ${esc(x)}</li>`).join('')}</ul>
      ${c.proposte.map((x, i) => `<div class="ce-ai-prop">${x.stato ? `<span class="mono hint">${x.stato === 'fatto' ? tr('ctrl.corretto') : tr('ctrl.lasciato')}: ${esc(x.testo)}</span>` : `<p>${esc(x.domanda)}</p><button type="button" class="btn ghost small" data-ai-pc="${t.id}:${i}">${tr('ctrl.correggi')}</button><button type="button" class="btn ghost small" data-ai-pl="${t.id}:${i}">${tr('ctrl.lascia')}</button>`}</div>`).join('')}</details>`;
  };
  /** Correggi così: un passo nuovo di Annulla, sull'elemento del fronte di quella carta. */
  const propostaAI = (chiave, fai) => {
    const [tid, i] = chiave.split(':'), t = ai.turni.find((x) => x.id === tid), x = t?.controllo?.proposte[Number(i)];
    if (!x || x.stato) return;
    if (fai && x.fai === 'adatta') {
      const p = progDi(x.id), e = p && verDi(p).elementi.find((y) => y.id === x.el);
      if (!e) { toast(tr('ctrl.cambiata'), true); x.stato = 'lasciato'; sinistraPaint(); return; }
      prima({ id: `${tid}-corr`, ids: idsAI() }); e.modoTesto = 'adatta'; salvaMazzo(); cambiata(x.id); tutto(); toast(tr('ctrl.corretto'));
    }
    x.stato = fai ? 'fatto' : 'lasciato'; sinistraPaint();
  };
  /** Approva modifiche: si ricontrolla la proposta sul mazzo di adesso (può essere cambiato a mano), poi passi 3 e 4. */
  const approvaAI = (t) => {
    if (ai.lavoro || t?.esito !== 'proposta') return;
    let ris;
    try { ris = applicaOperazioni(statoAI(), t.proposta.ops, libAI()); } catch (e) { t.esito = 'errore'; t.risposta = tr('ai.non_applica'); if (aiVisibile()) sinistraPaint(); return; }
    ai.lavoro = { passo: 2, ctrl: new AbortController(), fermato: false };
    t.riassunto = []; t.primaDopo = null;
    applicaAI(t, t.proposta.ops, ris, { corr: t.proposta.corr });
  };
  const lasciaAI = (t) => {
    if (t?.esito !== 'proposta') return;
    const c = t.proposta.corr;
    if (c && JSON.parse(futuro.at(-1) || '{}').ai === c.id) annullaRipeti(true);   // una correzione non approvata: torna la modifica di prima
    t.esito = 'scartata'; statoAIsalva(t.id, 'scartata');
    if (aiVisibile()) sinistraPaint();
  };
  /* Passi 3 e 4: un solo passo di Ctrl+Z; se si stava correggendo, la modifica di allora è già stata annullata */
  const applicaAI = async (t, operazioni, ris, { corr = null, preset = null } = {}) => {
    const r = { operazioni }, corrTolta = Boolean(corr);
    try {
      passoAI(2);
      const v = fronteAI(), primaV = copia(v), id0 = [...ris.cambiate][0] || prog.id || idsAI()[0], dati0 = id0 && copia(progDi(id0).dati);
      const statoPrima = fotoAI();
      prima({ id: t.id, ids: idsAI() });
      for (const id of ris.cambiate) progDi(id).dati = ris.carte[id];
      // M58.8: le carte nuove si salvano subito (prendono l'id dal server); Annulla le toglie, Ripeti le rifà
      t.nuove = [];
      for (const tmp of ris.nuove || []) t.nuove.push(await ctxFoglio().nuova({ versione: preset?.fronte || t.fronte, prepara: (d) => { for (const k of Object.keys(d)) delete d[k]; Object.assign(d, copia(ris.carte[tmp])); } }));
      const fatte = [...ris.cambiate, ...t.nuove], tocca = ris.design ? idsAI() : fatte;
      for (const c of ris.colonne.filter((x) => x.fonte === 'mazzo')) {
        const m = mazzo.campi.find((x) => x.k === c.k);
        if (m) { m.nome = c.nome; if (c.valori) m.valori = c.valori; } else { const { fonte, stat, campo, id, ...nuova } = c; mazzo.campi.push({ ...nuova, ...inColl() }); }
      }
      if (ris.design) for (const x of deck() ? [v] : [...new Set(idsAI().map((id) => verDi(progDi(id))).filter((x) => x.template === v.template))]) x.elementi = copia(ris.elementi);
      // M58.12 (31 §8.5): una colonna di icone scritta dall'AI deve vedersi: se il fronte non ha lo spazio, lo prende dal modello o lo crea
      const colIcone = [...new Set(r.operazioni.filter((o) => o.op === 'cella').map((o) => ris.colonne.find((c) => c.k === o.colonna || c.nome?.toLowerCase() === String(o.colonna).toLowerCase())).filter((c) => c && ['icone', 'icona'].includes(c.tipo)))];
      const legato = (x, c) => x.elementi.some((e) => e.tipo === 'costo' && (e.campo || 'costo') === c.k);
      for (const x of new Set(fatte.map((id) => verDi(progDi(id))))) for (const c of colIcone) {
        if (!legato(x, c)) { const { el, dove } = spazioIcone(x, c); x.elementi.push(el); t.riassunto.push(tr('ai.spazio', { f: nomeFronte(x), c: c.nome, dove })); }
      }
      t.controllo = controlloCompleto(fatte.length ? fatte : tocca);   // M58.8 §4: prima del salvataggio, così le correzioni vanno con il passo
      salvaMazzo();
      ai.lavoro.tot = tocca.length; ai.lavoro.fatte = 0;
      for (const id of tocca) cambiata(id);
      tutto();
      while (inAttesa.size || salvandoRighe) {
        if (ai.lavoro.fermato) throw Object.assign(new Error('Fermato'), { fermato: true });
        ai.lavoro.fatte = tocca.length - [...inAttesa].filter((id) => tocca.includes(id)).length; passoAI(2);
        await Promise.race([salvandoRighe || salvaRighe(), new Promise((ok) => setTimeout(ok, 300))]);
      }
      passoAI(3);
      const persi = [...ris.cambiate].filter((id) => JSON.stringify(progDi(id).dati) !== JSON.stringify(ris.carte[id]));
      if (persi.length) t.riassunto.push(tr('ai.persi', { n: persi.length }));
      const vDopo = fronteAI();
      t.riassunto = [...riassuntoAI(ris, primaV, r.operazioni, t.nuove.map((id) => progDi(id).dati.nome)), ...t.riassunto]; t.cambiate = tocca;
      if (preset) t.uso = null;
      const toccati = r.operazioni.filter((o) => o.op === 'stile' || o.op === 'collega').map((o) => o.elemento), solo = !r.operazioni.some((o) => /elemento$/.test(o.op)) && new Set(toccati).size <= 2;
      // il prima/dopo si ritaglia sullo spazio delle icone, ingrandito, così il costo si legge
      const elIcone = vDopo.elementi.filter((e) => e.tipo === 'costo' && colIcone.some((c) => (e.campo || 'costo') === c.k));
      const bx = elIcone.length ? riquadroAI(elIcone) : solo && riquadroAI([...primaV.elementi, ...vDopo.elementi].filter((e) => toccati.includes(e.id)));
      if (id0 && (ris.cambiate.size || ris.design || !t.nuove.length)) t.primaDopo = [miniAI(primaV, dati0, bx), miniAI(vDopo, progDi(id0).dati, bx)];
      ricordaAI(t, statoPrima, tocca);
      corpo.querySelector('[data-tela]')?.classList.add('ce-ai-fatto'); setTimeout(() => corpo.querySelector('[data-tela]')?.classList.remove('ce-ai-fatto'), 1500);
      if (corrTolta) { corr.corretta = true; statoAIsalva(corr.id, 'corretta'); }
      fineAI(t, 'applicate');
      if (t.nuove.length && vista === 'mazzo') { for (const id of t.nuove) nuoveAccese.add(id); fg?.scegli(t.nuove.at(-1)); segnaNuove(); const ids = [...t.nuove]; setTimeout(() => { for (const id of ids) { nuoveAccese.delete(id); corpo.querySelector(`.fg-tr[data-id="${CSS.escape(id)}"]`)?.classList.remove('ce-ai-nuova-riga'); } }, 3000); }
      if (t.nuove.length && !ris.cambiate.size && !ris.design) toast(t.nuove.length === 1 ? tr('ai.creata') : tr('ai.create', { n: t.nuove.length }), false, { testo: vista === 'mazzo' ? tr('ai.in_dati') : tr('ai.apri_design'), fn: () => mostraNuova(t.nuove[0]), altre: [{ testo: tr('ai.annulla'), fn: () => annullaTurno(t) }] });
      else toast(tr(tocca.length === 1 ? 'ai.cambiata' : 'ai.cambiate', { n: tocca.length }), false, { testo: tr('ai.annulla'), fn: () => annullaTurno(t) });
    } catch (e) {
      const fermato = ai.lavoro?.fermato || e.name === 'AbortError' || /Fermato/.test(e.message);
      if (JSON.parse(storia.at(-1) || '{}').ai === t.id) { annullaRipeti(false); futuro.pop(); }
      if (corrTolta && !corr.corretta && JSON.parse(futuro.at(-1) || '{}').ai === corr.id) annullaRipeti(true);   // a metà del passo 3: si torna a com'era, niente da rifare
      t.risposta = fermato ? tr('ai.fermato_nulla') : tr('ai.non_applicata', { e: e.message });
      if (fermato && !t.proposta) ai.campo = t.richiesta;
      fineAI(t, fermato ? 'fermato' : 'errore');
    }
  };
  /** Il riepilogo a gruppi: Dati · N carte · colonne, Design · elementi, Colonne · nuove. */
  const riassuntoAI = (ris, v, ops, nomiNuove = (ris.nuove || []).map((id) => ris.carte[id]?.nome)) => {
    const out = [], celle = ris.riassunto.filter((x) => / su /.test(x)), nuove = ris.nuoveColonne.map((c) => `«${c.nome}» (${TIPI[c.tipo]?.nome || c.tipo})`);
    const nome = (id) => { const e = v.elementi.find((x) => x.id === id) || ris.elementi.find((x) => x.id === id); return e ? nomeEl(e) : id; };
    if (nomiNuove.length) out.push(tr(nomiNuove.length === 1 ? 'ai.r.nuova' : 'ai.r.nuove', { n: nomiNuove.length, x: nomiNuove.map((n) => `«${n}»`).join(', ') }));
    if (ris.cambiate.size) out.push(tr(ris.cambiate.size === 1 ? 'ai.r.carta' : 'ai.r.carte', { n: ris.cambiate.size, x: [...new Set(celle.map((x) => x.split(' su ')[0]))].join(', ') || tr('ai.r.valori') }));
    if (ris.design) {
      const st = [...new Set(ops.filter((o) => o.op === 'stile').map((o) => nome(o.elemento)))];
      const fatti = [...(st.length ? [tr('ai.r.stile', { x: st.join(', ') })] : []), ...ops.filter((o) => o.op === 'nuovo_elemento').map((o) => (o.tipo === 'riquadro' ? tr('ai.r.riquadro') : tr('ai.r.nuovo', { x: tipoNome(o.tipo) }))), ...ops.filter((o) => o.op === 'elimina_elemento').map((o) => tr('ai.r.tolto', { x: nome(o.elemento) })), ...ops.filter((o) => o.op === 'collega').map((o) => (o.colonna ? tr('ai.r.mostra', { el: nome(o.elemento), c: o.colonna }) : tr('ai.r.uguale', { el: nome(o.elemento) })))];
      out.push(tr('ai.r.fronte', { f: nomeFronte(v), x: fatti.join(', ') }));
    }
    if (nuove.length) out.push(tr('ai.r.colonne', { x: nuove.join(', ') }));
    for (const x of ris.riassunto.filter((y) => y.includes('→'))) out.push(tr('ai.r.colonna', { x }));
    return out;
  };
  const statoAIsalva = (turno, esito) => api(`/api/ai-editor/storico?g=${enc(g)}`, { method: 'POST', body: JSON.stringify({ stato: true, turno, esito }) }).catch(() => {});
  const annullaTurno = (t) => {
    const top = (L) => JSON.parse(L.at(-1) || '{}').ai === t.id;
    if (cimaAI(t.id, true)) annullaRipeti(false); else if (top(futuro)) annullaRipeti(true); else return;
    t.esito = top(futuro) ? 'annullate' : 'applicate';
    statoAIsalva(t.id, t.esito).catch(() => {});
    if (aiVisibile()) sinistraPaint();
  };
  /** Mostra le carte: in Dati solo le carte cambiate, con il chip per tornare a tutte. */
  const mostraAI = (ids) => {
    if (!ids.length) return;
    ai.solo = { ids: new Set(ids), nome: ids.length === 1 ? tr('ai.solo1') : tr('ai.solo', { n: ids.length }) };
    if (vista === 'mazzo') fg?.paint(); else page.querySelector('[data-vista="mazzo"]')?.click();
  };
  /* Annulla dalla chat della Digital (richiesta 31 §6): lo stato di prima resta nel browser per gli ultimi 5 turni;
   * si annulla solo se dopo non è cambiato niente (la firma di adesso è quella subito dopo il turno). */
  const fotoAI = () => JSON.stringify({ design: mazzo.design ?? null, campi: mazzo.campi, righe: Object.fromEntries(idsAI().map((id) => [id, progDi(id).dati])) });
  const firmaAI = (x) => { let h = 5381; for (let i = 0; i < x.length; i++) h = (h * 33 + x.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
  const chiaveAI = (id) => `reiner.carte.ai.${g}.${id}`;
  const ricordaAI = (t, statoPrima, cambiate) => {
    try {
      const vecchie = Object.keys(localStorage).filter((k) => k.startsWith(`reiner.carte.ai.${g}.`)).sort();
      for (const k of vecchie.slice(0, Math.max(0, vecchie.length - 4))) localStorage.removeItem(k);
      localStorage.setItem(chiaveAI(t.id), JSON.stringify({ prima: statoPrima, dopo: firmaAI(fotoAI()), cambiate }));
    } catch { /* spazio finito: Annulla resta possibile solo qui */ }
  };
  const annullaDaDigital = (id) => {
    const x = JSON.parse(localStorage.getItem(chiaveAI(id)) || 'null');
    if (!x) { toast(tr('ai.non_annulla'), true); return; }
    if (firmaAI(fotoAI()) !== x.dopo) { toast(tr('ai.annulla_prima'), true); return; }
    prima({ id: `${id}-annulla`, ids: idsAI() });
    const s = JSON.parse(x.prima);
    if (s.design) mazzo.design = s.design; else delete mazzo.design;
    mazzo.campi.splice(0, Infinity, ...s.campi);
    for (const [k, dati] of Object.entries(s.righe)) progDi(k).dati = dati;
    salvaMazzo(); for (const k of idsAI()) cambiata(k);
    localStorage.removeItem(chiaveAI(id));
    statoAIsalva(id, 'annullate').catch(() => {});
    sel = null; tutto(); toast(tr('ai.annullata'));
  };
  setTimeout(() => {   // arrivo dalla card nella chat della Digital
    const v = JSON.parse(sessionStorage.getItem('reiner.carte.ai-vai') || 'null');
    sessionStorage.removeItem('reiner.carte.ai-vai');
    if (!v || v.g !== g) return;
    if (v.fai === 'annulla') annullaDaDigital(v.turno);
    else mostraAI(JSON.parse(localStorage.getItem(chiaveAI(v.turno)) || '{}').cambiate || []);
  }, 400);
  /** «Chiedi all'AI» dalla mini-barra: pannello aperto, chip sull'elemento, fuoco nel campo. */
  const chiediSuElemento = () => {
    const ids = [sel, ...piu].filter(Boolean);
    if (!ids.length) return;
    ai.el = { ids, nome: nomeEl(el(ids[0])) }; ai.ambito = 'el-tutte';
    if (pannello.sx) giraPannello('sx');
    schedaSx = 'ai'; sinistraPaint();
    corpo.querySelector('[data-ai-campo]')?.focus({ preventScroll: true });
  };
  const collegaAI = (l) => {
    const box = l.querySelector('[data-ai]');
    if (!box) return;
    const w = Number(localStorage.getItem('reiner.carte.ai.w')) || 380;
    corpo.style.setProperty('--ai-w', `${w}px`);
    const campo = box.querySelector('[data-ai-campo]');
    const alto = () => { campo.style.height = 'auto'; campo.style.height = `${Math.min(campo.scrollHeight, 6 * 20 + 16)}px`; };
    alto();
    campo.addEventListener('input', () => { ai.campo = campo.value; alto(); box.querySelector('[data-ai-applica]')?.classList.toggle('pieno', Boolean(campo.value.trim())); });
    box.querySelectorAll('[data-ai-approva]').forEach((b) => b.addEventListener('click', () => approvaAI(ai.turni.find((x) => x.id === b.dataset.aiApprova))));
    box.querySelectorAll('[data-ai-lascia]').forEach((b) => b.addEventListener('click', () => lasciaAI(ai.turni.find((x) => x.id === b.dataset.aiLascia))));
    campo.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && !ev.shiftKey && !ev.isComposing) { ev.preventDefault(); chiediAI(campo.value); } });
    box.querySelector('[data-ai-applica]')?.addEventListener('click', () => chiediAI(campo.value));
    box.querySelectorAll('[data-ai-ferma]').forEach((b) => b.addEventListener('click', interrompiAI));
    box.querySelectorAll('[data-ai-es]').forEach((b) => b.addEventListener('click', () => { ai.campo = campo.value = b.dataset.aiEs; alto(); campo.focus({ preventScroll: true }); }));
    box.querySelectorAll('[data-ai-copia]').forEach((b) => b.addEventListener('click', () => navigator.clipboard?.writeText(b.dataset.aiCopia).then(() => toast(tr('ai.copiato')))));
    box.querySelectorAll('[data-ai-info]').forEach((b) => b.addEventListener('click', () => { const s = b.nextElementSibling; s.hidden = !s.hidden; }));
    box.querySelectorAll('[data-ai-scelta]').forEach((b) => b.addEventListener('click', () => { const t = ai.turni.find((x) => x.id === b.dataset.aiT); chiediAI(`${t?.richiesta || ''} — ${b.dataset.aiScelta}`); }));
    box.querySelectorAll('[data-ai-annulla]').forEach((b) => b.addEventListener('click', () => annullaTurno(ai.turni.find((x) => x.id === b.dataset.aiAnnulla))));
    box.querySelectorAll('[data-ai-pc]').forEach((b) => b.addEventListener('click', () => propostaAI(b.dataset.aiPc, true)));
    box.querySelectorAll('[data-ai-pl]').forEach((b) => b.addEventListener('click', () => propostaAI(b.dataset.aiPl, false)));
    box.querySelectorAll('[data-ai-apri]').forEach((b) => b.addEventListener('click', () => mostraNuova(b.dataset.aiApri)));
    box.querySelectorAll('[data-ai-correggi]').forEach((b) => b.addEventListener('click', () => { const t = ai.turni.find((x) => x.id === b.dataset.aiCorreggi); ai.correggi = t; ai.campo = t.richiesta; sinistraPaint(); corpo.querySelector('[data-ai-campo]')?.focus({ preventScroll: true }); }));
    box.querySelectorAll('[data-ai-opz]').forEach((b) => b.addEventListener('click', () => scegliOpz(ai.turni.find((x) => x.id === b.dataset.aiT), Number(b.dataset.aiOpz))));
    box.querySelectorAll('[data-ai-opz]').forEach((b) => { const o = () => ai.turni.find((x) => x.id === b.dataset.aiT)?.domanda?.opzioni?.[Number(b.dataset.aiOpz)]; b.addEventListener('mouseenter', () => anteprimaOpz(b, o())); b.addEventListener('focus', () => anteprimaOpz(b, o())); b.addEventListener('mouseleave', () => anteprimaOpz()); b.addEventListener('blur', () => anteprimaOpz()); b.addEventListener('click', () => anteprimaOpz()); });
    box.querySelectorAll('[data-gu-opz]').forEach((b) => { const o = () => ai.guida && domandaGuida(ai.guida).opzioni[Number(b.dataset.guOpz)]; b.addEventListener('mouseenter', () => anteprimaOpz(b, o())); b.addEventListener('focus', () => anteprimaOpz(b, o())); b.addEventListener('mouseleave', () => anteprimaOpz()); b.addEventListener('blur', () => anteprimaOpz()); b.addEventListener('click', () => { anteprimaOpz(); scegliGuida(Number(b.dataset.guOpz)); }); });
    box.querySelectorAll('[data-gu-tor]').forEach((b) => b.addEventListener('click', () => { const G = ai.guida, j = Number(b.dataset.guTor); G.passo = G.scelte[j].passo; G.scelte.length = j; sinistraPaint(); }));
    box.querySelector('[data-gu-altro]')?.addEventListener('click', () => { if (ai.guida.passo === 0) { ai.guida.passo = 1; sinistraPaint(); return; } ai.guida = false; sinistraPaint(); const c = corpo.querySelector('[data-ai-campo]'); if (c) { c.placeholder = tr('ai.ph.gioco'); c.focus({ preventScroll: true }); } });
    box.querySelectorAll('[data-ai-vai]').forEach((b) => b.addEventListener('click', () => portamiLi(LUOGHI[Number(b.dataset.aiVai)])));
    box.querySelector('[data-ai-riprova]')?.addEventListener('click', (ev) => { const t = ai.turni.find((x) => x.id === ev.currentTarget.dataset.aiRiprova); if (t) { t.riprova = false; chiediAI(t.richiesta); } });
    box.querySelectorAll('[data-dp]').forEach((b) => b.addEventListener('click', () => rispondiDopo(b.dataset.dp)));
    box.querySelectorAll('[data-dp-dorso]').forEach((b) => { const y = () => catDorsi().find((z) => z.k === b.dataset.dpDorso), o = () => { const x = y(); return x && { nome: x.nome, mini: `<div class="ce-ai-mini">${miniDorso(x)}</div>` }; };
      b.addEventListener('mouseenter', () => anteprimaOpz(b, o())); b.addEventListener('focus', () => anteprimaOpz(b, o())); b.addEventListener('mouseleave', () => anteprimaOpz()); b.addEventListener('blur', () => anteprimaOpz());
      b.addEventListener('click', () => { anteprimaOpz(); const x = y(); rispondiDopo(x?.nome || 'sì', x); }); });
    box.querySelector('[data-dp-altri]')?.addEventListener('click', () => { pagDorsi++; sinistraPaint(); scriviAI(); });
    box.querySelector('[data-dp-carica]')?.addEventListener('click', () => { schedaSx = 'caricati'; libSeg = 'dorsi'; sinistraPaint(); });
    box.querySelector('[data-dp-basta]')?.addEventListener('click', () => { const x = guidaFatta(); if (x) { x.dopo.fine = true; localStorage.setItem(CHIAVE_GUIDA, JSON.stringify(x)); } sinistraPaint(); });
    box.querySelector('[data-gu-altre]')?.addEventListener('click', () => { ai.guida.pag = (ai.guida.pag || 0) + 1; sinistraPaint(); });
    box.querySelectorAll('[data-gu-rifai]').forEach((b) => b.addEventListener('click', () => { const x = guidaFatta(), j = Number(b.dataset.guRifai); if (!x) return; ai.guida = { ...x, passo: x.scelte[j].passo, scelte: x.scelte.slice(0, j), rifai: x.carta }; sinistraPaint(); }));
    box.querySelector('[data-gu-salta]')?.addEventListener('click', () => { ai.guida = false; sinistraPaint(); const c = corpo.querySelector('[data-ai-campo]'); if (c) { c.placeholder = tr('ai.ph.creare'); c.focus({ preventScroll: true }); } });
    box.addEventListener('keydown', (ev) => {
      if (ev.target === campo || ev.target.matches?.("input, textarea") || !/^[1-6]$/.test(ev.key)) return;
      if (box.querySelector('[data-gu-opz]')) { ev.preventDefault(); scegliGuida(Number(ev.key) - 1); return; }
      if (ev.key > 3) return;
      const t = [...ai.turni].reverse().find((x) => x.domanda && x.scelto == null);
      if (t) { ev.preventDefault(); scegliOpz(t, Number(ev.key) - 1); }
    });
    /* M62.9 (36 §6.2): «Nessuna di queste» chiede altre 3 alternative, al massimo 2 volte; poi l'AI chiede a parole. Le scartate restano, in grigio, ancora sceglibili */
    box.querySelectorAll('[data-ai-altre]').forEach((b) => b.addEventListener('click', () => {
      const t = ai.turni.find((x) => x.id === b.dataset.aiAltre), giri = (t.giri || 0) + 1;
      t.scartata = true;
      if (giri > 2) {
        ai.turni.push({ id: `t${Date.now().toString(36)}`, richiesta: tr('ai.nessuna'), ora: new Date().toTimeString().slice(0, 5), riassunto: [], risposta: tr('ai.cosa_cerchi') });
        sinistraPaint(); scriviAI(); corpo.querySelector('[data-ai-campo]')?.focus({ preventScroll: true }); return;
      }
      chiediAI(tr('ai.altre3', { r: t.richiesta, o: t.domanda.opzioni.map((o) => o.nome).join(', ') }));
      const n = ai.turni.at(-1); if (n !== t) n.giri = giri;
    }));
    box.querySelectorAll('[data-ai-lib]').forEach((b) => b.addEventListener('click', () => {
      const carica = b.dataset.aiLib === 'carica';
      schedaSx = 'caricati'; libSeg = 'immagini'; sinistraPaint();
      if (carica) page.querySelector('[data-car-file]')?.click();
    }));
    if (DETTA) collegaDettatura(box, campo, alto);
    box.querySelector('[data-ai-noncorr]')?.addEventListener('click', () => { ai.correggi = null; sinistraPaint(); });
    box.querySelector('[data-ai-chiudi]').addEventListener('click', () => { if (vista === 'mazzo') { aiDati = false; localStorage.setItem('reiner.carte.ai.dati', ''); } else schedaSx = deck() ? 'design' : 'template'; sinistraPaint(); });
    box.querySelector('[data-ai-nuova]').addEventListener('click', async () => {
      if (ai.lavoro) return;
      try { await api(`/api/chat?g=${enc(g)}&modo=digital`, { method: 'DELETE' }); ai.filo = []; ai.turni = []; ai.el = null; sinistraPaint(); } catch (e) { toast(e.message, true); }
    });
    box.querySelector('[data-ai-menu]').addEventListener('click', (ev) => {
      const p = menuPop(ev.currentTarget, `<div class="fg-menu"><button type="button" data-ai-ricordate>${tr('ai.ricordate')}${mazzo.scelteAI?.length ? ` (${mazzo.scelteAI.length})` : ''}</button><button type="button" data-ai-digital>${tr('x.carte.apri_digital')}</button><button type="button" class="pericolo" data-ai-cancella>${tr('x.carte.cancella_conv')}</button></div>`, 240);
      p?.querySelector?.('[data-ai-digital]')?.addEventListener('click', () => { chiudiPopover(); location.hash = `#/digital/${enc(g)}`; });
      p?.querySelector?.('[data-ai-ricordate]')?.addEventListener('click', () => { chiudiPopover(); menuRicordate(ev.currentTarget || box.querySelector('[data-ai-menu]')); });
      p?.querySelector?.('[data-ai-cancella]')?.addEventListener('click', () => { chiudiPopover(); cancellaFilo(); });
    });
    box.querySelector('[data-ai-ambito]').addEventListener('click', (ev) => {
      const ops = [...(ai.el ? ['el-tutte', ...(prog.id ? ['el-questa'] : [])] : []), 'tutte', ...(sceltiMz.size ? ['scelte'] : []), ...(prog.id ? ['questa'] : [])];
      const p = menuPop(ev.currentTarget, '<div class="fg-menu">' + ops.map((o) => `<button type="button" data-ai-amb="${o}" aria-pressed="${o === ambitoAI()}">${esc(nomeAmbito(o))}</button>`).join('') + '</div>', 240);
      p?.querySelectorAll?.('[data-ai-amb]').forEach((b) => b.addEventListener('click', () => { ai.ambito = b.dataset.aiAmb; if (!ai.ambito.startsWith('el-')) ai.el = null; chiudiPopover(); sinistraPaint(); }));
    });
    box.querySelector('[data-ai-largo]').addEventListener('pointerdown', (ev) => {
      ev.preventDefault();
      const x0 = ev.clientX, w0 = box.getBoundingClientRect().width;
      const muovi = (e) => { const n = Math.max(340, Math.min(480, Math.round(w0 + e.clientX - x0))); corpo.style.setProperty('--ai-w', `${n}px`); localStorage.setItem('reiner.carte.ai.w', n); };
      addEventListener('pointermove', muovi);
      addEventListener('pointerup', () => { removeEventListener('pointermove', muovi); if (zoomFit) disegnaTela(); }, { once: true });
    });
    if (innerWidth < 1280 && !pannello.dx) { pannello.dx = true; pannelli(); }   // richiesta 31 §1: sotto i 1280 px l'AI editor chiude Dettagli
    scriviAI();
  };
  /* M58.12 (richiesta 31 §8.3): Cancella conversazione, rara e distruttiva: dietro il ⋯, con conferma. Le carte restano, Ctrl+Z pure */
  const cancellaFilo = () => {
    if (ai.lavoro) return;
    const d = document.createElement('dialog');
    d.className = 'ce-ai-conferma';
    d.innerHTML = `<p>${tr('x.carte.cancella_conv_q')}</p><div class="row"><button type="button" class="btn ghost small" data-no autofocus>${tr('ia.annulla')}</button><button type="button" class="btn small ce-pericolo" data-si>${tr('x.carte.cancella')}</button></div>`;
    document.body.append(d);
    const chiudi = () => { d.close(); d.remove(); };
    d.addEventListener('cancel', () => d.remove());
    d.querySelector('[data-no]').addEventListener('click', chiudi);
    d.querySelector('[data-si]').addEventListener('click', async () => {
      chiudi();
      try { await api(`/api/chat?g=${enc(g)}&modo=digital&cancella=1`, { method: 'DELETE' }); ai.filo = []; ai.turni = []; ai.el = null; ai.correggi = null; sinistraPaint(); toast(tr('x.carte.conv_cancellata')); } catch (e) { toast(e.message, true); }
    });
    d.showModal();
  };
  /* M58.12 (richiesta 31 §8.1): dettare. Il testo entra nel campo mentre si parla (in grigio finché la frase non è chiusa);
   * si ferma con un clic, con Esc o dopo 2 s di silenzio; non applica mai da solo. */
  let dettatura = null;
  const collegaDettatura = (box, campo, alto) => {
    const mic = box.querySelector('[data-ai-mic]');
    if (!mic) return;
    const ferma = () => { dettatura?.rec.stop(); };
    mic.addEventListener('click', () => {
      if (dettatura) return ferma();
      const rec = new DETTA(), base = campo.value ? `${campo.value.replace(/\s+$/, '')} ` : '';
      let silenzio = null;
      const zitto = () => { clearTimeout(silenzio); silenzio = setTimeout(ferma, 2000); };
      Object.assign(rec, { lang: locale(), interimResults: true, continuous: true });
      rec.onresult = (e) => {
        let chiuso = '', aperto = '';
        for (const x of e.results) (x.isFinal ? (chiuso += x[0].transcript) : (aperto += x[0].transcript));
        campo.value = (base + chiuso + aperto).replace(/\s+/g, ' ').trimStart(); ai.campo = campo.value;
        campo.classList.toggle('provvisorio', Boolean(aperto)); alto(); zitto();
      };
      rec.onend = () => { clearTimeout(silenzio); dettatura = null; campo.classList.remove('provvisorio'); mic.classList.remove('ascolta'); mic.setAttribute('aria-pressed', 'false'); campo.focus({ preventScroll: true }); };
      rec.onerror = () => rec.onend();
      dettatura = { rec, ferma };
      mic.classList.add('ascolta'); mic.setAttribute('aria-pressed', 'true');
      rec.start(); zitto();
    });
  };
  const escAI = (ev) => { if (!page.isConnected) { document.removeEventListener('keydown', escAI, true); return; } if (ev.key === 'Escape' && dettatura) { ev.preventDefault(); ev.stopPropagation(); dettatura.ferma(); return; } if (ev.key === 'Escape' && ai.lavoro) { ev.preventDefault(); ev.stopPropagation(); interrompiAI(); } };
  document.addEventListener('keydown', escAI, true);
  /* M57.5 (richiesta 32 §3): la mini-barra flottante. 8 px sopra l'elemento (o sotto se in alto non c'è posto), sparisce mentre si trascina */
  const miniBarra = (e) => {
    const mb = corpo.querySelector('[data-minibarra]');
    if (!mb) return;
    if (!e || azione || taglio === e.id || (stretta() && flott)) { mb.hidden = true; const pl = corpo.querySelector('[data-pillola]'); if (pl) pl.hidden = true; return; }
    const multi = piu.size > 0, bt = (az, t, ic, extra = '') => `<button type="button" ${multi && az !== 'blocca' ? `data-bar-multi="${az}"` : `data-az="${az}"`} title="${t}" aria-label="${t}"${extra}>${ic}</button>`;
    mb.innerHTML = `<button type="button" class="ce-mb-ai" data-mb-ai>${IC_AI}${tr('d.chiedi_all_ai')}</button><span class="ce-mb-sep" aria-hidden="true"></span>`
      + (multi ? '' : bt('blocca', e.bloccato ? tr('d.sblocca') : tr('d.blocca'), e.bloccato ? IC_LUCCHETTO : IC_APERTO, ` aria-pressed="${Boolean(e.bloccato)}"`))
      + bt('duplica', tr('d.duplica'), BI.duplica) + bt('elimina', tr('d.elimina_canc'), BI.elimina)
      + `<button type="button" data-mb-altro title="${tr('ai.altro')}" aria-label="${tr('ai.altro')}" aria-haspopup="menu">⋯</button>`;
    mb.hidden = false;
    if (!mb.offsetParent) return;
    const box = mb.offsetParent, r = svgEl_.getBoundingClientRect(), hr = box.getBoundingClientRect(), k = r.width / Wc();
    const L = ver().elementi.filter((x) => x.id === sel || piu.has(x.id));
    const x0 = Math.min(...L.map((x) => x.x)), x1 = Math.max(...L.map((x) => x.x + x.w)), y0 = Math.min(...L.map((x) => x.y)), y1 = Math.max(...L.map((x) => x.y + x.h));
    const top = r.top - hr.top + y0 * k, giu = r.top - hr.top + y1 * k, cx = r.left - hr.left + (x0 + x1) / 2 * k, w = mb.offsetWidth, h = mb.offsetHeight;
    const barra = corpo.querySelector('[data-barra]'), sotto = barra.hidden ? 8 : barra.offsetTop - box.scrollTop + barra.offsetHeight + 8;
    const y = top - 8 - h >= sotto ? top - 8 - h : Math.min(giu + 8, box.clientHeight - h - 8);
    mb.style.left = `${box.scrollLeft + Math.max(8, Math.min(box.clientWidth - w - 8, cx - w / 2))}px`;
    mb.style.top = `${box.scrollTop + y}px`;
    pillola(e, { box, r, hr, k, x0, x1, giu, sotto: y > top ? y + h : null });
  };
  /* M58.4 (richiesta 32 §1): sotto l'elemento che cambia per ogni carta, «Costo · 3 di 24 ‹ ›». Le frecce aprono la carta vicina
   * (tutta la carta, con lo stesso elemento selezionato); il nome apre l'elenco di «Cambia per ogni carta». Uguale su tutte: niente pillola. */
  const campoEl = (e) => e.campo || (e.tipo === 'costo' ? 'costo' : '');
  const pillola = (e, g) => {
    const pl = corpo.querySelector('[data-pillola]');
    if (!pl) return;
    pl.classList.remove('avviso');
    const ids = idsRighe(), i = ids.indexOf(prog.id), kc = e && campoEl(e);
    if (!e || piu.size || !kc || i < 0 || modo === 'anteprima') { pl.hidden = true; return; }
    pl.innerHTML = `<button type="button" class="ce-pl-nome" data-pl-nome title="${tr('d.cambia_colonna')}">${esc(nomeCampo(kc, mazzo.campi))}</button><span class="mono"> · ${tr('d.n_di', { a: i + 1, b: ids.length })}</span>`
      + `<button type="button" data-pl-va="-1" aria-label="${tr('d.carta_precedente_2')}"${i <= 0 ? ' disabled' : ''}>‹</button><button type="button" data-pl-va="1" aria-label="${tr('d.carta_successiva_2')}"${i >= ids.length - 1 ? ' disabled' : ''}>›</button>`;
    pl.hidden = false;
    const w = pl.offsetWidth, cx = g.r.left - g.hr.left + ((g.x0 + g.x1) / 2) * g.k, y = g.sotto ?? g.r.top - g.hr.top + g.giu * g.k + 6;
    pl.style.left = `${g.box.scrollLeft + Math.max(8, Math.min(g.box.clientWidth - w - 8, cx - w / 2))}px`;
    pl.style.top = `${g.box.scrollTop + y + (g.sotto != null ? 4 : 0)}px`;
  };
  const pillolaUguale = (g_) => {
    const pl = corpo.querySelector('[data-pillola]'), box = pl?.offsetParent || pl?.parentElement;
    if (!pl || !box) return;
    const n = quante(mazzo.design.fronti).get(designInModifica().id) || 0;
    pl.innerHTML = `<span class="ce-pl-uguale">${n === 1 ? tr('x.carte.uguale_1', { n }) : tr('x.carte.uguale_n', { n })}</span>`;
    pl.classList.add('avviso'); pl.hidden = false;
    const r = g_.getBoundingClientRect(), hr = box.getBoundingClientRect();
    pl.style.left = `${box.scrollLeft + Math.max(8, r.left - hr.left + r.width / 2 - pl.offsetWidth / 2)}px`;
    pl.style.top = `${box.scrollTop + r.bottom - hr.top + 6}px`;
  };
  const vaiCarta = (va) => {
    const ids = idsRighe(), id = ids[ids.indexOf(prog.id) + va];
    if (!id) return;
    if (sel) sessionStorage.setItem('reiner.carte.sel', sel);
    sessionStorage.setItem('reiner.carte.modo', modo); if (designSel) sessionStorage.setItem('reiner.carte.design', designSel);
    location.hash = `#/crea/2d/carte/${enc(g)}/${enc(id)}`;
  };
  const copiaEl = () => { const L = ver().elementi.filter((x) => x.id === sel || piu.has(x.id)); if (L.length) { localStorage.setItem('reiner.carte.appunti', JSON.stringify(L)); toast(L.length === 1 ? tr('d.elemento_copiato') : tr('x.carte.copiati', { n: L.length })); } };
  const incollaEl = () => {
    const L = JSON.parse(localStorage.getItem('reiner.carte.appunti') || '[]');
    if (!L.length) return;
    prima();
    const nuovi = L.map((x, i) => ({ ...x, id: `${x.tipo}-${Date.now().toString(36)}${i}`, x: x.x + 16, y: x.y + 16, bloccato: undefined }));
    ver().elementi.push(...nuovi); sel = nuovi[0].id; piu = new Set(nuovi.slice(1).map((x) => x.id));
    tutto();
  };
  const suMiniBarra = (ev, suBarra) => {
    if (ev.target.closest('[data-mb-ai]')) { chiediSuElemento(); return; }
    const altro = ev.target.closest('[data-mb-altro]');
    if (!altro) { suBarra(ev); return; }
    const v = (a, t) => `<button type="button" ${a}>${t}</button>`;
    const p = menuPop(altro, '<div class="fg-menu">' + v('data-mb-copia', tr('d.copia')) + v('data-mb-incolla', tr('d.incolla')) + v('data-az="stile"', tr('d.copia_stile'))
      + `<div class="fg-menu-tit">${tr('d.livello')}</div>` + v('data-az="primo"', tr('d.in_primo_piano')) + v('data-az="avanti"', tr('d.porta_avanti')) + v('data-az="indietro"', tr('d.porta_indietro')) + v('data-az="fondo"', tr('d.in_fondo'))
      + `<div class="fg-menu-tit">${tr('d.allinea_alla_carta')}</div>` + [['sx', tr('d.a_sinistra')], ['cx', tr('d.al_centro')], ['dx', tr('d.a_destra')], ['su', tr('d.in_alto')], ['cy', tr('d.al_centro_in_verticale')], ['giu', tr('d.in_basso')]].map(([k, t]) => v(`data-bar-carta="${k}"`, t)).join('')
      + v('data-bar-tutte', tr('d.tutte_le_proprieta_2'))
      + (((x) => x?.tipo === 'testo' && !x.campo && partiTesto(x.testo, mazzo.campi, d()).some((p) => p.k))(el(sel)) ? v('data-mb-tutte-carte', tr('d.modifica_il_testo_di_tutte_le_carte')) : '') + '</div>', 220);
    p?.addEventListener?.('click', (e2) => {
      const b = e2.target.closest('button');
      if (!b) return;
      chiudiPopover();
      if (b.hasAttribute('data-mb-copia')) copiaEl(); else if (b.hasAttribute('data-mb-incolla')) incollaEl();
      else if (b.hasAttribute('data-mb-tutte-carte')) { if (!scriviSullaCarta(el(sel), { tutte: true })) scriviSubito(); }
      else suBarra(e2);
    });
  };
  /* --- colonna sinistra --- */
  const sinistra = () => {
    // M57.5 (31 §1): in Dati la stessa rotaia, con la sola voce AI editor
    if (vista === 'mazzo') return `<div class="ce-sx-schede"><button data-sx="ai" aria-pressed="${aiDati}" title="${tr('x.carte.ai_editor')}">${IC_AI}${tr('x.carte.ai_editor')}</button></div>${aiDati ? `<div class="ce-sx-corpo">${pannelloAI()}</div>` : ''}`;
    // M57.5 (richiesta 32 §4): 6 voci; Costi e Risorse sono chip dentro Elementi
    const sch = [['ai', tr('x.carte.ai_editor'), 'ai'], ['design', tr('d.fronti_e_dorsi'), 'design'], ['template', tr('d.template'), 'layout'], ['elementi', tr('d.elementi'), 'plus'], ['caricati', tr('d.libreria'), 'image'], ['livelli', tr('d.livelli'), 'livelli']];
    if (schedaSx === 'costi' || schedaSx === 'risorse') { elSeg = schedaSx; schedaSx = 'elementi'; }
    let html = `<div class="ce-sx-schede">${sch.map(([k, n, ic]) => `<button data-sx="${k}" aria-pressed="${k === schedaSx}">${ic === 'livelli' ? IC_LIVELLI : ic === 'design' ? IC_DESIGN : ic === 'ai' ? IC_AI : icon(ic)}${n}</button>`).join('')}</div><div class="ce-sx-corpo">`;
    if (schedaSx === 'ai') {
      html += pannelloAI();   // M58.5
    } else if (schedaSx === 'design') {
      html += deck() ? sezioneDesign('fronti') + sezioneDesign('dorsi')
        : `<p class="hint">${tr('d.un_design_per_tutte_le_carte_del_mazzo_s')}</p><button class="btn small ink" data-design-attiva>${tr('d.usa_i_design_del_mazzo')}</button>`;
      // M62.12 (36 §7.1): i dorsi pronti (template, Libreria, caricati) anche qui, un clic li mette
      html += `<h3 class="ce-tpl-sez">${tr('d.dorsi_pronti')}</h3>${dorsiTema === null ? `<p class="hint">${tr('d.carico')}</p>` : `<div data-dr-corpo>${htmlDorsiGriglia()}</div>`}`;
    } else if (schedaSx === 'template') {
      html += `<div class="ce-tpl-testa"><b>${tr('d.template')}</b><button type="button" class="ce-tpl-x" data-tpl-chiudi aria-label="${tr('d.chiudi_il_pannello')}" title="${tr('d.chiudi_pannello')}">✕</button></div>
        <input class="pill ce-cerca" type="search" data-tpl-cerca placeholder="${tr('d.cerca_template_e_pacchetti')}" aria-label="${tr('d.cerca_template_e_pacchetti')}" value="${esc(cercaTpl)}">
        <button type="button" class="btn small ce-sfoglia-btn" data-sfoglia${oggetto() ? ' hidden' : ''}><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>${tr('d.sfoglia_tutti')}</button>
        <div class="ce-tpl-lista" data-tpl-lista>${listaTemplate(cercaTpl)}</div>`;
    } else if (schedaSx === 'caricati' && libSeg === 'dorsi') {
      html += `${segLib()}${dorsiTema === null ? `<p class="hint">${tr('d.carico')}</p>` : htmlDorsi()}`;
    } else if (schedaSx === 'caricati') {
      html += `${segLib()}<button class="ce-ghost" data-car-carica>${tr('d.carica')}</button><input type="file" hidden multiple accept="image/png,image/jpeg" data-car-file>
        <div class="ce-drop" data-car-drop>${tr('d.trascina_qui_immagini_png_o_jpg')}</div>
        ${caricati === null ? `<p class="hint">${tr('d.carico')}</p>` : caricati.length ? `<div class="ce-car-griglia">${caricati.map((v) => `<div class="ce-car" draggable="true" data-car="${esc(v.id)}" data-img="/caricati/${esc(v.file)}" title="${esc(v.nome)}"><img src="/caricati/${esc(v.file)}" alt="" draggable="false"><span>${esc(v.nome)}</span><button class="ce-car-menu" data-car-menu aria-label="${tr('x.carte.altre_azioni', { x: esc(v.nome) })}">⋯</button><div class="ce-car-pop" hidden><button data-car-az="rinomina">${tr('d.rinomina')}</button><button data-car-az="elimina">${tr('d.elimina')}</button></div></div>`).join('')}</div>` : `<p class="hint">${tr('d.le_immagini_che_carichi_restano_qui_per_')}</p>`}`;
    } else if (schedaSx === 'livelli') {
      // M47.3: dal davanti (in alto) al fondo; la cornice del template è l'ultima riga, bloccata
      html += `<ol class="ce-livelli" data-livelli>${[...ver().elementi].reverse().map((e, i) => { const fissa = e.id === 'base' && e.bloccato;
        return `<li class="ce-liv${sel === e.id || piu.has(e.id) ? ' attivo' : ''}" data-liv="${esc(e.id)}"${fissa ? '' : ' draggable="true"'}><span class="ce-liv-mini">${e.tipo === 'testo' ? '<b class="ce-liv-t" aria-hidden="true">T</b>' : `<svg viewBox="${e.x} ${e.y} ${Math.max(1, e.w)} ${Math.max(1, e.h)}" preserveAspectRatio="xMidYMid meet">${svgEl({ ...e, rot: 0, opacita: 1 }, d(), pal(), lib, `liv${i}`)}</svg>`}</span><span class="ce-liv-nome" title="${tr('d.doppio_clic_per_rinominare')}">${esc(nomeLiv(e))}</span>
          ${((auto) => `<button class="ce-liv-b${e.nascosto ? ' on' : auto ? ' auto' : ''}" data-liv-occhio aria-pressed="${Boolean(e.nascosto)}" aria-label="${e.nascosto ? tr('d.mostra') : auto || tr('d.nascondi')}" title="${e.nascosto ? tr('d.mostra') : auto || tr('d.nascondi')}">${e.nascosto || auto ? IC_OCCHIO_NO : IC_OCCHIO}</button>`)(e.soloSePieno && e.campo && campoVuoto(d()[e.campo]) ? tr('x.carte.nascosto_vuoto', { x: esc(nomeCampo(e.campo, mazzo.campi)) }) : '')}
          <button class="ce-liv-b${e.bloccato ? ' on' : ''}" data-liv-lucchetto aria-pressed="${Boolean(e.bloccato)}" aria-label="${e.bloccato ? tr('d.sblocca') : tr('d.blocca')}" title="${fissa ? tr('d.la_cornice_del_template_resta_bloccata') : e.bloccato ? tr('d.sblocca') : tr('d.blocca')}"${fissa ? ' disabled' : ''}>${e.bloccato ? IC_LUCCHETTO : IC_APERTO}</button></li>`; }).join('')}</ol><div class="ce-liv-linea" data-liv-linea hidden></div>`;
    } else if (schedaSx === 'elementi') {   // M58.4 (richiesta 32 §4): Testo · Forme · Icone · Costi · Risorse · Colonne
      const bt = (k, n) => `<button class="btn small" data-nuovo="${k}">${n}</button>`;
      html += chipEl() + ({
        costi: () => libCosti(),
        risorse: () => libRisorse(),
        materiali: () => `<p class="hint">${tr('ve.sfondo')}</p><div class="ce-lib-griglia">${lib.materiali.map((v) => { const n = v.nome; return `<button class="ce-lib" data-materiale="${esc(v.file)}" title="${esc(n)}"><img src="/componenti/interfacce/materiali/${esc(v.file)}?w=480" alt="" loading="lazy"><span>${esc(n)}</span></button>`; }).join('')}</div>`,
        colonne: () => colonneEl(),
        tavolo: () => `<div class="ce-el-lista ce-el-tavolo">${[['zona', tr('d.zona')], ['tracciato', tr('d.tracciato_a_caselle')], ['spazio', tr('d.spazio_risorse')]].map(([k, n]) => { const F = { w: 600, h: 300 }, e = { ...nuovoOggetto(k, F), x: 0, y: 0 }; e.w = Math.min(e.w, 580); e.h = Math.min(e.h, 280); return `<button type="button" class="ce-tessera" data-nuovo="${k}"><svg viewBox="-10 -10 ${e.w + 20} ${e.h + 20}" width="96" height="48" aria-hidden="true">${svgOggetto(e, e.colore, e.bordo, '')}</svg>${n}</button>`; }).join('')}</div>`,
        forme: () => `<div class="ce-el-lista">${bt('forma', tr('d.forma'))}${bt('riquadro', tr('d.riquadro'))}${bt('linea', tr('d.linea'))}${bt('immagine', tr('d.immagine_caricata'))}<input type="file" hidden accept="image/png,image/jpeg,image/webp" data-file-el></div>
        <h3 class="nav-label ce-sez">${tr('d.frecce')}</h3><div class="ce-lib-griglia ce-frecce">${FRECCE.map(([k, n, ic]) => `<button class="ce-lib" data-freccia="${k}" title="${tr('x.carte.freccia_di', { x: minus(n) })}"><svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ic}</svg><span>${n}</span></button>`).join('')}</div>
        `,
        icone: () => `<div class="ce-el-lista">${bt('ripeti', tr('d.icona_ripetuta'))}</div>
        <h3 class="nav-label ce-sez">${tr('d.simboli_d_azione')}</h3>${Object.keys(lib.simboli || {}).length ? `<div class="ce-lib-griglia ce-simboli">${Object.values(lib.simboli).map((v) => `<button class="ce-lib" data-simbolo="${esc(v.id)}" title="${esc(v.nome)}"><svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${v.corpo}</svg><span>${esc(v.nome)}</span></button>`).join('')}</div>` : `<p class="hint">${tr('d.i_simboli_d_azione_non_sono_ancora_in_li')}</p>`}`,
      }[elSeg] || (() => `<button class="btn ink ce-el-grande" data-nuovo="testo">${tr('d.aggiungi_una_casella_di_testo')}</button>
        <div class="ce-el-stili">${STILI_TESTO.map(([k, n, m, p]) => `<button type="button" data-nuovo-testo="${k}" style="font-size:${Math.round(m / 2)}px;font-weight:${p}">${n}</button>`).join('')}</div>`))();
    }
    return html + '</div>';
  };
  let elSeg = 'testo';
  const STILI_TESTO = [['titolo', tr('d.titolo'), 48, 700], ['sottotitolo', tr('d.sottotitolo'), 32, 600], ['effetto', tr('d.testo_dell_effetto'), 22, 400]];
  // le colonne di Dati da trascinare sulla carta (o da cliccare), col valore della carta in corso
  const colonneEl = () => {
    const cs = campiTutti().filter((c) => c.k !== 'copie' && !['sino', 'json', 'stat'].includes(c.tipo)), x = d();
    const val = (c) => String(c.tipo === 'immagine' ? (x[c.k] ? String(x[c.k]).split('/').pop() : '') : testoCella(c, x[c.k], lib) ?? '').slice(0, 28);
    return `<div class="ce-col-el">${cs.map((c) => `<button type="button" draggable="true" data-col-el="${esc(c.k)}" title="${tr('d.trascinala_sulla_carta')}"><b>${esc(c.nome)}</b>${val(c) ? `<span class="hint">${esc(val(c))}</span>` : ''}</button>`).join('')}</div>`;
  };
  const chipEl = () => `<div class="ce-chip-el" role="group" aria-label="${tr('d.categoria')}">${[['testo', tr('d.testo')], ['forme', tr('d.forme')], ['icone', tr('d.icone')], ['costi', tr('d.costi')], ['risorse', tr('d.risorse')], ...(lib.materiali?.length ? [['materiali', tr('ve.materiali')]] : []), ['colonne', tr('d.colonne')], ...(oggetto() ? [['tavolo', tr('d.tavolo')]] : [])].map(([k, n]) => `<button type="button" class="ce-chip" data-el-seg="${k}" aria-pressed="${elSeg === k}">${n}</button>`).join('')}</div>`;
  const libCosti = () => {
    const costi = Object.values(lib.costi);
    return `<input class="pill ce-cerca" type="search" placeholder="${tr('d.cerca_costo')}" aria-label="${tr('d.cerca_costo')}" data-cerca-lib>${costi.length ? `<div class="ce-lib-griglia">${costi.map((v) => `<button class="ce-lib" data-costo="${esc(v.id)}" data-q="${esc([v.nome, v.id, ...(v.sinonimi || [])].join(' ').toLowerCase())}" title="${esc(v.nome)}"><img src="/componenti/costi/${esc(v.file)}" alt=""><span>${esc(v.nome)}</span></button>`).join('')}</div>` : `<p class="hint">${tr('d.la_libreria_dei_costi_d12_e_in_arrivo_i_')}</p>`}`;
  };
  const libRisorse = () => `<input class="pill ce-cerca" type="search" placeholder="${tr('d.cerca_risorsa')}" aria-label="${tr('d.cerca_risorsa_nome_sinonimo_o_stile')}" data-cerca-lib>${lib.risorse.length ? `<div class="ce-lib-griglia">${lib.risorse.map((v) => `<button class="ce-lib" data-risorsa="${esc(v.file)}" draggable="true" data-img="/componenti/risorse/${esc(v.file)}" data-q="${esc([v.nome, v.id, ...(v.sinonimi || []), String(v.stile || '').replace(/-/g, ' ')].join(' ').toLowerCase())}" title="${esc(v.nome)}${v.stile ? ` · ${esc(v.stile)}` : ''}"><img src="/componenti/risorse/${esc(v.file)}" alt=""><span>${esc(v.nome)}</span></button>`).join('')}</div>` : `<p class="hint">${tr('d.la_libreria_delle_risorse_d13_e_in_arriv')}</p>`}`;
  /* --- colonna destra --- */
  /** M53.3 (Design): "Colori per valore di [campo]": una riga per valore col nome e i 5 campioni; oltre 6 valori "Mostra tutti". */
  const coloriPerHTML = () => {
    const t = ver().template, cp = mazzo.coloriPer?.[t], base = palBase(ver());
    const campi = campiTutti().filter((c) => c.tipo === 'elenco' || (c.tipo === 'testo' && ['tipo', 'badge', 'tratti'].includes(c.k)));
    let h = `<div class="ce-cpv"><label class="ce-check"><input type="checkbox" data-cpv${cp ? ' checked' : ''}> ${tr('d.colori_per_valore_di')}</label><select data-cpv-campo aria-label="${tr('d.campo_dei_colori')}"${cp ? '' : ' disabled'}>${campi.map((c) => `<option value="${esc(c.k)}"${(cp?.campo || campi[0]?.k) === c.k ? ' selected' : ''}>${esc(c.nome)}</option>`).join('')}</select></div>`;
    if (!cp) return h;
    const valori = valoriDi(cp.campo), vis = tuttiValori ? valori : valori.slice(0, 6);
    h += valori.length ? `<div class="ce-cpv-tab">${vis.map((v) => `<div class="ce-cpv-riga">${NOMI_PAL.map(([k, n]) => `<input type="color" value="${cp.valori?.[v]?.[k] || base[k]}" data-cpv-val="${esc(v)}" data-cpv-k="${k}" aria-label="${esc(v)} · ${n}" title="${n}"${cp.valori?.[v]?.[k] ? ' class="mio"' : ''}>`).join('')}<span title="${esc(v)}">${esc(v)}</span></div>`).join('')}</div>${valori.length > 6 ? `<button type="button" class="btn ghost small" data-cpv-tutti>${tuttiValori ? tr('d.mostra_meno') : tr('x.carte.mostra_tutti_n', { n: valori.length })}</button>` : ''}`
      : `<p class="hint">${tr('d.nessun_valore_ancora_scrivilo_nelle_cart')}</p>`;
    return h;
  };
  /** M53.1: i campi personalizzati del mazzo nei Dati della carta, e in fondo "+ Campo" (riga in linea: nome, tipo, Salva). */
  const datiCampi = () => {
    const x = d();
    const riga = (c) => {
      const testa = `<span class="ce-campo-testa">${esc(c.nome)} <span class="hint">${tipoNome(c.tipo)}</span><span class="ce-campo-menu"><button type="button" class="ce-campo-tre" data-campo-menu="${esc(c.k)}" aria-haspopup="menu" aria-expanded="${menuCampo === c.k}" aria-label="${tr('x.carte.azioni_campo', { x: esc(c.nome) })}">⋯</button>${menuCampo === c.k ? `<span class="ce-campo-pop" role="menu"><button type="button" role="menuitem" data-campo-az="rinomina">${tr('d.rinomina')}</button>${c.tipo === 'elenco' ? `<button type="button" role="menuitem" data-campo-az="valori">${tr('d.modifica_valori')}</button>` : ''}<button type="button" role="menuitem" class="rosso" data-campo-az="elimina">${tr('d.elimina_campo')}</button></span>` : ''}</span></span>`;
      if (c.tipo === 'numero') return `<div class="ce-campo">${testa}<input type="number" data-d="${esc(c.k)}" value="${x[c.k] ?? ''}" aria-label="${esc(c.nome)}"></div>`;
      if (c.tipo === 'immagine') return `<div class="ce-campo">${testa}<div class="row"><button class="btn small" data-carica-campo="${esc(c.k)}">${x[c.k] ? tr('d.sostituisci') : tr('d.carica')}</button>${x[c.k] ? `<button class="btn ghost small" data-togli-campo="${esc(c.k)}">${tr('d.togli')}</button>` : ''}</div></div>`;
      if (c.tipo === 'elenco') return `<div class="ce-campo">${testa}<select data-d="${esc(c.k)}" aria-label="${esc(c.nome)}"><option value="">—</option>${(c.valori || []).map((v) => `<option${v === x[c.k] ? ' selected' : ''}>${esc(v)}</option>`).join('')}</select>
        ${valoriAperti === c.k ? `<div class="ce-valori"><span class="hint">${tr('d.valori_del_mazzo')}</span>${(c.valori || []).map((v, i) => `<span class="ce-valore">${esc(v)}<button type="button" data-valore-via="${esc(c.k)}" data-i="${i}" aria-label="${tr('x.carte.togli_valore', { x: esc(v) })}">×</button></span>`).join('')}<input class="ce-valore-nuovo" data-valore-nuovo="${esc(c.k)}" placeholder="${tr('d.valore')}" aria-label="${tr('x.carte.nuovo_valore', { x: esc(c.nome) })}" maxlength="40"><button type="button" class="btn ghost small" data-valori-fatto>${tr('d.fatto')}</button></div>` : ''}</div>`;
      if (['icone', 'icona', 'sino', 'colore'].includes(c.tipo)) return `<div class="ce-campo">${testa}<input data-dt="${esc(c.k)}" value="${esc(testoCella(c, x[c.k], lib))}" aria-label="${esc(c.nome)}"${c.tipo === 'icone' ? ` placeholder="${tr('d.2_legno_1_pietra')}"` : ''}></div>`;
      return `<div class="ce-campo">${testa}<input data-d="${esc(c.k)}" value="${esc(x[c.k] ?? '')}" aria-label="${esc(c.nome)}"></div>`;
    };
    return campiQui().map(riga).join('') + (nuovoCampo
      ? `<div class="ce-nuovo-campo"><input data-nc-nome placeholder="${tr('d.nome_del_campo')}" aria-label="${tr('d.nome_del_campo')}" maxlength="40"><select data-nc-tipo aria-label="${tr('d.tipo_del_campo')}">${['testo', 'numero', 'elenco', 'immagine'].map((t) => `<option value="${t}">${tipoNome(t)}</option>`).join('')}</select><button class="btn small ink" data-nc-salva>${tr('d.salva')}</button><button class="btn ghost small" data-nc-annulla>${tr('d.annulla')}</button></div>`
      : `<button class="btn ghost small ce-piu-campo" data-campo-nuovo title="${collAttiva ? tr('x.carte.campo_righe', { x: esc(collDi(collAttiva)?.nome || '') }) : tr('x.carte.campo_progetto')}">${tr('d.campo')}</button>`);
  };
  const effCol = (k, cur, n) => `<div class="ce-swatch">${NOMI_PAL.map(([c, nn]) => `<button style="background:${pal()[c]}" title="${nn}" aria-label="${n} ${nn}" aria-pressed="${cur === `@${c}`}" data-effcol="${k}" data-v="@${c}"></button>`).join('')}</div>`;
  const campoNum = (k, n, v) => `<label class="ce-num"><span>${n}</span><input type="number" data-p="${k}" value="${Math.round(v * 10) / 10}"></label>`;
  const destra = () => {
    const e = sel && el(sel);
    // M58.7 (32 §1b): a destra c'è sempre «Questa carta»; le proprietà dell'elemento solo da «Tutte le proprietà»
    if (e && tutteProp) {
      const p = pal();
      const tc = e.tipo === 'testo';
      // testo: campi di testo; immagine: campi immagine; le forme si collegano a ogni campo, per la visibilità (la gemma della rarità)
      const collegabili = collegabiliDi(e);
      return `<button type="button" class="btn ghost small ce-torna" data-questa-carta>← ${{ plancia: tr('d.questa_plancia'), tappetino: tr('d.questo_tappetino'), segnapunti: tr('d.questo_segnapunti') }[compDi(collAttiva)] || tr('d.questa_carta')}</button><h3 class="nav-label">${tr('d.proprieta')} · ${esc(e.tipo === 'ripeti' ? tr('d.icona_ripetuta') : e.campo ? nomeCampo(e.campo, mazzo.campi) : { testo: tr('d.testo'), forma: tr('d.forma'), riquadro: tr('d.riquadro'), linea: tr('d.linea'), immagine: tr('d.immagine'), costo: tr('d.costo'), zona: tr('d.zona'), tracciato: tr('d.tracciato_a_caselle'), spazio: tr('d.spazio_risorse'), freccia: tr('d.freccia'), simbolo: lib.simboli?.[e.simbolo]?.nome || tr('d.simbolo'), stat: e.campo === 'attacco' ? tr('d.attacco') : tr('d.difesa') }[e.tipo])}</h3>
        ${simboloMancante(e) ? `<p class="ce-avviso" role="status">${tr('x.carte.nessun_simbolo', { campo: esc(minus(nomeCampo(e.campo || 'fazione', mazzo.campi))), v: esc(String(d()[e.campo] ?? '')), file: esc(nomeStrato(e.src, d()).split('/').pop()) })}</p>` : ''}
        ${sez('dati', tr('d.dati'), `${!['costo', 'stat'].includes(e.tipo) ? `<div class="ce-campo ce-collega">${segUC(e, 'uc-pannello')}</div>${e.campo ? `<label class="ce-check"><input type="checkbox" data-p="soloSePieno"${e.soloSePieno ? ' checked' : ''}> ${tr('d.mostra_solo_se_il_campo_ha_un_valore')}</label>` : ''}` : ''}
          ${tc ? (e.campo && mazzo.campi.find((c) => c.k === e.campo)?.tipo === 'elenco' ? `<label class="ce-campo"><span>${esc(nomeCampo(e.campo, mazzo.campi))}</span><select data-d="${esc(e.campo)}"><option value="">—</option>${mazzo.campi.find((c) => c.k === e.campo).valori.map((v) => `<option${v === d()[e.campo] ? ' selected' : ''}>${esc(v)}</option>`).join('')}</select></label>`
          : e.campo && (e.campo === 'numero' || mazzo.campi.find((c) => c.k === e.campo)?.tipo === 'numero') ? `<label class="ce-num"><span>${esc(nomeCampo(e.campo, mazzo.campi))}</span><input type="number" data-d="${esc(e.campo)}" value="${d()[e.campo] ?? ''}"></label>`
          : e.campo ? `<label class="ce-campo"><span>${esc(nomeCampo(e.campo, mazzo.campi))}</span><textarea rows="${e.campo === 'testo' ? 4 : e.campo === 'ambientazione' ? 2 : 1}" data-d="${esc(e.campo)}">${esc(d()[e.campo] ?? '')}</textarea></label>` : `<label class="ce-campo"><span>${tr('d.testo')}</span><textarea rows="3" data-p="testo">${esc(e.testo || '')}</textarea></label>`) : ''}`)}
        ${sez('aspetto', tr('d.aspetto'), `${e.tipo !== 'immagine' && e.tipo !== 'costo' ? `<div class="ce-campo"><span>${tr('d.colore')}</span><div class="ce-swatch">${NOMI_PAL.map(([k, n]) => `<button style="background:${p[k]}" title="${n}" aria-label="${n}" aria-pressed="${e.colore === `@${k}`}" data-col="@${k}"></button>`).join('')}<input type="color" value="${/^#/.test(colore(e.colore, p)) ? colore(e.colore, p) : '#000000'}" data-col-libero aria-label="${tr('d.colore_libero')}"></div></div>` : ''}
        ${e.tipo === 'ripeti' ? `<label class="ce-campo"><span>${tr('d.icona')}</span><select data-p="icona">${Object.values(lib.costi).length ? `<optgroup label="${tr('d.costi')}">${Object.values(lib.costi).map((v) => `<option value="costo:${esc(v.id)}"${e.icona === `costo:${v.id}` ? ' selected' : ''}>${esc(v.nome)}</option>`).join('')}</optgroup>` : ''}${Object.values(lib.simboli || {}).length ? `<optgroup label="${tr('d.simboli_d_azione')}">${Object.values(lib.simboli).map((v) => `<option value="simbolo:${esc(v.id)}"${e.icona === `simbolo:${v.id}` ? ' selected' : ''}>${esc(v.nome)}</option>`).join('')}</optgroup>` : ''}</select></label>
          <div class="ce-griglia2"><label class="ce-num"><span>${tr('d.massimo')}</span><input type="number" min="1" max="10" data-p="max" value="${e.max || 5}"></label><label class="ce-num"><span>${tr('d.spaziatura')}</span><input type="number" min="0" max="80" data-p="gap" value="${e.gap ?? 8}"></label></div>
          <div class="ce-campo"><span>${tr('d.direzione')}</span><div class="seg">${[['riga', tr('d.riga')], ['colonna', tr('d.colonna')]].map(([v, n]) => `<button data-dir="${v}" aria-pressed="${(e.dir || 'riga') === v}">${n}</button>`).join('')}</div></div>
          <div class="ce-campo"><span>${tr('d.allinea')}</span><div class="seg">${(e.dir === 'colonna' ? [['left', tr('d.in_alto')], ['center', tr('d.centro')], ['right', tr('d.in_basso')]] : [['left', tr('d.sinistra')], ['center', tr('d.centro')], ['right', tr('d.destra')]]).map(([v, n]) => `<button data-allinea="${v}" aria-pressed="${(e.allinea || 'left') === v}">${n}</button>`).join('')}</div></div>
          <p class="hint">${tr('d.il_numero_del_campo_collegato_dice_quant')}</p>` : ''}
        ${e.tipo === 'freccia' ? `<div class="ce-campo"><span>${tr('d.tipo')}</span><div class="seg ce-seg-4">${FRECCE.map(([k, n]) => `<button data-variante="${k}" aria-pressed="${(e.variante || 'dritta') === k}">${n}</button>`).join('')}</div></div>
          <label class="ce-campo"><span>${tr('d.spessore')} ${e.spessore || 4} px</span><input type="range" min="1" max="12" step="1" value="${e.spessore || 4}" data-p="spessore"></label>
          <div class="ce-griglia2">${[['puntaI', tr('d.punta_iniziale'), e.puntaI || 'nessuna'], ['puntaF', tr('d.punta_finale'), e.puntaF ?? 'triangolo']].map(([k, n, v]) => `<label class="ce-num"><span>${n}</span><select data-p="${k}">${PUNTE.map(([p, pn]) => `<option value="${p}"${v === p ? ' selected' : ''}>${pn}</option>`).join('')}</select></label>`).join('')}</div>
          <label class="ce-check"><input type="checkbox" data-p="tratteggio"${e.tratteggio ? ' checked' : ''}> ${tr('d.tratteggio')}</label>
          ${e.variante === 'curva' ? `<p class="hint">${tr('d.trascina_la_maniglia_tonda_per_piegare_l')}</p>` : e.variante === 'circolare' ? `<p class="hint">${tr('d.trascina_la_maniglia_tonda_per_allungare')}</p>` : ''}` : ''}`)}
        ${['zona', 'tracciato', 'spazio'].includes(e.tipo) ? sez('tavolo', tr('d.sul_tavolo'), propTavolo(e)) : ''}
        ${tc ? sez('testo', tr('d.testo'), `<label class="ce-campo"><span>${tr('d.font')}</span><select data-p="font">${Object.keys(FONTI).map((n) => `<option value="${n === FONT ? '' : esc(n)}"${fontDi(e) === n ? ' selected' : ''} style="font-family:'${esc(n)}'">${esc(n)}</option>`).join('')}</select></label><div class="ce-griglia2"><label class="ce-num"><span>${tr('d.peso')}</span><select data-p="peso">${[400, 500, 600, 700, 800].map((w) => `<option${(e.peso || 400) === w ? ' selected' : ''}>${w}</option>`).join('')}</select></label>${campoNum('misura', tr('d.misura'), e.misura || 24)}</div>
          <div class="ce-campo"><span>${tr('d.allinea')}</span><div class="seg">${[['left', tr('d.sinistra')], ['center', tr('d.centro')], ['right', tr('d.destra')]].map(([v, n]) => `<button data-allinea="${v}" aria-pressed="${(e.allinea || 'left') === v}">${n}</button>`).join('')}</div></div>
          <div class="ce-stili"><label class="ce-check"><input type="checkbox" data-p="grassetto"${e.grassetto ? ' checked' : ''}> <b>${tr('d.grassetto')}</b></label><label class="ce-check"><input type="checkbox" data-p="corsivo"${e.corsivo ? ' checked' : ''}> <i>${tr('d.corsivo')}</i></label><label class="ce-check"><input type="checkbox" data-p="sottolineato"${e.sottolineato ? ' checked' : ''}> <u>${tr('d.sottolineato')}</u></label></div>
          <p class="hint">${tr('d.solo_su_una_parte_selezionala_nel_testo_')}</p>
          <div class="ce-campo"><span>${tr('d.riquadro_di_testo')}</span><div class="seg">${[['adatta', tr('d.adatta')], ['auto', tr('d.auto')], ['fisso', tr('d.fisso')]].map(([v, n]) => `<button data-modotesto="${v}" aria-pressed="${(e.modoTesto || 'fisso') === v}">${n}</button>`).join('')}</div></div>
          ${e.modoTesto === 'adatta' ? `<div class="ce-griglia2">${campoNum('corpoMin', tr('d.corpo_minimo'), e.corpoMin || 12)}</div><p class="hint">${tr('d.il_testo_lungo_si_rimpicciolisce_fino_al')}</p>` : e.modoTesto === 'auto' ? `<p class="hint">${tr('d.il_riquadro_si_allunga_verso_il_basso_co')}</p>` : ''}`) : ''}
        ${e.tipo === 'immagine' ? sez('arte', tr('d.arte'), `<div class="ce-campo"><span>${tr('d.maschera')}</span><div class="ce-maschere">${MASCHERE.map(([k, n]) => `<button type="button" data-maschera="${k}" aria-pressed="${(e.maschera || (e.raggio ? 'arrotondato' : 'rettangolo')) === k}" title="${n}" aria-label="${tr('x.carte.maschera_di', { x: minus(n) })}"><svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">${formaMaschera({ x: 3, y: 3, w: 18, h: 18, maschera: k, raggio: 5 }, 'fill="currentColor"')}</svg></button>`).join('')}</div></div>
          ${e.campo === 'illustrazione' ? `<div class="ce-ghosts"><button class="ce-ghost" data-ill-sost>${tr('d.sostituisci_immagine')}</button>${d().illustrazione ? `<button class="ce-ghost" data-togli-ill>${tr('d.togli_immagine')}</button>` : ''}</div><input type="file" hidden accept="image/png,image/jpeg,image/webp" data-file-ill>
          <p class="hint">${tr('d.doppio_clic_sul_riquadro_per_spostare_e_')}</p>` : ''}
          ${e.tipo === 'immagine' && !e.campo ? `<button class="btn small" data-sostituisci>${tr('d.sostituisci_immagine')}</button><input type="file" hidden accept="image/png,image/jpeg,image/webp" data-file-sost>` : ''}`) : ''}
        ${tc || e.tipo === 'immagine' ? sez('riquadro', tr('d.riquadro'), `${tc ? `<div class="ce-griglia2">${campoNum('pad', tr('d.margine_interno'), e.pad ?? 20)}</div>
          <div class="ce-campo"><span>${tr('d.sfondo')}</span><div class="ce-swatch"><button class="ce-sw-nessuno" data-sfondo="" aria-pressed="${!e.sfondo}" title="${tr('d.nessuno')}" aria-label="${tr('d.nessuno_sfondo')}"></button>${NOMI_PAL.map(([k, n]) => `<button style="background:${p[k]}" title="${n}" aria-label="${tr('d.sfondo')} ${n}" aria-pressed="${e.sfondo === `@${k}`}" data-sfondo="@${k}"></button>`).join('')}</div></div>` : ''}
          <div class="ce-campo"><span>${tr('d.bordo')}</span><div class="ce-swatch">${NOMI_PAL.map(([k, n]) => `<button style="background:${p[k]}" title="${n}" aria-label="${tr('d.bordo')} ${n}" aria-pressed="${(e.bordo || '@testo') === `@${k}`}" data-bordo="@${k}"></button>`).join('')}</div></div>
          <label class="ce-campo"><span>${tr('d.spessore')} ${e.bordoW || 0} px</span><input type="range" min="0" max="12" step="1" value="${e.bordoW || 0}" data-p="bordoW"></label>
          <div class="ce-campo"><span>${tr('d.tratto')}</span><div class="seg">${[['pieno', tr('d.pieno'), ''], ['tratteggio', tr('d.tratteggiato'), ' stroke-dasharray="5 3"'], ['punti', tr('d.puntinato'), ' stroke-dasharray="0 4" stroke-linecap="round"']].map(([v, n, a]) => `<button data-tratto="${v}" aria-pressed="${(e.tratto || 'pieno') === v}" aria-label="${n}" title="${n}"><svg viewBox="0 0 24 8" width="24" height="8"><line x1="2" y1="4" x2="22" y2="4" stroke="currentColor" stroke-width="2"${a}/></svg></button>`).join('')}</div></div>
          <label class="ce-campo"><span>${tr('d.angoli')} <span class="mono">${e.raggio || 0}</span></span><input type="range" min="0" max="40" step="1" value="${e.raggio || 0}" data-p="raggio"></label>`) : ''}
        ${sez('effetti', tr('d.effetti'), `<label class="ce-check"><input type="checkbox" data-p="ombra"${e.ombra ? ' checked' : ''}> ${tr('d.ombra')}</label>
          <label class="ce-campo"><span>${tr('d.contorno')} ${e.contorno || 0} px</span><input type="range" min="0" max="12" step="1" value="${e.contorno || 0}" data-p="contorno"></label>
          ${e.contorno ? effCol('contornoCol', e.contornoCol || contornoBase(e), tr('d.contorno')) : ''}
          <label class="ce-campo"><span>${tr('d.bagliore')} ${e.bagliore || 0} px</span><input type="range" min="0" max="30" step="1" value="${e.bagliore || 0}" data-p="bagliore"></label>
          ${e.bagliore ? effCol('baglioreCol', e.baglioreCol || '@accento', tr('d.bagliore')) : ''}
          <label class="ce-campo"><span>${tr('d.opacita')} <span class="mono">${Math.round((e.opacita ?? 1) * 100)}%</span></span><input type="range" min="0" max="1" step="0.05" value="${e.opacita ?? 1}" data-p="opacita"></label>`)}
        ${sez('posizione', tr('d.posizione'), `<div class="ce-griglia2">${campoNum('x', 'X', e.x)}${campoNum('y', 'Y', e.y)}${campoNum('w', tr('x.carte.larg_l'), e.w)}${campoNum('h', tr('x.carte.alt_a'), e.h)}${campoNum('rot', tr('d.rotazione'), e.rot || 0)}</div>
          <label class="ce-check"><input type="checkbox" data-p="bloccato"${e.bloccato ? ' checked' : ''}> ${tr('d.blocca')}</label>`)}`;
    }
    const x = d();
    const usati = new Set(ver().elementi.map((e) => e.campo).filter(Boolean));
    const p = pal();
    return `<h3 class="nav-label">${{ plancia: tr('d.questa_plancia'), tappetino: tr('d.questo_tappetino'), segnapunti: tr('d.questo_segnapunti') }[compDi(collAttiva)] || tr('d.questa_carta')}${prog.retro ? ` · ${faccia === 'retro' ? tr('d.retro') : tr('d.fronte')}` : retroMazzo() ? ' · ' + tr('x.carte.retro_mazzo') : ''}</h3>
      <label class="st-int ce-due"><input type="checkbox" role="switch" data-due-facce${prog.retro ? ' checked' : ''}><span>${tr('d.due_facce')}</span></label>
      <label class="ce-campo"><span>${tr('d.nome')}</span><input data-d="nome" value="${esc(x.nome || '')}"></label>
      ${oggetto() ? '' : `<label class="ce-campo"><span>${tr('d.tipo')}</span><input data-d="tipo" value="${esc(x.tipo || '')}" placeholder="${tr('d.es_creatura_drago')}"></label>
      <div class="ce-campo"><span>${tr('d.costo')}</span><div class="ce-costi">${(x.costo || []).map((c, i) => `<span class="ce-costo-chip">${iconaCosto(lib, c.simbolo) ? `<img src="/componenti/costi/${esc(iconaCosto(lib, c.simbolo).file)}" alt="">` : ''}${esc(iconaCosto(lib, c.simbolo)?.nome || c.simbolo)}<input type="number" min="1" max="9" value="${c.n || 1}" data-costo-n="${i}" aria-label="${tr('d.quanti')}"><button data-costo-via="${i}" aria-label="${tr('d.togli')}">×</button></span>`).join('')}
        <button class="btn ghost small" data-apri-costi>${tr('d.dalla_libreria')}</button></div></div>
      <label class="ce-num"><span>${tr('d.costo_in_numero')} <span class="hint">${tr('d.annotazione_non_si_disegna')}</span></span><input type="number" min="0" max="999" data-d="costo_numero" value="${x.costo_numero ?? ''}" placeholder="—"></label>
      <label class="ce-num ce-numero"><span>${tr('d.numero')}</span><input type="number" min="0" max="99" data-d="numero" value="${x.numero ?? ''}"></label>
      ${['attacco', 'difesa'].map((k) => `<div class="ce-stat"><label class="ce-check"><input type="checkbox" data-stat-on="${k}"${x[k]?.on ? ' checked' : ''}> ${k === 'attacco' ? tr('d.attacco') : tr('d.difesa')}</label><input type="number" min="0" max="99" data-stat-v="${k}" value="${x[k]?.v ?? 0}" ${x[k]?.on ? '' : 'disabled'} aria-label="${tr('d.valore')}"></div>`).join('')}
      <label class="ce-campo"><span>${tr('d.testo_dell_effetto')}</span><textarea rows="4" data-d="testo">${esc(x.testo || '')}</textarea></label>`}
      ${usati.has('ambientazione') ? `<label class="ce-campo"><span>${tr('d.testo_d_ambientazione')}</span><textarea rows="2" data-d="ambientazione">${esc(x.ambientazione || '')}</textarea></label>` : ''}
      ${['badge', 'tratti'].filter((k) => usati.has(k)).map((k) => `<label class="ce-campo"><span>${nomeCampo(k)}</span><input data-d="${k}" value="${esc(x[k] || '')}"></label>`).join('')}
      ${usati.has('autore') ? `<label class="ce-campo"><span>${tr('d.autore_dell_illustrazione')}</span><input data-d="autore" value="${esc(x.autore || '')}"></label>` : ''}
      ${usati.has('illustrazione') ? `<div class="ce-campo"><span>${tr('d.illustrazione')}</span><div class="row"><button class="btn small" data-carica-ill>${x.illustrazione ? tr('d.sostituisci') : tr('d.carica')}</button>${x.illustrazione ? `<button class="btn ghost small" data-togli-ill>${tr('d.togli')}</button>` : ''}</div><input type="file" hidden accept="image/png,image/jpeg,image/webp" data-file-ill></div>` : ''}
      ${faccia === 'retro' ? '' : `<label class="ce-num ce-copie"><span>${oggetto() ? tr('d.quante_copie') : tr('d.quantita_nel_mazzo')}</span><input type="number" min="1" max="99" data-d="copie" value="${x.copie || 1}"></label>`}
      ${datiCampi()}
      ${schema.length && faccia !== 'retro' && !oggetto() ? `<h3 class="nav-label ce-sez">${tr('d.dati_del_gioco')}</h3><p class="hint">${tr('d.i_campi_che_le_regole_di_questo_gioco_le')}</p>
        ${schema.map((c) => { const v = x.gioco?.[c.k], err = segnaVuoti && campiVuoti().includes(c.k) ? ' vuoto' : '';
          if (c.tipo === 'numero') return `<label class="ce-num ce-g${err}"><span>${esc(c.k)}</span><input type="number" data-g="${esc(c.k)}" value="${Number(v) || 0}"></label>`;
          if (c.tipo === 'si/no') return `<label class="ce-check ce-g"><input type="checkbox" data-g="${esc(c.k)}"${v ? ' checked' : ''}> ${esc(c.k)}</label>`;
          if (c.scelte) return `<label class="ce-num ce-g${err}"><span>${esc(c.k)}</span><select data-g="${esc(c.k)}"><option value="">—</option>${c.scelte.map((o) => `<option${o === v ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select></label>`;
          if (c.tipo === 'testo') return `<label class="ce-campo ce-g${err}"><span>${esc(c.k)}</span><input data-g="${esc(c.k)}" value="${esc(v ?? '')}"></label>`;
          return `<label class="ce-campo ce-g${err}"><span>${esc(c.k)} <span class="mono hint">${c.tipo}</span></span><textarea rows="2" class="mono" data-g="${esc(c.k)}" data-json placeholder="${esc(JSON.stringify(c.esempio))}">${vuoto(v) ? '' : esc(JSON.stringify(v))}</textarea></label>`;
        }).join('')}` : ''}
      <div class="ce-campo"><span>${tr('d.palette_del_template')} <span class="hint">${tr('x.carte.ricolora', { x: parola(2) })}</span></span><div class="ce-swatch">${NOMI_PAL.map(([k, n]) => `<label title="${n}"><input type="color" value="${palBase(ver())[k]}" data-pal="${k}" aria-label="${n}"></label>`).join('')}</div>
        ${coloriPerHTML()}
        <button class="btn ghost small" data-aggiorna-tutte>${tr('x.carte.aggiorna_salvate', { x: parola(2) })}</button></div>`;
  };

  /* --- tela --- */
  let svgEl_ = null;
  const KZ = () => (oggetto() ? 0.378 : 0.6);
  const passoG = () => [50, 100, 500].find((p) => p * KZ() * zoom / 100 >= 8) || 500;   // richiesta 35: 5 mm solo se sono almeno 8 px, poi 10, poi 50
  let cas = null;   // M57.8b (35 §4): {id, i} la casella del tracciato selezionato
  const casella = () => (cas && cas.id === sel && el(sel)?.tipo === 'tracciato' ? cas.i : null);   // M57.8b (richiesta 35 §5): px per decimo di mm al 100%
  let griglia = localStorage.getItem('reiner.carte.griglia') === '1';
  const zoomAdatto = (larghezza = false) => {
    const c = corpo.querySelector('.ce-centro');
    if (!c?.clientWidth) return zoom;
    const altri = [...c.querySelectorAll('[data-striscia], [data-facce]')].reduce((n, x) => n + (x.hidden ? 0 : x.offsetHeight), 0);
    const zb = c.querySelector('.ce-zoom'), w = c.clientWidth - 96, h = c.clientHeight - 128 - Math.max(56, (zb?.offsetHeight || 0) + 12) - altri;   // M55.5: la barra in basso può andare a capo   // il padding della tela (80 sopra, etichette di Design comprese: lo spazio della barra in alto, M54.6) e la barra dello zoom
    const z = (ww) => Math.max(10, Math.min(200, Math.floor(Math.min(ww / (Wc() * KZ()), larghezza ? Infinity : h / (Hc() * KZ())) * 100)));
    const zc = z(c.clientWidth - 2 * 144);   // M56.1: in Design le colonne delle etichette (144 px per lato), se la carta resta almeno al 70%
    return modo === 'design' && zc >= z(w) * 0.7 ? zc : z(w);
  };
  const collegabiliDi = (e) => campiTutti().filter((c) => (e.tipo === 'ripeti' ? ['numero', 'stat'].includes(c.tipo) : e.tipo === 'testo' ? ['testo', 'numero', 'elenco'].includes(c.tipo) : e.tipo === 'immagine' ? c.tipo === 'immagine' : !['costo', 'stat'].includes(c.tipo)));
  /* M54.6: la barra contestuale in alto (come ShuffleKit): cambia col tipo di elemento. I comandi usano gli stessi data-* di Proprietà
     (collegaDestra), così ogni comando aggiorna anche il pannello. I menu sono <details>: quello aperto sopravvive al ridisegno. */
  let barMenu = [], barSel = null, barHtml = {}, barLiv = {};   // i menu aperti: ⋯ e, da stretta, un menu dentro ⋯
  const BI = {
    meno: IC('<path d="M5 12h14"/>'), piu: IC('<path d="M12 5v14M5 12h14"/>'),
    allinea: IC('<path d="M4 6h16M4 12h10M4 18h14"/>'), spazi: IC('<path d="M4 7h10M4 12h10M4 17h10M19 5v14M17 7l2-2 2 2M17 17l2 2 2-2"/>'),
    riquadro: IC('<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M8 10h8M8 14h5"/>'), capovolgi: IC('<path d="M12 3v18M8 7 3 12l5 5zM16 7l5 5-5 5z"/>'),
    goccia: IC('<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>'), duplica: IC('<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>'),
    elimina: IC('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>'), maschera: IC('<circle cx="12" cy="12" r="8"/><path d="M12 4v16"/>'),
    angoli: IC('<path d="M4 20V11a7 7 0 0 1 7-7h9"/>'), adatta: IC('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'),
    regola: IC('<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>'),
    immagini: IC('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M12 9v6M9 12h6"/>'), bordo: IC('<rect x="4" y="4" width="16" height="16" rx="2" stroke-dasharray="3 2"/>'),
    forma: IC('<rect x="3" y="3" width="10" height="10" rx="1"/><circle cx="16" cy="16" r="5"/>'),
  };
  /* M58.4 (richiesta 32 §1): «Uguale su tutte | Cambia per ogni carta» al posto di «Collegato a / Nessun campo». Cambia apre le colonne
   * del tipo giusto col valore della carta in corso e «+ Nuova colonna»; Uguale stacca la colonna e tiene il valore di oggi. */
  const segUC = (e, chiave = 'uc') => {
    if (['costo', 'stat'].includes(e.tipo)) return '';
    const x = d(), val = (c) => { const v = x[c.k]; return String(c.tipo === 'immagine' ? (v ? String(v).split('/').pop() : '') : testoCella(c, v, lib) ?? '').slice(0, 24); };
    const lista = collegabiliDi(e).map((c) => `<button type="button" data-uc-campo="${esc(c.k)}" aria-pressed="${e.campo === c.k}"><span>${esc(c.nome)}</span>${val(c) ? `<span class="hint"> · ${esc(val(c))}</span>` : ''}</button>`).join('');
    return `<div class="seg ce-uc" role="group" aria-label="${tr('d.il_valore_sulle_carte')}"><button type="button" data-uc-uguale aria-pressed="${!e.campo}">${tr('d.uguale_su_tutte')}</button><details class="ce-bm ce-uc-cambia" data-bm="${chiave}"${barMenu.includes(chiave) ? ' open' : ''}><summary aria-pressed="${Boolean(e.campo)}">${tr('d.cambia_per_ogni_carta')}</summary><div class="ce-bm-pop ce-uc-lista">${lista}<button type="button" class="ce-uc-nuova" data-uc-nuova>${tr('d.nuova_colonna')}</button></div></details></div>`;
  };
  const barraHTML = (e, livello) => {   // livello 1 (sotto 1100 px, o se non entra): i gruppi meno usati in ⋯; 2 (colonna strettissima): tutto in ⋯ tranne collegamento e azioni
    const stretta = livello > 0;
    const p = pal();
    const menu = (k, ic, tit, h) => `<details class="ce-bm" data-bm="${k}"${barMenu.includes(k) ? ' open' : ''}><summary title="${tit}" aria-label="${tit}">${ic}<span class="ce-bm-nome">${tit}</span></summary><div class="ce-bm-pop">${h}</div></details>`;
    const tog = (k, lab, tit) => `<button type="button" data-bar-tog="${k}" aria-pressed="${Boolean(e[k])}" title="${tit}" aria-label="${tit.split(' (')[0]}">${lab}</button>`;
    const set = (k, v, lab, cur) => `<button type="button" data-bar-set="${k}" data-v="${v}" aria-pressed="${(e[k] || '') === v || (!e[k] && v === cur)}">${lab}</button>`;
    const gr = (h) => (h ? `<div class="ce-bg">${h}</div>` : '');
    const range = (k, n, min, max, step, v, fmt = (x) => x) => `<label class="ce-campo"><span>${n} <span class="mono">${fmt(v)}</span></span><input type="range" min="${min}" max="${max}" step="${step}" value="${v}" data-p="${k}"></label>`;
    const sw = (attr, cur, n) => `<div class="ce-swatch">${NOMI_PAL.map(([k, nn]) => `<button type="button" style="background:${p[k]}" title="${nn}" aria-label="${n} ${nn}" aria-pressed="${cur === `@${k}`}" ${attr}="@${k}"></button>`).join('')}</div>`;
    if (piu.size) {   // selezione multipla: allinea, distribuisci, duplica, elimina
      const al = [['sx', tr('d.sinistra')], ['cx', tr('d.centro')], ['dx', tr('d.destra')], ['su', tr('d.in_alto')], ['cy', tr('d.al_centro')], ['giu', tr('d.in_basso')]];
      return gr(`<span class="ce-bar-n">${tr('ai.n_elementi', { n: piu.size + 1 })}</span>`) + gr(menu('multi-allinea', BI.allinea, tr('d.allinea'), `<span class="nav-label">${tr('d.tra_loro')}</span><div class="ce-bm-griglia">${al.map(([k, n]) => `<button type="button" data-bar-multi="${k}">${n}</button>`).join('')}</div>`)
        + (piu.size >= 2 ? menu('multi-distribuisci', BI.spazi, tr('d.distribuisci'), `<div class="ce-bm-griglia"><button type="button" data-bar-multi="dist-o">${tr('d.in_orizzontale')}</button><button type="button" data-bar-multi="dist-v">${tr('d.in_verticale')}</button></div>`) : ''))
        + gr(`<button type="button" data-bar-multi="duplica" title="${tr('d.duplica')}" aria-label="${tr('d.duplica')}">${BI.duplica}</button><button type="button" class="rosso" data-bar-multi="elimina" title="${tr('d.elimina_canc')}" aria-label="${tr('d.elimina')}">${BI.elimina}</button>`);
    }
    const tc = e.tipo === 'testo', im = e.tipo === 'immagine', rett = ['riquadro', 'forma'].includes(e.tipo) && e.forma !== 'ellisse';
    const collega = ['zona', 'tracciato', 'spazio'].includes(e.tipo) ? '' : segUC(e);   // M57.8b: zone e tracciati non cambiano per carta
    const coloreMenu = (tit, ic) => menu('colore', ic, tit, `${sw('data-col', e.colore, tr('d.colore'))}<label class="ce-check">${tr('d.libero')} <input type="color" value="${/^#/.test(colore(e.colore, p)) ? colore(e.colore, p) : '#000000'}" data-col-libero aria-label="${tr('d.colore_libero')}"></label>`);
    const specchio = `<div class="ce-bm-sez"><span class="nav-label">${tr('d.specchio')}</span><div class="ce-bm-griglia">${tog('capoX', tr('d.orizzontale'), tr('d.capovolgi_in_orizzontale'))}${tog('capoY', tr('d.verticale'), tr('d.capovolgi_in_verticale'))}</div></div>`;
    const trasp = `<div class="ce-bm-sez">${range('opacita', tr('d.trasparenza'), 0, 1, 0.05, e.opacita ?? 1, (v) => `${Math.round(v * 100)}%`)}</div>`;
    let poco = '';   // i gruppi meno usati: nella barra, o in ⋯ quando è stretta
    let h = '';
    if (tc) {
      h += gr(`<select class="ce-bar-font" data-p="font" aria-label="${tr('d.font')}" title="${tr('d.font')}">${Object.keys(FONTI).map((n) => `<option value="${n === FONT ? '' : esc(n)}"${fontDi(e) === n ? ' selected' : ''} style="font-family:'${esc(n)}'">${esc(n)}</option>`).join('')}</select>
        <button type="button" data-bar-mis="-1" title="${tr('d.corpo_piu_piccolo')}" aria-label="${tr('d.corpo_piu_piccolo')}">${BI.meno}</button><input class="ce-bar-mis" type="number" min="6" max="200" data-p="misura" value="${e.misura || 24}" aria-label="${tr('d.corpo')}" title="${tr('d.corpo')}"><button type="button" data-bar-mis="1" title="${tr('d.corpo_piu_grande')}" aria-label="${tr('d.corpo_piu_grande')}">${BI.piu}</button>`);
      h += gr(coloreMenu(tr('d.colore_del_testo'), `<span class="ce-bar-a"><b>A</b><i style="background:${colore(e.colore, p)}"></i></span>`)
        + tog('grassetto', `<b>${tr('x.carte.lettera_grassetto')}</b>`, tr('d.grassetto_ctrl_b_sulla_parte_selezionata')) + tog('corsivo', `<i>${tr('x.carte.lettera_corsivo')}</i>`, tr('d.corsivo_ctrl_i_sulla_parte_selezionata')) + tog('sottolineato', `<u>${tr('x.carte.lettera_sottolineato')}</u>`, tr('d.sottolineato_ctrl_u_sulla_parte_selezion')) + tog('barrato', `<s>${tr('x.carte.lettera_barrato')}</s>`, tr('d.barrato')) + tog('maiuscolo', 'Aa', tr('d.maiuscole')));
      poco += gr(menu('allinea', BI.allinea, tr('d.allinea_il_testo'), `<span class="nav-label">${tr('d.testo')}</span><div class="seg">${[['left', tr('d.sinistra')], ['center', tr('d.centro')], ['right', tr('d.destra')], ['justify', tr('d.giustifica')]].map(([v, n]) => `<button type="button" data-allinea="${v}" aria-pressed="${(e.allinea || 'left') === v}">${n}</button>`).join('')}</div><div class="seg">${set('vallinea', 'alto', tr('d.in_alto'))}${set('vallinea', '', tr('d.al_centro'))}${set('vallinea', 'basso', tr('d.in_basso'))}</div>`)
        + menu('spazi', BI.spazi, tr('d.interlinea_e_spaziatura'), range('interlinea', tr('d.interlinea'), 0.8, 2.5, 0.05, Number(e.interlinea) || 1.25) + range('spaziatura', tr('d.spaziatura'), 0, 0.5, 0.01, Number(e.spaziatura) || 0))
        + menu('riquadro', BI.riquadro, tr('d.riquadro_del_testo'), `<div class="seg">${[['adatta', tr('d.adatta')], ['auto', tr('d.auto')], ['fisso', tr('d.fisso')]].map(([v, n]) => `<button type="button" data-modotesto="${v}" aria-pressed="${(e.modoTesto || 'fisso') === v}">${n}</button>`).join('')}</div>${campoNum('pad', tr('d.margine_interno'), e.pad ?? 20)}<div class="ce-campo"><span>${tr('d.fondo')}</span><div class="ce-swatch"><button type="button" class="ce-sw-nessuno" data-sfondo="" aria-pressed="${!e.sfondo}" title="${tr('d.nessuno')}" aria-label="${tr('d.nessun_fondo')}"></button>${NOMI_PAL.map(([k, n]) => `<button type="button" style="background:${p[k]}" title="${n}" aria-label="Fondo ${n}" aria-pressed="${e.sfondo === `@${k}`}" data-sfondo="@${k}"></button>`).join('')}</div></div>`));
    } else if (im) {
      h += gr(e.campo === 'illustrazione' ? `<button type="button" data-ill-sost title="${tr('d.sostituisci_l_immagine_si_sceglie_nella_')}">${BI.immagini}<span>${tr('d.sostituisci')}</span></button><input type="file" hidden accept="image/png,image/jpeg,image/webp" data-file-ill>`
        : !e.campo ? `<button type="button" data-sostituisci title="${tr('d.sostituisci_l_immagine_si_sceglie_nella_')}">${BI.immagini}<span>${tr('d.sostituisci')}</span></button><input type="file" hidden accept="image/png,image/jpeg,image/webp" data-file-sost>` : '');
      h += gr(menu('maschera', BI.maschera, tr('d.maschera'), `<div class="ce-maschere">${MASCHERE.map(([k, n]) => `<button type="button" data-maschera="${k}" aria-pressed="${(e.maschera || (e.raggio ? 'arrotondato' : 'rettangolo')) === k}" title="${n}" aria-label="${tr('x.carte.maschera_di', { x: minus(n) })}"><svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">${formaMaschera({ x: 3, y: 3, w: 18, h: 18, maschera: k, raggio: 5 }, 'fill="currentColor"')}</svg></button>`).join('')}</div>`)
        + menu('angoli', BI.angoli, tr('d.angoli'), range('raggio', tr('d.angoli'), 0, 40, 1, e.raggio || 0))
        + menu('adatta', BI.adatta, tr('d.adatta'), `<div class="seg">${set('adatta', '', tr('d.riempi'))}${set('adatta', 'intera', tr('d.contieni'))}${set('adatta', 'allunga', tr('d.allunga'))}</div>`));
      const rg = e.regola || {};
      poco += gr(menu('regola', BI.regola, tr('d.regola'), [['luminosita', tr('d.luminosita'), 0, 200], ['contrasto', tr('d.contrasto'), 0, 200], ['saturazione', tr('d.saturazione'), 0, 200], ['sfocatura', tr('d.sfocatura'), 0, 20]].map(([k, n, a, b]) => `<label class="ce-campo"><span>${n} <span class="mono">${rg[k] ?? (k === 'sfocatura' ? 0 : 100)}</span></span><input type="range" min="${a}" max="${b}" step="1" value="${rg[k] ?? (k === 'sfocatura' ? 0 : 100)}" data-bar-reg="${k}"></label>`).join('') + `<button type="button" class="btn ghost small" data-bar-reg-via>${tr('d.ripristina')}</button>`));
    } else if (casella() != null) {   // M57.8b: la casella selezionata del tracciato
      const sp = e.speciali?.[casella()] || {}, q = caselleTracciato(e)[casella()];
      h += gr(`<span class="ce-bar-n">${tr('x.carte.casella_n', { n: q?.n ?? '' })}</span><input class="ce-bar-nome" data-cas-testo maxlength="20" value="${esc(sp.testo ?? '')}" placeholder="${q?.n ?? ''}" aria-label="${tr('d.testo_della_casella')}" title="${tr('d.testo_della_casella')}">`)
        + gr(menu('cas-colore', `<span class="ce-bar-a"><i class="pieno" style="background:${sp.colore || colore(e.colore, p)}"></i></span>`, tr('d.colore_della_casella'), `<div class="ce-cas-sws">${['#FFFFFF', '#E4E4E8', '#F6D98B', '#BFE3C8', '#C9D6F7', '#F2B8B5'].map((c) => `<button type="button" class="ce-cas-sw" style="background:${c}" data-cas-col="${c}" aria-label="${tr('d.colore')} ${c}"></button>`).join('')}</div><button type="button" data-cas-col="">${tr('d.nessuno')}</button>`))
        + gr(`<button type="button" data-cas-esci title="${tr('d.torna_al_tracciato_esc')}">${tr('d.tracciato_intero')}</button>`);
    } else if (['zona', 'tracciato', 'spazio'].includes(e.tipo)) {   // M57.8b (35 §4): il primo livello per tipo
      const piuMeno = (k, a, b, n) => `<button type="button" data-bar-piu="${k}|${a}|${b}|-1" aria-label="${tr('x.carte.meno_di', { x: n })}" title="${tr('d.meno')}">${BI.meno}</button><input class="ce-bar-mis" type="number" min="${a}" max="${b}" data-p="${k}" value="${e[k] ?? a}" aria-label="${n}" title="${n}"><button type="button" data-bar-piu="${k}|${a}|${b}|1" aria-label="${tr('x.carte.piu_di', { x: n })}" title="${tr('d.piu')}">${BI.piu || '+'}</button>`;
      const seg = (k, L, cur) => `<div class="seg">${L.map(([v, n]) => set(k, v, n, cur)).join('')}</div>`;
      const effetti = menu('effetti', BI.bordo, tr('d.effetti'), `${sw('data-col', e.colore, tr('d.fondo'))}${sw('data-bordo', e.bordo, tr('d.bordo'))}${e.tipo === 'zona' ? `<span class="nav-label">${tr('d.bordo')}</span>${seg('tratto', [['', tr('d.tratteggiato')], ['pieno', tr('d.pieno')]], '')}` : ''}${e.tipo === 'tracciato' ? `<span class="nav-label">${tr('d.numeri')}</span>${seg('numeri', [['', tr('d.tutti')], ['5', tr('x.carte.ogni_5')], ['10', tr('x.carte.ogni_10')]], '')}<div class="ce-bm-griglia">${tog('alterna', tr('d.fondo_alternato'), tr('d.fondo_alternato'))}</div>` : ''}${range('spessore', tr('d.spessore'), 0, 20, 1, e.spessore ?? 4)}`);
      if (e.tipo === 'zona') {
        h += gr(menu('per', BI.forma, tr('x.carte.per_x', { x: e.per === 'segnalini' ? tr('d.segnalini') : tr('d.carte') }), seg('per', [['', tr('d.carte')], ['segnalini', tr('d.segnalini')]], ''))
          + menu('disp', BI.spazi, `${{ fila: tr('d.in_fila'), ventaglio: tr('d.ventaglio'), griglia: tr('d.griglia') }[e.disposizione] || tr('d.pila')}`, seg('disposizione', [['', tr('d.pila')], ['fila', tr('d.in_fila')], ['ventaglio', tr('d.ventaglio')], ['griglia', tr('d.griglia')]], ''))
          + `<input class="ce-bar-nome" data-p="nome" maxlength="60" value="${esc(e.nome || '')}" aria-label="${tr('d.etichetta')}" title="${tr('d.etichetta')}">`);
        poco += gr(effetti + menu('zona-altro', BI.regola, tr('d.regole'), `${campoNum('max', tr('d.al_massimo_0_senza'), e.max || 0)}<span class="nav-label">${tr('d.chi_la_usa')}</span>${seg('di', [['', tr('d.di_tutti')], ['giocatore', tr('d.di_ogni_giocatore')]], '')}<span class="nav-label">${tr('d.ruolo')}</span>${seg('ruolo', [['', tr('d.libera')], ['mazzo', tr('d.mazzo')], ['scarti', tr('d.scarti')], ['comune', tr('d.comune')], ['giocatore', tr('d.del_giocatore')]], '')}<div class="ce-bm-griglia">${tog('coperte', tr('d.carte_coperte'), tr('d.carte_coperte'))}</div>`));
      } else if (e.tipo === 'tracciato') {
        h += gr(`<span class="ce-bar-n">${tr('d.caselle')}</span>${piuMeno('caselle', 2, 200, tr('d.caselle'))}`) + gr(`<span class="ce-bar-n">${tr('x.carte.da_min')}</span><input class="ce-bar-mis" type="number" data-p="da" value="${e.da ?? 0}" aria-label="${tr('x.carte.da_mai')}" title="${tr('d.numero_di_partenza')}">`)
          + gr(menu('forma-tr', BI.forma, { bordo: tr('d.lungo_il_bordo'), serpentina: tr('d.a_serpentina') }[e.forma] || tr('d.in_linea'), seg('forma', [['', tr('d.in_linea')], ['bordo', tr('d.lungo_il_bordo')], ['serpentina', tr('d.a_serpentina')]], '')));
        poco += gr(effetti + menu('tr-altro', BI.regola, tr('d.passo_e_senso'), `${campoNum('passo', tr('d.passo'), e.passo || 1)}<span class="nav-label">${tr('d.senso')}</span>${seg('senso', [['', tr('d.orario')], ['antiorario', tr('d.antiorario')]], '')}<div class="ce-bm-griglia">${tog('punteggio', tr('d.segue_il_punteggio'), tr('d.il_segnalino_del_giocatore_segue_i_punti'))}</div><p class="hint">${tr('d.clic_su_una_casella_per_sceglierla_poi_d')}</p>`));
      } else {
        const ic = lib.costi?.[e.risorsa];
        h += gr(menu('risorsa', ic ? `<img class="ce-bar-ic" src="/componenti/costi/${esc(ic.file)}" alt="">` : BI.immagini, ic ? ic.nome : tr('d.risorsa'), `<div class="ce-bm-icone">${Object.values(lib.costi || {}).slice(0, 120).map((v) => `<button type="button" data-bar-set="risorsa" data-v="${esc(v.id)}" aria-pressed="${e.risorsa === v.id}" title="${esc(v.nome)}"><img src="/componenti/costi/${esc(v.file)}" alt="${esc(v.nome)}"></button>`).join('')}</div>`))
          + gr(`<span class="ce-bar-n">${tr('d.posti')}</span>${piuMeno('posti', 1, 50, tr('d.posti'))}`) + gr(menu('disp', BI.spazi, { colonna: tr('d.colonna'), griglia: tr('d.griglia') }[e.disposizione] || tr('d.riga'), seg('disposizione', [['', tr('d.riga')], ['colonna', tr('d.colonna')], ['griglia', tr('d.griglia')]], '')));
        poco += gr(effetti + menu('sp-altro', BI.regola, tr('d.valore_massimo'), campoNum('max', tr('d.valore_massimo'), e.max || 0)));
      }
    } else {   // forme e il resto (riquadro, linea, freccia, simbolo, icone ripetute, statistiche, costi)
      const colora = !['costo', 'strato'].includes(e.tipo);
      h += gr((e.tipo === 'forma' ? menu('forma', BI.forma, tr('d.modifica_forma'), `<div class="seg">${set('forma', '', tr('d.rettangolo'), '')}${set('forma', 'ellisse', tr('d.ellisse'))}</div>`) : '')
        + (colora ? coloreMenu(tr('d.riempimento'), `<span class="ce-bar-a"><i class="pieno" style="background:${colore(e.colore, p)}"></i></span>`) : '')
        + (['riquadro', 'forma'].includes(e.tipo) ? menu('bordo', BI.bordo, tr('d.bordo'), `${sw('data-bordo', e.bordo, tr('d.bordo'))}${range('spessore', tr('d.spessore'), 0, 12, 1, e.spessore || 3)}`) : '')
        + (rett ? menu('angoli', BI.angoli, tr('d.angoli'), range('raggio', tr('d.angoli'), 0, 40, 1, e.raggio || 0)) : ''));
    }
    const altro = `<div class="ce-bm-sez"><span class="nav-label">${tr('d.alla_carta')}</span><div class="ce-bm-griglia">${[['sx', tr('d.sinistra')], ['cx', tr('d.centro')], ['dx', tr('d.destra')], ['su', tr('d.in_alto')], ['cy', tr('d.al_centro')], ['giu', tr('d.in_basso')]].map(([k, n]) => `<button type="button" data-bar-carta="${k}">${n}</button>`).join('')}</div></div>
      ${specchio}${trasp}<div class="ce-bm-sez"><span class="nav-label">${tr('d.ordine')}</span>${barraOrdine('az')}</div>
      <button type="button" class="ce-bm-tutte" data-bar-tutte>${tr('d.tutte_le_proprieta')}</button>`;
    if (livello > 1) { poco = h + poco; h = ''; }
    h = gr(collega) + h + (stretta ? '' : poco);
    h += gr(menu('altro', '⋯', im ? tr('ai.altro') : tr('guida.altre'), (stretta && poco ? `<div class="ce-bm-sez ce-bm-poco">${poco}</div>` : '') + altro));
    h += gr(`<button type="button" data-az="stile" class="ce-pennello" aria-pressed="${Boolean(pennello)}" aria-label="${tr('d.copia_stile')}" title="${tr('d.copia_stile_clic_per_una_volta_doppio_cl')}">${IC_PENNELLO}</button>${im ? '' : `<button type="button" data-az="blocca" aria-pressed="${Boolean(e.bloccato)}" title="${e.bloccato ? tr('d.sblocca') : tr('d.blocca')}" aria-label="${e.bloccato ? tr('d.sblocca') : tr('d.blocca')}">${e.bloccato ? IC_LUCCHETTO : IC_APERTO}</button>`}<button type="button" data-az="duplica" title="${tr('d.duplica')}" aria-label="${tr('d.duplica')}">${BI.duplica}</button><button type="button" data-az="elimina" class="rosso" title="${tr('d.elimina_canc')}" aria-label="${tr('d.elimina')}">${BI.elimina}</button>`);
    return h;
  };
  const barraContesto = (e, host) => {
    const bar = corpo.querySelector('[data-barra]');
    if (!e || taglio === e.id || (stretta() && flott)) { bar.hidden = true; barMenu = []; barSel = null; return; }   // con Proprietà flottante aperto, niente barra
    const chiave = `${e.id}|${[...piu].join(',')}|${casella() ?? ''}`, ae = document.activeElement;
    if (barSel !== chiave) barMenu = [];
    bar.hidden = false;   // prima di misurarla
    // mentre si trascina un cursore o si scrive un numero nella barra non la si rifà (perderebbe il cursore); cambiando elemento sì
    // M55.1: stesso elemento e stessa barra (si scrive solo il testo) → niente rifacimento né misure, costavano ~400 ms a tasto
    const uguale = barSel === chiave && barHtml.w === innerWidth && barraHTML(e, barHtml.liv) === barHtml.s;
    if (!uguale && !(barSel === chiave && bar.contains(ae) && ae.matches('input:not([type=checkbox]), select'))) {
      const largo = () => bar.offsetWidth <= bar.offsetParent.clientWidth - 24;   // 12 px per lato, anche da stretta
      // si parte dall'ultimo livello che entrava per questo tipo a questa larghezza: ogni tentativo scartato era un layout forzato
      let liv = barLiv[`${e.tipo}${casella() != null ? ':casella' : ''}|${innerWidth}`] ?? (innerWidth < 1100 ? 1 : 0);
      bar.innerHTML = barraHTML(e, liv);
      if (!largo()) bar.innerHTML = barraHTML(e, liv = 1);
      if (!largo()) bar.innerHTML = barraHTML(e, liv = 2);
      barHtml = { liv, s: barraHTML(e, liv), w: innerWidth }; barLiv[`${e.tipo}${casella() != null ? ':casella' : ''}|${innerWidth}`] = liv;
      collegaDestra(bar);
      bar.querySelectorAll('details[data-bm]').forEach((dt) => dt.addEventListener('toggle', () => {
        if (dt.open) bar.querySelectorAll('details[data-bm][open]').forEach((x) => { if (x !== dt && !x.contains(dt) && !dt.contains(x)) x.open = false; });   // ⋯ e il suo menu interno restano aperti insieme
        barMenu = [...bar.querySelectorAll('details[data-bm][open]')].map((x) => x.dataset.bm);
      }));
    }
    barSel = chiave;
    // centrata sopra la tela a 12 px dal bordo; se coprirebbe l'elemento, scende sotto l'elemento
    const box = bar.offsetParent, r = svgEl_.getBoundingClientRect(), hr = box.getBoundingClientRect(), s = r.width / Wc(), bw = bar.offsetWidth;   // centrata sull'area grigia (la colonna centrale), non sul solo riquadro della carta
    const bx = Math.max(12, (box.clientWidth - bw) / 2), eT = r.top - hr.top + e.y * s, eB = eT + e.h * s, eL = r.left - hr.left + e.x * s, eR = eL + e.w * s;
    const zb = corpo.querySelector('.ce-zoom')?.getBoundingClientRect(), grande = e.h > Hc() * 0.6;
    const copre = eT < 12 + 44 + 4 && eB > 12 && eR > bx && eL < bx + bw && !grande && (!zb || hr.top + eB + 8 + 44 <= zb.top - 8);
    bar.classList.toggle('sotto', copre);   // sotto l'elemento i menu si aprono verso l'alto
    bar.style.left = `${box.scrollLeft + bx}px`;   // l'area grigia scorre: la barra resta in vista
    bar.style.top = `${box.scrollTop + (copre ? Math.min(box.clientHeight - 48, eB + 8) : 12)}px`;
  };
  /* M54.8: un simbolo coi campi della carta (fazione-{fazione}) che il modello non ha precaricato si cerca la prima volta che serve;
   * se il file non c'è, Proprietà lo dice invece di lasciare il box vuoto */
  const simboliProvati = new Map();   // nome → null (in corso) | true | false (non c'è)
  const daCampi = (e) => e?.tipo === 'strato' && /\{\w+\}/.test(e.src || '') && [...e.src.matchAll(/\{(\w+)\}/g)].every(([, k]) => !campoVuoto(d()[k]));
  const simboloMancante = (e) => daCampi(e) && simboliProvati.get(nomeStrato(e.src, d())) === false;
  const cercaSimboli = () => {
    for (const e of ver().elementi) {
      const n = daCampi(e) && nomeStrato(e.src, d());
      if (!n || lib.strati?.[n] || simboliProvati.has(n)) continue;
      if (lib.esistenti && !lib.esistenti.has(n)) { simboliProvati.set(n, false); continue; }   // M55.1: nessuna richiesta (né 404) per un file che non c'è
      simboliProvati.set(n, null);
      fetch(`/componenti/modelli/${n}.svg`).then((x) => (x.ok ? x.text() : null)).catch(() => null).then((t) => {
        const ok = Boolean(t?.includes('<svg'));
        simboliProvati.set(n, ok);
        if (ok) (lib.strati ||= {})[n] = t;
        if (!ver().elementi.some((e) => daCampi(e) && nomeStrato(e.src, d()) === n)) return;   // il valore è già cambiato (si sta scrivendo)
        disegnaTela();
        if (simboloMancante(el(sel)) && !corpo.querySelector('[data-dx]')?.contains(document.activeElement)) destraPaint();
      });
    }
  };
  const disegnaTela = () => {
    sporco = Date.now();   // M57.2: il salvataggio automatico guarda 800 ms dopo l'ultimo ridisegno
    cercaSimboli();
    if (zoomFit) { zoom = zoomAdatto(); const v = corpo.querySelector('[data-zoom-v]'); if (v) v.textContent = `${zoom}%`; }
    const e = sel && el(sel);
    let extra = '';
    if (e) {
      const pts = [['nw', e.x, e.y], ['n', e.x + e.w / 2, e.y], ['ne', e.x + e.w, e.y], ['e', e.x + e.w, e.y + e.h / 2], ['se', e.x + e.w, e.y + e.h], ['s', e.x + e.w / 2, e.y + e.h], ['sw', e.x, e.y + e.h], ['w', e.x, e.y + e.h / 2]];
      const k = 100 / zoom * 1.6;
      const q = taglio === e.id && d().illustrazione && d().ritaglio?.a ? copri(e, d().ritaglio) : null;
      if (q) {   // M47.5: fuori dal riquadro l'immagine resta visibile al 30%; maniglie agli angoli per ingrandire
        const k = 100 / zoom * 1.6;
        extra = `<image href="${esc(d().illustrazione)}" x="${q.x}" y="${q.y}" width="${q.w}" height="${q.h}" preserveAspectRatio="none" opacity="0.3" pointer-events="none"/><rect x="${q.x}" y="${q.y}" width="${q.w}" height="${q.h}" fill="none" class="ce-cornice" stroke-width="${k * 1.2}"/>${[['nw', q.x, q.y], ['ne', q.x + q.w, q.y], ['se', q.x + q.w, q.y + q.h], ['sw', q.x, q.y + q.h]].map(([m, x, y]) => `<rect x="${x - 6 * k}" y="${y - 6 * k}" width="${12 * k}" height="${12 * k}" class="ce-maniglia" data-taglio="${m}" stroke-width="${k * 1.2}" style="cursor:${m}-resize"/>`).join('')}<g data-guide></g>`;
      } else
      extra = `<g class="ce-sel"${e.rot ? ` transform="rotate(${e.rot} ${e.x + e.w / 2} ${e.y + e.h / 2})"` : ''}><rect x="${e.x}" y="${e.y}" width="${e.w}" height="${e.h}" class="ce-cornice" stroke-width="${k * 1.2}"/>${e.bloccato ? '' : pts.map(([m, x, y]) => `<rect x="${x - 5 * k}" y="${y - 5 * k}" width="${10 * k}" height="${10 * k}" class="ce-maniglia" data-man="${m}" stroke-width="${k * 1.2}" style="cursor:${m}-resize"/>`).join('')}${e.bloccato ? '' : manigliaFreccia(e, k)}</g><g data-guide></g>`;
    } else extra = '<g data-guide></g>';
    if (modo === 'design')   // M53.1/M56.1 (Design): tratteggio cobalto 1 px su ogni elemento collegato; le etichette stanno fuori dalla carta (etichetteCampi)
      extra = ver().elementi.filter((x) => x.campo && !x.nascosto).map((x) => `<g pointer-events="none" class="ce-collegato${x.soloSePieno && campoVuoto(d()[x.campo]) ? ' grigio' : ''}" data-k="${esc(x.campo)}"><rect x="${x.x}" y="${x.y}" width="${x.w}" height="${x.h}" fill="none" vector-effect="non-scaling-stroke"/></g>`).join('') + extra;
    extra += [...piu].map(el).filter(Boolean).map((x) => `<rect x="${x.x}" y="${x.y}" width="${x.w}" height="${x.h}" class="ce-cornice" stroke-width="${160 / zoom * 1.2}"/>`).join('');
    if (casella() != null) { const q = caselleTracciato(e)[casella()]; if (q) extra += `<rect x="${q.x}" y="${q.y}" width="${q.w}" height="${q.h}" fill="none" stroke="#0A7B63" stroke-width="${320 / zoom}" pointer-events="none"/>`; }
    if (griglia && modo === 'design') { const P = passoG(), sw = (v) => `${(v % 100 ? 60 : 110) / zoom}`;   // la linea dei 10 mm resta più forte
      extra = `<g class="ce-griglia" pointer-events="none">${Array.from({ length: Math.floor(Wc() / P) + 1 }, (_, i) => `<line x1="${i * P}" y1="0" x2="${i * P}" y2="${Hc()}" stroke-width="${sw(i * P)}"/>`).join('')}${Array.from({ length: Math.floor(Hc() / P) + 1 }, (_, i) => `<line x1="0" y1="${i * P}" x2="${Wc()}" y2="${i * P}" stroke-width="${sw(i * P)}"/>`).join('')}</g>` + extra; }
    const host = corpo.querySelector('[data-tela]');
    host.classList.toggle('ce-pennello-on', Boolean(pennello));
    host.innerHTML = svgCarta(ver().elementi, d(), pal(), { ...lib, design: modo === 'design', nascondiVuoti: modo === 'anteprima' }, { extra, classe: 'ce-svg', formato: ver().formato, angoli: true });
    svgEl_ = host.querySelector('svg');
    svgEl_.style.width = `${Wc() * KZ() * zoom / 100}px`;
    svgEl_.style.filter = vistaD === 'normale' ? '' : `url(#dalt-${vistaD})`;   // M71: solo la tela
    const centro = host.closest('.ce-centro') || host;   // l'etichetta sta in basso a sinistra della colonna, come nella mappa, non sulla carta
    centro.querySelector(':scope > .dv-etichetta')?.remove();
    if (vistaD !== 'normale') centro.insertAdjacentHTML('beforeend', `<span class="dv-etichetta dv-etichetta-basso mono">${tr('dv.simulazione', { v: tr(`dv.breve.${vistaD}`).toLowerCase() })}</span>`);
    { const c = controllo(); vistaPaint(c.coppie.length + c.testi.length); }
    barraContesto(e, host); miniBarra(e);
    // M53.2 (Design): la striscia dice cosa si modifica; il navigatore dell'Anteprima scorre le carte di questo design
    const str = corpo.querySelector('[data-striscia]'), nav = corpo.querySelector('[data-nav]'), su = deck() && faccia !== 'retro';
    if (str) {
      str.hidden = !su && !retroMazzo();
      if (retroMazzo()) { const v = dorsoInModifica(), n = quante(mazzo.design.dorsi).get(v.id) || 0; str.innerHTML = `<b>${tr('d.retro')}</b> · <span>${esc(fraseRegola(v.regola, mazzo.campi, n))}</span>`; }
      if (su) { const v = designInModifica(), n = quante(mazzo.design.fronti).get(v.id) || 0; str.innerHTML = `<b>${tr('d.fronte')}</b> · <span>${esc(fraseRegola(v.regola, mazzo.campi, n))}</span>`; }
    }
    if (nav) {
      // M57.5 (30 §3): in Anteprima si scorrono le carte di questo fronte, o tutte se il mazzo non ha fronti con le regole
      const ids = su ? datiCarte().filter((c) => designPer(mazzo.design.fronti, c.dati)?.id === designInModifica().id).map((c) => c.id) : faccia === 'retro' ? [] : idsRighe();
      const i = ids.indexOf(prog.id || '__questa');
      nav.hidden = modo !== 'anteprima' || !ids.length;
      corpo.classList.toggle('in-anteprima', modo === 'anteprima');
      nav.innerHTML = `<span class="ce-nav-chip">${tr('d.anteprima')}</span><button type="button" class="ce-nav-va" data-nav-va="-1" aria-label="${tr('d.carta_precedente')}"${i <= 0 ? ' disabled' : ''}>‹</button><span class="ce-nav-quale"><span class="mono">${tr('x.carte.carta_i_di', { i: i >= 0 ? i + 1 : '–', n: ids.length })}</span> ${esc(d().nome || '')}</span><button type="button" class="ce-nav-va" data-nav-va="1" aria-label="${tr('d.carta_successiva')}"${i >= ids.length - 1 ? ' disabled' : ''}>›</button><button type="button" class="btn ghost small" data-nav-esci title="${tr('d.esci_dall_anteprima_esc')}">${tr('d.esci')}</button>`;
      nav.dataset.ids = JSON.stringify(ids);
    }
    etichetteCampi();
    salvaDesign();
  };
  /* M56.1 (richiesta 29): un'etichetta per campo, in due colonne da 128 px a 16 px dalla carta, con una linea fino al rettangolo
   * che unisce gli elementi del campo. È un livello HTML sopra la tela: svgCarta, stampa ed esportazione non cambiano.
   * Modo compatto (colonne piene o meno di 144 px per lato): solo il campo sotto il mouse o selezionato, più il chip «Campi (n)». */
  let campoSu = null, campiMenu = false;
  const campiDi = () => {
    const m = new Map();
    for (const e of ver().elementi) if (e.campo && !e.nascosto) { const r = m.get(e.campo); m.set(e.campo, r ? { ...r, ids: [...r.ids, e.id], x0: Math.min(r.x0, e.x), y0: Math.min(r.y0, e.y), x1: Math.max(r.x1, e.x + e.w), y1: Math.max(r.y1, e.y + e.h) } : { k: e.campo, ids: [e.id], x0: e.x, y0: e.y, x1: e.x + e.w, y1: e.y + e.h }); }
    return [...m.values()];
  };
  const evidenziaCampo = () => svgEl_?.querySelectorAll('.ce-collegato').forEach((g) => { g.classList.toggle('su', g.dataset.k === campoSu); g.classList.toggle('spento', Boolean(campoSu) && g.dataset.k !== campoSu); });
  const scegliCampo = (k, tutti) => { const f = campiDi().find((x) => x.k === k); if (!f) return; sel = f.ids[0]; piu = new Set(tutti ? f.ids.slice(1) : []); campiMenu = false; tutto(); };
  const etichetteCampi = () => {
    const box = corpo.querySelector('.ce-centro'), lv = corpo.querySelector('[data-campi]');
    if (!lv) return;
    if (modo !== 'design' || !svgEl_ || azione || taglio) { lv.hidden = true; return; }
    lv.hidden = true;   // le misure senza lo strato: le sue linee allargherebbero l'area di scorrimento
    const r = svgEl_.getBoundingClientRect(), hr = box.getBoundingClientRect(), s = r.width / Wc(), SW = box.scrollWidth, SH = box.scrollHeight;
    lv.hidden = false;
    const ox = r.left - hr.left + box.scrollLeft, oy = r.top - hr.top + box.scrollTop, cw = r.width, ch = r.height;
    // i pannelli a cassetto (sotto i 1100 px) coprono la tela: lo spazio vero ai lati finisce dove cominciano
    const sx = corpo.querySelector('.ce-sx')?.getBoundingClientRect(), dx = corpo.querySelector('.ce-dx')?.getBoundingClientRect();
    const visL = Math.max(hr.left, sx?.width && sx.right > hr.left ? sx.right : hr.left), visR = Math.min(hr.right, dx?.width && dx.left < hr.right ? dx.left : hr.right);
    const spL = Math.min(ox, r.left - visL), spR = Math.min(SW - ox - cw, visR - r.right), COL = 128, GAP = 16, PASSO = 24, H = 20;
    const campi = campiDi().map((f) => ({ ...f, n: ((n) => n.charAt(0).toUpperCase() + n.slice(1))(nomeCampo(f.k, mazzo.campi)),   // a video con la maiuscola (la chiave resta)
       rx: ox + f.x0 * s, ry: oy + f.y0 * s, rw: (f.x1 - f.x0) * s, rh: (f.y1 - f.y0) * s }));
    const top = oy, fondo = Math.min(oy + ch + 24, SH - 8), cap = Math.max(1, Math.floor((fondo - top) / PASSO));
    const selK = el(sel)?.campo || null, attivo = campoSu || selK;
    const compatto = spL < COL + GAP || spR < COL + GAP || campi.length > 2 * cap;
    let lati;
    if (!compatto) {
      lati = { sx: [], dx: [] };
      for (const f of campi) lati[f.rx + f.rw / 2 < ox + cw / 2 ? 'sx' : 'dx'].push(f);
      for (const [da, a] of [['sx', 'dx'], ['dx', 'sx']]) while (lati[da].length > cap && lati[a].length < cap) { lati[da].sort((p, q) => Math.abs(q.rx + q.rw / 2 - ox - cw / 2) - Math.abs(p.rx + p.rw / 2 - ox - cw / 2)); lati[a].push(lati[da].pop()); }
    } else {
      const f = campi.find((x) => x.k === attivo);
      lati = { sx: [], dx: [], sotto: [] };
      if (f) lati[Math.max(spL, spR) >= 48 ? (spL > spR ? 'sx' : 'dx') : 'sotto'].push(f);
    }
    const pos = [];
    for (const lato of ['sx', 'dx']) {
      const l = lati[lato].sort((p, q) => (p.ry + p.rh / 2) - (q.ry + q.rh / 2)), w = Math.min(COL, (lato === 'sx' ? spL : spR) - GAP - 4);
      const y = l.map((f) => Math.min(fondo - H, Math.max(top, f.ry + f.rh / 2 - H / 2)));
      for (let i = 1; i < y.length; i++) y[i] = Math.max(y[i], y[i - 1] + PASSO);   // si tocca: quella sotto scende
      for (let i = y.length - 1; i >= 0; i--) y[i] = Math.min(y[i], (i === y.length - 1 ? fondo - H : y[i + 1] - PASSO));   // la pila in fondo risale
      l.forEach((f, i) => pos.push({ f, lato, y: Math.max(top, y[i]), x: lato === 'sx' ? ox - GAP : ox + cw + GAP, w, ax: lato === 'sx' ? ox - GAP : ox + cw + GAP, ay: Math.max(top, y[i]) + H / 2 }));
    }
    for (const f of lati.sotto || []) pos.push({ f, lato: 'sotto', y: oy + ch + 8, x: ox + cw / 2, w: COL, ax: ox + cw / 2, ay: oy + ch + 8 });
    const linea = (p) => { const f = p.f, px = Math.min(Math.max(p.ax, f.rx), f.rx + f.rw), py = Math.min(Math.max(p.ay, f.ry), f.ry + f.rh); return `<g data-k="${esc(f.k)}" class="${f.k === campoSu ? 'su' : campoSu ? 'spento' : ''}"><line x1="${p.ax}" y1="${p.ay}" x2="${px}" y2="${py}"/><circle cx="${px}" cy="${py}" r="2"/></g>`; };
    lv.innerHTML = `<svg class="ce-campi-linee" width="${SW}" height="${SH}" aria-hidden="true">${pos.map(linea).join('')}</svg>`
      + pos.map((p) => `<button type="button" class="ce-campo-et ${p.lato}${p.f.k === selK ? ' piena' : ''}${p.f.k === campoSu ? ' su' : campoSu ? ' spento' : ''}" data-campo-et="${esc(p.f.k)}" style="left:${p.x}px;top:${p.y}px;max-width:${p.w}px" title="${tr('x.carte.clic_campo', { x: esc(p.f.n) })}"><span>${esc(p.f.n)}</span></button>`).join('')
      + (compatto && campi.length ? `<div class="ce-campi-chip" style="left:${box.scrollLeft + 12}px;top:${box.scrollTop + 80}px"><button type="button" class="ce-chip" data-campi-menu aria-expanded="${campiMenu}">${tr('x.carte.campi_n', { n: campi.length })}</button>${campiMenu ? `<div class="ce-campi-lista" role="menu">${campi.map((f) => `<button type="button" role="menuitem" data-campo-et="${esc(f.k)}"${f.k === selK ? ' aria-current="true"' : ''}>${esc(f.n)}</button>`).join('')}</div>` : ''}</div>` : '');
    lv.querySelectorAll('[data-campo-et]').forEach((b) => {
      b.addEventListener('pointerenter', () => { if (campoSu !== b.dataset.campoEt) { campoSu = b.dataset.campoEt; evidenziaCampo(); if (!b.closest('.ce-campi-lista')) aggiornaEt(); else etichetteSenzaMenu(); } });
      b.addEventListener('pointerleave', () => { campoSu = null; evidenziaCampo(); etichetteSenzaMenu(); });
      b.addEventListener('click', (ev) => scegliCampo(b.dataset.campoEt, ev.shiftKey));
    });
    lv.querySelector('[data-campi-menu]')?.addEventListener('click', () => { campiMenu = !campiMenu; etichetteCampi(); });
    evidenziaCampo();
  };
  // al passaggio del mouse si ridisegna solo lo strato delle etichette (le classi dei pulsanti), non la tela
  const aggiornaEt = () => corpo.querySelectorAll('[data-campi] [data-k], [data-campi] .ce-campo-et').forEach((x) => { const k = x.dataset.k || x.dataset.campoEt; x.classList.toggle('su', k === campoSu); x.classList.toggle('spento', Boolean(campoSu) && k !== campoSu); });
  const etichetteSenzaMenu = () => { const lv = corpo.querySelector('[data-campi]'); if (lv?.querySelector('.ce-campi-chip') || !lv?.querySelector('.ce-campo-et')) etichetteCampi(); else aggiornaEt(); };
  let ultimoDesign = JSON.stringify(mazzo.design ?? null);
  const salvaDesign = () => { const j = JSON.stringify(mazzo.design ?? null); if (j !== ultimoDesign) { ultimoDesign = j; salvaMazzo(); } };   // i design sono del mazzo: si salvano da soli
  const guide = (linee, dist = []) => {
    const gg = svgEl_?.querySelector('[data-guide]'); if (!gg) return;
    const k = 1 / (KZ() * zoom / 100), fs = 11 * k;   // in px dello schermo
    gg.innerHTML = linee.map(([x1, y1, x2, y2]) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="ce-guida" stroke-width="${160 / zoom}"/>`).join('')
      + dist.map((d) => { const t = `${String(d.mm).replace('.', ',')} mm`, w = (t.length * 0.62 + 0.8) * fs, mx = (d.x1 + d.x2) / 2, my = (d.y1 + d.y2) / 2;
        return `<line x1="${d.x1}" y1="${d.y1}" x2="${d.x2}" y2="${d.y2}" class="ce-misura" stroke-width="${k}"/><rect x="${mx - w / 2}" y="${my - fs * 0.8}" width="${w}" height="${fs * 1.6}" rx="${3 * k}" class="ce-misura-et"/><text x="${mx}" y="${my}" font-size="${fs}" text-anchor="middle" dominant-baseline="central" class="ce-misura-t">${t}</text>`; }).join('');
  };
  const aPunto = (ev) => { const p = svgEl_.createSVGPoint(); p.x = ev.clientX; p.y = ev.clientY; return p.matrixTransform(svgEl_.getScreenCTM().inverse()); };
  /** Aggancio magnetico ai bordi e al centro della carta e degli altri elementi, come M41: restituisce lo spostamento e le guide. */
  const magnete = (e, alt = false) => {
    if (alt) return { dx: 0, dy: 0, linee: [] };
    const altri = ver().elementi.filter((x) => x.id !== e.id && x.w < Wc() && x.h < Hc());
    const vx = [0, Wc() / 2, Wc(), ...altri.flatMap((a) => [a.x, a.x + a.w / 2, a.x + a.w])], vy = [0, Hc() / 2, Hc(), ...altri.flatMap((a) => [a.y, a.y + a.h / 2, a.y + a.h])];
    if (griglia) { const P = passoG(); for (let x = 0; x <= Wc(); x += P) vx.push(x); for (let y = 0; y <= Hc(); y += P) vy.push(y); }
    const soglia = oggetto() ? 8 / (KZ() * zoom / 100) : MAGNETE;
    let dx = 0, dy = 0, gx = null, gy = null, best = soglia, besty = soglia;
    for (const p of [e.x, e.x + e.w / 2, e.x + e.w]) for (const v of vx) if (Math.abs(v - p) < best) { best = Math.abs(v - p); dx = v - p; gx = v; }
    for (const p of [e.y, e.y + e.h / 2, e.y + e.h]) for (const v of vy) if (Math.abs(v - p) < besty) { besty = Math.abs(v - p); dy = v - p; gy = v; }
    return { dx, dy, linee: [...(gx !== null ? [[gx, -40, gx, Hc() + 40]] : []), ...(gy !== null ? [[-40, gy, Wc() + 40, gy]] : [])] };
  };
  /* M58.7 (e richiesta 30 §3): doppio clic su un testo, una statistica o il numero del costo → si scrive lì, sulla carta.
   * Il campo nel pannello destro resta e segue quello che si scrive (e viceversa, come prima). Esc o un clic fuori chiudono. */
  let scrivendo = null;
  const valoreScritto = (e, t) => {
    if (e.tipo === 'stat') return t.trim() === '' ? { on: false, v: d()[e.campo]?.v ?? 0 } : { on: true, v: Number(t.replace(',', '.')) || 0 };
    const c = mazzo.campi.find((x) => x.k === e.campo);
    if (c?.tipo === 'numero' || (!c && typeof DATI0[e.campo] === 'number')) return t.trim() === '' ? '' : Number.isFinite(Number(t.replace(',', '.'))) ? Number(t.replace(',', '.')) : t;
    return t;
  };
  const scriviValore = (e, t) => {
    if (e.tipo === 'costo') d().numero = t.trim() === '' ? '' : Number(t) || 0;
    else if (e.campo) d()[e.campo] = valoreScritto(e, t);
    else e.testo = t;
    const k = e.tipo === 'costo' ? 'numero' : e.campo;
    const f = corpo.querySelector(k ? `[data-dx] [data-d="${CSS.escape(k)}"]` : '[data-dx] textarea[data-p="testo"]');
    if (f && document.activeElement !== f) f.value = t;
    sporco = Date.now(); testa();
  };
  // il testo come scritto, non come si vede: innerText applica text-transform (un nome in maiuscolo si salverebbe in maiuscolo)
  const testoDiv = (div) => [...div.childNodes].map((n) => (n.nodeName === 'BR' ? '\n' : n.textContent)).join('');
  const chiudiScrittura = () => { if (!scrivendo) return; const s = scrivendo; scrivendo = null; s.fine(); chiudiPopover(); if (page.isConnected) tutto(); };
  /** Ctrl+B/I/U nel testo scritto sulla carta: **grassetto**, *corsivo*, __sottolineato__ attorno alla selezione (M48.1). */
  const marca = (div, m) => {
    const s = getSelection(); if (!s.rangeCount) return;
    const r = s.getRangeAt(0), pre = document.createRange(); pre.selectNodeContents(div); pre.setEnd(r.startContainer, r.startOffset);
    const a = pre.toString().length, b = a + r.toString().length, t = testoDiv(div);
    div.textContent = t.slice(0, a) + m + t.slice(a, b) + m + t.slice(b);
    const n = div.firstChild, q = document.createRange(); q.setStart(n, a + m.length); q.setEnd(n, b + m.length); s.removeAllRanges(); s.addRange(q);
    div.dispatchEvent(new Event('input'));
  };
  /** Dopo «{» in un testo libero: le colonne del mazzo, la scelta scrive {Nome}. */
  const menuColonne = (div) => {
    const cols = campiTutti();
    const p = menuPop(div, `<div class="fg-menu" role="menu"><span class="fg-menu-tit">${tr('d.colonna')}</span>${cols.map((c) => `<button type="button" role="menuitem" data-col-k="${esc(c.k)}">${esc(c.nome)}</button>`).join('')}</div>`, 220);
    p.addEventListener('pointerdown', (ev) => ev.preventDefault());   // il testo resta in scrittura
    p.addEventListener('click', (ev) => {
      const k = ev.target.closest('[data-col-k]')?.dataset.colK; if (!k) return;
      const s = getSelection(); s.getRangeAt(0).insertNode(document.createTextNode(`${nomeCampo(k, mazzo.campi)}}`)); s.collapseToEnd();
      chiudiPopover(); div.dispatchEvent(new Event('input')); div.focus();
    });
  };
  const scriviSullaCarta = (e, { tutte = false } = {}) => {
    chiudiScrittura();
    const g_ = svgEl_?.querySelector(`[data-el="${CSS.escape(e.id)}"]`);
    if (!g_ || modo !== 'design') return false;
    prima();
    if (e.tipo === 'testo') {
      const div = g_.querySelector('foreignObject > div');
      if (!div) return false;
      // M58.7: testo misto («Costo: {costo}»): si scrivono solo le celle di questa carta; la parte fissa da ⋯ › «Modifica il testo di tutte le carte»
      const parti = e.campo || tutte ? [] : partiTesto(e.testo, mazzo.campi, d());
      if (parti.some((p) => p.k)) {
        div.textContent = ''; div.classList.add('ce-scrivo');
        const riga = div.appendChild(document.createElement('span'));   // un solo figlio: il div può essere flex, i pezzi restano sulla stessa riga
        for (const p of parti) {
          if (!p.k) { riga.append(p.t); continue; }
          const sp = Object.assign(document.createElement('span'), { className: 'ce-scrivo-var', textContent: valoreTesto(d()[p.k]), spellcheck: false });
          sp.dataset.k = p.k; sp.contentEditable = 'plaintext-only'; riga.append(sp);
        }
        const celle = [...div.querySelectorAll('[data-k]')];
        const vai = (sp) => { sp.focus(); const r = document.createRange(); r.selectNodeContents(sp); getSelection().removeAllRanges(); getSelection().addRange(r); };
        for (const sp of celle) {
          const k = sp.dataset.k, stat = d()[k] && typeof d()[k] === 'object' && 'v' in d()[k];
          sp.addEventListener('input', () => scriviValore({ campo: k, tipo: stat ? 'stat' : 'testo' }, sp.textContent));
          sp.addEventListener('keydown', (ev) => {
            ev.stopPropagation();
            if (ev.key === 'Escape' || ev.key === 'Enter') { ev.preventDefault(); chiudiScrittura(); }
            else if (ev.key === 'Tab' && celle.length > 1) { ev.preventDefault(); vai(celle[(celle.indexOf(sp) + (ev.shiftKey ? -1 : 1) + celle.length) % celle.length]); }
          });
          sp.addEventListener('blur', () => setTimeout(() => { if (scrivendo?.el === div && !div.contains(document.activeElement)) chiudiScrittura(); }, 0));
        }
        scrivendo = { el: div, fine: () => {} }; vai(celle[0]);
        return true;
      }
      const v = e.campo ? d()[e.campo] : e.testo;
      div.textContent = e.campo ? valoreTesto(v) : String(v ?? '');
      div.contentEditable = 'plaintext-only'; div.spellcheck = false; div.classList.add('ce-scrivo');
      div.addEventListener('input', (ev) => { scriviValore(e, testoDiv(div).replace(/\n$/, '')); if (!e.campo && ev.data === '{') menuColonne(div); });
      div.addEventListener('keydown', (ev) => {
        ev.stopPropagation();   // Canc, frecce e Ctrl+Z restano al testo
        if (ev.key === 'Escape') { ev.preventDefault(); chiudiScrittura(); return; }
        const m = (ev.ctrlKey || ev.metaKey) && { b: '**', i: '*', u: '__' }[ev.key.toLowerCase()];
        if (m) { ev.preventDefault(); marca(div, m); }
      });
      div.addEventListener('blur', () => setTimeout(() => { if (scrivendo?.el === div && document.activeElement !== div) chiudiScrittura(); }, 0));
      scrivendo = { el: div, fine: () => {} };
      div.focus(); const r = document.createRange(); r.selectNodeContents(div); getSelection().removeAllRanges(); getSelection().addRange(r);
      if (!e.campo && deck() && faccia !== 'retro') pillolaUguale(g_);
      return true;
    }
    // statistica o numero del costo: un campo numerico sopra l'elemento, grande quanto lui
    const b = g_.getBoundingClientRect(), i = document.createElement('input');
    i.type = 'text'; i.inputMode = 'numeric'; i.className = 'ce-scrivo-num'; i.setAttribute('aria-label', e.tipo === 'costo' ? tr('d.costo') : nomeCampo(e.campo, mazzo.campi));
    const lato = Math.min(b.width, b.height);
    Object.assign(i.style, { left: `${b.left + (e.tipo === 'costo' ? (e.allinea === 'right' ? b.width - lato : e.allinea === 'center' ? (b.width - lato) / 2 : 0) : (b.width - lato) / 2)}px`, top: `${b.top + (b.height - lato) / 2}px`, width: `${lato}px`, height: `${lato}px`, fontSize: `${Math.round(lato * 0.45)}px` });
    i.value = e.tipo === 'costo' ? String(d().numero || '') : String(d()[e.campo]?.on ? d()[e.campo].v : '');
    i.addEventListener('input', () => scriviValore(e, i.value));
    i.addEventListener('keydown', (ev) => { ev.stopPropagation(); if (ev.key === 'Escape' || ev.key === 'Enter') { ev.preventDefault(); chiudiScrittura(); } });
    i.addEventListener('blur', () => setTimeout(() => { if (scrivendo?.el === i) chiudiScrittura(); }, 0));
    document.body.append(i);
    scrivendo = { el: i, fine: () => i.remove() };
    i.focus(); i.select();
    return true;
  };
  let azione = null;
  const suTela = (host) => {
    host.addEventListener('pointerdown', (ev) => {
      if (!svgEl_ || ev.target.closest('.ce-scrivo')) return;   // dentro il testo che si sta scrivendo: cursore e selezione del testo
      if (scrivendo) chiudiScrittura();
      const p = aPunto(ev);
      if (taglio) {   // M47.5: in ritaglio si trascina l'immagine o un angolo; un clic fuori esce
        const e = el(taglio), q = e && d().ritaglio?.a ? copri(e, d().ritaglio) : null, m = ev.target.closest('[data-taglio]');
        if (q && (m || (p.x >= q.x && p.x <= q.x + q.w && p.y >= q.y && p.y <= q.y + q.h))) {
          prima(); azione = { tipo: m ? 'scala' : 'inquadra', e, o: { ...d().ritaglio }, p }; host.setPointerCapture(ev.pointerId); return;
        }
        taglio = null; tutto(); return;
      }
      const mf = ev.target.closest('[data-freccia-man]');
      if (mf && sel) { prima(); azione = { tipo: 'freccia', e: el(sel), o: {}, p }; host.setPointerCapture(ev.pointerId); return; }
      const man = ev.target.closest('[data-man]');
      if (man && sel) { prima(); const e = el(sel); azione = { tipo: 'misura', m: man.dataset.man, e, o: { ...e }, p }; host.setPointerCapture(ev.pointerId); return; }
      const g_ = ev.target.closest('[data-el]');
      // tra gli elementi sotto il puntatore si prende il più in alto non bloccato; se sono tutti bloccati, il più in alto
      const sotto = ver().elementi.filter((e) => p.x >= e.x && p.x <= e.x + e.w && p.y >= e.y && p.y <= e.y + e.h);
      const scelto = g_ ? (sotto.filter((e) => !e.bloccato).pop() || el(g_.dataset.el)) : null;
      if (pennello && scelto && scelto.id !== pennello.da) { prima(); applicaStile(scelto, pennello); if (!pennello.fisso) pennello = null; tutto(); return; }
      if (!scelto) { sel = null; piu = new Set(); tutto(); return; }
      if ((ev.shiftKey || ev.ctrlKey || ev.metaKey) && sel && sel !== scelto.id) { if (piu.has(scelto.id)) piu.delete(scelto.id); else piu.add(scelto.id); tutto(); return; }   // M54.6: selezione multipla anche sulla tela
      if (scelto.tipo === 'tracciato' && sel === scelto.id && !piu.size) {   // secondo clic sul tracciato: la casella
        const i = caselleTracciato(scelto).findIndex((c) => p.x >= c.x && p.x <= c.x + c.w && p.y >= c.y && p.y <= c.y + c.h);
        if (i >= 0 && i !== casella()) { cas = { id: scelto.id, i }; tutto(); }
      } else cas = null;
      if (sel !== scelto.id || piu.size) { sel = scelto.id; piu = new Set(); tutto(); }
      if (scelto.bloccato) return;
      prima();
      azione = { tipo: 'sposta', e: scelto, o: { ...scelto }, p };
      host.setPointerCapture(ev.pointerId);
    });
    host.addEventListener('pointermove', (ev) => {
      if (!azione) {   // M56.1: il campo collegato sotto il mouse si evidenzia (etichetta, linea, tratteggio)
        if (modo !== 'design' || !svgEl_) return;
        const p = aPunto(ev), k = ver().elementi.filter((e) => e.campo && !e.nascosto && p.x >= e.x && p.x <= e.x + e.w && p.y >= e.y && p.y <= e.y + e.h).pop()?.campo || null;
        if (k !== campoSu) { campoSu = k; evidenziaCampo(); etichetteSenzaMenu(); }
        return;
      }
      corpo.querySelector('[data-campi]')?.setAttribute('hidden', '');   // trascinando, etichette e linee spariscono
      const p = aPunto(ev), dx = p.x - azione.p.x, dy = p.y - azione.p.y, e = azione.e, o = azione.o;
      if (azione.tipo === 'inquadra' || azione.tipo === 'scala') {
        const r = d().ritaglio, c = { x: e.x + e.w / 2, y: e.y + e.h / 2 };
        if (azione.tipo === 'inquadra') { r.dx = o.dx + dx; r.dy = o.dy + dy; }
        else r.z = Math.min(8, Math.max(1, o.z * Math.hypot(p.x - c.x, p.y - c.y) / Math.max(1, Math.hypot(azione.p.x - c.x, azione.p.y - c.y))));
        const q = copri(e, r); r.z = q.z; r.dx = q.dx; r.dy = q.dy;
        disegnaTela();
      } else if (azione.tipo === 'freccia') {   // nel riferimento dell'elemento, anche se è ruotato
        const cx = e.x + e.w / 2, cy = e.y + e.h / 2, r = -(e.rot || 0) * Math.PI / 180, lx = cx + (p.x - cx) * Math.cos(r) - (p.y - cy) * Math.sin(r), ly = cy + (p.x - cx) * Math.sin(r) + (p.y - cy) * Math.cos(r);
        if (e.variante === 'curva') { e.piega = { u: (lx - e.x) / Math.max(1, e.w), v: (ly - e.y) / Math.max(1, e.h) }; adattaCurva(e); }
        else e.arco = Math.round(Math.min(330, Math.max(90, ((Math.atan2((ly - cy) / Math.max(1, e.h), (lx - cx) / Math.max(1, e.w)) * 180 / Math.PI + 90) % 360 + 360) % 360)));
        disegnaTela();
      } else if (azione.tipo === 'sposta') {
        e.x = snap(o.x + dx); e.y = snap(o.y + dy);
        const m = magnete(e, ev.altKey); e.x += m.dx; e.y += m.dy;
        disegnaTela(); guide(m.linee, oggetto() ? distanze(e, ver().elementi, Wc(), Hc()) : []);
      } else {
        const m = azione.m;
        let { x, y, w, h } = o;
        if (m.includes('e')) w = o.w + dx;
        if (m.includes('s')) h = o.h + dy;
        if (m.includes('w')) { x = o.x + dx; w = o.w - dx; }
        if (m.includes('n')) { y = o.y + dy; h = o.h - dy; }
        Object.assign(e, { x: snap(x), y: snap(y), w: Math.max(8, snap(w)), h: Math.max(4, snap(h)) });
        disegnaTela();
      }
    });
    host.addEventListener('dblclick', async (ev) => {
      if (!svgEl_ || taglio) return;
      if (casella() != null) { const t = corpo.querySelector('[data-barra] [data-cas-testo]'); if (t) { t.focus(); t.select(); return; } }   // doppio clic sulla casella: si scrive il suo testo
      const p = aPunto(ev);
      // M51.1 come Canva: doppio clic su un testo lo modifica, su un riquadro o una forma ci scrive dentro
      const sotto = ver().elementi.filter((e) => !e.bloccato && p.x >= e.x && p.x <= e.x + e.w && p.y >= e.y && p.y <= e.y + e.h);
      const t = sotto.filter((e) => e.tipo === 'testo' || e.tipo === 'stat').pop();
      if (t) { sel = t.id; piu = new Set(); tutto(); if (!scriviSullaCarta(t)) scriviSubito(); return; }
      // M58.7 (32 §1b): doppio clic per tipo. icone (costo, risorse): il selettore delle icone; forme: si scrive dentro (M51.1, come Canva)
      const ic = sotto.filter((e) => e.tipo === 'costo' || e.tipo === 'ripeti').pop();
      if (ic) { sel = ic.id; piu = new Set(); schedaSx = 'elementi'; elSeg = 'costi'; tutto(); corpo.querySelector('[data-cerca-lib]')?.focus(); return; }
      const e = riquadroIn(p), L = ver().elementi;
      const box = sotto.filter((x) => !x.campo && (x.tipo === 'riquadro' || x.tipo === 'forma')).pop();
      // vince chi sta sopra: l'illustrazione copre spesso tutta la carta, una forma sopra di lei si scrive
      if (e && d().illustrazione && !(box && L.indexOf(box) > L.indexOf(e))) {
        if (!d().ritaglio?.a) d().ritaglio = { a: await aspetto(d().illustrazione), z: 1, dx: 0, dy: 0 };
        taglio = e.id; sel = e.id; tutto(); return;
      }
      if (!box) return;
      const m = Math.round(Math.min(16, box.w / 8, box.h / 8));
      aggiungi({ tipo: 'testo', testo: tr('d.testo'), x: box.x + m, y: box.y + m, w: box.w - 2 * m, h: box.h - 2 * m, rot: box.rot || 0, colore: box.colore === '@testo' ? '@fondo' : '@testo', misura: Math.max(12, Math.min(28, Math.round((box.h - 2 * m) * 0.4))), peso: 500, allinea: 'center' });
      if (!scriviSullaCarta(el(sel))) scriviSubito();
    });
    const fine = () => { if (azione) { azione = null; guide([]); destraPaint(); etichetteCampi(); } };
    host.addEventListener('pointerleave', () => { if (campoSu && !azione) { campoSu = null; evidenziaCampo(); etichetteSenzaMenu(); } });
    host.addEventListener('pointerup', fine);
    host.addEventListener('pointercancel', fine);
  };

  /* --- vista Carta --- */
  /** Il cursore nel campo del testo selezionato (pannello Proprietà), tutto selezionato: si scrive subito. */
  const scriviSubito = () => { const e = sel && el(sel), ta = corpo.querySelector(e?.campo ? `[data-dx] [data-d="${CSS.escape(e.campo)}"]` : '[data-dx] textarea[data-p="testo"]'); if (ta) { ta.focus(); ta.select?.(); } };
  /** Il campo dell'elemento selezionato si accende in «Questa carta» e scorre in vista; il fuoco resta sulla tela. */
  const accendiCampo = (r) => {
    const e = sel && el(sel);
    if (!e || tutteProp) return;
    const ks = e.campo ? [e.campo] : e.tipo === 'testo' ? partiTesto(e.testo, mazzo.campi, d()).filter((p) => p.k).map((p) => p.k) : [];
    const nodi = e.tipo === 'costo' && !e.campo ? [r.querySelector('[data-apri-costi]')]
      : ks.map((k) => (k === 'illustrazione' ? r.querySelector('[data-carica-ill]') : r.querySelector(['d', 'dt', 'stat-v', 'carica-campo'].map((a) => `[data-${a}="${CSS.escape(k)}"]`).join(', '))));
    const box = nodi.map((n) => n?.closest('.ce-campo, .ce-num, .ce-stat')).filter(Boolean);
    box.forEach((b) => b.classList.add('ce-acceso'));
    box[0]?.scrollIntoView({ block: 'nearest' });
  };
  const destraPaint = () => { const r = corpo.querySelector('[data-dx]'); if (r) { if (!sel) tutteProp = false; if (colori) { r.innerHTML = coloriHTML(); collegaColori(r); } else { r.innerHTML = destra(); collegaDestra(r); accendiCampo(r); } } pannelli(); };

  // ---------- M71 (richiesta 42): Vista daltonici e Controllo colori. La simulazione tocca solo la tela, mai miniature, esportazione o stampa ----------
  if (!document.getElementById('dalt-filtri')) document.body.insertAdjacentHTML('beforeend', filtriSVG().replace('<svg ', '<svg id="dalt-filtri" '));
  const IC_OCCHIO = '<svg class="i" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
  const IC_OK = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  const IC_TRI = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.5l9.5 17h-19z"/><path d="M12 10v4.5M12 17.5v.01"/></svg>';
  const IC_ERR = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.5v.01"/></svg>';
  const usaChiave = (k) => k === 'fondo' || JSON.stringify(ver().elementi).includes(`"@${k}"`);
  /** Il controllo sulla carta in modifica: le coppie di valori del campo dei colori che si confondono, e i testi sotto il contrasto WCAG AA. */
  const controllo = () => {
    const v = ver(), cp = mazzo.coloriPer?.[v.template], vis = v.elementi.filter((x) => !x.nascosto), out = { coppie: [], testi: [], cp };
    if (cp?.campo) {
      const valori = valoriDi(cp.campo), base = palBase(v);
      // il valore scritto sulla carta, o un simbolo diverso per valore: il colore non è più l'unico segno
      const scritto = vis.some((x) => x.tipo === 'testo' && x.campo === cp.campo);
      const simboli = vis.some((x) => x.campo === '__simbolo') && valori.every((x) => cp.valori?.[x]?.simbolo) && new Set(valori.map((x) => cp.valori[x].simbolo)).size === valori.length;
      const K = NOMI_PAL.map(([k]) => k).filter((k) => valori.some((x) => cp.valori?.[x]?.[k]) && usaChiave(k));
      if (!scritto && !simboli && K.length) out.coppie = coppieConfuse(valori.map((x) => ({ nome: x, colori: K.map((k) => cp.valori?.[x]?.[k] || base[k]) }))).map((c) => ({ ...c, k: K[c.i] }));
    }
    const p = pal();
    vis.forEach((e, i) => {
      if (e.tipo !== 'testo') return;
      const fg = colore(e.colore || '@testo', p), cx = e.x + e.w / 2, cy = e.y + e.h / 2;
      const sotto = vis.slice(0, i).reverse().find((x) => ['riquadro', 'forma', 'immagine'].includes(x.tipo) && cx >= x.x && cx <= x.x + x.w && cy >= x.y && cy <= x.y + x.h);
      if (sotto?.tipo === 'immagine') return;   // su un'immagine il contrasto non si misura
      const bg = sotto ? colore(sotto.colore, p) : p.fondo;
      if (!rgb(fg) || !rgb(bg)) return;
      const m = Number(e.misura) || 24, grande = m >= 64 || ((Number(e.peso) || 400) >= 700 && m >= 50);   // 18 pt, o 14 pt in grassetto: la carta è in decimi di mm
      const r = contrasto(fg, bg), s = sogliaTesto(grande);
      if (r < s) out.testi.push({ id: e.id, nome: e.campo ? nomeCampo(e.campo, mazzo.campi) : String(e.testo || '').replace(/[*_]/g, '').slice(0, 32), r, s, fg, bg });
    });
    return out;
  };
  const brevi = (l) => l.map((x) => tr(`dv.breve.${x}`).toLowerCase()).join(', ');
  const num1 = (x) => (Math.floor(x * 10) / 10).toLocaleString(locale(), { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const nomeC = (h) => tr(`dv.c.${nomeColore(h)}`);
  /** Il bottone Vista (o la pillola della vista attiva) con il pallino dei problemi, e il suo menu che si apre verso l'alto. */
  const vistaPaint = (n) => {
    const box = corpo.querySelector('[data-vista-box]');
    if (!box) return;
    const badge = n ? `<span class="dv-badge" aria-label="${tr(n === 1 ? 'dv.problemi_1' : 'dv.problemi', { n })}">${n}</span>` : '';
    const voci = VISTE.map((x) => `<button type="button" role="menuitemradio" aria-checked="${x === vistaD}" data-dv-v="${x}">${tr(`dv.v.${x}`)}</button>`).join('');
    box.innerHTML = (vistaD === 'normale'
      ? `<button type="button" class="btn ghost small dv-btn" data-dv-vista aria-haspopup="menu" aria-expanded="${menuVista}">${IC_OCCHIO}<span>${tr('dv.vista')}</span><span class="dv-su" aria-hidden="true">▴</span>${badge}</button>`
      : `<span class="dv-pillola"><button type="button" class="dv-pillola-nome" data-dv-vista aria-haspopup="menu" aria-expanded="${menuVista}">${IC_OCCHIO}<span>${tr(`dv.breve.${vistaD}`)}</span>${badge}</button><button type="button" class="dv-x" data-dv-x aria-label="${tr('dv.torna_normale')}">×</button></span>`)
      + (menuVista ? `<div class="dv-menu" role="menu" aria-label="${tr('dv.vista')}">${voci}<hr><button type="button" role="menuitem" data-dv-controllo>${tr('dv.controllo')}…</button></div>` : '');
    box.querySelector('[data-dv-vista]').addEventListener('click', (ev) => { ev.stopPropagation(); menuVista = !menuVista; vistaPaint(n); if (menuVista) box.querySelector('[aria-checked="true"]')?.focus(); });
    box.querySelector('[data-dv-x]')?.addEventListener('click', () => impostaVista('normale'));
    box.querySelectorAll('[data-dv-v]').forEach((b) => b.addEventListener('click', () => impostaVista(b.dataset.dvV)));
    box.querySelector('[data-dv-controllo]')?.addEventListener('click', () => { menuVista = false; apriColori(); });
    box.querySelector('.dv-menu')?.addEventListener('keydown', (ev) => {
      const v = [...box.querySelectorAll('.dv-menu button')], i = v.indexOf(document.activeElement);
      if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') { ev.preventDefault(); v[(i + (ev.key === 'ArrowDown' ? 1 : -1) + v.length) % v.length].focus(); }
      if (ev.key === 'Escape') { ev.stopPropagation(); menuVista = false; vistaPaint(n); box.querySelector('[data-dv-vista]').focus(); }
    });
    if (menuVista) setTimeout(() => document.addEventListener('click', function fuori(ev) { document.removeEventListener('click', fuori); if (!box.contains(ev.target) && menuVista) { menuVista = false; vistaPaint(n); } }));
  };
  const impostaVista = (v) => { vistaD = v; menuVista = false; sessionStorage.setItem('reiner.carte.vista', v); disegnaTela(); };
  const apriColori = () => { colori = true; menuVista = false; if (stretta()) flott = true; else pannello.dx = false; destraPaint(); disegnaTela(); };
  const chiudiColori = () => { colori = false; risolte.clear(); destraPaint(); disegnaTela(); };
  /** Il pannello «Controllo colori», nella colonna di destra al posto di Proprietà. */
  const coloriHTML = () => {
    const c = controllo(), n = c.coppie.length + c.testi.length, campo = c.cp?.campo ? nomeCampo(c.cp.campo, mazzo.campi) : '';
    const sw = (a, b) => `<span class="dv-sw" style="background:${esc(a)}"></span><span class="dv-sw" style="background:${esc(b)}"></span>`;
    const nValori = c.cp?.campo ? valoriDi(c.cp.campo).length : 0;
    const sicuriOk = nValori > 0 && coppieConfuse(coloriSicuri(Array(nValori).fill('')).map((x, i) => ({ nome: i, colori: [x] }))).length === 0;
    const card = (x, i) => {
      const testa = `<div class="dv-camp">${sw(x.coloreA, x.coloreB)}<span class="dv-freccia" aria-hidden="true">→</span>${sw(simula(x.coloreA, x.peggiore), simula(x.coloreB, x.peggiore))}</div>
        <p><b>${tr('dv.coppia', { a: nomeC(x.coloreA), b: nomeC(x.coloreB).toLowerCase() })}</b> · ${esc(campo)} ${esc(x.a)} ${tr('dv.e')} ${esc(x.b)}</p>
        <small>${tr('dv.con', { v: brevi(x.viste) })}</small>`;
      if (x.ok) return `<div class="dv-card risolta">${testa}<p class="dv-grav ok">${IC_OK}${tr('dv.risolto')}</p></div>`;
      const rimedi = `<button type="button" class="btn ghost small" data-dv-rimedio="simbolo" data-i="${i}">${tr('dv.r_simbolo')}</button>`
        + (sicuriOk ? `<button type="button" class="btn ghost small" data-dv-rimedio="sicuri" data-i="${i}">${tr('dv.r_sicuri')}</button>` : '')
        + `<button type="button" class="btn ghost small" data-dv-rimedio="etichetta" data-i="${i}">${tr('dv.r_etichetta')}</button>`;
      return `<div class="dv-card" data-dv-coppia="${i}" tabindex="0" role="button" aria-label="${tr('dv.seleziona')}">${testa}<p class="dv-grav ${x.gravita}">${x.gravita === 'confusi' ? IC_ERR : IC_TRI}${tr(`dv.${x.gravita}`)}</p><div class="dv-rimedi">${rimedi}</div></div>`;
    };
    const risolteQui = [...risolte.values()].filter((r) => !c.coppie.some((x) => x.a === r.a && x.b === r.b));
    const chiaro = (t) => contrasto(t.bg, '#000000') >= contrasto(t.bg, '#FFFFFF');
    const testi = c.testi.map((t) => `<div class="dv-testo"><button type="button" class="dv-riga" data-dv-testo="${esc(t.id)}"><span>${esc(t.nome)}</span><span class="mono">${tr('dv.rapporto', { r: num1(t.r), s: num1(t.s) })}</span></button><button type="button" class="btn ghost small" data-dv-aggiusta="${esc(t.id)}">${tr(chiaro(t) ? 'dv.scurisci' : 'dv.schiarisci')}</button></div>`).join('');
    const stato = n ? `${IC_TRI}${tr(n === 1 ? 'dv.da_guardare_1' : 'dv.da_guardare', { n })}` : `${IC_OK}${tr('dv.tutto_ok')}`;
    return `<div class="dv-pannello"><div class="row"><h3 class="dv-titolo">${tr('dv.controllo')}</h3><span class="spacer"></span><button type="button" class="btn ghost small icon" data-dv-chiudi aria-label="${tr('lk.chiudi')}">×</button></div>
      <p class="hint">${tr('dv.sotto')}</p>
      <p class="dv-stato ${n ? 'warn' : 'ok'}" role="status">${stato}</p>
      ${c.coppie.map(card).join('')}${risolteQui.map((x) => card(x, -1)).join('')}
      ${c.testi.length ? `<h4 class="dv-sez">${tr('dv.testo_fondo')}</h4>${testi}` : ''}
      <p class="hint dv-piede">${tr('dv.piede')}</p></div>`;
  };
  const collegaColori = (r) => {
    const c = controllo();
    r.querySelector('[data-dv-chiudi]').addEventListener('click', chiudiColori);
    const scegliCoppia = (x) => { sel = ver().elementi.find((e) => !e.nascosto && JSON.stringify(e).includes(`"@${x.k}"`))?.id || null; vistaD = x.peggiore; sessionStorage.setItem('reiner.carte.vista', vistaD); destraPaint(); disegnaTela(); };
    r.querySelectorAll('[data-dv-coppia]').forEach((d) => {
      const x = c.coppie[Number(d.dataset.dvCoppia)];
      d.addEventListener('click', (ev) => { if (!ev.target.closest('button')) scegliCoppia(x); });
      d.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && ev.target === d) scegliCoppia(x); });
    });
    r.querySelectorAll('[data-dv-rimedio]').forEach((b) => b.addEventListener('click', () => rimedio(b.dataset.dvRimedio, c.coppie[Number(b.dataset.i)])));
    r.querySelectorAll('[data-dv-testo]').forEach((b) => b.addEventListener('click', () => { sel = b.dataset.dvTesto; destraPaint(); disegnaTela(); }));
    r.querySelectorAll('[data-dv-aggiusta]').forEach((b) => b.addEventListener('click', () => {
      const t = c.testi.find((x) => x.id === b.dataset.dvAggiusta);
      prima(); el(t.id).colore = aggiustaTesto(t.fg, t.bg, t.s); tutto();
    }));
  };
  /** I rimedi (M71.3): un clic, un passo di Annulla. Simbolo ed etichetta aggiungono un elemento; i colori sicuri cambiano quella chiave per ogni valore. */
  const rimedio = (tipo, x) => {
    const v = ver(), cp = mazzo.coloriPer[v.template], valori = valoriDi(cp.campo), { w } = dimFormato(v.formato), nuovoId = (t) => `${t}-${Date.now().toString(36)}`;
    prima();
    cp.valori ||= {};
    if (tipo === 'sicuri') { const nuovi = coloriSicuri(valori.map((y) => cp.valori[y]?.[x.k] || palBase(v)[x.k])); valori.forEach((y, i) => { cp.valori[y] = { ...(cp.valori[y] || {}), [x.k]: nuovi[i] }; }); }
    if (tipo === 'simbolo') {
      valori.forEach((y, i) => { cp.valori[y] = { ...(cp.valori[y] || {}), simbolo: SIMBOLI[i % SIMBOLI.length] }; });
      if (!v.elementi.some((e) => e.campo === '__simbolo')) { const e = { id: nuovoId('testo'), tipo: 'testo', campo: '__simbolo', x: w - 130, y: 36, w: 96, h: 96, colore: '@testo', misura: 72, peso: 700, allinea: 'center' }; v.elementi.push(e); sel = e.id; }
    }
    if (tipo === 'etichetta') { const e = { id: nuovoId('testo'), tipo: 'testo', campo: cp.campo, x: 60, y: 36, w: w - 120, h: 52, colore: '@testo', misura: 30, peso: 600, allinea: 'center' }; v.elementi.push(e); sel = e.id; }
    risolte.set(`${x.a}|${x.b}`, { ...x, ok: true });
    salvaMazzo(); tutto();
  };
  let ridisegno = 0;
  const stretta = () => innerWidth < 1100;
  const pannelli = () => {
    if (!corpo.querySelector('[data-tela]')) return;
    if (sel !== ultimoSel) { if (!sel) flott = false; ultimoSel = sel; }   // sotto 1100 px: selezionare mostra solo la barra (M54.6, Design); Proprietà si apre da «Tutte le proprietà» o dal suo bottone, deselezionare la chiude
    const s = stretta(), dxChiuso = s ? !flott : pannello.dx;
    corpo.classList.toggle('sx-chiuso', pannello.sx);
    corpo.classList.toggle('dx-chiuso', s || pannello.dx);
    corpo.classList.toggle('dx-flottante', s && flott);
    for (const b of corpo.querySelectorAll('[data-pannello]')) {
      const k = b.dataset.pannello, chiuso = k === 'sx' ? pannello.sx : dxChiuso, t = chiuso ? tr('x.carte.apri_pannello_t', { k: k === 'sx' ? '[' : ']' }) : tr('x.carte.chiudi_pannello_t', { k: k === 'sx' ? '[' : ']' });
      b.textContent = (k === 'sx') === chiuso ? '›' : '‹';
      b.title = t; b.setAttribute('aria-label', k === 'sx' ? (chiuso ? tr('x.carte.apri_sx') : tr('x.carte.chiudi_sx')) : (chiuso ? tr('x.carte.apri_prop') : tr('x.carte.chiudi_prop'))); b.setAttribute('aria-expanded', String(!chiuso));
    }
  };
  const giraPannello = (k) => {
    if (k === 'dx' && stretta()) flott = !flott;
    else { pannello[k] = !pannello[k]; localStorage.setItem('reiner.carte.pannelli', JSON.stringify(pannello)); }
    pannelli();
    if (corpo.querySelector('[data-tela]')) disegnaTela();   // la barra in alto segue Proprietà
  };
  addEventListener('resize', function suResize() { if (!page.isConnected) { removeEventListener('resize', suResize); return; } pannelli(); });
  const sinistraPaint = () => { const l = corpo.querySelector('[data-sx-box]'); if (l) { l.classList.toggle('aperta', vista === 'mazzo' && aiDati); l.innerHTML = sinistra(); corpo.classList.toggle('ai-aperto', schedaSx === 'ai'); collegaSinistra(l); collegaAI(l); } };
  /** M47.4: un'immagine di Caricati entra nel gioco come copia (il gioco non dipende dalla libreria personale); le risorse restano componenti. */
  const nelGioco = async (url) => (url.startsWith('/caricati/') ? caricaImmagine(await (await fetch(url)).blob()) : url);
  /** Posa un'immagine centrata in p (unità della carta), lato lungo 300, proporzioni dell'originale. */
  const posa = async (src, p = { x: Wc() / 2, y: Hc() / 2 }) => {
    const da = sostituendo && sostituendo === sel && el(sostituendo); sostituendo = null;
    if (da) { if (da.campo === 'illustrazione') return mettiIll(src); prima(); da.src = src; tutto(); toast(tr('d.immagine_sostituita')); return; }
    const img = new Image(); img.src = src;
    await img.decode().catch(() => {});
    const k = 300 / Math.max(img.naturalWidth || 1, img.naturalHeight || 1), w = Math.round((img.naturalWidth || 1) * k) || 300, h = Math.round((img.naturalHeight || 1) * k) || 300;
    aggiungi({ tipo: 'immagine', src, x: Math.round(p.x - w / 2), y: Math.round(p.y - h / 2), w, h, adatta: 'intera' });
  };
  /** M58.7: «Sostituisci» (barra e Proprietà) apre la Libreria; l'immagine scelta lì sostituisce questa (Canva) */
  let sostituendo = null;
  const apriSostituisci = (id) => { sostituendo = id; schedaSx = 'caricati'; libSeg = 'immagini'; sinistraPaint(); toast(tr('d.scegli_l_immagine_nella_libreria_o_caric')); };
  const aspetto = async (src) => { const i = new Image(); i.src = src; await i.decode().catch(() => {}); return (i.naturalWidth || 1) / (i.naturalHeight || 1); };
  /** M47.5: l'immagine riempie il riquadro dell'arte, centrata; il ritaglio riparte da capo. */
  const mettiIll = async (src) => { const a = await aspetto(src); prima(); d().illustrazione = src; d().ritaglio = { a, z: 1, dx: 0, dy: 0 }; tutto(); };
  const riquadroIn = (p) => ver().elementi.filter((e) => e.campo === 'illustrazione' && p.x >= e.x && p.x <= e.x + e.w && p.y >= e.y && p.y <= e.y + e.h).pop();
  let taglio = null;   // id del riquadro in modalità ritaglio
  let caricati = null;
  const leggiCaricati = async () => { caricati = (await api('/api/caricati')).voci; if (schedaSx === 'caricati') sinistraPaint(); };
  const caricaInLibreria = async (files) => {
    const ok = [...files].filter((f) => /^image\/(png|jpeg)$/.test(f.type));
    if (!ok.length) { toast(tr('d.servono_immagini_png_o_jpg'), true); return; }
    for (const f of ok) {
      if (f.size > 15 * 1048576) { toast(tr('av.troppo_grande', { x: f.name }), true); continue; }
      try { await api(`/api/caricati?nome=${enc(f.name.replace(/\.[^.]+$/, ''))}`, { method: 'POST', body: f }); } catch (e) { toast(e.message, true); }
    }
    await leggiCaricati();
  };
  /* ---------- M55.5 (richiesta 28): Libreria › Dorsi, i dorsi di pacchetti, mazzi a tema, Caricati e altri giochi in un posto solo ---------- */
  let libSeg = localStorage.getItem('reiner.carte.libreria') === 'dorsi' ? 'dorsi' : 'immagini', dorsiTema = null, dorsiAltri = null;
  const dorsiF = { q: '', fonte: 'tutti', colore: '', altri: false };
  const coloriDorsi = JSON.parse(localStorage.getItem('reiner.carte.coloriDorsi') || '{}');   // colore dominante delle immagini, calcolato una volta
  const COLORI = [['rosso', '#D64545'], ['arancio', '#E8873A'], ['giallo', '#E8C93A'], ['verde', '#3FA35B'], ['blu', '#2F6FD6'], ['viola', '#8A4FC7'], ['marrone', '#8B5A2B'], ['neutri', '#A3A3A3']];
  const NOMI_COLORE = { rosso: tr('x.carte.col_rosso'), arancio: tr('x.carte.col_arancio'), giallo: tr('x.carte.col_giallo'), verde: tr('x.carte.col_verde'), blu: tr('x.carte.col_blu'), viola: tr('x.carte.col_viola'), marrone: tr('x.carte.col_marrone'), neutri: tr('x.carte.col_neutri') };
  const FONTI_DORSI = [['pacchetti', tr('d.pacchetti')], ['tema', tr('d.mazzi_a_tema')], ['caricati', tr('d.caricati')], ['altri', tr('d.altri_mazzi')]];
  const famiglia = (r, g2, b) => {   // rgb 0-255 → uno degli 8 pallini
    const mx = Math.max(r, g2, b) / 255, mn = Math.min(r, g2, b) / 255, l = (mx + mn) / 2, dd = mx - mn, s = dd === 0 ? 0 : dd / (1 - Math.abs(2 * l - 1));
    if (s < 0.18 || l < 0.1 || l > 0.93) return 'neutri';
    const R = r / 255, G = g2 / 255, B = b / 255, h = (dd === 0 ? 0 : mx === R ? ((G - B) / dd) % 6 : mx === G ? (B - R) / dd + 2 : (R - G) / dd + 4) * 60, H = (h + 360) % 360;
    if (H < 15 || H >= 340) return l < 0.3 ? 'marrone' : 'rosso';
    if (H < 45) return l < 0.45 ? 'marrone' : 'arancio';
    return H < 70 ? 'giallo' : H < 170 ? 'verde' : H < 260 ? 'blu' : 'viola';
  };
  const hexRgb = (h) => { const n = parseInt(String(h).replace('#', '').slice(0, 6), 16) || 0; return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  const leggiDorsi = async () => {
    [dorsiTema, dorsiAltri] = await Promise.all([fetch('/componenti/mazzi/mazzi.json').then((r) => r.json()).then(loc).then((m) => m.mazzi || []).catch(() => []), api(`/api/carte-editor/dorsi-altri?g=${enc(g)}`).then((r) => r.dorsi || []).catch(() => [])]);
    if (caricati === null) caricati = (await api('/api/caricati').catch(() => ({ voci: [] }))).voci;
    if ((schedaSx === 'caricati' && libSeg === 'dorsi') || schedaSx === 'design') sinistraPaint();
  };
  const chiaveF = (f) => { const F = dimFormato(f); return `${F.w}×${F.h}`; };
  const formatoMazzo = () => chiaveF((mazzo.design?.fronti?.find((x) => !x.regola) || lato().versioni[lato().attiva])?.formato);
  const catDorsi = () => {
    const out = [];
    for (const p of pacchetti) {
      const ds = p.design.filter((x) => x.dorso);   // nell'ordine dei suoi design
      ds.forEach((x, i) => out.push({ k: `pk:${p.id}:${i}`, fonte: 'pacchetti', nome: `${tr('x.carte.punto_dorso', { x: p.nome })}${ds.length > 1 ? ` ${i + 1}` : ''}`, sotto: tr('x.carte.pacchetto_x', { x: p.nome }), formato: chiaveF(tpl[x.tpl].formato), tpl: x.tpl, dati: x.dati, pk: p, x, colore: coloriDorsi[`pk:${p.id}:${i}`] || famiglia(...hexRgb(palMini(x.tpl, x.dati).primario)) }));   // la palette finché la miniatura non è misurata
    }
    for (const m of dorsiTema || []) if (m.dorso) out.push({ k: `tema:${m.id}`, fonte: 'tema', nome: tr('x.carte.punto_dorso', { x: m.nome }), sotto: tr('d.mazzo_a_tema'), img: `/componenti/mazzi/${m.dorso}` });
    for (const v of (caricati || []).filter((x) => x.dorso)) out.push({ k: `car:${v.id}`, fonte: 'caricati', nome: v.nome, sotto: tr('d.caricati'), img: `/caricati/${v.file}`, car: v });
    for (const x of dorsiAltri || []) out.push({ k: `altri:${x.gioco}:${x.p}`, fonte: 'altri', nome: x.nome, sotto: tr('x.carte.gioco_x', { x: x.gioco }), img: raw(x.gioco, x.p), formato: x.formato ? chiaveF(x.formato) : '' });
    for (const x of out) { x.formato ||= formatoMazzo(); x.colore ||= coloriDorsi[x.k] || ''; }   // le immagini sciolte valgono per il formato del mazzo
    return out;
  };
  /** il colore dominante delle immagini (media su 8×8), in sottofondo e in cache: il filtro per colore le trova dalla seconda volta */
  let coloriInCorso = false;
  const calcolaColori = async (lista) => {
    if (coloriInCorso) return;
    coloriInCorso = true;
    const cv = Object.assign(document.createElement('canvas'), { width: 8, height: 8 }), cx = cv.getContext('2d', { willReadFrequently: true });
    let nuovi = 0;
    for (const x of lista.filter((y) => !coloriDorsi[y.k])) {
      try {
        const im = new Image(); im.src = x.img || `data:image/svg+xml;charset=utf-8,${encodeURIComponent(disegnaMini(x.tpl, x.dati).replace(/^<svg /, '<svg width="40" height="56" '))}`; await im.decode();
        cx.clearRect(0, 0, 8, 8); cx.drawImage(im, 0, 0, 8, 8);
        const px = cx.getImageData(0, 0, 8, 8).data; let r = 0, g2 = 0, b = 0, w = 0;   // pesati per alfa: gli angoli tondi trasparenti non scuriscono
        for (let i = 0; i < px.length; i += 4) { const al = px[i + 3]; r += px[i] * al; g2 += px[i + 1] * al; b += px[i + 2] * al; w += al; }
        coloriDorsi[x.k] = w ? famiglia(r / w, g2 / w, b / w) : 'neutri'; nuovi++;
      } catch { coloriDorsi[x.k] = 'neutri'; }
      await new Promise((ok) => setTimeout(ok));
    }
    coloriInCorso = false;
    if (nuovi) { localStorage.setItem('reiner.carte.coloriDorsi', JSON.stringify(coloriDorsi)); if (dorsiF.colore && schedaSx === 'caricati' && libSeg === 'dorsi') sinistraPaint(); }
  };
  const riservaDorso = () => mazzo.design?.dorsi?.find((y) => !y.regola);
  const miniDorso = (x) => (x.tpl ? svgMini(x.tpl, x.dati) : `<img src="${esc(x.img)}" alt="" loading="lazy" draggable="false">`);
  const filtraDorsi = (tutti) => {
    const fm = formatoMazzo(), q = dorsiF.q.trim();
    const formatoOk = tutti.filter((x) => dorsiF.altri || x.formato === fm);
    const lista = formatoOk.filter((x) => (dorsiF.fonte === 'tutti' || x.fonte === dorsiF.fonte) && (!dorsiF.colore || x.colore === dorsiF.colore) && (!q || trova(x.nome, q) >= 0 || trova(x.sotto, q) >= 0));
    return { lista, formatoOk, altriFormati: tutti.filter((x) => x.formato !== fm).length, fm };
  };
  /** filtri + griglia: nel pannello (3 colonne) e in Sfoglia tutti (grande: 6 colonne coi nomi) */
  const htmlDorsiGriglia = (grande = false) => {
    const tutti = catDorsi(), { lista, formatoOk, altriFormati, fm } = filtraDorsi(tutti), R = riservaDorso();
    const conRegola = new Set((mazzo.design?.dorsi || []).filter((y) => y.regola && y.libreria).map((y) => y.libreria));
    const n = (f) => formatoOk.filter((x) => f === 'tutti' || x.fonte === f).length;
    let h = `<input class="pill ce-cerca" type="search" data-dr-cerca placeholder="${tr('d.cerca_dorsi')}" aria-label="${tr('d.cerca_dorsi')}" value="${esc(dorsiF.q)}">
      <div class="ce-dr-chip" role="group" aria-label="${tr('d.fonte')}">${[['tutti', tr('d.tutti')], ...FONTI_DORSI].map(([k, t]) => `<button type="button" class="ce-chip" data-dr-fonte="${k}" aria-pressed="${dorsiF.fonte === k}">${t} <span class="mono">${n(k)}</span></button>`).join('')}</div>
      ${dorsiF.fonte === 'caricati' && !n('caricati') ? `<p class="hint">${tr('d.carica_un_immagine_e_usala_come_dorso')}</p>` : ''}
      <div class="ce-dr-colori" role="group" aria-label="${tr('d.colore')}">${COLORI.map(([k, c]) => `<button type="button" class="ce-dr-pallino" data-dr-colore="${k}" style="--c:${c}" aria-pressed="${dorsiF.colore === k}" aria-label="${NOMI_COLORE[k]}" title="${NOMI_COLORE[k][0].toUpperCase()}${NOMI_COLORE[k].slice(1)}"></button>`).join('')}</div>
      ${grande ? '' : `<button type="button" class="btn small ce-sfoglia-btn" data-dr-sfoglia>${tr('d.sfoglia_tutti')}</button>`}`;
    if (!lista.length) h += `<p class="hint ce-tpl-nessuno">${tr('d.nessun_dorso_con_questi_filtri')} <button type="button" class="link" data-dr-togli>${tr('d.togli_i_filtri')}</button></p>`;
    for (const [f, titolo] of FONTI_DORSI) {
      const gr = lista.filter((x) => x.fonte === f).sort((a, b) => (b.k === R?.libreria) - (a.k === R?.libreria));   // il dorso in uso in testa al suo gruppo
      if (!gr.length) continue;
      h += `<h3 class="ce-tpl-sez">${titolo} <span>(${gr.length})</span></h3><div class="ce-dr-griglia${grande ? ' grande' : ''}">${gr.map((x) => {
        const [w, hh] = x.formato.split('×').map(Number);
        return `<div class="ce-dr${x.k === R?.libreria ? ' uso' : ''}" role="button" tabindex="0" data-dr="${esc(x.k)}" title="${esc(x.nome)}"><span class="ce-dr-img" style="aspect-ratio:${w} / ${hh}">${miniDorso(x)}<span class="ce-dr-applica">${tr('d.applica')}</span></span>${x.k === R?.libreria ? `<span class="ce-dr-ok" aria-label="${tr('d.in_uso')}">✓</span>` : conRegola.has(x.k) ? `<span class="ce-dr-reg">${tr('d.regola')}</span>` : ''}${x.formato !== fm ? `<span class="ce-dr-f mono">${x.formato}</span>` : ''}
          <button type="button" class="ce-car-menu" data-dr-menu aria-label="${tr('x.carte.altre_azioni', { x: esc(x.nome) })}">⋯</button><div class="ce-car-pop" hidden><button data-dr-az="applica">${tr('d.applica_a_tutto_il_mazzo')}</button><button data-dr-az="regola">${tr('d.applica_con_una_regola')}</button><button data-dr-az="grande">${tr('d.ingrandisci')}</button>${x.car ? `<button data-dr-az="rinomina">${tr('d.rinomina')}</button><button data-dr-az="elimina">${tr('d.elimina')}</button>` : ''}</div>${grande ? `<small>${esc(x.nome)}</small>` : ''}</div>`;
      }).join('')}</div>`;
    }
    if (altriFormati) h += `<button type="button" class="link ce-dr-formati" data-dr-formati>${dorsiF.altri ? tr('d.solo_il_formato_del_mazzo') : tr('x.carte.altri_formati', { n: altriFormati })}</button>`;
    return h;
  };
  const htmlDorsi = () => {
    const R = riservaDorso(), nReg = (mazzo.design?.dorsi || []).filter((y) => y.regola).length, Fm = dimFormato(R?.formato);
    const img = R?.src ? `<img src="${esc(R.src)}" alt="">` : R?.elementi?.length ? svgCarta(R.elementi, { ...copia(DATI0), ...(R.dati || {}) }, palDi(R, R.dati || {}), lib, { formato: R.formato, angoli: true }) : dorsoMazzo() ? `<img src="${esc(dorsoMazzo())}" alt="">` : '';
    const uso = img ? `<div class="ce-dr-uso"><span class="ce-dr-uso-img" style="aspect-ratio:${Fm.w} / ${Fm.h}">${img}</span><span><b>${esc(R?.nome || tr('d.dorso_del_tema'))}</b><small class="mono">${esc(R?.fonte || (R ? '' : tr('x.carte.tema_gioco')))}</small>${R ? `<button type="button" class="link" data-dr-modifica>${tr('d.modifica')}</button>` : ''}</span></div>`
      : `<p class="hint ce-dr-uso">${tr('d.nessun_dorso_le_carte_coperte_mostrano_i')}</p>`;
    return `<h3 class="ce-tpl-sez">${tr('d.in_uso')}</h3>${uso}${nReg ? `<p class="hint">${nReg === 1 ? tr('x.carte.dorsi_regola_1', { n: nReg }) : tr('x.carte.dorsi_regola_n', { n: nReg })}</p>` : ''}
      <button class="ce-ghost" data-dr-carica>${tr('d.carica_un_dorso')}</button><input type="file" hidden accept="image/png,image/jpeg" data-dr-file>
      <div class="ce-drop" data-dr-drop>${tr('d.trascina_qui_un_dorso_png_o_jpg')}</div>
      <div data-dr-corpo>${htmlDorsiGriglia()}</div>`;
  };
  const formatoMazzoV = () => (mazzo.design?.fronti?.find((y) => !y.regola) || lato().versioni[lato().attiva])?.formato;
  /** il retro ha la misura del fronte (stampa fronte/retro e Digital combaciano): un dorso di un altro formato, o un'immagine di altre
   *  proporzioni, entra nel formato del mazzo con contain, sul fondo del suo colore dominante (richiesta 28). null = va già bene */
  const adattaAlMazzo = async (url, sempre) => {
    const im = new Image(); im.src = url; await im.decode();
    const fv = formatoMazzoV(), F = dimFormato(fv), W = pxDi({ formato: fv }), H = Math.round(W * F.h / F.w), iw = im.naturalWidth, ih = im.naturalHeight;
    if (!sempre && Math.abs(iw / ih - F.w / F.h) < 0.02) return null;
    const cv = Object.assign(document.createElement('canvas'), { width: W, height: H }), cx = cv.getContext('2d');
    cx.drawImage(im, 0, 0, 8, 8);
    const px = cx.getImageData(0, 0, 8, 8).data; let r = 0, g2 = 0, b = 0, w = 0;
    for (let i = 0; i < px.length; i += 4) { const al = px[i + 3]; r += px[i] * al; g2 += px[i + 1] * al; b += px[i + 2] * al; w += al; }
    cx.fillStyle = w ? `rgb(${Math.round(r / w)} ${Math.round(g2 / w)} ${Math.round(b / w)})` : '#FFFFFF'; cx.fillRect(0, 0, W, H);
    const k = Math.min(W / iw, H / ih);
    cx.drawImage(im, (W - iw * k) / 2, (H - ih * k) / 2, iw * k, ih * k);
    return new Promise((ok) => cv.toBlob(ok, 'image/png'));
  };
  const applicaDorso = async (x, regola = false) => {
    try {
      prima(); assicuraDeck();
      const L = mazzo.design.dorsi, diverso = x.formato !== formatoMazzo(), nuovo = () => ({ id: `r${Date.now().toString(36)}`, regola: { campo: 'tipo', op: 'è', valore: '' } });
      let r;
      if (x.pk && !diverso) { r = regola ? await dorsoDesign(x.pk, x.x, nuovo()) : await dorsoAlMazzo(x.pk, x.x); if (regola) L.push(r); }
      else {
        // un'immagine, o un dorso di pacchetto di un altro formato reso immagine: entra nel gioco come copia, adattata al formato del mazzo
        const t = x.tpl && tpl[x.tpl];
        const url = x.img || await rasterizza(svgCarta(t.elementi, { ...copia(DATI0), ...x.dati, illustrazione: '' }, palMini(x.tpl, x.dati), { ...lib, esporta: true }, { formato: t.formato }), pxDi({ formato: t.formato }), 'image/png');
        const src = await caricaImmagine((await adattaAlMazzo(url, diverso)) || await (await fetch(url)).blob());
        const fv = formatoMazzoV();
        if (regola) { r = { ...nuovo(), src, ...(fv ? { formato: fv } : {}) }; L.push(r); }
        else {
          r = L.find((y) => !y.regola) || (L.push({ id: 'riserva-dorso', regola: null }), L.at(-1));
          for (const k of ['elementi', 'dati', 'firma', 'template', 'formato', 'perCarta']) delete r[k];
          r.src = src; if (fv) r.formato = fv;
        }
      }
      Object.assign(r, { nome: x.nome, libreria: x.k, fonte: x.sotto });
      salvaMazzo();
      if (regola) { dorsoSel = r.id; faccia = 'retro'; schedaSx = 'design'; }
      tutto();
      toast(regola ? tr('x.carte.dorso_scegli', { x: x.nome }) : tr('av.dorso_mazzo', { x: x.nome }), false, { testo: tr('d.annulla'), fn: () => { annulla(); salvaMazzo(); } });
    } catch (e) { toast(e.message, true); }
  };
  const caricaDorso = async (files) => {
    const f = [...files].find((y) => /^image\/(png|jpeg)$/.test(y.type));
    if (!f) { toast(tr('x.carte.serve_png'), true); return; }
    if (f.size > 15 * 1048576) { toast(tr('av.troppo_grande', { x: f.name }), true); return; }
    try {
      const v = await api(`/api/caricati?dorso=1&nome=${enc(f.name.replace(/\.[^.]+$/, ''))}`, { method: 'POST', body: f });
      caricati = (await api('/api/caricati')).voci;
      await applicaDorso({ k: `car:${v.id}`, fonte: 'caricati', nome: v.nome, sotto: tr('d.caricati'), img: `/caricati/${v.file}` });
    } catch (e) { toast(e.message, true); }
  };
  /** collega filtri e griglia dentro root; ridisegna() rifà quella parte (pannello o Sfoglia tutti) */
  const collegaDorsi = (root, ridisegna) => {
    const tutti = catDorsi();
    calcolaColori(tutti);
    osservaMini(root);
    const cerca = root.querySelector('[data-dr-cerca]');
    cerca?.addEventListener('input', () => { dorsiF.q = cerca.value; clearTimeout(cerca._t); cerca._t = setTimeout(() => { ridisegna(); const c = root.querySelector('[data-dr-cerca]'); c?.focus(); c?.setSelectionRange(c.value.length, c.value.length); }, 150); });
    root.querySelectorAll('[data-dr-fonte]').forEach((b) => b.addEventListener('click', () => { dorsiF.fonte = b.dataset.drFonte; ridisegna(); }));
    root.querySelectorAll('[data-dr-colore]').forEach((b) => b.addEventListener('click', () => { dorsiF.colore = dorsiF.colore === b.dataset.drColore ? '' : b.dataset.drColore; ridisegna(); }));
    root.querySelector('[data-dr-formati]')?.addEventListener('click', () => { dorsiF.altri = !dorsiF.altri; ridisegna(); });
    root.querySelector('[data-dr-togli]')?.addEventListener('click', () => { Object.assign(dorsiF, { q: '', fonte: 'tutti', colore: '' }); ridisegna(); });
    root.querySelector('[data-dr-sfoglia]')?.addEventListener('click', sfogliaDorsi);
    root.querySelectorAll('[data-dr]').forEach((n) => {
      const x = tutti.find((y) => y.k === n.dataset.dr);
      const fai = async (ev) => {
        if (ev.target.closest('[data-dr-menu]')) { const pop = n.querySelector('.ce-car-pop'); root.querySelectorAll('.ce-car-pop').forEach((y) => { if (y !== pop) y.hidden = true; }); pop.hidden = !pop.hidden; return; }
        const az = ev.target.closest('[data-dr-az]')?.dataset.drAz || 'applica';
        n.querySelector('.ce-car-pop').hidden = true;
        try {
          if (az === 'grande') { const dl = document.createElement('dialog'); dl.className = 'ce-dr-grande'; dl.innerHTML = `<span style="aspect-ratio:${x.formato.replace('×', ' / ')}">${x.tpl ? disegnaMini(x.tpl, x.dati) : `<img src="${esc(x.img)}" alt="${esc(x.nome)}">`}</span><p>${esc(x.nome)}</p>`; dl.addEventListener('click', () => dl.close()); dl.addEventListener('close', () => dl.remove()); document.body.append(dl); dl.showModal(); return; }
          if (az === 'rinomina') { const nome = prompt(tr('d.nuovo_nome'), x.car.nome); if (nome?.trim()) { await api(`/api/caricati/rinomina?id=${enc(x.car.id)}&nome=${enc(nome.trim())}`, { method: 'POST' }); caricati = (await api('/api/caricati')).voci; ridisegna(); } return; }
          if (az === 'elimina') { if (confirm(tr('x.carte.elimina_libreria', { x: x.car.nome }))) { await api(`/api/caricati/elimina?id=${enc(x.car.id)}`, { method: 'POST' }); caricati = (await api('/api/caricati')).voci; ridisegna(); } return; }
          root.closest('dialog')?.close();
          n.setAttribute('aria-busy', 'true');   // il dorso di un pacchetto si rasterizza: 0,2-0,3 s
          await applicaDorso(x, az === 'regola');
          n.removeAttribute('aria-busy');
        } catch (e) { toast(e.message, true); }
      };
      n.addEventListener('click', fai);
      n.addEventListener('keydown', (ev) => { if ((ev.key === 'Enter' || ev.key === ' ') && ev.target === n) { ev.preventDefault(); fai(ev); } });
    });
  };
  const segLib = () => `<div class="ce-schede seg ce-lib-seg" role="group" aria-label="${tr('d.libreria')}"><button type="button" data-lib-seg="immagini" aria-pressed="${libSeg === 'immagini'}">${tr('d.immagini')}</button><button type="button" data-lib-seg="dorsi" aria-pressed="${libSeg === 'dorsi'}">${tr('d.dorsi')}</button></div>`;
  const sfogliaDorsi = () => {
    const dl = document.createElement('dialog');
    dl.className = 'ce-dr-dlg';
    const pinta = () => { dl.querySelector('[data-dr-corpo]').innerHTML = htmlDorsiGriglia(true); collegaDorsi(dl.querySelector('[data-dr-corpo]'), pinta); };
    dl.innerHTML = `<header><h2>${tr('d.dorsi')}</h2><button type="button" class="btn ghost small" data-chiudi>${tr('d.chiudi')}</button></header><div data-dr-corpo></div>`;
    dl.querySelector('[data-chiudi]').addEventListener('click', () => dl.close());
    dl.addEventListener('close', () => { dl.remove(); if (schedaSx === 'caricati') sinistraPaint(); });
    document.body.append(dl); pinta(); dl.showModal();
  };
  let piu = new Set();   // M47.3: gli altri selezionati con Maiusc/Ctrl in Livelli
  const nomeLiv = (e) => e.nome || (e.id === 'base' && e.bloccato ? tr('d.cornice') : e.campo ? nomeCampo(e.campo, mazzo.campi) : e.tipo === 'testo' ? String(e.testo || tr('d.testo')).slice(0, 30) : { forma: tr('d.forma'), riquadro: tr('d.riquadro'), linea: tr('d.linea'), immagine: tr('d.immagine'), costo: tr('d.costo'), stat: tr('d.statistica'), ripeti: tr('d.icona_ripetuta'), freccia: tr('d.freccia'), simbolo: lib.simboli?.[e.simbolo]?.nome || tr('d.simbolo') }[e.tipo] || tipoNome(e.tipo));
  const aggiungi = (e) => { prima(); e.id = `${e.tipo}-${Date.now().toString(36)}`; ver().elementi.push(e); sel = e.id; tutto(); };
  /** Un'immagine caricata diventa un file del gioco (max 1600 px; JPEG, o PNG se l'originale è PNG per la trasparenza): nel progetto resta il percorso. */
  const caricaImmagine = async (sorgente) => {
    const img = new Image();
    img.src = typeof sorgente === 'string' ? sorgente : URL.createObjectURL(sorgente);
    await img.decode();
    const k = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
    const cv = Object.assign(document.createElement('canvas'), { width: Math.round(img.naturalWidth * k), height: Math.round(img.naturalHeight * k) });
    cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
    const png = typeof sorgente === 'string' ? sorgente.startsWith('data:image/png') : sorgente.type === 'image/png';
    const blob = await new Promise((ok) => cv.toBlob(ok, png ? 'image/png' : 'image/jpeg', 0.85));
    const r = await api(`/api/carte-editor/immagine?g=${enc(g)}`, { method: 'POST', body: blob });
    return raw(g, r.p);
  };
  const leggiFile = (input, poi) => input.addEventListener('change', async () => {
    const f = input.files[0];
    if (!f) return;
    if (f.size > 15 * 1048576) { toast(tr('d.immagine_troppo_grande_max_15_mb'), true); return; }
    try { poi(await caricaImmagine(f)); } catch (e) { toast(e.message, true); }
  });
  /** I progetti di prima tenevano le immagini come dati: al salvataggio diventano file. */
  const datiInFile = async () => {
    for (const l of [prog, prog.retro].filter(Boolean)) if (String(l.dati.illustrazione || '').startsWith('data:')) l.dati.illustrazione = await caricaImmagine(l.dati.illustrazione);
    for (const v of [...prog.versioni, ...(prog.retro?.versioni || [])]) for (const e of v.elementi) if (String(e.src || '').startsWith('data:')) e.src = await caricaImmagine(e.src);
  };
  const collegaSinistra = (l) => {
    l.querySelectorAll('[data-sx]').forEach((b) => b.addEventListener('click', () => { if (vista === 'mazzo') { aiDati = !aiDati; localStorage.setItem('reiner.carte.ai.dati', aiDati ? '1' : ''); } else schedaSx = b.dataset.sx; sinistraPaint(); }));
    l.querySelectorAll('[data-el-seg]').forEach((b) => b.addEventListener('click', () => { elSeg = b.dataset.elSeg; sinistraPaint(); l.querySelector('[data-cerca-lib]')?.focus(); }));
    collegaDesign(l);
    collegaListaTpl(l);
    l.querySelector('[data-tpl-chiudi]')?.addEventListener('click', () => giraPannello('sx'));
    const ct = l.querySelector('[data-tpl-cerca]');
    ct?.addEventListener('input', () => { cercaTpl = ct.value; const b = l.querySelector('[data-tpl-lista]'); b.innerHTML = listaTemplate(cercaTpl); collegaListaTpl(b); });
    l.querySelectorAll('[data-nuovo]').forEach((b) => b.addEventListener('click', () => {
      const k = b.dataset.nuovo;
      if (k === 'immagine') { l.querySelector('[data-file-el]').click(); return; }
      if (['zona', 'tracciato', 'spazio'].includes(k)) {   // M57.8b: al centro dell'oggetto
        const F = dimFormato(ver().formato), e = nuovoOggetto(k, F, formatoCarte());
        if (k === 'zona') e.carta = formatoCarte();
        aggiungi({ ...e, x: Math.round((F.w - e.w) / 2), y: Math.round((F.h - e.h) / 2) }); return;
      }
      aggiungi({ testo: { tipo: 'testo', testo: tr('d.testo'), x: 160, y: 380, w: 310, h: 60, colore: '@testo', misura: 28, peso: 500, allinea: 'center' }, forma: { tipo: 'forma', forma: 'ellisse', x: 255, y: 380, w: 120, h: 120, colore: '@accento' }, riquadro: { tipo: 'riquadro', x: 115, y: 340, w: 400, h: 200, colore: '@fondo', raggio: 10 }, linea: { tipo: 'linea', x: 115, y: 438, w: 400, h: 4, colore: '@testo', spessore: 3 },
        ripeti: { tipo: 'ripeti', icona: lib.simboli && Object.keys(lib.simboli)[0] ? `simbolo:${Object.keys(lib.simboli)[0]}` : `costo:${Object.keys(lib.costi)[0] || ''}`, campo: 'numero', max: 5, dir: 'riga', gap: 8, allinea: 'center', x: 115, y: 400, w: 400, h: 64, colore: '@testo' } }[k]);
    }));
    l.querySelectorAll('[data-nuovo-testo]').forEach((b) => b.addEventListener('click', () => {
      const [, n, m, p] = STILI_TESTO.find((s) => s[0] === b.dataset.nuovoTesto);
      aggiungi({ tipo: 'testo', testo: n, x: 80, y: 380, w: 470, h: Math.round(m * 1.6), colore: '@testo', misura: m, peso: p, allinea: 'center' });
    }));
    l.querySelectorAll('[data-col-el]').forEach((b) => {
      b.addEventListener('dragstart', (ev) => { ev.dataTransfer.effectAllowed = 'copy'; ev.dataTransfer.setData('application/x-reiner-colonna', b.dataset.colEl); });
      b.addEventListener('click', () => colonnaSullaCarta(b.dataset.colEl));
    });
    l.querySelectorAll('[data-freccia]').forEach((b) => b.addEventListener('click', () => aggiungi(nuovaFreccia(b.dataset.freccia))));
    l.querySelectorAll('[data-simbolo]').forEach((b) => b.addEventListener('click', () => aggiungi({ tipo: 'simbolo', simbolo: b.dataset.simbolo, x: 255, y: 380, w: 120, h: 120, colore: '@testo' })));
    const fe = l.querySelector('[data-file-el]');
    if (fe) leggiFile(fe, (src) => aggiungi({ tipo: 'immagine', src, x: 165, y: 290, w: 300, h: 300, adatta: 'intera' }));
    l.querySelectorAll('[data-lib-seg]').forEach((b) => b.addEventListener('click', () => { libSeg = b.dataset.libSeg; localStorage.setItem('reiner.carte.libreria', libSeg); sinistraPaint(); }));
    if ((schedaSx === 'caricati' && libSeg === 'dorsi') || schedaSx === 'design') {
      if (dorsiTema === null) leggiDorsi().catch((e) => toast(e.message, true));
      else {
        const ridis = () => { const c = l.querySelector('[data-dr-corpo]'); if (!c) return; c.innerHTML = htmlDorsiGriglia(); collegaDorsi(c, ridis); };
        collegaDorsi(l.querySelector('[data-dr-corpo]'), ridis);
        const fd = l.querySelector('[data-dr-file]'), zona = l.querySelector('[data-dr-drop]');
        if (fd && zona) {   // M62.18: in Fronti e dorsi ci sono solo i dorsi pronti, niente Carica né area di rilascio
        l.querySelector('[data-dr-carica]')?.addEventListener('click', () => fd.click());
        fd.addEventListener('change', () => caricaDorso(fd.files));
        zona.addEventListener('dragover', (ev) => { if (ev.dataTransfer.types.includes('Files')) { ev.preventDefault(); zona.classList.add('sopra'); } });
        zona.addEventListener('dragleave', () => zona.classList.remove('sopra'));
        zona.addEventListener('click', () => fd.click());
        zona.addEventListener('drop', (ev) => { ev.preventDefault(); zona.classList.remove('sopra'); caricaDorso(ev.dataTransfer.files); });
        }
        l.querySelector('[data-dr-modifica]')?.addEventListener('click', () => { dorsoSel = riservaDorso().id; faccia = 'retro'; sel = null; schedaSx = 'design'; tutto(); });
      }
    } else if (schedaSx === 'caricati') {
      if (caricati === null) leggiCaricati().catch((e) => toast(e.message, true));
      const fc = l.querySelector('[data-car-file]');
      l.querySelector('[data-car-carica]').addEventListener('click', () => fc.click());
      fc.addEventListener('change', () => caricaInLibreria(fc.files));
      const zona = l.querySelector('[data-car-drop]');
      zona.addEventListener('dragover', (ev) => { if (ev.dataTransfer.types.includes('Files')) { ev.preventDefault(); zona.classList.add('sopra'); } });
      zona.addEventListener('dragleave', () => zona.classList.remove('sopra'));
      zona.addEventListener('click', () => fc.click());
      zona.addEventListener('drop', (ev) => { ev.preventDefault(); zona.classList.remove('sopra'); caricaInLibreria(ev.dataTransfer.files); });
      l.querySelectorAll('[data-car]').forEach((n) => n.addEventListener('click', async (ev) => {
        const v = caricati.find((x) => x.id === n.dataset.car);
        if (ev.target.closest('[data-car-menu]')) { const pop = n.querySelector('.ce-car-pop'); l.querySelectorAll('.ce-car-pop').forEach((x) => { if (x !== pop) x.hidden = true; }); pop.hidden = !pop.hidden; return; }
        const az = ev.target.closest('[data-car-az]')?.dataset.carAz;
        try {
          if (az === 'rinomina') { const nome = prompt(tr('d.nuovo_nome'), v.nome); if (nome?.trim()) { await api(`/api/caricati/rinomina?id=${enc(v.id)}&nome=${enc(nome.trim())}`, { method: 'POST' }); await leggiCaricati(); } return; }
          if (az === 'elimina') { if (confirm(tr('x.carte.elimina_caricati', { x: v.nome }))) { await api(`/api/caricati/elimina?id=${enc(v.id)}`, { method: 'POST' }); await leggiCaricati(); } return; }
          await posa(await nelGioco(n.dataset.img));
        } catch (e) { toast(e.message, true); }
      }));
    }
    l.querySelectorAll('[data-img][draggable]').forEach((n) => n.addEventListener('dragstart', (ev) => { ev.dataTransfer.setData('application/x-reiner-img', n.dataset.img); ev.dataTransfer.effectAllowed = 'copy'; }));
    const lv = l.querySelector('[data-livelli]');
    if (lv) {
      const L = () => ver().elementi, linea = l.querySelector('[data-liv-linea]');
      lv.addEventListener('click', (ev) => {
        const li = ev.target.closest('[data-liv]'); if (!li) return;
        const e = el(li.dataset.liv);
        if (ev.target.closest('[data-liv-occhio]')) { prima(); e.nascosto = !e.nascosto; tutto(); return; }
        if (ev.target.closest('[data-liv-lucchetto]')) { prima(); e.bloccato = !e.bloccato; tutto(); return; }
        if (ev.shiftKey || ev.ctrlKey || ev.metaKey) { if (!sel) sel = e.id; else if (sel === e.id) { sel = [...piu][0] || null; piu.delete(sel); } else if (piu.has(e.id)) piu.delete(e.id); else piu.add(e.id); }
        else { sel = e.id; piu = new Set(); }
        // senza ridisegnare la lista: il doppio clic per rinominare deve trovare la stessa riga
        lv.querySelectorAll('[data-liv]').forEach((r) => r.classList.toggle('attivo', r.dataset.liv === sel || piu.has(r.dataset.liv)));
        destraPaint(); disegnaTela();
      });
      lv.addEventListener('dblclick', (ev) => {
        const n = ev.target.closest('.ce-liv-nome'); if (!n) return;
        const e = el(n.closest('[data-liv]').dataset.liv);
        const i = Object.assign(document.createElement('input'), { value: nomeLiv(e), className: 'ce-liv-input' });
        n.replaceWith(i); i.focus(); i.select();
        let fatto = false;
        const fine = (salva) => { if (fatto) return; fatto = true; if (salva && i.value.trim() && i.value.trim() !== nomeLiv(e)) { prima(); e.nome = i.value.trim().slice(0, 60); } sinistraPaint(); };
        i.addEventListener('keydown', (k) => { k.stopPropagation(); if (k.key === 'Enter') fine(true); if (k.key === 'Escape') fine(false); });
        i.addEventListener('blur', () => fine(true));
      });
      trascinaLivelli(lv, linea, { elenco: L, fissi: (l_) => (l_[0]?.id === 'base' && l_[0].bloccato ? [l_[0]] : []), cambia: (nuovo) => { prima(); ver().elementi = nuovo; tutto(); } });
    }
    const c = l.querySelector('[data-cerca-lib]');
    c?.addEventListener('input', () => { const v = c.value.trim().toLowerCase(); l.querySelectorAll('[data-q]').forEach((b) => { b.hidden = Boolean(v) && !b.dataset.q.includes(v); }); });
    l.querySelectorAll('[data-costo]').forEach((b) => b.addEventListener('click', () => {
      prima();
      const x = d().costo.find((c_) => c_.simbolo === b.dataset.costo);
      if (x) x.n = Math.min(9, (x.n || 1) + 1); else d().costo.push({ simbolo: b.dataset.costo, n: 1 });
      if (!ver().elementi.some((e) => e.tipo === 'costo')) ver().elementi.push({ id: `costo-${Date.now().toString(36)}`, tipo: 'costo', x: 24, y: 24, w: 420, h: 100 });
      tutto();
    }));
    // M76.4: un materiale per volta, sotto a tutto. shortcut: l'immagine (512 px) si allarga a tutta la carta; se sulle plance grandi sgrana, va ripetuta
    l.querySelectorAll('[data-materiale]').forEach((b) => b.addEventListener('click', () => {
      prima();
      const v = ver(), via = v.elementi.filter((e) => e.id !== 'materiale'), dopoBase = via[0]?.id === 'base' && via[0].bloccato ? 1 : 0;
      via.splice(dopoBase, 0, { id: 'materiale', tipo: 'immagine', src: `/componenti/interfacce/materiali/${b.dataset.materiale}`, x: 0, y: 0, w: Wc(), h: Hc(), bloccato: true });
      v.elementi = via; tutto();
    }));
    l.querySelectorAll('[data-risorsa]').forEach((b) => b.addEventListener('click', () => aggiungi({ tipo: 'immagine', src: `/componenti/risorse/${b.dataset.risorsa}`, x: 275, y: 400, w: 80, h: 80, adatta: 'intera' })));
  };
  const collegaDestra = (r) => {
    r.querySelector('[data-questa-carta]')?.addEventListener('click', () => { tutteProp = false; destraPaint(); });
    r.querySelector('[data-due-facce]')?.addEventListener('change', (ev) => {
      prima();
      if (ev.target.checked) prog.retro = { attiva: 0, versioni: [copia(prog.versioni[prog.attiva])], dati: { ...copia(DATI0), nome: prog.dati.nome, illustrazione: '' } };
      else { delete prog.retro; faccia = 'fronte'; }
      sel = null; tutto();
    });
    const e = sel && el(sel);
    r.querySelectorAll('textarea:not([data-json])').forEach(scorciatoieTesto);
    r.querySelectorAll('[data-p]').forEach((i) => i.addEventListener(i.type === 'range' || i.type === 'number' || i.tagName === 'TEXTAREA' ? 'input' : 'change', () => {
      if (!e) return;
      if (!i._fatto) { prima(); i._fatto = true; }
      const k = i.dataset.p;
      e[k] = i.type === 'checkbox' ? i.checked : i.type === 'number' || i.type === 'range' ? Number(i.value) : k === 'peso' || k === 'numeri' ? Number(i.value) : i.value;
      if (k === 'ruolo' && !i.value) delete e.ruolo;
      disegnaTela();
      if (['bloccato', 'opacita', 'bordoW', 'raggio', 'spessore', 'contorno', 'bagliore'].includes(k)) destraPaint();
      if (k === 'soloSePieno') sinistraPaint();
      if (r.matches('[data-barra]') && !['bloccato', 'opacita', 'bordoW', 'raggio', 'spessore', 'contorno', 'bagliore'].includes(k)) destraPaint();   // M54.6: dalla barra si aggiorna anche Proprietà
    }));
    r.querySelectorAll('[data-col]').forEach((b) => b.addEventListener('click', () => { prima(); e.colore = b.dataset.col; tutto(); }));
    r.querySelectorAll('[data-pz]').forEach((s) => s.addEventListener('toggle', () => { if (!e) return; pz[`${e.tipo}:${s.dataset.pz}`] = s.open; localStorage.setItem('reiner.carte.sezioni', JSON.stringify(pz)); }));
    r.querySelectorAll('[data-modotesto]').forEach((b) => b.addEventListener('click', () => { prima(); if (b.dataset.modotesto === 'fisso') delete e.modoTesto; else e.modoTesto = b.dataset.modotesto; tutto(); }));
    r.querySelectorAll('[data-sfondo]').forEach((b) => b.addEventListener('click', () => { prima(); if (b.dataset.sfondo) e.sfondo = b.dataset.sfondo; else delete e.sfondo; tutto(); }));
    r.querySelectorAll('[data-maschera]').forEach((b) => b.addEventListener('click', () => { prima(); e.maschera = b.dataset.maschera; tutto(); }));
    r.querySelectorAll('[data-effcol]').forEach((b) => b.addEventListener('click', () => { prima(); e[b.dataset.effcol] = b.dataset.v; tutto(); }));
    r.querySelectorAll('[data-uc-uguale]').forEach((b) => b.addEventListener('click', () => {
      if (!e.campo) return;
      prima();
      if (e.tipo === 'testo') e.testo = String(d()[e.campo] ?? ''); if (e.tipo === 'immagine') e.src = d()[e.campo] || '';
      delete e.campo; delete e.soloSePieno; tutto();
    }));
    const chiudiUC = () => { barMenu = barMenu.filter((k) => !k.startsWith('uc')); };
    r.querySelectorAll('[data-uc-campo]').forEach((b) => b.addEventListener('click', () => {
      prima(); const v = b.dataset.ucCampo; e.campo = v; if (['badge', 'tratti'].includes(v)) e.soloSePieno = true; chiudiUC(); tutto();
    }));
    r.querySelectorAll('[data-uc-nuova]').forEach((b) => b.addEventListener('click', () => {   // la colonna nasce già piena del valore di oggi, su tutte le carte
      prima();
      const im = e.tipo === 'immagine', nome = nomeStrato(e).slice(0, 40), k = chiaveCampo(nome, mazzo.campi), v = im ? e.src || '' : String(e.testo ?? '');
      mazzo.campi.push({ k, nome, tipo: im ? 'immagine' : 'testo', ...inColl() }); lib.campi = mazzo.campi;
      for (const id of idsRighe()) { progDi(id).dati[k] = v; cambiata(id); }
      e.campo = k; chiudiUC(); salvaMazzo(); tutto();
    }));
    r.querySelector('[data-collega]')?.addEventListener('change', (ev) => {   // M53.1: scollegando, l'elemento tiene quello che mostrava
      prima();
      const v = ev.target.value;
      if (v) { e.campo = v; if (['badge', 'tratti'].includes(v)) e.soloSePieno = true; }   // Design: attiva per default su Badge e Tratti
      else { if (e.tipo === 'testo') e.testo = String(d()[e.campo] ?? ''); if (e.tipo === 'immagine') e.src = d()[e.campo] || ''; delete e.campo; delete e.soloSePieno; }
      tutto();
    });
    const campoDi = (k) => mazzo.campi.find((c) => c.k === k);
    const salvaCampo = () => {
      const nome = r.querySelector('[data-nc-nome]').value.trim().slice(0, 40), tipo = r.querySelector('[data-nc-tipo]').value;
      if (!nome) { toast(tr('d.dai_un_nome_al_campo'), true); return; }
      mazzo.campi.push({ k: chiaveCampo(nome, mazzo.campi), nome, tipo, ...(tipo === 'elenco' ? { valori: [] } : {}), ...inColl() });
      nuovoCampo = false; salvaMazzo(); destraPaint();
      toast(tr('av.campo', { x: nome }));
    };
    r.querySelector('[data-campo-nuovo]')?.addEventListener('click', () => { nuovoCampo = true; destraPaint(); corpo.querySelector('[data-nc-nome]')?.focus(); });
    r.querySelector('[data-nc-annulla]')?.addEventListener('click', () => { nuovoCampo = false; destraPaint(); });
    r.querySelector('[data-nc-salva]')?.addEventListener('click', salvaCampo);
    r.querySelector('[data-nc-nome]')?.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') salvaCampo(); if (ev.key === 'Escape') { nuovoCampo = false; destraPaint(); } });
    r.querySelectorAll('[data-campo-menu]').forEach((b) => b.addEventListener('click', () => { menuCampo = menuCampo === b.dataset.campoMenu ? null : b.dataset.campoMenu; destraPaint(); }));
    r.querySelector('[data-valori-fatto]')?.addEventListener('click', () => { valoriAperti = null; destraPaint(); });
    r.querySelectorAll('[data-campo-az]').forEach((b) => b.addEventListener('click', () => {
      const c = campoDi(menuCampo), az = b.dataset.campoAz;
      menuCampo = null;
      if (az === 'rinomina') { const n = prompt(tr('d.nuovo_nome_del_campo'), c.nome)?.trim().slice(0, 40); if (n) { c.nome = n; salvaMazzo(); } tutto(); return; }
      if (az === 'valori') { valoriAperti = c.k; destraPaint(); corpo.querySelector(`[data-valore-nuovo="${c.k}"]`)?.focus(); return; }
      const n = datiCarte().length;
      if (!confirm(tr('x.carte.elimina_campo_q', { x: c.nome, n }))) { destraPaint(); return; }
      prima();
      for (const v of [...prog.versioni, ...(prog.retro?.versioni || []), ...(mazzo.design?.fronti || [])]) for (const x of v.elementi) if (x.campo === c.k) { if (x.tipo === 'testo') x.testo = String(d()[c.k] ?? ''); else x.src = d()[c.k] || ''; delete x.campo; }
      mazzo.campi.splice(mazzo.campi.indexOf(c), 1);
      salvaMazzo(); tutto();
    }));
    r.querySelectorAll('[data-valore-nuovo]').forEach((i) => i.addEventListener('keydown', (ev) => {
      if (ev.key !== 'Enter') return;
      ev.preventDefault();
      const c = campoDi(i.dataset.valoreNuovo), v = i.value.trim().slice(0, 40);
      if (!v || c.valori.includes(v)) return;
      c.valori.push(v); salvaMazzo(); destraPaint();
      corpo.querySelector(`[data-valore-nuovo="${c.k}"]`)?.focus();
    }));
    r.querySelectorAll('[data-valore-via]').forEach((b) => b.addEventListener('click', () => { campoDi(b.dataset.valoreVia).valori.splice(Number(b.dataset.i), 1); salvaMazzo(); destraPaint(); }));
    r.querySelectorAll('[data-carica-campo]').forEach((b) => {
      const f = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/png,image/jpeg,image/webp', hidden: true });
      b.after(f); b.addEventListener('click', () => f.click());
      leggiFile(f, (src) => { prima(); d()[b.dataset.caricaCampo] = src; tutto(); });
    });
    r.querySelectorAll('[data-togli-campo]').forEach((b) => b.addEventListener('click', () => { prima(); d()[b.dataset.togliCampo] = ''; tutto(); }));
    r.querySelector('[data-col-libero]')?.addEventListener('input', (ev) => { if (!ev.target._fatto) { prima(); ev.target._fatto = true; } e.colore = ev.target.value; disegnaTela(); });
    r.querySelectorAll('[data-bordo]').forEach((b) => b.addEventListener('click', () => { prima(); e.bordo = b.dataset.bordo; if (!e.bordoW) e.bordoW = 4; tutto(); }));
    r.querySelectorAll('[data-tratto]').forEach((b) => b.addEventListener('click', () => { prima(); e.tratto = b.dataset.tratto; if (!e.bordoW) e.bordoW = 4; tutto(); }));
    r.querySelector('[data-ill-sost]')?.addEventListener('click', () => apriSostituisci(sel));
    r.querySelectorAll('[data-allinea]').forEach((b) => b.addEventListener('click', () => { prima(); e.allinea = b.dataset.allinea; tutto(); }));
    r.querySelectorAll('[data-dir]').forEach((b) => b.addEventListener('click', () => { prima(); e.dir = b.dataset.dir; tutto(); }));
    r.querySelectorAll('[data-variante]').forEach((b) => b.addEventListener('click', () => { prima(); Object.assign(e, { variante: b.dataset.variante }, b.dataset.variante === 'doppia' ? { puntaI: 'triangolo', puntaF: 'triangolo' } : {}); tutto(); }));
    const fs_ = r.querySelector('[data-file-sost]');
    if (fs_) { r.querySelector('[data-sostituisci]').addEventListener('click', () => apriSostituisci(sel)); leggiFile(fs_, (src) => { prima(); e.src = src; tutto(); }); }
    r.querySelectorAll('[data-d]').forEach((i) => i.addEventListener('input', () => {
      if (!i._fatto) { prima(); i._fatto = true; }
      d()[i.dataset.d] = i.type === 'number' ? (i.value === '' ? '' : Number(i.value)) : i.value;
      disegnaTela(); testa();
    }));
    // M57.3 tipi di colonna (Icone, Icona, Sì/No, Colore): lo stesso testo della tavola Dati, «2 legno + 1 pietra»
    r.querySelectorAll('[data-dt]').forEach((i) => i.addEventListener('change', () => {
      const c = mazzo.campi.find((x) => x.k === i.dataset.dt);
      if (!c) return;
      prima(); d()[c.k] = valoreDaTesto(c, i.value, lib); i.value = testoCella(c, d()[c.k], lib);
      disegnaTela(); testa();
    }));
    r.querySelectorAll('[data-g]').forEach((i) => i.addEventListener(i.tagName === 'SELECT' || i.type === 'checkbox' ? 'change' : 'input', () => {
      const k = i.dataset.g, c = schema.find((y) => y.k === k);
      if (i.dataset.json !== undefined) {
        const t = i.value.trim();
        try { d().gioco[k] = t ? JSON.parse(t) : copia(c.vuoto); i.classList.remove('err'); } catch { i.classList.add('err'); return; }
        if (t && (c.tipo === 'lista') !== Array.isArray(d().gioco[k])) { i.classList.add('err'); return; }
      } else d().gioco[k] = i.type === 'checkbox' ? i.checked : c.tipo === 'numero' ? Number(i.value) || 0 : i.value;
      i.closest('.ce-g')?.classList.remove('vuoto');
    }));
    r.querySelectorAll('[data-costo-n]').forEach((i) => i.addEventListener('input', () => { d().costo[Number(i.dataset.costoN)].n = Number(i.value) || 1; disegnaTela(); }));
    r.querySelectorAll('[data-costo-via]').forEach((b) => b.addEventListener('click', () => { prima(); d().costo.splice(Number(b.dataset.costoVia), 1); tutto(); }));
    r.querySelector('[data-apri-costi]')?.addEventListener('click', () => { schedaSx = 'elementi'; elSeg = 'costi'; sinistraPaint(); corpo.querySelector('[data-cerca-lib]')?.focus(); });
    r.querySelectorAll('[data-stat-on]').forEach((i) => i.addEventListener('change', () => { prima(); d()[i.dataset.statOn].on = i.checked; tutto(); }));
    r.querySelectorAll('[data-stat-v]').forEach((i) => i.addEventListener('input', () => { d()[i.dataset.statV].v = Number(i.value) || 0; disegnaTela(); }));
    const fi = r.querySelector('[data-file-ill]');
    if (fi) { r.querySelector('[data-carica-ill]')?.addEventListener('click', () => fi.click()); leggiFile(fi, (src) => mettiIll(src)); }
    r.querySelector('[data-togli-ill]')?.addEventListener('click', () => { prima(); d().illustrazione = ''; delete d().ritaglio; taglio = null; tutto(); });
    r.querySelector('[data-aggiorna-tutte]')?.addEventListener('click', async (ev) => {
      const b = ev.currentTarget, t = ver().template;
      const tutti = Object.values({ ...base.progetti, ...(prog.id ? { [prog.id]: prog } : {}) }).filter((p) => deck() || p.versioni?.[p.attiva]?.template === t);   // M53.2: coi design del mazzo, tutte
      if (!tutti.length) { toast(tr('d.nessuna_carta_salvata_con_questo_templat')); return; }
      b.disabled = true;
      try {
        await api(`/api/carte-editor/mazzo?g=${enc(g)}`, { method: 'POST', body: JSON.stringify(mazzo) });
        let n = 0;
        for (const p of tutti) {
          b.textContent = tr('x.carte.aggiorno', { i: ++n, n: tutti.length });
          const v = verDi(p), immagine = await rasterizza(svgCarta(v.elementi, p.dati, palDi(v, p.dati), { ...lib, esporta: true }, { formato: v.formato }), pxDi(v));
          await api(`/api/carte-editor/salva?g=${enc(g)}`, { method: 'POST', body: JSON.stringify({ progetto: p, dati: datiPer(p), immagine }) });
        }
        toast(tr('av.palette', { n: tutti.length }));
      } catch (e) { toast(e.message, true); }
      b.disabled = false; b.textContent = tr('x.carte.aggiorna_salvate', { x: parola(2) });
    });
    r.querySelector('[data-cpv]')?.addEventListener('change', (ev) => {
      prima();
      const t = ver().template;
      mazzo.coloriPer = mazzo.coloriPer || {};
      if (ev.target.checked) mazzo.coloriPer[t] = { campo: r.querySelector('[data-cpv-campo]').value, valori: {} }; else delete mazzo.coloriPer[t];
      salvaMazzo(); tutto();
    });
    r.querySelector('[data-cpv-campo]')?.addEventListener('change', (ev) => { prima(); mazzo.coloriPer[ver().template] = { campo: ev.target.value, valori: {} }; salvaMazzo(); tutto(); });
    r.querySelector('[data-cpv-tutti]')?.addEventListener('click', () => { tuttiValori = !tuttiValori; destraPaint(); });
    r.querySelectorAll('[data-cpv-val]').forEach((i) => i.addEventListener('input', () => {
      if (!i._fatto) { prima(); i._fatto = true; }
      const cp = mazzo.coloriPer[ver().template], v = i.dataset.cpvVal;
      cp.valori[v] = { ...(cp.valori[v] || {}), [i.dataset.cpvK]: i.value };
      i.classList.add('mio'); disegnaTela(); salvaMazzo();
    }));
    r.querySelectorAll('[data-pal]').forEach((i) => i.addEventListener('input', () => { const t = ver().template; mazzo.palette[t] = { ...(mazzo.palette[t] || {}), [i.dataset.pal]: i.value }; disegnaTela(); }));
  };
  const vistaCarta = () => {
    corpo.innerHTML = `<aside class="ce-sx" data-sx-box></aside>
      <section class="ce-centro"><div class="ce-striscia" data-striscia hidden></div><div class="ce-tela" data-tela></div><div class="ce-campi" data-campi hidden></div><div class="ce-barra" data-barra hidden></div><div class="ce-minibarra" data-minibarra role="toolbar" aria-label="${tr('d.elemento')}" hidden></div><div class="ce-pillola" data-pillola hidden></div>
        <div class="ce-zoom"><div class="ce-facce" data-facce hidden></div><div class="ce-nav" data-nav hidden></div><div class="dv-box" data-vista-box></div><button class="btn ghost small icon" data-zoom="-25" aria-label="${tr('d.riduci')}">−</button><button type="button" class="btn ghost small mono ce-zoom-v" data-zoom-v aria-pressed="${zoomFit}" title="${tr('d.adatta_alla_finestra')}">${zoom}%</button><button class="btn ghost small icon" data-zoom="25" aria-label="${tr('d.ingrandisci')}">+</button></div></section>
      <aside class="ce-dx" data-dx></aside>
      <button type="button" class="ce-linguetta" data-pannello="sx"></button><button type="button" class="ce-linguetta" data-pannello="dx"></button>`;
    corpo.querySelectorAll('[data-pannello]').forEach((b) => b.addEventListener('click', () => giraPannello(b.dataset.pannello)));
    new ResizeObserver(() => { if (ridisegno) return; ridisegno = requestAnimationFrame(() => { ridisegno = 0; if (zoomFit && zoomAdatto() !== zoom) disegnaTela(); else etichetteCampi(); }); }).observe(corpo.querySelector('.ce-centro'));
    sinistraPaint(); destraPaint();
    { const cc = corpo.querySelector('.ce-centro'), zb = cc.querySelector('.ce-zoom'); cc.addEventListener('scroll', () => { zb.style.translate = `${cc.scrollLeft}px 0`; }, { passive: true }); }   // richiesta 35: la colonna è larga quanto il centro; con la tela più larga (200%) la pillola segue lo scorrimento e resta in basso a destra
    const host = corpo.querySelector('[data-tela]');
    disegnaTela(); suTela(host);
    // M47.4: si trascinano sulla carta le immagini di Caricati, di Risorse o del computer; cadono dove si rilasciano
    const bersaglio = (e) => { const gg = svgEl_?.querySelector('[data-guide]'); if (gg) gg.innerHTML = e ? `<rect x="${e.x}" y="${e.y}" width="${e.w}" height="${e.h}" rx="${e.raggio || 0}" fill="none" stroke="#0A7B63" stroke-width="${400 / zoom}" stroke-dasharray="${1200 / zoom} ${800 / zoom}"/>` : ''; };
    // M58.4: una colonna trascinata da Elementi › Colonne: sopra un elemento adatto lo collega, sul vuoto ne crea uno dove si rilascia
    const colIn = (ev) => { const k = ev.dataTransfer.getData('application/x-reiner-colonna') || colTrascinata; return k; };
    let colTrascinata = '';
    corpo.addEventListener('dragstart', (ev) => { const b = ev.target.closest?.('[data-col-el]'); colTrascinata = b ? b.dataset.colEl : ''; });
    corpo.addEventListener('dragend', () => { colTrascinata = ''; });
    host.addEventListener('dragover', (ev) => {
      if (!svgEl_ || !ev.dataTransfer.types.includes('application/x-reiner-colonna')) return;
      ev.preventDefault(); ev.dataTransfer.dropEffect = 'copy';
      const s = doveColonna(colIn(ev), aPunto(ev)); bersaglio(s && s.box);
    });
    host.addEventListener('drop', (ev) => {
      if (!ev.dataTransfer.types.includes('application/x-reiner-colonna')) return;
      ev.preventDefault(); ev.stopImmediatePropagation(); bersaglio(null);
      colonnaSullaCarta(colIn(ev), aPunto(ev));
    });
    host.addEventListener('dragover', (ev) => { const t = ev.dataTransfer.types; if (svgEl_ && (t.includes('application/x-reiner-img') || t.includes('Files'))) { ev.preventDefault(); ev.dataTransfer.dropEffect = 'copy'; bersaglio(riquadroIn(aPunto(ev))); } });
    host.addEventListener('dragleave', (ev) => { if (!host.contains(ev.relatedTarget)) bersaglio(null); });
    host.addEventListener('drop', async (ev) => {
      ev.preventDefault();
      bersaglio(null);
      const p = aPunto(ev), url = ev.dataTransfer.getData('application/x-reiner-img'), f = ev.dataTransfer.files[0], dentro = riquadroIn(p);
      try {
        const src = url ? await nelGioco(url) : f && /^image\/(png|jpeg|webp)$/.test(f.type) ? await caricaImmagine(f) : null;
        if (src && dentro) await mettiIll(src);
        else if (src) await posa(src, p);
      } catch (e) { toast(e.message, true); }
    });
    corpo.querySelector('[data-nav]').addEventListener('click', (ev) => {
      if (ev.target.closest('[data-nav-esci]')) { impostaModo('design'); return; }
      const b = ev.target.closest('[data-nav-va]'), nav = ev.currentTarget;
      if (!b) return;
      const ids = JSON.parse(nav.dataset.ids || '[]').filter((x) => x !== '__questa'), i = ids.indexOf(prog.id);
      const id = ids[i < 0 ? 0 : i + Number(b.dataset.navVa)];
      if (!id || id === prog.id) return;
      sessionStorage.setItem('reiner.carte.modo', modo); if (designSel) sessionStorage.setItem('reiner.carte.design', designSel);
      location.hash = `#/crea/2d/carte/${enc(g)}/${enc(id)}`;
    });
    /* M57.8b (richiesta 35 §5): zoom attorno a un punto (puntatore o centro), menu sul numero, Ctrl+rotella, barra spaziatrice per spostarsi */
    const centro = corpo.querySelector('.ce-centro'), SCALA = [10, 15, 25, 33, 50, 67, 75, 100, 125, 150, 200, 300, 400];
    const zoomA = (z, px, py) => {
      const r = svgEl_?.getBoundingClientRect(), cr = centro.getBoundingClientRect();
      px ??= cr.left + cr.width / 2; py ??= cr.top + cr.height / 2;
      const fx = r ? (px - r.left) / r.width : 0.5, fy = r ? (py - r.top) / r.height : 0.5;
      zoomFit = false; zoom = Math.max(10, Math.min(400, Math.round(z)));
      if (!oggetto()) { localStorage.setItem('reiner.carte.zoom.modo', 'manuale'); localStorage.setItem('reiner.carte.zoom', Math.max(50, Math.min(200, zoom))); }   // le plance si aprono sempre adattate
      const v = corpo.querySelector('[data-zoom-v]'); v.setAttribute('aria-pressed', 'false'); v.textContent = `${zoom}%`;
      disegnaTela();
      const r2 = svgEl_.getBoundingClientRect();
      centro.scrollLeft += r2.left + fx * r2.width - px; centro.scrollTop += r2.top + fy * r2.height - py;
    };
    const adatta = () => { zoomFit = true; corpo.querySelector('[data-zoom-v]').setAttribute('aria-pressed', 'true'); localStorage.removeItem('reiner.carte.zoom.modo'); disegnaTela(); };
    const passoZoom = (su) => (su ? SCALA.find((x) => x > zoom) ?? 400 : [...SCALA].reverse().find((x) => x < zoom) ?? 10);
    corpo.querySelector('[data-zoom-v]').addEventListener('click', (ev) => {
      const p = menuPop(ev.currentTarget, `<div class="fg-menu" role="menu"><button type="button" role="menuitem" data-zm="adatta">${tr('d.adatta_alla_finestra')} <kbd>${tr('x.carte.maiusc_1')}</kbd></button><button type="button" role="menuitem" data-zm="larghezza">${tr('d.adatta_alla_larghezza')}</button><hr>${[50, 100, 200].map((z) => `<button type="button" role="menuitem" data-zm="${z}">${z}%${z === 100 ? ` <kbd>${tr('x.carte.ctrl_0')}</kbd>` : ''}</button>`).join('')}<hr><button type="button" role="menuitemcheckbox" aria-checked="${griglia}" data-zm="griglia">${griglia ? '✓ ' : ''}${tr('x.carte.griglia_5')}</button></div>`, 220);
      p.addEventListener('click', (e2) => {
        const k = e2.target.closest('[data-zm]')?.dataset.zm; if (!k) return;
        chiudiPopover();
        if (k === 'adatta') adatta();
        else if (k === 'larghezza') zoomA(zoomAdatto(true));
        else if (k === 'griglia') { griglia = !griglia; localStorage.setItem('reiner.carte.griglia', griglia ? '1' : '0'); disegnaTela(); }
        else zoomA(Number(k));
      });
    });
    centro.addEventListener('wheel', (ev) => {   // Ctrl+rotella (e il pizzico del trackpad) attorno al puntatore; la rotella da sola scorre
      if (!(ev.ctrlKey || ev.metaKey)) return;
      ev.preventDefault(); zoomA(zoom * Math.exp(-ev.deltaY * 0.0025), ev.clientX, ev.clientY);
    }, { passive: false });
    let spazio = false, trascina = null;
    const tastiZoom = (ev) => {
      if (!page.isConnected) { document.removeEventListener('keydown', tastiZoom); document.removeEventListener('keyup', tastiZoom); return; }
      if (vista !== 'carta' || ev.target.closest?.('input, textarea, select, [contenteditable]')) return;
      if (ev.code === 'Space') { if (ev.type === 'keydown') ev.preventDefault(); spazio = ev.type === 'keydown'; centro.classList.toggle('ce-mano', spazio); return; }
      if (ev.type !== 'keydown') return;
      if (ev.shiftKey && ev.code === 'Digit1' && !ev.ctrlKey && !ev.metaKey) { ev.preventDefault(); adatta(); }
      else if ((ev.ctrlKey || ev.metaKey) && ev.key === '0') { ev.preventDefault(); zoomA(100); }
      else if ((ev.ctrlKey || ev.metaKey) && ['+', '='].includes(ev.key)) { ev.preventDefault(); zoomA(passoZoom(true)); }
      else if ((ev.ctrlKey || ev.metaKey) && ev.key === '-') { ev.preventDefault(); zoomA(passoZoom(false)); }
    };
    document.addEventListener('keydown', tastiZoom); document.addEventListener('keyup', tastiZoom);
    centro.addEventListener('pointerdown', (ev) => {   // con la barra spaziatrice tenuta si sposta la vista, non si seleziona
      if (!spazio && ev.button !== 1) return;
      ev.preventDefault(); ev.stopPropagation();
      trascina = { x: ev.clientX, y: ev.clientY, l: centro.scrollLeft, t: centro.scrollTop }; centro.setPointerCapture(ev.pointerId); centro.classList.add('ce-mano-giu');
    }, true);
    centro.addEventListener('pointermove', (ev) => { if (!trascina) return; centro.scrollLeft = trascina.l - (ev.clientX - trascina.x); centro.scrollTop = trascina.t - (ev.clientY - trascina.y); });
    centro.addEventListener('pointerup', () => { trascina = null; centro.classList.remove('ce-mano-giu'); });
    corpo.querySelectorAll('[data-zoom]').forEach((b) => b.addEventListener('click', () => zoomA(passoZoom(Number(b.dataset.zoom) > 0))));
    corpo.querySelector('[data-barra]').addEventListener('input', (ev) => {   // M57.8b: il testo della casella
      if (!ev.target.matches('[data-cas-testo]')) return;
      const e = sel && el(sel); if (!e || casella() == null) return;
      if (!ev.target._fatto) { prima(); ev.target._fatto = true; }
      const sp = ((e.speciali ||= {})[casella()] ||= {});
      if (ev.target.value) sp.testo = ev.target.value; else delete sp.testo;
      if (!Object.keys(sp).length) delete e.speciali[casella()];
      disegnaTela();
    });
    corpo.querySelector('[data-barra]').addEventListener('input', (ev) => {   // M54.6: Regola dell'immagine
      const k = ev.target.dataset.barReg, e = sel && el(sel);
      if (!k || !e) return;
      if (!ev.target._fatto) { prima(); ev.target._fatto = true; }
      e.regola = { ...e.regola, [k]: Number(ev.target.value) };
      ev.target.closest('label').querySelector('.mono').textContent = ev.target.value;
      disegnaTela();
    });
    const suBarra = (ev) => {
      if (ev.target.closest('[data-bar-tutte]')) { barMenu = []; tutteProp = true; destraPaint(); if (stretta()) { flott = true; pannelli(); disegnaTela(); } else if (pannello.dx) giraPannello('dx'); else disegnaTela(); return; }
      const cb = ev.target.closest('[data-cas-col], [data-cas-esci]'), ec = sel && el(sel);   // M57.8b: la casella
      if (cb && ec && casella() != null) {
        if (cb.dataset.casEsci !== undefined) { cas = null; tutto(); return; }
        prima(); const sp = ((ec.speciali ||= {})[casella()] ||= {});
        if (cb.dataset.casCol) sp.colore = cb.dataset.casCol; else delete sp.colore;
        if (!Object.keys(sp).length) delete ec.speciali[casella()];
        tutto(); return;
      }
      const b = ev.target.closest('[data-bar-tog], [data-bar-set], [data-bar-mis], [data-bar-carta], [data-bar-multi], [data-bar-reg-via], [data-bar-piu]'), e = sel && el(sel);
      if (b && e) {   // M54.6: i comandi della barra che Proprietà non ha
        const ds = b.dataset;
        prima();
        if (ds.barTog) { if (e[ds.barTog]) delete e[ds.barTog]; else e[ds.barTog] = true; }
        if (ds.barSet) { if (ds.v) e[ds.barSet] = ds.v; else delete e[ds.barSet]; }
        if (ds.barPiu) { const [k, a, b2, dd] = ds.barPiu.split('|').map((x, i) => (i ? Number(x) : x)); e[k] = Math.max(a, Math.min(b2, (Number(e[k]) || a) + dd)); }
        if (ds.barMis) e.misura = Math.max(6, Math.min(200, (e.misura || 24) + Number(ds.barMis)));
        if (ds.barRegVia !== undefined) delete e.regola;
        if (ds.barCarta) Object.assign(e, { sx: { x: 0 }, cx: { x: (Wc() - e.w) / 2 }, dx: { x: Wc() - e.w }, su: { y: 0 }, cy: { y: (Hc() - e.h) / 2 }, giu: { y: Hc() - e.h } }[ds.barCarta]);
        if (ds.barMulti) {
          const L = ver().elementi, tutti = L.filter((x) => x.id === sel || piu.has(x.id)), m = ds.barMulti;
          const x0 = Math.min(...tutti.map((x) => x.x)), y0 = Math.min(...tutti.map((x) => x.y)), x1 = Math.max(...tutti.map((x) => x.x + x.w)), y1 = Math.max(...tutti.map((x) => x.y + x.h));
          const mobili = tutti.filter((x) => !x.bloccato);
          if (m === 'sx') mobili.forEach((x) => { x.x = x0; }); if (m === 'dx') mobili.forEach((x) => { x.x = x1 - x.w; }); if (m === 'cx') mobili.forEach((x) => { x.x = (x0 + x1 - x.w) / 2; });
          if (m === 'su') mobili.forEach((x) => { x.y = y0; }); if (m === 'giu') mobili.forEach((x) => { x.y = y1 - x.h; }); if (m === 'cy') mobili.forEach((x) => { x.y = (y0 + y1 - x.h) / 2; });
          if (m === 'dist-o' || m === 'dist-v') {   // spazi uguali tra il primo e l'ultimo
            const [p, l] = m === 'dist-o' ? ['x', 'w'] : ['y', 'h'], o = [...tutti].sort((a, b) => a[p] - b[p]), vuoto = ((m === 'dist-o' ? x1 - x0 : y1 - y0) - o.reduce((n, x) => n + x[l], 0)) / (o.length - 1);
            let c = o[0][p]; for (const x of o) { if (!x.bloccato) x[p] = c; c = x[p] + x[l] + vuoto; }
          }
          if (m === 'duplica') { const nuovi = tutti.map((x, i) => ({ ...copia(x), id: `${x.tipo}-${Date.now().toString(36)}${i}`, x: x.x + 16, y: x.y + 16 })); L.push(...nuovi); sel = nuovi[0].id; piu = new Set(nuovi.slice(1).map((x) => x.id)); }
          if (m === 'elimina') { ver().elementi = L.filter((x) => !tutti.includes(x)); sel = null; piu = new Set(); }
        }
        tutto(); return;
      }
      const a = ev.target.closest('[data-az]')?.dataset.az;
      if (!a || !e) return;
      if (a === 'stile') { pennello = ev.detail >= 2 ? { da: e.id, stile: stileDi(e), tipo: e.tipo, fisso: true } : pennello ? null : { da: e.id, stile: stileDi(e), tipo: e.tipo, fisso: false }; disegnaTela(); return; }
      prima();
      const L = ver().elementi, i = L.indexOf(e);
      if (a === 'duplica') { const c = { ...copia(e), id: `${e.tipo}-${Date.now().toString(36)}`, x: e.x + 16, y: e.y + 16, campo: e.campo }; L.splice(i + 1, 0, c); sel = c.id; }
      const minimo = L[0]?.id === 'base' && L[0].bloccato && e !== L[0] ? 1 : 0;
      if (['avanti', 'indietro', 'primo', 'fondo'].includes(a)) riordina(L, [e.id], a, minimo);
      if (a === 'blocca') e.bloccato = !e.bloccato;
      if (a === 'elimina') { L.splice(i, 1); sel = null; }
      tutto();
    };
    corpo.querySelector('[data-barra]').addEventListener('click', suBarra);
    corpo.querySelector('[data-minibarra]').addEventListener('click', (ev) => suMiniBarra(ev, suBarra));
    corpo.querySelector('[data-pillola]').addEventListener('click', (ev) => {
      const va = ev.target.closest('[data-pl-va]');
      if (va) { vaiCarta(Number(va.dataset.plVa)); return; }
      if (ev.target.closest('[data-pl-nome]')) { const dt = corpo.querySelector('[data-barra] details[data-bm="uc"]'); if (dt) { dt.open = true; dt.querySelector('summary')?.focus(); } }
    });
  };

  /* --- vista Mazzo --- */
  let misura = Number(localStorage.getItem('reiner.carte.misura')) || 180, filtroQ = '', filtroTipo = '', filtroCosto = '';
  const salvaMazzo = (() => { let t; const invia = () => api(`/api/carte-editor/mazzo?g=${enc(g)}`, { method: 'POST', body: JSON.stringify(mazzo) }); const s = () => { clearTimeout(t); t = setTimeout(() => invia().catch((e) => toast(e.message, true)), 400); };
    s.ora = () => { clearTimeout(t); return invia().catch((e) => toast(e.message, true)); };   // M57.8b: prima di cambiare pagina (vaiColl riapre l'editor)
    return s; })();
  const vistaMazzoPaint = () => {
    const carte = base.carte;
    const ordine = [...mazzo.ordine.filter((id) => carte.some((c) => c.id === id)), ...carte.map((c) => c.id).filter((id) => !mazzo.ordine.includes(id))];
    mazzo.ordine = ordine;
    mazzo.gruppi = mazzo.gruppi.map((gr) => ({ ...gr, ids: gr.ids.filter((id) => ordine.includes(id)) })).filter((gr) => gr.ids.length > 1);
    const costiDi = (c) => (base.progetti[c.id]?.dati?.costo || []).map((x) => x.simbolo).concat(c.costo || []);
    const tipi = [...new Set(carte.map((c) => c.tipo).filter(Boolean))], simboli = [...new Set(carte.flatMap(costiDi))];
    const visibile = (c) => !nascoste.has(c.id) && (!filtroQ || c.nome.toLowerCase().includes(filtroQ)) && (!filtroTipo || c.tipo === filtroTipo) && (!filtroCosto || costiDi(c).includes(filtroCosto));
    const carta = (c) => `<div class="ce-mz-carta hov-host${sceltiMz.has(c.id) ? ' scelta' : ''}" draggable="true" data-mz="${esc(c.id)}" aria-selected="${sceltiMz.has(c.id)}" title="${tr('d.doppio_clic_per_aprirla')}"${visibile(c) ? '' : ' hidden'}>${hovAzioni(['duplica', 'elimina'], c.nome)}<div class="ce-mini-img">${c.immagine ? `<img src="${raw(g, c.immagine)}&w=480" alt="" draggable="false">` : `<span>${esc(c.nome)}</span>`}${c.retro ? `<img class="ce-retro" src="${raw(g, c.retro)}&w=480" alt="${tr('d.retro')}" draggable="false"><span class="ce-badge-2" title="${tr('d.due_facce')}">2</span>` : ''}</div><span class="ce-badge mono">×${c.copie}</span><b>${esc(c.nome)}</b></div>`;
    const visti = new Set();
    let html = '';
    for (const id of ordine) {
      if (visti.has(id)) continue;
      const gr = mazzo.gruppi.find((x) => x.ids.includes(id));
      if (gr) {
        const ids = ordine.filter((x) => gr.ids.includes(x));
        ids.forEach((x) => visti.add(x));
        const n = ids.reduce((s, x) => s + (carte.find((c) => c.id === x)?.copie || 1), 0);
        const gi = mazzo.gruppi.indexOf(gr);
        html += `<section class="ce-mz-gruppo${gr.chiuso ? ' chiuso' : ''}"><header><button class="ce-freccia" data-gr-chiudi="${gi}" aria-label="${gr.chiuso ? tr('x.carte.apri_gruppo') : tr('x.carte.comprimi_gruppo')}" aria-expanded="${!gr.chiuso}">${gr.chiuso ? '▸' : '▾'}</button><input value="${esc(gr.nome)}" data-gr-nome="${gi}" aria-label="${tr('d.nome_del_gruppo')}"><span class="mono">· ${n}</span></header>${gr.chiuso ? '' : `<div class="ce-mz-righe">${ids.map((x) => carta(carte.find((c) => c.id === x))).join('')}</div>`}</section>`;
      } else { visti.add(id); html += carta(carte.find((c) => c.id === id)); }
    }
    // M51.6: in testa il dorso del mazzo (aspetto.json carte.dorso), con Cambia dorso: libreria o immagine caricata
    const dorsoUrl = riservaDorso()?.src || (base.dorso ? (base.dorso.startsWith('res://') ? `/${base.dorso.slice(6)}` : raw(g, `digital/${base.dorso}`)) : '');
    if (!galleriaBox?.isConnected) return;
    galleriaBox.innerHTML = `<section class="ce-mazzo"><div class="ce-mz-dorso"><div class="ce-dorso-img">${dorsoUrl ? `<img src="${esc(dorsoUrl)}" alt="${tr('d.dorso_del_mazzo')}">` : `<span>${tr('d.nessun_dorso')}</span>`}</div><div><b>${tr('d.dorso_del_mazzo')}</b><p class="hint">${tr('d.sul_retro_delle_carte_a_una_faccia_in_gi')}</p><button type="button" class="btn ghost small" data-cambia-dorso>${tr('d.cambia_dorso')}</button>${((n) => (n ? ` <button type="button" class="btn small" data-genera-retri title="${tr('d.il_retro_coi_campi_di_ogni_carta_per_le_')}">${n === 1 ? tr('x.carte.genera_retri_1', { n }) : tr('x.carte.genera_retri_n', { n })}</button>` : ''))(generando ? 0 : retriDaFare().length)}</div></div><div class="row ce-mz-filtri"><input class="pill" type="search" placeholder="${tr('d.cerca')}" aria-label="${tr('d.cerca_nel_mazzo')}" data-mz-q value="${esc(filtroQ)}">
      <select class="pill" data-mz-tipo aria-label="${tr('d.tipo')}"><option value="">${tr('d.tutti_i_tipi')}</option>${tipi.map((t) => `<option${t === filtroTipo ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>
      <select class="pill" data-mz-costo aria-label="${tr('d.costo')}"><option value="">${tr('d.tutti_i_costi')}</option>${simboli.map((t) => `<option value="${esc(t)}"${t === filtroCosto ? ' selected' : ''}>${esc(lib.costi[t]?.nome || t)}</option>`).join('')}</select>
      <span class="spacer"></span><label class="hint">${tr('d.misura')} <input type="range" min="100" max="240" value="${misura}" data-mz-misura></label>
      <span class="mono hint">${tr('regola.n', { n: carte.reduce((s, c) => s + c.copie, 0) })}</span></div>
      <p class="hint">${tr('d.trascina_per_riordinare_trascina_una_car')}</p>
      <div class="ce-mz-griglia" style="--mz:${misura}px">${html || `<div class="mp-vuoto">${tr('d.nessuna_carta_nel_gioco')}</div>`}</div></section>`;
    const sx = galleriaBox;
    sx.querySelector('[data-genera-retri]')?.addEventListener('click', generaRetri);
    hovStrette(sx);
    if (cartaAccesa) { sx.querySelector(`[data-mz="${CSS.escape(cartaAccesa)}"]`)?.classList.add('hov-acceso'); cartaAccesa = null; }
    // M55.5: un posto solo per scegliere i dorsi, la Libreria › Dorsi
    sx.querySelector('[data-cambia-dorso]').addEventListener('click', () => { vista = 'carta'; corpo.innerHTML = ''; sel = null; schedaSx = 'caricati'; libSeg = 'dorsi'; localStorage.setItem('reiner.carte.libreria', 'dorsi'); pannello.sx = false; tutto(); });
    sx.querySelector('[data-mz-q]').addEventListener('input', (e) => { filtroQ = e.target.value.trim().toLowerCase(); sx.querySelectorAll('[data-mz]').forEach((n) => { n.hidden = !visibile(carte.find((c) => c.id === n.dataset.mz)); }); });
    sx.querySelector('[data-mz-tipo]').addEventListener('change', (e) => { filtroTipo = e.target.value; vistaMazzoPaint(); });
    sx.querySelector('[data-mz-costo]').addEventListener('change', (e) => { filtroCosto = e.target.value; vistaMazzoPaint(); });
    sx.querySelector('[data-mz-misura]').addEventListener('input', (e) => { misura = Number(e.target.value); localStorage.setItem('reiner.carte.misura', misura); sx.querySelector('.ce-mz-griglia').style.setProperty('--mz', `${misura}px`); });
    sx.querySelectorAll('[data-gr-chiudi]').forEach((b) => b.addEventListener('click', () => { const gr = mazzo.gruppi[Number(b.dataset.grChiudi)]; gr.chiuso = !gr.chiuso; salvaMazzo(); vistaMazzoPaint(); }));
    sx.querySelectorAll('[data-gr-nome]').forEach((i) => i.addEventListener('change', () => { mazzo.gruppi[Number(i.dataset.grNome)].nome = i.value.trim() || tr('d.gruppo'); salvaMazzo(); }));
    let trascinata = null;
    const zona = (ev, n) => { const r = n.getBoundingClientRect(), fx = (ev.clientX - r.left) / r.width; return fx < 0.25 ? 'prima' : fx > 0.75 ? 'dopo' : 'unisci'; };
    sx.querySelectorAll('[data-mz]').forEach((n) => {
      n.addEventListener('dblclick', (ev) => { if (!ev.target.closest('[data-hov]')) apriInDesign(n.dataset.mz); });
      n.addEventListener('contextmenu', (ev) => { ev.preventDefault(); menuCarta(n, n.dataset.mz); });
      n.addEventListener('click', (ev) => {
        const id = n.dataset.mz, hb = ev.target.closest('[data-hov]');
        if (hb) { if (hb.dataset.hov === 'piu') menuCarta(hb, id); else azioneCarta(hb.dataset.hov, id); return; }
        if (ev.ctrlKey || ev.metaKey || ev.shiftKey) { if (sceltiMz.has(id)) sceltiMz.delete(id); else sceltiMz.add(id); } else sceltiMz = sceltiMz.size === 1 && sceltiMz.has(id) ? new Set() : new Set([id]);
        sx.querySelectorAll('[data-mz]').forEach((m) => { m.classList.toggle('scelta', sceltiMz.has(m.dataset.mz)); m.setAttribute('aria-selected', String(sceltiMz.has(m.dataset.mz))); });
        galleriaScegli?.(id);
      });
      n.addEventListener('dragstart', (ev) => { trascinata = n.dataset.mz; ev.dataTransfer.effectAllowed = 'move'; ev.dataTransfer.setData('text/plain', trascinata); n.classList.add('trascinata'); });
      n.addEventListener('dragend', () => n.classList.remove('trascinata'));
      n.addEventListener('dragover', (ev) => { if (!trascinata || trascinata === n.dataset.mz) return; ev.preventDefault(); n.dataset.zona = zona(ev, n); });
      n.addEventListener('dragleave', () => delete n.dataset.zona);
      n.addEventListener('drop', (ev) => {
        ev.preventDefault();
        const z = zona(ev, n), dove = n.dataset.mz, chi = trascinata || ev.dataTransfer.getData('text/plain');
        delete n.dataset.zona;
        if (!chi || chi === dove) return;
        const o = mazzo.ordine.filter((x) => x !== chi);
        o.splice(o.indexOf(dove) + (z === 'prima' ? 0 : 1), 0, chi);
        mazzo.ordine = o;
        mazzo.gruppi.forEach((gr) => { gr.ids = gr.ids.filter((x) => x !== chi); });
        const gDove = mazzo.gruppi.find((gr) => gr.ids.includes(dove));
        if (gDove) gDove.ids.push(chi);
        else if (z === 'unisci') mazzo.gruppi.push({ nome: carte.find((c) => c.id === dove)?.tipo || tr('d.gruppo'), ids: [dove, chi], chiuso: false });
        salvaMazzo(); vistaMazzoPaint();
      });
    });
  };

  /* --- M57.3: la tavola Dati (foglio.js). Ogni riga è una carta: si modifica il suo progetto, poi si salva da sola 800 ms dopo --- */
  let fg = null, galleriaBox = null;
  const nascoste = new Set(), inAttesa = new Set(), versioneImg = {};
  /** Il progetto della riga: quello aperto in Design, quello salvato, o uno nuovo dalla voce di carte.json (solo in memoria finché non si salva). */
  const progDi = (id) => {
    if (id === (prog.id || '__questa')) return prog;
    if (!base.progetti[id]) { const c = base.carte.find((x) => x.id === id), p = progetto0(c); p.dati.gioco = { ...vuotiGioco(), ...(c?.gioco || {}) }; base.progetti[id] = p; }
    return base.progetti[id];
  };
  const idsRighe = () => { const tutte = base.carte.map((c) => c.id); return [...mazzo.ordine.filter((id) => tutte.includes(id)), ...tutte.filter((id) => !mazzo.ordine.includes(id))].filter((id) => !nascoste.has(id) && (progDi(id).dati.collezione || '') === collAttiva); };
  // l'ordine scritto da una lista della sola collezione attiva tiene in fondo le carte delle altre collezioni
  const ordineIntero = (o) => [...o, ...mazzo.ordine.filter((x) => !o.includes(x))];
  const frontiDesign = () => (deck() ? mazzo.design.fronti : [verDi(prog)]);
  const designRiga = (id) => (id ? verDi(progDi(id)) : frontiDesign()[0]);
  const IMMAGINE_FISSA = (e) => e.tipo === 'immagine' && (e.bloccato || e.id === 'base');
  const nomeStrato = (e) => e.nome || ({ testo: tr('d.riquadro_di_testo'), immagine: tr('d.immagine'), costo: tr('d.icone'), ripeti: tr('d.icona_ripetuta'), stat: tr('d.statistica'), riquadro: tr('d.forma') }[e.tipo] || tipoNome(e.tipo));
  /** Salva una riga: l'immagine rifatta col suo design (i dati cambiano la carta), poi la voce di carte.json. */
  const salvaRiga = async (id, conImmagine = false) => {
    const p = progDi(id);
    const v = verDi(p);
    if (!String(p.dati.nome || '').trim()) throw new Error(tr('x.carte.senza_nome'));
    // M58.16: una carta che c'è già salva subito i dati; l'immagine la rifà rifaiImmagini, in quiete (una carta nuova la deve avere subito)
    const differita = !conImmagine && !id.startsWith('__') && base.carte.some((c) => c.id === id);
    const immagine = differita ? undefined : await rasterizza(svgCarta(v.elementi, p.dati, palDi(v, p.dati), { ...lib, esporta: true }, { formato: v.formato }), pxDi(v));
    const r = await api(`/api/carte-editor/salva?g=${enc(g)}`, { method: 'POST', body: JSON.stringify({ progetto: p, dati: datiPer(p), immagine }) });
    if (differita) { immDaFare.add(r.id); pianificaImm(); }
    p.id = r.id;
    const c = base.carte.find((x) => x.id === r.id);
    // senza immagine nuova la carta tiene quella che aveva (anche nessuna): il percorso del server arriva con l'immagine
    const voce = { id: r.id, nome: p.dati.nome, tipo: p.dati.tipo, testo: p.dati.testo, copie: p.dati.copie, immagine: differita ? c?.immagine : r.immagine, ...(r.retro ? { retro: r.retro } : {}) };
    if (c) Object.assign(c, voce); else base.carte.push(voce);
    base.progetti[r.id] = p === prog ? copia(prog) : p;
    if (!differita) versioneImg[r.id] = Date.now();
    return r.id;
  };
  /* M58.16 («si blocca»): l'immagine della carta (un PNG a 300 dpi, ~130 ms di thread principale) si rifà dopo 1,5 s di quiete, una volta sola
     per tutte le modifiche di fila. Finché non arriva il server segna la carta «immagineDaRifare»: alla prossima apertura si rifà.
     Stampa e Digital aspettano (flushImmagini); uscendo dall'editor si rifanno subito. */
  const immDaFare = new Set();
  let tImm = 0, rifacendo = null;
  const pianificaImm = () => { clearTimeout(tImm); if (immDaFare.size) page.dataset.immagini = 'attesa'; if (immDaFare.size) tImm = setTimeout(() => rifaiImmagini().catch((e) => toast(tr('av.img_carta', { e: e.message }), true)), 1500); };
  const rifaiImmagini = () => (rifacendo ||= (async () => {
    page.dataset.immagini = 'attesa';
    try {
      while (immDaFare.size) {
        if (salvandoRighe || inAttesa.size || salvandoCarta) { await new Promise((ok) => setTimeout(ok, 300)); continue; }
        const [id] = immDaFare; immDaFare.delete(id);
        if (!base.carte.some((c) => c.id === id)) continue;
        try { if (id === prog.id) await salvaCarta(undefined, { immagini: true }); else await salvaRiga(id, true); } catch (e) { immDaFare.add(id); throw e; }
      }
      if (fg && vista === 'mazzo' && page.isConnected) fg.paint();
    } finally { rifacendo = null; page.dataset.immagini = immDaFare.size ? 'attesa' : 'pronte'; }
  })());
  const flushImmagini = async () => { clearTimeout(tImm); await flushRighe(); while (salvandoCarta) await new Promise((ok) => setTimeout(ok, 100)); await rifaiImmagini(); };
  for (const [id, p] of Object.entries(base.progetti || {})) if (p?.immagineDaRifare) { delete p.immagineDaRifare; immDaFare.add(id); }
  page.dataset.immagini = immDaFare.size ? 'attesa' : 'pronte';
  pianificaImm();
  addEventListener('hashchange', function via() { if (location.hash.startsWith(`#/crea/2d/carte/${enc(g)}/`)) return; removeEventListener('hashchange', via); clearTimeout(tImm); rifaiImmagini().catch(() => {}); });
  let salvandoRighe = null, tRighe = 0;
  const nonSalvate = new Set();   // righe che il server non ha preso: «Riprova», la modifica dopo o l'uscita le rimandano
  const riprendi = () => { for (const id of nonSalvate) inAttesa.add(id); nonSalvate.clear(); };
  const salvaRighe = async () => {
    if (salvandoRighe) return salvandoRighe;
    salvandoRighe = (async () => {
      await null;   // M62.26: senza, con niente da salvare il finally azzerava prima dell'assegnazione e salvandoRighe restava una promessa risolta: il ciclo dell'AI editor girava per sempre
      statoSalva('salvo');
      try {
        let guasto = null;   // una riga che non si salva non ferma le altre
        while (inAttesa.size) {
          const [id] = inAttesa; inAttesa.delete(id);
          if (base.carte.some((c) => c.id === id)) try { await salvaRiga(id); nonSalvate.delete(id); } catch (e) { nonSalvate.add(id); guasto ||= e; }
        }
        if (guasto) throw guasto;
        statoSalva('salvato');
        if (fg && vista === 'mazzo') fg.paint();
      } catch (e) { statoSalva('errore', e.message.replace(/^.*?: /, ''), () => { riprendi(); salvaRighe(); }); }
      finally { salvandoRighe = null; }
    })();
    return salvandoRighe;
  };
  const cambiata = (id) => { inAttesa.add(id); riprendi(); statoSalva('salvo'); clearTimeout(tRighe); tRighe = setTimeout(salvaRighe, 800); if (immDaFare.size) pianificaImm(); };
  const flushRighe = async () => { clearTimeout(tRighe); riprendi(); if (inAttesa.size || salvandoRighe) await salvaRighe(); };
  /** Mostra sulla carta: collega la colonna k a uno strato del design, o ne aggiunge uno adatto; il design cambia per tutte le sue carte. */
  const compatibile = (c, e) => (['icone', 'icona', 'costo'].includes(c.tipo) ? e.tipo === 'costo' : c.tipo === 'immagine' ? e.tipo === 'immagine' && !IMMAGINE_FISSA(e) : c.tipo === 'numero' ? ['testo', 'ripeti', 'stat'].includes(e.tipo) : e.tipo === 'testo');
  const prop = (e) => ({ testo: tr('x.carte.prop_contenuto'), immagine: tr('x.carte.tipo_immagine'), costo: tr('x.carte.prop_icone'), ripeti: tr('x.carte.prop_quantita'), stat: tr('x.carte.valore_min') }[e.tipo] || tr('x.carte.valore_min'));
  const toccaDesign = (fai) => {
    const att = fg?.attiva(), v = designRiga(att);
    // senza design del mazzo ogni carta ha il suo: cambia tutte quelle con lo stesso template della riga (e l'annullamento le salva tutte)
    const ids = deck() ? [] : idsRighe().filter((id) => verDi(progDi(id)).template === v.template);
    prima(deck() ? undefined : { vers: ids });
    const lista = deck() ? [v] : [...new Set(ids.map((id) => verDi(progDi(id))))];
    for (const x of lista) fai(x);
    if (deck()) salvaMazzo();
    for (const id of idsRighe()) cambiata(id);
  };
  /** Una fila libera alta h per un nuovo strato: sopra il riquadro del testo, poi lungo il bordo basso, poi sotto il nome; mai sopra testi, costi o statistiche. */
  const filaLibera = (v, F, h) => {
    const pieni = v.elementi.filter((e) => !e.nascosto && ['testo', 'costo', 'stat', 'ripeti'].includes(e.tipo));
    const libera = (y) => y >= 16 && y + h <= F.h - 16 && !pieni.some((e) => y < e.y + e.h && y + h > e.y && e.x < F.w - 60 && e.x + e.w > 60);
    const corpo = pieni.filter((e) => e.tipo === 'testo' && (e.campo === 'testo' || e.h > F.h * 0.12)).sort((a, b) => a.y - b.y)[0];
    const fondo = corpo && v.elementi.filter((e) => e.tipo === 'riquadro' && e.x <= corpo.x && e.y <= corpo.y && e.x + e.w >= corpo.x + corpo.w && e.y + e.h >= corpo.y + corpo.h && e.h < F.h * 0.6).sort((a, b) => a.h - b.h)[0];
    const nome = pieni.find((e) => e.campo === 'nome');
    const prove = [...(corpo ? [(fondo || corpo).y - h - 8] : []), F.h - h - 24, ...(nome ? [nome.y + nome.h + 8] : []), Math.round(F.h * 0.5)];
    const y = prove.find(libera);
    // shortcut: un modello senza fila libera prende il bordo basso e si segnala a Design (richiesta 30 §4), che scrive lo spazio a mano
    if (y === undefined) console.warn(`M57: nessuna fila libera nel design «${v.nome || v.template}», lo strato va in basso`);
    return Math.round(y ?? F.h - h - 24);
  };
  /* M58.12 (richiesta 31 §8.5): dove va uno spazio di icone che il fronte non ha. Prima lo spazio del modello; se no costo in alto a
   * destra (bordo destro 95 %, alto 4 %, icone 7,5 % A), sotto il titolo se lo copre; risorse sopra il testo a sinistra (6 % A, max 8), con la pillola sull'arte. */
  const spazioIcone = (v, c) => {
    const F = dimFormato(v.formato), W = F.w, H = F.h, costo = c.k === 'costo' || /cost/i.test(c.nome || ''), campo = c.k === 'costo' ? {} : { campo: c.k };
    const id = `${c.k}-${Date.now().toString(36)}`, t = tpl[v.template]?.spazi?.[costo ? 'costo' : 'risorse'];
    if (t) return { el: { id, tipo: 'costo', ...campo, ...t }, dove: tr('x.carte.dove_modello') };
    const tocca = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
    if (costo) {
      const h = Math.round(H * 0.075), w = Math.round(4 * (h + 6)), box = { x: Math.round(W * 0.95) - w, y: Math.round(H * 0.04), w, h };
      const sotto = v.elementi.filter((e) => e.tipo === 'testo' && !e.nascosto && tocca(e, box));
      if (sotto.length) box.y = Math.round(Math.max(...sotto.map((e) => e.y + e.h)) + H * 0.01);
      for (let i = 0; i < 6 && v.elementi.some((e) => e.tipo === 'costo' && tocca(e, box)); i++) box.y += Math.round(h + H * 0.01);   // un altro spazio di icone: si scende
      return { el: { id, tipo: 'costo', ...campo, ...box, allinea: 'right', max: 6 }, dove: sotto.length ? tr('x.carte.dove_adx_titolo') : tr('x.carte.dove_adx') };
    }
    const h = Math.round(H * 0.06), corpoT = v.elementi.find((e) => e.campo === 'testo'), box = { x: Math.round(W * 0.06), y: Math.round((corpoT ? corpoT.y : H * 0.72) - H * 0.015 - h), w: Math.round(W * 0.6), h };
    for (let i = 0; i < 6 && v.elementi.some((e) => e.tipo === 'costo' && tocca(e, box)); i++) box.y -= Math.round(h + H * 0.01);   // sopra le risorse che ci sono già
    const arte = v.elementi.some((e) => e.tipo === 'immagine' && e.campo === 'illustrazione' && tocca(e, box));
    return { el: { id, tipo: 'costo', ...campo, ...box, allinea: 'left', max: 8, ...(arte ? { fondo: 'pillola' } : {}) }, dove: tr('x.carte.dove_sopra') };
  };
  /** M58.4: dove va la colonna k rilasciata nel punto p di Design: l'elemento adatto sotto il puntatore, o un nuovo strato centrato lì. */
  const doveColonna = (k, p) => {
    const c = tuttiCampi(mazzo.campi).find((x) => x.k === k);
    if (!c) return null;
    const e = p && [...ver().elementi].reverse().find((q) => !q.nascosto && compatibile(c, q) && p.x >= q.x && p.x <= q.x + q.w && p.y >= q.y && p.y <= q.y + q.h);
    if (e) return { c, e, box: e };
    const n = nuovoStrato(k, c), F = dimFormato(ver().formato);
    if (p) { n.x = Math.round(Math.max(0, Math.min(F.w - n.w, p.x - n.w / 2))); n.y = Math.round(Math.max(0, Math.min(F.h - n.h, p.y - n.h / 2))); }
    return { c, nuovo: n, box: n };
  };
  const colonnaSullaCarta = (k, p) => {
    const s = doveColonna(k, p);
    if (!s) return;
    prima();
    if (s.e) { if (s.e.tipo === 'costo' && k === 'costo') delete s.e.campo; else s.e.campo = k; sel = s.e.id; }
    else { ver().elementi.push(s.nuovo); sel = s.nuovo.id; }
    piu = new Set(); tutto();
  };
  const nuovoStrato = (k, c) => {
    const v = designRiga(fg?.attiva()), F = dimFormato(v.formato), id = `${k}-${Date.now().toString(36)}`, hi = Math.round(F.h * 0.07);
    if (c.tipo === 'immagine') return { id, tipo: 'immagine', campo: k, x: 60, y: Math.round(F.h * 0.14), w: F.w - 120, h: Math.round(F.h * 0.4) };
    // M57.6: le icone vanno nello spazio di costo o di risorsa del modello, o dove le mette M58.12 (spazioIcone); il Costo di base non ha campo
    if (c.tipo === 'icone' || c.tipo === 'icona' || c.tipo === 'costo') return { ...spazioIcone(v, c).el, id };
    return { id, tipo: 'testo', campo: k, x: 60, y: filaLibera(v, F, 60), w: F.w - 120, h: 60, colore: '@testo', misura: 24 };
  };
  const ctxFoglio = () => ({
    rotaia: () => { sinistraPaint(); segnaNuove(); },   // M57.5
    solo: () => ai.solo, togliSolo: () => { ai.solo = null; },   // M58.5: Mostra le carte
    g, lib, mazzo, schema, toast, chat: `#/g/${enc(g)}/chat`,
    parola, tuttiCampi: () => campiTutti(), collezioneQui: () => (collAttiva ? { id: collAttiva, nome: collDi(collAttiva)?.nome || '', oggetto: oggetto() } : null), nomeCampo: (k) => nomeCampo(k, mazzo.campi),
    riordina: (o) => { mazzo.ordine = ordineIntero(o); salvaMazzo(); },   // M58.3: l'ordine a mano della Tabella è l'ordine del mazzo
    ids: idsRighe, dati: (id) => progDi(id).dati, modifica: (id) => progDi(id).dati, cambiata,
    usati: () => new Set(frontiDesign().flatMap((v) => v.elementi.map((e) => (e.tipo === 'costo' ? e.campo || 'costo' : e.campo)).filter(Boolean))),
    svg: (id, retro) => {
      const p = progDi(id);
      if (retro && p.retro) { const v = p.retro.versioni[p.retro.attiva]; return svgCarta(v.elementi, p.retro.dati, palDi(v, p.retro.dati), lib, { formato: v.formato }); }
      if (retro) { const x = deck() ? designPer(mazzo.design.dorsi, p.dati) : null; if (x && Array.isArray(x.elementi) && x.elementi.length) { const dx = dorsoDellaCarta(x) ? p.dati : x.dati || {}; return svgCarta(x.elementi, dx, palDi(x, dx), lib, { formato: x.formato }); } const s = x?.src || dorsoMazzo(); return s ? `<img src="${esc(s)}" alt="${tr('d.dorso_2')}">` : `<div class="fg-senza-dorso">${tr('d.nessun_dorso')}</div>`; }
      const v = verDi(p); return svgCarta(v.elementi, p.dati, palDi(v, p.dati), lib, { formato: v.formato });
    },
    rett: (id, retro) => { const p = progDi(id), v = retro ? (p.retro ? p.retro.versioni[p.retro.attiva] : { elementi: [] }) : verDi(p), F = dimFormato(v.formato); return { W: F.w, H: F.h, el: v.elementi.filter((e) => !e.nascosto).map((e) => (e.tipo === 'costo' && !e.campo ? { ...e, campo: 'costo' } : e)) }; },
    mini: (id) => { const c = base.carte.find((x) => x.id === id); if (!c?.immagine) return ''; const u = raw(g, c.immagine); return versioneImg[id] ? `${u}${u.includes('?') ? '&' : '?'}v=${versioneImg[id]}` : u; },
    palette: () => [...new Set(Object.values(palDi(designRiga(fg?.attiva()), {})).filter((x) => /^#[0-9a-f]{6}$/i.test(x)).map((x) => x.toUpperCase()))],
    nomeDesign: () => { const v = designRiga(fg?.attiva()); return v.nome || tpl[v.template]?.nome || tr('x.carte.questo_design'); },
    strati: (c) => designRiga(fg?.attiva()).elementi.filter((e) => compatibile(c, e)).map((e) => ({ id: e.id, nome: nomeStrato(e), prop: prop(e), campo: e.tipo === 'costo' ? e.campo || 'costo' : e.campo })),
    mostra: (k, elId, apri, pos) => {   // pos {x, y}: dove va il nuovo strato (M58.4, colonna trascinata sulla carta)
      const c = fg.colonne().find((x) => x.k === k && x.fonte !== 'gioco');
      let nuovo = null;
      toccaDesign((v) => {
        const e = elId && v.elementi.find((x) => x.id === elId);
        if (e) { if (e.tipo === 'costo' && k === 'costo') delete e.campo; else e.campo = k; return; }
        if (!elId) { nuovo ||= { ...nuovoStrato(k, c), ...(pos || {}) }; v.elementi.push(copia(nuovo)); }
      });
      if (apri) { const id = fg.attiva(); if (nuovo) sessionStorage.setItem('reiner.carte.sel', nuovo.id); sessionStorage.setItem('reiner.carte.modo', 'design'); apriInDesign(id); }
    },
    nuovaColonna: (def) => {
      const k = chiaveCampo(def.nome, mazzo.campi);
      mazzo.campi.push({ k, ...(oggetto() ? inColl() : {}), ...def });   // M57.8e: negli oggetti è sempre della collezione; nelle carte lo decide il form
      lib.campi = mazzo.campi;
      if (def.predefinito !== undefined) for (const id of idsRighe()) { const d = progDi(id).dati; if (d[k] === undefined || d[k] === '') { d[k] = copia(def.predefinito); cambiata(id); } }
      salvaMazzo();
      return k;
    },
    eliminaColonna: (k) => {
      mazzo.campi.splice(mazzo.campi.findIndex((c) => c.k === k), 1);
      for (const v of [...frontiDesign(), ...(mazzo.design?.dorsi || [])]) for (const e of v.elementi || []) if (e.campo === k) delete e.campo;
      for (const id of idsRighe()) { const d = progDi(id).dati; if (k in d) { delete d[k]; cambiata(id); } }
      salvaMazzo();
    },
    salvaMazzo,
    nuova: async ({ prepara, versione } = {}) => {
      const n = base.carte.length + 1, p = { id: '', attiva: 0, versioni: [{ template: 'creatura', elementi: copia(TPL.creatura.elementi) }], dati: { ...datiVuoti(), nome: tr('mazzo.carta', { n }) } };
      if (!deck()) { const v = verDi(prog); p.versioni = [{ template: v.template, formato: v.formato, elementi: copia(v.elementi.filter((e) => !(e.tipo === 'immagine' && e.bloccato && e.id === 'base' && v.template === 'esistente'))) }]; if (!p.versioni[0].elementi.length) p.versioni = [{ template: 'creatura', elementi: copia(TPL.creatura.elementi) }]; }
      if (versione) p.versioni = [copia(versione)];   // M58.8: il fronte scelto nella domanda dei 3 template
      if (collAttiva) { p.dati.collezione = collAttiva; if (!deck()) p.versioni = p.versioni.map((v) => scalaVer(v, collDi(collAttiva)?.formato || v.formato)); }   // M57.7
      prepara?.(p.dati);   // Importa: i valori della riga del file, prima del salvataggio
      statoSalva('salvo');
      try { const id = await salvaRiga2(p); mazzo.ordine = ordineIntero([...idsRighe().filter((x) => x !== id), id]); salvaMazzo(); statoSalva('salvato'); return id; } catch (e) { statoSalva('errore', e.message); throw e; }
    },
    duplica: async (ids, dopoDi) => {
      statoSalva('salvo');
      const nuovi = [];
      for (const id of ids) {
        const p = copia(progDi(id)); p.id = ''; p.dati.nome = tr('x.carte.nome_copia_par', { x: p.dati.nome }).slice(0, 80);
        const nid = await salvaRiga2(p), o = idsRighe().filter((x) => x !== nid);
        o.splice(o.indexOf(dopoDi || id) + 1, 0, nid); mazzo.ordine = ordineIntero(o); nuovi.push(nid);
      }
      salvaMazzo(); statoSalva('salvato');
      return nuovi;
    },
    nascondi: (ids, si) => ids.forEach((id) => (si ? nascoste.add(id) : nascoste.delete(id))),
    elimina: async (ids) => {
      await api(`/api/carte-editor/elimina?g=${enc(g)}`, { method: 'POST', body: JSON.stringify({ ids }) });
      for (const id of ids) { nascoste.delete(id); inAttesa.delete(id); delete base.progetti[id]; const i = base.carte.findIndex((c) => c.id === id); if (i >= 0) base.carte.splice(i, 1); }
      mazzo.ordine = mazzo.ordine.filter((x) => !ids.includes(x));
      mazzo.gruppi = mazzo.gruppi.map((gr) => ({ ...gr, ids: gr.ids.filter((x) => !ids.includes(x)) })).filter((gr) => gr.ids.length > 1);
      if (ids.includes(prog.id)) { prog.id = ''; history.replaceState(null, '', `#/crea/2d/carte/${enc(g)}/nuova/mazzo`); }
    },
    apri: (id) => apriInDesign(id),
    hov: hovAzioni, azioneCarta: (az, id, ancora) => (az === 'piu' ? menuCarta(ancora, id) : azioneCarta(az, id)),
    galleria: (el, scegli) => { galleriaBox = el; galleriaScegli = scegli; vistaMazzoPaint(); },
    scelte: () => [...sceltiMz], campiDi: (id) => new Set((designRiga(id)?.elementi || []).map((e) => e.campo).filter(Boolean)),   // M62.6: la barra di più carte
    caricaImmagine,
  });
  let galleriaScegli = null;
  /* M58.14: Duplica · Copia · Incolla · Elimina di una carta. Elimina: nessuna conferma, toast con Annulla; l'eliminazione vera parte dopo 8 s */
  let cartaAccesa = null;
  const azioneCarta = async (az, id) => {
    const X = ctxFoglio(), ridisegna = () => { if (fg) fg.paint(); else vistaMazzoPaint(); };
    try {
      if (az === 'copia') { localStorage.setItem('reiner.carte.carta', JSON.stringify({ g, id })); toast(tr('d.carta_copiata')); return; }
      if (az === 'duplica' || az === 'incolla') {
        let da = id;
        if (az === 'incolla') {
          // shortcut: si incolla solo dentro lo stesso progetto; tra progetti servirebbe copiare anche immagini e colonne
          const c = JSON.parse(localStorage.getItem('reiner.carte.carta') || 'null');
          if (!c || c.g !== g || !base.progetti[c.id]) { toast(tr('d.copia_prima_una_carta_di_questo_progetto'), true); return; }
          da = c.id;
        }
        [cartaAccesa] = await X.duplica([da], id); ridisegna(); toast(az === 'incolla' ? tr('d.carta_incollata') : tr('d.carta_duplicata')); return;
      }
      if (az === 'elimina') {
        X.nascondi([id], true); sceltiMz.delete(id); ridisegna();
        let stato = 'attesa';
        const t = setTimeout(() => { if (stato !== 'attesa') return; stato = 'via'; X.elimina([id]).then(() => fg?.paint()).catch((e) => { X.nascondi([id], false); ridisegna(); toast(e.message, true); }); }, 8000);
        toast(tr('d.carta_eliminata_2'), false, { testo: tr('d.annulla'), durata: 6000, fn: () => { if (stato === 'via') { toast(tr('d.la_carta_e_gia_stata_eliminata_la_trovi_'), true); return; } stato = 'annullata'; clearTimeout(t); X.nascondi([id], false); ridisegna(); } });
      }
    } catch (e) { toast(e.message, true); }
  };
  const menuCarta = (ancora, id) => {
    const p = menuPop(ancora, `<div class="fg-menu" role="menu">${[['duplica', tr('d.duplica')], ['copia', tr('d.copia')], ['incolla', tr('d.incolla')], ['elimina', tr('d.elimina')]].map(([k, t]) => `<button type="button" role="menuitem" data-mzm="${k}"${k === 'elimina' ? ' class="pericolo"' : ''}>${t}</button>`).join('')}</div>`, 200);
    p?.querySelectorAll?.('[data-mzm]').forEach((b) => b.addEventListener('click', () => { chiudiPopover(); azioneCarta(b.dataset.mzm, id); }));
  };
  /** Una carta nuova (o una copia): il progetto prende l'id dal server. */
  const salvaRiga2 = async (p) => { const tmp = `__nuova-${Date.now()}`; base.progetti[tmp] = p; base.carte.push({ id: tmp, nome: p.dati.nome, copie: p.dati.copie || 1 }); try { return await salvaRiga(tmp); } finally { delete base.progetti[tmp]; const i = base.carte.findIndex((c) => c.id === tmp); if (i >= 0) base.carte.splice(i, 1); } };
  const apriInDesign = async (id) => {
    await flushRighe();
    if (id === (prog.id || '__questa')) { vista = 'carta'; sel = null; modo = sessionStorage.getItem('reiner.carte.modo') || modo; sessionStorage.removeItem('reiner.carte.modo'); selDaDati(); corpo.innerHTML = ''; tutto(); return; }
    location.hash = `#/crea/2d/carte/${enc(g)}/${enc(id)}`;
  };

  /* M54.5: Fronte / Retro sotto la tela, con le miniature delle due facce (rifatte al massimo una volta al secondo) */
  let facceT = 0, facceMini = null, facceAtt = null;
  const facce = () => {
    const b = corpo.querySelector('[data-facce]');
    if (!b) return;
    b.hidden = !prog.retro && !deck();
    if (b.hidden) { b.innerHTML = ''; return; }
    const ora = Date.now();
    if (!facceMini || ora - facceT >= 1000) {
      facceT = ora;
      facceMini = Object.fromEntries(['fronte', 'retro'].map((fa) => { const qui = faccia; faccia = fa; const v = ver(), x = svgCarta(v.elementi, d(), palDi(v, d()), lib, { formato: v.formato }); faccia = qui; return [fa, x]; }));
    } else { clearTimeout(facceAtt); facceAtt = setTimeout(() => { facceMini = null; if (page.isConnected) facce(); }, 1000 - (ora - facceT)); }
    const r = faccia === 'retro' && !prog.retro ? dorsoInModifica().regola : null;
    const nota = faccia !== 'retro' ? '' : prog.retro || dorsoDellaCarta(dorsoInModifica()) ? tr('x.carte.retro_questa') : r ? tr('x.carte.retro_regola', { x: testoRegola(r, mazzo.campi) }) : tr('d.il_retro_e_uguale_per_tutte_le_carte_del');
    b.innerHTML = `${nota ? `<small class="ce-facce-nota">${esc(nota)}</small>` : ''}<div class="ce-facce-seg" role="group" aria-label="${tr('d.faccia')}">${[['fronte', tr('d.fronte')], ['retro', tr('d.retro')]].map(([k, n]) => `<button type="button" data-faccia="${k}" aria-pressed="${faccia === k}" title="${n} (Tab)"><span class="ce-facce-mini">${facceMini[k]}</span>${n}</button>`).join('')}</div>`;
    b.querySelectorAll('[data-faccia]').forEach((x) => x.addEventListener('click', () => { if (x.dataset.faccia !== faccia) giraFaccia(); }));
  };
  const tutto = () => { testa(); if (vista === 'mazzo') { galleriaBox = null; if (fg) fg.paint(); else fg = foglio(corpo, ctxFoglio()); return; } if (!corpo.querySelector('[data-tela]')) vistaCarta(); else { sinistraPaint(); destraPaint(); disegnaTela(); } facce(); };
  /** M54.5: i dorsi del mazzo cambiati rifanno la loro immagine; perCarta = un dorso coi campi della carta */
  const rifaiDorsi = async () => {
    for (const x of mazzo.design?.dorsi || []) if (dorsoDellaCarta(x)) x.perCarta = true; else delete x.perCarta;   // la Digital non dà a una carta il dorso disegnato coi dati di un'altra
    for (const x of mazzo.design?.dorsi || []) if (Array.isArray(x.elementi) && x.firma !== firmaDorso(x)) { const dx = x.dati || {}; x.src = await caricaImmagine(await rasterizza(svgCarta(x.elementi, dx, palDi(x, dx), { ...lib, esporta: true }, { formato: x.formato }), pxDi(x), 'image/png')); x.firma = firmaDorso(x); }
  };
  /** M54.8: le carte salvate col dorso in vigore coi loro campi (quiz, Ripasso) e senza la sua immagine, o con quella di un dorso cambiato */
  const retriDaFare = () => (deck() ? base.carte.map((c) => { const dati = base.progetti[c.id]?.dati || { nome: c.nome, tipo: c.tipo, testo: c.testo, ...(c.gioco || {}) }; return { id: c.id, dati, x: designPer(mazzo.design.dorsi, dati) }; })
    .filter(({ id, x }) => dorsoDellaCarta(x) && !(base.dorsiCarta?.[id]?.id === x.id && base.dorsiCarta[id].firma === firmaDorso(x))) : []);
  let generando = null;
  const generaRetri = async () => {
    const lista = retriDaFare();
    if (generando || !lista.length) return;
    const stato = generando = { annulla: false }, box = document.createElement('div');
    box.className = 'ce-retri'; box.setAttribute('role', 'status');
    box.innerHTML = `<span data-r-testo>${tr('x.carte.retro_i_di', { i: 1, n: lista.length })}</span><progress max="${lista.length}" value="0"></progress><button type="button" class="btn ghost small" data-r-annulla>${tr('d.annulla')}</button>`;
    box.querySelector('[data-r-annulla]').addEventListener('click', () => { stato.annulla = true; });
    page.append(box);
    let fatti = 0;
    try {
      await rifaiDorsi();
      await api(`/api/carte-editor/mazzo?g=${enc(g)}`, { method: 'POST', body: JSON.stringify(mazzo) });   // la firma che il server confronta
      for (const { id, dati, x } of lista) {
        if (stato.annulla) break;
        box.querySelector('[data-r-testo]').textContent = tr('x.carte.retro_i_di', { i: fatti + 1, n: lista.length });
        const firma = firmaDorso(x), immagine = await rasterizza(svgCarta(x.elementi, dati, palDi(x, dati), { ...lib, esporta: true }, { formato: x.formato }), pxDi(x));
        await api(`/api/carte-editor/dorso-carta?g=${enc(g)}&id=${enc(id)}`, { method: 'POST', body: JSON.stringify({ dorso: { id: x.id, firma }, immagine }) });
        (base.dorsiCarta ||= {})[id] = { id: x.id, firma };
        box.querySelector('progress').value = ++fatti;
      }
      toast(fatti < lista.length ? tr('x.carte.retri_parziali', { a: fatti, n: lista.length }) : tr('x.carte.retri_fatti', { n: fatti }));
    } catch (e) { toast(tr('av.retro_no', { e: e.message }), true); } finally { box.remove(); generando = null; if (vista === 'mazzo') vistaMazzoPaint(); }
  };
  tutto();
  setTimeout(accendiTela, 0);   // M58.8: arrivo da «Apri» di una carta nuova

  /* --- tastiera: Canc, frecce (Maiusc ×5), Ctrl+Z / Ctrl+Maiusc+Z --- */
  /** Annulla (o Ripeti) l'ultima modifica di Design: carta e design del mazzo insieme. */
  /** M58.8: Annulla toglie le carte create dall'AI (finiscono in _eliminate), Ripeti le salva di nuovo con id nuovi. */
  function nuoveAvantiIndietro(t, ripeti) {
    const X = ctxFoglio(), fatto = () => { if (vista === 'mazzo') fg?.paint(); else tutto(); };
    if (!ripeti && t.nuove?.length) { const ids = t.nuove; for (const id of ids) inAttesa.delete(id); t.nuoveProg = ids.map((id) => copia(progDi(id))); t.nuove = []; X.elimina(ids).then(() => { salvaMazzo(); fatto(); }).catch((e) => toast(e.message, true)); }
    else if (ripeti && t.nuoveProg?.length) { const lista = t.nuoveProg; t.nuoveProg = []; (async () => { for (const p of lista) t.nuove.push(await X.nuova({ prepara: (d) => { for (const k of Object.keys(d)) delete d[k]; Object.assign(d, copia(p.dati)); } })); fatto(); })().catch((e) => toast(e.message, true)); }
  }
  function annullaRipeti(ripeti) {
    const [da, a] = ripeti ? [futuro, storia] : [storia, futuro];
    if (!da.length) return;
    const s = JSON.parse(da.pop());
    a.push(istantanea({ ...(s.righe ? { id: s.ai, ids: Object.keys(s.righe) } : {}), ...(s.vers ? { vers: Object.keys(s.vers) } : {}) }));
    prog = s.prog; if (s.design) mazzo.design = s.design; else delete mazzo.design;
    if ('coloriPer' in s) { if (s.coloriPer) mazzo.coloriPer = s.coloriPer; else delete mazzo.coloriPer; salvaMazzo(); }   // M71.3: anche i colori per valore tornano indietro
    if (s.campi) { mazzo.campi.splice(0, Infinity, ...s.campi); salvaMazzo(); for (const [id, dati] of Object.entries(s.righe)) progDi(id).dati = dati; for (const id of base.carte.map((c) => c.id)) cambiata(id); }
    if (s.vers) for (const [id, v] of Object.entries(s.vers)) { progDi(id).versioni = v; cambiata(id); }
    if (deck()) salvaMazzo();
    const tn = s.ai && ai.turni.find((x) => x.id === s.ai && (x.nuove?.length || x.nuoveProg?.length));
    if (tn) nuoveAvantiIndietro(tn, ripeti);
    sel = null; tutto();
  }
  const tasti = (ev) => {
    if (!page.isConnected) { document.removeEventListener('keydown', tasti); return; }
    if (ev.key === 'Escape' && sfoglia && !document.querySelector('dialog[open]')) { chiudiSfoglia(); return; }
    if (ev.key === 'Escape' && casella() != null && !ev.target.closest('input, textarea, select')) { cas = null; tutto(); return; }   // Esc: torna al tracciato intero
    // M58.8 (33 §2): 1, 2, 3 scelgono una tessera della domanda aperta
    if (/^[1-3]$/.test(ev.key) && !ev.ctrlKey && !ev.metaKey && !ev.altKey && !ev.target.closest('input, textarea, select, [contenteditable]') && aiVisibile()) {
      const td = [...ai.turni].reverse().find((x) => x.domanda && x.scelto == null);
      if (td && td === ai.turni.at(-1) && td.domanda.opzioni[ev.key - 1]) { ev.preventDefault(); scegliOpz(td, ev.key - 1); return; }
    }
    // M58.4: anche in Dati Ctrl+Z annulla come il bottone in alto (per esempio una colonna trascinata sulla carta)
    if ((vista === 'carta' || vista === 'mazzo') && !ev.target.closest('input, textarea, select, [contenteditable]') && (ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'z') { ev.preventDefault(); annullaRipeti(ev.shiftKey); return; }
    if (vista !== 'carta' || ev.target.closest('input, textarea, select')) return;
    if ((ev.ctrlKey || ev.metaKey) && !ev.shiftKey && ev.key.toLowerCase() === 'c' && sel && !String(getSelection())) { ev.preventDefault(); copiaEl(); return; }
    if ((ev.ctrlKey || ev.metaKey) && !ev.shiftKey && ev.key.toLowerCase() === 'v' && localStorage.getItem('reiner.carte.appunti')) { ev.preventDefault(); incollaEl(); return; }
    if ((ev.key === '[' || ev.key === ']') && !ev.ctrlKey && !ev.metaKey && !ev.altKey) { ev.preventDefault(); giraPannello(ev.key === '[' ? 'sx' : 'dx'); return; }   // M54.2
    if (ev.key === 'Escape' && flott && !sel) { flott = false; pannelli(); return; }
    if (ev.key.toLowerCase() === 'f' && !ev.ctrlKey && !ev.metaKey && !ev.altKey && (prog.retro || deck())) { ev.preventDefault(); giraFaccia(); return; }
    if (ev.key === 'Tab' && !sel && !ev.ctrlKey && !ev.altKey && (prog.retro || deck()) && (ev.target === document.body || ev.target.closest('[data-tela]'))) { ev.preventDefault(); giraFaccia(); return; }   // M54.5
    if (taglio && (ev.key === 'Enter' || ev.key === 'Escape')) { ev.preventDefault(); taglio = null; tutto(); return; }
    if (pennello && ev.key === 'Escape') { ev.preventDefault(); pennello = null; disegnaTela(); return; }
    // M57.5 (30 §3): in Anteprima Esc esce, le frecce cambiano carta
    if (modo === 'anteprima' && !ev.ctrlKey && !ev.metaKey && !ev.altKey) {
      if (ev.key === 'Escape') { ev.preventDefault(); impostaModo('design'); return; }
      const va = { ArrowLeft: -1, ArrowRight: 1 }[ev.key];
      if (va) { ev.preventDefault(); corpo.querySelector(`[data-nav]:not([hidden]) [data-nav-va="${va}"]:not(:disabled)`)?.click(); return; }
    }
    const e = sel && el(sel);
    if (!e) return;
    const ord = (ev.ctrlKey || ev.metaKey) && { ']': ev.shiftKey ? 'primo' : 'avanti', '[': ev.shiftKey ? 'fondo' : 'indietro', '}': 'primo', '{': 'fondo' }[ev.key];
    if (ord) { ev.preventDefault(); corpo.querySelector(`[data-barra] [data-az="${ord}"]`)?.click(); return; }   // come i bottoni d'ordine della barra (barraOrdine)
    if (ev.key === 'Delete' || ev.key === 'Backspace') { ev.preventDefault(); prima(); const via = new Set([e.id, ...piu]); ver().elementi = ver().elementi.filter((x) => !via.has(x.id)); sel = null; piu = new Set(); tutto(); return; }
    if (ev.key === 'Escape') { sel = null; piu = new Set(); tutto(); return; }
    const passo = ev.shiftKey ? SNAP * 5 : SNAP, m = { ArrowLeft: [-passo, 0], ArrowRight: [passo, 0], ArrowUp: [0, -passo], ArrowDown: [0, passo] }[ev.key];
    if (m && !e.bloccato) { ev.preventDefault(); prima(); e.x += m[0]; e.y += m[1]; disegnaTela(); }
  };
  document.addEventListener('keydown', tasti);

  /* --- Salva, Salva come template, Esporta --- */
  const svgExport = (abbondanza) => { const v = faccia === 'retro' ? ver() : verDi(prog); return svgCarta(v.elementi, d(), palDi(v, d()), { ...lib, esporta: true }, { abbondanza, formato: v.formato }); };
  /** I dati da salvare: attacco e difesa solo se la carta li mostra (Magia non li ha). */
  const oggettoDi = (p, v) => { const c = compDi(p.dati.collezione); if (c === 'carte' || p === prog.retro) return {}; const F = dimFormato(v.formato); return { componente: c, misure: { w: F.w / 10, h: F.h / 10 }, aree: areeDi(v.elementi) }; };   // M57.8b
  const datiPer = (p) => { const v = p === prog.retro ? p.versioni[p.attiva] : verDi(p), st = new Set(v.elementi.filter((e) => e.tipo === 'stat').map((e) => e.campo)); return { ...p.dati, ...oggettoDi(p, v), attacco: st.has('attacco') ? p.dati.attacco : { on: false, v: 0 }, difesa: st.has('difesa') ? p.dati.difesa : { on: false, v: 0 } }; };
  const datiDaSalvare = () => datiPer(prog);
  /* M57.2: Design si salva da solo, 800 ms dopo l'ultima modifica (niente più bottone Salva). Una carta nuova si salva alla prima modifica. */
  let salvandoCarta = false;
  const firma = () => JSON.stringify([prog, mazzo.design ?? null, mazzo.palette, mazzo.coloriPer ?? null]);
  let salvata = firma(), gesto = false;
  // si salva solo quello che ha cambiato l'utente: guardare una carta (che riempie i dati mancanti, come il dorso di riserva) non la riscrive
  // al primo gesto si fissa la firma di partenza: quello che il disegno ha completato da solo non conta come modifica
  for (const t of ['pointerdown', 'keydown', 'input', 'change', 'drop']) page.addEventListener(t, () => { if (!gesto && vista === 'carta' && !salvandoCarta) salvata = firma(); gesto = true; if (immDaFare.size) pianificaImm(); }, true);
  /** immagini: true = il giro di rifaiImmagini (M58.16), con le immagini e senza «Salvo…»; altrimenti una carta che c'è già salva solo i dati */
  const salvaCarta = async (f = firma(), { immagini = false } = {}) => {
    if (salvandoCarta) return;
    salvata = f; gesto = false;
    if (!prog.dati.nome?.trim()) { statoSalva('errore', tr('x.carte.manca_nome'), () => { salvata = ''; }); return; }
    const differita = !immagini && Boolean(prog.id) && base.carte.some((c) => c.id === prog.id);
    salvandoCarta = true; if (!immagini) statoSalva('salvo');
    try {
      await datiInFile();
      let immagine, retro, dorsoCarta = null;
      if (!differita) {
      const daFaccia = async (fa) => { const ora = faccia; faccia = fa; const svg = svgExport(false); faccia = ora; return rasterizza(svg, pxDi(verDi(prog))); };   // 63 mm a 300 dpi
      immagine = await daFaccia('fronte');
      retro = prog.retro ? { immagine: await daFaccia('retro'), dati: datiPer(prog.retro) } : null;
      const xd = deck() && !prog.retro ? designPer(mazzo.design.dorsi, prog.dati) : null;   // il dorso coi campi della carta si disegna per ogni carta
      dorsoCarta = dorsoDellaCarta(xd) ? { id: xd.id, firma: firmaDorso(xd), immagine: await rasterizza(svgCarta(xd.elementi, prog.dati, palDi(xd, prog.dati), { ...lib, esporta: true }, { formato: xd.formato }), pxDi(xd)) } : null;
      }
      const r = await api(`/api/carte-editor/salva?g=${enc(g)}`, { method: 'POST', body: JSON.stringify({ progetto: prog, dati: datiDaSalvare(), immagine, retro, dorsoCarta }) });
      prog.id = r.id;
      mazzo.ordine = [...mazzo.ordine, ...base.carte.map((c) => c.id).filter((id) => !mazzo.ordine.includes(id))];   // sempre l'ordine intero: le carte non elencate finirebbero in fondo e la nuova in cima
      if (!mazzo.ordine.includes(r.id)) mazzo.ordine.push(r.id);
      await rifaiDorsi();
      await api(`/api/carte-editor/mazzo?g=${enc(g)}`, { method: 'POST', body: JSON.stringify(mazzo) });
      const nuova = !base.carte.some((c) => c.id === r.id);
      const voce = { id: r.id, nome: prog.dati.nome, tipo: prog.dati.tipo, testo: prog.dati.testo, copie: prog.dati.copie, immagine: differita ? base.carte.find((c) => c.id === r.id)?.immagine : r.immagine, retro: differita ? base.carte.find((c) => c.id === r.id)?.retro || '' : r.retro || '' };
      if (nuova) base.carte.push(voce); else Object.assign(base.carte.find((c) => c.id === r.id), voce);
      base.progetti[r.id] = copia(prog);
      if (differita) { immDaFare.add(r.id); pianificaImm(); } else versioneImg[r.id] = Date.now();
      if (dorsoCarta) (base.dorsiCarta ||= {})[r.id] = { id: dorsoCarta.id, firma: dorsoCarta.firma };
      if (page.isConnected && idCarta !== r.id && location.hash.startsWith(`#/crea/2d/carte/${enc(g)}/`)) history.replaceState(null, '', `#/crea/2d/carte/${enc(g)}/${enc(r.id)}`);
      statoSalva('salvato');
      if (page.isConnected && !differita) generaRetri();   // M54.8: le altre carte senza il loro retro (dorso cambiato, carte importate)
    } catch (e) { statoSalva('errore', e.message, () => salvaCarta()); } finally { salvandoCarta = false; }
  };
  // un ridisegno dopo un gesto: dopo 800 ms di quiete si confronta la firma (una volta sola, non a ogni giro: un mazzo grande pesa)
  const autoSalva = setInterval(() => {
    if (!page.isConnected) { clearInterval(autoSalva); return; }
    if (salvandoCarta || !sporco || Date.now() - sporco < 800) return;
    sporco = 0;
    const f = firma();
    if (vista === 'mazzo' || !gesto) { salvata = f; return; }   // in Dati salvano le righe (salvaRiga); senza gesto è solo il disegno che si completa
    if (f !== salvata) salvaCarta(f); else gesto = false;
  }, 200);
  // uscendo dalla schermata con modifiche non ancora salvate, il salvataggio parte lo stesso
  window.addEventListener('hashchange', () => { if (vista === 'carta' && gesto && firma() !== salvata) salvaCarta(); flushRighe(); }, { once: true });

  /* --- M57.2: i menu File e Stampa ed esporta (richiesta 30 §2, «Menu della barra») --- */
  const esportaRighe = async (k) => {
    await flushRighe();
    const cols = fg.colonne(), ids = idsRighe();
    if (k === 'json') { scarica(URL.createObjectURL(new Blob([JSON.stringify(ids.map((id) => ({ id, ...copia(progDi(id).dati) })), null, 2)], { type: 'application/json' })), `${slugify(g) || 'carte'}.json`); return; }
    const q = (t) => (/[",\n;]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t);
    const righe = [cols.map((c) => q(c.nome)), ...ids.map((id) => cols.map((c) => q(testoCella(c, fg.leggi(id, c), lib))))];
    scarica(URL.createObjectURL(new Blob([`\ufeff${righe.map((r) => r.join(',')).join('\r\n')}\r\n`], { type: 'text/csv' })), `${slugify(g) || 'carte'}.csv`);
  };
  const esportaCarta = async (id, k) => {
    const p = progDi(id), v = verDi(p), nome = slugify(p.dati.nome || 'carta') || 'carta';
    const svg = (abb) => svgCarta(v.elementi, p.dati, palDi(v, p.dati), { ...lib, esporta: true }, { abbondanza: abb, formato: v.formato });
    try {
      if (k === 'pdf') {
        const f = dimFormato(v.formato), px = Math.round(815 * (f.w + 2 * ABB) / 690);   // 300 dpi con 3 mm di abbondanza
        const url = URL.createObjectURL(pdfDaJpeg(await rasterizza(svg(true), px), px, Math.round(px * (f.h + 2 * ABB) / (f.w + 2 * ABB)), f.w / 10, f.h / 10));
        scarica(url, `${nome}.pdf`); setTimeout(() => URL.revokeObjectURL(url), 5000);
      } else scarica(await rasterizza(svg(false), pxDi(v), k === 'png' ? 'image/png' : 'image/jpeg'), `${nome}.${k === 'png' ? 'png' : 'jpg'}`);
      toast(k === 'pdf' ? tr('d.pdf_da_stampa_la_carta_piu_3_mm_di_abbon') : tr('x.carte.esportata', { k: k.toUpperCase() }));
    } catch (e) { toast(tr('av.export_no', { e: e.message }), true); }
  };
  const salvaComeTemplate = async () => {
    const v = designRiga(fg?.attiva()), dd = fg?.attiva() ? progDi(fg.attiva()).dati : d();
    const nome = prompt(tr('d.nome_del_template'), `${v.nome || tpl[v.template]?.nome || tr('x.carte.template_uno')} · ${dd.nome}`);
    if (!nome?.trim()) return;
    try {
      const t = await api('/api/carte-editor/template', { method: 'POST', body: JSON.stringify({ nome, elementi: v.elementi, palette: palDi(v, dd) }) });
      tpl[`salvato-${t.id}`] = { nome: t.nome, elementi: t.elementi, palette: t.palette, salvato: true };
      schedaSx = 'template';
      toast(tr('av.tpl_salvato', { x: t.nome }));
    } catch (e) { toast(e.message, true); }
  };
  /* M57.4: Importa. Le righe arrivano alla tavola Dati, che chiede dove va ogni colonna (foglio.js, importa) */
  const inDati = async () => { if (vista !== 'mazzo') { await flushRighe(); vista = 'mazzo'; sel = null; tutto(); } return fg; };
  const importaTab = async (tab, fonte) => { const f = await inDati(); await f.importa(tab, fonte); };
  const importaFile = () => {
    // nella pagina (nascosto): l'e2e ci mette il file con DataTransfer
    let i = page.querySelector('[data-importa-file]');
    if (!i) { i = Object.assign(document.createElement('input'), { type: 'file', accept: '.csv,.tsv,.txt,.xlsx,text/csv', hidden: true }); i.dataset.importaFile = ''; page.append(i); }
    i.onchange = async () => {
      const file = i.files[0];
      i.value = '';
      if (!file) return;
      try {
        const tab = /\.xlsx$/i.test(file.name) ? await leggiXlsx(file) : leggiTSV((await file.text()).replace(/^﻿/, ''));
        await importaTab(tab, file.name);
      } catch (e) { toast(tr('av.non_leggo', { x: file.name, e: e.message }), true); }
    };
    i.click();
  };
  const importaGoogle = async () => {
    const url = prompt(tr('d.il_link_del_google_sheet_condiviso_chiun'));
    if (!url?.trim()) return;
    try { const r = await api(`/api/foglio-google?url=${enc(url.trim())}`); await importaTab(leggiTSV(r.csv.replace(/^﻿/, ''), ','), 'Google Sheet'); } catch (e) { toast(e.message, true); }
  };

  /* M57.4: Esporta le immagini (ZIP) e Tabletop Simulator. Le facce si disegnano dal design, come al salvataggio */
  const svgFronte = (id) => { const p = progDi(id), v = verDi(p); return { svg: svgCarta(v.elementi, p.dati, palDi(v, p.dati), { ...lib, esporta: true }, { formato: v.formato }), v }; };
  const nomiFile = (ids) => { const usati = new Set(); return ids.map((id, i) => { let n = `${String(i + 1).padStart(2, '0')}-${slugify(progDi(id).dati.nome || 'carta') || 'carta'}`; while (usati.has(n)) n += '-b'; usati.add(n); return n; }); };
  const avanzamento = (testo) => { const box = Object.assign(document.createElement('div'), { className: 'ce-retri', role: 'status' }); box.textContent = testo; page.append(box); return box; };
  const esportaZip = async (k) => {
    await flushRighe();
    const ids = idsRighe(), nomi = nomiFile(ids), file = [], box = avanzamento('');
    try {
      for (const [i, id] of ids.entries()) {
        box.textContent = tr('x.carte.carta_i_di_min', { i: i + 1, n: ids.length });
        const { svg, v } = svgFronte(id);
        file.push(k === 'svg' ? { nome: `${nomi[i]}.svg`, dati: await svgAutonomo(svg) } : { nome: `${nomi[i]}.${k === 'png' ? 'png' : 'jpg'}`, dati: await rasterizza(svg, pxDi(v), k === 'png' ? 'image/png' : 'image/jpeg', true) });
      }
      const url = URL.createObjectURL(await scriviZip(file));
      scarica(url, `${slugify(g) || 'carte'}-${k}.zip`); setTimeout(() => URL.revokeObjectURL(url), 5000);
      toast(tr('av.export_ok', { n: ids.length, k: k.toUpperCase(), dpi: k === 'svg' ? '' : ', 300 dpi' }));
    } catch (e) { toast(tr('av.export_no', { e: e.message }), true); } finally { box.remove(); }
  };
  // Tabletop Simulator: fogli da 10 × 7 (69 facce, l'ultima casella è la faccia nascosta), un dorso, l'oggetto salvato e le istruzioni
  const esportaTTS = async () => {
    await flushRighe();
    const ids = idsRighe(), box = avanzamento('');
    if (!ids.length) { box.remove(); toast(tr('d.nessuna_carta_da_esportare'), true); return; }
    try {
      const CW = 400, F = dimFormato(verDi(progDi(ids[0])).formato), CH = Math.round(CW * F.h / F.w), file = [], deck = {}, deckIds = [], carte = [];
      const disegna = async (cx, src, x, y) => { const bmp = await createImageBitmap(src); cx.drawImage(bmp, x, y, CW, CH); bmp.close(); };
      for (let s = 0; s * 69 < ids.length; s++) {
        const parte = ids.slice(s * 69, s * 69 + 69);
        const cv = Object.assign(document.createElement('canvas'), { width: CW * 10, height: CH * 7 }), cx = cv.getContext('2d');
        cx.fillStyle = '#FFFFFF'; cx.fillRect(0, 0, cv.width, cv.height);
        for (const [i, id] of parte.entries()) {
          box.textContent = tr('x.carte.tts_carta', { i: s * 69 + i + 1, n: ids.length });
          await disegna(cx, await rasterizza(svgFronte(id).svg, CW, 'image/png', true), (i % 10) * CW, Math.floor(i / 10) * CH);
          const p = progDi(id), cid = (s + 1) * 100 + i;
          for (let n = 0; n < (p.dati.copie || 1); n++) { deckIds.push(cid); carte.push({ Name: 'Card', Nickname: p.dati.nome || '', Description: p.dati.testo || '', CardID: cid, Transform: { posX: 0, posY: 0, posZ: 0, rotX: 0, rotY: 180, rotZ: 180, scaleX: 1, scaleY: 1, scaleZ: 1 } }); }
        }
        file.push({ nome: `fronti-${s + 1}.jpg`, dati: await new Promise((ok) => cv.toBlob(ok, 'image/jpeg', 0.9)) });
        deck[s + 1] = { FaceURL: `fronti-${s + 1}.jpg`, BackURL: 'dorso.jpg', NumWidth: 10, NumHeight: 7, BackIsHidden: true, UniqueBack: false, Type: 0 };
      }
      // il dorso: quello del mazzo (immagine o design), altrimenti un dorso pieno
      const cv = Object.assign(document.createElement('canvas'), { width: CW, height: CH }), cx = cv.getContext('2d'), r = ctxFoglio().svg(ids[0], true);
      cx.fillStyle = '#2B2B33'; cx.fillRect(0, 0, CW, CH);
      if (r.startsWith('<svg')) await disegna(cx, await rasterizza(r, CW, 'image/png', true), 0, 0);
      else { const src = r.match(/src="([^"]+)"/)?.[1]; const b = src && await fetch(src.replace(/&amp;/g, '&')).then((x) => (x.ok ? x.blob() : null)).catch(() => null); if (b) await disegna(cx, b, 0, 0); }
      file.push({ nome: 'dorso.jpg', dati: await new Promise((ok) => cv.toBlob(ok, 'image/jpeg', 0.9)) });
      const nome = g;
      file.push({ nome: `${slugify(g) || 'mazzo'}.json`, dati: JSON.stringify({ SaveName: nome, ObjectStates: [{ Name: 'DeckCustom', Nickname: nome, Transform: { posX: 0, posY: 1, posZ: 0, rotX: 0, rotY: 180, rotZ: 180, scaleX: 1, scaleY: 1, scaleZ: 1 }, DeckIDs: deckIds, CustomDeck: deck, ContainedObjects: carte }] }, null, 2) });
      file.push({ nome: 'LEGGIMI.txt', dati: [tr('x.carte.tts_titolo', { nome, n: deckIds.length, d: ids.length }), '',
        tr('d.il_modo_piu_semplice_senza_toccare_file'),
        tr('x.carte.tts_1'),
        tr('x.carte.tts_2'),
        tr('x.carte.tts_3', { n: Math.min(69, ids.length) }),
        ...(Object.keys(deck).length > 1 ? [tr('x.carte.tts_fogli')] : []), '',
        tr('d.con_l_oggetto_salvato_le_copie_e_i_nomi_'),
        tr('x.carte.tts_o1'),
        tr('x.carte.tts_o2', { f: slugify(g) || 'mazzo' }),
        tr('x.carte.tts_o3'), ''].join('\r\n') });
      const url = URL.createObjectURL(await scriviZip(file));
      scarica(url, `${slugify(g) || 'carte'}-tabletop-simulator.zip`); setTimeout(() => URL.revokeObjectURL(url), 5000);
      toast(tr('av.tts', { n: deckIds.length }));
    } catch (e) { toast(tr('av.export_no', { e: e.message }), true); } finally { box.remove(); }
  };
  const menuZip = (b) => {
    const p = menuPop(b, `<div class="fg-menu" role="menu"><span class="fg-menu-tit">${tr('d.immagini_delle_carte_in_zip')}</span>${voce('z-png', `PNG <span class="hint">${tr('x.carte.zip_png')}</span>`)}${voce('z-jpeg', `JPEG <span class="hint">${tr('x.carte.zip_jpeg')}</span>`)}${voce('z-svg', `SVG <span class="hint">${tr('x.carte.zip_svg')}</span>`)}</div>`, 260);
    p.addEventListener('click', (ev) => { const k = ev.target.closest('[data-mf]')?.dataset.mf; if (k) { chiudiPopover(); esportaZip(k.slice(2)); } });
  };
  const svuotaProgetto = async () => {
    const f = await inDati(), ids = idsRighe();
    if (!ids.length) { toast(tr('d.il_progetto_e_gia_vuoto')); return; }
    if (!(await f.conferma(tr('d.svuota_il_progetto'), tr('x.carte.svuota_testo', { n: ids.length }), tr('x.carte.elimina_n_carte', { n: ids.length })))) return;
    try { await flushRighe(); await ctxFoglio().elimina(ids); salvaMazzo(); f.paint(); toast(tr('av.eliminate', { n: ids.length })); } catch (e) { toast(e.message, true); }
  };
  const voce = (k, testo, extra = '') => `<button type="button" role="menuitem" data-mf="${k}"${extra}>${testo}</button>`;
  const menuFile = (b) => {
    const p = menuPop(b, `<div class="fg-menu" role="menu"><span class="fg-menu-tit">${tr('d.importa')}</span>${voce('imp-csv', tr('d.carte_da_csv_o_excel'))}${voce('imp-gs', tr('d.da_google_sheet'))}
      <hr><span class="fg-menu-tit">${tr('d.esporta')}</span>${voce('csv', tr('d.tutto_in_csv'))}${voce('json', tr('d.tutto_in_json'))}${voce('zip', tr('d.immagini_delle_carte_png_jpeg_svg_in_zip'))}${voce('pdf', tr('d.foglio_pdf_di_stampa'))}${voce('tts', 'Tabletop Simulator')}
      <hr>${voce('tpl', tr('d.salva_il_design_come_template'))}<hr>${voce('svuota', tr('d.svuota_il_progetto_2'), ' class="fg-err"')}</div>`, 300);
    p.addEventListener('click', (ev) => {
      const k = ev.target.closest('[data-mf]:not(:disabled)')?.dataset.mf;
      if (!k) return;
      chiudiPopover();
      if (k === 'csv' || k === 'json') esportaRighe(k).catch((e) => toast(e.message, true));
      else if (k === 'imp-csv') importaFile();
      else if (k === 'imp-gs') importaGoogle();
      else if (k === 'zip') setTimeout(() => menuZip(b), 0);
      else if (k === 'tts') esportaTTS();
      else if (k === 'svuota') svuotaProgetto();
      else if (k === 'pdf') stampa();
      else if (k === 'tpl') salvaComeTemplate();
    });
  };
  const menuStampa = (b) => {
    const id = fg?.attiva();
    const p = menuPop(b, `<div class="fg-menu" role="menu"><span class="fg-menu-tit">${tr('d.stampa')}</span>${voce('pdf', `${tr('x.carte.foglio_pdf')} <span class="hint">${tr('x.carte.stampa_casa')}</span>`)}
      <hr><span class="fg-menu-tit">${tr('d.file')}</span>${voce('zip', tr('d.immagini_in_zip'))}${voce('tts', 'Tabletop Simulator')}
      ${id ? `<span class="fg-menu-tit">${tr('d.questa_carta')} · ${esc(progDi(id).dati.nome || '')}</span>${voce('png', 'PNG')}${voce('jpeg', 'JPEG')}${voce('pdf1', `${tr('x.carte.pdf_stampa')} <span class="mono hint">${tr('x.carte.abb_crocini')}</span>`)}` : ''}
      <hr><span class="fg-menu-tit">${tr('d.online')}</span>${voce('digital', tr('d.gioca_nella_digital_version'))}</div>`, 300);
    p.addEventListener('click', (ev) => {
      const k = ev.target.closest('[data-mf]:not(:disabled)')?.dataset.mf;
      if (!k) return;
      chiudiPopover();
      if (k === 'pdf') stampa();
      else if (k === 'digital') flushImmagini().then(() => { location.hash = `#/g/${enc(g)}/digital`; }, (e) => toast(e.message, true));
      else if (k === 'zip') setTimeout(() => menuZip(b), 0);
      else if (k === 'tts') esportaTTS();
      else if (id) esportaCarta(id, k === 'pdf1' ? 'pdf' : k);
    });
  };
}
