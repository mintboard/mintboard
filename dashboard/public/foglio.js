/* M57.3: la tavola Dati della schermata Carte, come «Data» di ShuffleKit (contesto/richieste-design.md, richiesta 30 §2).
 * Le carte sono righe, i campi colonne tipizzate; il pannello destro mostra la carta della riga attiva coi valori veri.
 * Non sa niente di progetti e salvataggi: li fa carte.js attraverso X (vedi viewEditorCarte, «ctxFoglio»). */
import { esc } from './lib.js';
import { t as tr } from './lingua.js';

const IC = (p, s = 16) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
export const IC_CATENA = '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>';
/** I tipi di colonna (11): nome, icona, e come il tipo di un campo di oggi diventa colonna. */
export const TIPI = {
  testo: { nome: tr('d.testo'), ic: '<path d="M4 7V5h16v2M9 19h6M12 5v14"/>' },
  numero: { nome: tr('d.numero'), ic: '<path d="M5 9h14M5 15h14M10 4 8 20M16 4l-2 16"/>' },
  immagine: { nome: tr('d.immagine'), ic: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5L5 20"/>' },
  icona: { nome: tr('d.icona'), ic: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/>' },
  icone: { nome: tr('d.lista_di_icone'), ic: '<circle cx="6" cy="12" r="3"/><circle cx="18" cy="12" r="3"/><path d="M11 12h2"/>' },
  elenco: { nome: tr('d.scelta'), ic: '<circle cx="12" cy="12" r="9"/><path d="m8 11 4 4 4-4"/>' },
  sino: { nome: tr('fg.sino'), ic: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="m8 12 3 3 5-6"/>' },
  colore: { nome: tr('d.colore'), ic: '<path d="M12 3a9 9 0 1 0 0 18c1 0 1.5-.7 1.5-1.5 0-1-.8-1.4-.8-2.3 0-.8.7-1.5 1.5-1.5H17a4 4 0 0 0 4-4c0-4.7-4-8.7-9-8.7z"/><circle cx="8" cy="10" r="1"/><circle cx="12" cy="7" r="1"/><circle cx="16" cy="10" r="1"/>' },
  json: { nome: tr('d.dati_del_gioco'), ic: '<path d="M8 4H6a2 2 0 0 0-2 2v4l-2 2 2 2v4a2 2 0 0 0 2 2h2M16 4h2a2 2 0 0 1 2 2v4l2 2-2 2v4a2 2 0 0 1-2 2h-2"/>' },
};
export const tipoColonna = (t) => ({ costo: 'icone', stat: 'numero', 'si/no': 'sino', lista: 'json', oggetto: 'json' }[t] || t);
const COLORI_SCELTA = ['#DCE4F7', '#F6DDD6', '#DDEFE3', '#F5EBCB', '#EADFF5', '#D8EEF0', '#F2DCE8', '#E4E4E4'];
const ALTEZZE = { compatta: 32, normale: 44, alta: 72 };
const RX_SI = /^(sì|si|s|true|vero|yes|y|1|x|✓)$/i;

/** Il testo di una cella, per copia, filtro, ordinamento e CSV. */
export function testoCella(c, v, lib = {}) {
  if (v === undefined || v === null) return '';
  if (c.tipo === 'icone' || c.tipo === 'costo') return (Array.isArray(v) ? v : []).map((x) => `${x.n || 1} ${lib.costi?.[x.simbolo]?.nome || x.simbolo}`).join(' + ');
  if (c.tipo === 'icona') return lib.costi?.[v]?.nome || String(v);
  if (c.tipo === 'sino') return v ? 'Sì' : 'No';
  if (c.tipo === 'elenco') return Array.isArray(v) ? v.join(', ') : String(v);
  if (c.tipo === 'json') return typeof v === 'string' ? v : JSON.stringify(v);
  return String(v);
}
/** Dal testo incollato (Excel, Google Sheets, CSV) al valore della colonna; nuove opzioni di Scelta finiscono in c.valori. */
export function valoreDaTesto(c, t, lib = {}) {
  t = String(t ?? '').trim();
  if (c.tipo === 'numero') return t === '' ? '' : Number.isFinite(Number(t.replace(',', '.'))) ? Number(t.replace(',', '.')) : '';
  if (c.tipo === 'sino') return RX_SI.test(t);
  if (c.tipo === 'colore') return /^#?[0-9a-f]{6}$/i.test(t) ? `#${t.replace('#', '').toUpperCase()}` : '';
  if (c.tipo === 'elenco') {
    const v = c.multipla ? t.split(/\s*[,;]\s*/).filter(Boolean) : t;
    for (const x of [].concat(v)) if (x && !(c.valori ||= []).includes(x)) c.valori.push(x);
    return v;
  }
  const trova = (q) => Object.keys(lib.costi || {}).find((k) => k.toLowerCase() === q || String(lib.costi[k].nome).toLowerCase() === q);
  // anche al plurale: topi → topo, pesci → pesce, bacche → bacca, pietre → pietra
  const simbolo = (n) => { const q = n.trim().toLowerCase(); return trova(q) || [q.replace(/i$/, 'o'), q.replace(/i$/, 'e'), q.replace(/he$/, 'a'), q.replace(/e$/, 'a')].map(trova).find(Boolean) || null; };
  if (c.tipo === 'icona') return t ? simbolo(t) || '' : '';
  if (c.tipo === 'icone') {
    // «2 legno + 1 pietra», «legno, legno, pietra», «legno x2»
    const out = [];
    for (const p of t.split(/\s*[+,;]\s*/).filter(Boolean)) {
      let n = 1, nome = p, m = p.match(/^(\d+)\s*[x×]?\s*(.+)$/i);
      if (m) [n, nome] = [Number(m[1]), m[2]];
      else if ((m = p.match(/^(.+?)\s*[x×]\s*(\d+)$/i))) [n, nome] = [Number(m[2]), m[1]];
      const s = simbolo(nome);
      if (!s) continue;
      const g = out.find((x) => x.simbolo === s);
      if (g) g.n += n; else out.push({ simbolo: s, n });
    }
    return out;
  }
  if (c.tipo === 'json') { try { return JSON.parse(t); } catch { return t; } }
  if (c.tipo === 'immagine') return /^(https?:\/\/|data:image\/|\/)/i.test(t) ? t : '';   // un testo qualunque non è un'immagine
  return t;
}

/** Scrive il valore della colonna c nei dati d di una carta (statistiche {on, v}, copie 1–99, campi del gioco in d.gioco). */
export function scriviDati(d, c, v) {
  if (c.fonte === 'gioco') (d.gioco ||= {})[c.k] = v;
  else if (c.stat) d[c.k] = v === '' || v === null || v === undefined ? { on: false, v: d[c.k]?.v ?? 0 } : { on: true, v: Number(v) || 0 };
  else if (c.k === 'copie') d.copie = Math.max(1, Math.min(99, Math.round(Number(v)) || 1));
  else d[c.k] = v;
}

const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '');
// i nomi che Notion, ShuffleKit e i fogli inglesi danno ai campi di base
const ALIAS = { name: 'nome', title: 'nome', titolo: 'nome', carta: 'nome', card: 'nome', description: 'testo', descrizione: 'testo', effetto: 'testo', effect: 'testo', text: 'testo', quantity: 'copie', qty: 'copie', count: 'copie', quantita: 'copie', type: 'tipo', cost: 'costo', image: 'immagine', arte: 'immagine', art: 'immagine' };
/** Importa: per ogni colonna del file, la colonna della tavola che le somiglia (nome o alias), altrimenti una proprietà nuova del tipo che i valori suggeriscono. */
export function indovinaMappa(intest, righe, colonne, lib = {}) {
  return intest.map((h, i) => {
    const n = norm(h), c = colonne.find((x) => !x.ro && (norm(x.nome) === n || norm(x.k) === n)) || colonne.find((x) => !x.ro && x.k === ALIAS[n]);
    if (c) return { col: c.id };
    if (/^(createdtime|lasteditedtime|createdby|lasteditedby|creato|ultimamodifica)$/.test(n)) return { col: '' };   // i campi di servizio di Notion
    const vals = righe.map((r) => String(r[i] ?? '').trim()).filter(Boolean);
    if (!vals.length) return { col: '' };
    const tutti = (f) => vals.every(f);
    const tipo = tutti((t) => Number.isFinite(Number(t.replace(',', '.')))) ? 'numero'
      : tutti((t) => /^(sì|si|no|true|false|vero|falso|yes|x|✓)$/i.test(t)) ? 'sino'
        // icone: quattro valori su cinque si leggono («2 PN / 1 PE» resta da sistemare a mano) e hanno quantità o «+»;
        // una Scelta di colori («Rosso», «Blu») ha nomi di icone ma resta una Scelta
        : vals.filter((t) => valoreDaTesto({ tipo: 'icone' }, t, lib).length > 0).length >= vals.length * 0.8 && vals.filter((t) => /\d|\+/.test(t)).length >= vals.length / 2 ? 'icone'
          : tutti((t) => /^(https?:\/\/|data:image\/)/i.test(t)) ? 'immagine'
            : tutti((t) => /^#?[0-9a-f]{6}$/i.test(t)) ? 'colore'
              : vals.length >= 4 && new Set(vals).size <= Math.min(8, vals.length / 2) && tutti((t) => t.length <= 30) ? 'elenco' : 'testo';
    return { col: `+${tipo}` };
  });
}

/* --- popover (uno alla volta, chiuso da Esc o da un clic fuori), anche per la barra in alto di carte.js --- */
let popAperto = null;
export const chiudiPopover = () => { popAperto?.remove(); popAperto = null; };
export function popover(ancoraEl, html, w = 320, classe = '') {
  chiudiPopover();
  const p = popAperto = Object.assign(document.createElement('div'), { className: `fg-pop ${classe}` });
  p.setAttribute('role', 'dialog');
  p.style.width = `${w}px`;
  p.innerHTML = html;
  p.ancora = ancoraEl;
  document.body.append(p);
  const r = ancoraEl.getBoundingClientRect(), ph = p.offsetHeight;
  p.style.left = `${Math.max(8, Math.min(innerWidth - w - 8, r.left))}px`;
  p.style.top = `${r.bottom + 4 + ph > innerHeight - 8 ? Math.max(8, r.top - ph - 4) : r.bottom + 4}px`;
  return p;
}
if (typeof document !== 'undefined') {
  // il clic sull'ancora che l'ha aperto lo chiude (e il click che segue non lo riapre)
  document.addEventListener('pointerdown', (ev) => { if (popAperto && !popAperto.contains(ev.target)) { const a = popAperto.ancora?.contains(ev.target); chiudiPopover(); if (a) ev.target.closest('button')?.addEventListener('click', (e) => e.stopImmediatePropagation(), { once: true, capture: true }); } }, true);
  document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && popAperto) { const a = popAperto.ancora; chiudiPopover(); if (a?.isConnected) a.focus(); } });
}

