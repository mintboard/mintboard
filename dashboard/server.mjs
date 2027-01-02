// Mintboard Dashboard, server locale senza dipendenze.
// Avvio: node dashboard/server.mjs  →  http://localhost:4747
// La cartella è la verità: ogni route legge o scrive file in giochi/ e persone/.
import http from 'node:http';
import fs from 'node:fs/promises';
import { createReadStream, createWriteStream, existsSync } from 'node:fs';
import { pipeline } from 'node:stream';
import { pipeline as travasa } from 'node:stream/promises';
import path from 'node:path';
import os from 'node:os';
import { execFile, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createHash, randomBytes } from 'node:crypto';
import { estraiTesto, pulisci, leggiZip, htmlDocx } from './estrai.mjs';
import * as S3D from './stampa3d.mjs';
import { lanciaOnline, immagineOnline } from './ai-online.mjs';
import { TABELLONE, descriviCarte, durataDa, esempioPer, fileDaCarte, guideDi, riassuntoCarte, simulaCarte, testoEsempio } from './carte-dati.mjs';
import { controllaCarte, controllaCaselle, scegliMotore } from '../motore-web/motore.mjs';
import { STILI as STILI_WEB, CARATTERI as CARATTERI_CARTE } from '../motore-web/veste.mjs';
import { conInglese, daTradurre, segnaposto, siTraduce, vociInglese } from './testi-regole.mjs';
import { TIPI as TIPI_TEMA, FORMATI as FORMATI_TEMA, promptTema, controllaVoce } from '../digital/temi/prompt.mjs';
import { findTable, frontmatter, slugify, oggi, bozzaVuota, controllaBozza, bozzaInAspetto, aspettoInBozza, consiglioModo, controllaBreve, statoBreve, CAMPI_BREVE } from './public/lib.js';

const ROOT = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const GIOCHI = path.join(ROOT, 'giochi');
const TEMPLATE = path.join(GIOCHI, '_TEMPLATE');
const PERSONE = path.join(ROOT, 'persone');
const TEMPLATE_DIR = path.join(ROOT, 'meccaniche');   // le schede delle 200 meccaniche (la cartella si chiamava template/)
const CONOSCENZA = path.join(ROOT, 'conoscenza');
const TEMPLATE_GIOCHI = path.join(ROOT, 'template-giochi');
// M16: la libreria personale di asset riusabili (mappe, mazzi, plance, temi su misura), fuori dai giochi
const LIBRERIA = path.join(ROOT, 'dashboard', 'personale', 'libreria');
const TIPI_LIBRERIA = { mappa: 'mappa', mazzo: 'mazzo', plancia: 'plancia', tema: 'tema' };   // la cartella di ogni tipo (richiesta 23)   // i template di gioco "in stile" (catalogo.json, guide, copertine)
const TEAM = path.join(ROOT, 'dashboard', 'team.json'); // git-ignored: contiene indirizzi di altre persone
const ASSET_DIRS = ['asset/finali', 'asset/generate', 'asset/caricate', 'asset/riferimenti'];
const DIGITAL = path.join(ROOT, 'digital');              // progetto Godot della versione digitale
const MODI_CHAT = { '': 'chat', digital: 'chat-digital' }; // ogni modo ha la sua conversazione
const PUB = path.join(ROOT, 'dashboard', 'public');
const PORT = Number(process.env.PORT) || 4747;
// Versione online (app.mintboard.co, uno spazio per utente): AI e finestra Godot del PC spente, con un messaggio chiaro
const ONLINE = false;
// Online le AI passano dalla porta a crediti (ai-online.mjs); resta solo per il PC la finestra di Godot
const SOLO_PC = { 'POST /api/digital/apri': 'Online il prototipo si apre nel browser: usa «Apri sul web»' };
const SLUG = /^[a-z0-9][a-z0-9-]*$/; // esclude _TEMPLATE: il template non si modifica dalla dashboard
const IMG = /\.(png|jpe?g|webp|gif|svg)$/i;
/** Le cartelle e i file nascosti di un gioco (.claude, .git…) non si scrivono dalla dashboard. */
// Niente «:» (C:.claude vale .claude, file::$DATA vale file) né nomi corti di Windows (CLAUDE~1): così i pezzi scritti sono quelli del percorso risolto
export const senzaNascosti = (p) => { if (/:|~\d/.test(p || '') || String(p || '').split(/[\\/]/).some((s) => s.startsWith('.') && s !== '.' && s !== '..')) throw fail(403, 'Cartella non permessa'); return p; };
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.md': 'text/plain; charset=utf-8', '.csv': 'text/plain; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.pdf': 'application/pdf', '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', '.doc': 'application/msword', '.odt': 'application/vnd.oasis.opendocument.text', '.wasm': 'application/wasm', '.pck': 'application/octet-stream', '.ttf': 'font/ttf', '.otf': 'font/otf', '.woff2': 'font/woff2', '.ogg': 'audio/ogg' };

const fail = (code, msg) => Object.assign(new Error(msg), { status: code });

// Ogni percorso richiesto deve restare dentro la sua base.
export function inside(base, rel = '') {
  const p = path.resolve(base, rel);
  if (p !== base && !p.startsWith(base + path.sep)) throw fail(400, 'Percorso fuori dalla cartella consentita');
  return p;
}

function baseOf(g) {
  if (g === '@persone') return PERSONE;
  if (!SLUG.test(g || '')) throw fail(400, 'Nome del gioco non valido');
  const dir = path.join(GIOCHI, g);
  if (!existsSync(dir)) throw fail(404, `Il gioco "${g}" non esiste`);
  return dir;
}

const readText = (p) => fs.readFile(p, 'utf8').catch(() => '');
const readJSON = async (p, fallback) => { try { return JSON.parse(await fs.readFile(p, 'utf8')); } catch { return fallback; } };
/** Scrive su un file accanto e poi lo rinomina: chi legge intanto trova quello di prima o quello nuovo, mai mezzo file
 *  (readJSON darebbe il valore di riserva e il salvataggio dopo perderebbe i dati). */
export async function scrivi(p, testo) {
  // online impostazioni.json e team.json sono collegamenti verso /utente: si scrive là, se no la rinomina sostituisce il collegamento (readlink: la destinazione può non esistere ancora)
  p = await fs.readlink(p).then((l) => path.resolve(path.dirname(p), l), () => p);
  const tmp = `${p}.${Math.random().toString(36).slice(2, 10)}.tmp`;
  try {
    await fs.writeFile(tmp, testo);
    await rinomina(tmp, p);
  } catch (e) { await fs.rm(tmp, { force: true }).catch(() => {}); throw e; }
}
/** Il nome del file da Content-Disposition; un «%» scritto così com'è («Sconto 50%») non è una codifica e resta. */
export function nomeScaricato(intestazione) {
  const n = String(intestazione || '').match(/filename\*?=(?:UTF-8'')?"?([^";]+)/i)?.[1] || '';
  try { return decodeURIComponent(n); } catch { return n; }
}
async function rinomina(da, a) {
  for (let i = 0; ; i++) {
    try { await fs.rename(da, a); return; } catch (e) {   // Windows: il file è aperto da chi lo legge, si riprova
      if (i >= 80 || !['EPERM', 'EACCES', 'EBUSY'].includes(e.code)) throw e;
      await new Promise((r) => setTimeout(r, 25));
    }
  }
}
const listDir = async (p) => (await fs.readdir(p, { withFileTypes: true }).catch(() => [])).filter((e) => !e.name.startsWith('.'));

async function firstImage(dir, ...subs) {
  for (const s of subs) {
    const files = (await listDir(path.join(dir, s))).filter((e) => e.isFile() && IMG.test(e.name)).map((e) => e.name).sort();
    const cover = files.find((f) => /^copertina/i.test(f)) || files[0];
    if (cover) return `${s}/${cover}`;
  }
  return null;
}

async function gameSummary(slug) {
  const dir = path.join(GIOCHI, slug);
  const scheda = await readJSON(path.join(dir, 'gioco.json'), {});
  const note = findTable(await readText(path.join(dir, 'note.md')), 'ID');
  const reports = (await listDir(path.join(dir, 'playtest', 'report'))).map((e) => e.name).sort().reverse();
  return {
    ...scheda, slug,
    noteAperte: note ? note.rows.filter((r) => r[5] === 'aperta').length : 0,
    ultimoReport: reports[0] || null,
    copertina: await firstImage(dir, 'asset/finali', 'asset/caricate'),
  };
}

const pdfComando = (args) => new Promise((ok, ko) => execFile('uv', ['run', '-q', '--with', 'pymupdf==1.28.2', '--with', 'numpy==2.5.5', 'python', '-I', path.join(ROOT, 'dashboard', 'pdf.py'), ...args],
  { timeout: 120000, windowsHide: true }, (err, out, errout) => (err ? ko(fail(500, String(errout || err.message).slice(-300))) : ok(out))));

/** M26: ogni PDF delle fonti si legge sul server prima del turno: il co-designer riceve solo testo e immagini.
 *  Scrive accanto al PDF <nome>.carte.md (mockup di carte), <nome>.pagine.md (scansione) o <nome>.txt (testo)
 *  e torna { testo: il file da dare al co-designer, nota: cosa ha trovato, per il designer }. */
async function testoPdfAllegato(g, pdf) {
  const base = path.basename(pdf);
  let d;
  try {
    d = JSON.parse(await new Promise((resolve, reject) => execFile('uv', ['run', '-q', '--with', 'pymupdf==1.28.2', '--with', 'numpy==2.5.5', 'python', '-I', path.join(ROOT, 'dashboard', 'pdf.py'),
      pdf, path.join(baseOf(g), 'digital', 'immagini', 'carte'), 'immagini/carte', pdf + '-pagine'],
      { timeout: 10 * 60 * 1000, windowsHide: true, maxBuffer: 64 << 20 }, (err, stdout, stderr) => (err ? reject(new Error(String(stderr || err.message).slice(-500))) : resolve(stdout)))));
  } catch (e) {
    console.error('pdf', e.message);
    // senza il lettore completo (uv) resta il testo di pdftotext
    const { testo, pagine } = await estraiTesto(pdf).catch(() => ({ testo: '' }));
    if (!testo.trim()) throw fail(422, `Non riesco a leggere ${base}: se è protetto da password toglila, altrimenti salvalo di nuovo come PDF dal programma con cui l'hai fatto e riallegalo`);
    await fs.writeFile(pdf + '.txt', testo);
    return { testo: base + '.txt', nota: `${pagine || ''} pagine di testo`.trim() };
  }
  const P = (n) => `${n} ${n === 1 ? 'pagina' : 'pagine'}`;
  if (d.tipo === 'testo') {
    await fs.writeFile(pdf + '.txt', d.testo);
    return { testo: base + '.txt', nota: `${P(d.pagine)} di testo` };
  }
  if (d.tipo === 'scansione') {
    const dir = `fonti/${base}-pagine`;
    await fs.writeFile(pdf + '.pagine.md', [`# ${base}: pagine senza testo (scansione)`, '',
      `Il PDF non ha testo selezionabile: ogni pagina è un'immagine in ${dir}/. Non aprire il PDF; leggi le immagini delle pagine che servono${d.immagini.length < d.pagine ? ` (sono le prime ${d.immagini.length} di ${d.pagine})` : ''}.`, '',
      ...d.immagini.map((f) => `- ${dir}/${f}`), ''].join('\n'));
    return { testo: base + '.pagine.md', nota: `${P(d.pagine)} senza testo, lette come immagini` };
  }
  await scrivi(path.join(baseOf(g), 'digital', 'immagini', 'carte', 'ritagli.json'), JSON.stringify({
    pdf: path.relative(baseOf(g), pdf).split(path.sep).join('/'), misure: d.misure,
    carte: d.carte.map((c) => ({ file: c.immagine.replace(/^immagini\/carte\//, ''), pagina: c.pagina, rect: c.rect, titolo: c.titolo })),
  }, null, 2) + '\n');
  const cella = (t) => String(t).replace(/\|/g, '/');
  const dubbie = d.carte.filter((c) => c.dubbi.length).length;
  const soloImmagine = d.carte.every((c) => c.dubbi.includes("testo solo nell'immagine"));
  await fs.writeFile(pdf + '.carte.md', [
    `# Mockup di carte: ${base}`, '',
    `${P(d.pagine)}, ${d.carte.length} carte, ${dubbie} con dubbi. Non aprire il PDF: è tutto qui. Le immagini delle carte sono in digital/immagini/carte/ (il percorso della colonna immagine va così com'è in carte.csv)${d.icone.length ? `, le ${d.icone.length} icone diverse in digital/immagini/carte/icone/; nel testo [icona-N] è l'icona N` : ''}; " / " è un a capo.`, '',
    '## Cosa fare (co-designer), subito, senza aspettare altre istruzioni', '',
    soloImmagine ? '1. Il PDF non ha testo: leggi titolo, costo, punti ed effetto di ogni carta dalla sua immagine.' : '1. Guarda le icone (sono piccole) e dai a ognuna un nome nel lessico del gioco (risorse, punti, habitat). Le immagini delle carte guardale solo per quelle con dubbi o che non tornano.',
    '2. Se il gioco ha già le carte trascritte (materiali/carte.csv o un elenco in fonti/), confrontale con il mockup e riporta al designer le differenze: carte in più o in meno, nomi, costi, effetti, punti.',
    `3. Di' al designer che hai trovato ${d.carte.length} carte e fai domande solo sulle carte dubbie o sulle icone che non capisci (al massimo 5).`,
    "4. Scrivi le carte in materiali/carte.csv: una riga per carta con nome, testo (icone col loro nome), costo e punti, immagine (il percorso sotto) e quantità dall'elenco del mazzo se c'è, altrimenti 1. Se carte.csv esiste già, integra senza perdere righe o colonne. Le immagini sono carte già finite: in digital/aspetto.json va \"carte\": {\"finite\": true} (il motore le mostra intere, senza ritagliarle né scriverci sopra). Se un ritaglio è sbagliato, il designer lo corregge con Ritagli delle carte nella pagina Digital.", '',
    '| pag | titolo | in alto (costo, valore) | testo | immagine | dubbi |', '|---|---|---|---|---|---|',
    ...d.carte.map((c) => `| ${c.pagina} | ${cella(c.titolo)} | ${cella(c.in_alto)} | ${cella(c.testo)} | ${c.immagine} | ${c.dubbi.join(', ')} |`),
    '', d.icone.length ? `Icone: ${d.icone.map((i) => 'digital/' + i).join(', ')}` : '', ''].join('\n'));
  return { testo: base + '.carte.md', nota: `${P(d.pagine)}, ${d.carte.length} carte trovate${dubbie && !soloImmagine ? `, ${dubbie} in dubbio` : ''}`, carte: d.carte.length };
}

function body(req, limit = 60 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = []; let size = 0;
    // oltre il limite si scarta il resto ma si legge fino in fondo: chiudere la connessione dà al browser solo "Failed to fetch"
    req.on('data', (c) => { size += c.length; if (size <= limit) chunks.push(c); else chunks.length = 0; });
    req.on('end', () => size > limit ? reject(fail(413, `File troppo grande (max ${Math.round(limit / 1048576)} MB)`)) : resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

/** Un file grande va dritto sul disco, senza passare tutto dalla memoria. Torna il file provvisorio in dir, da rinominare. */
async function corpoSuDisco(req, dir, limit) {
  const tmp = path.join(dir, `.carico-${randomBytes(6).toString('hex')}`); let size = 0;
  try {
    // oltre il limite si legge comunque fino in fondo, come in body()
    await travasa(req, async function* (pezzi) { for await (const c of pezzi) { size += c.length; if (size <= limit) yield c; } }, createWriteStream(tmp));
    if (size > limit) throw fail(413, `File troppo grande (max ${Math.round(limit / 1048576)} MB)`);
    return tmp;
  } catch (e) { await fs.rm(tmp, { force: true }).catch(() => {}); throw e; }
}

async function envKeys() {
  const text = await readText(path.join(ROOT, '.env'));
  const has = (k) => Boolean(process.env[k]) || new RegExp(`^${k}=\\S+`, 'm').test(text);
  return { GEMINI_API_KEY: has('GEMINI_API_KEY'), ANTHROPIC_API_KEY: has('ANTHROPIC_API_KEY') };
}

const git = (args) => new Promise((resolve) => execFile('git', args, { cwd: ROOT }, (err, out) => resolve(err ? '' : out)));

async function freeName(dir, name) {
  const ext = path.extname(name), stem = path.basename(name, ext);
  let candidate = name, n = 2;
  while (existsSync(path.join(dir, candidate))) candidate = `${stem}-${n++}${ext}`; // mai sovrascrivere un originale
  return candidate;
}

let geminiOccupato = false;   // il bridge Gemini lavora su una immagine alla volta (M10)

// Le chiavi di aspetto.json che sono scelte del designer (componenti), non regole del modello: si fondono e vincono.
const SCELTE = ['tema', 'carte', 'plance', 'tabellone', 'tavolo', 'audio', 'interfaccia', 'materiale'];
const fondiScelte = (aspetto, scelte) => {
  const out = { ...aspetto };
  for (const k of SCELTE) {
    if (scelte[k] === undefined) continue;
    out[k] = scelte[k] && typeof scelte[k] === 'object' && !Array.isArray(scelte[k]) ? { ...(aspetto[k] || {}), ...scelte[k] } : scelte[k];
  }
  return out;
};

// Le scelte fatte con i picker della pagina (percorsi in aspetto.json, in digital/scelte-designer.json): dopo ogni turno
// della chat quelle che la riscrittura di aspetto.json ha perso tornano com'erano; quelle cambiate di proposito restano.
// M77: senza il catalogo (repo pubblico) i suoni non si propongono
const CON_SUONI = existsSync(path.join(DIGITAL, 'componenti', 'suoni', 'suoni.json'));
/** M76.4: i cataloghi delle vesti e dei materiali; vuoti nel repo pubblico. Le voci in "bozza" (non ancora approvate) non si propongono. */
async function catalogoVesti() {
  const dir = path.join(DIGITAL, 'componenti', 'interfacce');
  const [v, m] = await Promise.all([readJSON(path.join(dir, 'interfacce.json'), {}), readJSON(path.join(dir, 'materiali.json'), {})]);
  return { interfaccia: (v.vesti || []).filter((x) => !x.bozza), materiale: (m.materiali || []).filter((x) => !x.bozza) };
}
/** Veste e materiale secondo il tema. */
export async function vestePerTema(tema) {
  const c = await catalogoVesti();
  return Object.fromEntries(Object.entries(c).map(([k, voci]) => [k, voci.find((x) => (x.temi || []).includes(tema))?.id]).filter(([, id]) => id));
}
/** Un gioco nuovo (segnato alla creazione) prende veste e materiale una volta sola, quando ha regole e tema. Quello che c'è già, anche "", resta. */
async function vestiNuovo(g) {
  const fs_ = path.join(baseOf(g), 'gioco.json'), fa = path.join(baseOf(g), 'digital', 'aspetto.json');
  const scheda = await readJSON(fs_, {}), a = await readJSON(fa, null);
  if (!scheda.veste_da_tema || !a?.tema) return;
  const tema = a.tema === 'su-misura' ? (await readJSON(path.join(baseOf(g), 'digital', 'tema', 'tema.json'), {})).riserva : a.tema;
  await scrivi(fa, JSON.stringify({ ...a, ...Object.fromEntries(Object.entries(await vestePerTema(tema)).filter(([k]) => a[k] === undefined)) }, null, 2) + '\n');
  delete scheda.veste_da_tema;
  await scrivi(fs_, JSON.stringify(scheda, null, 2) + '\n');
}
const FILE_SCELTE = 'scelte-designer.json';
async function ricordaScelte(g, percorsi) {
  const f = path.join(baseOf(g), 'digital', FILE_SCELTE);
  const d = await readJSON(f, { percorsi: [] });
  const tutti = new Map([...(d.percorsi || []), ...percorsi].filter((p) => p.length).map((p) => [p.join('\u0000'), p]));
  await scrivi(f, JSON.stringify({ percorsi: [...tutti.values()] }, null, 1) + '\n');
}
const foglie = (o, pre = []) => (o && typeof o === 'object' && !Array.isArray(o) && Object.keys(o).length ? Object.entries(o).flatMap(([k, v]) => foglie(v, [...pre, k])) : [pre]);
const leggiIn = (o, p) => p.reduce((x, k) => (x && typeof x === 'object' ? x[k] : undefined), o);
async function ripristinaScelte(g, prima) {
  const file = path.join(baseOf(g), 'digital', 'aspetto.json');
  const a = await readJSON(file, null);
  if (!a || !prima) return [];
  const tornate = [];
  for (const p of (await readJSON(path.join(baseOf(g), 'digital', FILE_SCELTE), { percorsi: [] })).percorsi || []) {
    const v = leggiIn(prima, p);
    if (v === undefined || leggiIn(a, p) !== undefined) continue;
    if (p[0] === 'risorse' && !a.risorse?.[p[1]]) continue;   // la risorsa non c'è più nel gioco: niente da ridarle
    let x = a;
    for (const k of p.slice(0, -1)) { if (!x[k] || typeof x[k] !== 'object') x[k] = {}; x = x[k]; }
    x[p.at(-1)] = v;
    tornate.push(p.join('.'));
  }
  // M35-M37: la disposizione fatta a mano (zone con "auto", gruppo, blocco, rotazione) e i gruppi fatti a mano ("origine")
  if (Array.isArray(prima.zone) && Array.isArray(a.zone)) {
    for (const z0 of prima.zone) {
      const z = a.zone.find((x) => x.id === z0.id);
      if (z0.origine) { if (!z && a.zone.some((x) => x.id === z0.origine)) { a.zone.push(z0); tornate.push(`zone.${z0.id}`); } continue; }
      if (!z) continue;
      const campi = [...(z0.auto && !z.auto ? [...Object.keys(z0.auto), 'auto'] : []), ...['gruppo_vista', 'bloccata', 'rotazione'].filter((k) => z[k] === undefined)].filter((k) => z0[k] !== undefined);
      for (const k of campi) z[k] = z0[k];
      if (campi.length) tornate.push(`zone.${z0.id}`);
    }
  }
  if (tornate.length) await scrivi(file, JSON.stringify(a, null, 2) + '\n');
  return tornate;
}

// M58.11: l'ora dell'ultimo file dell'interfaccia; una scheda aperta da prima la confronta e si ricarica
const versioneUI = async () => Math.max(...await Promise.all((await fs.readdir(PUB)).filter((n) => /\.(js|css|html)$/.test(n)).map(async (n) => (await fs.stat(path.join(PUB, n))).mtimeMs)));

const routes = {
  'GET /api/stato': async () => ({ root: ROOT, giochi: GIOCHI, chiavi: await envKeys(), versione: await versioneUI() }),

  'GET /api/giochi': async () => {
    const dirs = (await listDir(GIOCHI)).filter((e) => e.isDirectory() && SLUG.test(e.name));
    return Promise.all(dirs.map((d) => gameSummary(d.name)));
  },

  'POST /api/giochi': async (req) => {
    const { nome, template } = JSON.parse((await body(req)).toString() || '{}');
    const base = slugify(nome || '');
    if (!base) throw fail(400, 'Scrivi un nome per il gioco');
    let slug = base, n = 2;
    while (existsSync(path.join(GIOCHI, slug))) slug = `${base}-${n++}`; // mai sovrascrivere un gioco
    const dir = path.join(GIOCHI, slug);
    await fs.cp(TEMPLATE, dir, { recursive: true });
    const scheda = await readJSON(path.join(dir, 'gioco.json'), {});
    Object.assign(scheda, { nome: nome.trim(), slug, creato: oggi(), aggiornato: oggi() });
    if (template) await applicaTemplate(dir, scheda, template);
    if ((await catalogoVesti()).interfaccia.length) scheda.veste_da_tema = true;   // M76.4: vestiNuovo la toglie
    await scrivi(path.join(dir, 'gioco.json'), JSON.stringify(scheda, null, 2) + '\n');
    if ((await impostazioni()).suoni) {   // M77.3: la scelta delle Impostazioni, come se il designer l'avesse fatta qui
      const asp = path.join(dir, 'digital', 'aspetto.json');
      await fs.mkdir(path.dirname(asp), { recursive: true });
      await scrivi(asp, JSON.stringify({ ...(await readJSON(asp, {})), audio: true }, null, 2) + '\n');
      await ricordaScelte(slug, [['audio']]);
    }
    return { slug };
  },

  // Elimina un progetto: la cartella del gioco va nel cestino (.cestino/, escluso da git), da cui si può recuperare a mano.
  'DELETE /api/giochi': async (req, q) => {
    const g = q.get('g');
    const dir = baseOf(g);
    if (g === '@persone') throw fail(400, 'Non è un gioco');
    if ([...occupati].some((k) => k.startsWith(`${g}:`))) throw fail(409, 'Aspetta che il co-designer finisca');
    const cestino = path.join(ROOT, '.cestino');
    await fs.mkdir(cestino, { recursive: true });
    const dest = path.join(cestino, `${g}-${new Date().toISOString().replace(/[:.]/g, '-')}`);
    await fs.rename(dir, dest);
    await fs.rm(path.join(DIGITAL, 'giochi', g), { recursive: true, force: true }); // la copia per Godot
    return { ok: true, cestino: path.relative(ROOT, dest).split(path.sep).join('/') };
  },
  // M58.10: Annulla dopo Elimina rimette la cartella al suo posto (e rifà la copia per Godot)
  'POST /api/giochi/ripristina': async (req, q) => {
    const nome = String(q.get('cestino') || '').split('/').pop();
    const m = nome.match(/^([a-z0-9-]+)-\d{4}-\d\d-\d\dT[\d-]+Z$/);
    if (!m || !SLUG.test(m[1])) throw fail(400, 'Nome non valido');
    const da = path.join(ROOT, '.cestino', nome), dir = path.join(GIOCHI, m[1]);
    if (!existsSync(path.join(da, 'gioco.json'))) throw fail(404, 'Non è più nel cestino');
    if (existsSync(dir)) throw fail(409, 'C\'è già un progetto con quel nome');
    await fs.rename(da, dir);
    await copiaDigital(m[1]).catch(() => {});   // senza regole digitali non c'è copia da rifare
    return { slug: m[1] };
  },
  // M58.10: si rinomina il nome mostrato; la cartella (slug) resta, perché i percorsi li usano chat, Digital e link
  'POST /api/giochi/rinomina': async (req, q) => {
    const p = path.join(baseOf(q.get('g')), 'gioco.json');
    const nome = String(JSON.parse((await body(req)).toString() || '{}').nome || '').trim().slice(0, 80);
    if (!nome) throw fail(400, 'Scrivi un nome');
    const gj = await readJSON(p, {});
    await scrivi(p, JSON.stringify({ ...gj, nome, aggiornato: oggi() }, null, 2) + '\n');
    return { nome };
  },
  'POST /api/giochi/duplica': async (req, q) => {
    const g = q.get('g'), da = baseOf(g);
    if (g === '@persone') throw fail(400, 'Non è un gioco');
    const gj = await readJSON(path.join(da, 'gioco.json'), {});
    let slug = `${g}-copia`, n = 2;
    while (existsSync(path.join(GIOCHI, slug))) slug = `${g}-copia-${n++}`;
    const dir = path.join(GIOCHI, slug);
    // la copia ha la sua sessione AI e i suoi link: quelli dell'originale restano suoi
    const suoi = /^(chat[^/]*\/sessione\.txt|digital\/(link\.json|link-chiavi\.json|tracciamento\.json|build\/link))$/;
    await fs.cp(da, dir, { recursive: true, filter: (p) => !suoi.test(path.relative(da, p).replaceAll('\\', '/')) });
    const nome = `${gj.nome || g} (copia)`;
    await scrivi(path.join(dir, 'gioco.json'), JSON.stringify({ ...gj, nome, slug, creato: oggi(), aggiornato: oggi() }, null, 2) + '\n');
    return { slug, nome };
  },

  'GET /api/template': async () => {
    const dirs = (await listDir(TEMPLATE_DIR)).filter((e) => e.isDirectory() && SLUG.test(e.name));
    return (await Promise.all(dirs.map((d) => readJSON(path.join(TEMPLATE_DIR, d.name, 'template.json'), null)))).filter(Boolean);
  },

  'GET /api/template/guida': async (req, q) => {
    if (!SLUG.test(q.get('id') || '')) throw fail(400, 'Template non valido');
    return { text: await readText(path.join(TEMPLATE_DIR, q.get('id'), 'guida.md')) };
  },

  'GET /api/conoscenza': async () => ({ text: await readText(path.join(CONOSCENZA, 'meccaniche.md')) }),
  'GET /api/categorie': async () => readJSON(path.join(CONOSCENZA, 'categorie.json'), []),

  // Tutte le chat: una per gioco, con l'ultimo messaggio (per la barra laterale e la pagina Chat).
  'GET /api/chats': async () => {
    const dirs = (await listDir(GIOCHI)).filter((e) => e.isDirectory() && SLUG.test(e.name));
    const out = await Promise.all(dirs.map(async (d) => {
      const file = path.join(GIOCHI, d.name, 'chat', 'storico.jsonl');
      const st = await fs.stat(file).catch(() => null);
      const righe = st ? await storico(d.name) : [];
      const ultimo = [...righe].reverse().find((m) => m.testo);
      const scheda = await readJSON(path.join(GIOCHI, d.name, 'gioco.json'), {});
      const archivio = (await listDir(path.join(GIOCHI, d.name, 'chat', 'archivio'))).length;
      return { slug: d.name, nome: scheda.nome || d.name, messaggi: righe.length, archivio, quando: st ? st.mtime.toISOString() : null, ultimo: ultimo ? String(ultimo.testo).slice(0, 140) : '', ruolo: ultimo?.ruolo || '' };
    }));
    return out.sort((a, b) => (b.quando || '').localeCompare(a.quando || ''));
  },

  // I miei asset: le immagini di tutti i giochi (finali, generate con l'AI, caricate, riferimenti).
  'GET /api/asset-tutti': async () => {
    const dirs = (await listDir(GIOCHI)).filter((e) => e.isDirectory() && SLUG.test(e.name));
    const out = [];
    for (const d of dirs) {
      const scheda = await readJSON(path.join(GIOCHI, d.name, 'gioco.json'), {});
      for (const sub of ASSET_DIRS) {
        for (const e of await listDir(path.join(GIOCHI, d.name, sub))) {
          if (!e.isFile() || !IMG.test(e.name)) continue;
          const st = await fs.stat(path.join(GIOCHI, d.name, sub, e.name));
          out.push({ g: d.name, gioco: scheda.nome || d.name, p: `${sub}/${e.name}`, nome: e.name, cartella: sub.split('/')[1], data: st.mtime.toISOString().slice(0, 10) });
        }
      }
    }
    return out.sort((a, b) => b.data.localeCompare(a.data));
  },

  // Team: inviti salvati in locale. Nessuna email parte: la collaborazione arriverà con l'account online.
  'GET /api/team': async () => readJSON(TEAM, { membri: [] }),
  'PUT /api/team': async (req) => {
    const d = JSON.parse((await body(req, 256 * 1024)).toString() || '{}');
    if (!Array.isArray(d.membri)) throw fail(400, 'Elenco dei membri mancante');
    await scrivi(TEAM, JSON.stringify({ membri: d.membri }, null, 2) + '\n');
    return { ok: true };
  },

  'GET /api/ls': async (req, q) => {
    const dir = inside(baseOf(q.get('g')), q.get('p') || '');
    const entries = await listDir(dir);
    return Promise.all(entries.map(async (e) => {
      const st = await fs.stat(path.join(dir, e.name));
      return { name: e.name, dir: e.isDirectory(), size: st.size, mtime: st.mtime.toISOString().slice(0, 10) };
    }));
  },

  'GET /api/file': async (req, q) => {
    const p = inside(baseOf(q.get('g')), q.get('p'));
    if (CHIAVI_LINK.test(p)) throw fail(404, 'File non trovato');
    try { return { text: await fs.readFile(p, 'utf8') }; } catch { if (q.get('facoltativo')) return { text: '' }; throw fail(404, 'File non trovato'); }   // M55.1: un file che può mancare (richieste.json) non è un errore in console
  },

  'PUT /api/file': async (req, q) => {
    const p = inside(baseOf(q.get('g')), senzaNascosti(q.get('p')));
    const { text } = JSON.parse((await body(req, 5 * 1024 * 1024)).toString());
    if (typeof text !== 'string') throw fail(400, 'Contenuto mancante');
    await fs.mkdir(path.dirname(p), { recursive: true });
    await scrivi(p, text);   // tutto o niente: chi legge intanto non trova mezzo file
    return { ok: true };
  },

  // M44.1: le fonti di strategia di un gioco (come NotebookLM): testo incollato o file, da cui le AI imparano
  'GET /api/strategia': async (req, q) => {
    const { fonti, insegnate } = await fontiStrategia(q.get('g'));
    return { fonti: fonti.map(({ testo, ...f }) => ({ ...f, usata: Boolean(insegnate) && f.aggiunta <= insegnate })), insegnate };
  },
  'GET /api/strategia/fonte': async (req, q) => {
    const f = (await fontiStrategia(q.get('g'))).fonti.find((x) => x.id === q.get('id'));
    if (!f) throw fail(404, 'Fonte non trovata');
    return f;
  },
  'POST /api/strategia/testo': async (req, q) => {
    const testo = (await body(req, 5 * 1024 * 1024)).toString('utf8').trim();
    if (!testo) throw fail(400, 'Il testo è vuoto');
    return aggiungiFonte(q.get('g'), q.get('titolo') || testo.split('\n')[0].replace(/^#+\s*/, '').slice(0, 60), 'testo', testo);
  },
  'POST /api/strategia/file': async (req, q) => {
    const g = q.get('g');
    const nome = path.basename(q.get('name') || '').replace(/[^\w.\- ]+/g, '_').trim();
    const est = path.extname(nome).toLowerCase();
    if (!['.md', '.txt', '.pdf', '.docx'].includes(est) || nome.startsWith('.')) throw fail(400, 'Si caricano file .md, .txt, .pdf o .docx');
    const dir = path.join(inside(baseOf(g), 'strategia'), 'originali');
    await fs.mkdir(dir, { recursive: true });
    const file = path.join(dir, await freeName(dir, nome));
    await rinomina(await corpoSuDisco(req, path.dirname(file), 60 * 1024 * 1024), file);
    const testo = ['.md', '.txt'].includes(est) ? await fs.readFile(file, 'utf8') : (await estraiTesto(file)).testo;
    if (!testo.trim()) { await fs.rm(file, { force: true }); throw fail(422, 'Non trovo testo nel file (è una scansione?)'); }
    // il titolo: il primo titolo # del testo, se c'è, sennò il nome del file leggibile
    const titolo = testo.match(/^#\s+(.+)$/m)?.[1].trim() || path.basename(nome, est).replace(/[-_]+/g, ' ').replace(/^./, (c) => c.toUpperCase());
    return aggiungiFonte(g, titolo.slice(0, 80), est.slice(1), testo.trim(), `strategia/originali/${path.basename(file)}`);
  },
  // M44.4 Insegna alle AI: un trucco scritto dal designer; al massimo 3 domande mirate (Haiku), poi diventa una fonte
  // body {testo, storia: [{domanda, risposta}]} (risposta vuota = saltata), fine: true per salvare subito
  'POST /api/strategia/insegna': async (req, q) => {
    const g = q.get('g');
    const d = JSON.parse((await body(req, 1024 * 1024)).toString('utf8') || '{}');
    const testo = String(d.testo || '').trim();
    if (!testo) throw fail(400, 'Scrivi prima il trucco o la strategia');
    const storia = (Array.isArray(d.storia) ? d.storia : []).slice(0, 3).map((x) => ({ domanda: String(x.domanda || ''), risposta: String(x.risposta || '').trim() }));
    let senzaDomande = false;
    if (!d.fine && storia.length < 3) {
      const gj = await readJSON(path.join(baseOf(g), 'gioco.json'), {});
      const r = await chiediHaiku(`Un designer di giochi da tavolo insegna alle AI del suo gioco «${gj.nome || g}» questa strategia:
"${testo}"
${storia.length ? `Domande già fatte:\n${storia.map((x) => `- ${x.domanda} → ${x.risposta || '(saltata)'}`).join('\n')}\n` : ''}
Per trasformarla in una regola per l'AI servono: quando vale, cosa preferire, cosa evitare. Se manca un dettaglio essenziale, scrivi UNA sola domanda breve in italiano (una frase, massimo 20 parole), solo la domanda. Se è già chiara, scrivi solo FATTO.`, baseOf(g), 'insegna', 60000, (u) => usoSospeso(path.join(baseOf(g), 'chat-digital'), 'insegna', u));
      let domanda = r.replace(/^["«]|["»]$/g, '').trim();
      domanda = (domanda.match(/[^.?!:]*\?/)?.[0].trim() || domanda).replace(/^./, (c) => c.toUpperCase());   // una domanda sola, anche se Haiku ne scrive due
      if (domanda && !/^FATTO\b/i.test(domanda) && domanda.length < 240) return { domanda };
      // chiediHaiku dà '' su errore o timeout: si salva lo stesso, ma lo si dice (log e UI)
      if (!r) { senzaDomande = true; console.warn(`[insegna] ${g}: le domande AI non sono partite (errore o timeout), salvo senza`); }
    }
    const righe = [testo, ...storia.filter((x) => x.risposta).map((x) => `- ${x.domanda} ${x.risposta}`)];
    const f = await aggiungiFonte(g, testo.split('\n')[0].replace(/[.:;,]+$/, '').slice(0, 60), 'chat', righe.join('\n'));
    return { salvata: f, ...(senzaDomande ? { senza_domande: true } : {}) };
  },
  'DELETE /api/strategia': async (req, q) => {
    const g = q.get('g'), dir = inside(baseOf(g), 'strategia');
    const meta = await readJSON(path.join(dir, 'fonti.json'), { fonti: [] });
    const f = meta.fonti.find((x) => x.id === q.get('id'));
    if (!f) throw fail(404, 'Fonte non trovata');
    meta.fonti = meta.fonti.filter((x) => x !== f);
    if (SLUG.test(f.id)) await fs.rm(path.join(dir, `${f.id}.md`), { force: true });   // fonti.json può arrivare da un gioco ricevuto
    if (f.file) await fs.rm(inside(baseOf(g), f.file), { force: true });
    await scrivi(path.join(dir, 'fonti.json'), JSON.stringify(meta, null, 2) + '\n');
    await segnaDaApplicare(g, [`strategia/${f.id}.md`]);
    return { ok: true };
  },

  'POST /api/upload': async (req, q) => {
    const dir = inside(baseOf(q.get('g')), senzaNascosti(q.get('p')));
    const clean = path.basename(q.get('name') || '').replace(/[^\w.\- ]+/g, '_').trim();
    if (!clean || clean.startsWith('.')) throw fail(400, 'Nome del file non valido');
    await fs.mkdir(dir, { recursive: true });
    const tmp = await corpoSuDisco(req, dir, 400 * 1024 * 1024);   // M26: i mockup di carte in PDF superano i 100 MB
    const name = await freeName(dir, clean);
    await rinomina(tmp, path.join(dir, name));
    // M23: Word, Excel, PowerPoint e ODT sono zip che il co-designer non legge: accanto si scrive il loro testo
    if (/\.(docx|xlsx|pptx|odt)$/i.test(name)) {
      const { testo } = await estraiTesto(path.join(dir, name)).catch(() => ({ testo: '' }));
      if (testo.trim()) {
        await fs.writeFile(path.join(dir, name + '.txt'), testo);
        return { name, testo: name + '.txt' };
      }
    }
    // M26: un PDF nelle fonti: il co-designer non apre file oltre i 20 MB, quindi riceve una scheda (mockup di carte) o il testo
    if (/\.pdf$/i.test(name) && path.basename(dir) === 'fonti') {
      return { name, ...(await testoPdfAllegato(q.get('g'), path.join(dir, name))) };
    }
    return { name };
  },
  // M30.3: la griglia dei ritagli delle carte di un mockup: i riquadri, la pagina come immagine, un ritaglio rifatto a mano
  'GET /api/carte/ritagli': async (req, q) => readJSON(path.join(baseOf(q.get('g')), 'digital', 'immagini', 'carte', 'ritagli.json'), null),
  'POST /api/carte/pagina': async (req, q) => {
    const g = q.get('g'), n = Math.max(1, parseInt(q.get('n'), 10) || 1);
    const r = await readJSON(path.join(baseOf(g), 'digital', 'immagini', 'carte', 'ritagli.json'), null);
    if (!r) throw fail(404, 'Nessun mockup ritagliato');
    const rel = `digital/immagini/carte/pagine/p-${n}.png`;
    if (!existsSync(path.join(baseOf(g), rel))) {
      await fs.mkdir(path.join(baseOf(g), 'digital', 'immagini', 'carte', 'pagine'), { recursive: true });
      await pdfComando(['--pagina', inside(baseOf(g), r.pdf), String(n), path.join(baseOf(g), rel)]);
    }
    return { file: rel };
  },
  'POST /api/carte/ritaglia': async (req, q) => {
    const g = q.get('g');
    const { file, rect } = JSON.parse((await body(req, 10 * 1024)).toString() || '{}');
    const p = path.join(baseOf(g), 'digital', 'immagini', 'carte', 'ritagli.json');
    const r = await readJSON(p, null);
    const c = r?.carte.find((x) => x.file === file);
    if (!c || !Array.isArray(rect) || rect.length !== 4 || rect.some((v) => !Number.isFinite(v))) throw fail(400, 'Ritaglio non valido');
    await pdfComando(['--ritaglia', inside(baseOf(g), r.pdf), String(c.pagina), ...rect.map(String), inside(path.join(baseOf(g), 'digital', 'immagini', 'carte'), file)]);
    c.rect = rect.map((v) => Math.round(v * 10) / 10);
    await scrivi(p, JSON.stringify(r, null, 2) + '\n');
    return { ok: true };
  },
  // M58.5: AI editor. Un turno: richiesta + contesto minimo → {messaggio, operazioni, uso}; niente file toccati qui
  'POST /api/ai-editor': async (req, q) => {
    const g = q.get('g'), dir = baseOf(g);
    if (!existsSync(dir)) throw fail(404, 'Gioco non trovato');
    const { richiesta, contesto, modello, errori, storia, genere } = JSON.parse((await body(req, 2 * 1048576)).toString() || '{}');
    if (!String(richiesta || '').trim()) throw fail(400, 'Scrivi cosa cambiare');
    // M62.24: l'anatomia del tipo di mazzo scelto, un solo file (digital/generi/carte/<tipo>.md)
    const anatomia = /^[a-z-]{2,30}$/.test(genere || '') ? await fs.readFile(path.join(DIGITAL, 'generi', 'carte', `${genere}.md`), 'utf8').catch(() => '') : '';
    if (aiEditorInCorso.has(g)) throw fail(409, 'L\'AI editor sta già lavorando su questo gioco');
    const m = ['haiku', 'sonnet'].includes(modello) ? modello : 'haiku';
    // M78.4 (E14): istruzioni e catalogo (quasi tutta la richiesta) sono uguali a ogni turno: stanno nel prompt di sistema, che si rilegge dalla cache.
    // In un file: superano il limite di Windows per la riga di comando
    const { catalogo, ...resto } = contesto || {};
    const fisse = path.join(chatDir(g, 'digital'), 'istruzioni-editor.md');
    await fs.mkdir(path.dirname(fisse), { recursive: true });
    await scrivi(fisse, `${ISTRUZIONI_AI_EDITOR}\n\nCatalogo della libreria ("catalogo" del contesto, JSON):\n${JSON.stringify(catalogo ?? {}).slice(0, 400000)}`);
    const prompt = `Contesto (JSON):\n${JSON.stringify(resto).slice(0, 400000)}`
      + (Array.isArray(storia) && storia.length ? `\n\nUltimi scambi con il designer:\n${storia.slice(-6).map((x) => `${x.ruolo}: ${String(x.testo).slice(0, 500)}`).join('\n')}` : '')
      + (Array.isArray(errori) && errori.length ? `\n\nLa tua risposta precedente non andava, correggi questi errori:\n- ${errori.slice(0, 20).join('\n- ')}` : '')
      + (anatomia ? `\n\nAnatomia delle carte di questo tipo di mazzo: segui le «Domande, in ordine» una per volta, con le proposte come opzioni; non fare mai quelle in «Da non chiedere».\n${anatomia.slice(0, 6000)}` : '')
      + `\n\nRichiesta del designer: ${String(richiesta).slice(0, 4500)}`
      + notaLingua(req, richiesta);   // in fondo: con istruzioni tutte in italiano, a metà prompt Haiku la ignorava
    aiEditorInCorso.set(g, true);
    try {
      let r = await chiediOperazioni(prompt, m, dir, req.socket, fisse);
      const corregge = Array.isArray(errori) && errori.length;   // è già il secondo tentativo chiesto dalla pagina: non se ne aggiunge un altro
      if (r.illeggibile && !corregge) r = await chiediOperazioni(`${prompt}\n\nATTENZIONE: la tua risposta precedente non era un JSON valido. Rispondi SOLO con l'oggetto JSON, più corto (al massimo 3 opzioni, niente operazioni ripetute).`, 'sonnet', dir, req.socket, fisse);
      if (r.illeggibile) { console.warn('AI editor: risposta illeggibile due volte', r.dettaglio || ''); return { messaggio: 'Non sono riuscito a mettere insieme una risposta chiara. Puoi riformularla, o dividerla in richieste più piccole?', operazioni: [], scelte: [], domanda: null, immagine: null, uso: r.uso || null }; }
      return r;
    } finally { aiEditorInCorso.delete(g); }
  },
  // M58.5: il turno dell'AI editor nello stesso filo della chat Digital (chat-digital/storico.jsonl), con l'uso per i crediti
  'POST /api/ai-editor/storico': async (req, q) => {
    const g = q.get('g'), cdir = chatDir(g, 'digital');
    const { richiesta, messaggio, riassunto, esito, uso, ora, turno, cambiate, stato } = JSON.parse((await body(req, 65536)).toString() || '{}');
    if (stato) {   // annullata, rifatta o corretta: una riga di stato per la card, che il filo non mostra
      if (!/^t[\w-]{1,30}$/.test(turno || '') || !['applicate', 'annullate', 'corretta', 'scartata'].includes(esito)) throw fail(400, 'Stato non valido');
      await fs.mkdir(cdir, { recursive: true });
      await fs.appendFile(path.join(cdir, 'storico.jsonl'), JSON.stringify({ ruolo: 'stato', origine: 'editor', turno, esito, ora: new Date().toISOString() }) + '\n');
      return { ok: true };
    }
    if (!String(richiesta || '').trim()) throw fail(400, 'Richiesta mancante');
    await fs.mkdir(cdir, { recursive: true });
    const adesso = new Date().toISOString();
    const righe = [{ ruolo: 'designer', testo: String(richiesta).slice(0, 4000), origine: 'editor', ...(/^t[\w-]{1,30}$/.test(turno || '') ? { turno } : {}), ora: typeof ora === 'string' ? ora : adesso },
      { ruolo: 'co-designer', testo: String(messaggio || '').slice(0, 2000),
        ...(Array.isArray(riassunto) && riassunto.length ? { riassunto: riassunto.slice(0, 30).map((x) => String(x).slice(0, 300)) } : {}),
        ...(/^t[\w-]{1,30}$/.test(turno || '') ? { turno } : {}), ...(Number.isInteger(cambiate) ? { cambiate } : {}),
        origine: 'editor', esito: ['applicate', 'annullate', 'nessuna', 'errore', 'fermato'].includes(esito) ? esito : 'nessuna', ...(uso && typeof uso === 'object' ? { uso } : {}), ora: adesso }];
    await fs.appendFile(path.join(cdir, 'storico.jsonl'), righe.map((r) => JSON.stringify(r)).join('\n') + '\n');
    return { ok: true };
  },
  // M57.4: le carte da un Google Sheet pubblico, per Dati › File › Importa: il CSV del foglio, senza salvarlo
  'GET /api/foglio-google': async (req, q) => {
    const url = String(q.get('url') || ''), m = url.match(/docs\.google\.com\/spreadsheets\/d\/([\w-]{20,})/);
    if (!m) throw fail(400, 'Non è un link a un Google Sheet');
    const gid = url.match(/[#&?]gid=(\d+)/)?.[1];
    const r = await fetch(`https://docs.google.com/spreadsheets/d/${m[1]}/export?format=csv${gid ? `&gid=${gid}` : ''}`, { redirect: 'follow' }).catch(() => null);
    if (!r || !r.ok || (r.headers.get('content-type') || '').includes('html')) throw fail(403, 'Non riesco ad aprirlo: rendilo leggibile a chiunque abbia il link');
    return { csv: (await r.text()).slice(0, 5 * 1048576) };
  },
  // M23: un Google Sheet o Doc pubblico allegato in chat: si scarica come csv (foglio) o testo (documento) in fonti/
  'POST /api/allegato/google': async (req, q) => {
    const url = String(q.get('url') || '');
    const m = url.match(/docs\.google\.com\/(spreadsheets|document)\/d\/([\w-]{20,})/);
    if (!m) throw fail(400, 'Non è un link a un Google Sheet o Doc');
    const foglio = m[1] === 'spreadsheets';
    const gid = url.match(/[#&?]gid=(\d+)/)?.[1];
    const exp = foglio ? `https://docs.google.com/spreadsheets/d/${m[2]}/export?format=csv${gid ? `&gid=${gid}` : ''}` : `https://docs.google.com/document/d/${m[2]}/export?format=txt`;
    const r = await fetch(exp, { redirect: 'follow' }).catch(() => null);
    const tipo = r?.headers.get('content-type') || '';
    if (!r || !r.ok || tipo.includes('html')) throw fail(403, 'Non riesco ad aprirlo: rendilo leggibile a chiunque abbia il link');
    const dir = path.join(baseOf(q.get('g')), 'fonti');
    await fs.mkdir(dir, { recursive: true });
    const titolo = nomeScaricato(r.headers.get('content-disposition')) || (foglio ? 'google-sheet' : 'google-doc');
    const name = await freeName(dir, path.basename(titolo).replace(/\.(csv|txt)$/i, '').replace(/[^\w.\- ]+/g, '_').slice(0, 80) + (foglio ? '.csv' : '.txt'));
    await fs.writeFile(path.join(dir, name), Buffer.from(await r.arrayBuffer()));
    return { file: `fonti/${name}` };
  },

  'GET /api/persone': async () => {
    const files = (await listDir(PERSONE)).filter((e) => e.isFile() && e.name.endsWith('.md') && e.name !== 'README.md');
    return Promise.all(files.map(async (f) => ({ slug: f.name.replace(/\.md$/, ''), ...frontmatter(await readText(path.join(PERSONE, f.name))).data })));
  },


  'GET /api/impostazioni': async () => ({ ...(await impostazioni()), ...(ONLINE ? { online: true } : {}) }),   // online: la dashboard adatta i testi

  'PUT /api/impostazioni': async (req) => {
    const d = JSON.parse((await body(req, 10 * 1024)).toString() || '{}');
    const next = {
      risparmio: d.risparmio in RISPARMIO ? d.risparmio : 'off',
      stili: Object.fromEntries(Object.keys(STILI).map((k) => [k, Boolean(d.stili?.[k])])),
      modello: MODELLI.includes(d.modello) ? d.modello : '',
      effort: EFFORT.includes(d.effort) ? d.effort : '',
      ...(CON_SUONI ? { suoni: d.suoni === true } : {}),
    };
    await scrivi(IMPOSTAZIONI, JSON.stringify(next, null, 2) + '\n');
    return { ...next, ...(ONLINE ? { online: true } : {}) };
  },

  // Consumo: somma l'uso registrato nelle chat di ogni gioco, archivio compreso.
  'GET /api/consumo': async () => {
    const dirs = (await listDir(GIOCHI)).filter((e) => e.isDirectory() && SLUG.test(e.name));
    return Promise.all(dirs.map(async (d) => {
      const cdir = path.join(GIOCHI, d.name, 'chat');
      const files = [path.join(cdir, 'storico.jsonl'), ...(await listDir(path.join(cdir, 'archivio'))).map((f) => path.join(cdir, 'archivio', f.name))];
      const tot = { slug: d.name, risposte: 0, input: 0, output: 0, cache_lettura: 0, cache_scrittura: 0, costo_usd: 0 };
      for (const f of files) for (const l of (await readText(f)).split('\n')) {
        let r; try { r = JSON.parse(l); } catch { continue; }
        if (!r.uso) continue;
        tot.risposte++;
        for (const k of ['input', 'output', 'cache_lettura', 'cache_scrittura', 'costo_usd']) tot[k] += r.uso[k] || 0;
      }
      return tot;
    }));
  },

  'GET /api/chat': async (req, q) => ({ storico: await storico(q.get('g'), q.get('modo') || ''), occupato: occupati.has(chiaveChat(q.get('g'), q.get('modo') || '')) }),

  // Nuova conversazione: la vecchia resta in chat/archivio/, la sessione di Claude riparte da zero.
  // ?elimina=1: cancella la chat del gioco (conversazione, archivio, sessione). I file del gioco restano.
  // M27: ferma il turno in corso (il designer annulla l'invio per modificarlo); quello che il co-designer ha già scritto nei file resta
  'POST /api/chat/ferma': async (req, q) => {
    const chiave = chiaveChat(q.get('g'), q.get('modo') || '');
    if (!occupati.has(chiave)) return { ok: true };
    annullati.add(chiave);
    processi.get(chiave)?.kill();
    return { ok: true };
  },
  'DELETE /api/chat': async (req, q) => {
    const cdir = chatDir(q.get('g'), q.get('modo') || '');
    if (occupati.has(chiaveChat(q.get('g'), q.get('modo') || ''))) throw fail(409, 'Aspetta che il co-designer finisca');
    await buttaSessione((await readText(path.join(cdir, 'sessione.txt'))).trim());
    if (q.get('elimina') === '1') {
      await fs.rm(cdir, { recursive: true, force: true });
      return { ok: true };
    }
    await fs.rm(path.join(cdir, 'sessione.txt'), { force: true });
    await fs.rm(path.join(cdir, 'riassunto.md'), { force: true });
    // M58.12: Cancella conversazione (AI editor): il filo sparisce, anche dalla Digital; le conversazioni archiviate restano
    if (q.get('cancella') === '1') { await fs.rm(path.join(cdir, 'storico.jsonl'), { force: true }); return { ok: true }; }
    if (existsSync(path.join(cdir, 'storico.jsonl'))) {
      await fs.mkdir(path.join(cdir, 'archivio'), { recursive: true });
      await fs.rename(path.join(cdir, 'storico.jsonl'), path.join(cdir, 'archivio', `${new Date().toISOString().replace(/[:.]/g, '-')}.jsonl`));
    }
    return { ok: true };
  },

  // La versione digitale di un gioco: file in giochi/<g>/digital/, copiati nel progetto Godot digital/giochi/<g>/ per giocarli.
  'GET /api/digital': async (req, q) => {
    const dir = path.join(baseOf(q.get('g')), 'digital');
    const file = (await listDir(dir)).filter((e) => e.isFile()).map((e) => e.name);
    return { ...(await statoDigital(q.get('g'))), ...(CON_SUONI ? { suoni: (await readJSON(path.join(dir, 'aspetto.json'), {})).audio === true } : {}), file, da_applicare: new Set([...(await readJSON(path.join(dir, 'da-applicare.json'), [])), ...(await readJSON(path.join(dir, 'da-applicare-in-corso.json'), []))]).size, modelli_web: await modelliWeb(), godot: Boolean(await godotBin()), ritagli: existsSync(path.join(dir, 'immagini', 'carte', 'ritagli.json')), ...(await collezioniMazzo(q.get('g'))) };
  },
  // Tutti i progetti con lo stato della loro versione digitale (pagina Digital version).
  'GET /api/digital/tutti': async () => {
    const dirs = (await listDir(GIOCHI)).filter((e) => e.isDirectory() && SLUG.test(e.name));
    return Promise.all(dirs.map(async (d) => ({ slug: d.name, nome: (await readJSON(path.join(GIOCHI, d.name, 'gioco.json'), {})).nome || d.name, ...(await statoDigital(d.name)) })));
  },
  // I modelli di partenza (un gioco d'esempio funzionante per genere): digital/modelli.json.
  'GET /api/digital/modelli': async () => modelli(),
  // Parte da un modello: copia regole.gd e aspetto.json del modello in giochi/<g>/digital/ e verifica.
  // Se c'era già una versione digital, va prima nel cestino (si recupera a mano).
  'POST /api/digital/modello': async (req, q) => {
    const g = q.get('g');
    const m = (await modelli()).find((x) => x.id === q.get('m'));
    if (!m) throw fail(404, 'Modello non trovato');
    const dir = path.join(baseOf(g), 'digital');
    const prima = await readJSON(path.join(dir, 'aspetto.json'), {});   // scelte già fatte in chat (M1): restano
    if (existsSync(path.join(dir, 'regole.gd'))) await cestinaDigital(g);
    await fs.mkdir(dir, { recursive: true });
    for (const f of ['regole.gd', 'aspetto.json']) await fs.copyFile(path.join(DIGITAL, 'giochi', m.id, f), path.join(dir, f));
    const scelte = Object.fromEntries(SCELTE.filter((k) => prima[k] !== undefined).map((k) => [k, prima[k]]));
    if (Object.keys(scelte).length) await scrivi(path.join(dir, 'aspetto.json'), JSON.stringify(fondiScelte(await readJSON(path.join(dir, 'aspetto.json'), {}), scelte), null, 2) + '\n');
    await fs.appendFile(path.join(baseOf(g), 'memoria.md'), `\n- ${oggi()} · Digital version: partita dal modello «${m.nome}» (${m.genere}). Guida del genere: digital/${m.guida}.\n`).catch(() => null);
    return verificaDigital(g);
  },
  // Asset 2D con il bridge Gemini (M10, decisione del proprietario per il pilota): strumenti/gemini/gemini.mjs apre
  // gemini.google.com con l'abbonamento AI Pro (0 € a immagine). Una immagine alla volta: finché l'ultima non ha "ok" o
  // "scarta" non se ne genera un'altra, se non come rifacimento o correzione della stessa. File in asset/generate/,
  // prompt e stato in asset/richieste.json. body: {id, prompt, nome, ref: [percorsi nel gioco], correzione: true|false}.
  'POST /api/asset/genera': async (req, q) => {
    const g = q.get('g');
    const dir = baseOf(g);
    const d = JSON.parse((await body(req)).toString() || '{}');
    if (geminiOccupato) throw fail(409, 'Gemini sta già disegnando un\'immagine: aspetta che finisca');
    const file = path.join(dir, 'asset', 'richieste.json');
    const lista = await readJSON(file, []);
    const attesa = lista.find((r) => r.stato === 'da approvare' && r.id !== d.id);
    if (attesa) throw fail(409, `Prima di un'altra immagine, approva o scarta «${attesa.nome}»`);
    let r = lista.find((x) => x.id === d.id);
    if (!r) { r = { id: d.id || Date.now().toString(36), data: oggi(), nome: d.nome || 'immagine', prompt: d.prompt, dimensione: '2D' }; lista.push(r); }
    const args = [path.join(ROOT, 'strumenti', 'gemini', 'gemini.mjs'), 'image', d.prompt || r.prompt, '--out', path.join(dir, 'asset', 'generate'), '--name', `${slugify(r.nome) || 'immagine'}-${(r.versioni || 0) + 1}`];
    if (d.correzione && r.chat) args.push('--chat', r.chat);   // modifica: si corregge nella stessa chat, non si rigenera
    for (const p of d.ref || []) args.push('--ref', inside(dir, p));
    try {
      const out = await chiamaGemini(args, 'immagine');
      const img = (out.files || []).find((f) => /\.(png|jpe?g|webp)$/i.test(f)) || (out.files || [])[0];
      if (!img) throw fail(502, 'Gemini non ha restituito un\'immagine');
      Object.assign(r, { stato: 'da approvare', file: path.relative(dir, img).replaceAll('\\', '/'), chat: out.chat, versioni: (r.versioni || 0) + 1, prompt_ultimo: d.prompt || r.prompt });
      await fs.mkdir(path.dirname(file), { recursive: true });
      await scrivi(file, JSON.stringify(lista, null, 2) + '\n');
      return out.crediti != null ? { ...r, uso: { crediti: out.crediti, saldo: out.saldo } } : r;
    } finally { geminiOccupato = false; }
  },
  // L'esito di un'immagine generata: ok (copiata in asset/finali/) o scarta (il file resta in asset/generate/, la richiesta si chiude).
  'POST /api/asset/esito': async (req, q) => {
    const dir = baseOf(q.get('g'));
    const file = path.join(dir, 'asset', 'richieste.json');
    const lista = await readJSON(file, []);
    const r = lista.find((x) => x.id === q.get('id'));
    if (!r) throw fail(404, 'Richiesta non trovata');
    r.stato = q.get('esito') === 'ok' ? 'approvata' : 'scartata';
    if (r.stato === 'approvata' && r.file) {   // approvata: una copia va in asset/finali/, dove la usano il tavolo e la Digital version
      await fs.mkdir(path.join(dir, 'asset', 'finali'), { recursive: true });
      r.finale = `asset/finali/${path.basename(r.file)}`;
      await fs.copyFile(inside(dir, r.file), inside(dir, r.finale));
    }
    await scrivi(file, JSON.stringify(lista, null, 2) + '\n');
    return r;
  },
  // Le scelte dei componenti (M1, memoria condivisa): {tema, carte: {stile, mazzo…}, plance: {stile}} fuse in
  // giochi/<g>/digital/aspetto.json; le scrive anche "Usa questo template". La chat Digital le trova già lì.
  // M14: l'editor delle caselle. La bozza sta in giochi/<g>/caselle-bozza.json (fuori da digital/: il motore non la vede);
  // Applica la scrive in digital/aspetto.json (caselle, tratte, partita) e dà al gioco il regole.gd di una riga.
  // M16: la libreria personale. indice.json = [{id, nome, tipo, file, da_gioco, creato, descrizione}]
  // Richiesta 21: il tema su misura del gioco (digital/tema/). Le 5 righe dell'Asset 2D: stato, file, prompt, ritagli.
  'GET /api/tema': async (req, q) => statoTema(q.get('g')),
  // Modifica voce: tema.json dal modulo; torna con gli errori di controllaVoce
  'PUT /api/tema': async (req, q) => {
    const g = q.get('g');
    const voce = JSON.parse((await body(req)).toString() || '{}');
    await fs.mkdir(temaDir(g), { recursive: true });
    await scrivi(path.join(temaDir(g), 'tema.json'), JSON.stringify(voce, null, 1) + '\n');
    return statoTema(g);
  },
  // Carica: l'immagine del designer per un tipo (PNG o JPG; il formato lo controlla la pagina). Vale come approvata.
  'POST /api/tema/carica': async (req, q) => {
    const g = q.get('g'), tipo = q.get('tipo');
    if (!TIPI_TEMA.includes(tipo)) throw fail(400, 'Tipo di immagine del tema non valido');
    const est = /^jpe?g$/i.test(q.get('est') || '') ? 'jpg' : 'png';
    const dati = await body(req, 30 * 1024 * 1024);   // prima si riceve: un caricamento interrotto lascia l'immagine di prima
    await fs.mkdir(temaDir(g), { recursive: true });
    await togliFileTema(g, tipo);
    await fs.writeFile(path.join(temaDir(g), `${tipo}.${est}`), dati);
    return approvaTema(g, tipo);
  },
  // Genera con Gemini: una immagine alla volta (il bridge e la regola del proprietario). modifica = correzione di una riga
  // nella stessa chat Gemini dell'ultima immagine di quel tipo; dalla seconda in poi l'ambiente approvato va come riferimento.
  'POST /api/tema/genera': async (req, q) => {
    const g = q.get('g'), tipo = q.get('tipo'), modifica = String(q.get('modifica') || '').trim();
    const st = await statoTema(g);
    if (!st.voce) throw fail(404, 'Questo gioco non ha un tema su misura');
    if (st.errori.length) throw fail(400, `Prima sistema la voce del tema: ${st.errori.join('; ')}`);
    const riga = st.righe.find((r) => r.tipo === tipo);
    if (!riga) throw fail(400, 'Tipo di immagine del tema non valido');
    if (riga.attesa) throw fail(409, 'Prima approva l\'ambiente: le altre immagini lo usano come riferimento');
    const altra = st.righe.find((r) => r.tipo !== tipo && ['in generazione', 'da approvare'].includes(r.stato));
    if (altra) throw fail(409, `Prima di un'altra immagine, approva o rifai «${altra.tipo}»`);
    if (geminiOccupato) throw fail(409, 'Gemini non è disponibile ora (limite del giorno o finestra in uso): puoi caricare le immagini o riprovare più tardi');
    const statoFile = path.join(temaDir(g), 'stato.json');
    const stati = await readJSON(statoFile, {});
    const amb = await fileTema(g, 'ambiente');
    const args = [path.join(ROOT, 'strumenti', 'gemini', 'gemini.mjs'), 'image', modifica || riga.prompt, '--out', path.join(temaDir(g), 'generate'), '--name', `${tipo}-${(stati[tipo]?.versioni || 0) + 1}`];
    if (modifica && stati[tipo]?.chat) args.push('--chat', stati[tipo].chat);
    else if (tipo !== 'ambiente' && amb) args.push('--ref', amb);
    stati[tipo] = { ...(stati[tipo] || {}), stato: 'in generazione', errore: '' };
    await scrivi(statoFile, JSON.stringify(stati, null, 1) + '\n');
    try {
      const out = await chiamaGemini(args, 'immagine-tema');
      const img = (out.files || []).find((f) => /\.(png|jpe?g)$/i.test(f));
      if (!img) throw fail(502, 'Gemini non ha restituito un\'immagine');
      await togliFileTema(g, tipo);
      await fs.copyFile(img, path.join(temaDir(g), `${tipo}.${/\.jpe?g$/i.test(img) ? 'jpg' : 'png'}`));
      stati[tipo] = { stato: 'da approvare', chat: out.chat || stati[tipo]?.chat, versioni: (stati[tipo]?.versioni || 0) + 1, errore: '' };
    } catch (e) {
      stati[tipo] = { ...(stati[tipo] || {}), stato: 'da fare', errore: '' };   // la riga torna "da fare"; il messaggio va nel toast
      await scrivi(statoFile, JSON.stringify(stati, null, 1) + '\n');
      if (e.porta) throw e;
      throw fail(e.status === 502 ? 503 : e.status || 503, 'Gemini non è disponibile ora (limite del giorno o finestra in uso): puoi caricare le immagini o riprovare più tardi');
    }
    await scrivi(statoFile, JSON.stringify(stati, null, 1) + '\n');
    return statoTema(g);
  },
  // Va bene: approvata (terreni e segnalini si ritagliano subito)
  'POST /api/tema/approva': async (req, q) => approvaTema(q.get('g'), q.get('tipo')),
  // Usa nel prototipo: aspetto.json → "tema": "su-misura", poi la copia nel progetto Godot e la verifica
  'POST /api/tema/usa': async (req, q) => {
    const g = q.get('g');
    const ap = path.join(baseOf(g), 'digital', 'aspetto.json');
    await scrivi(ap, JSON.stringify({ ...(await readJSON(ap, { versione: 1 })), tema: 'su-misura' }, null, 2) + '\n');
    await copiaDigital(g);
    return statoTema(g);
  },
  // Proponi al catalogo: una riga per la sessione Design (che lo rivede e lo copia in temi.json)
  'POST /api/tema/proponi': async (req, q) => {
    const g = q.get('g');
    const st = await statoTema(g);
    if (st.completi < 5) throw fail(409, 'Servono 5 immagini approvate su 5');
    await fs.appendFile(path.join(ROOT, 'contesto', 'richieste-design.md'), `\n- ${oggi()} · Tema su misura «${st.voce.nome}» dal gioco ${g} (giochi/${g}/digital/tema/): da valutare per il catalogo.\n`);
    return { ok: true };
  },
  'GET /api/libreria': async () => ({ voci: await vociConUso() }),
  'GET /api/libreria/voce': async (req, q) => {
    const v = (await vociConUso()).find((x) => x.id === q.get('id') && x.tipo === q.get('tipo'));
    if (!v) throw fail(404, 'Asset non trovato');
    return { ...v, contenuto: (await readJSON(path.join(LIBRERIA, v.file), {})).contenuto || null };
  },
  // Salva in I miei asset (richiesta 23): nome, descrizione e tag del designer; il riassunto lo calcola il server.
  // Stesso nome già usato: 409, poi sostituisci=1 (stesso id) o nuovo=1 (id con -2).
  'POST /api/libreria': async (req, q) => salvaAsset(q.get('g'), q.get('tipo'), q.get('nome'), {
    descrizione: q.get('descrizione'), tag: q.get('tag'), contenitore: q.get('contenitore'), sostituisci: q.get('sostituisci') === '1', nuovo: q.get('nuovo') === '1' }),
  // Rinomina, descrizione e tag (dal dettaglio)
  'PATCH /api/libreria': async (req, q) => {
    const lib = await leggiLibreria();
    const v = lib.voci.find((x) => x.id === q.get('id') && x.tipo === q.get('tipo'));
    if (!v) throw fail(404, 'Asset non trovato');
    const d = JSON.parse((await body(req)).toString() || '{}');
    if (typeof d.nome === 'string' && d.nome.trim()) v.nome = d.nome.trim();
    if (typeof d.descrizione === 'string') v.descrizione = d.descrizione.trim();
    if (Array.isArray(d.tag)) v.tag = d.tag.map((t) => String(t).trim()).filter(Boolean);
    if (v.riassunto === undefined) v.riassunto = '';   // voci di M16: la vecchia descrizione era il riassunto
    const piena = await readJSON(path.join(LIBRERIA, v.file), {});
    await scrivi(path.join(LIBRERIA, v.file), JSON.stringify({ ...piena, ...v, contenuto: piena.contenuto }, null, 1) + '\n');
    await scriviIndice(lib);
    return v;
  },
  'POST /api/libreria/duplica': async (req, q) => {
    const lib = await leggiLibreria();
    const v = lib.voci.find((x) => x.id === q.get('id') && x.tipo === q.get('tipo'));
    if (!v) throw fail(404, 'Asset non trovato');
    let id = `${v.id}-copia`;
    for (let n = 2; lib.voci.some((x) => x.id === id && x.tipo === v.tipo); n++) id = `${v.id}-copia-${n}`;
    const nuova = { ...v, id, nome: `${v.nome} · copia`, modificato: new Date().toISOString(), file: `${TIPI_LIBRERIA[v.tipo]}/${id}/voce.json`, creato: new Date().toISOString() };
    await fs.mkdir(path.join(LIBRERIA, TIPI_LIBRERIA[v.tipo], id), { recursive: true });
    await scrivi(path.join(LIBRERIA, nuova.file), JSON.stringify({ ...nuova, contenuto: (await readJSON(path.join(LIBRERIA, v.file), {})).contenuto }, null, 1) + '\n');
    lib.voci.push(nuova);
    await scriviIndice(lib);
    return nuova;
  },
  // Prima di Usa: il gioco ha già quel tipo di asset? (la finestra chiede Sostituisci o Aggiungi)
  'GET /api/libreria/conflitto': async (req, q) => conflittoAsset(q.get('g'), q.get('tipo')),
  // Usa in un gioco: copia il contenuto (il gioco resta indipendente). modo = sostituisci | aggiungi (solo mappe);
  // dove = tabellone | plancia (mappe). Una mappa si applica subito: il prototipo la gioca.
  'POST /api/libreria/usa': async (req, q) => {
    const g = q.get('g');
    baseOf(g);
    const voce = (await leggiLibreria()).voci.find((v) => v.id === q.get('id') && (!q.get('tipo') || v.tipo === q.get('tipo')));
    if (!voce) throw fail(404, 'Asset non trovato nella libreria');
    const contenuto = (await readJSON(path.join(LIBRERIA, voce.file), {})).contenuto;
    if (!contenuto) throw fail(404, 'Il file di questo asset non c\'è più');
    return usaAsset(g, voce, contenuto, { modo: q.get('modo') || 'sostituisci', dove: q.get('dove') || '' });
  },
  'DELETE /api/libreria': async (req, q) => {
    const lib = await leggiLibreria();
    const voce = lib.voci.find((v) => v.id === q.get('id') && (!q.get('tipo') || v.tipo === q.get('tipo')));
    if (!voce) throw fail(404, 'Asset non trovato');
    lib.voci = lib.voci.filter((v) => v !== voce);
    // M19.2: nel cestino (.cestino/), da cui Annulla lo rimette
    const cestino = path.join(ROOT, '.cestino');
    await fs.mkdir(cestino, { recursive: true });
    const dest = path.join(cestino, `libreria-${voce.tipo}-${voce.id}-${new Date().toISOString().replace(/[:.]/g, '-')}`);
    await fs.rename(path.join(LIBRERIA, path.dirname(voce.file)), dest).catch(() => {});
    await scriviIndice(lib);
    return { ok: true, cestino: path.basename(dest) };
  },
  'POST /api/libreria/ripristina': async (req, q) => {
    const nome = String(q.get('cestino') || '');
    if (!/^libreria-[a-z]+-[a-z0-9-]+$/i.test(nome)) throw fail(400, 'Nome non valido');
    const da = path.join(ROOT, '.cestino', nome);
    const voce = await readJSON(path.join(da, 'voce.json'), null);
    if (!voce?.file) throw fail(404, 'Non è più nel cestino');
    const { contenuto, ...v } = voce;
    const lib = await leggiLibreria();
    if (lib.voci.some((x) => x.id === v.id && x.tipo === v.tipo)) throw fail(409, 'C\'è già un asset con quel nome');
    await fs.rename(da, path.join(LIBRERIA, path.dirname(v.file)));
    lib.voci.push(v);
    await scriviIndice(lib);
    return v;
  },
  // M19.2: un progetto di Crea mappa = una mappa di I miei asset. avvio = vuoto | griglia | esagoni | territori; da = un tabellone del catalogo
  'GET /api/stili/basi': async () => ({ basi: await basiStile() }),
  // M54.7: i pacchetti di Design (digital/componenti/pacchetti/<id>.json), per l'editor di carte
  'GET /api/pacchetti': async () => {
    const dir = path.join(DIGITAL, 'componenti', 'pacchetti'), out = [];
    for (const e of await listDir(dir)) if (e.isFile() && e.name.endsWith('.json')) { const p = await readJSON(path.join(dir, e.name), null); if (p?.id && Array.isArray(p.design)) out.push(p); }
    // M55.1: i simboli che i modelli hanno davvero, così l'editor non chiede (e non logga 404) quelli che mancano
    const mod = path.join(DIGITAL, 'componenti', 'modelli'), simboli = [];
    for (const m of await listDir(mod)) if (m.isDirectory()) for (const e of await listDir(path.join(mod, m.name, 'simboli'))) if (e.isFile() && e.name.endsWith('.svg')) simboli.push(`${m.name}/simboli/${e.name.slice(0, -4)}`);
    return { pacchetti: out.sort((a, b) => String(a.nome).localeCompare(String(b.nome), 'it')), simboli };
  },
  // tutti i file di testo dei modelli di carta in una risposta sola: uno per uno erano più di 900 richieste per aprire l'editor
  'GET /api/pacchetti/file': async () => {
    const mod = path.join(DIGITAL, 'componenti', 'modelli'), voci = (await fs.readdir(mod, { recursive: true })).filter((n) => /\.(svg|json)$/.test(n));
    return Object.fromEntries(await Promise.all(voci.map(async (n) => [n.replaceAll('\\', '/'), await readText(path.join(mod, n))])));
  },
  // M45: l'editor di carte. Progetti in asset/carte/<id>.json, mazzo (ordine, gruppi, palette per template) in asset/carte/_mazzo.json
  'GET /api/carte-editor': async (req, q) => {
    const g = q.get('g'), dir = inside(baseOf(g), 'asset/carte');
    const { lista } = await carteDelGioco(g);
    const progetti = {}, dorsiCarta = {};   // M54.8: una carta senza progetto può avere solo il suo dorso (Genera i retro)
    for (const e of await listDir(dir)) if (e.isFile() && e.name.endsWith('.json') && e.name !== '_mazzo.json') { const p = await readJSON(path.join(dir, e.name), null); if (p?.id && Array.isArray(p.versioni)) progetti[p.id] = p; if (p?.id && p.dorsoCarta) dorsiCarta[p.id] = { id: p.dorsoCarta.id, firma: p.dorsoCarta.firma }; }
    const schema = schemaCarte(lista);
    return { carte: lista.map((x) => ({ id: String(x.id ?? x.nome), nome: String(x.nome ?? x.titolo ?? x.id), tipo: x.tipo ?? '', testo: x.testo ?? '', copie: Number(x.copie ?? 1) || 1, retro: x.retro?.immagine ? `digital/${x.retro.immagine}` : '', costo: Object.keys(x.costo && typeof x.costo === 'object' ? x.costo : {}).filter((k) => k !== 'numero'), immagine: immagineCarta(g, x),
      gioco: Object.fromEntries(schema.map((s) => [s.k, x[s.k] ?? s.vuoto])) })),
      schema, progetti, dorsiCarta, mazzo: await readJSON(path.join(dir, '_mazzo.json'), { ordine: [], gruppi: [], palette: {} }),
      dorso: String((await readJSON(path.join(baseOf(g), 'digital', 'aspetto.json'), {})).carte?.dorso?.immagine || ''),
      memoria: (await readText(path.join(baseOf(g), 'memoria.md'))).slice(0, 60000) };   // M62.25: ciò che la chat ha deciso, vuoto se il gioco non ha chat   // M51.6: il dorso del mazzo
  },
  'POST /api/carte-editor/salva': async (req, q) => {
    const g = q.get('g'), base = baseOf(g);
    const { progetto, dati, immagine, retro, dorsoCarta: dc } = JSON.parse((await body(req, 60 * 1048576)).toString() || '{}');
    if (dc && (typeof dc.immagine !== 'string' || !dc.immagine.startsWith('data:image/jpeg;base64,'))) throw fail(400, 'Immagine del dorso mancante');
    if (retro && (typeof retro.immagine !== 'string' || !retro.immagine.startsWith('data:image/jpeg;base64,'))) throw fail(400, 'Immagine del retro mancante');
    const nome = String(dati?.nome || '').trim().slice(0, 80);
    if (!nome || !progetto || (immagine !== undefined && (typeof immagine !== 'string' || !immagine.startsWith('data:image/jpeg;base64,')))) throw fail(400, 'Nome, progetto o immagine mancanti');
    const { file, d, lista } = await carteDelGioco(g);
    let id = String(progetto.id || '');
    // M57.3: dal foglio si possono cambiare solo i dati: senza immagine la carta tiene quella che ha (una carta nuova la deve avere)
    if (immagine === undefined && !(SLUG.test(id) && lista.some((x) => String(x.id) === id))) throw fail(400, 'Immagine della carta nuova mancante');
    if (!SLUG.test(id)) { id = slugify(nome) || 'carta'; for (let n = 2; lista.some((x) => String(x.id) === id) || existsSync(path.join(base, 'asset/carte', `${id}.json`)); n++) id = `${slugify(nome) || 'carta'}-${n}`; }
    let voce = lista.find((x) => String(x.id) === id);
    // l'immagine segue la convenzione del gioco: id breve → immagini/carte/carta-<id>.jpg (come nei giochi del proprietario), altrimenti il percorso intero
    const breve = lista.length ? typeof lista[0].immagine === 'string' && !/[/.]/.test(lista[0].immagine) : false;
    const schema = schemaCarte(lista);
    if (!voce) {
      // i campi del gioco (col, pv, costi…) partono vuoti e prendono i valori dei Dati del gioco scritti nell'editor
      voce = Object.fromEntries(schema.map((s) => [s.k, JSON.parse(JSON.stringify(s.vuoto))]));
      voce.id = id; voce.immagine = breve ? id : `immagini/carte/${id}.jpg`;
      lista.push(voce);
    }
    for (const s of schema) {   // Dati del gioco: solo i campi dello schema, col tipo dello schema
      if (!dati.gioco || !(s.k in dati.gioco)) continue;
      const v = dati.gioco[s.k];
      if (s.tipo === 'numero') { const n = Number(v); if (!Number.isFinite(n)) throw fail(400, `«${s.k}» deve essere un numero`); voce[s.k] = n; }
      else if (s.tipo === 'testo') voce[s.k] = String(v ?? '').slice(0, 200);
      else if (s.tipo === 'si/no') voce[s.k] = Boolean(v);
      else if (s.tipo === 'lista' ? Array.isArray(v) : v && typeof v === 'object' && !Array.isArray(v)) voce[s.k] = v;
      else throw fail(400, `«${s.k}» non ha il formato giusto`);
    }
    if (!voce.immagine) voce.immagine = breve ? id : `immagini/carte/${id}.jpg`;
    Object.assign(voce, { nome, copie: Math.max(1, Math.min(99, Number(dati.copie) || 1)) });
    // M48.2: quanto costa la carta, in numero (annotazione libera del designer)
    if (dati.costo_numero !== undefined && dati.costo_numero !== '' && Number.isFinite(Number(dati.costo_numero))) voce.costo_numero = Number(dati.costo_numero); else delete voce.costo_numero;
    // M48.1: nel gioco il testo senza i marcatori di grassetto/sottolineato/corsivo (nell'immagine della carta ci sono)
    if (dati.testo !== undefined) voce.testo = String(dati.testo).replace(/\*\*(.+?)\*\*/gs, '$1').replace(/__(.+?)__/gs, '$1').replace(/\*(.+?)\*/gs, '$1').slice(0, 600);
    if (dati.tipo) voce.tipo = String(dati.tipo).slice(0, 60);
    if (SLUG_COLL.test(String(dati.collezione || ''))) voce.collezione = dati.collezione; else delete voce.collezione;   // M57.7
    if (voce.collezione && COMP_OGGETTO.includes(dati.componente)) {   // M57.8b: plancia, tappetino, segnapunti
      Object.assign(voce, { componente: dati.componente, misure: { w: numMm(dati.misure?.w, 1, 1000), h: numMm(dati.misure?.h, 1, 1000) }, aree: (Array.isArray(dati.aree) ? dati.aree : []).slice(0, 100).map(pulisciArea).filter(Boolean) });
    } else { delete voce.componente; delete voce.misure; delete voce.aree; }
    const costo = Object.fromEntries((dati.costo || []).filter((c) => c?.simbolo).map((c) => [String(c.simbolo).slice(0, 40), Math.max(0, Math.min(99, Number(c.n) || 1))]));
    if (Number(dati.numero) > 0) costo.numero = Math.min(99, Number(dati.numero));
    if (Object.keys(costo).length) voce.costo = costo;
    for (const k of ['attacco', 'difesa']) if (dati[k]?.on) voce[k] = Math.max(0, Math.min(99, Number(dati[k].v) || 0)); else if (k in voce && !lista[0]?.[k]) delete voce[k];
    const rel = breve ? `immagini/carte/carta-${voce.immagine}.jpg` : String(voce.immagine);
    const dest = inside(path.join(base, 'digital'), rel);
    if (immagine !== undefined) {
      await fs.mkdir(path.dirname(dest), { recursive: true });
      await fs.writeFile(dest, Buffer.from(immagine.slice(immagine.indexOf(',') + 1), 'base64'));
    }
    // M51.6: carta a due facce, il retro accanto al fronte (<file>-retro.jpg) con nome, tipo e testo suoi
    let relRetro = '';
    if (retro) {
      relRetro = rel.replace(/(\.[a-z]+)?$/i, '-retro.jpg');
      await fs.writeFile(inside(path.join(base, 'digital'), relRetro), Buffer.from(retro.immagine.slice(retro.immagine.indexOf(',') + 1), 'base64'));
      const rd = retro.dati || {};
      voce.retro = { immagine: relRetro, nome: String(rd.nome || nome).slice(0, 80), ...(rd.tipo ? { tipo: String(rd.tipo).slice(0, 60) } : {}), testo: String(rd.testo || '').replace(/\*\*(.+?)\*\*/gs, '$1').replace(/__(.+?)__/gs, '$1').replace(/\*(.+?)\*/gs, '$1').slice(0, 600) };
    } else if (retro === null) delete voce.retro;   // M57.3: senza «retro» nella richiesta il retro resta
    const campiMazzo = (await readJSON(path.join(base, 'asset', 'carte', '_mazzo.json'), {})).campi;
    scelteInCarta(voce, dati, campiMazzo); opzioniInCarte(d, campiMazzo);
    await scrivi(file, JSON.stringify(d ?? { carte: lista }, null, 2) + '\n');
    const dir = path.join(base, 'asset', 'carte');
    await fs.mkdir(dir, { recursive: true });
    // M54.7: il dorso coi campi della carta (Ripasso, Mimo) è suo: digital/immagini/dorsi/carta-<id>.jpg, valido finché il design del dorso è quello
    let dorsoCarta;
    if (dc) {
      const relDc = `immagini/dorsi/carta-${id}.jpg`, destDc = inside(path.join(base, 'digital'), relDc);
      await fs.mkdir(path.dirname(destDc), { recursive: true });
      await fs.writeFile(destDc, Buffer.from(dc.immagine.slice(dc.immagine.indexOf(',') + 1), 'base64'));
      dorsoCarta = { id: String(dc.id || '').slice(0, 40), firma: String(dc.firma || '').slice(0, 16), immagine: relDc };
    }
    // M58.16: dati salvati senza l'immagine (l'editor la rifà dopo, in quiete): la carta resta «immagine da rifare» finché non arriva
    const { immagineDaRifare: _vecchio, ...prog } = progetto;
    await scrivi(path.join(dir, `${id}.json`), JSON.stringify({ ...prog, id, dati: { ...dati, nome }, ...(dorsoCarta ? { dorsoCarta } : {}), ...(immagine === undefined ? { immagineDaRifare: true } : {}), modificato: new Date().toISOString() }, null, 2) + '\n');
    await dorsiInCarte(g);   // M53.8: i dati cambiati possono cambiare il dorso della carta
    return { ok: true, id, immagine: `digital/${rel}`, retro: relRetro ? `digital/${relRetro}` : '' };
  },
  // M54.8: Genera i retro, il dorso coi campi di una carta senza risalvarla
  'POST /api/carte-editor/dorso-carta': async (req, q) => {
    const g = q.get('g'), base = baseOf(g), id = String(q.get('id') || '');
    const { dorso, immagine } = JSON.parse((await body(req, 20 * 1048576)).toString() || '{}');
    if (typeof immagine !== 'string' || !immagine.startsWith('data:image/jpeg;base64,')) throw fail(400, 'Immagine del dorso mancante');
    const { lista } = await carteDelGioco(g);
    if (!/^[\w-]+$/.test(id) || !lista.some((x) => String(x.id) === id)) throw fail(404, 'Carta non trovata');
    const relDc = `immagini/dorsi/carta-${id}.jpg`, destDc = inside(path.join(base, 'digital'), relDc);
    await fs.mkdir(path.dirname(destDc), { recursive: true });
    await fs.writeFile(destDc, Buffer.from(immagine.slice(immagine.indexOf(',') + 1), 'base64'));
    const dir = path.join(base, 'asset', 'carte'), fj = path.join(dir, `${id}.json`), cj = (await readJSON(fj, null)) || { id };
    cj.dorsoCarta = { id: String(dorso?.id || '').slice(0, 40), firma: String(dorso?.firma || '').slice(0, 16), immagine: relDc };
    await fs.mkdir(dir, { recursive: true });
    await scrivi(fj, JSON.stringify(cj, null, 2) + '\n');
    await dorsiInCarte(g);
    return { ok: true };
  },
  // M45: le immagini caricate nell'editor (illustrazioni, immagini libere) sono file del gioco, non dati nel progetto; il nome è l'impronta, così non si duplicano
  'POST /api/carte-editor/immagine': async (req, q) => {
    const buf = await body(req, 20 * 1048576);
    const est = buf[0] === 0x89 && buf[1] === 0x50 ? 'png' : buf[0] === 0xFF && buf[1] === 0xD8 ? 'jpg' : null;
    if (!est) throw fail(400, 'Serve un\'immagine PNG o JPEG');
    const rel = `asset/carte/immagini/${createHash('sha1').update(buf).digest('hex').slice(0, 16)}.${est}`;
    const dest = inside(baseOf(q.get('g')), rel);
    await fs.mkdir(path.dirname(dest), { recursive: true });
    if (!existsSync(dest)) await fs.writeFile(dest, buf);
    return { p: rel };
  },
  // M51.5: le plance del giocatore fatte nell'editor. Il progetto in digital/plance/<id>.json, l'immagine in digital/immagini/plance/<id>.png;
  // salvando, la plancia diventa lo sfondo delle plance del gioco (aspetto.json → plance.sfondo)
  'GET /api/plance': async (req, q) => {
    const dir = path.join(baseOf(q.get('g')), 'digital');
    const nomi = await fs.readdir(path.join(dir, 'plance')).catch(() => []);
    const voci = (await Promise.all(nomi.filter((n) => /^[a-z0-9-]+\.json$/.test(n)).map((n) => readJSON(path.join(dir, 'plance', n), null)))).filter(Boolean)
      .map((p) => ({ id: p.id, nome: p.nome, l: p.l, h: p.h, modificata: p.modificata || '', anteprima: `digital/immagini/plance/${p.id}.png` })).sort((a, b) => String(b.modificata).localeCompare(String(a.modificata)));
    const asp = await readJSON(path.join(dir, 'aspetto.json'), null);
    return { voci, attiva: String(asp?.plance?.sfondo || '') };
  },
  'GET /api/plance/una': async (req, q) => {
    const id = String(q.get('id') || '');
    if (!SLUG.test(id)) throw fail(400, 'Plancia non valida');
    const p = await readJSON(path.join(baseOf(q.get('g')), 'digital', 'plance', `${id}.json`), null);
    if (!p) throw fail(404, 'Plancia non trovata');
    return p;
  },
  'POST /api/plance/salva': async (req, q) => {
    const dir = path.join(baseOf(q.get('g')), 'digital');
    const { plancia, png } = JSON.parse((await body(req, 40 * 1048576)).toString() || '{}');
    const nome = String(plancia?.nome || '').trim().slice(0, 80);
    if (!nome || !Array.isArray(plancia?.elementi) || typeof png !== 'string' || !png.startsWith('data:image/png;base64,')) throw fail(400, 'Nome, elementi o immagine della plancia mancanti');
    const l = Math.round(Number(plancia.l)), h = Math.round(Number(plancia.h));
    if (!(l >= 100 && l <= 4000 && h >= 100 && h <= 4000)) throw fail(400, 'Misure della plancia fuori scala (100-4000 px)');
    let id = String(plancia.id || '');
    if (!SLUG.test(id)) { const b = slugify(nome) || 'plancia'; id = b; for (let n = 2; existsSync(path.join(dir, 'plance', `${id}.json`)); n++) id = `${b}-${n}`; }
    await fs.mkdir(path.join(dir, 'plance'), { recursive: true });
    await fs.mkdir(path.join(dir, 'immagini', 'plance'), { recursive: true });
    const sfondo = `immagini/plance/${id}.png`;
    await fs.writeFile(path.join(dir, sfondo), Buffer.from(png.slice(png.indexOf(',') + 1), 'base64'));
    await scrivi(path.join(dir, 'plance', `${id}.json`), JSON.stringify({ ...plancia, id, nome, l, h, modificata: new Date().toISOString() }, null, 2) + '\n');
    // nel gioco: solo se il gioco digitale c'è già (aspetto.json); senza, la scelta dell'aspetto resta alla chat
    const fa = path.join(dir, 'aspetto.json'), asp = await readJSON(fa, null);
    if (asp) { asp.plance = { ...(asp.plance || {}), sfondo }; await scrivi(fa, JSON.stringify(asp, null, 2) + '\n'); }
    return { ok: true, id, sfondo, nel_gioco: Boolean(asp) };
  },
  // M57.3: elimina carte dal foglio: via da carte.json e dall'ordine; il progetto va in asset/carte/_eliminate (si recupera a mano)
  'POST /api/carte-editor/elimina': async (req, q) => {
    const g = q.get('g'), base = baseOf(g);
    const ids = (JSON.parse((await body(req, 65536)).toString() || '{}').ids || []).map(String).filter((x) => SLUG.test(x));
    if (!ids.length) throw fail(400, 'Nessuna carta da eliminare');
    const { file, d, lista } = await carteDelGioco(g);
    const via = new Set(ids), resto = lista.filter((x) => !via.has(String(x.id)));
    if (d) { lista.splice(0, lista.length, ...resto); await scrivi(file, JSON.stringify(d, null, 2) + '\n'); }
    const dir = path.join(base, 'asset', 'carte'), cest = path.join(dir, '_eliminate');
    for (const id of ids) if (existsSync(path.join(dir, `${id}.json`))) { await fs.mkdir(cest, { recursive: true }); await fs.rename(path.join(dir, `${id}.json`), path.join(cest, `${id}-${Date.now()}.json`)); }
    const fm = path.join(dir, '_mazzo.json'), m = await readJSON(fm, null);
    if (m) { m.ordine = (m.ordine || []).filter((x) => !via.has(x)); m.gruppi = (m.gruppi || []).map((x) => ({ ...x, ids: (x.ids || []).filter((y) => !via.has(y)) })); await scrivi(fm, JSON.stringify(m, null, 2) + '\n'); }
    return { ok: true, eliminate: ids.length };
  },
  'POST /api/carte-editor/mazzo': async (req, q) => {
    const g = q.get('g'), dir = path.join(baseOf(g), 'asset', 'carte');
    const m = JSON.parse((await body(req, 8 * 1048576)).toString() || '{}');
    // M53.2: i design del mazzo (fronti con template ed elementi, dorsi con l'immagine), ciascuno con la sua regola; senza regola = Riserva
    const regola = (r) => (r && typeof r === 'object' ? { campo: String(r.campo || 'tipo').slice(0, 32), op: r.op === 'non è' ? 'non è' : 'è', valore: String(r.valore ?? '').slice(0, 80) } : null);
    const dz = (x, dorso) => ({ id: String(x?.id || '').slice(0, 40), nome: String(x?.nome || '').slice(0, 60), regola: regola(x?.regola),
      ...(SLUG_COLL.test(String(x?.collezione || '')) ? { collezione: x.collezione } : {}),   // M57.7: il design di una collezione
      ...(dorso && x?.src ? { src: String(x.src).slice(0, 400) } : {}),
      // M54.4: anche un dorso può avere template ed elementi (il dorso di un pacchetto si modifica come un fronte)
      ...(!dorso || Array.isArray(x?.elementi) ? { template: String(x?.template || '').slice(0, 80), elementi: Array.isArray(x?.elementi) ? x.elementi.slice(0, 300) : [] } : {}),
      ...(FORMATO_OK(x?.formato) ? { formato: x.formato } : {}),
      // M54.5: un dorso modificabile tiene i suoi dati e la firma dell'immagine fatta
      ...(dorso && x?.dati && typeof x.dati === 'object' && !Array.isArray(x.dati) ? { dati: x.dati } : {}), ...(dorso && x?.firma ? { firma: String(x.firma).slice(0, 16) } : {}), ...(dorso && x?.perCarta ? { perCarta: true } : {}),
      ...(dorso && x?.libreria ? { libreria: String(x.libreria).slice(0, 200), fonte: String(x.fonte || '').slice(0, 80) } : {}) });   // M55.5: da quale voce della Libreria viene (dorso in uso evidenziato)
    const fronti = Array.isArray(m.design?.fronti) ? m.design.fronti.slice(0, 40).map((x) => dz(x, false)) : [];
    const mazzo = { ...(typeof m.note === 'string' && m.note ? { note: m.note.slice(0, 20000) } : {}), ordine: (m.ordine || []).map(String), gruppi: (m.gruppi || []).map((x) => ({ nome: String(x.nome || 'Gruppo').slice(0, 60), ids: (x.ids || []).map(String), chiuso: Boolean(x.chiuso) })), palette: m.palette || {},
      // M53.1: i campi personalizzati del mazzo (chiave, nome, tipo; un elenco ha i suoi valori)
      campi: (Array.isArray(m.campi) ? m.campi : []).filter((c) => /^[a-z][a-z0-9_]{0,31}$/.test(String(c?.k)) && TIPI_COLONNA.includes(c.tipo)).slice(0, 60)
        .map((c) => ({ k: c.k, nome: String(c.nome || c.k).slice(0, 40), tipo: c.tipo, ...(c.tipo === 'elenco' ? { valori: (Array.isArray(c.valori) ? c.valori : []).map((v) => String(v).slice(0, 40)).filter(Boolean).slice(0, 60), ...(c.multipla ? { multipla: true } : {}), ...(c.colori && typeof c.colori === 'object' ? { colori: Object.fromEntries(Object.entries(c.colori).slice(0, 60).filter(([, x]) => /^#[0-9a-f]{6}$/i.test(String(x))).map(([v, x]) => [String(v).slice(0, 40), x])) } : {}) } : {}),
          // M57.3: valore di default e obbligatoria, come «Add property» di ShuffleKit
          ...(c.predefinito !== undefined && c.predefinito !== '' ? { predefinito: typeof c.predefinito === 'object' ? c.predefinito : String(c.predefinito).slice(0, 200) } : {}), ...(c.obbligatoria ? { obbligatoria: true } : {}), ...(SLUG_COLL.test(String(c.collezione || '')) ? { collezione: c.collezione } : {}) })),   // M57.8e: la colonna di una collezione
      // M53.3: i colori per valore di un campo, per template: {campo, valori: {valore: {primario: '#rrggbb', …}}}
      ...(m.coloriPer && typeof m.coloriPer === 'object' ? { coloriPer: Object.fromEntries(Object.entries(m.coloriPer).slice(0, 60).filter(([, c]) => c && typeof c.campo === 'string').map(([t, c]) => [String(t).slice(0, 80), { campo: c.campo.slice(0, 32),
        valori: Object.fromEntries(Object.entries(c.valori && typeof c.valori === 'object' ? c.valori : {}).slice(0, 100).map(([v, p]) => [String(v).slice(0, 80), Object.fromEntries(Object.entries(p && typeof p === 'object' ? p : {}).filter(([k, x]) => (['primario', 'secondario', 'fondo', 'testo', 'accento', 'metallo'].includes(k) && /^#[0-9a-f]{6}$/i.test(String(x))) || (k === 'simbolo' && typeof x === 'string' && x.length <= 4)))])) }])) } : {}),
      // M58.8: le scelte ricordate dall'AI editor (fronte, icona, immagine scelti in una domanda)
      ...(Array.isArray(m.scelteAI) && m.scelteAI.length ? { scelteAI: m.scelteAI.filter((x) => x && ['fronte', 'icona', 'immagine', 'caricato'].includes(x.tipo) && x.chiave).slice(0, 100).map((x) => ({ chiave: String(x.chiave).slice(0, 60), tipo: x.tipo, nome: String(x.nome || '').slice(0, 60),
        valore: x.tipo === 'fronte' ? { template: String(x.valore?.template || '').slice(0, 80), ...(FORMATO_OK(x.valore?.formato) ? { formato: x.valore.formato } : {}), elementi: Array.isArray(x.valore?.elementi) ? x.valore.elementi.slice(0, 300) : [] } : String(x.valore || '').slice(0, 120) })) } : {}),
      // M57.7: le collezioni del progetto (la prima, «Tutte le carte», è implicita: le carte senza collezione)
      ...(Array.isArray(m.collezioni) && m.collezioni.length ? { collezioni: m.collezioni.filter((c) => SLUG_COLL.test(String(c?.id || ''))).slice(0, 30).map((c) => ({ id: c.id, nome: String(c.nome || 'Collezione').slice(0, 60), componente: ['carte', ...COMP_OGGETTO].includes(c.componente) ? c.componente : 'carte', formato: FORMATO_OK(c.formato) ? c.formato : 'poker' })) } : {}),
      ...(fronti.length ? { design: { fronti, dorsi: (Array.isArray(m.design.dorsi) ? m.design.dorsi : []).slice(0, 40).map((x) => dz(x, true)) } } : {}) };
    await fs.mkdir(dir, { recursive: true });
    await scrivi(path.join(dir, '_mazzo.json'), JSON.stringify(mazzo, null, 2) + '\n');
    const { file, d, lista } = await carteDelGioco(g);
    if (d && mazzo.ordine.length) {   // l'ordine del mazzo diventa l'ordine in carte.json; le carte non elencate restano in fondo
      const pos = new Map(mazzo.ordine.map((id, i) => [id, i]));
      const ord = [...lista].sort((a, b) => (pos.get(String(a.id)) ?? 1e6) - (pos.get(String(b.id)) ?? 1e6));
      lista.splice(0, lista.length, ...ord);
    }
    // M58.2: le opzioni (nomi, colori) seguono subito la colonna, anche senza salvare una carta
    if (d && (opzioniInCarte(d, mazzo.campi) || mazzo.ordine.length)) await scrivi(file, JSON.stringify(d, null, 2) + '\n');
    await dorsiInCarte(g);
    return { ok: true };
  },
  // M47.4: le immagini caricate dal designer, di tutto l'account (personale/libreria/caricati/), riusabili in ogni carta e gioco; il file è l'impronta
  'GET /api/caricati': async () => ({ voci: (await readJSON(path.join(LIBRERIA, 'caricati', 'caricati.json'), { voci: [] })).voci }),
  'POST /api/caricati': async (req, q) => {
    const buf = await body(req, 20 * 1048576);
    const est = buf[0] === 0x89 && buf[1] === 0x50 ? 'png' : buf[0] === 0xFF && buf[1] === 0xD8 ? 'jpg' : null;
    if (!est) throw fail(400, 'Serve un\'immagine PNG o JPG');
    const dir = path.join(LIBRERIA, 'caricati'), id = createHash('sha1').update(buf).digest('hex').slice(0, 16);
    await fs.mkdir(dir, { recursive: true });
    const ind = await readJSON(path.join(dir, 'caricati.json'), { voci: [] });
    let v = ind.voci.find((x) => x.id === id);
    if (!v) {
      await fs.writeFile(path.join(dir, `${id}.${est}`), buf);
      v = { id, nome: String(q.get('nome') || 'Immagine').trim().slice(0, 60) || 'Immagine', file: `${id}.${est}`, creato: new Date().toISOString() };
      ind.voci.unshift(v);   // le più recenti in alto
    } else if (!q.get('dorso') || v.dorso) return v;
    if (q.get('dorso')) v.dorso = true;   // M55.5: segnata come dorso, la Libreria la mostra fra i Dorsi
    await scrivi(path.join(dir, 'caricati.json'), JSON.stringify(ind, null, 1) + '\n');
    return v;
  },
  'POST /api/caricati/rinomina': async (req, q) => {
    const f = path.join(LIBRERIA, 'caricati', 'caricati.json'), ind = await readJSON(f, { voci: [] });
    const v = ind.voci.find((x) => x.id === q.get('id')), nome = String(q.get('nome') || '').trim().slice(0, 60);
    if (!v || !nome) throw fail(400, 'Immagine o nome mancante');
    v.nome = nome;
    await scrivi(f, JSON.stringify(ind, null, 1) + '\n');
    return v;
  },
  'POST /api/caricati/elimina': async (req, q) => {
    const f = path.join(LIBRERIA, 'caricati', 'caricati.json'), ind = await readJSON(f, { voci: [] });
    const v = ind.voci.find((x) => x.id === q.get('id'));
    if (!v) throw fail(404, 'Immagine non trovata');
    ind.voci = ind.voci.filter((x) => x !== v);
    await scrivi(f, JSON.stringify(ind, null, 1) + '\n');
    await fs.rm(path.join(LIBRERIA, 'caricati', v.file), { force: true });   // le carte che la usano ne hanno una copia nel gioco
    return { ok: true };
  },
  // M55.5: i dorsi salvati negli altri giochi (Libreria › Dorsi › Altri mazzi), in sola lettura: applicarne uno lo copia nel gioco
  'GET /api/carte-editor/dorsi-altri': async (req, q) => {
    const out = [];
    for (const e of await listDir(GIOCHI)) {
      if (!e.isDirectory() || e.name === q.get('g') || e.name.startsWith('_') || e.name.startsWith('.')) continue;
      const m = await readJSON(path.join(GIOCHI, e.name, 'asset', 'carte', '_mazzo.json'), {});
      for (const x of Array.isArray(m.design?.dorsi) ? m.design.dorsi : []) {
        const s0 = String(x?.src || ''), p = s0.startsWith('/raw?') ? new URLSearchParams(s0.slice(5)).get('p') || '' : s0;
        if (/^asset\/carte\/immagini\/[0-9a-f]{16}\.(png|jpg)$/.test(p) && existsSync(path.join(GIOCHI, e.name, p))) out.push({ gioco: e.name, nome: String(x.nome || 'Dorso'), p, formato: x.formato || '' });
      }
    }
    return { dorsi: out };
  },
  'GET /api/carte-editor/template': async () => {
    const dir = path.join(LIBRERIA, 'carta-template');
    return { template: (await Promise.all((await listDir(dir)).filter((e) => e.name.endsWith('.json')).map((e) => readJSON(path.join(dir, e.name), null)))).filter(Boolean) };
  },
  'POST /api/carte-editor/template': async (req) => {
    const t = JSON.parse((await body(req, 20 * 1048576)).toString() || '{}');
    const nome = String(t.nome || '').trim().slice(0, 60);
    if (!nome || !Array.isArray(t.elementi)) throw fail(400, 'Nome o elementi mancanti');
    const dir = path.join(LIBRERIA, 'carta-template');
    await fs.mkdir(dir, { recursive: true });
    const id = await freeName(dir, `${slugify(nome) || 'template'}.json`).catch(() => `${slugify(nome) || 'template'}-${Date.now()}.json`);
    const v = { id: path.basename(id, '.json'), nome, elementi: t.elementi, palette: t.palette || {}, creato: new Date().toISOString() };
    await scrivi(path.join(dir, `${v.id}.json`), JSON.stringify(v, null, 2) + '\n');
    return v;
  },
  'POST /api/mappe/progetto': async (req, q) => {
    const lib = await leggiLibreria();
    const b = bozzaVuota();
    const k = b.contenitori[0];
    let nome;
    const da = q.get('da');
    if (da) {
      const tb = ((await readJSON(path.join(DIGITAL, 'componenti', 'tabelloni', 'tabelloni.json'), {})).tabelloni || []).find((x) => x.id === da)
        || (await basiStile()).find((x) => x.id === da);   // D10: anche la base di uno stile, senza spazi
      if (!tb) throw fail(404, 'Tabellone non trovato nel catalogo');
      nome = `${tb.nome} · copia`;
      bozzaDaTabellone(b, tb, existsSync(path.join(DIGITAL, 'componenti', 'tabelloni', `${tb.id}-base.jpg`)) ? `/componenti/tabelloni/${tb.id}-base.jpg` : `/componenti/tabelloni/anteprime/${tb.id}.png`);
    } else {
      const avvio = q.get('avvio') || 'vuoto';
      if (avvio === 'territori') k.modo = 'territori';
      else if (avvio === 'griglia' || avvio === 'esagoni') { k.modo = 'griglia'; k.avvio = avvio === 'griglia' ? 'quadrati' : 'isola'; }
      else k.modo = 'libere';
      let n = 1;
      while (lib.voci.some((v) => v.tipo === 'mappa' && v.nome === `Mappa senza titolo ${n}`)) n++;
      nome = `Mappa senza titolo ${n}`;
    }
    let id = slugify(nome) || 'mappa';
    for (let n = 2; lib.voci.some((v) => v.id === id && v.tipo === 'mappa'); n++) id = `${slugify(nome) || 'mappa'}-${n}`;
    const ora = new Date().toISOString();
    const { modificata, applicata, ...contenuto } = b;
    const voce = { id, nome, tipo: 'mappa', file: `mappa/${id}/voce.json`, descrizione: '', tag: [], riassunto: riassuntoMappa(contenuto), anteprima: da ? b.contenitori[0].fondo : '', progetto: true, creato: ora, modificato: ora };
    await fs.mkdir(path.join(LIBRERIA, 'mappa', id), { recursive: true });
    await scrivi(path.join(LIBRERIA, voce.file), JSON.stringify({ ...voce, contenuto }, null, 1) + '\n');
    lib.voci.push(voce);
    await scriviIndice(lib);
    return voce;
  },
  'GET /api/caselle': async (req, q) => {
    if (q.get('p')) {
      // M19.2: il progetto di mappa (una voce di I miei asset), senza gioco dietro
      const v = (await leggiLibreria()).voci.find((x) => x.id === q.get('p') && x.tipo === 'mappa');
      if (!v) throw fail(404, 'Progetto non trovato');
      const bozza = (await readJSON(path.join(LIBRERIA, v.file), {})).contenuto || bozzaVuota();
      return { bozza, consiglio: {}, risorse_gioco: [], vestito: { tema: '', tabellone: '' }, progetto: { id: v.id, nome: v.nome } };
    }
    const g = q.get('g');
    const file = path.join(baseOf(g), 'caselle-bozza.json');
    const aspetto = await readJSON(path.join(baseOf(g), 'digital', 'aspetto.json'), {});
    let bozza = await readJSON(file, null);
    // senza bozza si parte da quello che presente già (caselle scritte dal co-designer o applicate prima)
    if (!bozza) bozza = Array.isArray(aspetto.caselle) ? { ...aspettoInBozza(aspetto), applicata: new Date(0).toISOString() } : bozzaVuota();
    // il modo consigliato dalle meccaniche (gioco.json e meccaniche.md)
    const gj = await readJSON(path.join(baseOf(g), 'gioco.json'), {});
    const consiglio = consiglioModo([...(gj.meccaniche || []), ...(gj.meccaniche_di_partenza || [])], await readText(path.join(baseOf(g), 'meccaniche.md')));
    return { bozza, consiglio, risorse_gioco: Object.keys(aspetto.risorse || {}), vestito: { tema: aspetto.tema || '', tabellone: aspetto.tabellone?.modello || '' } };
  },
  'PUT /api/caselle': async (req, q) => {
    const g = q.get('g');
    const b = JSON.parse((await body(req, 2 * 1024 * 1024)).toString() || '{}');
    if (!Array.isArray(b.caselle) || !Array.isArray(b.contenitori)) throw fail(400, 'Bozza non valida');
    if (q.get('p')) {
      const lib = await leggiLibreria();
      const v = lib.voci.find((x) => x.id === q.get('p') && x.tipo === 'mappa');
      if (!v) throw fail(404, 'Progetto non trovato');
      const { modificata, applicata, da_libreria, ...contenuto } = b;
      v.modificato = new Date().toISOString();
      v.riassunto = riassuntoMappa(contenuto);
      await scrivi(path.join(LIBRERIA, v.file), JSON.stringify({ ...v, contenuto }, null, 1) + '\n');
      await scriviIndice(lib);
      return { ok: true, modificato: v.modificato };
    }
    await scrivi(path.join(baseOf(g), 'caselle-bozza.json'), JSON.stringify(b, null, 1) + '\n');
    return { ok: true };
  },
  'POST /api/caselle/applica': async (req, q) => {
    const g = q.get('g');
    const file = path.join(baseOf(g), 'caselle-bozza.json');
    const b = await readJSON(file, null);
    if (!b) throw fail(404, 'Non c\'è ancora una bozza da applicare');
    const esito = controllaBozza(b);
    if (esito.errori.length) throw fail(400, `Da sistemare prima di applicare: ${esito.errori.map((e) => e.testo).join('; ')}`);
    const dir = path.join(baseOf(g), 'digital');
    await fs.mkdir(dir, { recursive: true });
    const ap = path.join(dir, 'aspetto.json');
    const aspetto = bozzaInAspetto(b, await readJSON(ap, { versione: 1 }));
    await scrivi(ap, JSON.stringify(aspetto, null, 2) + '\n');
    await regoleCaselle(dir);
    b.applicata = new Date().toISOString();
    b.modificata = b.applicata;
    await scrivi(file, JSON.stringify(b, null, 1) + '\n');
    verificaDigital(g).catch(() => null);   // la verifica (e l'anteprima) girano dietro: il prototipo è già pronto
    // regole scritte a mano che non partono dalle caselle: le caselle si vedono ma non si giocano da sole
    const proprie = !(await fs.readFile(path.join(dir, 'regole.gd'), 'utf8').catch(() => '')).includes('nucleo/caselle.gd');
    return { ok: true, applicata: b.applicata, conti: esito.conti, regole_proprie: proprie };
  },
  // M30.1-2: un'immagine del designer per il tavolo (al posto dell'ambiente del tema) o per il dorso delle carte.
  // Va in digital/immagini/ con un nome nuovo a ogni caricamento (le anteprime non restano quelle vecchie) e in aspetto.json.
  'POST /api/digital/immagine': async (req, q) => {
    const g = q.get('g'), uso = q.get('uso');
    if (!['tavolo', 'dorso'].includes(uso)) throw fail(400, 'Uso non valido');
    const est = /^jpe?g$/i.test(q.get('est') || '') ? 'jpg' : 'png';
    const dati = await body(req, 30 * 1024 * 1024);   // prima si riceve: un caricamento interrotto lascia l'immagine di prima
    const dir = path.join(baseOf(g), 'digital', 'immagini');
    await fs.mkdir(dir, { recursive: true });
    for (const e of await listDir(dir)) if (e.isFile() && e.name.startsWith(`${uso}-`)) await fs.rm(path.join(dir, e.name), { force: true });
    const nome = `${uso}-${Date.now()}.${est}`;
    await fs.writeFile(path.join(dir, nome), dati);
    const file = path.join(baseOf(g), 'digital', 'aspetto.json');
    const a = await readJSON(file, {});
    const scelta = uso === 'tavolo' ? { tavolo: { immagine: `immagini/${nome}` } } : { carte: { dorso: { ...(typeof a.carte?.dorso === 'object' ? a.carte.dorso : {}), immagine: `immagini/${nome}` } } };
    await scrivi(file, JSON.stringify(fondiScelte(a, scelta), null, 2) + '\n');
    await ricordaScelte(g, [uso === 'tavolo' ? ['tavolo', 'immagine'] : ['carte', 'dorso', 'immagine']]);
    return { ok: true, file: `immagini/${nome}` };
  },
  // M33.2: la disposizione del tavolo fatta dal designer trascinando: x e y delle zone in aspetto.json; la prima volta la
  // posizione di prima resta in x_auto e y_auto (Torna alla disposizione automatica, DELETE, la rimette)
  'POST /api/digital/disposizione': async (req, q) => {
    const g = q.get('g');
    const { zone, gruppi } = JSON.parse((await body(req, 256 * 1024)).toString() || '{}');
    const file = path.join(baseOf(g), 'digital', 'aspetto.json');
    const a = await readJSON(file, null);
    if (!a || !Array.isArray(a.zone)) throw fail(404, 'Il gioco non ha ancora una disposizione');
    // M36.7: i gruppi fatti a mano (zone con "origine" e "solo") si sostituiscono interi
    if (Array.isArray(gruppi)) {
      const ok = gruppi.filter((g) => g && typeof g.id === 'string' && typeof g.origine === 'string' && Array.isArray(g.solo) && a.zone.some((z) => z.id === g.origine));
      a.zone = a.zone.filter((z) => !z.origine).concat(ok);
    }
    // M35: posizione e misura (x, y, larghezza, altezza, scala); la prima volta i valori di prima vanno in "auto"
    const LIMITI = { x: [0.02, 0.98], y: [0.02, 0.98], larghezza: [0.05, 1], altezza: [0.05, 1], scala: [0.3, 3] };
    for (const z of a.zone) {
      const n = zone?.[z.id];
      if (!n) continue;
      // M37: gruppo, blocco e rotazione della vista (null toglie)
      if ('gruppo_vista' in n) { if (typeof n.gruppo_vista === 'string' && n.gruppo_vista) z.gruppo_vista = n.gruppo_vista.slice(0, 40); else delete z.gruppo_vista; }
      if ('bloccata' in n) { if (n.bloccata === true) z.bloccata = true; else delete z.bloccata; }
      if ('rotazione' in n) { const r = Number(n.rotazione); if (Number.isFinite(r) && r % 360) z.rotazione = ((r % 360) + 360) % 360; else delete z.rotazione; }
      for (const k of Object.keys(LIMITI)) {
        if (!Number.isFinite(n[k]) || n[k] === z[k]) continue;
        if (!z.auto) z.auto = {};
        if (!(k in z.auto)) z.auto[k] = z[k] ?? null;
        z[k] = Math.min(LIMITI[k][1], Math.max(LIMITI[k][0], n[k]));
      }
    }
    await scrivi(file, JSON.stringify(a, null, 2) + '\n');
    return { ok: true };
  },
  // M38: i dati di una carta modificati dal gioco (dettaglio della carta, designer): nome, testo, numeri, costi.
  // Tutte le voci con quell'id in giochi/<g>/digital/carte.json (e nella copia del progetto Godot). Il codice dell'effetto resta alla chat.
  'POST /api/digital/carta': async (req, q) => {
    const g = q.get('g');
    const { id, campi } = JSON.parse((await body(req, 64 * 1024)).toString() || '{}');
    if (typeof id !== 'string' || !id || !campi || typeof campi !== 'object') throw fail(400, 'Carta o campi mancanti');
    const file = path.join(baseOf(g), 'digital', 'carte.json');
    const d = await readJSON(file, null);
    if (!d) throw fail(404, 'I dati delle carte di questo gioco stanno nel codice (regole.gd): chiedi alla chat di spostarli in carte.json');
    const intero = (v) => { const n = Number(v); if (!Number.isInteger(n) || n < 0 || n > 9999) throw fail(400, 'Valore non valido: ' + v); return n; };
    const valori = (o) => Object.fromEntries(Object.entries(o || {}).map(([k, v]) => [String(k).slice(0, 40), intero(v)]));
    const applica = (x) => {
      for (const [k, v] of Object.entries(campi)) {
        if (!(k in x) || k === 'id') continue;
        if (k === 'nome' || k === 'titolo') { const t = String(v ?? '').trim(); if (!t) throw fail(400, 'Il nome non può essere vuoto'); x[k] = t.slice(0, 80); }
        else if (k === 'testo') x.testo = String(v ?? '').slice(0, 600);
        else if (k === 'costi' && Array.isArray(v)) x.costi = v.map(valori);
        else if (k === 'costo' && v && typeof v === 'object') x.costo = valori(v);
        else if (typeof x[k] === 'number') x[k] = intero(v);
      }
    };
    let trovate = 0;
    const giro = (x) => { if (Array.isArray(x)) x.forEach(giro); else if (x && typeof x === 'object') { if (x.id === id || (x.id === undefined && (x.nome === id || x.titolo === id))) { applica(x); trovate++; } else Object.values(x).forEach(giro); } };
    giro(d);
    if (!trovate) throw fail(404, 'Questa carta non è in carte.json');
    const testo = JSON.stringify(d, null, 2) + '\n';
    await scrivi(file, testo);
    const copia = path.join(DIGITAL, 'giochi', g);
    if (existsSync(copia)) await scrivi(path.join(copia, 'carte.json'), testo);   // la prossima partita la usa già
    return { ok: true, trovate };
  },
  'DELETE /api/digital/disposizione': async (req, q) => {
    const file = path.join(baseOf(q.get('g')), 'digital', 'aspetto.json');
    const a = await readJSON(file, null);
    if (!a || !Array.isArray(a.zone)) return { ok: true };
    a.zone = a.zone.filter((z) => !z.origine);   // M36.7: via i gruppi fatti a mano
    for (const z of a.zone) {
      if (z.x_auto !== undefined) { z.x = z.x_auto; z.y = z.y_auto; delete z.x_auto; delete z.y_auto; }   // prima di M35
      if (z.auto) { for (const [k, v] of Object.entries(z.auto)) { if (v === null) delete z[k]; else z[k] = v; } delete z.auto; }
      delete z.gruppo_vista; delete z.bloccata; delete z.rotazione;   // M37
    }
    await scrivi(file, JSON.stringify(a, null, 2) + '\n');
    return { ok: true };
  },
  'GET /api/digital/risorse-libreria': async (req, q) => ({ risorse: await proposteRisorse(q.get('g')) }),
  // M46: l'immagine scelta in chat si copia nel gioco (digital/immagini/risorse/) e va in aspetto.json risorse[k].immagine
  'POST /api/digital/risorsa-immagine': async (req, q) => {
    const g = q.get('g'), k = q.get('k'), lib = q.get('lib');
    if (!['risorse', 'costi'].includes(lib)) throw fail(400, 'Libreria non valida');
    const v = ((await readJSON(path.join(DIGITAL, 'componenti', lib, `${lib}.json`), {}))[lib] || []).find((x) => x.id === q.get('id') && (x.stile || '') === (q.get('stile') || ''));
    if (!v || !SLUG.test(v.id) || (v.stile && !SLUG.test(v.stile))) throw fail(404, 'Immagine non trovata nella libreria');
    const file = path.join(baseOf(g), 'digital', 'aspetto.json');
    const a = await readJSON(file, {});
    if (!a.risorse?.[k]) throw fail(404, 'Risorsa non trovata nel gioco');
    const rel = `immagini/risorse/${lib}-${v.id}${v.stile ? `--${v.stile}` : ''}.png`;
    await fs.mkdir(path.join(baseOf(g), 'digital', 'immagini', 'risorse'), { recursive: true });
    await fs.copyFile(path.join(DIGITAL, 'componenti', lib, path.basename(v.file)), path.join(baseOf(g), 'digital', rel));
    a.risorse[k] = { ...a.risorse[k], immagine: rel };
    await scrivi(file, JSON.stringify(a, null, 2) + '\n');
    await ricordaScelte(g, [['risorse', k, 'immagine']]);
    return { ok: true, immagine: rel };
  },
  'POST /api/digital/scelte': async (req, q) => {
    const g = q.get('g');
    const scelte = JSON.parse((await body(req)).toString() || '{}');
    if (scelte.audio !== undefined && typeof scelte.audio !== 'boolean') throw fail(400, 'I suoni si accendono o si spengono');
    const vesti = await catalogoVesti();   // M76.4: "" = nessuna, e resta una scelta del designer
    for (const k of ['interfaccia', 'materiale']) if (scelte[k] !== undefined && scelte[k] !== '' && !vesti[k].some((x) => x.id === scelte[k])) throw fail(400, 'Non è nel catalogo');
    const dir = path.join(baseOf(g), 'digital');
    await fs.mkdir(dir, { recursive: true });
    const file = path.join(dir, 'aspetto.json');
    const aspetto = fondiScelte(await readJSON(file, {}), scelte);
    await scrivi(file, JSON.stringify(aspetto, null, 2) + '\n');
    await ricordaScelte(g, Object.entries(scelte).filter(([k]) => SCELTE.includes(k)).flatMap(([k, v]) => foglie(v, [k])));
    return { ok: true, aspetto };
  },
  // "Usa questo mazzo nel mio gioco" (Ispeziona, richiesta 13): scrive carte.mazzo in giochi/<g>/digital/aspetto.json e
  // lascia com'erano gli altri campi di carte (quelli scritti a mano vincono sul mazzo).
  'POST /api/digital/mazzo': async (req, q) => {
    const g = q.get('g');
    const id = q.get('mazzo') || '';
    const cat = await readJSON(path.join(DIGITAL, 'componenti', 'mazzi', 'mazzi.json'), { mazzi: [] });
    const m = (cat.mazzi || []).find((x) => x.id === id);
    if (!m) throw fail(404, 'Mazzo non trovato');
    const dir = path.join(baseOf(g), 'digital');
    await fs.mkdir(dir, { recursive: true });
    const file = path.join(dir, 'aspetto.json');
    const aspetto = await readJSON(file, {});
    aspetto.carte = { ...(aspetto.carte || {}), mazzo: id };
    await scrivi(file, JSON.stringify(aspetto, null, 2) + '\n');
    await ricordaScelte(g, [['carte', 'mazzo']]);
    await fs.appendFile(path.join(baseOf(g), 'memoria.md'), `\n- ${oggi()} · Digital version: mazzo «${m.nome}» dal catalogo (carte.mazzo = ${id}).\n`).catch(() => null);
    return { ok: true, mazzo: id };
  },
  // Elimina la versione digital di un progetto (la cartella digital/ va nel cestino); con chat=1 anche la chat Digital.
  'DELETE /api/digital': async (req, q) => {
    const g = q.get('g');
    baseOf(g);
    if (occupati.has(chiaveChat(g, 'digital'))) throw fail(409, 'Aspetta che il co-designer finisca');
    const dest = await cestinaDigital(g);
    if (q.get('chat') === '1') await fs.rm(chatDir(g, 'digital'), { recursive: true, force: true });
    return { ok: true, cestino: dest };
  },
  // l'ok del designer sul codice con chiamate pericolose: vale solo per i file che ha visto (impronta)
  'POST /api/digital/consenti': async (req, q) => {
    const { impronta: vista } = JSON.parse((await body(req, 4 * 1024)).toString() || '{}');
    const { g, impronta } = await esaminaCodice(q.get('g'));
    if (vista !== impronta) throw fail(409, 'Il codice è cambiato: riprova');
    await fs.mkdir(path.dirname(CONSENSI), { recursive: true });
    await scrivi(CONSENSI, JSON.stringify({ ...(await readJSON(CONSENSI, {})), [g]: impronta }, null, 2) + '\n');
    return { ok: true };
  },
  'POST /api/digital/verifica': async (req, q) => verificaDigital(q.get('g')),
  'POST /api/digital/apri': async (req, q) => {
    const g = q.get('g');
    if (!(await modelli()).some((m) => m.id === g)) await copiaDigital(g);   // i modelli sono già nel progetto Godot
    await breveVisto(g).catch(() => {});
    const exe = await godotBin();
    if (!exe) throw fail(404, 'Godot non trovato');
    // M20.1: le scelte del menu dell'anteprima (JSON codificato come URL) passano a Godot
    const scelte = String(q.get('scelte') || '');
    try { if (scelte && (scelte.length > 2000 || typeof JSON.parse(scelte) !== 'object')) throw 0; } catch { throw fail(400, 'Scelte non valide'); }
    spawn(exe, ['--path', DIGITAL, '--', '--gioco', g, '--designer', '--partite', cartellaPartite(g), ...(q.get('modo') && q.get('modo') !== 'menu' ? ['--modo', q.get('modo')] : []), ...(scelte ? ['--scelte', encodeURIComponent(scelte)] : []), ...(q.get('registra') === '1' ? ['--registra'] : []), ...(['chiaro', 'scuro'].includes(q.get('interfaccia')) ? ['--interfaccia', q.get('interfaccia')] : [])], { detached: true, stdio: 'ignore', windowsHide: false }).unref();
    return { ok: true };
  },
  // M66.1: le partite finite del designer (archiviate dalla Digital) e la cronaca di una, rigiocata da Godot
  'GET /api/partite': async (req, q) => elencoPartite(q.get('g')),
  // M73.2: stampa 3D. Ricette OpenSCAD, controllo di stampabilità, modelli caricati per le miniature (con attribuzione)
  'GET /api/stampa3d/ricette': async () => ({ pronto: Boolean(S3D.openscad()), ricette: await S3D.ricette(), config: await S3D.config(), prezzi: await S3D.prezzi(),
    modelli: (await fs.readdir(S3D.MODELLI).catch(() => [])).filter((x) => /\.(stl|obj|3mf)$/i.test(x)) }),
  'POST /api/stampa3d/controlla': async (req, q) => {
    const valori = JSON.parse((await body(req, 64 * 1024)).toString() || '{}');
    const { file, dir, ricetta } = await S3D.rendi(q.get('ricetta'), valori);
    try {
      const tri = S3D.triangoli(await fs.readFile(file, 'utf8'));
      const c = S3D.controlla(tri, ricetta, valori, await S3D.config(), q.get('tecnologia') === 'resina' ? 'resina' : 'fdm');
      // l'anteprima riceve i triangoli arrotondati; oltre 20 000 ne prende uno ogni n (solo per vedere, il controllo li usa tutti)
      const passo = Math.ceil(tri.length / 20000);
      return { ...c, anteprima: tri.filter((_, i) => i % passo === 0).flat(2).map((x) => Math.round(x * 100) / 100), passo };
    } finally { await fs.rm(dir, { recursive: true, force: true }); }
  },
  'POST /api/stampa3d/modello': async (req, q) => {
    let nome = String(q.get('nome') || '').replace(/[^\w.-]+/g, '-').slice(0, 80);
    if (!/^[\w.-]+\.(stl|obj|3mf|glb)$/i.test(nome)) throw fail(400, 'Carica un file STL, OBJ, 3MF o GLB');
    await fs.mkdir(S3D.MODELLI, { recursive: true });
    let dati = await body(req, 60 * 1024 * 1024);
    // M73: il GLB di Meshy o TRELLIS diventa STL qui, il designer non converte a mano
    if (/\.glb$/i.test(nome)) { dati = S3D.stlAscii(S3D.triangoliGLB(dati)); nome = nome.replace(/\.glb$/i, '.stl'); }
    await fs.writeFile(path.join(S3D.MODELLI, nome), dati);
    // CC BY chiede di citare autore e fonte: l'attribuzione resta accanto al modello e torna con l'export
    const attribuzione = { autore: String(q.get('autore') || '').slice(0, 120), fonte: String(q.get('fonte') || '').slice(0, 300), licenza: String(q.get('licenza') || '').slice(0, 60) };
    await scrivi(path.join(S3D.MODELLI, `${nome}.json`), JSON.stringify(attribuzione));
    return { nome, attribuzione };
  },
  'GET /api/tavolo-vero': async (req, q) => tavoloVero(q.get('g')),
  'POST /api/tavolo-vero/chiudi': async (req, q) => {
    const g = q.get('g'), chiave = q.get('chiave'), valore = Number(q.get('valore'));
    const cfg = await readJSON(path.join(DIGITAL, 'tavolo-vero.json'), {});
    if (!cfg.misure?.[chiave] || !Number.isFinite(valore)) throw fail(400, 'Misura non valida');
    const c = await readJSON(fileChiusi(g), {});
    c[chiave] = valore;
    await scrivi(fileChiusi(g), JSON.stringify(c, null, 2) + '\n');
    return { chiusi: c };
  },
  'GET /api/partite/cronaca': async (req, q) => cronacaPartita(q.get('g'), q.get('f')),
  // M68.3: il rapporto di una partita (errori, meglio, strategie), rifare l'analisi, eliminare la partita
  'GET /api/partite/rapporto': async (req, q) => {
    const f = nomeFilePartita(q.get('f'));
    const stato = await statoAnalisi(q.get('g'), f);
    return { stato, rapporto: stato === 'pronto' || stato === 'errore' ? await readJSON(fileRapporto(q.get('g'), f), null) : null };
  },
  'POST /api/partite/analizza': async (req, q) => {
    const f = nomeFilePartita(q.get('f'));
    if (!existsSync(path.join(cartellaPartite(q.get('g')), f))) throw fail(404, 'Partita non trovata');
    await controllaCodice(q.get('g'));   // l'analisi gira in coda: la conferma si chiede qui
    await fs.rm(fileRapporto(q.get('g'), f), { force: true });
    accoda(q.get('g'), f);
    return { stato: 'in_corso' };
  },
  'POST /api/partite/elimina': async (req, q) => {
    const f = nomeFilePartita(q.get('f'));
    await fs.rm(path.join(cartellaPartite(q.get('g')), f), { force: true });
    await fs.rm(fileRapporto(q.get('g'), f), { force: true });
    return { ok: true };
  },
  // M68.5: Allena le AI (taratura M66.4 in background, a bassa priorità) e lo stato: avanzamento, ultimo risultato X/10
  'GET /api/ia': async (req, q) => statoIA(q.get('g')),
  // M68.2: i progetti di AI Playtest (uno per gioco) e gli allenamenti in corso (il pallino nella barra)
  'GET /api/ai-playtest': async () => {
    const dirs = (await listDir(GIOCHI)).filter((e) => e.isDirectory() && SLUG.test(e.name) && !e.name.startsWith('_'));
    return Promise.all(dirs.map(async (d) => {
      const g = d.name, dig = await statoDigital(g);
      const conta = dig.pronto ? await conteIA(g) : {};
      return { slug: g, nome: (await readJSON(path.join(GIOCHI, g, 'gioco.json'), {})).nome || g, pronto: dig.pronto, anteprima: dig.anteprima, anteprima_v: dig.anteprima_v, ...conta };
    }));
  },
  // Online: la porta riavvia lo studio con la versione nuova solo se nessuno di questi lavori è a metà
  'GET /api/lavori': async () => ({ occupato: [...allenamenti.values()].some((a) => a.figlio) || [occupati, inPreparazione, controlloInCorso, _esportazioni, correzioniTema, completeInCorso, importInCorso,
    regolamentiInCorso, rotazioni, processi, aiEditorInCorso, risposteInCorso, digitaliInCorso, regoleInCorso].some((x) => x.size > 0) }),
  'GET /api/ia/attivi': async () => [...allenamenti].filter(([, a]) => a.figlio).map(([g]) => g),
  'POST /api/ia/allena': async (req, q) => avviaAllena(q.get('g')),
  'POST /api/ia/allena/ferma': async (req, q) => { const a = allenamenti.get(q.get('g')); if (a?.figlio) { a.fermato = true; a.figlio.kill(); } return statoIA(q.get('g')); },
  // richiesta 24: il regolamento breve con lo stato di allineamento; "visto" quando il designer apre il prototipo
  'GET /api/regole-brevi': async (req, q) => breveConStato(q.get('g')),
  // M24 (proposta 3): la Versione di Mintboard completa si scrive quando il designer apre il Regolamento (o la chiede in chat)
  'POST /api/regolamento/scrivi': async (req, q) => {
    const g = q.get('g');
    const dir = baseOf(g);
    if (!existsSync(path.join(dir, 'import', 'testo.txt'))) throw fail(409, 'Nessun regolamento importato da cui partire');
    if (regolamentiInCorso.has(g)) return { in_corso: true };
    regolamentiInCorso.add(g);
    chatInterna(g, `Scrivi regolamento.md, la Versione di Mintboard del regolamento, in italiano, per un giocatore: parti da import/testo.txt e import/estrazione.json (segui ../../conoscenza/leggere-un-regolamento.md, la parte sulla Versione di Mintboard). Scrivi solo quel file. In chat una riga.`, 'digital', () => {}, 'regolamento')
      .catch((e) => console.error('regolamento', e)).finally(() => regolamentiInCorso.delete(g));
    return { in_corso: true };
  },
  'GET /api/regolamento/scrivi': async (req, q) => ({ in_corso: regolamentiInCorso.has(q.get('g')) }),
  // M18: l'import di un regolamento (file già in fonti/)
  'POST /api/importa': async (req, q) => avviaImport(q.get('g'), q.get('file') || ''),
  // "Prova il gioco" senza Digital version: si costruisce dai file del gioco (regolamento, carte, immagini), con i passi dell'import
  // il gioco digitale si aggiorna in background (alle modifiche e a digital/richiesta.md, se c'è)
  'POST /api/digital/applica': async (req, q) => applicaDigitale(q.get('g'), q.get('web') !== '0'),   // M59.9: web=0, Apri sul web usa il pacchetto
  'POST /api/digital/costruisci': async (req, q) => {
    const g = q.get('g');
    if ((await readText(path.join(baseOf(g), 'regolamento.md'))).trim().length < 300) throw fail(400, 'Il gioco non ha ancora un regolamento: scrivetelo prima in chat con il co-designer');
    if (!(await aspettoConfermato(g))) throw fail(409, 'aspetto da scegliere');
    return avviaImport(g, 'regolamento.md', true);
  },
  'GET /api/importa': async (req, q) => ({ stato: await statoImport(q.get('g')), in_corso: importInCorso.has(q.get('g')), completa_in_corso: completeInCorso.has(q.get('g')) }),
  // un Google Doc pubblico: si esporta in PDF dentro fonti/ (poi è un PDF come gli altri)
  'POST /api/importa/gdoc': async (req, q) => {
    const g = q.get('g'), url = String(q.get('url') || '');
    const id = url.match(/docs\.google\.com\/document\/d\/([\w-]{20,})/)?.[1];
    if (!id) throw fail(400, 'Non è un link a un Google Doc');
    const r = await fetch(`https://docs.google.com/document/d/${id}/export?format=pdf`, { redirect: 'follow' }).catch(() => null);
    const tipo = r?.headers.get('content-type') || '';
    if (!r || !r.ok || !tipo.includes('pdf')) throw fail(403, 'Non riesco ad aprirlo: rendilo leggibile con il link, oppure scaricalo come PDF');
    const dir = path.join(baseOf(g), 'fonti');
    await fs.mkdir(dir, { recursive: true });
    const titolo = nomeScaricato(r.headers.get('content-disposition')) || 'google-doc.pdf';
    const name = await freeName(dir, path.basename(titolo).replace(/[^\w.\- ]+/g, '_').replace(/(\.pdf)?$/i, '.pdf'));
    await fs.writeFile(path.join(dir, name), Buffer.from(await r.arrayBuffer()));
    const gj = await readJSON(path.join(baseOf(g), 'gioco.json'), {});
    await scrivi(path.join(baseOf(g), 'gioco.json'), JSON.stringify({ ...gj, regolamento_originale: { ...(gj.regolamento_originale || {}), url } }, null, 2) + '\n');
    return { file: `fonti/${name}` };
  },
  // una risposta a una domanda dell'import: "Decidi tu" tiene la predefinita (già usata), le altre vanno alla chat Digital
  'POST /api/importa/risposta': (req, q) => inFilaRisposte(async () => {
    const g = q.get('g'), id = q.get('id'), decidi = q.get('decidi') === '1';
    const p = path.join(baseOf(g), 'import', 'estrazione.json');
    const ex = await readJSON(p, null);
    const d = ex?.domande?.find((x) => x.id === id);
    if (!d) throw fail(404, 'Domanda non trovata');
    if (d.strategia) {   // M44.5: la risposta diventa la prima fonte di strategia e le AI la imparano subito
      const testo = decidi ? '' : String(q.get('risposta') || '').trim();
      if (!decidi && !testo) throw fail(400, 'Scrivi una risposta');
      Object.assign(d, { risposta: testo || '(saltata)', decisa_da: 'designer' });
      await scrivi(p, JSON.stringify(ex, null, 2) + '\n');
      const st = await statoImport(g);
      if (st) { st.estrazione = ex; await scrivi(path.join(baseOf(g), 'import', 'stato.json'), JSON.stringify(st, null, 2) + '\n'); }
      if (!testo) return { ok: true, aggiorno: false };
      await aggiungiFonte(g, 'Strategie per vincere', 'testo', testo);
      applicaDigitale(g).catch((e) => console.error('strategia import', e));
      return { ok: true, aggiorno: true, strategia: true };
    }
    const risposta = decidi ? (d.opzioni || [])[d.predefinita ?? 0] : String(q.get('risposta') || '').trim();
    if (!risposta) throw fail(400, 'Scrivi una risposta');
    Object.assign(d, { risposta, decisa_da: decidi ? 'co-designer' : 'designer' });
    await scrivi(p, JSON.stringify(ex, null, 2) + '\n');
    const st = await statoImport(g);
    if (st) { st.estrazione = ex; await scrivi(path.join(baseOf(g), 'import', 'stato.json'), JSON.stringify(st, null, 2) + '\n'); }
    const predefinita = (d.opzioni || [])[d.predefinita ?? 0];
    if (!decidi && risposta !== predefinita) {
      const f = fileRisposte(g);
      await scrivi(f, JSON.stringify([...(await readJSON(f, [])).filter((x) => x.id !== id), { id, domanda: d.domanda, risposta }], null, 2) + '\n');
      applicaRisposte(g).catch((e) => console.error('risposta import', e));
      return { ok: true, aggiorno: true };
    }
    return { ok: true, aggiorno: false };
  }),
  'DELETE /api/importa': async (req, q) => {
    const ctl = importInCorso.get(q.get('g'));
    if (!ctl) return { ok: true };
    ctl.fermato = true;
    processi.get(chiaveChat(q.get('g'), 'digital'))?.kill();   // si ferma al passo in corso; quello che è fatto resta
    return { ok: true };
  },
  // il regolamento originale: un Word si mostra come documento in sola lettura (ritocco della 24)
  'GET /api/originale': async (req, q) => {
    const gj = await readJSON(path.join(baseOf(q.get('g')), 'gioco.json'), {});
    const o = gj.regolamento_originale;
    if (!o?.file) return { originale: null };
    if (o.tipo === 'docx') {
      const z = leggiZip(await fs.readFile(inside(baseOf(q.get('g')), o.file)));
      return { originale: o, ...htmlDocx(z['word/document.xml']?.toString('utf8') || '') };
    }
    if (o.tipo !== 'pdf') {
      // odt, doc, md, txt: il testo a paragrafi, sempre come vista semplificata
      const { testo } = await estraiTesto(inside(baseOf(q.get('g')), o.file)).catch(() => ({ testo: '' }));
      const e = (x) => x.replace(/&/g, '&amp;').replace(/</g, '&lt;');
      return { originale: o, html: testo.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean).map((p) => `<p>${e(p)}</p>`).join('\n'), semplificata: true };
    }
    return { originale: o };
  },
  // "È il regolamento" su un file di Fonti: diventa l'Originale (ritocco della 24)
  'POST /api/originale': async (req, q) => {
    const g = q.get('g'), file = String(q.get('file') || '');
    if (!/^fonti\/[^/\\]+$/.test(file)) throw fail(400, 'Il file deve stare in fonti/');
    const abs = inside(baseOf(g), file);
    if (!existsSync(abs)) throw fail(404, 'File non trovato');
    const { pagine } = await estraiTesto(abs).catch(() => ({ pagine: null }));
    const p = path.join(baseOf(g), 'gioco.json');
    const gj = await readJSON(p, {});
    gj.regolamento_originale = { file, tipo: path.extname(file).slice(1).toLowerCase(), pagine: pagine || null, caricato: new Date().toISOString() };
    await scrivi(p, JSON.stringify(gj, null, 2) + '\n');
    return { originale: gj.regolamento_originale };
  },
  // "Apri il link" e l'anteprima nella scheda: prima si controlla che la build web non sia più vecchia del gioco o del motore
  // M59.9: «Apri sul web» e «Schermo intero» col motore web unico (si riesporta solo se cambia il codice del motore, ~3 min)
  // e il gioco come pacchetto (pochi secondi): una modifica al gioco non rifà più l'esportazione intera
  'POST /api/digital/web': async (req, q) => {
    const g = q.get('g');
    baseOf(g);
    await motoreWeb();
    await pacchettoDigital(g);
    return { link: `/motore/?pacchetto=${encodeURIComponent(`/pacchetto/${g}.json`)}` };
  },
  // M59.1: il link col motore web unico e il gioco come dati (pochi MB) al posto della build intera del gioco

  // M60.1: la vetrina del gioco, come la vedranno gli editori nel catalogo. Dati dalla scheda (gioco.json); le scelte del
  // catalogo (visibilità, genere, stato) stanno nella stessa scheda, sotto "vetrina".
  'GET /api/vetrina': async (req, q) => vetrina(q.get('g')),
  // M60.2: privato (solo link) o nel catalogo. Nel catalogo solo dopo un controllo riuscito (M60.6)
  'POST /api/vetrina': async (req, q) => {
    const g = q.get('g'), file = path.join(baseOf(g), 'gioco.json');
    const d = JSON.parse((await body(req, 4 * 1024)).toString() || '{}');
    const scheda = await readJSON(file, null);
    if (!scheda) throw fail(404, 'Scheda del gioco non trovata');
    const v = { ...VETRINA_VUOTA, ...(scheda.vetrina || {}) };
    if (d.visibilita !== undefined) {
      if (!['privato', 'catalogo'].includes(d.visibilita)) throw fail(400, 'Visibilità non valida');
      if (d.visibilita === 'catalogo' && !(await readJSON(path.join(baseOf(g), 'digital', 'controllo.json'), {})).ok) throw fail(409, 'Prima del catalogo serve un controllo riuscito');
      v.visibilita = d.visibilita;
    }
    if (d.genere !== undefined) {
      if (d.genere !== '' && !GENERI.some(([k]) => k === d.genere)) throw fail(400, 'Genere non valido');
      v.genere = d.genere;
    }
    if (d.stato !== undefined) {
      if (!['proto', 'cerca'].includes(d.stato)) throw fail(400, 'Stato non valido');
      v.stato = d.stato;
    }
    await scrivi(file, JSON.stringify({ ...scheda, vetrina: v }, null, 2) + '\n');
    return vetrina(g);
  },
  // M60.6: il controllo prima del catalogo; l'AI gioca fino alla fine (~1-3 minuti)
  'POST /api/vetrina/controllo': async (req, q) => controlloCatalogo(q.get('g')),



  'GET /api/versioni': async (req, q) => {
    baseOf(q.get('g'));
    const out = await git(['log', '-n', '50', '--date=short', '--pretty=%h\t%ad\t%s', '--', `giochi/${q.get('g')}`]);
    return out.trim() ? out.trim().split('\n').map((l) => { const [hash, data, msg] = l.split('\t'); return { hash, data, msg }; }) : [];
  },
};

/** Un gioco nuovo da un template (una meccanica): la meccanica nella scheda, il flusso tipico se c'è, la guida in meccaniche.md.
 *  Giocatori, durata e peso restano quelli del modello di gioco: li decide il designer. */
async function applicaTemplate(dir, scheda, id) {
  if (!SLUG.test(id)) throw fail(400, 'Template non valido');
  const tdir = path.join(TEMPLATE_DIR, id);
  const t = await readJSON(path.join(tdir, 'template.json'), null);
  if (!t) throw fail(404, `Il template "${id}" non esiste`);
  Object.assign(scheda, { template: id, meccaniche: [t.nome_bgg] });
  if (existsSync(path.join(tdir, 'flusso.json'))) await fs.copyFile(path.join(tdir, 'flusso.json'), path.join(dir, 'flusso.json'));
  const mec = path.join(dir, 'meccaniche.md');
  const testo = await readText(mec);
  const riga = `Meccanica di partenza: **${t.nome}** (${t.nome_bgg} su BoardGameGeek), famiglia ${t.famiglia}. Scheda: \`../../meccaniche/${id}/guida.md\`. Giochi che la usano: ${t.giochi.join(', ')}.`;
  await fs.writeFile(mec, testo.includes('## Tipo, pubblico e ispirazioni') ? testo.replace(/## Tipo, pubblico e ispirazioni\n(<!--[^\n]*-->\n)?/, (m) => `${m}\n${riga}\n`) : `${testo}\n\n${riga}\n`);
}

/* ---------- chat: Claude Code non interattivo nella cartella del gioco ---------- */
// Online la CLI è sostituita da un processo finto con lo stesso output, che chiama la porta (sessioni in dashboard/personale)
// opz.funzione (M78.1): da quale funzione parte la chiamata; va alla porta in x-mintboard-funzione, sul PC resta in uso.jsonl
// sul PC: mai hook dai file .claude di un gioco (un gioco importato o scritto da un altro non deve far girare comandi)
const SESSIONI_AI = path.join(ROOT, 'dashboard', 'personale', 'sessioni-ai');
/** Online le sessioni AI sono file nostri: si buttano quando nessuno le riprenderà più (sul PC le tiene Claude Code). */
const buttaSessione = async (id) => { if (ONLINE && UUID.test(id || '')) await fs.rm(path.join(SESSIONI_AI, `${id}.json`), { force: true }).catch(() => {}); };
/** All'avvio: i resti dei lavori interrotti, solo se più vecchi di 7 giorni e non citati in nessuna sessione.txt:
 *  dei giochi, delle persone (ROOT/persone) e dei giochi nel cestino, che si possono ripristinare. */
export async function pulisciSessioni(dir, root, ora = Date.now()) {
  const vive = new Set(), basi = [path.join(root, 'persone')];
  for (const r of ['giochi', '.cestino']) for (const g of await fs.readdir(path.join(root, r), { withFileTypes: true }).catch(() => [])) if (g.isDirectory()) basi.push(path.join(root, r, g.name));
  for (const b of basi) for (const c of Object.values(MODI_CHAT)) vive.add((await readText(path.join(b, c, 'sessione.txt'))).trim());
  for (const e of await listDir(dir)) {
    const id = e.name.replace(/\.json$/, ''), p = path.join(dir, e.name);
    if (!e.isFile() || !e.name.endsWith('.json') || !UUID.test(id) || vive.has(id)) continue;
    if (ora - (await fs.stat(p)).mtimeMs > 7 * 86400e3) await fs.rm(p, { force: true });
  }
}
// usaEGetta: una domanda sola (riassunti, AI editor), nessuna sessione da salvare
const lanciaClaude = (args, { usaEGetta, ...opz }) => (ONLINE ? lanciaOnline(args, { ...opz, sessioni: usaEGetta ? undefined : SESSIONI_AI }) : spawn(trovaClaude(), [...args, '--settings', JSON.stringify({ disableAllHooks: true, permissions: { deny: soloLettura(args, opz.cwd) } })], opz));
/** Le cartelle di --add-dir si leggono e basta: con acceptEdits Claude Code ci scriverebbe senza chiedere, anche nel codice del motore. Edit vale anche per Write. */
export const soloLettura = (args, cwd) => args.flatMap((a, i) => (args[i - 1] === '--add-dir' && path.relative(a, cwd || ROOT).startsWith('..') ? [`Edit(/${path.resolve(a).replace(/^([A-Za-z]):/, (_, d) => `/${d.toLowerCase()}`).replaceAll('\\', '/').replace(/^(?!\/)/, '/')}/**)`] : []));
/** Il percorso assoluto di Claude Code, mai dentro giochi/: per nome Windows cercherebbe prima nella cartella del gioco. */
export function trovaClaude(env = process.env) {
  const nome = process.platform === 'win32' ? 'claude.exe' : 'claude';
  const nelPath = (env.PATH || env.Path || '').split(path.delimiter).map((d) => path.join(d.replace(/^"|"$/g, ''), nome));
  const casa = path.join(os.homedir(), '.local', 'bin', nome);   // dove lo mette l'installazione senza npm; se manca, lo spawn dà ENOENT
  return [env.CLAUDE_BIN && path.resolve(env.CLAUDE_BIN), path.join(env.APPDATA || '', 'npm', 'node_modules', '@anthropic-ai', 'claude-code', 'bin', 'claude.exe'), ...nelPath]
    .find((p) => p && path.isAbsolute(p) && !path.resolve(p).toLowerCase().startsWith((GIOCHI + path.sep).toLowerCase()) && existsSync(p)) || casa;
}
/** E3: le guide come un brain. Sempre: nucleo.md + index.md (circa 1,2k token); poi la guida del modo e le sezioni della fase; il resto il co-designer lo apre con Read. */
const GUIDE = path.join(ROOT, 'dashboard', 'guide');
async function guidaTurno({ modo, modalita, importa }) {
  const sezioni = importa ? ['regole-brevi', 'cosa-vede', 'regolamento-e-prototipo']
    : modo === 'digital' ? ['digital-percorso']
      : ['file-del-gioco', 'aspetto', 'regole-brevi'];   // sempre tutte: il prompt di sistema non deve cambiare da un turno all'altro (M78.2)
  const modoFile = modo === 'digital' ? null : modalita === 'rapida' ? RAPIDA_FILE : modalita === 'chat' ? CHAT_FILE : INTERVISTA_FILE;
  const parti = [await readText(path.join(GUIDE, 'nucleo.md')), await readText(path.join(GUIDE, 'index.md')), ...(modoFile ? [await readText(modoFile)] : []),
    ...(await Promise.all(sezioni.map((s) => readText(path.join(GUIDE, s + '.md')))))];
  return parti.map((p) => p.trim()).filter(Boolean).join('\n\n---\n\n');
}
/** M72.3: le due funzioni che rendono misurabili conteggio finale e manutenzione (rapporto di AI Playtest); i giochi del proprietario solo con l'ok del proprietario. */
const notaTavolo = (g) => (g === 'nuovo-gioco-2' ? '' : ' In regole.gd scrivi anche func voci_punteggio() -> Array (le voci del conteggio finale) e func effetti_a_memoria(stato, g) -> int (gli effetti in corso che g deve ricordare): servono alle misure del tavolo vero.');
/** M61.7: in regole.gd l'inglese accanto all'italiano; la Digital lo mostra se il giocatore ha scelto l'inglese, se no resta l'italiano. */
export const NOTA_INGLESE = " In regole.gd scrivi solo l'italiano: l'inglese (i campi _en di info() e func inglese()) lo aggiunge il server dopo il turno, tu non scriverlo e non toccarlo. Per questo ogni testo che il giocatore vede è una stringa intera, con %s e %d per le parti che cambiano (\"Vai a %s\" % nome), mai pezzi uniti con +.";
/** M78.4 (E15): i testi nuovi di regole.gd li traduce Haiku, una volta per frase: quelli già tradotti, qui o nel file di prima del turno, si tengono.
 *  Se Haiku non risponde restano in italiano e si riprova al turno dopo. Torna quanto è costato, o null se non ha chiamato Haiku.
 *  Un gioco alla volta: due turni vicini non pagano due volte lo stesso testo. */
const traduciRegole = (g, prima = '') => inCoda(`inglese:${g}`, () => traduciRegoleOra(g, prima));
/** Inglese rimasto da fare: si segna in gioco.json, se no un gioco nuovo senza inglese() sembrerebbe uno vecchio solo in italiano e non si riproverebbe più. */
async function segnaInglese(g, daFare) {
  const p = path.join(baseOf(g), 'gioco.json'), gj = await readJSON(p, null);
  if (gj && Boolean(gj.inglese_da_fare) !== daFare) await scrivi(p, JSON.stringify({ ...gj, inglese_da_fare: daFare || undefined }, null, 2) + '\n');
}
const tradotte = new Map();   // g → testi già tradotti da quando il server è acceso: un turno partito prima può riscrivere il file senza
async function traduciRegoleOra(g, prima) {
  const p = path.join(baseOf(g), 'digital', 'regole.gd'), src = await readText(p);
  if (!src || !siTraduce(src)) return null;
  if (prima && !vociInglese(prima).size && !importInCorso.has(g) && !(await readJSON(path.join(baseOf(g), 'gioco.json'), {})).inglese_da_fare) return null;   // un gioco già fatto solo in italiano si traduce con l'ok del proprietario
  const zone = (await readJSON(path.join(baseOf(g), 'digital', 'aspetto.json'), {}))?.zone;
  const nomiZone = (Array.isArray(zone) ? zone : []).flatMap((z) => [z?.etichetta, z?.titolo]);
  const manca = daTradurre(src, prima, nomiZone);
  const fatte = new Map([...(tradotte.get(g) || []), ...vociInglese(prima)]), nuovi = [...new Set([...Object.values(manca.campi), ...manca.testi])].filter((t) => !fatte.has(t));
  tradotte.set(g, fatte);
  let uso = null;
  if (nuovi.length) {
    const glossario = await readText(path.join(ROOT, 'contesto', 'glossario-en.md'));
    for (let i = 0; i < nuovi.length; i += 80) {
      const parte = nuovi.slice(i, i + 80);
      const r = await chiediHaiku(`Traduci in inglese i testi di un gioco da tavolo, come li scriverebbe un editore inglese: brevi, naturali, con i termini del glossario. %s e %d restano, gli stessi e nello stesso ordine; gli a capo restano; i nomi propri di persone non si traducono.\n\n${glossario}\n\nTesti (JSON):\n${JSON.stringify(parte)}\n\nRispondi solo con un array JSON di ${parte.length} stringhe, nello stesso ordine.`, baseOf(g), 'inglese', 120000, (u) => { uso = sommaUso(uso, u); });
      if (!r) break;   // crediti finiti o AI che non risponde: gli altri testi non si chiedono nemmeno
      let en; try { en = JSON.parse(r.slice(r.indexOf('['), r.lastIndexOf(']') + 1)); } catch { continue; }
      // una traduzione che non si può usare resta in italiano, scritta così: se no si richiederebbe, e si pagherebbe, a ogni turno
      if (Array.isArray(en) && en.length === parte.length) parte.forEach((t, j) => fatte.set(t, typeof en[j] === 'string' && en[j].trim() && segnaposto(en[j]) === segnaposto(t) ? en[j] : t));
    }
  }
  const ora = nuovi.length ? await readText(p) : src;   // mentre Haiku lavorava il file può essere cambiato: si aggiunge a quello di adesso
  const dopo = conInglese(ora, daTradurre(ora, prima, nomiZone), fatte);
  if (dopo !== ora) await scrivi(p, dopo);
  await segnaInglese(g, nuovi.some((t) => !fatte.has(t)));
  return uso;
}
/** Due usi sommati (token, costo, crediti); il saldo è l'ultimo. */
const sommaUso = (a, b) => (!a || !b ? a || b : { ...a, ...Object.fromEntries(['input', 'output', 'cache_lettura', 'cache_scrittura', 'costo_usd', 'costo_turno_usd', 'crediti'].filter((k) => k in a || k in b).map((k) => [k, (a[k] || 0) + (b[k] || 0)])), ...(b.saldo != null ? { saldo: b.saldo } : {}) });
/** M81.3: una chiamata AI fatta dal server fuori da un turno (riassunto, modello di partenza, domande sulle strategie) entra nel totale
 *  del turno dopo della stessa chat, con il suo nome. Su file: online il server si spegne tra un turno e l'altro. */
const fileSospeso = (cdir) => path.join(cdir, 'uso-sospeso.json');
export const usoSospeso = (cdir, nome, u) => inCoda(`uso:${cdir}`, async () => {
  await fs.mkdir(cdir, { recursive: true });
  await scrivi(fileSospeso(cdir), JSON.stringify([...(await readJSON(fileSospeso(cdir), [])), { nome, ...u }]) + '\n');
}).catch((e) => console.error('uso', nome, e));
export const conSospesi = (cdir, uso) => inCoda(`uso:${cdir}`, async () => {
  const l = await readJSON(fileSospeso(cdir), []);
  if (!l.length) return uso;
  await fs.rm(fileSospeso(cdir), { force: true });
  const saldo = uso.saldo;   // quello del turno è il più recente
  return { ...l.reduce((a, { nome, ...u }) => sommaUso(a, u), uso), ...(saldo != null ? { saldo } : {}), altri: l.map((x) => ({ nome: x.nome, costo_usd: x.costo_usd, ...(x.crediti != null ? { crediti: x.crediti } : {}) })) };
});
const INTERVISTA_FILE = path.join(ROOT, 'dashboard', 'intervista.md');
const RAPIDA_FILE = path.join(ROOT, 'dashboard', 'rapida.md');
const CHAT_FILE = path.join(ROOT, 'dashboard', 'chat.md');   // M25: la chat normale, senza intervista
const OGNI_QUANTI_TURNI = 8;   // M25: ogni 8 messaggi del designer il brainstorming chiede se continuare   // modalità rapida: niente intervista, l'idea diventa subito il gioco
const occupati = new Set();
const UUID = /^[0-9a-f-]{36}$/;


/* ---------- digital ---------- */

async function modelliWeb() {
  const dir = process.platform === 'win32' ? path.join(process.env.APPDATA || '', 'Godot', 'export_templates') : path.join(os.homedir(), '.local', 'share', 'godot', 'export_templates');
  for (const v of await listDir(dir)) if (existsSync(path.join(dir, v.name, 'web_nothreads_release.zip')) || existsSync(path.join(dir, v.name, 'web_release.zip'))) return true;
  return false;
}

// solo i modelli che si possono davvero copiare: uno senza file fermerebbe l'import
const modelli = async () => (await readJSON(path.join(DIGITAL, 'modelli.json'), [])).filter((m) => ['regole.gd', 'aspetto.json'].every((f) => existsSync(path.join(DIGITAL, 'giochi', m.id, f))));

/** Sposta giochi/<g>/digital/ nel cestino e toglie la copia dal progetto Godot. */
async function cestinaDigital(g) {
  const dir = path.join(baseOf(g), 'digital');
  if (!existsSync(dir)) throw fail(404, 'Questo progetto non ha una versione digital');
  const cestino = path.join(ROOT, '.cestino');
  await fs.mkdir(cestino, { recursive: true });
  const dest = path.join(cestino, `${g}-digital-${new Date().toISOString().replace(/[:.]/g, '-')}`);
  await fs.rename(dir, dest);
  await fs.rm(path.join(DIGITAL, 'giochi', g), { recursive: true, force: true });
  return path.relative(ROOT, dest).split(path.sep).join('/');
}

/** Le personas per i posti AI della versione digital: quelle della dashboard (persone/) e quelle del progetto (playtest/persone/). */
async function personasPer(g) {
  const out = [];
  for (const dir of [PERSONE, path.join(baseOf(g), 'playtest', 'persone')]) {
    for (const f of (await listDir(dir)).filter((e) => e.isFile() && e.name.endsWith('.md') && e.name !== 'README.md')) {
      out.push({ slug: f.name.replace(/\.md$/, ''), ...frontmatter(await readText(path.join(dir, f.name))).data });
    }
  }
  return out;
}

/** M13: un gioco con "caselle" in aspetto.json e senza regole.gd usa le regole del nucleo (una riga che si può estendere). */
async function regoleCaselle(dir) {
  if (existsSync(path.join(dir, 'regole.gd'))) return;
  const a = await readJSON(path.join(dir, 'aspetto.json'), null);
  if (Array.isArray(a?.caselle)) await fs.writeFile(path.join(dir, 'regole.gd'), CASELLE_DATI);
  else if (a?.partita?.tipo === 'carte') await fs.writeFile(path.join(dir, 'regole.gd'), CARTE_DATI);   // M81.4
}
const CARTE_DATI = 'extends "res://nucleo/carte_dati.gd"\n', CASELLE_DATI = 'extends "res://nucleo/caselle.gd"\n';
/** M81.4, M81.7: l'aspetto di un gioco fatto di soli dati (regole.gd di una riga), o null. Un tabellone dell'editor con voci che solo Godot
 *  conosce (griglie, territori, significato) torna null: lo prova Godot, come prima. */
async function partitaDati(g) {
  const dir = path.join(baseOf(g), 'digital'), a = await readJSON(path.join(dir, 'aspetto.json'), {}), tipo = a?.partita?.tipo, riga = (await readText(path.join(dir, 'regole.gd'))).trim();
  if (tipo === 'carte') return riga === CARTE_DATI.trim() ? a : null;
  return TABELLONE.includes(tipo) && riga === CASELLE_DATI.trim() && !controllaCaselle(a).length ? a : null;
}
const leggiGuide = async (guide) => (await Promise.all(guide.map((f) => readText(path.join(ROOT, 'motore-web', f))))).join('\n\n');

const inPreparazione = new Set();   // giochi a dati appena provati: anteprima e versione web si stanno facendo
async function statoDigital(g) {
  const dir = path.join(baseOf(g), 'digital');
  await regoleCaselle(dir);
  const verifica = await readJSON(path.join(dir, 'verifica.json'), null);
  const ant = await fs.stat(path.join(dir, 'anteprima.png')).catch(() => null);
  return { pronto: existsSync(path.join(dir, 'regole.gd')) && existsSync(path.join(dir, 'aspetto.json')), ok: Boolean(verifica?.ok), verifica,
    web: existsSync(path.join(dir, 'build', 'web', 'index.html')), web_qui: await fattaQui(g, 'web'), in_preparazione: inPreparazione.has(g) || _esportazioni.has(g), ...(await statoWeb(g)), anteprima: ant ? 'digital/anteprima.png' : null, anteprima_v: ant ? Math.round(ant.mtimeMs) : 0 };
}

/** Uno scatto del gioco digitale mentre due AI giocano: l'anteprima della vista stile Lovable (finché non presente la versione web). */
async function anteprimaDigital(g) {
  await copiaDigital(g);
  const exe = await godotBin();
  if (!exe) throw fail(404, 'Godot non trovato');
  const file = path.join(baseOf(g), 'digital', 'anteprima.png');
  await esegui(exe, ['--path', DIGITAL, '--', '--gioco', g, '--modo', 'demo', '--schermata', file], 60000);
  if (!existsSync(file)) throw fail(500, 'Anteprima non riuscita');
  return statoDigital(g);
}

/** M2: dopo una modifica a parole il motore ridisegna le carte del gioco (giochi/<g>/digital/anteprime/componenti-<ora>.png);
 *  un file per risposta, così nello storico si vede com'era prima e com'è dopo. */
async function anteprimaComponenti(g) {
  await copiaDigital(g);
  const exe = await godotBin();
  if (!exe) throw fail(404, 'Godot non trovato');
  const rel = `digital/anteprime/componenti-${Date.now()}.png`;
  const file = path.join(baseOf(g), rel);
  await fs.mkdir(path.dirname(file), { recursive: true });
  await esegui(exe, ['--path', DIGITAL, '--', '--gioco', g, '--modo', 'demo', '--componenti', file], 60000);
  if (!existsSync(file)) throw fail(500, 'Anteprima dei componenti non riuscita');
  return rel;
}

/** M46: per ogni risorsa del gioco (aspetto.json risorse) fino a 4 immagini della libreria, D13 risorse e D12 costi,
 *  che le somigliano per id, nome o sinonimi (uguale, o stessa radice: legno/legna, bacche/bacca;
 *  la radice no per gli id di più parole, le icone d'azione: pesce non è pesca-carte). */
const parole = (...xs) => xs.flatMap((x) => String(x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9]+/)).filter((w) => w.length >= 3);
const somiglia = (a, b) => { if (a === b) return 3; let i = 0; while (i < a.length && a[i] === b[i]) i++; return i >= 4 && i >= Math.min(a.length, b.length) - 2 ? 2 : 0; };
async function proposteRisorse(g) {
  const a = await readJSON(path.join(baseOf(g), 'digital', 'aspetto.json'), {});
  const libro = [];
  for (const lib of ['risorse', 'costi']) for (const v of (await readJSON(path.join(DIGITAL, 'componenti', lib, `${lib}.json`), {}))[lib] || []) libro.push({ lib, id: v.id, nome: v.nome, file: v.file, stile: v.stile || '', radice: !v.id.includes('-'), parole: parole(v.id, v.nome, ...(v.sinonimi || [])) });
  return Object.entries(a.risorse || {}).map(([k, r]) => {
    const mie = parole(k, r?.etichetta);
    const proposte = libro.map((v) => ({ v, p: Math.max(0, ...mie.flatMap((w) => v.parole.map((x) => { const p = somiglia(w, x); return p === 3 || v.radice ? p : 0; }))) })).filter((x) => x.p).sort((x, y) => y.p - x.p || !!x.v.stile - !!y.v.stile).slice(0, 4)
      .map(({ v }) => ({ lib: v.lib, id: v.id, nome: v.nome, stile: v.stile, src: `/componenti/${v.lib}/${v.file}` }));
    return { k, etichetta: r?.etichetta || k, immagine: r?.immagine || '', proposte };
  });
}

/** Copia giochi/<g>/digital/ (regole.gd, aspetto.json, immagini) dentro il progetto Godot: digital/giochi/<g>/. */
// Le regole di un gioco (.gd) sono codice che gira sul PC con i permessi dell'utente. Prima di farlo girare si cercano le chiamate
// che escono dal gioco: se ce ne sono, serve l'ok del designer, una volta per gioco e per versione dei file.
// shortcut: è un avviso, non una sandbox: chi vuole nascondere una chiamata ci riesce; per codice ostile serve un processo isolato.
const CONSENSI = path.join(ROOT, 'dashboard', 'personale', 'codice-consentito.json');
const LETTERALE = String.raw`"(?:res|user)://[^"\n]*"\s*[,)]`;   // un indirizzo intero: niente .replace() o altro attaccato dopo
// i file accanto a regole.gd: la cartella del gioco più un nome scritto per intero
const DAL_GIOCO = String.raw`\(*\s*get_script\(\)(?:\s+as\s+(?:Script|GDScript)\s*\))?\s*\.\s*resource_path\s*\.\s*get_base_dir\(\)\s*(?:\+\s*"/[\w./ -]*"|\.\s*path_join\("[\w./ -]*"\))\s*[,)]`;
const CHIAMATE_PERICOLOSE = [
  /\bOS\b(?!\s*\.\s*(?:has_feature|get_name|get_locale\w*|is_debug_build|delay_msec)\b)/g,
  /\b(?:JavaScriptBridge|JavaScriptObject|ClassDB|Expression|GDScript|GDExtension\w*|ProjectSettings|ResourceSaver|ConfigFile|ZIPReader|ZIPPacker|PCKPacker|Editor[A-Z]\w*)\b/g,
  /\b(?:HTTPRequest|HTTPClient|TCPServer|UDPServer|IP|StreamPeer\w*|PacketPeer\w*|WebSocket\w*|WebRTC\w*|ENet\w*)\b/g,
  /\bget_singleton\b|\bsource_code\b|\bbytes_to_var_with_objects\b|\bload_from_file\b|\bsave_(?:png|jpg|webp|exr)\w*|@tool\b/g,
  /[=(,[]\s*(?:FileAccess|DirAccess|ResourceLoader)\b(?!\s*\.)/g,
  /[=(,[]\s*(?:pre)?load\b(?!\s*\()/g,
  /\bResourceLoader\s*\.\s*(?!exists\b)\w+/g,
  new RegExp(String.raw`\b(?:FileAccess|DirAccess)\s*\.\s*(?!file_exists\b|get_open_error\b|[A-Z_]+\b)\w+(?!\w)(?!\s*\(\s*(?:${LETTERALE}|${DAL_GIOCO}))`, 'g'),
  /\bFileAccess\s*\.\s*open\w*\s*\((?![^\n]*,\s*FileAccess\s*\.\s*READ\s*[,)])/g,   // aprire un file se non è di sola lettura, anche in user://
  /\bstore_\w+\s*\(/g,
  new RegExp(String.raw`\b(?:pre)?load(?:_threaded_request)?\s*\((?!\s*(?:"res://[^"\n]*"\s*[,)]|${DAL_GIOCO}))`, 'g'),
  /["'](?:[A-Za-z]:[\\/]|file:|\\\\|~\/|\/(?:home|etc|Users|tmp|var|usr|root)\/)|(?:res|user):\/\/[^"'\n]*\.\./g,
];
/** Le chiamate da confermare in un file .gd: ["riga 12: OS.execute(…"]. */
export function codicePericoloso(testo) {
  const righe = testo.split('\n'), trovate = new Set();
  for (const re of CHIAMATE_PERICOLOSE) for (const m of testo.matchAll(re)) trovate.add(testo.slice(0, m.index).split('\n').length);
  return [...trovate].sort((a, b) => a - b).map((n) => `riga ${n}: ${righe[n - 1].trim().slice(0, 120)}`);
}
async function esaminaCodice(g) {
  const dir = path.join(baseOf(g), 'digital'), h = createHash('sha256'), trovate = [];
  for (const nome of (await listDir(dir)).filter((e) => e.isFile() && /\.gd$/i.test(e.name)).map((e) => e.name).sort()) {
    const testo = await fs.readFile(path.join(dir, nome), 'utf8');
    h.update(`${nome}\0${testo}\0`);
    trovate.push(...codicePericoloso(testo).map((x) => `${nome}, ${x}`));
  }
  return { g, impronta: h.digest('hex'), trovate };
}
/** Ferma (428) il codice con chiamate pericolose non ancora confermato; la dashboard mostra le righe e chiede (api() in app.js). */
async function controllaCodice(g) {
  const codice = await esaminaCodice(g);
  if (!codice.trovate.length || (await readJSON(CONSENSI, {}))[g] === codice.impronta) return;
  throw Object.assign(fail(428, `Il codice di «${g}» usa chiamate che possono toccare il PC o la rete (${codice.trovate.slice(0, 3).join('; ')}). Se ti fidi, apri il gioco dalla dashboard di Mintboard e conferma lì.`), { codice });
}

// Una alla volta per gioco, e mai una cartella vuota o a metà: una verifica o un pacchetto in corso la stanno leggendo. Si scrivono solo i file
// cambiati, ognuno in un colpo, e si tolgono quelli che non servono più. Non serve fermare tutto per i minuti di una verifica.
// Quello che la dashboard tiene accanto al gioco e che il gioco non legge: mai nella copia, nei pacchetti e nei link (dentro c'è chi li ha ricevuti)
// M82.2: le chiavi derivate dalle password dei link: non si leggono da nessuna rotta (maiuscole comprese: su Windows è lo stesso file)
const CHIAVI_LINK = /(^|[\\/])link-chiavi\.json[^\\/]*$/i;
export const PRIVATI_DIGITAL = /^(?:(?:link|link-chiavi|tracciamento|controllo|allenamenti|verifica|domande|tavolo-vero|tavolo-chiusi|da-applicare.*)\.json|anteprima\.png)$/i;
const copiaDigital = (g) => inCoda(`copia:${g}`, () => copiaDigitalOra(g));
async function copiaDigitalOra(g) {
  const da = path.join(baseOf(g), 'digital');
  await regoleCaselle(da);
  await controllaCodice(g);
  if (!existsSync(path.join(da, 'regole.gd'))) throw fail(404, 'Questo gioco non ha ancora regole digitali (digital/regole.gd): chiedile al co-designer nella scheda Digital');
  const a = path.join(DIGITAL, 'giochi', g);
  await fs.mkdir(a, { recursive: true });
  const IMG = /\.(png|jpe?g|webp|svg)$/i;
  const tenuti = new Set();
  const metti = async (rel, dati) => {
    const dest = path.join(a, rel), buf = Buffer.from(dati);
    tenuti.add(path.normalize(rel));
    if ((await fs.readFile(dest).catch(() => null))?.equals(buf)) return;
    await fs.mkdir(path.dirname(dest), { recursive: true });
    await scrivi(dest, buf);
  };
  // le immagini restano file grezzi (importer "keep"): stile.gd le legge byte per byte, anche nell'export web
  const copia = async (src, rel) => {
    await metti(rel, await fs.readFile(src));
    if (IMG.test(rel)) await metti(rel + '.import', '[remap]\n\nimporter="keep"\n');
  };
  for (const e of await listDir(da)) if (e.isFile() && /\.(gd|json|png|jpe?g|webp|svg)$/i.test(e.name) && !PRIVATI_DIGITAL.test(e.name)) await copia(path.join(da, e.name), e.name);
  await metti('personas.json', JSON.stringify(await personasPer(g)));
  // richiesta 24: il dialogo Regole della partita si apre sul breve; lo stato dice se il prototipo gioca regole di prima
  const { breve, stato } = await breveConStato(g);
  if (breve) await metti('regole-brevi.json', JSON.stringify({ ...breve, stato, dal: breve.aggiornato || '' }));
  if (existsSync(path.join(baseOf(g), 'regolamento.md'))) await copia(path.join(baseOf(g), 'regolamento.md'), 'regolamento.md');
  const orig = (await readJSON(path.join(baseOf(g), 'gioco.json'), {})).regolamento_originale;
  if (orig?.file) await metti('originale.json', JSON.stringify({ ...orig, link: `/raw?g=${encodeURIComponent(g)}&p=${encodeURIComponent(orig.file)}` }));
  // immagini caricate in chat (digital/immagini/) e asset del gioco citati da regole.gd o aspetto.json ("asset/finali/drago.png")
  const giu = async (dir, rel) => { for (const e of await listDir(dir)) { const r = path.join(rel, e.name); if (e.isDirectory()) await giu(path.join(dir, e.name), r); else if (IMG.test(e.name)) await copia(path.join(dir, e.name), r); } };
  await giu(path.join(da, 'immagini'), 'immagini');
  // solo le immagini approvate (o caricate): una da approvare o un foglio in errore resta fuori, e vale la riserva
  const statiTema = await readJSON(path.join(da, 'tema', 'stato.json'), {});
  const approvata = (nome) => !/\.(png|jpe?g)$/i.test(nome) || (statiTema[nome.replace(/\.[^.]+$/, '')]?.stato || 'approvato') === 'approvato';
  for (const e of await listDir(path.join(da, 'tema'))) if (e.isFile() && /\.(json|png|jpe?g)$/i.test(e.name) && e.name !== 'stato.json' && approvata(e.name)) await copia(path.join(da, 'tema', e.name), path.join('tema', e.name));
  await giu(path.join(da, 'tema', 'ritagli'), path.join('tema', 'ritagli'));
  const testo = (await Promise.all(['regole.gd', 'aspetto.json'].map((f) => fs.readFile(path.join(da, f), 'utf8').catch(() => '')))).join('\n');
  for (const rel of new Set(testo.match(/asset\/[^"'\s]+\.(?:png|jpe?g|webp|svg)/gi) || [])) {
    const src = path.join(baseOf(g), rel);
    if (!path.resolve(src).startsWith(path.resolve(baseOf(g), 'asset'))) continue;   // niente "../" fuori dal progetto
    if (existsSync(src)) await copia(src, rel);
  }
  for (const e of await fs.readdir(a, { recursive: true, withFileTypes: true })) {
    const p = path.join(e.parentPath, e.name), rel = path.relative(a, p);
    if (!e.isDirectory() && !tenuti.has(rel) && !tenuti.has(rel.replace(/\.uid$/, ''))) await fs.rm(p, { force: true });   // i .uid li scrive Godot
  }
}

const esegui = (exe, args, ms) => new Promise((resolve) => {
  execFile(exe, args, { cwd: ROOT, timeout: ms, windowsHide: true, maxBuffer: 8 * 1024 * 1024 }, (err, out, errout) => resolve({ codice: err ? (err.code ?? 1) : 0, ucciso: Boolean(err && (err.killed || err.signal)), testo: `${out}\n${errout}` }));
});

/** Verifica delle regole: il simulatore di Godot gioca molte partite e controlla che il gioco parta, abbia mosse e finisca. */
async function verificaDigital(g, rapida = false) {
  const esito = await verificaDigitalOra(g, rapida);
  return esito;
}
async function verificaDigitalOra(g, rapida) {
  const dati = await partitaDati(g), sbagli = dati?.partita.tipo === 'carte' ? controllaCarte(dati.partita, true) : [];
  if (sbagli.length) {   // un gioco a dati con una voce sbagliata: lo dice il controllo, senza far partire Godot
    const esito = { data: new Date().toISOString(), ok: false, risultato: null, errori_script: sbagli.slice(0, 20).map((e) => `aspetto.json, ${e}`), ...(rapida ? { rapida: true } : {}) };
    await scrivi(path.join(baseOf(g), 'digital', 'verifica.json'), JSON.stringify(esito, null, 2) + '\n');
    return esito;
  }
  await vestiNuovo(g).catch((e) => console.error('veste', e));
  await copiaDigital(g);
  if (dati) {   // M81.4: le stesse partite, giocate dal nucleo JavaScript; anteprima e versione web arrivano dopo, il designer intanto gioca
    const risultato = await simulaCarte(dati, rapida ? { partite: 10, ai: 0 } : {});
    const esito = { data: new Date().toISOString(), ok: !risultato.errori.length, risultato, errori_script: [], ...(rapida ? { rapida: true } : {}) };
    await scrivi(path.join(baseOf(g), 'digital', 'verifica.json'), JSON.stringify(esito, null, 2) + '\n');
    if (esito.ok && !rapida && !inPreparazione.has(g)) {
      inPreparazione.add(g);
      (async () => { if (!(await godotBin())) return; await anteprimaDigital(g); if (await modelliWeb()) await webPronta(g); })().catch((e) => console.error('anteprima', g, e.message)).finally(() => inPreparazione.delete(g));
    }
    return esito;
  }
  const exe = await godotBin();
  if (!exe) throw fail(404, 'Godot non trovato');
  const consolle = exe.replace(/\.exe$/i, '_console.exe');
  const bin = existsSync(consolle) ? consolle : exe;
  await esegui(bin, ['--headless', '--path', DIGITAL, '--import'], 180000);
  // E7: la prova rapida (10 partite a mosse casuali, ~6 s) prima; quella completa (30 + 3 con l'AI, ~3 minuti) in background
  const r = await esegui(bin, ['--headless', '--path', DIGITAL, '-s', 'res://test/simula.gd', '--', '--gioco', g, '--partite', rapida ? '10' : '30', ...(rapida ? ['--senza-ai'] : [])], 240000);
  const riga = r.testo.split('\n').find((l) => l.startsWith('RISULTATO '));
  const risultato = riga ? JSON.parse(riga.slice(10))[g] || null : null;
  const errori_script = r.testo.split('\n').filter((l) => /SCRIPT ERROR|Parse Error|Compile Error|at: .*res:\/\/giochi/.test(l)).map((l) => l.trim()).slice(0, 20);
  // senza RISULTATO il simulatore non ha finito (tempo): non è un errore delle regole, la chat non lo riceve da correggere
  const esito = { data: new Date().toISOString(), ok: Boolean(risultato) && risultato.errori.length === 0 && errori_script.length === 0, risultato, errori_script, ...(rapida ? { rapida: true } : {}), ...(riga ? {} : { interrotta: true }) };
  await scrivi(path.join(baseOf(g), 'digital', 'verifica.json'), JSON.stringify(esito, null, 2) + '\n');
  if (esito.ok) {
    if (rapida) return esito;   // E7: anteprima e versione web le rifà la verifica completa, dopo; la web, se serve subito, applicaDigitale
    await anteprimaDigital(g).catch(() => null);
    // con i modelli web installati, il gioco nella vista Digital si aggiorna da solo: si riesporta dopo ogni verifica riuscita
    if (await modelliWeb()) await webPronta(g).catch(() => null);
  }
  return esito;
}

/** M66.1: dove la Digital archivia le partite finite del designer (git-ignored: restano sul PC). */
const cartellaPartite = (g) => path.join(baseOf(g), 'digital', 'partite');

/** Le partite archiviate, la più recente prima: file, data, mosse, punti e chi giocava (umano o AI di che livello). */
async function elencoPartite(g) {
  const dir = cartellaPartite(g);
  const file = (await fs.readdir(dir).catch(() => [])).filter((x) => /^[\w.-]+\.json$/.test(x));
  const partite = [];
  for (const f of file) {
    const d = await readJSON(path.join(dir, f), null);
    if (!d) continue;
    const punti = d.punti || [], max = Math.max(...punti);
    const st = await fs.stat(path.join(dir, f));
    partite.push({ file: f, data: f.slice(0, 10), ora: st.mtime.toISOString(), mosse: (d.mosse || []).length, punti,
      vince: punti.filter((p) => p === max).length === 1 ? punti.indexOf(max) : -1,
      posti: (d.cfg?.posti || []).map((p) => ({ nome: p.nome, tipo: p.tipo, livello: p.tipo === 'ai' ? p.livello : undefined })),
      analisi: await statoAnalisi(g, f) });
  }
  partite.sort((a, b) => b.ora.localeCompare(a.ora));
  // M68.3: le partite senza rapporto si analizzano da sole, una alla volta
  for (const p of partite) if (p.analisi === 'da_fare') { accoda(g, p.file); p.analisi = 'in_corso'; }
  return { partite };
}

/** M68.3: il rapporto di ogni partita (strumenti/rapporto.gd) in partite/rapporti/<file>; {errore} se l'analisi non è riuscita. */
const fileRapporto = (g, f) => path.join(cartellaPartite(g), 'rapporti', f);
const codaAnalisi = [];
let analisiInCorso = null;
async function statoAnalisi(g, f) {
  if (analisiInCorso === `${g}/${f}` || codaAnalisi.some((x) => x.g === g && x.f === f)) return 'in_corso';
  const r = await readJSON(fileRapporto(g, f), null);
  return !r ? 'da_fare' : r.errore ? 'errore' : 'pronto';
}
function accoda(g, f) {
  if (analisiInCorso === `${g}/${f}` || codaAnalisi.some((x) => x.g === g && x.f === f)) return;
  codaAnalisi.push({ g, f });
  if (!analisiInCorso) prossimaAnalisi();
}
async function prossimaAnalisi() {
  const x = codaAnalisi.shift();
  if (!x) { analisiInCorso = null; return; }
  analisiInCorso = `${x.g}/${x.f}`;
  let esito;
  try {
    await copiaDigital(x.g);
    const exe = await godotBin();
    if (!exe) throw new Error('Godot non trovato');
    const consolle = exe.replace(/\.exe$/i, '_console.exe');
    const tavolo = x.f === TAVOLO;
    const ideale = tavolo ? Number((await readJSON(path.join(baseOf(x.g), 'gioco.json'), {})).giocatori?.ideale) || 0 : 0;
    const argomenti = tavolo ? ['res://strumenti/tavolo_vero.gd', '--', '--gioco', x.g, ...(ideale ? ['--giocatori', String(ideale)] : [])]
      : ['res://strumenti/rapporto.gd', '--', '--gioco', x.g, '--file', path.join(cartellaPartite(x.g), x.f)];
    const testo = await new Promise((resolve) => {
      const figlio = execFile(existsSync(consolle) ? consolle : exe, ['--headless', '--path', DIGITAL, '-s', ...argomenti],
        { cwd: ROOT, timeout: 900000, windowsHide: true, maxBuffer: 8 * 1024 * 1024 }, (err, out) => resolve(String(out || '')));
      try { os.setPriority(figlio.pid, os.constants.priority.PRIORITY_LOW); } catch { /* resta a priorità normale */ }
    });
    const pref = tavolo ? 'TAVOLO ' : 'RAPPORTO ';
    const riga = testo.split('\n').find((l) => l.startsWith(pref));
    esito = riga ? JSON.parse(riga.slice(pref.length)) : { errore: 'analisi interrotta' };
    if (esito.ok === false) esito = { errore: esito.errore || 'le regole sono cambiate: la partita non si rigioca più' };
  } catch (e) { esito = { errore: e.message }; }
  try {
    if (existsSync(baseOf(x.g))) {   // eliminato mentre si analizzava: non si ricrea la sua cartella
      if (x.f === TAVOLO) esito.regole = await firmaRegole(x.g);
      const dove = x.f === TAVOLO ? fileTavolo(x.g) : fileRapporto(x.g, x.f);
      await fs.mkdir(path.dirname(dove), { recursive: true });
      await scrivi(dove, JSON.stringify(esito));
    }
  } catch (e) { console.error('analisi', x.g, x.f, e); }   // qui non c'è chi raccoglie l'errore: spegnerebbe il server
  prossimaAnalisi();
}
/** M72.2: le misure «al tavolo vero» (strumenti/tavolo_vero.gd) girano nella stessa coda, una per gioco; si rifanno quando regole.gd cambia. */
const TAVOLO = '__tavolo';
const fileTavolo = (g) => path.join(baseOf(g), 'digital', 'tavolo-vero.json');
// M72.3: «Non è un problema» per gioco e misura, col valore di allora: l'avviso torna solo se peggiora del 25%
const fileChiusi = (g) => path.join(baseOf(g), 'digital', 'tavolo-chiusi.json');
const firmaRegole = async (g) => (await fs.stat(path.join(baseOf(g), 'digital', 'regole.gd')).catch(() => null))?.mtimeMs || 0;
async function tavoloVero(g) {
  const cfg = await readJSON(path.join(DIGITAL, 'tavolo-vero.json'), {});
  const scheda = await readJSON(path.join(baseOf(g), 'gioco.json'), {});
  const base = { config: cfg, peso: Number(scheda.peso) || null, chiusi: await readJSON(fileChiusi(g), {}) };
  if (!(await firmaRegole(g))) return { ...base, stato: 'senza_regole' };
  if (analisiInCorso === `${g}/${TAVOLO}` || codaAnalisi.some((x) => x.g === g && x.f === TAVOLO)) return { ...base, stato: 'in_corso' };
  const r = await readJSON(fileTavolo(g), null);
  if (!r || r.regole !== await firmaRegole(g)) { accoda(g, TAVOLO); return { ...base, stato: 'in_corso' }; }
  return { ...base, stato: r.errore ? 'errore' : 'pronto', misure: r };
}
function nomeFilePartita(f) {
  if (!/^[\w.-]+\.json$/.test(String(f || ''))) throw fail(400, 'File non valido');
  return f;
}

/** M68.5: una taratura per gioco alla volta. passo/passi dalle righe PASSO di strumenti/allena.gd, risultato dalla riga ALLENA. */
const allenamenti = new Map();
const PASSI_ALLENA = 5, SEMI_ALLENA = 10, TEMPO_ALLENA = 60;   // M69: 10 semi a coppie (20 partite) per sfida; +1 passo per la verifica finale

async function avviaAllena(g) {
  const dir = path.join(baseOf(g), 'digital');
  if (allenamenti.get(g)?.figlio) return statoIA(g);
  await copiaDigital(g);
  const exe = await godotBin();
  if (!exe) throw fail(404, 'Godot non trovato');
  const consolle = exe.replace(/\.exe$/i, '_console.exe');
  // il clic su Allena è l'ok del designer: i pesi (anche se restano quelli di partenza) vanno in digital/ia.json del gioco
  const figlio = spawn(existsSync(consolle) ? consolle : exe, ['--headless', '--path', DIGITAL, '-s', 'res://strumenti/allena.gd', '--', '--gioco', g,
    '--passi', String(PASSI_ALLENA), '--semi', String(SEMI_ALLENA), '--tempo', String(TEMPO_ALLENA), '--salva', path.join(dir, 'ia.json'), '--lega', path.join(dir, 'lega')], { cwd: ROOT, windowsHide: true });
  try { os.setPriority(figlio.pid, os.constants.priority.PRIORITY_LOW); } catch { /* senza permesso resta a priorità normale */ }
  const a = { figlio, passo: 0, passi: PASSI_ALLENA + 1, righe: [], inizio: Date.now() };
  allenamenti.set(g, a);
  let resto = '';
  const leggi = (l) => {
    const m = l.match(/^PASSO (\d+)\/(\d+)/);
    if (m) { a.passo = Number(m[1]); a.passi = Number(m[2]); a.righe.push(l.slice(m[0].length).trim()); }
    else if (l.startsWith('ALLENA ')) { try { a.risultato = JSON.parse(l.slice(7)); } catch { /* riga rotta: resta senza risultato */ } }
  };
  figlio.stdout.on('data', (b) => { resto += b; const righe = resto.split('\n'); resto = righe.pop(); righe.forEach((l) => leggi(l.trim())); });
  figlio.on('error', () => { a.figlio = null; a.errore = 'Godot non è partito'; });
  figlio.on('close', async () => {
    leggi(resto.trim()); a.figlio = null; a.fine = Date.now();
    if (!a.risultato) { a.errore = a.fermato ? 'Allenamento fermato' : 'Allenamento interrotto'; return; }
    // lo storico (gli ultimi 5 giri): data, versione del campione, contro quanti campioni passati, salvato o no
    const r = a.risultato, file = path.join(dir, 'allenamenti.json');
    const storia = await readJSON(file, []);
    storia.unshift({ data: new Date().toISOString(), versione: r.versione ?? 1, p: r.p ?? null, normale10: r.normale10 ?? null, passati: r.passati_n ?? 0, salvato: Boolean(r.tenuti) });
    await scrivi(file, JSON.stringify(storia.slice(0, 5)) + '\n').catch(() => {});
  });
  return statoIA(g);
}

/** Lo stato delle AI di un gioco: l'allenamento in corso (o l'ultimo) e i pesi salvati in digital/ia.json con il loro X/10. */
/** M68.2: quante partite, archetipi e trucchi (fonti) ha un gioco, e il suo X/10. */
async function conteIA(g) {
  const partite = (await fs.readdir(cartellaPartite(g)).catch(() => [])).filter((x) => /^[\w.-]+\.json$/.test(x)).length;
  const ins = await readJSON(path.join(baseOf(g), 'strategia', 'insegnate.json'), null);
  const { fonti } = await fontiStrategia(g);
  const st = await statoIA(g, false);
  return { partite, archetipi: Object.keys(ins?.risultato?.archetipi || {}).length, trucchi: fonti.length, su10: st.su10, in_corso: Boolean(st.allenamento?.in_corso), data_ia: st.data };
}

async function statoIA(g, completo = true) {
  const ia = await readJSON(path.join(baseOf(g), 'digital', 'ia.json'), null);
  const t = ia?.taratura;
  const a = allenamenti.get(g);
  return {
    allenamento: a ? { in_corso: Boolean(a.figlio), passo: a.passo, passi: a.passi, righe: a.righe.slice(-12), secondi: Math.round(((a.fine || Date.now()) - a.inizio) / 1000), errore: a.errore || null,
      // l'esito dell'ultimo giro anche quando non migliora (e quindi ia.json non cambia)
      esito: a.risultato && !a.risultato.errore ? { tenuti: Boolean(a.risultato.tenuti), p: a.risultato.p, n: a.risultato.normale10, q: a.risultato.normale10_prima ?? null, v: a.risultato.versione, controllo: a.risultato.controllo || '',
      // contro chi perde (il peggiore della lega): il motivo vero nel messaggio
      contro: (a.risultato.lega || []).filter((x) => x.q < 0.5).sort((x, y) => x.q - y.q).map((x) => ({ nome: x.nome, versione: x.versione, archetipo: x.archetipo, p: Math.round(100 * x.q) }))[0] || null } : null } : null,
    pesi: ia?.pesi || null,
    // M69: il campione in ia.json: batte il precedente p%, il Normale X/10, versione v (senza ia.json: versione 1, pesi di base)
    su10: t?.normale10 ?? null, p: t?.p ?? null, versione: t?.versione ?? 1,
    tenuti: t ? Boolean(t.tenuti) : null, data: t?.data || null,
    storia: completo ? await readJSON(path.join(baseOf(g), 'digital', 'allenamenti.json'), []) : undefined,
    // gli archetipi provati (M44.2): vittorie contro l'AI base (Equilibrato) nelle partite di prova
    ...(completo ? { archetipi: Object.entries((await readJSON(path.join(baseOf(g), 'strategia', 'insegnate.json'), null))?.risultato?.archetipi || {})
      .map(([id, a]) => ({ id, nome: a?.nome || id, competitivo: Boolean(a?.competitivo), vittorie: a?.vittorie ?? null, partite: a?.competitivo ? 4 : 2 })),
    trucchi: (await fontiStrategia(g)).fonti.length } : {}),
  };
}

/** La cronaca leggibile di una partita archiviata: Godot la rigioca headless (strumenti/rigioca.gd). */
async function cronacaPartita(g, f) {
  if (!/^[\w.-]+\.json$/.test(String(f || ''))) throw fail(400, 'File non valido');
  const file = path.join(cartellaPartite(g), f);
  if (!existsSync(file)) throw fail(404, 'Partita non trovata');
  await copiaDigital(g);
  const exe = await godotBin();
  if (!exe) throw fail(404, 'Godot non trovato');
  const consolle = exe.replace(/\.exe$/i, '_console.exe');
  const r = await esegui(existsSync(consolle) ? consolle : exe, ['--headless', '--path', DIGITAL, '-s', 'res://strumenti/rigioca.gd', '--', '--gioco', g, '--file', file], 120000);
  const righe = r.testo.split('\n');
  const fine = righe.find((l) => l.startsWith('RIGIOCATA '));
  const esito = fine ? JSON.parse(fine.slice(10)) : { ok: false, errore: 'rigiocata interrotta' };
  const inizio = righe.findIndex((l) => /^\s{2}\S|^== /.test(l));
  return { ...esito, cronaca: righe.slice(Math.max(0, inizio), righe.indexOf(fine)).join('\n').trim() };
}

// Una versione web o un pacchetto già pronti dentro un gioco ricevuto girerebbero allo stesso indirizzo della dashboard, senza il
// controllo sul codice: si aprono solo quelli fatti qui, riconosciuti dai loro file (nome, dimensione, data).
const WEB_MIE = path.join(ROOT, 'dashboard', 'personale', 'web-esportate.json');
async function improntaWeb(g, cosa) {
  const p = path.join(baseOf(g), 'digital', 'build', cosa);
  const file = ['', ...(await fs.readdir(p, { recursive: true }).catch(() => [])).sort()];
  const righe = await Promise.all(file.map(async (f) => { const s = await fs.stat(path.join(p, f)).catch(() => null); return s?.isFile() ? `${f}:${s.size}:${Math.round(s.mtimeMs)}` : f; }));
  return createHash('sha256').update(righe.join('\n')).digest('hex');
}
export async function fattaQui(g, cosa) { return (await readJSON(WEB_MIE, {}))[`${g}/${cosa}`] === await improntaWeb(g, cosa); }
async function segnaFattaQui(g, cosa) {
  const impronta = await improntaWeb(g, cosa);
  await fs.mkdir(path.dirname(WEB_MIE), { recursive: true });
  await scrivi(WEB_MIE, JSON.stringify({ ...(await readJSON(WEB_MIE, {})), [`${g}/${cosa}`]: impronta }, null, 2) + '\n');
}

/** Un'esportazione web si fa in <dir>.nuovo e passa in <dir> solo se è intera: una fermata a metà lasciava index.pck senza
 *  index.wasm, e il motore risultava aggiornato. index.pck è il segno: si toglie per primo e si rimette per ultimo.
 *  esporta(indice) lancia Godot e torna l'esito di esegui. */
export async function esportaIntera(dir, esporta) {
  const nuovo = `${dir}.nuovo`;
  await fs.rm(nuovo, { recursive: true, force: true });
  await fs.mkdir(nuovo, { recursive: true });
  try {
    const r = await esporta(path.join(nuovo, 'index.html'));
    const manca = ['index.html', 'index.js', 'index.wasm', 'index.pck'].filter((f) => !existsSync(path.join(nuovo, f)));
    if (r.ucciso || manca.length) throw fail(500, 'Esportazione non riuscita: ' + (r.testo.split('\n').filter((l) => /ERROR/.test(l)).slice(0, 3).join(' · ') || (r.ucciso ? 'interrotta' : `manca ${manca.join(', ')}`)));
    await fs.mkdir(dir, { recursive: true });
    await fs.rm(path.join(dir, 'index.pck'), { force: true });
    const file = await fs.readdir(nuovo);
    for (const f of [...file.filter((n) => n !== 'index.pck'), 'index.pck']) await rinomina(path.join(nuovo, f), path.join(dir, f));
  } finally { await fs.rm(nuovo, { recursive: true, force: true }); }
}

/** Esporta la versione digitale per il browser in giochi/<g>/digital/build/web/ (servita su /gioca/<g>/). Servono i modelli di esportazione Web di Godot. */
// Una alla volta, anche tra giochi diversi e con il motore: scrivono export_presets.cfg e gioco_predefinito.txt, che sono di tutti.
const esportaDigital = (g) => inCoda('esportazione', () => esportaDigitalOra(g));
async function esportaDigitalOra(g) {
  if (!(await modelliWeb())) throw fail(409, 'Mancano i modelli di esportazione Web di Godot: in Godot, Editor → Gestisci modelli di esportazione → Scarica e installa');
  if (g !== 'briscola') await copiaDigital(g);
  const exe = await godotBin();
  const consolle = exe.replace(/\.exe$/i, '_console.exe');
  const out = path.join(baseOf(g), 'digital', 'build', 'web');
  if (!(await fattaQui(g, 'web'))) await fs.rm(out, { recursive: true, force: true });   // niente file arrivati da fuori accanto a quelli esportati
  await fs.writeFile(path.join(DIGITAL, 'gioco_predefinito.txt'), g);
  // E7: nel pacchetto web solo il tema, il mazzo e il tabellone del gioco (con tutto il catalogo era 700 MB, ~22 s di esportazione)
  const presets = path.join(DIGITAL, 'export_presets.cfg');
  // la prima riga è quella del preset "Web"; se un'esportazione si era fermata a metà ha ancora le esclusioni dell'altro gioco: si ripulisce
  const presetsPrima = (await fs.readFile(presets, 'utf8')).replace(/^(exclude_filter="test\/\*,strumenti\/\*)[^"]*"/m, '$1"');
  const presetsData = (await fs.stat(presets)).mtime;   // rimesso uguale, se no la versione web risulterebbe subito vecchia
  await fs.writeFile(presets, presetsPrima.replace(/^exclude_filter="test\/\*,strumenti\/\*"$/m, `exclude_filter="${await escluseWeb(g)}"`));
  await esportaIntera(out, (indice) => esegui(existsSync(consolle) ? consolle : exe, ['--headless', '--path', DIGITAL, '--export-release', 'Web', indice], 600000))
    .finally(async () => { await fs.writeFile(presets, presetsPrima); await fs.utimes(presets, presetsData, presetsData); });
  await segnaFattaQui(g, 'web');
  return { ok: true, link: `/gioca/${g}/` };
}

/** M44.5: a fine import la domanda sulle strategie per vincere, se non c'è già e il gioco non ha fonti di strategia. */
async function domandaStrategia(g) {
  const p = path.join(baseOf(g), 'import', 'estrazione.json');
  const ex = await readJSON(p, null);
  if (!ex || (ex.domande || []).some((d) => d.id === 'strategia') || (await fontiStrategia(g)).fonti.length) return;
  ex.domande = [...(ex.domande || []), { id: 'strategia', strategia: true, domanda: 'Quali sono le strategie migliori per vincere?', opzioni: [] }];
  await scrivi(p, JSON.stringify(ex, null, 2) + '\n');
}

/** M44.1: le fonti di strategia (strategia/fonti.json + un .md di testo per fonte); insegnate = quando le AI le hanno lette (M44.2). */
async function fontiStrategia(g) {
  const dir = inside(baseOf(g), 'strategia');
  const meta = await readJSON(path.join(dir, 'fonti.json'), { fonti: [] });
  const fonti = await Promise.all(meta.fonti.map(async (f) => {
    const testo = await fs.readFile(path.join(dir, `${f.id}.md`), 'utf8').catch(() => '');
    return { ...f, testo, parole: testo.split(/\s+/).filter(Boolean).length };
  }));
  return { fonti, insegnate: (await readJSON(path.join(dir, 'insegnate.json'), {})).data || null };
}
async function aggiungiFonte(g, titolo, tipo, testo, file) {
  const dir = inside(baseOf(g), 'strategia');
  await fs.mkdir(dir, { recursive: true });
  const meta = await readJSON(path.join(dir, 'fonti.json'), { fonti: [] });
  let id = slugify(titolo) || 'fonte';
  for (let n = 2; meta.fonti.some((f) => f.id === id); n++) id = `${slugify(titolo) || 'fonte'}-${n}`;
  const f = { id, titolo: titolo.trim() || 'Senza titolo', tipo, aggiunta: new Date().toISOString(), ...(file ? { file } : {}) };
  await fs.writeFile(path.join(dir, `${id}.md`), testo + '\n');
  meta.fonti.unshift(f);
  await scrivi(path.join(dir, 'fonti.json'), JSON.stringify(meta, null, 2) + '\n');
  await segnaDaApplicare(g, [`strategia/${id}.md`]);   // M44.2: le AI la imparano al prossimo Prova il gioco
  return f;
}

/** E7: cosa lasciare fuori dal pacchetto web di un gioco: gli altri temi e le immagini dei mazzi e dei tabelloni del catalogo che non usa. */
/** M76: le immagini della veste e del materiale scelti in aspetto.json, come percorsi relativi a digital/. Scelta sconosciuta: niente. */
export async function pezziVeste(asp) {
  const dir = path.join(DIGITAL, 'componenti', 'interfacce');
  const veste = ((await readJSON(path.join(dir, 'interfacce.json'), {})).vesti || []).find((v) => v.id === asp.interfaccia);
  const mat = ((await readJSON(path.join(dir, 'materiali.json'), {})).materiali || []).find((m) => m.id === asp.materiale);
  const file = Object.values(veste?.pezzi || {}).flatMap((p) => [p.file, p.file_scuro]).filter(Boolean).map((n) => `${veste.id}/${n}`);
  if (mat) file.push(`materiali/${mat.file}`);
  return [...new Set(file)].filter((n) => existsSync(path.join(dir, n))).map((n) => `componenti/interfacce/${n}`);
}

async function escluseWeb(g) {
  const asp = await readJSON(path.join(baseOf(g), 'digital', 'aspetto.json'), {});
  const temi = new Set([asp.tema, (await readJSON(path.join(baseOf(g), 'digital', 'tema', 'tema.json'), {})).riserva].filter((t) => typeof t === 'string' && t));
  const out = ['test/*', 'strumenti/*', 'componenti/fogli/*'];   // fogli: i disegni interi da cui si ritagliano i pezzi, il gioco non li apre
  for (const e of await listDir(path.join(DIGITAL, 'temi'))) if (e.isDirectory() && !temi.has(e.name)) out.push(`temi/${e.name}/*`);
  const stringhe = (v) => typeof v === 'string' ? [v] : v && typeof v === 'object' ? Object.values(v).flatMap(stringhe) : [];
  for (const [cart, id] of [['mazzi', asp.carte?.mazzo], ['tabelloni', asp.tabellone?.modello]]) {
    const cat = await readJSON(path.join(DIGITAL, 'componenti', cart, `${cart}.json`), {});
    const tenere = new Set(stringhe((cat[cart] || []).find((m) => m.id === id) || {}));
    for (const e of await listDir(path.join(DIGITAL, 'componenti', cart))) if (e.isFile() && IMG.test(e.name) && !tenere.has(e.name)) out.push(`componenti/${cart}/${e.name}`);
    out.push(`componenti/${cart}/anteprime/*`);   // le anteprime servono solo alla dashboard
  }
  // M76: solo la veste e il materiale scelti
  const vesti = new Set(await pezziVeste(asp));
  out.push('componenti/interfacce/strumenti/*', 'componenti/interfacce/prova.html');
  for (const d of await listDir(path.join(DIGITAL, 'componenti', 'interfacce'))) if (d.isDirectory() && d.name !== 'strumenti') {
    const file = (await listDir(path.join(DIGITAL, 'componenti', 'interfacce', d.name))).filter((e) => IMG.test(e.name)).map((e) => `componenti/interfacce/${d.name}/${e.name}`);
    out.push(...(file.some((f) => vesti.has(f)) ? file.filter((f) => !vesti.has(f)) : [`componenti/interfacce/${d.name}/*`]));
  }
  if (asp.audio !== true) out.push('componenti/suoni/*');   // M77: spenti, non pesano
  return out.join(',');
}

/** L'ultima modifica (mtime più recente) dei file sotto le cartelle date, saltando build, .godot e i file del motore che non cambiano il gioco. */
async function ultimaModifica(dirs) {
  let max = 0;
  const giro = async (p) => {
    const st = await fs.stat(p).catch(() => null);
    if (!st) return;
    if (!st.isDirectory()) { max = Math.max(max, st.mtimeMs); return; }
    for (const e of await fs.readdir(p).catch(() => [])) {
      if (['build', '.godot', 'verifica.json', 'anteprima.png'].includes(e) || e.endsWith('.import') || e.endsWith('.uid')) continue;
      await giro(path.join(p, e));
    }
  };
  for (const d of dirs) await giro(d);
  return max;
}

/* ---------- M59.1: motore web unico + gioco come dati ---------- */
const MOTORE_WEB = path.join(DIGITAL, 'build', 'motore');   // digital/build/ ha un .gdignore: Godot non la importa
let _motoreWeb = null;   // un'esportazione del motore alla volta

/** Il motore web senza giochi né catalogo (preset "Web motore"), rifatto solo se il codice del motore è cambiato. */
async function motoreWeb() {
  const fonti = ['nucleo', 'interfaccia', 'fonts', 'export_presets.cfg', 'project.godot', 'componenti/suoni/suoni.json', 'componenti/interfacce/interfacce.json', 'componenti/interfacce/materiali.json'].map((x) => path.join(DIGITAL, x));
  const fresco = async () => { const pck = await fs.stat(path.join(MOTORE_WEB, 'index.pck')).catch(() => null); return Boolean(pck) && ['index.html', 'index.js', 'index.wasm'].every((f) => existsSync(path.join(MOTORE_WEB, f))) && (await ultimaModifica(fonti)) <= pck.mtimeMs + 1000; };
  if (!_motoreWeb && await fresco()) return;   // mentre si esporta il file c'è già ma è a metà: si aspetta
  if (!(await modelliWeb())) throw fail(409, 'Mancano i modelli di esportazione Web di Godot: in Godot, Editor → Gestisci modelli di esportazione → Scarica e installa');
  _motoreWeb ??= inCoda('esportazione', async () => {
    if (await fresco()) return;   // l'esportazione di un gioco cambia per un attimo export_presets.cfg: fuori dalla coda sembrava vecchio
    const exe = await godotBin();
    const consolle = exe.replace(/\.exe$/i, '_console.exe');
    await fs.mkdir(MOTORE_WEB, { recursive: true });
    await fs.writeFile(path.join(DIGITAL, 'build', '.gdignore'), '');
    await esportaIntera(MOTORE_WEB, (indice) => esegui(existsSync(consolle) ? consolle : exe, ['--headless', '--path', DIGITAL, '--export-release', 'Web motore', indice], 600000));
  }).finally(() => { _motoreWeb = null; });
  await _motoreWeb;
}

/** Le immagini del catalogo (componenti/, temi/) che il gioco usa, come percorsi relativi a digital/: il contrario di escluseWeb. */
async function catalogoUsato(g) {
  const asp = await readJSON(path.join(baseOf(g), 'digital', 'aspetto.json'), {});
  const out = new Set();
  const giu = async (dir, rel) => { for (const e of await listDir(dir)) { const r = `${rel}/${e.name}`; if (e.isDirectory()) await giu(path.join(dir, e.name), r); else if (IMG.test(e.name)) out.add(r); } };
  const temi = [asp.tema, (await readJSON(path.join(baseOf(g), 'digital', 'tema', 'tema.json'), {})).riserva].filter((t) => typeof t === 'string' && t && t !== 'su-misura');
  for (const t of temi) {
    // solo ciò che il tavolo legge (ambiente, dorso, plancia, ritagli/): i fogli interi da cui nascono i ritagli restano fuori
    for (const e of await listDir(path.join(DIGITAL, 'temi', t))) if (e.isFile() && /^(ambiente|dorso|plancia)\./i.test(e.name)) out.add(`temi/${t}/${e.name}`);
    await giu(path.join(DIGITAL, 'temi', t, 'ritagli'), `temi/${t}/ritagli`);
  }
  const stringhe = (v) => typeof v === 'string' ? [v] : v && typeof v === 'object' ? Object.values(v).flatMap(stringhe) : [];
  for (const [cart, id] of [['mazzi', asp.carte?.mazzo], ['tabelloni', asp.tabellone?.modello]]) {
    const cat = await readJSON(path.join(DIGITAL, 'componenti', cart, `${cart}.json`), {});
    for (const n of stringhe((cat[cart] || []).find((m) => m.id === id) || {})) if (IMG.test(n) && existsSync(path.join(DIGITAL, 'componenti', cart, n))) out.add(`componenti/${cart}/${n}`);
  }
  for (const f of await pezziVeste(asp)) out.add(f);
  // M82.5: i caratteri di Godot per la pagina leggera, che non ha quelli dentro il motore
  if (CARATTERI_CARTE[asp.carte?.stile]) out.add(`fonts/${CARATTERI_CARTE[asp.carte.stile]}.woff2`);
  if (asp.tema || asp.interfaccia) for (const p of [400, 600]) out.add(`fonts/schibsted-grotesk-latin-${p}-normal.woff2`);
  for (const [scelta, catalogo] of [[asp.interfaccia, 'interfacce'], [asp.materiale, 'materiali']]) if (scelta && existsSync(path.join(DIGITAL, 'componenti', 'interfacce', `${catalogo}.json`))) out.add(`componenti/interfacce/${catalogo}.json`);
  // M77: i suoni, solo se il designer li ha accesi
  // M82.5: la pagina leggera legge il catalogo dal pacchetto, e l'm4a dove Safari non legge l'ogg
  if (asp.audio === true) for (const n of stringhe((await readJSON(path.join(DIGITAL, 'componenti', 'suoni', 'suoni.json'), {})).suoni || {})) if (/^[\w-]+\.ogg$/i.test(n) && existsSync(path.join(DIGITAL, 'componenti', 'suoni', n))) for (const f of [n, n.replace(/ogg$/i, 'm4a'), 'suoni.json']) if (existsSync(path.join(DIGITAL, 'componenti', 'suoni', f))) out.add(`componenti/suoni/${f}`);
  // ogni altro "res://componenti/…" o "res://temi/…" scritto a mano nelle regole o nell'aspetto
  const testo = (await Promise.all(['regole.gd', 'aspetto.json'].map((x) => fs.readFile(path.join(baseOf(g), 'digital', x), 'utf8').catch(() => '')))).join('\n');
  // M59.1b: pezzi (miniature 2D) e modelli 3D per nome: ogni parola tra virgolette nelle regole e nell'aspetto (e nel
  // nucleo delle caselle, se il gioco lo estende), più il modello 3D delle forme semplici (FORMA_3D di tavolo.gd)
  const nucleo = /extends\s+"res:\/\/nucleo\/caselle\.gd"/.test(testo) ? await fs.readFile(path.join(DIGITAL, 'nucleo', 'caselle.gd'), 'utf8').catch(() => '') : '';
  const parole = new Set([...(testo + nucleo).matchAll(/"([a-z0-9_-]+)"/gi)].map((m) => m[1].toLowerCase()));
  const forma3d = Object.fromEntries([...((await readText(path.join(DIGITAL, 'interfaccia', 'tavolo.gd'))).match(/const FORMA_3D := \{([^}]*)\}/)?.[1] || '').matchAll(/"([^"]+)":\s*"([^"]+)"/g)].map((m) => [m[1], m[2]]));
  for (const w of [...parole]) if (forma3d[w]) parole.add(forma3d[w]);
  for (const w of parole) for (const rel of [`componenti/pezzi/${w}.png`, `componenti/modelli3d/${w}.glb`]) if (existsSync(path.join(DIGITAL, rel))) out.add(rel);
  for (const m of testo.matchAll(/res:\/\/((?:componenti|temi)\/[^"'\s]+\.(?:png|jpe?g|webp|svg))/gi)) if (existsSync(path.join(DIGITAL, m[1])) && !m[1].includes('..')) out.add(m[1]);
  return [...out];
}

/** Quanto larga serve un'immagine nel pacchetto: carte e pezzi si vedono al più a tutto schermo su un telefono. Mappe, tabelloni e il resto
 *  restano fino a 2048. Le vesti non si restringono: i margini delle nove parti sono in pixel (2048 = solo quelle enormi, come prima). */
export const misuraWeb = (rel) => (/^res\/componenti\/interfacce\//.test(rel) ? { oltre: 200 * 1024, larga: 2048 }
  : { oltre: 40 * 1024, larga: /(^immagini\/carte|\/mazzi|\/ritagli|\/pezzi)\/(?!pagine\/)/.test(rel) ? 1024 : 2048 });

/** Il pacchetto del gioco per il motore web: {gioco, file: {percorso: base64}}, con i file di digital/giochi/<g>/ e le
 *  immagini del catalogo in res/<percorso>. Le immagini diventano webp a misura di schermo (misuraWeb), se pesano meno (stesso nome:
 *  Stile.texture riconosce il formato dai byte). */
const conPacchetto = (g, poi) => inCoda(`copia:${g}`, async () => poi(await pacchettoDigitalOra(g)));   // nella coda della copia: la legge mentre nessuno la cambia
export const pacchettoDigital = (g) => conPacchetto(g, (p) => p);
async function pacchettoDigitalOra(g) {
  if (g !== 'briscola') await copiaDigitalOra(g);
  const voci = [];   // [percorso nel pacchetto, file sul disco]
  const giu = async (dir, rel) => { for (const e of await listDir(dir)) { const r = rel ? `${rel}/${e.name}` : e.name; if (e.isDirectory()) await giu(path.join(dir, e.name), r); else if (!/\.(import|uid)$/i.test(e.name)) voci.push([r, path.join(dir, e.name)]); } };
  await giu(path.join(DIGITAL, 'giochi', g), '');
  for (const rel of await catalogoUsato(g)) voci.push([`res/${rel}`, path.join(DIGITAL, rel)]);
  // le webp restano tra le miniature: al pacchetto dopo si rifanno solo quelle delle immagini cambiate
  const ridotte = new Map(), daFare = [];
  await fs.mkdir(MINIATURE, { recursive: true });
  for (const [rel, src] of voci) if (/\.(png|jpe?g)$/i.test(rel)) {
    const { oltre, larga } = misuraWeb(rel), st = await fs.stat(src);
    if (st.size <= oltre) continue;
    const dst = fileMiniatura(src, larga);
    ridotte.set(rel, dst);
    if (((await fs.stat(dst).catch(() => null))?.mtimeMs || 0) < st.mtimeMs) daFare.push([src, dst, larga]);
  }
  if (daFare.length) {
    const lista = path.join(MINIATURE, `pacchetto-${g}.json`);
    await scrivi(lista, JSON.stringify(daFare));
    const exe = await godotBin();
    const consolle = exe.replace(/\.exe$/i, '_console.exe');
    await esegui(existsSync(consolle) ? consolle : exe, ['--headless', '--path', DIGITAL, '-s', path.join(ROOT, 'dashboard', 'strumenti', 'miniature.gd'), '--', lista], 300000);
    await fs.rm(lista, { force: true });
  }
  const file = {};
  for (const [rel, src] of voci) {
    const st = await fs.stat(src), w = ridotte.get(rel), sw = w ? await fs.stat(w).catch(() => null) : null;
    file[rel] = (await fs.readFile(sw && sw.mtimeMs >= st.mtimeMs && sw.size < st.size ? w : src)).toString('base64');
  }
  const out = path.join(baseOf(g), 'digital', 'build', 'pacchetto.json');
  // M82.2: la versione del gioco nel pacchetto: due giocatori di una stanza online devono avere la stessa (stanze.mjs)
  const versione = createHash('sha1').update(JSON.stringify(Object.keys(file).sort().map((k) => [k, file[k]]))).digest('hex').slice(0, 12);
  const testo = JSON.stringify({ gioco: g, versione, file });
  await fs.mkdir(path.dirname(out), { recursive: true });   // il primo link di un gioco mai aperto sul web
  await scrivi(out, testo);
  await segnaFattaQui(g, 'pacchetto.json');
  const fatto = { byte: Buffer.byteLength(testo), file: voci.length };
  return fatto;
}

/** La copertina della pagina di arrivo: quella del gioco, poi l'ambiente del tema; null se non c'è. */
async function copertinaArrivo(g) {
  const dir = baseOf(g), c = await firstImage(dir, 'asset/finali', 'asset/caricate');
  if (c) return path.join(dir, c);
  const tema = String((await readJSON(path.join(dir, 'digital', 'aspetto.json'), {})).tema || '');
  const amb = SLUG.test(tema) ? path.join(DIGITAL, 'temi', tema, 'ambiente.png') : '';
  return amb && existsSync(amb) ? amb : null;
}

/** M57.8c: le collezioni di carte del progetto (_mazzo.json) e quelle messe nel mazzo della Digital (aspetto.json › tavolo.collezioni). */
async function collezioniMazzo(g) {
  const m = await readJSON(path.join(baseOf(g), 'asset', 'carte', '_mazzo.json'), {});
  const collezioni = (Array.isArray(m.collezioni) ? m.collezioni : []).filter((c) => SLUG_COLL.test(String(c?.id || '')) && (c.componente || 'carte') === 'carte').map((c) => ({ id: c.id, nome: String(c.nome || 'Collezione') }));
  if (!collezioni.length) return {};
  const t = (await readJSON(path.join(baseOf(g), 'digital', 'aspetto.json'), {})).tavolo;
  return { collezioni, nel_mazzo: Array.isArray(t?.collezioni) ? t.collezioni.map(String) : [] };
}

/* ---------- M60: vetrina del gioco e controllo prima del catalogo ---------- */
// i generi del catalogo della landing (src/catalogo.json sul ramo landing): stesse chiavi, così le schede coincidono
const GENERI = [['coop', 'Cooperativo'], ['gest', 'Gestionale'], ['fam', 'Famiglia'], ['party', 'Party e deduzione'], ['strat', 'Strategico'], ['carte', 'Duello di carte'], ['esp', 'Esplorazione']];
const VETRINA_VUOTA = { visibilita: 'privato', genere: '', stato: 'proto' };

/** Le immagini della vetrina, relative al gioco: l'anteprima di una partita (anteprimaDigital) e quelle caricate in vetrina/. */
async function schermateVetrina(g) {
  const dir = baseOf(g);
  const scelta = (await readJSON(path.join(dir, 'gioco.json'), {})).vetrina?.copertina;
  const caricate = (await listDir(path.join(dir, 'vetrina'))).filter((e) => e.isFile() && IMG.test(e.name)).map((e) => `vetrina/${e.name}`).filter((x) => x !== scelta).sort();
  return [...(existsSync(path.join(dir, 'digital', 'anteprima.png')) ? ['digital/anteprima.png'] : []), ...caricate].slice(0, 6);
}

/** La copertina scelta in vetrina (un'immagine in vetrina/), se no quella della pagina di arrivo. */
const COPERTINA_SCELTA = /^vetrina\/[^/\\]+\.(png|jpe?g|webp)$/i;
async function copertinaVetrina(g) {
  const scelta = (await readJSON(path.join(baseOf(g), 'gioco.json'), {})).vetrina?.copertina;
  return COPERTINA_SCELTA.test(scelta || '') && existsSync(path.join(baseOf(g), scelta)) ? path.join(baseOf(g), scelta) : copertinaArrivo(g);
}

async function vetrina(g) {
  const dir = baseOf(g), s = await readJSON(path.join(dir, 'gioco.json'), null);
  if (!s) throw fail(404, 'Scheda del gioco non trovata');
  return { gioco: g, nome: s.nome || g, pitch: s.pitch || '', tipo: s.tipo || '', giocatori: s.giocatori || null, durata_minuti: Number(s.durata_minuti) || 0,
    eta_minima: Number(s.eta_minima) || 0, meccaniche: Array.isArray(s.meccaniche) ? s.meccaniche.map(String) : [], stato_gioco: s.stato || 'idea',
    vetrina: { ...VETRINA_VUOTA, ...(s.vetrina || {}) }, generi: GENERI, copertina: Boolean(await copertinaVetrina(g)), schermate: await schermateVetrina(g),
    controllo: await readJSON(path.join(dir, 'digital', 'controllo.json'), null) };
}

/** M60.6: le voci del controllo prima del catalogo. Testi e immagini dalla scheda; poi il simulatore fa giocare l'AI
 *  (simula.gd con --partite 1: una partita a mosse casuali e poi quelle con l'AI). Due finite = almeno una con l'AI è arrivata in fondo. */
const controlloInCorso = new Map();
function controlloCatalogo(g) {
  baseOf(g);
  if (!controlloInCorso.has(g)) controlloInCorso.set(g, faiControllo(g).finally(() => controlloInCorso.delete(g)));
  return controlloInCorso.get(g);   // due clic di fila: un solo Godot
}
async function faiControllo(g) {
  const v = await vetrina(g), gi = v.giocatori || {};
  const voci = [
    { id: 'nome', testo: 'Il nome del gioco', ok: Boolean(v.nome && v.nome !== g) },
    { id: 'descrizione', testo: 'Una descrizione di almeno una frase', ok: v.pitch.trim().length >= 20 },
    { id: 'giocatori', testo: 'Quanti giocatori', ok: Number(gi.min) >= 1 && Number(gi.max) >= Number(gi.min) },
    { id: 'durata', testo: 'La durata', ok: v.durata_minuti > 0 },
    { id: 'eta', testo: "L'età minima", ok: v.eta_minima > 0 },
    { id: 'meccaniche', testo: 'Almeno una meccanica', ok: v.meccaniche.length > 0 },
    { id: 'copertina', testo: 'La copertina', ok: v.copertina, ...(v.copertina ? {} : { nota: "Caricala nella sezione Asset del gioco" }) },
    { id: 'schermate', testo: 'Almeno una schermata', ok: v.schermate.length > 0 },
  ];
  const partita = { id: 'partita', testo: "L'AI gioca una partita fino alla fine", ok: false };
  let versione = '';
  if (!existsSync(path.join(baseOf(g), 'digital', 'regole.gd'))) partita.nota = 'Il gioco non ha ancora la versione digitale';
  else {
    await copiaDigital(g);
    versione = await improntaCopia(g);
    const exe = await godotBin();
    if (!exe) throw fail(404, 'Godot non trovato');
    const consolle = exe.replace(/\.exe$/i, '_console.exe'), bin = existsSync(consolle) ? consolle : exe;
    const r = await esegui(bin, ['--headless', '--path', DIGITAL, '-s', 'res://test/simula.gd', '--', '--gioco', g, '--partite', '1', '--secondi', '150'], 240000);
    const riga = r.testo.split('\n').find((l) => l.startsWith('RISULTATO '));
    const ris = riga ? JSON.parse(riga.slice(10))[g] : null;
    partita.ok = Boolean(ris) && ris.errori.length === 0 && ris.finite >= 2;
    partita.nota = !ris ? 'Il simulatore non ha finito in tempo'
      : ris.errori.length ? ris.errori[0]
      : ris.finite < 2 ? "L'AI non è arrivata alla fine nel tempo massimo"
      : `Finita in ${ris.mosse_medie} mosse in media`;
  }
  voci.push(partita);
  const esito = { data: new Date().toISOString(), ok: voci.every((x) => x.ok), voci, versione };
  await fs.mkdir(path.join(baseOf(g), 'digital'), { recursive: true });
  await scrivi(path.join(baseOf(g), 'digital', 'controllo.json'), JSON.stringify(esito, null, 2) + '\n');
  return esito;
}

/** L'impronta della copia del gioco (digital/giochi/<g>/): dice se il gioco è cambiato dall'ultimo controllo. */
async function improntaCopia(g) {
  const dir = path.join(DIGITAL, 'giochi', g), h = createHash('sha256');
  const file = (await fs.readdir(dir, { recursive: true, withFileTypes: true }).catch(() => [])).filter((e) => e.isFile() && !/\.(import|uid)$|^personas\.json$/i.test(e.name))
    .map((e) => path.join(e.parentPath, e.name)).sort();
  for (const f of file) h.update(path.relative(dir, f).replaceAll('\\', '/') + '\0').update(await fs.readFile(f)).update('\0');
  return h.digest('hex').slice(0, 32);
}



/** La versione web è vecchia se è più vecchia del gioco (regole, aspetto, asset) o del codice del motore (nucleo, interfaccia, font, tema del gioco). */
async function statoWeb(g) {
  const pck = await fs.stat(path.join(baseOf(g), 'digital', 'build', 'web', 'index.pck')).catch(() => null)
    || await fs.stat(path.join(baseOf(g), 'digital', 'build', 'web', 'index.html')).catch(() => null);
  if (!pck) return { web_data: null, web_vecchia: false };
  const aspetto = await readJSON(path.join(baseOf(g), 'digital', 'aspetto.json'), {});
  const tema = typeof aspetto.tema === 'string' && aspetto.tema && aspetto.tema !== 'su-misura' ? [path.join(DIGITAL, 'temi', aspetto.tema)] : [];
  const fonti = [path.join(baseOf(g), 'digital'), path.join(baseOf(g), 'regole-brevi.json'), path.join(baseOf(g), 'regolamento.md'), ...['nucleo', 'interfaccia', 'fonts', 'export_presets.cfg', 'project.godot'].map((x) => path.join(DIGITAL, x)), ...tema];
  return { web_data: new Date(pck.mtimeMs).toISOString(), web_vecchia: (await ultimaModifica(fonti)) > pck.mtimeMs + 1000 };
}

/** M59.9: in /gioca/<g>/?schermo=intero il primo tocco (o tasto) chiede lo schermo intero, che il browser concede solo da
 *  un gesto; in alto a destra un tasto lo toglie e lo rimette (anche Esc esce). Il gioco Godot non cambia. */
const SCHERMO_INTERO = `<style>#tabula-fs{position:fixed;top:12px;right:12px;z-index:9;width:44px;height:44px;border-radius:22px;border:0;background:rgba(11,11,12,.72);color:#fff;display:grid;place-items:center;cursor:pointer}#tabula-fs:focus-visible{outline:2px solid #5EE0B4;outline-offset:2px}</style>
<script>(()=>{const ic=d=>'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="square" aria-hidden="true"><path d="'+(d?'M9 4v5H4 M15 4v5h5 M20 15h-5v5 M4 15h5v5':'M4 9V4h5 M15 4h5v5 M20 15v5h-5 M9 20H4v-5')+'"/></svg>';
const entra=()=>document.documentElement.requestFullscreen?.().catch(()=>{});let primo=true;
const al=e=>{if(e.target.closest?.('#tabula-fs'))return;if(primo){primo=false;if(!document.fullscreenElement)entra();}};addEventListener('pointerdown',al,true);addEventListener('keydown',al,true);
addEventListener('DOMContentLoaded',()=>{const b=document.createElement('button');b.id='tabula-fs';document.body.appendChild(b);
const agg=()=>{const on=!!document.fullscreenElement,t=on?'Esci dallo schermo intero (Esc)':'Schermo intero';b.innerHTML=ic(on);b.title=t;b.setAttribute('aria-label',t);};
b.addEventListener('click',()=>document.fullscreenElement?document.exitFullscreen():entra());
document.addEventListener('fullscreenchange',agg);agg();});})();</script>`;

const _esportazioni = new Map();   // un'esportazione per gioco alla volta: chi arriva dopo aspetta la stessa
/** La versione web aggiornata: se manca o è più vecchia delle modifiche, si riesporta da sola. */
async function webAggiornata(g) {
  await breveVisto(g).catch(() => {});
  return webPronta(g);
}
async function webPronta(g) {
  const prima = await statoWeb(g);
  const presente = existsSync(path.join(baseOf(g), 'digital', 'build', 'web', 'index.html'));
  if (presente && !prima.web_vecchia && await fattaQui(g, 'web')) return { link: `/gioca/${g}/`, ...prima, rifatta: false };
  if (!_esportazioni.has(g)) _esportazioni.set(g, esportaDigital(g).finally(() => _esportazioni.delete(g)));
  await _esportazioni.get(g);
  return { link: `/gioca/${g}/`, ...(await statoWeb(g)), rifatta: true };
}

async function godotBin() {
  if (process.env.GODOT_BIN && existsSync(process.env.GODOT_BIN)) return process.env.GODOT_BIN;
  const dir = path.join(process.env.LOCALAPPDATA || '', 'Programs', 'Godot');
  const exe = (await listDir(dir)).map((e) => e.name).filter((n) => /^Godot_v4.*win64\.exe$/i.test(n)).sort().pop();
  return exe ? path.join(dir, exe) : null;
}

/* ---------- risparmio token e stili di risposta ---------- */
// Livelli di risparmio e stili delle risposte.
const RISPARMIO = {
  off: '',
  poco: 'Risparmio token, livello poco. In chat niente riempitivi, cortesie, preamboli o esitazioni. Frasi complete ma strette. Non ripetere cose già dette.',
  tanto: 'Risparmio token, livello tanto. In chat scrivi compresso: togli articoli e riempitivi, frasi brevi anche spezzate, sinonimi corti, una idea per frase. Numeri, nomi e termini di gioco esatti. Non togliere mai "non", "mai", "solo".',
  tantissimo: 'Risparmio token, livello tantissimo. In chat massima compressione, parli come un cavernicolo: frammenti, una parola quando basta, ogni fatto una volta sola, nessuna parola in più. Non togliere mai "non", "mai", "solo": cambierebbero il senso.',
};
const STILI = {
  passi: 'Stile passo dopo passo (per chi perde il filo facilmente): la prima riga è la prossima cosa da fare o la domanda; i lavori in più passi vanno numerati, un passo per riga; ricorda in una riga a che punto siamo; niente divagazioni (un tema alla volta, gli altri come domanda finale); chiudi con una sola azione concreta.',
  minimo: 'Stile minimo indispensabile: proponi la regola più semplice che risolve il problema; niente meccaniche, eccezioni, componenti o varianti che il designer non ha chiesto; togliere batte aggiungere; se lasci fuori qualcosa dillo in una riga.',
};
const CONFINE = 'La compressione e gli stili valgono solo per i messaggi in chat. I file del gioco (regolamento, meccaniche, memoria, materiali, pitch) si scrivono sempre in italiano normale e completo.';
const MODELLI = ['', 'fable', 'opus', 'sonnet', 'haiku']; // alias di Claude Code: puntano sempre all'ultima versione
const EFFORT = ['', 'low', 'medium', 'high', 'xhigh', 'max'];
const IMPOSTAZIONI = path.join(ROOT, 'dashboard', 'impostazioni.json');
const DEFAULT = { risparmio: 'off', stili: { passi: false, minimo: false }, modello: '', effort: '', ...(CON_SUONI ? { suoni: false } : {}) };
async function impostazioni() { return { ...DEFAULT, ...(await readJSON(IMPOSTAZIONI, {})) }; }

/* ---------- Richiesta 21: il tema su misura (giochi/<g>/digital/tema/) ---------- */
const temaDir = (g) => path.join(baseOf(g), 'digital', 'tema');
async function fileTema(g, tipo) {
  for (const e of ['png', 'jpg', 'jpeg']) { const p = path.join(temaDir(g), `${tipo}.${e}`); if (existsSync(p)) return p; }
  return null;
}
async function togliFileTema(g, tipo) {
  for (const e of ['png', 'jpg', 'jpeg']) await fs.rm(path.join(temaDir(g), `${tipo}.${e}`), { force: true });
}

/** Le 5 righe dell'Asset 2D: stato (da fare · in generazione · da approvare · approvato · errore), file, prompt composto
 *  (mai riscritto: digital/temi/prompt.mjs), "attesa" finché l'ambiente non è approvato, i ritagli di terreni e segnalini. */
export async function statoTema(g) {
  const dir = temaDir(g);
  const voce = await readJSON(path.join(dir, 'tema.json'), null);
  if (!voce) return { voce: null, righe: [], errori: [], completi: 0 };
  const errori = controllaVoce(voce);
  const stati = await readJSON(path.join(dir, 'stato.json'), {});
  const amb = await fileTema(g, 'ambiente');
  const ambOk = Boolean(amb) && (stati.ambiente?.stato || 'approvato') === 'approvato';
  const righe = [];
  for (const tipo of TIPI_TEMA) {
    const f = await fileTema(g, tipo);
    const s = stati[tipo] || {};
    let stato = s.stato === 'in generazione' || s.stato === 'errore' ? s.stato : f ? (s.stato === 'da approvare' ? 'da approvare' : 'approvato') : 'da fare';
    const ritagli = ['terreni', 'segnalini'].includes(tipo) && stato === 'approvato'
      ? (voce[tipo] || []).map((c) => ({ nome: String(c[0]), file: `digital/tema/ritagli/${tipo}-${c[0]}.png` })).filter((r) => existsSync(path.join(baseOf(g), r.file))) : [];
    righe.push({ tipo, formato: FORMATI_TEMA[tipo], stato, errore: s.errore || '', attesa: tipo !== 'ambiente' && !ambOk,
      file: f ? path.relative(baseOf(g), f).split(path.sep).join('/') : '', v: f ? Math.round((await fs.stat(f)).mtimeMs) : 0,
      prompt: errori.length ? '' : promptTema(voce, tipo, { riferimento: tipo !== 'ambiente' }), ritagli });
  }
  const catalogo = (await readJSON(path.join(DIGITAL, 'temi', 'temi.json'), { temi: [] })).temi || [];
  const r = catalogo.find((t) => t.id === voce.riserva);
  const aspetto = await readJSON(path.join(baseOf(g), 'digital', 'aspetto.json'), {});
  return { voce, errori, righe, riserva: r ? { id: r.id, nome: r.nome } : null, completi: righe.filter((x) => x.stato === 'approvato').length, in_uso: aspetto.tema === 'su-misura' };
}

/** Approvata: per terreni e segnalini ritaglia.gd ritaglia gli 8 riquadri; se non li trova, la riga va in errore. */
async function approvaTema(g, tipo) {
  if (!TIPI_TEMA.includes(tipo)) throw fail(400, 'Tipo di immagine del tema non valido');
  if (!(await fileTema(g, tipo))) throw fail(404, 'Non c\'è ancora un\'immagine da approvare');
  const statoFile = path.join(temaDir(g), 'stato.json');
  const stati = await readJSON(statoFile, {});
  stati[tipo] = { ...(stati[tipo] || {}), stato: 'approvato', errore: '' };
  if (['terreni', 'segnalini'].includes(tipo)) {
    const errore = await ritagliaTema(g, tipo);
    if (errore) stati[tipo] = { ...stati[tipo], stato: 'errore', errore };
  }
  await scrivi(statoFile, JSON.stringify(stati, null, 1) + '\n');
  return statoTema(g);
}

/** ritaglia.gd sulla cartella del tema del gioco: "" se va bene, altrimenti il messaggio per il designer. */
async function ritagliaTema(g, tipo) {
  const godot = await godotBin();
  if (!godot) return 'non trovo Godot per ritagliare il foglio';
  // i ritagli di un foglio precedente non devono restare se questo non si ritaglia
  for (const e of await listDir(path.join(temaDir(g), 'ritagli'))) if (e.name.startsWith(`${tipo}-`)) await fs.rm(path.join(temaDir(g), 'ritagli', e.name), { force: true });
  return new Promise((resolve) => {
    execFile(godot, ['--headless', '--path', DIGITAL, '-s', 'res://temi/ritaglia.gd', '--', '--cartella', temaDir(g), tipo], { timeout: 120000, windowsHide: true }, (err, stdout, stderr) => {
      const riga = String(stderr).split('\n').find((l) => l.startsWith('ERRORE'));
      if (!err && !riga) return resolve('');
      resolve(/riquadri/.test(riga || '') ? 'non trovo 8 riquadri: rifai il foglio o caricane un altro' : (riga || String(err?.message || 'ritaglio non riuscito')).replace(/^ERRORE [a-z]+: /, ''));
    });
  });
}

const correzioniTema = new Set();
async function correggiTema(g) {
  const voce = await readJSON(path.join(temaDir(g), 'tema.json'), null);
  const errori = voce ? controllaVoce(voce) : ['tema.json illeggibile'];
  if (!errori.length) return;
  correzioniTema.add(g);
  try {
    await chatInterna(g, `Il controllo di digital/tema/tema.json ha trovato questi errori: ${errori.join('; ')}. Correggi tema.json (campi e formato in conoscenza/tema-su-misura.md), senza domande.`, '', () => {}, 'tema');
  } finally { correzioniTema.delete(g); }
}

/** Il bridge Gemini (strumenti/gemini/gemini.mjs): una chiamata, l'ultima riga JSON di stdout ({files, chat}). */
function chiamaGemini(args, funzione) {
  geminiOccupato = true;
  if (ONLINE) return immagineOnline(args, funzione).finally(() => { geminiOccupato = false; });
  return new Promise((resolve, reject) => {
    execFile(process.execPath, args, { cwd: path.join(ROOT, 'strumenti', 'gemini'), timeout: 6 * 60 * 1000, windowsHide: true, maxBuffer: 4 << 20 }, (err, stdout, stderr) => {
      const riga = String(stdout).trim().split('\n').reverse().find((l) => l.startsWith('{'));
      if (riga) return resolve(JSON.parse(riga));
      const msg = String(stderr || err?.message || '').trim();
      reject(fail(502, /loggat|login/i.test(msg) ? 'Gemini non è collegato: una volta sola, in strumenti/gemini, esegui «node gemini.mjs login» ed entra con l\'account AI Pro.' : /profil|in use|already/i.test(msg) ? 'Il browser di Gemini è già aperto da un\'altra sessione: chiudilo e riprova.' : `Gemini non ha risposto: ${msg.slice(-300) || 'errore sconosciuto'}`));
    });
  }).finally(() => { geminiOccupato = false; });
}

async function leggiLibreria() { return readJSON(path.join(LIBRERIA, 'indice.json'), { voci: [] }); }
const scriviIndice = (lib) => scrivi(path.join(LIBRERIA, 'indice.json'), JSON.stringify(lib, null, 1) + '\n');

/** Le voci con "usato_in" ricavato dai giochi (da_libreria in aspetto.json e nella bozza dell'editor, anche dentro i
 *  contenitori aggiunti): così conta anche quello che scrive la chat. "mancante" se voce.json non c'è più. */
async function vociConUso() {
  const { voci } = await leggiLibreria();
  const uso = {};
  for (const e of await listDir(GIOCHI)) {
    if (!e.isDirectory() || !SLUG.test(e.name)) continue;
    const d = path.join(GIOCHI, e.name);
    const a = await readJSON(path.join(d, 'digital', 'aspetto.json'), {});
    const b = await readJSON(path.join(d, 'caselle-bozza.json'), {});
    const refs = [...Object.values(a.da_libreria || {}), b.da_libreria, ...(b.contenitori || []).map((k) => k.da_libreria)].filter((r) => r?.id);
    for (const r of refs) (uso[`${r.tipo}/${r.id}`] ||= new Set()).add(e.name);
  }
  // voci di M16: "descrizione" era il riassunto calcolato
  return voci.map((v) => ({ ...v, riassunto: v.riassunto ?? v.descrizione ?? '', descrizione: v.riassunto === undefined ? '' : (v.descrizione || ''), tag: v.tag || [], usato_in: [...(uso[`${v.tipo}/${v.id}`] || [])], mancante: !existsSync(path.join(LIBRERIA, v.file)) }));
}

/** Il contenuto di un tipo di asset preso da un gioco, con il riassunto ("32 regioni · 5 gruppi") e l'anteprima. */
async function contenutoDaGioco(g, tipo, contenitore = '') {
  const aspetto = await readJSON(path.join(baseOf(g), 'digital', 'aspetto.json'), {});
  if (tipo === 'mappa') {
    let b = await readJSON(path.join(baseOf(g), 'caselle-bozza.json'), null) || (Array.isArray(aspetto.caselle) ? aspettoInBozza(aspetto) : null);
    if (!b) throw fail(404, 'Questo gioco non ha ancora una mappa');
    if (contenitore && b.contenitori.some((k) => k.id === contenitore)) {
      // solo il contenitore attivo (tabellone o plancia), con le sue caselle, tratte e percorsi
      const ids = new Set(b.caselle.filter((c) => (c.contenitore || 'tabellone') === contenitore).map((c) => c.id));
      b = { ...b, contenitori: b.contenitori.filter((k) => k.id === contenitore), caselle: b.caselle.filter((c) => ids.has(c.id)), tratte: (b.tratte || []).filter((t) => ids.has(t.da) && ids.has(t.a)), percorsi: (b.percorsi || []).filter((p) => p.caselle.every((c) => ids.has(c))) };
    }
    const { da_libreria, modificata, applicata, ...contenuto } = b;
    return { contenuto, riassunto: riassuntoMappa(contenuto), anteprima: '' };
  }
  if (tipo === 'mazzo') {
    if (!aspetto.carte) throw fail(404, 'Questo gioco non ha ancora un mazzo');
    const c = aspetto.carte;
    const r = [c.semi?.length && `${c.semi.length} semi`, Array.isArray(c.valori) && `${c.valori.length} valori`, c.stile && `stile ${c.stile}`].filter(Boolean).join(' · ');
    return { contenuto: c, riassunto: c.mazzo ? `dal mazzo ${c.mazzo}` : r || 'mazzo su misura', anteprima: c.mazzo ? `/componenti/mazzi/anteprime/${c.mazzo}.png` : '' };
  }
  if (tipo === 'plancia') {
    const contenuto = { plance: aspetto.plance, zone: (aspetto.zone || []).filter((z) => z.tipo === 'plancia') };
    if (!contenuto.plance && !contenuto.zone.length) throw fail(404, 'Questo gioco non ha ancora una plancia');
    return { contenuto, riassunto: [contenuto.plance?.stile && `stile ${contenuto.plance.stile}`, contenuto.zone.length && `${contenuto.zone.length} zone`].filter(Boolean).join(' · ') || 'plancia', anteprima: contenuto.plance?.stile ? `/componenti/plance/${contenuto.plance.stile}.png` : '' };
  }
  if (!aspetto.tema) throw fail(404, 'Questo gioco non ha ancora un tema');
  // shortcut: il tema su misura (richiesta 21) salverà anche le sue immagini; per ora l'id del tema del catalogo
  return { contenuto: { tema: aspetto.tema }, riassunto: `tema ${aspetto.tema}`, anteprima: `/temi/${aspetto.tema}/ambiente.png` };
}

/** M19.2: un tabellone del catalogo come bozza dell'editor: la base illustrata come fondo e un rettangolo per ogni spazio
 *  descritto (per tipo, in righe). Le posizioni sono indicative: il designer le sposta sulla base. */
/* M58.2: le colonne Scelta del mazzo arrivano alla Digital (formato in contesto/digital.md): il valore su ogni carta, le opzioni coi colori alla radice */
const CHIAVI_DI_BASE = new Set(['id', 'nome', 'immagine', 'copie', 'costo', 'costo_numero', 'testo', 'tipo', 'retro', 'attacco', 'difesa', 'opzioni']);
const COLORI_SCELTA = ['#DCE4F7', '#F6DDD6', '#DDEFE3', '#F5EBCB', '#EADFF5', '#D8EEF0', '#F2DCE8', '#E4E4E4'];   // come in public/foglio.js
const colonneScelta = (campi) => (Array.isArray(campi) ? campi : []).filter((c) => c?.tipo === 'elenco' && !CHIAVI_DI_BASE.has(c.k));
/** M57.7: formati delle carte (archetipi.js FORMATI) e misure personalizzate in mm; id delle collezioni. */
const FORMATO_OK = (x) => ['poker', 'tarocco', 'orizzontale', 'bridge', 'mini', 'quadrata', 'grande', 'a4', 'a4-o', 'a5', 'a5-o', 'plancia-q', 'tappetino', 'a3', 'a3-o', 'mezzo', 'mezzo-v', 'striscia', 'bordo-a4', 'bordo-q'].includes(x) || /^mm:\d{2,4}x\d{2,4}$/.test(String(x ?? ''));
/** M57.8b: le aree di una plancia, un tappetino o un segnapunti in carte.json (contratto in contesto/digital.md) */
const COMP_OGGETTO = ['plancia', 'tappetino', 'segnapunti'];
const numMm = (v, a = -1000, b = 2000) => Math.max(a, Math.min(b, Math.round((Number(v) || 0) * 10) / 10));
const intra = (v, a, b, d) => (v !== '' && v != null && Number.isFinite(Number(v)) ? Math.max(a, Math.min(b, Math.round(Number(v)))) : d);
const tra = (v, L, d) => (L.includes(v) ? v : d);
const HEX6 = /^#[0-9a-fA-F]{6}$/;
const pulisciArea = (a) => {
  if (!a || !['zona', 'tracciato', 'spazio'].includes(a.tipo)) return null;
  const o = { tipo: a.tipo, nome: String(a.nome || '').slice(0, 60), x: numMm(a.x), y: numMm(a.y), w: numMm(a.w, 0), h: numMm(a.h, 0) };
  if (a.tipo === 'zona') Object.assign(o, { per: tra(a.per, ['carte', 'segnalini'], 'carte'), disposizione: tra(a.disposizione, ['pila', 'fila', 'ventaglio', 'griglia'], 'pila'), di: tra(a.di, ['tutti', 'giocatore'], 'tutti'), max: intra(a.max, 0, 999, 0), coperte: Boolean(a.coperte) },
    ['mazzo', 'scarti', 'comune', 'giocatore'].includes(a.ruolo) ? { ruolo: a.ruolo } : {});
  if (a.tipo === 'tracciato') Object.assign(o, { forma: tra(a.forma, ['linea', 'bordo', 'serpentina'], 'linea'), da: intra(a.da, -999, 999, 0), passo: intra(a.passo, -99, 99, 1), ...(a.punteggio ? { punteggio: true } : {}),
    caselle: (Array.isArray(a.caselle) ? a.caselle : []).slice(0, 200).map((c) => ({ n: intra(c?.n, -99999, 99999, 0), x: numMm(c?.x), y: numMm(c?.y), w: numMm(c?.w, 0), h: numMm(c?.h, 0),
      ...(c?.testo ? { testo: String(c.testo).slice(0, 20) } : {}), ...(c?.icona ? { icona: String(c.icona).slice(0, 80) } : {}), ...(HEX6.test(c?.colore) ? { colore: c.colore } : {}) })) });
  if (a.tipo === 'spazio') Object.assign(o, { risorsa: String(a.risorsa || '').slice(0, 60), posti: intra(a.posti, 1, 50, 1), disposizione: tra(a.disposizione, ['riga', 'colonna', 'griglia'], 'riga') }, a.max ? { max: intra(a.max, 0, 999, 0) } : {});
  return o;
};
const SLUG_COLL = /^c-[a-z0-9]{1,30}$/;
export function scelteInCarta(voce, dati, campi) {
  for (const c of colonneScelta(campi)) {
    const v = [].concat(dati?.[c.k] ?? []).map((x) => String(x).trim()).filter(Boolean);
    if (v.length) voce[c.k] = c.multipla ? v : v[0]; else delete voce[c.k];
  }
}
export function opzioniInCarte(d, campi) {
  const L = colonneScelta(campi);
  if (!d || Array.isArray(d) || !L.length) return false;
  d.opzioni = Object.fromEntries(L.map((c) => [c.k, { nome: c.nome || c.k, multipla: Boolean(c.multipla), valori: (c.valori || []).map((v, i) => ({ nome: v, colore: /^#[0-9a-f]{6}$/i.test(String(c.colori?.[v])) ? c.colori[v].toUpperCase() : COLORI_SCELTA[i % COLORI_SCELTA.length] })), ...(c.collezione ? { collezione: c.collezione } : {}) }]));   // M57.8e: solo informativo
  return true;
}
/** M45: carte.json del gioco e la sua lista di carte (il primo array di oggetti con id o nome, anche annidato: un gioco del proprietario ha {carte, animali}). */
async function carteDelGioco(g) {
  const file = path.join(baseOf(g), 'digital', 'carte.json');
  const d = await readJSON(file, null);
  let lista = null;
  const cerca = (x) => { if (lista) return; if (Array.isArray(x)) { if (x.some((y) => y && typeof y === 'object' && (y.id !== undefined || y.nome !== undefined))) lista = x; else x.forEach(cerca); } else if (x && typeof x === 'object') Object.values(x).forEach(cerca); };
  cerca(d);
  if (d && !lista) lista = Array.isArray(d) ? d : (d.carte = Array.isArray(d.carte) ? d.carte : []);   // nessuna lista: le carte nuove vanno in d.carte
  return { file, d, lista: lista ?? [] };
}
/** M45: i campi propri del gioco nelle sue carte (unione delle chiavi, col tipo e i valori visti), esclusi quelli che l'editor gestisce già. */
/** M57.3: i tipi di colonna del foglio (Testo, Numero, Immagine, Icona, Lista di icone, Scelta, Sì/No, Colore). */
const TIPI_COLONNA = ['testo', 'numero', 'immagine', 'icona', 'icone', 'elenco', 'sino', 'colore'];
const CAMPI_EDITOR = new Set(['id', 'nome', 'titolo', 'testo', 'tipo', 'copie', 'immagine', 'costo', 'attacco', 'difesa', 'dorso', 'collezione', 'componente', 'misure', 'aree']);   // M57.8b: questi li scrive l'editor, non sono Dati del gioco
/** M53.8: il dorso di ogni carta secondo le regole dei dorsi del mazzo (_mazzo.json → design.dorsi, la prima regola vera vince,
 *  come designPer in carte.js), in carte.json come "dorso": "immagini/dorsi/<file>" con l'immagine copiata in digital/ (così arriva
 *  nella Digital). La Riserva senza immagine = il dorso del mazzo (aspetto.json): nessun campo. Si tolgono solo i dorsi scritti da qui. */
async function dorsiInCarte(g) {
  const base = baseOf(g), m = await readJSON(path.join(base, 'asset', 'carte', '_mazzo.json'), {});
  const dorsi = Array.isArray(m.design?.dorsi) ? m.design.dorsi : [];
  const { file, d, lista } = await carteDelGioco(g);
  if (!d) return;
  const vale = (r, x) => { const v = String(x?.[r.campo] ?? '').trim().toLowerCase(), w = String(r.valore ?? '').trim().toLowerCase(); return r.op === 'non è' ? v !== w : v === w; };
  const prima = JSON.stringify(d);
  for (const voce of lista) {
    const cj = await readJSON(path.join(base, 'asset', 'carte', `${voce.id}.json`), null), dati = cj?.dati || voce;
    const x = dorsi.find((y) => y?.regola && vale(y.regola, dati)) || dorsi.find((y) => !y?.regola);
    const dc = cj?.dorsoCarta;   // il dorso suo, coi suoi campi: finché il dorso in vigore è lo stesso design, alla stessa firma
    if (dc && x && dc.id === x.id && dc.firma === x.firma && /^immagini\/dorsi\/carta-[\w-]+\.jpg$/.test(String(dc.immagine)) && existsSync(path.join(base, 'digital', dc.immagine))) { voce.dorso = dc.immagine; continue; }
    const s0 = String(x?.src || ''), p = s0.startsWith('/raw?') ? new URLSearchParams(s0.slice(5)).get('p') || '' : s0;   // l'editor tiene l'URL /raw?g=…&p=…
    const src = !x?.perCarta && /^asset\/carte\/immagini\/[0-9a-f]{16}\.(png|jpg)$/.test(p) ? p : '';   // un dorso coi campi della carta senza la sua immagine: niente dorso coi dati d'esempio
    if (src) {
      const rel = `immagini/dorsi/${path.basename(src)}`, dest = path.join(base, 'digital', rel);
      if (!existsSync(dest) && existsSync(path.join(base, src))) { await fs.mkdir(path.dirname(dest), { recursive: true }); await fs.copyFile(path.join(base, src), dest); }
      voce.dorso = rel;
    } else if (String(voce.dorso || '').startsWith('immagini/dorsi/')) delete voce.dorso;
  }
  if (JSON.stringify(d) !== prima) await scrivi(file, JSON.stringify(d, null, 2) + '\n');
}
function schemaCarte(lista) {
  const out = new Map();
  for (const x of lista) for (const [k, v] of Object.entries(x || {})) {
    if (CAMPI_EDITOR.has(k) || v === null || v === undefined) continue;
    const tipo = typeof v === 'number' ? 'numero' : typeof v === 'boolean' ? 'si/no' : Array.isArray(v) ? 'lista' : typeof v === 'object' ? 'oggetto' : 'testo';
    const s = out.get(k) || { k, tipo, valori: new Set(), esempio: v };
    if (tipo === 'testo' && s.valori.size < 13) s.valori.add(v);
    out.set(k, s);
  }
  // i testi con pochi valori ripetuti (es. col: rosso, blu…) diventano una scelta
  return [...out.values()].map((s) => ({ k: s.k, tipo: s.tipo, esempio: s.esempio, scelte: s.tipo === 'testo' && s.valori.size <= 12 && lista.length > s.valori.size ? [...s.valori].sort() : null,
    vuoto: { numero: 0, testo: '', 'si/no': false, lista: [], oggetto: {} }[s.tipo] }));
}
/** M45: il file immagine di una carta, relativo al gioco (per /raw), o ''. */
function immagineCarta(g, x) {
  const imm = typeof x.immagine === 'string' ? x.immagine : '';
  if (!imm) return '';
  const rel = /[/.]/.test(imm) ? imm : `immagini/carte/carta-${imm}.jpg`;
  return existsSync(path.join(baseOf(g), 'digital', rel)) ? `digital/${rel}` : '';
}

/** D10: le basi di tabellone dei pacchetti di stile: template stile-<id> con componenti/tabelloni/<id>-base.jpg che non è già un tabellone del catalogo. */
async function basiStile() {
  const tab = new Set(((await readJSON(path.join(DIGITAL, 'componenti', 'tabelloni', 'tabelloni.json'), {})).tabelloni || []).map((x) => x.id));
  return ((await readJSON(path.join(TEMPLATE_GIOCHI, 'catalogo.json'), {})).template || [])
    .map((t) => ({ id: String(t.id).replace(/^stile-/, ''), nome: `Base ${String(t.nome).replace(/^Stile /, '')}`, come: t.descrizione || '', template: t.id }))
    .filter((x) => !tab.has(x.id) && existsSync(path.join(DIGITAL, 'componenti', 'tabelloni', `${x.id}-base.jpg`)))
    .map((x) => ({ ...x, base: `/componenti/tabelloni/${x.id}-base.jpg` }));
}

function bozzaDaTabellone(b, tb, fondo) {
  const k = b.contenitori[0];
  Object.assign(k, { modo: 'libere', nome: tb.nome, fondo, w: tb.orientamento === 'verticale' ? 640 : 960, h: tb.orientamento === 'verticale' ? 900 : 600 });
  const spazi = (tb.spazi || []).flatMap((sp) => Array.from({ length: Math.min(Number(sp.quanti) || 1, 12) }, (_, i) => ({ sp, i })));
  const col = Math.max(1, Math.ceil(Math.sqrt(spazi.length * k.w / k.h)));
  const w = Math.min(140, Math.floor((k.w - 48) / col) - 12), h = Math.round(w * 0.62);
  spazi.forEach(({ sp, i }, n) => b.caselle.push({ id: `c${n + 1}`, forma: 'rettangolo', x: 24 + (n % col) * (w + 12), y: 24 + Math.floor(n / col) * (h + 12), w, h, contenitore: 'tabellone',
    nome: `${String(sp.tipo || 'spazio').replace(/_/g, ' ')} ${i + 1}`, effetti: [], posti: Number(sp.posti) || 1, chi: 'tutti', nota: String(sp.premio || ''), da_posizionare: true }));   // nel vassoio Da posizionare finché non si trascina sulla tela
}

export function riassuntoMappa(b) {
  const p = [];
  const n = (k, uno, tanti) => p.push(`${k} ${k === 1 ? uno : tanti}`);
  if (b.caselle?.length) n(b.caselle.length, 'casella', 'caselle');
  for (const k of b.contenitori || []) {
    if (k.modo === 'griglia' && Object.keys(k.celle || {}).length) p.push(`griglia ${Object.keys(k.celle).length} celle`);
    if (k.modo === 'territori' && k.territori?.regioni?.length) {
      n(k.territori.regioni.length, 'regione', 'regioni');
      if (k.territori.gruppi?.length) n(k.territori.gruppi.length, 'gruppo', 'gruppi');
      const part = k.territori.regioni.filter((r) => r.partenza).length;
      if (part) n(part, 'partenza', 'partenze');
    }
  }
  if (b.tratte?.length) n(b.tratte.length, 'tratta', 'tratte');
  return p.join(' · ') || 'mappa vuota';
}

/** Il gioco ha già un asset di quel tipo? Per una mappa: il tabellone (o la plancia) con le sue caselle. */
async function conflittoAsset(g, tipo) {
  const aspetto = await readJSON(path.join(baseOf(g), 'digital', 'aspetto.json'), {});
  if (tipo === 'mappa') {
    const b = await readJSON(path.join(baseOf(g), 'caselle-bozza.json'), null) || (Array.isArray(aspetto.caselle) ? aspettoInBozza(aspetto) : null);
    const r = b ? riassuntoMappa(b) : 'mappa vuota';
    return r !== 'mappa vuota' ? { ha: true, testo: `ha già un tabellone (${r})` } : { ha: false };
  }
  if (tipo === 'mazzo') return aspetto.carte ? { ha: true, testo: `ha già un mazzo${aspetto.carte.mazzo ? ` (${aspetto.carte.mazzo})` : ''}` } : { ha: false };
  if (tipo === 'tema') return aspetto.tema ? { ha: true, testo: `ha già il tema ${aspetto.tema}` } : { ha: false };
  return aspetto.plance || (aspetto.zone || []).some((z) => z.tipo === 'plancia') ? { ha: true, testo: 'ha già una plancia' } : { ha: false };
}

/** Salva un asset del gioco in I miei asset. Stesso nome: 409, se non si sceglie sostituisci (stesso id) o nuovo (id con -2). */
async function salvaAsset(g, tipo, nome, { descrizione = '', tag = '', contenitore = '', sostituisci = false, nuovo = false } = {}) {
  nome = String(nome || '').trim();
  if (!TIPI_LIBRERIA[tipo]) throw fail(400, 'Tipo di asset non valido');
  if (!nome) throw fail(400, 'Dai un nome all\'asset');
  const { contenuto, riassunto, anteprima } = await contenutoDaGioco(g, tipo, contenitore || '');
  const lib = await leggiLibreria();
  const uguale = lib.voci.find((v) => v.tipo === tipo && v.nome.toLowerCase() === nome.toLowerCase());
  if (uguale && !sostituisci && !nuovo) throw fail(409, `C'è già «${uguale.nome}» tra i tuoi asset`);
  let id = uguale && sostituisci ? uguale.id : slugify(nome) || 'asset';
  if (!(uguale && sostituisci)) for (let n = 2; lib.voci.some((v) => v.id === id && v.tipo === tipo); n++) id = `${slugify(nome) || 'asset'}-${n}`;
  const file = `${TIPI_LIBRERIA[tipo]}/${id}/voce.json`;
  const ora = new Date().toISOString();
  const voce = { id, nome, tipo, file, descrizione: String(descrizione || '').trim(), tag: (Array.isArray(tag) ? tag : String(tag || '').split(',')).map((t) => String(t).trim()).filter(Boolean), riassunto, anteprima, origine: { gioco: g, data: ora }, da_gioco: g, creato: ora };
  await fs.mkdir(path.join(LIBRERIA, TIPI_LIBRERIA[tipo], id), { recursive: true });
  await scrivi(path.join(LIBRERIA, file), JSON.stringify({ ...voce, contenuto }, null, 1) + '\n');
  lib.voci = [...lib.voci.filter((v) => !(v.id === id && v.tipo === tipo)), voce];
  await scriviIndice(lib);
  return voce;
}

/** Le richieste della chat, che non tocca la libreria: libreria-salva.json ({tipo, nome, descrizione, tag, contenitore})
 *  e libreria-usa.json ({id, tipo, modo, dove}), anche come elenchi. Si eseguono come i bottoni della pagina e si tolgono. */
async function richiesteLibreriaDaChat(g, file) {
  const leggi = async (nome) => { const p = path.join(baseOf(g), nome); const r = await readJSON(p, null); await fs.rm(p, { force: true }); return [r].flat().filter(Boolean); };
  if (file.has('libreria-salva.json')) for (const x of await leggi('libreria-salva.json')) await salvaAsset(g, x.tipo, x.nome, { ...x, sostituisci: true }).catch((e) => console.error('libreria salva', e.message));
  if (!file.has('libreria-usa.json')) return;
  const voci = (await leggiLibreria()).voci;
  for (const x of await leggi('libreria-usa.json')) {
    const voce = voci.find((v) => v.id === x.id && (!x.tipo || v.tipo === x.tipo));
    const contenuto = voce && (await readJSON(path.join(LIBRERIA, voce.file), {})).contenuto;
    if (contenuto) await usaAsset(g, voce, contenuto, { modo: x.modo === 'aggiungi' ? 'aggiungi' : 'sostituisci', dove: ['tabellone', 'plancia'].includes(x.dove) ? x.dove : '' });
  }
}

/** Usa un asset in un gioco. Prima di sostituire, una copia di quello vecchio va in cronologia/ del gioco. */
export async function usaAsset(g, voce, contenuto, { modo = 'sostituisci', dove = '' } = {}) {
  const base = baseOf(g);
  const da_libreria = { id: voce.id, tipo: voce.tipo, nome: voce.nome, usato: new Date().toISOString() };
  const dir = path.join(base, 'digital');
  await fs.mkdir(dir, { recursive: true });
  const ap = path.join(dir, 'aspetto.json');
  const aspetto = await readJSON(ap, { versione: 1 });
  const copia = async (vecchio) => {
    if (!vecchio) return;
    await fs.mkdir(path.join(base, 'cronologia'), { recursive: true });
    await scrivi(path.join(base, 'cronologia', `${new Date().toISOString().replace(/[:.]/g, '-')}-${voce.tipo}.json`), JSON.stringify(vecchio, null, 1) + '\n');
  };
  if (voce.tipo === 'mappa') {
    const fb = path.join(base, 'caselle-bozza.json');
    const prima = await readJSON(fb, null) || (Array.isArray(aspetto.caselle) ? aspettoInBozza(aspetto) : null);
    let nuova = structuredClone(contenuto);
    // dove: un asset di un solo contenitore diventa il tabellone comune o la plancia del giocatore
    if (dove && nuova.contenitori?.length === 1) {
      const vecchioId = nuova.contenitori[0].id;
      nuova.contenitori[0] = { ...nuova.contenitori[0], id: dove, nome: dove === 'plancia' ? 'Plancia del giocatore' : 'Tabellone comune' };
      for (const c of nuova.caselle || []) if ((c.contenitore || 'tabellone') === vecchioId) c.contenitore = dove;
    }
    if (modo === 'aggiungi' && prima && riassuntoMappa(prima) !== 'mappa vuota') {
      // un contenitore nuovo accanto a quelli che ci sono: id rinominati per non scontrarsi
      const m = (id) => `${id}-${voce.id}`;
      nuova = {
        ...prima,
        contenitori: [...prima.contenitori, ...nuova.contenitori.map((k) => ({ ...k, id: m(k.id), nome: voce.nome, da_libreria }))],
        caselle: [...prima.caselle, ...(nuova.caselle || []).map((c) => ({ ...c, id: m(c.id), contenitore: m(c.contenitore || 'tabellone') }))],
        tratte: [...(prima.tratte || []), ...(nuova.tratte || []).map((t) => ({ ...t, id: m(t.id), da: m(t.da), a: m(t.a) }))],
        percorsi: [...(prima.percorsi || []), ...(nuova.percorsi || []).map((p) => ({ ...p, id: m(p.id), caselle: p.caselle.map(m) }))],
        risorse: [...new Set([...(prima.risorse || []), ...(nuova.risorse || [])])],
      };
    } else {
      await copia(prima);
      nuova = { ...nuova, da_libreria };
    }
    nuova.modificata = new Date().toISOString();
    nuova.applicata = '';
    // si applica subito, come Applica nell'editor; con errori la bozza resta da sistemare nell'editor
    const esito = controllaBozza(nuova);
    if (!esito.errori.length) {
      await scrivi(ap, JSON.stringify(bozzaInAspetto(nuova, aspetto), null, 2) + '\n');
      await regoleCaselle(dir);
      nuova.applicata = nuova.modificata;
      verificaDigital(g).catch(() => null);
    }
    await scrivi(fb, JSON.stringify(nuova, null, 1) + '\n');
    return { ok: true, voce, applicata: !esito.errori.length, errori: esito.errori.map((e) => e.testo) };
  }
  if (voce.tipo === 'mazzo') { await copia(aspetto.carte); aspetto.carte = contenuto; }
  if (voce.tipo === 'plancia') {
    const zp = (aspetto.zone || []).filter((z) => z.tipo === 'plancia');
    await copia(aspetto.plance || zp.length ? { plance: aspetto.plance, zone: zp } : null);
    if (contenuto.plance) aspetto.plance = contenuto.plance;
    if (contenuto.zone?.length) aspetto.zone = [...(aspetto.zone || []).filter((z) => z.tipo !== 'plancia'), ...contenuto.zone];
  }
  if (voce.tipo === 'tema') { await copia(aspetto.tema ? { tema: aspetto.tema } : null); aspetto.tema = contenuto.tema; }
  aspetto.da_libreria = { ...(aspetto.da_libreria || {}), [voce.tipo]: da_libreria };
  await scrivi(ap, JSON.stringify(aspetto, null, 2) + '\n');
  return { ok: true, voce, applicata: true };
}


/** Per il co-designer: solo nomi e tipi degli asset salvati (pochi token); i file sono nella cartella della libreria. */
async function promptLibreria() {
  const { voci } = await leggiLibreria();
  if (!voci.length) return '';
  return `\n\nI miei asset del designer (${LIBRERIA.split(path.sep).join('/')}/indice.json): ${voci.map((v) => `${v.nome} [${v.tipo}/${v.id}] ${v.riassunto ?? v.descrizione ?? ''}${v.tag?.length ? ` #${v.tag.join(' #')}` : ''}`).join('; ')}. Proponi tu quelli che c'entrano (al massimo 3) con la figura ![Nome](libreria:<tipo>/<id>); per usarne uno vedi ../../dashboard/guide/libreria.md.`;
}

// M61.2: l'AI risponde nella lingua del messaggio; se non è chiara, in quella dell'interfaccia (header dal client, public/lingua.js)
// Una condizione («rispondi nella lingua del messaggio») Haiku la ignora sotto istruzioni in italiano: il server decide e lo dice chiaro.
// Una parola che due lingue hanno in comune sta in tutti e due gli elenchi: così si annulla e decidono le altre.
const PAROLE = Object.entries({
  en: 'the and to of is are with for this that these card cards please add make change what where how do does not yet some my your can you it be from',
  it: 'il lo la le gli di che per una un con non carta carte del della dei delle aggiungi fai cambia dove come questo questa sono mi ti puoi vorrei anche al alla tu me ho è più perché metti togli gioco giocatori mazzo regole dorso',
  de: 'der das und ist ich nicht mit ein eine einen einer für auf zu dem karte karten bitte wie mach mache ändere füge hinzu wo noch auch du mein meine meinen dein soll kannst größer kleiner spiel spieler zug regel regeln des es',
  fr: "le la les un une des du de et est sont je tu il elle pas ne plus avec pour sur dans qui que quoi où comment pourquoi mon ma mes ton ta tes ce cette ces carte cartes ajoute ajouter change changer modifie mets fais faire peux veux voudrais jeu joueur joueurs tour règle règles pioche dos coût au aux y il non me on moi toi très trop aussi moins en c'est j'ai qu'est",
  es: 'el la los las un una unos unas de del al y es son yo tú tu no con por para en que qué dónde cómo cuándo mi mis su este esta estos estas carta cartas añade añadir agrega agregar cambia cambiar modifica pon haz hacer puedes quiero quisiera juego jugador jugadores turno regla reglas mazo dorso coste más muy también menos pero hay me le te lo se',
}).map(([l, p]) => [l, new Set(p.split(' '))]);
export function linguaTesto(testo) {
  const t = String(testo || '').toLowerCase().replace(/’/g, "'");
  const p = t.match(/[a-zà-ÿœ']+/g) || [];
  const punti = PAROLE.map(([l, set]) => [l, p.filter((x) => set.has(x)).length]);
  const segno = (l, re) => { if (re.test(t)) punti.find(([x]) => x === l)[1] += 2; };   // segni che ha solo quella lingua
  segno('es', /[¿¡ñ]/);
  segno('fr', /[çœ]|\b(?:j|qu|n)'/);
  punti.sort((a, b) => b[1] - a[1]);
  return punti[0][1] > punti[1][1] ? punti[0][0] : null;
}
const NOTE_LINGUA = {
  en: '\n\nLANGUAGE: the designer writes in English. Write everything the designer reads in English: messages, questions, options, proposals, card names and texts you invent. Translate Italian materials (anatomies, templates, rulebooks) on the fly. Ids, file names and column keys stay unchanged.',
  de: '\n\nLANGUAGE: the designer writes in German. Write everything the designer reads in German, addressing them as „du“: messages, questions, options, proposals, card names and texts you invent. Translate Italian materials (anatomies, templates, rulebooks) on the fly. Ids, file names, column keys, block names, JSON keys and the keywords the instructions ask you to write stay unchanged. Antworte auf Deutsch.',
  fr: '\n\nLANGUAGE: the designer writes in French. Write everything the designer reads in French, addressing them as „tu“: messages, questions, options, proposals, card names and texts you invent. Translate Italian materials (anatomies, templates, rulebooks) on the fly. Ids, file names, column keys, block names, JSON keys and the keywords the instructions ask you to write stay unchanged. Réponds en français.',
  es: '\n\nLANGUAGE: the designer writes in Spanish. Write everything the designer reads in neutral Spanish (understood in Spain and Latin America), addressing them as „tú“: messages, questions, options, proposals, card names and texts you invent. Translate Italian materials (anatomies, templates, rulebooks) on the fly. Ids, file names, column keys, block names, JSON keys and the keywords the instructions ask you to write stay unchanged. Responde en español.',
  it: '\n\nLingua: il designer scrive in italiano; tutto quello che legge (messaggi, domande, opzioni, proposte) è in italiano.',
};
export const notaLingua = (req, testo) => {
  const h = req?.headers?.['x-reiner-lingua'];
  return NOTE_LINGUA[linguaTesto(testo) || 'en'];   // l'interfaccia è in inglese; a chi scrive in un'altra lingua l'AI risponde nella sua
};

export function promptAggiuntivo(imp) {
  const parti = [RISPARMIO[imp.risparmio] || '', ...Object.keys(STILI).filter((k) => imp.stili?.[k]).map((k) => STILI[k])].filter(Boolean);
  return parti.length ? `\n\n## Modalità scelte dal designer\n\n${parti.map((p) => `- ${p}`).join('\n')}\n- ${CONFINE}\n` : '';
}

const chatDir = (g, modo = '') => {
  if (!(modo in MODI_CHAT)) throw fail(400, 'Modo della chat non valido');
  return path.join(baseOf(g), MODI_CHAT[modo]);
};
const chiaveChat = (g, modo) => `${g}:${modo || ''}`;
async function storico(g, modo = '') {
  const text = await readText(path.join(chatDir(g, modo), 'storico.jsonl'));
  return text.split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
}

// ---------- M18: importa un regolamento (dal file al gioco digitale) ----------
// Lo stato sta in giochi/<g>/import/stato.json, che la scheda Import rilegge. Cinque passi: leggo (in locale, senza AI),
// capisco, scelgo, scrivo (un turno della chat Digital guidato da conoscenza/leggere-un-regolamento.md), provo (simula.gd
// e fino a 2 giri di correzione automatica). Token e tempo veri in import/uso.jsonl.
const PASSI_IMPORT = ['leggo', 'capisco', 'scelgo', 'scrivo', 'provo'];
const completeInCorso = new Set();   // giochi appena importati con la verifica completa ancora in corso: intanto si gioca
const importInCorso = new Map();   // gioco → {fermato}
const regolamentiInCorso = new Set();   // M24: giochi di cui si sta scrivendo la Versione di Mintboard

/** M24 (proposta 2): materiali/distribuzione.json → materiali/carte.csv. Ogni gruppo dà una carta per combinazione di
 *  "per" (campo → valori) × "varianti" (campi in più); "{campo}" nei testi si sostituisce; "carte" sono righe scritte a mano.
 *  Restituisce quante carte (righe) ha scritto, 0 se non c'è la distribuzione. */
export async function carteDaDistribuzione(dir) {
  const d = await readJSON(path.join(dir, 'materiali', 'distribuzione.json'), null);
  if (!d || typeof d !== 'object') return 0;
  const righe = [];
  const combina = (per) => Object.entries(per || {}).reduce((acc, [k, vs]) => acc.flatMap((a) => (Array.isArray(vs) ? vs : [vs]).map((v) => ({ ...a, [k]: v }))), [{}]);
  for (const gr of Array.isArray(d.gruppi) ? d.gruppi : []) {
    const { per, varianti, ...fissi } = gr;
    for (const c of combina(per)) {
      for (const v of (Array.isArray(varianti) && varianti.length ? varianti : [{}])) {
        const carta = { ...fissi, ...c, ...v };
        for (const k of Object.keys(carta)) if (typeof carta[k] === 'string') carta[k] = carta[k].replace(/\{(\w+)\}/g, (m, x) => (carta[x] ?? c[x] ?? m));
        righe.push(carta);
      }
    }
  }
  for (const c of Array.isArray(d.carte) ? d.carte : []) righe.push({ ...c });
  if (!righe.length) return 0;
  const conte = {};
  for (const r of righe) {
    const m = String(r.mazzo || 'carte');
    conte[m] = (conte[m] || 0) + 1;
    r.id = r.id || `${m}-${String(conte[m]).padStart(2, '0')}`;
    r.quantita = r.quantita ?? 1;
    r.origine = r.origine || 'generata';
  }
  const davanti = ['id', 'mazzo', 'nome', 'quantita'];
  const colonne = [...new Set([...davanti, ...righe.flatMap((r) => Object.keys(r)).filter((k) => k !== 'origine'), 'origine'])];
  const cella = (v) => { const s = v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  await fs.writeFile(path.join(dir, 'materiali', 'carte.csv'), [colonne.join(','), ...righe.map((r) => colonne.map((k) => cella(r[k])).join(','))].join('\n') + '\n');
  return righe.length;
}

async function statoImport(g) { return readJSON(path.join(baseOf(g), 'import', 'stato.json'), null); }

/** M81.4: prova a descrivere il gioco con i soli dati e, se il controllo li accetta, scrive i file dell'import. null se non si prova:
 *  il gioco ha già le sue regole, o un tavolo suo. Se torna senza "partita", si fa come prima con regole.gd. */
async function importaCarteDati(g, testo, fermo, uso) {
  const dir = baseOf(g), ap = path.join(dir, 'digital', 'aspetto.json'), aspetto = await readJSON(ap, { versione: 1 });
  if (existsSync(path.join(dir, 'digital', 'regole.gd')) || aspetto.caselle || aspetto.zone || aspetto.partita) return null;
  const materiale = async (guide) => ({ guida: await leggiGuide(guide), esempio: testoEsempio(await readJSON(path.join(ROOT, 'motore-web', 'prove', 'giochi', esempioPer(guide, testo), 'aspetto.json'), {})) });
  const temi = aspetto.tema ? [] : ((await readJSON(path.join(DIGITAL, 'temi', 'temi.json'), {})).temi || []).map(({ id, nome }) => ({ id, nome }));
  const r = await descriviCarte({ materiale, testo, temi, carte: (await readText(path.join(dir, 'materiali', 'carte.csv'))).trim(), fermo,
    chiedi: async (modello, prompt) => { let u = null; const t = await chiediHaiku(prompt, dir, 'import-dati', 180000, (x) => { u = { ...x, modello }; }, modello, ['--effort', 'low']); if (u) await uso(u); return t; } });
  if (!r.partita || fermo()) return r;
  const p = r.partita, f = fileDaCarte(p, testo, r.caselle), seManca = async (rel, dati) => { const p = path.join(dir, rel); if (existsSync(p)) return false; await fs.mkdir(path.dirname(p), { recursive: true }); await scrivi(p, JSON.stringify(dati, null, 2) + '\n'); return true; };
  await scrivi(path.join(dir, 'import', 'estrazione.json'), JSON.stringify(f.estrazione, null, 2) + '\n');
  await seManca('regole-brevi.json', f.breve);
  const scritte = (await readText(path.join(dir, 'materiali', 'carte.csv'))).trim().split('\n').length > 1;   // il modello di gioco vuoto ha solo la riga dei titoli
  if (!scritte && (f.distribuzione.gruppi.length || f.distribuzione.carte.length) && await seManca('materiali/distribuzione.json', f.distribuzione)) await carteDaDistribuzione(dir);
  await fs.mkdir(path.dirname(ap), { recursive: true });
  await scrivi(ap, JSON.stringify({ nascosto: Boolean(p.mano || p.prese || p.draft), mostra_punti: true, ...(r.tema ? { tema: r.tema } : {}), ...aspetto, partita: p, ...(r.caselle ? { caselle: r.caselle } : {}) }, null, 2) + '\n');
  await regoleCaselle(path.dirname(ap));
  // la scheda: solo le voci ancora come nel modello di gioco vuoto, mai quelle scritte dal designer
  const fs_ = path.join(dir, 'gioco.json'), scheda = await readJSON(fs_, {}), vuota = await readJSON(path.join(TEMPLATE, 'gioco.json'), {}), [min, max] = r.partita.giocatori || [2, 4], minuti = Number(durataDa(testo).match(/\d+(?= min)/)?.[0]) || 0;
  if (JSON.stringify(scheda.giocatori) === JSON.stringify(vuota.giocatori)) scheda.giocatori = { min, max, ideale: min };
  if (!scheda.durata_minuti && minuti) scheda.durata_minuti = minuti;
  if (!scheda.pitch && r.partita.descrizione) scheda.pitch = r.partita.descrizione;
  await scrivi(fs_, JSON.stringify(scheda, null, 2) + '\n');
  return { ...r, riassunto: { it: riassuntoCarte(p, 'it', r.caselle), en: riassuntoCarte(p, 'en', r.caselle), de: riassuntoCarte(p, 'de', r.caselle), fr: riassuntoCarte(p, 'fr', r.caselle), es: riassuntoCarte(p, 'es', r.caselle) } };
}

/** daGioco: la Digital version di un gioco nato in chat, dai suoi file (regolamento.md, carte, immagini): il flusso è quello
 *  dell'import, ma regolamento, materiali e meccaniche del designer non si toccano. */
async function avviaImport(g, file, daGioco = false) {
  const dir = baseOf(g);
  const src = inside(dir, file);
  if (!existsSync(src)) throw fail(404, 'File non trovato');
  if (importInCorso.has(g)) throw fail(409, "C'è già un import in corso su questo gioco");
  await fs.mkdir(path.join(dir, 'import'), { recursive: true });
  const st = { file, iniziato: new Date().toISOString(), passi: Object.fromEntries(PASSI_IMPORT.map((p) => [p, { stato: 'dafare', dettaglio: '', secondi: 0, righe: [] }])),
    token: { letti: 0, scritti: 0, usd: 0 }, secondi: 0, fine: null, errore: null, da_gioco: daGioco };
  const ctl = { fermato: false };
  const lavoro = {};   // import e correzioni: la stessa sessione
  let poi = false;   // la verifica completa gira dopo e chiude lei la sessione
  importInCorso.set(g, ctl);
  const salva = () => scrivi(path.join(dir, 'import', 'stato.json'), JSON.stringify(st, null, 2) + '\n');
  await salva();
  const t0 = Date.now();
  const passo = async (id, campi) => { Object.assign(st.passi[id], campi); st.secondi = Math.round((Date.now() - t0) / 1000); await salva(); };
  (async () => {
    // 1. Leggo: estrazione e pulizia in locale (zero token)
    let ti = Date.now();
    await passo('leggo', { stato: 'corso', dettaglio: 'estraggo il testo' });
    const ex = await estraiTesto(src);
    if (ex.scansione) {
      await passo('leggo', { stato: 'avviso', dettaglio: `è una scansione: ${ex.pagine} ${ex.pagine === 1 ? 'pagina' : 'pagine'} quasi senza testo. Leggere le immagini costa circa ${ex.pagine * 1600} token`, secondi: Math.round((Date.now() - ti) / 1000) });
      st.fine = 'scansione';
      return;
    }
    const pu = pulisci(ex.testo);
    const testo = Object.entries(pu.sezioni).filter(([k, v]) => k !== 'scarta' && v.length).map(([k, v]) => `[chip: ${k}]\n${v.join('\n')}`).join('\n\n');
    await fs.writeFile(path.join(dir, 'import', 'testo.txt'), testo + '\n');
    st.lettura = { pagine: ex.pagine, formato: ex.formato, token_estratti: pu.token.estratto, token_puliti: pu.token.pulito, righe_conteggi: pu.rumore, chip: pu.chip };
    // il regolamento originale del gioco (ritocco della 24): il file resta in fonti/, mai modificato
    const gj = await readJSON(path.join(dir, 'gioco.json'), {});
    if (!daGioco) gj.regolamento_originale = { file, tipo: ex.formato, pagine: ex.pagine, caricato: new Date().toISOString() };
    await scrivi(path.join(dir, 'gioco.json'), JSON.stringify(gj, null, 2) + '\n');
    await passo('leggo', { stato: 'fatto', dettaglio: `${ex.pagine} ${ex.pagine === 1 ? 'pagina' : 'pagine'} · ${pu.token.pulito} token di testo pulito · letto senza AI`, secondi: Math.round((Date.now() - ti) / 1000) });
    const nonRegolamento = !pu.chip.includes('preparazione') && !pu.chip.includes('turno');
    if (ctl.fermato) return;
    // 2-4. Capisco, scelgo, scrivo: un turno della chat Digital; i file scritti dicono a che passo è
    ti = Date.now();
    await passo('capisco', { stato: 'corso', dettaglio: nonRegolamento ? 'non trovo preparazione né turno: leggo lo stesso' : `sezioni trovate: ${pu.chip.join(', ')}` });
    // M81.4: un gioco di carte nuovo prima si prova con i soli dati, senza codice scritto dall'AI
    const usaUso = (u) => { if (!u) return; st.token.letti += u.input + u.cache_lettura + u.cache_scrittura; st.token.scritti += u.output; st.token.usd += u.costo_usd || 0; if (u.crediti != null) st.token.crediti = (st.token.crediti || 0) + u.crediti; };
    const perDati = await importaCarteDati(g, testo, () => ctl.fermato, async (u) => { usaUso(u); await fs.appendFile(path.join(dir, 'import', 'uso.jsonl'), JSON.stringify({ ora: new Date().toISOString(), ...u }) + '\n'); });
    if (perDati) { st.dati = { tentativi: perDati.tentativi, ...(perDati.motivo ? { motivo: perDati.motivo } : {}) }; await salva(); }
    if (ctl.fermato) return;
    // M24 (proposta 1): regole.gd e aspetto.json del modello più vicino li copia il server; il modello cambia solo il necessario
    let partenza = null;
    if (!existsSync(path.join(dir, 'digital', 'regole.gd'))) {
      partenza = await modelloVicino(testo, dir).catch(() => null);
      if (partenza) {
        await fs.mkdir(path.join(dir, 'digital'), { recursive: true });
        for (const f of ['regole.gd', 'aspetto.json']) if (!(daGioco && f === 'aspetto.json' && existsSync(path.join(dir, 'digital', f)))) await fs.copyFile(path.join(DIGITAL, 'giochi', partenza.id, f), path.join(dir, 'digital', f));
        st.modello = partenza.id;
        await salva();
      }
    }
    const fase = { capisco: ['import/estrazione.json'], scelgo: ['materiali/distribuzione.json', 'materiali/carte.csv', 'digital/aspetto.json'], scrivo: ['regole-brevi.json', 'digital/regole.gd'] };
    const scritti = new Set();
    const avanza = async (f) => {
      scritti.add(f);
      for (const [id, files] of Object.entries(fase)) {
        if (files.includes(f)) st.passi[id].righe = [...new Set([...st.passi[id].righe, f])];
      }
      // un passo è fatto quando si scrive un file di un passo successivo
      const ordine = ['capisco', 'scelgo', 'scrivo'];
      const ultimo = Math.max(...ordine.map((id, i) => (fase[id].some((x) => scritti.has(x)) ? i : -1)));
      for (let i = 0; i < ordine.length; i++) {
        const p = st.passi[ordine[i]];
        if (i < ultimo && p.stato !== 'fatto') { p.stato = 'fatto'; p.secondi = Math.round((Date.now() - ti) / 1000); }
        if (i === ultimo && p.stato === 'dafare') p.stato = 'corso';
        if (i === ultimo + 1 && p.stato === 'dafare') p.stato = 'corso';
      }
      await salva();
    };
    const istruzioni = daGioco ? `Costruisci la versione digitale di questo gioco dai suoi file, senza fare domande in chat.
Il testo di regolamento.md, già diviso nei chip di R9, è in import/testo.txt. Usa anche materiali/carte.csv (le carte come sono), memoria.md, meccaniche.md, setup.json e flusso.json se ci sono, e le immagini in digital/immagini/ (in digital/immagini/carte/ quelle delle carte: se c'è un fonti/*.carte.md, la sua colonna immagine abbina ogni immagine al nome della carta, e il campo "immagine" della carta la mostra).
NON modificare regolamento.md, materiali/, meccaniche.md, memoria.md: sono del designer. Il regolamento del designer è la verità: regole.gd lo segue, mai il contrario. Togli da regole.gd le regole del modello di partenza che il regolamento non ha; non aggiungerne di tue. Quello che serve solo al motore (un tetto di round per le simulazioni, come l'AI sceglie, l'ordine in cui si risolvono le cose) resta nel codice e non va nelle domande né nelle approssimazioni da chiedere al designer. Segui ../../conoscenza/leggere-un-regolamento.md e scrivi, in quest'ordine:
1. import/estrazione.json con lo schema di R9 (gioco, componenti, preparazione, turno, azioni, fine, punteggio, eccezioni, carte, motore, domande, conteggio). Al massimo 5 domande, ognuna con "predefinita", "citazione" e "fonte"
2. digital/aspetto.json: ci sono già le scelte del designer (tavolo, dorso, tracciati, pedine e materiali, "aspetto_confermato"): tienile tutte com'è scritto e aggiungi solo zone, risorse e il resto che serve (le carte con le loro immagini)
3. regole-brevi.json solo se manca, e digital/regole.gd.${NOTA_INGLESE}${notaTavolo(g)}${partenza ? `
digital/regole.gd e digital/aspetto.json sono già la copia del modello «${partenza.nome}» (${partenza.genere}): cambiali con Edit, solo le parti che servono a questo gioco. Non riscriverli interi con Write.` : ''}
Alla fine, in chat, tre righe: quante regole hai capito su quante, cosa hai approssimato, cosa manca.` : `Importa il regolamento di questo gioco e costruisci la versione digitale, senza fare domande in chat.
Il file originale è ${file} (non modificarlo). Il suo testo, già estratto e pulito in locale e diviso nei chip di R9, è in import/testo.txt: leggi quello, non il PDF.
Segui ../../conoscenza/leggere-un-regolamento.md e scrivi, in quest'ordine:
1. import/estrazione.json con lo schema di R9 (gioco, componenti, preparazione, turno, azioni, fine, punteggio, eccezioni, carte, motore, domande, conteggio). Al massimo 5 domande, ognuna con "predefinita" e con "citazione" (la frase del regolamento) e "fonte" (pagina): usa la predefinita e vai avanti.
2. materiali/distribuzione.json (NON carte.csv: il server genera materiali/carte.csv da qui) e digital/aspetto.json (componenti del catalogo, tema più vicino). Formato: {"gruppi": [{"mazzo": "livello1", "nome": "{colore} {valore}", "per": {"colore": ["rosso", "blu"], "valore": [1, 2, 3]}, "varianti": [{"costo": 2}, {"costo": 3, "punti": 1}], "quantita": 1, "origine": "regolamento"}], "carte": [{"mazzo": "nobili", "nome": "…", "punti": 3, "origine": "regolamento"}]}. Ogni gruppo dà una carta per ogni combinazione di "per" × "varianti" (i campi fissi del gruppo valgono per tutte, {campo} nei testi si sostituisce); in "carte" solo le poche carte irregolari. Se il regolamento non elenca le carte, generale con una regola e segna origine "generata".
3. regole-brevi.json (guida regole-brevi.md, già nel prompt) e digital/regole.gd.${notaTavolo(g)} NON scrivere ora regolamento.md (la Versione di Mintboard completa): la scrive il server quando il designer la apre.${NOTA_INGLESE}${partenza ? `
digital/regole.gd e digital/aspetto.json sono già la copia del modello «${partenza.nome}» (${partenza.genere}): cambiali con Edit, solo le parti che servono a questo gioco. Non riscriverli interi con Write.` : ' Parti dal modello del genere più vicino (digital/modelli.json).'}
Alla fine, in chat, tre righe: quante regole hai capito su quante, cosa hai approssimato, cosa manca.`;
    const turno = async (msg, funzione) => {
      let u = null;
      await chatInterna(g, msg, 'digital', (o) => {
        if (o.t === 'strumento' && ['Write', 'Edit'].includes(o.nome) && o.file) avanza(o.file).catch(() => {});
        if (o.t === 'fine') u = o.uso || null;
      }, funzione, lavoro);
      // costo_usd è già quello del turno (M24: la chat toglie il totale della sessione)
      usaUso(u);
      await fs.appendFile(path.join(dir, 'import', 'uso.jsonl'), JSON.stringify({ ora: new Date().toISOString(), ...(u || {}) }) + '\n');
      return u;
    };
    if (perDati?.partita) {
      st.riassunto = perDati.riassunto;
      st.passi.capisco.righe = ['import/estrazione.json']; st.passi.scelgo.righe = ['digital/aspetto.json']; st.passi.scrivo.righe = ['digital/aspetto.json, «partita»: regole descritte con i dati, senza codice'];
    } else await turno(istruzioni + (perDati?.motivo ? `\n\nPrima si è provato a descrivere il gioco con i soli dati (guide di motore-web/), e non bastano: ${perDati.motivo}. Quindi servono le regole in digital/regole.gd.` : ''), 'import');
    // M24 (proposta 2): le carte le genera il server dalla distribuzione scritta dal modello
    const nCarte = daGioco ? 0 : await carteDaDistribuzione(dir).catch((e) => { console.error('distribuzione', e); return 0; });
    if (nCarte) st.passi.scelgo.righe = [...new Set([...st.passi.scelgo.righe, `materiali/carte.csv (${nCarte} carte generate)`])];
    if (ctl.fermato) return;
    for (const id of ['capisco', 'scelgo', 'scrivo']) if (st.passi[id].stato !== 'fatto') await passo(id, { stato: st.passi[id].righe.length ? 'fatto' : 'avviso', dettaglio: st.passi[id].righe.length ? st.passi[id].righe.join(' · ') : 'nessun file scritto', secondi: st.passi[id].secondi || Math.round((Date.now() - ti) / 1000) });
    // 5. Provo: simula.gd, e fino a 2 giri di correzione
    ti = Date.now();
    let esito = null;
    const dati = await partitaDati(g);   // i giochi a dati fanno subito la verifica completa; gli altri la rapida, e la completa dopo, mentre il designer gioca
    for (let giro = 0; giro < 3 && !ctl.fermato; giro++) {
      await passo('provo', { stato: 'corso', dettaglio: giro ? `correzione ${giro}: riprovo` : 'partite simulate in corso' });
      esito = await verificaDigital(g, !dati).catch((e) => ({ ok: false, errori_script: [e.message], risultato: null }));
      if (esito.ok || giro === 2) break;
      const err = [...(esito.risultato?.errori || []), ...(esito.errori_script || [])].slice(0, 8);
      st.passi.provo.righe.push(`giro ${giro + 1}: ${err.length} errori`);
      await turno(`La verifica della versione digitale ha trovato questi errori. Correggili in digital/regole.gd (o aspetto.json), senza domande:\n${err.map((e) => `- ${e}`).join('\n')}`, 'correzione');
    }
    const r = esito?.risultato;
    await passo('provo', { stato: esito?.ok ? 'fatto' : 'avviso', secondi: Math.round((Date.now() - ti) / 1000),
      dettaglio: r ? `${r.partite} partite · ${r.errori.length} errori${st.passi.provo.righe.length ? ` · ${st.passi.provo.righe.length} giri di correzione` : ''}` : (esito?.errori_script || []).slice(0, 2).join(' · ') });
    await domandaStrategia(g);
    st.estrazione = await readJSON(path.join(dir, 'import', 'estrazione.json'), null);
    st.fine = esito?.ok ? 'pronto' : 'errori';
    if (esito?.ok && !dati && !ctl.fermato) {
      poi = true;
      completeInCorso.add(g);
      let corretti = 0;
      verificaCompletaPoi(g, (err) => (corretti = err.length, turnoRiuscito(g, `La verifica della versione digitale ha trovato questi errori. Correggili in digital/regole.gd (o aspetto.json), senza domande:\n${err.map((e) => `- ${e}`).join('\n')}`, 'digital', 'correzione', lavoro)).then(() => verificaDigital(g)), async (ultimo) => {
        completeInCorso.delete(g);
        await buttaSessione(lavoro.sessione);
        const s2 = await statoImport(g), n = ultimo?.risultato;
        if (!s2 || s2.iniziato !== st.iniziato) return;   // intanto è partito un altro import
        s2.completa = ultimo?.ok ? (corretti ? 'corretta' : 'bene') : 'errori';
        s2.fine = ultimo?.ok ? 'pronto' : 'errori';
        Object.assign(s2.passi.provo, { stato: ultimo?.ok ? 'fatto' : 'avviso', ...(n ? { dettaglio: `${n.partite} partite · ${n.errori.length} errori` } : {}) });
        await scrivi(path.join(dir, 'import', 'stato.json'), JSON.stringify(s2, null, 2) + '\n');
      });
    }
  })().catch((e) => { st.errore = e.message; st.fine = 'errore'; console.error('import', e); })
    .finally(async () => { st.secondi = Math.round((Date.now() - t0) / 1000); if (ctl.fermato && !st.fine) st.fine = 'annullato'; importInCorso.delete(g); await salva(); if (!poi) await buttaSessione(lavoro.sessione); });
  return st;
}

// ---------- richiesta 24: il regolamento breve (giochi/<g>/regole-brevi.json) ----------
async function impronta(file) {
  const t = await fs.readFile(file).catch(() => null);
  return t ? createHash('sha1').update(t).digest('hex').slice(0, 12) : '';
}

/** Il breve con il suo stato: le impronte attuali di regolamento.md e digital/regole.gd dicono se tutto è allineato. */
export async function breveConStato(g) {
  const dir = baseOf(g);
  const b = await readJSON(path.join(dir, 'regole-brevi.json'), null);
  const reg = await readText(path.join(dir, 'regolamento.md'));
  const imp = { regolamento: await impronta(path.join(dir, 'regolamento.md')), prototipo: await impronta(path.join(dir, 'digital', 'regole.gd')), lungo: reg.replace(/<!--[\s\S]*?-->/g, '').replace(/^#.*$/gm, '').trim().length > 400 };
  const originale = (await readJSON(path.join(dir, 'gioco.json'), {})).regolamento_originale || null;
  const aggiornato = (await fs.stat(path.join(dir, 'regolamento.md')).catch(() => null))?.mtime.toISOString() || null;
  const c = (await readJSON(path.join(dir, 'import', 'estrazione.json'), {})).conteggio || {};
  return { breve: b, errori: b ? controllaBreve(b) : [], stato: statoBreve(b, imp), originale: originale?.file ? originale : null, aggiornato, differenze: (c.approssimate || 0) + (c.mancano || 0) };
}

/** Dopo un turno: il server timbra le impronte e gli stati (il co-designer scrive solo le voci e "cambiato").
 *  prima = il breve com'era prima del turno; file = i file toccati nel turno; modo = '' (co-designer) o 'digital'. */
export async function timbraBreve(g, modo, file, prima) {
  const dir = baseOf(g);
  const p = path.join(dir, 'regole-brevi.json');
  const b = await readJSON(p, null);
  if (!b) return;
  const hReg = await impronta(path.join(dir, 'regolamento.md'));
  const hProto = await impronta(path.join(dir, 'digital', 'regole.gd'));
  if (file.has('regole-brevi.json')) {
    b.regolamento = hReg;
    if (!prima || prima.regolamento_da_aggiornare) { b.prototipo = hProto; b.proto_da_aggiornare = false; }   // primo breve, o regolamento riallineato al prototipo
    else { b.prototipo = prima.prototipo || hProto; b.proto_da_aggiornare = Boolean(prima.proto_da_aggiornare) || (Array.isArray(b.cambiato) && b.cambiato.length > 0); }
    b.regolamento_da_aggiornare = false;
    b.toccate = prima ? CAMPI_BREVE.filter((k) => JSON.stringify(b[k]) !== JSON.stringify(prima[k])) : [];
    b.aggiornato = new Date().toISOString();
  } else if (file.has('digital/regole.gd')) {
    // il prototipo segue il regolamento del designer, mai il contrario: una modifica a regole.gd non chiede di riscrivere il regolamento
    b.proto_da_aggiornare = false;
    b.regolamento_da_aggiornare = false;
    b.prototipo = hProto;
  } else return;
  await scrivi(p, JSON.stringify(b, null, 2) + '\n');
}

/** Il designer apre il prototipo: "cambiato" e le voci toccate si svuotano. */
async function breveVisto(g) {
  const p = path.join(baseOf(g), 'regole-brevi.json');
  const b = await readJSON(p, null);
  if (!b || (!(b.cambiato || []).length && !(b.toccate || []).length)) return;
  b.cambiato = [];
  b.toccate = [];
  await scrivi(p, JSON.stringify(b, null, 2) + '\n');
}

/** Per il prompt del turno dopo: i limiti sforati o un regolamento cambiato senza breve. */
async function promptBreve(g) {
  const { breve, errori, stato } = await breveConStato(g);
  if (stato === 'manca') return '\n\nRegolamento breve: il gioco ha un regolamento ma non ancora regole-brevi.json. Quando lavori sulle regole, scrivilo (guida regole-brevi.md, già nel prompt).';
  if (!breve) return '';
  const r = [];
  if (errori.length) r.push(`regole-brevi.json sfora i limiti (${errori.join('; ')}): accorcialo nel prossimo gesto, senza cambiare le regole.`);
  if (stato === 'breve_indietro') r.push('regolamento.md è cambiato dopo regole-brevi.json: riscrivi il breve e metti in "cambiato" le differenze.');
  return r.length ? `\n\nRegolamento breve: ${r.join(' ')}` : '';
}

// M17: la sessione della chat riparte quando si allunga troppo (turni o contesto dell'ultima chiamata); prima un
// riassunto breve fatto da Haiku sui soli messaggi visibili (non sugli strumenti), che la sessione nuova riceve nel prompt.
// M24 (proposta 4): 100k scattava già dopo il primo turno (le letture dei file contano nel contesto): 180k, e mai dentro un import
const ROTAZIONE = { turni: 15, contesto: 180000 };   // shortcut: soglie fisse; da tarare con chat/uso.jsonl
const rotazioni = new Map();   // chiave della chat → promessa del riassunto in corso
const annullati = new Set();   // M27: chiavi dei turni fermati dal designer (il turno non va nello storico)
const processi = new Map();    // chiave della chat → processo del turno in corso (per fermarlo)

async function leggiUso(cdir) {
  return (await readText(path.join(cdir, 'uso.jsonl'))).split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
}

/** Una domanda breve a Haiku, senza strumenti: il testo della risposta ('' se non riesce). */
/** conUso(u): riceve quanto è costata la chiamata; con lui un errore dell'AI dà '' come nessuna risposta. */
function chiediHaiku(prompt, cwd, funzione, ms = 120000, conUso = null, modello = 'haiku', altri = []) {
  return new Promise((ok) => {
    const p = lanciaClaude(['-p', '--model', modello, '--output-format', conUso ? 'json' : 'text', '--tools', '', '--setting-sources', '', '--strict-mcp-config', '--disable-slash-commands', ...altri], { cwd, windowsHide: true, funzione, usaEGetta: true });
    let o = '';
    p.stdout.setEncoding?.('utf8');   // un accento a cavallo di due pezzi non si rompe
    const t = setTimeout(() => p.kill(), ms);
    p.stdout.on('data', (d) => { o += d; });
    p.on('error', () => ok(''));
    p.on('close', () => {
      clearTimeout(t);
      if (!conUso) return ok(o.trim());
      let r; try { r = JSON.parse(o); } catch { return ok(''); }
      const u = r.usage || {};
      conUso({ input: u.input_tokens || 0, output: u.output_tokens || 0, cache_lettura: u.cache_read_input_tokens || 0, cache_scrittura: u.cache_creation_input_tokens || 0,
        costo_usd: r.total_cost_usd || 0, costo_turno_usd: r.total_cost_usd || 0, ...(r.mintboard ? { crediti: r.mintboard.crediti, saldo: r.mintboard.saldo } : {}) });
      ok(r.is_error ? '' : String(r.result || '').trim());
    });
    p.stdin.end(prompt);
  });
}

// ---------- M58.5: AI editor (richiesta 31) ----------
// Il modello non tocca i file: legge un contesto minimo (colonne, carte scelte, elementi del fronte) e risponde con una
// lista di operazioni in JSON, che l'editor di carte controlla e applica tutte insieme (public/operazioni.js).
const ISTRUZIONI_AI_EDITOR = `Sei l'AI editor dell'editor di carte di Mintboard. Il designer ti chiede modifiche al mazzo; tu NON scrivi file e NON spieghi come fare: rispondi SOLO con un oggetto JSON, senza testo prima o dopo, così:
{"messaggio": "una o due frasi, nella lingua del designer, su cosa cambierà (o la risposta, o la domanda, se manca qualcosa)", "operazioni": [ ... ]}
È una chat: se il designer fa una domanda («quante carte costano 2?») o chiede idee, rispondi nel messaggio con "operazioni": []. Le operazioni che restituisci NON si applicano subito: il designer le vede come proposta e le approva con un clic, quindi nel messaggio scrivi cosa cambierà, al futuro («Metto…», «Cambio…»).

Operazioni possibili (usa gli id e le chiavi del contesto; le colonne si possono indicare per chiave o per nome):
- {"op":"cella","carte":["id",...] oppure "tutte","colonna":"k","valore":"testo"}  → scrive una cella. Icone: "2 legno + 1 pietra" con nomi della libreria. Sì/No: "Sì"/"No". Numero: "3". Scelta con più valori: "A, B".
- {"op":"nuova_colonna","nome":"Fazione","tipo":"testo|numero|elenco|icone|icona|sino|colore|immagine","valori":["…"]}  → poi la si usa per nome nelle operazioni successive.
- {"op":"rinomina_colonna","colonna":"k","nome":"Nuovo nome"}
- {"op":"nuova_carta","valori":{"Nome":"Topo","Costo":"2 legno","Tipo":"Animale"}}  → aggiunge una carta nuova al mazzo (al massimo 20 per richiesta); "Nome" obbligatorio, le colonne non scritte restano vuote. Usa solo colonne che esistono (o creale prima con nuova_colonna); i valori si scrivono come nella cella. Per «fai una carta …» usa questa, non cambiare una carta esistente.
- {"op":"stile","elemento":"id","set":{...}}  → cambia un elemento del fronte (vale per tutte le carte che lo usano).
- {"op":"nuovo_elemento","tipo":"testo|riquadro|forma|linea","colonna":"k (facoltativa: il testo mostra quella colonna)","set":{...}}
- {"op":"nuovo_elemento","tipo":"costo","colonna":"k di una colonna di icone","set":{...}}  → uno spazio di icone sulla carta (costi, risorse) che mostra quella colonna.
- {"op":"nuovo_elemento","tipo":"immagine","risorsa":"id da catalogo.immagini" (oppure "caricato":"id"),"set":{...}}  → un'immagine fissa della libreria.
- {"op":"nuovo_elemento","tipo":"zona|tracciato|spazio","set":{...}}  → solo su plance, tappetini e segnapunti (formato più grande di una carta). zona = dove si appoggiano carte o segnalini (set: nome, per "carte|segnalini", disposizione "pila|fila|ventaglio|griglia", ruolo "mazzo|scarti|comune|giocatore", di "tutti|giocatore", max, coperte); tracciato = caselle numerate (set: nome, caselle 2-200, da, passo, forma "linea|bordo|serpentina", senso "orario|antiorario", punteggio true se segue i punti; «da 0 a 50 lungo il bordo» = caselle 51, da 0, forma "bordo", con x y w h che coprono il bordo); spazio = posto per i segnalini di una risorsa (set: nome, risorsa = id da catalogo.icone, posti 1-50, disposizione "riga|colonna|griglia", max). Le misure sono in decimi di mm come la carta.
- {"op":"elimina_elemento","elemento":"id"}
- {"op":"collega","elemento":"id","colonna":"k"}  → l'elemento cambia per ogni carta e mostra quella colonna; "colonna": null → uguale su tutte.

La libreria è nel contesto, in "catalogo" (righe "id|nome|sinonimi|stile"): "icone" sono le sole icone che entrano nelle celle di icone (costi, risorse: scrivi "2 moneta + 1 cavallo" con id o nomi da lì); usa l'id generico (es. "moneta"): il disegno sceglie da solo la variante del tema del gioco. Scrivi "<id>--<stile>" (es. "moneta--western") solo se l'utente chiede esplicitamente uno stile diverso; "immagini" sono illustrazioni da mettere sulla carta; ci sono anche simboli, dorsi, template e caricati. Non chiedere mai quali icone o immagini ci sono: scegli tu quelle adatte al tema dai nomi, dai sinonimi e dallo stile (per un western: moneta, oro, cavallo, …; per le immagini preferisci lo stile "western"). Se una colonna di icone per il costo non c'è, creala con nuova_colonna tipo "icone".

Proprietà di "set": x y w h rot (px, la carta è formato.w × formato.h), testo, nome, colore sfondo bordo ("#RRGGBB" o "@testo" "@fondo" "@accento" "@primario"), font, misura (corpo in px), peso (100-900), interlinea, spaziatura, grassetto corsivo sottolineato barrato maiuscolo (true/false), allinea (left|center|right), vallinea (alto|centro|basso), modoTesto (adatta|auto|fisso), opacita (0-1), raggio, spessore, pad, nascosto, bloccato.

Nel contesto, "dalla_chat" è ciò che il designer ha già deciso col co-designer (nome, pitch, meccaniche, genere, decisioni, icone della libreria nominate): partine, non richiederlo, e usa quelle icone per costi e risorse.
Nel contesto, "ricordate" sono scelte già fatte dal designer («chiave = tipo «nome» (id)»): usale senza chiedere di nuovo (per un costo «topo» usa l'icona ricordata per topo).
Il messaggio dice solo cosa hai cambiato, in una frase (o la domanda): non parlare mai del contesto, del JSON o di come hai letto i valori.

Proposte con le miniature (M58.12): se il designer chiede di scegliere icone o immagini per un tema (o di proporne) e nel catalogo ci sono almeno 2 scelte plausibili, NON applicare: "operazioni": [] e
"domanda": {"testo": "Quali icone per il costo?", "opzioni": [{"nome": "Anfora e alloro", "icona": "id da catalogo.icone" (oppure "immagine": "id da catalogo.immagini", oppure "caricato": "id"), "operazioni": [ ...le operazioni complete se si sceglie questa... ]}, ...]}  → al massimo 3 opzioni, la più probabile per prima; il designer sceglie con un clic e le operazioni di quella opzione si applicano così come sono. Se una sola scelta è plausibile applicala e basta.
Immagine chiesta per nome («metti l'immagine tempio», anche scritto male): NON scegliere tu l'immagine e NON correggere il nome: "operazioni": [] e "immagine": {"cerca": "le parole del designer così come le ha scritte, errori compresi", "colonna": "illustrazione" (la colonna di immagini dove va; ometti per un'immagine fissa sul fronte), "carte": ["id",...] oppure "tutte"}. La cerca il programma e chiede conferma al designer.

Regole: cambia solo quello che il designer chiede; non inventare carte o colonne che non servono; per testi lunghi preferisci modoTesto "adatta"; se la richiesta è ambigua o impossibile, "operazioni": [] e nel messaggio una domanda breve, con al massimo 3 risposte pronte in "scelte": ["Solo il fronte", "Fronte e dorso"]. Se il contesto ha "ambito", rispettalo. Le carte non mostrate nel contesto (altreCarte) esistono: "tutte" le comprende.`;
const aiEditorInCorso = new Map();   // gioco → processo, per Stop
/** Un turno dell'AI editor: il JSON del modello e l'uso (token, costo, secondi). Il processo muore se il browser chiude la richiesta (Stop). */
function chiediOperazioni(prompt, modello, cwd, socket, fisse) {
  return new Promise((ok, no) => {
    const p = lanciaClaude(['-p', '--model', modello, '--output-format', 'json', '--tools', '', '--setting-sources', '', '--strict-mcp-config', '--disable-slash-commands', '--effort', 'low', '--append-system-prompt-file', fisse], { cwd, windowsHide: true, funzione: 'editor-ai', usaEGetta: true });
    // M62.26: la CLI a volte resta appesa. A 60 s (o allo Stop) si uccide l'albero dei processi e la promessa si chiude comunque: il lock del gioco non resta mai preso
    let o = '', err = '', fermato = '', finito = false;
    const uccidi = () => { try { if (process.platform === 'win32') spawn('taskkill', ['/PID', String(p.pid), '/T', '/F'], { windowsHide: true }).on('error', () => {}); else p.kill('SIGKILL'); } catch { /* già chiuso */ } };
    const chiudi = () => { if (finito) return; finito = true; clearTimeout(t); socket?.off('close', stop); no(fail(fermato === 'tempo' ? 504 : 499, fermato === 'tempo' ? "L'AI non ha risposto entro 60 secondi" : 'Fermato')); };
    const stop = (perche) => { if (finito || fermato) return; fermato = perche === 'tempo' ? 'tempo' : 'fermato'; uccidi(); setTimeout(chiudi, 1500); };
    socket?.once('close', stop);
    const t = setTimeout(() => stop('tempo'), 60000);
    p.stdout.setEncoding?.('utf8');
    p.stdout.on('data', (d) => { o += d; });
    p.stderr.on('data', (d) => { err = (err + d).slice(-1000); });
    p.on('error', (e) => { if (!finito) { finito = true; clearTimeout(t); no(fail(500, `Claude non parte: ${e.message}`)); } });
    p.on('close', () => {
      if (finito) return;
      if (fermato) return chiudi();
      finito = true; clearTimeout(t); socket?.off('close', stop);
      let r; try { r = JSON.parse(o); } catch { return ok({ illeggibile: true, dettaglio: err.slice(-200) }); }   // M58.13: si riprova, poi una risposta umana
      if (r.is_error) return no(fail(r.stato || 502, String(r.result || 'Errore del modello').slice(0, 300)));
      const u = r.usage || {};
      const uso = { input: u.input_tokens || 0, output: u.output_tokens || 0, cache_lettura: u.cache_read_input_tokens || 0, cache_scrittura: u.cache_creation_input_tokens || 0, costo_usd: r.total_cost_usd || 0, secondi: Math.round((r.duration_ms || 0) / 1000), modello, ...(r.mintboard ? { crediti: r.mintboard.crediti, saldo: r.mintboard.saldo } : {}) };
      const testo = String(r.result || '');
      const m = testo.match(/\{[\s\S]*\}/);   // anche dentro ```json
      let j = null; try { j = m && JSON.parse(m[0]); } catch { /* sotto */ }
      // M58.12: domanda con le miniature (le operazioni di ogni opzione si controllano quando la si sceglie) e immagine chiesta per nome
      // M58.13: anche {testo, proposte, operazioni}; un JSON rotto (lungo, tagliato) non arriva mai al designer come testo grezzo
      if (j && !j.domanda && Array.isArray(j.proposte) && j.proposte.length) j.domanda = { testo: '', opzioni: j.proposte };
      if (j && j.messaggio == null && typeof j.testo === 'string') j.messaggio = j.testo;
      if (!j && /^\s*(```(json)?\s*)?\{/.test(testo)) return ok({ illeggibile: true, uso });
      const domanda = j?.domanda && Array.isArray(j.domanda.opzioni) && j.domanda.opzioni.length ? { testo: String(j.domanda.testo || '').slice(0, 300), opzioni: j.domanda.opzioni.slice(0, 3).map((x) => ({ nome: String(x?.nome || '').slice(0, 80), ...(['icona', 'immagine', 'caricato'].reduce((a, k) => (x?.[k] ? { ...a, [k]: String(x[k]) } : a), {})), operazioni: Array.isArray(x?.operazioni) ? x.operazioni : [] })) } : null;
      const immagine = j?.immagine?.cerca ? { cerca: String(j.immagine.cerca).slice(0, 80), ...(j.immagine.colonna ? { colonna: String(j.immagine.colonna) } : {}), ...(j.immagine.carte ? { carte: j.immagine.carte } : {}) } : null;
      ok({ messaggio: String(j?.messaggio ?? (j ? '' : testo)).slice(0, 2000), operazioni: Array.isArray(j?.operazioni) ? j.operazioni : null, scelte: Array.isArray(j?.scelte) ? j.scelte.map(String).slice(0, 3) : [], domanda, immagine, uso });
    });
    p.stdin.end(prompt);
  });
}

/** M24 (proposta 1): il modello di partenza più vicino al regolamento, scelto da Haiku sull'inizio del testo. */
async function modelloVicino(testo, cwd) {
  const ms = await modelli();
  const r = await chiediHaiku(`Quale di questi modelli di gioco digitale è il più vicino al gioco descritto dal regolamento qui sotto (stesso genere e stessa struttura del turno)? Rispondi solo con l'id, niente altro.\n\n${ms.map((m) => `${m.id}: ${m.genere}${m.descrizione ? ` — ${m.descrizione}` : ''}`).join('\n')}\n\nRegolamento (inizio):\n${testo.slice(0, 6000)}`, cwd, 'modello', 60000, (u) => usoSospeso(path.join(cwd, 'chat-digital'), 'modello', u));
  // l'id più lungo contenuto nella risposta ("corsa-esagoni" vince su "corsa")
  return ms.filter((m) => r.includes(m.id)).sort((a, b) => b.id.length - a.id.length)[0] || null;
}

/** Le domande del co-designer ("❓ **D35 · Titolo**: …") restano aperte finché il designer non risponde ("D35: …"):
 *  chat/domande-aperte.md le tiene, così una sessione nuova (dopo la rotazione) non le dimentica. */
/** asset/ritagli.json scritto in chat: [{"da", "a", "x", "y", "larghezza", "altezza"}] in frazioni 0-1; il server ritaglia
 *  (Pillow via uv) e il co-designer non chiede mai al designer di farlo a mano. Torna i file scritti. */
async function ritagliDaChat(g) {
  const dir = baseOf(g);
  const p = path.join(dir, 'asset', 'ritagli.json');
  const lista = await readJSON(p, []);
  await fs.rm(p, { force: true });
  const fatti = [];
  for (const r of Array.isArray(lista) ? lista : [lista]) {
    try {
      const da = inside(dir, String(r.da || '')), a = inside(dir, String(r.a || ''));
      if (!/\.(png|jpe?g|webp)$/i.test(a) || !existsSync(da)) throw new Error('file non valido');
      await fs.mkdir(path.dirname(a), { recursive: true });
      await new Promise((ok, ko) => execFile('uv', ['run', '-q', '--with', 'pillow==13.0.0', 'python', '-I', path.join(ROOT, 'dashboard', 'ritaglia.py'), da, a, ...['x', 'y', 'larghezza', 'altezza'].map((k) => String(Number(r[k])))],
        { timeout: 120000, windowsHide: true }, (err, out, errout) => (err ? ko(new Error(String(errout || err.message).slice(-300))) : ok(out))));
      fatti.push(r.a);
    } catch (e) { console.error('ritaglio', r?.a, e.message); }
  }
  return fatti;
}

export async function aggiornaDomande(cdir, daDesigner, daCodesigner) {
  const p = path.join(cdir, 'domande.json');
  const d = await readJSON(p, {});
  for (const m of String(daCodesigner || '').matchAll(/❓\s*\**\s*(D\d+)\s*[·:-]\s*([^\n]*)/g)) d[m[1]] = { testo: m[2].replace(/\*\*/g, '').trim().slice(0, 300), aperta: true };
  const ultime = (d._ultime || []).filter((k) => d[k]?.aperta);
  const scritto = String(daDesigner || '');
  for (const m of scritto.matchAll(/\b(D\d+)\s*:/g)) if (d[m[1]]) d[m[1]].aperta = false;
  // M25: "sì" ai consigli risponde a tutte le domande dell'ultimo messaggio; una risposta a parole, a quella sola se era una
  if (/consigli|^\s*s[iì]\b/i.test(scritto)) for (const k of ultime) d[k].aperta = false;
  else if (ultime.length === 1 && !/\bD\d+\s*:/.test(scritto)) d[ultime[0]].aperta = false;
  d._ultime = [...String(daCodesigner || '').matchAll(/❓\s*\**\s*(D\d+)\s*[·:-]/g)].map((m) => m[1]);
  await scrivi(p, JSON.stringify(d, null, 2) + '\n');
  const aperte = Object.entries(d).filter(([k, v]) => k !== '_ultime' && v.aperta);
  await fs.writeFile(path.join(cdir, 'domande-aperte.md'), aperte.length ? `# Domande aperte\n\n${aperte.map(([k, v]) => `- ${k} · ${v.testo}`).join('\n')}\n` : '');
  return aperte;
}

function ruotaSessione(chiave, cdir, sessione, perche) {
  const lavoro = (async () => {
    const righe = (await readText(path.join(cdir, 'storico.jsonl'))).split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter((r) => r && r.ruolo !== 'stato');
    const prima = (await readText(path.join(cdir, 'riassunto.md'))).trim();
    const testo = righe.slice(-40).map((r) => `${r.ruolo === 'designer' ? 'DESIGNER' : 'CO-DESIGNER'}: ${String(r.testo || '').slice(0, 1500)}`).join('\n\n');
    const prompt = `Riassumi questa conversazione tra un game designer e il suo co-designer, in italiano, al massimo 25 righe a punti: le decisioni prese sul gioco, le domande ancora aperte, cosa stava facendo il co-designer e cosa ha chiesto per ultimo il designer. Niente premesse.${prima ? `\n\nRiassunto precedente (tienine conto):\n${prima}` : ''}\n\nConversazione:\n${testo}`;
    const out = await chiediHaiku(prompt, cdir, 'riassunto', 120000, (u) => usoSospeso(cdir, 'riassunto', u));
    if (!out) return;   // senza riassunto si resta nella sessione lunga: meglio lenti che smemorati
    await fs.writeFile(path.join(cdir, 'riassunto.md'), out + '\n');
    if ((await readText(path.join(cdir, 'sessione.txt'))).trim() === sessione) { await fs.rm(path.join(cdir, 'sessione.txt'), { force: true }); await buttaSessione(sessione); }
    await fs.appendFile(path.join(cdir, 'uso.jsonl'), JSON.stringify({ ora: new Date().toISOString(), evento: 'rotazione', sessione, ...perche }) + '\n');
  })().catch((e) => console.error('rotazione della chat', e)).finally(() => rotazioni.delete(chiave));
  rotazioni.set(chiave, lavoro);
}

/** Lo storico in poche righe: gli ultimi scambi con il designer (interni = false) o i lavori del server dopo l'ultimo suo turno (true). */
export function filoBreve(storico, interni) {
  const turni = [];
  for (const m of storico) { if (m.ruolo === 'designer') turni.push({ interna: !!m.interna, testo: m.testo, file: [], risposta: '' }); else if (m.ruolo === 'co-designer' && turni.length) Object.assign(turni.at(-1), { risposta: m.testo || '', file: m.file || [] }); }
  const corto = (t, n) => String(t).replace(/\s+/g, ' ').trim().slice(0, n);
  if (interni) return turni.slice(turni.findLastIndex((t) => !t.interna) + 1).slice(-6).map((t) => `- ${corto(t.testo, 200)}${t.file.length ? ` → file: ${t.file.join(', ')}` : ''}`).join('\n');
  return turni.filter((t) => !t.interna).slice(-3).map((t) => `- designer: ${corto(t.testo, 500)}\n  co-designer: ${corto(t.risposta, 500)}`).join('\n');
}
/** Un turno di chat fatto dal server (l'import): gli eventi arrivano a onEvento, la promessa si chiude a fine turno.
 *  M78.2 (E10): ogni lavoro ha la sua sessione, non riprende la chat del designer. I turni dello stesso lavoro (le correzioni)
 *  passano lo stesso oggetto `lavoro` e la riusano; chi lo crea la butta alla fine (buttaSessione). */
/** Come chatInterna, ma un turno finito male (crediti, errore, annullato) è un errore: chi chiama non butta le richieste del designer. */
async function turnoRiuscito(g, testo, modo, funzione, lavoro = null) {
  let fine = null;
  await chatInterna(g, testo, modo, (e) => { if (e.t === 'fine') fine = e; }, funzione, lavoro);
  if (!fine || fine.errore) throw fail(502, `Il co-designer non ha finito: ${fine?.errore || 'nessuna risposta'}. Le tue modifiche restano in attesa: riprova.`);
}
/** Toglie da un file la richiesta già eseguita; quello che è arrivato nel frattempo resta. */
async function consumata(p, testo) {
  const ora = (await readText(p)).trim();
  if (ora === testo) await fs.rm(p, { force: true });
  else if (ora.startsWith(testo)) await scrivi(p, ora.slice(testo.length).trim() + '\n');
}
function chatInterna(g, testo, modo, onEvento, funzione, lavoro = null) {
  if (!lavoro) { lavoro = {}; return chatInterna(g, testo, modo, onEvento, funzione, lavoro).finally(() => buttaSessione(lavoro.sessione)); }   // un turno solo
  return new Promise((ok, ko) => {
    let buf = '';
    const res = {
      funzione, lavoro,
      interna: true,   // un turno del server (import): niente rotazione a metà lavoro
      writableEnded: false,
      writeHead() { return this; },
      write(d) { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i); buf = buf.slice(i + 1); try { onEvento(JSON.parse(l)); } catch { /* riga a metà */ } } },
      end() { this.writableEnded = true; ok(); },
    };
    try { chat(null, res, g, testo, modo); } catch (e) { ko(e); }
  });
}

/** M78.5: le risposte alle domande dell'import aspettano in import/risposte.json che la chat Digital, l'import e gli aggiornamenti
 *  siano fermi, poi vanno in un turno solo. Se il turno non riesce restano nel file: ripartono con la prossima risposta o al riavvio. */
const fileRisposte = (g) => path.join(baseOf(g), 'import', 'risposte.json');
let _codaRisposte = Promise.resolve();   // letture e scritture una alla volta: due risposte veloci non si sovrascrivono
function inFilaRisposte(fn) {
  const r = _codaRisposte.then(fn);
  _codaRisposte = r.catch(() => {});
  return r;
}
const risposteInCorso = new Set();
async function applicaRisposte(g) {
  if (risposteInCorso.has(g)) return;
  risposteInCorso.add(g);
  const ferma = () => !occupati.has(chiaveChat(g, 'digital')) && !importInCorso.has(g) && !digitaliInCorso.has(g);
  try {
    for (;;) {
      while (!ferma()) await new Promise((r) => setTimeout(r, 1000));
      const voci = await inFilaRisposte(() => readJSON(fileRisposte(g), []));
      if (!voci.length) return;
      if (!ferma()) continue;
      let fine = null;
      await chatInterna(g, `Risposte del designer alle domande dell'import:\n${voci.map((v) => `- ${v.id} («${v.domanda}»): ${v.risposta}`).join('\n')}\nAggiorna le regole (regolamento.md, regole-brevi.json, digital/regole.gd) e import/estrazione.json. Niente domande.`, 'digital', (o) => { if (o.t === 'fine') fine = o; }, 'risposte-import');
      if (!fine || fine.errore) return;
      await inFilaRisposte(async () => {
        const resto = (await readJSON(fileRisposte(g), [])).filter((x) => !voci.some((v) => v.id === x.id && v.risposta === x.risposta));
        if (resto.length) await scrivi(fileRisposte(g), JSON.stringify(resto, null, 2) + '\n');
        else await fs.rm(fileRisposte(g), { force: true });
      });
      if (ferma()) await verificaDigital(g).catch((e) => console.error('verifica dopo le risposte', e));
    }
  } finally { risposteInCorso.delete(g); }
}

/** Il costo di un turno dai token, ai prezzi di listino per milione (input, output, lettura e scrittura della cache a 5 minuti). */
const PREZZI = { sonnet: [3, 15, 0.3, 3.75], opus: [15, 75, 1.5, 18.75], haiku: [1, 5, 0.1, 1.25], fable: [15, 75, 1.5, 18.75] };
function stimaCosto(u) {
  const [i, o, l, s] = PREZZI[u.modello] || PREZZI.sonnet;
  return (u.input * i + u.output * o + u.cache_lettura * l + u.cache_scrittura * s) / 1e6;
}

/** Il gioco digitale in background: se manca si costruisce dai file del gioco (i passi si vedono in Import), se c'è si aggiorna
 *  alle parti cambiate e si riprova con le partite simulate. Uno per gioco alla volta: un cambio arrivato nel frattempo rifà il giro. */
const digitaliInCorso = new Map();   // g → file cambiati arrivati durante il giro
const aspettoConfermato = async (g) => Boolean((await readJSON(path.join(baseOf(g), 'digital', 'aspetto.json'), {})).aspetto_confermato);
async function digitaleInBackground(g, cambiati, rapida = false) {
  if (digitaliInCorso.has(g) || importInCorso.has(g)) { digitaliInCorso.set(g, [...new Set([...(digitaliInCorso.get(g) || []), ...cambiati])]); return; }
  if ((await readText(path.join(baseOf(g), 'regolamento.md'))).trim().length < 300) return;
  digitaliInCorso.set(g, []);
  const lavoro = {}, lavoroStrategie = {};
  let fatto = false;   // le modifiche ai file sono passate: se poi si ferma sulle strategie, in attesa tornano solo quelle
  let poi = false;   // la verifica completa in sottofondo riprende ancora la sessione del lavoro
  const fileRichiesta = path.join(baseOf(g), 'digital', 'richiesta.md');
  try {
    const nuova = !existsSync(path.join(baseOf(g), 'digital', 'regole.gd'));
    if (nuova && !(await aspettoConfermato(g))) return;   // prima il co-designer chiede tavolo, dorso, tracciati e pedine
    if (nuova) {
      await avviaImport(g, 'regolamento.md', true);
      while (importInCorso.has(g)) await new Promise((r) => setTimeout(r, 5000));
    }
    // digital/richiesta.md: quello che il designer ha chiesto in chat per il gioco digitale (layout, componenti, nomi, immagini)
    const richiesta = (await readText(fileRichiesta)).trim();
    if (!nuova || richiesta) {
      const giro = (msg, funzione = 'aggiorna', l = lavoro) => turnoRiuscito(g, msg, 'digital', funzione, l);
      const altri = cambiati.filter((f) => f !== 'digital/richiesta.md' && !f.startsWith('strategia/'));
      const strategia = cambiati.some((f) => f.startsWith('strategia/'));
      if (altri.length || richiesta || !strategia) {
      await giro(`${altri.length ? `Il designer ha cambiato in chat: ${altri.join(', ')}. ` : ''}${richiesta ? `Il designer chiede per il gioco digitale:\n${richiesta}\n\n` : ''}Aggiorna la versione digitale (digital/regole.gd, digital/aspetto.json, digital/tema/) perché segua il regolamento, le carte, le immagini attuali${richiesta ? ' e questa richiesta' : ''}: cambia con Edit solo le parti toccate. Non modificare regolamento.md, materiali/, meccaniche.md, memoria.md. Il regolamento del designer è la verità: regole.gd lo segue, mai il contrario. Togli da regole.gd le regole del modello di partenza che il regolamento non ha; non aggiungerne di tue. Quello che serve solo al motore (un tetto di round per le simulazioni, come l'AI sceglie, l'ordine in cui si risolvono le cose) resta nel codice e non va nelle domande né nelle approssimazioni da chiedere al designer. Senza domande; in chat una riga.`);
      if (richiesta) await consumata(fileRichiesta, richiesta);   // solo dopo un turno riuscito
      fatto = true;
      const esito = await verificaDigital(g, rapida).catch((e) => { if (e.codice) throw e; return { ok: false, errori_script: [e.message] }; });
      const err = [...(esito.risultato?.errori || []), ...(esito.errori_script || [])].slice(0, 8);
      const correggi = (err) => giro(`La verifica della versione digitale ha trovato questi errori. Correggili in digital/regole.gd (o aspetto.json), senza domande:\n${err.map((e) => `- ${e}`).join('\n')}`, 'correzione');
      if (!esito.ok && err.length) await correggi(err).catch((e) => console.error('correzione', e));   // le modifiche ci sono già: gli errori restano nella verifica
      else if (rapida) { poi = true; verificaCompletaPoi(g, correggi, () => buttaSessione(lavoro.sessione)); }
      }
      if (strategia) await insegnaStrategie(g, (msg) => giro(msg, 'strategie', lavoroStrategie));
    }
  } catch (e) {
    await segnaDaApplicare(g, fatto ? cambiati.filter((f) => f.startsWith('strategia/')) : cambiati);   // tornano in attesa, anche quelle arrivate dalla coda
    throw e;
  } finally {
    if (!poi) await buttaSessione(lavoro.sessione);
    await buttaSessione(lavoroStrategie.sessione);
    const altri = digitaliInCorso.get(g) || [];
    digitaliInCorso.delete(g);
    if (altri.length) digitaleInBackground(g, altri).catch((e) => console.error('digitale in background', e));
  }
}

/** M44.2: dalle fonti in strategia/ agli archetipi delle AI (strategie, valuta_strategia, vietata in regole.gd), poi la prova
 *  con test/archetipi.gd: ogni archetipo gioca diverso dall'AI base, non fa mosse vietate, il competitivo vince. Un giro di correzione. */
async function insegnaStrategie(g, giro) {
  const inizio = new Date().toISOString();
  const { fonti } = await fontiStrategia(g);
  await giro(fonti.length
    ? `Il designer ha aggiornato le fonti di strategia del gioco in strategia/ (${fonti.map((f) => `strategia/${f.id}.md «${f.titolo}»`).join(', ')}). Leggile e trasformale in archetipi di AI in digital/regole.gd:
- func strategie() -> Array: [{"id", "nome" (breve, es. "Pastore"), "descrizione" (una riga per il menu), "competitivo": bool}], almeno 2 archetipi se le fonti bastano; uno competitivo che mette insieme i consigli migliori per vincere.
- func valuta_strategia(stato, g, id) -> float: i pesi, quanto lo stato va nella direzione dell'archetipo (l'AI preferisce le mosse che la fanno crescere).
- func vietata(stato, g, id, mossa) -> bool: i divieti delle fonti (es. "niente Pascolo senza villaggio"), mosse che quell'archetipo non fa mai; guarda i campi della mossa come li crea mosse().
Se ci sono già, aggiornale (tieni gli id che restano validi). Non cambiare le regole del gioco né valuta(). Senza domande; in chat una riga con gli archetipi.`
    : 'Il designer ha tolto tutte le fonti di strategia: togli da digital/regole.gd gli archetipi nati dalle fonti (strategie, valuta_strategia, vietata) se ci sono. Senza domande; in chat una riga.');
  let esito = await provaArchetipi(g);
  if (fonti.length && !esito.ok) {
    const senzaConta = esito.risultato && { ...esito.risultato, archetipi: Object.fromEntries(Object.entries(esito.risultato.archetipi || {}).map(([k, v]) => [k, { ...v, conta: undefined }])) };
    await giro(`La prova degli archetipi (test/archetipi.gd, ogni archetipo contro l'AI base) dice: ${JSON.stringify(senzaConta || esito.errori)}. Serve: ogni archetipo con diversita >= 0.05, vietate = 0, e un competitivo con più vittorie dell'AI base. Correggi strategie/valuta_strategia/vietata in digital/regole.gd, senza domande.`);
    esito = await provaArchetipi(g, esito.risultato);   // E8: si rigiocano solo gli archetipi bocciati
  }
  if (esito.risultato) for (const a of Object.values(esito.risultato.archetipi || {})) delete a.conta;
  await scrivi(path.join(inside(baseOf(g), 'strategia'), 'insegnate.json'), JSON.stringify({ data: inizio, ...esito }, null, 2) + '\n');
  return esito;
}
/** E8: una partita per processo Godot, in parallelo (4 partite per il competitivo, 2 per gli altri: a loro basta giocare
 *  diverso e senza vietate). Con `prima` (l'esito del giro prima) si rigiocano solo gli archetipi bocciati; i promossi restano. */
async function provaArchetipi(g, prima = null) {
  await copiaDigital(g);
  const exe = await godotBin();
  if (!exe) return { ok: false, errori: ['Godot non trovato'] };
  const consolle = existsSync(exe.replace(/\.exe$/i, '_console.exe')) ? exe.replace(/\.exe$/i, '_console.exe') : exe;
  const lancia = async (extra, ms) => {
    const r = await esegui(consolle, ['--headless', '--path', DIGITAL, '-s', 'res://test/archetipi.gd', '--', '--gioco', g, ...extra], ms);
    const riga = r.testo.split('\n').find((l) => l.startsWith('ARCHETIPI '));
    const errori = r.testo.split('\n').filter((l) => /SCRIPT ERROR|Parse Error|at: .*res:\/\/giochi/.test(l)).map((l) => l.trim());
    return { dati: riga ? JSON.parse(riga.slice(10)) : null, errori: riga ? errori : [...errori, 'test/archetipi.gd senza risultato (timeout?)'] };
  };
  const el = await lancia(['--elenco'], 60000);
  if (!el.dati?.ok) return { ok: false, risultato: el.dati, errori: [...(el.dati?.errore ? [el.dati.errore] : []), ...el.errori].slice(0, 10) };
  const promosso = (a) => a && !a.vietate && a.diversita >= 0.05 && (!a.competitivo || a.vittorie > a.vittorie_base);
  const vecchi = prima?.archetipi || {};
  const daGiocare = el.dati.elenco.filter((s) => !promosso(vecchi[s.id]));
  const lavori = daGiocare.flatMap((s) => Array.from({ length: s.competitivo ? 4 : 2 }, (_, k) => ({ id: String(s.id), k })));
  const esiti = [];
  let i = 0;
  const corsia = async () => { while (i < lavori.length) { const l = lavori[i++]; esiti.push({ ...l, ...(await lancia(['--solo', l.id, '--da', String(l.k), '--partite', '1'], 300000)) }); } };
  await Promise.all(Array.from({ length: Math.max(2, Math.min(lavori.length, os.cpus().length - 1)) }, corsia));
  const archetipi = Object.fromEntries(el.dati.elenco.filter((s) => !daGiocare.includes(s)).map((s) => [s.id, vecchi[s.id]]));
  for (const s of daGiocare) {
    const parti = esiti.filter((e) => e.id === s.id).map((e) => e.dati?.archetipi?.[s.id]).filter(Boolean);
    const d = { nome: String(s.nome || s.id), competitivo: Boolean(s.competitivo), vittorie: 0, vittorie_base: 0, vietate: 0, vietate_base: 0, diversita: 0 };
    const conta = [{}, {}];
    for (const p of parti) {
      for (const k of ['vittorie', 'vittorie_base', 'vietate', 'vietate_base']) d[k] += p[k];
      p.conta.forEach((c, j) => { for (const [t, v] of Object.entries(c)) conta[j][t] = (conta[j][t] || 0) + v; });
    }
    d.diversita = Math.round(distanzaMosse(conta[0], conta[1]) * 100) / 100;
    d.conta = conta;
    archetipi[s.id] = d;
  }
  const lista = Object.values(archetipi);
  const errori = [...new Set(esiti.flatMap((e) => e.errori))].slice(0, 10);
  const ok = lista.length > 0 && lista.every((a) => !a.vietate && a.diversita >= 0.05) && lista.some((a) => a.competitivo && a.vittorie > a.vittorie_base);
  return { ok: ok && !errori.length, risultato: { gioco: g, ok, partite: '4 competitivo, 2 gli altri', rigiocati: daGiocare.map((s) => s.id), archetipi }, errori };
}
/** Metà della distanza L1 tra due distribuzioni dei tipi di mossa (0 = uguali, 1 = disgiunte), come _distanza in test/archetipi.gd. */
function distanzaMosse(a, b) {
  const na = Object.values(a).reduce((x, y) => x + y, 0), nb = Object.values(b).reduce((x, y) => x + y, 0);
  if (!na || !nb) return 0;
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].reduce((t, k) => t + Math.abs((a[k] || 0) / na - (b[k] || 0) / nb), 0) / 2;
}
console.assert(distanzaMosse({ x: 1 }, { y: 1 }) === 1 && distanzaMosse({ x: 2 }, { x: 5 }) === 0, 'distanzaMosse');

/** E7: la verifica completa (con le partite dell'AI) dopo la rapida, in background; se trova errori il co-designer li corregge. */
/** dopo(esito): riceve l'ultima verifica fatta (dopo la correzione, se correggi ne torna una). */
function verificaCompletaPoi(g, correggi, dopo) {
  let ultimo = null;
  (async () => {
    while (digitaliInCorso.has(g) || importInCorso.has(g)) await new Promise((r) => setTimeout(r, 3000));
    const esito = await verificaDigital(g).catch((e) => { if (e.codice) throw e; return { ok: false, errori_script: [e.message] }; });
    const err = [...(esito.risultato?.errori || []), ...(esito.errori_script || [])].slice(0, 8);
    ultimo = esito;
    if (!esito.ok && err.length) ultimo = (await correggi(err)) || esito;
  })().catch((e) => console.error('verifica completa', e)).then(() => dopo(ultimo)).catch((e) => console.error('verifica completa', e));
}
/** E7: cambiati solo dati del gioco digitale (aspetto, carte, immagini, tema): niente giro del co-designer né verifica. */
const soloDati = (file) => !file.some((f) => f.startsWith('strategia/')) && file.filter((f) => /^(regolamento\.md|materiali\/|meccaniche\.md|digital\/)/.test(f))
  .every((f) => /^digital\/(aspetto\.json|carte\.json|immagini\/|tema\/)/.test(f));

/** M40.1: le modifiche fatte in chat per il gioco digitale aspettano Prova il gioco / Gioca (digital/da-applicare.json). */
const daApplicare = (g) => path.join(baseOf(g), 'digital', 'da-applicare.json');
// quelle che un turno sta applicando adesso: se il server si ferma a metà, la volta dopo si riprendono
const inApplicazione = (g) => path.join(baseOf(g), 'digital', 'da-applicare-in-corso.json');
async function segnaDaApplicare(g, file) {
  if (!file.length) return;
  await fs.mkdir(path.dirname(daApplicare(g)), { recursive: true });
  const prima = await readJSON(daApplicare(g), []);
  await scrivi(daApplicare(g), JSON.stringify([...new Set([...prima, ...file])]) + '\n');
}
/** Applica in una volta le modifiche segnate (il co-designer aggiorna regole.gd e aspetto.json, poi la verifica) e rifà la versione web se serve. */
const applicaDigitale = (g, conWeb = true) => inCoda(`applica:${g}`, () => applicaDigitaleOra(g, conWeb));
async function applicaDigitaleOra(g, conWeb) {
  while (digitaliInCorso.has(g) || importInCorso.has(g)) await new Promise((r) => setTimeout(r, 3000));
  const file = [...new Set([...(await readJSON(inApplicazione(g), [])), ...(await readJSON(daApplicare(g), []))])];
  if (file.length && existsSync(path.join(baseOf(g), 'digital', 'regole.gd'))) {
    await controllaCodice(g);   // prima di togliere le modifiche dalla lista: dopo la conferma si riprova
    await scrivi(inApplicazione(g), JSON.stringify(file) + '\n');
    await fs.rm(daApplicare(g), { force: true });
    try { if (!soloDati(file)) await digitaleInBackground(g, file, true); }   // E7: solo dati → si riesporta e basta
    finally { await fs.rm(inApplicazione(g), { force: true }); }   // se il turno fallisce, digitaleInBackground le ha rimesse in attesa
  }
  while (digitaliInCorso.has(g) || importInCorso.has(g)) await new Promise((r) => setTimeout(r, 3000));
  const web = conWeb && existsSync(path.join(baseOf(g), 'digital', 'build', 'web', 'index.html')) ? await webAggiornata(g) : null;
  return { ok: true, applicate: file.length, ...(web || {}) };
}

const regoleInCorso = new Set();
const DURATA_TURNO = Number(process.env.MINTBOARD_DURATA_TURNO) || 15 * 60 * 1000;   // la variabile serve ai test
function chat(req, res, g, testo, modo = '') {
  const dir = baseOf(g);
  const cdir = chatDir(g, modo);
  const chiave = chiaveChat(g, modo);
  if (occupati.has(chiave)) throw fail(409, 'Il co-designer sta già rispondendo su questo gioco');
  occupati.add(chiave);
  res.writeHead(200, { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-cache' });
  const send = (o) => { if (!res.writableEnded) res.write(JSON.stringify(o) + '\n'); };

  (async () => {
    await fs.mkdir(cdir, { recursive: true });
    if (rotazioni.has(chiave)) await rotazioni.get(chiave);   // M17: il riassunto della sessione precedente prima di ripartire
    const citata = res.interna ? (res.lavoro.sessione || '') : (await readText(path.join(cdir, 'sessione.txt'))).trim();
    const persa = ONLINE && UUID.test(citata) && !existsSync(path.join(SESSIONI_AI, `${citata}.json`));   // il file non c'è più: sessione nuova con gli ultimi scambi, non una storia vuota
    const sess = persa ? '' : citata;
    const riassunto = UUID.test(sess) ? '' : (await readText(path.join(cdir, 'riassunto.md'))).trim();
    // quello che questa sessione non può sapere, in testa al messaggio: per un lavoro nuovo le ultime cose dette, per la chat i lavori fatti intanto
    const filo = res.interna && UUID.test(sess) ? '' : filoBreve(await storico(g, modo), !res.interna);
    const scambi = (persa || (!UUID.test(sess) && !riassunto)) && !res.interna ? filoBreve(await storico(g, modo), false) : '';
    const premessa = (scambi ? `\n\nUltimi scambi della chat con il designer, solo per contesto:\n${scambi}` : '') + (!filo ? '' : res.interna ? `\n\nUltimi scambi della chat con il designer, solo per contesto:\n${filo}`
      : `\n\nDopo l'ultimo messaggio il server ha fatto questi lavori sui file del gioco (rileggi quei file prima di modificarli):\n${filo}`);
    const memoriaGioco = (riassunto || (res.interna && !UUID.test(sess))) && g !== '@persone' ? (await readText(path.join(dir, 'memoria.md'))).trim().slice(0, 12000) : '';
    const domandeAperte = riassunto ? (await readText(path.join(cdir, 'domande-aperte.md'))).replace(/^# .*\n+/, '').trim() : '';
    // M25: la risposta alla domanda DM cambia modalità (brainstorming / chat normale)
    const dm = g !== '@persone' && modo !== 'digital' ? /\bDM\s*:\s*([^\n]*)/i.exec(testo) : null;
    if (dm) {
      const gj = await readJSON(path.join(dir, 'gioco.json'), {});
      gj.modalita = /chat normale/i.test(dm[1]) ? 'chat' : /brainstorming/i.test(dm[1]) ? 'brainstorming' : gj.modalita;
      await scrivi(path.join(dir, 'gioco.json'), JSON.stringify(gj, null, 2) + '\n');
    }
    const brevePrima = g === '@persone' ? null : await readJSON(path.join(dir, 'regole-brevi.json'), null);
    const regolePrima = g === '@persone' ? '' : await readText(path.join(baseOf(g), 'digital', 'regole.gd'));
    const aspettoPrima = g === '@persone' ? null : await readJSON(path.join(baseOf(g), 'digital', 'aspetto.json'), null);
    const notaBreve = g === '@persone' ? '' : await promptBreve(g).catch(() => '');
    // la fase dei componenti: con un regolamento vero e l'aspetto non ancora scelto, il co-designer la propone (non nella chat Digital)
    const notaAspetto = g !== '@persone' && modo !== 'digital' && !res.interna && !(await aspettoConfermato(g)) && (await readText(path.join(dir, 'regolamento.md'))).trim().length > 2000
      ? '\n\nFase dei componenti: il designer non ha ancora scelto l\'aspetto del gioco (tema, stile delle illustrazioni, tipo di carta, dorso, tavolo, tracciati, plancia, pedine). Dopo aver risposto al suo messaggio, se le regole non sono in discussione proprio ora, apri questa fase con le domande a opzioni (guida aspetto.md, già nel prompt), una o due per turno.' : '';
    const imp = await impostazioni();
    // brainstorming (intervista, consigliata) o rapida (come Lovable): la sceglie il designer all'inizio, sta in gioco.json
    const scelta = (await readJSON(path.join(dir, 'gioco.json'), {})).modalita;
    const modalita = ['rapida', 'chat'].includes(scelta) ? scelta : 'brainstorming';
    const importa = !!res.interna && (res.lavoro.importa ||= /^(Importa il regolamento|Costruisci la versione digitale)/.test(testo));   // anche nelle correzioni dello stesso import
    // M25: nel brainstorming le domande saltate tornano, e ogni tanto si chiede se continuare
    let notaBrainstorm = '';
    if (g !== '@persone' && modo !== 'digital' && modalita === 'brainstorming' && !res.interna) {
      const dj = await readJSON(path.join(cdir, 'domande.json'), {});
      const saltate = Object.entries(dj).filter(([k, v]) => k !== '_ultime' && v.aperta && !(dj._ultime || []).includes(k));
      if (saltate.length) notaBrainstorm += '\n\nDomande che avevi fatto e che il designer ha saltato: ' + saltate.map(([k, v]) => k + ' · ' + v.testo).join('; ')
        + '. Dopo aver risposto al suo messaggio, se non sta parlando d\'altro, ripresentane una o due con lo stesso numero (❓ **Dn · titolo**) e le opzioni, senza dire che le aveva saltate.';
      const turni = (await readText(path.join(cdir, 'storico.jsonl'))).split('\n').filter((l) => l.includes('"ruolo":"designer"') && !l.includes('"interna":true')).length + 1;
      if (turni % OGNI_QUANTI_TURNI === 0) notaBrainstorm += '\n\nIn fondo a questa risposta, come ultima domanda, chiedi al designer come continuare, esattamente così:\n\n❓ **DM · Come continuiamo**: continuiamo il brainstorming o passiamo alla chat normale (rispondo e basta, senza giri di domande)?\n- [ ] Continuiamo il brainstorming\n- [ ] Passiamo alla chat normale\n\n➡ Consiglio: continuiamo il brainstorming finché le regole non sono chiare.';
    }
    // spawn senza shell: il prompt passa come argomento intero, nessun problema di virgolette
    const args = ['-p', '--output-format', 'stream-json', '--verbose', '--include-partial-messages',
      '--permission-mode', 'acceptEdits', '--tools', 'Read,Write,Edit,Glob,Grep',
      '--setting-sources', '', '--strict-mcp-config', '--disable-slash-commands', // niente impostazioni (nemmeno quelle .claude del gioco: possono avviare comandi), hook, plugin e MCP personali
      '--add-dir', PERSONE, '--add-dir', CONOSCENZA, '--add-dir', TEMPLATE_DIR, '--add-dir', TEMPLATE_GIOCHI, '--add-dir', DIGITAL, '--add-dir', GUIDE, ...(existsSync(LIBRERIA) ? ['--add-dir', LIBRERIA] : []), '--append-system-prompt', (await guidaTurno({ modo, modalita, importa })) + promptAggiuntivo(imp) + (await promptLibreria())];
    // M78.2 (E11): quello che cambia a ogni turno va in testa al messaggio, non nel prompt di sistema: una nota diversa lì fa riscrivere in cache tutta la storia
    const aDati = g !== '@persone' && modo === 'digital' ? await partitaDati(g) : null, tabellone = Boolean(aDati?.caselle), voci = tabellone ? '"partita" e "caselle"' : '"partita"';
    const notaDati = aDati ? `\n\nQuesto gioco è fatto di soli dati: le regole stanno in digital/aspetto.json, in ${voci}, e digital/regole.gd ha una riga sola. Per cambiare una regola cambia solo ${voci}, con le voci qui sotto. Solo se una regola non ci sta («NON BASTA») scrivi digital/regole.gd per intero, con tutte le regole di ${voci}${tabellone ? '' : ', e togli "partita" da aspetto.json'}.\n\n${await leggiGuide(guideDi(aDati.partita))}` : '';
    const note = (notaLingua(req, testo) + notaBreve + notaAspetto + notaBrainstorm + notaDati
      + (riassunto ? `\n\nRiassunto della conversazione fin qui (la chat riparte ogni tanto da una sessione nuova per restare veloce; il designer vede ancora tutti i messaggi; la verità sta nei file del gioco, rileggili se serve):\n${riassunto}` : '')
      // dopo la rotazione: la memoria del gioco e le domande ancora senza risposta, perché la sessione nuova non le perda
      + (g !== '@persone' ? `${memoriaGioco ? `\n\nmemoria.md del gioco:\n${memoriaGioco}` : ''}${domandeAperte ? `\n\nDomande che hai fatto e che il designer non ha ancora risposto (non rifarle uguali, riprendile quando serve):\n${domandeAperte}` : ''}` : '')
      + premessa).trim();
    // le istruzioni (guide e note) superano il limite di Windows per la riga di comando (32.767 caratteri): vanno in un file
    const iSp = args.indexOf('--append-system-prompt');
    if (iSp >= 0) {
      const fileIstr = path.join(cdir, 'istruzioni.md');
      await fs.writeFile(fileIstr, args[iSp + 1]);
      args.splice(iSp, 2, '--append-system-prompt-file', fileIstr);
    }
    // velocità: se il designer non ha scelto un modello, la chat usa Sonnet con ragionamento medio (risposte in pochi secondi)
    args.push('--model', imp.modello || 'sonnet');
    // M24: l'import (turni del server) è lavoro meccanico: ragionamento basso, meno token scritti e meno tempo
    if (!imp.effort) args.push('--effort', res.interna ? 'low' : 'medium');
    if (imp.effort) args.push('--effort', imp.effort);
    if (UUID.test(sess)) args.push('--resume', sess);
    const funzione = res.funzione || (g === '@persone' ? 'persone' : modo || 'chat');
    const proc = lanciaClaude(args, { cwd: dir, windowsHide: true, funzione, cacheLunga: !res.interna });   // M82.6: la chat si rilegge dopo una pausa, i lavori del server no
    processi.set(chiave, proc);
    proc.on('close', () => processi.delete(chiave));
    let scaduto = false, concluso = false;   // concluso: è arrivato il risultato; senza, la risposta è tagliata a metà
    const timer = setTimeout(() => { scaduto = true; proc.kill(); }, DURATA_TURNO);
    let buf = '', risposta = '', sessione = sess, errore = '', stderr = '', uso = null, contesto = 0;
    const inizio = new Date().toISOString();
    const file = new Set();
    proc.stdin.end(`<note-di-mintboard>\nIstruzioni per questo turno, da seguire; non le ha scritte il designer: non citarle.\n\n${note}\n</note-di-mintboard>\n\n${testo}`);
    proc.stderr.on('data', (d) => { stderr = (stderr + d).slice(-2000); });
    proc.stdout.setEncoding?.('utf8');   // un accento a cavallo di due pezzi non si rompe
    proc.stdout.on('data', (d) => {
      buf += d;
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i); buf = buf.slice(i + 1);
        let o; try { o = JSON.parse(line); } catch { continue; }
        if (o.session_id) sessione = o.session_id;
        if (o.type === 'stream_event') {
          const e = o.event;
          if (e.type === 'message_start' && risposta && !risposta.endsWith('\n\n')) { risposta += '\n\n'; send({ t: 'testo', d: '\n\n' }); }
          if (e.type === 'content_block_delta' && e.delta?.type === 'text_delta') { risposta += e.delta.text; send({ t: 'testo', d: e.delta.text }); }
        } else if (o.type === 'assistant') {
          const mu = o.message?.usage;
          if (mu) contesto = Math.max(contesto, (mu.input_tokens || 0) + (mu.cache_read_input_tokens || 0) + (mu.cache_creation_input_tokens || 0));
          for (const c of o.message?.content || []) {
            if (c.type !== 'tool_use') continue;
            const fp = c.input?.file_path || c.input?.path || '';
            const rel = fp ? path.relative(dir, path.resolve(dir, fp)).split(path.sep).join('/') : (c.input?.pattern || '');
            if (['Write', 'Edit'].includes(c.name) && rel && !rel.startsWith('..')) file.add(rel);
            send({ t: 'strumento', nome: c.name, file: rel });
          }
        } else if (o.type === 'result') {
          concluso = true;
          if (o.is_error) errore = String(o.result || 'Errore del co-designer');
          const u = o.usage || {};
          uso = { input: u.input_tokens || 0, output: u.output_tokens || 0, cache_lettura: u.cache_read_input_tokens || 0,
            cache_scrittura: u.cache_creation_input_tokens || 0, costo_usd: o.total_cost_usd || 0, secondi: Math.round((o.duration_ms || 0) / 1000),
            risparmio: imp.risparmio, modello: imp.modello || 'sonnet', effort: imp.effort || (res.interna ? 'low' : 'medium'),
            ...(o.mintboard ? { crediti: o.mintboard.crediti, saldo: o.mintboard.saldo, modello: o.mintboard.modello || 'automatico', effort: undefined } : {}) };   // online: il modello e l'effort li sceglie la porta   // online: crediti spesi e saldo dalla porta   // i valori usati davvero (il predefinito della chat è Sonnet medio)
        }
      }
    });
    proc.on('error', (e) => { errore = `Non riesco ad avviare Claude Code (${e.code || e.message}). È installato e hai fatto il login?`; });
    proc.on('close', async (code) => {
      clearTimeout(timer);
      let righe = [];
      // M24 (proposta 5): il costo del turno. total_cost_usd è cumulativo nella sessione ripresa (Bottino Stellare: 3,37 USD
      // erano la sessione intera, il turno 0,70): si toglie l'ultimo totale noto; senza, se la sessione era ripresa, si stima.
      if (uso) {
        const prima = UUID.test(sess) ? [...(await leggiUso(cdir).catch(() => []))].reverse().find((u) => u.sessione === sessione && (u.costo_sessione_usd ?? null) !== null) : null;
        uso.costo_sessione_usd = uso.costo_usd;
        uso.costo_turno_usd = prima ? Math.max(0, uso.costo_usd - prima.costo_sessione_usd) : UUID.test(sess) ? stimaCosto(uso) : uso.costo_usd;
        uso.costo_usd = uso.costo_turno_usd;   // nello storico (e nelle somme della pagina) il costo è del turno
      }
      let guasto = '';
      const annullato = annullati.delete(chiave);
      if (annullato) errore = 'annullato';
      if (!errore && (code || !concluso)) errore = scaduto ? 'Il turno è durato troppo e si è fermato a metà: riprova con una richiesta più piccola.' : stderr.trim().split('\n').pop() || (code ? `Claude Code è uscito con codice ${code}` : 'La risposta si è interrotta a metà: riprova.');
      try {
        if (res.interna) res.lavoro.sessione = sessione;
        else if (UUID.test(sessione)) await fs.writeFile(path.join(cdir, 'sessione.txt'), sessione);
        const ora = new Date().toISOString();
        let anteprima;
        if (g !== '@persone') { const t = await ripristinaScelte(g, aspettoPrima).catch((e) => (console.error('scelte', e), [])); if (t.length) console.log(`scelte del designer ripristinate in ${g}: ${t.join(', ')}`); }
        if (!errore && [...file].some((f) => /^digital\/(aspetto\.json|regole\.gd)$/.test(f))) {
          send({ t: 'strumento', nome: 'Il motore ridisegna i componenti', file: '' });
          anteprima = await anteprimaComponenti(g).catch(() => undefined);
        }
        if (g !== '@persone' && !errore && file.has('digital/regole.gd')) {
          send({ t: 'strumento', nome: 'Traduco i testi nuovi in inglese', file: '' });
          const t = await traduciRegole(g, regolePrima).catch((e) => (console.error('inglese', g, e), null));
          // il totale del turno comprende la traduzione, che si vede anche da sola; costo_sessione_usd no: è della sessione di Sonnet
          if (t) uso = { ...sommaUso(uso, t), inglese: { costo_usd: t.costo_usd, ...(t.crediti != null ? { crediti: t.crediti } : {}) } };
        }
        if (uso && !annullato) uso = await conSospesi(cdir, uso).catch((e) => (console.error('uso', e), uso));
        if (g !== '@persone' && errore && !regolePrima && file.has('digital/regole.gd')) await segnaInglese(g, true).catch(() => {});   // regole nate in un turno finito male
        // "usa la mappa Valle del fiume" in chat: il co-designer scrive libreria-usa.json, il server fa lo stesso Usa della pagina
        if (g !== '@persone') await richiesteLibreriaDaChat(g, file).catch((e) => console.error('libreria', e));
        righe = [{ ruolo: 'designer', testo, ora: inizio, ...(res.interna ? { interna: true } : {}) }];   // interna: un turno del motore, non scritto dal designer
        if (risposta || errore) righe.push({ ruolo: 'co-designer', testo: risposta, file: [...file], errore: errore || undefined, uso: uso || undefined, anteprima, ora });
        if (!annullato) await fs.appendFile(path.join(cdir, 'storico.jsonl'), righe.map((r) => JSON.stringify(r)).join('\n') + '\n');
        if (g !== '@persone' && !errore) await timbraBreve(g, modo, file, brevePrima).catch((e) => console.error('breve', e));
        if (!res.interna) await aggiornaDomande(cdir, testo, risposta).catch((e) => console.error('domande', e));
        if (g !== '@persone' && file.has('asset/ritagli.json')) {
          send({ t: 'strumento', nome: 'Ritaglio le immagini', file: '' });
          for (const f of await ritagliDaChat(g).catch(() => [])) file.add(f);
        }
        if (uso && UUID.test(sessione)) {
          const usi = (await leggiUso(cdir)).filter((u) => u.sessione === sessione && !u.evento);
          const turno = usi.length + 1;
          await fs.appendFile(path.join(cdir, 'uso.jsonl'), JSON.stringify({ ora, sessione, turno, funzione, secondi: uso.secondi, contesto, letti: uso.input + uso.cache_lettura + uso.cache_scrittura, scritti: uso.output, costo_turno_usd: uso.costo_turno_usd, costo_sessione_usd: uso.costo_sessione_usd, modello: uso.modello }) + '\n');
          if (!res.interna && (turno >= ROTAZIONE.turni || contesto > ROTAZIONE.contesto)) ruotaSessione(chiave, cdir, sessione, { turno, contesto });
        }
      } catch (e) {   // per esempio disco pieno: il turno si chiude con un errore, il server resta in piedi
        console.error('chiusura del turno', g, modo, e);
        guasto = `Il turno è finito ma non sono riuscito a salvarlo tutto: ${e.message}`;
      } finally {
        occupati.delete(chiave);
        // il gioco digitale segue il gioco: regolamento, carte o meccaniche cambiati in chat → si costruisce o si aggiorna in background
        const perDigital = g !== '@persone' && !res.interna   /* anche dopo un errore: i file cambiati restano cambiati */ && modo !== 'digital' && [...file].some((f) => /^(regolamento\.md|materiali\/carte\.csv|meccaniche\.md|digital\/richiesta\.md|digital\/aspetto\.json)$/.test(f));
        if (perDigital) send({ t: 'strumento', nome: 'Modifiche segnate per il gioco digitale: si applicano quando premi Prova il gioco', file: '' });
        send({ t: 'fine', annullato: annullato || undefined, file: [...file], errore: errore || guasto || undefined, uso: uso || undefined, anteprima: righe?.at(-1)?.anteprima });
        res.end();
        // richiesta 21: tema.json scritto in chat si controlla subito; con errori il co-designer lo corregge (un giro solo)
        if (g !== '@persone' && !errore && file.has('digital/tema/tema.json') && !correzioniTema.has(g)) correggiTema(g).catch((e) => console.error('tema', e));
        if (perDigital) segnaDaApplicare(g, [...file]).catch((e) => console.error('da applicare', e));   // M40.1: si applicano su Prova il gioco / Gioca
        // una regola nuova chiesta nella chat Digital: il co-designer la porta nel regolamento (la verità resta il regolamento)
        if (g !== '@persone' && !errore && modo === 'digital' && (!res.interna || file.has('richiesta-regolamento.md')) && !regoleInCorso.has(g) && existsSync(path.join(baseOf(g), 'richiesta-regolamento.md'))) (async () => {
          regoleInCorso.add(g);   // una rimasta da un turno fallito si riprova al prossimo messaggio
          const p = path.join(baseOf(g), 'richiesta-regolamento.md');
          const r = (await readText(p)).trim();
          if (r) await turnoRiuscito(g, `Nella chat Digital il designer ha chiesto questa regola, già messa nel prototipo: ${r}
Portala in regolamento.md, meccaniche.md e regole-brevi.json (con la differenza in "cambiato"). Senza domande; in chat una riga.`, '', 'richiesta-regola');
          await consumata(p, r);
        })().catch((e) => console.error('richiesta regolamento', e)).finally(() => regoleInCorso.delete(g));
      }
    });
  })().catch((e) => { console.error('chat', g, modo, e); occupati.delete(chiave); send({ t: 'fine', errore: e.message }); res.end(); });
}

// M17: le miniature (?w=480 nelle gallerie) stanno in dashboard/cache/miniature/, rifatte se l'originale cambia
// online stanno nel volume dell'utente (MINTBOARD_MINIATURE), se no si perdono a ogni spegnimento; quelle dei cataloghi sono già nell'immagine (MINIATURE_PRONTE)
const MINIATURE_PRONTE = path.join(ROOT, 'dashboard', 'cache', 'miniature'), MINIATURE = process.env.MINTBOARD_MINIATURE || MINIATURE_PRONTE;
export const fileMiniatura = (p, w, dir = MINIATURE) => path.join(dir, `${createHash('sha1').update(p).digest('hex').slice(0, 20)}-${w}.webp`);
/** La miniatura già fatta e non più vecchia dell'originale, o null. */
async function trovaMiniatura(p, w, st) {
  for (const dir of new Set([MINIATURE, MINIATURE_PRONTE])) {
    const file = fileMiniatura(p, w, dir), m = await fs.stat(file).catch(() => null);
    if (m && m.mtimeMs >= st.mtimeMs) return { file, st: m };
  }
  return null;
}
const IMG_RIDUCIBILE = /\.(png|jpe?g|webp)$/i;
const _daFare = new Map();   // destinazione → [sorgente, destinazione, larghezza]
let _lotto = null;
/** Le miniature mancanti si fanno a lotti, con un solo Godot headless (niente dipendenze nuove). */
function accodaMiniatura(src, dst, w) {
  _daFare.set(dst, [src, dst, w]);
  if (_lotto) return;
  _lotto = setTimeout(async () => {
    const voci = [..._daFare.values()];
    _daFare.clear();
    try {
      const exe = await godotBin();
      if (exe && voci.length) {
        await fs.mkdir(MINIATURE, { recursive: true });
        const lista = path.join(MINIATURE, `lotto-${Date.now()}.json`);
        await scrivi(lista, JSON.stringify(voci));
        const consolle = exe.replace(/\.exe$/i, '_console.exe');
        await esegui(existsSync(consolle) ? consolle : exe, ['--headless', '--path', DIGITAL, '-s', path.join(ROOT, 'dashboard', 'strumenti', 'miniature.gd'), '--', lista], 300000).catch(() => null);
        await fs.rm(lista, { force: true });
      }
    } catch (e) { console.error('miniature', e);
    } finally {
      _lotto = null;
      if (_daFare.size) accodaMiniatura(..._daFare.values().next().value);   // arrivate mentre lavorava: un altro lotto
    }
  }, 400);
}

/** La pagina della dashboard esegue solo gli script di Mintboard: un testo malevolo dentro un gioco ricevuto non può farne partire altri. */
async function soloScriptNostri() {
  const html = await fs.readFile(path.join(PUB, 'index.html'), 'utf8');
  const inLinea = [...html.matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g)].map((m) => `'sha256-${createHash('sha256').update(m[1].replace(/\r\n/g, '\n')).digest('base64')}'`);
  return `script-src 'self' ${inLinea.join(' ')}; object-src 'none'; base-uri 'none'`;
}

/** I file con ETag e Last-Modified (risposta 304 se il browser li ha già); ?w= chiede la miniatura di un'immagine. */
/** br (M79.1): se accanto c'è <file>.br, non più vecchio dell'originale, va quello a chi lo accetta. */
export async function serveFile(req, res, url, p, utente = false, br = false) {
  try {
    if (CHIAVI_LINK.test(p)) throw 0;   // M82.2: le chiavi dei link non escono mai dal server
    let st = await fs.stat(p);
    if (!st.isFile()) throw 0;
    let file = p, tipo = TYPES[path.extname(p).toLowerCase()] || 'application/octet-stream';
    const w = Number(url?.searchParams.get('w')) > 480 ? 1200 : 480;   // due misure sole: ogni misura in più è un file che resta sul disco
    if (url?.searchParams.get('w') && IMG_RIDUCIBILE.test(p) && st.size > 60 * 1024) {
      let mini = await trovaMiniatura(p, w, st);
      if (!mini) {
        accodaMiniatura(p, fileMiniatura(p, w), w);   // sul PC intanto l'originale; dalla prossima visita la miniatura
        // online un originale da qualche MB si scarica più piano di quanto ci mette la miniatura: la si aspetta (al massimo 20 s)
        for (let i = 0; ONLINE && st.size > 300 * 1024 && !mini && i < 100 && !res.destroyed; i++) { await new Promise((ok) => setTimeout(ok, 200)); mini = await trovaMiniatura(p, w, st); }
      }
      if (mini) { file = mini.file; st = mini.st; tipo = 'image/webp'; }
    }
    const compresso = br ? await fs.stat(`${p}.br`).catch(() => null) : null;
    const conBr = Boolean(compresso) && compresso.mtimeMs >= st.mtimeMs;   // più vecchio: il motore è stato riesportato dopo, darebbe un gioco rotto
    const mandaBr = conBr && String(req?.headers['accept-encoding'] || '').split(',').some((x) => { const [n, q] = x.split(';'); return n.trim() === 'br' && !/q=0(\.0*)?$/.test((q || '').trim()); });
    if (mandaBr) { file = `${p}.br`; st = compresso; }
    const etag = `W/"${mandaBr ? 'br-' : ''}${st.size.toString(16)}-${Math.round(st.mtimeMs).toString(16)}"`;
    const testa = { 'Content-Type': tipo, 'X-Content-Type-Options': 'nosniff', ETag: etag, ...(conBr ? { Vary: 'Accept-Encoding' } : {}), ...(mandaBr ? { 'Content-Encoding': 'br' } : {}),
      // i file caricati (HTML, SVG, XML) si aprono senza script: non agiscono a nome della dashboard
      ...(utente && /html|svg|xml/.test(tipo) ? { 'Content-Security-Policy': 'sandbox' } : {}), 'Last-Modified': new Date(st.mtimeMs).toUTCString(),
      // le immagini dei cataloghi cambiano di rado: un'ora senza chiedere; il resto si riconvalida (304) a ogni uso
      'Cache-Control': /^image\//.test(tipo) && !p.startsWith(GIOCHI) ? 'public, max-age=3600' : 'no-cache' };
    if (req?.headers['if-none-match'] === etag) { res.writeHead(304, testa).end(); return; }
    res.writeHead(200, { ...testa, 'Content-Length': st.size });
    pipeline(createReadStream(file), res, () => {});   // un file sparito mentre si legge chiude la risposta, non il server
  } catch { if (!res.headersSent) res.writeHead(404).end('Non trovato'); }
}

const code = new Map();
/** f parte quando è finito tutto quello messo prima nella stessa coda (anche se è fallito). */
const inCoda = (k, f) => { const p = (code.get(k) || Promise.resolve()).then(() => f()); code.set(k, p.catch(() => {})); return p; };
// Sul PC la dashboard risponde solo a sé stessa: un altro sito aperto nel browser non la comanda (CSRF, DNS rebinding);
const LOOPBACK = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);
const NOME_LOCALE = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;
export function ammessa(req, url) {
  if (ONLINE) return true;
  const host = String(req.headers.host || '').toLowerCase(), origine = req.headers.origin;
  if (origine) {
    const o = URL.canParse(origine) ? new URL(origine) : null;
    const porta = (h) => h.split(':').pop();
    if (!o || (o.host !== host && !(NOME_LOCALE.test(o.host) && NOME_LOCALE.test(host) && porta(o.host) === porta(host)))) return false;
  }
  if (LOOPBACK.has(req.socket.remoteAddress)) return NOME_LOCALE.test(host);
  return false;   // dagli altri computer niente
}
const server = http.createServer(async (req, res) => {
  try {
    if (!URL.canParse(req.url, 'http://localhost')) throw fail(400, 'Indirizzo non valido');
    const url = new URL(req.url, 'http://localhost');
    if (!ONLINE) res.setHeader('Content-Security-Policy', "frame-ancestors 'self'");   // nessun altro sito mette la dashboard in una cornice; online decide la porta
    if (!ammessa(req, url)) throw fail(403, 'Richiesta non permessa');
    const route = routes[`${req.method} ${url.pathname}`];
    if (ONLINE && SOLO_PC[`${req.method} ${url.pathname}`]) throw fail(503, SOLO_PC[`${req.method} ${url.pathname}`]);
    if (req.method === 'POST' && url.pathname === '/api/chat') {
      const { testo } = JSON.parse((await body(req, 200 * 1024)).toString() || '{}');
      if (!testo?.trim()) throw fail(400, 'Scrivi un messaggio');
      chat(req, res, url.searchParams.get('g'), testo.trim(), url.searchParams.get('modo') || '');
    } else if (route) {
      // le scritture dell'editor di carte, una alla volta per gioco: leggono e riscrivono carte.json e _mazzo.json, e due insieme si cancellano a vicenda
      const data = await (req.method === 'POST' && url.pathname.startsWith('/api/carte-editor/') ? inCoda(`carte:${url.searchParams.get('g')}`, () => route(req, url.searchParams)) : route(req, url.searchParams));
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' }).end(JSON.stringify(data));
    } else if (req.method === 'GET' && url.pathname.startsWith('/gioca/')) {
      const [, , g, ...resto] = url.pathname.split('/');
      if (!(await fattaQui(decodeURIComponent(g), 'web'))) throw fail(409, 'Questa versione web non è stata esportata qui: apri il gioco con «Apri sul web», nella scheda Digital');
      const p = inside(path.join(baseOf(decodeURIComponent(g)), 'digital', 'build', 'web'), decodeURIComponent(resto.join('/')) || 'index.html');
      if (url.searchParams.get('schermo') === 'intero' && path.basename(p) === 'index.html') {   // M59.9: «Schermo intero» dalla dashboard
        const html = (await readText(p)).replace('</head>', `${SCHERMO_INTERO}</head>`);
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' }).end(html);
      } else await serveFile(req, res, url, p);
    } else if (req.method === 'GET' && url.pathname.startsWith('/motore/')) {   // M59.1: il motore web unico
      const p = inside(MOTORE_WEB, decodeURIComponent(url.pathname.slice('/motore/'.length)) || 'index.html');
      if (url.searchParams.get('schermo') === 'intero' && path.basename(p) === 'index.html') {   // M59.9
        const html = (await readText(p)).replace('</head>', `${SCHERMO_INTERO}</head>`);
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' }).end(html);
      } else await serveFile(req, res, url, p, false, true);
    } else if (req.method === 'GET' && /^\/motore-web\/([\w-]+\.(mjs|html))?$/.test(url.pathname)) {   // M81.5: la pagina leggera dei giochi a dati; non le prove né la guida
      await serveFile(req, res, url, path.join(ROOT, 'motore-web', url.pathname.slice('/motore-web/'.length) || 'index.html'));
    } else if (req.method === 'GET' && /^\/pacchetto\/[^/]+\.json$/.test(url.pathname)) {   // M59.1: il gioco come dati; M59.4: solo con un link attivo, nella sua versione
      let g = decodeURIComponent(url.pathname.slice('/pacchetto/'.length, -'.json'.length));
      const id = url.searchParams.get('link');
      if (!['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress)) throw fail(403, 'Il gioco si apre solo da questo computer');
      if (!(await fattaQui(g, 'pacchetto.json'))) throw fail(409, 'Questo pacchetto non è stato fatto qui: apri il gioco con «Apri sul web», nella scheda Digital');
      await serveFile(req, res, url, path.join(baseOf(g), 'digital', 'build', 'pacchetto.json'));
    } else if (req.method === 'GET' && url.pathname === '/api/stampa3d/scarica') {   // M73.2: il file per lo slicer
      const q = url.searchParams, formato = q.get('formato') === 'stl' ? 'stl' : '3mf';
      const valori = JSON.parse(q.get('v') || '{}');
      const { file, dir } = await S3D.rendi(q.get('ricetta'), valori, formato);
      const nome = `${String(q.get('nome') || q.get('ricetta')).normalize('NFD').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').toLowerCase().slice(0, 80) || 'pezzo'}.${formato}`;
      const dati = await fs.readFile(file);
      await fs.rm(dir, { recursive: true, force: true });
      res.writeHead(200, { 'Content-Type': formato === 'stl' ? 'model/stl' : 'model/3mf', 'Content-Disposition': `attachment; filename="${nome}"`, 'Content-Length': dati.length }).end(dati);
    } else if (req.method === 'GET' && url.pathname === '/api/vetrina/copertina') {   // M60.1: la stessa copertina, per la dashboard
      const p = await copertinaVetrina(url.searchParams.get('g'));
      if (!p) throw fail(404, 'Nessuna copertina');
      await serveFile(req, res, url, p, true);
    } else if (req.method === 'GET' && url.pathname.startsWith('/generi/')) {   // M62.24: l'anatomia delle carte per la guida
      await serveFile(req, res, url, inside(path.join(DIGITAL, 'generi'), decodeURIComponent(url.pathname.slice('/generi/'.length))));
    } else if (req.method === 'GET' && url.pathname.startsWith('/componenti/')) {
      const p = inside(path.join(DIGITAL, 'componenti'), decodeURIComponent(url.pathname.slice('/componenti/'.length)));
      // M76.4: nel repo pubblico questi due cataloghi non ci sono: vuoti, non un errore in console a ogni apertura dell'editor
      if (/^\/componenti\/interfacce\/(interfacce|materiali)\.json$/.test(url.pathname) && !existsSync(p)) return res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' }).end('{}');
      await serveFile(req, res, url, p);
    } else if (req.method === 'GET' && url.pathname.startsWith('/caricati/')) {
      await serveFile(req, res, url, inside(path.join(LIBRERIA, 'caricati'), decodeURIComponent(url.pathname.slice('/caricati/'.length))), true);
    } else if (req.method === 'GET' && url.pathname.startsWith('/meccaniche-img/')) {
      // le illustrazioni delle meccaniche (meccaniche/_illustrazioni/ritagli/, fatte da ritaglia.gd)
      await serveFile(req, res, url, inside(path.join(TEMPLATE_DIR, '_illustrazioni', 'ritagli'), decodeURIComponent(url.pathname.slice('/meccaniche-img/'.length))));
    } else if (req.method === 'GET' && url.pathname === '/api/componenti') {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' }).end(await readText(path.join(DIGITAL, 'componenti', 'catalogo.json')));
    } else if (req.method === 'GET' && url.pathname.startsWith('/fonts/')) {   // M45: i font del motore, per l'editor di carte e le sue esportazioni
      await serveFile(req, res, url, inside(path.join(DIGITAL, 'fonts'), decodeURIComponent(url.pathname.slice('/fonts/'.length))));
    } else if (req.method === 'GET' && url.pathname.startsWith('/template-giochi/')) {
      await serveFile(req, res, url, inside(TEMPLATE_GIOCHI, decodeURIComponent(url.pathname.slice('/template-giochi/'.length))));
    } else if (req.method === 'GET' && url.pathname.startsWith('/temi/')) {
      await serveFile(req, res, url, inside(path.join(DIGITAL, 'temi'), decodeURIComponent(url.pathname.slice('/temi/'.length))));   // temi visivi: temi.json e gli asset di ogni tema
    } else if (req.method === 'GET' && url.pathname.startsWith('/modelli/')) {
      await serveFile(req, res, url, inside(path.join(DIGITAL, 'anteprime'), decodeURIComponent(url.pathname.slice('/modelli/'.length))));
    } else if (req.method === 'GET' && url.pathname === '/raw') {
      await serveFile(req, res, url, inside(baseOf(url.searchParams.get('g')), url.searchParams.get('p')), true);
    } else if (req.method === 'GET') {
      if (url.pathname === '/' || url.pathname === '/index.html') res.setHeader('Content-Security-Policy', [await soloScriptNostri(), res.getHeader('Content-Security-Policy')].filter(Boolean).join('; '));
      await serveFile(req, res, url, inside(PUB, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname.slice(1))));
    } else res.writeHead(405).end();
  } catch (e) {
    const status = e.status || 500;
    if (status === 500) console.error(e);
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' }).end(JSON.stringify({ errore: e.status ? e.message : 'Errore interno del server', ...(e.codice ? { codice: e.codice } : {}) }));
  }
});

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const HOST = '127.0.0.1';   // solo questo computer
  server.listen(PORT, HOST, () => console.log(`Mintboard Dashboard: http://localhost:${PORT}`));
  if (ONLINE) pulisciSessioni(SESSIONI_AI, ROOT).catch((e) => console.error('sessioni AI', e));
  // M78.5: le risposte rimaste in attesa prima di uno spegnimento. Sul PC no: un gioco ricevuto potrebbe far partire da solo un turno a spese di chi lo apre
  if (ONLINE) for (const e of await listDir(GIOCHI)) if (e.isDirectory() && SLUG.test(e.name) && existsSync(fileRisposte(e.name))) applicaRisposte(e.name).catch((x) => console.error('risposta import', x));
}
