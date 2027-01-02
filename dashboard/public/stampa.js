/* M49: stampa delle proxy. Le carte vere, a dimensione reale, in griglia su A4 o Letter; fronte e retro, B/N, abbondanza, crocini.
 * Il PDF è scritto a mano (come pdfDaJpeg): una XObject JPEG a 300 dpi per carta, riusata per tutte le copie; misure in mm.
 * Specifiche di Design: contesto/piano.md, "M49, specifiche di Design". */
import { esc } from './lib.js';
import { t } from './lingua.js';

const PT = 72 / 25.4;            // punti PDF per mm
const DPI = 300;
const MARGINE = 5;               // margine minimo per la stampante
const CROCINO = 5;               // crocini esterni lunghi 5 mm, staccati 1 mm dalla griglia (M50.2)
export const CARTE_FOGLIO = { A4: [210, 297], Letter: [215.9, 279.4] };
/** M57.8b: plance, tappetini e segnapunti su A4 o A3 nei due versi, o su una pagina su misura (l'oggetto più abbondanza e margine, per la tipografia). */
export const FOGLI_OGGETTO = { A4: [210, 297], A4o: [297, 210], A3: [297, 420], A3o: [420, 297] };
export const NOME_FOGLIO = { A4o: t('x.stampa.a4_orizz'), A3o: t('x.stampa.a3_orizz'), Misura: t('x.stampa.su_misura') };
export const dimFoglio = (foglio, w = 0, h = 0, b = 0) => (foglio === 'Misura' ? [w + 2 * b + 2 * MARGINE, h + 2 * b + 2 * MARGINE] : CARTE_FOGLIO[foglio] || FOGLI_OGGETTO[foglio]);
/** I fogli in cui l'oggetto w × h mm (più abbondanza b) sta intero, poi Su misura. */
export const fogliPer = (w, h, b = 0) => [...Object.keys(FOGLI_OGGETTO).filter((k) => { const [pw, ph] = FOGLI_OGGETTO[k]; return w + 2 * b <= pw - 2 * MARGINE && h + 2 * b <= ph - 2 * MARGINE; }), 'Misura'];
export const FORMATI = [
  { k: 'magic', nome: 'Magic', w: 63, h: 88, bustine: '66 × 91' },
  { k: 'ygo', nome: 'Yu-Gi-Oh', w: 59, h: 86, bustine: '62 × 89' },
  { k: 'mini-us', nome: t('x.stampa.mini_us'), w: 41, h: 63, bustine: '44 × 67' },
  { k: 'mini-eu', nome: t('x.stampa.mini_eu'), w: 44, h: 68, bustine: '47 × 71' },
  { k: 'tarocchi', nome: t('x.stampa.tarocchi'), w: 70, h: 120, bustine: '73 × 123' },
  { k: 'libero', nome: t('d.personalizzato') },
];

/** M50.3: segni di registrazione generici per plotter diversi da Silhouette: tre quadrati pieni da 5 mm a 5 mm dagli angoli
 *  (in alto a sinistra, in alto a destra, in basso a sinistra); la zona di 12 mm attorno resta libera dalle carte. */
