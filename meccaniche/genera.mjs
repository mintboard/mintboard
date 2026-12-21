// Genera conoscenza e template dai dati: node meccaniche/genera.mjs
// - conoscenza/meccaniche.md e conoscenza/categorie.md (le pagine lette dal co-designer)
// - meccaniche/<meccanica>/ per ognuna delle 200 meccaniche BGG: template.json (la scheda wiki), guida.md,
//   e flusso.json + setup.json quando c'è un avvio pronto (conoscenza/dati/avvio.mjs).
// Le illustrazioni sono proprie: meccaniche/_illustrazioni/ritagli/<id>.png (ritagliate da _illustrazioni/ritaglia.gd), servite in /meccaniche-img/.
// Niente peso, giocatori o durata: un template è la meccanica, non un gioco.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import m1 from '../conoscenza/dati/meccaniche-1.mjs';
import m2 from '../conoscenza/dati/meccaniche-2.mjs';
import m3 from '../conoscenza/dati/meccaniche-3.mjs';
import m4 from '../conoscenza/dati/meccaniche-4.mjs';
import categorie from '../conoscenza/dati/categorie.mjs';
import EN from '../conoscenza/dati/meccaniche-en.mjs';
import { GENERI } from '../conoscenza/dati/avvio.mjs';

const QUI = path.dirname(fileURLToPath(import.meta.url));
const CON = path.join(QUI, '..', 'conoscenza');
const BGG = JSON.parse(fs.readFileSync(path.join(CON, 'meccaniche-bgg.json'), 'utf8')).meccaniche;
const illustrazione = (id) => (fs.existsSync(path.join(QUI, '_illustrazioni', 'ritagli', `${id}.png`)) ? { url: `/meccaniche-img/${id}.png`, fonte: 'Reiner Engine' } : null);

export const slug = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const lista = (s, sep) => String(s || '').split(sep).map((x) => x.trim()).filter((x) => x && !/\(no\)/.test(x));

// genere di partenza → meccanica che lo rappresenta (il suo flusso e il suo setup diventano l'avvio della meccanica)
const AVVIO_DI = { 'deck-building': 'Deck, Bag, and Pool Building', draft: 'Closed Drafting', astratto: 'Pattern Building', 'piazzamento-lavoratori': 'Worker Placement',
  'piazzamento-tessere': 'Tile Placement', 'controllo-territorio': 'Area Majority / Influence', 'roll-and-write': 'Paper-and-Pencil', 'bag-building': 'Chit-Pull System',
  'collezione-rotte': 'Network and Route Building', 'engine-building': 'Tech Trees / Tech Tracks', cooperativo: 'Cooperative Game', 'deduzione-sociale': 'Hidden Roles',
  prese: 'Trick-taking', corsa: 'Race', 'push-your-luck': 'Push Your Luck', aste: 'Auction / Bidding', party: 'Storytelling', avventura: 'Scenario / Mission / Campaign Game',
  'duello-carte': 'Card Play Conflict Resolution', 'commercio-sviluppo': 'Trading' };
const AVVII = Object.fromEntries(GENERI.map((g) => [AVVIO_DI[g.id], g]));

const famiglie = [...m1, ...m2, ...m3, ...m4];
const MECCANICHE = famiglie.flatMap(([famiglia, voci]) => voci.map(([nome_bgg, nome, descrizione, come, giochi, pregi, rischi, domande, collegate]) => ({
  id: slug(nome_bgg), nome, nome_en: nome_bgg, nome_bgg, famiglia, descrizione, descrizione_en: EN[slug(nome_bgg)], come_funziona: come, giochi: lista(giochi, '·'), pregi, rischi,
  domande: lista(domande, '|'), collegate: lista(collegate, '|'), immagine: illustrazione(slug(nome_bgg)),
})));
const PER_NOME = Object.fromEntries(MECCANICHE.map((m) => [m.nome_bgg, m]));

