// M71.2: vista daltonici e controllo colori (richiesta di design 42). Tutto in locale, niente AI.
// Simulazione: matrici di Machado, Oliveira e Fernandes (2009), gravità 1, in RGB lineare; la scala di grigi è la luminanza.
// Distanza fra colori: OKLab × 100 (circa 1 = appena percepibile). Contrasto: WCAG 2.x.

export const VISTE = ['normale', 'deuteranopia', 'protanopia', 'tritanopia', 'grigi'];
export const VISTE_DALT = ['deuteranopia', 'protanopia', 'tritanopia'];
const M = {
  protanopia: [0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998],
  deuteranopia: [0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.011820, 0.042940, 0.968881],
  tritanopia: [1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.303900],
  grigi: [0.2126, 0.7152, 0.0722, 0.2126, 0.7152, 0.0722, 0.2126, 0.7152, 0.0722],
};
/** Soglie in OKLab×100: sotto CONFUSI due colori si scambiano, sotto VICINI si distinguono a fatica. Sopra DIVERSI erano diversi davvero. */
export const SOGLIE = { confusi: 7, vicini: 15, diversi: 20 };

const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const gam = (c) => Math.round(255 * Math.min(1, Math.max(0, c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)));
/** «#abc», «#aabbcc» o «#aabbccdd» → [r, g, b] 0-255; null se non è un colore esadecimale (gradienti, @chiavi non risolte). */
export function rgb(hex) {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(String(hex || '').trim());
  if (!m) return null;
  const h = m[1].length === 3 ? [...m[1]].map((c) => c + c).join('') : m[1].slice(0, 6);
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
}
const esa = (c) => `#${c.map((x) => x.toString(16).padStart(2, '0')).join('')}`.toUpperCase();
/** Il colore come lo vede chi ha quella forma di daltonismo. */
export function simula(hex, vista) {
  const c = rgb(hex);
  if (!c || !M[vista]) return c ? esa(c) : hex;
  const l = c.map(lin), m = M[vista];
  return esa([0, 1, 2].map((r) => gam(m[r * 3] * l[0] + m[r * 3 + 1] * l[1] + m[r * 3 + 2] * l[2])));
}
function oklab(hex) {
  const [r, g, b] = rgb(hex).map(lin);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
/** Distanza percepita fra due colori (OKLab × 100). */
export const distanza = (a, b) => { const x = oklab(a), y = oklab(b); return 100 * Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); };

/** Le coppie di voci che si distinguono a vista normale ma si confondono in almeno una forma di daltonismo.
 *  voci: [{nome, colori: [hex, …]}] (più colori = la carta cambia in più punti: basta che uno resti distinguibile).
 *  → [{a, b, coloreA, coloreB, viste: [...], peggiore, gravita: 'confusi'|'vicini', d}] dalla più grave. */
export function coppieConfuse(voci) {
  const out = [];
  for (let i = 0; i < voci.length; i++) for (let j = i + 1; j < voci.length; j++) {
    const A = voci[i], B = voci[j], n = Math.min(A.colori.length, B.colori.length);
    const idx = [...Array(n).keys()].filter((k) => rgb(A.colori[k]) && rgb(B.colori[k]) && distanza(A.colori[k], B.colori[k]) >= SOGLIE.diversi);
    if (!idx.length) continue;   // già simili a vista normale: non è una questione di daltonismo
    const per = VISTE_DALT.map((v) => ({ v, d: Math.max(...idx.map((k) => distanza(simula(A.colori[k], v), simula(B.colori[k], v)))) }));
    const viste = per.filter((x) => x.d < SOGLIE.vicini);
    if (!viste.length) continue;
    const peggiore = per.reduce((p, x) => (x.d < p.d ? x : p));
    const k = idx.reduce((p, x) => (distanza(A.colori[x], B.colori[x]) > distanza(A.colori[p], B.colori[p]) ? x : p));
    out.push({ a: A.nome, b: B.nome, i: k, coloreA: A.colori[k], coloreB: B.colori[k], viste: viste.map((x) => x.v), peggiore: peggiore.v, gravita: peggiore.d < SOGLIE.confusi ? 'confusi' : 'vicini', d: peggiore.d });
  }
  return out.sort((x, y) => x.d - y.d);
}

