// M51.5: l'editor della plancia del giocatore (specifiche di Design in contesto/piano.md). Strumenti Zona, Tracciato, Spazio,
// Testo, Immagine; griglia e aggancio; Proprietà a destra. "Salva nel gioco" scrive il progetto e l'immagine, e la plancia
// diventa lo sfondo delle plance sul tavolo della Digital (aspetto.json → plance.sfondo).
import { esc, valoriSicuri } from './lib.js'; import { t as tr } from './lingua.js';
import { rasterizza, IC_LUCCHETTO, IC_APERTO } from './carte.js';
import { allinea, barraAllinea, barraOrdine, riordina, nelRiquadro, conGruppi, raggruppa, separa, trascinaLivelli } from './canva.js';

const GRIGLIA = 16;
const FONT = 'Schibsted Grotesk';
const STRUMENTI = [
  ['V', 'seleziona', tr('x.plance.seleziona'), '<path d="M5 3l12 8-6 1 3 7-2 1-3-7-4 4z" fill="currentColor"/>'],
  ['Z', 'zona', tr('d.zona'), '<rect x="3" y="5" width="18" height="14" rx="3" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="3 2"/>'],
  ['T', 'tracciato', tr('x.plance.tracciato'), '<path d="M2 9h20v6H2zM7 9v6M12 9v6M17 9v6" fill="none" stroke="currentColor" stroke-width="1.8"/>'],
  ['S', 'spazio', tr('x.plance.spazio'), '<circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="2"/><text x="12" y="16" text-anchor="middle" font-size="10" font-family="monospace" fill="currentColor">1</text>'],
  ['X', 'testo', tr('d.testo'), '<path d="M5 6V4h14v2M12 4v16M9 20h6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'],
  ['I', 'immagine', tr('d.immagine'), '<rect x="3" y="5" width="18" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="9" cy="10" r="2" fill="currentColor"/><path d="M3 17l6-5 5 4 3-2 4 3" fill="none" stroke="currentColor" stroke-width="2"/>'],
];
const TIPI_SPAZIO = [['normale', tr('x.plance.normale'), '#F3EBDD'], ['inizio', tr('x.plance.inizio'), '#BFE3C8'], ['bonus', tr('x.plance.bonus'), '#F6D98B'], ['azione', tr('x.plance.azione'), '#C9D6F7']];
export const MISURE = [['a4', tr('x.plance.a4'), 1123, 794], ['a5', tr('x.plance.a5'), 794, 559], ['quadrata', tr('x.plance.quadrata'), 800, 800]];

/* --- disegno: una funzione sola per tela, miniature e immagine salvata --- */
const nuovoId = () => Math.random().toString(36).slice(2, 9);
const nuovo = (tipo, x, y, w, h, extra = {}) => ({ id: nuovoId(), tipo, x, y, w, h, ...DEF[tipo], ...extra });
const DEF = {
  zona: { colore: '#FFFFFF', opacita: 0.55, bordo: '#3B3B44', spessore: 2, raggio: 12, etichetta: 'Zona' },
  tracciato: { caselle: 10, da: 1, colore: '#FFFFFF', bordo: '#3B3B44', spessore: 2 },
  spazio: { numero: 1, tipoSpazio: 'normale', collegamenti: '', colore: '#F3EBDD', bordo: '#3B3B44', spessore: 3 },
  testo: { testo: 'Testo', misura: 28, colore: '#1F1F24', peso: 600 },
  immagine: { src: '' },
};
const MIN = { zona: [96, 64], tracciato: [320, 48], spazio: [64, 64], testo: [240, 48], immagine: [160, 160] };