// controlli: tutte e sole le meccaniche BGG, collegamenti validi, avvii agganciati
const nomi = MECCANICHE.map((m) => m.nome_bgg);
const mancano = BGG.filter((n) => !nomi.includes(n));
if (mancano.length || nomi.length !== BGG.length) throw new Error(`meccaniche: mancano ${mancano.join(', ')}`);
for (const m of MECCANICHE) for (const k of m.collegate) if (!PER_NOME[k]) throw new Error(`${m.nome_bgg}: collegata sconosciuta «${k}»`);
for (const [g, n] of Object.entries(AVVIO_DI)) if (!PER_NOME[n]) throw new Error(`avvio ${g}: meccanica sconosciuta «${n}»`);

/* ---------- conoscenza/meccaniche.md ---------- */
const riga = (m) => `| **${m.nome_bgg}** | ${m.nome}: ${m.descrizione} | ${m.giochi.join(', ')} | ✓ ${m.pregi} ✗ ${m.rischi} |`;
fs.writeFileSync(path.join(CON, 'meccaniche.md'), `# Le meccaniche dei giochi da tavolo

Tutte le ${MECCANICHE.length} meccaniche dell'elenco di BoardGameGeek (letto il 2026-11-26, nomi originali in grassetto), spiegate in italiano e raggruppate in ${famiglie.length} famiglie. Per ognuna: cosa è, giochi principali che la usano, pregi ✓ e rischi ✗ per chi la progetta. La scheda completa di ogni meccanica (come funziona, domande per l'intervista, meccaniche collegate) è il suo template: \`../meccaniche/<meccanica>/guida.md\`.

## Come la usa il co-designer

- Il designer descrive qualcosa che ha in mente ("ognuno sceglie una carta e passa le altre a sinistra"): cerca qui la meccanica, **dagli il nome** (italiano e nome BGG), spiegala in due righe con un gioco famoso di esempio e chiedi se è quella.
- Leggi solo la riga o la famiglia che serve (cerca il nome o una parola chiave), non tutto il file.
- I rischi ✗ non sono divieti: sono le domande da fare al designer prima di sceglierle.
- Le categorie (tema, genere, pubblico, formato) sono in \`categorie.md\`.
- File generato da \`meccaniche/genera.mjs\`: si modificano i dati in \`conoscenza/dati/\`.

## Famiglie

${famiglie.map(([f, v], i) => `${i + 1}. ${f} (${v.length})`).join('\n')}

${famiglie.map(([f], i) => `## ${i + 1}. ${f}

| Meccanica | Cosa è | Giochi principali | Da sapere |
|---|---|---|---|
${MECCANICHE.filter((m) => m.famiglia === f).map(riga).join('\n')}`).join('\n\n')}
`);

/* ---------- conoscenza/categorie.md ---------- */
const gruppi = [...new Set(categorie.map((c) => c[2]))];
fs.writeFileSync(path.join(CON, 'categorie.md'), `# Le categorie dei giochi da tavolo

Le ${categorie.length} categorie dell'elenco di BoardGameGeek (letto il 2026-11-26, nomi originali in grassetto), spiegate in italiano. Le categorie dicono **di cosa parla** un gioco e **a chi si rivolge** (tema, genere, pubblico, formato); le meccaniche, in \`meccaniche.md\`, dicono **come si gioca**. Un gioco ha di solito 2-4 categorie. File generato da \`template/genera.mjs\`.

${gruppi.map((g) => `## ${g}

| Categoria | In italiano | Cosa indica | Esempi |
|---|---|---|---|
${categorie.filter((c) => c[2] === g).map(([n, it, , d, es]) => `| **${n}** | ${it} | ${d} | ${lista(es, '·').join(', ')} |`).join('\n')}`).join('\n\n')}
`);
fs.writeFileSync(path.join(CON, 'categorie.json'), JSON.stringify(categorie.map(([nome_bgg, nome, gruppo, descrizione, es]) => ({ nome_bgg, nome, gruppo, descrizione, esempi: lista(es, '·') })), null, 1) + '\n');