const lum = (hex) => { const [r, g, b] = rgb(hex).map(lin); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
/** Rapporto di contrasto WCAG (1-21). */
export const contrasto = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
/** La soglia WCAG AA: 3 per i testi grandi, 4,5 per gli altri. */
export const sogliaTesto = (grande) => (grande ? 3 : 4.5);
/** Il testo scurito o schiarito (verso il nero o il bianco, il più vicino al colore di partenza) finché arriva alla soglia sul fondo. */
export function aggiustaTesto(testo, fondo, soglia) {
  const c = rgb(testo), verso = lum(fondo) > 0.18 ? [0, 0, 0] : [255, 255, 255];
  for (let t = 0; t <= 1.0001; t += 0.02) {
    const x = esa(c.map((v, i) => Math.round(v + (verso[i] - v) * t)));
    if (contrasto(x, fondo) >= soglia) return x;
  }
  return esa(verso);
}
/** Okabe e Ito (2008): otto colori che restano distinguibili con tutte e tre le forme di daltonismo. */
export const PALETTE_SICURA = ['#0072B2', '#E69F00', '#009E73', '#CC79A7', '#D55E00', '#56B4E9', '#F0E442', '#000000'];
/** n colori dalla palette sicura, scelti in modo che nessuna coppia si confonda; parte dai più vicini ai colori di prima. */
export function coloriSicuri(prima) {
  const scelti = [];
  for (const c of prima) {
    const ok = PALETTE_SICURA.filter((p) => !scelti.includes(p) && scelti.every((s) => VISTE_DALT.every((v) => distanza(simula(p, v), simula(s, v)) >= SOGLIE.vicini)));
    const lista = ok.length ? ok : PALETTE_SICURA.filter((p) => !scelti.includes(p));
    scelti.push((rgb(c) ? lista.reduce((a, b) => (distanza(a, c) <= distanza(b, c) ? a : b)) : lista[0]) || PALETTE_SICURA[scelti.length % PALETTE_SICURA.length]);
  }
  return scelti;
}
/** Forme che si distinguono senza colore, una per voce. */
export const SIMBOLI = ['●', '▲', '■', '◆', '★', '✚', '⬟', '✖'];

/** I filtri SVG della simulazione (feColorMatrix lavora già in RGB lineare), da mettere una volta nella pagina. */
export const filtriSVG = () => `<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false">${Object.entries(M).map(([k, m]) => `<filter id="dalt-${k}" color-interpolation-filters="linearRGB"><feColorMatrix type="matrix" values="${[0, 1, 2].map((r) => `${m[r * 3]} ${m[r * 3 + 1]} ${m[r * 3 + 2]} 0 0`).join(' ')} 0 0 0 1 0"/></filter>`).join('')}</svg>`;
/** Il nome del colore, come chiave per lingua.js (dv.c.<nome>): dalla tinta, la luminosità e la saturazione. */
export function nomeColore(hex) {
  const c = rgb(hex);
  if (!c) return 'altro';
  const [r, g, b] = c.map((x) => x / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, s = mx === mn ? 0 : (mx - mn) / (1 - Math.abs(2 * l - 1));
  if (l < 0.12) return 'nero';
  if (l > 0.92) return 'bianco';
  if (s < 0.15) return 'grigio';
  const h = mx === mn ? 0 : mx === r ? (60 * ((g - b) / (mx - mn)) + 360) % 360 : mx === g ? 60 * ((b - r) / (mx - mn)) + 120 : 60 * ((r - g) / (mx - mn)) + 240;
  if (h < 15 || h >= 345) return l > 0.7 ? 'rosa' : 'rosso';
  if (h < 44) return l < 0.35 ? 'marrone' : 'arancione';
  if (h < 70) return l < 0.35 ? 'marrone' : 'giallo';
  if (h < 165) return 'verde';
  if (h < 207) return 'azzurro';
  if (h < 255) return 'blu';
  if (h < 290) return 'viola';
  return 'rosa';
}
