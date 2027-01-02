// Self-check: node dashboard/test.mjs
import assert from 'node:assert/strict';
import path from 'node:path';
import { rimetti } from './prova-italiano.mjs';   // per primo
import { inside, ammessa, senzaNascosti } from './server.mjs';
import { parseCSV, toCSV, findTable, replaceTableRows, section, slugify, md, bozzaVuota, controllaBozza, bozzaInAspetto, aspettoInBozza, grigliaPredefinita, chiaviGriglia, viciniGriglia, distribuisci, numeriCatan, generaMappa, viciniTerritori, componenti, unisciRegioni, rapportoEquilibrio, infoGruppo } from './public/lib.js';

const base = path.resolve('giochi');
assert.throws(() => inside(base, '../persone/x.md'));
assert.throws(() => inside(base, ["..", "..", "x"].join(path.sep)));
assert.equal(inside(base, 'a/b.md'), path.join(base, 'a', 'b.md'));
// sicurezza sul PC: niente richieste da altri siti né DNS rebinding; dalla rete locale solo il gioco; niente scritture nelle cartelle nascoste
const rq = (host, origin, ip = '127.0.0.1') => ({ headers: { host, ...(origin ? { origin } : {}) }, socket: { remoteAddress: ip } });
const u = (p) => new URL(p, 'http://x');
assert.ok(ammessa(rq('localhost:4747'), u('/api/giochi')));
assert.ok(ammessa(rq('localhost:4747', 'http://127.0.0.1:4747'), u('/api/chat')));
assert.ok(!ammessa(rq('evil.com:4747'), u('/api/giochi')), 'DNS rebinding');
assert.ok(!ammessa(rq('127.0.0.1:4747', 'https://evil.com'), u('/api/chat')), 'altro sito');
assert.ok(!ammessa(rq('127.0.0.1:4747', 'null'), u('/api/upload')), 'origine null');
assert.ok(!ammessa(rq('localhost:4747', 'http://localhost:3000'), u('/api/file')), 'altra porta');
for (const p of ['/gioca/x/', '/motore/', '/motore-web/', '/pacchetto/x.json', '/api/stanze', '/api/arrivo', '/api/giochi']) assert.ok(!ammessa(rq('192.168.1.5:4747', undefined, '192.168.1.9'), u(p)), `solo questo computer: ${p}`);
assert.ok(!ammessa(rq('192.168.1.5:4747', undefined, '192.168.1.9'), u('/api/chat')), 'rete locale: niente chat');
assert.throws(() => senzaNascosti('.claude/settings.json'));
assert.throws(() => senzaNascosti('fonti/../.claude'));
assert.throws(() => senzaNascosti('asset\\.git'));
assert.equal(senzaNascosti('fonti/regole.md'), 'fonti/regole.md');
{ // nella copia di un gioco, e quindi nei pacchetti e nei link, niente che dica chi li ha ricevuti; i dati del gioco passano
  const { PRIVATI_DIGITAL } = await import('./server.mjs'), { valoriSicuri } = await import('./public/lib.js');
  for (const f of ['link.json', 'link-chiavi.json', 'tracciamento.json', 'controllo.json', 'allenamenti.json', 'da-applicare.json', 'da-applicare-in-corso.json', 'tavolo-vero.json', 'verifica.json', 'anteprima.png']) assert.ok(PRIVATI_DIGITAL.test(f), f);
  for (const f of ['regole.gd', 'aspetto.json', 'carte.json', 'fogli.json', 'ia.json', 'collegamenti-link.json', 'dorso.png']) assert.ok(!PRIVATI_DIGITAL.test(f), f);
  // un colore o una misura di un gioco ricevuto non chiude l'attributo SVG; i testi restano interi
  assert.deepEqual(valoriSicuri({ x: 1, colore: '"><script>', testo: 'l\'uno < "due"', speciali: { 2: { colore: 'red" onload="x' } }, w: ['"'] }), { x: 1, colore: 'script', testo: 'l\'uno < "due"', speciali: { 2: { colore: 'red onload=x' } }, w: [''] });
  // e la pagina non ha script negli attributi: la regola di sicurezza della pagina li spegnerebbe
  const fs = await import('node:fs');
  for (const f of fs.readdirSync('dashboard/public').filter((x) => x.endsWith('.js'))) assert.ok(!/<[a-z][^>`]*\son(?:click|error|load|input|change)=/.test(fs.readFileSync('dashboard/public/' + f, 'utf8')), 'script in un attributo: ' + f);
}
console.log('ok sicurezza');

{ // un'esportazione web fermata a metà o incompleta non tocca quella buona (l'esportazione è finta: niente Godot)
  const fs = await import('node:fs'), os = await import('node:os');
  const { esportaIntera } = await import('./server.mjs');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mb-web-')), dir = path.join(tmp, 'motore');
  const finta = (nomi, testo, extra = {}) => async (indice) => { for (const n of nomi) fs.writeFileSync(path.join(path.dirname(indice), n), testo); return { codice: 0, ucciso: false, testo: '', ...extra }; };
  const tutti = ['index.html', 'index.js', 'index.wasm', 'index.pck'];
  const letti = () => fs.readdirSync(dir).sort().map((n) => `${n}=${fs.readFileSync(path.join(dir, n), 'utf8')}`).join(' ');
  try {
    await assert.rejects(esportaIntera(dir, finta(['index.js', 'index.pck'], 'a')), /manca index\.html, index\.wasm/);
    assert.ok(!fs.existsSync(path.join(dir, 'index.pck')), 'la prima esportazione a metà non lascia un motore che sembra pronto');
    await esportaIntera(dir, finta(tutti, 'b'));
    const buona = letti();
    await assert.rejects(esportaIntera(dir, finta(tutti, 'c', { codice: 1, ucciso: true })), /interrotta/);
    await assert.rejects(esportaIntera(dir, finta(['index.pck'], 'c')), /manca/);
    assert.equal(letti(), buona, 'quella di prima resta intera');
    assert.ok(!fs.existsSync(`${dir}.nuovo`), 'niente cartelle di lavoro lasciate');
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  console.log('ok esportazione web intera o niente');
}

{ // sicurezza, 2026-12-23: Markdown, percorsi, Claude Code, codice dei giochi, stanze, indirizzi malformati
  const fs = await import('node:fs'), os = await import('node:os'), http = await import('node:http');
  const { spawn, execFileSync } = await import('node:child_process');
  const { trovaClaude, codicePericoloso } = await import('./server.mjs');
  // un'immagine dentro un link, o un segno a cavallo di un'immagine, non aprono gli attributi
  const attributi = (h) => [...h.matchAll(/<[a-z]+((?:\s+[a-z-]+(?:="[^"]*")?)*)\s*>/g)].flatMap((m) => [...m[1].matchAll(/([a-z-]+)(?:="([^"]*)")?/g)].filter((a) => a[1].startsWith('on')).map((a) => a[2]));
  for (const x of ['![[foo](componente:pezzi/zz)bar](https://x/onerror=PAYLOAD//)', '![[[ onerror=PAYLOAD x](componente:a/b) ]]', '![⟨ onerror=PAYLOAD ](componente:a/b)|template:x⟩', '![a ![b](componente:x/y) onerror=PAYLOAD](modello:z)']) {
    const h = md(x);
    assert.ok(!attributi(h).length && !/<[^>]*"[^>]*<|<img[^>]*<(a|span|img)/.test(h), 'Markdown che esce da un attributo: ' + h);
  }
  assert.ok(!/<a /.test(md('[x](javascript:alert(1)) [y](data:text/html,z)')), 'solo link http e https');
  assert.match(md('[**ok**](https://e.it/?a=1&b=2) ![Re](componente:pezzi/meeple_re)'), /<a href="https:\/\/e\.it\/\?a=1&amp;b=2"[^>]*><strong>ok<\/strong><\/a> <img class="comp comp-pezzi" src="\/componenti\/pezzi\/meeple_re\.png" alt="Re"/, 'link e figure come prima');
  // gioco.json può arrivare da altri: anche i campi che dovrebbero essere numeri passano da esc()
  const app = fs.readFileSync('dashboard/public/app.js', 'utf8');
  assert.ok(app.includes('const range = (g) => esc(') && !/\$\{(?:g|gi|scheda)\.(?:durata_minuti|eta_minima|peso|min|max|ideale)(?:\}| \|\|| \?\?)/.test(app), 'campo di gioco.json senza esc() in app.js');
  for (const p of ['C:.claude/settings.json', 'c:.claude', 'digital/regole.gd::$DATA', 'CLAUDE~1/settings.json']) assert.throws(() => senzaNascosti(p), /non permessa/, p);
  // claude: solo un percorso assoluto, mai quello dentro un gioco o nella cartella corrente
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mb-sic-')), slug = 'zz-sicurezza', gioco = path.resolve('giochi', slug), nome = process.platform === 'win32' ? 'claude.exe' : 'claude';
  fs.mkdirSync(path.join(gioco, 'digital'), { recursive: true });
  let srv;
  try {
    for (const d of [gioco, tmp]) fs.writeFileSync(path.join(d, nome), '');
    assert.equal(trovaClaude({ PATH: ['.', '', gioco, tmp].join(path.delimiter) }), path.join(tmp, nome));
    const senza = trovaClaude({ PATH: gioco });
    assert.ok(path.isAbsolute(senza) && !senza.startsWith(gioco));
    const server = fs.readFileSync('dashboard/server.mjs', 'utf8');
    assert.ok(server.includes("'--setting-sources', ''") && !/'--setting-sources', '[^']/.test(server), 'le impostazioni .claude di un gioco non si caricano');
    // le chiamate pericolose si trovano; i giochi veri non ne hanno
    for (const c of ['OS.execute("x", [])', 'var o = OS', 'OS . create_process("x", [])', 'OS.shell_open("x")', 'FileAccess.open("C:/x", FileAccess.READ)', 'FileAccess.open(p, FileAccess.READ)', 'FileAccess.open("res://nucleo/x.gd", FileAccess.WRITE)', 'DirAccess.remove_absolute(p)', 'load("res://".replace("res", "user") + "x.gd")', 'load("res://a" + p)', 'FileAccess.open("user://x.gd", FileAccess.WRITE)', 'FileAccess.open("user://x.gd", 2)', 'f.store_string(t)', 'var f = FileAccess', 'var c = load', 'ResourceLoader.load("user://x.gd")', 'load(get_script().resource_path.get_base_dir() + p)', 'load(get_script().resource_path.replace("res", "user"))', 'FileAccess.get_file_as_string("res://../../x")', 'load("user://x.gd")', 'load(p)', 'JavaScriptBridge.eval("x")', 'HTTPRequest.new()', 'StreamPeerTCP.new()', 'Engine.get_singleton("O" + "S")', '@tool'])
      assert.equal(codicePericoloso('extends RefCounted\n' + c).length, 1, 'non trovata: ' + c);
    for (const c of ['FileAccess.get_file_as_string((get_script() as Script).resource_path.get_base_dir() + "/carte.json")', 'load(get_script().resource_path.get_base_dir().path_join("politica.gd"))', 'load("res://nucleo/x.gd")', 'FileAccess.open("user://x.json", FileAccess.READ)', 'if ResourceLoader.exists(p): pass', 'if OS.has_feature("web"): pass'])
      assert.deepEqual(codicePericoloso(c), [], 'falso allarme: ' + c);
    const veri = [...fs.readdirSync('giochi').map((g) => path.join('giochi', g, 'digital', 'regole.gd')), ...fs.readdirSync('digital/giochi').map((g) => path.join('digital/giochi', g, 'regole.gd'))].filter((p) => fs.existsSync(p));
    for (const p of veri) assert.deepEqual(codicePericoloso(fs.readFileSync(p, 'utf8')), [], p);
    // il server vero, senza Godot: il codice pericoloso si ferma (428) finché il designer non conferma proprio quei file
    fs.writeFileSync(path.join(gioco, 'digital', 'regole.gd'), 'extends RefCounted\nfunc _init():\n\tOS.execute("calc", [])\n');
    const porta = await new Promise((ok) => { const s = http.createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => ok(port)); }); });
    srv = spawn(process.execPath, ['dashboard/server.mjs'], { env: { ...process.env, PORT: String(porta), HOST: '127.0.0.1', MINTBOARD_ONLINE: '', GODOT_BIN: '', LOCALAPPDATA: tmp, CLAUDE_BIN: path.join(tmp, 'claude-finto') }, stdio: ['ignore', 'pipe', 'ignore'] });
    await new Promise((ok, ko) => { srv.stdout.once('data', ok); srv.once('exit', () => ko(new Error('il server non parte'))); });
    const chiedi = (method, p, corpo) => new Promise((ok, ko) => { const r = http.request({ host: '127.0.0.1', port: porta, method, path: p }, (x) => { let b = ''; x.on('data', (c) => { b += c; }); x.on('end', () => ok({ st: x.statusCode, h: x.headers, j: (() => { try { return JSON.parse(b); } catch { return b; } })() })); }); r.on('error', ko); r.end(corpo && JSON.stringify(corpo)); });
    assert.equal((await chiedi('GET', '//')).st, 400, 'un indirizzo malformato non ferma il server');
    assert.match((await chiedi('GET', '/')).h['content-security-policy'], /frame-ancestors 'self'/);
    assert.equal((await chiedi('PUT', `/api/file?g=${slug}&p=C:.claude/settings.json`, { text: '{}' })).st, 403);
    assert.ok(!fs.existsSync(path.join(gioco, '.claude')));
    const prova = () => chiedi('POST', `/api/digital/verifica?g=${slug}`);
    const r = await prova();
    assert.ok(r.st === 428 && /OS\.execute/.test(r.j.codice.trovate[0]) && /dashboard/.test(r.j.errore), 'codice pericoloso: chiede conferma');
    // dall'MCP e dalla CLI la stessa fermata: l'agente non può confermare al posto del designer
    assert.throws(() => execFileSync(process.execPath, ['cli/mintboard.mjs', 'partite', 'simula', '--g', slug, '--conferma'], { env: { ...process.env, MINTBOARD_URL: `http://127.0.0.1:${porta}` }, stdio: 'pipe' }), /conferma lì/);
    assert.equal((await chiedi('POST', `/api/digital/consenti?g=${slug}`, { impronta: 'altra' })).st, 409, 'si conferma solo il codice visto');
    assert.equal((await chiedi('POST', `/api/digital/consenti?g=${slug}`, { impronta: r.j.codice.impronta })).st, 200);
    assert.deepEqual([(await prova()).st, (await prova()).j.errore], [404, 'Godot non trovato'], 'dopo la conferma si passa');
    fs.appendFileSync(path.join(gioco, 'digital', 'regole.gd'), '# cambiato\n');
    assert.equal((await prova()).st, 428, 'file cambiato: si chiede di nuovo');
    // una versione web o un pacchetto arrivati già pronti con il gioco non si aprono
    fs.mkdirSync(path.join(gioco, 'digital', 'build', 'web'), { recursive: true });
    fs.writeFileSync(path.join(gioco, 'digital', 'build', 'web', 'index.html'), '<script>alert(1)</script>');
    fs.writeFileSync(path.join(gioco, 'digital', 'build', 'pacchetto.json'), '{}');
    assert.deepEqual([(await chiedi('GET', `/gioca/${slug}/`)).st, (await chiedi('GET', `/pacchetto/${slug}.json`)).st], [409, 409]);
    // nella versione da scaricare niente link, tracciamento, catalogo e stanze
    for (const [m, v] of [['POST', '/api/stanze'], ['POST', '/api/stanze/entra'], ['POST', '/api/digital/link'], ['POST', '/api/traccia'], ['GET', '/api/arrivo'], ['GET', '/api/catalogo'], ['GET', '/arrivo.html'], ['GET', '/link.js']]) assert.ok([404, 405].includes((await chiedi(m, `${v}?g=${slug}`, m === 'POST' ? {} : undefined)).st), `assente: ${v}`);
    { // salvataggi: chi legge mentre si salva trova il file intero, e un caricamento interrotto non toglie l'immagine di prima
      const grande = path.join(gioco, 'grande.md'), lunghi = new Set(), misure = [1_500_000, 3_000_000];
      fs.writeFileSync(grande, 'x'.repeat(misure[0]));
      let salvo = true;
      const scritture = (async () => { for (let i = 0; i < 12; i++) assert.equal((await chiedi('PUT', `/api/file?g=${slug}&p=grande.md`, { text: 'x'.repeat(misure[i % 2]) })).st, 200); })().finally(() => { salvo = false; });
      while (salvo) { lunghi.add(fs.statSync(grande).size); await new Promise((r) => setImmediate(r)); }
      await scritture;
      assert.deepEqual([...lunghi].filter((n) => !misure.includes(n)), [], 'letto un file scritto a metà');
      for (const [via, cartella, file] of [['digital/immagine?uso=dorso', 'digital/immagini', 'dorso-1.png'], ['tema/carica?tipo=ambiente', 'digital/tema', 'ambiente.png']]) {
        fs.mkdirSync(path.join(gioco, cartella), { recursive: true });
        fs.writeFileSync(path.join(gioco, cartella, file), 'prima');
        await new Promise((ok) => { const r = http.request({ host: '127.0.0.1', port: porta, method: 'POST', path: `/api/${via}&g=${slug}`, headers: { 'Content-Length': 100_000 } }); r.on('error', ok); r.write('a'.repeat(1000)); setTimeout(() => r.destroy(new Error('interrotto')), 200); });
        await new Promise((ok) => setTimeout(ok, 200));
        assert.equal(fs.readFileSync(path.join(gioco, cartella, file), 'utf8'), 'prima', `${via}: caricamento interrotto`);
      }
    }
    if (process.platform !== 'win32') {   // su Windows Claude Code è un .exe: qui un finto che spezza un accento tra due pezzi
      const riga = Buffer.from(JSON.stringify({ type: 'stream_event', event: { type: 'content_block_delta', delta: { type: 'text_delta', text: 'perché' } } }) + '\n' + JSON.stringify({ type: 'result', result: 'perché', usage: {} }) + '\n');
      const taglio = riga.indexOf(0xc3) + 1;
      fs.writeFileSync(path.join(tmp, 'claude-finto'), `#!${process.execPath}\nconst b = Buffer.from('${riga.toString('base64')}', 'base64'); process.stdout.write(b.subarray(0, ${taglio})); setTimeout(() => process.stdout.write(b.subarray(${taglio})), 300);\n`, { mode: 0o755 });
      assert.equal((await chiedi('POST', `/api/chat?g=${slug}`, { testo: 'ciao' })).st, 200);
      const storico = fs.readFileSync(path.join(gioco, 'chat', 'storico.jsonl'), 'utf8');
      assert.ok(storico.includes('"testo":"perché"'), 'accento rotto nella risposta: ' + storico);
    }
    const { nomeScaricato } = await import('./server.mjs');
    assert.deepEqual(['attachment; filename="Sconto 50%.csv"', "attachment; filename*=UTF-8''Citt%C3%A0.csv", null].map(nomeScaricato), ['Sconto 50%.csv', 'Città.csv', '']);
  } finally {
    if (srv?.exitCode === null) await new Promise((ok) => { srv.once('exit', ok); srv.kill(); });
    for (const d of [gioco, path.resolve('digital/giochi', slug)]) fs.rmSync(d, { recursive: true, force: true });
    fs.rmSync(tmp, { recursive: true, force: true });
    const f = 'dashboard/personale/codice-consentito.json';
    if (fs.existsSync(f)) { const c = JSON.parse(fs.readFileSync(f, 'utf8')); delete c[slug]; if (Object.keys(c).length) fs.writeFileSync(f, JSON.stringify(c, null, 2) + '\n'); else fs.rmSync(f); }
  }
  // l'MCP registrato da npm ha la versione esatta
  const npm = fs.mkdtempSync(path.join(os.tmpdir(), 'mb-npm-'));
  fs.cpSync('cli', path.join(npm, 'node_modules', 'mintboard'), { recursive: true });
  const { version } = JSON.parse(fs.readFileSync('cli/package.json', 'utf8'));
  assert.ok(execFileSync(process.execPath, [path.join(npm, 'node_modules', 'mintboard', 'mintboard.mjs'), 'setup', 'codex', '--dry-run'], { encoding: 'utf8' }).includes(`npx -y mintboard@${version} mcp`));
  fs.rmSync(npm, { recursive: true, force: true });
  console.log('ok sicurezza: Markdown, percorsi, Claude Code, codice dei giochi, stanze e indirizzi malformati');
}

const rows = [['id', 'testo'], ['1', 'ha "virgolette", e virgole'], ['2', 'a capo\nqui']];
assert.deepEqual(parseCSV(toCSV(rows)), rows);

const note = '# Note\n\n| ID | Data | Stato |\n|---|---|---|\n| 1 | 2026-11-26 | aperta |\n\nfine';
const t = findTable(note, 'ID');
assert.equal(t.rows.length, 1);
assert.match(replaceTableRows(t, [...t.rows, ['2', 'x', 'fatta']]), /\| 2 \| x \| fatta \|\nfine$|\| 2 \| x \| fatta \|\n\nfine$/);

assert.equal(section('## A\nuno\n## Da decidere\n- due\n', 'Da decidere'), '- due');
assert.equal(slugify('Città di Ràin!'), 'citta-di-rain');
console.log('ok');
const { promptAggiuntivo } = await import('./server.mjs');
assert.equal(promptAggiuntivo({ risparmio: 'off', stili: {} }), '');
assert.match(promptAggiuntivo({ risparmio: 'tantissimo', stili: { minimo: true } }), /cavernicolo[\s\S]*minimo indispensabile[\s\S]*italiano normale/);
console.log('ok prompt');

// intervista: le opzioni '- [ ]' dopo una domanda D<n> diventano bottoni con la domanda e il valore
const giro = md('❓ **D3 · Giocatori**: quanti?\n- [ ] 2\n- [ ] 3-5\n\n- elenco normale');
assert.equal((giro.match(/class="scelta"/g) || []).length, 2);
assert.match(giro, /data-d="D3" data-v="3-5"/);
assert.match(giro, /<ul><li>elenco normale<\/li><\/ul>/);
console.log('ok intervista');

// conoscenza: tutte le meccaniche di BGG spiegate; template: ogni cartella completa e con meccaniche esistenti
import fs from 'node:fs';
const bgg = JSON.parse(fs.readFileSync('conoscenza/meccaniche-bgg.json', 'utf8')).meccaniche;
const conoscenza = fs.readFileSync('conoscenza/meccaniche.md', 'utf8');
assert.equal(bgg.length, 200);
assert.deepEqual(bgg.filter((m) => !conoscenza.includes(`**${m}**`)), []);
const tpl = fs.readdirSync('meccaniche', { withFileTypes: true }).filter((e) => e.isDirectory() && !e.name.startsWith('_')).map((e) => e.name);   // _illustrazioni e simili non sono template
assert.equal(tpl.length, 200);
for (const id of tpl) {
  for (const f of ['template.json', 'guida.md']) assert.ok(fs.existsSync(`meccaniche/${id}/${f}`), `${id}/${f}`);
  const t = JSON.parse(fs.readFileSync(`meccaniche/${id}/template.json`, 'utf8'));
  assert.ok(bgg.includes(t.nome_bgg), id);
  for (const k of ['peso', 'giocatori', 'durata_minuti']) assert.ok(!(k in t), `${id}: ${k}`); // le schede sono wiki della meccanica
  assert.ok(t.giochi.length >= 1, `${id}: giochi`);
}
assert.equal(JSON.parse(fs.readFileSync('conoscenza/categorie.json', 'utf8')).length, 85);
console.log('ok conoscenza e template');

// M14: la bozza dell'editor delle caselle, i controlli di Applica e il ritorno da aspetto.json
{
  const b = bozzaVuota();
  b.caselle.push({ id: 'bosco', forma: 'quadrato', x: 100, y: 100, w: 96, h: 96, nome: 'Bosco', effetti: [{ tipo: 'prendi', n: 3, risorsa: 'legna' }], posti: 1 });
  b.caselle.push({ id: 'x', forma: 'cerchio', x: 300, y: 100, w: 96, h: 96, nome: '', effetti: [{ tipo: 'muovi', n: 2 }], posti: 0 });
  b.caselle.push({ id: 'vuota', forma: 'quadrato', x: 500, y: 100, w: 96, h: 96, nome: 'Passaggio', effetti: [], posti: 1 });
  b.tratte.push({ id: 't0', da: 'bosco', a: 'manca' });
  const k = controllaBozza(b);
  assert.equal(k.errori.length, 2);   // tratta con un capo eliminato, Muovi fuori da un percorso
  assert.equal(k.avvisi.length, 1);   // una casella senza azione
  assert.equal(k.avvisi[0].testo, '«Passaggio» senza azione');
  const a = bozzaInAspetto(b, { tavolo: { colore: '#333' } });
  assert.deepEqual(a.caselle[0].azione, { prendi: { legna: 3 } });
  assert.equal(a.caselle[0].x, 0.154);
  assert.equal(a.partita.tipo, 'lavoratori');
  assert.equal(a.tavolo.colore, '#333');
  assert.equal(a.risorse.legna.etichetta, 'legna');
  const ritorno = aspettoInBozza(a);
  assert.equal(Math.round(ritorno.caselle[0].x), 100);
  assert.equal(ritorno.caselle[0].effetti[0].n, 3);
  console.log('ok caselle (bozza, Applica, ritorno)');
}

// M15: la griglia (isola di esagoni di raggio 2), Distribuisci con 6 e 8 mai vicini, Applica e ritorno
{
  const gr = { ...grigliaPredefinita(), lato: 2 };
  const chiavi = chiaviGriglia(gr);
  assert.equal(chiavi.length, 19);
  assert.equal(viciniGriglia(gr, '0,0', new Set(chiavi)).length, 6);
  assert.equal(viciniGriglia({ ...gr, forma: 'quadrati', colonne: 3, righe: 3, vicini8: true }, '1,1', new Set(chiaviGriglia({ ...gr, forma: 'quadrati', colonne: 3, righe: 3 }))).length, 8);
  assert.equal(chiaviGriglia({ ...gr, forma: 'settori', anelli: 3, spicchi: 6, centro: true }).length, 19);
  const b = bozzaVuota();
  const k = b.contenitori[0];
  Object.assign(k, { modo: 'griglia', griglia: gr, celle: {}, terreni: [{ nome: 'bosco', quanti: 4 }, { nome: 'campo', quanti: 4 }, { nome: 'pascolo', quanti: 4 }, { nome: 'monti', quanti: 3 }, { nome: 'colline', quanti: 3 }, { nome: 'deserto', quanti: 1 }] });
  let semi = 1; const caso = () => { semi = (semi * 16807) % 2147483647; return semi / 2147483647; };
  const d = distribuisci(k, numeriCatan(18), { seiOtto: true, deserto: 'deserto' }, caso);
  assert.equal(d.avviso, '');
  k.celle = d.celle;
  const accese = new Set(chiavi);
  for (const c of chiavi) if ([6, 8].includes(k.celle[c].numero)) for (const v of viciniGriglia(gr, c, accese)) assert.ok(![6, 8].includes(k.celle[v].numero), '6 e 8 vicini');
  assert.equal(chiavi.filter((c) => k.celle[c].terreno === 'deserto' && k.celle[c].numero === undefined).length, 1);
  const a = bozzaInAspetto(b, {});
  const celle = a.caselle.filter((c) => c.chiave);
  assert.equal(celle.length, 19);
  assert.equal(celle.find((c) => c.chiave === '0,0').vicini.length, 6);
  assert.equal(a.partita.tipo, 'posa');
  const ritorno = aspettoInBozza(a);
  assert.equal(ritorno.contenitori[0].modo, 'griglia');
  assert.equal(Object.keys(ritorno.contenitori[0].celle).length, 19);
  assert.equal(ritorno.caselle.length, 0);
  console.log('ok griglia (geometria, Distribuisci, Applica, ritorno)');
}

// M15: Territori (mappa inventata, vicini, unisci, rapporto di equilibrio, Applica e ritorno)
{
  let semi = 7; const caso = () => { semi = (semi * 16807) % 2147483647; return semi / 2147483647; };
  const t = generaMappa({ giocatori: 4, perGiocatore: 8, forma: 'isola', gruppi: 5, caso });
  assert.ok(t.regioni.length >= 24 && t.regioni.length <= 32, `regioni: ${t.regioni.length}`);
  assert.equal(componenti(t).length, 1);   // le isole staccate sono collegate via mare
  assert.equal(t.regioni.filter((r) => r.partenza).length, 4);
  assert.equal(t.gruppi.length, 5);
  assert.ok(t.regioni.every((r) => r.gruppo));
  const v = viciniTerritori(t);
  const [a] = t.regioni; const b2 = [...v[a.id]].find((x) => !t.mare.some(([p1, p2]) => (p1 === a.id && p2 === x) || (p2 === a.id && p1 === x)));
  const prima = t.regioni.length;
  assert.ok(unisciRegioni(t, a.id, b2));
  assert.equal(t.regioni.length, prima - 1);
  assert.equal(t.regioni.find((r) => r.id === a.id).anelli.length, 1);   // l'unione è un solo contorno
  const rap = rapportoEquilibrio(t, 4);
  assert.ok(rap.righe.find((r) => r.id === 'regioni') && rap.righe.some((r) => r.id.startsWith('gruppo-')));
  t.gruppi[0].bonus = 9;
  const g0 = rapportoEquilibrio(t, 4).righe.find((r) => r.id === `gruppo-${t.gruppi[0].id}`);
  assert.equal(g0.stato, 'guarda');
  assert.equal(g0.correzione.valore, infoGruppo(t, t.gruppi[0].id).consigliato);
  const bz = bozzaVuota();
  Object.assign(bz.contenitori[0], { modo: 'territori', territori: t });
  const asp = bozzaInAspetto(bz, {});
  assert.equal(asp.partita.tipo, 'territori');
  assert.equal(asp.caselle.filter((c) => c.regione).length, t.regioni.length);
  assert.ok(asp.caselle.every((c) => c.vicini.length >= 1));
  assert.equal(aspettoInBozza(asp).contenitori[0].territori.regioni.length, t.regioni.length);
  console.log(`ok territori (${t.regioni.length} regioni, ${rap.riassunto.ok} a posto, ${rap.riassunto.guarda} da guardare)`);
}

// richiesta 24: limiti e stati del regolamento breve
{
  const { controllaBreve, statoBreve } = await import('./public/lib.js');
  const buono = { scopo: 'Avere più punti quando finisce l\'inverno.', preparazione: 'Ognuno prende 2 meeple e 3 legna.', turno: ['Metti un meeple su un luogo.', 'Prendi quello che il luogo dà.'], fine: 'Dopo 4 round.', vittoria: 'Vince chi ha più punti.' };
  assert.deepEqual(controllaBreve(buono), []);
  assert.ok(controllaBreve({ ...buono, turno: ['uno'] }).some((e) => e.includes('passi')));
  assert.ok(controllaBreve({ ...buono, scopo: Array(20).fill('parola').join(' ') }).some((e) => e.includes('massimo 18')));
  const diciotto = Array(18).fill('x').join(' ');
  assert.ok(controllaBreve({ scopo: diciotto, preparazione: diciotto, fine: diciotto, vittoria: diciotto, turno: Array(5).fill(Array(12).fill('x').join(' ')) }).some((e) => e.includes('massimo 110')));
  assert.equal(statoBreve(null, { lungo: true }), 'manca');
  assert.equal(statoBreve({ ...buono, regolamento: 'r1', prototipo: 'p1', proto_da_aggiornare: true }, { regolamento: 'r1', prototipo: 'p1' }), 'prototipo_indietro');
  assert.equal(statoBreve({ ...buono, regolamento: 'r1', prototipo: 'p1', proto_da_aggiornare: true }, { regolamento: 'r1', prototipo: 'p2' }), 'allineati');
  assert.equal(statoBreve({ ...buono, regolamento: 'r1', prototipo: 'p1' }, { regolamento: 'r1', prototipo: 'p2' }), 'regolamento_indietro');
  assert.equal(statoBreve({ ...buono, regolamento: 'r1', prototipo: 'p1' }, { regolamento: 'r2', prototipo: 'p1' }), 'breve_indietro');
  console.log('ok regolamento breve (limiti e stati)');
}

// M18: estrazione locale (zip a mano per docx e odt, pulizia nei chip)
{
  const { leggiZip, testoDocx, testoOdt, pulisci, htmlDocx } = await import('./estrai.mjs');
  const zlib = await import('node:zlib');
  // uno zip minimo con un file stored e uno deflate
  const zip = (file) => {
    const locali = [], centrali = [];
    let off = 0;
    for (const [nome, testo, deflate] of file) {
      const dati = Buffer.from(testo), comp = deflate ? zlib.deflateRawSync(dati) : dati, n = Buffer.from(nome);
      const l = Buffer.alloc(30); l.writeUInt32LE(0x04034b50, 0); l.writeUInt16LE(deflate ? 8 : 0, 8); l.writeUInt32LE(comp.length, 18); l.writeUInt32LE(dati.length, 22); l.writeUInt16LE(n.length, 26);
      const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(deflate ? 8 : 0, 10); c.writeUInt32LE(comp.length, 20); c.writeUInt32LE(dati.length, 24); c.writeUInt16LE(n.length, 28); c.writeUInt32LE(off, 42);
      locali.push(l, n, comp); centrali.push(c, n); off += 30 + n.length + comp.length;
    }
    const cd = Buffer.concat(centrali), e = Buffer.alloc(22);
    e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(file.length, 8); e.writeUInt16LE(file.length, 10); e.writeUInt32LE(cd.length, 12); e.writeUInt32LE(off, 16);
    return Buffer.concat([...locali, cd, e]);
  };
  const doc = '<w:document><w:body><w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>Setup</w:t></w:r></w:p><w:p><w:r><w:rPr><w:b/></w:rPr><w:t>Shuffle</w:t></w:r><w:r><w:t xml:space="preserve"> the deck &amp; deal 3.</w:t></w:r></w:p><w:tbl><w:tr><w:tc><w:p><w:r><w:t>Gems</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>4</w:t></w:r></w:p></w:tc></w:tr></w:tbl></w:body></w:document>';
  const z = leggiZip(zip([['word/document.xml', doc, true], ['mimetype', 'x', false]]));
  assert.equal(z.mimetype.toString(), 'x');
  const t = testoDocx(z['word/document.xml'].toString());
  assert.ok(t.includes('# Setup') && t.includes('Shuffle the deck & deal 3.') && t.includes('Gems | 4'), t);
  const h = htmlDocx(doc);
  assert.ok(h.html.includes('<h2>Setup</h2>') && h.html.includes('<b>Shuffle</b>') && h.html.includes('<td>Gems</td>') && !h.semplificata, h.html);
  assert.equal(testoOdt('<text:h text:outline-level="2">Fine</text:h><text:p>Dopo 4 round.</text:p>'), '## Fine\nDopo 4 round.');
  const p = pulisci('Credits\nAuthor Bio\nSETUP\nShuffle.\nx 8\nEND OF THE GAME\nAfter 4 rounds.');
  assert.deepEqual(p.chip, ['preparazione', 'fine']);
  assert.equal(p.rumore, 1);
  assert.ok(!p.pulito.includes('Author Bio'));
  console.log('ok estrazione (zip, docx, odt, pulizia)');
}

// richiesta 23: il riassunto di una mappa salvata in I miei asset
{
  const { riassuntoMappa } = await import('./server.mjs');
  const tt = { vertici: {}, regioni: [{ id: 'a', anelli: [], partenza: 1 }, { id: 'b', anelli: [] }], gruppi: [{ id: 'g0' }] };
  assert.equal(riassuntoMappa({ caselle: [{}, {}], contenitori: [{ modo: 'territori', territori: tt }], tratte: [{}] }), '2 caselle · 2 regioni · 1 gruppo · 1 partenza · 1 tratta');
  assert.equal(riassuntoMappa({ caselle: [], contenitori: [{}] }), 'mappa vuota');
  console.log('ok libreria (riassunto della mappa)');
}

// M51.7: la geometria delle frecce (dritta, curva per la maniglia, arco tra 90° e 330°)
{
  const { puntiFreccia } = await import('./public/carte.js');
  assert.deepEqual(puntiFreccia({ x: 0, y: 0, w: 100, h: 20 }), [[0, 10], [100, 10]]);
  const c = puntiFreccia({ variante: 'curva', x: 0, y: 0, w: 100, h: 50, piega: { u: 0.5, v: 0 } });
  assert.deepEqual(c[0], [0, 50]); assert.deepEqual(c[40], [100, 50]);
  assert.ok(Math.abs(c[20][0] - 50) < 1e-9 && Math.abs(c[20][1]) < 1e-9, 'la curva passa per la maniglia');
  const fine = (arco) => { const a = puntiFreccia({ variante: 'circolare', x: 0, y: 0, w: 100, h: 100, spessore: 4, arco }); return a[a.length - 1]; };
  assert.ok(fine(90)[0] > 90 && Math.abs(fine(90)[1] - 50) < 1e-9, '90°: finisce a destra');
  assert.deepEqual(fine(10), fine(90)); assert.deepEqual(fine(999), fine(330));
  const { adattaCurva } = await import('./public/carte.js');
  const k = { variante: 'curva', x: 0, y: 100, w: 100, h: 50, piega: { u: 0.5, v: -2 } };   // vertice a y 0, sopra il riquadro
  const prima = puntiFreccia(k); adattaCurva(k);
  assert.equal(k.y, 0); assert.equal(k.h, 150);
  puntiFreccia(k).forEach((p, i) => assert.ok(Math.hypot(p[0] - prima[i][0], p[1] - prima[i][1]) < 1, 'la curva resta dove era'));
  console.log('ok frecce (M51.7)');
}

// M52.2: i controlli in comune degli editor (canva.js)
{
  const { allinea, riordina, nelRiquadro, conGruppi, raggruppa, separa } = await import('./public/canva.js');
  const L = () => [{ id: 'a', x: 0, y: 0, w: 10, h: 10 }, { id: 'b', x: 50, y: 20, w: 20, h: 10 }, { id: 'c', x: 100, y: 40, w: 10, h: 10 }, { id: 'd', x: 300, y: 300, w: 10, h: 10 }];
  let l = L(); allinea(l.slice(0, 3), 'sinistra'); assert.deepEqual(l.slice(0, 3).map((e) => e.x), [0, 0, 0]);
  l = L(); allinea(l.slice(0, 3), 'dist-o'); assert.deepEqual(l.slice(0, 3).map((e) => e.x), [0, 45, 100], 'stesso spazio fra gli elementi');
  l = L(); riordina(l, ['a', 'b'], 'primo'); assert.deepEqual(l.map((e) => e.id), ['c', 'd', 'a', 'b'], 'in primo piano insieme, nel loro ordine');
  l = L(); riordina(l, ['c', 'd'], 'fondo', 1); assert.deepEqual(l.map((e) => e.id), ['a', 'c', 'd', 'b'], 'in fondo sopra la cornice bloccata');
  l = L(); riordina(l, ['a', 'b'], 'avanti'); assert.deepEqual(l.map((e) => e.id), ['c', 'a', 'b', 'd']);
  l = L(); riordina(l, ['c'], 'indietro', 1); assert.deepEqual(l.map((e) => e.id), ['a', 'c', 'b', 'd']);
  l = L(); riordina(l, ['b'], 'indietro', 1); assert.deepEqual(l.map((e) => e.id), ['a', 'b', 'c', 'd'], 'non scende sotto il minimo');
  assert.deepEqual(nelRiquadro(L(), { x: 5, y: 5, w: 50, h: 20 }), ['a', 'b']);
  l = L(); raggruppa(l, ['a', 'c']); assert.deepEqual([...conGruppi(l, ['a'])].sort(), ['a', 'c'], 'chi tocca il gruppo lo prende tutto');
  raggruppa(l, ['d']); assert.equal(l[3].gruppo, undefined, 'un elemento solo non fa un gruppo');
  separa(l, ['c']); assert.equal(l[2].gruppo, undefined);
  console.log('ok controlli Canva (M52.2)');
}
{ // M53.1: campi collegati, {campo} nel testo, chiavi dei campi del mazzo
  const { testoCampo, partiTesto, chiaveCampo, svgCarta } = await import('./public/carte.js');
  const campi = [{ k: 'fazione', nome: 'Fazione', tipo: 'elenco', valori: ['Fuoco', 'Acqua'] }, { k: 'livello', nome: 'Livello', tipo: 'numero' }];
  const d = { nome: 'Drago', tipo: 'Creatura', fazione: 'Fuoco', livello: 4 };
  assert.equal(testoCampo({ campo: 'fazione' }, d, { campi }), 'Fuoco', 'Anteprima: il valore della carta');
  assert.equal(testoCampo({ campo: 'fazione' }, d, { campi, design: true }), 'Fuoco', 'Design (M56.1): il valore della carta, mai il nome del campo');
  { // M57.5 (richiesta 32 §4, sopra M56.1): in Design un testo vuoto mostra il nome della sua colonna, in corsivo attenuato; in Anteprima sparisce
    const el = [{ id: 'f', tipo: 'testo', campo: 'fazione', x: 10, y: 10, w: 300, h: 60 }];
    const s = svgCarta(el, { fazione: '' }, {}, { campi, design: true });
    assert.ok(s.includes('Fazione') && /font-style:italic/.test(s) && /opacity="0.6"/.test(s) && !s.includes('{Fazione}'), 'Design: «Fazione» in corsivo al 60%');
    assert.ok(!svgCarta(el, { fazione: '' }, {}, { campi, nascondiVuoti: true }).includes('Fazione'), 'Anteprima: il campo vuoto sparisce');
  }
  assert.equal(testoCampo({ campo: 'nome' }, d, {}), 'Drago', 'i campi di base restano quelli di prima');
  assert.equal(testoCampo({ testo: 'Livello {livello} · {Fazione} · {ignoto}' }, d, { campi }), 'Livello 4 · Fuoco · {ignoto}', '{campo} nel testo libero, per chiave o per nome');
  assert.equal(testoCampo({ testo: 'Livello {livello}' }, d, { campi, design: true }), 'Livello 4', 'Design (M58.7): anche i testi misti mostrano il valore');
  assert.equal(testoCampo({ testo: 'Livello {livello}' }, { ...d, livello: '' }, { campi, design: true }), 'Livello {livello}', 'Design: la cella vuota lascia il gettone');
  assert.equal(testoCampo({ testo: 'Livello {livello}' }, { ...d, livello: '' }, { campi }), 'Livello ', 'Anteprima: la cella vuota non si vede');
  assert.deepEqual(partiTesto('Costo: {livello} e {ignoto}', campi, d), [{ t: 'Costo: ' }, { k: 'livello', m: '{livello}' }, { t: ' e {ignoto}' }], 'M58.7: i pezzi di un testo misto');
  assert.equal(chiaveCampo('Rarità'), 'rarita');
  assert.equal(chiaveCampo('Nome'), 'nome_2', 'mai uguale a un campo di base');
  assert.equal(chiaveCampo('Fazione', campi), 'fazione_2', 'mai uguale a un campo del mazzo');
  assert.equal(chiaveCampo('3 punti'), 'punti');
  // un vecchio progetto (senza campi del mazzo) si disegna come prima: nome e testo collegati, nessun segnaposto
  const svg = svgCarta([{ id: 'n', tipo: 'testo', campo: 'nome', x: 0, y: 0, w: 100, h: 40 }, { id: 't', tipo: 'testo', campo: 'testo', x: 0, y: 40, w: 100, h: 40 }], { nome: 'Vecchia', testo: 'Effetto' }, {}, {});
  assert.ok(svg.includes('Vecchia') && svg.includes('Effetto') && !svg.includes('{Nome}'), 'i progetti di prima si aprono uguali');
  console.log('ok campi collegati (M53.1)');
}
{ // M53.2: regole dei design del mazzo, dall'alto in basso, con la Riserva
  const { regolaVale, designPer, testoRegola, fraseRegola } = await import('./public/carte.js');
  const fronti = [{ id: 'cre', regola: { campo: 'tipo', op: 'è', valore: 'Creatura' } }, { id: 'nonfuoco', regola: { campo: 'fazione', op: 'non è', valore: 'Fuoco' } }, { id: 'riserva', regola: null }];
  assert.equal(designPer(fronti, { tipo: 'creatura ' }).id, 'cre', 'maiuscole e spazi non contano');
  assert.equal(designPer(fronti, { tipo: 'Magia', fazione: 'Acqua' }).id, 'nonfuoco', '"non è"');
  assert.equal(designPer(fronti, { tipo: 'Magia', fazione: 'Fuoco' }).id, 'riserva', 'nessuna regola vera: la Riserva');
  assert.equal(designPer([fronti[1], fronti[0], fronti[2]], { tipo: 'Creatura', fazione: 'Acqua' }).id, 'nonfuoco', 'la prima regola vera vince');
  assert.equal(designPer([], { tipo: 'x' }), null);
  assert.ok(regolaVale(null, {}), 'senza regola vale sempre');
  assert.equal(testoRegola({ campo: 'tipo', op: 'è', valore: 'Creatura' }), 'Tipo = Creatura');
  assert.equal(fraseRegola({ campo: 'tipo', op: 'è', valore: 'Creatura' }, [], 3), 'Carte con Tipo Creatura · 3 carte', 'M58.4: la regola come frase');
  assert.equal(fraseRegola({ campo: 'tipo', op: 'non è', valore: 'Magia' }, [], 1), 'Carte senza Tipo Magia · 1 carta');
  assert.equal(fraseRegola(null, [], 0), 'Tutte le altre carte · 0 carte');
  console.log('ok regole di design (M53.2, frasi M58.4)');
  { // M57.7: collezioni, ognuna coi suoi design e il suo formato
    const { designiColl, scalaVer, dimFormato } = await import('./public/carte.js');
    const L = [{ id: 'a', regola: null }, { id: 'b', regola: null, collezione: 'c-x' }];
    assert.equal(designPer(L, { tipo: 'x' }).id, 'a', 'senza collezione: i design di Tutte le carte');
    assert.equal(designPer(L, { collezione: 'c-x' }).id, 'b', 'la collezione usa i suoi design');
    assert.equal(designPer(L, { collezione: 'c-y' }).id, 'a', 'una collezione senza design usa quelli di Tutte le carte');
    assert.deepEqual(designiColl(L).map((x) => x.id), ['a']);
    assert.deepEqual(dimFormato('mm:50x70'), { w: 500, h: 700, nome: 'Personalizzato 50 × 70' });
    assert.equal(dimFormato('bridge').w, 570); assert.equal(dimFormato('xyz').w, 630, 'formato sconosciuto: poker');
    const s = scalaVer({ formato: 'poker', elementi: [{ x: 63, y: 88, w: 630, h: 880, misura: 20 }] }, 'tarocco');
    assert.deepEqual(s.elementi[0], { x: 70, y: 120, w: 700, h: 1200, misura: 22 }); assert.equal(s.formato, 'tarocco');
    console.log('ok collezioni: design e formato (M57.7)');
  }
  { // M57.8b: plance, tappetini e segnapunti
    const { caselleTracciato, areeDi, modelloBase, FORMATI_COMP } = await import('./public/oggetti.js');
    const { dimFormato, nomeFormato } = await import('./public/archetipi.js');
    assert.deepEqual([dimFormato('a4-o').w, dimFormato('a4-o').h], [2970, 2100]); assert.deepEqual(nomeFormato(dimFormato('bordo-a4')), ['Bordo A4', '297 × 210']);
    assert.equal(dimFormato('mm:600x1000').h, 10000, 'personalizzato fino a 1000 mm');
    for (const k of Object.values(FORMATI_COMP).flat().flatMap((x) => [x[0], x[2]]).filter(Boolean)) assert.ok(k === 'poker' || dimFormato(k).nome !== 'Poker 63 × 88', `formato ${k} definito`);
    const linea = caselleTracciato({ x: 0, y: 0, w: 1100, h: 100, caselle: 11, da: 0 });
    assert.equal(linea.length, 11); assert.deepEqual([linea[10].n, linea[10].x, linea[10].w], [10, 1000, 100]);
    const bordo = caselleTracciato({ x: 0, y: 0, w: 2970, h: 2100, caselle: 50, forma: 'bordo' });
    assert.equal(bordo.length, 50); assert.equal(bordo[0].x, 0); assert.ok(bordo[0].y > 1800, 'lo 0 in basso a sinistra');
    assert.ok(bordo[1].y < bordo[0].y && bordo[1].x === 0, 'poi in su, in senso orario');
    assert.equal(new Set(bordo.map((c) => `${c.x},${c.y}`)).size, 50, 'nessuna casella doppia');
    const anti = caselleTracciato({ x: 0, y: 0, w: 2970, h: 2100, caselle: 50, forma: 'bordo', senso: 'antiorario' });
    assert.ok(anti[1].x > 0 && anti[1].y === anti[0].y, 'antiorario: verso destra');
    const serp = caselleTracciato({ x: 0, y: 0, w: 1000, h: 200, caselle: 10, forma: 'serpentina', da: 1, passo: 2 });
    assert.equal(serp[9].n, 19); assert.ok(serp.some((c) => c.y > 0), 'più righe');
    const [z, t] = areeDi([{ tipo: 'zona', nome: 'Mazzo', ruolo: 'mazzo', x: 105, y: 0, w: 630, h: 880 }, { tipo: 'tracciato', x: 0, y: 0, w: 300, h: 100, caselle: 3, speciali: { 2: { testo: 'Fine' } } }, { tipo: 'riquadro', x: 0, y: 0, w: 1, h: 1 }]);
    assert.deepEqual(z, { tipo: 'zona', nome: 'Mazzo', x: 10.5, y: 0, w: 63, h: 88, per: 'carte', disposizione: 'pila', di: 'tutti', max: 0, coperte: false, ruolo: 'mazzo' });
    assert.deepEqual(t.caselle[2], { n: 2, x: 20, y: 0, w: 10, h: 10, testo: 'Fine' }); assert.equal(t.forma, 'linea');
    for (const [c, f] of [['plancia', 'a4-o'], ['tappetino', 'tappetino'], ['segnapunti', 'striscia'], ['segnapunti', 'bordo-a4']]) {
      const els = modelloBase(c, f), F = dimFormato(f);
      assert.ok(els.every((e) => e.x >= 0 && e.y >= 0 && e.x + e.w <= F.w + 1 && e.y + e.h <= F.h + 1), `${c} ${f}: tutto dentro`);
      assert.ok(areeDi(els).length, `${c}: ha aree`);
    }
    assert.equal(areeDi(modelloBase('segnapunti', 'striscia'))[0].caselle.length, 31, 'striscia da 0 a 30');
    assert.equal(areeDi(modelloBase('tappetino', 'tappetino')).find((a) => a.ruolo === 'scarti').nome, 'Scarti');
    { const { scriviPdf } = await import('./public/stampa.js'), pdf = Buffer.from(await new Blob([scriviPdf([{ posti: [], segni: [], testi: [{ x: 1, y: 1, size: 9, t: 'l’œuvre “ñ” …' }] }], 210, 297, [])].flat()).arrayBuffer()).toString('latin1');
      assert(pdf.includes('l\\222\\234uvre \\223\\361\\224 \\205'), 'PDF: apostrofo, œ e virgolette in WinAnsi'); }
    const { fogliPer, griglia } = await import('./public/stampa.js');
    assert.deepEqual(fogliPer(297, 210), ['A3o', 'Misura'], 'una plancia A4 orizzontale sta su A3 orizzontale, non su A4');
    assert.deepEqual(fogliPer(600, 350), ['Misura'], 'il tappetino va su misura');
    assert.deepEqual(fogliPer(300, 60), ['A3o', 'Misura']); assert.deepEqual(fogliPer(148, 210), ['A4', 'A3', 'A3o', 'Misura'], 'A5 su A4 verticale');
    const gm = griglia({ foglio: 'Misura', w: 600, h: 350, b: 3 });
    assert.deepEqual([gm.posti.length, gm.pw, gm.ph], [1, 616, 366], 'su misura: un oggetto, abbondanza e margine');
    const { distanze } = await import('./public/oggetti.js');
    const dz = distanze({ id: 'e', x: 300, y: 100, w: 100, h: 100 }, [{ id: 'f', x: 0, y: 0, w: 1000, h: 500 }, { id: 'a', x: 100, y: 120, w: 150, h: 50 }, { id: 'b', x: 300, y: 260, w: 50, h: 50 }], 1000, 500);
    assert.deepEqual(dz.map((d) => d.mm), [5, 60, 10, 6], 'sinistra dal vicino, destra dal bordo, su dal bordo, giù dal vicino; il fondo non conta');
    { const { svgOggetto } = await import('./public/oggetti.js');   // richiesta 35: la casella speciale tiene il suo numero
      const svg = svgOggetto({ tipo: 'tracciato', x: 0, y: 0, w: 1000, h: 100, caselle: 10, da: 0, forma: 'linea', speciali: { 4: { testo: 'Bonus' } } }, '#fff', '#000', '');
      assert.ok(svg.includes('>Bonus<') && svg.includes('>4</text>'), 'numero e testo nella casella speciale'); }
    console.log('ok plance, tappetini e segnapunti (M57.8b)');
  }
}
{ // M53.3: palette per valore di un campo e visibilità da campo
  const { paletteCarta, campoVuoto, svgCarta } = await import('./public/carte.js');
  const base = { primario: '#111111', secondario: '#222222' }, cp = { campo: 'fazione', valori: { Fuoco: { primario: '#D64545' } } };
  assert.deepEqual(paletteCarta(base, cp, { fazione: 'Fuoco' }), { primario: '#D64545', secondario: '#222222' }, 'il valore ricolora solo i suoi campioni');
  assert.deepEqual(paletteCarta(base, cp, { fazione: 'Acqua' }), base, 'un valore senza colori tiene la palette del template');
  assert.deepEqual(paletteCarta(base, undefined, { fazione: 'Fuoco' }), base);
  assert.ok(campoVuoto('') && campoVuoto('  ') && campoVuoto(undefined) && campoVuoto([]) && !campoVuoto(0) && !campoVuoto('Rara'));
  const gemma = { id: 'gemma', tipo: 'forma', forma: 'ellisse', campo: 'badge', soloSePieno: true, x: 0, y: 0, w: 10, h: 10, colore: '#000' };
  assert.ok(svgCarta([gemma], { badge: 'Rara' }, {}, {}).includes('data-el="gemma"'), 'col valore la gemma c\'è');
  assert.ok(!svgCarta([gemma], { badge: '' }, {}, {}).includes('data-el="gemma"'), 'senza rarità la gemma sparisce');
  assert.ok(svgCarta([gemma], { badge: '' }, {}, { design: true }).includes('opacity="0.3"'), 'in Design resta al 30%');
  const nome = { id: 'n', tipo: 'testo', campo: 'tipo', x: 0, y: 0, w: 10, h: 10 };
  assert.ok(svgCarta([nome], { tipo: '' }, {}, {}).includes('data-el="n"') && !svgCarta([nome], { tipo: '' }, {}, { nascondiVuoti: true }).includes('data-el="n"'), 'Nascondi vuoti toglie tutti i collegati vuoti');
  console.log('ok colori per valore e visibilità (M53.3)');
}
{ // M53.4: icona ripetuta, N icone dal numero del campo
  const { iconeRipetute } = await import('./public/carte.js');
  const el = { x: 0, y: 0, w: 500, h: 50, campo: 'livello', max: 5, gap: 0, dir: 'riga', allinea: 'left' };
  assert.equal(iconeRipetute(el, { livello: 4 }).length, 4, 'livello 4 = 4 stelle');
  assert.equal(iconeRipetute(el, { livello: 9 }).length, 5, 'mai oltre il massimo');
  assert.equal(iconeRipetute(el, { livello: 0 }).length, 0);
  const des = iconeRipetute(el, { livello: 2 }, true);
  assert.deepEqual(des.map((p) => p.alfa), [1, 1, 0.25, 0.25, 0.25], 'in Design tutte fino al massimo, oltre il valore al 25%');
  assert.equal(des[0].s, 50, 'icone quadrate, alte quanto la riga');
  assert.equal(iconeRipetute({ ...el, allinea: 'right' }, { livello: 1 })[0].x, 450, 'allineate a destra');
  assert.equal(iconeRipetute({ ...el, campo: 'attacco' }, { attacco: { on: true, v: 3 } }).length, 3, 'anche dal valore di una statistica');
  const col = iconeRipetute({ x: 0, y: 0, w: 40, h: 400, campo: 'n', max: 4, gap: 10, dir: 'colonna' }, { n: 2 });
  assert.deepEqual(col.map((p) => [p.x, p.y, p.s]), [[0, 0, 40], [0, 50, 40]], 'in colonna');
  console.log('ok icona ripetuta (M53.4)');
}
{ // M53.5: testo che entra, maschere, effetti, copia stile; i vecchi elementi restano uguali
  const { misuraTesto, formaMaschera, effetti, svgCarta, stileDi, applicaStile } = await import('./public/carte.js');
  const lungo = 'parola '.repeat(120), el = { id: 't', tipo: 'testo', x: 0, y: 0, w: 400, h: 100, misura: 24 };
  const fit = misuraTesto({ ...el, modoTesto: 'adatta', corpoMin: 8 }, lungo);
  assert.ok(fit.s < 24 && fit.s >= 8, 'Adatta rimpicciolisce il testo lungo');
  assert.equal(misuraTesto({ ...el, corpoMin: 20 }, lungo).s, 20, 'mai sotto il corpo minimo');
  assert.equal(misuraTesto(el, 'Corto').s, 24, 'il testo corto tiene il corpo');
  assert.ok(misuraTesto(el, lungo).h > 100, 'Auto: serve più altezza');
  assert.ok(svgCarta([{ ...el, modoTesto: 'adatta', corpoMin: 8, testo: lungo }], {}, {}, {}).includes(`font-size:${fit.s}px`), 'il corpo adattato arriva nel disegno');
  const vecchio = svgCarta([{ ...el, testo: lungo }], {}, {}, {});
  assert.ok(vecchio.includes('font-size:24px') && vecchio.includes('padding:0 20px') && !vecchio.includes('<filter'), 'senza le opzioni nuove il testo è quello di prima');
  const arte = { id: 'a', tipo: 'immagine', src: 'x.png', x: 0, y: 0, w: 100, h: 100 };
  assert.ok(svgCarta([arte], {}, {}, {}).includes('<rect x="0" y="0" width="100" height="100" rx="0" />'), 'senza maschera il ritaglio è il rettangolo di prima');
  assert.ok(svgCarta([{ ...arte, maschera: 'esagono' }], {}, {}, {}).includes('<polygon points="25,0 75,0 100,50'), "l'arte in un esagono");
  for (const m of ['rettangolo', 'arrotondato', 'cerchio', 'esagono', 'rombo', 'arco']) assert.ok(/^<(rect|ellipse|polygon|path) /.test(formaMaschera({ ...arte, maschera: m })), m);
  assert.equal(effetti(arte, {}, 'u'), null);
  const fx = svgCarta([{ ...arte, ombra: true, contorno: 3, bagliore: 8 }], {}, { fondo: '#fff', accento: '#f00' }, {});
  assert.ok(fx.includes('<filter') && fx.includes('feMorphology') && fx.includes('filter="url(#'), 'ombra, contorno e bagliore in un filtro');
  const da = { tipo: 'testo', colore: '@accento', misura: 30, grassetto: true, ombra: true }, a = { tipo: 'testo', colore: '@testo', misura: 18, corsivo: true };
  applicaStile(a, { tipo: 'testo', stile: stileDi(da) });
  assert.deepEqual(a, { tipo: 'testo', colore: '@accento', misura: 30, grassetto: true, ombra: true }, 'stesso tipo: tutto lo stile');
  const r = { tipo: 'riquadro', colore: '@primario', raggio: 10 };
  applicaStile(r, { tipo: 'testo', stile: stileDi(da) });
  assert.deepEqual(r, { tipo: 'riquadro', colore: '@accento', raggio: 10, ombra: true }, 'tipi diversi: colore ed effetti');
  console.log('ok testo, maschere, effetti, copia stile (M53.5)');
}
{ // M53.6: i 10 archetipi, i formati, i valori nuovi; le carte di sempre restano 630 × 880
  const { ARCHETIPI, dimFormato, segnaposto, svgCarta, testoCampo, romano } = await import('./public/carte.js');
  const nomi = Object.values(ARCHETIPI).map((t) => t.nome);
  assert.deepEqual(nomi, ['Completo', 'Statistiche', 'Arte piena', 'Ritratto incorniciato', 'Statistiche laterali', 'Nome al centro', "Numero d'angolo", 'Solo testo', 'Tarocco', 'Orizzontale']);
  for (const [k, t] of Object.entries(ARCHETIPI)) {
    assert.equal(t.esempi.length, 3, `${k}: 3 carte d'esempio`);
    assert.equal(new Set(t.elementi.map((e) => e.id)).size, t.elementi.length, `${k}: id unici`);
    assert.ok(t.elementi.every((e) => e.tipo !== 'costo' || e.posti || e.h <= 100), `${k}: il cerchio del costo resta piccolo`);
    const { w, h } = dimFormato(t.formato);
    assert.ok(t.elementi.every((e) => e.x >= 0 && e.y >= 0 && e.x + e.w <= w + 0.5 && e.y + e.h <= h + 0.5), `${k}: tutto dentro la carta`);
    for (const x of t.esempi) { const s = svgCarta(t.elementi, { ...x, illustrazione: segnaposto(t.palette) }, t.palette, { costi: {}, simboli: {} }, { formato: t.formato }); assert.ok(s.includes(`viewBox="0 0 ${w} ${h}"`) && !s.includes('[object Object]') && !s.includes('NaN'), `${k}: ${x.nome}`); }
  }
  assert.equal(ARCHETIPI['arch-tarocco'].formato, 'tarocco');
  assert.deepEqual([dimFormato('tarocco').w, dimFormato('tarocco').h, dimFormato('orizzontale').w, dimFormato('orizzontale').h], [700, 1200, 880, 630]);
  assert.ok(svgCarta([], {}, {}, {}).includes('viewBox="0 0 630 880"'), 'senza formato: poker come sempre');
  assert.equal(testoCampo({ campo: 'attacco' }, { attacco: { on: true, v: 3 } }), '3');
  assert.equal(testoCampo({ campo: 'attacco' }, { attacco: { on: false, v: 3 } }), '');
  assert.equal(testoCampo({ testo: '{attacco}/{vita}' }, { attacco: { on: true, v: 2 }, vita: 5 }), '2/5');
  assert.equal(testoCampo({ campo: 'numero', romano: true }, { numero: 17 }), 'XVII');
  assert.equal(romano(1994), 'MCMXCIV');
  const angolo = (n) => (svgCarta(ARCHETIPI['arch-numero-angolo'].elementi, { numero: n }, {}, {}).match(/linear-gradient\(currentColor/g) || []).length;
  assert.deepEqual([angolo(6), angolo(9), angolo(7), angolo(66)], [2, 2, 0, 0], '6 e 9 sottolineati nei due angoli, gli altri no');
  console.log('ok archetipi e formati (M53.6)');
  // angoli tondi solo a video: l'esportazione resta a spigolo vivo, come sempre
  const fondo = [{ id: 'f', tipo: 'riquadro', x: 0, y: 0, w: 630, h: 880, colore: '#123456' }];
  assert.ok(!/clip-path="url\(#c[a-z0-9]+\)"/.test(svgCarta(fondo, {}, {}, {})), 'esportazione: nessun ritaglio degli angoli');
  assert.equal((svgCarta(fondo, {}, {}, {}, { angoli: true }).match(/clip-path="url\(#c[a-z0-9]+\)"/g) || []).length, 2, 'a video: fondo e contenuto ritagliati');
  assert.ok(!/clip-path="url\(#c[a-z0-9]+\)"/.test(svgCarta(fondo, {}, {}, {}, { angoli: true, abbondanza: true })), 'con abbondanza mai ritaglio');
  console.log('ok angoli tondi solo a video');
}
{
  // M53.11: la Collezione. Ogni modello di digital/componenti/modelli si costruisce e le sue carte d'esempio si disegnano dai file veri
  const { COLLEZIONE, modelloTemplate, stratiModello, svgCarta, paletteCarta, FONTI, stratoSvg, campoVuoto, dimFormato } = await import('./public/carte.js');
  const dir = path.resolve('digital/componenti/modelli');
  assert.ok(campoVuoto({ on: false, v: 3 }) && !campoVuoto({ on: true, v: 0 }), 'una statistica spenta è vuota');
  assert.equal(stratoSvg('<svg viewBox="0 0 24 24" stroke="var(--fondo, #fff)"><path id="a"/><use href="#a"/></svg>', { x: 1, y: 2, w: 3, h: 4 }, { fondo: '#123456' }, 'p'),
    '<svg x="1" y="2" width="3" height="4" viewBox="0 0 24 24" preserveAspectRatio="none" overflow="visible"><g stroke="#123456"><path id="p-a"/><use href="#p-a"/></g></svg>', 'colori dalla palette, id col prefisso, stile della radice tenuto');
  assert.ok(!/script|onload/.test(stratoSvg('<svg><script>x()</script><rect onload="x()"/></svg>', { x: 0, y: 0, w: 1, h: 1 }, {}, 'p')), 'niente script negli strati');
  const gettoni = (n, allinea) => svgCarta([{ id: 'c', tipo: 'strato', src: 'm/g', ripeti: 'numero', allinea, x: 100, y: 10, w: 300, h: 20 }], { numero: n }, {}, { strati: { 'm/g': '<svg viewBox="0 0 1 1"><rect/></svg>' } });
  assert.equal(gettoni(3).split('<rect/>').length - 1, 3, 'un simbolo per punto di costo');
  assert.equal(gettoni(0).split('<rect/>').length - 1, 0);
  assert.match(gettoni(2, 'right'), /<svg x="358" y="10"/, 'allineati a destra: il primo a 400 − 42 (due da 20, passo 22)');
  const { misuraTesto } = await import('./public/carte.js');
  const riga = { w: 300, h: 40, misura: 36, corpoMin: 10, pad: 0 };
  assert.ok(misuraTesto({ ...riga, maiuscolo: true, spaziatura: 0.05 }, 'Segugio di ruggine').s < misuraTesto(riga, 'Segugio di ruggine').s, 'maiuscolo e spaziatura: Adatta rimpicciolisce di più');
  assert.equal(COLLEZIONE.length, 12, 'i 12 modelli della Collezione');
  for (const m of COLLEZIONE) {
    const leggi = (n) => JSON.parse(fs.readFileSync(path.join(dir, m.id, n), 'utf8'));
    const slot = leggi('slot.json'), palette = leggi('palette.json');
    const strati = Object.fromEntries(stratiModello(m, slot, palette).filter((n) => fs.existsSync(path.join(dir, n + '.svg'))).map((n) => [n, fs.readFileSync(path.join(dir, n + '.svg'), 'utf8')]));
    assert.ok(strati[m.id + '/sotto'] && strati[m.id + '/sopra'], m.id + ': strati sotto e sopra');
    const t = modelloTemplate(m, slot, palette);
    for (const e of t.elementi) if (e.font) assert.ok(FONTI[e.font], `${m.id}: il font ${e.font} è tra quelli del motore`);
    const F = dimFormato(t.formato);
    for (const e of t.elementi) assert.ok(e.x >= 0 && e.y >= 0 && e.x + e.w <= F.w + 0.5 && e.y + e.h <= F.h + 0.5, `${m.id}/${e.id} dentro la carta ${t.formato || 'poker'}`);
    assert.ok(Object.keys(t.fazioni || {}).length >= 3, m.id + ': le fazioni della palette');
    const carte = m.esempi.map((x) => { const p = paletteCarta(t.palette, { campo: 'fazione', valori: t.fazioni }, x);
      return { x, p, svg: svgCarta(t.elementi, { attacco: { on: false, v: 0 }, difesa: { on: false, v: 0 }, ...x }, p, { strati }, { formato: t.formato }) }; });
    for (const { x, p, svg } of carte) {
      assert.ok(!svg.includes('var(--'), m.id + ': nessun colore lasciato alla variabile');
      assert.ok(svg.includes(p.primario), `${m.id}/${x.nome}: il primario della fazione ${x.fazione}`);
      assert.ok(svg.includes(x.nome.replace(/'/g, '&#39;')) || svg.includes(x.nome), `${m.id}: il nome ${x.nome}`);
      const ids = [...svg.matchAll(/\bid="([^"]+)"/g)].map((q) => q[1]);
      assert.equal(new Set(ids).size, ids.length, m.id + ': id unici nella carta');
      if (slot.attacco?.simbolo && !x.attacco?.on) assert.ok(!svg.includes('data-el="attacco-ic"'), m.id + ': senza attacco niente simbolo');
    }
    assert.notEqual(carte[0].p.primario, carte[1].p.primario, m.id + ': due fazioni, due colori');
    const idDi = (svg) => [...svg.matchAll(/\bid="([^"]+)"/g)].map((q) => q[1]);   // più carte nella stessa pagina: url(#id) non deve prendere il gradiente di un'altra
    assert.ok(!idDi(carte[0].svg).some((x) => idDi(carte[1].svg).includes(x)), m.id + ': nessun id in comune tra due carte');
  }
  console.log('ok collezione: modelli dai file, fazioni e strati (M53.11)');
  // M54.1: il clic su un template con fazioni, su un mazzo salvato senza coloriPer né campi (come quello di un gioco del proprietario)
  const { applicaFazioni } = await import('./public/carte.js');
  const tn = modelloTemplate(COLLEZIONE.find((m) => m.id === 'notturno'), JSON.parse(fs.readFileSync(path.join(dir, 'notturno', 'slot.json'), 'utf8')), JSON.parse(fs.readFileSync(path.join(dir, 'notturno', 'palette.json'), 'utf8')));
  const mz = applicaFazioni({ ordine: [], palette: {} }, 'coll-notturno', tn);
  assert.deepEqual(mz.campi[0].valori, Object.keys(tn.fazioni), 'il campo Fazione nasce con i valori del template');
  assert.equal(mz.coloriPer['coll-notturno'].campo, 'fazione');
  applicaFazioni(mz, 'coll-notturno', tn);
  assert.equal(mz.campi.length, 1, 'riapplicare non duplica il campo');
  console.log('ok template con fazioni su un mazzo senza coloriPer (M54.1)');
  // M54.6: le proprietà nuove della barra in alto arrivano nel disegno (e quindi in stampa e nella Digital)
  {
    const s = svgCarta([{ id: 't', tipo: 'testo', testo: 'Ciao', x: 0, y: 0, w: 100, h: 40, barrato: true, sottolineato: true, interlinea: 1.6, capoX: true },
      { id: 'i', tipo: 'immagine', src: 'data:image/png;base64,AA', x: 0, y: 50, w: 100, h: 40, adatta: 'allunga', regola: { luminosita: 120, sfocatura: 2 } }], {}, {}, {});
    assert.ok(s.includes('text-decoration:underline line-through;') && s.includes('line-height:1.6;'), 'barrato e interlinea');
    assert.ok(s.includes('translate(50 20) scale(-1 1) translate(-50 -20)'), 'capovolgi attorno al centro');
    assert.ok(s.includes('preserveAspectRatio="none"') && s.includes('filter:brightness(1.2) contrast(1) saturate(1) blur(2px)'), 'Allunga e Regola');
    assert.ok(!svgCarta([{ id: 'n', tipo: 'testo', testo: 'x', x: 0, y: 0, w: 10, h: 10 }], {}, {}, {}).includes('transform='), 'senza capovolgi né rotazione nessuna trasformazione');
  }
  console.log('ok barra in alto: barrato, interlinea, capovolgi, adatta, regola (M54.6)');
  { // M54.8: il costo di un modello sparisce senza numero, uno 0 scritto resta
    const { slotModello } = await import('./public/archetipi.js');
    const costo = slotModello('m', { costo: { x: 0, y: 0, w: 60, h: 60, corpo: 30 } }).find((e) => e.id === 'costo');
    const n = (v) => svgCarta([costo], { numero: v }, {}, { nascondiVuoti: true }).includes('data-el="costo"');
    assert.ok(!n('') && !n(undefined) && n(0) && n(4), 'costo: nascosto se non c\'è, visibile con 0');
    console.log('ok costo nascosto senza numero, 0 tenuto (M54.8)');
  }
  // M54.7: i pacchetti di Design. Ogni design diventa la carta d'esempio del suo modello, il dorso per ultimo; fissi, rotazione e specchio dagli slot
  const { modelliPacchetto } = await import('./public/archetipi.js');
  const pdir = path.resolve('digital/componenti/pacchetti');
  let nTpl = 0, rot = 0, specchi = 0, fissi = 0;
  for (const f of fs.readdirSync(pdir).filter((x) => x.endsWith('.json'))) {
    const pk = JSON.parse(fs.readFileSync(path.join(pdir, f), 'utf8')), ms = modelliPacchetto(pk);
    const nd = pk.design.filter((x) => x.dorso).length;   // un pacchetto può avere più dorsi (Battuta, Bottino, Bisaccia): tutti in fondo
    assert.ok(nd >= 1 && pk.design.slice(-nd).every((x) => x.dorso) && ms.at(-1).dorso && ms.filter((m) => m.dorso).reduce((n, m) => n + m.esempi.length, 0) === nd, `${pk.id}: i dorsi, per ultimi`);   // più dorsi dallo stesso modello (Brina, Chiavistello): un modello, più esempi
    assert.equal(ms.reduce((n, m) => n + m.esempi.length, 0), pk.design.length, `${pk.id}: ogni design è una carta d'esempio`);
    for (const m of ms) {
      const leggi = (n) => JSON.parse(fs.readFileSync(path.join(dir, m.id, n), 'utf8'));
      const slot = leggi('slot.json'), palette = leggi('palette.json'), t = modelloTemplate(m, slot, palette), F = dimFormato(t.formato);
      nTpl++;
      for (const d of pk.design.filter((x) => x.modello === m.id)) assert.ok(palette.varianti[d.variante], `${m.id}: la variante ${d.variante} è nella palette`);
      for (const e of t.elementi) {
        // un font senza corsivi (Lilita One) si inclina dal normale: basta il peso
        if (e.font) assert.ok(FONTI[e.font]?.includes(`${e.peso || 400}${e.corsivo ? 'i' : ''}`) || (e.corsivo && !FONTI[e.font]?.some((x) => x.endsWith('i')) && FONTI[e.font]?.includes(`${e.peso || 400}`)),`${m.id}/${e.id}: ${e.font} ${e.peso}${e.corsivo ? 'i' : ''} tra i font del motore`);
        const ra = ((e.rot || 0) * Math.PI) / 180, bw = Math.abs(e.w * Math.cos(ra)) + Math.abs(e.h * Math.sin(ra)), bh = Math.abs(e.w * Math.sin(ra)) + Math.abs(e.h * Math.cos(ra)), cx = e.x + e.w / 2, cy = e.y + e.h / 2;   // il box ruotato attorno al centro
        assert.ok(cx - bw / 2 >= -0.5 && cy - bh / 2 >= -0.5 && cx + bw / 2 <= F.w + 0.5 && cy + bh / 2 <= F.h + 0.5, `${m.id}/${e.id} dentro la carta`);
        if (e.rot) rot++; if (e.id.endsWith('-specchio')) specchi++; if (e.id.startsWith('fisso-')) fissi++;
      }
      const strati = Object.fromEntries(stratiModello(m, slot, palette).filter((n) => fs.existsSync(path.join(dir, n + '.svg'))).map((n) => [n, fs.readFileSync(path.join(dir, n + '.svg'), 'utf8')]));
      assert.ok(strati[m.id + '/sotto'] && strati[m.id + '/sopra'], m.id + ': strati sotto e sopra');
      for (const x of m.esempi) {
        const svg = svgCarta(t.elementi, x, paletteCarta(t.palette, t.fazioni ? { campo: 'fazione', valori: t.fazioni } : null, x), { strati }, { formato: t.formato });
        assert.ok(!/undefined|NaN|var\(--/.test(svg), `${m.id} «${x.design}»: niente valori vuoti nel disegno`);
      }
    }
  }
  const bar = modelliPacchetto({ id: 'baraonda', nome: 'Baraonda', design: [{ modello: 'baraonda', variante: 'carta', esempio: { costo: '9' } }] })[0];
  const tb = modelloTemplate(bar, JSON.parse(fs.readFileSync(path.join(dir, 'baraonda', 'slot.json'), 'utf8')), JSON.parse(fs.readFileSync(path.join(dir, 'baraonda', 'palette.json'), 'utf8')));
  assert.equal(tb.elementi.find((e) => e.id === 'costo-specchio')?.rot, 180, 'Baraonda: il costo capovolto in basso');
  assert.equal(bar.esempi[0].numero, 9, 'il costo dell\'esempio è il numero della carta');
  const { esempioPacchetto, slotModello } = await import('./public/archetipi.js');
  const { ricco } = await import('./public/carte.js');
  const mir = modelliPacchetto({ id: 'mirabilia', nome: 'Mirabilia', design: [{ modello: 'mirabilia', variante: 'rubino', esempio: { fazione: 'elisir' } }] })[0];   // emblema diverso dalla variante di colore
  assert.equal(mir.esempi[0].variante, 'Rubino', 'il design tiene la sua variante di colore');
  assert.ok(stratiModello(mir, JSON.parse(fs.readFileSync(path.join(dir, 'mirabilia', 'slot.json'), 'utf8')), JSON.parse(fs.readFileSync(path.join(dir, 'mirabilia', 'palette.json'), 'utf8'))).includes('mirabilia/simboli/fazione-elisir'), 'Mirabilia: si carica l\'emblema delle carte d\'esempio');
  assert.equal(ricco('Volevo ______. Mi hanno regalato ______.'), 'Volevo ______. Mi hanno regalato ______.', 'i segni da riempire non diventano sottolineature (Battuta)');
  assert.equal(ricco('un __bel__ giorno'), 'un <u>bel</u> giorno');
  assert.equal(slotModello('x', { tipo: { x: 0, y: 0, w: 10, h: 10, corpo: 20 } }).find((e) => e.id === 'tipo')?.modoTesto, 'adatta', 'il tipo si adatta al suo box (Bisaccia), come nel foglio di Design');
  const eo = esempioPacchetto({ costo: 'IX', attacco: '—', difesa: '' });
  assert.ok(eo.numero === 'IX' && eo.attacco.on && eo.attacco.v === '—' && !eo.difesa.on && esempioPacchetto({ costo: '600' }).numero === 600, 'i valori dei design così come sono, vuoto = spento');
  assert.ok(svgCarta(tb.elementi, esempioPacchetto({ costo: 'Q' }), tb.palette, {}).includes('>Q<'), 'una lettera nello slot del costo resta una lettera');
  // lotto 4: «+5» resta scritto (Scorciatoia), specchio a lista col suo corpo (Zecca, Tombola), testi fissi che si adattano, alto nei box alti
  assert.equal(esempioPacchetto({ costo: '+5' }).numero, '+5', '«+5» col suo segno');
  const sl = slotModello('x', { costo: { x: 0, y: 0, w: 200, h: 200, corpo: 160, specchio: [{ x: 0, y: 0, w: 50, h: 50, corpo: 44 }, { x: 100, y: 100, w: 50, h: 50, corpo: 48, rotazione: 180 }] }, marchio: { x: 0, y: 0, w: 630, h: 200, corpo: 104, testo: 'Scorciatoia', maiuscolo: true }, testo: { x: 0, y: 0, w: 500, h: 280, corpo: 38 } });
  const cs = sl.filter((e) => e.id.startsWith('costo-specchio'));
  assert.ok(cs.length === 2 && cs[0].corpo === 44 && cs[1].corpo === 48 && cs[1].rot === 180 && new Set(cs.map((e) => e.id)).size === 2, 'specchio a lista: una copia per box, col suo corpo');
  const { misuraTesto: mt } = await import('./public/carte.js'), ma = sl.find((e) => e.id === 'marchio');
  assert.ok(ma.modoTesto === 'adatta' && mt({ ...ma, misura: 104 }, 'Scorciatoia').s < 104, 'un testo fisso troppo largo rimpicciolisce invece di spezzare la parola');
  assert.equal(sl.find((e) => e.id === 'testo').vallinea, 'alto', 'un box alto più di 2,2 righe parte dall\'alto, come nei fogli di Design');
  assert.ok(rot && specchi && fissi, 'rotazione, specchio e fissi letti dagli slot');
  console.log(`ok pacchetti: ${nTpl} template, ${fissi} etichette fisse, ${specchi} specchi, ${rot} box ruotati (M54.7)`);
}
{ // M57.3: la tavola Dati, dal testo incollato (Excel, Google Sheets, CSV) al valore della colonna e ritorno
  const { valoreDaTesto, leggiTSV, testoCella, tipoColonna } = await import('./public/foglio.js');
  const lib = { costi: { legno: { nome: 'Legno' }, pietra: { nome: 'Pietra' } } };
  assert.deepEqual(valoreDaTesto({ tipo: 'icone' }, '2 legno + 1 pietra', lib), [{ simbolo: 'legno', n: 2 }, { simbolo: 'pietra', n: 1 }], 'Lista di icone da «2 legno + 1 pietra»');
  assert.deepEqual(valoreDaTesto({ tipo: 'icone' }, 'Legno, legno, Pietra x3', lib), [{ simbolo: 'legno', n: 2 }, { simbolo: 'pietra', n: 3 }], 'icone ripetute e «x3»');
  assert.equal(valoreDaTesto({ tipo: 'immagine' }, 'Animale'), '', 'un testo qualunque non è un\'immagine');
  assert.equal(valoreDaTesto({ tipo: 'numero' }, '3,5'), 3.5, 'numero con la virgola');
  assert.equal(valoreDaTesto({ tipo: 'sino' }, 'Sì'), true, 'Sì/No');
  const sc = { tipo: 'elenco', multipla: true };
  assert.deepEqual([valoreDaTesto(sc, 'A, B'), sc.valori], [['A', 'B'], ['A', 'B']], 'Scelta multipla: valori e opzioni nuove');
  assert.deepEqual(leggiTSV('a\tb\n"x\ny"\tz\n'), [['a', 'b'], ['x\ny', 'z']], 'TSV con un a capo dentro la cella');
  assert.deepEqual(leggiTSV('n,t\n"a, b",c'), [['n', 't'], ['a, b', 'c']], 'CSV con la virgola tra virgolette');
  assert.equal(testoCella({ tipo: 'icone' }, valoreDaTesto({ tipo: 'icone' }, '2 legno', lib), lib), '2 Legno', 'andata e ritorno');
  assert.deepEqual(['costo', 'stat', 'si/no', 'elenco'].map(tipoColonna), ['icone', 'numero', 'sino', 'elenco'], 'i campi di oggi diventano colonne');
  console.log('ok tavola Dati: incolla, CSV e tipi di colonna (M57.3)');
}
{ // M57.4: Importa (un CSV esportato da Notion) ed Esporta (ZIP senza dipendenze)
  const { valoreDaTesto, leggiTSV, indovinaMappa, scriviDati } = await import('./public/foglio.js');
  const { scriviZip, leggiZip, crc32 } = await import('./public/zip.js');
  const lib = { costi: { legno: { nome: 'Legno' }, topo: { nome: 'Topo' }, bacca: { nome: 'Bacca' }, 'punti-natura': { nome: 'Punti natura' }, 'colore-rosso': { nome: 'Rosso' } } };
  assert.deepEqual(valoreDaTesto({ tipo: 'icone' }, '1 Punti natura + 2 Topi + 2 Bacche', lib), [{ simbolo: 'punti-natura', n: 1 }, { simbolo: 'topo', n: 2 }, { simbolo: 'bacca', n: 2 }], 'icone al plurale');
  const d = { copie: 1 };
  scriviDati(d, { k: 'copie' }, 150); scriviDati(d, { k: 'pv', stat: true }, 2); scriviDati(d, { k: 'forza', fonte: 'gioco' }, 3);
  assert.deepEqual(d, { copie: 99, pv: { on: true, v: 2 }, gioco: { forza: 3 } }, 'copie 1–99, statistiche e campi del gioco');
  assert.equal(crc32(new TextEncoder().encode('123456789')), 0xCBF43926, 'CRC32 standard');
  const z = await leggiZip(await scriviZip([{ nome: 'à.txt', dati: 'ciao' }, { nome: 'b.bin', dati: new Uint8Array([0, 255, 7]) }]));
  assert.deepEqual([...z.keys()], ['à.txt', 'b.bin']); assert.equal(new TextDecoder().decode(z.get('à.txt')), 'ciao'); assert.deepEqual([...z.get('b.bin')], [0, 255, 7]);
  console.log('ok Importa ed Esporta: CSV di Notion, mappa delle colonne, ZIP (M57.4)');
}
{ // M58.2: le colonne Scelta in carte.json (formato in contesto/digital.md)
  const { scelteInCarta, opzioniInCarte } = await import('./server.mjs');
  const campi = [{ k: 'fazione', nome: 'Fazione', tipo: 'elenco', valori: ['Bosco', 'Lago'], colori: { Lago: '#2f6fa8' } }, { k: 'tag', nome: 'Tag', tipo: 'elenco', multipla: true, valori: ['A', 'B'] }, { k: 'tipo', nome: 'Tipo', tipo: 'elenco', valori: ['X'] }, { k: 'forza', nome: 'Forza', tipo: 'numero' }];
  const voce = { id: 'a', tag: ['vecchio'] };
  scelteInCarta(voce, { fazione: 'Lago', tag: ['A', 'B'], tipo: 'X', forza: 3 }, campi);
  assert.deepEqual(voce, { id: 'a', fazione: 'Lago', tag: ['A', 'B'] }, 'solo le colonne Scelta, non le chiavi di base');
  scelteInCarta(voce, { fazione: '', tag: [] }, campi);
  assert.deepEqual(voce, { id: 'a' }, 'una Scelta vuota toglie il campo');
  const d = { carte: [] };
  assert.equal(opzioniInCarte(d, campi), true);
  assert.deepEqual(d.opzioni.fazione, { nome: 'Fazione', multipla: false, valori: [{ nome: 'Bosco', colore: '#DCE4F7' }, { nome: 'Lago', colore: '#2F6FA8' }] });
  assert.equal(d.opzioni.tag.multipla, true); assert.equal('tipo' in d.opzioni, false);
  assert.equal(opzioniInCarte([], campi), false, 'una radice a lista resta com’è');
  { const d2 = { carte: [] }; opzioniInCarte(d2, [{ k: 'lato', nome: 'Lato', tipo: 'elenco', valori: ['A'], collezione: 'c-abc' }]); assert.equal(d2.opzioni.lato.collezione, 'c-abc', 'M57.8e: la colonna di una collezione lo dice nelle opzioni'); }
  console.log('ok carte.json: colonne Scelta e opzioni coi colori (M58.2)');
}
{ // M58.5: le operazioni dell'AI editor, controllate e applicate tutte o nessuna
  const { applicaOperazioni, ErroreOperazioni, contestoAI, catalogoAI, trovaImmagini } = await import('./public/operazioni.js');
  const { testoCella } = await import('./public/foglio.js');
  const lib = { costi: { legno: { nome: 'Legno' }, pietra: { nome: 'Pietra' } } };
  const stato = {
    carte: { a: { nome: 'Volpe', copie: 1, attacco: { on: false, v: 0 } }, b: { nome: 'Lupo', copie: 2 } },
    colonne: [{ k: 'nome', nome: 'Nome', tipo: 'testo' }, { k: 'copie', nome: 'Copie', tipo: 'numero' }, { k: 'attacco', nome: 'Attacco', tipo: 'numero', stat: true }, { k: 'costo', nome: 'Costo', tipo: 'icone', fonte: 'mazzo' }],
    elementi: [{ id: 'nome', tipo: 'testo', campo: 'nome', x: 40, y: 40, w: 500, h: 60, misura: 30 }, { id: 'base', tipo: 'immagine', bloccato: true }],
  };
  const r = applicaOperazioni(stato, [
    { op: 'cella', carte: 'tutte', colonna: 'Costo', valore: '2 legno + 1 pietra' },
    { op: 'cella', carte: ['a'], colonna: 'attacco', valore: '3' },
    { op: 'nuova_colonna', nome: 'Fazione', tipo: 'elenco', valori: ['Bosco'] },
    { op: 'cella', carte: ['b'], colonna: 'Fazione', valore: 'Lago' },
    { op: 'stile', elemento: 'nome', set: { misura: 36, grassetto: true, colore: '#AA0000' } },
    { op: 'nuovo_elemento', tipo: 'testo', colonna: 'Fazione', set: { x: 40, y: 800, w: 300, h: 40 } },
  ], lib);
  assert.deepEqual(r.carte.a.costo, [{ simbolo: 'legno', n: 2 }, { simbolo: 'pietra', n: 1 }], 'cella Icone da testo, per nome di colonna');
  assert.deepEqual(r.carte.a.attacco, { on: true, v: 3 }, 'statistica accesa');
  assert.equal(r.carte.b.fazione, 'Lago'); assert.deepEqual(r.nuoveColonne[0].valori, ['Bosco', 'Lago'], 'la colonna nuova si usa subito e prende le opzioni');
  assert.equal(r.elementi[0].misura, 36); assert.equal(r.elementi.at(-1).campo, 'fazione'); assert.ok(r.design && r.cambiate.size === 2);
  assert.equal(stato.carte.a.costo, undefined, 'lo stato di partenza non cambia');
  assert.throws(() => applicaOperazioni(stato, [{ op: 'cella', carte: ['a'], colonna: 'nome', valore: 'Ok' }, { op: 'stile', elemento: 'nome', set: { misura: 'enorme', pippo: 1 } }, { op: 'elimina_elemento', elemento: 'base' }, { op: 'cella', carte: ['zz'], colonna: 'nome', valore: 'x' }, { op: 'cella', carte: ['a'], colonna: 'costo', valore: 'tre draghi' }], lib),
    (e) => e instanceof ErroreOperazioni && e.errori.length === 5, 'tutti gli errori insieme: proprietà, valore, cornice, carta, icone');
  const ctx = contestoAI({ ...stato, formato: { w: 630, h: 880 }, scelte: ['a'] }, testoCella);
  assert.deepEqual(ctx.carte, [{ id: 'a', nome: 'Volpe', copie: '1' }], 'contesto minimo: solo le carte scelte e i valori pieni');
  assert.equal(ctx.altreCarte, 1);
  // M61.5: la guida dà la chiave fissa, il nome è nella lingua dell'interfaccia; la cella si scrive per chiave
  const rK = applicaOperazioni(stato, [{ op: 'nuova_colonna', k: 'seme', nome: 'Suit', tipo: 'elenco', valori: ['Hearts'] }, { op: 'cella', carte: ['a'], colonna: 'seme', valore: 'Hearts' }, { op: 'nuova_colonna', k: 'Nome!', nome: 'Strana', tipo: 'testo' }]);
  assert.deepEqual([rK.nuoveColonne[0].k, rK.nuoveColonne[0].nome, rK.carte.a.seme, rK.nuoveColonne[1].k], ['seme', 'Suit', 'Hearts', 'strana'], 'chiave fissa valida usata, quella non valida ignorata');
  // M58.9: il catalogo della libreria entra nel contesto; immagini e spazi di icone dalle operazioni
  const libC = { ...lib, risorse: [{ id: 'sceriffo', nome: 'Sceriffo', file: 'sceriffo.png', sinonimi: ['legge'], stile: 'western' }], simboli: {} };
  assert.deepEqual(catalogoAI(libC, { template: { 'coll-x': { nome: 'X' } } }).immagini, ['sceriffo|Sceriffo|legge|western'], 'riga compatta, niente immagini');
  assert.deepEqual(catalogoAI(libC).icone, ['legno|Legno', 'pietra|Pietra']);
  const r9 = applicaOperazioni(stato, [{ op: 'nuovo_elemento', tipo: 'immagine', risorsa: 'sceriffo' }, { op: 'nuovo_elemento', tipo: 'costo', colonna: 'Costo' }], libC);
  assert.equal(r9.elementi.at(-2).src, '/componenti/risorse/sceriffo.png');
  assert.equal(r9.elementi.at(-1).campo, undefined, 'lo spazio del costo legge il costo senza campo');
  assert.throws(() => applicaOperazioni(stato, [{ op: 'nuovo_elemento', tipo: 'immagine', risorsa: 'drago' }], libC), ErroreOperazioni, 'una risorsa assente');
  assert.throws(() => applicaOperazioni(stato, [{ op: 'nuovo_elemento', tipo: 'costo', colonna: 'Nome' }], libC), ErroreOperazioni, 'lo spazio di icone vuole una colonna di icone');
  { // M57.8b: «aggiungi un tracciato da 0 a 50 lungo il bordo», «tre zone per le carte»
    const rt = applicaOperazioni({ ...stato, formato: 'a4-o' }, [{ op: 'nuovo_elemento', tipo: 'tracciato', set: { caselle: 51, da: 0, forma: 'bordo', x: 0, y: 0, w: 2970, h: 2100 } }, { op: 'nuovo_elemento', tipo: 'zona', set: { nome: 'Mano', disposizione: 'fila', ruolo: 'giocatore' } }], lib);
    const [tr, zo] = rt.elementi.slice(-2);
    assert.deepEqual([tr.tipo, tr.caselle, tr.forma, tr.w], ['tracciato', 51, 'bordo', 2970]); assert.equal(tr.passo, 1, 'i valori base del tracciato');
    assert.deepEqual([zo.tipo, zo.nome, zo.disposizione, zo.per], ['zona', 'Mano', 'fila', 'carte']);
    assert.throws(() => applicaOperazioni(stato, [{ op: 'nuovo_elemento', tipo: 'tracciato', set: { caselle: 500 } }], lib), ErroreOperazioni, 'al massimo 200 caselle');
    assert.throws(() => applicaOperazioni(stato, [{ op: 'nuovo_elemento', tipo: 'zona', set: { disposizione: 'mucchio' } }], lib), ErroreOperazioni, 'disposizione sconosciuta');
    // le risposte vere di haiku sulla Plancia A4 orizzontale: la zona usciva dal fondo, lo spazio copriva «Azione 3»
    const az = { id: 'az3', tipo: 'riquadro', x: 2517, y: 84, w: 327, h: 235 };
    const rv = applicaOperazioni({ ...stato, formato: 'a4-o', elementi: [az] }, [{ op: 'nuovo_elemento', tipo: 'zona', set: { nome: 'Scarti', x: 84, y: 1450, w: 692, h: 966 } }, { op: 'nuovo_elemento', tipo: 'spazio', set: { nome: 'Monete', posti: 3, x: 2411, y: 84, w: 475, h: 235 } }]);
    const [zs, sp] = rv.elementi.slice(-2);
    assert.equal(zs.y + zs.h <= 2100 && zs.x === 84, true, 'la zona resta dentro la plancia');
    assert.ok(sp.x + sp.w <= az.x || sp.y >= az.y + az.h, 'lo spazio va nel posto libero più vicino'); assert.ok(sp.x + sp.w <= 2970);
  }
  // M58.8: una carta nuova da una frase: parte dalla carta vuota, nome obbligatorio, colonne vere, al massimo 20
  {
    const rn = applicaOperazioni({ ...stato, nuova: { copie: 1, attacco: { on: false, v: 0 } } }, [{ op: 'nuova_carta', valori: { Nome: 'Topo', Costo: '2 legno', Attacco: '3' } }], lib);
    assert.deepEqual(rn.nuove, ['__ai-1']);
    const t = rn.carte['__ai-1'];
    assert.equal(t.nome, 'Topo'); assert.equal(t.copie, 1); assert.deepEqual(t.attacco, { on: true, v: 3 });
    assert.equal(testoCella(stato.colonne[3], t.mazzo?.costo ?? t.costo, lib), '2 Legno');
    assert.equal(Object.keys(rn.carte).length, 3, 'le carte vecchie restano');
    assert.throws(() => applicaOperazioni(stato, [{ op: 'nuova_carta', valori: { Costo: '1 legno' } }], lib), ErroreOperazioni, 'senza nome');
    assert.throws(() => applicaOperazioni(stato, [{ op: 'nuova_carta', valori: { Nome: 'X', Fazione: 'Bosco' } }], lib), ErroreOperazioni, 'colonna inventata');
    assert.throws(() => applicaOperazioni(stato, [{ op: 'nuova_carta', valori: 'Topo' }], lib), ErroreOperazioni, 'valori non oggetto');
    assert.throws(() => applicaOperazioni(stato, Array.from({ length: 21 }, (_, i) => ({ op: 'nuova_carta', valori: { Nome: 'C' + i } })), lib), ErroreOperazioni, 'oltre 20');
  }
  // M58.12: immagine a parole: nome esatto (accenti e maiuscole a parte) si applica, il resto chiede conferma; errori di battitura tollerati
  const vociI = [{ id: 'tempio', nome: 'Tempio' }, { id: 'tempio-greco', nome: 'Tempio greco' }, { id: 'citta', nome: 'Città', sinonimi: ['polis'] }, { id: 'volpe', nome: 'Volpe' }];
  assert.equal(trovaImmagini('TEMPIO', vociI).esatta?.id, 'tempio');
  assert.equal(trovaImmagini('citta', vociI).esatta?.id, 'citta', 'accenti a parte');
  assert.equal(trovaImmagini('tmepio', vociI).esatta, null);
  assert.ok(trovaImmagini('tmepio', vociI).candidate.some((v) => v.id === 'tempio'), 'battitura');
  assert.deepEqual(trovaImmagini('polis', vociI).candidate.map((v) => v.id), ['citta'], 'sinonimo');
  assert.deepEqual(trovaImmagini('drago', vociI).candidate, []);
  assert.deepEqual(trovaImmagini('tempio', [{ id: 'te', nome: 'Tè' }]).candidate, [], 'una parola corta dentro una lunga non basta');
  assert.equal(trovaImmagini('castel', [{ id: 'castello', nome: 'Castello' }]).candidate[0]?.id, 'castello');
  assert.ok(trovaImmagini('tempio', vociI).candidate.length <= 3);
  // icone a tema: la variante del tema del gioco se esiste, altrimenti la generica; «<id>--<stile>» per esteso resta forzato
  const { iconaCosto } = await import('./public/carte.js');
  const libT = { costi: { moneta: { file: 'moneta.png' }, 'moneta--western': { file: 'moneta--western.png' } } };
  assert.equal(iconaCosto({ ...libT, tema: 'western' }, 'moneta').file, 'moneta--western.png');
  assert.equal(iconaCosto({ ...libT, tema: 'spazio' }, 'moneta').file, 'moneta.png');
  assert.equal(iconaCosto({ ...libT, tema: '' }, 'moneta').file, 'moneta.png');
  assert.equal(iconaCosto({ ...libT, tema: 'spazio' }, 'moneta--western').file, 'moneta--western.png');
  console.log('ok AI editor: operazioni controllate, tutte o nessuna, contesto minimo, catalogo della libreria, immagini a parole (M58.5, M58.9, M58.12)');
}
{ // M61.1: ogni voce del dizionario ha italiano e inglese, e ogni t('chiave') usata nelle schermate ha la sua voce
  const stub = !globalThis.window;
  if (stub) Object.assign(globalThis, { window: { fetch: globalThis.fetch }, localStorage: { getItem: () => null }, document: { documentElement: {} } });
  const { T, t, loc } = await import('./public/lingua.js');
  rimetti();
  // M61.5: in inglese i campi _en della ricerca prendono il posto di quelli italiani, se pieni
  globalThis.localStorage = { getItem: () => 'en' };
  assert.deepEqual(loc({ nome: 'Mazzo', nome_en: 'Deck', voci: [{ come: 'piatto', come_en: '' }] }), { nome: 'Deck', voci: [{ come: 'piatto' }] }, "loc: _en se c'è, se no l'italiano");
  const senza = Object.entries(T).filter(([, v]) => !Array.isArray(v) || !String(v[0] || '').trim() || !String(v[1] || '').trim()).map(([k]) => k);
  assert.deepEqual(senza, [], 'voci senza inglese in public/lingua.js');
  const pub = path.join(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1')), 'public');
  const usate = new Set(fs.readdirSync(pub).filter((n) => n.endsWith('.js')).flatMap((n) => [...fs.readFileSync(path.join(pub, n), 'utf8').matchAll(/\b(?:t|tr)\('([\w.-]+)'/g)].map((m) => m[1])));
  assert.deepEqual([...usate].filter((k) => !T[k]), [], "t('chiave') senza voce in public/lingua.js");
  globalThis.localStorage = { getItem: () => 'de' };   // una scelta rimasta da una versione di prima non conta più
  { const { lingua, locale, LINGUE } = await import('./public/lingua.js'); assert.deepEqual([lingua(), locale(), t('impostazioni'), LINGUE.length], ['en', 'en-US', 'Settings', 1]); }
  delete globalThis.localStorage;
  const { linguaTesto, notaLingua } = await import('./server.mjs');   // M61.2: la lingua del messaggio, poi quella dell'interfaccia
  assert.equal(linguaTesto('Make the cost red'), 'en');
  assert.equal(linguaTesto('Aggiungi una carta drago'), 'it');
  assert.equal(linguaTesto('ok'), null);
  assert.match(notaLingua({ headers: { 'x-reiner-lingua': 'en' } }, 'ok'), /in English/);
  assert.match(notaLingua({ headers: { 'x-reiner-lingua': 'en' } }, 'Aggiungi una carta'), /in italiano/);
  // tedesco: dall'interfaccia e dal messaggio
  assert.equal(linguaTesto('Mach die Kosten der Karte größer'), 'de');
  assert.equal(linguaTesto('Füge eine Drachenkarte hinzu'), 'de');
  assert.match(notaLingua({ headers: {} }, 'ok'), /in English/);
  assert.match(notaLingua({ headers: {} }, 'Ich möchte eine neue Karte für das Spiel'), /in German/);
  assert.match(notaLingua({ headers: { 'x-reiner-lingua': 'de' } }, 'Make the cost of this card red'), /in English/);
  // francese, spagnolo e italiano si somigliano: frasi vere, anche corte
  for (const [l, frasi] of Object.entries({
    fr: ['Ajoute une carte dragon', 'Ajoute un dragon', 'Change le coût', 'Où est la règle ?', 'Il y a trop de cartes', 'Je veux changer le dos', 'Peux-tu ajouter un joueur ?', 'C’est trop long', 'J’aimerais plus de cartes'],
    es: ['Añade una carta de dragón', 'Haz el coste más rojo', '¿Dónde está el mazo?', 'Quiero cambiar el dorso', 'Pon dos cartas más', 'El juego es muy largo', 'Cambia las reglas'],
    it: ['Aggiungi una carta drago', 'Fai il costo rosso', 'Dove metto la plancia?', 'Modifica il mazzo', 'Vorrei più carte', 'Cambia il dorso delle carte', 'Il gioco è troppo lungo', 'Metti due carte in più'],
    en: ['Make the cost red', 'Add a dragon card please'],
    de: ['Ich will die Regeln ändern', 'Wo ist das Deck?'],
  })) for (const x of frasi) assert.equal(linguaTesto(x) ?? l, l, x);   // nel dubbio (null) vale l'interfaccia, mai un'altra lingua
  for (const x of ['Ajoute une carte dragon', 'Añade una carta de dragón', 'Aggiungi una carta drago']) assert(linguaTesto(x), `lingua chiara: ${x}`);
  for (const x of ['ok', 'Dragon', 'una carta', 'la carte']) assert.equal(linguaTesto(x), null, `nel dubbio l'interfaccia: ${x}`);
  assert.match(notaLingua({ headers: { 'x-reiner-lingua': 'it' } }, 'Añade una carta de dragón'), /in neutral Spanish/);
  if (stub) for (const k of ['window', 'localStorage', 'document']) delete globalThis[k];
  console.log(`ok lingue: ${Object.keys(T).length} voci it/en/de, ${usate.size} chiavi usate, nessuna mancante (M61.1)`);
}
{ // M61.5: la Digital in inglese: ogni tr("…") di tavolo e principale ha la sua voce in lingua.gd, con gli stessi %s / %d
  const dig = path.join(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1')), '..', 'digital', 'interfaccia');
  const gd = fs.readFileSync(path.join(dig, 'lingua.gd'), 'utf8');
  const dizionario = (nome) => { const da = gd.indexOf(`const ${nome} := {`); return Object.fromEntries([...gd.slice(da, gd.indexOf('\n}', da)).matchAll(/^\t"((?:[^"\\]|\\.)*)": "((?:[^"\\]|\\.)*)",/gm)].map((m) => [m[1], m[2]])); };
  const voci = dizionario('EN');
  const usate = ['principale.gd', 'tavolo.gd'].flatMap((f) => [...fs.readFileSync(path.join(dig, f), 'utf8').matchAll(/\b(?:tr|Lingua\.t)\("((?:[^"\\]|\\.)*)"[,)]/g)].map((m) => m[1]));
  assert.deepEqual([...new Set(usate)].filter((k) => !(k in voci)), [], 'tr("…") senza voce in digital/interfaccia/lingua.gd');
  const segni = (s) => (s.match(/%[sd]/g) || []).join();
  assert.deepEqual(Object.keys(voci).filter((k) => segni(k) !== segni(voci[k])), [], 'segnaposti diversi tra italiano e inglese in lingua.gd');
  console.log(`ok Digital in inglese, tedesco, francese e spagnolo: ${Object.keys(voci).length} voci, ${new Set(usate).size} tr() con la voce (M61.5)`);
}
{ // tutti i regole.gd dei giochi si compilano col nucleo di oggi (M64.1: un nome in comune col nucleo li rompeva in silenzio)
  const { spawnSync } = await import('node:child_process');
  const dir = path.join(process.env.LOCALAPPDATA || '', 'Programs', 'Godot');
  const exe = process.env.GODOT_BIN || (fs.existsSync(dir) ? fs.readdirSync(dir).filter((n) => /^Godot_v4.*win64_console.exe$/i.test(n)).sort().pop() : null);
  if (!exe) console.log('salto compilazione regole.gd: Godot non trovato');
  else {
    const file = [...fs.readdirSync('giochi').map((g) => path.resolve('giochi', g, 'digital', 'regole.gd')), ...fs.readdirSync('digital/giochi').map((g) => path.resolve('digital/giochi', g, 'regole.gd'))].filter((p) => fs.existsSync(p)).map((p) => p.split(path.sep).join('/'));
    const r = spawnSync(process.env.GODOT_BIN || path.join(dir, exe), ['--headless', '--path', 'digital', '-s', 'res://test/compila.gd'], { env: { ...process.env, REGOLE: file.join(';') }, encoding: 'utf8', timeout: 300000 });
    const rotti = JSON.parse((r.stdout.match(/COMPILA (.*)/) || [, 'null'])[1]);
    assert.deepEqual(rotti, [], 'regole.gd che non compilano');
    console.log(`ok ${file.length} regole.gd compilano col nucleo (M64.1)`);
    // M61.7: la Digital legge inglese() delle regole (voce esatta, modello con %s/%d, italiano se manca)
    const lg = spawnSync(process.env.GODOT_BIN || path.join(dir, exe), ['--headless', '--path', 'digital', '-s', 'res://test/lingua_gioco.gd'], { encoding: 'utf8', timeout: 120000 });
    assert.match(lg.stdout || '', /LINGUA GIOCO OK/, 'testi del gioco in inglese nella Digital: ' + (lg.stderr || '').split('\n').filter((l) => /LINGUA/.test(l)).join(' · '));
    console.log('ok testi del gioco in inglese nella Digital (M61.7)');
    { // gli elenchi dello studio: ogni voce mostrata ha il suo inglese, e i modelli si chiamano come al tavolo
      const J = (f) => JSON.parse(fs.readFileSync(f, 'utf8')), c = J('digital/componenti/catalogo.json'), senza = [];
      const serve = (dove, x, campi) => campi.filter((k) => x[k] && !x[`${k}_en`]).forEach((k) => senza.push(`${dove}/${x.id ?? x.nome}: ${k}`));
      const mod = J('digital/modelli.json'); mod.forEach((m) => serve('modelli', m, ['nome', 'genere', 'descrizione']));
      c.pezzi.forEach((g) => { serve('pezzi', g, ['categoria']); g.voci.forEach((v) => serve('pezzi', v, ['nome', 'uso'])); });
      for (const k of ['carte', 'tavoli', 'plance']) c[k].forEach((v) => serve(k, v, ['nome', 'come']));
      J('digital/temi/temi.json').temi.forEach((v) => serve('temi', v, ['nome', 'ambientazione', 'atmosfera']));
      J('digital/componenti/mazzi/mazzi.json').mazzi.forEach((v) => { serve('mazzi', v, ['nome']); if (v.speciali) serve('mazzi', v.speciali, ['nome']); v.semi.forEach(([s]) => v.nomi_semi_en?.[s] || senza.push(`mazzi/${v.id}: ${s}`)); });
      J('digital/componenti/tabelloni/tabelloni.json').tabelloni.forEach((v) => serve('tabelloni', v, ['nome', 'giocatori']));
      for (const [f, k] of [['costi', 'costi'], ['risorse', 'risorse'], ['simboli', 'voci']]) J(`digital/componenti/${f}/${f}.json`)[k].forEach((v) => serve(f, v, ['nome']));
      J('conoscenza/categorie.json').forEach((v) => serve('categorie', v, ['nome', 'gruppo', 'descrizione']));
      Object.entries(J('digital/componenti/carte/cornici/cornici.json').cornici).forEach(([id, v]) => serve('cornici', { id, ...v }, ['nome']));
      assert.deepEqual(senza, [], 'voci degli elenchi senza inglese');
      for (const m of mod) assert.ok(fs.readFileSync(`digital/giochi/${m.id}/regole.gd`, 'utf8').includes(`"nome_en": "${m.nome_en}"`), `${m.id}: nome inglese diverso da quello al tavolo`);
      { // i template delle carte: ogni testo d'esempio ha l'inglese, e dal tipo in inglese si ritrova il file dell'icona
        const { traduciEsempi, slugTipi } = await import('./public/carte.js'), { COLLEZIONE, ARCHETIPI, modelliPacchetto } = await import('./public/archetipi.js');
        const EN = J('digital/componenti/modelli-en.json'), SEGNO = '\u0001', segnati = Object.fromEntries(Object.entries(EN).map(([k, v]) => [k, v + SEGNO])), italiani = new Set(), icone = {};
        const guarda = (x, k = '') => { if (typeof x === 'string') { if (['nome', 'tipo', 'testo', 'ambientazione', 'tratti', 'badge', 'set', 'design'].includes(k) && /[a-zà-ù]{2}/i.test(x) && !x.includes(SEGNO)) italiani.add(x); } else if (x && typeof x === 'object') for (const [q, v] of Object.entries(x)) if (q !== 'valori' && q !== 'elementi') guarda(v, q || k); };
        const pacchetti = fs.readdirSync('digital/componenti/pacchetti').filter((f) => f.endsWith('.json')).map((f) => J(`digital/componenti/pacchetti/${f}`));
        guarda(traduciEsempi([...COLLEZIONE, ...traduciEsempi(pacchetti, segnati).flatMap(modelliPacchetto), ...Object.values(ARCHETIPI)], segnati));
        for (const d of fs.readdirSync('digital/componenti/modelli')) {
          const f = `digital/componenti/modelli/${d}/slot.json`; if (!fs.existsSync(f)) continue;
          const slot = J(f); for (const s of Object.values(traduciEsempi(slot, segnati))) if (s && typeof s.testo === 'string') guarda(s.testo, 'testo');
          for (const [en, it] of Object.entries(slugTipi(slot.icona_tipo?.valori, EN))) { assert.ok(!icone[en] || icone[en] === it, `icona ${en}: due file diversi`); icone[en] = it; }
        }
        assert.deepEqual([...italiani], [], 'testi dei template senza inglese (digital/componenti/modelli-en.json)');
      }
      console.log('ok elenchi dello studio in inglese');
    }
    { // i giochi d'esempio giocati a caso in inglese: nessuna parola delle voci italiane di inglese() resta sul tavolo (né in mosse, cronaca, tutorial)
      const { vociInglese } = await import('./testi-regole.mjs');
      const giochi = fs.readdirSync('digital/giochi').filter((g) => fs.existsSync(`digital/giochi/${g}/regole.gd`) && !fs.existsSync(`giochi/${g}`));   // non le copie dei giochi di chi usa lo studio
      const parole = (s) => s.toLowerCase().match(/[a-zà-ù]{3,}/g) || [], it = new Set(), en = new Set();
      for (const g of giochi) {
        const src = fs.readFileSync(`digital/giochi/${g}/regole.gd`, 'utf8');
        for (const [i, e] of vociInglese(src)) { parole(i).forEach((x) => it.add(x)); parole(e).forEach((x) => en.add(x)); }
        for (const m of src.matchAll(/"\w+_en": ("(?:[^"\\]|\\.)*")/g)) parole(JSON.parse(m[1])).forEach((x) => en.add(x));
      }
      const gi = spawnSync(process.env.GODOT_BIN || path.join(dir, exe), ['--headless', '--path', 'digital', '-s', 'res://test/giochi_inglese.gd', '--', ...giochi], { encoding: 'utf8', timeout: 180000, maxBuffer: 1 << 26 });
      assert.match(gi.stdout || '', /GIOCHI IN INGLESE FINE/, 'i giochi d\'esempio si giocano in inglese: ' + (gi.stderr || '').slice(-800));
      const righe = gi.stdout.split('\n').filter((l) => l.startsWith('TESTO\t')).map((l) => l.split('\t')), resti = righe.filter((l) => parole(JSON.parse(l[2])).some((x) => it.has(x) && !en.has(x)));
      assert.ok(righe.length > giochi.length * 20, 'testi raccolti');
      assert.deepEqual(resti.map((l) => l.slice(1).join(': ')), [], 'testi rimasti in italiano nei giochi d\'esempio');
      console.log(`ok ${giochi.length} giochi d'esempio in inglese (${righe.length} testi)`);
    }
    { // M81.4: un gioco di carte a dati si gioca col mouse, anche quando la stessa carta ha due mosse
      const zz = 'digital/giochi/zz-carte-dati'; fs.mkdirSync(zz, { recursive: true });
      fs.copyFileSync('motore-web/prove/giochi/maree/aspetto.json', zz + '/aspetto.json'); fs.writeFileSync(zz + '/regole.gd', 'extends "res://nucleo/carte_dati.gd"\n');
      const cd = spawnSync(process.env.GODOT_BIN || path.join(dir, exe), ['--headless', '--audio-driver', 'Dummy', '--path', 'digital', '-s', 'res://test/carte_dati.gd', '--', 'res://giochi/zz-carte-dati'], { encoding: 'utf8', timeout: 60000 });
      fs.rmSync(zz, { recursive: true, force: true });
      assert.ok(/^ok carte a dati/m.test(cd.stdout || ''), 'carte a dati: ' + ((cd.stderr || '') + (cd.stdout || '')).slice(-1500));
    }
    // M68.6: nel link il gioco arriva in user://giochi/<slug>/ e ia.json accanto a regole.gd dà i pesi del Difficile
    const ip = spawnSync(process.env.GODOT_BIN || path.join(dir, exe), ['--headless', '--path', 'digital', '-s', 'res://test/ia_pacchetto.gd'], { encoding: 'utf8', timeout: 120000 });
    assert.match(ip.stdout || '', /IA PACCHETTO OK/, 'pesi allenati dal pacchetto del link: ' + (ip.stderr || '').split('\n').filter((l) => /SCRIPT ERROR|Assertion/.test(l)).join(' · '));
    console.log('ok pesi allenati (ia.json) letti dal pacchetto del link (M68.6)');
    // M66.1: una partita finita va in archivio e, rigiocata dal file (mosse + stato del caso), dà gli stessi punti
    const ar = spawnSync(process.env.GODOT_BIN || path.join(dir, exe), ['--headless', '--path', 'digital', '-s', 'res://test/archivio.gd', '--', '--gioco', fs.existsSync('digital/giochi/sea-salt-paper') ? 'sea-salt-paper' : 'sorte'], { encoding: 'utf8', timeout: 120000 });
    assert.match(ar.stdout || '', /ARCHIVIO OK/, 'archivio e rigiocata delle partite: ' + (ar.stderr || '').split('\n').filter((l) => /SCRIPT ERROR|Assertion/.test(l)).join(' · '));
    console.log('ok archivio e rigiocata delle partite (M66.1)');
    // M66.3: il normale guarda i punti, il difficile valuta() + potenziale() (gioco finto, deterministico)
    const lv = spawnSync(process.env.GODOT_BIN || path.join(dir, exe), ['--headless', '--path', 'digital', '-s', 'res://test/livelli.gd'], { encoding: 'utf8', timeout: 120000 });
    assert.match(lv.stdout || '', /LIVELLI OK/, 'livelli Normale e Difficile: ' + (lv.stderr || '').split('\n').filter((l) => /SCRIPT ERROR|Assertion/.test(l)).join(' · '));
    console.log('ok livelli Normale e Difficile distinti (M66.3)');
    // M66.4: la taratura dei pesi del difficile (limiti, ia.json accanto alle regole, mai peggio sui suoi semi)
    const al = spawnSync(process.env.GODOT_BIN || path.join(dir, exe), ['--headless', '--path', 'digital', '-s', 'res://test/allena.gd'], { encoding: 'utf8', timeout: 180000 });
    assert.match(al.stdout || '', /ALLENA OK/, 'taratura dell\'AI: ' + (al.stderr || '').split('\n').filter((l) => /SCRIPT ERROR|Assertion/.test(l)).join(' · '));
    console.log('ok allenamento campione contro sfidante (M66.4, M69)');
    // M68.3: il rapporto di una partita (errori dell'AI, mossa migliore, strategia di chi ha vinto) su un gioco finto
    const rp = spawnSync(process.env.GODOT_BIN || path.join(dir, exe), ['--headless', '--path', 'digital', '-s', 'res://test/rapporto.gd'], { encoding: 'utf8', timeout: 120000 });
    assert.match(rp.stdout || '', /RAPPORTO OK/, 'rapporto della partita: ' + (rp.stderr || '').split('\n').filter((l) => /SCRIPT ERROR|Assertion/.test(l)).join(' · '));
    console.log('ok rapporto delle partite (M68.3)');
  }
}
{ // M62.25: dal gioco nato in chat l'AI editor parte sapendo nome, mondo, genere, decisioni e icone
  const { dallaChat } = await import('./public/carte.js');
  const memoria = '# Memoria\n\n## Decisioni\n| Data | Versione | Decisione | Perché |\n|---|---|---|---|\n| 2026-12-01 | 0.18 | Villaggio costa 3 Legno | Scelta |\n| 2026-12-01 | 0.2 | Le carte si chiamano Arcani | Nome |\n\n## Altro\n| 2026-12-01 | x | Pietra fuori sezione | no |\n';
  const lib = { costi: { legno: { nome: 'Legno' }, oro: { nome: 'Oro' } }, risorse: [{ nome: 'Pietra' }] };
  const c = dallaChat({ nome: 'Gioco di prova', pitch: 'Una valle, 1800', meccaniche: ['Piazzamento lavoratori', 'Tableau building'] }, memoria, lib);
  assert.deepEqual([c.nome, c.pitch, c.genere, c.decisioni, c.icone], ['Gioco di prova', 'Una valle, 1800', 'risorse', ['Villaggio costa 3 Legno', 'Le carte si chiamano Arcani'], ['Legno']], 'genere dalla prima meccanica riconosciuta, decisioni solo dalla sua sezione, icone nominate');
  assert.equal(dallaChat({ nome: 'Vuoto' }, '', lib), null, 'gioco senza chat: niente');
  console.log('ok dalla chat del co-designer all\'AI editor (M62.25)');
}
{ // M65.4: le copie del marchio servite dalla dashboard e il simbolo nella Digital sono uguali a marchio/
  for (const f of fs.readdirSync('dashboard/public/marchio')) assert.ok(fs.readFileSync('dashboard/public/marchio/' + f).equals(fs.readFileSync('marchio/' + f)), 'copia del marchio diversa: ' + f);
  const gd = fs.readFileSync('digital/interfaccia/principale.gd', 'utf8');
  for (const t of ['chiaro', 'scuro']) assert.ok(gd.includes(fs.readFileSync(`marchio/simbolo-${t}.svg`, 'utf8').trim()), 'simbolo-' + t + ' diverso nella Digital');
  console.log('ok marchio Mintboard nelle pagine web e nella Digital (M65.4)');
}
{ // M78.4 (E15): l'inglese aggiunto dal server a regole.gd
  const { daTradurre, conInglese, vociInglese } = await import('./testi-regole.mjs');
  const src = 'const C := {"Rosso": 1}\nfunc info() -> Dictionary:\n\treturn {"nome": "Prova", "descrizione": "Gioco breve"}\nfunc f(x):\n\tscrivi("Vai a %s" % x)\n\tscrivi("Pesca %d carte" % x)\n';
  const d = daTradurre(src, '', ['Mercato', '', null]);
  assert.deepEqual(d, { campi: { nome: 'Prova', descrizione: 'Gioco breve' }, testi: ['Prova', 'Vai a %s', 'Pesca %d carte', 'Rosso', 'Mercato'] });
  const T = new Map([['Prova', 'Test'], ['Gioco breve', 'Short "game"\nnow'], ['Vai a %s', 'Go to %s'], ['Pesca %d carte', 'Draw cards'], ['Rosso', 'Red'], ['Mercato', 'Market']]);
  const uno = conInglese(src, d, T);
  assert.ok(uno.includes('"descrizione_en": "Short \\"game\\"\\nnow", "descrizione": "Gioco breve"') && /func inglese\(\) -> Dictionary:\n\treturn \{\n\t\t"Prova": "Test",/.test(uno));
  assert.ok(!vociInglese(uno).has('Pesca %d carte') && vociInglese(uno).size === 4, 'segnaposto diversi: resta l’italiano');
  assert.deepEqual(daTradurre(uno, src, ['Mercato']), { campi: {}, testi: ['Pesca %d carte'] }, 'quello già tradotto non si rifà');
  // un testo cambiato si ritraduce, quelli di prima restano; le voci nuove entrano nella funzione che c'è già
  const due = uno.replace('"descrizione": "Gioco breve"', '"descrizione": "Gioco lungo"').replace('"Vai a %s" %', '"Corri a %s" %'), d2 = daTradurre(due, uno);
  assert.deepEqual(d2, { campi: { descrizione: 'Gioco lungo' }, testi: ['Corri a %s', 'Pesca %d carte'] });
  const tre = conInglese(due, d2, new Map([['Gioco lungo', 'Long game'], ['Corri a %s', 'Run to %s']]));
  assert.ok(tre.includes('"descrizione_en": "Long game"') && !tre.includes('Short') && tre.match(/func inglese/g).length === 1 && vociInglese(tre).get('Corri a %s') === 'Run to %s' && vociInglese(tre).get('Rosso') === 'Red');
  assert.match(conInglese(src.replace(/\t/g, '    '), d, T), /\n    return \{\n        "Prova": "Test",/, 'file con gli spazi: niente tabulazioni');
  console.log('ok inglese di regole.gd aggiunto dal server (M78.4, E15)');
}
{ // M61.7: i testi di regole.gd senza inglese in func inglese(); avviso, non errore (i giochi esistenti si traducono con l'ok del proprietario)
  const { senzaInglese } = await import('./testi-regole.mjs');
  const src = 'func info() -> Dictionary:\n\treturn {"nome": "Prova", "descrizione": "Solo italiano", "fase": "pesca"}\nfunc f(x):\n\tscrivi("Vai a %s" % x)\n\tscrivi("Pesca una carta")\n\tscrivi("Mazzo")\n\tscrivi("res://a.png")\nfunc inglese() -> Dictionary:\n\treturn {"Vai a %s": "Go to %s", "Pesca una carta": "Draw a card"}\n';
  assert.deepEqual(senzaInglese(src), ['Prova', 'Mazzo'], 'modello %s e chiave esatta coprono; descrizione, id e percorsi esclusi');
  assert.deepEqual(senzaInglese(src.replace('"Vai a %s": "Go to %s"', '"Vai a %s": "Go to %s", "Prova": "Test", "Mazzo": "Deck"')), [], 'tutto coperto');
  const file = [...fs.readdirSync('giochi').map((g) => path.join('giochi', g, 'digital', 'regole.gd')), ...fs.readdirSync('digital/giochi').map((g) => path.join('digital/giochi', g, 'regole.gd'))].filter((p) => fs.existsSync(p));
  const conta = file.map((p) => senzaInglese(fs.readFileSync(p, 'utf8')).length), senza = conta.filter((n) => n > 0).length;
  console.log(`${senza ? 'avviso' : 'ok'} M61.7: ${senza}/${file.length} regole.gd con testi senza inglese (${conta.reduce((a, b) => a + b, 0)} testi; scheletro: node dashboard/testi-regole.mjs <regole.gd>)`);
}
{ // M71.2: simulazione del daltonismo e controllo colori (daltonismo.js, in locale)
  const D = await import('./public/daltonismo.js');
  const c = D.coppieConfuse([{ nome: 'Attacco', colori: ['#D32F2F'] }, { nome: 'Difesa', colori: ['#388E3C'] }]);
  assert.equal(c.length, 1, 'rosso e verde: una coppia segnalata');
  assert.equal(c[0].gravita, 'confusi');
  assert.ok(c[0].viste.includes('deuteranopia') && c[0].viste.includes('protanopia'), 'rosso/verde: deuteranopia e protanopia');
  assert.deepEqual(D.coppieConfuse([{ nome: 'a', colori: ['#0072B2'] }, { nome: 'b', colori: ['#E69F00'] }]), [], 'blu e arancione restano distinguibili');
  const s5 = D.coloriSicuri(['#D32F2F', '#388E3C', '#1E88E5', '#FBC02D', '#8E24AA']);
  assert.equal(D.coppieConfuse(s5.map((x, i) => ({ nome: i, colori: [x] }))).length, 0, 'dopo i colori sicuri il controllo è verde');
  assert.equal(D.simula('#FFFFFF', 'deuteranopia'), '#FFFFFF', 'il bianco resta bianco');
  assert.ok(Math.abs(D.contrasto('#000000', '#FFFFFF') - 21) < 0.01, 'contrasto nero/bianco 21:1');
  const t = D.aggiustaTesto('#999999', '#F4EFE6', 4.5);
  assert.ok(D.contrasto(t, '#F4EFE6') >= 4.5, 'il testo aggiustato arriva alla soglia');
  assert.equal(D.nomeColore('#D32F2F'), 'rosso');
  console.log('ok vista daltonici e controllo colori (M71.2)');
}
{ // M72.3: soglie del tavolo vero dal config unico, corrette per peso; «Non è un problema» torna solo se peggiora del 25%
  const tv = await import('./public/tavolo-vero.js');
  const cfg = JSON.parse(await (await import('node:fs/promises')).readFile(path.resolve('digital', 'tavolo-vero.json'), 'utf8'));
  for (const [k, d] of Object.entries(cfg.misure)) assert.ok(d.nome?.length === 2 && d.frase?.length === 2 && d.rimedi?.length && d.ok < d.problema, `tavolo-vero.json: misura ${k} incompleta`);
  const r = tv.valuta({ lanci_totali: 130, attesa_stimata: 1, voci_conteggio: null }, cfg, 2.6);
  const di = (k) => r.find((x) => x.chiave === k);
  assert.equal(di('lanci_totali').stato, 'problema'); assert.equal(di('attesa_stimata').stato, 'ok'); assert.equal(di('voci_conteggio').stato, 'non_misurabile');
  assert.equal(tv.valuta({ lanci_totali: 130 }, cfg, 3.5).find((x) => x.chiave === 'lanci_totali').stato, 'attenzione');   // esperti: soglie × 1,5
  assert.equal(tv.soglie(cfg.misure.attesa_stimata, cfg, 4.5).ok, cfg.misure.attesa_stimata.ok * 1.25);   // l'attesa scala al massimo × 1,25
  assert.equal(tv.avvisi(r, { lanci_totali: 120 }).length, 0); assert.equal(tv.avvisi(r, { lanci_totali: 100 }).length, 1);
  assert.equal(tv.formato(160 / 60, 'min'), '2 min 40 s'); assert.equal(tv.formato(0.44, '%'), '44%');
  console.log('ok soglie del tavolo vero (M72.3)');
}
{ // M73.2: stampa 3D. I parametri passano solo dentro i limiti della ricetta, i modelli solo dalla loro cartella; il controllo sulla mesh
  const S3 = await import('./stampa3d.mjs');
  const ric = await S3.ricette();
  for (const id of ['meeple', 'segnalino', 'dado', 'insert', 'miniatura']) assert.ok(ric.some((r) => r.id === id), `ricetta ${id}`);
  const ins = ric.find((r) => r.id === 'insert');
  assert.ok(S3.argomenti(ins, { parete: 99 }).includes('parete=5'), 'parametro oltre il massimo: si ferma al massimo');
  assert.throws(() => S3.argomenti(ins, { parete: 'x; system()' }), /non valido/);
  assert.throws(() => S3.argomenti(ric.find((r) => r.id === 'miniatura'), { modello: '../../server.mjs' }), /Carica prima/);
  assert.ok(S3.argomenti(ric.find((r) => r.id === 'segnalino'), { simbolo: 'a"b\\c' }).includes('simbolo="abc"'), 'virgolette e barre fuori dal simbolo');
  // un cubo di 10 mm chiuso, appoggiato: tutto ok tranne «misura» (10 non è sotto 10); senza una faccia: forma aperta
  const v = [[0,0,0],[10,0,0],[10,10,0],[0,10,0],[0,0,10],[10,0,10],[10,10,10],[0,10,10]];
  const f = [[0,2,1],[0,3,2],[4,5,6],[4,6,7],[0,1,5],[0,5,4],[1,2,6],[1,6,5],[2,3,7],[2,7,6],[3,0,4],[3,4,7]];
  const cubo = f.map((t) => t.map((i) => v[i]));
  const cfg = await S3.config();
  const c = S3.controlla(cubo, ins, {}, cfg);
  assert.deepEqual(c.dimensioni, [10, 10, 10]);
  assert.deepEqual(c.voci.map((x) => x.stato), ['ok', 'ok', 'ok', 'ok', 'ok']);
  assert.equal(S3.controlla(cubo.slice(1), ins, {}, cfg).voci[0].stato, 'errore');
  assert.equal(c.volume_cm3, 1, 'volume del cubo di 10 mm');
  // M73.3/M73.4: il meeple della ricerca (1,5 cm³) costa centesimi in casa; da 500 copie vince il legno
  const P = await S3.prezzi(), { stima } = await import('./public/stampa3d.js');
  const uno = stima(1.5, P, 'fdm', 1), mille = stima(1.5, P, 'fdm', 1000);
  assert.ok(uno.casa > 0.01 && uno.casa < 0.1, `un meeple in casa: ${uno.casa}`);
  assert.equal(uno.servizio[0], P.voci.servizio_minimo.valore); assert.equal(uno.legno_forma, null); assert.equal(uno.meglio_legno, false);
  assert.ok(mille.meglio_legno && mille.legno_forma < mille.servizio[0]);
  // il GLB (Meshy, TRELLIS) diventa triangoli in piedi: glTF ha Y in alto, la stampa Z
  const anatra = S3.triangoliGLB(await (await import('node:fs/promises')).readFile(path.resolve('digital', 'componenti', 'modelli3d', 'animale_anatra.glb')));
  const ca = S3.controlla(anatra, ins, {}, cfg);
  assert.equal(ca.voci[0].stato, 'ok', 'anatra GLB chiusa'); assert.ok(ca.dimensioni[2] > ca.dimensioni[1], 'anatra GLB in piedi');
  assert.throws(() => S3.triangoliGLB(Buffer.from('solid x')), /GLB/);
  for (const [k, x] of Object.entries(P.voci)) assert.ok(['verificato', 'stima'].includes(x.stato) && Number.isFinite(x.valore), `prezzi.json: ${k}`);
  console.log('ok stampa 3D: ricette, limiti e controllo e costi (M73.2-M73.4)');
}
{ // M78.2: il filo in breve per le sessioni nuove
  const { filoBreve } = await import('./server.mjs');
  const st = [{ ruolo: 'designer', testo: 'uno' }, { ruolo: 'co-designer', testo: 'ok uno' }, { ruolo: 'designer', testo: 'Aggiorna', interna: true }, { ruolo: 'co-designer', testo: 'fatto', file: ['digital/regole.gd'] }];
  assert.equal(filoBreve(st, true), '- Aggiorna → file: digital/regole.gd');
  assert.equal(filoBreve(st, false), '- designer: uno\n  co-designer: ok uno');
  assert.equal(filoBreve(st.slice(0, 2), true) + filoBreve([], false), '');
}
{ // un JSON letto mentre si salva è intero: quello di prima o quello nuovo
  const { scrivi } = await import('./server.mjs');
  const tmp = fs.mkdtempSync(path.join((await import('node:os')).tmpdir(), 'mb-scrivi-')), p = path.join(tmp, 'carte.json'), grosso = (n) => JSON.stringify({ n, x: 'a'.repeat(400000) });
  await scrivi(p, grosso(0));
  let fine = false, letture = 0;
  const leggi = (async () => { while (!fine) { JSON.parse(await fs.promises.readFile(p, 'utf8')); letture++; } })();
  for (let i = 1; i <= 40; i++) await Promise.all([scrivi(p, grosso(i)), scrivi(p, grosso(-i))]);
  fine = true; await leggi;
  assert.ok(letture > 5 && fs.readdirSync(tmp).length === 1, 'nessuna lettura a metà, nessun file di passaggio rimasto');
  try {   // un collegamento resta tale: cambia la destinazione, anche se non esisteva
    const cartella = path.join(tmp, 'utente'), via = path.join(tmp, 'impostazioni.json');
    fs.mkdirSync(cartella);
    fs.symlinkSync(path.join('utente', 'impostazioni.json'), via);
    for (const v of ['1', '2']) {
      await scrivi(via, v);
      assert.ok(fs.lstatSync(via).isSymbolicLink() && fs.readFileSync(path.join(cartella, 'impostazioni.json'), 'utf8') === v, 'il collegamento resta');
    }
    assert.deepEqual(fs.readdirSync(cartella), ['impostazioni.json']);
  } catch (e) { if (e.code !== 'EPERM') throw e; console.log('salto scrivi su un collegamento: Windows non permette di crearlo (EPERM)'); }
  fs.rmSync(tmp, { recursive: true, force: true });
}
{ // M81.3: riassunto, modello di partenza e domande sulle strategie entrano nel totale del turno dopo, una volta sola
  const { usoSospeso, conSospesi } = await import('./server.mjs'), os = await import('node:os');
  const d = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'mb-uso-')), 'chat-digital'), u = (crediti, saldo) => ({ input: 10, output: 5, cache_lettura: 0, cache_scrittura: 0, costo_usd: 0.01, costo_turno_usd: 0.01, crediti, saldo });
  await Promise.all([usoSospeso(d, 'riassunto', u(3, 97)), usoSospeso(d, 'modello', u(2, 95))]);
  const r = await conSospesi(d, { ...u(20, 75), costo_sessione_usd: 1 });
  assert.ok(r.crediti === 25 && r.saldo === 75 && r.output === 15 && r.costo_sessione_usd === 1, 'somma, saldo del turno, sessione intatta');
  assert.deepEqual(r.altri.map((x) => [x.nome, x.crediti]), [['riassunto', 3], ['modello', 2]]);
  assert.equal((await conSospesi(d, u(20, 55))).crediti, 20, 'contati una volta sola');
  fs.rmSync(path.dirname(d), { recursive: true, force: true });
  for (const l of fs.readFileSync('dashboard/server.mjs', 'utf8').matchAll(/[^\n]*(?:', 'insegna', |, 'modello', |, 'riassunto', )\d[^\n]*/g)) assert.ok(/usoSospeso\(/.test(l[0]), 'una chiamata AI fuori dal totale');
  console.log('ok il totale del turno comprende le chiamate del server (M81.3)');
}
{ // pacchetto del link: carte e pezzi a 1024, mappe a 2048, le vesti (margini in pixel) come prima
  const { misuraWeb } = await import('./server.mjs'), m = (r) => { const x = misuraWeb(r); return [x.larga, x.oltre / 1024]; };
  for (const r of ['immagini/carte/a.jpg', 'res/componenti/mazzi/d.jpg', 'res/temi/x/ritagli/t.png', 'res/componenti/pezzi/p.png']) assert.deepEqual(m(r), [1024, 40], r);
  for (const r of ['immagini/mappa.png', 'immagini/carte/pagine/p-1.png', 'res/componenti/tabelloni/t.png', 'asset/finali/x.png']) assert.deepEqual(m(r), [2048, 40], r);
  assert.deepEqual(m('res/componenti/interfacce/legno/pannello.png'), [2048, 200]);
  console.log('ok pacchetto del link: immagini a misura di schermo');
}
{ // memoria: file grandi sul disco, zip che si gonfiano, stanze con un tetto di byte
  const { leggiZip } = await import('./estrai.mjs'), zlib = await import('node:zlib');
  const dati = zlib.deflateRawSync(Buffer.alloc(3e6)), loc = Buffer.alloc(31), cen = Buffer.alloc(47), fine = Buffer.alloc(22);
  loc.writeUInt16LE(1, 26); loc[30] = 97; cen.writeUInt32LE(0x02014b50, 0); cen.writeUInt16LE(8, 10); cen.writeUInt32LE(dati.length, 20); cen.writeUInt16LE(1, 28); cen[46] = 97;
  fine.writeUInt32LE(0x06054b50, 0); fine.writeUInt16LE(2, 10); fine.writeUInt32LE(31 + dati.length, 16);
  const zip = Buffer.concat([loc, dati, cen, cen, fine]);   // due voci sugli stessi dati: conta il totale
  assert.equal(leggiZip(zip).a.length, 3e6); assert.throws(() => leggiZip(zip, 5e6), /troppo grande/); assert.throws(() => leggiZip(zip, 1e6), /troppo grande/);
  console.log('ok memoria: zip e stanze hanno un tetto');
}
{ // M75: MCP + CLI. L'MCP (stdio) ha 2 strumenti; search trova l'operazione; call la esegue sulla dashboard; AI e cancellazioni chiedono conferma
  const http = await import('node:http');
  const { spawn } = await import('node:child_process');
  const visti = [];
  const finta = http.createServer((req, res) => { visti.push(`${req.method} ${req.url}`); res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(req.url.startsWith('/api/giochi') ? [{ slug: 'zz-mcp', nome: 'ZZ' }] : { ok: true })); });
  await new Promise((ok) => finta.listen(0, '127.0.0.1', ok));
  const mcp = spawn(process.execPath, ['cli/mintboard.mjs', 'mcp'], { cwd: path.resolve('.'), env: { ...process.env, MINTBOARD_URL: `http://127.0.0.1:${finta.address().port}` } });
  let buf = ''; const attese = new Map();
  mcp.stdout.on('data', (d) => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const m = JSON.parse(buf.slice(0, i)); buf = buf.slice(i + 1); attese.get(m.id)?.(m); } });
  let n = 0;
  const rpc = (method, params) => new Promise((ok) => { const id = ++n; attese.set(id, ok); mcp.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n'); });
  const call = async (name, args) => JSON.parse((await rpc('tools/call', { name, arguments: args })).result.content[0].text);
  assert.equal((await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '0' } })).result.serverInfo.name, 'mintboard');
  mcp.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');
  assert.deepEqual((await rpc('tools/list', {})).result.tools.map((t) => t.name), ['mintboard_search', 'mintboard_call']);
  assert.equal((await call('mintboard_search', { query: 'crea un gioco dal regolamento pdf' }))[0].op, 'regolamento.importa');
  assert.equal((await call('mintboard_search', { query: 'simula partite tra le AI' }))[0].op, 'partite.simula');
  assert.deepEqual(await call('mintboard_call', { op: 'giochi.elenco' }), [{ slug: 'zz-mcp', nome: 'ZZ' }]);
  const r = await call('mintboard_call', { op: 'digital.costruisci', input: { g: 'zz-mcp' } });
  assert.ok(r.da_confermare, 'AI senza conferma: si ferma');
  assert.ok((await call('mintboard_call', { op: 'giochi.elimina', input: { g: 'zz-mcp' } })).da_confermare, 'cancellazione senza conferma: si ferma');
  assert.ok(!visti.some((v) => /costruisci|DELETE/.test(v)), 'senza conferma la dashboard non riceve niente');
  await call('mintboard_call', { op: 'digital.costruisci', input: { g: 'zz-mcp', conferma: true } });
  assert.ok(visti.includes('POST /api/digital/costruisci?g=zz-mcp'), 'con conferma parte');
  const sconosciuta = await rpc('tools/call', { name: 'mintboard_call', arguments: { op: 'rm.rf' } });
  assert.ok(sconosciuta.result.isError);
  mcp.kill(); finta.close();
  const { execFileSync } = await import('node:child_process');
  const prova = (file, agente) => execFileSync(process.execPath, [file, 'setup', agente, '--dry-run'], { encoding: 'utf8' });
  const qui = path.resolve('cli/mintboard.mjs');
  assert.ok(/claude mcp add --scope user mintboard -- node .*mintboard\.mjs"? mcp/.test(prova(qui, 'claude-code')), 'setup Claude Code dalla cartella: niente npx');
  const cx = prova(qui, 'codex');
  assert.ok(/codex mcp add mintboard -- node .*mintboard\.mjs"? mcp/.test(cx) && cx.includes(path.join('.agents', 'skills', 'mintboard')), 'setup Codex dalla cartella');
  const { cp, mkdtemp, rm } = await import('node:fs/promises');
  const tmp = await mkdtemp(path.join((await import('node:os')).tmpdir(), 'mb-npm-'));
  await cp('cli', path.join(tmp, 'node_modules', 'mintboard'), { recursive: true });
  assert.ok(prova(path.join(tmp, 'node_modules', 'mintboard', 'mintboard.mjs'), 'codex').includes(`codex mcp add mintboard -- npx -y mintboard@${JSON.parse(fs.readFileSync('cli/package.json', 'utf8')).version} mcp`), 'setup da npm: registra npx');
  await rm(tmp, { recursive: true, force: true });
  console.log('ok MCP + CLI: 2 strumenti, ricerca, chiamata e conferma per AI e cancellazioni (M75.1-M75.2)');
}
{ // M55.1: il percorso del proprietario nell'editor di carte, 3 giri in un browser headless: zero errori in console, nessun blocco oltre 300 ms
  if (process.env.SALTA_E2E) console.log('salto e2e editor di carte (SALTA_E2E)');
  else {
    const { e2eCarte } = await import('./e2e-carte.mjs');
    const r = await e2eCarte();
    if (r.saltato) console.log(`salto e2e editor di carte: ${r.saltato}`);
    else {
      assert.deepEqual(r.errori, [], 'e2e editor di carte: errori in console');
      // l'esportazione a 300 dpi (Salva, Usa pacchetto) è un drawImage nativo dell'SVG, non spezzabile: tetto 500 ms; ogni altro blocco oltre 300 ms (mediana dei 3 giri) è un errore
      const esporta = (x) => { const m = x.match(/^(Salva|usa pacchetto|applica dorso): mediana (\d+) ms/); return Boolean(m) && +m[2] <= 500; };
      assert.deepEqual(r.blocchi.filter((x) => !esporta(x)), [], 'e2e editor di carte: blocchi del thread principale oltre 300 ms');
      const lenti = r.blocchi.filter(esporta);
      console.log(`ok e2e editor di carte: ${r.giri} giri, apertura ${r.tempi.join('/')} ms, nessun errore né blocco${lenti.length ? ` (esportazione: ${lenti.join('; ')})` : ''} (M55.1, ${r.browser})`);
    }
  }
}
if (fs.existsSync('digital/componenti/interfacce/interfacce.json')) { // M76: nei pacchetti va solo la veste scelta, e ogni pezzo del catalogo esiste
  const { pezziVeste } = await import('./server.mjs');
  assert.deepEqual(await pezziVeste({}), []);
  assert.deepEqual(await pezziVeste({ interfaccia: 'non-esiste', materiale: '../x' }), []);
  const legno = await pezziVeste({ interfaccia: 'legno', materiale: 'rovere' });
  assert.ok(legno.includes('componenti/interfacce/legno/pannello.png') && legno.includes('componenti/interfacce/materiali/rovere.jpg'));
  assert.ok(legno.every((f) => /interfacce\/(legno\/|materiali\/rovere)/.test(f) && !/anteprima/.test(f)), 'solo i pezzi scelti');
  const { vestePerTema } = await import('./server.mjs');
  assert.equal((await vestePerTema('fattoria')).interfaccia, 'legno');
  assert.deepEqual(await vestePerTema('non-esiste'), {});
  const bozze = JSON.parse(fs.readFileSync('digital/componenti/interfacce/interfacce.json', 'utf8')).vesti.filter((v) => v.bozza);
  for (const v of bozze) for (const t of v.temi) assert.notEqual((await vestePerTema(t)).interfaccia, v.id, 'una veste in bozza non si assegna');
  console.log(`ok vesti: ${legno.length} immagini nel pacchetto, solo quelle scelte (M76.3)`);
}
{ // M79.1: il wasm già compresso con brotli, solo a chi lo accetta e solo se non è più vecchio dell'originale
  const http = await import('node:http'), os = await import('node:os'), { brotliCompressSync } = await import('node:zlib');
  const { serveFile } = await import('./server.mjs');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mb-br-')), f = path.join(dir, 'index.wasm'), dati = Buffer.alloc(5000, 'godot');
  fs.writeFileSync(f, dati);
  const srv = http.createServer((req, res) => serveFile(req, res, null, f, false, true));
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const chiedi = (h) => new Promise((ok, ko) => http.get({ port: srv.address().port, host: '127.0.0.1', headers: h }, (r) => { const b = []; r.on('data', (x) => b.push(x)); r.on('end', () => ok({ stato: r.statusCode, h: r.headers, corpo: Buffer.concat(b) })); }).on('error', ko));
  try {
    const senza = await chiedi({ 'accept-encoding': 'gzip, br' });
    assert.ok(!senza.h['content-encoding'] && !senza.h.vary && senza.corpo.equals(dati), 'senza .br tutto come prima');
    const br = brotliCompressSync(dati);
    fs.writeFileSync(`${f}.br`, br);
    const con = await chiedi({ 'accept-encoding': 'gzip, deflate, br, zstd' });
    assert.ok(con.h['content-encoding'] === 'br' && con.corpo.equals(br) && +con.h['content-length'] === br.length && con.h['content-type'] === 'application/wasm' && con.h.vary === 'Accept-Encoding');
    assert.equal((await chiedi({ 'accept-encoding': 'br', 'if-none-match': con.h.etag })).stato, 304);
    for (const a of ['gzip', 'br;q=0', 'br;q=0.0', 'gzip, br;q=0, deflate']) {
      const r = await chiedi({ 'accept-encoding': a });
      assert.ok(!r.h['content-encoding'] && r.corpo.equals(dati) && r.h.vary === 'Accept-Encoding' && r.h.etag !== con.h.etag, `non lo accetta: ${a}`);
    }
    assert.equal((await chiedi({ 'accept-encoding': 'gzip;q=0.5, br;q=0.9' })).h['content-encoding'], 'br');
    const ieri = new Date(Date.now() - 86400000);
    fs.utimesSync(`${f}.br`, ieri, ieri);
    const vecchio = await chiedi({ 'accept-encoding': 'br' });
    assert.ok(!vecchio.h['content-encoding'] && vecchio.corpo.equals(dati), '.br più vecchio del motore: si ignora');
    console.log('ok motore web: brotli pronto, assente e vecchio (M79.1)');
  } finally { srv.closeAllConnections(); srv.close(); fs.rmSync(dir, { recursive: true, force: true }); }
}
{ // ogni modello offerto (modelli.json e template) ha i suoi file in git: sul PC c'erano, online no
  const { spawnSync } = await import('node:child_process');
  const git = spawnSync('git', ['ls-files', 'digital/giochi'], { encoding: 'utf8' });
  const ids = JSON.parse(fs.readFileSync('digital/modelli.json', 'utf8')).map((m) => m.id);
  if (fs.existsSync('template-giochi/catalogo.json')) for (const t of JSON.parse(fs.readFileSync('template-giochi/catalogo.json', 'utf8')).template || []) if (t.modello_digitale) ids.push(t.modello_digitale);
  if (git.status === 0 && git.stdout) {
    const tracciati = new Set(git.stdout.split('\n'));
    for (const id of ids) for (const f of ['regole.gd', 'aspetto.json']) assert.ok(tracciati.has(`digital/giochi/${id}/${f}`), `modello «${id}»: ${f} non è in git, online non ci sarebbe`);
    console.log(`ok modelli: ${ids.length} voci, tutte con i file in git`);
  }
}
{ // M59.1b: il motore web dei link sta sotto 5 MB: immagini, suoni e modelli del catalogo viaggiano col gioco. Ogni file pesante deve essere escluso dal preset
  const preset = fs.readFileSync('digital/export_presets.cfg', 'utf8').split('[preset.').find((x) => x.includes('name="Web motore"'));
  const filtri = preset.match(/exclude_filter="([^"]*)"/)[1].split(',').map((f) => new RegExp(`^${f.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')}$`, 'i'));
  const dentro = ['componenti', 'temi'].flatMap((d) => fs.readdirSync(`digital/${d}`, { recursive: true }).map((f) => `${d}/${String(f).replace(/\\/g, '/')}`))
    .filter((f) => /\.(png|jpe?g|webp|svg|ogg|wav|mp3|glb)$/i.test(f) && !filtri.some((r) => r.test(f)));
  const peso = dentro.reduce((n, f) => n + fs.statSync(`digital/${f}`).size, 0);
  assert.ok(peso < 1024 * 1024, `il motore web porta ${(peso / 1048576).toFixed(1)} MB di catalogo: escludi in export_presets.cfg ${dentro.slice(0, 5).join(', ')}`);
  console.log(`ok motore web: ${dentro.length} file del catalogo (${Math.round(peso / 1024)} KB) nel preset (M59.1b)`);
}
{
  // velocità: l'editor di carte legge i modelli in una risposta sola, con tutti i file; il decimale del tavolo vero ha la sua lingua
  const { readdirSync, readFileSync, existsSync } = await import('node:fs'), srv = readFileSync('dashboard/server.mjs', 'utf8');
  assert.ok(srv.includes("'GET /api/pacchetti/file'") && readFileSync('dashboard/public/carte.js', 'utf8').includes("'/api/pacchetti/file'"), 'modelli di carta in una richiesta');
  assert.equal((await import('./public/tavolo-vero.js')).formato(1.5), (await import('./public/lingua.js')).lingua() === 'it' ? '1,5' : '1.5');
  // i prezzi dell'app sono quelli che si pagano davvero (online/ non c'è nella versione pubblica)
  const app = readFileSync('dashboard/public/app.js', 'utf8');
  if (existsSync('online/porta/server.mjs')) for (const [, id, cent] of readFileSync('online/porta/server.mjs', 'utf8').matchAll(/^  '?(pro|pro-plus|ultra)'?: \{ nome: '[^']+', centesimi: (\d+), mese: true/gm)) assert.ok(app.includes(`id: '${id}', nome:`) && new RegExp(`id: '${id}'[^\n]*euro: ${cent / 100},`).test(app), `prezzo di ${id} diverso fra app e pagamenti`);
  console.log('ok velocità dell\'editor e prezzi uguali ai pagamenti');
}
