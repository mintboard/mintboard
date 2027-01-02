// M55.1: il percorso del proprietario nell'editor di carte, in un browser headless guidato via CDP (nessuna dipendenza).
// Crea Asset 2D → Template → scorre la barra → template e pacchetti → Sfoglia e finestra di un pacchetto → Fronte →
// testo, forma, immagine → Salva. Su un gioco di prova (giochi/zz-e2e-carte) che poi cancella.
// Conta gli errori della console (eccezioni, console.error, risorse in 404) e i blocchi del thread principale.
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const QUI = path.dirname(fileURLToPath(import.meta.url));
// porte e gioco di prova propri di ogni esecuzione: due sessioni che lanciano test.mjs insieme non si pestano
const GIOCO = `zz-e2e-carte-${process.pid}`, DIR_GIOCO = path.join(QUI, '..', 'giochi', GIOCO);
const portaLibera = () => new Promise((ok, ko) => { const x = net.createServer().once('error', ko).listen(0, '127.0.0.1', () => { const p = x.address().port; x.close(() => ok(p)); }); });
let PORTA, PORTA_CDP;

function browser() {
  const pw = path.join(os.homedir(), 'AppData/Local/ms-playwright');
  const daPw = fs.existsSync(pw) ? fs.readdirSync(pw).filter((d) => d.startsWith('chromium-')).sort().reverse().map((d) => path.join(pw, d, 'chrome-win64/chrome.exe')) : [];
  return [process.env.CHROME, 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', ...daPw,
    '/usr/bin/google-chrome', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find((p) => p && fs.existsSync(p));
}
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
async function finché(fn, ms = 15000, cosa = 'condizione') { const t = Date.now(); for (;;) { const v = await fn().catch(() => null); if (v) return v; if (Date.now() - t > ms) throw new Error(`e2e: scaduto il tempo per ${cosa}`); await pausa(100); } }

/** Le 4 funzioni dell'app (carte.js, app.js) col tempo incluso più alto in un profilo CPU. */
function caldi(p) {
  const nodo = new Map(p.nodes.map((n) => [n.id, n])), padre = new Map(), t = new Map();
  for (const n of p.nodes) for (const f of n.children || []) padre.set(f, n.id);
  p.samples.forEach((id, i) => { const visti = new Set(); for (let x = id; x; x = padre.get(x)) { const f = nodo.get(x).callFrame; if (!/\/(carte|app|archetipi)\.js$/.test(f.url)) continue; const k = `${f.functionName || '(anonima)'}:${f.lineNumber + 1}`; if (!visti.has(k)) { visti.add(k); t.set(k, (t.get(k) || 0) + (p.timeDeltas[i] || 0) / 1000); } } });
  return [...t].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, v]) => `${k} ${Math.round(v)}`).join(' · ');
}
/** Il client CDP minimo: send(metodo, parametri) e gli eventi su ascolta(fn). */
async function cdp(url) {
  const ws = new WebSocket(url), attesa = new Map(), ascolti = [];
  let n = 0;
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
  ws.onmessage = (m) => { const x = JSON.parse(m.data); if (x.id) { const p = attesa.get(x.id); attesa.delete(x.id); if (x.error) p.no(new Error(x.error.message)); else p.ok(x.result); } else for (const f of ascolti) f(x); };
  return { send: (method, params = {}) => new Promise((ok, no) => { attesa.set(++n, { ok, no }); ws.send(JSON.stringify({ id: n, method, params })); }), ascolta: (f) => ascolti.push(f), chiudi: () => ws.close() };
}

// nella pagina: i blocchi del thread principale (longtask) e due aiuti per i passi
const PRIMA = `window.__lt = []; new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lt.push(Math.round(e.duration)); }).observe({ type: 'longtask', buffered: true });
window.__e2e = {
  aspetta: async (sel, ms = 15000) => { const t = performance.now(); while (!document.querySelector(sel)) { if (performance.now() - t > ms) throw new Error('manca ' + sel); await new Promise((r) => setTimeout(r, 50)); } return document.querySelector(sel); },
  clic: async (sel, i = 0) => { await window.__e2e.aspetta(sel); const b = document.querySelectorAll(sel)[i]; if (!b) throw new Error('manca ' + sel + ' #' + i); b.scrollIntoView({ block: 'center' }); b.click(); await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 50))); },
};`;

