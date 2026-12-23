// M75: l'MCP locale di Mintboard (stdio, JSON-RPC una riga per messaggio). Due soli strumenti, come Summer Engine:
// mintboard_search trova l'operazione a parole, mintboard_call la esegue. L'elenco resta corto quante che siano le operazioni.
// shortcut: protocollo scritto a mano (initialize, tools/list, tools/call, ping) per non avere dipendenze; SDK ufficiale se servono risorse o prompt
import { createInterface } from 'node:readline';
import { cerca, esegui, OPERAZIONI } from './operazioni.mjs';

const VERSIONE = '2025-06-18';
const STRUMENTI = [
  { name: 'mintboard_search', description: `Cerca a parole un'operazione di Mintboard (giochi da tavolo: regolamento, componenti, gioco digitale, partite simulate, AI Playtest, allenamento delle AI). Restituisce l'id dell'operazione e l'input da passare a mintboard_call. Operazioni: ${OPERAZIONI.map((o) => o.id).join(', ')}.`,
    inputSchema: { type: 'object', properties: { query: { type: 'string', description: 'cosa vuoi fare, a parole' } }, required: ['query'] } },
  { name: 'mintboard_call', description: 'Esegue un\'operazione di Mintboard trovata con mintboard_search. Le operazioni che usano l\'AI o che cancellano rispondono «da_confermare»: chiedi l\'ok all\'utente e ripeti con input.conferma = true. wait = true aspetta la fine dei lavori lunghi (import, allenamento).',
    inputSchema: { type: 'object', properties: { op: { type: 'string' }, input: { type: 'object' }, wait: { type: 'boolean' } }, required: ['op'] } },
];

const manda = (o) => process.stdout.write(JSON.stringify(o) + '\n');

export function avviaMCP() {
  const rl = createInterface({ input: process.stdin });
  rl.on('line', async (riga) => {
    let m; try { m = JSON.parse(riga); } catch { return; }
    if (m.id === undefined) return;   // notifiche (initialized, cancelled): nessuna risposta
    const ok = (result) => manda({ jsonrpc: '2.0', id: m.id, result });
    try {
      if (m.method === 'initialize') return ok({ protocolVersion: m.params?.protocolVersion || VERSIONE, capabilities: { tools: {} }, serverInfo: { name: 'mintboard', version: '0.1.2' } });
      if (m.method === 'ping') return ok({});
      if (m.method === 'tools/list') return ok({ tools: STRUMENTI });
      if (m.method === 'tools/call') {
        const { name, arguments: a = {} } = m.params || {};
        try {
          const r = name === 'mintboard_search' ? cerca(a.query || '') : name === 'mintboard_call' ? await esegui(a.op, a.input || {}, { attendi: a.wait }) : (() => { throw new Error(`Strumento sconosciuto: ${name}`); })();
          return ok({ content: [{ type: 'text', text: JSON.stringify(r, null, 1) }] });
        } catch (e) {
          return ok({ content: [{ type: 'text', text: e.message }], isError: true });
        }
      }
      manda({ jsonrpc: '2.0', id: m.id, error: { code: -32601, message: `Metodo non supportato: ${m.method}` } });
    } catch (e) {
      manda({ jsonrpc: '2.0', id: m.id, error: { code: -32603, message: e.message } });
    }
  });
}
