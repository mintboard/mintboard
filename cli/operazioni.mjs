// M75: le operazioni di Mintboard per la CLI e per l'MCP. Ognuna è una chiamata alla dashboard locale (localhost:4747):
// il lavoro sui file resta dentro la cartella dei giochi, perché è la dashboard a controllare i percorsi (inside/baseOf).
// M75.2: le operazioni che usano l'AI (consumano l'abbonamento o i crediti) o che cancellano chiedono conferma: true.
import fs from 'node:fs/promises';
import path from 'node:path';

export const URL_BASE = (process.env.MINTBOARD_URL || 'http://127.0.0.1:4747').replace(/\/$/, '');

const g = { type: 'string', description: 'slug del gioco (da giochi.elenco)' };
const p = { type: 'string', description: 'percorso dentro la cartella del gioco, es. regolamento.md o materiali/carte.csv' };

// id «area.azione» · cosa fa · parole per la ricerca · input · chiamata HTTP (query e corpo dagli input) · ai / cancella / attesa
export const OPERAZIONI = [
  { id: 'giochi.elenco', descr: 'Elenca i giochi con nome, slug e stato', parole: 'lista progetti tutti', http: ['GET', '/api/giochi'] },
  { id: 'giochi.crea', descr: 'Crea un gioco nuovo vuoto', parole: 'nuovo progetto aggiungi', input: { nome: { type: 'string' } }, req: ['nome'], http: ['POST', '/api/giochi'], corpo: ['nome'] },
  { id: 'giochi.elimina', descr: 'Sposta un gioco nel cestino (si può ripristinare dalla dashboard)', parole: 'cancella rimuovi cestino', input: { g }, req: ['g'], http: ['DELETE', '/api/giochi'], q: ['g'], cancella: true },
  { id: 'file.elenco', descr: 'Elenca i file di una cartella del gioco', parole: 'ls cartella contenuto', input: { g, p: { ...p, description: 'cartella (vuota = radice del gioco)' } }, req: ['g'], http: ['GET', '/api/ls'], q: ['g', 'p'] },
  { id: 'file.leggi', descr: 'Legge un file di testo del gioco (regolamento.md, meccaniche.md, materiali/carte.csv, digital/regole.gd…)', parole: 'apri mostra regole componenti carte regolamento', input: { g, p }, req: ['g', 'p'], http: ['GET', '/api/file'], q: ['g', 'p'] },
  { id: 'file.scrivi', descr: 'Scrive un file di testo del gioco (lo crea o lo sostituisce)', parole: 'modifica salva aggiorna regole componenti carte', input: { g, p, testo: { type: 'string' } }, req: ['g', 'p', 'testo'], http: ['PUT', '/api/file'], q: ['g', 'p'], corpo: { text: 'testo' } },
  { id: 'regolamento.importa', descr: 'Crea il gioco da un regolamento (PDF, Word, testo): carica il file e avvia l\'import con l\'AI (regole, componenti, gioco digitale)', parole: 'crea gioco da regolamento pdf docx importa rulebook', input: { g: { ...g, description: 'slug di un gioco esistente (crealo prima con giochi.crea)' }, file: { type: 'string', description: 'percorso del file sul computer' } }, req: ['g', 'file'], ai: true, attesa: 'import' },
  { id: 'importa.stato', descr: 'Stato dell\'import o della costruzione digitale in corso (passi, errori)', parole: 'avanzamento progresso import', input: { g }, req: ['g'], http: ['GET', '/api/importa'], q: ['g'] },
  { id: 'chat.invia', descr: 'Scrive al co-designer del gioco (con l\'AI): risponde e modifica regole, carte e componenti', parole: 'co-designer chiedi messaggio modifica regole', input: { g, testo: { type: 'string' } }, req: ['g', 'testo'], ai: true },
  { id: 'digital.stato', descr: 'Stato della versione digitale (pronta, file, modifiche da applicare)', parole: 'videogioco prototipo', input: { g }, req: ['g'], http: ['GET', '/api/digital'], q: ['g'] },
  { id: 'digital.costruisci', descr: 'Costruisce la versione digitale dal regolamento con l\'AI', parole: 'crea videogioco prototipo build', input: { g }, req: ['g'], http: ['POST', '/api/digital/costruisci'], q: ['g'], ai: true, attesa: 'import' },
  { id: 'digital.applica', descr: 'Applica al gioco digitale le modifiche segnate dalla chat (può usare l\'AI)', parole: 'aggiorna prototipo modifiche', input: { g }, req: ['g'], http: ['POST', '/api/digital/applica'], q: ['g'], ai: true },
  { id: 'partite.simula', descr: 'Simula partite tra le AI (verifica del gioco digitale): errori, partite finite, durata', parole: 'gioca test verifica simulazione bot', input: { g }, req: ['g'], http: ['POST', '/api/digital/verifica'], q: ['g'] },
  { id: 'partite.elenco', descr: 'Elenca le partite registrate del gioco', parole: 'storico partite giocate', input: { g }, req: ['g'], http: ['GET', '/api/partite'], q: ['g'] },
  { id: 'playtest.rapporto', descr: 'Rapporto di AI Playtest di una partita (pronto se già analizzata)', parole: 'analisi report partita', input: { g, f: { type: 'string', description: 'file della partita (da partite.elenco)' } }, req: ['g', 'f'], http: ['GET', '/api/partite/rapporto'], q: ['g', 'f'] },
  { id: 'playtest.analizza', descr: 'Analizza una partita con l\'AI e prepara il rapporto di AI Playtest', parole: 'analisi report partita', input: { g, f: { type: 'string' } }, req: ['g', 'f'], http: ['POST', '/api/partite/analizza'], q: ['g', 'f'], ai: true },
  { id: 'playtest.tavolo', descr: 'Problemi del tavolo vero: durata, attese, colpo di fortuna, giocatore in fuga (dalle partite simulate)', parole: 'equilibrio bilanciamento problemi durata', input: { g }, req: ['g'], http: ['GET', '/api/tavolo-vero'], q: ['g'] },
  { id: 'ia.stato', descr: 'Stato delle AI del gioco e dell\'allenamento in corso', parole: 'bot avversari allenamento', input: { g }, req: ['g'], http: ['GET', '/api/ia'], q: ['g'] },
  { id: 'ia.allena', descr: 'Allena le AI del gioco sul computer (simulazioni locali, decine di minuti)', parole: 'migliora bot avversari training', input: { g }, req: ['g'], http: ['POST', '/api/ia/allena'], q: ['g'], attesa: 'allena' },
  { id: 'ia.ferma', descr: 'Ferma l\'allenamento delle AI', parole: 'stop interrompi', input: { g }, req: ['g'], http: ['POST', '/api/ia/allena/ferma'], q: ['g'] },
  { id: 'esporta.web', descr: 'Esporta il gioco digitale per il browser e restituisce il link locale', parole: 'web html browser pubblica', input: { g }, req: ['g'], http: ['POST', '/api/digital/web'], q: ['g'] },
];

