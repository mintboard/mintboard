// M57.8b (richiesta 35): plance, tappetini e segnapunti nell'editor delle carte. Qui la parte senza interfaccia:
// formati per componente, geometria del tracciato, aree per carte.json (contratto in contesto/digital.md), disegno e modelli base.
// Unità: decimi di mm, come le carte.
import { esc, valoriSicuri } from './lib.js';
import { dimFormato } from './archetipi.js'; import { t as tr } from './lingua.js';

/** [id, etichetta, id orizzontale o null] per componente; il primo è quello già scelto nel dialog. */
export const FORMATI_COMP = {
  carte: [['poker', tr('x.oggetti.poker')], ['bridge', tr('x.oggetti.bridge')], ['tarocco', tr('x.oggetti.tarocco')], ['mini', tr('x.oggetti.mini')], ['quadrata', tr('x.oggetti.quadrata')], ['grande', tr('x.oggetti.grande')]],
  plancia: [['a4', tr('x.oggetti.a4'), 'a4-o'], ['a5', tr('x.oggetti.a5'), 'a5-o'], ['plancia-q', tr('x.oggetti.quadrata')]],
  tappetino: [['tappetino', tr('x.oggetti.tappetino')], ['a3-o', tr('x.oggetti.a3'), 'a3'], ['mezzo', tr('x.oggetti.mezzo'), 'mezzo-v']],
  segnapunti: [['striscia', tr('x.oggetti.striscia')], ['bordo-a4', tr('x.oggetti.bordo_a4')], ['bordo-q', tr('x.oggetti.bordo_q')]],
};
export const NOMI_COMP = { carte: tr('x.oggetti.carte'), plancia: tr('x.oggetti.plancia'), tappetino: tr('x.oggetti.tappetino'), segnapunti: tr('x.oggetti.segnapunti') };

/** Le caselle di un tracciato, in ordine di gioco: [{i, n, x, y, w, h}] nelle unità del design. */
export const caselleTracciato = (e) => {
  const N = Math.max(2, Math.min(200, Math.round(e.caselle || 10))), da = Number(e.da) || 0, passo = Number(e.passo) || 1, out = [];
  const metti = (x, y, w, h) => out.push({ i: out.length, n: da + out.length * passo, x, y, w, h });
  if (e.forma === 'bordo') {
    const s = (2 * (e.w + e.h)) / (N + 4), a = Math.max(2, Math.round(e.w / s)), b = Math.max(2, Math.ceil((N + 4) / 2 - a)), cw = e.w / a, ch = e.h / b;
    const giro = [];   // dall'angolo in basso a sinistra, in senso orario
    for (let r = b - 1; r >= 0; r--) giro.push([0, r]);
    for (let c = 1; c < a; c++) giro.push([c, 0]);
    for (let r = 1; r < b; r++) giro.push([a - 1, r]);
    for (let c = a - 2; c >= 1; c--) giro.push([c, b - 1]);
    const ord = e.senso === 'antiorario' ? [giro[0], ...giro.slice(1).reverse()] : giro;
    for (const [c, r] of ord.slice(0, N)) metti(e.x + c * cw, e.y + r * ch, cw, ch);   // shortcut: se il giro ha più posti di N, gli ultimi restano vuoti
  } else if (e.forma === 'serpentina') {
    const righe = Math.max(2, Math.round(Math.sqrt((N * e.h) / e.w))), col = Math.ceil(N / righe), cw = e.w / col, ch = e.h / righe;
    for (let i = 0; i < N; i++) { const r = Math.floor(i / col), c = r % 2 ? col - 1 - (i % col) : i % col; metti(e.x + c * cw, e.y + r * ch, cw, ch); }
  } else {
    const oriz = e.w >= e.h, c = (oriz ? e.w : e.h) / N;
    for (let i = 0; i < N; i++) metti(oriz ? e.x + i * c : e.x, oriz ? e.y : e.y + i * c, oriz ? c : e.w, oriz ? e.h : c);
  }
  return out;
};
/** I posti di uno spazio risorse: cerchi [{x, y, r}]. */
export const postiSpazio = (e) => {
  const N = Math.max(1, Math.min(50, Math.round(e.posti || 1))), top = e.nome ? Math.min(e.h * 0.3, 60) : 0, H = e.h - top;
  const col = e.disposizione === 'colonna' ? 1 : e.disposizione === 'griglia' ? Math.ceil(Math.sqrt((N * e.w) / H)) : N, righe = Math.ceil(N / col), cw = e.w / col, ch = H / righe;
  return Array.from({ length: N }, (_, i) => ({ x: e.x + ((i % col) + 0.5) * cw, y: e.y + top + (Math.floor(i / col) + 0.5) * ch, r: Math.min(cw, ch) * 0.38 }));
};

