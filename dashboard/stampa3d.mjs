// M73.2: esporta per la stampa 3D. Le ricette OpenSCAD stanno in strumenti/stampa3d/*.scad; OpenSCAD portatile in
// strumenti/openscad/ (git-ignorata). Si lancia con execFile: niente dipendenze npm, niente servizi esterni.
import { execFile } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
// gli errori che il designer può correggere arrivano al server come 400 con il loro messaggio
const errore = (msg, status = 400) => Object.assign(new Error(msg), { status });
export const CARTELLA = path.join(ROOT, 'strumenti', 'stampa3d');
export const MODELLI = path.join(CARTELLA, 'modelli');   // le miniature caricate (git-ignorata)

/** L'eseguibile di OpenSCAD: lo snapshot più recente in strumenti/openscad/, null se manca. */
export function openscad() {
  const dir = path.join(ROOT, 'strumenti', 'openscad');
  const v = existsSync(dir) ? readdirSync(dir).filter((x) => /^OpenSCAD-[\d.]+/.test(x) && existsSync(path.join(dir, x, 'openscad.com'))).sort() : [];
  return v.length ? path.join(dir, v.at(-1), 'openscad.com') : null;
}

/** Le ricette dalla riga «// RICETTA {...}» di ogni .scad: nome [it, en], parametri {nome: [predefinito, min, max]}, pareti, testo, file. */
export async function ricette() {
  const out = [];
  for (const f of (await fs.readdir(CARTELLA)).filter((x) => x.endsWith('.scad')).sort()) {
    const riga = (await fs.readFile(path.join(CARTELLA, f), 'utf8')).split('\n').find((l) => l.startsWith('// RICETTA '));
    if (riga) out.push({ id: f.slice(0, -5), ...JSON.parse(riga.slice(11)) });
  }
  return out;
}

export const config = async () => JSON.parse(await fs.readFile(path.join(CARTELLA, 'stampabilita.json'), 'utf8'));
export const prezzi = async () => JSON.parse(await fs.readFile(path.join(CARTELLA, 'prezzi.json'), 'utf8'));

/** I -D per OpenSCAD, solo dai parametri dichiarati dalla ricetta e dentro i loro limiti: è il confine di fiducia. */
export function argomenti(r, valori = {}) {
  const d = [];
  for (const [k, [def, min, max]] of Object.entries(r.parametri)) {
    const n = Number(valori[k] ?? def);
    if (!Number.isFinite(n)) throw errore(`Valore non valido: ${k}`);
    d.push('-D', `${k}=${Math.min(max, Math.max(min, n))}`);
  }
  if (r.testo) d.push('-D', `${r.testo}=${JSON.stringify(String(valori[r.testo] ?? '').replace(/["\\]/g, '').slice(0, 4))}`);
  if (r.file) {
    const m = String(valori[r.file] || '');
    if (!/^[\w.-]+\.(stl|obj|3mf)$/i.test(m) || !existsSync(path.join(MODELLI, m))) throw errore('Carica prima il modello (STL, OBJ o 3MF)');
    d.push('-D', `${r.file}=${JSON.stringify(path.join(MODELLI, m).replace(/\\/g, '/'))}`);
  }
  return d;
}

const lancia = (exe, args) => new Promise((resolve) => {
  execFile(exe, args, { cwd: CARTELLA, timeout: 180000, windowsHide: true, maxBuffer: 16 * 1024 * 1024 }, (err, out, errout) => resolve({ ok: !err, testo: `${out}\n${errout}` }));
});

/** Rende la ricetta in un file (stl ascii o 3mf) in una cartella temporanea; restituisce il percorso. */
export async function rendi(id, valori, formato = 'stl') {
  const exe = openscad();
  if (!exe) throw errore('OpenSCAD non è installato: scarica lo snapshot portatile in strumenti/openscad/', 503);
  const r = (await ricette()).find((x) => x.id === id);
  if (!r) throw errore('Ricetta non trovata');
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'reiner-3d-'));
  const out = path.join(dir, `pezzo.${formato === '3mf' ? '3mf' : 'stl'}`);
  const { ok, testo } = await lancia(exe, ['--backend=manifold', ...(formato === '3mf' ? [] : ['--export-format', 'asciistl']), ...argomenti(r, valori), '-o', out, `${id}.scad`]);
  if (!ok || !existsSync(out)) throw errore(`OpenSCAD non è riuscito: ${(testo.match(/ERROR:[^\n]*/) || ['forma vuota'])[0]}`);
  return { file: out, dir, ricetta: r };
}

