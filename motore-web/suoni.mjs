// M82.5: i suoni facoltativi del gioco ("audio": true in aspetto.json), gemello di digital/interfaccia/suoni.gd: stesso
// catalogo, stessi eventi, stesse soglie. File e catalogo arrivano dal pacchetto (res/componenti/suoni/); se manca qualcosa
// non suona e la partita va avanti. Il browser fa partire l'audio solo dopo un tocco: prima si sta zitti.
const CARTELLA = 'res/componenti/suoni/', MUTO = 'mintboard-muto';

/** Quello che serve ricordare dello stato per capire che cosa è successo con una mossa. */
export const foto = (s) => ({
  mani: (s.mani || []).map((m) => m.length),
  file: [s.fila, s.presa, s.mercato].map((x) => x?.length ?? 0),
  dadi: JSON.stringify(s.dadi ?? null),
  pezzi: JSON.stringify([s.caselle || [], ...(s.plance || []).map((p) => p.caselle || [])].map((l) => l.map((c) => (c.pezzi || []).map((k) => k.giocatore)))),
});

/** I suoni di una mossa, dal prima e dal dopo (tavolo.gd › aggiorna). */
export function eventi(a, s) {
  const b = foto(s), out = [];
  if (b.file.some((n, i) => n > a.file[i])) out.push('carta-gioca');
  b.mani.forEach((n, g) => { if (n > a.mani[g]) out.push('carta-pesca'); else if (n < a.mani[g]) out.push('carta-gioca'); });
  if (a.dadi !== b.dadi && s.dadi) out.push(s.dadi.length > 1 ? 'dadi' : 'dado');
  if (a.pezzi !== b.pezzi) out.push('pedina');
  return [...new Set(out)];
}

/** All'inizio di una partita: le carte si mischiano, oppure si apre la plancia (principale.gd). */
export const inizio = (s) => (s.mani || s.mazzo?.length || s.fila?.length ? 'carte-mischia' : 'plancia-apre');

const leggi = (pacchetto, nome) => (pacchetto[CARTELLA + nome] ? Uint8Array.from(atob(pacchetto[CARTELLA + nome]), (c) => c.charCodeAt(0)) : null);

export function creaSuoni(pacchetto, dove, nomi) {
  let catalogo = {};
  try { catalogo = JSON.parse(new TextDecoder().decode(leggi(pacchetto, 'suoni.json'))).suoni || {}; } catch { /* senza catalogo: nessun suono */ }
  let ctx = null, muto = false;
  try { muto = localStorage.getItem(MUTO) === '1'; } catch { /* senza memoria del browser il muto vale per questa volta */ }
  const flussi = new Map(), quando = {};

  // un file alla volta, solo quando serve: m4a per Safari e iPhone, che non sempre leggono gli ogg, poi l'ogg di Godot
  const decodifica = (dati) => new Promise((ok) => { try { ctx.decodeAudioData(dati.buffer, ok, () => ok(null))?.catch?.(() => {}); } catch { ok(null); } });
  async function flusso(nome) {
    if (!/^[\w-]+\.ogg$/i.test(nome)) return null;
    for (const n of [nome.replace(/ogg$/i, 'm4a'), nome]) { const dati = leggi(pacchetto, n), x = dati && await decodifica(dati); if (x) return x; }
    return null;
  }
  const sblocca = () => {
    try { ctx ??= new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state !== 'running') ctx.resume()?.catch?.(() => {}); } catch { ctx = null; }
  };
  for (const e of ['pointerdown', 'pointerup', 'touchend', 'keydown']) document.addEventListener(e, sblocca, { capture: true, passive: true });

  async function suona(id) {
    if (!ctx || muto || !Object.hasOwn(catalogo, id)) return;
    const voce = catalogo[id], file = voce.file || [], ora = performance.now();
    if (!file.length || ora - (quando[id] ?? -1000) < 80) return;   // due eventi nello stesso istante fanno un suono solo
    quando[id] = ora;
    const nome = String(file[Math.floor(Math.random() * file.length)]);
    if (!flussi.has(nome)) flussi.set(nome, flusso(nome));
    const buffer = await flussi.get(nome);
    if (!buffer || muto) return;
    const fonte = ctx.createBufferSource(), volume = ctx.createGain();
    fonte.buffer = buffer;
    volume.gain.value = Math.min(1, Math.max(0, Number(voce.volume ?? 1) || 0));
    fonte.connect(volume).connect(ctx.destination);
    fonte.start();
    document.body.dataset.suono = id;   // l'ultimo partito, per le prove
  }

  const tasto = document.createElement('button');
  tasto.type = 'button'; tasto.id = 'muto'; tasto.className = 'pil';
  const mostra = () => { tasto.textContent = muto ? '🔇' : '🔊'; tasto.setAttribute('aria-pressed', !muto); tasto.setAttribute('aria-label', nomi); tasto.title = nomi; };
  tasto.onclick = () => { muto = !muto; try { localStorage.setItem(MUTO, muto ? '1' : '0'); } catch { /* vedi sopra */ } mostra(); suona('bottone'); };
  mostra();
  dove.before(tasto);
  // i bottoni di testo suonano come in Godot; carte, dadi e caselle hanno già il suono di quello che succede
  document.addEventListener('click', (e) => { const b = e.target.closest?.('button.btn, button.pil'); if (b && b !== tasto) suona('bottone'); }, true);
  return { suona };
}
