#!/usr/bin/env node
// M75: la CLI di Mintboard. mintboard <area> <azione> [--chiave valore] [--json] [--dry-run] [--wait] [--out file] [--conferma]
//   mintboard ops search "crea un gioco dal regolamento" · mintboard ops describe <op> · mintboard mcp · mintboard setup claude-code|codex [--cli] [--yes] [--dry-run]
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath } from 'node:url';
import { OPERAZIONI, cerca, descrivi, esegui } from './operazioni.mjs';
import { avviaMCP } from './mcp.mjs';

const QUI = path.dirname(fileURLToPath(import.meta.url));
const { version: VERSIONE } = JSON.parse(await fs.readFile(path.join(QUI, 'package.json'), 'utf8'));

function leggi(argv) {
  const pos = [], opz = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) { pos.push(a); continue; }
    const k = a.slice(2);
    if (['json', 'dry-run', 'wait', 'conferma', 'yes', 'cli'].includes(k)) opz[k] = true;
    else { opz[k] = argv[i + 1]; i++; }
  }
  return { pos, opz };
}

const scrivi = async (r, opz) => {
  const t = JSON.stringify(r, null, 2);   // shortcut: sempre JSON (--json resta per compatibilità con Summer); testo leggibile se serve
  if (opz.out) { await fs.writeFile(opz.out, JSON.stringify(r, null, 2)); console.log(`Scritto ${opz.out}`); } else console.log(t);
};

const AIUTO = `Mintboard da terminale e dal tuo agente AI.

  mintboard <area> <azione> [--g gioco] [--chiave valore] [--json] [--dry-run] [--wait] [--out file] [--conferma]
  mintboard ops search "cosa vuoi fare"     trova l'operazione
  mintboard ops describe <area.azione>      mostra l'input
  mintboard mcp                             server MCP (stdio) per l'agente
  mintboard setup claude-code|codex [--cli] [--yes] [--dry-run]

Operazioni:
${OPERAZIONI.map((o) => `  ${o.id.replace('.', ' ').padEnd(22)}${o.descr}${o.ai ? ' [AI: --conferma]' : o.cancella ? ' [--conferma]' : ''}`).join('\n')}

Serve la dashboard di Mintboard accesa (node dashboard/server.mjs, http://127.0.0.1:4747). Nessun account per l'uso in locale.`;

const AGENTI = {
  'claude-code': { nome: 'Claude Code', cmd: 'claude', skill: '.claude', add: ['mcp', 'add', '--scope', 'user', 'mintboard', '--'], togli: ['mcp', 'remove', '--scope', 'user', 'mintboard'] },
  codex: { nome: 'Codex', cmd: 'codex', skill: '.agents', add: ['mcp', 'add', 'mintboard', '--'] },   // riscrive da solo una voce già presente
};
const win = process.platform === 'win32';
// cmd.exe: tra virgolette & | < > ^ ( ) restano lettere; % ed " non si possono proteggere
const virgolette = (a) => { if (win && /[%"]/.test(a)) throw new Error(`Percorso non supportato su Windows (contiene % o "): ${a}`); return /[\s&|<>^(),;=!]/.test(a) ? `"${a}"` : a; };
const lancia = (cmd, args, stdio) => (win ? spawnSync([cmd, ...args.map(virgolette)].join(' '), { stdio, shell: true, env: { ...process.env, NoDefaultCurrentDirectoryInExePath: '1' } }) : spawnSync(cmd, args, { stdio }));   // su Windows claude e codex sono .cmd: serve la shell; mai però un claude.cmd della cartella in cui ci si trova

async function setup(cliente, opz) {
  const a = Object.hasOwn(AGENTI, cliente ?? '') ? AGENTI[cliente] : null;
  if (!a) throw new Error(`Scegli l'agente: mintboard setup ${Object.keys(AGENTI).join(' | ')}`);
  // installato da npm (npx) si registra npx con questa versione esatta (mai @latest: un pacchetto nuovo non parte da solo); dalla cartella di Mintboard si registra il file stesso, senza npm
  const daNpm = QUI.split(path.sep).includes('node_modules');
  const base = daNpm ? ['npx', '-y', `mintboard@${VERSIONE}`] : ['node', path.join(QUI, 'mintboard.mjs')];
  const comando = base.map(virgolette).join(' ');
  const add = [...a.add, ...base, 'mcp'];
  const aMano = `${a.cmd} ${add.map(virgolette).join(' ')}`;
  const skill = path.join(os.homedir(), a.skill, 'skills', 'mintboard', 'SKILL.md');
  const passi = [`skill in ${skill}`, ...(opz.cli ? [] : [`MCP «mintboard» in ${a.nome} (${aMano})`])];
  if (opz['dry-run']) return console.log(`Installerei:\n- ${passi.join('\n- ')}`);
  if (!opz.yes) {
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    const r = await rl.question(`Installo:\n- ${passi.join('\n- ')}\nProcedo? (s/N) `);
    rl.close();
    if (!/^s/i.test(r)) return console.log('Niente installato.');
  }
  await fs.mkdir(path.dirname(skill), { recursive: true });
  await fs.writeFile(skill, (await fs.readFile(path.join(QUI, 'skill', 'SKILL.md'), 'utf8')).replaceAll('npx -y mintboard', () => comando));
  console.log(`Skill installata: ${skill}`);
  if (opz.cli) return console.log(`Fatto (solo CLI): in ${a.nome} chiedi di usare «${comando} <area> <azione>».`);
  if (a.togli) lancia(a.cmd, a.togli, 'ignore');   // rifare il setup sostituisce la voce vecchia
  if (lancia(a.cmd, add, 'inherit').status !== 0) throw new Error(`Non riesco a registrare l'MCP: ${a.nome} è installato? Aggiungilo a mano con: ${aMano}`);
  console.log(`Fatto: riapri ${a.nome} e chiedi, per esempio, «crea con Mintboard un gioco da questo regolamento».`);
}

async function main() {
  const { pos, opz } = leggi(process.argv.slice(2));
  const [area, azione, ...resto] = pos;
  if (!area || area === 'help' || opz.help) return console.log(AIUTO);
  if (area === 'mcp') return avviaMCP();
  if (area === 'setup') return setup(azione, opz);
  if (area === 'ops' && azione === 'search') return scrivi(cerca(resto.join(' ')), { ...opz, json: true });
  if (area === 'ops' && azione === 'describe') { const o = OPERAZIONI.find((x) => x.id === resto[0]); if (!o) throw new Error(`Operazione sconosciuta: ${resto[0]}`); return scrivi(descrivi(o), { ...opz, json: true }); }
  const input = Object.fromEntries(Object.entries(opz).filter(([k]) => !['json', 'dry-run', 'wait', 'out', 'yes', 'cli', 'conferma'].includes(k)));
  if (opz.conferma) input.conferma = true;
  if (resto.length && !input.g) input.g = resto[0];   // mintboard digital stato <gioco>
  await scrivi(await esegui(`${area}.${azione}`, input, { dryRun: opz['dry-run'], attendi: opz.wait }), opz);
}

main().catch((e) => { console.error(e.message); process.exit(1); });