export function foglio(box, X) {
  const { lib } = X;
  const CHIAVE = `reiner.carte.vista.${X.g}`;
  const V = { modo: 'tabella', ordine: [], larghezze: {}, bloccate: [], altezza: 'normale', totali: false, ordina: null, filtro: null, pannello: { dettagli: true, codesigner: true, note: true, strumenti: true, cerca: false }, dx: 0, scheda: 'dettagli', campi: false, ...JSON.parse(localStorage.getItem(CHIAVE) || '{}') };
  if (!JSON.parse(localStorage.getItem(CHIAVE) || '{}').modo && X.ids().length > 1) V.modo = 'galleria';   // M62.6: con più carte Dati parte dalla Galleria
  const salvaVista = () => localStorage.setItem(CHIAVE, JSON.stringify(V));
  let att = { r: 0, c: 0 }, ancora = null, edit = null, scelte = new Set(), ultimaScelta = null, pop = null, cerca = '', retro = false;

  /* --- colonne --- */
  const colonne = () => {
    const tutte = [...X.tuttiCampi().map((c) => ({ ...c, id: c.k, fonte: X.mazzo.campi.includes(c) ? 'mazzo' : 'base', stat: c.tipo === 'stat', tipo: tipoColonna(c.tipo), campo: c })),
      { id: 'copie', k: 'copie', nome: tr('d.copie'), tipo: 'numero', fonte: 'base' },
      ...(X.collezioneQui?.()?.oggetto ? [] : X.schema).map((s) => ({ id: `gioco.${s.k}`, k: s.k, nome: s.k, tipo: s.scelte ? 'elenco' : tipoColonna(s.tipo), valori: s.scelte, fonte: 'gioco' }))];
    if (V.nascoste === undefined) {
      // di partenza: i campi che il design mostra o che qualche carta ha, più Nome e Copie
      const usati = X.usati(), ids = X.ids();
      V.nascoste = tutte.filter((c) => c.fonte === 'base' && !['nome', 'copie'].includes(c.k) && !usati.has(c.k) && !ids.some((id) => !vuota(c, leggi(id, c)))).map((c) => c.id);
    }
    const ord = [...V.ordine.filter((id) => tutte.some((c) => c.id === id)), ...tutte.map((c) => c.id).filter((id) => !V.ordine.includes(id))];
    V.ordine = ord;
    const per = ord.map((id) => tutte.find((c) => c.id === id));
    return [...per.filter((c) => V.bloccate.includes(c.id)), ...per.filter((c) => !V.bloccate.includes(c.id))];
  };
  const visibili = () => colonne().filter((c) => !V.nascoste.includes(c.id));
  const vuota = (c, v) => v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length) || (c.tipo === 'sino' && !v);
  const leggi = (id, c) => { const d = X.dati(id), v = c.fonte === 'gioco' ? d.gioco?.[c.k] : d[c.k]; return c.stat ? (v?.on ? v.v : '') : v; };
  /** M62.6: più carte scelte in Galleria (Maiusc o Ctrl + clic): «3 carte» e i campi che tutte mostrano; scrivendo cambia su tutte. */
  const multi = () => {
    const m = box.querySelector('[data-fg-multi]'); if (!m) return;
    const ids = (X.scelte?.() || []).filter((id) => righe().includes(id));
    if (ids.length < 2) { m.hidden = true; m.innerHTML = ''; return; }
    const usati = ids.map((id) => X.campiDi?.(id) || new Set());
    const cols = visibili().filter((c) => !c.ro && ['testo', 'numero'].includes(c.tipo) && usati.every((u) => u.has(c.k)));
    const val = (c) => { const v = ids.map((id) => testoCella(c, leggi(id, c), lib)); return v.every((x) => x === v[0]) ? v[0] : null; };
    m.hidden = false;
    m.innerHTML = `<b>${tr('x.foglio.n_carte', { n: ids.length })}</b>${cols.length ? cols.map((c) => { const v = val(c); return `<label class="fg-multi-campo"><span>${esc(c.nome)}</span><input data-multi="${esc(c.id)}" value="${esc(v ?? '')}" placeholder="${v === null ? tr('d.valori_diversi') : ''}"${c.tipo === 'numero' ? ' inputmode="numeric"' : ''}></label>`; }).join('') : `<span class="hint">${tr('d.nessun_campo_in_comune')}</span>`}`;
    m.querySelectorAll('[data-multi]').forEach((i) => i.addEventListener('change', () => { const c = visibili().find((x) => x.id === i.dataset.multi); for (const id of ids) scrivi(id, c, valoreDaTesto(c, i.value, lib)); destra(); }));
  };
  const scrivi = (id, c, v) => {
    if (c.ro) return;
    scriviDati(X.modifica(id), c, v);
    X.cambiata(id);
  };

  /** M58.3: le righe si spostano a mano solo nell'ordine del mazzo (niente ordinamento, filtro, ricerca o «solo le cambiate»). */
  const manuale = () => !V.ordina && !cerca.trim() && !V.filtro?.q && !X.solo?.();
  /* --- righe: ordine del mazzo, poi Cerca, Filtra e Ordina --- */
  const righe = () => {
    let ids = X.ids();
    const solo = X.solo?.();   // M58.5: «Mostra le carte» dell'AI editor, solo le carte cambiate
    if (solo) ids = ids.filter((id) => solo.ids.has(id));
    const q = cerca.trim().toLowerCase();
    if (q) ids = ids.filter((id) => visibili().some((c) => testoCella(c, leggi(id, c), lib).toLowerCase().includes(q)));
    const f = V.filtro && colonne().find((c) => c.id === V.filtro.id);
    if (f && V.filtro.q) ids = ids.filter((id) => testoCella(f, leggi(id, f), lib).toLowerCase().includes(V.filtro.q.toLowerCase()));
    const o = V.ordina && colonne().find((c) => c.id === V.ordina.id);
    if (o) {
      const k = (id) => { const v = leggi(id, o); return o.tipo === 'numero' ? (v === '' || v === undefined ? -Infinity : Number(v)) : testoCella(o, v, lib).toLowerCase(); };
      ids = [...ids].sort((a, b) => { const x = k(a), y = k(b); return (x < y ? -1 : x > y ? 1 : 0) * (V.ordina.dir === 'desc' ? -1 : 1); });
    }
    return ids;
  };

  /* --- celle --- */
  const icona = (s, px, v = (lib.tema && lib.costi?.[`${s}--${lib.tema}`]) || lib.costi?.[s]) => (v ? `<img src="/componenti/costi/${esc(v.file)}" alt="${esc(v.nome)}" title="${esc(v.nome)}" width="${px}" height="${px}">` : `<span class="fg-ic-x" title="${esc(s)}">?</span>`);
  const pillola = (c, v) => `<span class="fg-pill" style="background:${esc(c.colori?.[v] || COLORI_SCELTA[Math.max(0, (c.valori || []).indexOf(v)) % COLORI_SCELTA.length])}">${esc(v)}</span>`;
  const cellaHTML = (c, v) => {
    if (vuota(c, v) && c.tipo !== 'sino') return c.tipo === 'immagine' ? `<span class="fg-carica" title="${tr('d.carica_un_immagine')}">${IC(TIPI.immagine.ic, 14)}</span>` : '';
    switch (c.tipo) {
      case 'numero': return `<span class="mono">${esc(v)}</span>`;
      case 'immagine': return `<img class="fg-mini" src="${esc(v)}" alt="" loading="lazy">`;
      case 'icona': return `${icona(v, 24)}<span class="fg-ic-nome">${esc(lib.costi?.[v]?.nome || v)}</span>`;
      case 'icone': return (Array.isArray(v) ? v : []).map((x) => `<span class="fg-ic">${icona(x.simbolo, 20)}${(x.n || 1) > 1 ? `<span class="mono">×${x.n}</span>` : ''}</span>`).join('');
      case 'elenco': return [].concat(v).filter(Boolean).map((x) => pillola(c, x)).join('');
      case 'sino': return `<input type="checkbox" tabindex="-1" aria-label="${esc(c.nome)}"${v ? ' checked' : ''}>`;
      case 'colore': return `<span class="fg-campione" style="background:${esc(v)}"></span><span class="mono">${esc(v)}</span>`;
      default: return `<span class="fg-testo">${esc(testoCella(c, v, lib))}</span>`;
    }
  };

  /* --- disegno --- */
  const larg = (c) => V.larghezze[c.id] || (c.k === 'nome' ? 220 : 200);
  const paint = () => {
    const cols = visibili(), ids = righe(), h = ALTEZZE[V.altezza] || 44, dx = V.pannello.dettagli || V.pannello.codesigner || V.pannello.note;
    att.r = Math.max(0, Math.min(att.r, ids.length - 1)); att.c = Math.max(0, Math.min(att.c, cols.length - 1));
    const usati = X.usati();
    let sinistra = 48;
    const fisso = (c) => { if (!V.bloccate.includes(c.id)) return ''; const s = ` style="left:${sinistra}px"`; sinistra += larg(c); return s; };
    const testa = cols.map((c, i) => `<div class="fg-th${V.bloccate.includes(c.id) ? ' fisso' : ''}${i === att.c && c.fonte !== 'gioco' && sullaCarta(c) ? ' acceso' : ''}" role="columnheader" data-th="${i}"${fisso(c)}><button type="button" class="fg-th-nome" data-th-menu="${i}"${trascinabile(c) ? ' draggable="true"' : ''} title="${esc(c.nome)} · ${TIPI[c.tipo]?.nome || c.tipo}${trascinabile(c) ? tr('x.foglio.trascinala') : ''}">${IC(TIPI[c.tipo]?.ic || TIPI.testo.ic, 14)}<span>${esc(c.nome)}</span>${c.k === 'copie' ? `<span class="fg-th-tot mono" title="${tr('d.carte_nel_mazzo_contando_le_copie')}">${X.ids().reduce((n, id) => n + (Number(X.dati(id).copie) || 1), 0)}</span>` : ''}${V.ordina?.id === c.id ? `<span class="fg-ord">${V.ordina.dir === 'desc' ? '↓' : '↑'}</span>` : ''}</button><span class="fg-th-bordo" data-bordo="${i}"></span></div>`).join('');
    const man = manuale();
    const corpoT = ids.map((id, r) => { sinistra = 48; return `<div class="fg-tr${r === att.r ? ' attiva' : ''}${scelte.has(id) ? ' scelta' : ''}" role="row" data-r="${r}" data-id="${esc(id)}"><div class="fg-num mono" role="rowheader" data-num="${r}"${man ? ` draggable="true" title="${tr('fg.trascina')}"` : ` title="${tr('fg.togli_ordine')}"`}>${r + 1}</div>${cols.map((c, i) => `<div class="fg-td t-${c.tipo}${V.bloccate.includes(c.id) ? ' fisso' : ''}${dentro(r, i) ? ' nel' : ''}${r === att.r && i === att.c ? ' att' : ''}${c.campo?.obbligatoria && vuota(c, leggi(id, c)) ? ' manca' : ''}" role="gridcell" data-c="${i}"${fisso(c)}>${cellaHTML(c, leggi(id, c))}</div>`).join('')}<div class="fg-fine"></div></div>`; }).join('');
    const totali = V.totali ? `<div class="fg-tr fg-tot" role="row"><div class="fg-num mono">Σ</div>${cols.map((c) => `<div class="fg-td mono">${esc(totale(c, ids))}</div>`).join('')}<div class="fg-fine"></div></div>` : '';
    const tabella = `<div class="fg-griglia" role="grid" aria-label="${tr('d.carte')}" aria-rowcount="${ids.length}" tabindex="0" data-griglia style="--h:${h}px;grid-template-columns:48px ${cols.map((c) => `${larg(c)}px`).join(' ')} 44px">
        <div class="fg-thead" role="row"><div class="fg-num fg-angolo"></div>${testa}<button type="button" class="fg-th fg-piu" data-aggiungi-prop aria-label="${tr('d.aggiungi_proprieta')}" title="${tr('d.aggiungi_proprieta')}">+</button></div>
        ${corpoT}${totali}
        <button type="button" class="fg-aggiungi" data-aggiungi-carta>${tr('fg.aggiungi', { x: X.parola?.() || tr('fg.carta') })}</button></div>`;
    box.innerHTML = `<div class="fg${dx ? '' : ' senza-dx'}${X.rotaia ? ' con-rotaia' : ''}" ${V.dx ? ` style="--fg-dx:${V.dx}px"` : ""}>${X.rotaia ? '<aside class="ce-sx fg-rotaia" data-sx-box></aside>' : ''}
      <section class="fg-sx">${V.pannello.cerca ? `<div class="fg-cerca"><input type="search" class="pill" placeholder="${tr('d.cerca_nelle_carte')}" aria-label="${tr('d.cerca_nelle_carte')}" data-fg-cerca value="${esc(cerca)}"></div>` : ''}
        ${X.solo?.() ? `<div class="fg-filtro-chip"><span>${esc(X.solo().nome)}</span><button type="button" class="btn ghost small" data-togli-solo>${tr('d.mostra_tutte')}</button></div>` : ''}
        ${V.filtro?.q ? `<div class="fg-filtro-chip"><span>${tr('x.foglio.filtro', { c: esc(colonne().find((c) => c.id === V.filtro.id)?.nome || ''), q: esc(V.filtro.q) })}</span><button type="button" class="btn ghost small" data-togli-filtro>${tr('d.togli')}</button></div>` : ''}
        ${V.modo === 'galleria' ? '<div class="fg-multi" data-fg-multi hidden></div><div class="fg-galleria" data-fg-galleria></div>' : `<div class="fg-scorri" data-scorri>${tabella}</div>`}
        <div class="fg-barra-righe" data-barra-righe hidden></div></section>
      ${dx ? `<div class="fg-divisorio" data-divisorio role="separator" aria-orientation="vertical" aria-label="${tr('d.allarga_il_pannello')}" tabindex="0"></div><aside class="fg-dx" data-fg-dx></aside>` : ''}</div>`;
    if (V.modo === 'galleria') X.galleria(box.querySelector('[data-fg-galleria]'), (id) => { att.r = Math.max(0, righe().indexOf(id)); destra(); multi(); });
    collega();
    barraRighe();
    destra();
    X.rotaia?.();   // M57.5: la rotaia di Dati (solo AI editor) la disegna l'editor
  };
  const dentro = (r, c) => ancora && r >= Math.min(ancora.r, att.r) && r <= Math.max(ancora.r, att.r) && c >= Math.min(ancora.c, att.c) && c <= Math.max(ancora.c, att.c);
  const totale = (c, ids) => {
    if (c.tipo === 'numero') return ids.reduce((s, id) => s + (Number(leggi(id, c)) || 0), 0);
    if (c.tipo === 'elenco') { const n = new Map(); for (const id of ids) for (const v of [].concat(leggi(id, c) || [])) if (v) n.set(v, (n.get(v) || 0) + 1); return [...n].map(([v, k]) => `${v} ${k}`).join(' · '); }
    return '';
  };
  /** Ridisegna una cella sola e il pannello (dopo una modifica: niente ridisegno di tutta la tabella mentre si scrive). */
  const rifaiCella = (r, i) => {
    const td = box.querySelector(`.fg-tr[data-r="${r}"] [data-c="${i}"]`), c = visibili()[i], id = righe()[r];
    if (td && c && id) { td.innerHTML = cellaHTML(c, leggi(id, c)); td.classList.toggle('manca', Boolean(c.campo?.obbligatoria && vuota(c, leggi(id, c)))); }
  };
  const segnaAttiva = () => {
    box.querySelectorAll('.fg-tr.attiva').forEach((x) => x.classList.remove('attiva'));
    box.querySelectorAll('.fg-td.att, .fg-td.nel').forEach((x) => x.classList.remove('att', 'nel'));
    box.querySelector(`.fg-tr[data-r="${att.r}"]`)?.classList.add('attiva');
    box.querySelectorAll('.fg-tr[data-r]').forEach((tr) => { const r = Number(tr.dataset.r); tr.querySelectorAll('[data-c]').forEach((td) => { const i = Number(td.dataset.c); if (dentro(r, i)) td.classList.add('nel'); if (r === att.r && i === att.c) td.classList.add('att'); }); });
    const td = box.querySelector(`.fg-tr[data-r="${att.r}"] [data-c="${att.c}"]`), sc = box.querySelector('[data-scorri]');
    if (td && sc) {
      // tiene la cella in vista anche sotto le colonne bloccate
      const fissi = [...box.querySelectorAll('.fg-thead .fg-th.fisso')].reduce((s, x) => s + x.offsetWidth, 48), r = td.getBoundingClientRect(), b = sc.getBoundingClientRect();
      if (!td.classList.contains('fisso')) { if (r.left < b.left + fissi) sc.scrollLeft -= b.left + fissi - r.left; else if (r.right > b.right) sc.scrollLeft += r.right - b.right; }
      if (r.top < b.top + 40) sc.scrollTop -= b.top + 40 - r.top; else if (r.bottom > b.bottom) sc.scrollTop += r.bottom - b.bottom;
    }
    const cA = visibili()[att.c], sulla = cA && cA.fonte !== 'gioco' && sullaCarta(cA);
    box.querySelectorAll('.fg-th.acceso').forEach((x) => x.classList.remove('acceso'));
    if (sulla) box.querySelector(`.fg-th[data-th="${att.c}"]`)?.classList.add('acceso');
    destra();
  };

  /* --- M58.4: trascinare l'intestazione sulla carta a destra la mette sulla carta (un passo di annullamento; Esc annulla il gesto) --- */
  const sullaCarta = (c) => { const id = righe()[att.r]; return Boolean(id) && X.rett(id, false).el.some((e) => e.campo === c.k); };   // nel design della carta in corso
  const trascinabile = (c) => c.fonte !== 'gioco' && c.k !== 'copie' && !['sino', 'json'].includes(c.tipo);
  let daCol = null;
  // misura del nuovo elemento come nuovoStrato di carte.js, centrato sul puntatore e tenuto dentro la carta
  const dimNuovo = (c, R, x, y) => {
    const ic = c.tipo === 'icone' || c.tipo === 'icona', w = c.tipo === 'immagine' ? R.W - 120 : ic ? Math.round(R.H * 0.09) * 3 : R.W - 120, h = c.tipo === 'immagine' ? Math.round(R.H * 0.4) : ic ? Math.round(R.H * 0.09) : 60;
    return { x: Math.round(Math.max(0, Math.min(R.W - w, x - w / 2))), y: Math.round(Math.max(0, Math.min(R.H - h, y - h / 2))), w, h };
  };
  const sottoCarta = (ev) => {
    const carta = box.querySelector('[data-fg-dx] .fg-carta'), id = righe()[att.r];
    if (!carta || !daCol || !id || retro) return null;
    const r = carta.getBoundingClientRect();
    if (ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom) return null;
    const R = X.rett(id, false), x = ((ev.clientX - r.left) / r.width) * R.W, y = ((ev.clientY - r.top) / r.height) * R.H, ok = new Set(X.strati(daCol).map((s) => s.id));
    const e = [...R.el].reverse().find((q) => ok.has(q.id) && x >= q.x && x <= q.x + q.w && y >= q.y && y <= q.y + q.h);
    return { carta, id, R, e, b: e || dimNuovo(daCol, R, x, y) };
  };
  const togliFantasma = () => box.querySelectorAll('.fg-fantasma').forEach((f) => f.remove());
  const fantasma = (s) => {
    let f = s.carta.querySelector('.fg-fantasma');
    if (!f) { f = document.createElement('div'); f.className = 'fg-fantasma'; s.carta.appendChild(f); }
    const { R, b } = s;
    f.classList.toggle('su', Boolean(s.e));
    Object.assign(f.style, { left: `${(b.x / R.W) * 100}%`, top: `${(b.y / R.H) * 100}%`, width: `${(b.w / R.W) * 100}%`, height: `${(b.h / R.H) * 100}%` });
    if (f.dataset.k !== daCol.k) { f.dataset.k = daCol.k; f.innerHTML = `<span class="fg-fantasma-v">${vuota(daCol, leggi(s.id, daCol)) ? esc(daCol.nome) : cellaHTML(daCol, leggi(s.id, daCol))}</span>`; }
  };
  const accendiColonna = (c) => { att.c = Math.max(0, visibili().findIndex((x) => x.id === c.id)); ancora = null; paint(); };
  box.addEventListener('dragstart', (ev) => { const b = ev.target.closest?.('[data-th-menu][draggable]'); if (!b) return; daCol = visibili()[Number(b.dataset.thMenu)]; ev.dataTransfer.effectAllowed = 'copy'; ev.dataTransfer.setData('application/x-reiner-colonna', daCol.k); });
  box.addEventListener('dragend', () => { daCol = null; togliFantasma(); });
  box.addEventListener('dragover', (ev) => { if (!daCol) return; const s = sottoCarta(ev); if (!s) { togliFantasma(); return; } ev.preventDefault(); ev.dataTransfer.dropEffect = 'copy'; fantasma(s); });
  // M58.4 (richiesta 32 §1b): doppio clic su un testo della carta nel pannello destro, si scrive sulla carta; la cella cambia a ogni tasto
  box.addEventListener('dblclick', (ev) => {
    const b = ev.target.closest?.('[data-fg-dx] [data-campo-col]'), ci = b ? visibili().findIndex((c) => c.id === b.dataset.campoCol) : -1, c = visibili()[ci];
    if (!c || c.ro || !['testo', 'numero'].includes(c.tipo)) return;
    ev.preventDefault();
    const r = att.r, id = righe()[r], w = document.createElement('div');
    w.className = 'fg-scrivo'; w.contentEditable = 'plaintext-only'; w.spellcheck = false; w.setAttribute('aria-label', c.nome);
    w.textContent = testoCella(c, leggi(id, c), lib);
    Object.assign(w.style, { left: b.style.left, top: b.style.top, width: b.style.width, minHeight: b.style.height });
    b.parentElement.append(w); w.focus(); getSelection().selectAllChildren(w);
    const fine = () => { if (!w.isConnected) return; w.remove(); destra(); };
    w.addEventListener('input', () => { scrivi(id, c, valoreDaTesto(c, w.textContent, lib)); rifaiCella(r, ci); });
    // M62.6: Tab passa al testo dopo della stessa carta; Alt+↓ alla stessa casella della carta dopo
    const scriviSu = (sel) => { const n = sel(); if (n) n.dispatchEvent(new MouseEvent('dblclick', { bubbles: true })); };
    w.addEventListener('keydown', (k) => {
      k.stopPropagation();
      if (k.key === 'Escape' || (k.key === 'Enter' && !k.shiftKey)) { k.preventDefault(); fine(); return; }
      if (k.key === 'Tab') { k.preventDefault(); const tutti = [...box.querySelectorAll('[data-fg-dx] [data-campo-col]')].map((x) => x.dataset.campoCol), i = tutti.indexOf(c.id); fine(); const L = [...box.querySelectorAll('[data-fg-dx] [data-campo-col]')]; scriviSu(() => L.slice(i + 1).concat(L.slice(0, i + 1)).find((x) => { const cc = visibili().find((y) => y.id === x.dataset.campoCol); return cc && !cc.ro && ['testo', 'numero'].includes(cc.tipo) && x.dataset.campoCol !== c.id; })); return; }
      if (k.key === 'ArrowDown' && k.altKey) { k.preventDefault(); fine(); if (r + 1 >= righe().length) return; att.r = r + 1; destra(); scriviSu(() => box.querySelector(`[data-fg-dx] [data-campo-col="${CSS.escape(c.id)}"]`)); }
    });
    w.addEventListener('blur', fine);
  });
  box.addEventListener('drop', (ev) => {
    if (!daCol) return;
    const s = sottoCarta(ev), c = daCol; togliFantasma(); daCol = null;
    if (!s) return;
    ev.preventDefault();
    X.mostra(c.k, s.e?.id || null, false, s.e ? null : { x: s.b.x, y: s.b.y });
    accendiColonna(c);
  });

  /* --- pannello destro: Dettagli carta · Co-designer · Note --- */
  let miniT = 0;
  const destra = () => {
    const dx = box.querySelector('[data-fg-dx]');
    if (!dx) return;
    const schede = [['dettagli', tr('d.dettagli', { x: X.parola?.() || tr('fg.carta') })], ['codesigner', 'Co-designer'], ['note', tr('d.note')]].filter(([k]) => V.pannello[k]);
    if (!schede.some(([k]) => k === V.scheda)) V.scheda = schede[0]?.[0];
    const id = righe()[att.r];
    const testa = `<div class="fg-dx-testa"><div class="fg-schede" role="tablist">${schede.map(([k, n]) => `<button type="button" role="tab" data-scheda="${k}" aria-selected="${V.scheda === k}">${n}</button>`).join('')}</div><span class="spacer"></span>
      ${V.scheda === 'dettagli' && V.pannello.strumenti ? `<button type="button" class="btn ghost small icon" data-gira title="${tr('d.gira_la_carta_fronte_e_retro')}" aria-pressed="${retro}">${IC('<path d="M3 12a9 9 0 0 1 15-6.7L21 8M21 3v5h-5M21 12a9 9 0 0 1-15 6.7L3 16M3 21v-5h5"/>')}</button>
        <button type="button" class="btn ghost small icon" data-mostra-campi title="${tr('d.mostra_i_campi')}" aria-pressed="${V.campi}">${IC('<rect x="4" y="4" width="16" height="16" rx="2" stroke-dasharray="3 3"/>')}</button>
        <button type="button" class="btn ghost small icon" data-cronologia title="${tr('d.cronologia_le_versioni_della_carta_in_de')}">${IC('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>')}</button>` : ''}</div>`;
    let corpo = '';
    if (V.scheda === 'note') corpo = `<label class="fg-note"><span class="sr">${tr('d.note_del_mazzo')}</span><textarea data-note placeholder="${tr('d.appunti_sul_mazzo_bilanciamento_idee_cos')}">${esc(X.mazzo.note || '')}</textarea></label>`;
    else if (V.scheda === 'codesigner') corpo = `<div class="fg-codesigner"><p>${tr('d.il_co_designer_conosce_le_carte_di_quest')}</p><a class="btn small" href="${esc(X.chat)}">${tr('d.apri_la_chat_del_gioco')}</a></div>`;
    else if (!id) corpo = '';
    else {
      const R = X.rett(id, retro), cols = visibili(), cAtt = cols[att.c];
      const box2 = (e) => { const cl = cols.findIndex((c) => c.k === e.campo && c.fonte !== 'gioco'), c = cols[cl] || colonne().find((x) => x.k === e.campo), su = cAtt && cAtt.k === e.campo && cAtt.fonte !== 'gioco';
        const vuotaArte = e.tipo === 'immagine' && c && vuota(c, leggi(id, c));
        return `<button type="button" class="fg-campo${su ? ' su' : ''}${V.campi || su || vuotaArte ? ' visto' : ''}" data-campo-col="${esc(c?.id || '')}" style="left:${(e.x / R.W) * 100}%;top:${(e.y / R.H) * 100}%;width:${(e.w / R.W) * 100}%;height:${(e.h / R.H) * 100}%" aria-label="${esc(c?.nome || e.campo)}">${su ? `<span class="fg-chip">${IC(IC_CATENA, 10)}${esc(c?.nome || e.campo)}</span>` : ''}${vuotaArte ? `<span class="fg-arte-vuota">${IC(IC_CATENA, 18)}${tr('fg.col_vuota', { c: esc(c?.nome || tr('d.arte')) })}</span>` : ''}</button>`; };
      corpo = `<div class="fg-carta-box"><div class="fg-carta" style="--ar:${R.W / R.H}">${X.svg(id, retro)}<div class="fg-campi">${R.el.filter((e) => e.campo).map(box2).join('')}</div></div></div>
        <div class="fg-miniature" data-miniature>${righe().map((x, r) => `<span class="fg-mini-w hov-host stretta" data-mini-id="${esc(x)}"><button type="button" class="fg-mini-carta${r === att.r ? ' attiva' : ''}" data-mini="${r}" title="${esc(X.dati(x).nome || '')}">${X.mini(x) ? `<img src="${esc(X.mini(x))}" alt="" loading="lazy">` : `<span>${r + 1}</span>`}</button>${X.hov?.(['duplica', 'elimina'], X.dati(x).nome || '') || ''}</span>`).join('')}</div>`;
    }
    dx.innerHTML = testa + corpo;
    dx.querySelectorAll('[data-scheda]').forEach((b) => b.addEventListener('click', () => { V.scheda = b.dataset.scheda; salvaVista(); destra(); }));
    dx.querySelector('[data-gira]')?.addEventListener('click', () => { retro = !retro; destra(); });
    dx.querySelector('[data-mostra-campi]')?.addEventListener('click', () => { V.campi = !V.campi; salvaVista(); destra(); });
    dx.querySelector('[data-cronologia]')?.addEventListener('click', () => { if (id) X.apri(id); });
    dx.querySelector('[data-note]')?.addEventListener('input', (e) => { X.mazzo.note = e.target.value; X.salvaMazzo(); });
    dx.querySelectorAll('[data-campo-col]').forEach((b) => b.addEventListener('click', () => {
      const k = b.dataset.campoCol; if (!k) return;
      if (V.nascoste.includes(k)) { V.nascoste = V.nascoste.filter((x) => x !== k); salvaVista(); }
      att.c = Math.max(0, visibili().findIndex((c) => c.id === k)); ancora = null;
      if (box.querySelector(`[data-th]`) && visibili().length !== box.querySelectorAll('[data-th]').length) paint(); else segnaAttiva();
      griglia()?.focus();
    }));
    dx.querySelectorAll('[data-mini]').forEach((b) => b.addEventListener('click', () => { att.r = Number(b.dataset.mini); ancora = null; if (V.modo === 'galleria') destra(); else segnaAttiva(); }));
    // M58.14: ⋯ sulla miniatura (stretta) e tasto destro: Duplica · Copia · Incolla · Elimina
    dx.querySelectorAll('[data-mini-id]').forEach((w) => {
      w.addEventListener('click', (e) => { const hb = e.target.closest('[data-hov]'); if (hb) X.azioneCarta(hb.dataset.hov, w.dataset.miniId, hb); });
      w.addEventListener('contextmenu', (e) => { e.preventDefault(); X.azioneCarta('piu', w.dataset.miniId, w); });
    });
    const m = dx.querySelector('[data-miniature] .attiva');
    if (m && Date.now() - miniT > 50) { miniT = Date.now(); m.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
  };

  /* --- barra delle righe scelte: «3 carte · Duplica · Elimina» --- */
  const barraRighe = () => {
    const b = box.querySelector('[data-barra-righe]');
    if (!b) return;
    const ids = righe().filter((id) => scelte.has(id));
    b.hidden = !ids.length;
    if (!ids.length) return;
    b.innerHTML = `<b>${tr(ids.length === 1 ? 'x.foglio.n_carta' : 'x.foglio.n_carte', { n: ids.length })}</b><button type="button" class="btn ghost small" data-duplica>${tr('d.duplica')}</button><button type="button" class="btn ghost small fg-err" data-elimina>${tr('d.elimina')}</button><button type="button" class="btn ghost small icon" data-deseleziona aria-label="${tr('d.deseleziona')}">×</button>`;
    b.querySelector('[data-deseleziona]').addEventListener('click', () => { scelte.clear(); paint(); });
    b.querySelector('[data-duplica]').addEventListener('click', async () => { try { await X.duplica(ids); scelte.clear(); paint(); X.toast(`${ids.length === 1 ? tr('d.carta_duplicata') : `${tr('x.foglio.duplicate_n', { n: ids.length })}`}`); } catch (e) { X.toast(e.message, true); } });
    b.querySelector('[data-elimina]').addEventListener('click', () => eliminaRighe(ids));
  };
  const eliminaRighe = async (ids) => {
    if (!(await conferma(ids.length === 1 ? tr('x.foglio.eliminare1', { x: X.dati(ids[0]).nome || tr('x.foglio.la_carta') }) : tr('x.foglio.eliminare', { n: ids.length }), tr('d.le_carte_escono_dal_gioco_hai_qualche_se'), tr('d.elimina')))) return;
    // M57.3: l'eliminazione vera parte dopo 6 s, così «Annulla» non deve ricostruire niente
    X.nascondi(ids, true); scelte.clear(); paint();
    let annullata = false;
    const t = setTimeout(() => { if (!annullata) X.elimina(ids).catch((e) => { X.nascondi(ids, false); if (box.isConnected) paint(); X.toast(e.message, true); }); }, 6000);
    avviso(`${ids.length === 1 ? tr('d.carta_eliminata') : `${tr('x.foglio.eliminate_n', { n: ids.length })}`}`, tr('d.annulla'), () => { annullata = true; clearTimeout(t); X.nascondi(ids, false); if (box.isConnected) paint(); });
  };

  /* --- piccoli dialog --- */
  const conferma = (titolo, testo, si) => new Promise((ok) => {
    const d = document.createElement('dialog');
    d.className = 'fg-dialog';
    d.innerHTML = `<h2>${esc(titolo)}</h2><p class="hint">${esc(testo)}</p><div class="row"><span class="spacer"></span><button type="button" class="btn ghost small" data-no>${tr('d.annulla')}</button><button type="button" class="btn small fg-err-pieno" data-si>${esc(si)}</button></div>`;
    d.querySelector('[data-no]').addEventListener('click', () => d.close('no'));
    d.querySelector('[data-si]').addEventListener('click', () => d.close('si'));
    d.addEventListener('close', () => { d.remove(); ok(d.returnValue === 'si'); });
    document.body.append(d); d.showModal(); d.querySelector('[data-si]').focus();
  });
  const avviso = (testo, azione, fai) => {
    document.querySelector('.fg-avviso')?.remove();
    const a = Object.assign(document.createElement('div'), { className: 'fg-avviso', role: 'status' });
    a.innerHTML = `<span>${esc(testo)}</span><button type="button" class="btn ghost small">${esc(azione)}</button>`;
    a.querySelector('button').addEventListener('click', () => { fai(); a.remove(); });
    document.body.append(a); setTimeout(() => a.remove(), 6000);
  };

  const chiudiPop = chiudiPopover;
  const apriPop = (...a) => (pop = popover(...a));
  const fuori = (ev) => { if (!box.isConnected) { document.removeEventListener('pointerdown', fuori, true); return; } if (edit && pop?.isConnected && !pop.contains(ev.target)) chiudiEdit(true); };
  document.addEventListener('pointerdown', fuori, true);

  /* --- Aggiungi proprietà · Modifica colonna --- */
  const formColonna = (c, nuova) => `<form class="fg-form" data-form-col>
      <label class="ce-campo"><span>${tr('d.nome')}</span><input name="nome" value="${esc(c?.nome || '')}" maxlength="40" required${c && c.fonte !== 'mazzo' ? ' disabled' : ''} autocomplete="off"></label>
      <label class="ce-campo"><span>${tr('d.tipo')}</span><select name="tipo"${c && c.fonte !== 'mazzo' ? ' disabled' : ''}>${Object.entries(TIPI).filter(([k]) => k !== 'json').map(([k, t]) => `<option value="${k}"${(c?.tipo || 'testo') === k ? ' selected' : ''}>${t.nome}</option>`).join('')}</select></label>
      <div class="fg-opzioni" data-opzioni></div>
      <label class="ce-campo"><span>${tr('d.valore_predefinito')}</span><input name="predefinito" value="${esc(testoCella(c || { tipo: 'testo' }, c?.campo?.predefinito, lib))}" autocomplete="off"></label>
      <label class="st-int"><input type="checkbox" role="switch" name="obbligatoria"${c?.campo?.obbligatoria ? ' checked' : ''}><span>${tr('d.obbligatoria')}</span></label>
      ${nuova ? `<label class="st-int"><input type="checkbox" role="switch" name="mostra" checked><span>${tr('d.mostra_sulla_carta')}</span></label>` : ''}
      ${nuova && X.collezioneQui?.() ? `<label class="st-int"><input type="checkbox" role="switch" name="soloColl" checked${X.collezioneQui().oggetto ? ' disabled' : ''}><span>${tr('x.foglio.solo_in', { x: esc(X.collezioneQui().nome) })}</span></label>` : ''}
      ${c && c.fonte !== 'mazzo' ? `<p class="hint">${c.fonte === 'gioco' ? tr('d.campo_letto_dalle_regole_del_gioco_nome_') : tr('d.campo_di_base_delle_carte_nome_e_tipo_re')}</p>` : ''}
      <div class="row"><span class="spacer"></span>${nuova ? '' : `<button type="button" class="btn ghost small" data-annulla>${tr('d.annulla')}</button>`}<button class="btn small ink">${nuova ? tr('d.aggiungi_proprieta') : tr('d.salva')}</button></div></form>`;
  const opzioniHTML = (vals, colori, multipla) => `<div class="ce-campo"><span>${tr('d.opzioni')}</span><ul class="fg-opz">${vals.map((v, i) => `<li><input type="color" value="${esc(colori[v] || '#DCE4F7')}" data-opz-col="${i}" aria-label="${tr('fg.colore_di', { v: esc(v) })}"><input value="${esc(v)}" data-opz="${i}" aria-label="${tr('d.opzione')}"><button type="button" class="btn ghost small icon" data-opz-via="${i}" aria-label="${tr('d.togli')}">×</button></li>`).join('')}</ul><button type="button" class="btn ghost small" data-opz-piu>${tr('d.aggiungi_opzione')}</button></div>
    <label class="st-int"><input type="checkbox" role="switch" name="multipla"${multipla ? ' checked' : ''}><span>${tr('d.consenti_piu_valori')}</span></label>`;
  const collegaForm = (f, c, fatto) => {
    let vals = [...(c?.campo?.valori || c?.valori || [])], colori = { ...(c?.campo?.colori || {}) }, multipla = Boolean(c?.campo?.multipla);
    const orig = [...vals];   // M58.2: il nome di partenza di ogni opzione (null = nuova): rinominare o eliminare un'opzione arriva anche sulle carte
    const opz = () => {
      const o = f.querySelector('[data-opzioni]');
      if (f.tipo.value !== 'elenco') { o.innerHTML = ''; return; }
      o.innerHTML = opzioniHTML(vals, colori, multipla);
      o.querySelectorAll('[data-opz]').forEach((i) => i.addEventListener('change', () => { const v = vals[Number(i.dataset.opz)], n = i.value.trim(); if (!n) return; vals[Number(i.dataset.opz)] = n; if (colori[v]) { colori[n] = colori[v]; delete colori[v]; } }));
      o.querySelectorAll('[data-opz-col]').forEach((i) => i.addEventListener('input', () => { colori[vals[Number(i.dataset.opzCol)]] = i.value.toUpperCase(); }));
      o.querySelectorAll('[data-opz-via]').forEach((b) => b.addEventListener('click', () => { vals.splice(Number(b.dataset.opzVia), 1); orig.splice(Number(b.dataset.opzVia), 1); opz(); }));
      o.querySelector('[data-opz-piu]').addEventListener('click', () => { vals.push(`Opzione ${vals.length + 1}`); orig.push(null); opz(); o.querySelector(`[data-opz="${vals.length - 1}"]`)?.select(); });
      o.querySelector('[name="multipla"]').addEventListener('change', (e) => { multipla = e.target.checked; });
    };
    f.tipo.addEventListener('change', opz); opz();
    f.querySelector('[data-annulla]')?.addEventListener('click', () => f.closest('dialog')?.close());
    f.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const tipo = f.tipo.value, def = { nome: f.nome.value.trim(), tipo, ...(tipo === 'elenco' ? { valori: vals.filter(Boolean), colori, ...(multipla ? { multipla: true } : {}) } : {}) };
      if (!def.nome) { f.nome.focus(); return; }
      const pd = f.predefinito.value.trim();
      if (pd) def.predefinito = valoreDaTesto({ ...def, valori: def.valori }, pd, lib);
      if (f.obbligatoria.checked) def.obbligatoria = true;
      if (f.soloColl?.checked) def.collezione = X.collezioneQui().id;   // M57.8e: proposta già accesa dentro una collezione
      if (tipo === 'elenco') { const tieni = new Set(orig.filter(Boolean)); def.cambi = { rinomina: Object.fromEntries(orig.map((o, i) => [o, vals[i]]).filter(([o, n]) => o && n && o !== n)), via: (c?.campo?.valori || c?.valori || []).filter((v) => !tieni.has(v)) }; }
      fatto(def, f.mostra?.checked);
    });
    setTimeout(() => f.nome.focus(), 0);
  };
  const aggiungiProprieta = (el) => {
    const p = apriPop(el, `<h3 class="fg-pop-titolo">${tr('d.aggiungi_proprieta')}</h3>${formColonna(null, true)}`, 340);
    collegaForm(p.querySelector('form'), null, (def, mostra) => {
      const k = X.nuovaColonna(def);
      chiudiPop();
      if (mostra) X.mostra(k, null, false);
      paint();
      att.c = Math.max(0, visibili().findIndex((c) => c.id === k)); segnaAttiva();
      X.toast(mostra ? tr('x.foglio.prop_mostrata', { x: def.nome }) : tr('x.foglio.prop_aggiunta', { x: def.nome }));
    });
  };
  const modificaColonna = (c) => {
    const d = document.createElement('dialog');
    d.className = 'fg-dialog fg-dialog-col';
    d.innerHTML = `<h2>${tr('d.modifica_colonna')}</h2>${formColonna(c, false)}`;
    document.body.append(d); d.showModal();
    d.addEventListener('close', () => d.remove());
    collegaForm(d.querySelector('form'), c, (def) => {
      const { cambi } = def; delete def.cambi;
      // M58.2: un'opzione rinominata cambia nome anche sulle carte; una eliminata si toglie dalle carte
      if (cambi && (Object.keys(cambi.rinomina).length || cambi.via.length)) for (const id of X.ids()) {
        const v = leggi(id, c), nuovo = (x) => (cambi.via.includes(x) ? null : cambi.rinomina[x] ?? x);
        const nv = Array.isArray(v) ? v.map(nuovo).filter((x) => x != null) : v ? nuovo(v) ?? '' : v;
        if (JSON.stringify(nv) !== JSON.stringify(v)) scrivi(id, c, nv);
      }
      if (c.fonte === 'mazzo') Object.assign(c.campo, def, def.tipo !== 'elenco' ? { valori: undefined, colori: undefined, multipla: undefined } : {});
      else if (c.campo) { c.campo.obbligatoria = def.obbligatoria; }
      if (c.campo) { if (def.predefinito === undefined) delete c.campo.predefinito; else c.campo.predefinito = def.predefinito; if (!def.obbligatoria) delete c.campo.obbligatoria; }
      if (c.fonte === 'mazzo') for (const k of Object.keys(c.campo)) if (c.campo[k] === undefined) delete c.campo[k];
      X.salvaMazzo(); d.close(); paint();
    });
  };

  /* --- menu dell'intestazione --- */
  const menuColonna = (i, el) => {
    const c = visibili()[i], bloccata = V.bloccate.includes(c.id);
    const voci = [...(trascinabile(c) && !sullaCarta(c) ? [['mettila', tr('d.mettila_sulla_carta')], null] : []), ['modifica', tr('d.modifica_colonna')], null, ['sx', tr('d.sposta_a_sinistra')], ['dx', tr('d.sposta_a_destra')], null, ['az', tr('d.ordina_a_z')], ['za', tr('d.ordina_z_a')], null,
      ['blocca', bloccata ? tr('d.sblocca_colonna') : tr('d.blocca_colonna')], ['nascondi', tr('d.nascondi')], ...(c.fonte === 'mazzo' ? [null, ['elimina', tr('d.elimina')]] : [])];
    const p = apriPop(el, `<div class="fg-menu" role="menu">${voci.map((v) => (v ? `<button type="button" role="menuitem" data-mv="${v[0]}"${v[0] === 'elimina' ? ' class="fg-err"' : ''}>${v[1]}</button>` : '<hr>')).join('')}</div>`, 220);
    p.querySelector('[role="menuitem"]')?.focus();
    p.addEventListener('click', async (ev) => {
      const k = ev.target.closest('[data-mv]')?.dataset.mv;
      if (!k) return;
      chiudiPop();
      const ord = V.ordine, j = ord.indexOf(c.id), vis = visibili().map((x) => x.id);
      if (k === 'modifica') modificaColonna(c);
      else if (k === 'mettila') { X.mostra(c.k, null, false); accendiColonna(c); return; }
      else if (k === 'sx' || k === 'dx') {
        const vicino = vis[vis.indexOf(c.id) + (k === 'sx' ? -1 : 1)];
        if (!vicino) return;
        ord.splice(j, 1); ord.splice(ord.indexOf(vicino) + (k === 'sx' ? 0 : 1), 0, c.id);
        att.c = Math.max(0, visibili().findIndex((x) => x.id === c.id));
      } else if (k === 'az' || k === 'za') V.ordina = { id: c.id, dir: k === 'az' ? 'asc' : 'desc' };
      else if (k === 'blocca') V.bloccate = bloccata ? V.bloccate.filter((x) => x !== c.id) : [...V.bloccate, c.id];
      else if (k === 'nascondi') V.nascoste = [...V.nascoste, c.id];
      else if (k === 'elimina') {
        if (!(await conferma(tr('x.foglio.elim_colonna', { x: c.nome }), tr('d.i_valori_di_questa_colonna_spariscono_da'), tr('d.elimina_colonna')))) return;
        X.eliminaColonna(c.k);
      }
      salvaVista(); paint();
    });
  };

  /* --- modifica di una cella --- */
  const griglia = () => box.querySelector('[data-griglia]');
  const tdAtt = () => box.querySelector(`.fg-tr[data-r="${att.r}"] [data-c="${att.c}"]`);
  const chiudiEdit = (salva) => { const e = edit; edit = null; if (e) e.fine(salva); };
  const modifica = (iniziale) => {
    const c = visibili()[att.c], id = righe()[att.r], td = tdAtt();
    if (!c || !id || !td || c.ro) return;
    const r = att.r, i = att.c, v = leggi(id, c);
    const fatto = (nuovo) => { scrivi(id, c, nuovo); rifaiCella(r, i); destra(); };
    if (c.tipo === 'sino') { fatto(!v); return; }
    if (c.tipo === 'testo' || c.tipo === 'numero' || c.tipo === 'json') {
      const inp = document.createElement(c.tipo === 'testo' ? 'textarea' : 'input');
      inp.className = `fg-edit${c.tipo === 'numero' ? ' mono' : ''}`;
      inp.value = iniziale ?? testoCella(c, v, lib);
      if (c.tipo === 'testo') inp.rows = 1;
      td.classList.add('in-modifica'); td.replaceChildren(inp); inp.focus();
      if (iniziale === undefined) inp.select(); else inp.setSelectionRange(inp.value.length, inp.value.length);
      edit = { fine: (salva) => { td.classList.remove('in-modifica'); if (salva) fatto(c.tipo === 'testo' ? inp.value : valoreDaTesto(c, inp.value, lib)); else rifaiCella(r, i); } };
      inp.addEventListener('keydown', (ev) => {
        ev.stopPropagation();
        if (ev.key === 'Escape') { ev.preventDefault(); chiudiEdit(false); griglia().focus(); }
        else if (ev.key === 'Enter' && !(ev.shiftKey && c.tipo === 'testo')) { ev.preventDefault(); chiudiEdit(true); muovi(1, 0); griglia().focus(); }
        else if (ev.key === 'Tab') { ev.preventDefault(); chiudiEdit(true); muovi(0, ev.shiftKey ? -1 : 1); griglia().focus(); }
        else if (c.tipo === 'numero' && (ev.key === 'ArrowUp' || ev.key === 'ArrowDown')) { ev.preventDefault(); inp.value = String((Number(inp.value.replace(',', '.')) || 0) + (ev.key === 'ArrowUp' ? 1 : -1)); }
      });
      inp.addEventListener('blur', () => { if (edit) chiudiEdit(true); });
      return;
    }
    if (c.tipo === 'immagine') {
      const p = apriPop(td, `<div class="fg-menu"><button type="button" data-img="pc">${tr('d.dal_computer')}</button>${v ? `<button type="button" data-img="via" class="fg-err">${tr('d.togli_l_immagine')}</button>` : ''}</div><p class="hint fg-pop-nota">${tr('d.puoi_anche_trascinare_un_file_nella_cell')}</p><input type="file" hidden accept="image/png,image/jpeg,image/webp" data-img-file>`, 220);
      const f = p.querySelector('[data-img-file]');
      p.querySelector('[data-img="pc"]').addEventListener('click', () => f.click());
      p.querySelector('[data-img="via"]')?.addEventListener('click', () => { fatto(''); chiudiPop(); });
      f.addEventListener('change', async () => { const file = f.files[0]; chiudiPop(); if (file) await caricaIn(id, c, r, i, file); });
      return;
    }
    if (c.tipo === 'colore') {
      const pal = X.palette();
      const p = apriPop(td, `<div class="fg-colori">${pal.map((x) => `<button type="button" style="background:${esc(x)}" data-col="${esc(x)}" aria-label="${esc(x)}"></button>`).join('')}</div><label class="row fg-col-libero"><input type="color" value="${esc(v || '#2F4B7C')}" data-col-libero aria-label="${tr('d.colore_libero')}"><span class="mono">${esc(v || '')}</span>${v ? `<button type="button" class="btn ghost small" data-col="">${tr('d.togli')}</button>` : ''}</label>`, 240);
      p.querySelectorAll('[data-col]').forEach((b) => b.addEventListener('click', () => { fatto(b.dataset.col ? b.dataset.col.toUpperCase() : ''); chiudiPop(); griglia().focus(); }));
      p.querySelector('[data-col-libero]').addEventListener('change', (e) => { fatto(e.target.value.toUpperCase()); chiudiPop(); griglia().focus(); });
      return;
    }
    if (c.tipo === 'elenco') { sceltaPop(td, c, id, fatto); return; }
    if (c.tipo === 'icona' || c.tipo === 'icone') { iconePop(td, c, v, fatto); }
  };
  const caricaIn = async (id, c, r, i, file) => {
    if (file.size > 15 * 1048576) { X.toast(tr('d.immagine_troppo_grande_max_15_mb'), true); return; }
    try { const url = await X.caricaImmagine(file); scrivi(id, c, url); rifaiCella(r, i); destra(); } catch (e) { X.toast(e.message, true); }
  };
  /** Scelta: tendina con ricerca e «+ Crea "…"»; con Consenti più valori le spunte restano aperte. */
  const sceltaPop = (td, c, id, fatto) => {
    let q = '';
    const sel = () => [].concat(leggi(id, c) || []).filter(Boolean);
    const p = apriPop(td, `<input class="fg-pop-cerca" placeholder="${tr('d.cerca_o_crea_un_opzione')}" data-q aria-label="${tr('d.cerca_un_opzione')}"><div class="fg-menu" data-lista role="listbox"${c.multipla ? ' aria-multiselectable="true"' : ''}></div>`, 260);
    const lista = () => {
      const opz = (c.valori || []).filter((v) => v.toLowerCase().includes(q.toLowerCase())), s = sel();
      p.querySelector('[data-lista]').innerHTML = `${opz.map((v) => `<button type="button" role="option" data-v="${esc(v)}" aria-selected="${s.includes(v)}">${s.includes(v) ? '✓' : '<span class="fg-ic-vuoto"></span>'}${pillola(c, v)}</button>`).join('')}
        ${q.trim() && !(c.valori || []).some((v) => v.toLowerCase() === q.trim().toLowerCase()) ? `<button type="button" data-crea>${tr('x.foglio.crea_opz', { x: esc(q.trim()) })}</button>` : ''}${s.length && !c.multipla ? `<hr><button type="button" data-v="">${tr('d.svuota')}</button>` : ''}${c.fonte === 'mazzo' ? `${s.length && !c.multipla ? '' : '<hr>'}<button type="button" data-modifica-opz>${tr('d.modifica_opzioni')}</button>` : ''}`;
    };
    const metti = (v) => {
      if (c.multipla) { const s = sel(); fatto(s.includes(v) ? s.filter((x) => x !== v) : [...s, v]); lista(); }
      else { fatto(v); chiudiPop(); griglia().focus(); }
    };
    p.addEventListener('click', (ev) => {
      if (ev.target.closest('[data-modifica-opz]')) { chiudiPop(); modificaColonna(c); return; }
      const b = ev.target.closest('[data-v], [data-crea]');
      if (!b) return;
      if (b.hasAttribute('data-crea')) { const v = q.trim(); if (c.fonte === 'gioco') c.valori.push(v); else { (c.campo.valori ||= []).push(v); c.valori = c.campo.valori; X.salvaMazzo(); } q = ''; p.querySelector('[data-q]').value = ''; metti(v); return; }
      metti(b.dataset.v);
    });
    const qi = p.querySelector('[data-q]');
    qi.addEventListener('input', () => { q = qi.value; lista(); });
    qi.addEventListener('keydown', (ev) => { ev.stopPropagation(); if (ev.key === 'Escape') { chiudiPop(); griglia().focus(); } else if (ev.key === 'Enter') { ev.preventDefault(); p.querySelector('[data-lista] button')?.click(); } });
    lista(); qi.focus();
  };
  /** Icona e Lista di icone: griglia da 32 px delle nostre icone; per la lista, in fondo le scelte con «− n +» (M57.6 aggiunge le altre librerie). */
  const iconePop = (td, c, v, fatto) => {
    let q = '', lista = c.tipo === 'icone' ? (Array.isArray(v) ? v.map((x) => ({ ...x })) : []) : [];
    const voci = Object.entries(lib.costi || {});
    const p = apriPop(td, `<input class="fg-pop-cerca" placeholder="${tr('d.cerca_un_icona')}" data-q aria-label="${tr('d.cerca_un_icona')}"><div class="fg-schede-ic" role="tablist"><button type="button" role="tab" aria-selected="true">${tr('d.costi')}</button></div><div class="fg-icone" data-icone></div>${c.tipo === 'icone' ? '<div class="fg-scelte" data-scelte></div>' : ''}`, 340);
    const griglia2 = () => { p.querySelector('[data-icone]').innerHTML = voci.filter(([k, x]) => !q || String(x.nome).toLowerCase().includes(q) || k.includes(q)).slice(0, 160).map(([k, x]) => `<button type="button" data-ic="${esc(k)}" title="${esc(x.nome)}"${c.tipo === 'icona' && v === k ? ' aria-pressed="true"' : ''}><img src="/componenti/costi/${esc(x.file)}" alt="${esc(x.nome)}" width="32" height="32" loading="lazy"></button>`).join('') || `<p class="hint">${tr('d.nessuna_icona')}</p>`; };
    const scelte2 = () => {
      const s = p.querySelector('[data-scelte]');
      if (!s) return;
      s.innerHTML = lista.length ? `<b class="fg-scelte-tit">${esc(testoCella(c, lista, lib))}</b><ul>${lista.map((x, j) => `<li draggable="true" data-j="${j}">${icona(x.simbolo, 20)}<span>${esc(lib.costi?.[x.simbolo]?.nome || x.simbolo)}</span><span class="spacer"></span><button type="button" class="btn ghost small icon" data-meno="${j}" aria-label="${tr('d.uno_in_meno')}">−</button><span class="mono">${x.n || 1}</span><button type="button" class="btn ghost small icon" data-piu="${j}" aria-label="${tr('d.uno_in_piu')}">+</button></li>`).join('')}</ul>` : `<p class="hint">${tr('d.scegli_le_icone_qui_sopra')}</p>`;
      s.querySelectorAll('[data-meno]').forEach((b) => b.addEventListener('click', () => { const x = lista[Number(b.dataset.meno)]; x.n = (x.n || 1) - 1; if (x.n < 1) lista.splice(Number(b.dataset.meno), 1); fatto(lista.map((y) => ({ ...y }))); scelte2(); }));
      s.querySelectorAll('[data-piu]').forEach((b) => b.addEventListener('click', () => { const x = lista[Number(b.dataset.piu)]; x.n = Math.min(20, (x.n || 1) + 1); fatto(lista.map((y) => ({ ...y }))); scelte2(); }));
      let da = null;
      s.querySelectorAll('[data-j]').forEach((li) => {
        li.addEventListener('dragstart', () => { da = Number(li.dataset.j); });
        li.addEventListener('dragover', (ev) => ev.preventDefault());
        li.addEventListener('drop', (ev) => { ev.preventDefault(); const a = Number(li.dataset.j); if (da === null || da === a) return; const [x] = lista.splice(da, 1); lista.splice(a, 0, x); fatto(lista.map((y) => ({ ...y }))); scelte2(); });
      });
    };
    p.querySelector('[data-icone]').addEventListener('click', (ev) => {
      const k = ev.target.closest('[data-ic]')?.dataset.ic;
      if (!k) return;
      if (c.tipo === 'icona') { fatto(k); chiudiPop(); griglia().focus(); return; }
      const x = lista.find((y) => y.simbolo === k);
      if (x) x.n = Math.min(20, (x.n || 1) + 1); else lista.push({ simbolo: k, n: 1 });
      fatto(lista.map((y) => ({ ...y }))); scelte2();
    });
    const qi = p.querySelector('[data-q]');
    qi.addEventListener('input', () => { q = qi.value.trim().toLowerCase(); griglia2(); });
    qi.addEventListener('keydown', (ev) => { ev.stopPropagation(); if (ev.key === 'Escape') { chiudiPop(); griglia().focus(); } });
    griglia2(); scelte2(); qi.focus();
  };

  /* --- tastiera, copia e incolla --- */
  const muovi = (dr, dc, estendi = false) => {
    const nr = righe().length, nc = visibili().length;
    if (estendi) ancora ||= { ...att }; else ancora = null;
    att = { r: Math.max(0, Math.min(nr - 1, att.r + dr)), c: Math.max(0, Math.min(nc - 1, att.c + dc)) };
    segnaAttiva();
  };
  const rettangolo = () => { const a = ancora || att; return { r0: Math.min(a.r, att.r), r1: Math.max(a.r, att.r), c0: Math.min(a.c, att.c), c1: Math.max(a.c, att.c) }; };
  const tsv = () => {
    const { r0, r1, c0, c1 } = rettangolo(), ids = righe(), cols = visibili();
    const q = (t) => (/[\t\n"]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t);
    return ids.slice(r0, r1 + 1).map((id) => cols.slice(c0, c1 + 1).map((c) => q(testoCella(c, leggi(id, c), lib))).join('\t')).join('\n');
  };
  const incolla = async (testo) => {
    const tab = leggiTSV(testo);
    if (!tab.length) return;
    let ids = righe();
    const cols = visibili(), mancano = att.r + tab.length - ids.length;
    // le righe in più diventano carte nuove, come incollando sotto l'ultima riga di un foglio
    for (let n = 0; n < mancano; n++) await X.nuova({ silenziosa: true });
    ids = righe();
    let mazzoCambiato = false;
    tab.forEach((riga, dr) => riga.forEach((t, dc) => {
      const c = cols[att.c + dc], id = ids[att.r + dr];
      if (!c || !id || c.ro) return;
      const prima = (c.valori || []).length;
      scrivi(id, c, valoreDaTesto(c, t, lib));
      if ((c.valori || []).length !== prima && c.campo) { c.campo.valori = c.valori; mazzoCambiato = true; }
    }));
    if (mazzoCambiato) X.salvaMazzo();
    ancora = { r: att.r, c: att.c }; att = { r: Math.min(ids.length - 1, att.r + tab.length - 1), c: Math.min(cols.length - 1, att.c + Math.max(...tab.map((x) => x.length)) - 1) };
    paint(); griglia()?.focus();
    X.toast(`${tr(tab.length === 1 ? 'av.incollate1' : 'av.incollate', { n: tab.length })}${mancano > 0 ? tr(mancano === 1 ? 'av.nuova1' : 'av.nuove', { n: mancano }) : ''}`);
  };

  /* --- M57.4 File › Importa: la prima riga sono i nomi, ogni colonna del file va in una colonna della tavola o in una proprietà nuova --- */
  const importa = (tab, fonte) => new Promise((fine) => {
    const intest = (tab[0] || []).map((h, i) => String(h).trim() || `Colonna ${i + 1}`);
    const dati = tab.slice(1).filter((r) => r.some((x) => String(x ?? '').trim()));
    if (!intest.length || !dati.length) { X.toast(tr('d.il_file_non_ha_righe_da_importare_la_pri'), true); fine(0); return; }
    const cols = colonne().filter((c) => !c.ro), mappa = indovinaMappa(intest, dati, cols, lib);
    const esempio = (i) => dati.map((r) => String(r[i] ?? '').trim()).find(Boolean) || '';
    const scelte = (m) => `<option value="">${tr('d.non_importare')}</option><optgroup label="${tr('x.foglio.colonne_tavola')}">${cols.map((c) => `<option value="${esc(c.id)}"${m.col === c.id ? ' selected' : ''}>${esc(c.nome)}</option>`).join('')}</optgroup>
      <optgroup label="${tr('x.foglio.prop_nuova')}">${Object.entries(TIPI).filter(([k]) => k !== 'json').map(([k, t]) => `<option value="+${k}"${m.col === `+${k}` ? ' selected' : ''}>${tr('fg.nuova', { x: t.nome })}</option>`).join('')}</optgroup>`;
    const d = document.createElement('dialog');
    d.className = 'fg-dialog fg-dialog-imp';
    d.innerHTML = `<h2>${tr('d.importa_le_carte')}</h2><p class="hint">${esc(fonte)} · ${tr(dati.length === 1 ? 'x.foglio.scegli_dove1' : 'x.foglio.scegli_dove', { n: dati.length })}</p>
      <div class="fg-imp"><span class="fg-imp-th">${tr('d.colonna_del_file')}</span><span class="fg-imp-th">${tr('d.esempio')}</span><span class="fg-imp-th">${tr('d.va_in')}</span>
      ${intest.map((h, i) => `<span class="fg-imp-nome">${esc(h)}</span><span class="fg-imp-es hint" title="${esc(esempio(i))}">${esc(esempio(i).slice(0, 60))}</span><select data-imp="${i}" aria-label="${tr('x.foglio.dove_va', { x: esc(h) })}">${scelte(mappa[i])}</select>`).join('')}</div>
      <label class="st-int"><input type="checkbox" role="switch" data-imp-agg checked><span>${tr('d.le_carte_con_lo_stesso_nome_si_aggiornan')}</span></label>
      <p class="hint fg-err" data-imp-err hidden></p>
      <div class="row"><span class="hint" data-imp-stato role="status"></span><span class="spacer"></span><button type="button" class="btn ghost small" data-no>${tr('d.annulla')}</button><button type="button" class="btn small ink" data-si>${tr(dati.length === 1 ? 'x.foglio.importa1' : 'x.foglio.importa', { n: dati.length })}</button></div>`;
    document.body.append(d); d.showModal();
    let fatte = 0, lavoro = false;
    d.addEventListener('cancel', (ev) => { if (lavoro) ev.preventDefault(); });
    d.addEventListener('close', () => { d.remove(); fine(fatte); });
    d.querySelector('[data-no]').addEventListener('click', () => { if (!lavoro) d.close(); });
    d.querySelector('[data-si]').addEventListener('click', async () => {
      const scelto = [...d.querySelectorAll('[data-imp]')].map((s) => s.value), err = d.querySelector('[data-imp-err]');
      const nomeI = scelto.indexOf('nome');
      if (nomeI < 0) { err.hidden = false; err.textContent = tr('d.scegli_quale_colonna_del_file_e_il_nome_'); return; }
      lavoro = true; d.querySelectorAll('button, select, input').forEach((x) => { x.disabled = true; });
      const stato = d.querySelector('[data-imp-stato]');
      try {
        // prima le proprietà nuove, poi ogni riga: una carta nuova si salva una volta sola, coi dati già scritti
        const dest = scelto.map((v, i) => {
          if (!v.startsWith('+')) return v ? colonne().find((c) => c.id === v) : null;
          const tipo = v.slice(1), multi = tipo === 'elenco' && dati.some((r) => /,/.test(String(r[i] ?? '')));
          const k = X.nuovaColonna({ nome: intest[i].slice(0, 40), tipo, ...(tipo === 'elenco' ? { valori: [], colori: {}, ...(multi ? { multipla: true } : {}) } : {}), ...(X.collezioneQui?.() ? { collezione: X.collezioneQui().id } : {}) });
          return colonne().find((c) => c.k === k && c.fonte === 'mazzo');
        });
        const perNome = new Map(X.ids().map((id) => [String(X.dati(id).nome || '').trim().toLowerCase(), id]));
        const agg = d.querySelector('[data-imp-agg]').checked;
        let nuove = 0, aggiornate = 0, persi = 0;
        for (const r of dati) {
          const nome = String(r[nomeI] ?? '').trim();
          if (!nome) continue;
          stato.textContent = tr('x.foglio.carta_di', { n: nuove + aggiornate + 1, m: dati.length });
          const metti = (dd) => dest.forEach((c, i) => { if (!c || i >= r.length) return; const v = valoreDaTesto(c, r[i], lib); if (String(r[i]).trim() && vuota(c, v) && c.tipo !== 'sino') persi++; scriviDati(dd, c, v); });
          const id = agg && perNome.get(nome.toLowerCase());
          if (id) { metti(X.modifica(id)); X.cambiata(id); aggiornate++; } else { perNome.set(nome.toLowerCase(), await X.nuova({ prepara: metti })); nuove++; }
        }
        // le opzioni di Scelta trovate nel file finiscono nella colonna
        for (const c of dest) if (c?.campo && c.valori && c.campo.valori !== c.valori) c.campo.valori = c.valori;
        X.salvaMazzo();
        fatte = nuove + aggiornate;
        X.toast(`${tr(nuove === 1 ? 'fg.importate1' : 'fg.importate', { n: nuove })}${aggiornate ? ` · ${tr(aggiornate === 1 ? 'fg.aggiornata' : 'fg.aggiornate', { n: aggiornate })}` : ''}${persi ? ` · ${tr(persi === 1 ? 'fg.persa' : 'fg.perse', { n: persi })}` : ''}`, persi > 0);
      } catch (e) { X.toast(tr('av.import_stop', { e: e.message }), true); }
      lavoro = false; d.close(); paint();
    });
  });
  const svuota = () => {
    const { r0, r1, c0, c1 } = rettangolo(), ids = righe(), cols = visibili();
    for (let r = r0; r <= r1; r++) for (let i = c0; i <= c1; i++) { const c = cols[i]; if (!c || c.ro || c.k === 'copie') continue; scrivi(ids[r], c, c.tipo === 'icone' || (c.tipo === 'elenco' && c.multipla) ? [] : c.tipo === 'sino' ? false : ''); rifaiCella(r, i); }
    destra();
  };
  const tasti = (ev) => {
    if (edit || (pop?.isConnected && pop.contains(ev.target))) return;
    const k = ev.key, ctrl = ev.ctrlKey || ev.metaKey;
    if (ctrl && k.toLowerCase() === 'c') { ev.preventDefault(); navigator.clipboard?.writeText(tsv()).catch(() => {}); X.toast(tr('d.celle_copiate')); return; }
    if (ctrl && k.toLowerCase() === 'a') { ev.preventDefault(); ancora = { r: 0, c: 0 }; att = { r: righe().length - 1, c: visibili().length - 1 }; segnaAttiva(); return; }
    if (ctrl) return;   // Ctrl+V arriva come evento «paste»
    const m = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[k];
    if (m) { ev.preventDefault(); muovi(...m, ev.shiftKey); return; }
    if (k === 'Tab') { ev.preventDefault(); muovi(0, ev.shiftKey ? -1 : 1); return; }
    if (k === 'Enter' || k === 'F2') { ev.preventDefault(); modifica(); return; }
    if (k === ' ' && visibili()[att.c]?.tipo === 'sino') { ev.preventDefault(); modifica(); return; }
    if (k === 'Delete' || k === 'Backspace') { ev.preventDefault(); svuota(); return; }
    if (k === 'Escape') { if (ancora || scelte.size) { ancora = null; scelte.clear(); paint(); } return; }
    if (k.length === 1 && !ev.altKey && ['testo', 'numero', 'json'].includes(visibili()[att.c]?.tipo)) { ev.preventDefault(); modifica(k); }
  };

  /* --- collegamenti --- */
  const collega = () => {
    const gr = griglia();
    box.querySelector('[data-fg-cerca]')?.addEventListener('input', (e) => { cerca = e.target.value; const pos = e.target.selectionStart; paint(); const i = box.querySelector('[data-fg-cerca]'); i.focus(); i.setSelectionRange(pos, pos); });
    box.querySelector('[data-togli-solo]')?.addEventListener('click', () => { X.togliSolo(); paint(); });
    box.querySelector('[data-togli-filtro]')?.addEventListener('click', () => { V.filtro = null; salvaVista(); paint(); });
    if (gr) {
      gr.addEventListener('keydown', tasti);
      // un'immagine che non si carica (file sparito, link rotto) torna al segnaposto di caricamento
      gr.addEventListener('error', (ev) => { if (ev.target.matches?.('.fg-mini')) ev.target.outerHTML = `<span class="fg-carica" title="${tr('d.immagine_non_trovata_caricane_un_altra')}">${IC(TIPI.immagine.ic, 14)}</span>`; }, true);
      gr.addEventListener('paste', (ev) => { if (edit) return; ev.preventDefault(); incolla(ev.clipboardData.getData('text/plain')); });
      gr.addEventListener('copy', (ev) => { if (edit) return; ev.preventDefault(); ev.clipboardData.setData('text/plain', tsv()); });
      gr.addEventListener('pointerdown', (ev) => {
        const td = ev.target.closest('[data-c]'), num = ev.target.closest('[data-num]');
        if (num) {
          const r = Number(num.dataset.num), id = righe()[r];
          if (ev.shiftKey && ultimaScelta !== null) { const [a, b] = [Math.min(ultimaScelta, r), Math.max(ultimaScelta, r)]; righe().slice(a, b + 1).forEach((x) => scelte.add(x)); }
          else if (ev.ctrlKey || ev.metaKey) { if (scelte.has(id)) scelte.delete(id); else scelte.add(id); }
          else scelte = scelte.size === 1 && scelte.has(id) ? new Set() : new Set([id]);
          ultimaScelta = r; att.r = r; ancora = null;
          box.querySelectorAll('.fg-tr[data-id]').forEach((tr) => tr.classList.toggle('scelta', scelte.has(tr.dataset.id)));
          segnaAttiva(); barraRighe(); return;
        }
        if (!td || ev.button !== 0) return;
        const r = Number(td.closest('[data-r]').dataset.r), i = Number(td.dataset.c);
        if (ev.shiftKey) { ancora ||= { ...att }; att = { r, c: i }; segnaAttiva(); return; }
        const gia = r === att.r && i === att.c && !ancora;
        att = { r, c: i }; ancora = null; segnaAttiva();
        if (td.classList.contains('t-sino') && ev.target.matches('input')) { ev.preventDefault(); modifica(); return; }
        if (gia && !td.classList.contains('t-testo') && !td.classList.contains('t-numero')) setTimeout(modifica, 0);
      });
      gr.addEventListener('dblclick', (ev) => { if (ev.target.closest('[data-c]') && !edit) modifica(); });
      // M58.3: trascinare il numero di riga sposta la carta nell'ordine del mazzo
      let daRiga = null;
      // .fg-tr è display: contents (nessun box): si misura la prima cella
      const zonaRiga = (ev, tr) => { const r = tr.firstElementChild.getBoundingClientRect(); return ev.clientY < r.top + r.height / 2 ? 'su' : 'giu'; };
      const pulisci = () => box.querySelectorAll('.fg-tr[data-drop]').forEach((x) => delete x.dataset.drop);
      gr.addEventListener('dragstart', (ev) => { const n = ev.target.closest?.('[data-num][draggable]'); if (!n) return; daRiga = righe()[Number(n.dataset.num)]; ev.dataTransfer.effectAllowed = 'move'; ev.dataTransfer.setData('application/x-reiner-riga', daRiga); n.closest('.fg-tr')?.classList.add('trascinata'); });
      gr.addEventListener('dragend', () => { daRiga = null; pulisci(); box.querySelectorAll('.fg-tr.trascinata').forEach((x) => x.classList.remove('trascinata')); });
      gr.addEventListener('dragover', (ev) => { if (!daRiga) return; const tr = ev.target.closest('.fg-tr[data-id]'); if (!tr || tr.dataset.id === daRiga) return; ev.preventDefault(); pulisci(); tr.dataset.drop = zonaRiga(ev, tr); });
      gr.addEventListener('drop', (ev) => {
        if (!daRiga) return;
        const tr = ev.target.closest('.fg-tr[data-id]'); ev.preventDefault(); pulisci();
        if (!tr || tr.dataset.id === daRiga) return;
        const chi = daRiga, o = X.ids().filter((x) => x !== chi);
        o.splice(o.indexOf(tr.dataset.id) + (zonaRiga(ev, tr) === 'su' ? 0 : 1), 0, chi);
        X.riordina(o); paint(); att.r = Math.max(0, righe().indexOf(chi)); segnaAttiva();
      });
      // trascinare un'immagine in una cella Immagine
      gr.addEventListener('dragover', (ev) => { if (ev.target.closest('.t-immagine') && ev.dataTransfer.types.includes('Files')) { ev.preventDefault(); ev.target.closest('.t-immagine').classList.add('sopra'); } });
      gr.addEventListener('dragleave', (ev) => ev.target.closest('.t-immagine')?.classList.remove('sopra'));
      gr.addEventListener('drop', (ev) => {
        const td = ev.target.closest('.t-immagine'), f = ev.dataTransfer.files[0];
        if (!td || !f) return;
        ev.preventDefault(); td.classList.remove('sopra');
        const r = Number(td.closest('[data-r]').dataset.r), i = Number(td.dataset.c);
        caricaIn(righe()[r], visibili()[i], r, i, f);
      });
      gr.querySelectorAll('[data-th-menu]').forEach((b) => b.addEventListener('click', () => menuColonna(Number(b.dataset.thMenu), b)));
      // M58.4: gemelli, l'intestazione sotto il mouse tratteggia il suo elemento sulla carta
      gr.querySelectorAll('[data-th]').forEach((th) => {
        const el = () => box.querySelectorAll(`[data-campo-col="${CSS.escape(visibili()[Number(th.dataset.th)]?.id || '')}"]`);
        th.addEventListener('pointerenter', () => el().forEach((x) => x.classList.add('hov')));
        th.addEventListener('pointerleave', () => el().forEach((x) => x.classList.remove('hov')));
      });
      gr.querySelector('[data-aggiungi-prop]').addEventListener('click', (ev) => aggiungiProprieta(ev.currentTarget));
      gr.querySelector('[data-aggiungi-carta]').addEventListener('click', async () => {
        try { const id = await X.nuova(); paint(); att = { r: Math.max(0, righe().indexOf(id)), c: Math.max(0, visibili().findIndex((c) => c.k === 'nome')) }; segnaAttiva(); griglia().focus(); modifica(); } catch (e) { X.toast(e.message, true); }
      });
      // bordo dell'intestazione: trascinare allarga la colonna
      gr.querySelectorAll('[data-bordo]').forEach((h) => h.addEventListener('pointerdown', (ev) => {
        ev.preventDefault(); ev.stopPropagation();
        const c = visibili()[Number(h.dataset.bordo)], x0 = ev.clientX, w0 = larg(c);
        h.setPointerCapture(ev.pointerId);
        const mv = (e) => { V.larghezze[c.id] = Math.max(80, Math.min(600, Math.round(w0 + e.clientX - x0))); gr.style.gridTemplateColumns = `48px ${visibili().map((x) => `${larg(x)}px`).join(' ')} 44px`; };
        h.addEventListener('pointermove', mv);
        h.addEventListener('pointerup', () => { h.removeEventListener('pointermove', mv); salvaVista(); paint(); }, { once: true });
      }));
    }
    const dv = box.querySelector('[data-divisorio]');
    dv?.addEventListener('pointerdown', (ev) => {
      ev.preventDefault();
      const fg = box.querySelector('.fg'), r = fg.getBoundingClientRect();
      dv.setPointerCapture(ev.pointerId);
      const mv = (e) => { V.dx = Math.max(320, Math.min(r.width * 0.6, Math.round(r.right - e.clientX))); fg.style.setProperty('--fg-dx', `${V.dx}px`); };
      dv.addEventListener('pointermove', mv);
      dv.addEventListener('pointerup', () => { dv.removeEventListener('pointermove', mv); salvaVista(); destra(); }, { once: true });
    });
    dv?.addEventListener('keydown', (ev) => { const d = { ArrowLeft: 20, ArrowRight: -20 }[ev.key]; if (!d) return; ev.preventDefault(); V.dx = Math.max(320, (V.dx || box.querySelector('[data-fg-dx]').offsetWidth) + d); box.querySelector('.fg').style.setProperty('--fg-dx', `${V.dx}px`); salvaVista(); });
  };
  // Esc chiude il popover anche se il fuoco è fuori dalla tabella
  const esc2 = (ev) => { if (!box.isConnected) { document.removeEventListener('keydown', esc2); return; } if (ev.key === 'Escape' && pop?.isConnected) griglia()?.focus(); };
  document.addEventListener('keydown', esc2);

  /* --- menu Vista e Pannello (li apre la barra in alto di carte.js) --- */
  const menuVista = (el) => {
    const cols = colonne(), nascosta = (c) => V.nascoste.includes(c.id);
    const p = apriPop(el, `<div class="fg-menu fg-menu-vista" role="menu">
      <span class="fg-menu-tit">${tr('d.mostra_come')}</span>
      ${[['tabella', tr('d.tabella')], ['galleria', tr('d.galleria')]].map(([k, n]) => `<button type="button" role="menuitemradio" aria-checked="${V.modo === k}" data-modo-v="${k}">${V.modo === k ? '✓' : '<span class="fg-ic-vuoto"></span>'}${n}</button>`).join('')}
      <hr><details><summary>${tr('d.ordina')}</summary>${cols.map((c) => `<button type="button" data-ordina="${esc(c.id)}">${V.ordina?.id === c.id ? (V.ordina.dir === 'desc' ? '↓' : '↑') : '<span class="fg-ic-vuoto"></span>'}${esc(c.nome)}</button>`).join('')}${V.ordina ? `<button type="button" data-ordina="">${tr('d.ordine_del_mazzo')}</button>` : ''}</details>
      <details><summary>${tr('d.filtra')}</summary><div class="fg-filtra"><select data-filtra-col aria-label="${tr('d.colonna')}">${cols.map((c) => `<option value="${esc(c.id)}"${V.filtro?.id === c.id ? ' selected' : ''}>${esc(c.nome)}</option>`).join('')}</select><input data-filtra-q placeholder="${tr('x.foglio.contiene_ph')}" value="${esc(V.filtro?.q || '')}" aria-label="${tr('d.contiene')}"></div></details>
      <details><summary>${tr('d.colonne')}</summary>${cols.map((c) => `<label class="fg-spunta"><input type="checkbox" data-col-vis="${esc(c.id)}"${nascosta(c) ? '' : ' checked'}${c.k === 'nome' && c.fonte === 'base' ? ' disabled' : ''}>${esc(c.nome)}</label>`).join('')}</details>
      <hr><label class="fg-spunta"><input type="checkbox" data-totali${V.totali ? ' checked' : ''}>${tr('d.riga_dei_totali')}</label>
      <span class="fg-menu-tit">${tr('d.altezza_righe')}</span><div class="seg fg-altezze">${[['compatta', tr('d.compatta')], ['normale', tr('d.normale')], ['alta', tr('d.alta')]].map(([k, n]) => `<button type="button" data-altezza="${k}" aria-pressed="${V.altezza === k}">${n}</button>`).join('')}</div></div>`, 260);
    const fai = () => { salvaVista(); paint(); };
    p.querySelectorAll('[data-modo-v]').forEach((b) => b.addEventListener('click', () => { V.modo = b.dataset.modoV; chiudiPop(); fai(); }));
    p.querySelectorAll('[data-ordina]').forEach((b) => b.addEventListener('click', () => { const k = b.dataset.ordina; V.ordina = !k ? null : V.ordina?.id === k && V.ordina.dir === 'asc' ? { id: k, dir: 'desc' } : { id: k, dir: 'asc' }; chiudiPop(); fai(); }));
    const fq = p.querySelector('[data-filtra-q]'), fc = p.querySelector('[data-filtra-col]');
    const filtra = () => { V.filtro = fq.value.trim() ? { id: fc.value, q: fq.value.trim() } : null; salvaVista(); };
    fq.addEventListener('keydown', (ev) => { ev.stopPropagation(); if (ev.key === 'Enter') { filtra(); chiudiPop(); paint(); } });
    fq.addEventListener('change', () => { filtra(); paint(); menuVista(el); });
    fc.addEventListener('change', () => { if (fq.value.trim()) { filtra(); paint(); menuVista(el); } });
    p.querySelectorAll('[data-col-vis]').forEach((i) => i.addEventListener('change', () => { V.nascoste = i.checked ? V.nascoste.filter((x) => x !== i.dataset.colVis) : [...V.nascoste, i.dataset.colVis]; salvaVista(); paint(); }));
    p.querySelector('[data-totali]').addEventListener('change', (e) => { V.totali = e.target.checked; fai(); });
    p.querySelectorAll('[data-altezza]').forEach((b) => b.addEventListener('click', () => { V.altezza = b.dataset.altezza; p.querySelectorAll('[data-altezza]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); fai(); }));
  };
  const menuPannello = (el) => {
    const voci = [['dettagli', tr('d.dettagli', { x: X.parola?.() || tr('fg.carta') })], ['codesigner', 'Co-designer'], ['note', tr('d.note')], ['strumenti', tr('d.barra_degli_strumenti')], ['cerca', tr('d.cerca')]];
    const p = apriPop(el, `<div class="fg-menu" role="menu">${voci.map(([k, n]) => `<label class="fg-spunta"><input type="checkbox" data-pan="${k}"${V.pannello[k] ? ' checked' : ''}>${n}</label>`).join('')}</div>`, 220);
    p.querySelectorAll('[data-pan]').forEach((i) => i.addEventListener('change', () => { V.pannello[i.dataset.pan] = i.checked; salvaVista(); paint(); if (i.dataset.pan === 'cerca' && i.checked) box.querySelector('[data-fg-cerca]')?.focus(); }));
  };

  paint();
  return {
    paint, menuVista, menuPannello, apriPop, chiudiPop, conferma,
    attiva: () => righe()[att.r],
    scegli: (id) => { const r = righe().indexOf(id); if (r >= 0) { att.r = r; segnaAttiva(); } },
    colonne, leggi, scrivi, importa,
  };
}

/** Il testo di un CSV o TSV (Excel, Google Sheets): virgolette, a capo dentro le celle, separatore indovinato. */
export function leggiTSV(t, sep) {
  t = String(t || '').replace(/\r\n?/g, '\n').replace(/\n$/, '');
  if (!t) return [];
  sep ||= t.split('\n')[0].includes('\t') ? '\t' : (t.split('\n')[0].match(/;/g) || []).length > (t.split('\n')[0].match(/,/g) || []).length ? ';' : t.includes('\t') || !/[,;]/.test(t) ? '\t' : ',';
  const out = [];
  let riga = [], cella = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (q) { if (ch === '"') { if (t[i + 1] === '"') { cella += '"'; i++; } else q = false; } else cella += ch; continue; }
    if (ch === '"' && cella === '') q = true;
    else if (ch === sep) { riga.push(cella); cella = ''; }
    else if (ch === '\n') { riga.push(cella); out.push(riga); riga = []; cella = ''; }
    else cella += ch;
  }
  riga.push(cella); out.push(riga);
  return out;
}
