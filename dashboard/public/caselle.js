// M14: l'editor delle caselle (richiesta 18 di Design). Tela SVG con forme, tratte e percorsi; la bozza si salva da sola
// in giochi/<g>/caselle-bozza.json e il motore la riceve solo con Applica (modello M13).
import { esc, bozzaVuota, controllaBozza, righeEffetti, percorsoDi, TIPI_EFFETTO, SOLO_PERCORSO, grigliaPredefinita, chiaviGriglia, viciniGriglia, geometriaGriglia, celleAccese, distribuisci, numeriCatan, latoChiave, territoriVuoti, viciniTerritori, centroRegione, areaRegione, unisciRegioni, generaMappa, formaGruppi, infoGruppo, rapportoEquilibrio, collegaIsole, territoriDaMappa, nomeEffetto, nomeForma } from './lib.js';
import { allinea as allineaEls, barraAllinea } from './canva.js';
import { t as tr, locale } from './lingua.js';
import { VISTE, simula, coppieConfuse, coloriSicuri, filtriSVG, nomeColore } from './daltonismo.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const GRIGLIA = 16;
const snap = (v) => Math.round(v / GRIGLIA) * GRIGLIA;

const STRUMENTI = [
  ['V', 'seleziona', tr('x.caselle.seleziona')], ['C', 'cerchio', tr('x.caselle.cerchio')], ['Q', 'quadrato', tr('x.caselle.quadrato')], ['T', 'triangolo', tr('x.caselle.triangolo')], ['R', 'rettangolo', tr('x.caselle.rettangolo')],
  ['-'], ['L', 'collega', tr('x.caselle.collega')], ['P', 'percorso', tr('x.caselle.percorso_str')], ['H', 'mano', tr('x.caselle.mano')],
];
const STRUMENTI_GRIGLIA = [
  ['V', 'seleziona', tr('x.caselle.seleziona')], ['B', 'pennello', tr('x.caselle.pennello')], ['E', 'gomma', tr('x.caselle.gomma')], ['N', 'numero', tr('d.numero')], ['U', 'bonus', tr('x.caselle.bonus_azione')],
  ['-'], ['L', 'lato', tr('x.caselle.lato')], ['H', 'mano', tr('x.caselle.mano')],
];
const STRUMENTI_TERRITORI = [
  ['V', 'seleziona', tr('x.caselle.seleziona_v')], ['D', 'disegna', tr('x.caselle.disegna')], ['K', 'dividi', tr('x.caselle.dividi')], ['M', 'unisci', tr('x.caselle.unisci')],
  ['S', 'mare', tr('x.caselle.mare')], ['G', 'gruppo', tr('x.caselle.gruppo_str')], ['F', 'partenza', tr('x.caselle.partenza_str')], ['-'], ['H', 'mano', tr('x.caselle.mano')],
];
const ICONA_STRUMENTO = {
  disegna: '<path d="M4 18L9 5l7 4 4 9z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><circle cx="4" cy="18" r="1.8" fill="currentColor"/><circle cx="9" cy="5" r="1.8" fill="currentColor"/>',
  dividi: '<path d="M4 8c4-4 12-4 16 0v8c-4 4-12 4-16 0z" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M12 2v20" stroke="currentColor" stroke-width="1.6" stroke-dasharray="2 2"/>',
  unisci: '<path d="M3 7h8v10H3zM13 7h8v10h-8z" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M9 12h6" stroke="currentColor" stroke-width="2"/>',
  mare: '<circle cx="5" cy="12" r="3" fill="currentColor"/><circle cx="19" cy="12" r="3" fill="currentColor"/><path d="M8 12h8" stroke="currentColor" stroke-width="2" stroke-dasharray="2 2"/>',
  gruppo: '<path d="M4 4h7v7H4zM13 13h7v7h-7z" fill="currentColor" opacity=".35"/><path d="M4 4h7v7H4zM13 13h7v7h-7zM13 4h7v7h-7zM4 13h7v7H4z" fill="none" stroke="currentColor" stroke-width="1.4"/>',
  partenza: '<circle cx="12" cy="12" r="8" fill="currentColor"/><text x="12" y="16" text-anchor="middle" font-size="10" font-family="monospace" fill="#fff">1</text>',
  pennello: '<path d="M4 20c3 0 4-2 4-4l9-9 3 3-9 9c-2 0-4 1-4 4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
  gomma: '<path d="M4 16l8-8 7 7-5 5H8zM10 20h10" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
  numero: '<circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="1.8"/><text x="12" y="16" text-anchor="middle" font-size="10" font-family="monospace" fill="currentColor">8</text>',
  bonus: '<path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2"/>',
  lato: '<path d="M6 4l12 16" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"/>',
  seleziona: '<path d="M5 3l12 8-6 1 3 7-2 1-3-7-4 4z" fill="currentColor"/>',
  cerchio: '<circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="2"/>',
  quadrato: '<rect x="4" y="4" width="16" height="16" rx="2" fill="none" stroke="currentColor" stroke-width="2"/>',
  triangolo: '<path d="M12 4l9 16H3z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
  rettangolo: '<rect x="2" y="7" width="20" height="11" rx="2" fill="none" stroke="currentColor" stroke-width="2"/>',
  collega: '<circle cx="5" cy="12" r="3" fill="currentColor"/><circle cx="19" cy="12" r="3" fill="currentColor"/><path d="M8 12h8" stroke="currentColor" stroke-width="2"/>',
  percorso: '<path d="M3 17c4-8 8 4 12-4l3-5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M15 6h4v4" fill="none" stroke="currentColor" stroke-width="2"/>',
  mano: '<path d="M8 13V5a1.5 1.5 0 013 0v6-8a1.5 1.5 0 013 0v8-6a1.5 1.5 0 013 0v9c0 4-2 7-6 7-3 0-5-2-6-4l-2-4a1.5 1.5 0 012.5-1.5z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>',
};