export async function e2eCarte({ giri = 3, soglia = 300 } = {}) {   // 300 e non 200: col PC carico (CPU 87%) blocchi sani arrivano a 200-296 ms, falsi rossi
  const exe = browser();
  if (!exe) return { saltato: 'nessun browser Chrome o Edge' };
  fs.rmSync(DIR_GIOCO, { recursive: true, force: true });
  fs.mkdirSync(path.join(DIR_GIOCO, 'digital'), { recursive: true });
  fs.copyFileSync(path.join(QUI, '..', 'giochi', '_TEMPLATE', 'gioco.json'), path.join(DIR_GIOCO, 'gioco.json'));
  fs.writeFileSync(path.join(DIR_GIOCO, 'digital', 'carte.json'), JSON.stringify({ carte: [{ id: 'uno', nome: 'Carta uno', tipo: 'Azione', testo: 'Pesca una carta.', copie: 1 }, { id: 'due', nome: 'Carta due', tipo: 'Evento', testo: 'Scarta una carta.', copie: 1 }] }) + '\n');
  const dirProfilo = fs.mkdtempSync(path.join(os.tmpdir(), 'reiner-e2e-'));
  PORTA = await portaLibera();
  const srv = spawn(process.execPath, [path.join(QUI, 'server.mjs')], { env: { ...process.env, PORT: String(PORTA) }, stdio: ['ignore', 'pipe', 'pipe'] });
  const br = spawn(exe, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${dirProfilo}`, '--window-size=1600,1000', '--no-first-run', '--no-default-browser-check', '--disable-extensions', 'about:blank'], { stdio: 'ignore' });
  // il blocco di un passo è la mediana dei giri (il blocco più lungo di ogni giro): un picco solo, con la macchina carica, non basta
  const errori = [], blocchi = [], tempi = [], misure = {}, caldiDi = {};
  let c;
  try {
    await finché(async () => (await fetch(`http://127.0.0.1:${PORTA}/`)).ok, 15000, 'il server');
    // Chrome sceglie la porta CDP e la scrive in DevToolsActivePort nel profilo
    PORTA_CDP = await finché(async () => Number(fs.readFileSync(path.join(dirProfilo, 'DevToolsActivePort'), 'utf8').split(/\s/)[0]) || null, 15000, 'la porta del browser');
    const pagina = await finché(async () => (await (await fetch(`http://127.0.0.1:${PORTA_CDP}/json/list`)).json()).find((t) => t.type === 'page'), 15000, 'il browser');
    c = await cdp(pagina.webSocketDebuggerUrl);
    c.ascolta(({ method, params }) => {
      if (method === 'Runtime.exceptionThrown') errori.push(params.exceptionDetails.exception?.description?.split('\n')[0] || params.exceptionDetails.text);
      else if (method === 'Runtime.consoleAPICalled' && params.type === 'error') errori.push(params.args.map((a) => a.value ?? a.description).join(' '));
      else if (method === 'Log.entryAdded' && params.entry.level === 'error') errori.push(`${params.entry.text} ${params.entry.url || ''}`);
      else if (method === 'Page.javascriptDialogOpening') c.send('Page.handleJavaScriptDialog', { accept: true }).catch(() => {});   // può essersi già chiuso da solo (navigazione)
    });
    for (const d of ['Page', 'Runtime', 'Log', 'Profiler']) await c.send(`${d}.enable`);
    await c.send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 1000, deviceScaleFactor: 1, mobile: false });
    await c.send('Page.addScriptToEvaluateOnNewDocument', { source: PRIMA });
    const js = async (expr) => { const r = await c.send('Runtime.evaluate', { expression: `(async () => { ${expr} })()`, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(`e2e: ${r.exceptionDetails.exception?.description?.split('\n')[0] || r.exceptionDetails.text} in «${expr.slice(0, 80)}»`); return r.result.value; };
    const mouse = (type, x, y, extra = {}) => c.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', ...extra });
    // il profilo CPU (E2E_PROFILO=1) dice chi blocca ma rallenta tutto del 10-30%: il controllo misura senza
    const profilo = !!process.env.E2E_PROFILO;
    if (profilo) { await c.send('Profiler.setSamplingInterval', { interval: 500 }); await c.send('Profiler.start'); }
    // il giro 0 scalda il browser (cache, compilazione) e non conta: la mediana è dei giri caldi
    for (let giro = 0; giro <= giri; giro++) {
      // ogni passo ha il suo profilo CPU: se c'è un blocco, si allegano le funzioni dell'app che pesano di più
      const segna = async (nome) => {
        if (process.env.E2E_PASSI) console.error(`e2e giro ${giro}: ${nome}`);   // per vedere dove si ferma
        await pausa(120);
        const lunghi = await js('return window.__lt.splice(0)'), { profile } = profilo ? await c.send('Profiler.stop') : {};
        if (!giro) { if (profilo) await c.send('Profiler.start'); return; }
        (misure[nome] ||= []).push(Math.max(0, ...lunghi));
        if (profile && lunghi.some((d) => d > soglia)) caldiDi[nome] = caldi(profile);
        if (profilo) await c.send('Profiler.start');
      };
      await c.send('Page.navigate', { url: 'about:blank' });
      const t0 = Date.now();
      await c.send('Page.navigate', { url: `http://127.0.0.1:${PORTA}/#/crea/2d/carte/${GIOCO}/nuova` });
      await finché(() => js(`return Boolean(window.__e2e && document.querySelector('[data-tela] svg'))`), 20000, "l'editor");
      if (giro) tempi.push(Date.now() - t0);
      await segna('apertura');
      if (!(await js(`return document.querySelector('[data-sx="template"]')?.getAttribute('aria-pressed') === 'true'`))) errori.push(`giro ${giro}: la carta nuova non si apre sui template (M55.4)`);
      const E = 'const e = window.__e2e;';
      await js(`${E} await e.clic('[data-sx="template"]'); await e.aspetta('[data-tpl] svg');`);
      await segna('scheda Template');
      // la rotellina sopra le miniature scorre la barra (non la striscia)
      const b = await js(`const r = document.querySelector('.ce-sx').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + 400 };`);
      await mouse('mouseMoved', b.x, b.y);
      for (let i = 0; i < 8; i++) { await mouse('mouseWheel', b.x, b.y, { deltaX: 0, deltaY: 500 }); await pausa(40); }
      await pausa(300);
      if (!(await js(`return document.querySelector('.ce-sx').scrollTop > 0`))) errori.push('la rotellina non scorre la barra dei template');
      await segna('rotellina');
      if (!(await js(`return [...document.querySelectorAll('[data-striscia-h]')].some((x) => x.scrollWidth > x.clientWidth && x.offsetHeight > x.clientHeight)`))) errori.push('le strisce non hanno la mini barra di scorrimento (M55.3)');
      await js(`${E} document.querySelector('.ce-sx').scrollTop = 0; await e.clic('[data-tpl="arch-completo"]');`);
      await segna('template di base');
      await js(`${E} await e.clic('[data-pk]', 3);`);
      await segna('design di pacchetto');
      await js(`${E} await e.clic('[data-pk-usa]', 5); await e.aspetta('[data-sx="design"][aria-pressed="true"]');`);
      await segna('usa pacchetto');
      // M56.1: in Design un'etichetta per campo, tutte fuori dal rettangolo della carta
      const et = await js(`${E} await e.aspetta('[data-campi] .ce-campo-et, [data-campi] .ce-campi-chip');
        const s = document.querySelector('[data-tela] svg.ce-svg').getBoundingClientRect(), b = [...document.querySelectorAll('[data-campi] .ce-campo-et')], k = b.map((x) => x.dataset.campoEt);
        return { n: b.length, doppi: [...new Set(k.filter((x, i) => k.indexOf(x) !== i))], dentro: b.filter((x) => { const r = x.getBoundingClientRect(); return r.right > s.left && r.left < s.right && r.bottom > s.top && r.top < s.bottom; }).map((x) => x.dataset.campoEt) };`);
      if (!et.n) errori.push(`giro ${giro}: in Design nessuna etichetta dei campi (M56.1)`);
      if (et.doppi.length) errori.push(`giro ${giro}: campi con due etichette in Design: ${et.doppi.join(', ')} (M56.1)`);
      if (et.dentro.length) errori.push(`giro ${giro}: etichette dentro la carta: ${et.dentro.join(', ')} (M56.1)`);
      await segna('etichette Design');
      await js(`${E} await e.clic('[data-sx="template"]'); await e.clic('[data-sfoglia]'); await e.aspetta('[data-sfoglia-box]');`);
      await segna('Sfoglia');
      await js(`${E} await e.clic('.ce-sf-pk', 4); await e.aspetta('.ce-pk-dlg[open]'); await new Promise((r) => setTimeout(r, 300)); await e.clic('.ce-pk-dlg [data-chiudi]'); await e.clic('[data-sf-esci]');`);
      await segna('finestra pacchetto');
      // M55.5: Libreria › Dorsi, un dorso di pacchetto applicato al mazzo
      await js(`${E} await e.clic('[data-sx="caricati"]'); await e.clic('[data-lib-seg="dorsi"]'); await e.aspetta('[data-dr^="pk:"]');`);
      await segna('libreria dorsi');
      // M62.18: passare tra i pannelli non deve lanciare errori (gli errori della console fanno fallire il giro)
      await js(`${E} for (const k of ['template', 'ai', 'design', 'caricati', 'design', 'ai', 'template', 'caricati']) { await e.clic('[data-sx="' + k + '"]'); await new Promise((r) => setTimeout(r, 300)); }`);
      await segna('giro sui pannelli');
      await js(`${E} const n = await e.aspetta('[data-dr^="pk:"]:not(.uso)'), k = n.dataset.dr; n.querySelector('.ce-dr-img').click(); await e.aspetta('.ce-dr.uso[data-dr="' + k + '"]');`);
      await segna('applica dorso');
      // Fronte: testo scritto a mano, una forma trascinata, un'immagine caricata
      await js(`${E} await e.clic('[data-faccia="fronte"]'); await e.clic('[data-sx="elementi"]'); await e.clic('[data-nuovo="testo"]');
        await e.clic('[data-mb-altro]'); await e.clic('.fg-menu [data-bar-tutte]');   // M58.7: a destra c'è «Questa carta», le proprietà da ⋯
        const ta = await e.aspetta('[data-dx] textarea[data-p="testo"]'); ta.focus(); ta.value = '';
        for (const ch of 'Testo scritto a mano') { ta.value += ch; ta.dispatchEvent(new Event('input', { bubbles: true })); await new Promise((r) => setTimeout(r, 15)); }`);
      await segna('testo scritto');
      await js(`${E} await e.clic('[data-el-seg="forme"]'); await e.clic('[data-nuovo="forma"]');`);
      await segna('nuova forma');
      const t = await js(`const r = document.querySelector('[data-tela] svg').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 };`);
      await mouse('mouseMoved', t.x, t.y); await mouse('mousePressed', t.x, t.y, { clickCount: 1, buttons: 1 });
      for (let i = 1; i <= 12; i++) { await mouse('mouseMoved', t.x + i * 5, t.y + i * 3, { buttons: 1 }); await pausa(16); }
      await mouse('mouseReleased', t.x + 60, t.y + 36, { clickCount: 1 });
      await segna('trascina forma');
      await js(`const blob = await (await fetch('/componenti/illustrazioni/duello.png')).blob(), dt = new DataTransfer();
        dt.items.add(new File([blob], 'prova.png', { type: 'image/png' }));
        const i = document.querySelector('[data-file-el]'); i.files = dt.files; i.dispatchEvent(new Event('change', { bubbles: true }));
        await new Promise((r) => setTimeout(r, 1200));`);
      await segna('immagine caricata');
      for (const type of ['keyDown', 'keyUp']) await c.send('Input.dispatchKeyEvent', { type, key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
      await pausa(200);
      // M57.2: niente bottone Salva, la carta si salva da sola 800 ms dopo l'ultima modifica
      const salvate = async () => js(`return Number(document.querySelector('[data-stato-salva]').dataset.salvataggi)`);
      const aspettaSalvato = async (prima, cosa) => {
        await finché(async () => (await js(`const b = document.querySelector('[data-stato-salva]'); if (b.dataset.stato === 'errore') throw new Error('${cosa}: ' + b.textContent); return b.dataset.stato === 'salvato'`)) && (await salvate()) > prima, 20000, cosa);
        // M58.16: l'immagine della carta si rifà 1,5 s dopo i dati: si aspetta anche lei, così il suo costo resta nel passo che l'ha causata
        await finché(() => js(`return document.querySelector('[data-immagini]')?.dataset.immagini !== 'attesa'`), 20000, `${cosa} (immagine)`);
      };
      const s0 = await salvate();
      await js(`${E} const n = await e.aspetta('[data-dx] [data-d="nome"]'); n.value = 'Prova e2e ${giro}'; n.dispatchEvent(new Event('input', { bubbles: true }));`);
      await segna('nome');
      await aspettaSalvato(s0, 'il salvataggio automatico di Design');
      await pausa(500);
      await segna('Salva');
      // M58.7: doppio clic sul nome della carta, si scrive lì; il campo del pannello segue a ogni tasto
      const pn = await js(`const g = [...document.querySelectorAll('[data-tela] g[data-el]')].find((x) => x.querySelector('foreignObject') && x.textContent.includes('Prova e2e ${giro}')); if (!g) return null; const r = g.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 };`);
      if (!pn) errori.push(`giro ${giro}: il nome della carta non è sulla tela (M58.7)`);
      else {
        await mouse('mouseMoved', pn.x, pn.y);
        for (const n of [1, 2]) { await mouse('mousePressed', pn.x, pn.y, { clickCount: n, buttons: 1 }); await mouse('mouseReleased', pn.x, pn.y, { clickCount: n }); }
        await finché(() => js(`return document.activeElement?.classList.contains('ce-scrivo')`), 5000, 'la scrittura sulla carta');
        await c.send('Input.insertText', { text: `Sulla carta ${giro}` });
        const campo = await js(`return document.querySelector('[data-dx] [data-d="nome"]')?.value`);
        if (campo !== `Sulla carta ${giro}`) errori.push(`giro ${giro}: scrivendo sulla carta il campo Nome non segue (${campo}) (M58.7)`);
        for (const type of ['keyDown', 'keyUp']) await c.send('Input.dispatchKeyEvent', { type, key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
        await pausa(200);
        if (!(await js(`return [...document.querySelectorAll('[data-tela] g[data-el]')].some((x) => x.textContent.includes('Sulla carta ${giro}'))`))) errori.push(`giro ${giro}: dopo Esc la carta non mostra il nome scritto (M58.7)`);
        await segna('scrivi sulla carta');
      }
      // M57.3: Dati. Scrivere in una cella cambia la carta del pannello e si salva; Aggiungi proprietà con Mostra sulla carta
      await js(`localStorage.setItem('reiner.carte.vista.${GIOCO}', JSON.stringify({ modo: 'tabella' }));`);   // M62.6: con più carte Dati parte dalla Galleria; qui si prova la Tabella
      await js(`${E} await e.clic('[data-vista="mazzo"]'); await e.aspetta('.fg-tr[data-r="0"] [data-c="0"]');`);
      await segna('apri Dati');
      const s1 = await salvate();
      await js(`${E} const td = document.querySelector('.fg-tr[data-r="0"] [data-c="0"]'); td.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 }));
        document.querySelector('[data-griglia]').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
        const i = await e.aspetta('.fg-edit'); i.value = 'Cella e2e ${giro}'; i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
        document.querySelector('[data-griglia]').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));`);   // Invio scende di una riga: si torna su
      const pannello = await js(`return (document.querySelector('[data-fg-dx] .fg-carta svg')?.textContent || '').toLowerCase().split(/\\s+/).join(' ')`);
      if (!pannello.includes(`cella e2e ${giro}`)) errori.push(`giro ${giro}: la carta del pannello non mostra il valore scritto nella cella (M57.3): «${pannello.slice(0, 120)}»`);
      await aspettaSalvato(s1, 'il salvataggio di una riga');
      await segna('scrivi in una cella');
      const id0 = await js(`return document.querySelector('.fg-tr[data-r="0"]').dataset.id`);
      const salvata = JSON.parse(fs.readFileSync(path.join(DIR_GIOCO, 'digital', 'carte.json'), 'utf8')).carte.find((x) => x.id === id0);
      if (salvata?.nome !== `Cella e2e ${giro}`) errori.push(`giro ${giro}: la cella scritta non arriva in carte.json (${salvata?.nome})`);
      if (giro === giri) {   // la rete cade durante il salvataggio di una riga: «Riprova» la salva davvero, non dice solo «Salvato»
        const scrivi = (r, t) => js(`${E} document.querySelector('.fg-tr[data-r="${r}"] [data-c="0"]').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 }));
          document.querySelector('[data-griglia]').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
          const i = await e.aspetta('.fg-edit'); i.value = '${t}'; i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));`);
        const nomi = () => JSON.parse(fs.readFileSync(path.join(DIR_GIOCO, 'digital', 'carte.json'), 'utf8')).carte.map((x) => x.nome);
        await js(`window.__fetch = window.fetch; window.fetch = (u, o) => (String(u).includes('/carte-editor/salva') ? Promise.reject(new Error('rete giù')) : window.__fetch(u, o));`);
        await scrivi(0, 'Dopo la caduta');
        await finché(() => js(`return document.querySelector('[data-stato-salva]').dataset.stato === 'errore'`), 10000, "l'errore di salvataggio");
        await js(`window.fetch = window.__fetch; document.querySelector('[data-stato-salva]').click();`);
        await finché(() => js(`return document.querySelector('[data-stato-salva]').dataset.stato === 'salvato'`), 10000, 'Riprova');
        if (!nomi().includes('Dopo la caduta')) errori.push(`Riprova dice «Salvato» ma la riga non è in carte.json: ${nomi()}`);
        await scrivi(0, `Cella e2e ${giro}`);
        await finché(async () => nomi().includes(`Cella e2e ${giro}`), 10000, 'il salvataggio dopo Riprova');
      }
      await js(`${E} await e.clic('[data-aggiungi-prop]'); const f = await e.aspetta('.fg-pop form'); f.nome.value = 'Risorse'; f.tipo.value = 'icone'; f.tipo.dispatchEvent(new Event('change')); f.requestSubmit(); await e.aspetta('[data-fg-dx] [data-campo-col^="risorse"]');`);
      const mostrata = await js(`const th = [...document.querySelectorAll('.fg-th')].filter((x) => /risorse/i.test(x.textContent)); return th.length && document.querySelectorAll('[data-fg-dx] [data-campo-col^="risorse"]').length > 0`);
      if (!mostrata) errori.push(`giro ${giro}: Aggiungi proprietà con Mostra sulla carta non collega la colonna alla carta (M57.3)`);
      await segna('Mostra sulla carta');
      if (giro < giri) continue;
      // M57.4: File › Importa (un CSV esportato alla Notion, righe inventate) e Svuota il progetto
      const csv = ['Name,Colore,PV,Costo,Effetto,Copie,Created time',
        'Faro sul molo,Rosso,1,1 Legno,Quando arriva una barca guadagni 1 punto,1,"December 1, 2026 10:00 AM"',
        'Mulino,Giallo,1,1 Legno,Quando macini il grano guadagni 1 punto,1,"December 1, 2026 10:00 AM"',
        'Pozzo,Blu,1,1 Legno,Quando prendi acqua guadagni 1 punto,1,"December 1, 2026 10:00 AM"',
        'Ponte,Blu,1,1 Legno,Quando attraversi il fiume guadagni 1 punto,2,"December 1, 2026 10:00 AM"',
        'Torre,Rosso,1,1 Legno,Quando guardi lontano guadagni 1 punto,1,"December 1, 2026 10:00 AM"'].join('\n');
      const prima = JSON.parse(fs.readFileSync(path.join(DIR_GIOCO, 'digital', 'carte.json'), 'utf8')).carte.length;
      await js(`${E} await e.clic('[data-menu-top="file"]'); const b = await e.aspetta('.fg-pop [data-mf="imp-csv"]');
        HTMLInputElement.prototype.click = function () { if (this.type !== 'file') HTMLElement.prototype.click.call(this); };   // niente finestra di sistema
        b.click(); const i = await e.aspetta('[data-importa-file]'), dt = new DataTransfer();
        dt.items.add(new File([${JSON.stringify(csv)}], 'carte-notion.csv', { type: 'text/csv' })); i.files = dt.files; i.dispatchEvent(new Event('change'));
        await e.aspetta('.fg-dialog-imp'); document.querySelector('.fg-dialog-imp [data-si]').click();
        const t = performance.now(); while (document.querySelector('.fg-dialog-imp')) { if (performance.now() - t > 30000) throw new Error('importazione ferma'); await new Promise((r) => setTimeout(r, 100)); }`);
      const conta = () => JSON.parse(fs.readFileSync(path.join(DIR_GIOCO, 'digital', 'carte.json'), 'utf8')).carte.length;
      await finché(async () => conta() === prima + 5, 15000, "l'importazione del CSV").catch(async (e) => { throw new Error(`${e.message}: ${prima} → ${conta()} carte, «${await js('return [...document.querySelectorAll(".toast")].map((x) => x.textContent).join(" | ")')}»`); });
      const casetta = JSON.parse(fs.readFileSync(path.join(DIR_GIOCO, 'digital', 'carte.json'), 'utf8')).carte.find((x) => x.nome === 'Faro sul molo');
      if (!/barca/.test(casetta?.testo || '')) errori.push(`Importa: la colonna Effetto non arriva nel testo della carta (${casetta?.testo})`);
      await segna('importa CSV');
      await js(`${E} await e.clic('[data-menu-top="file"]'); await e.clic('.fg-pop [data-mf="svuota"]'); await e.clic('.fg-dialog [data-si]');`);
      await finché(async () => JSON.parse(fs.readFileSync(path.join(DIR_GIOCO, 'digital', 'carte.json'), 'utf8')).carte.length === 0, 15000, 'Svuota il progetto');
      await segna('svuota');
    }
    for (const [nome, v] of Object.entries(misure)) {
      const med = [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)];
      if (med > soglia) blocchi.push(`${nome}: mediana ${med} ms (giri: ${v.join(', ')} ms)${caldiDi[nome] ? ` · ${caldiDi[nome]}` : ''}`);
    }
  } finally {
    c?.chiudi(); srv.kill();
    // su Windows msedge.exe lancia altri processi: si chiude tutto l'albero, se no un browser resta in memoria dopo il test
    if (process.platform === 'win32') { try { execFileSync('taskkill', ['/F', '/T', '/PID', String(br.pid)], { stdio: 'ignore' }); } catch { br.kill(); } } else br.kill();
    await pausa(300);
    fs.rmSync(DIR_GIOCO, { recursive: true, force: true });
    try { fs.rmSync(dirProfilo, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }); } catch { /* il browser può tenere aperto qualche file per un attimo */ }
  }
  return { giri, errori, blocchi, tempi, browser: path.basename(exe) };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) console.log(JSON.stringify(await e2eCarte(), null, 2));
