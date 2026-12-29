// Le aste a dati, solo motore web (Godot non le sa ancora fare). Uso: node motore-web/prove/aste.mjs
import fs from 'node:fs'; import path from 'node:path'; import assert from 'node:assert';
import { Caso } from '../caso.mjs'; import { creaRegole, scegliMotore, controllaCarte } from '../motore.mjs'; import { guidePer } from '../guide.mjs'; import { racconta } from '../racconto.mjs'; import { scegli } from '../ia.mjs';

const qui = import.meta.dirname, leggi = (g) => JSON.parse(fs.readFileSync(path.join(qui, 'giochi-web', g, 'aspetto.json'), 'utf8'));
const giochi = Object.fromEntries(fs.readdirSync(path.join(qui, 'giochi-web')).map((g) => [g, leggi(g)]));
const web = { soloWeb: true }, nomi = (n) => Array.from({ length: n }, (_, i) => ({ nome: `G${i + 1}` }));
const prova = (cambi = {}, base = giochi.lanterne) => ({ ...base, partita: { ...base.partita, ...cambi } });

// chiuse finché Godot non le gioca: lo studio non le accetta e il link non le manda al browser
for (const [g, a] of Object.entries(giochi)) {
  assert.deepStrictEqual(controllaCarte(a.partita, true, web), [], g);
  for (const e of [controllaCarte(a.partita), controllaCarte(a.partita, true)]) assert(e.length && /asta/.test(e[0]), `${g}: ${e}`);
  assert.strictEqual(scegliMotore(a).motore, 'godot', g);
}

const rifiuta = (cambi, atteso, base) => { const e = controllaCarte(prova(cambi, base).partita, true, web); assert(e.some((x) => x.includes(atteso)), `${JSON.stringify(cambi)}: ${e}`); };
const a = giochi.lanterne.partita.asta;
rifiuta({ asta: { ...a, tipo: 'olandese' } }, 'asta.tipo');
rifiuta({ asta: { ...a, moneta: 'oro' } }, 'asta.moneta');
rifiuta({ asta: { ...a, ribasso: true } }, '«ribasso» non esiste');
rifiuta({ asta: { ...a, minimo: 30 } }, 'nessuno può offrire');
rifiuta({ risorse: { monete: 99 } }, 'al massimo con 40');
rifiuta({ turno: [{ scegli: ['passa'] }] }, 'turno');
rifiuta({ mano: 3 }, '«mano» non si usa');
rifiuta({ giocatori: [1, 3] }, 'almeno 2');
rifiuta({ poteri: { Rossa: [{ pesca: 1 }] } }, 'nelle aste «pesca» non si può');
rifiuta({ draft: { passa: 'sinistra' } }, 'non si usano insieme');

// tante partite: finiscono, nessuna carta si perde, i soldi tornano, stesso seme = stessa partita
for (const [g, asp] of Object.entries(giochi)) {
  const w = creaRegole(asp), p = asp.partita, [min, max] = p.giocatori, m = p.asta.moneta, quante = w._mazzo().length;
  let mosse = 0, vendute = 0, scartate = 0;
  for (let seme = 1; seme <= 300; seme++) {
    const n = min + (seme % (max - min + 1)), gioca = () => {
      const caso = new Caso(seme), s = w.setup(nomi(n), caso), scelte = new Caso(seme + 1000);
      let spesi = 0, guadagni = 0, aste = 0, visto = s.round;
      while (!w.finita(s)) {
        const l = w.mosse(s, s.turno), soldi = () => s.risorse.reduce((t, r) => t + r[m], 0), prima = soldi();
        assert(l.length >= 2, `${g}, seme ${seme}: chi è di turno ha sempre una scelta`);
        assert(l.every((x) => x.quante >= 0 && x.quante <= s.risorse[s.turno][m]), `${g}: offerta oltre i soldi`);
        const da = seme % 2 ? l : w.mosse_ia(s, s.turno);
        w.applica(s, da[scelte.randi_range(0, da.length - 1)], caso);
        mosse++;
        if (s.round !== visto) { aste += s.round - visto; visto = s.round; } else assert.strictEqual(soldi(), prima, `${g}: fuori dalla fine di un'asta i soldi non si muovono`);
        assert.strictEqual(s.mazzo.length + s.fila.length + s.scarti.length + s.davanti.flat().length, quante, `${g}, seme ${seme}: le carte`);
        assert(s.risorse.every((r) => r[m] >= 0), `${g}: soldi sotto zero`);
      }
      return s;
    };
    const s = gioca();
    assert.deepStrictEqual(gioca(), s, `${g}, seme ${seme}: stesso seme, stessa partita`);
    assert(s.mosse < 1000, `${g}: partita senza fine`);
    assert(w.punteggi(s).every(Number.isInteger) && w.vincitore(s) >= -1);
    vendute += s.davanti.flat().length; scartate += s.scarti.length;
  }
  assert(vendute > scartate, `${g}: quasi tutto si scarta (${vendute} vendute, ${scartate} scartate)`);
  console.log(`OK  ${g}: 300 partite, ${mosse} mosse, ${vendute} carte vendute, ${scartate} scartate`);
}