/** GLB (Meshy, TRELLIS) → triangoli, con le trasformazioni dei nodi; glTF ha l'asse Y in alto, la stampa Z. Senza dipendenze:
 *  legge il chunk JSON e il chunk BIN. shortcut: niente Draco/meshopt (si rifiutano con un messaggio), da aggiungere se un generatore li usa. */
export function triangoliGLB(buf) {
  if (buf.length < 20 || buf.readUInt32LE(0) !== 0x46546c67) throw errore('Il file non è un GLB valido');
  let json = null, bin = null;
  for (let o = 12; o + 8 <= buf.length;) {
    const len = buf.readUInt32LE(o), tipo = buf.readUInt32LE(o + 4), dati = buf.subarray(o + 8, o + 8 + len);
    if (tipo === 0x4e4f534a) json = JSON.parse(dati.toString('utf8')); else if (tipo === 0x004e4942) bin = dati;
    o += 8 + len;
  }
  if (!json || !bin) throw errore('Il GLB non ha la geometria dentro il file');
  if ((json.extensionsRequired || []).some((x) => /draco|meshopt/i.test(x))) throw errore('Il GLB è compresso (Draco o meshopt): esportalo senza compressione');
  const leggi = (i) => {
    const a = json.accessors[i], v = json.bufferViews[a.bufferView], n = { SCALAR: 1, VEC3: 3 }[a.type];
    const dim = { 5126: 4, 5125: 4, 5123: 2, 5121: 1 }[a.componentType], passo = v.byteStride || dim * n, base = (v.byteOffset || 0) + (a.byteOffset || 0);
    const rd = { 5126: (o) => bin.readFloatLE(o), 5125: (o) => bin.readUInt32LE(o), 5123: (o) => bin.readUInt16LE(o), 5121: (o) => bin.readUInt8(o) }[a.componentType];
    if (!n || !rd) throw errore('Il GLB usa un formato di dati che Mintboard non legge');
    return Array.from({ length: a.count }, (_, k) => Array.from({ length: n }, (__, c) => rd(base + k * passo + c * dim)));
  };
  // matrici 4×4 in colonne, come in glTF
  const per = (A, B) => Array.from({ length: 16 }, (_, i) => { const r = i % 4, c = Math.floor(i / 4); let s = 0; for (let k = 0; k < 4; k++) s += A[k * 4 + r] * B[c * 4 + k]; return s; });
  const matrice = (nd) => {
    if (nd.matrix) return nd.matrix;
    const [x, y, z, w] = nd.rotation || [0, 0, 0, 1], [sx, sy, sz] = nd.scale || [1, 1, 1], [tx, ty, tz] = nd.translation || [0, 0, 0];
    return [(1 - 2 * (y * y + z * z)) * sx, 2 * (x * y + z * w) * sx, 2 * (x * z - y * w) * sx, 0, 2 * (x * y - z * w) * sy, (1 - 2 * (x * x + z * z)) * sy, 2 * (y * z + x * w) * sy, 0,
      2 * (x * z + y * w) * sz, 2 * (y * z - x * w) * sz, (1 - 2 * (x * x + y * y)) * sz, 0, tx, ty, tz, 1];
  };
  const tri = [];
  const visita = (i, M) => {
    const nd = json.nodes[i], W = per(M, matrice(nd));
    for (const pr of nd.mesh != null ? json.meshes[nd.mesh].primitives : []) {
      if ((pr.mode ?? 4) !== 4 || pr.attributes?.POSITION == null) continue;
      const pos = leggi(pr.attributes.POSITION).map(([x, y, z]) => { const p = [0, 1, 2].map((r) => W[r] * x + W[4 + r] * y + W[8 + r] * z + W[12 + r]); return [p[0], -p[2], p[1]]; });
      const idx = pr.indices != null ? leggi(pr.indices).map((x) => x[0]) : pos.map((_, k) => k);
      for (let k = 0; k + 2 < idx.length; k += 3) tri.push([pos[idx[k]], pos[idx[k + 1]], pos[idx[k + 2]]]);
    }
    for (const c of nd.children || []) visita(c, W);
  };
  const I = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  for (const i of json.scenes?.[json.scene ?? 0]?.nodes || (json.nodes || []).map((_, k) => k)) visita(i, I);
  if (!tri.length) throw errore('Il GLB non contiene triangoli');
  return tri;
}

