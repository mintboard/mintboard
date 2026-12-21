// M15: prepara le mappe vere dell'editor (modo Territori) dai confini di Natural Earth (pubblico dominio).
// Uso: node prepara.mjs <cartella con i geojson di Natural Earth>
//   servono ne_10m_admin_1_states_provinces.geojson, ne_50m_admin_0_countries.geojson, ne_110m_admin_0_countries.geojson
//   da https://github.com/nvkelso/natural-earth-vector/tree/master/geojson
// Per ogni mappa: proiezione, vertici condivisi (topologia: i confini in comune sono gli stessi vertici), semplificazione
// di ogni tratto di confine una volta sola a tre livelli di dettaglio (poco 0, medio 1, molto 2), quindi niente fessure.
// Scrive <id>.json e indice.json in questa cartella.
import fs from 'node:fs';
import path from 'node:path';

const SORG = process.argv[2];
if (!SORG) { console.error('Uso: node prepara.mjs <cartella dei geojson di Natural Earth>'); process.exit(1); }
const QUI = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const leggi = (f) => JSON.parse(fs.readFileSync(path.join(SORG, f), 'utf8')).features;
const W = 960, H = 600, MARGINE = 24;
const TOLL = [3.5, 1.5, 0.6];   // in pixel della mappa 960×600: poco, medio, molto