const mm = (v) => Math.round(v) / 10;
const box = (e) => ({ x: mm(e.x), y: mm(e.y), w: mm(e.w), h: mm(e.h) });
/** Le aree del fronte per carte.json: in mm, con le caselle già calcolate (contratto M57.8b). */
export const areeDi = (elementi) => (elementi || []).filter((e) => !e.nascosto && ['zona', 'tracciato', 'spazio'].includes(e.tipo)).map((e) => {
  const a = { tipo: e.tipo, nome: String(e.nome || ''), ...box(e) };
  if (e.tipo === 'zona') Object.assign(a, { per: e.per || 'carte', disposizione: e.disposizione || 'pila', di: e.di || 'tutti', max: Number(e.max) || 0, coperte: Boolean(e.coperte) }, e.ruolo ? { ruolo: e.ruolo } : {});
  if (e.tipo === 'tracciato') {
    const sp = e.speciali || {};
    Object.assign(a, { forma: e.forma || 'linea', da: Number(e.da) || 0, passo: Number(e.passo) || 1, ...(e.punteggio ? { punteggio: true } : {}),
      caselle: caselleTracciato(e).map((c) => ({ n: c.n, ...box(c), ...(sp[c.i] ? Object.fromEntries(['testo', 'icona', 'colore'].filter((k) => sp[c.i][k]).map((k) => [k, sp[c.i][k]])) : {}) })) });
  }
  if (e.tipo === 'spazio') Object.assign(a, { risorsa: e.risorsa || '', posti: Number(e.posti) || 1, disposizione: e.disposizione || 'riga' }, e.max ? { max: Number(e.max) } : {});
  return a;
});

const F_TXT = "'Schibsted Grotesk', sans-serif";
/** Disegno minimo (l'aspetto fine arriva dopo la richiesta 35): grigi neutri, colore e bordo dall'elemento. c = colore risolto. */
export const svgOggetto = (el, c, bordo, tr, { esporta = false, formatoCarta, icona = '' } = {}) => {
  el = valoriSicuri(el);
  const b = bordo || '#55555E', sw = el.spessore ?? 4, trasp = `<rect x="${el.x}" y="${el.y}" width="${el.w}" height="${el.h}" fill="transparent"/>`;
  const etichetta = (x, y, t, m) => (t ? `<text x="${x}" y="${y}" font-family="${F_TXT}" font-weight="600" font-size="${m}" fill="${b}">${esc(t)}</text>` : '');
  if (el.tipo === 'zona') {
    const m = Math.max(24, Math.min(70, Math.min(el.w, el.h) * 0.12));
    let sag = '';
    if (!esporta && (el.per || 'carte') === 'carte') {   // la sagoma di una carta, in grigio chiaro
      const fc = dimFormato(formatoCarta || 'poker'), k = Math.min((el.w * 0.8) / fc.w, (el.h - m * 1.6) * 0.9 / fc.h), w = fc.w * k, h = fc.h * k;
      if (w > 20) sag = `<rect x="${el.x + (el.w - w) / 2}" y="${el.y + m * 1.4 + (el.h - m * 1.4 - h) / 2}" width="${w}" height="${h}" rx="${w * 0.05}" fill="#000" fill-opacity="0.06"/>`;
    }
    return `<g${tr}><rect x="${el.x}" y="${el.y}" width="${el.w}" height="${el.h}" rx="${el.raggio ?? 30}" fill="${c}" stroke="${b}" stroke-width="${sw}"${el.tratto === 'pieno' ? '' : ` stroke-dasharray="${sw * 4} ${sw * 3}"`}/>${sag}${etichetta(el.x + m * 0.6, el.y + m * 1.25, el.nome, m)}</g>`;
  }
  if (el.tipo === 'tracciato') {
    const sp = el.speciali || {}, ogni = Number(el.numeri) || 1;
    const celle = caselleTracciato(el).map((q) => {
      const s = sp[q.i] || {}, g = Math.min(q.w, q.h) * 0.06, f = Math.min(q.w, q.h) * 0.4 * Math.min(1, 2.6 / Math.max(1, String(s.testo ?? q.n).length)), testo = s.testo ?? (q.n % ogni === 0 ? String(q.n) : '');
      return `<rect x="${q.x + g / 2}" y="${q.y + g / 2}" width="${Math.max(1, q.w - g)}" height="${Math.max(1, q.h - g)}" rx="${Math.min(q.w, q.h) * 0.12}" fill="${s.colore || (el.alterna && q.i % 2 ? '#E4E4E8' : c)}" stroke="${b}" stroke-width="${sw}" data-casella="${q.i}"/>`
        + (testo ? `<text x="${q.x + q.w / 2}" y="${q.y + q.h / 2}" text-anchor="middle" dominant-baseline="central" font-family="${F_TXT}" font-weight="${q.n && q.n % 10 === 0 ? 800 : 500}" font-size="${f}" fill="${b}">${esc(testo)}</text>` : '')
        // richiesta 35: la casella speciale tiene il suo numero, piccolo in alto a sinistra, così il tracciato conta ancora
        + (s.testo ? `<text x="${q.x + g + Math.min(q.w, q.h) * 0.06}" y="${q.y + g + Math.min(q.w, q.h) * 0.06}" dominant-baseline="hanging" font-family="ui-monospace, Consolas, monospace" font-size="${Math.min(q.w, q.h) * 0.2}" fill="${b}" opacity=".75">${q.n}</text>` : '');
    }).join('');
    return `<g${tr}>${trasp}${celle}</g>`;
  }
  if (el.tipo === 'spazio') {
    const m = Math.min(el.h * 0.3, 60) * 0.7;
    return `<g${tr}><rect x="${el.x}" y="${el.y}" width="${el.w}" height="${el.h}" rx="${el.raggio ?? 24}" fill="${c}" stroke="${b}" stroke-width="${sw}"/>${etichetta(el.x + m * 0.5, el.y + m * 1.2, el.nome, m)}`
      + postiSpazio(el).map((p) => `<circle cx="${p.x}" cy="${p.y}" r="${p.r}" fill="none" stroke="${b}" stroke-opacity="0.6" stroke-width="${Math.max(2, sw * 0.75)}" stroke-dasharray="${p.r * 0.35} ${p.r * 0.25}"/>${icona ? `<image href="${esc(icona)}" x="${p.x - p.r * 0.7}" y="${p.y - p.r * 0.7}" width="${p.r * 1.4}" height="${p.r * 1.4}" opacity="0.3"/>` : ''}`).join('') + '</g>';   // richiesta 35 §4: l'icona della risorsa al 30%
  }
  return '';
};

