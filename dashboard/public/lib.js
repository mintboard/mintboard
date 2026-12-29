// Helper puri, condivisi da browser (app.js), server (server.mjs) e test (test.mjs).
import { t as tr } from './lingua.js';
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// I valori di un disegno finiscono negli attributi SVG: in un gioco ricevuto, colori e misure potrebbero chiudere l'attributo e aprire un tag. I testi passano da esc()
const TESTI_DISEGNO = new Set(['id', 'testo', 'nome', 'etichetta', 'src', 'titolo', 'campo', 'valore', 'icona', 'immagine']);
export const valoriSicuri = (o) => (typeof o === 'string' ? o.replace(/["<>]/g, '') : Array.isArray(o) ? o.map(valoriSicuri)
  : o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'string' && TESTI_DISEGNO.has(k) ? v : valoriSicuri(v)])) : o);

export const slugify = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

export const oggi = () => new Date().toISOString().slice(0, 10);

// CSV con virgolette doppie (RFC 4180).
export function parseCSV(text) {
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((c) => c !== ''));
}

export const toCSV = (rows) => rows.map((r) => r.map((c) => (/[",\n\r]/.test(c ?? '') ? `"${String(c).replace(/"/g, '""')}"` : c ?? '')).join(',')).join('\n') + '\n';

// Tabella markdown: trova la prima tabella la cui intestazione inizia con `firstCol`.
const cells = (line) => line.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
export function findTable(text, firstCol) {
  const lines = text.split('\n');
  const start = lines.findIndex((l) => l.trim().startsWith('|') && cells(l)[0] === firstCol);
  if (start < 0) return null;
  let end = start + 2;
  while (end < lines.length && lines[end].trim().startsWith('|')) end++;
  return { lines, start, end, header: cells(lines[start]), rows: lines.slice(start + 2, end).map(cells) };
}
export function replaceTableRows(t, rows) {
  const out = [...t.lines];
  out.splice(t.start + 2, t.end - t.start - 2, ...rows.map((r) => `| ${r.map((c) => String(c ?? '').replace(/\|/g, '/').replace(/\n/g, ' ')).join(' | ')} |`));
  return out.join('\n');
}

export function frontmatter(text) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
  const data = {};
  if (m) for (const l of m[1].split(/\r?\n/)) { const i = l.indexOf(':'); if (i > 0) data[l.slice(0, i).trim()] = l.slice(i + 1).trim(); }
  return { data, body: m ? text.slice(m[0].length).trim() : text };
}

// Sezione markdown "## titolo" fino al prossimo "## ".
export function section(text, title) {
  const m = new RegExp(`^## ${title}\\s*$([\\s\\S]*?)(?=^## |(?![\\s\\S]))`, 'm').exec(text);
  return m ? m[1].replace(/<!--[\s\S]*?-->/g, '').trim() : '';
}

// Markdown minimale: titoli, elenchi, tabelle, citazioni, codice, enfasi, link.
// ![nome](componente:pezzi/meeple_re) = la figura di un componente del catalogo (digital/componenti/), anche nelle opzioni
// ![Valle del fiume](libreria:mappa/valle-del-fiume) = un asset di I miei asset: la card si completa nella pagina (app.js)
const FIGURE = [
  [/^componente:([a-z]+)\/([a-z0-9_\/-]+)$/, (n, a, b) => `<img class="comp comp-${a}" src="/componenti/${a}/${b}.png" alt="${n}" title="${n}" loading="lazy">`],
  [/^modello:([a-z0-9_-]+)$/, (n, a) => `<img class="comp comp-tavoli" src="/modelli/${a}.png" alt="${n}" title="${n}" loading="lazy">`],
  [/^libreria:([a-z]+)\/([a-z0-9_-]+)$/, (n, a, b) => `<span class="lib-fig" data-lib-fig="${a}/${b}"><b>${n}</b></span>`],
  [/^tema:([a-z0-9_-]+)$/, (n, a) => `<img class="comp comp-tavoli" src="/temi/${a}/ambiente.png" alt="${n}" title="${n}" loading="lazy" data-err="togli">`],
];
// Immagini e link in un passaggio solo, con i soli indirizzi qui sopra e http(s). I tag fatti si mettono da parte (\0n\0) e tornano
// alla fine: nessuna sostituzione dopo può entrare in un attributo e aprirlo.
const inline = (s) => {
  const tag = [], tieni = (h) => `\0${tag.push(h) - 1}\0`;
  return esc(s).replace(/\0/g, '')
  .replace(/(!?)\[([^\]]*)\]\(([^)\s]+)\)/g, (tutto, figura, nome, url) => {
    if (figura) { for (const [re, f] of FIGURE) { const m = re.exec(url); if (m) return tieni(f(nome, m[1], m[2])); } }
    return nome && /^https?:\/\//.test(url) ? `${figura}${tieni(`<a href="${url}" target="_blank" rel="noopener">`)}${nome}${tieni('</a>')}` : tutto;
  })
  .replace(/⟨([^⟩|]+)\|(?:meccanica|template):[a-z0-9-]+⟩/g, '<span class="gettone">$1</span>')   // gettone di /mechanics o /template
  .replace(/`([^`]+)`/g, '<code>$1</code>')
  .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
  .replace(/(^|[^*])\*([^*]+)\*/g, '$1<em>$2</em>')
  .replace(/\[\[([^\]]+)\]\]/g, '<span class="wikilink">$1</span>')
  .replace(/\0(\d+)\0/g, (_, i) => tag[i]);
};

export function md(text) {
  const lines = String(text ?? '').replace(/<!--[\s\S]*?-->/g, '').split(/\r?\n/);
  const out = []; let i = 0, domanda = '', inCarta = false;
  // ogni domanda dell'intervista (riga con ❓) diventa un riquadro, fino al separatore --- o alla domanda dopo
  const chiudi = () => { if (inCarta) { out.push('</section>'); inCarta = false; } };
  while (i < lines.length) {
    const l = lines[i];
    if (/^\s*-{3,}\s*$/.test(l)) { chiudi(); i++; continue; }
    if (/^\s*❓/.test(l)) {
      chiudi(); inCarta = true;
      const dm0 = /\*\*(D\d+)\b/.exec(l); if (dm0) domanda = dm0[1];
      out.push(`<section class="domanda"><p class="domanda-titolo">${inline(l.replace(/^\s*❓\s*/, ''))}</p>`);
      i++; continue;
    }
    if (/^\s*➡/.test(l)) { out.push(`<p class="consiglio"><b>${tr('x.lib.consiglio')}</b> ${inline(l.replace(/^\s*➡\s*(\*\*)?Consiglio:?(\*\*)?\s*/, ''))}</p>`); i++; continue; }
    // le domande dell'intervista si chiamano D1, D2…: le opzioni "- [ ] …" che seguono diventano bottoni
    const dm = /\*\*(D\d+)\b/.exec(l); if (dm) domanda = dm[1];
    if (/^```/.test(l)) { const buf = []; i++; while (i < lines.length && !/^```/.test(lines[i])) buf.push(lines[i++]); i++; out.push(`<pre><code>${esc(buf.join('\n'))}</code></pre>`); continue; }
    const h = /^(#{1,4})\s+(.*)/.exec(l);
    if (h) { out.push(`<h${h[1].length}>${inline(h[2])}</h${h[1].length}>`); i++; continue; }
    if (/^\s*\|/.test(l)) {
      const buf = []; while (i < lines.length && /^\s*\|/.test(lines[i])) buf.push(cells(lines[i++]));
      const [head, , ...body] = buf;
      out.push(`<div class="table-wrap"><table><thead><tr>${head.map((c) => `<th>${inline(c)}</th>`).join('')}</tr></thead><tbody>${body.map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
      continue;
    }
    if (/^>\s?/.test(l)) { const buf = []; while (i < lines.length && /^>\s?/.test(lines[i])) buf.push(lines[i++].replace(/^>\s?/, '')); out.push(`<blockquote>${buf.map(inline).join('<br>')}</blockquote>`); continue; }
    if (/^\s*([-*]|\d+\.)\s+/.test(l)) {
      const ordered = /^\s*\d+\./.test(l); const buf = [];
      while (i < lines.length && /^\s*([-*]|\d+\.)\s+/.test(lines[i])) buf.push(lines[i++].replace(/^\s*([-*]|\d+\.)\s+/, ''));
      const tag = ordered ? 'ol' : 'ul';
      const scelta = (b) => /^\[[ xX]?\]\s+/.test(b);
      if (buf.every(scelta)) { out.push(`<div class="scelte" role="group">${buf.map((b) => { const t = b.replace(/^\[[ xX]?\]\s+/, '');
        // nella risposta composta l'immagine diventa il suo id: "Re (meeple_re)"
        const ids = [...t.matchAll(/!\[[^\]]*\]\((?:componente:[a-z]+\/(?:[a-z0-9_-]+\/)*|modello:|tema:)([a-z0-9_-]+)\)/g)].map((x) => x[1]);
        const v = t.replace(/!\[[^\]]*\]\((?:componente|modello|tema):[^)]*\)\s*/g, '').trim() + (ids.length ? ` (${ids.join(', ')})` : '');
        // un'opzione con la figura di un componente si sceglie davvero: scrive aspetto.json del gioco (M1)
        const fig = /!\[[^\]]*\]\((?:componente:(carte|plance)\/([a-z0-9_-]+)|componente:mazzi\/anteprime\/([a-z0-9_-]+)|tema:([a-z0-9_-]+)|componente:tabelloni\/anteprime\/([a-z0-9_-]+))\)/.exec(t);
        const comp = fig ? (fig[1] ? `${fig[1]}.stile:${fig[2]}` : fig[3] ? `carte.mazzo:${fig[3]}` : fig[5] ? `tabellone.modello:${fig[5]}` : `tema:${fig[4]}`) : '';
        const bottone = `<button type="button" class="scelta" aria-pressed="false" data-d="${esc(domanda)}" data-v="${esc(v)}"${comp ? ` data-componente="${esc(comp)}"` : ''}>${inline(t)}</button>`;
        // un mazzo si può anche ispezionare (tutte le carte): card di scelta con il pulsante accanto
        return fig?.[3] ? `<div class="scelta-card">${bottone}<button type="button" class="btn small" data-isp-chat="${esc(fig[3])}">${tr('x.lib.ispeziona')}</button></div>` : bottone; }).join('')}</div>`); continue; }
      out.push(`<${tag}>${buf.map((b) => `<li>${inline(b)}</li>`).join('')}</${tag}>`); continue;
    }
    if (!l.trim() || /^\s*[-*]\s*$/.test(l)) { i++; continue; }
    const buf = []; while (i < lines.length && lines[i].trim() && !/^(#|>|```|\s*\||\s*([-*]|\d+\.)\s|\s*❓|\s*➡|\s*-{3,}\s*$)/.test(lines[i])) buf.push(lines[i++]);
    if (!buf.length) { i++; continue; }
    out.push(`<p>${buf.map(inline).join(' ')}</p>`);
  }
  chiudi();
  return out.join('\n');
}

/* ---------- M14: la bozza dell'editor delle caselle (giochi/<g>/caselle-bozza.json) ---------- */
// In pixel nel suo contenitore; Applica la traduce nelle frazioni di aspetto.json (modello M13).
export const TIPI_EFFETTO = ['prendi', 'paga', 'scambia', 'muovi', 'fermo', 'ancora', 'pesca', 'punti'];
export const SOLO_PERCORSO = ['muovi', 'fermo', 'ancora']; export const nomeEffetto = (k) => ({ prendi: tr('x.lib.ef_prendi'), paga: tr('x.lib.ef_paga'), scambia: tr('x.lib.ef_scambia'), muovi: tr('x.lib.ef_muovi'), fermo: tr('x.lib.ef_fermo'), ancora: tr('x.lib.ef_ancora'), pesca: tr('x.lib.ef_pesca'), punti: tr('x.lib.ef_punti') }[k] || k); export const nomeForma = (f) => ({ quadrato: tr('x.lib.quadrato'), cerchio: tr('x.lib.cerchio'), triangolo: tr('x.lib.triangolo'), rettangolo: tr('x.lib.rettangolo') }[f] || f);

export const bozzaVuota = () => ({
  contenitori: [{ id: 'tabellone', nome: 'Tabellone comune', w: 960, h: 600 }, { id: 'plancia', nome: 'Plancia del giocatore', w: 640, h: 400 }],
  caselle: [], tratte: [], percorsi: [], risorse: [], partita: { lavoratori: 2, round: 4 }, modificata: '', applicata: '',
});

/** Gli effetti di una casella diventano l'azione del motore: {prendi, paga, punti, muovi, fermo, ancora, pesca}. */
export function azioneDaEffetti(effetti = []) {
  const az = {};
  const somma = (k, r, n) => { if (!r || !n) return; az[k] = az[k] || {}; az[k][r] = (az[k][r] || 0) + Number(n); };
  for (const e of effetti) {
    if (e.tipo === 'prendi') somma('prendi', e.risorsa, e.n);
    else if (e.tipo === 'paga') somma('paga', e.risorsa, e.n);
    else if (e.tipo === 'scambia') { somma('paga', e.risorsa, e.n); somma('prendi', e.risorsa2, e.n2); }
    else if (e.tipo === 'punti') az.punti = (az.punti || 0) + Number(e.n || 0);
    else if (e.tipo === 'muovi') az.muovi = (az.muovi || 0) + Number(e.n || 0) * (e.indietro ? -1 : 1);
    else if (e.tipo === 'fermo') az.fermo = (az.fermo || 0) + Number(e.n || 0);
    else if (e.tipo === 'ancora') az.ancora = true;
    else if (e.tipo === 'pesca') { az.pesca = az.pesca || {}; az.pesca[e.mazzo || 'mazzo'] = (az.pesca[e.mazzo || 'mazzo'] || 0) + Number(e.n || 0); }
  }
  return az;
}

/** Le righe dell'azione come le mostra la tela: "+3 legna", "2 legna → 1 pane", "avanti 3", "+2 punti". */
export function righeEffetti(effetti = []) {
  return effetti.map((e) => ({
    prendi: `+${e.n ?? '?'} ${e.risorsa || '?'}`, paga: `−${e.n ?? '?'} ${e.risorsa || '?'}`,
    scambia: `${e.n ?? '?'} ${e.risorsa || '?'} → ${e.n2 ?? '?'} ${e.risorsa2 || '?'}`,
    muovi: `${e.indietro ? tr('x.lib.indietro') : tr('x.lib.avanti')} ${e.n ?? '?'}`, fermo: tr(Number(e.n) === 1 ? 'x.lib.salta1' : 'x.lib.salta', { n: e.n ?? '?' }), ancora: tr('x.lib.ritira'), pesca: tr('x.lib.pesca', { n: e.n ?? '?' }), punti: tr('x.lib.punti', { s: Number(e.n) >= 0 ? '+' : '', n: e.n ?? '?' }),
  }[e.tipo] || ''));
}

export const percorsoDi = (b, id) => (b.percorsi || []).find((p) => p.caselle.includes(id));

/** Conti, avvisi (non bloccano) ed errori (bloccano Applica), ognuno con la casella da mostrare. */
export function controllaBozza(b) {
  const ids = new Set(b.caselle.map((c) => c.id));
  const nome = (c) => { const p = percorsoDi(b, c.id); return c.nome || righeEffetti(c.effetti)[0] || (p ? `${tr('x.lib.del_percorso', { f: nomeForma(c.forma), n: (p.da || 0) + p.caselle.indexOf(c.id) })}` : tr('x.lib.senza_nome', { f: nomeForma(c.forma) })); };
  const avvisi = [], errori = [];
  const senza = b.caselle.filter((c) => !(c.effetti || []).length);
  for (const c of senza) avvisi.push({ testo: tr('x.lib.senza_azione', { x: nome(c) }), id: c.id });
  for (const t of b.tratte) if (!ids.has(t.da) || !ids.has(t.a)) errori.push({ testo: tr('x.lib.tratta_capo'), id: ids.has(t.da) ? t.da : t.a, tratta: t.id });
  for (const p of b.percorsi) if (p.caselle.filter((id) => ids.has(id)).length < 2) errori.push({ testo: tr('x.lib.percorso_uno', { x: p.nome || tr('x.lib.senza_nome_p') }), id: p.caselle[0] });
  for (const c of b.caselle) {
    for (const e of c.effetti || []) {
      if (SOLO_PERCORSO.includes(e.tipo) && !percorsoDi(b, c.id)) errori.push({ testo: tr('x.lib.solo_percorso', { x: nome(c), e: nomeEffetto(e.tipo) }), id: c.id });
      const vuota = (v) => v === '' || v === undefined || v === null || Number.isNaN(Number(v));
      if (!['punti', 'ancora'].includes(e.tipo) && (vuota(e.n) || Number(e.n) === 0)) errori.push({ testo: tr('x.lib.quantita_vuota', { x: nome(c) }), id: c.id });
      if (e.tipo === 'scambia' && (vuota(e.n2) || !e.risorsa2)) errori.push({ testo: tr('x.lib.scambio_cosa', { x: nome(c) }), id: c.id });
      if (['prendi', 'paga', 'scambia'].includes(e.tipo) && !e.risorsa) errori.push({ testo: tr('x.lib.manca_risorsa', { x: nome(c) }), id: c.id });
    }
  }
  let celle = 0, numeri = 0;
  const terreni = new Set();
  const effettiGriglia = [];
  for (const k of b.contenitori.filter((x) => x.modo === 'griglia')) {
    const accese = celleAccese(k);
    celle += accese.length;
    const senzaT = accese.filter((c) => !k.celle?.[c]?.terreno);
    if (senzaT.length) avvisi.push({ testo: tr(senzaT.length === 1 ? 'x.lib.senza_terreno1' : 'x.lib.senza_terreno', { n: senzaT.length, k: k.nome }), cella: [k.id, senzaT[0]] });
    for (const c of accese) { const x = k.celle?.[c] || {}; if (x.terreno) terreni.add(x.terreno); if (x.numero !== undefined && x.numero !== '') numeri++; effettiGriglia.push(...(x.effetti || [])); }
  }
  let regioni = 0;
  const equilibrio = [];
  for (const k of b.contenitori.filter((x) => x.modo === 'territori' && x.territori?.regioni?.length)) {
    regioni += k.territori.regioni.length;
    const senzaG = k.territori.regioni.filter((r) => !r.gruppo);
    if (senzaG.length) avvisi.push({ testo: tr(senzaG.length === 1 ? 'x.lib.senza_gruppo1' : 'x.lib.senza_gruppo', { n: senzaG.length, k: k.nome }), regione: [k.id, senzaG[0].id] });
    for (const riga of rapportoEquilibrio(k.territori, b.partita?.giocatori || 4).righe) if (riga.stato === 'sistema') equilibrio.push({ testo: tr('x.lib.equilibrio_frase', { x: riga.frase }), regione: [k.id, riga.regioni[0]] });
  }
  const risorse = [...new Set([...b.caselle.flatMap((c) => c.effetti || []), ...effettiGriglia].flatMap((e) => [e.risorsa, e.risorsa2]).filter(Boolean))];
  const contenitori = new Set([...b.caselle.map((c) => c.contenitore || 'tabellone'), ...b.contenitori.filter((x) => x.modo === 'griglia' && celleAccese(x).length).map((x) => x.id)]).size;
  return { conti: { caselle: b.caselle.length, tratte: b.tratte.length, percorsi: b.percorsi.length, contenitori: contenitori + b.contenitori.filter((x) => x.modo === 'territori' && x.territori?.regioni?.length).length, celle, terreni: terreni.size, numeri, regioni }, avvisi, errori, risorse, equilibrio };
}

/** La bozza dentro aspetto.json: caselle, tratte e partita (gli altri campi restano). */
export function bozzaInAspetto(b, aspetto = {}) {
  const dim = Object.fromEntries(b.contenitori.map((k) => [k.id, k]));
  const r2 = (x) => Math.round(x * 1000) / 1000;
  const caselle = b.caselle.map((c) => {
    const k = dim[c.contenitore || 'tabellone'] || b.contenitori[0];
    const p = percorsoDi(b, c.id);
    const out = { id: c.id, forma: c.forma, x: r2((c.x + c.w / 2) / k.w), y: r2((c.y + c.h / 2) / k.h), l: r2(c.w / k.w), h: r2(c.h / k.h),
      contenitore: c.contenitore || 'tabellone', nome: c.nome || '', azione: azioneDaEffetti(c.effetti), posti: Number(c.posti ?? 1) };
    if (p) out.ordine = (p.da || 0) + p.caselle.indexOf(c.id);
    if (c.chi && c.chi !== 'tutti') out.chi = c.chi;
    if (c.una_volta) out.una_volta = true;
    if (c.illimitato) out.illimitato = true;
    if (c.colore) out.colore = c.colore;   // M33.3: il colore della casella e il suo significato (la legenda sul tavolo)
    if (c.significato) out.significato = c.significato;
    return out;
  });
  const griglie = {};
  for (const k of b.contenitori.filter((x) => x.modo === 'griglia')) {
    const gr = k.griglia || grigliaPredefinita();
    const geo = geometriaGriglia(gr, k.w, k.h);
    const accese = celleAccese(k);
    const esistenti = new Set(accese);
    const id = (c) => `g-${k.id}-${c}`;
    const ordineTerreni = (k.terreni || []).map((x) => x.nome);
    for (const c of accese) {
      const x = k.celle?.[c] || {}, g = geo[c];
      const xs = g.pts.map((p) => p[0]), ys = g.pts.map((p) => p[1]);
      const cel = { id: id(c), chiave: c, forma: 'poligono', poligono: g.pts.map(([px, py]) => [r2(px / k.w), r2(py / k.h)]), x: r2(g.c[0] / k.w), y: r2(g.c[1] / k.h),
        l: r2((Math.max(...xs) - Math.min(...xs)) / k.w), h: r2((Math.max(...ys) - Math.min(...ys)) / k.h), contenitore: k.id, nome: '', azione: azioneDaEffetti(x.effetti), posti: Number(x.posti ?? 0),
        vicini: viciniGriglia(gr, c, esistenti, k.lati_chiusi).map(id) };
      if (x.terreno) { cel.terreno = x.terreno; cel.tono = ordineTerreni.indexOf(x.terreno); }
      if (x.numero !== undefined && x.numero !== '') cel.numero = Number(x.numero);
      if (x.partenza) cel.partenza = Number(x.partenza);
      caselle.push(cel);
    }
    griglie[k.id] = { griglia: gr, terreni: k.terreni || [], lati_chiusi: k.lati_chiusi || [], w: k.w, h: k.h };
  }
  const territori = {};
  for (const k of b.contenitori.filter((x) => x.modo === 'territori' && x.territori?.regioni?.length)) {
    const tt = k.territori, v = viciniTerritori(tt);
    const id = (r) => `t-${k.id}-${r}`;
    // i toni partono dal secondo grigio (L 86): il bianco resta per le regioni senza gruppo
    const toni = Object.fromEntries((tt.gruppi || []).map((g, i) => [g.id, (i % 5) + 1]));
    // le coordinate in frazioni dei contorni della mappa (la zona del motore la scala tenendo la proporzione)
    const vv = Object.values(tt.vertici);
    const bx0 = Math.min(...vv.map((p) => p[0])), by0 = Math.min(...vv.map((p) => p[1])), bw = (Math.max(...vv.map((p) => p[0])) - bx0) || 1, bh = (Math.max(...vv.map((p) => p[1])) - by0) || 1;
    const fx = (x) => r2((x - bx0) / bw), fy = (y) => r2((y - by0) / bh);
    for (const r of tt.regioni) {
      const anelli = r.anelli.map((an) => an.map((vid) => [fx(tt.vertici[vid][0]), fy(tt.vertici[vid][1])]));
      const xs = anelli.flat().map((p) => p[0]), ys = anelli.flat().map((p) => p[1]);
      const [cx, cy] = centroRegione(tt, r);
      const cel = { id: id(r.id), regione: r.id, forma: 'poligono', poligono: anelli[0], poligoni: anelli, x: fx(cx), y: fy(cy), l: r2(Math.max(...xs) - Math.min(...xs)), h: r2(Math.max(...ys) - Math.min(...ys)),
        contenitore: k.id, nome: r.nome || '', azione: {}, posti: 0, vicini: [...v[r.id]].map(id), gruppo: r.gruppo || '', tono: toni[r.gruppo] ?? -1 };
      if (r.partenza) cel.partenza = Number(r.partenza);
      if (r.produce?.risorsa) cel.produce = { [r.produce.risorsa]: Number(r.produce.n || 1) };
      caselle.push(cel);
    }
    territori[k.id] = { ...tt, w: k.w, h: k.h, proporzione: r2(bw / bh) };
  }
  const tratte = b.tratte.map((t) => ({ da: t.da, a: t.a, posti: Number(t.posti || 0), ...(t.colore ? { colore: t.colore } : {}), ...(t.costo?.n ? { costo: azioneDaEffetti([t.costo]) } : {}), senso: t.senso || 'doppio' }));
  const vince = b.percorsi.some((p) => p.vince !== false);
  // con una griglia e senza spazi per i meeple il gioco è di posa: un pezzo su una cella libera, a turno
  const tipo = b.percorsi.length && vince && !caselle.some((c) => c.posti > 0 && c.ordine === undefined) ? 'percorso'
    : Object.keys(territori).length ? 'territori'
    : Object.keys(griglie).length && !caselle.some((c) => c.posti > 0) ? 'posa' : 'lavoratori';
  const partita = { ...(aspetto.partita || {}), ...(b.partita || {}), tipo };
  if (tipo === 'percorso') { delete partita.lavoratori; delete partita.round; for (const c of caselle) if (!c.posti) delete c.posti; }   // lì non vogliono dire niente, e il controllo dei dati le rifiuta
  const out = { ...aspetto, caselle, tratte, partita, griglie, territori };
  if (!Object.keys(griglie).length) delete out.griglie;
  if (!Object.keys(territori).length) delete out.territori;
  // i gruppi dei territori con il loro bonus: le regole li leggono da qui
  else { out.partita.gruppi = Object.values(territori).flatMap((tt) => tt.gruppi || []); out.partita.round = Number(b.partita?.round_territori || 12); out.partita.proporzione = Object.values(territori)[0].proporzione; }
  // le risorse nuove entrano con un aspetto neutro (la vestizione le colora)
  out.risorse = { ...(aspetto.risorse || {}) };
  for (const r of controllaBozza(b).risorse) if (!out.risorse[r]) out.risorse[r] = { etichetta: r };   // il prototipo scrive il nome finché il tema non dà l'icona
  return out;
}

/** Le caselle già in aspetto.json tornano bozza (per modificare un gioco applicato o scritto dal co-designer). */
export function aspettoInBozza(aspetto = {}) {
  const b = bozzaVuota();
  const dim = Object.fromEntries(b.contenitori.map((k) => [k.id, k]));
  const effetti = (az = {}) => [
    ...Object.entries(az.paga || {}).map(([r, n]) => ({ tipo: 'paga', n, risorsa: r })),
    ...Object.entries(az.prendi || {}).map(([r, n]) => ({ tipo: 'prendi', n, risorsa: r })),
    ...(az.punti !== undefined ? [{ tipo: 'punti', n: az.punti }] : []),
    ...(az.muovi ? [{ tipo: 'muovi', n: Math.abs(az.muovi), indietro: az.muovi < 0 }] : []),
    ...(az.fermo ? [{ tipo: 'fermo', n: az.fermo }] : []),
    ...(az.ancora ? [{ tipo: 'ancora' }] : []),
  ];
  for (const [cid, gdef] of Object.entries(aspetto.griglie || {})) {
    const k = b.contenitori.find((x) => x.id === cid);
    if (!k) continue;
    Object.assign(k, { modo: 'griglia', griglia: gdef.griglia, terreni: gdef.terreni, lati_chiusi: gdef.lati_chiusi, w: gdef.w || k.w, h: gdef.h || k.h, celle: {} });
    const accese = new Set((aspetto.caselle || []).filter((c) => c.contenitore === cid && c.chiave).map((c) => c.chiave));
    for (const ch of chiaviGriglia(gdef.griglia)) if (!accese.has(ch)) k.celle[ch] = { spenta: true };
    for (const c of (aspetto.caselle || []).filter((x) => x.contenitore === cid && x.chiave)) {
      k.celle[c.chiave] = { ...(c.terreno ? { terreno: c.terreno } : {}), ...(c.numero !== undefined ? { numero: c.numero } : {}), ...(c.partenza ? { partenza: c.partenza } : {}), posti: c.posti || 0, effetti: effetti(c.azione) };
    }
  }
  for (const [cid, tt] of Object.entries(aspetto.territori || {})) {
    const k = b.contenitori.find((x) => x.id === cid);
    if (k) Object.assign(k, { modo: 'territori', territori: { vertici: tt.vertici, regioni: tt.regioni, mare: tt.mare || [], gruppi: tt.gruppi || [] }, w: tt.w || k.w, h: tt.h || k.h });
  }
  b.caselle = (aspetto.caselle || []).filter((c) => !c.chiave && !c.regione).map((c, i) => {
    const k = dim[c.contenitore || 'tabellone'] || dim.tabellone;
    const w = (c.l ?? 0.16) * k.w, h = (c.h ?? 0.2) * k.h;
    return { id: c.id || `c${i}`, forma: c.forma || 'quadrato', x: (c.x ?? 0.5) * k.w - w / 2, y: (c.y ?? 0.5) * k.h - h / 2, w, h,
      contenitore: c.contenitore || 'tabellone', nome: c.nome || '', effetti: effetti(c.azione), posti: c.posti ?? (aspetto.partita?.tipo === 'percorso' ? 0 : 1), chi: c.chi || 'tutti', una_volta: Boolean(c.una_volta), ...(c.illimitato ? { illimitato: true } : {}),
      ...(c.colore ? { colore: c.colore } : {}), ...(c.significato ? { significato: c.significato } : {}) };
  });
  b.tratte = (aspetto.tratte || []).map((t, i) => ({ id: `t${i}`, da: t.da, a: t.a, posti: t.posti || 0, colore: t.colore || '', senso: t.senso || 'doppio' }));
  for (const c of aspetto.caselle || []) for (const altro of c.collegamenti || []) b.tratte.push({ id: `t${b.tratte.length}`, da: c.id, a: altro, posti: 0, senso: 'doppio' });
  const conOrdine = (aspetto.caselle || []).filter((c) => c.ordine !== undefined).sort((x, y) => x.ordine - y.ordine);
  if (conOrdine.length) b.percorsi = [{ id: 'p0', nome: 'Percorso', caselle: conOrdine.map((c) => c.id), anello: false, vince: aspetto.partita?.tipo === 'percorso', ...(conOrdine[0].ordine ? { da: conOrdine[0].ordine } : {}) }];
  b.risorse = Object.keys(aspetto.risorse || {});
  b.partita = { lavoratori: aspetto.partita?.lavoratori ?? 2, round: aspetto.partita?.round ?? 4 };
  return b;
}

/* ---------- M15: il modo Griglia (richiesta 19). Esagoni, quadrati, settori circolari ---------- */
// La griglia vive nel contenitore: {modo: 'griglia', griglia: {forma, punta, taglio, lato, colonne, righe, vicini8, anelli,
// spicchi, centro}, celle: {chiave: {terreno, numero, effetti, posti, partenza, spenta, bloccata}}, terreni: [{nome, quanti}],
// lati_chiusi: ['a|b']}. Le chiavi: esagoni "q,r" (assiali), quadrati "x,y", settori "anello,spicchio".
export const grigliaPredefinita = () => ({ forma: 'esagoni', punta: true, taglio: 'esagono', lato: 2, colonne: 13, righe: 9, vicini8: false, anelli: 3, spicchi: 6, centro: true });
const R3 = Math.sqrt(3);

/** Tutte le chiavi della griglia (accese e spente), nella forma e nel taglio scelti. */
export function chiaviGriglia(gr) {
  const out = [];
  if (gr.forma === 'esagoni') {
    if (gr.taglio === 'esagono') {
      const R = Math.max(1, gr.lato | 0);
      for (let q = -R; q <= R; q++) for (let r = Math.max(-R, -q - R); r <= Math.min(R, -q + R); r++) out.push(`${q},${r}`);
    } else {
      // rombo / rettangolo e libero: colonne × righe in coordinate sfalsate, convertite in assiali
      for (let row = 0; row < gr.righe; row++) for (let col = 0; col < gr.colonne; col++) {
        const q = gr.punta ? col - Math.floor(row / 2) : col, r = gr.punta ? row : row - Math.floor(col / 2);
        out.push(`${q},${r}`);
      }
    }
  } else if (gr.forma === 'quadrati') {
    for (let y = 0; y < gr.righe; y++) for (let x = 0; x < gr.colonne; x++) out.push(`${x},${y}`);
  } else {
    if (gr.centro) out.push('0,0');
    for (let a = gr.centro ? 1 : 0; a < gr.anelli + (gr.centro ? 1 : 0); a++) for (let k = 0; k < gr.spicchi; k++) out.push(`${a},${k}`);
  }
  return out;
}

/** I vicini di una cella, dalla forma (i lati chiusi tolgono il collegamento). */
export function viciniGriglia(gr, chiave, esistenti, chiusi = []) {
  const [a, b] = chiave.split(',').map(Number);
  let cand = [];
  if (gr.forma === 'esagoni') cand = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, -1], [-1, 1]].map(([dq, dr]) => `${a + dq},${b + dr}`);
  else if (gr.forma === 'quadrati') {
    cand = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    if (gr.vicini8) cand.push([1, 1], [1, -1], [-1, 1], [-1, -1]);
    cand = cand.map(([dx, dy]) => `${a + dx},${b + dy}`);
  } else {
    const S = gr.spicchi, primo = gr.centro ? 1 : 0;
    if (gr.centro && a === 0) cand = Array.from({ length: S }, (_, k) => `1,${k}`);
    else {
      cand = [`${a},${(b + 1) % S}`, `${a},${(b + S - 1) % S}`, `${a + 1},${b}`];
      cand.push(a === primo ? (gr.centro ? '0,0' : '') : `${a - 1},${b}`);
    }
  }
  const chiuso = new Set(chiusi);
  return cand.filter((k) => k && esistenti.has(k) && k !== chiave && !chiuso.has(latoChiave(chiave, k)));
}
export const latoChiave = (a, b) => [a, b].sort().join('|');

/** La geometria: per ogni cella il centro e il poligono, in pixel, adattati al contenitore con un margine. */
export function geometriaGriglia(gr, w, h, margine = 32) {
  const chiavi = chiaviGriglia(gr);
  const grezzo = {};
  for (const k of chiavi) {
    const [a, b] = k.split(',').map(Number);
    if (gr.forma === 'esagoni') {
      const c = gr.punta ? [R3 * (a + b / 2), 1.5 * b] : [1.5 * a, R3 * (b + a / 2)];
      const pts = Array.from({ length: 6 }, (_, i) => { const ang = Math.PI / 180 * (60 * i + (gr.punta ? 30 : 0)); return [c[0] + Math.cos(ang), c[1] + Math.sin(ang)]; });
      grezzo[k] = { c, pts };
    } else if (gr.forma === 'quadrati') {
      grezzo[k] = { c: [a + 0.5, b + 0.5], pts: [[a, b], [a + 1, b], [a + 1, b + 1], [a, b + 1]] };
    } else {
      const S = gr.spicchi;
      if (gr.centro && a === 0) { grezzo[k] = { c: [0, 0], pts: Array.from({ length: 24 }, (_, i) => [Math.cos(i * Math.PI / 12), Math.sin(i * Math.PI / 12)]) }; continue; }
      const r0 = a, r1 = a + 1, a0 = (2 * Math.PI * b) / S - Math.PI / 2, a1 = (2 * Math.PI * (b + 1)) / S - Math.PI / 2, n = 10;
      const pts = [];
      for (let i = 0; i <= n; i++) { const t = a0 + ((a1 - a0) * i) / n; pts.push([Math.cos(t) * r1, Math.sin(t) * r1]); }
      for (let i = n; i >= 0; i--) { const t = a0 + ((a1 - a0) * i) / n; pts.push([Math.cos(t) * r0, Math.sin(t) * r0]); }
      const am = (a0 + a1) / 2, rm = (r0 + r1) / 2;
      grezzo[k] = { c: [Math.cos(am) * rm, Math.sin(am) * rm], pts };
    }
  }
  const tutti = Object.values(grezzo).flatMap((g) => g.pts);
  const minX = Math.min(...tutti.map((p) => p[0])), maxX = Math.max(...tutti.map((p) => p[0]));
  const minY = Math.min(...tutti.map((p) => p[1])), maxY = Math.max(...tutti.map((p) => p[1]));
  const s = Math.min((w - 2 * margine) / (maxX - minX || 1), (h - 2 * margine) / (maxY - minY || 1));
  const ox = (w - (maxX - minX) * s) / 2 - minX * s, oy = (h - (maxY - minY) * s) / 2 - minY * s;
  const out = {};
  for (const [k, g] of Object.entries(grezzo)) out[k] = { c: [g.c[0] * s + ox, g.c[1] * s + oy], pts: g.pts.map(([x, y]) => [x * s + ox, y * s + oy]), s };
  return out;
}

/** Le celle accese (non spente) della griglia di un contenitore. */
export const celleAccese = (k) => chiaviGriglia(k.griglia || grigliaPredefinita()).filter((c) => !k.celle?.[c]?.spenta);

/**
 * Distribuisci: mescola terreni e numeri sulle celle accese non bloccate, secondo le quantità e le regole attive.
 * regole: {seiOtto: true (6 e 8 mai vicini), deserto: 'nome del terreno senza numero'}. numeri: [2, 3, 3, …].
 * Restituisce {celle, avviso}: avviso se le regole non si possono rispettare (dopo 400 tentativi).
 */
export function distribuisci(k, numeri = [], regole = {}, caso = Math.random) {
  const gr = k.griglia;
  const accese = celleAccese(k);
  const libere = accese.filter((c) => !k.celle?.[c]?.bloccata);
  const sacco = [];
  for (const t of k.terreni || []) for (let i = 0; i < (t.quanti || 0); i++) sacco.push(t.nome);
  if (sacco.length < libere.length) return { celle: k.celle, avviso: tr('x.lib.servono_terreni', { n: libere.length, m: sacco.length }) };
  const mescola = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(caso() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const esistenti = new Set(accese);
  for (let tentativo = 0; tentativo < 400; tentativo++) {
    const celle = JSON.parse(JSON.stringify(k.celle || {}));
    const terreni = mescola([...sacco]).slice(0, libere.length);
    libere.forEach((c, i) => { celle[c] = { ...(celle[c] || {}), terreno: terreni[i] }; delete celle[c].numero; });
    const conNumero = accese.filter((c) => !celle[c]?.bloccata && celle[c]?.terreno !== regole.deserto);
    const nums = mescola([...numeri]);
    if (numeri.length && nums.length < conNumero.length) return { celle: k.celle, avviso: tr('x.lib.servono_numeri', { n: conNumero.length, m: numeri.length }) };
    conNumero.forEach((c, i) => { if (numeri.length) celle[c].numero = nums[i]; });
    const caldo = (c) => [6, 8].includes(Number(celle[c]?.numero));
    const ok = !regole.seiOtto || !accese.some((c) => caldo(c) && viciniGriglia(gr, c, esistenti).some(caldo));
    if (ok) return { celle, avviso: '' };
  }
  return { celle: k.celle, avviso: tr('x.lib.sei_otto') };
}

/** I numeri di Catan: 2-12 senza il 7, quanti ne servono per n celle. */
export const numeriCatan = (n) => { const base = [2, 3, 3, 4, 4, 5, 5, 6, 6, 8, 8, 9, 9, 10, 10, 11, 11, 12]; const out = []; while (out.length < n) out.push(...base); return out.slice(0, n); };

/**
 * Il modo dell'editor consigliato dalle meccaniche del gioco (id come "hexagon-grid", "worker-placement") e dal testo
 * di meccaniche.md: {modo: 'griglia' | 'territori' | 'libere' | 'nessuno', motivo}. "nessuno" = gioco di sole carte.
 */
export function consiglioModo(meccaniche = [], testo = '') {
  const t = `${meccaniche.join(' ')} ${testo}`.toLowerCase();
  const ha = (re) => re.test(t);
  if (ha(/hexagon|esagon|tile-placement|tessere|grid-movement|square-grid|griglia|catan|terraform|wargame|modular-board/)) return { modo: 'griglia', motivo: 'Il tuo gioco usa una griglia o posa tessere: la griglia collega le celle da sola.' };
  if (ha(/area-majority|area-control|area-movement|territor|controllo dell.area|regioni|risiko|small world/)) return { modo: 'territori', motivo: 'Il tuo gioco è di controllo dell\'area: regioni con confini e continenti.' };
  if (ha(/worker-placement|piazzamento|roll-spin|percorso|track-movement|route|network|tratte|rete|action-selection|selezione delle azioni/)) return { modo: 'libere', motivo: 'Il tuo gioco ha spazi d\'azione, percorsi o reti: caselle libere.' };
  if (ha(/trick-taking|prese|deck-bag|deck building|hand-management|party|set-collection|carte/)) return { modo: 'nessuno', motivo: 'Gioco di sole carte: non serve un tabellone.' };
  return { modo: 'libere', motivo: '' };
}

/* ---------- M15: il modo Territori (richiesta 20) e il rapporto di equilibrio (R8) ---------- */
// Topologia condivisa: k.territori = {vertici: {id: [x, y]}, regioni: [{id, nome, anelli: [[idVertice…]], gruppo, partenza,
// produce: {risorsa, n}}], mare: [[idA, idB]], gruppi: [{id, nome, bonus}]}. Due regioni confinano se hanno un lato
// (due vertici consecutivi) in comune: niente fessure, e Unisci toglie i lati in comune.
export const territoriVuoti = () => ({ vertici: {}, regioni: [], mare: [], gruppi: [] });
const latoV = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);

/** I lati di ogni regione e chi li condivide: {lato: [idRegione…]}. */
function mappaLati(t) {
  const m = {};
  for (const r of t.regioni) for (const an of r.anelli) for (let i = 0; i < an.length; i++) { const l = latoV(an[i], an[(i + 1) % an.length]); (m[l] = m[l] || []).push(r.id); }
  return m;
}
/** I vicini di ogni regione (confini in comune e vie di mare): {id: Set}. */
export function viciniTerritori(t) {
  const v = Object.fromEntries(t.regioni.map((r) => [r.id, new Set()]));
  for (const ids of Object.values(mappaLati(t))) for (const a of ids) for (const b of ids) if (a !== b) v[a]?.add(b);
  for (const [a, b] of t.mare || []) { v[a]?.add(b); v[b]?.add(a); }
  return v;
}
/** Area con il segno e baricentro di un anello (per l'etichetta della regione). */
function areaCentro(pts) {
  let a = 0, cx = 0, cy = 0;
  for (let i = 0; i < pts.length; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % pts.length]; const f = x0 * y1 - x1 * y0; a += f; cx += (x0 + x1) * f; cy += (y0 + y1) * f; }
  a /= 2;
  return { area: Math.abs(a), c: a ? [cx / (6 * a), cy / (6 * a)] : pts[0] };
}
export function centroRegione(t, r) {
  const anelli = r.anelli.map((an) => areaCentro(an.map((id) => t.vertici[id])));
  return anelli.sort((p, q) => q.area - p.area)[0]?.c || [0, 0];
}
export const areaRegione = (t, r) => r.anelli.reduce((s, an) => s + areaCentro(an.map((id) => t.vertici[id])).area, 0);

/** Unisci due regioni vicine: i lati in comune spariscono, gli anelli si ricuciono. */
export function unisciRegioni(t, idA, idB) {
  const A = t.regioni.find((r) => r.id === idA), B = t.regioni.find((r) => r.id === idB);
  if (!A || !B) return false;
  const lati = new Map();
  for (const r of [A, B]) for (const an of r.anelli) for (let i = 0; i < an.length; i++) {
    const a = an[i], b = an[(i + 1) % an.length], k = latoV(a, b);
    if (lati.has(k)) lati.delete(k); else lati.set(k, [a, b]);
  }
  // si ricuciono gli anelli seguendo i lati rimasti
  const da = new Map();
  for (const [a, b] of lati.values()) { (da.get(a) || da.set(a, []).get(a)).push(b); (da.get(b) || da.set(b, []).get(b)).push(a); }
  const usati = new Set(), anelli = [];
  for (const [a, b] of lati.values()) {
    if (usati.has(latoV(a, b))) continue;
    const anello = [a];
    let prec = a, cur = b;
    usati.add(latoV(a, b));
    while (cur !== a && anello.length < 100000) {
      anello.push(cur);
      const nx = (da.get(cur) || []).find((n) => n !== prec && !usati.has(latoV(cur, n))) ?? (da.get(cur) || []).find((n) => !usati.has(latoV(cur, n)));
      if (nx === undefined) break;
      usati.add(latoV(cur, nx)); prec = cur; cur = nx;
    }
    if (anello.length >= 3) anelli.push(anello);
  }
  A.anelli = anelli;
  A.nome = A.nome || B.nome;
  t.regioni = t.regioni.filter((r) => r !== B);
  t.mare = (t.mare || []).map(([x, y]) => [x === idB ? idA : x, y === idB ? idA : y]).filter(([x, y]) => x !== y);
  return true;
}

/**
 * Una mappa inventata: celle di Voronoi dentro una forma (isola, continente, arcipelago, anello), con i vertici condivisi.
 * opz: {giocatori, perGiocatore, forma, gruppi, w, h, caso}. I gruppi si fanno crescere da semi lontani tra loro.
 */
export function generaMappa({ giocatori = 4, perGiocatore = 8, forma = 'isola', gruppi = 5, w = 960, h = 600, caso = Math.random }) {
  const n = giocatori * perGiocatore;
  const cx = w / 2, cy = h / 2, rx = w * 0.44, ry = h * 0.42;
  const dentro = (x, y) => {
    const dx = (x - cx) / rx, dy = (y - cy) / ry, d = Math.hypot(dx, dy);
    const ondula = 0.12 * Math.sin(Math.atan2(dy, dx) * 5 + 1.3) + 0.06 * Math.sin(Math.atan2(dy, dx) * 9);
    if (forma === 'anello') return d < 1 + ondula * 0.5 && d > 0.45;
    if (forma === 'continente') return Math.abs(dx) < 1.02 && Math.abs(dy) < 1 && d < 1.25 + ondula;
    if (forma === 'arcipelago') return d < 1 + ondula && !(Math.abs(dx) < 0.07 || Math.abs(dy) < 0.08) && !(Math.abs(dx - dy * 0.6) < 0.05);
    return d < 0.95 + ondula;
  };
  // punti ben distanziati (campionamento a dardo) dentro la forma
  const pts = [];
  let raggio = Math.sqrt((w * h * 0.55) / n) * 0.8;
  for (let prove = 0; pts.length < n && prove < 60000; prove++) {
    if (prove % 8000 === 7999) raggio *= 0.85;
    const x = caso() * w, y = caso() * h;
    if (dentro(x, y) && pts.every((p) => Math.hypot(p[0] - x, p[1] - y) > raggio)) pts.push([x, y]);
  }
  // il mare: punti fuori dalla forma, con lo stesso passo; le celle di terra finiscono contro le loro (la costa segue la forma)
  const terra = pts.length;
  for (let prove = 0; prove < 20000 && pts.length < terra * 4; prove++) {
    const x = caso() * w, y = caso() * h;
    if (!dentro(x, y) && pts.every((p) => Math.hypot(p[0] - x, p[1] - y) > raggio * 0.9)) pts.push([x, y]);
  }
  // le celle: il rettangolo tagliato dai semipiani di tutti gli altri punti (Voronoi), solo per i punti di terra
  const taglia = (poly, a, b, c) => { const out = []; for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length], fp = a * p[0] + b * p[1] - c, fq = a * q[0] + b * q[1] - c; if (fp <= 0) out.push(p); if ((fp < 0) !== (fq < 0)) { const t2 = fp / (fp - fq); out.push([p[0] + (q[0] - p[0]) * t2, p[1] + (q[1] - p[1]) * t2]); } } return out; };
  const celle = pts.slice(0, terra).map((p, i) => {
    let poly = [[0, 0], [w, 0], [w, h], [0, h]];
    for (let j = 0; j < pts.length; j++) { if (j === i) continue; const q = pts[j]; const a = q[0] - p[0], b = q[1] - p[1]; poly = taglia(poly, a, b, (q[0] * q[0] + q[1] * q[1] - p[0] * p[0] - p[1] * p[1]) / 2); if (!poly.length) break; }
    // si taglia anche contro un ovale che segue la forma, così le celle di bordo non arrivano al foglio
    return poly;
  });
  // i vertici condivisi: si arrotondano e si identificano per posizione
  const t = territoriVuoti();
  const idDi = new Map();
  const vid = ([x, y]) => { const k = `${Math.round(x * 4) / 4},${Math.round(y * 4) / 4}`; if (!idDi.has(k)) { const id = `v${idDi.size}`; idDi.set(k, id); t.vertici[id] = [Math.round(x * 4) / 4, Math.round(y * 4) / 4]; } return idDi.get(k); };
  celle.forEach((poly, i) => {
    if (poly.length < 3) return;
    const anello = poly.map(vid).filter((v, j, arr) => v !== arr[(j + 1) % arr.length]);
    // le celle che toccano il bordo del foglio restano fuori (mare)
    if (poly.some(([x, y]) => x < 1 || y < 1 || x > w - 1 || y > h - 1)) return;
    if (anello.length >= 3) t.regioni.push({ id: `r${i}`, nome: '', anelli: [anello] });
  });
  // i confini cortissimi si chiudono in un punto: due regioni che si toccano appena non sono vicine (meno incroci, R8 regola 2)
  for (let giro = 0; giro < 3; giro++) {
    const lati = {};
    for (const r of t.regioni) for (const an of r.anelli) for (let i = 0; i < an.length; i++) { const a = an[i], z = an[(i + 1) % an.length]; const k = a < z ? `${a}|${z}` : `${z}|${a}`; (lati[k] = lati[k] || []).push(r.id); }
    const soglia = Math.sqrt((w * h * 0.5) / Math.max(1, t.regioni.length)) * 0.4;
    for (const [k, ids] of Object.entries(lati)) {
      if (ids.length !== 2) continue;
      const [a, z] = k.split('|');
      if (!t.vertici[a] || !t.vertici[z] || Math.hypot(t.vertici[a][0] - t.vertici[z][0], t.vertici[a][1] - t.vertici[z][1]) > soglia) continue;
      if (t.regioni.some((r) => r.anelli.some((an) => an.includes(z) && an.includes(a) && an.length <= 3))) continue;
      for (const r of t.regioni) r.anelli = r.anelli.map((an) => an.map((v) => (v === z ? a : v)).filter((v, i, arr) => v !== arr[(i + 1) % arr.length]));
      t.vertici[a] = [(t.vertici[a][0] + t.vertici[z][0]) / 2, (t.vertici[a][1] + t.vertici[z][1]) / 2];
      delete t.vertici[z];
    }
  }
  // le regioni rimaste staccate dal gruppo più grande diventano isole collegate via mare alla più vicina
  const nomi = ['Alba', 'Brina', 'Cala', 'Duna', 'Erta', 'Faro', 'Gola', 'Lago', 'Mira', 'Nebbia', 'Orto', 'Pietra', 'Quercia', 'Rocca', 'Sale', 'Torre', 'Valle', 'Zolla',
    'Ambra', 'Betulla', 'Cardo', 'Dirupo', 'Felce', 'Fonte', 'Ginepro', 'Guado', 'Isola', 'Lama', 'Landa', 'Lucciola', 'Macchia', 'Mandorlo', 'Mulino', 'Ontano', 'Palude', 'Pianoro',
    'Pineta', 'Poggio', 'Prato', 'Radura', 'Rupe', 'Salice', 'Sorgente', 'Spiga', 'Stagno', 'Tasso', 'Tiglio', 'Tufo', 'Uliveto', 'Vigna', 'Volpe', 'Acero', 'Brughiera', 'Castagno',
    'Cervo', 'Colle', 'Corvo', 'Cresta', 'Faggio', 'Fiordo', 'Gelso', 'Grotta', 'Lauro', 'Lince', 'Mirto', 'Ninfea', 'Olmo', 'Pruno', 'Riva', 'Scoglio', 'Tamerice', 'Vetta'];
  t.regioni.forEach((r, i) => { r.nome = `${nomi[i % nomi.length]}${i >= nomi.length ? ` ${Math.floor(i / nomi.length) + 1}` : ''}`; });
  collegaIsole(t);
  formaGruppi(t, gruppi, caso);
  // partenze: le regioni più lontane tra loro, una per giocatore
  const cen = Object.fromEntries(t.regioni.map((r) => [r.id, centroRegione(t, r)]));
  const scelte = [];
  for (let g = 0; g < giocatori && t.regioni.length; g++) {
    const migliore = t.regioni.filter((r) => !scelte.includes(r.id)).map((r) => [r.id, scelte.length ? Math.min(...scelte.map((s) => Math.hypot(cen[r.id][0] - cen[s][0], cen[r.id][1] - cen[s][1]))) : -Math.hypot(cen[r.id][0] - w * 0.1, cen[r.id][1] - h * 0.1)]).sort((a, b) => b[1] - a[1])[0];
    scelte.push(migliore[0]);
  }
  scelte.forEach((id, g) => { t.regioni.find((r) => r.id === id).partenza = g + 1; });
  return t;
}