/** regioni: [{id, nome, gruppo, poligoni: [[[lon, lat]…]…]}] (solo gli anelli esterni). */
function prepara(id, nome, livello, regioni, opz = {}) {
  // proiezione equirettangolare con la latitudine media, adattata al foglio
  const tutti = regioni.flatMap((r) => r.poligoni.flat());
  const lat0 = tutti.reduce((s, p) => s + p[1], 0) / tutti.length;
  const k = Math.cos((lat0 * Math.PI) / 180);
  const proj = ([lon, lat]) => [lon * k, -lat];
  const pp = tutti.map(proj);
  const minX = Math.min(...pp.map((p) => p[0])), maxX = Math.max(...pp.map((p) => p[0])), minY = Math.min(...pp.map((p) => p[1])), maxY = Math.max(...pp.map((p) => p[1]));
  const s = Math.min((W - 2 * MARGINE) / (maxX - minX), (H - 2 * MARGINE) / (maxY - minY));
  const ox = (W - (maxX - minX) * s) / 2, oy = (H - (maxY - minY) * s) / 2;
  const xy = (p) => { const [x, y] = proj(p); return [(x - minX) * s + ox, (y - minY) * s + oy]; };
  // i vertici condivisi: si identificano per posizione (quantizzata)
  const idDi = new Map(), pos = [];
  const vid = (p) => { const q = `${Math.round(p[0] * 1e4)},${Math.round(p[1] * 1e4)}`; if (!idDi.has(q)) { idDi.set(q, pos.length); pos.push(xy(p)); } return idDi.get(q); };
  const area = (pts) => { let a = 0; for (let i = 0; i < pts.length; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % pts.length]; a += x0 * y1 - x1 * y0; } return Math.abs(a) / 2; };
  const totale = W * H;
  // due zone con lo stesso nome (città e contea): si distinguono con il tipo
  const TIPI = { city: 'città', county: 'contea', 'city and county': 'città', 'unitary district': 'distretto', province: 'provincia', district: 'distretto' };
  const quanti = {};
  for (const r of regioni) quanti[r.nome] = (quanti[r.nome] || 0) + 1;
  for (const r of regioni) if (quanti[r.nome] > 1 && r.tipo) r.nome = `${r.nome} (${TIPI[String(r.tipo).toLowerCase()] || String(r.tipo).toLowerCase()})`;
  const usati = new Set();
  for (const r of regioni) { let id2 = r.id || 'r', n = 2; while (usati.has(id2)) id2 = `${r.id}-${n++}`; usati.add(id2); r.id = id2; }   // id unici (stesso nome due volte)
  const reg = regioni.map((r) => {
    let anelli = r.poligoni.map((pol) => pol.map(vid).filter((v, i, a) => v !== a[(i + 1) % a.length]));
    anelli = anelli.filter((an) => an.length >= 3);
    // le isolette sotto una soglia si tolgono (resta sempre l'anello più grande)
    const aree = anelli.map((an) => area(an.map((v) => pos[v])));
    const max = Math.max(...aree);
    anelli = anelli.filter((an, i) => aree[i] === max || aree[i] > totale * (opz.isolette ?? 0.00012));
    return { id: r.id, nome: r.nome, gruppo: r.gruppo, anelli };
  });
  // chi usa ogni vertice
  const padroni = pos.map(() => new Set());
  reg.forEach((r, ri) => r.anelli.forEach((an) => an.forEach((v) => padroni[v].add(ri))));
  const uguali = (a, b) => a.size === b.size && [...a].every((x) => b.has(x));
  // vertici fissi: dove cambia chi confina, gli incroci (3+ regioni) e qualche punto sulle coste lunghe
  const fisso = new Uint8Array(pos.length);
  for (const r of reg) for (const an of r.anelli) {
    an.forEach((v, i) => { const p = an[(i - 1 + an.length) % an.length], n = an[(i + 1) % an.length]; if (padroni[v].size >= 3 || !uguali(padroni[v], padroni[p]) || !uguali(padroni[v], padroni[n])) fisso[v] = 1; });
    if (!an.some((v) => fisso[v])) { for (let i = 0; i < an.length; i += Math.max(1, Math.floor(an.length / 4))) fisso[an[i]] = 1; }
  }
  // Douglas-Peucker su ogni tratto tra due vertici fissi: lo stesso tratto dà lo stesso risultato da tutte e due le parti
  const livV = new Int8Array(pos.length).fill(-1);
  const dp = (pts, toll, tieni) => {
    const pila = [[0, pts.length - 1]];
    while (pila.length) {
      const [a, z] = pila.pop();
      let max = 0, im = -1;
      const [x1, y1] = pos[pts[a]], [x2, y2] = pos[pts[z]];
      const L = Math.hypot(x2 - x1, y2 - y1) || 1e-9;
      for (let i = a + 1; i < z; i++) { const [x0, y0] = pos[pts[i]]; const d = Math.abs((y2 - y1) * x0 - (x2 - x1) * y0 + x2 * y1 - y2 * x1) / L; if (d > max) { max = d; im = i; } }
      if (max > toll && im > 0) { tieni.add(pts[im]); pila.push([a, im], [im, z]); }
    }
  };
  TOLL.forEach((toll, liv) => {
    const tieni = new Set();
    for (const r of reg) for (const an of r.anelli) {
      const inizio = an.findIndex((v) => fisso[v]);
      const giro = [...an.slice(inizio), ...an.slice(0, inizio), an[inizio]];
      let a = 0;
      for (let i = 1; i < giro.length; i++) if (fisso[giro[i]]) { dp(giro.slice(a, i + 1), toll, tieni); a = i; }
    }
    for (let v = 0; v < pos.length; v++) if ((fisso[v] || tieni.has(v)) && livV[v] < 0) livV[v] = liv;
  });
  // si tengono solo i vertici usati da almeno un livello; gli id diventano corti
  const nuovoId = new Map();
  const vertici = {}, livelli = {};
  for (const r of reg) for (const an of r.anelli) for (const v of an) if (livV[v] >= 0 && !nuovoId.has(v)) { const nid = `v${nuovoId.size}`; nuovoId.set(v, nid); vertici[nid] = pos[v].map((c) => Math.round(c * 10) / 10); livelli[nid] = livV[v]; }
  const out = { id, nome, livello, fonte: 'Natural Earth (pubblico dominio)', w: W, h: H, vertici, livelli,
    regioni: reg.map((r) => ({ id: r.id, nome: r.nome, gruppo_origine: r.gruppo, anelli: r.anelli.map((an) => an.filter((v) => livV[v] >= 0).map((v) => nuovoId.get(v))).filter((an) => an.length >= 3) })).filter((r) => r.anelli.length) };
  fs.writeFileSync(path.join(QUI, `${id}.json`), JSON.stringify(out));
  console.log(id, out.regioni.length, 'regioni', Object.keys(vertici).length, 'vertici', Math.round(fs.statSync(path.join(QUI, `${id}.json`)).size / 1024), 'KB');
  return { id, nome, livello, regioni: out.regioni.length };
}