/** Gli elementi nuovi, al centro del riquadro (cx, cy) e in proporzione al formato. */
export const nuovoOggetto = (tipo, F, formatoCarta = 'poker') => {
  const u = Math.min(F.w, F.h), base = { colore: '#FFFFFF', bordo: '#55555E', spessore: Math.max(3, Math.round(u / 400)) };
  if (tipo === 'zona') { const fc = dimFormato(formatoCarta), h = Math.min(F.h * 0.5, fc.h * 1.25), w = h * fc.w / fc.h * 1.1; return { ...base, tipo, nome: 'Zona', per: 'carte', disposizione: 'pila', opacita: 0.7, w: Math.round(w), h: Math.round(h) }; }
  if (tipo === 'tracciato') { const s = Math.min(100, Math.round(F.w * 0.8 / 11)); return { ...base, tipo, nome: 'Punti', caselle: 11, da: 0, passo: 1, forma: 'linea', w: s * 11, h: s }; }
  return { ...base, tipo: 'spazio', nome: 'Risorse', risorsa: '', posti: 4, disposizione: 'riga', colore: '#F4F4F6', w: Math.round(Math.min(F.w * 0.4, 520)), h: Math.round(Math.min(F.h * 0.3, 200)) };
};

/** I modelli base della richiesta 35 §3, grigi e neutri; formatoCarta = il formato della prima collezione di Carte. */
export const modelloBase = (componente, formato, formatoCarta = 'poker') => {
  const F = dimFormato(formato), W = F.w, H = F.h, m = Math.round(Math.min(W, H) * 0.04), fc = dimFormato(formatoCarta), R = Math.round;
  const id = (k) => `${k}-${Math.random().toString(36).slice(2, 7)}`, sw = Math.max(3, R(Math.min(W, H) / 400));
  const fondo = { id: id('fondo'), tipo: 'riquadro', x: 0, y: 0, w: W, h: H, colore: '#EDEDEF' };
  const testo = (t, x, y, w, h, misura, extra = {}) => ({ id: id('testo'), tipo: 'testo', testo: t, x: R(x), y: R(y), w: R(w), h: R(h), colore: '#2A2A30', misura: R(misura), peso: 600, allinea: 'left', ...extra });
  const zona = (nome, x, y, w, h, extra = {}) => ({ id: id('zona'), tipo: 'zona', nome, per: 'carte', disposizione: 'pila', x: R(x), y: R(y), w: R(w), h: R(h), colore: '#FFFFFF', opacita: 0.7, bordo: '#55555E', spessore: sw, ...extra });
  const trac = (x, y, w, h, extra) => ({ id: id('tracciato'), tipo: 'tracciato', nome: 'Punti', caselle: 11, da: 0, passo: 1, forma: 'linea', x: R(x), y: R(y), w: R(w), h: R(h), colore: '#FFFFFF', bordo: '#55555E', spessore: sw, ...extra });
  if (componente === 'plancia') {
    const top = H * 0.16, ch = H * 0.46, cw = ch * fc.w / fc.h, y = top + m, s = Math.min((W - 2 * m) / 11, H - y - ch - 2 * m), az = W * 0.11;
    const nome = testo('Nome del giocatore', m, m, W * 0.5, top - m, Math.min(top * 0.4, 90), { campo: 'nome', testo: undefined });
    delete nome.testo;
    const azioni = [0, 1, 2].flatMap((i) => { const x = W - m - (3 - i) * (az + m * 0.5); return [{ id: id('azione'), tipo: 'riquadro', x: R(x), y: m, w: R(az), h: R(top - m * 1.2), colore: '#D9D9DE', raggio: R(az * 0.08) }, testo(`Azione ${i + 1}`, x, m, az, top - m * 1.2, Math.min(top * 0.22, 50), { allinea: 'center' })]; });
    const zone = [0, 1, 2].map((i) => zona('Carta', m + i * (cw + m), y, cw, ch, { disposizione: 'pila' }));
    const xr = m + 3 * (cw + m);
    return [fondo, nome, ...azioni, ...zone, { id: id('spazio'), tipo: 'spazio', nome: 'Risorse', risorsa: '', posti: 4, disposizione: 'griglia', x: R(xr), y: R(y), w: R(W - xr - m), h: R(ch), colore: '#F4F4F6', bordo: '#55555E', spessore: sw },
      trac(m, H - m - s, s * 11, s, { punteggio: true })];
  }
  if (componente === 'tappetino') {
    const ch = Math.min(H * 0.34, fc.h * 1.15), cw = ch * fc.w / fc.h;
    return [fondo, zona('Mazzo', m, m, cw, ch, { ruolo: 'mazzo', coperte: true }), zona('Scarti', 2 * m + cw, m, cw, ch, { ruolo: 'scarti' }),
      zona('Al centro', 3 * m + 2 * cw + m, m, W - (4 * m + 2 * cw + m), ch, { ruolo: 'comune', disposizione: 'ventaglio' }),
      zona('Davanti a te', m, H - m - ch, W - 2 * m, ch, { ruolo: 'giocatore', di: 'giocatore', disposizione: 'fila' })];
  }
  if (componente === 'segnapunti') {
    if (formato === 'striscia' || W > H * 3) { const s = Math.min(H - 2 * m, (W - 2 * m) / 31); return [fondo, trac((W - s * 31) / 2, (H - s) / 2, s * 31, s, { caselle: 31, punteggio: true })]; }
    const N = formato === 'bordo-q' || W === H ? 40 : 50;
    return [fondo, trac(m, m, W - 2 * m, H - 2 * m, { caselle: N, forma: 'bordo', punteggio: true }), testo('Titolo del gioco', W * 0.2, H * 0.42, W * 0.6, H * 0.16, Math.min(H, W) * 0.07, { allinea: 'center' })];
  }
  return [fondo];
};