function svgElemento(e, url) {
  const a = `data-el="${esc(e.id)}"`;
  if (e.tipo === 'zona') {
    const t = e.etichetta ? `<text x="${e.x + 14}" y="${e.y + 28}" font-family="${FONT}" font-weight="600" font-size="18" fill="${e.bordo || '#3B3B44'}">${esc(e.etichetta)}</text>` : '';
    return `<g ${a}><rect x="${e.x}" y="${e.y}" width="${e.w}" height="${e.h}" rx="${e.raggio || 0}" fill="${e.colore}" fill-opacity="${e.opacita ?? 1}" stroke="${e.bordo}" stroke-width="${e.spessore || 0}"/>${t}</g>`;
  }
  if (e.tipo === 'tracciato') {
    const n = Math.max(1, Math.min(60, Math.round(e.caselle || 1))), oriz = e.w >= e.h, c = (oriz ? e.w : e.h) / n, g = 3;
    let out = '';
    for (let i = 0; i < n; i++) {
      const x = oriz ? e.x + i * c : e.x, y = oriz ? e.y : e.y + i * c, w = oriz ? c : e.w, h = oriz ? e.h : c;
      out += `<rect x="${x + g / 2}" y="${y + g / 2}" width="${Math.max(1, w - g)}" height="${Math.max(1, h - g)}" rx="4" fill="${e.colore}" stroke="${e.bordo}" stroke-width="${e.spessore || 0}"/><text x="${x + w / 2}" y="${y + h / 2}" text-anchor="middle" dominant-baseline="central" font-family="${FONT}" font-weight="600" font-size="${Math.max(8, Math.min(w, h) * 0.42)}" fill="${e.bordo}">${(Number(e.da) || 0) + i}</text>`;
    }
    return `<g ${a}><rect x="${e.x}" y="${e.y}" width="${e.w}" height="${e.h}" fill="transparent"/>${out}</g>`;
  }
  if (e.tipo === 'spazio') {
    const cx = e.x + e.w / 2, cy = e.y + e.h / 2, k = e.tipoSpazio === 'inizio' ? 1.6 : 1;
    return `<g ${a}><ellipse cx="${cx}" cy="${cy}" rx="${e.w / 2}" ry="${e.h / 2}" fill="${e.colore}" stroke="${e.bordo}" stroke-width="${(e.spessore || 0) * k}"/><text x="${cx}" y="${cy}" text-anchor="middle" dominant-baseline="central" font-family="${FONT}" font-weight="700" font-size="${Math.min(e.w, e.h) * 0.4}" fill="${e.bordo}">${esc(String(e.numero ?? ''))}</text></g>`;
  }
  if (e.tipo === 'testo') {
    const righe = String(e.testo || '').split('\n'), m = e.misura || 28, y0 = e.y + e.h / 2 - (righe.length - 1) * m * 0.6;
    return `<g ${a}><rect x="${e.x}" y="${e.y}" width="${e.w}" height="${e.h}" fill="transparent"/><text x="${e.x + e.w / 2}" text-anchor="middle" dominant-baseline="central" font-family="${FONT}" font-weight="${e.peso || 600}" font-size="${m}" fill="${e.colore}">${righe.map((r, i) => `<tspan x="${e.x + e.w / 2}" y="${y0 + i * m * 1.2}">${esc(r)}</tspan>`).join('')}</text></g>`;
  }
  if (e.tipo === 'immagine') {
    return e.src ? `<g ${a}><rect x="${e.x}" y="${e.y}" width="${e.w}" height="${e.h}" fill="transparent"/><image href="${esc(url(e.src))}" x="${e.x}" y="${e.y}" width="${e.w}" height="${e.h}" preserveAspectRatio="xMidYMid meet"/></g>`
      : `<g ${a}><rect x="${e.x}" y="${e.y}" width="${e.w}" height="${e.h}" fill="#E6E6EA" stroke="#8A8A93" stroke-dasharray="6 4"/></g>`;
  }
  return '';
}
/** La plancia intera: fondo, elementi; i collegamenti fra gli spazi subito sotto il primo spazio. */
export function svgPlancia(P, { url = (s) => s, extra = '', classe = '' } = {}) {
  P = valoriSicuri(P);
  const els = P.elementi.filter((e) => !e.nascosto), spazi = new Map(els.filter((e) => e.tipo === 'spazio').map((e) => [String(e.numero), e]));
  const centro = (e) => [e.x + e.w / 2, e.y + e.h / 2];
  const linee = els.filter((e) => e.tipo === 'spazio').flatMap((e) => String(e.collegamenti || '').split(/[\s,;]+/).filter(Boolean).map((n) => spazi.get(n)).filter((b) => b && b !== e)
    .map((b) => { const [x1, y1] = centro(e), [x2, y2] = centro(b); return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${e.bordo}" stroke-width="${Math.max(2, (e.spessore || 2) * 1.5)}" stroke-linecap="round" opacity="0.7"/>`; }));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${P.l} ${P.h}"${classe ? ` class="${classe}"` : ''}><rect width="${P.l}" height="${P.h}" rx="${Math.min(P.l, P.h) * 0.02}" fill="${P.fondo || '#E9DFC9'}"/>${els.map((e, i) => (i === els.findIndex((x) => x.tipo === 'spazio') ? linee.join('') : '') + svgElemento(e, url)).join('')}${extra}</svg>`;
}

/* --- template: quattro punti di partenza, in proporzione alla misura --- */
export const TEMPLATE = [
  ['punti', tr('x.plance.tpl_punti'), (W, H) => [
    nuovo('tracciato', 24, 24, W - 48, 56, { caselle: 20, da: 0 }),
    nuovo('testo', W / 2 - 200, 104, 400, 56, { testo: 'La tua plancia', misura: 34 }),
    ...['Legno', 'Pietra', 'Oro'].map((n, i) => nuovo('zona', 24 + i * (W - 48) / 3 + (i ? 8 : 0), 184, (W - 48) / 3 - 8, H - 208, { etichetta: n, colore: ['#C9A06B', '#B8BCC4', '#F2D27A'][i] })),
  ]],
  ['azioni', tr('x.plance.tpl_azioni'), (W, H) => [
    nuovo('testo', W / 2 - 200, 32, 400, 56, { testo: 'Azioni', misura: 34 }),
    ...[0, 1, 2, 3].map((i) => nuovo('spazio', W * (i + 1) / 5 - 56, H / 2 - 56, 112, 112, { numero: i + 1, tipoSpazio: 'azione', colore: '#C9D6F7', collegamenti: i < 3 ? String(i + 2) : '' })),
    nuovo('zona', 24, H - 160, W - 48, 136, { etichetta: 'Riserva' }),
  ]],
  ['percorso', tr('x.plance.tpl_percorso'), (W, H) => {
    const n = 8, cols = 4, r = 96;
    return [...Array.from({ length: n }, (_, i) => { const riga = Math.floor(i / cols), c = riga % 2 ? cols - 1 - (i % cols) : i % cols;
      return nuovo('spazio', W * (c + 1) / (cols + 1) - r / 2, H * (riga + 1) / 3 - r / 2, r, r, { numero: i + 1, tipoSpazio: i === 0 ? 'inizio' : i === n - 1 ? 'bonus' : 'normale', colore: TIPI_SPAZIO[i === 0 ? 1 : i === n - 1 ? 2 : 0][2], collegamenti: i < n - 1 ? String(i + 2) : '' }); })];
  }],
  ['griglia', tr('x.plance.tpl_griglia'), (W, H) => [
    nuovo('tracciato', 24, 24, 64, H - 48, { caselle: 10, da: 1 }),
    ...[0, 1, 2, 3].map((i) => nuovo('zona', 112 + (i % 2) * (W - 136) / 2 + (i % 2 ? 8 : 0), 24 + Math.floor(i / 2) * (H - 48) / 2 + (i > 1 ? 8 : 0), (W - 136) / 2 - 8, (H - 48) / 2 - 8, { etichetta: ['Mano', 'Edifici', 'Lavoratori', 'Punti'][i] })),
  ]],
];

/** Il dialogo "Nuova plancia": Da template (miniature) o Vuota (A4, A5, quadrata o libera). Sceglie e apre l'editor. */
export function nuovaPlancia(g) {
  const dlg = document.createElement('dialog');
  dlg.className = 'scelta-dialog pe-dialogo';
  let scheda = 'template', misura = 'a4';
  const dim = () => { const m = MISURE.find((x) => x[0] === misura); return m ? [m[2], m[3]] : [Number(dlg.querySelector('[data-l]')?.value) || 1000, Number(dlg.querySelector('[data-h]')?.value) || 700]; };
  const paint = () => {
    const [W, H] = [1123, 794];
    dlg.innerHTML = `<form method="dialog"><h2>${tr('x.plance.nuova')}</h2>
      <label class="ce-campo"><span>${tr('d.nome')}</span><input data-nome value="Plancia del giocatore" maxlength="80" required></label>
      <div class="seg pe-schede" role="tablist">${[['template', tr('x.plance.da_template')], ['vuota', tr('x.plance.vuota')]].map(([k, n]) => `<button type="button" role="tab" data-scheda="${k}" aria-pressed="${scheda === k}" aria-selected="${scheda === k}">${n}</button>`).join('')}</div>
      ${scheda === 'template' ? `<div class="pe-template">${TEMPLATE.map(([k, n, f]) => `<button type="button" class="pe-tpl" data-tpl="${k}">${svgPlancia({ l: W, h: H, elementi: f(W, H) })}<span>${esc(n)}</span></button>`).join('')}</div><p class="hint">${tr('x.plance.misura_a4')}</p>`
      : `<div class="pe-misure">${[...MISURE, ['libera', tr('x.plance.libera')]].map(([k, n, w, h]) => `<button type="button" class="pe-misura" data-misura="${k}" aria-pressed="${misura === k}"><b>${n}</b><span class="mono">${w ? `${w}×${h}` : tr('x.plance.l_x_a')}</span></button>`).join('')}</div>
        ${misura === 'libera' ? `<div class="ce-griglia2"><label class="ce-num"><span>${tr('x.plance.larghezza_px')}</span><input type="number" min="100" max="4000" value="1000" data-l></label><label class="ce-num"><span>${tr('x.plance.altezza_px')}</span><input type="number" min="100" max="4000" value="700" data-h></label></div>` : ''}
        <div class="row pe-azioni"><button type="button" class="btn ink" data-vuota>${tr('x.plance.crea_vuota')}</button></div>`}
      <button type="button" class="btn ghost small pe-chiudi" data-chiudi aria-label="${tr('d.chiudi')}">×</button></form>`;
    const nome = () => dlg.querySelector('[data-nome]').value.trim() || 'Plancia';
    dlg.querySelectorAll('[data-scheda]').forEach((b) => b.addEventListener('click', () => { const n = nome(); scheda = b.dataset.scheda; paint(); dlg.querySelector('[data-nome]').value = n; }));
    dlg.querySelectorAll('[data-misura]').forEach((b) => b.addEventListener('click', () => { const n = nome(); misura = b.dataset.misura; paint(); dlg.querySelector('[data-nome]').value = n; }));
    dlg.querySelectorAll('[data-tpl]').forEach((b) => b.addEventListener('click', () => apri({ nome: nome(), l: W, h: H, fondo: '#E9DFC9', elementi: TEMPLATE.find((t) => t[0] === b.dataset.tpl)[2](W, H) })));
    dlg.querySelector('[data-vuota]')?.addEventListener('click', () => { const [l, h] = dim(); if (!(l >= 100 && l <= 4000 && h >= 100 && h <= 4000)) return; apri({ nome: nome(), l, h, fondo: '#E9DFC9', elementi: [] }); });
    dlg.querySelector('[data-chiudi]').addEventListener('click', () => dlg.close());
  };
  const apri = (P) => { sessionStorage.setItem('reiner.plancia.nuova', JSON.stringify(P)); dlg.close(); location.hash = `#/crea/2d/plancia/${encodeURIComponent(g)}/nuova`; };
  dlg.addEventListener('close', () => dlg.remove());
  document.body.append(dlg);
  paint();
  dlg.showModal();
}

/** La pagina dell'editor. D = {api, toast, raw, giocaDigital(g)} da app.js. */
export async function viewEditorPlancia(page, g, id, D) {
  let P;
  if (id === 'nuova') { P = JSON.parse(sessionStorage.getItem('reiner.plancia.nuova') || 'null'); if (!P) { location.hash = '#/crea/2d/plance'; return; } }
  else P = await D.api(`/api/plance/una?g=${encodeURIComponent(g)}&id=${encodeURIComponent(id)}`);
  let sel = new Set(), strumento = 'seleziona', griglia = true, aggancio = true, zoom = 0, azione = null, salvata = id !== 'nuova';
  const storia = [], futuro = [];
  const url = (s) => (/^(data:|\/|https?:)/.test(s) ? s : D.raw(g, s));
  const el = (i) => P.elementi.find((e) => e.id === i);
  const scelti = () => P.elementi.filter((e) => sel.has(e.id));   // nell'ordine dei livelli
  const uno = () => (sel.size === 1 ? el([...sel][0]) || null : null);
  const snap = (v) => (aggancio ? Math.round(v / GRIGLIA) * GRIGLIA : Math.round(v));
  const prima = () => { storia.push(JSON.stringify(P)); if (storia.length > 100) storia.shift(); futuro.length = 0; salvata = false; };
  const torna = (da, a) => { if (!da.length) return; a.push(JSON.stringify(P)); P = JSON.parse(da.pop()); sel = new Set([...sel].filter(el)); tutto(); };

  page.innerHTML = `<div class="pe">
    <div class="pe-testa"><a class="btn ghost small" href="#/crea/2d/plance">${tr('x.plance.torna')}</a><input class="pe-nome" data-nome aria-label="${tr('x.plance.nome_plancia')}" maxlength="80">
      <button class="btn ghost small icon" data-annulla title="${tr('x.plance.annulla_z')}" aria-label="${tr('d.annulla')}"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14L4 9l5-5M4 9h10a6 6 0 010 12h-3"/></svg></button>
      <button class="btn ghost small icon" data-ripeti title="${tr('x.plance.ripeti_y')}" aria-label="${tr('x.plance.ripeti')}"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 14l5-5-5-5M20 9H10a6 6 0 000 12h3"/></svg></button>
      <label class="ce-check"><input type="checkbox" data-griglia checked> ${tr('d.griglia')}</label><label class="ce-check"><input type="checkbox" data-aggancio checked> ${tr('x.plance.aggancio')}</label>
      <span class="spacer"></span><button class="btn ink" data-salva>${tr('x.plance.salva_gioco')}</button></div>
    <div class="pe-corpo"><nav class="pe-strumenti" aria-label="${tr('x.plance.strumenti')}">${STRUMENTI.map(([k, s, n, ic]) => `<button data-strumento="${s}" title="${n} (${k})" aria-label="${n}"><svg viewBox="0 0 24 24" width="22" height="22">${ic}</svg><span>${n}</span><kbd>${k}</kbd></button>`).join('')}<input type="file" hidden accept="image/png,image/jpeg" data-file></nav>
      <section class="pe-centro" data-tela></section><aside class="pe-dx" data-dx></aside></div></div>`;
  const tela = page.querySelector('[data-tela]'), dx = page.querySelector('[data-dx]');
  page.querySelector('[data-nome]').value = P.nome || '';
  page.querySelector('[data-nome]').addEventListener('input', (ev) => { P.nome = ev.target.value; salvata = false; });

  /* --- tela --- */
  let svg = null;
  const disegna = () => {
    const e = uno(), k = P.l / 900;
    let extra = '';
    if (griglia) extra += `<g pointer-events="none" stroke="#000" stroke-opacity="0.07" stroke-width="${k}">${Array.from({ length: Math.floor(P.l / GRIGLIA / 2) }, (_, i) => `<line x1="${(i + 1) * GRIGLIA * 2}" y1="0" x2="${(i + 1) * GRIGLIA * 2}" y2="${P.h}"/>`).join('')}${Array.from({ length: Math.floor(P.h / GRIGLIA / 2) }, (_, i) => `<line x1="0" y1="${(i + 1) * GRIGLIA * 2}" x2="${P.l}" y2="${(i + 1) * GRIGLIA * 2}"/>`).join('')}</g>`;
    // ogni scelto ha la sua cornice (tratteggiata se bloccato); le maniglie solo con un elemento solo e non bloccato
    extra += scelti().map((x) => `<rect x="${x.x}" y="${x.y}" width="${x.w}" height="${x.h}" class="ce-cornice" stroke-width="${k * 1.5}"${x.bloccato ? ` stroke-dasharray="${6 * k} ${4 * k}"` : ''}/>`).join('');
    if (e && !e.bloccato) {
      const pts = [['nw', e.x, e.y], ['n', e.x + e.w / 2, e.y], ['ne', e.x + e.w, e.y], ['e', e.x + e.w, e.y + e.h / 2], ['se', e.x + e.w, e.y + e.h], ['s', e.x + e.w / 2, e.y + e.h], ['sw', e.x, e.y + e.h], ['w', e.x, e.y + e.h / 2]];
      extra += pts.map(([m, x, y]) => `<rect x="${x - 6 * k}" y="${y - 6 * k}" width="${12 * k}" height="${12 * k}" class="ce-maniglia" data-man="${m}" stroke-width="${k * 1.5}" style="cursor:${m}-resize"/>`).join('');
    }
    if (azione?.tipo === 'crea') { const r = rettCrea(); extra += `<rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" class="ce-cornice" stroke-dasharray="${8 * k} ${5 * k}" stroke-width="${k * 1.5}"/>`; }
    if (azione?.tipo === 'riquadro') { const r = rett(azione.p, azione.q); extra += `<rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" class="pe-lazo" stroke-width="${k * 1.2}"/>`; }
    tela.innerHTML = svgPlancia(P, { url, extra, classe: `pe-svg${strumento !== 'seleziona' ? ' crea' : ''}` });
    svg = tela.querySelector('svg');
    if (zoom) svg.style.width = `${zoom}px`;
  };
  const aPunto = (ev) => { const p = svg.createSVGPoint(); p.x = ev.clientX; p.y = ev.clientY; return p.matrixTransform(svg.getScreenCTM().inverse()); };
  const rett = (a, b) => ({ x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(b.x - a.x), h: Math.abs(b.y - a.y) });
  const rettCrea = () => { const r = rett(azione.p, azione.q || azione.p); return { x: snap(r.x), y: snap(r.y), w: snap(r.w), h: snap(r.h) }; };
  const aggiungi = (e) => { prima(); P.elementi.push(e); sel = new Set([e.id]); strumento = 'seleziona'; tutto(); };
  tela.addEventListener('pointerdown', (ev) => {
    if (!svg || ev.button !== 0) return;
    const p = aPunto(ev);
    if (strumento !== 'seleziona' && strumento !== 'immagine') { azione = { tipo: 'crea', p, q: p }; tela.setPointerCapture(ev.pointerId); return; }
    const man = ev.target.closest('[data-man]');
    if (man && uno()) { prima(); const e = uno(); azione = { tipo: 'misura', m: man.dataset.man, e, o: { ...e }, p }; tela.setPointerCapture(ev.pointerId); return; }
    // sotto il puntatore: il più in alto non bloccato; se sono tutti bloccati il più in alto (si sceglie ma non si sposta)
    const sotto = P.elementi.filter((e) => p.x >= e.x && p.x <= e.x + e.w && p.y >= e.y && p.y <= e.y + e.h);
    const preso = sotto.filter((e) => !e.bloccato).pop() || sotto.pop();
    if (!preso) {   // sul vuoto: il riquadro di selezione (con Maiusc si aggiunge a quella che c'è)
      azione = { tipo: 'riquadro', p, q: p, base: ev.shiftKey ? new Set(sel) : new Set() };
      if (!ev.shiftKey) sel = new Set();
      tela.setPointerCapture(ev.pointerId); tutto(); return;
    }
    const suo = conGruppi(P.elementi, [preso.id]);
    if (ev.shiftKey) { const via = sel.has(preso.id); suo.forEach((i) => (via ? sel.delete(i) : sel.add(i))); tutto(); return; }
    if (!sel.has(preso.id)) { sel = suo; tutto(); }
    const mobili = scelti().filter((e) => !e.bloccato);
    if (!mobili.length) return;
    prima(); azione = { tipo: 'sposta', o: mobili.map((e) => [e, e.x, e.y]), p }; tela.setPointerCapture(ev.pointerId);
  });
  tela.addEventListener('pointermove', (ev) => {
    if (!azione) return;
    const p = aPunto(ev), dx_ = p.x - azione.p.x, dy = p.y - azione.p.y;
    if (azione.tipo === 'crea') azione.q = p;
    else if (azione.tipo === 'riquadro') { azione.q = p; sel = new Set([...azione.base, ...conGruppi(P.elementi, nelRiquadro(P.elementi, rett(azione.p, p)))]); }
    else if (azione.tipo === 'sposta') for (const [e, x, y] of azione.o) { e.x = snap(x + dx_); e.y = snap(y + dy); }
    else {
      const e = azione.e, o = azione.o, m = azione.m;
      let { x, y, w, h } = o;
      if (m.includes('e')) w = o.w + dx_;
      if (m.includes('s')) h = o.h + dy;
      if (m.includes('w')) { x = o.x + dx_; w = o.w - dx_; }
      if (m.includes('n')) { y = o.y + dy; h = o.h - dy; }
      Object.assign(e, { x: snap(x), y: snap(y), w: Math.max(16, snap(w)), h: Math.max(16, snap(h)) });
    }
    disegna();
    if (azione.tipo === 'riquadro') destra();
    else if (azione.tipo !== 'crea') destraNumeri();
  });
  const fine = () => {
    if (azione?.tipo === 'crea') {   // un clic mette l'elemento nella misura di partenza, un trascinamento lo disegna
      const r = rettCrea(), [mw, mh] = MIN[strumento];
      const piccolo = r.w < 24 || r.h < 24, x = piccolo ? snap(azione.p.x - mw / 2) : r.x, y = piccolo ? snap(azione.p.y - mh / 2) : r.y;
      const n = strumento === 'spazio' ? 1 + Math.max(0, ...P.elementi.filter((e) => e.tipo === 'spazio').map((e) => Number(e.numero) || 0)) : undefined;
      azione = null;
      aggiungi(nuovo(strumento, Math.max(0, x), Math.max(0, y), piccolo ? mw : r.w, piccolo ? mh : r.h, n ? { numero: n } : {}));
      return;
    }
    if (azione) { azione = null; tutto(); }
  };
  tela.addEventListener('pointerup', fine);
  tela.addEventListener('pointercancel', fine);
  tela.addEventListener('dblclick', () => { if (uno()?.tipo === 'testo') dx.querySelector('[data-p="testo"]')?.focus(); });

  /* --- strumenti --- */
  const fileIn = page.querySelector('[data-file]');
  const scegli = (s) => {
    if (s === 'immagine') { fileIn.click(); return; }
    strumento = s; strumenti(); disegna();
  };
  const strumenti = () => page.querySelectorAll('[data-strumento]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.strumento === strumento)));
  page.querySelectorAll('[data-strumento]').forEach((b) => b.addEventListener('click', () => scegli(b.dataset.strumento)));
  fileIn.addEventListener('change', async () => {
    const f = fileIn.files[0]; fileIn.value = '';
    if (!f) return;
    try {
      const r = await fetch(`/api/carte-editor/immagine?g=${encodeURIComponent(g)}`, { method: 'POST', body: f }).then((x) => x.json());
      if (!r.p) throw new Error(r.errore || tr('x.plance.no_immagine'));
      const im = new Image(); im.src = url(r.p); await im.decode().catch(() => {});
      const w = 320, h = Math.round(320 * (im.naturalHeight || 1) / (im.naturalWidth || 1));
      const e = uno();
      if (e?.tipo === 'immagine') { prima(); e.src = r.p; tutto(); } else aggiungi(nuovo('immagine', snap(P.l / 2 - w / 2), snap(P.h / 2 - h / 2), w, h, { src: r.p }));
    } catch (err) { D.toast(err.message, true); }
  });

  /* --- azioni sulla selezione (le stesse di Modifica il tavolo e dell'editor di carte) --- */
  const CONTENUTO = ['id', 'tipo', 'x', 'y', 'w', 'h', 'testo', 'etichetta', 'numero', 'tipoSpazio', 'collegamenti', 'caselle', 'da', 'src', 'gruppo', 'bloccato', 'nome'];
  const fai = (a) => {
    const cc = scelti();
    if (!cc.length) return;
    prima();
    if (a === 'duplica') {
      const gruppi = new Map(), copie = cc.map((e) => ({ ...JSON.parse(JSON.stringify(e)), id: nuovoId(), x: e.x + GRIGLIA, y: e.y + GRIGLIA, bloccato: false }));
      for (const c of copie) if (c.gruppo) { if (!gruppi.has(c.gruppo)) gruppi.set(c.gruppo, `g${nuovoId()}`); c.gruppo = gruppi.get(c.gruppo); }   // la copia di un gruppo è un gruppo nuovo
      const usati = new Set(P.elementi.filter((e) => e.tipo === 'spazio').map((e) => Number(e.numero))), rinum = new Map();
      for (const c of copie) if (c.tipo === 'spazio') { let n = 1; while (usati.has(n)) n++; usati.add(n); rinum.set(String(c.numero), String(n)); c.numero = n; }
      const nomi = new Set(P.elementi.map(nomeLiv));
      for (const c of copie) {
        if (c.tipo === 'spazio') { c.collegamenti = String(c.collegamenti || '').split(/[\s,]+/).filter(Boolean).map((x) => rinum.get(x) || x).join(', '); continue; }   // i collegamenti fra copie seguono la copia
        const base = `${nomeLiv(c).replace(/ copia( \d+)?$/, '')} copia`;
        let nome = base, k = 2; while (nomi.has(nome)) nome = `${base} ${k++}`;
        nomi.add(nome); c.nome = nome;
      }
      P.elementi.push(...copie); sel = new Set(copie.map((c) => c.id));
    }
    if (a === 'raggruppa') raggruppa(P.elementi, [...sel]);
    if (a === 'separa') separa(P.elementi, [...sel]);
    if (a === 'blocca') { const tutti = cc.every((e) => e.bloccato); cc.forEach((e) => { e.bloccato = !tutti; }); }
    if (['avanti', 'indietro', 'primo', 'fondo'].includes(a)) riordina(P.elementi, [...sel], a);
    if (a === 'ripristina') cc.forEach((e) => {   // via colori, bordi e caratteri cambiati: tornano quelli dello strumento; contenuto e posto restano
      for (const k of Object.keys(e)) if (!CONTENUTO.includes(k)) delete e[k];
      Object.assign(e, Object.fromEntries(Object.entries(DEF[e.tipo] || {}).filter(([k]) => !CONTENUTO.includes(k))));
      if (e.tipo === 'spazio') e.colore = TIPI_SPAZIO.find((t) => t[0] === (e.tipoSpazio || 'normale'))[2];
    });
    if (a === 'elimina') { P.elementi = P.elementi.filter((e) => !sel.has(e.id)); sel = new Set(); }
    if (a.startsWith('allinea:')) allinea(cc.filter((e) => !e.bloccato), a.slice(8));
    tutto();
  };

  /* --- Proprietà e Livelli --- */
  const num = (k, n, v, extra = '') => `<label class="ce-num"><span>${n}</span><input type="number" data-p="${k}" value="${Math.round((Number(v) || 0) * 10) / 10}"${extra}></label>`;
  const col = (k, n, v) => `<label class="ce-num pe-col"><span>${n}</span><input type="color" data-p="${k}" value="${/^#[0-9a-f]{6}$/i.test(v || '') ? v : '#000000'}"></label>`;
  const nomeTipo = (e) => STRUMENTI.find((s) => s[1] === e.tipo)?.[2] || e.tipo;
  const nomeLiv = (e) => e.nome || (e.tipo === 'testo' ? String(e.testo || tr('d.testo')).split('\n')[0].slice(0, 28) : e.tipo === 'zona' && e.etichetta ? `${tr('x.plance.zona_di', { x: e.etichetta })}` : e.tipo === 'spazio' ? `${tr('x.plance.spazio_n', { n: e.numero ?? '' })}` : nomeTipo(e));
  const azioniHTML = () => {
    const cc = scelti(), n = cc.length, gr = cc.some((e) => e.gruppo), bl = cc.every((e) => e.bloccato);
    return `${n > 1 ? `<h3 class="nav-label">${tr('x.plance.allinea')}</h3>${barraAllinea()}` : ''}
      <div class="pe-azioni-sel"><button class="btn small" data-fai="duplica" title="${tr('x.plance.duplica_d')}">${tr('d.duplica')}</button>
        ${n > 1 && !(gr && new Set(cc.map((e) => e.gruppo)).size === 1 && cc.every((e) => e.gruppo)) ? `<button class="btn small" data-fai="raggruppa" title="${tr('x.plance.raggruppa_g')}">${tr('x.plance.raggruppa')}</button>` : ''}
        ${gr ? `<button class="btn small" data-fai="separa" title="${tr('x.plance.separa_g')}">${tr('x.plance.separa')}</button>` : ''}
        <button class="btn small" data-fai="blocca" title="${bl ? tr('x.plance.sblocca') : tr('x.plance.blocca')} (Ctrl+L)">${bl ? tr('x.plance.sblocca') : tr('x.plance.blocca')}</button>
</div>
      ${barraOrdine()}
      <button type="button" class="pe-ripristina" data-fai="ripristina" title="${tr('x.plance.ripristina_nota')}">${tr('x.plance.ripristina')}</button>`;
  };
  const eliminaHTML = () => `<div class="row pe-elimina"><button class="btn ghost small" data-fai="elimina">${tr('d.elimina')}${sel.size > 1 ? ` (${sel.size})` : ''}</button></div>`;
  // Livelli: dal davanti (in alto) al fondo; clic sceglie, Maiusc/Ctrl aggiunge o toglie, il lucchetto blocca
  const livelliHTML = () => `<h3 class="nav-label">${tr('x.plance.livelli')}</h3>${P.elementi.length ? `<ol class="ce-livelli" data-livelli>${[...P.elementi].reverse().map((e) => `<li class="ce-liv${sel.has(e.id) ? ' attivo' : ''}" data-liv="${esc(e.id)}" draggable="true"><svg class="pe-liv-ic" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">${STRUMENTI.find((s) => s[1] === e.tipo)?.[3] || ''}</svg><span class="ce-liv-nome">${e.gruppo ? `<span class="pe-gr" title="${tr('x.plance.in_gruppo')}">⧉</span> ` : ''}${esc(nomeLiv(e))}</span><button class="ce-liv-b${e.bloccato ? ' on' : ''}" data-liv-lucchetto aria-pressed="${Boolean(e.bloccato)}" aria-label="${e.bloccato ? tr('x.plance.sblocca') : tr('x.plance.blocca')}" title="${e.bloccato ? tr('x.plance.sblocca') : tr('x.plance.blocca')}">${e.bloccato ? IC_LUCCHETTO : IC_APERTO}</button></li>`).join('')}</ol><div class="ce-liv-linea" data-liv-linea hidden></div>` : `<p class="hint">${tr('x.plance.nessun_elemento')}</p>`}`;
  const destraNumeri = () => { const e = uno(); if (e) for (const k of ['x', 'y', 'w', 'h']) { const i = dx.querySelector(`[data-p="${k}"]`); if (i && document.activeElement !== i) i.value = Math.round(e[k] * 10) / 10; } };
  const destra = () => {
    const e = uno();
    let h;
    if (!sel.size) {
      h = `<h3 class="nav-label">${tr('x.plance.plancia')}</h3><div class="ce-griglia2">${num('l', tr('x.plance.larghezza'), P.l, ' min="100" max="4000" data-plancia')}${num('h', tr('x.plance.altezza'), P.h, ' min="100" max="4000" data-plancia')}</div>
        <label class="ce-num pe-col"><span>${tr('x.plance.fondo')}</span><input type="color" data-fondo value="${esc(P.fondo || '#E9DFC9')}"></label>
        <p class="hint">${tr('x.plance.aiuto')}</p>`;
    } else if (!e) {
      h = `<h3 class="nav-label">${tr('x.plance.n_elementi', { n: sel.size })}</h3>${azioniHTML()}`;
    } else {
      h = `<h3 class="nav-label">${tr('x.plance.proprieta')} · ${esc(nomeTipo(e))}${e.bloccato ? tr('x.plance.bloccato') : ''}</h3><div class="ce-griglia2">${num('x', 'X', e.x)}${num('y', 'Y', e.y)}${num('w', tr('x.plance.l'), e.w)}${num('h', tr('x.plance.a'), e.h)}</div>`;
      if (e.tipo === 'testo') h += `<label class="ce-campo"><span>${tr('d.testo')}</span><textarea rows="2" data-p="testo">${esc(e.testo || '')}</textarea></label><div class="ce-griglia2">${num('misura', tr('x.plance.misura'), e.misura)}${col('colore', tr('d.colore'), e.colore)}</div>`;
      if (e.tipo === 'zona') h += `<label class="ce-campo"><span>${tr('x.plance.etichetta')}</span><input data-p="etichetta" value="${esc(e.etichetta || '')}"></label>`;
      if (e.tipo === 'tracciato') h += `<div class="ce-griglia2">${num('caselle', tr('x.plance.caselle'), e.caselle, ' min="1" max="60"')}${num('da', tr('x.plance.parte_da'), e.da)}</div>`;
      if (e.tipo === 'spazio') h += `<div class="ce-griglia2">${num('numero', tr('d.numero'), e.numero)}<label class="ce-num"><span>${tr('x.plance.tipo')}</span><select data-tipo-spazio>${TIPI_SPAZIO.map(([k, n]) => `<option value="${k}"${(e.tipoSpazio || 'normale') === k ? ' selected' : ''}>${n}</option>`).join('')}</select></label></div>
        <label class="ce-campo"><span>${tr('x.plance.collegamenti')} <span class="hint">${tr('x.plance.collegamenti_es')}</span></span><input data-p="collegamenti" value="${esc(e.collegamenti || '')}" placeholder="—"></label>`;
      if (e.tipo !== 'testo' && e.tipo !== 'immagine') h += `<div class="ce-griglia2">${col('colore', tr('d.colore'), e.colore)}${col('bordo', tr('x.plance.bordo'), e.bordo)}</div><label class="ce-campo"><span>${tr('x.plance.spessore')} <span class="mono">${e.spessore || 0} px</span></span><input type="range" min="0" max="12" step="1" value="${e.spessore || 0}" data-p="spessore"></label>`;
      if (e.tipo === 'zona') h += `<label class="ce-campo"><span>${tr('x.plance.angoli')} <span class="mono">${e.raggio || 0}</span></span><input type="range" min="0" max="48" step="1" value="${e.raggio || 0}" data-p="raggio"></label><label class="ce-campo"><span>${tr('x.plance.opacita')} <span class="mono">${Math.round((e.opacita ?? 1) * 100)}%</span></span><input type="range" min="0" max="1" step="0.05" value="${e.opacita ?? 1}" data-p="opacita"></label>`;
      if (e.tipo === 'immagine') h += `<button class="btn small" data-sostituisci>${tr('x.plance.sostituisci')}</button>`;
      h += azioniHTML();
    }
    dx.innerHTML = h + livelliHTML() + (sel.size ? eliminaHTML() : '');
    dx.querySelectorAll('[data-plancia]').forEach((i) => i.addEventListener('change', () => { const v = Number(i.value); if (v >= 100 && v <= 4000) { prima(); P[i.dataset.p] = Math.round(v); tutto(); } }));
    dx.querySelector('[data-fondo]')?.addEventListener('input', (ev) => { if (!ev.target._f) { prima(); ev.target._f = true; } P.fondo = ev.target.value; disegna(); });
    if (e) dx.querySelectorAll('[data-p]').forEach((i) => i.addEventListener('input', () => {
      if (!i._f) { prima(); i._f = true; }
      const k = i.dataset.p;
      e[k] = i.type === 'number' || i.type === 'range' ? Number(i.value) : i.value;
      if (k === 'caselle') e.caselle = Math.max(1, Math.min(60, Math.round(e.caselle) || 1));
      disegna();
      if (i.type === 'range') i.previousElementSibling.querySelector('.mono').textContent = k === 'opacita' ? `${Math.round(e[k] * 100)}%` : k === 'spessore' ? `${e[k]} px` : `${e[k]}`;
    }));
    dx.querySelector('[data-tipo-spazio]')?.addEventListener('change', (ev) => { prima(); e.tipoSpazio = ev.target.value; e.colore = TIPI_SPAZIO.find((t) => t[0] === e.tipoSpazio)[2]; tutto(); });
    dx.querySelector('[data-sostituisci]')?.addEventListener('click', () => fileIn.click());
    dx.querySelectorAll('[data-fai]').forEach((b) => b.addEventListener('click', () => fai(b.dataset.fai)));
    dx.querySelectorAll('[data-allinea]').forEach((b) => b.addEventListener('click', () => fai(`allinea:${b.dataset.allinea}`)));
    const lv = dx.querySelector('[data-livelli]');   // trascinare una riga cambia il livello, come nell'editor di carte
    if (lv) trascinaLivelli(lv, dx.querySelector('[data-liv-linea]'), { elenco: () => P.elementi, cambia: (nuovo) => { prima(); P.elementi = nuovo; tutto(); } });
    dx.querySelectorAll('[data-liv]').forEach((r) => r.addEventListener('click', (ev) => {
      const i = r.dataset.liv;
      if (ev.target.closest('[data-liv-lucchetto]')) { prima(); el(i).bloccato = !el(i).bloccato; tutto(); return; }
      if (ev.shiftKey || ev.ctrlKey || ev.metaKey) { if (sel.has(i)) sel.delete(i); else sel.add(i); } else sel = new Set([i]);
      tutto();
    }));
  };
  const tutto = () => { disegna(); destra(); strumenti(); };

  /* --- testa --- */
  page.querySelector('[data-annulla]').addEventListener('click', () => torna(storia, futuro));
  page.querySelector('[data-ripeti]').addEventListener('click', () => torna(futuro, storia));
  page.querySelector('[data-griglia]').addEventListener('change', (ev) => { griglia = ev.target.checked; disegna(); });
  page.querySelector('[data-aggancio]').addEventListener('change', (ev) => { aggancio = ev.target.checked; });
  const salva = page.querySelector('[data-salva]');
  salva.addEventListener('click', async () => {
    if (!String(P.nome || '').trim()) { D.toast(tr('x.plance.dai_nome'), true); page.querySelector('[data-nome]').focus(); return; }
    salva.disabled = true; salva.textContent = tr('x.plance.salvo');
    try {
      const png = await rasterizza(svgPlancia(P, { url }), P.l, 'image/png');
      const r = await D.api(`/api/plance/salva?g=${encodeURIComponent(g)}`, { method: 'POST', body: JSON.stringify({ plancia: P, png }) });
      P.id = r.id; salvata = true;
      if (id === 'nuova') { sessionStorage.removeItem('reiner.plancia.nuova'); history.replaceState(null, '', `#/crea/2d/plancia/${encodeURIComponent(g)}/${encodeURIComponent(r.id)}`); }
      if (r.nel_gioco) D.toast(`${tr('x.plance.salvata_in', { g: D.nomeGioco(g) })}`, false, { testo: tr('x.plance.apri'), fn: () => D.giocaDigital(g) });
      else D.toast(tr('x.plance.salvata'));
    } catch (err) { D.toast(err.message, true); }
    finally { salva.disabled = false; salva.textContent = tr('x.plance.salva_gioco'); }
  });

  /* --- tastiera (come Modifica il tavolo: Ctrl+D duplica, Ctrl+G raggruppa, Ctrl+Maiusc+G separa, Ctrl+L blocca) --- */
  const tasti = (ev) => {
    if (!page.isConnected) { document.removeEventListener('keydown', tasti); return; }
    if (document.querySelector('dialog[open]')) return;
    const scrive = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '');
    const ctrl = ev.ctrlKey || ev.metaKey, t = ev.key.toLowerCase();
    if (ctrl && !scrive && t === 'z') { ev.preventDefault(); torna(ev.shiftKey ? futuro : storia, ev.shiftKey ? storia : futuro); return; }
    if (ctrl && !scrive && t === 'y') { ev.preventDefault(); torna(futuro, storia); return; }
    if (scrive && ev.key === 'Escape') { document.activeElement.blur(); return; }   // Esc lascia il campo: i tasti tornano agli strumenti
    if (scrive || ev.altKey) return;
    if (ctrl) {
      const a = { a: 'tutti', d: 'duplica', g: ev.shiftKey ? 'separa' : 'raggruppa', l: 'blocca', ']': ev.shiftKey ? 'primo' : 'avanti', '[': ev.shiftKey ? 'fondo' : 'indietro', '}': 'primo', '{': 'fondo' }[t];
      if (!a) return;
      ev.preventDefault();
      if (a === 'tutti') { sel = new Set(P.elementi.map((e) => e.id)); tutto(); } else fai(a);
      return;
    }
    const s = STRUMENTI.find((x) => x[0] === ev.key.toUpperCase());
    if (s) { ev.preventDefault(); scegli(s[1]); return; }
    if (ev.key === 'Escape') { strumento = 'seleziona'; sel = new Set(); tutto(); return; }
    if ((ev.key === 'Delete' || ev.key === 'Backspace') && sel.size) { ev.preventDefault(); fai('elimina'); return; }
    const freccia = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[ev.key];
    const mobili = scelti().filter((e) => !e.bloccato);
    if (freccia && mobili.length) { ev.preventDefault(); prima(); const k = ev.shiftKey ? GRIGLIA : 1; mobili.forEach((e) => { e.x += freccia[0] * k; e.y += freccia[1] * k; }); tutto(); }
  };
  document.addEventListener('keydown', tasti);
  window.addEventListener('beforeunload', (ev) => { if (page.isConnected && !salvata) ev.preventDefault(); }, { once: true });
  tutto();
}
