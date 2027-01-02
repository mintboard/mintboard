// Stesso seme, stesse mosse: i giochi a dati devono fare la stessa identica partita su Godot e sul motore web.
//   node motore-web/prove/parita.mjs [percorso di Godot] [partite per gioco]
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import readline from 'node:readline'; import assert from 'node:assert'; import { spawnSync } from 'node:child_process';
import { Caso } from '../caso.mjs'; import { creaRegole, scegliMotore, controllaCarte, sistemaCarte, controllaCaselle, sistemaCaselle } from '../motore.mjs'; import { guidePer } from '../guide.mjs'; import { racconta, registra } from '../racconto.mjs';

const qui = import.meta.dirname, radice = path.join(qui, '..', '..'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'parita-'));
process.on('exit', () => fs.rmSync(tmp, { recursive: true, force: true }));
const cartella = path.join(process.env.LOCALAPPDATA || '', 'Programs', 'Godot');
const godot = process.argv[2] || process.env.GODOT_BIN || path.join(cartella, fs.readdirSync(cartella).filter((n) => /console\.exe$/.test(n)).sort().pop());
const partite = Number(process.argv[3]) || 40;
const giochi = path.join(tmp, 'giochi'), aspetti = {};
const metti = (nome, da, nucleo) => { const d = path.join(giochi, nome); fs.mkdirSync(d, { recursive: true }); fs.copyFileSync(path.join(da, 'aspetto.json'), path.join(d, 'aspetto.json')); fs.writeFileSync(path.join(d, 'regole.gd'), `extends "res://nucleo/${nucleo}.gd"\n`); aspetti[nome] = JSON.parse(fs.readFileSync(path.join(d, 'aspetto.json'), 'utf8')); };
for (const g of fs.readdirSync(path.join(qui, 'giochi'))) metti(g, path.join(qui, 'giochi', g), JSON.parse(fs.readFileSync(path.join(qui, 'giochi', g, 'aspetto.json'), 'utf8')).partita.tipo === 'carte' ? 'carte_dati' : 'caselle');
// le aste: per ora le gioca chi le chiede (SOLO_WEB), ma Godot e browser devono già fare la stessa partita
for (const g of fs.readdirSync(path.join(qui, 'giochi-web'))) metti(g, path.join(qui, 'giochi-web', g), 'carte_dati');
for (const g of ['caselle-percorso', 'caselle-valle']) metti(g, path.join(radice, 'digital', 'giochi', g), 'caselle');

const uscita = path.join(tmp, 'partite.jsonl');
const r = spawnSync(godot, ['--headless', '--audio-driver', 'Dummy', '--path', path.join(radice, 'digital'), '-s', path.join(qui, 'parita.gd'), '--', giochi, uscita, String(partite)], { encoding: 'utf8', timeout: 300_000, maxBuffer: 1e8 });
assert(!/SCRIPT ERROR|Parse Error/.test(r.stderr + r.stdout), (r.stderr + r.stdout).slice(0, 1500));
const conti = {};
for await (const riga of readline.createInterface({ input: fs.createReadStream(uscita) })) {
  const p = JSON.parse(riga), w = creaRegole(aspetti[p.gioco]), caso = new Caso(p.seme), nel = `${p.gioco}, seme ${p.seme}`;
  const s = w.setup(Array.from({ length: p.n }, (_, i) => ({ nome: `G${i + 1}` })), caso);
  p.passi.forEach((q, i) => {
    assert.deepStrictEqual(JSON.parse(JSON.stringify({ ...s, log: s.log.slice(-2) })), q.prima, `${nel}, mossa ${i}: stato`);
    const m = w.mosse(s, w.di_turno(s));
    assert.deepStrictEqual(m, q.mosse, `${nel}, mossa ${i}: mosse`);
    w.applica(s, m[q.scelta], caso);
  });
  assert.deepStrictEqual(JSON.parse(JSON.stringify(s)), p.fine, `${nel}: stato finale`);
  assert(w.finita(s), `${nel}: la partita finisce`);
  assert.deepStrictEqual(w.punteggi(s), p.punti, `${nel}: punti`);
  assert.strictEqual(w.vincitore(s), p.vince, `${nel}: vincitore`);
  (conti[p.gioco] ??= { partite: 0, mosse: 0 }).partite++; conti[p.gioco].mosse += p.passi.length;
}
assert.strictEqual(Object.keys(conti).length, Object.keys(aspetti).length);
for (const [g, c] of Object.entries(conti)) console.log(`OK  ${g}: ${c.partite} partite identiche, ${c.mosse} mosse`);