/** M57.8b (richiesta 35 §5): le distanze dagli elementi vicini (o dal bordo), in mm, durante il trascinamento: [{x1, y1, x2, y2, mm}]. */
export const distanze = (e, altri, W, H) => {
  const vicini = altri.filter((a) => a.id !== e.id && !a.nascosto && !(a.w >= W && a.h >= H));
  const sovV = (a) => a.y < e.y + e.h && a.y + a.h > e.y, sovO = (a) => a.x < e.x + e.w && a.x + a.w > e.x;
  const cy = e.y + e.h / 2, cx = e.x + e.w / 2, out = [];
  const sx = Math.max(0, ...vicini.filter((a) => sovV(a) && a.x + a.w <= e.x).map((a) => a.x + a.w)), dx = Math.min(W, ...vicini.filter((a) => sovV(a) && a.x >= e.x + e.w).map((a) => a.x));
  const su = Math.max(0, ...vicini.filter((a) => sovO(a) && a.y + a.h <= e.y).map((a) => a.y + a.h)), giu = Math.min(H, ...vicini.filter((a) => sovO(a) && a.y >= e.y + e.h).map((a) => a.y));
  if (e.x > sx) out.push({ x1: sx, y1: cy, x2: e.x, y2: cy, mm: (e.x - sx) / 10 });
  if (dx > e.x + e.w) out.push({ x1: e.x + e.w, y1: cy, x2: dx, y2: cy, mm: (dx - e.x - e.w) / 10 });
  if (e.y > su) out.push({ x1: cx, y1: su, x2: cx, y2: e.y, mm: (e.y - su) / 10 });
  if (giu > e.y + e.h) out.push({ x1: cx, y1: e.y + e.h, x2: cx, y2: giu, mm: (giu - e.y - e.h) / 10 });
  return out.map((d) => ({ ...d, mm: Math.round(d.mm * 10) / 10 }));
};