const SEGNO = 5, ZONA_SEGNI = 12;
export const segniGenerici = (pw, ph) => [[5, 5], [pw - 5 - SEGNO, 5], [5, ph - 5 - SEGNO]].map(([x, y]) => ({ x, y, s: SEGNO }));
/** I file di taglio di un foglio: i contorni delle carte posate (la stessa impaginazione dell'editor), più i segni se accesi. */
export function svgTaglio(G, posti, segni) {
  const n = (v) => +(+v).toFixed(3);
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${G.pw}mm" height="${G.ph}mm" viewBox="0 0 ${G.pw} ${G.ph}">
${segni.length ? `<g id="Segni" fill="#000000">${segni.map((q) => `<rect x="${n(q.x)}" y="${n(q.y)}" width="${q.s}" height="${q.s}"/>`).join('')}</g>\n` : ''}<g id="Taglio" fill="none" stroke="#FF0000" stroke-width="0.1">
${posti.map((p) => `<rect x="${n(p.x)}" y="${n(p.y)}" width="${n(p.w)}" height="${n(p.h)}"/>`).join('\n')}
</g>
</svg>
`;
}
/** DXF R12 in mm (asse y in su): solo entità LINE, le leggono tutti i programmi dei plotter. */
export function dxfTaglio(G, posti, segni) {
  const n = (v) => (+v).toFixed(3), L = [];
  const rett = (x, y, w, h, liv) => { const y0 = G.ph - y - h; [[x, y0, x + w, y0], [x + w, y0, x + w, y0 + h], [x + w, y0 + h, x, y0 + h], [x, y0 + h, x, y0]].forEach(([a, b, c, d]) => L.push(`0\nLINE\n8\n${liv}\n10\n${n(a)}\n20\n${n(b)}\n30\n0\n11\n${n(c)}\n21\n${n(d)}\n31\n0`)); };
  posti.forEach((p) => rett(p.x, p.y, p.w, p.h, 'Taglio'));
  segni.forEach((q) => rett(q.x, q.y, q.s, q.s, 'Segni'));
  return `0\nSECTION\n2\nHEADER\n9\n$INSUNITS\n70\n4\n0\nENDSEC\n0\nSECTION\n2\nENTITIES\n${L.join('\n')}\n0\nENDSEC\n0\nEOF\n`;
}

/** La griglia: posti delle carte (rettangolo di taglio, mm dall'angolo in alto a sinistra) centrati sul foglio.
 *  Senza abbondanza le carte si toccano (0 mm); con abbondanza b i rettangoli di taglio distano 2b. */
export function griglia({ foglio, w, h, b, segni = false }) {
  const [pw, ph] = dimFoglio(foglio, w, h, b);
  const sx = w + 2 * b, sy = h + 2 * b;
  const cols = Math.max(0, Math.floor((pw - 2 * MARGINE + 1e-6) / sx)), righe = Math.max(0, Math.floor((ph - 2 * MARGINE + 1e-6) / sy));
  const x0 = (pw - cols * sx) / 2 + b, y0 = (ph - righe * sy) / 2 + b;
  let posti = [];
  for (let r = 0; r < righe; r++) for (let c = 0; c < cols; c++) posti.push({ x: x0 + c * sx, y: y0 + r * sy, w, h });
  if (segni) posti = posti.filter((p) => ![[0, 0], [pw - ZONA_SEGNI, 0], [0, ph - ZONA_SEGNI]].some(([ax, ay]) => p.x - b < ax + ZONA_SEGNI && p.x + p.w + b > ax && p.y - b < ay + ZONA_SEGNI && p.y + p.h + b > ay));
  return { pw, ph, cols, righe, posti, x0, y0, sx, sy };
}

/** I crocini: per ogni linea di taglio, due trattini fuori dalla griglia (sopra/sotto, sinistra/destra). */
function crocini(G, b) {
  const xs = new Set(), ys = new Set(), L = [];
  for (const p of G.posti) { xs.add(+p.x.toFixed(3)); xs.add(+(p.x + p.w).toFixed(3)); ys.add(+p.y.toFixed(3)); ys.add(+(p.y + p.h).toFixed(3)); }
  const top = G.y0 - b, bot = G.y0 - b + G.righe * G.sy, sin = G.x0 - b, des = G.x0 - b + G.cols * G.sx;
  for (const x of xs) L.push([x, top - 1 - CROCINO, x, top - 1], [x, bot + 1, x, bot + 1 + CROCINO]);
  for (const y of ys) L.push([sin - 1 - CROCINO, y, sin - 1, y], [des + 1, y, des + 1 + CROCINO, y]);
  return L;
}

/** M50.2: i tratti vettoriali del foglio. Guide 0,25 pt grigio 60% dai bordi della griglia fino al bordo del foglio
 *  (taglierina e righello senza misurare), crocini 0,5 pt neri. Spessore ×1/×2/×3; il colore vale per le guide.
 *  Le linee stanno fuori dalla griglia: non passano mai sopra le carte. */
export const SPESSORI = { sottile: 1, medio: 2, spesso: 3 };
export const COLORI = { grigio: [0.4, 0.4, 0.4], nero: [0, 0, 0], cobalto: [0.145, 0.278, 0.816] };
export function tratti(G, b, L) {
  const m = SPESSORI[L.spessore] || 1, out = [];
  if (!G.posti.length) return out;
  if (L.guide) {
    const xs = new Set(), ys = new Set(), g = [];
    for (const p of G.posti) { xs.add(+p.x.toFixed(3)); xs.add(+(p.x + p.w).toFixed(3)); ys.add(+p.y.toFixed(3)); ys.add(+(p.y + p.h).toFixed(3)); }
    const top = G.y0 - b, bot = G.y0 - b + G.righe * G.sy, sin = G.x0 - b, des = G.x0 - b + G.cols * G.sx;
    for (const x of xs) g.push([x, 0, x, top - 1], [x, bot + 1, x, G.ph]);
    for (const y of ys) g.push([0, y, sin - 1, y], [des + 1, y, G.pw, y]);
    out.push({ w: 0.25 * m, c: COLORI[L.colore] || COLORI.grigio, linee: g });
  }
  if (L.crocini) out.push({ w: 0.5 * m, c: [0, 0, 0], linee: crocini(G, b) });
  return out;
}
/** I tratti in SVG (mm): lo spessore minimo serve solo a vederli a schermo, nel PDF restano quelli veri. */
const svgTratti = (T, min = 0) => T.map((t) => `<g stroke="rgb(${t.c.map((v) => Math.round(v * 255)).join(' ')})" stroke-width="${Math.max(t.w / PT, min)}" fill="none">${t.linee.map(([a, b, c, d]) => `<line x1="${a}" y1="${b}" x2="${c}" y2="${d}"/>`).join('')}</g>`).join('');

/** M49.4, Silhouette Studio (Print & Cut). Studio i segni di registrazione li disegna lui (Pagina > Segni di registrazione, tipo 1:
 *  quadrato pieno in alto a sinistra, due angoli a L in alto a destra e in basso a sinistra): segni disegnati nel file li vedrebbe come grafica.
 *  Qui si lasciano liberi i tre angoli e si danno le carte su un livello e le linee di taglio su un altro.
 *  shortcut: angoli da 25 mm (prudente, i valori di Studio dipendono da Pagina > Segni); se il proprietario li conferma più piccoli, si stringe. */
const ANGOLO_SEGNI = 25;
export function postiSilhouette(G) {
  const A = ANGOLO_SEGNI, dentro = (p, x0, y0) => p.x < x0 + A && p.x + p.w > x0 && p.y < y0 + A && p.y + p.h > y0;
  const w = G.posti[0]?.w, h = G.posti[0]?.h, b = (G.sx - (w || 0)) / 2;
  let meglio = [];
  for (let r = G.righe; r >= 1; r--) for (let c = G.cols; c >= 1; c--) {   // a parità di carte, più righe: in verticale come Design
    if (c * r <= meglio.length) continue;
    const x0 = (G.pw - c * G.sx) / 2 + b, y0 = (G.ph - r * G.sy) / 2 + b, posti = [];
    for (let j = 0; j < r; j++) for (let i = 0; i < c; i++) posti.push({ x: x0 + i * G.sx, y: y0 + j * G.sy, w, h });
    if (!posti.some((p) => dentro(p, 0, 0) || dentro(p, G.pw - A, 0) || dentro(p, 0, G.ph - A))) meglio = posti;
  }
  return meglio;
}
/** Un foglio per Silhouette Studio: SVG in mm, livello "Stampa" (immagini JPEG incorporate) e livello "Taglio" (contorni rossi sottili). */
export function svgSilhouette(G, carte, b) {
  const n = (v) => +(+v).toFixed(3);
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" width="${G.pw}mm" height="${G.ph}mm" viewBox="0 0 ${G.pw} ${G.ph}">
<g id="Stampa" inkscape:groupmode="layer" inkscape:label="Stampa">
${carte.map((c) => `<image x="${n(c.x - b)}" y="${n(c.y - b)}" width="${n(c.w + 2 * b)}" height="${n(c.h + 2 * b)}" preserveAspectRatio="none" xlink:href="${c.url}" href="${c.url}"/>`).join('\n')}
</g>
<g id="Taglio" inkscape:groupmode="layer" inkscape:label="Taglio" fill="none" stroke="#FF0000" stroke-width="0.1">
${carte.map((c) => `<rect x="${n(c.x)}" y="${n(c.y)}" width="${n(c.w)}" height="${n(c.h)}"/>`).join('\n')}
</g>
</svg>
`;
}

/** Il dorso specchiato: lato lungo in orizzontale, lato corto in verticale, così in duplex ogni dorso cade dietro la sua carta. */
const specchia = (p, G, corto) => (corto ? { ...p, y: G.ph - p.y - p.h } : { ...p, x: G.pw - p.x - p.w });

/** Un'immagine di carta pronta per la stampa: 300 dpi, ritagliata al centro sul formato, abbondanza a specchio dei bordi, grigi. */
const cache = new Map();
export function prepara(src, w, h, b, grigio) {
  const k = `${src}|${w}|${h}|${b}|${grigio}`;
  if (!cache.has(k)) cache.set(k, (async () => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = src;
    await img.decode();
    const px = (mm) => Math.round(mm * DPI / 25.4);
    const W = px(w + 2 * b), H = px(h + 2 * b), bx = px(b), tw = W - 2 * bx, th = H - 2 * bx;
    const cv = Object.assign(document.createElement('canvas'), { width: W, height: H });
    const cx = cv.getContext('2d');
    cx.fillStyle = '#FFFFFF'; cx.fillRect(0, 0, W, H);
    const s = Math.max(tw / img.naturalWidth, th / img.naturalHeight), dw = img.naturalWidth * s, dh = img.naturalHeight * s;
    cx.save(); cx.beginPath(); cx.rect(bx, bx, tw, th); cx.clip();
    cx.drawImage(img, bx + (tw - dw) / 2, bx + (th - dh) / 2, dw, dh);
    cx.restore();
    if (bx > 0) {   // abbondanza: i bordi della carta ribaltati verso l'esterno (prima i lati, poi sopra e sotto con gli angoli)
      const sp = (sx, sy, sw, sh, dx, dy, fx, fy) => { cx.save(); cx.translate(dx + (fx < 0 ? sw : 0), dy + (fy < 0 ? sh : 0)); cx.scale(fx, fy); cx.drawImage(cv, sx, sy, sw, sh, 0, 0, sw, sh); cx.restore(); };
      sp(bx, bx, bx, th, 0, bx, -1, 1); sp(W - 2 * bx, bx, bx, th, W - bx, bx, -1, 1);
      sp(0, bx, W, bx, 0, 0, 1, -1); sp(0, H - 2 * bx, W, bx, 0, H - bx, 1, -1);
    }
    if (grigio) {
      const d = cx.getImageData(0, 0, W, H), a = d.data;
      for (let i = 0; i < a.length; i += 4) { const y = 0.299 * a[i] + 0.587 * a[i + 1] + 0.114 * a[i + 2]; a[i] = a[i + 1] = a[i + 2] = y; }
      cx.putImageData(d, 0, 0);
    }
    const url = cv.toDataURL('image/jpeg', 0.9);
    return { url, pxW: W, pxH: H, bytes: Uint8Array.from(atob(url.slice(url.indexOf(',') + 1)), (c) => c.charCodeAt(0)) };
  })());
  return cache.get(k);
}