const maree = aspetti.maree;
assert.strictEqual(scegliMotore(maree, 'extends "res://nucleo/carte_dati.gd"\n').motore, 'web');
assert.strictEqual(scegliMotore(maree, 'extends "res://nucleo/carte_dati.gd"\nfunc finita(s): return true\n').motore, 'godot');
assert.strictEqual(scegliMotore({ ...maree, partita: { ...maree.partita, asta: 3 } }).motore, 'godot');
assert.strictEqual(scegliMotore({ partita: { tipo: 'territori' }, caselle: [{}] }).motore, 'godot');
assert.strictEqual(scegliMotore({}).motore, 'godot');
assert(controllaCarte({ ...maree.partita, poteri: { drago: [{ pesca: 1 }] } })[0].includes('drago'));
assert(controllaCarte({ ...maree.partita, mano: 12 })[0].includes('non bastano'));
// ogni famiglia: il suo gioco passa il controllo, e un errore tipico viene rifiutato
for (const [g, a] of Object.entries(aspetti)) if (a.partita.tipo === 'carte') assert.deepStrictEqual(controllaCarte(a.partita, true, { soloWeb: true }), [], g);
// senza dirlo, le voci nuove si rifiutano: chi non sa raccontarle non le accetta per sbaglio
for (const g of Object.keys(aspetti)) if (aspetti[g].partita.tipo === 'carte') assert.strictEqual(controllaCarte(aspetti[g].partita).length === 0, ['maree', 'erbario'].includes(g), g);
// e si racconta per intero, in tutte e tre le lingue
const LINGUE = ['it', 'en'];
for (const [g, a] of Object.entries(aspetti)) if (a.partita.tipo === 'carte') for (const lingua of LINGUE) for (const x of Object.values(racconta(a.partita, lingua)).flat()) assert(x && !/undefined|null|\[object|NaN/.test(x) && !x.endsWith(': '), `${g}: ${x}`);
const rifiuta = (g, cambia, atteso) => { const p = structuredClone(aspetti[g].partita); cambia(p); const e = controllaCarte(p, true); assert(e.some((x) => x.includes(atteso)), `${g}: ${e}`); };
rifiuta('venti', (p) => { p.prese.coppie = true; }, '«coppie» non esiste');
rifiuta('ombre', (p) => { p.giocatori = [2, 3]; }, 'non si dividono in parti uguali');
rifiuta('volpi', (p) => { p.turno = [{ scegli: ['gioca'] }]; }, 'turno');
rifiuta('borgo', (p) => { p.poteri = { [Object.keys(p.poteri || {})[0] || p.mazzo.carte[0].nome]: [{ ruba: 1 }] }; }, 'nel draft «ruba» non si può');
rifiuta('nuvole', (p) => { p.turno = [{ scegli: ['gioca'], volte: 'libere' }]; }, 'compra_mercato');
rifiuta('relitti', (p) => { p.fine = [{ davanti: 5 }]; }, 'mazzetto');
rifiuta('falo', (p) => { p.costi = { fuoco: { oro: 1 } }; }, 'la risorsa «oro» non è in');
rifiuta('falo', (p) => { p.poteri[Object.keys(p.poteri)[0]] = [{ pesca: 1, da: 'scelto' }]; }, '"da": "scelto" vuole');
rifiuta('conchiglie', (p) => { p.dadi.scheda[0].coppia = 2; }, '«coppia» non esiste');
rifiuta('gambero', (p) => { p.fine = []; }, 'fine');
rifiuta('tetti', (p) => { p.dadi.sorte.perde = [1, 2, 3, 4, 5, 6]; }, 'non tutte');
for (const g of ['isole', 'mulino']) assert.deepStrictEqual(controllaCaselle(aspetti[g]), [], g);
const storto = structuredClone(aspetti.mulino); storto.caselle[0].azione = { paga: { oro: 1 }, vinci: true };
assert(controllaCaselle(storto).some((x) => x.includes('«vinci» non esiste')) && controllaCaselle(storto).some((x) => x.includes('nessuna casella dà «oro»')));
const corto = sistemaCaselle({ partita: { tipo: 'percorso', nome: 'P', lunghezza: 20, dadi: 1 }, caselle: [{ ordine: 7, nome: 'Ponte', azione: { muovi: 4 } }] });
assert(corto.caselle.length === 20 && corto.caselle[6].nome === 'Ponte' && !controllaCaselle(corto).length, 'il percorso si completa da solo');
const { carte, ...mazzo } = aspetti.erbario.partita.mazzo;
assert.deepStrictEqual(sistemaCarte({ ...aspetti.erbario.partita, mazzo, carte }), aspetti.erbario.partita);
{ const p = sistemaCarte({ tipo: 'carte', mazzetto: {}, acquisti: 1, risorse: { soffi: 0 }, mazzo: { mercato: true, carte: [{ nome: 'A', mercato: true }] } });
  assert.deepStrictEqual(p, { tipo: 'carte', mazzetto: {}, risorse: { acquisti: 1, soffi: 0 }, mazzo: { carte: [{ nome: 'A' }] }, mercato: true }); }
const semi = (s) => sistemaCarte({ tipo: 'carte', mazzo: { semi: s } }).mazzo.semi;
assert.deepStrictEqual(semi({ rosso: null, Luna: '#abcdef', Oro: 'gold' }), { rosso: '#C8443A', Luna: '#abcdef', Oro: '#D9A62E' });
const senza = Object.values(semi(['rosso', 'faro', 'onda', 'sale']));
assert(new Set(senza).size === 4 && senza.every((c) => /^#[0-9A-F]{6}$/.test(c)), 'ogni seme ha un colore suo');
// la guida giusta per famiglia, senza AI
const guide = { venti: 'prese', ombre: 'prese', spine: 'prese', volpi: 'draft', nuvole: 'mazzetto', relitti: 'mazzetto', falo: 'costi', borgo: 'draft', conchiglie: 'dadi', gambero: 'dadi', tetti: 'dadi', isole: 'caselle', mulino: 'caselle' };
for (const [g, k] of Object.entries(guide)) { const p = aspetti[g].partita, l = guidePer(`${p.descrizione} ${p.regole_brevi}`); assert(l.at(-1) === `guide/${k}.md`, `${g}: ${l}`); for (const f of l) assert(fs.existsSync(path.join(qui, '..', f))); }
assert.deepStrictEqual(guidePer(aspetti.maree.partita.regole_brevi), ['guida-carte.md']);
assert(!guidePer('Ogni carta comprata o presa in mano si scopre dal mazzo. La carta presa va in mano.').includes('guide/prese.md'), 'prendere una carta non è un gioco di prese');
assert(guidePer('servono le prese').includes('guide/prese.md'), 'il motivo di un NON BASTA');
// ogni "partita" d'esempio scritta in una guida passa il controllo
for (const m of fs.readFileSync(path.join(qui, '../guide/prese.md'), 'utf8').matchAll(/^Esempio: `(.*)`$/gm)) assert.deepStrictEqual(controllaCarte(JSON.parse(m[1]), true), []);
console.log('OK  scelta del motore e controllo dei dati');