/* ---------- meccaniche/<meccanica>/ ---------- */
const guida = (m) => {
  const avvio = AVVII[m.nome_bgg];
  return `# ${m.nome} (${m.nome_bgg})

> Famiglia **${m.famiglia}**. Scheda della meccanica: il gioco del designer la userà a modo suo. I giochi citati servono a capire, non a essere copiati.

## Cos'è

${m.descrizione}

## Come funziona

${m.come_funziona}

## Giochi principali che la usano

${m.giochi.map((g) => `- ${g}`).join('\n')}

## Pregi e rischi

- ✓ ${m.pregi}
- ✗ ${m.rischi}

## Domande da fare al designer

${m.domande.map((d) => `- ${d}`).join('\n')}${avvio ? `\n${avvio.domande.map((d) => `- ${d}`).join('\n')}` : ''}
${avvio ? `
## Avvio pronto per il tavolo

Creando un gioco da questa scheda il tavolo parte con un flusso del turno e un setup tipici (${avvio.nome.toLowerCase()}, sul modello di ${avvio.ispirato_a.join(', ')}):

${avvio.flusso.fasi.map((f, i) => `${i + 1}. **${f.nome}** (${f.chi}): ${f.azioni.map((a) => a.testo.charAt(0).toLowerCase() + a.testo.slice(1)).join('; ')}.`).join('\n')}

Insidie da discutere: ${avvio.insidie.join(' ')}
` : ''}
## Meccaniche collegate

${m.collegate.map((k) => `- ${PER_NOME[k].nome} (**${k}**): \`../${PER_NOME[k].id}/guida.md\``).join('\n')}
`;
};

// via le cartelle dei vecchi template per genere: ora i template sono le meccaniche
const ids = new Set(MECCANICHE.map((m) => m.id));
// le cartelle che cominciano con _ (es. _illustrazioni: i fogli approvati) non sono template e non si toccano mai
for (const e of fs.readdirSync(QUI, { withFileTypes: true })) if (e.isDirectory() && !e.name.startsWith('_') && !ids.has(e.name)) fs.rmSync(path.join(QUI, e.name), { recursive: true });
for (const m of MECCANICHE) {
  const dir = path.join(QUI, m.id);
  fs.mkdirSync(dir, { recursive: true });
  const avvio = AVVII[m.nome_bgg];
  fs.writeFileSync(path.join(dir, 'template.json'), JSON.stringify({ ...m, ordine: MECCANICHE.indexOf(m), avvio: Boolean(avvio) }, null, 2) + '\n');
  fs.writeFileSync(path.join(dir, 'guida.md'), guida(m));
  for (const f of ['flusso.json', 'setup.json']) fs.rmSync(path.join(dir, f), { force: true });
  if (avvio) {
    fs.writeFileSync(path.join(dir, 'flusso.json'), JSON.stringify({ versione: 1, fine_turno: '', note: '', ...avvio.flusso }, null, 2) + '\n');
    fs.writeFileSync(path.join(dir, 'setup.json'), JSON.stringify({ versione: 1, giocatori: { min: avvio.giocatori.min, max: avvio.giocatori.max, predefiniti: avvio.giocatori.ideale }, ...avvio.setup }, null, 2) + '\n');
  }
}
fs.writeFileSync(path.join(QUI, 'README.md'), `# Template: le meccaniche dei giochi da tavolo

Un template per ognuna delle ${MECCANICHE.length} meccaniche di BoardGameGeek. Ogni scheda è la pagina wiki della meccanica: cos'è, come funziona, giochi principali che la usano, pregi e rischi, domande per l'intervista, meccaniche collegate. Niente peso, numero di giocatori o durata: quelli li decide il gioco. Da una scheda si può far nascere un gioco (dashboard → Template); ${Object.keys(AVVII).length} schede hanno anche un avvio pronto per il tavolo (\`flusso.json\` e \`setup.json\`).

Si rigenerano con \`node meccaniche/genera.mjs\` a partire da \`conoscenza/dati/\`. Illustrazioni in \`meccaniche/_illustrazioni/\`.

${famiglie.map(([f]) => `## ${f}

${MECCANICHE.filter((m) => m.famiglia === f).map((m) => `- [${m.nome}](${m.id}/guida.md) · ${m.nome_bgg}${AVVII[m.nome_bgg] ? ' · avvio pronto' : ''}`).join('\n')}`).join('\n\n')}
`);
console.log(`ok: ${MECCANICHE.length} template, ${Object.keys(AVVII).length} con avvio, ${categorie.length} categorie, ${MECCANICHE.filter((m) => m.immagine).length} illustrazioni`);