/** Ogni pezzo staccato (isola) si collega via mare alla regione più vicina del resto. */
export function collegaIsole(t) {
  for (let giro = 0; giro < 50; giro++) {
    const pezzi = componenti(t);
    if (pezzi.length <= 1) return;
    const cen = Object.fromEntries(t.regioni.map((r) => [r.id, centroRegione(t, r)]));
    const [a, b] = pezzi.slice(1).flatMap((pz) => pz.flatMap((x) => pezzi[0].map((y) => [x, y, Math.hypot(cen[x][0] - cen[y][0], cen[x][1] - cen[y][1])]))).sort((p, q) => p[2] - q[2])[0];
    t.mare.push([a, b]);
  }
}
/** I pezzi collegati della mappa (visita in ampiezza), dal più grande. */
export function componenti(t) {
  const v = viciniTerritori(t), visti = new Set(), out = [];
  for (const r of t.regioni) {
    if (visti.has(r.id)) continue;
    const coda = [r.id], pezzo = [];
    visti.add(r.id);
    while (coda.length) { const x = coda.shift(); pezzo.push(x); for (const y of v[x]) if (!visti.has(y)) { visti.add(y); coda.push(y); } }
    out.push(pezzo);
  }
  return out.sort((a, b) => b.length - a.length);
}
/** I gruppi crescono da semi lontani, un vicino alla volta al gruppo più piccolo. */
export function formaGruppi(t, quanti, caso = Math.random) {
  const v = viciniTerritori(t);
  const nomi = ['Nord', 'Sud', 'Est', 'Ovest', 'Centro', 'Costa', 'Monti'];
  t.gruppi = Array.from({ length: Math.min(quanti, t.regioni.length) }, (_, i) => ({ id: `g${i}`, nome: nomi[i] || `Gruppo ${i + 1}`, bonus: 2 }));
  const cen = Object.fromEntries(t.regioni.map((r) => [r.id, centroRegione(t, r)]));
  const semi = [];
  for (const g of t.gruppi) {
    const r = t.regioni.filter((x) => !semi.includes(x.id)).map((x) => [x.id, semi.length ? Math.min(...semi.map((s) => Math.hypot(cen[x.id][0] - cen[s][0], cen[x.id][1] - cen[s][1]))) : caso()]).sort((a, b) => b[1] - a[1])[0];
    semi.push(r[0]);
  }
  const di = {};
  semi.forEach((s, i) => { di[s] = t.gruppi[i].id; });
  for (let giro = 0; giro < t.regioni.length * 4 && Object.keys(di).length < t.regioni.length; giro++) {
    const conta = Object.fromEntries(t.gruppi.map((g) => [g.id, 0]));
    for (const g of Object.values(di)) conta[g]++;
    const piccolo = t.gruppi.map((g) => g.id).sort((a, b) => conta[a] - conta[b]);
    let fatto = false;
    for (const g of piccolo) {
      const bordo = Object.keys(di).filter((r) => di[r] === g).flatMap((r) => [...v[r]]).filter((r) => !di[r]);
      if (bordo.length) { di[bordo[Math.floor(caso() * bordo.length)]] = g; fatto = true; break; }
    }
    if (!fatto) for (const r of t.regioni) if (!di[r.id]) { di[r.id] = t.gruppi[0].id; }
  }
  for (const r of t.regioni) r.gruppo = di[r.id] || t.gruppi[0]?.id;
  for (const g of t.gruppi) g.bonus = bonusConsigliato(t, g.id);
}
/** La regola 3 di R8: bonus ≈ ingressi + regioni ÷ 5. */
export function infoGruppo(t, gid) {
  const v = viciniTerritori(t);
  const reg = t.regioni.filter((r) => r.gruppo === gid);
  const ingressi = reg.filter((r) => [...v[r.id]].some((x) => t.regioni.find((y) => y.id === x)?.gruppo !== gid)).length;
  return { regioni: reg.length, ingressi, consigliato: Math.round(ingressi + reg.length / 5) };
}
export const bonusConsigliato = (t, gid) => infoGruppo(t, gid).consigliato;