const norm = (s) => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

/** Le operazioni più vicine alle parole (al massimo 5), con l'input da passare. */
export function cerca(testo) {
  const parole = norm(testo).split(/[^a-z0-9]+/).filter((w) => w.length > 2);
  return OPERAZIONI.map((o) => {
    const t = norm(`${o.id} ${o.descr} ${o.parole}`);
    return { o, punti: parole.reduce((s, w) => s + (t.includes(w) ? 1 : t.includes(w.slice(0, 5)) ? 0.5 : 0), 0) };
  }).filter((x) => x.punti > 0).sort((a, b) => b.punti - a.punti).slice(0, 5).map(({ o }) => descrivi(o));
}

export const descrivi = (o) => ({ op: o.id, descrizione: o.descr, input: { type: 'object', properties: { ...(o.input || {}), ...(o.ai || o.cancella ? { conferma: { type: 'boolean', description: 'true solo dopo l\'ok dell\'utente' } } : {}) }, required: o.req || [] },
  ...(o.ai ? { usa_ai: true } : {}), ...(o.cancella ? { cancella: true } : {}) });

async function chiama(metodo, percorso, { query = {}, corpo, grezzo } = {}) {
  const qs = new URLSearchParams(Object.entries(query).filter(([, v]) => v != null && v !== '')).toString();
  let r;
  try {
    r = await fetch(`${URL_BASE}${percorso}${qs ? `?${qs}` : ''}`, { method: metodo, ...(grezzo ? { body: grezzo } : corpo ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) } : {}) });
  } catch {
    throw new Error(`Mintboard non risponde su ${URL_BASE}: avvialo dalla cartella del repo con «node dashboard/server.mjs» e riprova.`);
  }
  const testo = await r.text();
  let j; try { j = JSON.parse(testo); } catch { j = testo; }
  if (!r.ok) throw new Error((j && j.errore) || `Errore ${r.status}`);
  return j;
}

