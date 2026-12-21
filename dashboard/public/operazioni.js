/* M58.5: le operazioni dell'AI editor (richiesta 31). Il modello non riscrive file: restituisce una lista di operazioni
 * su celle, colonne ed elementi del design; qui si controllano tutte e si applicano su copie, tutte o nessuna.
 * Chi chiama (carte.js) prende il risultato in un solo gesto: un passo di Ctrl+Z, e Stop non lascia il mazzo a metà.
 * Niente DOM: si prova in Node (test.mjs). */
import { valoreDaTesto, scriviDati } from './foglio.js';
import { nuovoOggetto } from './oggetti.js';
import { dimFormato } from './archetipi.js';

export const TIPI_COLONNA = ['testo', 'numero', 'immagine', 'icona', 'icone', 'elenco', 'sino', 'colore'];
export const TIPI_ELEMENTO = ['testo', 'riquadro', 'forma', 'linea', 'immagine', 'costo', 'zona', 'tracciato', 'spazio'];
const COLORE = /^(#[0-9a-f]{6}|@[a-z]+|transparent)$/i;
const num = (a, b) => (v) => typeof v === 'number' && Number.isFinite(v) && v >= a && v <= b;
const bool = (v) => typeof v === 'boolean';
const tra = (...x) => (v) => x.includes(v);
const stringa = (n) => (v) => typeof v === 'string' && v.length <= n;
/** Le proprietà che un'operazione può toccare, ciascuna col suo controllo. */
export const PROPRIETA = {
  x: num(-2000, 10000), y: num(-2000, 10000), w: num(1, 10000), h: num(1, 10000), rot: num(-360, 360),   // M57.8b: un tappetino arriva a 1000 mm
  testo: stringa(2000), nome: stringa(60),
  colore: (v) => COLORE.test(v), sfondo: (v) => v === '' || COLORE.test(v), bordo: (v) => v === '' || COLORE.test(v),
  font: stringa(60), misura: num(6, 300), peso: num(100, 900), interlinea: num(0.6, 4), spaziatura: num(-0.2, 2),
  grassetto: bool, corsivo: bool, sottolineato: bool, barrato: bool, maiuscolo: bool, maiuscoletto: bool,
  allinea: tra('left', 'center', 'right'), vallinea: tra('alto', 'centro', 'basso'), modoTesto: tra('adatta', 'auto', 'fisso'),
  opacita: num(0, 1), raggio: num(0, 1000), spessore: num(0, 100), pad: num(0, 300),
  nascosto: bool, bloccato: bool, soloSePieno: bool,
  // M57.8b: zona, tracciato a caselle, spazio risorse (contratto in contesto/digital.md)
  per: tra('carte', 'segnalini'), disposizione: tra('pila', 'fila', 'ventaglio', 'griglia', 'riga', 'colonna'), ruolo: tra('mazzo', 'scarti', 'comune', 'giocatore'), di: tra('tutti', 'giocatore'),
  max: num(0, 999), coperte: bool, caselle: num(2, 200), da: num(-999, 999), passo: num(-99, 99), forma: tra('linea', 'bordo', 'serpentina', 'ellisse', 'rettangolo'), senso: tra('orario', 'antiorario'),
  punteggio: bool, numeri: tra(1, 5, 10), alterna: bool, risorsa: stringa(60), posti: num(1, 50),
  tinta: stringa(60),   // M62.28: le icone di un Insieme di icone prendono il colore di questa colonna (o questo colore): il seme del suo colore
};
export class ErroreOperazioni extends Error {
  constructor(errori) { super(`${errori.length} ${errori.length === 1 ? 'operazione non valida' : 'operazioni non valide'}: ${errori.slice(0, 3).join('; ')}`); this.errori = errori; }
}
const copia = (x) => JSON.parse(JSON.stringify(x));
const norm = (s) => String(s ?? '').trim().toLowerCase();

/**
 * stato = { carte: {id: dati}, colonne: [{k, nome, tipo, fonte?, stat?, valori?, multipla?, ro?}], elementi: [...], nuova?: dati di una carta vuota }
 * nuove = gli id provvisori (__ai-1…) delle carte create da nuova_carta: chi chiama le salva.
 * Restituisce lo stato nuovo (copie) con cambiate (id delle carte), nuoveColonne, design (true se gli elementi cambiano) e un riassunto.
 * Se anche una sola operazione non va, lancia ErroreOperazioni con tutti gli errori e non cambia niente.
 */
export function applicaOperazioni(stato, ops, lib = {}) {
  if (!Array.isArray(ops)) throw new ErroreOperazioni(['la risposta non è una lista di operazioni']);
  if (ops.length > 500) throw new ErroreOperazioni(['più di 500 operazioni in una richiesta']);
  const s = { carte: copia(stato.carte), colonne: copia(stato.colonne), elementi: copia(stato.elementi) };
  const errori = [], cambiate = new Set(), nuoveColonne = [], riassunto = [], nuove = [];
  let design = false;
  const colonna = (k) => s.colonne.find((c) => c.k === k) || s.colonne.find((c) => norm(c.nome) === norm(k));
  const elemento = (id) => s.elementi.find((e) => e.id === id);
  const ids = (x) => (x === 'tutte' ? Object.keys(s.carte) : [].concat(x ?? []).map(String));
  const chiave = (nome) => { let k = norm(nome).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'colonna'; const b = k; for (let n = 2; s.colonne.some((c) => c.k === k); n++) k = `${b}_${n}`; return k; };
  const controllaSet = (set, dove) => {
    if (!set || typeof set !== 'object' || Array.isArray(set)) { errori.push(`${dove}: «set» deve essere un oggetto`); return false; }
    let ok = true;
    for (const [p, v] of Object.entries(set)) {
      if (!PROPRIETA[p]) { errori.push(`${dove}: la proprietà «${p}» non esiste`); ok = false; } else if (!PROPRIETA[p](v)) { errori.push(`${dove}: valore non valido per «${p}» (${JSON.stringify(v)})`); ok = false; }
    }
    return ok;
  };
  ops.forEach((o, i) => {
    const dove = `#${i + 1} ${o?.op || '?'}`;
    switch (o?.op) {
      case 'cella': {
        const c = colonna(o.colonna), lista = ids(o.carte);
        if (!c) { errori.push(`${dove}: la colonna «${o.colonna}» non esiste`); break; }
        if (c.ro) { errori.push(`${dove}: la colonna «${c.nome}» non si scrive`); break; }
        const manca = lista.filter((id) => !s.carte[id]);
        if (!lista.length || manca.length) { errori.push(`${dove}: carte che non esistono (${manca.join(', ') || 'nessuna carta'})`); break; }
        const v = typeof o.valore === 'string' || typeof o.valore === 'number' || typeof o.valore === 'boolean' ? valoreDaTesto(c, String(o.valore), lib) : o.valore;
        if (c.tipo === 'icone' && String(o.valore ?? '').trim() && !v.length) { errori.push(`${dove}: «${o.valore}» non sono icone della libreria`); break; }
        if (c.tipo === 'icona' && String(o.valore ?? '').trim() && !v) { errori.push(`${dove}: «${o.valore}» non è un'icona della libreria`); break; }
        for (const id of lista) { scriviDati(s.carte[id], c, v); cambiate.add(id); }
        riassunto.push(`${c.nome} su ${lista.length === 1 ? s.carte[lista[0]].nome || lista[0] : `${lista.length} carte`}`);
        break;
      }
      case 'nuova_colonna': {
        if (!o.nome || typeof o.nome !== 'string' || o.nome.length > 40) { errori.push(`${dove}: serve un nome (max 40 caratteri)`); break; }
        if (colonna(o.nome)) { errori.push(`${dove}: la colonna «${o.nome}» esiste già`); break; }
        const tipo = o.tipo || 'testo';
        if (!TIPI_COLONNA.includes(tipo)) { errori.push(`${dove}: tipo «${tipo}» sconosciuto`); break; }
        // M61.5: la guida dà la chiave fissa (k), il nome è nella lingua dell'interfaccia
        const c = { k: typeof o.k === 'string' && /^[a-z][a-z0-9_]{0,27}$/.test(o.k) && !colonna(o.k) ? o.k : chiave(o.nome), nome: o.nome.trim(), tipo, fonte: 'mazzo', ...(tipo === 'elenco' ? { valori: Array.isArray(o.valori) ? o.valori.map(String).slice(0, 100) : [] } : {}) };
        s.colonne.push(c); nuoveColonne.push(c);
        riassunto.push(`colonna «${c.nome}»`);
        break;
      }
      case 'rinomina_colonna': {
        const c = colonna(o.colonna);
        if (!c || c.fonte !== 'mazzo') { errori.push(`${dove}: si rinominano solo le colonne del mazzo («${o.colonna}»)`); break; }
        if (!o.nome || typeof o.nome !== 'string' || o.nome.length > 40) { errori.push(`${dove}: serve un nome (max 40 caratteri)`); break; }
        riassunto.push(`«${c.nome}» → «${o.nome}»`); c.nome = o.nome.trim();
        break;
      }
      case 'stile': {
        const e = elemento(o.elemento);
        if (!e) { errori.push(`${dove}: l'elemento «${o.elemento}» non c'è`); break; }
        if (!controllaSet(o.set, dove)) break;
        Object.assign(e, o.set); design = true;
        if (o.set.modoTesto === 'fisso') delete e.modoTesto;
        riassunto.push(`stile di ${e.nome || e.id}`);
        break;
      }
      case 'nuovo_elemento': {
        if (!TIPI_ELEMENTO.includes(o.tipo)) { errori.push(`${dove}: tipo «${o.tipo}» non si crea qui (${TIPI_ELEMENTO.join(', ')})`); break; }
        const set = o.set || {};
        if (!controllaSet(set, dove)) break;
        if (o.colonna !== undefined && !colonna(o.colonna)) { errori.push(`${dove}: la colonna «${o.colonna}» non esiste`); break; }
        // M58.9: un'immagine dalla libreria (risorsa o caricato) o uno spazio di icone legato a una colonna
        const ris = o.tipo === 'immagine' && !o.colonna && (lib.risorse || []).find((r) => r.id === o.risorsa);
        const car = o.tipo === 'immagine' && !o.colonna && !ris && (lib.caricati || []).find((r) => r.id === o.caricato);
        if (o.tipo === 'immagine' && !o.colonna && !ris && !car) { errori.push(`${dove}: «${o.risorsa || o.caricato || '?'}» non è una risorsa né un caricato della libreria`); break; }
        if (o.tipo === 'costo' && o.colonna !== undefined && !['icone', 'icona'].includes(colonna(o.colonna).tipo)) { errori.push(`${dove}: uno spazio di icone mostra solo colonne di icone`); break; }
        const e = { id: `ai-${o.tipo}-${Date.now().toString(36)}-${i}`, tipo: o.tipo, x: 60, y: 60, w: 300, h: 60,
          ...(['zona', 'tracciato', 'spazio'].includes(o.tipo) ? nuovoOggetto(o.tipo, dimFormato(stato.formato)) : {}),
          ...(o.tipo === 'testo' ? { testo: 'Testo', misura: 24, colore: '@testo' } : o.tipo === 'immagine' ? { w: 80, h: 80, adatta: 'intera', ...(ris ? { src: `/componenti/risorse/${ris.file}` } : car ? { src: `/caricati/${car.file}` } : {}) } : o.tipo === 'costo' ? { h: 64, allinea: 'left' } : { colore: '@accento' }),
          ...set, ...(o.colonna !== undefined && !(o.tipo === 'costo' && colonna(o.colonna).k === 'costo') ? { campo: colonna(o.colonna).k } : {}) };
        postoLibero(e, s.elementi, dimFormato(stato.formato));
        s.elementi.push(e); design = true;
        riassunto.push(`nuovo ${o.tipo}`);
        break;
      }
      case 'elimina_elemento': {
        const e = elemento(o.elemento);
        if (!e) { errori.push(`${dove}: l'elemento «${o.elemento}» non c'è`); break; }
        if (e.bloccato && e.id === 'base') { errori.push(`${dove}: la cornice del template non si elimina`); break; }
        s.elementi = s.elementi.filter((x) => x !== e); design = true;
        riassunto.push(`tolto ${e.nome || e.id}`);
        break;
      }
      case 'collega': {
        const e = elemento(o.elemento);
        if (!e) { errori.push(`${dove}: l'elemento «${o.elemento}» non c'è`); break; }
        if (o.colonna === null || o.colonna === '') { delete e.campo; design = true; riassunto.push(`${e.nome || e.id} uguale su tutte`); break; }
        const c = colonna(o.colonna);
        if (!c) { errori.push(`${dove}: la colonna «${o.colonna}» non esiste`); break; }
        e.campo = c.k; design = true;
        riassunto.push(`${e.nome || e.id} mostra ${c.nome}`);
        break;
      }
      case 'nuova_carta': {
        // M58.8 (33 §1): una riga nuova, con i valori nelle colonne che ci sono; il fronte lo sceglie poi la regola del mazzo
        const val = o.valori;
        if (!val || typeof val !== 'object' || Array.isArray(val)) { errori.push(`${dove}: «valori» deve essere un oggetto {colonna: valore}`); break; }
        if (nuove.length >= 20) { errori.push(`${dove}: al massimo 20 carte nuove per richiesta`); break; }
        const dati = copia(stato.nuova || {});
        let ok = true;
        for (const [k, x] of Object.entries(val)) {
          const c = colonna(k);
          if (!c) { errori.push(`${dove}: la colonna «${k}» non esiste (proponila invece di inventarla)`); ok = false; continue; }
          if (c.ro) { errori.push(`${dove}: la colonna «${c.nome}» non si scrive`); ok = false; continue; }
          const v = typeof x === 'string' || typeof x === 'number' || typeof x === 'boolean' ? valoreDaTesto(c, String(x), lib) : x;
          if (c.tipo === 'icone' && String(x ?? '').trim() && !v.length) { errori.push(`${dove}: «${x}» non sono icone della libreria`); ok = false; continue; }
          scriviDati(dati, c, v);
        }
        if (!String(dati.nome || '').trim()) { errori.push(`${dove}: la carta nuova deve avere un nome`); ok = false; }
        if (!ok) break;
        const id = `__ai-${nuove.length + 1}`;
        s.carte[id] = dati; nuove.push(id);
        riassunto.push(`carta nuova «${dati.nome}»`);
        break;
      }
      default: errori.push(`${dove}: operazione sconosciuta`);
    }
  });
  if (errori.length) throw new ErroreOperazioni(errori);
  for (const id of nuove) cambiate.delete(id);   // una cella scritta su una carta nuova va con la carta, non tra le cambiate
  return { ...s, cambiate, nuoveColonne, nuove, design, riassunto };
}

/** Il contesto minimo per il modello: colonne, carte scelte (al massimo 300, solo i valori non vuoti: un mazzo intero sta in poche decine di KB) ed elementi del fronte. */
/** M57.8b (prova col modello vero): l'elemento nuovo dell'AI resta dentro il formato; una zona, un tracciato o uno spazio
 *  che copre un altro elemento va nel posto libero più vicino (a passi di 2 mm). Il fondo e gli elementi grandi (oltre metà formato) non contano. */
export function postoLibero(e, elementi, F) {
  e.w = Math.min(Number(e.w) || 0, F.w); e.h = Math.min(Number(e.h) || 0, F.h);
  e.x = Math.max(0, Math.min(Number(e.x) || 0, F.w - e.w)); e.y = Math.max(0, Math.min(Number(e.y) || 0, F.h - e.h));
  if (!['zona', 'tracciato', 'spazio'].includes(e.tipo) || e.w * e.h >= F.w * F.h / 2) return e;
  const altri = elementi.filter((a) => !a.nascosto && a.w * a.h < F.w * F.h / 2);
  const tocca = (x, y) => altri.some((a) => x < a.x + a.w && a.x < x + e.w && y < a.y + a.h && a.y < y + e.h);
  if (!tocca(e.x, e.y)) return e;
  let best = null;
  for (let y = 0; y <= F.h - e.h; y += 20) for (let x = 0; x <= F.w - e.w; x += 20) if (!tocca(x, y)) { const d = (x - e.x) ** 2 + (y - e.y) ** 2; if (!best || d < best.d) best = { x, y, d }; }
  if (best) { e.x = best.x; e.y = best.y; }   // nessun posto libero: resta dov'è, lo segnala il controllo (voce 4)
  return e;
}

export function contestoAI({ colonne, carte, elementi, formato, scelte }, testoCella) {
  const vis = (scelte?.length ? scelte : Object.keys(carte)).slice(0, 300);
  return {
    formato,
    colonne: colonne.filter((c) => !c.ro).map((c) => ({ k: c.k, nome: c.nome, tipo: c.tipo, ...(c.valori?.length ? { valori: c.valori.slice(0, 30) } : {}) })),
    carte: vis.map((id) => ({ id, ...Object.fromEntries(colonne.map((c) => { const v = c.fonte === 'gioco' ? carte[id].gioco?.[c.k] : carte[id][c.k]; return [c.k, testoCella(c, c.stat ? (v?.on ? v.v : '') : v)]; }).filter(([, v]) => v !== '' && v != null)) })),   // statistiche {on, v} come in Dati
    altreCarte: Math.max(0, Object.keys(carte).length - vis.length),
    elementi: elementi.map((e) => Object.fromEntries(Object.entries(e).filter(([k, v]) => ['id', 'tipo', 'nome', 'campo', 'x', 'y', 'w', 'h', 'testo', 'colore', 'sfondo', 'misura', 'peso', 'grassetto', 'corsivo', 'allinea', 'font', 'nascosto', 'bloccato', 'per', 'disposizione', 'ruolo', 'caselle', 'da', 'passo', 'forma', 'punteggio', 'risorsa', 'posti'].includes(k) && v !== undefined))),
  };
}

/**
 * M58.9: il catalogo compatto della libreria per il modello, senza immagini: una riga «id|nome|sinonimi|stile» per voce.
 * costi = le icone delle celle di icone (costi e risorse sulla carta); risorse = immagini da mettere sulla carta;
 * più simboli, dorsi, template e caricati (id e nome). ~25 KB per tutta la libreria comune.
 */
export function catalogoAI(lib = {}, { dorsi = [], template = {}, caricati = [] } = {}) {
  const riga = (v) => [v.id, v.nome, (v.sinonimi || []).join(', '), v.stile || ''].join('|').replace(/\|+$/, '');
  return {
    icone: Object.entries(lib.costi || {}).map(([id, v]) => riga({ id, ...v })),
    immagini: (lib.risorse || []).map(riga),
    simboli: Object.entries(lib.simboli || {}).map(([id, v]) => riga({ id, ...v })),
    dorsi: dorsi.map((d) => `${d.k}|${d.nome}`),
    template: Object.entries(template).map(([k, t]) => `${k}|${t.nome || k}`),
    caricati: caricati.map((c) => `${c.id}|${c.nome}`),
  };
}

/* M58.12: un'immagine chiesta a parole («metti il tempio», anche scritto male). voci = [{id, nome, sinonimi?, tag?, cartella?, ...}].
 * esatta = la voce col nome uguale (maiuscole e accenti a parte): si applica senza chiedere; altrimenti fino a 3 candidate da confermare. */
const piatto = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const distanza = (a, b) => {   // Damerau (OSA): due lettere scambiate contano 1
  const d = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => (i ? (j ? 0 : i) : j)));
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[a.length][b.length];
};
export function trovaImmagini(cerca, voci) {
  const q = piatto(cerca);
  if (!q) return { esatta: null, candidate: [] };
  const esatta = voci.find((v) => piatto(v.nome) === q) || null;
  const punti = (v) => {
    const parole = [v.nome, ...(v.sinonimi || []), ...(v.tag || []), v.cartella].map(piatto).filter(Boolean);
    let best = Infinity;
    for (const p of parole) {
      if (p === q) best = Math.min(best, 0);
      else if ((p.includes(q) || q.includes(p)) && Math.min(p.length, q.length) >= Math.max(3, 0.6 * Math.max(p.length, q.length))) best = Math.min(best, 1);   // «te» non è «tempio»
      for (const w of p.split(' ')) { const d = distanza(q, w); if (d <= Math.max(1, Math.floor(q.length / 4))) best = Math.min(best, 1 + d); }
    }
    return best;
  };
  const candidate = voci.map((v) => [v, punti(v)]).filter(([, p]) => p < Infinity).sort((a, b) => a[1] - b[1]).slice(0, 3).map(([v]) => v);
  return { esatta, candidate };
}