/** I triangoli in uno STL ascii (quello che OpenSCAD importa). */
export const stlAscii = (tri) => `solid modello\n${tri.map((t) => ` facet normal 0 0 0\n  outer loop\n${t.map((p) => `   vertex ${p.join(' ')}\n`).join('')}  endloop\n endfacet\n`).join('')}endsolid modello\n`;

/** I triangoli di uno STL ascii: [[x,y,z]×3]. */
export function triangoli(stl) {
  const v = [...stl.matchAll(/vertex\s+(\S+)\s+(\S+)\s+(\S+)/g)].map((m) => [Number(m[1]), Number(m[2]), Number(m[3])]);
  const t = [];
  for (let i = 0; i + 2 < v.length; i += 3) t.push([v[i], v[i + 1], v[i + 2]]);
  return t;
}

/** Il controllo di stampabilità sulla mesh: forma chiusa, misure, base piatta, sbalzi; più le pareti dichiarate dalla ricetta. */
export function controlla(tri, r, valori, cfg, tecnologia = 'fdm') {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const t of tri) for (const p of t) for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], p[k]); max[k] = Math.max(max[k], p[k]); }
  const chiave = (p) => p.map((x) => Math.round(x * 1e4)).join(',');
  const spigoli = new Map();
  let area = 0, base = 0, sbalzo = 0, sbalzoTri = [], vol = 0;
  const soglia = Math.sin(((cfg.sbalzo_gradi?.[tecnologia] ?? 45) * Math.PI) / 180);
  tri.forEach((t, i) => {
    for (let k = 0; k < 3; k++) { const e = [chiave(t[k]), chiave(t[(k + 1) % 3])].sort().join('|'); spigoli.set(e, (spigoli.get(e) || 0) + 1); }
    const u = t[1].map((x, k) => x - t[0][k]), w = t[2].map((x, k) => x - t[0][k]);
    const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    const a = Math.hypot(...n) / 2;
    const [p, q2, r2] = t;   // volume con il teorema della divergenza: somma dei tetraedri dall'origine
    vol += (p[0] * (q2[1] * r2[2] - q2[2] * r2[1]) - p[1] * (q2[0] * r2[2] - q2[2] * r2[0]) + p[2] * (q2[0] * r2[1] - q2[1] * r2[0])) / 6;
    area += a;
    if (!a) return;
    const nz = n[2] / (2 * a), suBase = t.every((p) => p[2] - min[2] < 0.01);
    if (suBase && nz < -0.99) base += a;
    else if (-nz > soglia) { sbalzo += a; sbalzoTri.push(i); }
  });
  const aperti = [...spigoli.values()].filter((c) => c !== 2).length;
  const dim = max.map((x, k) => Math.round((x - min[k]) * 10) / 10);
  const pMin = cfg.pareti_min?.[tecnologia] ?? 0.9;
  const sottili = (r.pareti || []).filter((k) => Number(valori?.[k] ?? r.parametri[k][0]) < pMin);
  return {
    dimensioni: dim, triangoli: tri.length, volume_cm3: Math.round(Math.abs(vol) / 10) / 100,
    voci: [
      { id: 'chiusa', stato: tri.length && !aperti ? 'ok' : 'errore', spigoli_aperti: aperti },
      { id: 'pareti', stato: !r.pareti?.length ? 'non_controllato' : sottili.length ? 'avviso' : 'ok', minimo: pMin, sottili },
      { id: 'misura', stato: Math.max(...dim) < (cfg.piccolo_mm ?? 10) ? 'avviso' : 'ok', altezza: dim[2] },
      { id: 'base', stato: base >= (cfg.base_min_mm2 ?? 20) ? 'ok' : 'avviso', area_mm2: Math.round(base) },
      { id: 'sbalzi', stato: area && sbalzo / area > (cfg.sbalzo_quota_max ?? 0.05) ? 'avviso' : 'ok', quota: area ? Math.round((sbalzo / area) * 1000) / 1000 : 0, gradi: cfg.sbalzo_gradi?.[tecnologia] ?? 45 },
    ],
    sbalzo_tri: sbalzoTri.length > 4000 ? [] : sbalzoTri,
  };
}