/** Le regioni che, tolte, spezzano la mappa (punti di articolazione, Tarjan). */
export function strozzature(t) {
  const v = viciniTerritori(t), ids = t.regioni.map((r) => r.id);
  const disc = {}, basso = {}, out = new Set();
  let tempo = 0;
  const visita = (u, padre) => {
    disc[u] = basso[u] = ++tempo;
    let figli = 0;
    for (const w of v[u]) {
      if (disc[w] === undefined) { figli++; visita(w, u); basso[u] = Math.min(basso[u], basso[w]); if (padre !== null && basso[w] >= disc[u]) out.add(u); }
      else if (w !== padre) basso[u] = Math.min(basso[u], disc[w]);
    }
    if (padre === null && figli > 1) out.add(u);
  };
  for (const u of ids) if (disc[u] === undefined) visita(u, null);
  return [...out];
}

/**
 * Il rapporto di equilibrio di R8: una riga per controllo, con stato (ok, guarda, sistema), valore e frase.
 * Le frasi sono quelle di digital/generi/mappe-equilibrate.md (le stesse in chat). Ogni riga ha le regioni da evidenziare
 * e, se c'è, la correzione semplice (bonus consigliato).
 */
export function rapportoEquilibrio(t, giocatori = 4) {
  const v = viciniTerritori(t);
  const nome = (id) => t.regioni.find((r) => r.id === id)?.nome || id;
  const elenco = (ids) => ids.map(nome).join(', ');
  const righe = [];
  const n = t.regioni.length, rr = n / giocatori;
  righe.push({ id: 'regioni', titolo: tr('x.lib.eq_regioni'), valore: rr.toFixed(1).replace('.0', ''), stato: rr >= 6 && rr <= 10 ? 'ok' : rr < 5 || rr > 12 ? 'sistema' : 'guarda', regioni: [],
    frase: rr >= 6 && rr <= 10 ? tr('x.lib.eq_reg_ok', { g: giocatori, n: Math.round(rr) }) : rr < 6 ? tr('x.lib.eq_reg_poche', { g: giocatori, n: Math.round(rr) }) : tr('x.lib.eq_reg_troppe', { g: giocatori, n: Math.round(rr) }) });
  const fortezze = t.regioni.filter((r) => v[r.id].size === 1).map((r) => r.id), incroci = t.regioni.filter((r) => v[r.id].size >= 6).map((r) => r.id);
  const nv = t.regioni.map((r) => v[r.id].size);
  righe.push({ id: 'vicini', titolo: tr('x.lib.eq_vicini'), valore: nv.length ? `${Math.min(...nv)}-${Math.max(...nv)}` : '—', stato: fortezze.length || incroci.length ? 'guarda' : 'ok', regioni: [...fortezze, ...incroci],
    frase: !fortezze.length && !incroci.length ? tr('x.lib.eq_vicini_ok') : [fortezze.length ? tr(fortezze.length === 1 ? 'x.lib.fortezza1' : 'x.lib.fortezze', { x: elenco(fortezze) }) : '', incroci.map((id) => tr('x.lib.incrocio', { x: nome(id), n: v[id].size })).join(' ')].filter(Boolean).join(' '), correzione: fortezze.length || incroci.length ? { tipo: 'mostra', testo: tr('d.mostra') } : null });
  const pezzi = componenti(t), isolate = pezzi.slice(1).flat();
  righe.push({ id: 'collegata', titolo: tr('x.lib.eq_collegata'), valore: pezzi.length <= 1 ? tr('x.lib.si') : tr('x.lib.pezzi', { n: pezzi.length }), stato: isolate.length ? 'sistema' : 'ok', regioni: isolate, frase: isolate.length ? tr(isolate.length === 1 ? 'x.lib.isolata1' : 'x.lib.isolate', { x: elenco(isolate) }) : tr('x.lib.eq_raggiungi') });
  const str = strozzature(t);
  righe.push({ id: 'strozzature', titolo: tr('x.lib.eq_strozzature'), valore: String(str.length), stato: str.length <= 2 ? 'ok' : 'guarda', regioni: str,
    frase: !str.length ? tr('x.lib.strozz_0') : str.length === 1 ? tr('x.lib.strozz_1', { x: nome(str[0]) }) : str.length === 2 ? tr('x.lib.strozz_2', { x: elenco(str) }) : tr('x.lib.strozz_n', { n: str.length, x: elenco(str) }) });
  for (const g of t.gruppi) {
    const ig = infoGruppo(t, g.id), b = Number(g.bonus || 0), c = ig.consigliato;
    const stato = Math.abs(b - c) <= 1 ? 'ok' : 'guarda';
    righe.push({ id: `gruppo-${g.id}`, titolo: tr('x.lib.eq_gruppo', { x: g.nome }), valore: `+${b}`, stato, regioni: t.regioni.filter((r) => r.gruppo === g.id).map((r) => r.id),
      frase: stato === 'ok' ? tr('x.lib.gr_ok', { x: g.nome, r: ig.regioni, i: ig.ingressi, b }) : b > c ? tr('x.lib.gr_alto', { x: g.nome, i: ig.ingressi, b, c }) : tr('x.lib.gr_basso', { x: g.nome, i: ig.ingressi, b, c }),
      correzione: stato === 'ok' ? null : { tipo: 'bonus', gruppo: g.id, valore: c, testo: tr('x.lib.usa', { n: c }) } });
  }
  const partenze = t.regioni.filter((r) => r.partenza).sort((a, b) => a.partenza - b.partenza);
  if (partenze.length >= 2) {
    // per ogni partenza: le regioni raggiungibili in 2 passi prima degli altri (più vicine a lei che a ogni altra partenza)
    const dist = (da) => { const d = { [da]: 0 }, coda = [da]; while (coda.length) { const x = coda.shift(); for (const y of v[x]) if (d[y] === undefined) { d[y] = d[x] + 1; coda.push(y); } } return d; };
    const dd = Object.fromEntries(partenze.map((p) => [p.id, dist(p.id)]));
    const proprie = partenze.map((p) => t.regioni.filter((r) => (dd[p.id][r.id] ?? 99) <= 2 && partenze.every((q) => q === p || (dd[q.id][r.id] ?? 99) > dd[p.id][r.id])).length);
    const media = proprie.reduce((s, x) => s + x, 0) / proprie.length;
    const i = proprie.indexOf(Math.max(...proprie));
    const scarto = media ? Math.round(((proprie[i] - media) / media) * 100) : 0;
    const vic = partenze.map((p) => v[p.id].size);
    const altri = vic.filter((_, j) => j !== i);
    righe.push({ id: 'partenze', titolo: tr('x.lib.eq_partenze'), valore: proprie.join(' · '), stato: scarto <= 20 ? 'ok' : 'guarda', regioni: scarto > 20 ? [partenze[i].id] : partenze.map((p) => p.id),
      frase: scarto <= 20 ? tr('x.lib.part_pari') : tr('x.lib.part_vant', { p: partenze[i].partenza, n: vic[i], m: Math.round(altri.reduce((s, x) => s + x, 0) / (altri.length || 1)), s: scarto }), correzione: scarto > 20 ? { tipo: 'mostra', testo: tr('d.mostra') } : null });
  }
  const prod = {};
  for (const r of t.regioni) if (r.produce?.risorsa) prod[r.produce.risorsa] = (prod[r.produce.risorsa] || 0) + Number(r.produce.n || 1);
  const tipi = Object.keys(prod);
  if (tipi.length >= 2) {
    const media = tipi.reduce((s, k) => s + prod[k], 0) / tipi.length;
    const fuori = tipi.map((k) => [k, Math.round(((prod[k] - media) / media) * 100)]).filter(([, p]) => Math.abs(p) > 15);
    righe.push({ id: 'risorse', titolo: tr('x.lib.eq_risorse'), valore: tipi.map((k) => `${k} ${prod[k]}`).join(' · '), stato: fuori.length ? 'guarda' : 'ok', regioni: [],
      frase: !fuori.length ? tr('x.lib.ris_pari') : fuori.map(([k, p]) => (p < 0 ? tr('x.lib.ris_rara', { x: k, p: -p }) : tr('x.lib.ris_tanta', { x: k, p }))).join(' ') });
  }
  const conta = (s) => righe.filter((r) => r.stato === s).length;
  return { righe, riassunto: { ok: conta('ok'), guarda: conta('guarda'), sistema: conta('sistema') } };
}