/* le regole, una per una */
const inizio = (asp, n = 3, seme = 7) => { const w = creaRegole(asp), caso = new Caso(seme), s = w.setup(nomi(n), caso); return { w, s, fa: (azione, quante = 0) => { const l = w.mosse(s, s.turno).find((x) => x.azione === azione && x.quante === quante); assert(l, `${azione} ${quante} non è tra le mosse: ${JSON.stringify(w.mosse(s, s.turno))}`); w.applica(s, l, caso); } }; };
{ const { s, fa } = inizio(giochi.lanterne);
  const lotto = s.fila[0].titolo;
  fa('offri', 2); fa('passa'); fa('offri', 5);
  assert.strictEqual(s.turno, 0, 'chi è passato resta fuori, tocca di nuovo al primo');
  fa('passa');
  assert.deepStrictEqual([s.davanti[2].map((c) => c.titolo), s.risorse.map((r) => r.monete), s.round, s.turno], [[lotto], [18, 18, 13], 2, 1], 'vince l\'ultima offerta, paga, apre il successivo');
  fa('passa'); fa('passa'); fa('passa');
  assert(s.scarti.length === 1 && s.round === 3, 'nessuna offerta: la carta si scarta');
}
{ const { w, s, fa } = inizio(prova({ asta: { tipo: 'segreta', moneta: 'monete' } }));
  fa('offri', 4); fa('offri', 4);
  const x = w.determinizza(s, 2, new Caso(3));
  assert(x.offerte[2] === null && x.offerte[0] <= 18, 'l\'avversario non legge le offerte segrete');
  assert(!s.log.at(-1).includes('4'), 'l\'offerta segreta non sta nel racconto');
  fa('passa');
  assert.deepStrictEqual(s.risorse.map((r) => r.monete), [14, 18, 18], 'a parità vince chi viene prima da chi apre');
}
{ const { w, s, fa } = inizio(giochi.cisterne);
  fa('offri', 2);
  assert(w.mosse(s, 1).every((x) => x.azione === 'passa' || x.quante > 2), 'si offre sempre di più');
  fa('offri', 6); fa('passa');
  assert(s.davanti[1].length === 1 && s.risorse[1].gettoni === 16 && s.round === 2, 'un giro solo: 21 - 6, più la rendita dell\'asta dopo');
}
{ const { w, s, fa } = inizio(prova({ risorse: { monete: 3 } }));
  fa('offri', 3);
  assert(s.round === 2 && s.davanti[0].length === 1, 'chi non può rilanciare non viene nemmeno chiamato');
  assert(w.mosse(s, s.turno).length === 4);
}

// l'avversario gioca fino in fondo
for (const [g, asp] of Object.entries(giochi)) {
  const w = creaRegole(asp), caso = new Caso(5), s = w.setup(nomi(asp.partita.giocatori[0]), caso);
  for (let k = 0; !w.finita(s); k++) { assert(k < 1000); w.applica(s, scegli(w, s, s.turno, new Caso(k), 5), caso); }
  console.log(`OK  ${g}: partita tra avversari artificiali, punti ${w.punteggi(s)}`);
}

// il riassunto a parole, nelle due lingue, e la guida
for (const [g, asp] of Object.entries(giochi)) {
  for (const lingua of ['it', 'en']) for (const x of Object.values(racconta(asp.partita, lingua)).flat()) assert(x && !/undefined|null|\[object|NaN/.test(x) && !x.endsWith(': '), `${g}: ${x}`);
  const testo = `${asp.partita.descrizione} ${asp.partita.regole_brevi}`;
  assert.deepStrictEqual(guidePer(testo, web), ['guida-carte.md', 'guide/aste.md'], g);
  assert(!guidePer(testo).includes('guide/aste.md'), 'di base lo studio non legge la guida delle aste');
}
assert(/Offerta minima: 2/.test(racconta(giochi.cisterne.partita).famiglia.join()), 'il minimo delle aste non si confonde con quello dei dadi');
for (const g of fs.readdirSync(path.join(qui, 'giochi'))) { const p = JSON.parse(fs.readFileSync(path.join(qui, 'giochi', g, 'aspetto.json'), 'utf8')).partita; assert.deepStrictEqual(guidePer(`${p.descrizione} ${p.regole_brevi}`, web), guidePer(`${p.descrizione} ${p.regole_brevi}`), `${g}: le altre famiglie non cambiano guida`); }
for (const m of fs.readFileSync(path.join(qui, '../guide/aste.md'), 'utf8').matchAll(/^Esempio: `(.*)`$/gm)) assert.deepStrictEqual(controllaCarte(JSON.parse(m[1]), true, web), []);
console.log('OK  controllo, regole, racconto e guida delle aste');