/** La pagina dell'editor. D = {api, toast, icon, enc, vestiTema(slug), apriChat()} da app.js. */
export async function viewCaselle(page, g, D) {
  const { api, toast, enc } = D;
  const prog = !!g.progetto;   // M19.2: un progetto di Crea mappa (una mappa di I miei asset), senza gioco
  const qp = prog ? `p=${enc(g.progetto)}` : `g=${enc(g.slug)}`;
  document.querySelector("#main")?.classList.add("flush", "editor-pieno");   // la tela occupa tutto lo spazio
  page.classList.add("pagina-piena");
  const dati = await api(`/api/caselle?${qp}`).catch((e) => { toast(e.message, true); return null; });
  if (!dati) return;
  let b = dati.bozza;
  for (const k of ['caselle', 'tratte', 'percorsi', 'risorse']) b[k] = b[k] || [];
  b.contenitori = b.contenitori?.length ? b.contenitori : bozzaVuota().contenitori;
  b.risorse = [...new Set([...b.risorse, ...dati.risorse_gioco])];
  let cont = 'tabellone';
  let sel = new Set();          // id delle caselle selezionate
  let selT = null;              // id della tratta selezionata
  let tool = 'seleziona';
  let view = { tx: 40, ty: 40, z: 1 };
  let storia = [], futuro = [];
  let sporca = false, banner = false;
  let collegaDa = null;         // Collega: la prima casella
  let fila = null;              // Percorso: le caselle cliccate finora
  let azione = null;            // trascinamento in corso
  let spazio = false;
  let vassoioChiuso = false;   // M19.2: il vassoio Da posizionare
  let ultimoDup = null;         // Ctrl+D ripetuto continua con lo stesso passo
  let appunti = null;

  page.innerHTML = `<div class="ec" data-ec>
    <header class="ec-top">${prog ? `<a class="btn ghost small" href="#/crea/mappa">${tr('x.caselle.progetti')}</a><input class="ec-nome-prog" data-nome-prog value="${esc(g.nome || dati.progetto?.nome || '')}" aria-label="${tr('x.caselle.nome_progetto')}" maxlength="80"><span class="mono hint" data-salvato>${tr('x.caselle.salvato')}</span>` : `<b class="ec-titolo">${tr('x.caselle.titolo')}</b><span class="hint">${tr('x.caselle.sottotitolo')}</span>`}
      <span class="spacer"></span>
      <button class="btn ghost small icon" data-undo title="${tr('x.caselle.annulla_z')}" aria-label="${tr('d.annulla')}">↶</button>
      <button class="btn ghost small icon" data-redo title="${tr('x.caselle.rifai_z')}" aria-label="${tr('x.caselle.rifai')}">↷</button>
      ${prog ? '' : `<span class="ec-stato" data-stato role="status"></span>
      <button class="btn ghost small" data-salva-lib title="${tr('x.caselle.salva_lib_nota')}">${tr('x.caselle.salva_lib')}</button>
      <button class="btn ink" data-applica>${tr('d.applica')}</button>`}</header>
    <div class="ec-corpo">
      <nav class="ec-strumenti" aria-label="${tr('x.caselle.strumenti')}">${STRUMENTI.map(([k, id, nome]) => (k === '-' ? '<hr>' : `<button type="button" class="ec-str" data-tool="${id}" title="${nome} (${k === 'H' ? tr('x.caselle.spazio_tasto') : k})" aria-label="${nome}"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">${ICONA_STRUMENTO[id]}</svg></button>`)).join('')}</nav>
      <section class="ec-tela-box">
        <div class="ec-schede" role="tablist">${b.contenitori.map((k) => `<button role="tab" class="ec-scheda" data-cont="${esc(k.id)}">${esc(k.nome)}<i class="ec-modo" data-modo-chip="${esc(k.id)}"></i></button>`).join('')}<span class="ec-nota" data-nota-cont></span></div>
        <div class="ec-banner" data-banner hidden></div>
        <svg class="ec-tela" data-tela tabindex="-1" aria-label="${tr('x.caselle.tela')}"><defs>
          <pattern id="ec-punti" width="16" height="16" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1" class="ec-punto"/></pattern>
          <marker id="ec-freccia" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" class="ec-freccia-punta"/></marker></defs>
          <rect class="ec-fondo" x="-5000" y="-5000" width="10000" height="10000" fill="url(#ec-punti)" data-fondo/>
          <g data-mondo></g></svg>
        <div class="ec-vuoto" data-vuoto hidden></div>
        <div class="ec-vassoio" data-vassoio hidden></div>
        <span class="dv-etichetta dv-etichetta-basso mono" data-dv-etichetta hidden></span>
        <div class="ec-zoom"><div class="dv-box" data-vista-box></div><button class="btn ghost small" data-zoom="-1" aria-label="${tr('x.caselle.riduci')}">−</button><span class="mono" data-zoom-v>100 %</span><button class="btn ghost small" data-zoom="1" aria-label="${tr('x.caselle.ingrandisci')}">+</button><button class="btn ghost small" data-adatta title="${tr('x.caselle.adatta')}" aria-label="${tr('x.caselle.adatta_fin')}">⤢</button></div>
      </section>
      <aside class="ec-pannello" data-pannello aria-label="${tr('x.caselle.proprieta')}"></aside>
    </div>
    <p class="ec-stretto">${tr('x.caselle.stretto')}</p></div>`;
  const svg = $('[data-tela]', page), mondo = $('[data-mondo]', page), pan = $('[data-pannello]', page);
  // M19.2: il nome del progetto si cambia nella testata (Invio o uscendo dal campo)
  $('[data-nome-prog]', page)?.addEventListener('change', async (e) => { const nome = e.target.value.trim(); if (!nome) return; try { await api(`/api/libreria?id=${enc(g.progetto)}&tipo=mappa`, { method: 'PATCH', body: JSON.stringify({ nome }) }); salvato(tr('x.caselle.salvato')); } catch (err) { toast(err.message, true); } });
  $('[data-nome-prog]', page)?.addEventListener('keydown', (e) => { if (e.key === 'Enter') e.target.blur(); e.stopPropagation(); });

  // ---------- dati ----------
  const contAtt = () => b.contenitori.find((k) => k.id === cont);
  const casella = (id) => b.caselle.find((c) => c.id === id);
  const qui = () => b.caselle.filter((c) => (c.contenitore || 'tabellone') === cont);
  const nuovoId = (base) => { let i = b.caselle.length + b.tratte.length + 1; while (casella(`${base}${i}`) || b.tratte.some((t) => t.id === `${base}${i}`)) i++; return `${base}${i}`; };
  const prima = () => { storia.push(JSON.stringify(b)); if (storia.length > 60) storia.shift(); futuro = []; };
  const cambiato = () => { sporca = true; b.modificata = new Date().toISOString(); banner = false; aggiorna(); };
  const salvato = (t) => { const el = $('[data-salvato]', page); if (el) el.textContent = t; };
  const salva = async () => { if (!sporca) return; sporca = false; salvato(tr('x.caselle.salvo')); try { await api(`/api/caselle?${qp}`, { method: 'PUT', body: JSON.stringify(b) }); salvato(tr('x.caselle.salvato')); } catch (e) { sporca = true; salvato(tr('x.caselle.non_salvato')); toast(e.message, true); } };
  const timer = setInterval(salva, 2000);   // la bozza si salva da sola ogni 2 s
  const via = () => { clearInterval(timer); salva(); window.removeEventListener('keydown', tasti); window.removeEventListener('keyup', suTasti); };
  window.addEventListener('hashchange', via, { once: true });
  const annulla = () => { if (!storia.length) return; futuro.push(JSON.stringify(b)); b = JSON.parse(storia.pop()); sel = new Set([...sel].filter(casella)); cambiato(); disegnaPannello(); };
  const rifai = () => { if (!futuro.length) return; storia.push(JSON.stringify(b)); b = JSON.parse(futuro.pop()); cambiato(); disegnaPannello(); };

  // ---------- disegno della tela ----------
  const testoCasella = (c) => {
    const righe = righeEffetti(c.effetti);
    return { nome: c.nome || '', righe: righe.length > 3 ? [...righe.slice(0, 3), `${tr('x.caselle.piu_effetti', { n: righe.length - 3 })}`] : righe };
  };
  const tronca = (t, w, px = 7) => { const max = Math.max(3, Math.floor((w - 20) / px)); return t.length > max ? `${t.slice(0, max - 1)}…` : t; };
  const mono = (t) => esc(t).replace(/([+−-]?\d+)/g, '<tspan class="ec-mono">$1</tspan>');
  const forma = (c) => {
    const { x, y, w, h } = c;
    // M33.3: la casella con il suo colore (il significato sta nella legenda)
    const tinta = /^#[0-9a-f]{6}$/i.test(c.colore || '') ? ` style="fill:${c.colore}"` : '';
    if (c.forma === 'cerchio') return `<ellipse cx="${x + w / 2}" cy="${y + h / 2}" rx="${w / 2}" ry="${h / 2}" class="ec-forma"${tinta}/>`;
    if (c.forma === 'triangolo') return `<path d="M${x + w / 2} ${y}L${x + w} ${y + h}L${x} ${y + h}Z" class="ec-forma"${tinta}/>`;
    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${c.forma === 'quadrato' ? 6 : 10}" class="ec-forma"${tinta}/>`;
  };
  const centro = (c) => [c.x + c.w / 2, c.y + c.h / 2];
  const disegnaCasella = (c) => {
    const t = testoCasella(c);
    const tri = c.forma === 'triangolo', cer = c.forma === 'cerchio';
    // nel triangolo il testo sta nel terzo basso, largo al massimo il 70% della base; nel cerchio al 75%
    const largo = c.w * (tri ? 0.5 : cer ? 0.72 : 1);
    const x0 = tri || cer ? c.x + c.w / 2 : c.x + 10;
    const anc = tri || cer ? 'middle' : 'start';
    let y = tri ? c.y + c.h * 0.6 : cer ? c.y + c.h * 0.36 : c.y + 22;
    const soloNome = 13 * view.z < 9.5;   // sullo schermo l'azione non scende sotto 10 px: si vede solo il nome
    const righe = [];
    if (t.nome) { righe.push(`<text x="${x0}" y="${y}" text-anchor="${anc}" class="ec-nome">${esc(tronca(t.nome, largo, 8.2))}</text>`); y += 18; }
    if (!soloNome || !t.nome) for (const r of t.righe.slice(0, tri ? 2 : 3)) { righe.push(`<text x="${x0}" y="${y}" text-anchor="${anc}" class="ec-az">${mono(tronca(r, largo, 7.4))}</text>`); y += 16; }
    // i posti in basso (fino a 6, oltre "◯ ×8")
    const n = Number(c.posti ?? 1);
    const py = c.y + c.h - (tri ? 12 : 14), px0 = tri || cer ? c.x + c.w / 2 - (Math.min(n, 6) - 1) * 8 : c.x + 16;
    const posti = n > 6 ? `<circle cx="${px0}" cy="${py}" r="6" class="ec-posto"/><text x="${px0 + 10}" y="${py + 4}" class="ec-mono ec-piccolo">×${n}</text>`
      : Array.from({ length: n }, (_, i) => `<circle cx="${px0 + i * 16}" cy="${py}" r="6" class="ec-posto"/>`).join('');
    const chi = c.una_volta ? '1×round' : c.chi === 'proprietario' ? tr('x.caselle.solo_tu') : c.chi === tr('x.caselle.primo') ? tr('x.caselle.primo') : '';
    // gli angoli: in alto a sinistra il puntino "senza azione", in alto a destra il numero d'ordine o il chip di chi la usa
    const sx = tri ? c.x + c.w * 0.5 - 10 : cer ? c.x + c.w * 0.2 : c.x + 9;
    const sy = tri ? c.y + c.h * 0.42 : cer ? c.y + c.h * 0.2 : c.y + 9;
    const senza = (c.effetti || []).length ? '' : `<circle cx="${sx}" cy="${sy}" r="3.5" class="ec-ambra"><title>${tr('x.caselle.senza_azione_t')}</title></circle>`;
    const p = (fila?.includes(c.id) ? { caselle: fila } : null) || percorsoDi(b, c.id);   // anche il percorso in costruzione
    const ox = tri ? c.x + c.w * 0.76 : cer ? c.x + c.w * 0.82 : c.x + c.w - 12, oy = tri ? c.y + c.h - 14 : cer ? c.y + c.h * 0.18 : c.y + 12;
    const ord = p ? `<g class="ec-ordine"><circle cx="${ox}" cy="${oy}" r="10"/><text x="${ox}" y="${oy + 4}" text-anchor="middle" class="ec-mono">${(p.da || 0) + p.caselle.indexOf(c.id)}</text></g>` : '';
    const chip = chi ? `<text x="${p ? ox - 14 : c.x + c.w - 8}" y="${c.y + 15}" text-anchor="end" class="ec-mono ec-chip">${chi}</text>` : '';
    const etichetta = tr(n === 1 ? 'x.caselle.aria_casella1' : 'x.caselle.aria_casella', { x: c.nome || '', f: nomeForma(c.forma), a: righeEffetti(c.effetti).join(', ') || tr('x.caselle.senza_azione'), n });
    const scelta = sel.has(c.id), alone = collegaDa === c.id || fila?.includes(c.id);
    return `<g class="ec-casella${scelta ? ' scelta' : ''}${alone ? ' alone' : ''}" data-c="${esc(c.id)}" tabindex="0" role="button" aria-label="${esc(etichetta)}"><title>${esc(c.nome || etichetta)}</title>${forma(c)}${righe.join('')}${posti}${chip}${senza}${ord}</g>`;
  };
  const maniglie = (c) => {
    const pts = [['nw', c.x, c.y], ['n', c.x + c.w / 2, c.y], ['ne', c.x + c.w, c.y], ['e', c.x + c.w, c.y + c.h / 2], ['se', c.x + c.w, c.y + c.h], ['s', c.x + c.w / 2, c.y + c.h], ['sw', c.x, c.y + c.h], ['w', c.x, c.y + c.h / 2]];
    return `<rect x="${c.x}" y="${c.y}" width="${c.w}" height="${c.h}" class="ec-cornice"/>${pts.map(([k, x, y]) => `<rect x="${x - 4}" y="${y - 4}" width="8" height="8" class="ec-maniglia" data-maniglia="${k}" style="cursor:${k}-resize"/>`).join('')}`;
  };
  const disegnaTratta = (t) => {
    const a = casella(t.da), z = casella(t.a);
    if (!a || !z || (a.contenitore || 'tabellone') !== cont) return '';
    const [x1, y1] = centro(a), [x2, y2] = centro(z);
    const n = Number(t.posti || 0);
    const scelta = selT === t.id;
    let segmenti = '';
    if (n > 0) {
      const d = Math.hypot(x2 - x1, y2 - y1), ang = Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI;
      const lungo = d * 0.5, passo = lungo / n;
      segmenti = Array.from({ length: n }, (_, k) => { const f = 0.25 + (passo * (k + 0.5)) / d; const cx = x1 + (x2 - x1) * f, cy = y1 + (y2 - y1) * f;
        return `<rect x="${cx - passo / 2 + 1}" y="${cy - 6}" width="${passo - 2}" height="12" rx="4" transform="rotate(${ang} ${cx} ${cy})" class="ec-seg"/>`; }).join('');
    }
    return `<g class="ec-tratta${scelta ? ' scelta' : ''}" data-t="${esc(t.id)}"><line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="ec-linea-presa"/><line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="ec-linea"${t.senso === 'una' ? ' marker-end="url(#ec-freccia)"' : ''}/>${segmenti}</g>`;
  };
  // il punto in cui la linea dal centro di a verso b esce dal bordo di a (rettangolo, ellisse o triangolo come il suo riquadro)
  const bordo = (c, verso, margine = 6) => {
    const [cx, cy] = centro(c), dx = verso[0] - cx, dy = verso[1] - cy, d = Math.hypot(dx, dy) || 1;
    const k = c.forma === 'cerchio' ? 1 / Math.hypot(dx / (c.w / 2), dy / (c.h / 2)) : Math.min(Math.abs((c.w / 2) / (dx || 1e-9)), Math.abs((c.h / 2) / (dy || 1e-9)));
    return [cx + dx * k + (dx / d) * margine, cy + dy * k + (dy / d) * margine];
  };
  const disegnaPercorsi = () => [...b.percorsi, ...(fila ? [{ caselle: fila }] : [])].map((p) => {
    const cc = p.caselle.map(casella).filter((c) => c && (c.contenitore || 'tabellone') === cont);
    const coppie = cc.slice(1).map((c, i) => [cc[i], c]);
    if (p.anello && cc.length > 2) coppie.push([cc.at(-1), cc[0]]);
    return coppie.map(([a, z]) => { const [x1, y1] = bordo(a, centro(z)), [x2, y2] = bordo(z, centro(a), 9);
      return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="ec-fila" marker-end="url(#ec-freccia)"/>`; }).join('');
  }).join('');

  let guide = [];
  const disegna = () => {
    const k = contAtt();
    mondo.setAttribute('transform', `translate(${view.tx} ${view.ty}) scale(${view.z})`);
    const caselle = qui();
    mondo.innerHTML = k.modo === 'territori' ? svgTerritori(k) : k.modo === 'griglia' ? svgGriglia(k) : `<rect x="0" y="0" width="${k.w}" height="${k.h}" rx="12" class="ec-foglio${caselle.length ? '' : ' vuoto'}"/>${k.fondo ? `<image href="${esc(k.fondo)}" x="0" y="0" width="${k.w}" height="${k.h}" preserveAspectRatio="xMidYMid slice" class="ec-base" pointer-events="none"/>` : ''}
      <rect x="${k.w - 10}" y="${k.h - 10}" width="14" height="14" class="ec-maniglia ec-angolo" data-angolo style="cursor:nwse-resize"><title>${tr('x.caselle.misura_del', { x: esc(k.nome.toLowerCase()) })}</title></rect>
      ${b.tratte.map(disegnaTratta).join('')}
      ${caselle.filter((c) => !c.da_posizionare).map(disegnaCasella).join('')}${disegnaPercorsi()}
      ${sel.size === 1 && casella([...sel][0]) && (casella([...sel][0]).contenitore || 'tabellone') === cont ? maniglie(casella([...sel][0])) : ''}
      ${sel.size > 1 ? [...sel].map(casella).filter(Boolean).map((c) => `<rect x="${c.x}" y="${c.y}" width="${c.w}" height="${c.h}" class="ec-cornice"/>`).join('') : ''}
      ${guide.map(([x1, y1, x2, y2]) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="ec-guida"/>`).join('')}
      ${azione?.tipo === 'riquadro' ? `<rect x="${Math.min(azione.x0, azione.x1)}" y="${Math.min(azione.y0, azione.y1)}" width="${Math.abs(azione.x1 - azione.x0)}" height="${Math.abs(azione.y1 - azione.y0)}" class="ec-riquadro"/>` : ''}
      ${azione?.tipo === 'disegna' ? `<rect x="${Math.min(azione.x0, azione.x1)}" y="${Math.min(azione.y0, azione.y1)}" width="${Math.abs(azione.x1 - azione.x0)}" height="${Math.abs(azione.y1 - azione.y0)}" class="ec-riquadro"/>` : ''}
      ${collegaDa && azione?.tipo === 'puntatore' && casella(collegaDa) ? `<line x1="${centro(casella(collegaDa))[0]}" y1="${centro(casella(collegaDa))[1]}" x2="${azione.x}" y2="${azione.y}" class="ec-linea ec-in-corso"/>` : ''}`;
    $('[data-zoom-v]', page).textContent = `${Math.round(view.z * 100)} %`;
    vistaMappa();
    strumentiDelModo();
    $$('[data-tool]', page).forEach((x) => x.classList.toggle('attivo', x.dataset.tool === tool));
    for (const x of b.contenitori) { const chip = $(`[data-modo-chip="${esc(x.id)}"]`, page); if (chip) chip.textContent = x.modo === tr('x.caselle.chip_griglia') ? tr('x.caselle.chip_griglia') : x.modo === tr('x.caselle.chip_territori') ? tr('x.caselle.chip_territori') : x.modo === 'libere' ? tr('x.caselle.caselle_min') : ''; }
    $$('[data-cont]', page).forEach((x) => x.setAttribute('aria-selected', String(x.dataset.cont === cont)));
    $('[data-nota-cont]', page).textContent = cont === 'plancia' ? tr('x.caselle.copia_min') : '';
    svg.dataset.tool = spazio ? 'mano' : tool;
    // il vuoto: tre partenze e il link alla chat
    // M19.2: gli spazi senza posizione (da un tabellone del catalogo) aspettano nel vassoio sotto la tela
    const vass = $('[data-vassoio]', page), fuori = caselle.filter((c) => c.da_posizionare);
    vass.hidden = !fuori.length;
    if (fuori.length) vass.innerHTML = `<button type="button" class="ec-vassoio-testa" data-vass-apri aria-expanded="${!vassoioChiuso}"><b>${tr('x.caselle.da_posizionare')}</b> <span class="mono">· ${fuori.length}</span><span class="hint">${tr('x.caselle.trascina_tela')}</span><i aria-hidden="true">${vassoioChiuso ? '▴' : '▾'}</i></button>
      ${vassoioChiuso ? '' : `<div class="ec-vassoio-riga">${fuori.map((c) => `<div class="ec-vass-pezzo" draggable="true" data-vass="${esc(c.id)}" title="${esc(c.nota || c.nome || '')}"><i class="${c.forma === 'cerchio' ? 'tondo' : ''}"></i><span>${esc(c.nome || '')}</span></div>`).join('')}</div>`}`;
    const vuoto = $('[data-vuoto]', page);
    const statoVuoto = !k.modo && !qui().length ? 'modo' : k.modo === 'territori' ? (k.territori?.regioni?.length || fileT ? '' : 'territori') : k.modo === 'griglia' ? (celleAccese(k).some((c) => k.celle?.[c]?.terreno) ? '' : 'griglia') : !b.caselle.length ? 'libere' : '';
    vuoto.hidden = !statoVuoto;
    vuoto.classList.toggle('ec-vuoto-leggero', statoVuoto === 'griglia');
    if (vuoto.dataset.stato !== statoVuoto) vuoto.innerHTML = '';
    vuoto.dataset.stato = statoVuoto;
    if (statoVuoto === 'modo' && !vuoto.innerHTML) {
      const cons = dati.consiglio || {};
      const card = (id, titolo, testo, figura, spento = '') => `<button type="button" class="ec-modo-card${cons.modo === id ? ' consigliato' : ''}" data-scegli-modo="${id}"${spento ? ' disabled' : ''}><svg viewBox="0 0 120 70" aria-hidden="true">${figura}</svg><b>${titolo}</b><span>${testo}</span>${cons.modo === id ? `<i class="ec-tag">${tr('x.caselle.consigliato')}</i>` : ''}${spento ? `<i class="ec-tag">${spento}</i>` : ''}</button>`;
      const esa = (cx, cy) => `<path d="${Array.from({ length: 6 }, (_, i) => { const a = Math.PI / 3 * i + Math.PI / 6; return `${i ? 'L' : 'M'}${cx + Math.cos(a) * 9} ${cy + Math.sin(a) * 9}`; }).join('')}Z"/>`;
      vuoto.innerHTML = `<h2>${tr('x.caselle.come_fatto')}</h2>
        <div class="ec-modi">${card('libere', tr('x.caselle.libere'), tr('x.caselle.libere_d'), '<rect x="10" y="10" width="26" height="18" rx="3"/><circle cx="62" cy="19" r="9"/><path d="M90 28l9-16 9 16z"/><path d="M36 19h17"/><circle cx="20" cy="52" r="6"/><circle cx="44" cy="52" r="6"/><circle cx="68" cy="52" r="6"/><path d="M26 52h12M50 52h12"/>')}
          ${card('griglia', tr('d.griglia'), tr('x.caselle.griglia_d'), [[45, 18], [60.6, 18], [76.2, 18], [37.2, 31.5], [52.8, 31.5], [68.4, 31.5], [84, 31.5], [45, 45], [60.6, 45], [76.2, 45]].map(([x, y]) => esa(x, y)).join(''))}
          ${card('territori', tr('x.caselle.territori'), tr('x.caselle.territori_d'), '<path d="M14 20c10-12 30-8 36 0s-4 20-14 22-30-8-22-22z"/><path d="M50 20c12-10 34-6 40 6s-8 24-24 22-20-16-16-28z"/><path d="M36 42c10 0 22 4 24 14s-20 10-30 4-6-18 6-18z"/>')}</div>
        ${cons.motivo ? `<p class="hint">${esc(cons.motivo)}</p>` : ''}<button type="button" class="btn ghost small" data-scegli-modo="libere">${tr('x.caselle.decido_dopo')}</button>`;
    } else if (statoVuoto === 'territori' && !vuoto.innerHTML) {
      const card = (id, titolo, testo, figura) => `<button type="button" class="ec-modo-card" data-partenza-t="${id}"><svg viewBox="0 0 120 70" aria-hidden="true">${figura}</svg><b>${titolo}</b><span>${testo}</span></button>`;
      vuoto.innerHTML = `<h2>${tr('x.caselle.da_dove')}</h2><div class="ec-modi">
        ${card('vera', tr('x.caselle.mappa_vera'), tr('x.caselle.mappa_vera_d'), '<path d="M20 30c8-14 28-16 34-6s-6 14 4 20-10 18-24 12-22-12-14-26z"/><path d="M66 24c10-8 30-6 34 6s-6 20-18 18-22-12-16-24z"/>')}
        ${card('inventata', tr('x.caselle.mappa_inv'), tr('x.caselle.mappa_inv_d'), '<path d="M16 20h30v20H16zM46 20h26v16H46zM72 20h30v28H72zM16 40h30v14H16zM46 36h26v18H46z"/>')}
        ${card('disegno', tr('x.caselle.disegno_io'), tr('x.caselle.regione_per'), '<rect x="18" y="14" width="84" height="44" stroke-dasharray="5 4"/>')}</div>`;
    } else if (statoVuoto === 'griglia' && !vuoto.innerHTML) {
      vuoto.innerHTML = `<p class="ec-suggerimento">${tr('x.caselle.dipingi_o')} <b>${tr('x.caselle.distribuisci')}</b>${tr('x.caselle.nel_pannello')}</p>`;
    } else if (statoVuoto === 'libere' && !vuoto.innerHTML) {
      vuoto.innerHTML = `<h2>${tr('x.caselle.prima_casella')}</h2><p class="hint">${tr('x.caselle.scegli_forma')}</p>
        <div class="ec-partenze">${[['azioni', tr('x.caselle.p_azioni'), tr('x.caselle.p_azioni_d')], ['percorso', tr('x.caselle.percorso'), tr('x.caselle.p_percorso_d')], ['rete', tr('x.caselle.p_rete'), tr('x.caselle.p_rete_d')]].map(([id, t, s]) => `<button type="button" class="ec-partenza" data-partenza="${id}"><b>${t}</b><span>${s}</span></button>`).join('')}</div>
        ${prog ? '' : `<a href="#/g/${enc(g.slug)}/chat" class="ec-chat">${tr('x.caselle.descrivila')}</a>`}`;
    }
    const st = $('.ec-stato[data-stato]', page) || document.createElement('span');
    const non = !b.applicata || (b.modificata && b.modificata > b.applicata);
    st.innerHTML = non ? `<i class="ec-pallino ambra"></i>${tr('x.caselle.non_applicato')}` : `<span class="ec-ok">✓</span> ${tr('x.caselle.applicato_alle')} <span class="mono">${new Date(b.applicata).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' })}</span>`;
    $('[data-undo]', page).disabled = !storia.length;
    $('[data-redo]', page).disabled = !futuro.length;
    const ban = $('[data-banner]', page);
    ban.hidden = !banner;
    if (banner) ban.innerHTML = `<b>${tr('x.caselle.nel_gioco')}</b>${dati.vestito.tema ? ` <span class="hint">${tr('x.caselle.tema_nome', { x: esc(dati.vestito.tema) })}</span>` : ''}<span class="spacer"></span><a class="btn small ink" href="#/digital/${enc(g.slug)}">${tr('x.caselle.prova_proto')}</a><a class="btn small" href="#/componenti/template">${tr('x.caselle.vesti_template')}</a><button class="btn small" data-vesti-tema>${dati.vestito.tema ? tr('x.caselle.cambia_tema') : tr('x.caselle.vesti_tema')}</button><button class="btn small" data-salva-lib>${tr('x.caselle.salva_lib')}</button>`;
  };
  const aggiorna = () => disegna();

  // ---------- pannello ----------
  const opzRisorse = (v) => `${b.risorse.map((r) => `<option${r === v ? ' selected' : ''}>${esc(r)}</option>`).join('')}<option value="__nuova__">${tr('x.caselle.nuova_risorsa_p')}</option>`;
  const campoEffetto = (e, i, inPercorso) => {
    const q = (k, v) => `<input type="number" class="ec-num mono" data-ef="${i}" data-k="${k}" value="${esc(v ?? '')}" aria-label="${tr('x.caselle.quantita')}">`;
    const r = (k, v) => `<select class="ec-sel" data-ef="${i}" data-k="${k}" aria-label="${tr('x.caselle.risorsa')}"><option value=""${v ? '' : ' selected'}>${tr('x.caselle.risorsa_p')}</option>${opzRisorse(v)}</select>`;
    const corpo = {
      prendi: `${q('n', e.n)}${r('risorsa', e.risorsa)}`, paga: `${q('n', e.n)}${r('risorsa', e.risorsa)}`,
      scambia: `<span class="hint">${tr('x.caselle.paga')}</span>${q('n', e.n)}${r('risorsa', e.risorsa)}<span class="hint">${tr('x.caselle.prendi')}</span>${q('n2', e.n2)}${r('risorsa2', e.risorsa2)}`,
      muovi: `<select class="ec-sel" data-ef="${i}" data-k="indietro" aria-label="${tr('x.caselle.verso')}"><option value=""${e.indietro ? '' : ' selected'}>${tr('x.caselle.avanti')}</option><option value="1"${e.indietro ? ' selected' : ''}>${tr('x.caselle.indietro')}</option></select>${q('n', e.n)}<span class="hint">${tr('x.caselle.caselle_min')}</span>`,
      fermo: `<span class="hint">${tr('x.caselle.salta')}</span>${q('n', e.n)}<span class="hint">${tr('x.caselle.turni')}</span>`, ancora: `<span class="hint">${tr('x.caselle.ritira')}</span>`,
      pesca: `${q('n', e.n)}<input class="ec-sel" data-ef="${i}" data-k="mazzo" value="${esc(e.mazzo || '')}" placeholder="${tr('x.caselle.mazzo_ph')}" aria-label="${tr('x.caselle.mazzo')}"><span class="hint">${tr('x.caselle.quando_mazzo')}</span>`,
      punti: `${q('n', e.n)}<span class="hint">${tr('x.caselle.punti_neg')}</span>`,
    }[e.tipo];
    return `<div class="ec-effetto"><div class="ec-chips" role="radiogroup" aria-label="${tr('x.caselle.tipo_effetto')}">${TIPI_EFFETTO.map((t) => `<button type="button" class="ec-chip${e.tipo === t ? ' su' : ''}" data-ef-tipo="${i}" data-v="${t}"${SOLO_PERCORSO.includes(t) && !inPercorso ? ` disabled title="${tr('x.caselle.metti_percorso')}"` : ''} aria-pressed="${e.tipo === t}">${nomeEffetto(t)}</button>`).join('')}</div>
      <div class="ec-campi">${corpo}<button type="button" class="btn ghost small icon" data-ef-via="${i}" aria-label="${tr('x.caselle.togli_effetto')}">×</button></div></div>`;
  };
  const pannelloCasella = (c) => {
    const p = percorsoDi(b, c.id);
    const n = Number(c.posti ?? 1);
    return `<p class="nav-label">${tr('x.caselle.casella_t')}</p>
      <label class="ec-lab">${tr('d.nome')}<input data-campo="nome" value="${esc(c.nome || '')}" placeholder="${tr('x.caselle.nome_ph')}"></label>
      <div class="ec-riga"><label class="ec-lab">${tr('d.colore')}<input type="color" data-campo="colore" value="${esc(/^#[0-9a-f]{6}$/i.test(c.colore || '') ? c.colore : '#f3e7cb')}"></label>
        <label class="ec-lab" style="flex:1">${tr('x.caselle.significato')}<input data-campo="significato" value="${esc(c.significato || '')}" placeholder="${tr('x.caselle.significato_ph')}"></label></div>
      ${c.colore ? `<button type="button" class="btn ghost small" data-togli-colore>${tr('x.caselle.togli_colore')}</button>` : ''}
      <p class="nav-label">${tr('x.caselle.azione')}</p>
      ${(c.effetti || []).map((e, i) => campoEffetto(e, i, Boolean(p))).join('') || `<p class="hint">${tr('x.caselle.nessuna_azione')}</p>`}
      ${(c.effetti || []).length < 3 ? `<button type="button" class="btn small" data-ef-nuovo>${tr('x.caselle.piu_effetto')}</button>` : ''}
      <p class="nav-label">${tr('x.caselle.posti')}</p>
      <div class="ec-riga"><button class="btn ghost small" data-posti="-1" aria-label="${tr('x.caselle.posto_meno')}">−</button><span class="mono">${c.illimitato ? '∞' : n}</span><button class="btn ghost small" data-posti="1" aria-label="${tr('x.caselle.posto_piu')}">+</button>
        <span class="ec-cerchi">${Array.from({ length: Math.min(n, 6) }, () => '<i></i>').join('')}</span>${n === 0 ? `<span class="hint">${tr('x.caselle.passa_sopra')}</span>` : ''}</div>
      <p class="nav-label">${tr('x.caselle.chi_usa')}</p>
      <select class="ec-sel" data-campo="chi"><option value="tutti">${tr('x.caselle.tutti')}</option>${cont === 'plancia' ? `<option value="proprietario">${tr('x.caselle.solo_prop')}</option>` : ''}<option value="primo">${tr('x.caselle.primo_arriva')}</option></select>
      <label class="ec-spunta"><input type="checkbox" data-campo="una_volta"${c.una_volta ? ' checked' : ''}>${tr('x.caselle.una_volta')}</label>
      <p class="nav-label">${tr('x.caselle.posizione')}</p>
      <div class="ec-xy">${['x', 'y', 'w', 'h'].map((k) => `<label><span>${{ x: 'X', y: 'Y', w: tr('x.caselle.l'), h: tr('x.caselle.a') }[k]}</span><input type="number" class="mono" data-campo="${k}" value="${Math.round(c[k])}"></label>`).join('')}</div>
      <label class="ec-lab">${tr('x.caselle.sta_nel')}<select class="ec-sel" data-campo="contenitore">${b.contenitori.map((k) => `<option value="${esc(k.id)}"${(c.contenitore || 'tabellone') === k.id ? ' selected' : ''}>${esc(k.nome)}</option>`).join('')}</select></label>
      ${p ? pannelloPercorso(p) : ''}
      <div class="ec-riga ec-piede"><button class="btn" data-duplica>${tr('d.duplica')}</button><button class="btn ghost" data-elimina>${tr('d.elimina')}</button></div>`;
  };
  const pannelloPercorso = (p) => `<div class="ec-percorso"><p class="nav-label">${tr('x.caselle.percorso')}</p>
    <label class="ec-lab">${tr('d.nome')}<input data-perc="nome" value="${esc(p.nome || '')}"></label>
    <ol class="ec-ordine-lista">${p.caselle.map((id, i) => `<li><span>${esc(casella(id)?.nome || id)}</span>${i === 0 ? `<b class="ec-tag">${tr('x.caselle.partenza')}</b>` : i === p.caselle.length - 1 ? `<b class="ec-tag">${tr('x.caselle.arrivo')}</b>` : ''}<button class="btn ghost small icon" data-su="${i}" aria-label="${tr('x.caselle.piu_su')}"${i ? '' : ' disabled'}>↑</button><button class="btn ghost small icon" data-giu="${i}" aria-label="${tr('x.caselle.piu_giu')}"${i < p.caselle.length - 1 ? '' : ' disabled'}>↓</button></li>`).join('')}</ol>
    <label class="ec-spunta"><input type="checkbox" data-perc="vince"${p.vince !== false ? ' checked' : ''}>${tr('x.caselle.vince')}</label>
    <label class="ec-spunta"><input type="checkbox" data-perc="anello"${p.anello ? ' checked' : ''}>${tr('x.caselle.anello_nota')}</label>
    <button class="btn ghost small" data-perc-via>${tr('x.caselle.togli_percorso')}</button></div>`;
  const pannelloMulti = () => `<p class="nav-label">${tr('x.caselle.n_caselle', { n: sel.size })}</p>
    ${barraAllinea()}
    <p class="nav-label">${tr('x.caselle.metti_fila')}</p>
    <div class="ec-riga">${[['linea', tr('x.caselle.linea')], ['serpentina', tr('x.caselle.serpentina')], ['anello', tr('x.caselle.anello')]].map(([k, t]) => `<button class="btn small" data-fila="${k}">${t}</button>`).join('')}</div>
    <p class="hint">${tr('x.caselle.fila_nota')}</p>
    <div class="ec-riga ec-piede"><button class="btn" data-duplica>${tr('d.duplica')}</button><button class="btn ghost" data-elimina>${tr('d.elimina')}</button></div>`;
  const pannelloTratta = (t) => `<p class="nav-label">${tr('x.caselle.tratta_t')}</p><p class="hint">${esc(casella(t.da)?.nome || t.da)} — ${esc(casella(t.a)?.nome || t.a)}</p>
    <p class="nav-label">${tr('x.caselle.posti')}</p><div class="ec-riga"><button class="btn ghost small" data-tposti="-1" aria-label="${tr('x.caselle.posto_meno')}">−</button><span class="mono">${t.posti || 0}</span><button class="btn ghost small" data-tposti="1" aria-label="${tr('x.caselle.posto_piu')}">+</button></div>
    <label class="ec-lab">${tr('x.caselle.colore_rich')}<input data-tcampo="colore" value="${esc(t.colore || '')}" placeholder="${tr('x.caselle.qualsiasi')}"></label>
    <p class="nav-label">${tr('x.caselle.costo')}</p><div class="ec-campi"><span class="hint">${tr('x.caselle.paga')}</span><input type="number" class="ec-num mono" data-tcosto="n" value="${esc(t.costo?.n ?? '')}" aria-label="${tr('x.caselle.quantita')}"><select class="ec-sel" data-tcosto="risorsa"><option value="">—</option>${opzRisorse(t.costo?.risorsa)}</select></div>
    <p class="nav-label">${tr('x.caselle.senso')}</p><div class="ec-chips"><button class="ec-chip${t.senso !== 'una' ? ' su' : ''}" data-senso="doppio">${tr('x.caselle.doppio')}</button><button class="ec-chip${t.senso === 'una' ? ' su' : ''}" data-senso="una">${tr('x.caselle.una_via')}</button></div>
    <div class="ec-riga ec-piede"><button class="btn ghost" data-tvia>${tr('x.caselle.elimina_tratta')}</button></div>`;
  const conta = (n, uno, tanti) => `<span class="mono">${n}</span> ${n === 1 ? uno : tanti}`;
  const pannelloContenitore = () => {
    const k = contAtt();
    const n = qui().length;
    return `<p class="nav-label">${esc(k.nome)}</p>${cont === 'plancia' ? `<p class="hint">${tr('x.caselle.copia_giocatore')}</p>` : ''}
      <label class="ec-lab">${tr('d.nome')}<input data-kcampo="nome" value="${esc(k.nome)}"></label>
      <div class="ec-xy"><label><span>${tr('x.caselle.l')}</span><input type="number" class="mono" data-kcampo="w" value="${k.w}"></label><label><span>${tr('x.caselle.a')}</span><input type="number" class="mono" data-kcampo="h" value="${k.h}"></label></div>
      <p class="hint">${conta(n, tr('x.caselle.casella'), tr('x.caselle.caselle_min'))}${tr('x.caselle.qui')}${conta(b.caselle.length, tr('x.caselle.casella'), tr('x.caselle.caselle_min'))}${tr('x.caselle.in_tutto')}${conta(b.tratte.length, tr('x.caselle.tratta'), tr('x.caselle.tratte'))} · ${conta(b.percorsi.length, tr('x.caselle.percorso_min'), tr('x.caselle.percorsi_min'))}</p>
      <p class="nav-label">${tr('x.caselle.risorse_gioco')}</p>
      <div class="ec-risorse">${b.risorse.map((r) => `<span class="tag">${esc(r)}</span>`).join('') || `<span class="hint">${tr('x.caselle.ancora_nessuna')}</span>`}</div>
      <div class="ec-riga"><input data-nuova-ris placeholder="${tr('x.caselle.nuova_risorsa_ph')}" aria-label="${tr('x.caselle.nuova_risorsa')}"><button class="btn small" data-agg-ris>${tr('x.caselle.aggiungi')}</button></div>
      <p class="nav-label">${tr('x.caselle.partita')}</p>
      <div class="ec-xy"><label class="ec-lab">${tr('x.caselle.meeple')}<input type="number" class="mono" data-pcampo="lavoratori" value="${b.partita?.lavoratori ?? 2}"></label><label class="ec-lab">${tr('x.caselle.round')}<input type="number" class="mono" data-pcampo="round" value="${b.partita?.round ?? 4}"></label></div>`;
  };
  const disegnaPannello = () => {
    if (coloriAperto) { pan.innerHTML = pannelloColoriMappa(); return; }   // M71: il Controllo colori al posto di Proprietà
    if (contAtt().modo === 'griglia') { pan.innerHTML = selC.size ? pannelloCella() : pannelloGriglia(); return; }
    if (contAtt().modo === 'territori') { pan.innerHTML = pannelloTerritori(); return; }
    const scelte = [...sel].map(casella).filter(Boolean);
    const t = b.tratte.find((x) => x.id === selT);
    pan.innerHTML = t ? pannelloTratta(t) : scelte.length > 1 ? pannelloMulti() : scelte.length === 1 ? pannelloCasella(scelte[0]) : pannelloContenitore();
    const chi = $('[data-campo="chi"]', pan);
    if (chi && scelte[0]) chi.value = scelte[0].chi || 'tutti';
  };

  // ---------- M71 (richiesta 42): Vista daltonici e Controllo colori anche sulla mappa. La simulazione tocca solo la tela ----------
  if (!document.getElementById('dalt-filtri')) document.body.insertAdjacentHTML('beforeend', filtriSVG().replace('<svg ', '<svg id="dalt-filtri" '));
  let vistaD = sessionStorage.getItem('reiner.carte.vista') || 'normale', menuVista = false, coloriAperto = false;
  const risolte = new Map();
  /** Le caselle colorate del contenitore, per colore: il nome è il significato (la legenda), o il colore stesso. */
  const controlloMappa = () => {
    const per = new Map();
    for (const c of qui()) if (/^#[0-9a-f]{6}$/i.test(c.colore || '')) { const k = c.colore.toUpperCase(); if (!per.has(k) || (!per.get(k) && c.significato)) per.set(k, c.significato || per.get(k) || ''); }
    return coppieConfuse([...per].map(([col, sig]) => ({ nome: sig || col, colori: [col] })));
  };
  const nomeC = (h) => tr(`dv.c.${nomeColore(h)}`);
  const vistaMappa = () => {
    svg.style.filter = vistaD === 'normale' ? '' : `url(#dalt-${vistaD})`;
    const et = $('[data-dv-etichetta]', page);
    et.hidden = vistaD === 'normale';
    et.textContent = tr('dv.simulazione', { v: tr(`dv.breve.${vistaD}`).toLowerCase() });
    const box = $('[data-vista-box]', page), n = controlloMappa().length;
    const badge = n ? `<span class="dv-badge" aria-label="${tr(n === 1 ? 'dv.problemi_1' : 'dv.problemi', { n })}">${n}</span>` : '';
    const voci = VISTE.map((x) => `<button type="button" role="menuitemradio" aria-checked="${x === vistaD}" data-dv-v="${x}">${tr(`dv.v.${x}`)}</button>`).join('');
    box.innerHTML = (vistaD === 'normale'
      ? `<button type="button" class="btn ghost small dv-btn" data-dv-vista aria-haspopup="menu" aria-expanded="${menuVista}">${tr('dv.vista')}<span class="dv-su" aria-hidden="true">▴</span>${badge}</button>`
      : `<span class="dv-pillola"><button type="button" class="dv-pillola-nome" data-dv-vista aria-haspopup="menu" aria-expanded="${menuVista}">${tr(`dv.breve.${vistaD}`)}${badge}</button><button type="button" class="dv-x" data-dv-x aria-label="${tr('dv.torna_normale')}">×</button></span>`)
      + (menuVista ? `<div class="dv-menu" role="menu" aria-label="${tr('dv.vista')}">${voci}<hr><button type="button" role="menuitem" data-dv-controllo>${tr('dv.controllo')}…</button></div>` : '');
  };
  page.addEventListener('click', (e) => {
    const box = $('[data-vista-box]', page);
    if (e.target.closest('[data-dv-vista]')) { menuVista = !menuVista; vistaMappa(); if (menuVista) $('[aria-checked="true"]', box)?.focus(); return; }
    if (e.target.closest('[data-dv-x]')) { vistaD = 'normale'; sessionStorage.setItem('reiner.carte.vista', vistaD); vistaMappa(); return; }
    const v = e.target.closest('[data-dv-v]');
    if (v) { vistaD = v.dataset.dvV; menuVista = false; sessionStorage.setItem('reiner.carte.vista', vistaD); vistaMappa(); return; }
    if (e.target.closest('[data-dv-controllo]')) { menuVista = false; coloriAperto = true; vistaMappa(); disegnaPannello(); return; }
    if (menuVista && !box.contains(e.target)) { menuVista = false; vistaMappa(); }
  });
  page.addEventListener('keydown', (e) => {
    const m = e.target.closest('.dv-menu');
    if (!m) return;
    const v = [...m.querySelectorAll('button')], i = v.indexOf(document.activeElement);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); e.stopPropagation(); v[(i + (e.key === 'ArrowDown' ? 1 : -1) + v.length) % v.length].focus(); }
    if (e.key === 'Escape') { e.stopPropagation(); menuVista = false; vistaMappa(); $('[data-dv-vista]', page).focus(); }
  });
  const pannelloColoriMappa = () => {
    const c = controlloMappa(), n = c.length;
    const IC = (d) => `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
    const OK = IC('<path d="M5 12.5l4.5 4.5L19 7.5"/>'), TRI = IC('<path d="M12 3.5l9.5 17h-19z"/><path d="M12 10v4.5M12 17.5v.01"/>'), ERR = IC('<circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.5v.01"/>');
    const sw = (a, b) => `<span class="dv-sw" style="background:${esc(a)}"></span><span class="dv-sw" style="background:${esc(b)}"></span>`;
    const card = (x, i) => `<div class="dv-card${x.ok ? ' risolta' : ''}"${x.ok ? '' : ` data-dv-coppia="${i}" tabindex="0" role="button" aria-label="${tr('dv.seleziona')}"`}>
      <div class="dv-camp">${sw(x.coloreA, x.coloreB)}<span class="dv-freccia" aria-hidden="true">→</span>${sw(simula(x.coloreA, x.peggiore), simula(x.coloreB, x.peggiore))}</div>
      <p><b>${tr('dv.coppia', { a: nomeC(x.coloreA), b: nomeC(x.coloreB).toLowerCase() })}</b> · ${esc(x.a)} ${tr('dv.e')} ${esc(x.b)}</p>
      <small>${tr('dv.con', { v: x.viste.map((y) => tr(`dv.breve.${y}`).toLowerCase()).join(', ') })}</small>
      ${x.ok ? `<p class="dv-grav ok">${OK}${tr('dv.risolto')}</p>` : `<p class="dv-grav ${x.gravita}">${x.gravita === 'confusi' ? ERR : TRI}${tr(`dv.${x.gravita}`)}</p><div class="dv-rimedi"><button type="button" class="btn ghost small" data-dv-sicuri>${tr('dv.r_sicuri')}</button></div>`}</div>`;
    const resto = [...risolte.values()].filter((r) => !c.some((x) => x.a === r.a && x.b === r.b));
    return `<div class="dv-pannello"><div class="row"><h3 class="dv-titolo">${tr('dv.controllo')}</h3><span class="spacer"></span><button type="button" class="btn ghost small" data-dv-chiudi aria-label="${tr('lk.chiudi')}">×</button></div>
      <p class="hint">${tr('dv.sotto')}</p>
      <p class="dv-stato ${n ? 'warn' : 'ok'}" role="status"><span aria-hidden="true">${n ? TRI : OK}</span>${n ? tr(n === 1 ? 'dv.da_guardare_1' : 'dv.da_guardare', { n }) : tr('dv.tutto_ok')}</p>
      ${c.map(card).join('')}${resto.map((x) => card(x, -1)).join('')}
      <p class="hint dv-piede">${tr('dv.piede')}</p></div>`;
  };
  pan.addEventListener('click', (e) => {
    if (!coloriAperto) return;
    if (e.target.closest('[data-dv-chiudi]')) { coloriAperto = false; risolte.clear(); disegnaPannello(); return; }
    const c = controlloMappa();
    if (e.target.closest('[data-dv-sicuri]')) {
      // M71.3: ogni colore delle caselle passa al colore sicuro più vicino; un passo di Annulla
      const prima_ = [...new Set(qui().map((x) => x.colore).filter((x) => /^#[0-9a-f]{6}$/i.test(x || '')).map((x) => x.toUpperCase()))], nuovi = coloriSicuri(prima_);
      prima();
      for (const x of qui()) { const i = prima_.indexOf(String(x.colore || '').toUpperCase()); if (i >= 0) x.colore = nuovi[i]; }
      c.forEach((x) => risolte.set(`${x.a}|${x.b}`, { ...x, ok: true }));
      cambiato(); disegnaPannello(); return;
    }
    const card = e.target.closest('[data-dv-coppia]');
    if (card) { const x = c[Number(card.dataset.dvCoppia)]; sel = new Set(qui().filter((y) => [x.coloreA, x.coloreB].includes(String(y.colore || '').toUpperCase())).map((y) => y.id)); vistaD = x.peggiore; sessionStorage.setItem('reiner.carte.vista', vistaD); disegna(); disegnaPannello(); }
  });

  // ---------- operazioni ----------
  const crea = (formaC, x, y, w, h) => {
    prima();
    const c = { id: nuovoId('c'), forma: formaC, x, y, w, h, contenitore: cont, nome: '', effetti: [], posti: 1, chi: cont === 'plancia' ? 'proprietario' : 'tutti', una_volta: false };
    b.caselle.push(c);
    sel = new Set([c.id]); selT = null;
    cambiato(); disegnaPannello();
    $('[data-campo="nome"]', pan)?.focus();
    return c;
  };
  const elimina = () => {
    if (selT) { prima(); b.tratte = b.tratte.filter((t) => t.id !== selT); selT = null; cambiato(); disegnaPannello(); return; }
    if (!sel.size) return;
    prima();
    const via = new Set(sel);
    b.caselle = b.caselle.filter((c) => !via.has(c.id));
    b.tratte = b.tratte.filter((t) => !via.has(t.da) && !via.has(t.a));
    for (const p of b.percorsi) p.caselle = p.caselle.filter((id) => !via.has(id));
    b.percorsi = b.percorsi.filter((p) => p.caselle.length);
    sel.clear();
    cambiato(); disegnaPannello();
    avvisoAnnulla(`${via.size === 1 ? tr('x.caselle.eliminata1') : `${tr('x.caselle.eliminate', { n: via.size })}`}`);
  };
  const avvisoAnnulla = (testo) => {
    let t = $('.ec-toast', page);
    if (!t) { t = Object.assign(document.createElement('div'), { className: 'ec-toast', role: 'status' }); page.append(t); }
    t.innerHTML = `${esc(testo)} <button class="btn small">${tr('d.annulla')}</button>`;
    t.hidden = false;
    $('button', t).onclick = () => { annulla(); t.hidden = true; };
    clearTimeout(t._timer); t._timer = setTimeout(() => { t.hidden = true; }, 6000);
  };
  const duplica = (dx = GRIGLIA, dy = GRIGLIA) => {
    const scelte = [...sel].map(casella).filter(Boolean);
    if (!scelte.length) return;
    prima();
    const nuove = scelte.map((c) => ({ ...JSON.parse(JSON.stringify(c)), id: nuovoId('c'), x: c.x + dx, y: c.y + dy }));
    for (const c of nuove) { b.caselle.push(c); }
    sel = new Set(nuove.map((c) => c.id));
    cambiato(); disegnaPannello();
  };
  const allinea = (k) => {
    const cc = [...sel].map(casella).filter(Boolean);
    if (cc.length < 2) return;
    prima();
    allineaEls(cc, k);
    cambiato();
  };
  const mettiInFila = (formaF, ordine = [...sel]) => {
    const cc = ordine.map(casella).filter(Boolean);
    if (cc.length < 2) return;
    prima();
    const k = contAtt(), passo = Math.max(...cc.map((c) => c.w)) + 32, n = cc.length;
    const x0 = Math.min(...cc.map((c) => c.x)), y0 = Math.min(...cc.map((c) => c.y));
    cc.forEach((c, i) => {
      if (formaF === 'linea') { c.x = x0 + i * passo; c.y = y0; }
      if (formaF === 'serpentina') { const per = Math.max(2, Math.floor((k.w - x0) / passo)); const r = Math.floor(i / per), col = i % per; c.x = x0 + (r % 2 ? per - 1 - col : col) * passo; c.y = y0 + r * (Math.max(...cc.map((q) => q.h)) + 32); }
      if (formaF === 'anello') { const R = Math.max(passo * n / (2 * Math.PI), 120); const cx = k.w / 2, cy = k.h / 2, a = -Math.PI / 2 + (2 * Math.PI * i) / n; c.x = snap(cx + Math.cos(a) * R - c.w / 2); c.y = snap(cy + Math.sin(a) * R * 0.7 - c.h / 2); }
    });
    for (const p of b.percorsi) p.caselle = p.caselle.filter((id) => !ordine.includes(id));   // una casella sta in un solo percorso
    b.percorsi = b.percorsi.filter((p) => p.caselle.length);
    b.percorsi.push({ id: `p${Date.now()}`, nome: `Percorso ${b.percorsi.length + 1}`, caselle: cc.map((c) => c.id), anello: formaF === 'anello', vince: true });
    passaggio(cc.map((c) => c.id));
    cambiato(); disegnaPannello();
  };
  // nel percorso una casella senza azione è di passaggio: niente posti per i meeple
  const passaggio = (ids) => { for (const c of ids.map(casella)) if (c && !(c.effetti || []).length && Number(c.posti ?? 1) === 1) c.posti = 0; };
  const chiudiFila = (anello = false) => {
    if (!fila || fila.length < 2) { fila = null; disegna(); return; }
    prima();
    for (const p of b.percorsi) p.caselle = p.caselle.filter((id) => !fila.includes(id));
    b.percorsi = b.percorsi.filter((p) => p.caselle.length);
    b.percorsi.push({ id: `p${Date.now()}`, nome: `Percorso ${b.percorsi.length + 1}`, caselle: fila, anello, vince: true });
    passaggio(fila);
    sel = new Set([fila[0]]);
    fila = null;
    cambiato(); disegnaPannello();
    toast(tr('x.caselle.percorso_creato'));
  };
  const partenza = (tipo) => {
    prima();
    const K = contAtt();
    if (tipo === 'azioni') ['legna', 'pietra', 'grano', 'oro'].forEach((r, i) => { b.caselle.push({ id: nuovoId('c'), forma: 'rettangolo', x: 96 + i * 192, y: 208, w: 160, h: 96, contenitore: cont, nome: r[0].toUpperCase() + r.slice(1), effetti: [{ tipo: 'prendi', n: 1, risorsa: r }], posti: 1, chi: 'tutti' }); if (!b.risorse.includes(r)) b.risorse.push(r); });
    if (tipo === 'percorso') { const ids = []; for (let i = 0; i < 20; i++) { const r = Math.floor(i / 5), col = i % 5; const c = { id: nuovoId('c'), forma: 'cerchio', x: 96 + (r % 2 ? 4 - col : col) * 160, y: 48 + r * 128, w: 80, h: 80, contenitore: cont, nome: i === 0 ? 'Partenza' : i === 19 ? 'Arrivo' : '', effetti: [], posti: 0, chi: 'tutti' }; b.caselle.push(c); ids.push(c.id); } b.percorsi.push({ id: `p${Date.now()}`, nome: 'Percorso', caselle: ids, anello: false, vince: true }); }
    if (tipo === 'rete') { const pos = [[160, 112], [464, 80], [768, 144], [224, 400], [528, 336], [800, 448]]; const ids = pos.map(([x, y], i) => { const c = { id: nuovoId('c'), forma: 'cerchio', x: x - 48, y: y - 48, w: 96, h: 96, contenitore: cont, nome: `Città ${i + 1}`, effetti: [], posti: 1, chi: 'tutti' }; b.caselle.push(c); return c.id; });
      [[0, 1], [1, 2], [0, 3], [3, 4], [1, 4], [4, 5], [2, 5]].forEach(([a, z]) => b.tratte.push({ id: nuovoId('t'), da: ids[a], a: ids[z], posti: 3, senso: 'doppio' })); }
    K.w = Math.max(K.w, 960);
    cambiato(); disegnaPannello(); adatta();
  };

  // ---------- coordinate e zoom ----------
  const mondoDa = (e) => { const r = svg.getBoundingClientRect(); return [(e.clientX - r.left - view.tx) / view.z, (e.clientY - r.top - view.ty) / view.z]; };
  const zoomA = (z, cx, cy) => { const nz = Math.min(4, Math.max(0.25, z)); view.tx = cx - (cx - view.tx) * (nz / view.z); view.ty = cy - (cy - view.ty) * (nz / view.z); view.z = nz; disegna(); };
  const adatta = () => {
    const r = svg.getBoundingClientRect(), k = contAtt();
    // nei territori la vista si adatta ai contorni della mappa (una mappa vera alta e stretta riempie l'altezza)
    const vv = k.modo === 'territori' ? Object.values(k.territori?.vertici || {}) : [];
    const [x0, y0, x1, y1] = vv.length ? [Math.min(...vv.map((p) => p[0])), Math.min(...vv.map((p) => p[1])), Math.max(...vv.map((p) => p[0])), Math.max(...vv.map((p) => p[1]))] : [0, 0, k.w, k.h];
    const m = vv.length ? 24 : 32;
    const z = Math.min((r.width - 2 * m) / (x1 - x0 || 1), (r.height - 2 * m) / (y1 - y0 || 1), vv.length ? 4 : 2);
    view = { z, tx: (r.width - (x1 - x0) * z) / 2 - x0 * z, ty: (r.height - (y1 - y0) * z) / 2 - y0 * z };
    disegna();
  };
  svg.addEventListener('wheel', (e) => { e.preventDefault(); const r = svg.getBoundingClientRect(); zoomA(view.z * (e.deltaY < 0 ? 1.1 : 1 / 1.1), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
  page.addEventListener('click', (e) => {
    const z = e.target.closest('[data-zoom]'); if (z) { const r = svg.getBoundingClientRect(); zoomA(view.z * (z.dataset.zoom === '1' ? 1.25 : 0.8), r.width / 2, r.height / 2); }
    if (e.target.closest('[data-adatta]')) adatta();
  });

  // ---------- M15: il modo Griglia (richiesta 19) ----------
  let selC = new Set();      // chiavi delle celle selezionate
  let pennello = '';         // il terreno del pennello
  let strumentiMostrati = '';
  const strumentiDelModo = () => {
    const modo = contAtt().modo === 'griglia' || contAtt().modo === 'territori' ? contAtt().modo : 'libere';
    if (strumentiMostrati === modo) return;
    strumentiMostrati = modo;
    $('.ec-strumenti', page).innerHTML = (modo === 'territori' ? STRUMENTI_TERRITORI : modo === 'griglia' ? STRUMENTI_GRIGLIA : STRUMENTI).map(([k, id, nome]) => (k === '-' ? '<hr>' : `<button type="button" class="ec-str" data-tool="${id}" title="${nome} (${k === 'H' ? 'spazio' : k})" aria-label="${nome}"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">${ICONA_STRUMENTO[id]}</svg></button>`)).join('');
  };
  const PARTENZE_GRIGLIA = {
    isola: { forma: 'esagoni', punta: true, taglio: 'esagono', lato: 2 },
    campo: { forma: 'esagoni', punta: false, taglio: 'rettangolo', colonne: 13, righe: 9 },
    quadrati: { forma: 'quadrati', colonne: 8, righe: 8, vicini8: false },
    arcs: { forma: 'settori', anelli: 3, spicchi: 6, centro: false },
  };
  const preparaGriglia = (k, quale) => {
    k.griglia = { ...grigliaPredefinita(), ...(PARTENZE_GRIGLIA[quale] || {}) };
    k.celle = k.celle || {};
    if (!k.terreni?.length) k.terreni = [{ nome: 'bosco', quanti: 4 }, { nome: 'campo', quanti: 4 }, { nome: 'pascolo', quanti: 4 }, { nome: 'monti', quanti: 3 }, { nome: 'colline', quanti: 3 }, { nome: 'deserto', quanti: 1 }];
    k.lati_chiusi = k.lati_chiusi || [];
  };
  // M19.2: un progetto nato da Griglia o Esagoni parte già con la sua griglia
  for (const k of b.contenitori) if (k.avvio) { preparaGriglia(k, k.avvio); delete k.avvio; sporca = true; }
  let geoCache = { chiave: '', geo: {} };
  const geo = (k) => { const ch = JSON.stringify([k.griglia, k.w, k.h]); if (geoCache.chiave !== ch) geoCache = { chiave: ch, geo: geometriaGriglia(k.griglia, k.w, k.h) }; return geoCache.geo; };
  const dentro = (pt, pts) => { let d = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi) d = !d; } return d; };
  const cellaIn = (x, y) => { const g = geo(contAtt()); return Object.keys(g).find((ch) => dentro([x, y], g[ch].pts)) || ''; };
  const tonoDi = (k, t) => { const i = (k.terreni || []).findIndex((x) => x.nome === t); return i; };
  const dipingi = (ch) => {
    const k = contAtt();
    if (tool === 'pennello') { if (!pennello) { toast(tr('x.caselle.prima_terreno'), true); return; } k.celle[ch] = { ...(k.celle[ch] || {}), terreno: pennello }; delete k.celle[ch].spenta; }
    disegna();
  };
  const svgGriglia = (k) => {
    const g = geo(k);
    const tutte = chiaviGriglia(k.griglia);
    const accese = new Set(celleAccese(k));
    const cella = (ch) => {
      const x = k.celle?.[ch] || {}, gc = g[ch];
      const d = `M${gc.pts.map((p) => p.join(' ')).join('L')}Z`;
      if (!accese.has(ch)) return `<path d="${d}" class="ec-cella spenta" data-cella="${ch}"/>`;
      const tono = tonoDi(k, x.terreno);
      const n = x.numero;
      const caldo = [6, 8].includes(Number(n));
      const s = gc.s;
      const [cx, cy] = gc.c;
      const motivo = tono >= 6 ? ` fill="url(#ec-motivo-${tono % 3})"` : '';
      return `<g class="ec-cella-g${selC.has(ch) ? ' scelta' : ''}" data-cella="${ch}" tabindex="0" role="button" aria-label="${tr('x.caselle.cella_n', { n: ch })}${x.terreno ? `, ${x.terreno}` : ''}${n ? `${tr('x.caselle.numero_n', { n })}` : ''}">
        <path d="${d}" class="ec-cella tono-${tono >= 0 ? tono % 6 : 'nessuno'}"/>${motivo ? `<path d="${d}" class="ec-cella-motivo"${motivo}/>` : ''}
        ${x.terreno ? `<text x="${cx}" y="${cy + s * (n !== undefined && n !== '' ? 0.62 : 0.15)}" text-anchor="middle" class="ec-terreno${tono % 6 >= 4 ? ' su-scuro' : ''}">${esc(x.terreno)}</text>` : ''}
        ${n !== undefined && n !== '' ? `<circle cx="${cx}" cy="${cy}" r="${s * 0.3}" class="ec-numero"/><text x="${cx}" y="${cy + s * 0.1}" text-anchor="middle" class="ec-mono ec-numero-t${caldo ? ' caldo' : ''}" style="font-size:${Math.max(10, s * 0.3)}px">${n}</text>${Number(n) >= 2 && Number(n) <= 12 ? `<text x="${cx}" y="${cy + s * 0.25}" text-anchor="middle" class="ec-punti${caldo ? ' caldo' : ''}">${'·'.repeat(6 - Math.abs(7 - Number(n)))}</text>` : ''}` : ''}
        ${(x.effetti || []).length ? `<text x="${cx}" y="${cy - s * 0.42}" text-anchor="middle" class="ec-az">${esc(righeEffetti(x.effetti)[0])}</text>` : ''}
        ${x.partenza ? `<text x="${cx + s * 0.42}" y="${cy - s * 0.2}" class="ec-mono ec-chip">P${x.partenza}</text>` : ''}
        ${Number(x.posti || 0) ? Array.from({ length: Math.min(6, x.posti) }, (_, i) => `<circle cx="${cx - s * 0.3 + i * 10}" cy="${cy + s * 0.42}" r="4" class="ec-posto"/>`).join('') : ''}</g>`;
    };
    // i lati chiusi: una linea spessa sul lato in comune
    const lati = (k.lati_chiusi || []).map((lk) => { const [a, z] = lk.split('|'); if (!g[a] || !g[z]) return ''; const comuni = g[a].pts.filter((p) => g[z].pts.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 1)); return comuni.length >= 2 ? `<line x1="${comuni[0][0]}" y1="${comuni[0][1]}" x2="${comuni[1][0]}" y2="${comuni[1][1]}" class="ec-lato-chiuso"/>` : ''; }).join('');
    return `<defs><pattern id="ec-motivo-0" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M0 6L6 0" class="ec-motivo"/></pattern><pattern id="ec-motivo-1" width="6" height="6" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r="1" class="ec-motivo-p"/></pattern><pattern id="ec-motivo-2" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M0 3h6" class="ec-motivo"/></pattern></defs>
      <rect x="0" y="0" width="${k.w}" height="${k.h}" rx="12" class="ec-foglio"/>${tutte.map(cella).join('')}${lati}`;
  };
  const giuGriglia = (e, x, y) => {
    const ch = cellaIn(x, y);
    const k = contAtt();
    if (tool === 'pennello') { prima(); azione = { tipo: 'pennello', fatte: new Set(ch ? [ch] : []) }; if (ch) dipingi(ch); return; }
    if (!ch) { if (!e.shiftKey) selC.clear(); disegna(); disegnaPannello(); return; }
    if (tool === 'gomma') { prima(); const x0 = k.celle[ch] || {}; k.celle[ch] = x0.spenta ? { ...x0, spenta: false } : { spenta: true }; selC.delete(ch); cambiato(); disegnaPannello(); return; }
    if (tool === 'lato') {
      // il lato più vicino al clic: verso il vicino nella direzione del clic
      const g = geo(k), c = g[ch].c;
      const vicini = viciniGriglia(k.griglia, ch, new Set(chiaviGriglia(k.griglia)));
      const dir = [x - c[0], y - c[1]];
      const meglio = vicini.map((v) => { const d = [g[v].c[0] - c[0], g[v].c[1] - c[1]]; return [v, (d[0] * dir[0] + d[1] * dir[1]) / (Math.hypot(...d) * Math.hypot(...dir) || 1)]; }).sort((p, q) => q[1] - p[1])[0];
      if (!meglio) return;
      prima();
      const lk = latoChiave(ch, meglio[0]);
      k.lati_chiusi = (k.lati_chiusi || []).includes(lk) ? k.lati_chiusi.filter((z) => z !== lk) : [...(k.lati_chiusi || []), lk];
      cambiato(); return;
    }
    if (e.shiftKey) { selC.has(ch) ? selC.delete(ch) : selC.add(ch); } else selC = new Set([ch]);
    disegna(); disegnaPannello();
    if (tool === 'numero') $('[data-gcampo="numero"]', pan)?.focus();
    if (tool === 'bonus') { if (!(k.celle[ch]?.effetti || []).length) { prima(); k.celle[ch] = { ...(k.celle[ch] || {}), effetti: [{ tipo: 'prendi', n: 1, risorsa: b.risorse[0] || '' }] }; cambiato(); disegnaPannello(); } }
  };
  const pannelloGriglia = () => {
    const k = contAtt(), gr = k.griglia;
    const accese = celleAccese(k);
    const quanti = (t) => accese.filter((c) => k.celle?.[c]?.terreno === t).length;
    const forma = (f, t) => `<button type="button" class="ec-chip${gr.forma === f ? ' su' : ''}" data-gforma="${f}" aria-pressed="${gr.forma === f}">${t}</button>`;
    const step = (campo, v, min, max, t) => `<label class="ec-lab">${t}<span class="ec-riga"><button class="btn ghost small" data-gpasso="${campo}" data-d="-1" aria-label="${tr('x.caselle.meno')}">−</button><span class="mono">${v}</span><button class="btn ghost small" data-gpasso="${campo}" data-d="1" aria-label="${tr('x.caselle.piu')}">+</button></span></label>`;
    return `<p class="nav-label">${tr('x.caselle.griglia_di', { x: esc(k.nome) })}</p>
      <div class="ec-chips">${forma('esagoni', `${tr('x.caselle.esagoni')}`)}${forma('quadrati', `${tr('x.caselle.quadrati')}`)}${forma('settori', `${tr('x.caselle.settori')}`)}</div>
      ${gr.forma === 'esagoni' ? `<div class="ec-chips">${['esagono', 'rettangolo', 'libero'].map((t) => `<button type="button" class="ec-chip${gr.taglio === t ? ' su' : ''}" data-gtaglio="${t}">${{ esagono: tr('x.caselle.esagono'), rettangolo: tr('x.caselle.rombo'), libero: tr('d.libero') }[t]}</button>`).join('')}</div>
        <label class="ec-spunta"><input type="checkbox" data-gspunta="punta"${gr.punta ? ' checked' : ''}>${tr('x.caselle.punta')}</label>
        ${gr.taglio === 'esagono' ? step('lato', gr.lato, 1, 6, tr('x.caselle.raggio')) : `<div class="ec-xy">${step('colonne', gr.colonne, 2, 20, tr('x.caselle.colonne'))}${step('righe', gr.righe, 2, 16, tr('x.caselle.righe'))}</div>`}` : ''}
      ${gr.forma === 'quadrati' ? `<div class="ec-xy">${step('colonne', gr.colonne, 2, 20, tr('x.caselle.colonne'))}${step('righe', gr.righe, 2, 20, tr('x.caselle.righe'))}</div><label class="ec-spunta"><input type="checkbox" data-gspunta="vicini8"${gr.vicini8 ? ' checked' : ''}>${tr('x.caselle.diagonale')}</label>` : ''}
      ${gr.forma === 'settori' ? `<div class="ec-xy">${step('anelli', gr.anelli, 1, 6, tr('x.caselle.anelli'))}${step('spicchi', gr.spicchi, 3, 12, tr('x.caselle.spicchi'))}</div><label class="ec-spunta"><input type="checkbox" data-gspunta="centro"${gr.centro ? ' checked' : ''}>${tr('x.caselle.centro')}</label>` : ''}
      <p class="hint"><span class="mono">${accese.length}</span> ${tr('x.caselle.celle_accese')}</p>
      <p class="nav-label">${tr('x.caselle.terreni')}</p>
      <p class="ec-terreni-testa">${tr('x.caselle.da_distribuire')}</p>
      <ul class="ec-terreni">${(k.terreni || []).map((t, i) => `<li class="${pennello === t.nome ? 'su' : ''}"><button type="button" class="ec-tono tono-${i % 6}" data-pennello="${esc(t.nome)}" title="${tr('x.caselle.pennello_di', { x: esc(t.nome) })}" aria-label="${tr('x.caselle.dipingi_t', { x: esc(t.nome) })}"></button><span>${esc(t.nome)}</span><span class="ec-dipinte">${tr('x.caselle.dipinte', { n: quanti(t.nome) })}</span>
        <button class="btn ghost small icon" data-tq="${i}" data-d="-1" aria-label="${tr('x.caselle.uno_meno_d')}">−</button><span class="mono">${t.quanti || 0}</span><button class="btn ghost small icon" data-tq="${i}" data-d="1" aria-label="${tr('x.caselle.uno_piu_d')}">+</button></li>`).join('')}</ul>
      <div class="ec-riga"><input data-nuovo-terreno placeholder="${tr('x.caselle.nuovo_terreno_ph')}" aria-label="${tr('x.caselle.nuovo_terreno')}"><button class="btn small" data-agg-terreno>${tr('x.caselle.piu_terreno')}</button></div>
      <div class="ec-riga ec-piede"><button class="btn ink" data-distribuisci>${tr('x.caselle.distribuisci_p')}</button></div>
      <p class="nav-label">${tr('x.caselle.punto_partenza')}</p>
      <div class="ec-chips">${[['isola', tr('x.caselle.isola2')], ['campo', tr('x.caselle.campo')], ['quadrati', tr('x.caselle.scacchiera')], ['arcs', tr('x.caselle.anello36')]].map(([id, t]) => `<button type="button" class="ec-chip" data-gpartenza="${id}">${t}</button>`).join('')}</div>
      <p class="nav-label">${tr('x.caselle.modo')}</p><button class="btn ghost small" data-cambia-modo>${tr('x.caselle.passa_libere')}</button>`;
  };
  const pannelloCella = () => {
    const k = contAtt();
    const chiavi = [...selC];
    const x = k.celle?.[chiavi[0]] || {};
    const vicini = viciniGriglia(k.griglia, chiavi[0], new Set(celleAccese(k)), k.lati_chiusi).length;
    const [a, z] = chiavi[0].split(',');
    const coord = k.griglia.forma === 'esagoni' ? `q ${a} · r ${z}` : k.griglia.forma === 'quadrati' ? `x ${a} · y ${z}` : `${tr('x.caselle.coord_settori', { a, z })}`;
    return `<p class="nav-label">${chiavi.length > 1 ? tr('x.caselle.n_celle', { n: chiavi.length }) : tr('x.caselle.cella_t')}</p>${chiavi.length === 1 ? `<p class="hint mono">${coord} · ${tr('x.caselle.n_vicini', { n: vicini })}</p>` : ''}
      <label class="ec-lab">${tr('x.caselle.terreno')}<select class="ec-sel" data-gcampo="terreno"><option value="">—</option>${(k.terreni || []).map((t) => `<option${t.nome === x.terreno ? ' selected' : ''}>${esc(t.nome)}</option>`).join('')}</select></label>
      <label class="ec-lab">${tr('d.numero')}<input type="number" class="ec-num mono" data-gcampo="numero" value="${x.numero ?? ''}" placeholder="${tr('x.caselle.vuoto')}"></label>
      <p class="nav-label">${tr('x.caselle.bonus_azione')}</p>
      ${(x.effetti || []).map((ef, i) => campoEffetto(ef, i, false)).join('') || `<p class="hint">${tr('x.caselle.nessuno_p')}</p>`}
      ${(x.effetti || []).length < 3 ? `<button type="button" class="btn small" data-gef-nuovo>${tr('x.caselle.piu_effetto')}</button>` : ''}
      <label class="ec-lab">${tr('x.caselle.posti_pezzi')}<input type="number" class="ec-num mono" data-gcampo="posti" value="${x.posti ?? 0}" min="0" max="6"></label>
      <label class="ec-lab">${tr('x.caselle.partenza_di')}<select class="ec-sel" data-gcampo="partenza"><option value="">${tr('x.caselle.nessuno')}</option>${[1, 2, 3, 4, 5, 6].map((n) => `<option value="${n}"${Number(x.partenza) === n ? ' selected' : ''}>${tr('x.caselle.giocatore_n', { n })}</option>`).join('')}</select></label>
      <label class="ec-spunta"><input type="checkbox" data-gcampo="bloccata"${x.bloccata ? ' checked' : ''}>${tr('x.caselle.blocca_dist')}</label>`;
  };
  // le modifiche dal pannello della griglia e della cella
  pan.addEventListener('click', (e) => {
    if (!e.target.closest('[data-togli-colore]')) return;
    const c = sel.size === 1 ? casella([...sel][0]) : null;
    if (c) { delete c.colore; delete c.significato; cambiato(); disegnaPannello(); }
  });
  pan.addEventListener('input', (e) => {
    const k = contAtt();
    if (k.modo !== 'griglia') return;
    const el = e.target;
    if (el.dataset.gcampo) {
      for (const ch of selC) {
        const x = k.celle[ch] = { ...(k.celle[ch] || {}) };
        const v = el.dataset.gcampo;
        if (v === 'bloccata') x.bloccata = el.checked;
        else if (v === 'numero') { if (el.value === '') delete x.numero; else x.numero = Number(el.value); }
        else if (v === 'posti') x.posti = Math.max(0, Math.min(6, Number(el.value) || 0));
        else if (v === 'partenza') { if (el.value) x.partenza = Number(el.value); else delete x.partenza; }
        else if (v === 'terreno') { if (el.value) x.terreno = el.value; else delete x.terreno; }
      }
      cambiato(); return;
    }
    if (el.dataset.ef !== undefined && selC.size) {
      const x = k.celle[[...selC][0]];
      const ef = x.effetti[Number(el.dataset.ef)];
      ef[el.dataset.k] = el.type === 'number' ? (el.value === '' ? '' : Number(el.value)) : el.value;
      cambiato();
    }
    if (el.dataset.gspunta) { k.griglia[el.dataset.gspunta] = el.checked; cambiato(); disegnaPannello(); adatta(); }
  }, true);
  pan.addEventListener('click', (e) => {
    const k = contAtt();
    if (k.modo !== 'griglia') return;
    const el = e.target.closest('button');
    if (!el) return;
    const d = el.dataset;
    e.stopImmediatePropagation();
    const g = k.griglia;
    if (d.gforma) { prima(); Object.assign(g, PARTENZE_GRIGLIA[{ esagoni: 'isola', quadrati: 'quadrati', settori: 'arcs' }[d.gforma]]); fuoriGriglia(k); cambiato(); disegnaPannello(); adatta(); return; }
    if (d.gtaglio) { prima(); g.taglio = d.gtaglio; fuoriGriglia(k); cambiato(); disegnaPannello(); adatta(); return; }
    if (d.gpasso) { prima(); const lim = { lato: [1, 6], colonne: [2, 20], righe: [2, 20], anelli: [1, 6], spicchi: [3, 12] }[d.gpasso]; g[d.gpasso] = Math.max(lim[0], Math.min(lim[1], Number(g[d.gpasso]) + Number(d.d))); fuoriGriglia(k); cambiato(); disegnaPannello(); adatta(); return; }
    if (d.pennello !== undefined) { pennello = pennello === d.pennello ? '' : d.pennello; tool = pennello ? 'pennello' : 'seleziona'; disegnaPannello(); disegna(); return; }
    if (d.tq !== undefined) { prima(); const t = k.terreni[Number(d.tq)]; t.quanti = Math.max(0, (t.quanti || 0) + Number(d.d)); cambiato(); disegnaPannello(); return; }
    if (el.hasAttribute('data-agg-terreno')) { const v = $('[data-nuovo-terreno]', pan).value.trim().toLowerCase(); if (v && !k.terreni.some((t) => t.nome === v)) { prima(); k.terreni.push({ nome: v, quanti: 1 }); cambiato(); disegnaPannello(); } return; }
    if (el.hasAttribute('data-distribuisci')) { finestraDistribuisci(); return; }
    if (d.gpartenza) { prima(); preparaGriglia(k, d.gpartenza); k.celle = {}; cambiato(); disegnaPannello(); adatta(); return; }
    if (el.hasAttribute('data-cambia-modo')) { if (celleAccese(k).some((c) => k.celle?.[c]?.terreno) && !confirm(tr('x.caselle.conferma_libere'))) return; prima(); grigliaInLibere(k); cambiato(); disegnaPannello(); adatta(); return; }
    if (el.hasAttribute('data-gef-nuovo') && selC.size) { prima(); for (const ch of selC) { const x = k.celle[ch] = { ...(k.celle[ch] || {}) }; x.effetti = [...(x.effetti || []), { tipo: 'prendi', n: 1, risorsa: b.risorse[0] || '' }]; } cambiato(); disegnaPannello(); return; }
    if (d.efTipo !== undefined && selC.size) { prima(); const x = k.celle[[...selC][0]]; x.effetti[Number(d.efTipo)] = { tipo: d.v, n: 1 }; cambiato(); disegnaPannello(); return; }
    if (d.efVia !== undefined && selC.size) { prima(); const x = k.celle[[...selC][0]]; x.effetti.splice(Number(d.efVia), 1); cambiato(); disegnaPannello(); }
  }, true);
  // le celle tagliate da un cambio di misura restano nei dati (coordinate stabili): tornano se la griglia si riallarga
  const fuoriGriglia = (k) => { const n = Object.keys(k.celle || {}).filter((ch) => !chiaviGriglia(k.griglia).includes(ch) && k.celle[ch]?.terreno).length; if (n) toast(tr(n === 1 ? 'x.caselle.fuori1' : 'x.caselle.fuori', { n })); };
  const grigliaInLibere = (k) => {
    const g = geo(k);
    for (const ch of celleAccese(k)) {
      const x = k.celle?.[ch] || {}, gc = g[ch], lato = gc.s * 1.5;
      b.caselle.push({ id: nuovoId('c'), forma: 'cerchio', x: Math.round(gc.c[0] - lato / 2), y: Math.round(gc.c[1] - lato / 2), w: Math.round(lato), h: Math.round(lato), contenitore: k.id, nome: x.terreno || '', effetti: x.effetti || [], posti: x.posti ?? 0, chi: 'tutti' });
    }
    k.modo = 'libere'; delete k.griglia; delete k.celle;
  };
  const finestraDistribuisci = () => {
    const k = contAtt();
    const d = document.createElement('dialog');
    d.className = 'ec-applica';
    const nAccese = celleAccese(k).length;
    const disegnaF = (avviso = '') => {
      const tot = (k.terreni || []).reduce((t, x) => t + (x.quanti || 0), 0);
      d.innerHTML = `<h2>${tr('x.caselle.distribuisci')}</h2><p class="hint">${tr('x.caselle.mescola_su')} <span class="mono">${nAccese}</span>${tr('x.caselle.mescola_dopo')}</p>
        <ul class="ec-terreni">${(k.terreni || []).map((t, i) => `<li><i class="ec-tono tono-${i % 6}"></i><span>${esc(t.nome)}</span><button class="btn ghost small icon" data-dq="${i}" data-d="-1" aria-label="${tr('x.caselle.meno')}">−</button><span class="mono">${t.quanti || 0}</span><button class="btn ghost small icon" data-dq="${i}" data-d="1" aria-label="${tr('x.caselle.piu')}">+</button></li>`).join('')}</ul>
        <p class="hint">${tr('x.caselle.terreni')}: <span class="mono">${tot}</span>${tr('x.caselle.per')} <span class="mono">${nAccese}</span>${tr('x.caselle.celle_fine')}</p>
        <label class="ec-spunta"><input type="checkbox" data-dnumeri${k.distribuzione?.numeri !== false ? ' checked' : ''}>${tr('x.caselle.catan')}</label>
        <label class="ec-spunta"><input type="checkbox" data-dseiotto${k.distribuzione?.seiOtto !== false ? ' checked' : ''}>${tr('x.caselle.sei_otto')}</label>
        <label class="ec-lab">${tr('x.caselle.senza_numero')}<select class="ec-sel" data-ddeserto><option value="">${tr('x.caselle.nessuno')}</option>${(k.terreni || []).map((t) => `<option${(k.distribuzione?.deserto ?? 'deserto') === t.nome ? ' selected' : ''}>${esc(t.nome)}</option>`).join('')}</select></label>
        ${avviso ? `<p class="ec-avviso">⚠ ${esc(avviso)}</p>` : ''}
        <footer class="row"><span class="spacer"></span><button class="btn ghost" data-no>${tr('d.chiudi')}</button><button class="btn ink" data-mescola>${k.distribuzione?.fatta ? tr('x.caselle.rimescola') : tr('x.caselle.distribuisci')}</button></footer>`;
    };
    disegnaF();
    page.append(d);
    d.addEventListener('close', () => d.remove());
    d.addEventListener('click', (e) => {
      const el = e.target.closest('button');
      if (!el) return;
      if (el.hasAttribute('data-no')) { d.close(); return; }
      if (el.dataset.dq !== undefined) { const t = k.terreni[Number(el.dataset.dq)]; t.quanti = Math.max(0, (t.quanti || 0) + Number(el.dataset.d)); disegnaF(); return; }
      if (el.hasAttribute('data-mescola')) {
        const regole = { seiOtto: $('[data-dseiotto]', d).checked, deserto: $('[data-ddeserto]', d).value };
        const conNumeri = $('[data-dnumeri]', d).checked;
        k.distribuzione = { numeri: conNumeri, ...regole };
        const senzaNumero = celleAccese(k).filter((c) => k.celle?.[c]?.bloccata).length;
        const r = distribuisci(k, conNumeri ? numeriCatan(Math.max(0, nAccese - senzaNumero)) : [], regole);
        if (r.avviso) { disegnaF(r.avviso); $('[data-mescola]', d).disabled = true; return; }
        prima(); k.celle = r.celle; k.distribuzione.fatta = true; cambiato(); disegnaPannello(); disegnaF();
      }
    });
    d.tabIndex = -1; d.showModal(); d.focus();
  };

  // ---------- M15: il modo Territori (richiesta 20) ----------
  let selR = null;           // la regione selezionata
  let schedaT = 'regione';   // il pannello: regione o equilibrio
  let gruppoAtt = '';        // il gruppo del pennello
  let nuova = null;          // Disegna regione: i vertici cliccati finora
  let taglio = null;         // Dividi: il primo punto della linea
  let mareDa = null;         // Via mare: la prima regione
  let mareSel = null;        // la via di mare selezionata (Canc la toglie)
  let puntT = null;          // il cursore, per la linea che segue
  let evidenzia = null;      // le regioni evidenziate da una riga del rapporto
  let giocatoriEq = Number(b.partita?.giocatori || 4);
  let elencoT = false;       // l'Elenco al posto della tela
  let fileT = false;         // una partenza è in corso (finestra aperta)
  const TT = () => contAtt().territori;
  const puntiR = (tt, an) => an.map((v) => tt.vertici[v]);
  const regioneIn = (x, y) => { const tt = TT(); return tt.regioni.find((r) => r.anelli.some((an) => dentro([x, y], puntiR(tt, an)))) || null; };
  const verticeVicino = (x, y, raggio = 8 / view.z) => { const tt = TT(); let best = null, d0 = raggio; for (const [id, [vx, vy]] of Object.entries(tt.vertici)) { const d = Math.hypot(vx - x, vy - y); if (d < d0) { d0 = d; best = id; } } return best; };
  const nuovoVertice = (tt, x, y) => { let i = Object.keys(tt.vertici).length; while (tt.vertici[`v${i}`]) i++; tt.vertici[`v${i}`] = [Math.round(x), Math.round(y)]; return `v${i}`; };
  const svgTerritori = (k) => {
    const tt = k.territori || territoriVuoti();
    if (elencoT) return `<rect x="0" y="0" width="${k.w}" height="${k.h}" rx="12" class="ec-foglio"/>`;
    const toni = Object.fromEntries((tt.gruppi || []).map((g, i) => [g.id, i]));
    const tonoG = (i) => (i === undefined ? 'nessuno' : (i % 5) + 1);   // L 86 · 76 · 66 · 56 · 46; dal 6° gruppo anche un motivo
    const v = viciniTerritori(tt);
    const regione = (r) => {
      const d = r.anelli.map((an) => `M${puntiR(tt, an).map((p) => p.join(' ')).join('L')}Z`).join('');
      const tono = toni[r.gruppo];
      const [cx, cy] = centroRegione(tt, r);
      const area = areaRegione(tt, r);
      // il nome intero solo se entra nella regione (circa 7 px per lettera a 12,5 px); altrimenti l'iniziale, il nome nel tooltip
      const xs = r.anelli.flat().map((vid) => tt.vertici[vid][0]);
      const piccola = (r.nome || '').length * 7 > (Math.max(...xs) - Math.min(...xs)) * 0.9 || Math.sqrt(area) < 30;
      const spenta = evidenzia && !evidenzia.includes(r.id);
      const accesa = evidenzia?.includes(r.id);
      return `<g class="ec-regione${selR === r.id ? ' scelta' : ''}${spenta ? ' spenta' : ''}${accesa ? ' accesa' : ''}${mareDa === r.id ? ' alone' : ''}" data-regione="${esc(r.id)}" tabindex="0" role="button" aria-label="Regione ${esc(r.nome)}, ${v[r.id].size} vicine${r.partenza ? `, partenza ${r.partenza}` : ''}">
        <title>${esc(r.nome)}</title><path d="${d}" class="ec-reg tono-${tonoG(tono)}" fill-rule="evenodd"/>${tono >= 5 ? `<path d="${d}" class="ec-cella-motivo" fill="url(#ec-motivo-t${tono % 3})"/>` : ''}
        <text x="${cx}" y="${cy + (r.partenza ? -4 : 4)}" text-anchor="middle" class="ec-nome-reg${tono !== undefined && (tono % 5) + 1 >= 4 ? ' su-scuro' : ''}">${esc(piccola ? (r.nome || '?')[0] : r.nome)}</text>
        ${r.produce?.risorsa ? `<text x="${cx}" y="${cy + 16}" text-anchor="middle" class="ec-mono ec-piccolo">+${r.produce.n || 1} ${esc(r.produce.risorsa)}</text>` : ''}
        ${r.partenza ? `<circle cx="${cx}" cy="${cy + 12}" r="9" class="ec-partenza-c"/><text x="${cx}" y="${cy + 16}" text-anchor="middle" class="ec-mono ec-partenza-t">${r.partenza}</text>` : ''}</g>`;
    };
    // i confini dei gruppi: lati in comune tra regioni di gruppi diversi, inchiostro 3 px
    const lati = {};
    for (const r of tt.regioni) for (const an of r.anelli) for (let i = 0; i < an.length; i++) { const a = an[i], z = an[(i + 1) % an.length]; const kk = a < z ? `${a}|${z}` : `${z}|${a}`; (lati[kk] = lati[kk] || []).push(r.gruppo || ''); }
    const confini = Object.entries(lati).filter(([, g]) => g.length === 2 && g[0] !== g[1]).map(([kk]) => { const [a, z] = kk.split('|'); const p = tt.vertici[a], q = tt.vertici[z]; return p && q ? `<line x1="${p[0]}" y1="${p[1]}" x2="${q[0]}" y2="${q[1]}" class="ec-confine-gruppo"/>` : ''; }).join('');
    const mari = (tt.mare || []).map(([a, z]) => { const A = tt.regioni.find((r) => r.id === a), Z = tt.regioni.find((r) => r.id === z); if (!A || !Z) return ''; const p = centroRegione(tt, A), q = centroRegione(tt, Z); return `<g class="ec-mare${mareSel === `${a}|${z}` ? ' scelta' : ''}" data-mare="${esc(a)}|${esc(z)}"><line x1="${p[0]}" y1="${p[1]}" x2="${q[0]}" y2="${q[1]}" class="ec-linea-presa"/><line x1="${p[0]}" y1="${p[1]}" x2="${q[0]}" y2="${q[1]}" class="ec-mare-l"/></g>`; }).join('');
    const sel = tt.regioni.find((r) => r.id === selR);
    const vertici = sel && tool === 'seleziona' ? sel.anelli.flat().map((vid) => `<circle cx="${tt.vertici[vid][0]}" cy="${tt.vertici[vid][1]}" r="${4 / view.z}" class="ec-vertice" data-vertice="${vid}"/>`).join('') : '';
    const inCorso = nuova ? `<polyline points="${[...nuova.map((vid) => tt.vertici[vid]), ...(puntT ? [puntT] : [])].map((p) => p.join(',')).join(' ')}" class="ec-linea ec-in-corso"/>${nuova.length ? `<circle cx="${tt.vertici[nuova[0]][0]}" cy="${tt.vertici[nuova[0]][1]}" r="${7 / view.z}" class="ec-primo"/>` : ''}` : '';
    const tagliando = taglio && puntT ? `<line x1="${taglio[0]}" y1="${taglio[1]}" x2="${puntT[0]}" y2="${puntT[1]}" class="ec-linea ec-in-corso"/>` : '';
    return `<defs><pattern id="ec-motivo-t0" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M0 6L6 0" class="ec-motivo"/></pattern><pattern id="ec-motivo-t1" width="6" height="6" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r="1" class="ec-motivo-p"/></pattern><pattern id="ec-motivo-t2" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M0 3h6" class="ec-motivo"/></pattern><pattern id="ec-strozzo" width="8" height="8" patternUnits="userSpaceOnUse"><path d="M0 8L8 0" stroke="var(--warn)" stroke-width="2"/></pattern></defs>
      <rect x="0" y="0" width="${k.w}" height="${k.h}" rx="12" class="ec-foglio ec-mare-fondo"/>${tt.regioni.map(regione).join('')}${confini}${mari}${vertici}${inCorso}${tagliando}`;
  };
  const giuTerritori = (e, x, y) => {
    const tt = TT();
    const gR = e.target.closest('[data-regione]'), gM = e.target.closest('[data-mare]'), gV = e.target.closest('[data-vertice]');
    const r = gR ? tt.regioni.find((q) => q.id === gR.dataset.regione) : null;
    if (tool === 'disegna') {
      // un clic = un vertice, agganciato a un vertice vicino (il confine diventa condiviso); clic sul primo chiude
      const vic = verticeVicino(x, y);
      if (nuova?.length >= 3 && vic === nuova[0]) { chiudiNuova(); return; }
      if (!nuova) { prima(); nuova = []; }
      const id = vic || nuovoVertice(tt, x, y);
      // se il vertice precedente e questo stanno sullo stesso anello, si segue il confine (niente fessure)
      const prec = nuova.at(-1);
      if (prec && vic) for (const q of tt.regioni) for (const an of q.anelli) { const i = an.indexOf(prec), j = an.indexOf(id); if (i >= 0 && j >= 0) { const avanti = []; for (let k2 = (i + 1) % an.length; k2 !== j; k2 = (k2 + 1) % an.length) avanti.push(an[k2]); const indietro = []; for (let k2 = (i - 1 + an.length) % an.length; k2 !== j; k2 = (k2 - 1 + an.length) % an.length) indietro.push(an[k2]); const via = avanti.length <= indietro.length ? avanti : indietro; if (via.length < an.length / 2) nuova.push(...via); } }
      if (!nuova.includes(id)) nuova.push(id);
      disegna(); return;
    }
    if (tool === 'dividi') {
      if (!taglio) { taglio = [x, y]; return; }
      dividi(taglio, [x, y]); taglio = null; puntT = null; return;
    }
    if (tool === 'unisci' && r) {
      if (!mareDa) { mareDa = r.id; disegna(); return; }
      if (mareDa !== r.id) { if (!viciniTerritori(tt)[mareDa].has(r.id)) { toast(tr('x.caselle.solo_vicine'), true); mareDa = null; disegna(); return; } prima(); unisciRegioni(tt, mareDa, r.id); selR = mareDa; mareDa = null; cambiato(); disegnaPannello(); }
      return;
    }
    if (tool === 'mare' && r) {
      if (!mareDa) { mareDa = r.id; disegna(); return; }
      if (mareDa !== r.id) { prima(); tt.mare.push([mareDa, r.id]); mareDa = null; cambiato(); }
      return;
    }
    if (tool === 'gruppo') { if (!gruppoAtt) { toast(tr('x.caselle.prima_gruppo'), true); return; } prima(); azione = { tipo: 'gruppo-t', fatte: new Set() }; if (r) { r.gruppo = gruppoAtt; azione.fatte.add(r.id); disegna(); } return; }
    if (tool === 'partenza' && r) { prima(); if (e.altKey) delete r.partenza; else r.partenza = Math.max(0, ...tt.regioni.map((q) => q.partenza || 0)) + 1; cambiato(); disegnaPannello(); return; }
    if (gV && selR) { prima(); azione = { tipo: 'vertice', id: gV.dataset.vertice }; return; }
    if (gM) { mareSel = gM.dataset.mare; selR = null; disegna(); return; }
    mareSel = null; evidenzia = null;
    selR = r?.id || null;
    disegna(); disegnaPannello();
  };
  const chiudiNuova = () => {
    const tt = TT();
    if (nuova && nuova.length >= 3) {
      const i = tt.regioni.length + 1;
      let id = `r${i}`; while (tt.regioni.some((q) => q.id === id)) id += 'b';
      tt.regioni.push({ id, nome: `Regione ${tt.regioni.length + 1}`, anelli: [nuova], gruppo: tt.gruppi[0]?.id || '' });
      selR = id;
      cambiato(); disegnaPannello();
    }
    nuova = null; puntT = null; disegna();
  };
  // Dividi: la linea taglia i lati del contorno in due punti; i nuovi vertici entrano anche nel vicino che ha lo stesso lato
  const dividi = (p, q) => {
    const tt = TT();
    const r = tt.regioni.find((x) => x.anelli.length === 1 && dentro([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], puntiR(tt, x.anelli[0])));
    if (!r) { toast(tr('x.caselle.traccia'), true); return; }
    const an = r.anelli[0];
    const tagli = [];
    const dx = q[0] - p[0], dy = q[1] - p[1];
    for (let i = 0; i < an.length; i++) {
      const A = tt.vertici[an[i]], B = tt.vertici[an[(i + 1) % an.length]];
      const ex = B[0] - A[0], ey = B[1] - A[1], den = dx * ey - dy * ex;
      if (Math.abs(den) < 1e-9) continue;
      const tl = ((A[0] - p[0]) * ey - (A[1] - p[1]) * ex) / den, te = ((A[0] - p[0]) * dy - (A[1] - p[1]) * dx) / den;
      if (te > 0.001 && te < 0.999) tagli.push({ i, punto: [A[0] + ex * te, A[1] + ey * te], tl });
    }
    if (tagli.length !== 2) { toast(tr('x.caselle.una_volta_sola'), true); return; }
    prima();
    const nuovi = tagli.map((tg) => {
      const a = an[tg.i], z = an[(tg.i + 1) % an.length], id = nuovoVertice(tt, ...tg.punto);
      for (const altra of tt.regioni) altra.anelli = altra.anelli.map((ring) => { const out = []; for (let k2 = 0; k2 < ring.length; k2++) { out.push(ring[k2]); const n2 = ring[(k2 + 1) % ring.length]; if ((ring[k2] === a && n2 === z) || (ring[k2] === z && n2 === a)) out.push(id); } return out; });
      return id;
    });
    const ring = r.anelli[0], i1 = ring.indexOf(nuovi[0]), i2 = ring.indexOf(nuovi[1]);
    const giro = (da, a) => { const out = []; for (let k2 = da; ; k2 = (k2 + 1) % ring.length) { out.push(ring[k2]); if (k2 === a) break; } return out; };
    r.anelli = [giro(i1, i2)];
    const altra = { ...JSON.parse(JSON.stringify(r)), id: `${r.id}b`, nome: `${r.nome} b`, anelli: [giro(i2, i1)] };
    delete altra.partenza;
    r.nome = `${r.nome} a`;
    tt.regioni.push(altra);
    selR = r.id;
    cambiato(); disegnaPannello();
  };
  const pannelloTerritori = () => {
    const tt = TT() || territoriVuoti();
    const schede = `<div class="ec-chips ec-schede-p" role="tablist"><button role="tab" class="ec-chip${schedaT === 'regione' ? ' su' : ''}" data-schedat="regione" aria-selected="${schedaT === 'regione'}">${selR ? tr('x.caselle.regione') : tr('x.caselle.mappa')}</button><button role="tab" class="ec-chip${schedaT === 'equilibrio' ? ' su' : ''}" data-schedat="equilibrio" aria-selected="${schedaT === 'equilibrio'}">${tr('x.caselle.equilibrio')}</button></div>`;
    if (schedaT === 'equilibrio') return schede + pannelloEquilibrio(tt);
    const r = tt.regioni.find((x) => x.id === selR);
    const gruppiHTML = `<p class="nav-label">${tr('x.caselle.gruppi')}</p><ul class="ec-terreni">${(tt.gruppi || []).map((g, i) => { const ig = infoGruppo(tt, g.id); return `<li class="${gruppoAtt === g.id ? 'su' : ''}"><button type="button" class="ec-tono tono-${(i % 5) + 1}" data-gruppo-p="${esc(g.id)}" aria-label="${tr('x.caselle.dipingi_gruppo', { x: esc(g.nome) })}"></button><input class="ec-in-linea" data-gnome="${esc(g.id)}" value="${esc(g.nome)}" aria-label="${tr('x.caselle.nome_gruppo')}"><span class="ec-dipinte">${tr('x.caselle.reg_ingr', { r: ig.regioni, i: ig.ingressi })}</span>
      <button class="btn ghost small icon" data-gbonus="${esc(g.id)}" data-d="-1" aria-label="${tr('x.caselle.bonus_meno')}">−</button><span class="mono">+${Number(g.bonus) || 0}</span><button class="btn ghost small icon" data-gbonus="${esc(g.id)}" data-d="1" aria-label="${tr('x.caselle.bonus_piu')}">+</button>${ig.consigliato !== Number(g.bonus) ? `<button class="btn small" data-gusa="${esc(g.id)}" title="${tr('x.caselle.formula', { n: ig.consigliato })}">${tr('x.caselle.usa', { n: ig.consigliato })}</button>` : ''}</li>`; }).join('')}</ul>
      <div class="ec-riga"><button class="btn small" data-gnuovo>${tr('x.caselle.piu_gruppo')}</button></div>`;
    if (!r) return schede + `<p class="hint"><span class="mono">${tt.regioni.length}</span>${tr('x.caselle.regioni_punto')} <span class="mono">${(tt.mare || []).length}</span>${tr('x.caselle.vie_mare')}</p>${gruppiHTML}<div class="ec-riga ec-piede"><button class="btn" data-elenco>${elencoT ? tr('x.caselle.torna_tela') : tr('x.caselle.elenco')}</button><button class="btn ghost small" data-ricomincia-t>${tr('x.caselle.ricomincia')}</button></div>`;
    const v = viciniTerritori(tt);
    const nomeDi = (id) => tt.regioni.find((x) => x.id === id)?.nome || id;
    return schede + `<p class="nav-label">${tr('x.caselle.regione')}</p>
      <label class="ec-lab">${tr('d.nome')}<input data-rcampo="nome" value="${esc(r.nome || '')}"></label>
      <label class="ec-lab">${tr('d.gruppo')}<select class="ec-sel" data-rcampo="gruppo"><option value="">${tr('x.caselle.nessuno')}</option>${(tt.gruppi || []).map((g) => `<option value="${esc(g.id)}"${r.gruppo === g.id ? ' selected' : ''}>${esc(g.nome)}</option>`).join('')}</select></label>
      <label class="ec-lab">${tr('x.caselle.partenza_di')}<select class="ec-sel" data-rcampo="partenza"><option value="">${tr('x.caselle.nessuno')}</option>${[1, 2, 3, 4, 5, 6].map((n) => `<option value="${n}"${Number(r.partenza) === n ? ' selected' : ''}>${tr('x.caselle.giocatore_n', { n })}</option>`).join('')}</select></label>
      <p class="nav-label">${tr('x.caselle.produce_fac')}</p><div class="ec-campi"><input type="number" class="ec-num mono" data-rprod="n" value="${r.produce?.n ?? ''}" placeholder="—"><select class="ec-sel" data-rprod="risorsa"><option value="">${tr('x.caselle.risorsa_p')}</option>${b.risorse.map((x) => `<option${x === r.produce?.risorsa ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select></div>
      <p class="nav-label">${tr('x.caselle.vicini_punto')} <span class="mono">${v[r.id].size}</span></p><p class="hint">${[...v[r.id]].map((id) => esc(nomeDi(id)) + ((tt.mare || []).some(([a, z]) => (a === r.id && z === id) || (z === r.id && a === id)) ? tr('x.caselle.via_mare_p') : '')).join(', ') || tr('x.caselle.nessuno')}</p>
      <button class="btn small" data-tool-mare>${tr('x.caselle.piu_mare')}</button>
      <div class="ec-riga ec-piede"><button class="btn ghost" data-relimina>${tr('x.caselle.elimina_regione')}</button></div>`;
  };
  const pannelloEquilibrio = (tt) => {
    const rap = rapportoEquilibrio(tt, giocatoriEq);
    const icona = { ok: tr('x.caselle.eq_ok'), guarda: tr('x.caselle.eq_guarda'), sistema: tr('x.caselle.eq_sistema') };
    return `<p class="nav-label">${tr('x.caselle.equilibrio')}</p>
      <div class="ec-chips">${[2, 3, 4, 5, 6].map((n) => `<button class="ec-chip${giocatoriEq === n ? ' su' : ''}" data-geq="${n}">${n}</button>`).join('')}<span class="hint">${tr('x.caselle.giocatori_min')}</span></div>
      <p class="ec-riassunto"><span class="ok">✓ ${tr('x.caselle.n_ok', { n: rap.riassunto.ok })}</span><span class="warn">● ${tr('x.caselle.n_guarda', { n: rap.riassunto.guarda })}</span><span class="err">✕ ${tr('x.caselle.n_sistema', { n: rap.riassunto.sistema })}</span></p>
      <ul class="ec-righe-eq">${rap.righe.map((x) => `<li class="${x.stato}"><button type="button" class="ec-riga-eq" data-riga-eq="${esc(x.id)}" aria-expanded="${evidenzia && evidenzia.join() === x.regioni.join() ? 'true' : 'false'}"><b>${esc(x.titolo)}</b><span class="ec-stato-eq">${icona[x.stato]}</span><span class="mono">${esc(x.valore)}</span><span class="ec-frase">${esc(x.frase)}</span></button>${x.correzione?.tipo === 'bonus' ? `<button class="btn small" data-corr-bonus="${x.correzione.gruppo}" data-v="${x.correzione.valore}">${esc(x.correzione.testo)}</button>` : x.correzione ? `<button class="btn small" data-riga-eq="${esc(x.id)}">${tr('d.mostra')}</button>` : ''}</li>`).join('')}</ul>`;
  };
  const partenzaTerritori = (quale) => {
    const k = contAtt();
    if (quale === 'disegno') { prima(); k.territori = k.territori || territoriVuoti(); if (!k.territori.gruppi.length) k.territori.gruppi = [{ id: 'g0', nome: 'Gruppo 1', bonus: 2 }]; tool = 'disegna'; fileT = false; cambiato(); disegnaPannello(); disegna(); return; }
    if (quale === 'inventata') { finestraInventata(); return; }
    if (quale === 'vera') { finestraMappaVera(); }
  };
  const finestraInventata = () => {
    const k = contAtt();
    const d = document.createElement('dialog');
    d.className = 'ec-applica ec-largo';
    const o = { giocatori: 4, perGiocatore: 8, forma: 'isola', gruppi: 5 };
    let mappa = null;
    const anteprima = (tt) => { const toni = Object.fromEntries(tt.gruppi.map((g, i) => [g.id, i])); return `<svg viewBox="0 0 ${k.w} ${k.h}" class="ec-anteprima">${tt.regioni.map((r) => `<path d="${r.anelli.map((an) => `M${puntiR(tt, an).map((p) => p.join(' ')).join('L')}Z`).join('')}" class="ec-reg tono-${((toni[r.gruppo] ?? 0) % 5) + 1}"/>`).join('')}</svg>`; };
    const disegnaF = () => {
      const rap = mappa ? rapportoEquilibrio(mappa, o.giocatori) : null;
      d.innerHTML = `<h2>${tr('x.caselle.mappa_inv')}</h2>
        <div class="ec-due"><div>
          <p class="nav-label">${tr('x.caselle.giocatori')}</p><div class="ec-chips">${[2, 3, 4, 5, 6].map((n) => `<button class="ec-chip${o.giocatori === n ? ' su' : ''}" data-o="giocatori" data-v="${n}">${n}</button>`).join('')}</div>
          <label class="ec-lab">${tr('x.caselle.reg_per')} · <span class="mono">${o.perGiocatore}</span><input type="range" min="6" max="10" value="${o.perGiocatore}" data-o-range="perGiocatore"></label>
          <p class="nav-label">${tr('x.caselle.forma')}</p><div class="ec-chips">${['isola', 'continente', 'arcipelago', 'anello'].map((f) => `<button class="ec-chip${o.forma === f ? ' su' : ''}" data-o="forma" data-v="${f}">${{ isola: tr('x.caselle.f_isola'), continente: tr('x.caselle.f_continente'), arcipelago: tr('x.caselle.f_arcipelago'), anello: tr('x.caselle.f_anello') }[f]}</button>`).join('')}</div>
          <p class="nav-label">${tr('x.caselle.gruppi')}</p><div class="ec-chips">${[4, 5, 6, 7].map((n) => `<button class="ec-chip${o.gruppi === n ? ' su' : ''}" data-o="gruppi" data-v="${n}">${n}</button>`).join('')}</div>
        </div><div>${mappa ? anteprima(mappa) : `<div class="ec-anteprima vuota">${tr('x.caselle.premi_genera')}</div>`}
          ${rap ? `<p class="ec-riassunto"><span class="ok">✓ ${tr('x.caselle.n_ok', { n: rap.riassunto.ok })}</span><span class="warn">● ${tr('x.caselle.n_guarda', { n: rap.riassunto.guarda })}</span><span class="err">✕ ${tr('x.caselle.n_sistema', { n: rap.riassunto.sistema })}</span></p><p class="hint"><span class="mono">${mappa.regioni.length}</span>${tr('x.caselle.regioni_fine')}</p>` : ''}</div></div>
        <footer class="row"><span class="spacer"></span><button class="btn ghost" data-no>${tr('lk.annulla')}</button><button class="btn" data-genera>${mappa ? tr('x.caselle.rigenera') : tr('lk.genera')}</button><button class="btn ink" data-usa-mappa${mappa ? '' : ' disabled'}>${tr('x.caselle.usa_b')}</button></footer>`;
    };
    disegnaF();
    page.append(d);
    d.addEventListener('close', () => d.remove());
    d.addEventListener('input', (e) => { if (e.target.dataset.oRange) { o[e.target.dataset.oRange] = Number(e.target.value); disegnaF(); } });
    d.addEventListener('click', (e) => {
      const el = e.target.closest('button'); if (!el) return;
      if (el.dataset.o) { o[el.dataset.o] = el.dataset.o === 'forma' ? el.dataset.v : Number(el.dataset.v); disegnaF(); return; }
      if (el.hasAttribute('data-no')) { d.close(); return; }
      if (el.hasAttribute('data-genera')) { mappa = generaMappa({ ...o, w: k.w, h: k.h }); disegnaF(); return; }
      if (el.hasAttribute('data-usa-mappa') && mappa) { prima(); k.territori = mappa; giocatoriEq = o.giocatori; b.partita = { ...(b.partita || {}), giocatori: o.giocatori }; selR = null; d.close(); cambiato(); disegnaPannello(); adatta(); }
    });
    d.tabIndex = -1; d.showModal(); d.focus();
  };
  // Una mappa vera: Natural Earth (pubblico dominio), preparata da digital/componenti/mappe/prepara.mjs
  const finestraMappaVera = async () => {
    const k = contAtt();
    const indice = await fetch('/componenti/mappe/indice.json').then((r) => r.json()).catch(() => ({ mappe: [] }));
    const d = document.createElement('dialog');
    d.className = 'ec-applica ec-largo';
    const o = { cerca: '', scelta: null, livello: '', dettaglio: 1, giocatori: 4, gruppi: 5 };
    let mappa = null, risultato = null, caricando = false, aperta = false;
    const trovate = () => { const q = o.cerca.trim().toLowerCase(); return indice.mappe.filter((m) => !q || m.nome.toLowerCase().includes(q) || (m.cerca || []).some((c) => c.includes(q))); };
    const calcola = () => {
      if (!mappa) return;
      const perGruppo = o.livello === 'Regioni' && (o.scelta.livelli || []).includes('Province');
      const base = territoriDaMappa(mappa, { dettaglio: o.dettaglio, perGruppo, gruppi: o.gruppi });
      const n = base.territori.regioni.length, rr = n / o.giocatori;
      // regola 1 di R8: tra 6 e 10 regioni a testa; sopra si accorpa a 8 a testa
      risultato = rr > 10 ? { ...territoriDaMappa(mappa, { dettaglio: o.dettaglio, perGruppo, gruppi: o.gruppi, obiettivo: o.giocatori * 8 }), prima: n } : { ...base, prima: n, accorpate: perGruppo ? base.accorpate : [] };
      risultato.pocheRegioni = rr < 6;
    };
    const anteprima = (tt) => { const toni = Object.fromEntries(tt.gruppi.map((g, i) => [g.id, i])); return `<svg viewBox="0 0 ${mappa.w} ${mappa.h}" class="ec-anteprima">${tt.regioni.map((r) => `<path d="${r.anelli.map((an) => `M${puntiR(tt, an).map((p) => p.join(' ')).join('L')}Z`).join('')}" class="ec-reg tono-${((toni[r.gruppo] ?? 0) % 5) + 1}"><title>${esc(r.nome)}</title></path>`).join('')}</svg>`; };
    const disegnaF = () => {
      const lista = trovate();
      const tt = risultato?.territori;
      const rap = tt ? rapportoEquilibrio(tt, o.giocatori) : null;
      const accorpate = risultato?.accorpate || [];
      d.innerHTML = `<h2>${tr('x.caselle.mappa_vera')}</h2>
        <div class="ec-due"><div>
          <label class="ec-lab">${tr('d.cerca')}<input data-v-cerca value="${esc(o.cerca)}" placeholder="${tr('x.caselle.cerca_ph')}"></label>
          <p class="hint ec-fonte">${tr('x.caselle.confini')}</p>
          ${lista.length ? `<div class="ec-chips">${lista.map((m) => `<button class="ec-chip${o.scelta?.id === m.id ? ' su' : ''}" data-v-mappa="${esc(m.id)}">${esc(m.nome)}</button>`).join('')}</div>` : `<p class="ec-avviso">${tr('x.caselle.nessuna_mappa')}</p>`}
          ${o.scelta ? `<p class="nav-label">${tr('x.caselle.livello')}</p><div class="ec-chips">${(o.scelta.livelli || [o.scelta.livello]).map((l) => `<button class="ec-chip${o.livello === l ? ' su' : ''}" data-v-livello="${l}">${{ Nazioni: tr('x.caselle.nazioni'), Regioni: tr('x.caselle.regioni_t'), Province: tr('x.caselle.province_t') }[l] || l}</button>`).join('')}</div>
          <p class="nav-label">${tr('x.caselle.dettaglio')}</p><div class="ec-chips">${[tr('x.caselle.poco'), tr('x.caselle.medio'), tr('x.caselle.molto')].map((t2, i) => `<button class="ec-chip${o.dettaglio === i ? ' su' : ''}" data-v-dett="${i}">${t2}</button>`).join('')}</div>
          <p class="nav-label">${tr('x.caselle.giocatori')}</p><div class="ec-chips">${[2, 3, 4, 5, 6].map((n) => `<button class="ec-chip${o.giocatori === n ? ' su' : ''}" data-v-gioc="${n}">${n}</button>`).join('')}</div>` : ''}
          ${tt ? `<p class="hint"><span class="mono">${tt.regioni.length}</span>${tr('x.caselle.regioni_punto')} <span class="mono">${(tt.regioni.length / o.giocatori).toFixed(1).replace('.0', '')}</span>${tr('x.caselle.per_giocatore')}</p>` : ''}
          ${accorpate.length && risultato.prima > tt.regioni.length ? `<p class="ec-avviso">${tr('x.caselle.accorpato', { n: risultato.prima, w: o.livello === 'Regioni' && o.scelta.livelli ? tr('x.caselle.province_min') : tr('x.caselle.zone_min'), m: tt.regioni.length })}</p>
            <button class="btn ghost small" data-v-lista>${aperta ? tr('d.chiudi') : tr('x.caselle.apri')} ${tr('x.caselle.accorpamenti')}</button>${aperta ? `<ul class="ec-accorpate">${accorpate.map((a2) => `<li><b>${esc(a2.nome)}</b> <span class="hint">${esc(Object.entries(a2.parti.reduce((m, x) => ({ ...m, [x]: (m[x] || 0) + 1 }), {})).map(([x, n]) => (n > 1 ? `${x} ×${n}` : x)).join(', '))}</span></li>`).join('')}</ul>` : ''}` : ''}
          ${risultato?.pocheRegioni ? `<p class="ec-avviso">${tr('x.caselle.poche')}</p>` : ''}
          <p class="hint">${tr('x.caselle.di_fatto')}</p>
        </div><div>${caricando ? `<div class="ec-anteprima vuota">${tr('x.caselle.semplifico')}</div>` : tt ? anteprima(tt) : `<div class="ec-anteprima vuota">${tr('x.caselle.scegli_mappa')}</div>`}
          ${rap ? `<p class="ec-riassunto"><span class="ok">✓ ${tr('x.caselle.n_ok', { n: rap.riassunto.ok })}</span><span class="warn">● ${tr('x.caselle.n_guarda', { n: rap.riassunto.guarda })}</span><span class="err">✕ ${tr('x.caselle.n_sistema', { n: rap.riassunto.sistema })}</span></p>` : ''}</div></div>
        <footer class="row"><span class="spacer"></span><button class="btn ghost" data-no>${tr('lk.annulla')}</button><button class="btn ink" data-v-usa${tt ? '' : ' disabled'}>${tr('x.caselle.usa_mappa')}</button></footer>`;
    };
    const scegli = async (id) => {
      o.scelta = indice.mappe.find((m) => m.id === id);
      o.livello = (o.scelta.livelli || [o.scelta.livello]).at(-1);
      caricando = true; risultato = null; disegnaF();
      mappa = await fetch(`/componenti/mappe/${id}.json`).then((r) => r.json());
      caricando = false; calcola(); disegnaF();
    };
    disegnaF();
    page.append(d);
    d.addEventListener('close', () => d.remove());
    d.addEventListener('input', (e) => { if (e.target.hasAttribute('data-v-cerca')) { o.cerca = e.target.value; const pos2 = e.target.selectionStart; disegnaF(); const f2 = $('[data-v-cerca]', d); f2.focus(); f2.setSelectionRange(pos2, pos2); } });
    d.addEventListener('click', (e) => {
      const el = e.target.closest('button'); if (!el) return;
      const dd = el.dataset;
      if (el.hasAttribute('data-no')) { d.close(); return; }
      if (dd.vMappa) { scegli(dd.vMappa); return; }
      if (dd.vLivello) { o.livello = dd.vLivello; calcola(); disegnaF(); return; }
      if (dd.vDett) { o.dettaglio = Number(dd.vDett); calcola(); disegnaF(); return; }
      if (dd.vGioc) { o.giocatori = Number(dd.vGioc); calcola(); disegnaF(); return; }
      if (el.hasAttribute('data-v-lista')) { aperta = !aperta; disegnaF(); return; }
      if (el.hasAttribute('data-v-usa') && risultato) {
        prima();
        k.territori = risultato.territori; k.w = mappa.w; k.h = mappa.h;
        giocatoriEq = o.giocatori; b.partita = { ...(b.partita || {}), giocatori: o.giocatori };
        selR = null; d.close(); cambiato(); disegnaPannello(); adatta();
        toast(tr('x.caselle.da_mappa', { n: k.territori.regioni.length, x: o.scelta.nome }));
      }
    });
    d.tabIndex = -1; d.showModal(); d.focus();
  };
  // le modifiche dal pannello dei territori
  pan.addEventListener('input', (e) => {
    if (contAtt().modo !== 'territori') return;
    const tt = TT(), el = e.target, r = tt.regioni.find((x) => x.id === selR);
    if (el.dataset.rcampo && r) { if (el.dataset.rcampo === 'partenza') { if (el.value) r.partenza = Number(el.value); else delete r.partenza; } else r[el.dataset.rcampo] = el.value; cambiato(); return; }
    if (el.dataset.rprod && r) { r.produce = { ...(r.produce || {}), [el.dataset.rprod]: el.dataset.rprod === 'n' ? Number(el.value) : el.value }; if (!r.produce.risorsa) delete r.produce; cambiato(); return; }
    if (el.dataset.gnome) { const g = tt.gruppi.find((x) => x.id === el.dataset.gnome); g.nome = el.value; cambiato(); }
  }, true);
  pan.addEventListener('click', (e) => {
    if (contAtt().modo !== 'territori') return;
    const el = e.target.closest('button'); if (!el) return;
    e.stopImmediatePropagation();
    const tt = TT(), d = el.dataset;
    if (d.schedat) { schedaT = d.schedat; evidenzia = null; disegnaPannello(); disegna(); return; }
    if (d.geq) { giocatoriEq = Number(d.geq); disegnaPannello(); return; }
    if (d.rigaEq) { const riga = rapportoEquilibrio(tt, giocatoriEq).righe.find((x) => x.id === d.rigaEq); evidenzia = evidenzia && riga && evidenzia.join() === riga.regioni.join() ? null : riga?.regioni?.length ? riga.regioni : null; centraSu(evidenzia); disegnaPannello(); disegna(); return; }
    if (d.corrBonus) { prima(); tt.gruppi.find((g) => g.id === d.corrBonus).bonus = Number(d.v); cambiato(); disegnaPannello(); return; }
    if (d.gruppoP) { gruppoAtt = gruppoAtt === d.gruppoP ? '' : d.gruppoP; tool = gruppoAtt ? 'gruppo' : 'seleziona'; disegnaPannello(); disegna(); return; }
    if (d.gbonus) { prima(); const g = tt.gruppi.find((x) => x.id === d.gbonus); g.bonus = Math.max(0, Number(g.bonus || 0) + Number(d.d)); cambiato(); disegnaPannello(); return; }
    if (d.gusa) { prima(); tt.gruppi.find((x) => x.id === d.gusa).bonus = infoGruppo(tt, d.gusa).consigliato; cambiato(); disegnaPannello(); return; }
    if (el.hasAttribute('data-gnuovo')) { prima(); tt.gruppi.push({ id: `g${Date.now() % 100000}`, nome: `Gruppo ${tt.gruppi.length + 1}`, bonus: 2 }); cambiato(); disegnaPannello(); return; }
    if (el.hasAttribute('data-tool-mare')) { tool = 'mare'; mareDa = selR; disegna(); toast(tr('x.caselle.clicca_mare')); return; }
    if (el.hasAttribute('data-relimina') && selR) { prima(); tt.regioni = tt.regioni.filter((x) => x.id !== selR); tt.mare = tt.mare.filter(([a, z]) => a !== selR && z !== selR); selR = null; cambiato(); disegnaPannello(); return; }
    if (el.hasAttribute('data-elenco')) { elencoT = !elencoT; disegnaElenco(); disegnaPannello(); disegna(); return; }
    if (el.hasAttribute('data-ricomincia-t') && confirm(tr('x.caselle.ricominciare'))) { prima(); contAtt().territori = territoriVuoti(); selR = null; cambiato(); disegnaPannello(); }
  }, true);
  const centraSu = (ids) => { if (!ids?.length) return; const tt = TT(); const cc = ids.map((id) => tt.regioni.find((r) => r.id === id)).filter(Boolean).map((r) => centroRegione(tt, r)); if (!cc.length) return; const r = svg.getBoundingClientRect(); const mx = cc.reduce((s, p) => s + p[0], 0) / cc.length, my = cc.reduce((s, p) => s + p[1], 0) / cc.length; view.tx = r.width / 2 - mx * view.z; view.ty = r.height / 2 - my * view.z; };
  // l'Elenco: una tabella al posto della tela (ordinabile, modificabile in linea)
  let ordineEl = 'nome';
  const disegnaElenco = () => {
    let box = $('.ec-elenco', page);
    if (!elencoT || contAtt().modo !== 'territori') { box?.remove(); return; }
    if (!box) { box = Object.assign(document.createElement('div'), { className: 'ec-elenco' }); $('.ec-tela-box', page).append(box); }
    const tt = TT(), v = viciniTerritori(tt);
    const nomeDi = (id) => tt.regioni.find((x) => x.id === id)?.nome || id;
    const righe = [...tt.regioni].sort((a, z) => ordineEl === 'vicini' ? v[z.id].size - v[a.id].size : ordineEl === 'gruppo' ? String(a.gruppo).localeCompare(String(z.gruppo)) : ordineEl === 'partenza' ? (z.partenza || 0) - (a.partenza || 0) : String(a.nome).localeCompare(String(z.nome)));
    const th = (k2, t2) => `<th><button type="button" data-ordina="${k2}" aria-sort="${ordineEl === k2 ? 'ascending' : 'none'}">${t2}</button></th>`;
    box.innerHTML = `<div class="table-wrap"><table><thead><tr>${th('nome', tr('x.caselle.regione'))}${th('gruppo', tr('d.gruppo'))}${th('vicini', tr('x.caselle.vicini'))}${th('partenza', tr('x.caselle.partenza'))}<th>${tr('x.caselle.produce')}</th></tr></thead><tbody>${righe.map((r) => `<tr>
      <td><textarea class="ec-in-linea ec-a-capo" rows="1" data-el="${esc(r.id)}" data-k="nome" aria-label="${tr('d.nome')}">${esc(r.nome)}</textarea></td>
      <td><select class="ec-sel" data-el="${esc(r.id)}" data-k="gruppo" aria-label="${tr('d.gruppo')}"><option value="">—</option>${tt.gruppi.map((g) => `<option value="${esc(g.id)}"${r.gruppo === g.id ? ' selected' : ''}>${esc(g.nome)}</option>`).join('')}</select></td>
      <td><span class="mono">${v[r.id].size}</span> <span class="hint">${[...v[r.id]].map(nomeDi).map(esc).join(', ')}</span></td>
      <td><select class="ec-sel" data-el="${esc(r.id)}" data-k="partenza" aria-label="${tr('x.caselle.partenza')}"><option value="">—</option>${[1, 2, 3, 4, 5, 6].map((n) => `<option${Number(r.partenza) === n ? ' selected' : ''}>${n}</option>`).join('')}</select></td>
      <td class="mono">${r.produce?.risorsa ? `+${r.produce.n || 1} ${esc(r.produce.risorsa)}` : '—'}</td></tr>`).join('')}</tbody></table></div>`;
    box.onclick = (e) => { const o2 = e.target.closest('[data-ordina]'); if (o2) { ordineEl = o2.dataset.ordina; disegnaElenco(); } };
    box.onchange = (e) => { const el = e.target; if (!el.dataset.el) return; prima(); const r = tt.regioni.find((x) => x.id === el.dataset.el); if (el.dataset.k === 'partenza') { if (el.value) r.partenza = Number(el.value); else delete r.partenza; } else r[el.dataset.k] = el.value; cambiato(); disegnaElenco(); };
  };

  // ---------- gesti sulla tela ----------
  const guideMagnetiche = (c, altre) => {
    guide = [];
    const soglia = 6 / view.z;
    const xs = [[c.x, 0], [c.x + c.w / 2, c.w / 2], [c.x + c.w, c.w]], ys = [[c.y, 0], [c.y + c.h / 2, c.h / 2], [c.y + c.h, c.h]];
    for (const o of altre) {
      for (const [vx, off] of xs) for (const ox of [o.x, o.x + o.w / 2, o.x + o.w]) if (Math.abs(vx - ox) < soglia) { c.x = ox - off; guide.push([ox, Math.min(c.y, o.y) - 20, ox, Math.max(c.y + c.h, o.y + o.h) + 20]); }
      for (const [vy, off] of ys) for (const oy of [o.y, o.y + o.h / 2, o.y + o.h]) if (Math.abs(vy - oy) < soglia) { c.y = oy - off; guide.push([Math.min(c.x, o.x) - 20, oy, Math.max(c.x + c.w, o.x + o.w) + 20, oy]); }
    }
  };
  // M19.2: dal vassoio alla tela
  page.addEventListener('click', (e) => { if (e.target.closest('[data-vass-apri]')) { vassoioChiuso = !vassoioChiuso; disegna(); } });
  page.addEventListener('wheel', (e) => { const r = e.target.closest?.('.ec-vassoio-riga'); if (r && Math.abs(e.deltaY) > Math.abs(e.deltaX)) { e.preventDefault(); r.scrollLeft += e.deltaY; } }, { passive: false });   // la rotella scorre il vassoio di lato
  page.addEventListener('dragstart', (e) => { const p = e.target.closest?.('[data-vass]'); if (p) { e.dataTransfer.setData('text/x-casella', p.dataset.vass); e.dataTransfer.effectAllowed = 'move'; } });
  svg.addEventListener('dragover', (e) => { if (e.dataTransfer.types.includes('text/x-casella')) { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; } });
  svg.addEventListener('drop', (e) => {
    const c = casella(e.dataTransfer.getData('text/x-casella')); if (!c) return;
    e.preventDefault();
    prima();
    const [x, y] = mondoDa(e);
    c.x = Math.round(x - (c.w || 80) / 2); c.y = Math.round(y - (c.h || 80) / 2);
    delete c.da_posizionare;
    sel = new Set([c.id]);
    cambiato(); disegnaPannello();
  });
  svg.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    svg.setPointerCapture(e.pointerId);
    const [x, y] = mondoDa(e);
    if (spazio || tool === 'mano') { azione = { tipo: 'sposta-vista', sx: e.clientX, sy: e.clientY, tx: view.tx, ty: view.ty }; return; }
    if (contAtt().modo === 'griglia') { giuGriglia(e, x, y); return; }
    if (contAtt().modo === 'territori') { giuTerritori(e, x, y); return; }
    const man = e.target.closest('[data-maniglia]');
    if (man && sel.size === 1) { prima(); const c = casella([...sel][0]); azione = { tipo: 'misura', k: man.dataset.maniglia, c, x0: x, y0: y, o: { ...c } }; return; }
    if (e.target.closest('[data-angolo]')) { prima(); azione = { tipo: 'foglio', x0: x, y0: y, o: { ...contAtt() } }; return; }
    const gC = e.target.closest('[data-c]'), gT = e.target.closest('[data-t]');
    const id = gC?.dataset.c;
    if (['cerchio', 'quadrato', 'triangolo', 'rettangolo'].includes(tool)) { azione = { tipo: 'disegna', x0: x, y0: y, x1: x, y1: y }; return; }
    if (tool === 'collega') {
      if (!id) { collegaDa = null; disegna(); return; }
      if (!collegaDa) { collegaDa = id; azione = { tipo: 'puntatore', x, y }; disegna(); return; }
      if (collegaDa !== id) { prima(); const t = { id: nuovoId('t'), da: collegaDa, a: id, posti: 0, senso: 'doppio' }; b.tratte.push(t); selT = t.id; sel.clear(); collegaDa = null; cambiato(); disegnaPannello(); }
      return;
    }
    if (tool === 'percorso') {
      if (!id) return;
      if (!fila) fila = [id];
      else if (id === fila[0] && fila.length > 2) chiudiFila(true);
      else if (!fila.includes(id)) fila.push(id);
      disegna(); return;
    }
    // Seleziona
    if (gT && !id) { selT = gT.dataset.t; sel.clear(); disegna(); disegnaPannello(); return; }
    selT = null;
    if (id) {
      if (e.shiftKey) { sel.has(id) ? sel.delete(id) : sel.add(id); disegna(); disegnaPannello(); return; }
      if (!sel.has(id)) sel = new Set([id]);
      prima();
      if (e.altKey) duplica(0, 0);   // Alt + trascina = duplica e sposta la copia
      const cc = [...sel].map(casella).filter(Boolean);
      azione = { tipo: 'sposta', x0: x, y0: y, o: cc.map((c) => [c, c.x, c.y]), mosso: false };
      disegna(); disegnaPannello(); return;
    }
    if (!e.shiftKey) sel.clear();
    azione = { tipo: 'riquadro', x0: x, y0: y, x1: x, y1: y, base: new Set(sel) };
    disegna(); disegnaPannello();
  });
  svg.addEventListener('pointermove', (e) => {
    const [x, y] = mondoDa(e);
    if (!azione) { if (collegaDa) { azione = { tipo: 'puntatore', x, y }; disegna(); } else if (contAtt().modo === 'territori' && (nuova || taglio || mareDa)) { puntT = [x, y]; disegna(); } return; }
    const a = azione;
    if (a.tipo === 'pennello') { const ch = cellaIn(x, y); if (ch && !a.fatte.has(ch)) { a.fatte.add(ch); dipingi(ch); } return; }
    if (a.tipo === 'vertice') { const tt = contAtt().territori; tt.vertici[a.id] = [Math.round(x), Math.round(y)]; disegna(); return; }
    if (a.tipo === 'gruppo-t') { const r = regioneIn(x, y); if (r && !a.fatte.has(r.id)) { a.fatte.add(r.id); r.gruppo = gruppoAtt; disegna(); } return; }
    if (a.tipo === 'puntatore') { a.x = x; a.y = y; disegna(); return; }
    if (a.tipo === 'sposta-vista') { view.tx = a.tx + e.clientX - a.sx; view.ty = a.ty + e.clientY - a.sy; disegna(); return; }
    if (a.tipo === 'disegna' || a.tipo === 'riquadro') {
      a.x1 = x; a.y1 = y;
      if (a.tipo === 'disegna' && (e.shiftKey || tool !== 'rettangolo')) { const m = Math.max(Math.abs(x - a.x0), Math.abs(y - a.y0)); a.x1 = a.x0 + Math.sign(x - a.x0 || 1) * m; a.y1 = a.y0 + Math.sign(y - a.y0 || 1) * m; }
      if (a.tipo === 'riquadro') {
        const r = [Math.min(a.x0, x), Math.min(a.y0, y), Math.max(a.x0, x), Math.max(a.y0, y)];
        sel = new Set([...a.base, ...qui().filter((c) => c.x < r[2] && c.x + c.w > r[0] && c.y < r[3] && c.y + c.h > r[1]).map((c) => c.id)]);
      }
      disegna(); return;
    }
    if (a.tipo === 'sposta') {
      a.mosso = true;
      const dx = x - a.x0, dy = y - a.y0;
      for (const [c, ox, oy] of a.o) { c.x = snap(ox + dx); c.y = snap(oy + dy); }
      if (a.o.length === 1) guideMagnetiche(a.o[0][0], qui().filter((c) => c !== a.o[0][0]));
      disegna(); return;
    }
    if (a.tipo === 'misura') {
      const { c, o, k } = a;
      let { x: nx, y: ny, w: nw, h: nh } = o;
      const dx = x - a.x0, dy = y - a.y0;
      if (k.includes('e')) nw = o.w + dx;
      if (k.includes('s')) nh = o.h + dy;
      if (k.includes('w')) { nw = o.w - dx; nx = o.x + dx; }
      if (k.includes('n')) { nh = o.h - dy; ny = o.y + dy; }
      if (c.forma !== 'rettangolo' || e.shiftKey) { const m = Math.max(nw, nh); if (k.includes('w')) nx = o.x + o.w - m; if (k.includes('n')) ny = o.y + o.h - m; nw = nh = m; }   // le forme regolari restano regolari (il motore le disegna così)
      Object.assign(c, { x: snap(nx), y: snap(ny), w: Math.max(32, snap(nw)), h: Math.max(32, snap(nh)) });
      disegna(); return;
    }
    if (a.tipo === 'foglio') { const k = contAtt(); k.w = Math.max(320, snap(a.o.w + x - a.x0)); k.h = Math.max(200, snap(a.o.h + y - a.y0)); disegna(); }
  });
  svg.addEventListener('pointerup', () => {
    const a = azione; azione = null; guide = [];
    if (!a) return;
    if (a.tipo === 'disegna') {
      const w = Math.abs(a.x1 - a.x0), h = Math.abs(a.y1 - a.y0);
      if (w < 8 && h < 8) { const dw = tool === 'rettangolo' ? 160 : 96; crea(tool, snap(a.x0 - dw / 2), snap(a.y0 - 48), dw, 96); }
      else crea(tool, snap(Math.min(a.x0, a.x1)), snap(Math.min(a.y0, a.y1)), Math.max(32, snap(w)), Math.max(32, snap(h)));
      tool = 'seleziona';
      disegna(); return;
    }
    if (a.tipo === 'pennello' || a.tipo === 'vertice' || a.tipo === 'gruppo-t') { cambiato(); disegnaPannello(); return; }
    if (a.tipo === 'sposta') { if (a.mosso) cambiato(); else storia.pop(); disegnaPannello(); return; }
    if (['misura', 'foglio'].includes(a.tipo)) { cambiato(); disegnaPannello(); return; }
    if (a.tipo === 'puntatore') return;
    disegna(); disegnaPannello();
  });
  svg.addEventListener('dblclick', (e) => { if (contAtt().modo === 'territori') { if (nuova) chiudiNuova(); return; } if (e.target.closest('[data-c]')) $('[data-campo="nome"]', pan)?.focus(); });
  svg.addEventListener('focusin', (e) => { const id = e.target.closest?.('[data-c]')?.dataset.c; if (id && !sel.has(id)) { sel = new Set([id]); selT = null; disegna(); disegnaPannello(); } });

  // ---------- tastiera ----------
  const scrivendo = () => /^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName || '');
  const tasti = (e) => {
    if (!page.isConnected) return;
    const ctrl = e.ctrlKey || e.metaKey;
    if (ctrl && e.key.toLowerCase() === 'z' && !scrivendo()) { e.preventDefault(); e.shiftKey ? rifai() : annulla(); return; }
    if (scrivendo()) return;
    if (e.key === ' ') { spazio = true; svg.dataset.tool = 'mano'; e.preventDefault(); return; }
    if (ctrl && e.key.toLowerCase() === 'd') { e.preventDefault(); const p = ultimoDup || [GRIGLIA, GRIGLIA]; duplica(...p); ultimoDup = p; return; }
    if (ctrl && e.key.toLowerCase() === 'c') { appunti = [...sel].map(casella).filter(Boolean).map((c) => JSON.parse(JSON.stringify(c))); return; }
    if (ctrl && e.key.toLowerCase() === 'v' && appunti?.length) { prima(); const nuove = appunti.map((c) => ({ ...c, id: nuovoId('c'), contenitore: cont, x: c.x + GRIGLIA, y: c.y + GRIGLIA })); b.caselle.push(...nuove); sel = new Set(nuove.map((c) => c.id)); cambiato(); disegnaPannello(); return; }
    if (ctrl) return;
    if ((e.key === 'Delete' || e.key === 'Backspace') && contAtt().modo === 'griglia') { e.preventDefault(); if (selC.size) { prima(); for (const ch of selC) delete contAtt().celle[ch]; cambiato(); disegnaPannello(); } return; }
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); elimina(); return; }
    if (e.key === 'Escape') { if (fila) { fila.pop(); if (!fila.length) fila = null; } collegaDa = null; azione = null; disegna(); return; }
    if (e.key === 'Enter') { if (fila) { chiudiFila(); return; } if (sel.size === 1) $('[data-campo="nome"]', pan)?.focus(); return; }
    const frecce = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (frecce && sel.size) { e.preventDefault(); prima(); const p = e.shiftKey ? GRIGLIA : 1; for (const c of [...sel].map(casella)) { c.x += frecce[0] * p; c.y += frecce[1] * p; } cambiato(); disegnaPannello(); return; }
    if (contAtt().modo === 'territori') {
      if (e.key === 'Escape') { nuova = null; taglio = null; mareDa = null; disegna(); return; }
      if (e.key === 'Enter' && nuova) { chiudiNuova(); return; }
      if ((e.key === 'Delete' || e.key === 'Backspace') && mareSel) { e.preventDefault(); prima(); const tt = contAtt().territori; tt.mare = tt.mare.filter((m) => m.join('|') !== mareSel); mareSel = null; cambiato(); return; }
      const tk = { v: 'seleziona', d: 'disegna', k: 'dividi', m: 'unisci', s: 'mare', g: 'gruppo', f: 'partenza', h: 'mano' }[e.key.toLowerCase()];
      if (tk) { tool = tk; nuova = null; taglio = null; mareDa = null; disegna(); }
      return;
    }
    const t = (contAtt().modo === 'griglia' ? { v: 'seleziona', b: 'pennello', e: 'gomma', n: 'numero', u: 'bonus', l: 'lato', h: 'mano' } : { v: 'seleziona', c: 'cerchio', q: 'quadrato', t: 'triangolo', r: 'rettangolo', l: 'collega', p: 'percorso', h: 'mano' })[e.key.toLowerCase()];
    if (t) { tool = t; collegaDa = null; if (t !== 'percorso' && fila) chiudiFila(); disegna(); }
  };
  const suTasti = (e) => { if (e.key === ' ') { spazio = false; disegna(); } };
  window.addEventListener('keydown', tasti);
  window.addEventListener('keyup', suTasti);

  // ---------- pannello: modifiche ----------
  pan.addEventListener('input', (e) => {
    const c = sel.size === 1 ? casella([...sel][0]) : null;
    const el = e.target;
    if (el.dataset.campo && c) {
      const k = el.dataset.campo;
      if (['x', 'y', 'w', 'h'].includes(k)) c[k] = Number(el.value) || 0;
      else if (k === 'una_volta') c.una_volta = el.checked;
      else if (k !== 'contenitore') c[k] = el.value;
      cambiato(); return;
    }
    if (el.dataset.ef !== undefined && c) {
      const ef = c.effetti[Number(el.dataset.ef)];
      if (el.value === '__nuova__') { const r = prompt(tr('x.caselle.nome_risorsa')); if (r) { if (!b.risorse.includes(r)) b.risorse.push(r); ef[el.dataset.k] = r; } disegnaPannello(); cambiato(); return; }
      ef[el.dataset.k] = el.dataset.k === 'indietro' ? Boolean(el.value) : el.type === 'number' ? (el.value === '' ? '' : Number(el.value)) : el.value;
      cambiato(); return;
    }
    if (el.dataset.perc) { const p = percorsoDi(b, c?.id); if (!p) return; p[el.dataset.perc] = el.type === 'checkbox' ? el.checked : el.value; cambiato(); return; }
    const t = b.tratte.find((x) => x.id === selT);
    if (el.dataset.tcampo && t) { t[el.dataset.tcampo] = el.value; cambiato(); return; }
    if (el.dataset.tcosto && t) { t.costo = { tipo: 'paga', ...(t.costo || {}), [el.dataset.tcosto]: el.dataset.tcosto === 'n' ? Number(el.value) : el.value }; cambiato(); return; }
    if (el.dataset.kcampo) { const k = contAtt(); k[el.dataset.kcampo] = el.dataset.kcampo === 'nome' ? el.value : Math.max(200, Number(el.value) || 0); if (el.dataset.kcampo === 'nome') $(`[data-cont="${esc(k.id)}"]`, page).textContent = el.value; cambiato(); return; }
    if (el.dataset.pcampo) { b.partita = { ...(b.partita || {}), [el.dataset.pcampo]: Math.max(1, Number(el.value) || 1) }; cambiato(); }
  });
  pan.addEventListener('change', (e) => {
    const c = sel.size === 1 ? casella([...sel][0]) : null;
    if (e.target.dataset.campo === 'chi' && c) { prima(); c.chi = e.target.value; cambiato(); }
    if (e.target.dataset.campo === 'contenitore' && c) { prima(); c.contenitore = e.target.value; cont = c.contenitore; cambiato(); disegnaPannello(); }
  });
  pan.addEventListener('focusin', (e) => { if (e.target.matches('input, select')) prima(); }, true);   // ogni campo è un passo di Annulla
  pan.addEventListener('click', (e) => {
    const c = sel.size === 1 ? casella([...sel][0]) : null;
    const el = e.target.closest('button');
    if (!el) return;
    const d = el.dataset;
    if (d.efTipo !== undefined && c) { prima(); c.effetti[Number(d.efTipo)] = { tipo: d.v, n: d.v === 'punti' ? 1 : 1 }; cambiato(); disegnaPannello(); return; }
    if (d.efVia !== undefined && c) { prima(); c.effetti.splice(Number(d.efVia), 1); cambiato(); disegnaPannello(); return; }
    if (el.hasAttribute('data-ef-nuovo') && c) { prima(); c.effetti = [...(c.effetti || []), { tipo: 'prendi', n: 1, risorsa: b.risorse[0] || '' }]; cambiato(); disegnaPannello(); return; }
    if (d.posti && c) { prima(); delete c.illimitato; c.posti = Math.min(6, Math.max(0, Number(c.posti ?? 1) + Number(d.posti))); cambiato(); disegnaPannello(); return; }
    if (el.hasAttribute('data-duplica')) { duplica(); return; }
    if (el.hasAttribute('data-elimina')) { elimina(); return; }
    if (d.allinea) { allinea(d.allinea); return; }
    if (d.fila) { mettiInFila(d.fila); return; }
    const p = c && percorsoDi(b, c.id);
    if ((d.su || d.giu) && p) { prima(); const i = Number(d.su ?? d.giu), j = d.su !== undefined ? i - 1 : i + 1; [p.caselle[i], p.caselle[j]] = [p.caselle[j], p.caselle[i]]; cambiato(); disegnaPannello(); return; }
    if (el.hasAttribute('data-perc-via') && p) { prima(); b.percorsi = b.percorsi.filter((x) => x !== p); for (const q of b.caselle) if (p.caselle.includes(q.id)) q.effetti = (q.effetti || []).filter((ef) => !SOLO_PERCORSO.includes(ef.tipo)); cambiato(); disegnaPannello(); return; }
    const t = b.tratte.find((x) => x.id === selT);
    if (d.tposti && t) { prima(); t.posti = Math.min(8, Math.max(0, Number(t.posti || 0) + Number(d.tposti))); cambiato(); disegnaPannello(); return; }
    if (d.senso && t) { prima(); t.senso = d.senso; cambiato(); disegnaPannello(); return; }
    if (el.hasAttribute('data-tvia')) { elimina(); return; }
    if (el.hasAttribute('data-agg-ris')) { const v = $('[data-nuova-ris]', pan).value.trim().toLowerCase(); if (v && !b.risorse.includes(v)) { prima(); b.risorse.push(v); cambiato(); disegnaPannello(); } }
  });

  // ---------- barra, schede, vuoto, banner ----------
  page.addEventListener('click', (e) => {
    const t = e.target.closest('[data-tool]'); if (t) { tool = t.dataset.tool; collegaDa = null; if (tool !== 'percorso' && fila) chiudiFila(); disegna(); return; }
    const k = e.target.closest('[data-cont]'); if (k) { cont = k.dataset.cont; sel.clear(); selC.clear(); selT = null; tool = 'seleziona'; disegnaPannello(); adatta(); return; }
    const pt = e.target.closest('[data-partenza-t]'); if (pt) { partenzaTerritori(pt.dataset.partenzaT); return; }
    const sm = e.target.closest('[data-scegli-modo]'); if (sm) { prima(); contAtt().modo = sm.dataset.scegliModo; if (sm.dataset.scegliModo === 'territori') contAtt().territori = contAtt().territori || territoriVuoti(); if (sm.dataset.scegliModo === 'griglia') preparaGriglia(contAtt(), 'isola'); tool = 'seleziona'; cambiato(); disegnaPannello(); adatta(); return; }
    const pa = e.target.closest('[data-partenza]'); if (pa) { partenza(pa.dataset.partenza); return; }
    if (e.target.closest('[data-undo]')) annulla();
    if (e.target.closest('[data-redo]')) rifai();
    if (e.target.closest('[data-applica]')) finestraApplica();
    // Salva in I miei asset (richiesta 23): prima si salva la bozza, poi la finestra con nome, descrizione e tag
    if (e.target.closest('[data-salva-lib]')) { sporca = true; salva().then(() => window.salvaInAsset(g.slug, 'mappa', { nome: g.nome ? `Mappa di ${g.nome}` : 'La mia mappa', contenitore: cont })).catch((err) => toast(err.message, true)); }
    if (e.target.closest('[data-vesti-tema]')) D.vestiTema(g.slug, async () => { dati.vestito = (await api(`/api/caselle?${qp}`)).vestito; disegna(); });
  });

  // ---------- Applica ----------
  const finestraApplica = () => {
    const k = controllaBozza(b);
    const d = document.createElement('dialog');
    d.className = 'ec-applica';
    const plur = (n, s, p) => `<span class="mono">${n}</span> ${n === 1 ? s : p}`;
    d.innerHTML = `<h2>${tr('x.caselle.applica_caselle')}</h2>
      <p>${[k.conti.caselle && plur(k.conti.caselle, tr('x.caselle.casella'), tr('x.caselle.caselle_min')), k.conti.celle && plur(k.conti.celle, tr('x.caselle.cella'), tr('x.caselle.celle')), k.conti.regioni && plur(k.conti.regioni, tr('x.caselle.regione_min'), tr('x.caselle.regioni_min')), k.conti.terreni && plur(k.conti.terreni, tr('x.caselle.terreno_min'), tr('x.caselle.terreni_min')), k.conti.numeri && plur(k.conti.numeri, tr('x.caselle.numero_min'), tr('x.caselle.numeri_min')), plur(k.conti.tratte, tr('x.caselle.tratta'), tr('x.caselle.tratte')), plur(k.conti.percorsi, tr('x.caselle.percorso_min'), tr('x.caselle.percorsi_min')), plur(k.conti.contenitori, tr('x.caselle.contenitore'), tr('x.caselle.contenitori'))].filter(Boolean).join(' · ')}</p>
      <ul class="ec-esiti">${k.errori.map((x) => `<li class="err"><button type="button" data-vai="${esc(x.id || '')}">✕ ${esc(x.testo)}</button></li>`).join('')}
        ${k.avvisi.map((x) => `<li class="warn"><button type="button" data-vai="${esc(x.id || '')}"${x.cella ? ` data-vai-cella="${esc(x.cella.join('|'))}"` : ''}>⚠ ${esc(x.testo)}</button></li>`).join('')}
        ${(k.equilibrio || []).map((x) => `<li class="err"><button type="button" data-vai="">✕ ${esc(x.testo)}</button></li>`).join('')}
        ${k.risorse.length ? `<li class="ok">✓ ${tr('x.caselle.risorse_l', { x: esc(k.risorse.join(', ')) })}</li>` : ''}</ul>
      <p class="hint">${tr('x.caselle.scrive')}</p>
      <footer class="row"><span class="spacer"></span><button class="btn ghost" data-no>${tr('lk.annulla')}</button><button class="btn ink" data-si${k.errori.length || !(k.conti.caselle || k.conti.celle || k.conti.regioni) ? ' disabled' : ''}>${(k.equilibrio || []).length ? tr('x.caselle.applica_stesso') : tr('d.applica')}</button></footer>`;
    page.append(d);
    d.addEventListener('close', () => d.remove());
    d.addEventListener('click', async (e) => {
      const vaiC = e.target.closest('[data-vai-cella]');
      if (vaiC) { const [kc, ch] = vaiC.dataset.vaiCella.split('|'); cont = kc; selC = new Set([ch]); d.close(); disegnaPannello(); disegna(); return; }
      const vai = e.target.closest('[data-vai]');
      if (vai) { const c = casella(vai.dataset.vai); if (c) { cont = c.contenitore || 'tabellone'; sel = new Set([c.id]); selT = null; d.close(); disegnaPannello(); const r = svg.getBoundingClientRect(); view.tx = r.width / 2 - (c.x + c.w / 2) * view.z; view.ty = r.height / 2 - (c.y + c.h / 2) * view.z; disegna(); } return; }
      if (e.target.closest('[data-no]')) { d.close(); return; }
      if (e.target.closest('[data-si]')) {
        try {
          sporca = true; await salva();
          const r = await api(`/api/caselle/applica?g=${enc(g.slug)}`, { method: 'POST' });
          b.applicata = r.applicata; b.modificata = r.applicata;
          banner = true; d.close(); disegna();
          if (r.regole_proprie) toast(tr('x.caselle.regole_proprie'), true);
          else toast(tr('x.caselle.applicate'));
        } catch (err) { toast(err.message, true); }
      }
    });
    d.tabIndex = -1;
    d.showModal();
    d.focus();   // niente anello sulla prima voce a riposo: il focus va alla finestra
  };

  disegnaPannello();
  requestAnimationFrame(adatta);
}
