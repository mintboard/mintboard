// Stanze per l'online a turni: il server tiene solo l'elenco delle mosse; ogni client applica le stesse mosse allo stesso
// seme. Modulo a sé (M59.6) perché il server delle stanze si possa spostare: oggi vive nella dashboard; da solo si avvia con
//   PORT_STANZE=4750 node dashboard/stanze.mjs
// e il motore web ci arriva con ?stanze=<origine> nel link (rete.gd).
// shortcut: le stanze vivono in memoria e spariscono al riavvio del server; per l'online pubblico serve un server ospitato
// che conosca lo stato e mandi a ognuno solo la sua vista (vedi rete.gd).
// shortcut: nessun limite di frequenza qui: online lo mette la porta davanti.
import http from 'node:http';
import { randomBytes, randomInt } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const SLUG = /^[a-z0-9][a-z0-9-]*$/;
const stanze = new Map();
const MAX_STANZE = 500, MAX_MOSSE = 5000, SCADE = 24 * 3_600_000;   // una stanza ferma da un giorno si toglie
const MAX_STANZA = 2 * 1024 * 1024, MAX_TUTTE = 64 * 1024 * 1024;   // byte di mosse: una partita vera intera sta sotto i 2 MB
const fail = (code, msg) => Object.assign(new Error(msg), { status: code });

/** Le rotte delle stanze; leggi(req, limite) restituisce il corpo della richiesta come Buffer. */
export function rotteStanze(leggi) {
  const json = async (req, limite) => JSON.parse((await leggi(req, limite)).toString() || '{}');
  return {
    'POST /api/stanze': async (req) => {
      const { gioco, posti, seme } = await json(req, 16 * 1024);
      if (!SLUG.test(gioco || '') || !(posti >= 1 && posti <= 8)) throw fail(400, 'Stanza non valida');
      for (const [k, s] of stanze) if (Date.now() - s.vista > SCADE) stanze.delete(k);
      if (stanze.size >= MAX_STANZE) throw fail(429, 'Troppe stanze aperte: riprova più tardi');
      let id;
      do id = Array.from({ length: 6 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ'[randomInt(24)]).join(''); while (stanze.has(id));
      stanze.set(id, { gioco, seme: Number(seme) || 0, posti: Array(posti).fill(null), gettoni: [], mosse: [], byte: 0, vista: Date.now() });
      return { id };
    },
    'POST /api/stanze/entra': async (req) => {
      const { id, nome } = await json(req, 16 * 1024);
      const st = stanze.get(String(id || '').toUpperCase());
      if (!st) throw fail(404, 'Stanza non trovata');
      const posto = st.posti.indexOf(null);
      if (posto < 0) throw fail(409, 'La stanza è piena');
      st.posti[posto] = String(nome || `Giocatore ${posto + 1}`).slice(0, 24);
      st.gettoni[posto] = randomBytes(16).toString('hex');   // lo riceve solo chi si siede: senza, non si muove per quel posto
      return { posto, gettone: st.gettoni[posto], seme: st.seme, gioco: st.gioco, posti: st.posti };
    },
    'POST /api/stanze/mossa': async (req) => {
      const { id, posto, gettone, n, mossa } = await json(req, 4 * 1024);   // la mossa più grande dei giochi di oggi è 338 byte
      const st = stanze.get(String(id || ''));
      if (!st) throw fail(404, 'Stanza non trovata');
      if (!Number.isInteger(posto) || !st.gettoni[posto] || st.gettoni[posto] !== gettone) throw fail(403, 'Questo posto non è tuo');
      if (n !== st.mosse.length) throw fail(409, 'Mossa fuori ordine');
      if (n >= MAX_MOSSE) throw fail(409, 'Questa partita è troppo lunga');
      const peso = Buffer.byteLength(JSON.stringify(mossa ?? null));
      if (st.byte + peso > MAX_STANZA) throw fail(409, 'Questa partita è troppo lunga');
      if ([...stanze.values()].reduce((t, s) => t + s.byte, peso) > MAX_TUTTE) throw fail(429, 'Troppe partite aperte: riprova più tardi');
      st.byte += peso;
      st.mosse.push({ n, posto, mossa });
      st.vista = Date.now();
      return { ok: true };
    },
    'GET /api/stanze/stato': async (req, q) => {
      const st = stanze.get(String(q.get('id') || ''));
      if (!st) throw fail(404, 'Stanza non trovata');
      return { posti: st.posti, seme: st.seme, gioco: st.gioco, mosse: st.mosse.slice(Number(q.get('da')) || 0) };
    },
  };
}

// Da solo: un server con le sole stanze, aperto a ogni origine (le stanze ricevono solo mosse, mai codice).
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const leggi = (req, limite) => new Promise((resolve, reject) => {
    const parti = []; let n = 0;
    req.on('data', (c) => { n += c.length; if (n <= limite) parti.push(c); });
    req.on('end', () => n > limite ? reject(fail(413, 'Richiesta troppo grande')) : resolve(Buffer.concat(parti)));
    req.on('error', reject);
  });
  const rotte = rotteStanze(leggi);
  const porta = Number(process.env.PORT_STANZE) || 4750;
  http.createServer(async (req, res) => {
    const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Allow-Methods': 'GET, POST' };
    if (req.method === 'OPTIONS') return res.writeHead(204, cors).end();
    try {
      if (!URL.canParse(req.url, 'http://x')) throw fail(400, 'Indirizzo non valido');
      const url = new URL(req.url, 'http://x');
      const rotta = rotte[`${req.method} ${url.pathname}`];
      if (!rotta) throw fail(404, 'Non trovato');
      res.writeHead(200, { ...cors, 'Content-Type': 'application/json; charset=utf-8' }).end(JSON.stringify(await rotta(req, url.searchParams)));
    } catch (e) {
      res.writeHead(e.status || 500, { ...cors, 'Content-Type': 'application/json; charset=utf-8' }).end(JSON.stringify({ errore: e.message }));
    }
  }).listen(porta, () => console.log(`stanze su http://localhost:${porta}`));
}