/** Un dorso generico quando il gioco non ne ha uno: il colore del mazzo con una cornice chiara. */
export function dorsoGenerico(colore = '#2F4B7C') {
  const cv = Object.assign(document.createElement('canvas'), { width: 630, height: 880 });
  const cx = cv.getContext('2d');
  cx.fillStyle = colore; cx.fillRect(0, 0, 630, 880);
  cx.strokeStyle = '#F4EFE6'; cx.lineWidth = 10; cx.strokeRect(40, 40, 550, 800);
  cx.lineWidth = 4; cx.strokeRect(62, 62, 506, 756);
  return cv.toDataURL('image/png');
}

/** Il PDF: pagine di mm (origine in alto a sinistra) → punti PDF (origine in basso a sinistra). */
export function scriviPdf(pagine, pw, ph, immagini) {
  const f = (v) => (+v).toFixed(2);
  const enc = new TextEncoder(), pezzi = [], offs = [];
  let n = 0;
  const add = (x) => { const b = typeof x === 'string' ? enc.encode(x) : x; pezzi.push(b); n += b.length; };
  const obj = (i, testa, flusso) => { offs[i] = n; add(`${i} 0 obj\n${testa}\n`); if (flusso) { add('stream\n'); add(flusso); add('\nendstream\n'); } add('endobj\n'); };
  // testo: Helvetica standard in WinAnsi (le lettere accentate in ottale). Apostrofi, virgolette, trattini e œ stanno altrove che in Unicode
  const WIN = { '€': 128, '„': 132, '…': 133, 'Œ': 140, '‘': 145, '’': 146, '“': 147, '”': 148, '–': 150, '—': 151, 'œ': 156, '\u202F': 160 };
  const testo = (t) => [...t].map((c) => { const k = WIN[c] ?? c.charCodeAt(0); return c === '(' || c === ')' || c === '\\' ? `\\${c}` : k > 126 ? `\\${(k & 255).toString(8).padStart(3, '0')}` : c; }).join('');
  const I0 = 4, P0 = I0 + immagini.length;
  add('%PDF-1.4\n%\xC0\xC1\n');
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, `<< /Type /Pages /Kids [${pagine.map((_, i) => `${P0 + 2 * i} 0 R`).join(' ')}] /Count ${pagine.length} >>`);
  obj(3, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  immagini.forEach((im, i) => obj(I0 + i, `<< /Type /XObject /Subtype /Image /Width ${im.pxW} /Height ${im.pxH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${im.bytes.length} >>`, im.bytes));
  const xo = immagini.map((_, i) => `/Im${i} ${I0 + i} 0 R`).join(' ');
  pagine.forEach((p, i) => {
    const c = [
      ...(p.posa || []).map((q) => `q ${f(q.w * PT)} 0 0 ${f(q.h * PT)} ${f(q.x * PT)} ${f((ph - q.y - q.h) * PT)} cm /Im${q.i} Do Q`),
      ...(p.tratti || []).filter((t) => t.linee.length).map((t) => `${f(t.w)} w ${t.c.map((v) => f(v)).join(' ')} RG\n${t.linee.map(([a, b, c2, d]) => `${f(a * PT)} ${f((ph - b) * PT)} m ${f(c2 * PT)} ${f((ph - d) * PT)} l S`).join('\n')}`),
      (p.linee || []).length ? `${f(0.25)} w 0 G\n${p.linee.map(([a, b, c2, d]) => `${f(a * PT)} ${f((ph - b) * PT)} m ${f(c2 * PT)} ${f((ph - d) * PT)} l S`).join('\n')}` : '',
      ...(p.segni || []).map((q) => `0 g ${f(q.x * PT)} ${f((ph - q.y - q.s) * PT)} ${f(q.s * PT)} ${f(q.s * PT)} re f`),
      ...(p.testi || []).map((t) => `BT /F1 ${t.size} Tf ${f(t.x * PT)} ${f((ph - t.y) * PT)} Td (${testo(t.t)}) Tj ET`),
    ].filter(Boolean).join('\n');
    const cb = enc.encode(c + '\n');
    obj(P0 + 2 * i, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${f(pw * PT)} ${f(ph * PT)}] /Resources << /Font << /F1 3 0 R >> /XObject << ${xo} >> >> /Contents ${P0 + 2 * i + 1} 0 R >>`);
    obj(P0 + 2 * i + 1, `<< /Length ${cb.length} >>`, cb);
  });
  const tot = P0 + 2 * pagine.length, xref = n;
  add(`xref\n0 ${tot}\n0000000000 65535 f \n${offs.slice(1, tot).map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${tot} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(pezzi, { type: 'application/pdf' });
}

/** M50: la disposizione è un elenco di pagine, ogni pagina un id di carta (o null) per casella della griglia. */
export function dividi(ids, per) {
  const pag = [];
  for (let s = 0; per && s < ids.length; s += per) pag.push(Object.assign(Array(per).fill(null), ids.slice(s, s + per)));
  return pag;
}
/** I fogli dalla disposizione; con fronte e retro, dopo ogni foglio il suo foglio di dorsi (solo dove c'è una carta):
 *  r = la carta a due facce (M51.6), che ci mette il suo retro; senza, il dorso del mazzo. */
export function fogliDa(pag, o, carta) {
  const G = griglia(o), out = [];
  for (const ids of pag) {
    const qui = ids.map((id, i) => (id && G.posti[i] ? { c: carta(id), ...G.posti[i] } : null)).filter((x) => x?.c);
    out.push({ lato: 'fronte', carte: qui });
    if (o.duplex) out.push({ lato: 'retro', carte: qui.map((c) => ({ c: null, r: c.c.retro ? c.c : null, d: c.c.dorso || null, ...specchia(c, G, o.corto) })) });
  }
  return { G, out, per: G.posti.length };
}

/** Il foglio di prova: un righello di 10 cm e un riquadro 63 × 88 mm, per controllare che la stampante sia al 100%. */
export function foglioDiProva(foglio = 'A4') {
  const [pw, ph] = CARTE_FOGLIO[foglio], x = 20, y = 40, L = [];
  L.push([x, y, x + 100, y]);
  for (let i = 0; i <= 100; i++) L.push([x + i, y, x + i, y + (i % 10 === 0 ? 6 : i % 5 === 0 ? 4 : 2.5)]);
  L.push([x, 70, x + 63, 70], [x + 63, 70, x + 63, 158], [x + 63, 158, x, 158], [x, 158, x, 70]);
  const testi = [{ x: 20, y: 25, size: 14, t: t('x.stampa.prova') }, { x: 20, y: 60, size: 9, t: t('x.stampa.prova_linea') },
    { x: 90, y: 90, size: 9, t: t('x.stampa.prova_riquadro') }, { x: 90, y: 100, size: 9, t: t('x.stampa.prova_meno') }, { x: 90, y: 106, size: 9, t: t('x.stampa.prova_scala') }];
  for (let i = 0; i <= 10; i++) testi.push({ x: x + i * 10 - 1, y: y + 11, size: 7, t: String(i) });
  return scriviPdf([{ linee: L, testi }], pw, ph, []);
}

/**
 * Il dialogo Stampa.
 * carte: [{ id, nome, src (url o funzione async → url), retro (idem, solo le carte a due facce), dorso (url, M53.2: il dorso della sua regola), mini, copie }]; dorso: url o null; modo: 'tutto' | 'selezionate' | 'questa';
 * selezionate: Set di id; questa: id; D: { toast }.
 * M50: "Disponi a mano" apre l'editor dei fogli a schermo pieno nello stesso dialogo (stesse opzioni, stessa disposizione per il PDF).
 */
export function apriStampa({ carte, dorso, modo, selezionate = new Set(), questa = null, nomeFile = 'carte', titolo = nomeFile, D, oggetto = null }) {
  const { toast } = D;
  const st = oggetto ? { foglio: fogliPer(oggetto.w, oggetto.h)[0], formato: 'libero', w: oggetto.w, h: oggetto.h } : JSON.parse(localStorage.getItem('reiner.stampa') || '{}');   // M57.8b: l'oggetto ha la sua misura
  const o = { foglio: st.foglio || 'A4', formato: st.formato || 'magic', w: st.w || 63, h: st.h || 88, duplex: carte.some((c) => c.retro), corto: false, grigio: false, b: 0, crocini: true, guide: st.guide ?? true, spessore: st.spessore || 'sottile', colore: st.colore || 'grigio', segni: false, plotter: st.plotter || '' };
  const T = () => tratti(griglia(opz()), o.b, o);
  const quante = Object.fromEntries(carte.map((c) => [c.id, c.copie || 1]));
  const perId = new Map(carte.map((c) => [c.id, c]));
  let pagina = 0, gen = 0;
  // M50.1: pag = disposizione a mano (null = automatica dalle quantità); ed = editor aperto
  let pag = null, ed = false, zoom = 1, cerca = '', piu = null, sel = new Set();
  const storia = [], futuro = [];
  const dlg = document.createElement('dialog');
  dlg.className = 'st-dlg';
  document.body.append(dlg);
  const mis = () => (o.formato === 'libero' ? { w: o.w, h: o.h } : FORMATI.find((x) => x.k === o.formato));
  const visibili = () => carte.filter((c) => (modo === 'tutto' ? true : modo === 'selezionate' ? selezionate.has(c.id) : c.id === questa));
  const sequenza = () => visibili().filter((c) => c.src).flatMap((c) => Array(Math.max(0, quante[c.id] || 0)).fill(c));
  const opz = () => ({ foglio: o.foglio, ...mis(), b: o.b, duplex: o.duplex, corto: o.corto, segni: o.segni });
  const segni = () => (o.segni ? segniGenerici(...dimFoglio(o.foglio, mis().w, mis().h, o.b)) : []);
  const per = () => griglia(opz()).posti.length;
  const auto = () => dividi(sequenza().map((c) => c.id), per());
  const disp = () => pag || auto();
  const fg = () => fogliDa(disp(), opz(), (id) => perId.get(id));
  // cambio di formato, foglio o segni: se cambia il numero di caselle le carte posate si ridistribuiscono in ordine
  const riflowa = () => { if (pag && pag[0]?.length !== per()) { pag = dividi(pag.flat().filter(Boolean), per()); if (!pag.length) pag = [Array(per()).fill(null)]; } };   // stesso numero di caselle: i vuoti voluti restano
  const srcDi = async (c) => (typeof c.src === 'function' ? (c.src = await c.src()) : c.src);
  const retroDi = async (c) => (typeof c.retro === 'function' ? (c.retro = await c.retro()) : c.retro);
  const dorsoDi = async (c) => (c.r ? retroDi(c.r) : c.d || dorso || dorsoGenerico());   // M53.2: il dorso della regola della carta
  const url = (id) => { const c = perId.get(id); return typeof c?.src === 'string' ? c.src : c?.mini || ''; };
  const posate = (id) => disp().flat().filter((x) => x === id).length;
  const interruttore = (k, n, sotto = '') => `<label class="st-int"><input type="checkbox" role="switch" data-o="${k}"${o[k] ? ' checked' : ''}><span>${n}</span></label>${sotto}`;
  const opzioni = () => {
    const G0 = griglia({ foglio: o.foglio, ...mis(), b: 0 });
    if (oggetto) return `<div class="seg st-seg">${fogliPer(oggetto.w, oggetto.h, o.b).map((k) => `<button type="button" data-foglio="${k}" aria-pressed="${o.foglio === k}">${NOME_FOGLIO[k] || k}</button>`).join('')}</div>
        <p class="hint">${t('x.stampa.misura_reale', { w: oggetto.w, h: oggetto.h })}${o.foglio === 'Misura' ? t('x.stampa.pagina_sua') : ''}</p>
        <div class="st-opz"><label class="st-int"><input type="checkbox" role="switch" data-abb${o.b ? ' checked' : ''}><span>${t('x.stampa.abbondanza')}</span></label>${interruttore('grigio', t('x.stampa.bn'))}</div>`;
    return `<div class="seg st-seg">${Object.keys(CARTE_FOGLIO).map((k) => `<button type="button" data-foglio="${k}" aria-pressed="${o.foglio === k}">${k}</button>`).join('')}</div>
        <div class="st-pillole">${FORMATI.map((x) => `<button type="button" class="ce-pill${o.formato === x.k ? ' attiva' : ''}" data-formato="${x.k}">${x.nome}${x.w ? ` <span class="mono">${x.w}×${x.h}</span>` : ''}</button>`).join('')}</div>
        ${o.formato === 'libero' ? `<div class="st-libero"><label>${t('x.stampa.larg_l')} <input type="number" min="20" max="200" step="0.5" value="${o.w}" data-mm="w"> mm</label><label>${t('x.stampa.alt_a')} <input type="number" min="20" max="280" step="0.5" value="${o.h}" data-mm="h"> mm</label></div>` : ''}
        ${Math.abs(mis().w / mis().h / (63 / 88) - 1) > 0.03 ? `<p class="hint st-prop">${t('x.stampa.proporzioni')}</p>` : ''}
        <p class="hint">${t('x.stampa.per_foglio', { n: G0.posti.length })}${G0.posti.length ? ` (${G0.cols}×${G0.righe})` : t('x.stampa.non_sta')}${o.b ? t('x.stampa.con_abb', { n: per() }) : ''}${mis().bustine ? t('x.stampa.bustine', { x: mis().bustine }) : ''}</p>
        <div class="st-opz">
          ${interruttore('duplex', t('x.stampa.fronte_retro'), o.duplex ? `<label class="st-int st-sotto"><input type="checkbox" role="switch" data-o="corto"${o.corto ? ' checked' : ''}><span>${t('x.stampa.lato_corto')}</span></label>${visibili().some((c) => c.retro) ? `<p class="hint st-sotto st-lungo">${o.corto ? t('x.stampa.due_facce_corto') : t('x.stampa.due_facce_lungo')}</p>` : ''}` : '')}
          ${interruttore('grigio', t('x.stampa.bn'))}
          <label class="st-int"><input type="checkbox" role="switch" data-abb${o.b ? ' checked' : ''}><span>${t('x.stampa.abbondanza')}</span></label>
        </div>
        <fieldset class="st-linee"><legend>${t('x.stampa.linee')}</legend>
          ${interruttore('crocini', t('x.stampa.crocini'))}
          ${interruttore('guide', t('x.stampa.guide'))}
          <div class="seg st-seg" aria-label="${t('x.stampa.spessore')}">${[['sottile', t('x.stampa.sottile')], ['medio', t('x.stampa.medio')], ['spesso', t('x.stampa.spesso')]].map(([k, n]) => `<button type="button" data-lin="spessore" data-v="${k}" aria-pressed="${o.spessore === k}">${n}</button>`).join('')}</div>
          <div class="seg st-seg" aria-label="${t('x.stampa.colore_guide')}">${[['grigio', t('dv.c.grigio')], ['nero', t('dv.c.nero')], ['cobalto', t('x.stampa.cobalto')]].map(([k, n]) => `<button type="button" data-lin="colore" data-v="${k}" aria-pressed="${o.colore === k}">${n}</button>`).join('')}</div>
        </fieldset>
        <p class="st-avviso" role="note"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/></svg><span>${oggetto ? t('x.stampa.avviso_ogg') : t('x.stampa.avviso_carte')} <a href="#" data-prova>${t('x.stampa.prova')}</a></span></p>`;
  };
  const disegna = () => {
    if (!oggetto) localStorage.setItem('reiner.stampa', JSON.stringify({ foglio: o.foglio, formato: o.formato, w: o.w, h: o.h, guide: o.guide, spessore: o.spessore, colore: o.colore, plotter: o.plotter }));
    dlg.classList.toggle('st-pieno', ed);
    if (ed) return disegnaEditor();
    const seq = sequenza(), { out } = fg(), nf = disp().length, nc = disp().flat().filter(Boolean).length;
    if (pagina >= out.length) pagina = Math.max(0, out.length - 1);
    const nSil = postiSilhouette(griglia(opz())).length;
    dlg.innerHTML = `<form method="dialog" class="st">
      <div class="st-sx">
        <header class="st-testa"><h2>${t('d.stampa')}</h2></header>
        <div class="seg st-seg">${[['tutto', t('d.tutte')], ['selezionate', t('x.stampa.selezionate', { n: selezionate.size })], ['questa', t('x.stampa.questa')]].map(([k, n]) => `<button type="button" data-modo="${k}" aria-pressed="${modo === k}"${(k === 'selezionate' && !selezionate.size) || (k === 'questa' && !questa) ? ' disabled' : ''}>${n}</button>`).join('')}</div>
        <ul class="st-lista">${visibili().map((c) => `<li${c.src ? '' : ' class="senza"'}><img src="${esc(c.mini || (typeof c.src === 'string' ? c.src : ''))}" alt=""><span title="${esc(c.nome)}">${esc(c.nome)}${c.src ? '' : ` <i>${t('x.stampa.senza_img')}</i>`}</span><span class="st-q"><button type="button" data-q="${esc(c.id)}" data-d="-1" aria-label="${t('x.stampa.copia_meno')}">−</button><b>${quante[c.id] || 0}</b><button type="button" data-q="${esc(c.id)}" data-d="1" aria-label="${t('x.stampa.copia_piu')}">+</button></span></li>`).join('')}</ul>
        <p class="st-tot">${nc} ${(oggetto?.nomi || [t('fg.carta'), t('x.stampa.carte')])[nc === 1 ? 0 : 1]} · ${nf} ${nf === 1 ? t('x.stampa.foglio_min') : t('x.stampa.fogli_min')}${pag ? t('x.stampa.a_mano') : ''}</p>
        ${opzioni()}
        <div class="st-azioni" data-azioni><button type="button" class="btn ghost" data-silhouette${nc && nSil && !o.duplex ? '' : ' disabled'} title="${o.duplex ? t('x.stampa.sil_duplex') : !nSil ? t('x.stampa.sil_angoli') : t('x.stampa.sil_info')}">${t('x.stampa.esporta_sil')}</button><button type="button" class="btn ghost" data-editor${per() && seq.length ? '' : ' disabled'}>${t('x.stampa.disponi')}</button><button type="button" class="btn ink" data-pdf${nc && per() ? '' : ' disabled'}>${t('x.stampa.scarica_pdf')}</button></div>
        ${nSil && !o.duplex ? `<p class="hint st-sil">${t('x.stampa.sil_nota', { n: nSil })}</p>` : ''}
        <div class="st-barra" data-barra hidden><span data-barra-t></span><progress max="1" value="0"></progress></div>
      </div>
      <div class="st-dx"><button class="btn ghost icon st-chiudi" value="chiudi" aria-label="${t('lk.chiudi')}" title="${t('lk.chiudi')} (Esc)">×</button>
        <div class="st-nav"><button type="button" class="btn ghost small icon" data-pag="-1" aria-label="${t('x.stampa.foglio_prec')}"${pagina > 0 ? '' : ' disabled'}>‹</button><span>${t('x.stampa.foglio_i_di', { i: out.length ? Math.floor(pagina / (o.duplex ? 2 : 1)) + 1 : 0, n: nf })}${out[pagina] ? ` · <b>${out[pagina].lato === 'fronte' ? t('d.fronte') : t('d.retro')}</b>` : ''}</span><button type="button" class="btn ghost small icon" data-pag="1" aria-label="${t('x.stampa.foglio_succ')}"${pagina < out.length - 1 ? '' : ' disabled'}>›</button></div>
        <div class="st-tela" data-anteprima></div>
      </div></form>`;
    anteprima(out[pagina]);
  };

  /* ---------- M50.1, l'editor dei fogli ---------- */
  const k = () => 2.4 * zoom;   // px per mm nell'editor
  const fai = (fn) => { storia.push(JSON.stringify(pag)); futuro.length = 0; fn(); piu = null; disegna(); };
  const annulla = (da, a) => { if (!da.length) return; a.push(JSON.stringify(pag)); pag = JSON.parse(da.pop()); sel.clear(); piu = null; disegna(); };
  const chiave = (s) => s.split(':').map(Number);
  const disegnaEditor = () => {
    const G = griglia(opz()), K = k(), vis = visibili().filter((c) => c.src);
    const vecchio = dlg.querySelector('[data-pagine]'), sc = vecchio ? [vecchio.scrollTop, vecchio.scrollLeft] : [0, 0];
    const mancano = vis.filter((c) => posate(c.id) < (quante[c.id] || 0));
    const casella = (id, pi, i) => {
      const p = G.posti[i], s = `${pi}:${i}`;
      return `<div class="se-slot${id ? ' piena' : ''}${sel.has(s) ? ' scelta' : ''}" data-slot="${s}" style="left:${p.x * K}px;top:${p.y * K}px;width:${p.w * K}px;height:${p.h * K}px">${id
        ? `<img src="${esc(url(id))}" alt="${esc(perId.get(id)?.nome || '')}" draggable="false"><button type="button" class="se-x" data-svuota="${s}" aria-label="${t('x.stampa.svuota_casella')}">×</button>`
        : `<button type="button" class="se-piu" data-piu="${s}" aria-label="${oggetto ? t('x.stampa.metti_qui') : t('x.stampa.metti_carta')}">+</button>`}${piu === s ? `<div class="se-pop" role="menu">${mancano.length ? mancano.map((c) => `<button type="button" role="menuitem" data-metti="${esc(c.id)}" data-a="${s}"><img src="${esc(url(c.id))}" alt="">${esc(c.nome)}</button>`).join('') : `<p class="hint">${oggetto ? t('x.stampa.tutto_disposto') : t('x.stampa.tutte_disposte')}</p>`}</div>` : ''}</div>`;
    };
    dlg.innerHTML = `<div class="se">
      <header class="se-testa"><button type="button" class="btn ghost small" data-indietro>← ${t('d.stampa')}</button><b>${esc(titolo)}</b><span class="se-sp"></span>
        <button type="button" class="btn ghost small icon" data-annulla aria-label="${t('d.annulla_ctrl_z')}" title="${t('d.annulla_ctrl_z')}"${storia.length ? '' : ' disabled'}>↶</button><button type="button" class="btn ghost small icon" data-ripeti aria-label="${t('x.stampa.ripeti_y')}" title="${t('x.stampa.ripeti_y')}"${futuro.length ? '' : ' disabled'}>↷</button>
        ${o.plotter ? `<span class="hint se-plotter">Plotter: ${PLOTTER[o.plotter]}</span>` : ''}<button type="button" class="btn ink" data-pdf${pag.flat().some(Boolean) ? '' : ' disabled'}>${t('x.stampa.scarica_pdf')}</button>
        <details class="se-menu se-esporta"><summary class="btn ghost small icon" aria-label="${t('x.stampa.altre_uscite')}">⋯</summary><div role="menu">
          <button type="button" data-silhouette${o.duplex ? ' disabled' : ''}>${t('x.stampa.esporta_sil')}</button>
          <button type="button" data-taglio="cricut">${t('x.stampa.taglio_cricut')}</button>
          <button type="button" data-taglio="brother">${t('x.stampa.taglio_brother')}</button>
          <button type="button" data-taglio="dxf">${t('x.stampa.taglio_dxf')}</button>
          <label class="st-int se-segni"><input type="checkbox" role="switch" data-o="segni"${o.segni ? ' checked' : ''}><span>${t('x.stampa.segni_generici')}</span></label>
        </div></details></header>
      <aside class="se-sx">
        <input type="search" class="se-cerca" data-cerca placeholder="${oggetto ? t('x.stampa.cerca_nome') : t('x.stampa.cerca_carta')}" value="${esc(cerca)}">
        <ul class="se-carte">${vis.map((c) => { const n = posate(c.id), q = quante[c.id] || 0; return `<li data-carta="${esc(c.id)}" title="${esc(c.nome)}" data-nome="${esc(c.nome.toLowerCase())}"${cerca && !c.nome.toLowerCase().includes(cerca) ? ' hidden' : ''}><img src="${esc(url(c.id))}" alt="" draggable="false"><span title="${esc(c.nome)}">${esc(c.nome)}</span><span class="se-cont${q && n >= q ? ' fatto' : ''}">${q && n >= q ? '✓ ' : ''}${n} / ${q}</span><span class="st-q"><button type="button" data-q="${esc(c.id)}" data-d="-1" aria-label="${t('x.stampa.copia_meno')}">−</button><button type="button" data-q="${esc(c.id)}" data-d="1" aria-label="${t('x.stampa.copia_piu')}">+</button></span></li>`; }).join('')}</ul>
        <button type="button" class="btn ghost se-riempi" data-riempi>${t('x.stampa.riempi')}</button>
      </aside>
      <main class="se-pagine" data-pagine>
        ${pag.map((ids, pi) => `<section class="se-pagina"><header><span>${t('x.stampa.pagina_n', { n: pi + 1 })}</span><details class="se-menu"><summary aria-label="${t('x.stampa.azioni_pagina')}">⋯</summary><div role="menu"><button type="button" data-pg="duplica" data-p="${pi}">${t('x.stampa.duplica_pagina')}</button><button type="button" data-pg="svuota" data-p="${pi}">${t('x.stampa.svuota_pagina')}</button><button type="button" data-pg="elimina" data-p="${pi}"${pag.length > 1 ? '' : ' disabled'}>${t('x.stampa.elimina_pagina')}</button></div></details></header>
          <div class="se-foglio" style="width:${G.pw * K}px;height:${G.ph * K}px"><svg class="se-linee" viewBox="0 0 ${G.pw} ${G.ph}" aria-hidden="true">${svgTratti(T(), 0.3)}${segni().map((q) => `<rect x="${q.x}" y="${q.y}" width="${q.s}" height="${q.s}"/>`).join('')}</svg>${ids.map((id, i) => casella(id, pi, i)).join('')}</div></section>`).join('')}
        <button type="button" class="btn ghost se-add" data-addpag>+ ${t('x.stampa.aggiungi_pagina')}</button>
      </main>
      <div class="se-zoom"><button type="button" data-zoom="-1" aria-label="${t('d.riduci')}">−</button><span>${Math.round(zoom * 100)}%</span><button type="button" data-zoom="1" aria-label="${t('x.stampa.ingrandisci')}">+</button></div>
      <aside class="se-dx">${opzioni()}<div class="st-barra" data-barra hidden><span data-barra-t></span><progress max="1" value="0"></progress></div></aside>
    </div>`;
    const nuovo = dlg.querySelector('[data-pagine]'); [nuovo.scrollTop, nuovo.scrollLeft] = sc;
  };
  const apriEditor = async () => {
    try { await Promise.all(visibili().filter((c) => c.src).map(srcDi)); } catch (e) { toast(e.message, true); }
    if (!pag) pag = auto();
    if (!pag.length) pag = [Array(per()).fill(null)];
    ed = true; disegna();
  };

  /* Trascinamento a puntatore: la carta segue il mouse ridotta e velata; la casella sotto si accende; al rilascio
     la carta vola nella casella e prende la sua misura esatta (120 ms). Fuori dalle caselle torna indietro. */
  let tr = null;
  const giu = (ev) => {
    if (!ed || ev.button !== 0 || ev.target.closest('button, input, summary, .se-pop')) return;
    const src = ev.target.closest('[data-carta], .se-slot.piena');
    if (!src) return;
    const da = src.dataset.slot || null;
    tr = { id: src.dataset.carta || pag[chiave(da)[0]][chiave(da)[1]], da, src, x0: ev.clientX, y0: ev.clientY, ghost: null, sopra: null, ctrl: ev.ctrlKey || ev.metaKey || ev.shiftKey };
    ev.preventDefault();
  };
  const muovi = (ev) => {
    if (!tr) return;
    if (!tr.ghost) {
      if (Math.hypot(ev.clientX - tr.x0, ev.clientY - tr.y0) < 4) return;
      const G = griglia(opz()), w = G.posti[0].w * k() * 0.9, h = G.posti[0].h * k() * 0.9;
      tr.ghost = Object.assign(document.createElement('div'), { className: 'se-ghost', innerHTML: `<img src="${esc(url(tr.id))}" alt=""><span class="se-swap" aria-hidden="true">⇄</span>` });
      Object.assign(tr.ghost.style, { width: `${w}px`, height: `${h}px` });
      tr.w = w; tr.h = h;
      dlg.append(tr.ghost);
      if (tr.da) tr.src.classList.add('origine');
      piu = null; dlg.querySelector('.se-pop')?.remove();
    }
    Object.assign(tr.ghost.style, { left: `${ev.clientX - tr.w / 2}px`, top: `${ev.clientY - tr.h / 2}px` });
    const pg = dlg.querySelector('[data-pagine]'), r = pg.getBoundingClientRect();   // vicino al bordo le pagine scorrono
    if (ev.clientY > r.bottom - 48) pg.scrollTop += 20; else if (ev.clientY < r.top + 48) pg.scrollTop -= 20;
    const sotto = dlg.ownerDocument.elementFromPoint(ev.clientX, ev.clientY)?.closest('.se-slot') || null;
    if (sotto !== tr.sopra) { tr.sopra?.classList.remove('sopra'); sotto?.classList.add('sopra'); tr.sopra = sotto; }
    tr.ghost.classList.toggle('scambio', !!(tr.da && sotto && sotto !== tr.src && sotto.classList.contains('piena')));
  };
  const su = () => {
    if (!tr) return;
    const t = tr; tr = null;
    if (!t.ghost) {   // un clic, non un trascinamento: selezione delle caselle
      if (!t.da) return;
      if (t.ctrl) { if (sel.has(t.da)) sel.delete(t.da); else sel.add(t.da); } else sel = sel.size === 1 && sel.has(t.da) ? new Set() : new Set([t.da]);
      dlg.querySelectorAll('.se-slot').forEach((s) => s.classList.toggle('scelta', sel.has(s.dataset.slot)));
      return;
    }
    const meta = t.sopra && t.sopra !== t.src ? t.sopra : null, r = (meta || t.src).getBoundingClientRect();
    t.sopra?.classList.remove('sopra');
    Object.assign(t.ghost.style, { transition: 'left 120ms ease-out, top 120ms ease-out, width 120ms ease-out, height 120ms ease-out, opacity 120ms', left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, opacity: meta ? '1' : '0.4' });
    t.ghost.classList.remove('scambio');
    setTimeout(() => {
      t.ghost.remove(); t.src.classList.remove('origine');
      if (!meta) return;
      const [pa, ia] = chiave(meta.dataset.slot);
      fai(() => { const prima = pag[pa][ia]; pag[pa][ia] = t.id; if (t.da) { const [pd, id2] = chiave(t.da); pag[pd][id2] = prima; } });
    }, 120);
  };
  const tasti = (ev) => {
    if (!ed || ev.target.matches('input')) return;
    const c = ev.ctrlKey || ev.metaKey;
    if (c && ev.key.toLowerCase() === 'z' && !ev.shiftKey) { ev.preventDefault(); annulla(storia, futuro); }
    else if (c && (ev.key.toLowerCase() === 'y' || (ev.key.toLowerCase() === 'z' && ev.shiftKey))) { ev.preventDefault(); annulla(futuro, storia); }
    else if ((ev.key === 'Delete' || ev.key === 'Backspace') && sel.size) { ev.preventDefault(); const s = [...sel]; sel.clear(); fai(() => s.forEach((x) => { const [p, i] = chiave(x); if (pag[p]) pag[p][i] = null; })); }
  };
  dlg.addEventListener('pointerdown', giu);
  window.addEventListener('pointermove', muovi);
  window.addEventListener('pointerup', su);
  window.addEventListener('keydown', tasti);   // dopo un ridisegno il focus può finire fuori dal dialogo
  dlg.addEventListener('input', (ev) => {
    if (ev.target.dataset.cerca === undefined) return;
    cerca = ev.target.value.trim().toLowerCase();
    dlg.querySelectorAll('[data-carta]').forEach((li) => { li.hidden = !!cerca && !li.dataset.nome.includes(cerca); });
  });
  // Esc nell'editor torna al dialogo Stampa invece di chiudere tutto
  dlg.addEventListener('cancel', (ev) => { if (ed) { ev.preventDefault(); ed = false; disegna(); } });

  const anteprima = async (pg) => {
    const g0 = ++gen, box = dlg.querySelector('[data-anteprima]'), G = griglia(opz());
    const linee = pg && pg.lato === 'fronte' ? T() : [];
    const img = async (c) => (pg.lato === 'retro' ? (await prepara(await dorsoDi(c), c.w, c.h, o.b, o.grigio)).url : (await prepara(await srcDi(c.c), c.w, c.h, o.b, o.grigio)).url);
    const svg = (imgs) => `<svg viewBox="0 0 ${G.pw} ${G.ph}" class="st-foglio"${G.pw > G.ph ? ' style="width:100%;height:auto"' : ''} role="img" aria-label="${t('x.stampa.anteprima_foglio')}"><rect width="${G.pw}" height="${G.ph}" fill="#FFFFFF"/>${(pg?.carte || []).map((c, i) => (imgs[i] ? `<image href="${imgs[i]}" x="${c.x - o.b}" y="${c.y - o.b}" width="${c.w + 2 * o.b}" height="${c.h + 2 * o.b}" preserveAspectRatio="none"/>` : `<rect x="${c.x}" y="${c.y}" width="${c.w}" height="${c.h}" fill="#E6E6EA"/>`)).join('')}${svgTratti(linee, 0.3)}</svg>`;
    box.innerHTML = svg([]);
    if (!pg) return;
    try { const imgs = await Promise.all(pg.carte.map(img)); if (g0 === gen) box.innerHTML = svg(imgs); } catch (e) { toast(t('x.stampa.anteprima_err', { e: e.message }), true); }
  };
  const scarica = async () => {
    const { G, out } = fg();
    const barra = dlg.querySelector('[data-barra]'), pr = barra.querySelector('progress');
    barra.hidden = false; dlg.querySelector('[data-pdf]').disabled = true;
    const nf = disp().length;
    barra.querySelector('[data-barra-t]').textContent = nf === 1 ? t('x.stampa.preparo_1', { n: nf }) : t('x.stampa.preparo_n', { n: nf });
    try {
      const uniche = [...new Set(out.flatMap((pg) => pg.carte.map((c) => c.c)).filter(Boolean))], indice = new Map(), immagini = [];
      for (const [i, c] of uniche.entries()) { indice.set(c, immagini.length); immagini.push(await prepara(await srcDi(c), mis().w, mis().h, o.b, o.grigio)); pr.value = (i + 1) / (uniche.length + 1); }
      const iD = immagini.length;
      if (o.duplex) immagini.push(await prepara(dorso || dorsoGenerico(), mis().w, mis().h, o.b, o.grigio));
      const indiceR = new Map();   // i retro delle carte a due facce, una immagine per carta
      if (o.duplex) for (const c of [...new Set(out.flatMap((pg) => pg.carte.map((x) => x.r)).filter(Boolean))]) { indiceR.set(c, immagini.length); immagini.push(await prepara(await retroDi(c), mis().w, mis().h, o.b, o.grigio)); }
      const L = T();
      const pagine = out.map((pg) => ({ posa: pg.carte.map((c) => ({ i: pg.lato === 'retro' ? (c.r ? indiceR.get(c.r) : iD) : indice.get(c.c), x: c.x - o.b, y: c.y - o.b, w: c.w + 2 * o.b, h: c.h + 2 * o.b })), tratti: pg.lato === 'fronte' ? L : [], segni: pg.lato === 'fronte' ? segni() : [] }));
      const u = URL.createObjectURL(scriviPdf(pagine, G.pw, G.ph, immagini));
      const a = Object.assign(document.createElement('a'), { href: u, download: `${nomeFile}-${o.foglio.toLowerCase()}-${mis().w}x${mis().h}${o.duplex ? '-fronte-retro' : ''}${o.grigio ? '-bn' : ''}.pdf` });
      document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 10000);
      pr.value = 1; toast(out.length === 1 ? t('x.stampa.pdf_1', { n: out.length }) : t('x.stampa.pdf_n', { n: out.length }));
    } catch (e) { toast(e.message, true); }
    barra.hidden = true; dlg.querySelector('[data-pdf]').disabled = false;
  };
  const PLOTTER = { silhouette: 'Silhouette', cricut: 'Cricut', brother: 'Brother ScanNCut', dxf: 'DXF' };
  /** M50.3: un file di taglio per foglio, con la stessa impaginazione del PDF (stampa il PDF, poi taglia con questo). */
  const taglio = async (tipo) => {
    o.plotter = tipo;
    const { G, out } = fg(), fronti = out.filter((pg) => pg.lato === 'fronte'), sg = segni();
    for (const [f, pg] of fronti.entries()) {
      const posti = pg.carte.map(({ x, y, w, h }) => ({ x, y, w, h }));
      const testo = tipo === 'dxf' ? dxfTaglio(G, posti, sg) : svgTaglio(G, posti, sg);
      const u = URL.createObjectURL(new Blob([testo], { type: tipo === 'dxf' ? 'application/dxf' : 'image/svg+xml' }));
      const a = Object.assign(document.createElement('a'), { href: u, download: `${nomeFile}-taglio-${tipo}-${o.foglio.toLowerCase()}-${mis().w}x${mis().h}-foglio-${f + 1}.${tipo === 'dxf' ? 'dxf' : 'svg'}` });
      document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 10000);
      await new Promise((ok) => setTimeout(ok, 400));
    }
    toast(t('x.stampa.taglio_pronto', { n: fronti.length, p: PLOTTER[tipo], s: o.segni ? t('x.stampa.segni_accesi') : '' }));
    disegna();
  };
  /** Un SVG per foglio (Studio apre una pagina per file), con gli angoli liberi per i segni di registrazione. */
  const silhouette = async () => {
    const seq = disp().flat().filter(Boolean).map((id) => perId.get(id)), G = griglia(opz()), posti = postiSilhouette(G);
    const barra = dlg.querySelector('[data-barra]'), pr = barra.querySelector('progress');
    const nf = Math.ceil(seq.length / posti.length);
    barra.hidden = false; barra.querySelector('[data-barra-t]').textContent = nf === 1 ? t('x.stampa.preparo_sil_1', { n: nf, c: posti.length }) : t('x.stampa.preparo_sil_n', { n: nf, c: posti.length });
    try {
      for (let f = 0; f < nf; f++) {
        const qui = seq.slice(f * posti.length, (f + 1) * posti.length);
        const cc = [];
        for (const [i, c] of qui.entries()) cc.push({ ...posti[i], url: (await prepara(await srcDi(c), mis().w, mis().h, o.b, o.grigio)).url });
        const u = URL.createObjectURL(new Blob([svgSilhouette(G, cc, o.b)], { type: 'image/svg+xml' }));
        const a = Object.assign(document.createElement('a'), { href: u, download: `${nomeFile}-silhouette-${o.foglio.toLowerCase()}-${mis().w}x${mis().h}-foglio-${f + 1}.svg` });
        document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 10000);
        pr.value = (f + 1) / nf;
        await new Promise((ok) => setTimeout(ok, 400));   // più scaricamenti di fila: il browser li accetta se non partono insieme
      }
      toast(t('x.stampa.sil_pronto', { n: nf }));
    } catch (e) { toast(e.message, true); }
    barra.hidden = true;
  };
  dlg.addEventListener('click', (ev) => {
    const t = ev.target.closest('button, a, input');
    if (!t) { if (piu && !ev.target.closest('.se-pop')) { piu = null; disegna(); } return; }
    if (t.dataset.modo) { modo = t.dataset.modo; pag = null; pagina = 0; disegna(); }
    else if (t.dataset.q) { quante[t.dataset.q] = Math.max(0, Math.min(99, (quante[t.dataset.q] || 0) + Number(t.dataset.d))); if (!ed) pag = null; disegna(); }
    else if (t.dataset.foglio) { o.foglio = t.dataset.foglio; pagina = 0; riflowa(); disegna(); }
    else if (t.dataset.formato) { o.formato = t.dataset.formato; pagina = 0; riflowa(); disegna(); }
    else if (t.dataset.lin) { o[t.dataset.lin] = t.dataset.v; disegna(); }
    else if (t.dataset.pag) { pagina += Number(t.dataset.pag); disegna(); }
    else if (t.dataset.pdf !== undefined) scarica();
    else if (t.dataset.silhouette !== undefined) { o.plotter = 'silhouette'; silhouette(); }
    else if (t.dataset.taglio) taglio(t.dataset.taglio);
    else if (t.dataset.editor !== undefined) apriEditor();
    else if (t.dataset.indietro !== undefined) { ed = false; pagina = 0; disegna(); }
    else if (t.dataset.annulla !== undefined) annulla(storia, futuro);
    else if (t.dataset.ripeti !== undefined) annulla(futuro, storia);
    else if (t.dataset.riempi !== undefined) fai(() => { pag = auto(); if (!pag.length) pag = [Array(per()).fill(null)]; sel.clear(); });
    else if (t.dataset.addpag !== undefined) fai(() => pag.push(Array(per()).fill(null)));
    else if (t.dataset.pg) {
      const p = Number(t.dataset.p);
      fai(() => { if (t.dataset.pg === 'duplica') pag.splice(p + 1, 0, [...pag[p]]); else if (t.dataset.pg === 'svuota') pag[p].fill(null); else if (pag.length > 1) pag.splice(p, 1); sel.clear(); });
    }
    else if (t.dataset.svuota) { const [p, i] = chiave(t.dataset.svuota); sel.delete(t.dataset.svuota); fai(() => { pag[p][i] = null; }); }
    else if (t.dataset.piu) { piu = piu === t.dataset.piu ? null : t.dataset.piu; disegna(); }
    else if (t.dataset.metti) { const [p, i] = chiave(t.dataset.a); fai(() => { pag[p][i] = t.dataset.metti; }); }
    else if (t.dataset.zoom) { zoom = Math.max(0.5, Math.min(2, Math.round((zoom + Number(t.dataset.zoom) * 0.25) * 100) / 100)); disegna(); }
    else if (t.dataset.prova !== undefined) { ev.preventDefault(); const u = URL.createObjectURL(foglioDiProva(o.foglio)); const a = Object.assign(document.createElement('a'), { href: u, download: `foglio-di-prova-${o.foglio.toLowerCase()}.pdf` }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 10000); }
  });
  dlg.addEventListener('change', (ev) => {
    const t = ev.target;
    if (t.dataset.o) { o[t.dataset.o] = t.checked; if (t.dataset.o === 'duplex' && !t.checked) o.corto = false; if (t.dataset.o === 'segni') riflowa(); pagina = 0; disegna(); }
    else if (t.dataset.abb !== undefined) { o.b = t.checked ? 3 : 0; pagina = 0; riflowa(); disegna(); }
    else if (t.dataset.mm) { o[t.dataset.mm] = Math.max(20, Math.min(280, Number(t.value) || 20)); pagina = 0; riflowa(); disegna(); }
  });
  dlg.addEventListener('close', () => { window.removeEventListener('pointermove', muovi); window.removeEventListener('pointerup', su); window.removeEventListener('keydown', tasti); dlg.remove(); });
  disegna();
  dlg.showModal();
  return dlg;
}