const pausa = (ms) => new Promise((ok) => setTimeout(ok, ms));

/** Esegue un'operazione. opz: { dryRun, attendi } */
export async function esegui(id, input = {}, opz = {}) {
  const o = OPERAZIONI.find((x) => x.id === id);
  if (!o) throw new Error(`Operazione sconosciuta: ${id}. Cercala con «mintboard ops search».`);
  for (const k of o.req || []) if (input[k] == null || input[k] === '') throw new Error(`Manca «${k}» per ${id}`);
  const query = Object.fromEntries((o.q || []).map((k) => [k, input[k]]));
  const corpo = Array.isArray(o.corpo) ? Object.fromEntries(o.corpo.filter((k) => input[k] != null).map((k) => [k, input[k]])) : o.corpo ? Object.fromEntries(Object.entries(o.corpo).map(([k, v]) => [k, input[v]])) : undefined;
  if (opz.dryRun) return { dry_run: true, op: id, chiamate: o.http ? [`${o.http[0]} ${o.http[1]}`] : id === 'chat.invia' ? ['POST /api/chat'] : ['POST /api/upload', 'POST /api/importa'], query, ...(corpo ? { corpo } : {}), ...(o.ai || o.cancella ? { serve_conferma: true } : {}) };   // il dry-run non spende e non cancella
  if ((o.ai || o.cancella) && input.conferma !== true) {
    return { da_confermare: true, op: id, messaggio: o.cancella ? `${id} cancella: chiedi l'ok all'utente, poi ripeti con conferma: true.` : `${id} usa l'AI (consuma l'abbonamento o i crediti): chiedi l'ok all'utente, poi ripeti con conferma: true.` };
  }
  let r;
  if (id === 'regolamento.importa') {
    const file = path.resolve(String(input.file));   // solo lettura del file scelto dall'utente; si copia in fonti/ del gioco
    // solo un regolamento: un agente ingannato non copia nel gioco chiavi, .env o altri file del PC
    if (!/\.(md|txt|pdf|docx)$/i.test(file) || file.split(/[\\/]/).some((s) => s.startsWith('.') && s !== '.' && s !== '..')) throw new Error('Si importa solo un regolamento .md, .txt, .pdf o .docx, fuori dalle cartelle nascoste');
    const su = await chiama('POST', '/api/upload', { query: { g: input.g, p: 'fonti', name: path.basename(file) }, grezzo: await fs.readFile(file) });
    r = await chiama('POST', '/api/importa', { query: { g: input.g, file: `fonti/${su.name}` } });
  } else if (id === 'chat.invia') {
    const t = await chiama('POST', '/api/chat', { query: { g: input.g }, corpo: { testo: input.testo } });
    const ev = String(t).split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
    const fine = ev.find((e) => e.t === 'fine') || {};
    r = { risposta: ev.filter((e) => e.t === 'testo').map((e) => e.d).join(''), file: fine.file || [], ...(fine.errore ? { errore: fine.errore } : {}), ...(fine.uso?.crediti ? { crediti: fine.uso.crediti } : {}) };
  } else {
    r = await chiama(o.http[0], o.http[1], { query, corpo });
  }
  if (opz.attendi && o.attesa === 'import') {
    for (;;) { await pausa(5000); const s = await chiama('GET', '/api/importa', { query: { g: input.g } }); if (!s.in_corso) return s; }
  }
  if (opz.attendi && o.attesa === 'allena') {
    for (;;) { await pausa(10000); const s = await chiama('GET', '/api/ia', { query: { g: input.g } }); if (!s.allenamento?.in_corso) return s; }
  }
  return r;
}