/**
 * Una mappa vera (preparata da digital/componenti/mappe/prepara.mjs) diventa territori dell'editor.
 * opz: {dettaglio: 0 poco | 1 medio | 2 molto, perGruppo: true (unisce per gruppo_origine, es. province → regioni),
 *       obiettivo: numero di regioni da raggiungere accorpando le più piccole con una vicina (della stessa origine se c'è),
 *       gruppi: quanti gruppi formare}. Restituisce {territori, accorpate: [{nome, parti: [nomi]}]}.
 */
export function territoriDaMappa(mappa, opz = {}) {
  const dett = opz.dettaglio ?? 1;
  const t = territoriVuoti();
  for (const [id, p] of Object.entries(mappa.vertici)) if ((mappa.livelli?.[id] ?? 0) <= dett) t.vertici[id] = [...p];
  t.regioni = mappa.regioni.map((r) => ({ id: r.id, nome: r.nome, origine: r.gruppo_origine || '', anelli: r.anelli.map((an) => an.filter((v) => t.vertici[v])).filter((an) => an.length >= 3) })).filter((r) => r.anelli.length);
  const parti = Object.fromEntries(t.regioni.map((r) => [r.id, [r.nome]]));
  const unisci = (a, b) => { const A = t.regioni.find((r) => r.id === a), B = t.regioni.find((r) => r.id === b); const nomeA = A.nome; if (unisciRegioni(t, a, b)) { parti[a] = [...(parti[a] || []), ...(parti[b] || [])]; delete parti[b]; A.nome = nomeA; return true; } return false; };
  if (opz.perGruppo) {
    // le province della stessa regione diventano una regione sola, con il nome della regione
    for (let giro = 0; giro < 400; giro++) {
      const v = viciniTerritori(t);
      const coppia = t.regioni.flatMap((r) => [...v[r.id]].filter((x) => t.regioni.find((q) => q.id === x)?.origine === r.origine).map((x) => [r.id, x]))[0];
      if (!coppia) break;
      unisci(...coppia);
    }
    for (const r of t.regioni) r.nome = r.origine || r.nome;
  }
  if (opz.obiettivo) {
    // accorpa le regioni più piccole con la vicina più piccola (stessa origine se possibile) fino all'obiettivo
    for (let giro = 0; giro < 500 && t.regioni.length > opz.obiettivo; giro++) {
      const v = viciniTerritori(t);
      const piccole = [...t.regioni].sort((a, b) => areaRegione(t, a) - areaRegione(t, b));
      let fatto = false;
      for (const r of piccole) {
        const cand = [...v[r.id]].map((x) => t.regioni.find((q) => q.id === x)).filter((q) => q && !(t.mare || []).some(([p1, p2]) => (p1 === r.id && p2 === q.id) || (p2 === r.id && p1 === q.id)));
        if (!cand.length) continue;
        cand.sort((a, b) => (a.origine === r.origine ? 0 : 1) - (b.origine === r.origine ? 0 : 1) || areaRegione(t, a) - areaRegione(t, b));
        const [grande, piccola] = areaRegione(t, cand[0]) >= areaRegione(t, r) ? [cand[0], r] : [r, cand[0]];
        if (unisci(grande.id, piccola.id)) { fatto = true; break; }
      }
      if (!fatto) break;
    }
  }
  collegaIsole(t);
  formaGruppi(t, opz.gruppi || 5, opz.caso);
  const accorpate = t.regioni.filter((r) => parti[r.id]?.length > 1).map((r) => ({ nome: r.nome, parti: parti[r.id] }));
  for (const r of t.regioni) delete r.origine;
  return { territori: t, accorpate, prima: mappa.regioni.length };
}