const anelliEsterni = (g) => (g.type === 'Polygon' ? [g.coordinates[0]] : g.type === 'MultiPolygon' ? g.coordinates.map((p) => p[0]) : []);
const slug = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const indice = [];
const adm1 = leggi('ne_10m_admin_1_states_provinces.geojson');

// Scozia e Irlanda (come Rebirth): le aree della Scozia, le contee dell'Irlanda e i distretti dell'Irlanda del Nord
const si = adm1.filter((f) => f.properties.geonunit === 'Scotland' || f.properties.adm0_a3 === 'IRL' || f.properties.geonunit === 'Northern Ireland');
indice.push({ ...prepara('scozia-irlanda', 'Scozia e Irlanda', 'Regioni', si.map((f) => ({ id: slug(f.properties.name), nome: f.properties.name, tipo: f.properties.type_en, gruppo: f.properties.geonunit || 'Ireland', poligoni: anelliEsterni(f.geometry) }))), cerca: ['scozia', 'irlanda', 'scotland', 'ireland', 'rebirth'] });
// Italia: le province (110) e le regioni (20, province unite per regione)
const ita = adm1.filter((f) => f.properties.adm0_a3 === 'ITA');
indice.push({ ...prepara('italia-province', 'Italia', 'Province', ita.map((f) => ({ id: slug(f.properties.name), nome: f.properties.name, gruppo: f.properties.region, poligoni: anelliEsterni(f.geometry) }))), cerca: ['italia', 'italy'] });
// le regioni (20): l'editor unisce le province della stessa regione (gruppo_origine) con la topologia
indice.at(-1).livelli = ['Province', 'Regioni'];
// Europa (nazioni, 1:50m, ritagliata) e Mondo (nazioni, 1:110m)
const ritaglia = (pol) => pol.filter((p) => p[0] > -25 && p[0] < 45 && p[1] > 34 && p[1] < 72);
const eur = leggi('ne_50m_admin_0_countries.geojson').filter((f) => f.properties.CONTINENT === 'Europe');
indice.push({ ...prepara('europa', 'Europa', 'Nazioni', eur.map((f) => ({ id: slug(f.properties.NAME), nome: f.properties.NAME_IT || f.properties.NAME, gruppo: f.properties.SUBREGION, poligoni: anelliEsterni(f.geometry).map(ritaglia).filter((p) => p.length >= 3) })).filter((r) => r.poligoni.length), { isolette: 0.0002 }), cerca: ['europa', 'europe'] });
const mondo = leggi('ne_110m_admin_0_countries.geojson').filter((f) => f.properties.CONTINENT !== 'Antarctica');
indice.push({ ...prepara('mondo', 'Mondo', 'Nazioni', mondo.map((f) => ({ id: slug(f.properties.NAME), nome: f.properties.NAME_IT || f.properties.NAME, gruppo: f.properties.CONTINENT, poligoni: anelliEsterni(f.geometry) })), { isolette: 0.00005 }), cerca: ['mondo', 'world', 'risiko'] });
fs.writeFileSync(path.join(QUI, 'indice.json'), JSON.stringify({ fonte: 'Natural Earth (naturalearthdata.com), pubblico dominio', mappe: indice }, null, 1));
console.log('indice.json', indice.length, 'mappe');
