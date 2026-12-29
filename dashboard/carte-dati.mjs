// M81.4, M81.7: un gioco nuovo si prova prima a descriverlo con i soli dati (guide di motore-web/), senza far scrivere codice all'AI.
// Scala: Haiku; se il controllo rifiuta, Haiku con i soli errori; poi Sonnet. «NON BASTA: …» o tutto rifiutato = il percorso di prima, con regole.gd.
import { controllaCarte, controllaCaselle, creaRegole, sistemaCarte, sistemaCaselle } from '../motore-web/motore.mjs';
import { guidePer } from '../motore-web/guide.mjs';
import { racconta } from '../motore-web/racconto.mjs';
import { azioneTesto } from '../motore-web/caselle.mjs';
import { Caso } from '../motore-web/caso.mjs';
import { scegli } from '../motore-web/ia.mjs';

const MAX_TESTO = 30000;   // caratteri: un regolamento più lungo non sta in queste poche voci, non si spende per provarci
export const TABELLONE = ['lavoratori', 'percorso'];

export function leggiRisposta(r) {
  const no = /NON BASTA\s*:?\s*([^\n]*)/i.exec(r);
  if (no) return { nonBasta: no[1].replace(/[`*]/g, '').trim().slice(0, 300) || 'il gioco chiede altro' };
  let j = null; try { j = JSON.parse(r.slice(r.indexOf('{'), r.lastIndexOf('}') + 1)); } catch { return { errori: ['la risposta non è un oggetto JSON valido'] }; }
  const p = j.partita && typeof j.partita === 'object' ? j.partita : j, tema = typeof j.tema === 'string' ? j.tema : '';
  try {
    if (TABELLONE.includes(p.tipo)) {
      const a = { partita: p, caselle: j.caselle ?? p.caselle };
      delete p.caselle; delete p.tema;
      sistemaCaselle(a);
      const errori = controllaCaselle(a);
      return errori.length ? { errori } : { partita: p, caselle: a.caselle, tema };
    }
    sistemaCarte(p);
    if (p.tipo !== 'carte') return { errori: ['partita.tipo: deve essere "carte", "lavoratori" o "percorso"'] };
    const errori = controllaCarte(p, true);
    return errori.length ? { errori } : { partita: p, tema };
  } catch (e) { return { errori: [`struttura non valida: ${e.message}`] }; }
}

/** Le guide di un gioco già descritto: dai blocchi che usa, non dal testo. */
export function guideDi(p) {
  if (TABELLONE.includes(p.tipo)) return ['guide/caselle.md'];
  if (p.dadi) return ['guide/dadi.md'];
  const famiglia = ['prese', 'draft', 'mazzetto'].find((k) => p[k]);
  return ['guida-carte.md', ...(p.risorse || p.costi || famiglia === 'mazzetto' ? ['guide/costi.md'] : []), ...(famiglia ? [`guide/${famiglia}.md`] : [])];
}
/** Il gioco di motore-web/prove/giochi/ da mostrare come esempio con quelle guide. */
export function esempioPer(guide, testo) {
  const ha = (k) => guide.includes(`guide/${k}.md`);
  if (ha('caselle')) return /lavorator|meeple|\bworker/i.test(testo) ? 'mulino' : 'isole';
  if (ha('dadi')) return /\bsched[ae]\b|combinazion|\bscore ?(?:card|sheet|pad)|\bboxes\b/i.test(testo) ? 'conchiglie' : 'tetti';
  return ha('prese') ? 'ombre' : ha('draft') ? 'volpi' : ha('mazzetto') ? 'relitti' : ha('costi') ? 'falo' : 'maree';
}
/** L'esempio come testo: di un tabellone solo quello che l'AI deve scrivere, senza misure e senza le caselle vuote, che si aggiungono da sole. */
export function testoEsempio({ partita, caselle }) {
  if (!caselle) return `Esempio di "partita":\n${JSON.stringify(partita)}`;
  const percorso = partita.tipo === 'percorso';
  const corte = caselle.filter((c) => !percorso || c.azione).map(({ forma, x, y, l, h, w, colore, contenitore, id, ordine, ...c }) => (percorso ? { ordine, ...c } : { id, ...c }));
  return `Esempio:\n${JSON.stringify({ partita: { ...partita, ...(percorso ? { lunghezza: caselle.length } : {}) }, caselle: corte })}`;
}
// «NON BASTA: servono le prese» senza la guida delle prese: si riprova una volta con quella. Le guide di carte si sommano, dadi e tabellone no.
function altreGuide(guide, motivo) {
  const nuove = guidePer(motivo).filter((g) => g !== 'guida-carte.md' && !guide.includes(g));
  if (!nuove.length) return null;
  const sola = nuove.find((g) => /caselle|dadi/.test(g));
  return sola ? [sola] : [...new Set(['guida-carte.md', ...guide.filter((g) => !/caselle|dadi/.test(g)), ...nuove])];
}

/** materiale(guide) → { guida, esempio }, i due testi per l'AI. chiedi(modello, prompt) → testo.
 *  Torna { partita, caselle? } se il gioco sta nei dati, se no { motivo } (può essere ''). tentativi: chi ha risposto e com'è andata. */
export async function descriviCarte({ materiale, testo, carte = '', temi = [], chiedi, fermo = () => false }) {
  const tentativi = [];
  if ((testo + carte).length > MAX_TESTO) return { motivo: '', tentativi };
  const componi = async (guide) => {
    const { guida, esempio } = await materiale(guide), tabellone = guide.includes('guide/caselle.md'), diCarte = !tabellone && !guide.includes('guide/dadi.md');
    return `${guida}\n\n${esempio}\n\nRegolamento del gioco:\n${testo}${carte && diCarte ? `\n\nLe carte del designer (CSV): copiale come sono in mazzo.carte, compresa la colonna immagine:\n${carte}` : ''}

Descrivi questo gioco. Rispondi solo con un oggetto JSON {"partita": {…, "tipo": ${tabellone ? '"lavoratori" oppure "percorso"' : '"carte"'}}, ${tabellone ? '"caselle": […], ' : ''}"tema": "<id>"}, oppure solo con «NON BASTA: <che cosa manca>» se ${diCarte ? 'non è un gioco di carte o se ' : ''}una regola non sta in queste voci. Copia i numeri dal regolamento: non inventarne. Nomi, descrizione, regole_brevi e testi restano nella lingua del regolamento: il titolo, le carte e le risorse si chiamano come lì. Un valore che il regolamento non dice non si scrive${diCarte ? ', tranne i colori dei semi: se mancano li scegli tu, adatti al gioco' : ''}.${temi.length ? `
"tema" è l'ambientazione più vicina, tra queste: ${temi.map((t) => `${t.id} (${t.nome})`).join(', ')}.` : ''}`;
  };
  let guide = guidePer(testo), base = await componi(guide), prima = null, altra = false;
  const scala = [['haiku', false], ['haiku', true], ['sonnet', false]];
  for (let k = 0; k < scala.length; k++) {
    if (fermo()) break;
    const [modello, corregge] = scala[k];
    const r = await chiedi(modello, corregge ? `${base}\n\nLa tua risposta di prima:\n${prima.risposta}\n\nIl controllo l'ha rifiutata. Correggi solo questi errori:\n- ${prima.errori.slice(0, 20).join('\n- ')}` : base);
    if (!r) { tentativi.push({ modello, guide, esito: 'nessuna risposta' }); break; }   // crediti finiti o AI ferma: non si insiste
    const x = leggiRisposta(r);
    tentativi.push({ modello, guide, esito: x.partita ? 'accettato' : x.nonBasta ? 'non basta' : 'rifiutato', ...(x.errori ? { errori: x.errori.slice(0, 8) } : {}) });
    if (x.partita) return { partita: x.partita, ...(x.caselle ? { caselle: x.caselle } : {}), tema: temi.some((t) => t.id === x.tema) ? x.tema : '', tentativi };
    if (x.nonBasta) {
      const nuove = altra ? null : altreGuide(guide, x.nonBasta);
      if (!nuove) return { motivo: x.nonBasta, tentativi };
      altra = true; guide = nuove; base = await componi(guide); k = -1;   // da capo, con la guida che mancava
    } else prima = { risposta: r, errori: x.errori };
  }
  return { motivo: '', tentativi };
}

/* ---------- il riassunto delle regole capite: dai dati, senza AI (le frasi delle carte sono di motore-web/racconto.mjs) ---------- */
const L = {
  it: {
    titoli: { mazzo: 'Il mazzo', preparazione: 'Si comincia', famiglia: 'Come si gioca', turno: 'Nel tuo turno', caselle: 'Le caselle', poteri: 'Poteri delle carte', fine: 'La partita finisce', punti: 'Punti, sulle carte davanti a te', pareggio: 'In caso di pareggio' },
    costi: 'Risorse e costi', puntiDi: { prese: 'Punti, sulle carte vinte', mazzetto: 'Punti, su tutte le carte del tuo mazzo', caselle: 'Punti' },
    semi: (s, v, c) => `${s.join(', ')}: valori ${v.join(', ')}, ${c === 1 ? 'una copia' : `${c} copie`} di ogni carta`, tot: (n) => `In tutto ${n} carte`,
    speciale: (c) => `${c.nome}: ${[c.seme || 'senza seme', c.valore ? `valore ${c.valore}` : 'senza valore', `${c.copie ?? 1} ${(c.copie ?? 1) === 1 ? 'copia' : 'copie'}`].join(', ')}`,
    giocatori: ([a, b]) => `Giocatori: ${a === b ? a : `da ${a} a ${b}`}`, mano: (n) => (n ? `${n} ${n === 1 ? 'carta' : 'carte'} in mano a testa` : 'Si parte senza carte in mano'), fila: (n) => `${n} ${n === 1 ? 'carta scoperta' : 'carte scoperte'} al centro`,
    valore: 'Ogni carta di valore', schede: 'Quando tutte le schede sono piene', mani: 'Finite le mani',
    pari: { meno_mano: 'vince chi ha meno carte in mano', piu_davanti: 'vince chi ha più carte davanti' }, pariNo: 'resta pareggio',
    lavoratori: (n) => `${n} ${n === 1 ? 'lavoratore' : 'lavoratori'} a testa`, risorse: (r) => `Si parte con ${r}`, piazza: 'Metti un lavoratore su una casella libera: paghi e ricevi quello che dice', casa: 'Quando tutti hanno finito i lavoratori, tornano a casa e comincia un altro round',
    posti: (n) => (n === null ? 'posti senza limite' : `${n} ${n === 1 ? 'posto' : 'posti'}`), primo: 'il primo la blocca', unaVolta: 'una volta a testa per round', round: (n) => `Dopo ${n} round`, segnati: 'Quelli scritti sulle caselle', avanzo: (n) => `1 ogni ${n === 1 ? 'risorsa avanzata' : `${n} risorse avanzate`}`,
    tira: (n, f) => `Tiri ${n} ${n === 1 ? 'dado' : 'dadi'}${f === 6 ? '' : ` a ${f} facce`}, avanzi e fai quello che dice la casella`, lunghezza: (n) => `Un percorso di ${n} caselle`, casella: 'Casella', traguardo: 'Quando qualcuno arriva in fondo: vince', arrivo: { rimbalza: 'In fondo serve il numero esatto: chi lo supera torna indietro', fermo: 'In fondo serve il numero esatto: chi lo supera resta dov\'è' }, niente: 'nessun effetto',
  },
  en: {
    titoli: { mazzo: 'The deck', preparazione: 'Setup', famiglia: 'How it plays', turno: 'On your turn', caselle: 'The spaces', poteri: 'Card powers', fine: 'The game ends', punti: 'Points, on the cards in front of you', pareggio: 'If tied' },
    costi: 'Resources and costs', puntiDi: { prese: 'Points, on the cards you win', mazzetto: 'Points, on every card in your deck', caselle: 'Points' },
    semi: (s, v, c) => `${s.join(', ')}: values ${v.join(', ')}, ${c === 1 ? 'one copy' : `${c} copies`} of each card`, tot: (n) => `${n} cards in total`,
    speciale: (c) => `${c.nome}: ${[c.seme || 'no suit', c.valore ? `value ${c.valore}` : 'no value', `${c.copie ?? 1} ${(c.copie ?? 1) === 1 ? 'copy' : 'copies'}`].join(', ')}`,
    giocatori: ([a, b]) => `Players: ${a === b ? a : `${a} to ${b}`}`, mano: (n) => (n ? `${n} ${n === 1 ? 'card' : 'cards'} in hand each` : 'You start with no cards in hand'), fila: (n) => `${n} face-up ${n === 1 ? 'card' : 'cards'} in the centre`,
    valore: 'Every card of value', schede: 'When every score sheet is full', mani: 'After the last hand',
    pari: { meno_mano: 'whoever has fewer cards in hand wins', piu_davanti: 'whoever has more cards in front wins' }, pariNo: 'it stays a draw',
    lavoratori: (n) => `${n} ${n === 1 ? 'worker' : 'workers'} each`, risorse: (r) => `You start with ${r}`, piazza: 'Place a worker on a free space: you pay and receive what it says', casa: 'When everyone is out of workers they go home and a new round begins',
    posti: (n) => (n === null ? 'unlimited places' : `${n} ${n === 1 ? 'place' : 'places'}`), primo: 'the first one blocks it', unaVolta: 'once each per round', round: (n) => `After ${n} ${n === 1 ? 'round' : 'rounds'}`, segnati: 'Those written on the spaces', avanzo: (n) => `1 for every ${n === 1 ? 'leftover resource' : `${n} leftover resources`}`,
    tira: (n, f) => `Roll ${n} ${n === 1 ? 'die' : 'dice'}${f === 6 ? '' : ` with ${f} sides`}, move forward and do what the space says`, lunghezza: (n) => `A track of ${n} spaces`, casella: 'Space', traguardo: 'When someone reaches the end: they win', arrivo: { rimbalza: 'You need the exact number to finish: overshoot and you bounce back', fermo: 'You need the exact number to finish: overshoot and you stay put' }, niente: 'no effect',
  },
  de: {
    titoli: { mazzo: 'Das Deck', preparazione: 'Vorbereitung', famiglia: 'So wird gespielt', turno: 'In deinem Zug', caselle: 'Die Felder', poteri: 'Kartenfähigkeiten', fine: 'Spielende', punti: 'Punkte, für die Karten vor dir', pareggio: 'Bei Gleichstand' },
    costi: 'Ressourcen und Kosten', puntiDi: { prese: 'Punkte, für die gewonnenen Karten', mazzetto: 'Punkte, für alle Karten in deinem Deck', caselle: 'Punkte' },
    semi: (s, v, c) => `${s.join(', ')}: Werte ${v.join(', ')}, ${c === 1 ? 'je ein Exemplar' : `je ${c} Exemplare`} pro Karte`, tot: (n) => `${n} Karten insgesamt`,
    speciale: (c) => `${c.nome}: ${[c.seme || 'ohne Farbe', c.valore ? `Wert ${c.valore}` : 'ohne Wert', `${c.copie ?? 1} ${(c.copie ?? 1) === 1 ? 'Exemplar' : 'Exemplare'}`].join(', ')}`,
    giocatori: ([a, b]) => `Spieler: ${a === b ? a : `${a} bis ${b}`}`, mano: (n) => (n ? `${n} ${n === 1 ? 'Handkarte' : 'Handkarten'} pro Person` : 'Start ohne Handkarten'), fila: (n) => `${n} ${n === 1 ? 'offene Karte' : 'offene Karten'} in der Mitte`,
    valore: 'Jede Karte mit Wert', schede: 'Wenn alle Wertungsblätter voll sind', mani: 'Nach der letzten Hand',
    pari: { meno_mano: 'es gewinnt, wer weniger Handkarten hat', piu_davanti: 'es gewinnt, wer mehr Karten vor sich hat' }, pariNo: 'bleibt es unentschieden',
    lavoratori: (n) => `${n} Arbeiter pro Person`, risorse: (r) => `Du startest mit ${r}`, piazza: 'Setz einen Arbeiter auf ein freies Feld: Du zahlst und erhältst, was dort steht', casa: 'Sind alle Arbeiter eingesetzt, kehren sie zurück und eine neue Runde beginnt',
    posti: (n) => (n === null ? 'unbegrenzt viele Plätze' : `${n} ${n === 1 ? 'Platz' : 'Plätze'}`), primo: 'wer zuerst kommt, blockiert es', unaVolta: 'einmal pro Person und Runde', round: (n) => `Nach ${n} ${n === 1 ? 'Runde' : 'Runden'}`, segnati: 'Die auf den Feldern angegebenen', avanzo: (n) => `1 je ${n === 1 ? 'übrige Ressource' : `${n} übrige Ressourcen`}`,
    tira: (n, f) => `Würfle ${n} ${n === 1 ? 'Würfel' : 'Würfel'}${f === 6 ? '' : ` mit ${f} Seiten`}, zieh vor und tu, was das Feld sagt`, lunghezza: (n) => `Eine Strecke aus ${n} Feldern`, casella: 'Feld', traguardo: 'Wer zuerst das Ziel erreicht, gewinnt', arrivo: { rimbalza: 'Ins Ziel braucht es die genaue Zahl: Wer darüber hinauskommt, zieht zurück', fermo: 'Ins Ziel braucht es die genaue Zahl: Wer darüber hinauskäme, bleibt stehen' }, niente: 'kein Effekt',
  },
};
const grande = (s) => s[0].toUpperCase() + s.slice(1), somma = (l) => (l || []).reduce((a, c) => a + (c.copie ?? 1), 0);
const voci = (o) => Object.entries(o || {}).map(([k, v]) => `${v} ${k}`).join(', ');
export const quanteCarte = (p) => Object.keys(p.mazzo?.semi || {}).length * (p.mazzo?.valori?.length || 0) * (p.mazzo?.copie ?? 1) + somma(p.mazzo?.carte);

// azioneTesto di caselle.mjs è in italiano (sono le scritte sul tavolo): qui le stesse voci in inglese e tedesco
const AZIONI = { en: { paga: 'pay', prendi: 'gain', punti: 'points', avanti: 'forward', indietro: 'back', fermo: (n) => `miss ${n} ${n === 1 ? 'turn' : 'turns'}`, ancora: 'roll again' },
  de: { paga: 'zahle', prendi: 'erhalte', punti: 'Punkte', avanti: 'vor', indietro: 'zurück', fermo: (n) => (n === 1 ? '1-mal aussetzen' : `${n}-mal aussetzen`), ancora: 'noch einmal würfeln' } };
const azioneIn = (a = {}, lingua) => { const t = AZIONI[lingua]; return !t ? azioneTesto(a) : [voci(a.paga) && `${t.paga} ${voci(a.paga)}`, voci(a.prendi) && `${t.prendi} ${voci(a.prendi)}`, a.punti !== undefined && `${a.punti < 0 ? '' : '+'}${a.punti} ${t.punti}`,
  a.muovi && `${a.muovi > 0 ? t.avanti : t.indietro} ${Math.abs(a.muovi)}`, a.fermo && t.fermo(a.fermo), a.ancora && t.ancora].filter(Boolean).join(', '); };
function righeCaselle(p, caselle, t, lingua) {
  const percorso = p.tipo === 'percorso', giocatori = t.giocatori(p.giocatori || [2, 4]), partenza = voci(Object.fromEntries(Object.entries(p.risorse || {}).filter(([, v]) => v)));
  const dice = (c) => (percorso ? `${t.casella} ${c.ordine}${c.nome && c.nome !== String(c.ordine) ? `, ${c.nome}` : ''}` : c.nome || c.id);
  return {
    preparazione: percorso ? [giocatori, t.lunghezza(caselle.length)] : [giocatori, t.lavoratori(p.lavoratori ?? 2), ...(partenza ? [t.risorse(partenza)] : [])],
    turno: percorso ? [t.tira(p.dadi ?? 1, p.facce ?? 6), ...(t.arrivo[p.arrivo] ? [t.arrivo[p.arrivo]] : [])] : [t.piazza, t.casa],
    caselle: caselle.filter((c) => !percorso || azioneIn(c.azione, lingua)).map((c) => `${dice(c)}: ${[azioneIn(c.azione, lingua) || t.niente, ...(percorso ? [] : [t.posti(c.illimitato ? null : c.posti ?? 1), c.chi === 'primo' && t.primo, c.una_volta && t.unaVolta])].filter(Boolean).join(', ')}`),
    fine: [percorso ? t.traguardo : t.round(p.round ?? 4)],
    punti: percorso ? [] : [t.segnati, ...((p.avanzo ?? 3) > 0 ? [t.avanzo(p.avanzo ?? 3)] : [])],
  };
}
function righeCarte(p, t, lingua) {
  const m = p.mazzo || {}, semi = Object.keys(m.semi || {}), r = racconta(p, lingua);
  return {
    mazzo: p.dadi ? [] : [t.tot(quanteCarte(p)), ...(semi.length && m.valori?.length ? [t.semi(semi, m.valori, m.copie ?? 1)] : []), ...(m.carte || []).map((c) => t.speciale(c))],
    preparazione: [t.giocatori(p.giocatori || [2, 4]), ...(p.dadi || p.prese?.distribuisci ? [] : [t.mano(p.mano || 0)]), ...(p.fila ? [t.fila(p.fila)] : [])],
    famiglia: r.famiglia, turno: r.turno, poteri: r.poteri.map((x) => x.replace(/^-?\d+(?=:)/, (v) => `${t.valore} ${v}`)),
    fine: r.fine.length ? r.fine : [p.dadi ? t.schede : t.mani], punti: r.punti,
    pareggio: p.dadi ? [] : p.pareggio?.length ? p.pareggio.map((x) => grande(t.pari[x])) : [grande(t.pariNo)],
  };
}
/** [{ id, titolo, righe }]: ogni numero capito, da confrontare col regolamento prima di giocare. caselle: solo per lavoratori e percorso. */
export function riassuntoCarte(p, lingua = 'it', caselle = null) {
  const t = L[lingua], tipo = caselle ? 'caselle' : ['prese', 'draft', 'mazzetto', 'dadi'].find((k) => p[k]);
  const titolo = (id) => (id === 'famiglia' && !tipo ? t.costi : (id === 'punti' && t.puntiDi[tipo]) || t.titoli[id]);
  return Object.entries(caselle ? righeCaselle(p, caselle, t, lingua) : righeCarte(p, t, lingua)).filter(([, r]) => r.length).map(([id, righe]) => ({ id, titolo: titolo(id), righe }));
}

/** gioco: l'aspetto, o la sola partita di un gioco di carte. Le partite di controllo di test/simula.gd, giocate dal gemello JavaScript del nucleo (prove/parita.mjs: stesse mosse): secondi invece di minuti. */
export async function simulaCarte(gioco, { partite = 30, ai = 3, conMassimo = 3, massimo = 3000 } = {}) {
  const a = gioco.partita ? gioco : { partita: gioco }, p = a.partita, w = creaRegole(a), [min, max] = p.giocatori || [2, 4], out = { partite: 0, finite: 0, mosse_medie: 0, vittorie: {}, errori: [] };
  let totale = 0;
  for (let k = 0; k < partite + ai + conMassimo && out.errori.length < 6; k++) {
    const caso = new Caso(1000 + k), s = w.setup(Array.from({ length: k >= partite + ai ? Math.min(6, max) : min }, (_, i) => ({ nome: `G${i + 1}` })), caso), conAI = k >= partite && k < partite + ai;
    let passi = 0;
    for (; !w.finita(s) && passi < massimo; passi++) {
      const l = w.mosse(s, s.turno);
      if (!l.length) { out.errori.push(`partita ${k}: il giocatore ${s.turno} è di turno ma non ha mosse (passo ${passi})`); break; }
      w.applica(s, conAI ? scegli(w, s, s.turno, caso, 5) : l[caso.randi_range(0, l.length - 1)], caso);
    }
    out.partite++; totale += passi;
    if (w.finita(s)) { out.finite++; const v = w.vincitore(s); out.vittorie[v] = (out.vittorie[v] || 0) + 1; } else if (passi >= massimo) out.errori.push(`partita ${k}: non finisce dopo ${massimo} mosse`);
    await new Promise((ok) => setImmediate(ok));   // il server intanto risponde
  }
  out.mosse_medie = Math.round(totale / Math.max(1, out.partite) * 10) / 10;
  return out;
}

/** I minuti scritti nel regolamento («15 minuti», «20-40 min»), senza AI; '' se non ci sono. */
export const durataDa = (testo) => { const m = /(\d{1,3})(?:\s*(?:-|–|a|to)\s*(\d{1,3}))?\s*min(?:ut[eoi]s?|s)?\b/i.exec(testo || ''); return m ? (m[2] ? `${m[1]}–${m[2]} min` : `${m[1]} min`) : ''; };

const parole = (t) => t.split(/\s+/).length;
const lista = (l) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} o ${l.at(-1)}` : `${l[0]}`);
/** Un passo del turno con tutte le sue scelte, in 12 parole al massimo (controllaBreve). */
function passoBreve(f) {
  const v = { pesca_mazzo: 'pesca dal mazzo', pesca_fila: 'prendi una carta dal centro', gioca: 'gioca una carta davanti a te', scarta: f.scegli.includes('gioca') ? 'scartala' : 'scarta una carta', passa: 'passa', compra_fila: 'compra una carta dal centro', compra_mercato: 'compra una carta dal mercato', incassa: 'incassa' };
  const c = { ...v, pesca_fila: 'prendi dal centro', gioca: 'gioca', scarta: 'scarta', compra_fila: 'compra', compra_mercato: 'compra' };
  const frase = (d) => `${grande(lista([...new Set(f.scegli.map((a) => d[a]))]))}${f.volte === 'libere' ? ', quanto vuoi' : (f.volte || 1) > 1 ? `, ${f.volte} volte` : ''}.`;
  return parole(frase(v)) <= 12 ? frase(v) : frase(c);
}
/** I passi brevi di chi non ha "turno": prese, draft, dadi e tabellone. */
function passiBrevi(p) {
  const d = p.dadi, r = p.prese;
  if (p.tipo === 'percorso') return ['Tira e avanza.', 'Fai quello che dice la casella.'];
  if (p.tipo === 'lavoratori') return ['Metti un lavoratore su una casella libera.', 'Paga e ricevi quello che dice.'];
  if (r) return [...(r.promessa ? ['Prometti quante prese farai.'] : []), r.obbligo === 'nessuno' ? 'Gioca la carta che vuoi.' : 'Gioca una carta: rispondi al seme, se puoi.', 'Chi vince la presa apre la prossima.', ...(r.pesca ? ['Dopo la presa tutti pescano.'] : [])];
  if (p.draft) return ['Scegli in segreto una carta dalla mano.', 'Scopritele tutti insieme.', 'Passa la mano al vicino.'];
  if (d?.scheda) return [`Tira fino a ${d.lanci ?? 3} volte, tenendo i dadi che vuoi.`, 'Segna il risultato in una casella vuota.'];
  if (d) return ['Tira i dadi quante volte vuoi.', d.sorte.perde ? `Se esce ${lista(d.sorte.perde)} perdi i punti del turno.` : 'Se niente vale perdi i punti del turno.', 'Fermati per segnare i punti.'];
  const l = (p.turno || []).slice(0, 4).map(passoBreve);
  return l.length > 1 ? l : [...l, 'Poi tocca al giocatore dopo.'];
}
/** Tutte le condizioni di fine, in 18 parole al massimo. */
function fineBreve(p, righe) {
  const c = { mazzo_vuoto: () => 'mazzo vuoto', davanti: (n) => `${n} carte davanti`, round: (n) => `${n} round`, punti: (n) => `${n} punti`, pile_vuote: (n) => `${n} pile finite`, pila: (n) => `pila ${n} finita` };
  const lunga = `${grande(lista(righe.map((x) => x[0].toLowerCase() + x.slice(1))))}.`;
  return parole(lunga) <= 18 ? lunga : `${grande(lista((p.fine || []).flatMap((f) => Object.entries(f).filter(([k, v]) => v && c[k]).map(([k, v]) => c[k](v)))))}.`;
}
/** Le frasi della preparazione che stanno in 18 parole. */
const preparazioneBreve = (righe) => { const l = [...righe]; while (l.length > 1 && parole(l.join('; ')) > 18) l.pop(); return l.length ? `${l.join('; ')}.` : 'Niente da preparare.'; };

/** I file che il resto di Mintboard si aspetta da un import, ricavati dai dati. */
export function fileDaCarte(p, testo = '', caselle = null) {
  const r = Object.fromEntries(riassuntoCarte(p, 'it', caselle).map((x) => [x.id, x.righe])), m = p.mazzo || {}, semi = Object.keys(m.semi || {}), percorso = p.tipo === 'percorso';
  const [a, b] = p.giocatori || [2, 4], giocatori = a === b ? `${a}` : `${a}-${b}`, capita = (l) => (l || []).map((testo) => ({ testo, stato: 'capita' }));
  const turno = [...(r.famiglia || []), ...(r.turno || [])], azioni = [...(r.caselle || []), ...(r.poteri || [])];
  const regole = [r.preparazione, turno, azioni, r.fine, r.punti].flatMap((l) => l || []).length;
  const pezzo = (nome, quantita) => (quantita ? [{ nome, quantita }] : []);
  // "costo" e "per_giocare" si leggono nell'elenco delle carte e si stampano: «2 legna», non un oggetto
  const carta = ({ copie, colore, ...c }, perOgnuno = 1) => ({ mazzo: 'carte', ...Object.fromEntries(Object.entries(c).map(([k, v]) => [k, v && typeof v === 'object' ? voci(v) : v])), quantita: (copie ?? 1) * perOgnuno, origine: 'regolamento' });
  return {
    estrazione: { gioco: { nome: p.nome || '', giocatori },
      componenti: caselle ? [...pezzo('caselle', caselle.length), ...(percorso ? [...pezzo('pedine', b), ...pezzo('dadi', p.dadi ?? 1)] : pezzo('lavoratori', (p.lavoratori ?? 2) * b))] : p.dadi ? pezzo('dadi', p.dadi.quanti) : pezzo('carte', quanteCarte(p) + somma(p.mazzetto?.carte) * b),
      preparazione: capita(r.preparazione), turno: capita(turno), azioni: capita(azioni), fine: capita(r.fine), punteggio: capita(r.punti), eccezioni: [], domande: [], conteggio: { capite: regole, approssimate: 0, mancano: 0, totale: regole } },
    breve: { giocatori, durata: durataDa(testo), scopo: percorso ? 'Arrivare in fondo per primi.' : 'Fare più punti degli altri.', preparazione: preparazioneBreve(r.preparazione.slice(1)), turno: passiBrevi(p), fine: fineBreve(p, r.fine), vittoria: percorso ? 'Vince chi arriva per primo.' : 'Vince chi ha più punti.', cambiato: [] },
    distribuzione: { gruppi: semi.length && m.valori?.length ? [{ mazzo: 'carte', nome: '{seme} {valore}', per: { seme: semi, valore: m.valori }, quantita: m.copie ?? 1, origine: 'regolamento' }] : [], carte: [...(m.carte || []).map((c) => carta(c)), ...(p.mazzetto?.carte || []).map((c) => carta(c, b))] },
  };
}