/* ---------- richiesta 24: il regolamento breve (regole-brevi.json) ---------- */
export const CAMPI_BREVE = ['scopo', 'preparazione', 'turno', 'fine', 'vittoria'];
const parole = (t) => String(t || '').trim().split(/\s+/).filter(Boolean).length;

/** I limiti del breve: ogni voce una frase di al massimo 18 parole, il turno da 2 a 5 passi di al massimo 12, in tutto
 *  al massimo 110 parole, "cambiato" al massimo 3 righe. Restituisce l'elenco degli errori (vuoto se va bene). */
export function controllaBreve(b) {
  if (!b || typeof b !== 'object') return ['regole-brevi.json non è un oggetto'];
  const err = [];
  for (const k of ['scopo', 'preparazione', 'fine', 'vittoria']) {
    if (!String(b[k] || '').trim()) err.push(`manca "${k}"`);
    else if (parole(b[k]) > 18) err.push(`"${k}" ha ${parole(b[k])} parole (massimo 18)`);
  }
  const turno = Array.isArray(b.turno) ? b.turno : [];
  if (turno.length < 2 || turno.length > 5) err.push(`"turno" ha ${turno.length} passi (da 2 a 5)`);
  turno.forEach((p, i) => { if (parole(p) > 12) err.push(`il passo ${i + 1} del turno ha ${parole(p)} parole (massimo 12)`); });
  const tot = CAMPI_BREVE.reduce((t, k) => t + (k === 'turno' ? turno.reduce((s, p) => s + parole(p), 0) : parole(b[k])), 0);
  if (tot > 110) err.push(`in tutto ${tot} parole (massimo 110)`);
  if (Array.isArray(b.cambiato) && b.cambiato.length > 3) err.push(`"cambiato" ha ${b.cambiato.length} righe (massimo 3)`);
  return err;
}

/** Lo stato di allineamento fra breve, regolamento e prototipo, dalle impronte attuali dei due file.
 *  vuoto · manca (regolamento lungo senza breve) · allineati · prototipo_indietro · regolamento_indietro · breve_indietro */
export function statoBreve(b, { regolamento = '', prototipo = '', lungo = false } = {}) {
  if (!b) return lungo ? 'manca' : 'vuoto';
  if (prototipo && (b.regolamento_da_aggiornare || (!b.proto_da_aggiornare && b.prototipo && b.prototipo !== prototipo))) return 'regolamento_indietro';
  if (prototipo && b.proto_da_aggiornare && b.prototipo === prototipo) return 'prototipo_indietro';
  if (b.regolamento && regolamento && b.regolamento !== regolamento) return 'breve_indietro';
  return 'allineati';
}
