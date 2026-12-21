// Genera il logo Mintboard (variante B, Dado-menta) in SVG e PNG. Uso: node genera.mjs <cartella-uscita>
import fs from 'fs'; import path from 'path'; import opentype from 'opentype.js'; import sharp from 'sharp'; import pngToIco from 'png-to-ico';
const OUT = process.argv[2]; fs.mkdirSync(OUT, { recursive: true });
const M = '#5EE0B4', V = '#0A7B63', INK = '#0B0B0C', INK_S = '#EDEDEF', FONDO_S = '#141416';
const font = opentype.parse(fs.readFileSync(new URL('./sg700.ttf', import.meta.url)).buffer);

const foglia = (x, y, L, W, fill, vena, bordo) =>
  `<g transform="translate(${x} ${y}) rotate(45)"><path d="M0 ${-L/2}C${W/2} ${-L/4} ${W/2} ${L/4} 0 ${L/2}C${-W/2} ${L/4} ${-W/2} ${-L/4} 0 ${-L/2}Z" fill="${fill}"${bordo ? ` stroke="${bordo}" stroke-width="2.5" stroke-linejoin="round"` : ''}/>` +
  (vena ? `<path d="M0 ${-L/2+2}V${L/2-1}" stroke="${vena}" stroke-width="1.8" stroke-linecap="round"/>` : '') + `</g>`;
const CINQUE = [[30,30],[70,30],[50,50],[30,70],[70,70]], TRE = [[32,32],[50,50],[68,68]];
// tema 'c' chiaro | 's' scuro; piccolo = favicon 16 (faccia del 3, niente venatura, tratti più spessi)
const dado = (t, piccolo = false) => {
  const fondo = t === 's' ? FONDO_S : '#FFFFFF', bordo = t === 's' ? M : V;
  const foglie = (piccolo ? TRE : CINQUE).map(([x, y]) => foglia(x, y, piccolo ? 30 : 23, piccolo ? 18 : 13, M, piccolo ? null : V, t === 'c' ? V : null)).join('');
  return `<g transform="rotate(-8 50 50)"><rect x="10" y="10" width="80" height="80" rx="18" fill="${fondo}" stroke="${bordo}" stroke-width="${piccolo ? 8 : 5}"/>${foglie}</g>`;
};
const svg = (w, h, body, vb = `0 0 ${w} ${h}`) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${vb}">${body}</svg>\n`;

// scritta «mintboard» in tracciati: «mint» in menta, «board» in inchiostro
const scritta = (t, x, base, size) => {
  const a = font.getPath('mint', x, base, size), wMint = font.getAdvanceWidth('mint', size);
  const b = font.getPath('board', x + wMint, base, size);
  a.fill = t === 's' ? M : V; b.fill = t === 's' ? INK_S : INK;
  return { d: a.toSVG(2) + b.toSVG(2), w: wMint + font.getAdvanceWidth('board', size) };
};
const scrive = (nome, s) => { fs.writeFileSync(path.join(OUT, nome), s); return s; };
const png = (s, nome, px) => sharp(Buffer.from(s), { density: 288 }).resize(px, px).png().toFile(path.join(OUT, nome));

const files = {};
for (const t of ['c', 's']) {
  const tn = t === 'c' ? 'chiaro' : 'scuro';
  files[`simbolo-${tn}.svg`] = scrive(`simbolo-${tn}.svg`, svg(100, 100, dado(t)));
  // logo orizzontale: simbolo 100 + spazio 24 + scritta corpo 72, altezza 100
  const sc = scritta(t, 124, 74, 72), W = Math.ceil(124 + sc.w + 4);
  scrive(`logo-orizzontale-${tn}.svg`, svg(W, 100, dado(t) + sc.d));
}
const fav16 = scrive('favicon-16.svg', svg(16, 16, dado('c', true), '0 0 100 100'));
const fav = scrive('favicon.svg', svg(32, 32, dado('c'), '0 0 100 100'));
await png(fav16, 'favicon-16.png', 16); await png(fav, 'favicon-32.png', 32); await png(fav, 'favicon-48.png', 48);
// apple-touch-icon e icona d'app: quadrato pieno (il sistema arrotonda), simbolo all'80%
const pieno = (t, px) => svg(px, px, `<rect width="100" height="100" fill="${t === 's' ? INK : '#FFFFFF'}"/><g transform="translate(10 10) scale(.8)">${dado(t)}</g>`, '0 0 100 100');
await png(pieno('c', 180), 'apple-touch-icon.png', 180);
for (const px of [256, 512, 1024]) await png(pieno('s', px), `icona-app-${px}.png`, px);
scrive('icona-app.svg', pieno('s', 512));
// icona Windows (.ico 16/32/48/256) per l'export della Digital
await png(pieno('s', 32), 'tmp-32.png', 32); await png(pieno('s', 48), 'tmp-48.png', 48);
await png(svg(16, 16, `<rect width="100" height="100" fill="${INK}"/><g transform="translate(5 5) scale(.9)">${dado('s', true)}</g>`, '0 0 100 100'), 'tmp-16.png', 16);
fs.writeFileSync(path.join(OUT, 'icona-windows.ico'), await pngToIco(['tmp-16.png', 'tmp-32.png', 'tmp-48.png', 'icona-app-256.png'].map(f => path.join(OUT, f))));
for (const f of ['tmp-16.png', 'tmp-32.png', 'tmp-48.png']) fs.unlinkSync(path.join(OUT, f));
// Open Graph 1200×630, scuro: logo orizzontale al centro
const sc = scritta('s', 0, 0, 120), lw = 170 + 40 + sc.w, x0 = (1200 - lw) / 2;
const og = svg(1200, 630, `<rect width="1200" height="630" fill="${INK}"/><g transform="translate(${x0} 230) scale(1.7)">${dado('s')}</g>` +
  `<g transform="translate(${x0 + 210} 362)">${scritta('s', 0, 0, 120).d}</g>`);
scrive('og-image.svg', og); await sharp(Buffer.from(og)).png().toFile(path.join(OUT, 'og-image.png'));
console.log(fs.readdirSync(OUT).join(' '));
