// La pagina di gioco del motore web: telefono prima di tutto, nessuna libreria. Legge lo stesso pacchetto e gli stessi parametri
// di /motore/ (pacchetto, lingua, stanza, invito) e avvisa la pagina di arrivo allo stesso modo (window.tabulaCaricamento).
import { creaRegole } from './motore.mjs';
import { Caso } from './caso.mjs';
import { scegli } from './ia.mjs';
import { costoTesto } from './carte.mjs';
import { effetti, registra } from './racconto.mjs';

const q = new URLSearchParams(location.search), $ = (id) => document.getElementById(id);
const tx = (s) => s;
const EN = { tu: 'You', io: 'Player', turno: 'Your turn', tocca: (n) => `${n} is playing…`, regole: 'Rules', chiudi: 'Close', ancora: 'Play again', vince: (n) => `${n} wins`, vinci: 'You win!', pari: 'It\'s a draw', mano: (n) => `${n} in hand`, mazzo: 'Deck', tira: 'Roll the die', scegli: 'Choose a card', attesa: 'Waiting for the other players', copia: 'Copy the invitation link', copiato: 'Link copied', errore: 'The game did not load. Try again.', rete: 'Connection lost: trying again…', mie: 'In front of you', round: 'Round', briscola: 'Trumps', senza: 'No trumps', presa: 'Trick', ultima: (n) => `${n} won the last trick`, apre: 'Nobody has played yet', promette: (n) => `bid ${n}`, prese: (n) => `won ${n}`, mazzetto: (m, x) => `deck ${m} · discards ${x}`, scelto: 'has chosen', vede: 'Tap a card to see what it does', lanci: (n) => `Rolls left: ${n}`, ballo: (n) => `At stake: ${n}`, premio: 'Bonus', totale: 'Total', tieni: 'kept', via: 'set aside', dado: (n) => `Die: ${n}`, pile: 'left', tocco: 'Tap the dice to keep', asta: 'Auction', offerta: (q, n) => `Highest bid: ${q} (${n})`, nessuna: 'No bids yet', segreta: 'Secret bids', passato: 'passed', presaDa: (n, c, q) => `${n} won ${c} for ${q}`, invenduta: (c) => `No bids: ${c} discarded`, offri: 'Bid', suoni: 'Game sounds', versione: 'The game was updated while the room was open: everyone reload the page and create a new one.' };
const T = EN;
const L_CARTE = 'en';
const stato = window.tabulaCaricamento = { fase: 'gioco', percento: 0 };
const COLORI = ['#2E6FD8', '#D64541', '#E2A72E', '#3C9A5F', '#8B5FBF', '#E07B39', '#4AA8A8', '#C76B98'];
const el = (tag, cl, testo) => { const e = document.createElement(tag); if (cl) e.className = cl; if (testo !== undefined) e.textContent = testo; if (tag === 'button') e.type = 'button'; return e; };
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
const COLORE = /^#[0-9a-f]{3,8}$/i;   // i colori arrivano dai dati del gioco: in uno stile entra solo un colore
const colore = (c, se) => (COLORE.test(c) ? c : se);

// M59.7, M82.10: le stesse misure di Godot per chi apre un link o gioca dal catalogo (misura.mjs): niente nomi né cookie
let M = null, chiediVoto = () => {}, nomeMossa = () => '', fatte = 0;
const intero = (v) => (Number.isInteger(v) && v >= 0 ? v : 0);
// un tocco su una carta o un dado spenti, quando tocca a me: una mossa che il gioco non permette
if (M) addEventListener('pointerdown', (e) => { if (s && s.turno === io && e.target.closest?.('button.carta:disabled, button.dado:disabled, button.cas:disabled')) M.rifiutata(); }, true);

let suoni = null, veste = null;   // suoni.mjs e veste.mjs, caricati solo se il gioco li vuole
let versione = '', aspetto, immagini = {}, w, s, caso, io = 0, scelta = -1, guarda = null, stanza = null, giro = 0;
$('regole').textContent = T.regole;

async function carica() {
  const via = q.get('pacchetto') || q.get('dati');
  const u = new URL(via, location.href);
  if (u.origin !== location.origin) throw new Error('origine');
  const chiaro = (() => { try { return parent !== window && parent.tabulaPacchettoChiaro; } catch { return null; } })();   // link con password: già decifrato
  const d = chiaro ? JSON.parse(new TextDecoder().decode(chiaro)) : await fetch(u).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });
  versione = d.versione || '';   // M82.2: in una stanza online tutti con la stessa
  if (M) M.versione = versione;
  if (d.file) {
    aspetto = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(d.file['aspetto.json']), (c) => c.charCodeAt(0))));
    immagini = d.file;
  } else aspetto = d;
  document.title = $('nome').textContent = aspetto.partita.nome || 'Mintboard';
  const t = colore(aspetto.tavolo?.colore, '#2F4A3A');
  document.body.style.setProperty('--tavolo', t);
  const [r, g, b] = (t.length < 7 ? [1, 2, 3].map((i) => t[i] + t[i]) : [1, 3, 5].map((i) => t.slice(i, i + 2))).map((x) => parseInt(x, 16));
  if (r * 0.299 + g * 0.587 + b * 0.114 > 140) document.body.style.setProperty('--tavolo', `rgb(${[r, g, b].map((x) => Math.round(x * 0.45))})`);   // tavolo chiaro: si scurisce, il testo resta leggibile
  w = creaRegole(aspetto);
  if (aspetto.audio === true) try {
    const m = await import('./suoni.mjs'), x = m.creaSuoni(immagini, $('regole'), T.suoni);
    suoni = { suona: x.suona, foto: m.foto, mossa: (prima) => m.eventi(prima, s).forEach(x.suona), inizio: () => x.suona(m.inizio(s)) };
  } catch (e) { console.warn(e); }   // senza suoni si gioca lo stesso
  if (aspetto.tema || aspetto.interfaccia || aspetto.materiale || aspetto.tavolo?.immagine || Object.keys(aspetto.carte || {}).length) try { veste = await (await import('./veste.mjs')).creaVeste(aspetto, immagini, buio()); } catch (e) { console.warn(e); }
}

// chiaro o scuro come in Godot (principale.gd): la scelta di chi apre il link, se no quella del sistema
const buio = () => (['chiaro', 'scuro'].includes(q.get('interfaccia')) ? q.get('interfaccia') === 'scuro' : matchMedia('(prefers-color-scheme: dark)').matches);
const chi = (g) => (g === io ? T.tu : s.giocatori[g].nome);
function nuova(nomi, seme) { giro++; caso = new Caso(seme); s = w.setup(nomi.map((nome) => ({ nome })), caso); scelta = -1; guarda = null; fatte = 0; M?.partita({ modo: stanza ? 'online' : 'ai', giocatori: nomi.length }); disegna(); suoni?.inizio(); }

// sotto la carta: quanto costa e quante ne restano
function conPrezzo(b, c) {
  const t = [c.costo && costoTesto(c.costo), c.copie !== undefined && `×${c.copie}`].filter(Boolean);
  if (!t.length) return b;
  const d = el('div', 'col'); d.append(b, ...t.map((x) => el('small', '', x))); return d;
}
// all'asta: chi è passato e, con le buste chiuse, chi ha già deciso (mai quanto)
const statoAsta = (g) => {
  if (!s.offerte) return '';
  if (aspetto.partita.asta.tipo === 'segreta') return s.offerte[g] === null ? '' : T.scelto;
  return s.fuori[g] || s.offerte[g] === 0 ? T.passato : '';
};
/** Quello che serve sapere di un giocatore, oltre ai punti: promesse, prese, risorse, mazzo. */
const situazione = (g) => [s.promesse && s.promesse[g] >= 0 && aspetto.partita.prese.promessa && T.promette(s.promesse[g]), s.prese && T.prese(s.prese[g]), ...Object.entries(s.risorse?.[g] || {}).map(([k, v]) => `${k} ${v}`), s.mazzi && T.mazzetto(s.mazzi[g].length, s.scartati[g].length), s.scelta?.[g] && T.scelto, statoAsta(g)].filter(Boolean).join(' · ');
const cheFa = (c) => c.testo || effetti([c.titolo, c.seme, String(c.valore)].flatMap((k) => aspetto.partita.poteri?.[k] || []), L_CARTE);

function carta(c, mossa, i) {
  const b = el('button', `carta${mossa ? ' si' : ''}${i !== undefined && i === scelta ? ' scelta' : ''}`);
  b.style.setProperty('--c', colore(c.colore, '#888'));
  b.append(el('span', 'v', c.valore || ''), el('span', 'n', c.seme && c.titolo.startsWith(c.seme) ? c.seme : c.titolo));
  const img = c.immagine && immagini[c.immagine];
  if (img) { const x = el('img'); x.alt = ''; x.src = `data:image/${img[0] === 'i' ? 'png' : img[0] === 'U' ? 'webp' : 'jpeg'};base64,${img}`; b.append(x); }
  b.setAttribute('aria-label', c.titolo + (c.testo ? `. ${c.testo}` : ''));
  b.disabled = !mossa;
  veste?.carta(b, c);
  return b;
}
const cartina = (c) => { const x = carta(c); const d = el('span', x.className); d.style.cssText = x.style.cssText; d.append(...x.childNodes); d.title = c.titolo; return d; };

// in partita la penalità delle carte in mano non si mostra ancora (come punti_in_vista di carte_dati.gd): si conta alla fine
const puntiOra = () => { const p = w.punteggi(s); if (s.mani && !w.finita(s)) for (const r of aspetto.partita.punti || []) if (r.mano !== undefined && !r.valori) p.forEach((_, g) => { p[g] -= r.mano * s.mani[g].length; }); return p; };

function disegna() {
  const t = $('tavolo'), mio = s.turno === io && !w.finita(s), mosse = mio ? w.mosse(s, io) : [], punti = puntiOra();
  $('round').textContent = s.round ? `${s.offerte ? T.asta : T.round} ${s.round}` : '';
  const su = t.scrollTop;
  t.replaceChildren();
  const altri = el('div', 'altri'), dadi = s.schede || s.ballo !== undefined;
  s.giocatori.forEach((_, g) => {
    if (g === io && s.mani && !dadi) return;
    const d = el('div', `gioc${g === s.turno ? ' ora' : ''}`), b = el('b');
    b.append(el('span', '', chi(g)), el('span', '', String(punti[g])));
    d.append(b);
    if (dadi) { /* bastano i punti: il resto è nella scheda */ }
    else if (s.mani) { const p = el('div', 'pile'); p.style.setProperty('--w', '26px'); for (const c of s.davanti[g]) { const x = cartina(c); x.querySelector('.n').textContent = (c.seme || c.titolo).slice(0, 2); p.append(x); } d.append(el('small', '', [!s.offerte && T.mano(s.mani[g].length), situazione(g)].filter(Boolean).join(' · '))); if (!s.presa) d.append(p); }
    else { const r = Object.entries(s.plance[g].risorse).map(([k, v]) => `${v} ${k}`).join(' · '); if (r) d.append(el('small', '', r)); const x = el('span', 'ped'); x.style.background = COLORI[g]; b.firstChild.prepend(x, ' '); }
    altri.append(d);
  });
  t.append(altri);
  if (dadi) tavoloDadi(t, mosse, punti); else if (s.mani) tavoloCarte(t, mosse, punti); else tavoloCaselle(t, mosse);
  veste?.dopo(s);
  t.scrollTop = su;
  M?.stato({ round: intero(s.round), fase: intero(s.fase), mosse: fatte, mio, possibili: mosse.map((m) => nomeMossa(s, io, m)) });
  $('dice').textContent = w.finita(s) ? tx(s.log.at(-1)) : mio ? `${T.turno}. ${tx(s.log.at(-1))}` : T.tocca(s.giocatori[s.turno].nome);
}

// le offerte sono un numero a testa: bottoni piccoli, con la frase intera per chi non li vede
const bottoni = (l) => l.map((m) => {
  const num = m.azione === 'offri', b = el('button', `btn${num ? ' num' : ''}`, num ? String(m.quante) : tx(m.testo));
  if (num) b.setAttribute('aria-label', tx(m.testo));
  b.onclick = () => muovi(m);
  return b;
});

function tavoloCarte(t, mosse, punti) {
  const c = el('div', `centro${(s.mercato || s.fila).length > 8 ? ' folto' : ''}`), dal = mosse.find((m) => m.azione === 'pesca_mazzo'), nota = (x) => { if (x) c.append(el('p', 'nota', x)); };
  if (s.presa ? aspetto.partita.prese.pesca : !s.scelta && !s.mercato) {
    const n = s.mazzi && !dal ? s.mazzi[io].length : s.mazzo.length, d = el('button', `carta dorso${dal ? ' si' : ''}`);
    d.append(el('span', 'n', `${T.mazzo} ${n}`)); d.disabled = !dal; d.onclick = () => muovi(dal);
    c.append(d);
  }
  if (s.presa) {
    const col = (x, sotto, cl = '') => { const d = el('div', `col ${cl}`); d.append(cartina(x), el('small', '', sotto)); c.append(d); };
    const semi = aspetto.partita.mazzo.semi || {};
    if (s.briscola || s.briscola_carta.titolo) col(s.briscola_carta.titolo ? s.briscola_carta : { titolo: s.briscola, seme: '', colore: semi[s.briscola], valore: '' }, s.briscola ? T.briscola : T.senza, 'briscola');
    // finché nessuno apre si vede ancora la presa di prima, con chi l'ha vinta
    const vecchia = !s.presa.length && s.evento;
    (vecchia ? s.evento.carte : s.presa).forEach((x, k) => { const g = (vecchia ? s.evento : s).chi[k]; col(x, chi(g), vecchia ? (g === s.evento.verso ? 'vince' : 'vecchia') : ''); });
    nota(vecchia ? T.ultima(chi(s.evento.verso)) : s.presa.length ? '' : T.apre);
  }
  // in vendita: un tocco mostra la carta, il bottone la compra. Dalla fila senza prezzi si prende subito, come sempre
  for (const zona of ['fila', 'mercato']) (s[zona] || []).forEach((x, i) => {
    const m = mosse.find((y) => y.zona === zona && y.indice === i), vendita = zona === 'mercato' || x.costo || m?.azione === 'compra_fila' || Boolean(s.offerte), b = carta(x, m);
    if (vendita) { b.disabled = false; const su = guarda?.zona === zona && guarda.i === i; b.classList.toggle('scelta', su); b.setAttribute('aria-pressed', su); b.classList.toggle('finita', x.copie === 0); b.onclick = () => { guarda = su ? null : { zona, i }; scelta = -1; disegna(); }; }
    else b.onclick = () => muovi(m);
    c.append(vendita ? conPrezzo(b, x) : b);
  });
  if (s.offerte) {   // all'asta: com'è finita quella di prima e chi sta vincendo questa
    const e = s.evento, titoli = e?.carte.map((x) => x.titolo).join(', ');
    if (e) nota(e.chi < 0 ? T.invenduta(titoli) : T.presaDa(chi(e.chi), titoli, e.prezzo));
    if (!w.finita(s)) nota(aspetto.partita.asta.tipo === 'segreta' ? T.segreta : s.vincente < 0 ? T.nessuna : T.offerta(s.offerta, chi(s.vincente)));
  }
  const mia = el('section', `gioc${s.turno === io ? ' ora' : ''}`), h = el('b'), so = situazione(io);
  mia.style.flex = 'none';
  h.append(el('span', '', s.presa ? T.tu : T.mie), el('span', '', String(punti[io])));
  mia.append(h);
  if (so) mia.append(el('small', '', so));
  if (!s.presa) { const p = el('div', 'pile mia'); p.append(...s.davanti[io].map(cartina)); mia.append(p); }
  if (c.children.length) t.append(c);
  t.append(mia);
  // la mano: un tocco sceglie la carta, i bottoni dicono che cosa farne
  const mano = $('mano'), da = mano.scrollLeft, az = $('azioni');
  const ordine = s.mani[io].map((_, i) => i);
  if (s.presa) ordine.sort((a, b) => { const [x, y] = [s.mani[io][a], s.mani[io][b]]; return x.seme.localeCompare(y.seme) || w._forza(x) - w._forza(y); });   // per le prese la mano si tiene in ordine di seme
  mano.hidden = Boolean(s.offerte);
  mano.replaceChildren(...ordine.map((i) => {
    const x = s.mani[io][i];
    const m = mosse.some((y) => y.zona === 'mano' && y.indice === i), b = carta(x, m, i);
    if (cheFa(x)) b.disabled = false;   // si può sempre leggere
    b.setAttribute('aria-pressed', i === scelta); b.onclick = () => { scelta = scelta === i ? -1 : i; guarda = null; disegna(); const e = $('mano').children[ordine.indexOf(i)]; (e?.matches('button') ? e : e?.querySelector('button'))?.focus(); };
    return conPrezzo(b, x);
  }));
  mano.scrollLeft = da;
  const vista = guarda ? s[guarda.zona]?.[guarda.i] : s.mani[io][scelta], che = vista && cheFa(vista);
  az.replaceChildren(...(che ? [el('p', 'nota', `${vista.titolo}: ${che}`)] : []), ...bottoni(mosse.filter((m) => !m.zona || (m.zona === 'mano' && m.indice === scelta) || (guarda && m.zona === guarda.zona && m.indice === guarda.i))));
  if (s.mazzi && so) az.prepend(el('p', 'nota', so));
  if (mosse.some((m) => m.azione === 'offri')) az.prepend(el('p', 'nota', `${T.offri} (${s.risorse[io][aspetto.partita.asta.moneta]} ${aspetto.partita.asta.moneta})`));   // comprando, le risorse stanno accanto ai bottoni
  if (!az.querySelector('.btn') && mosse.length) az.append(el('span', '', mosse.some((m) => m.zona === 'mano') ? T.scegli : T.vede));
}

function tavoloDadi(t, mosse) {
  $('mano').hidden = true;
  const d = el('div', 'dadi'), scheda = aspetto.partita.dadi.scheda;
  s.dadi.forEach((x, i) => {
    const m = mosse.find((y) => y.azione === 'blocca' && y.indice === i), c = el('div', 'col'), b = el('button', `dado${m ? ' si' : ''}${x.tenuto && !x.fuori ? ' tenuto' : ''}${x.fuori ? ' fuori' : ''}`, s.tirati || x.fuori ? x.valore : '·');
    b.disabled = !m; b.setAttribute('aria-pressed', x.tenuto); b.setAttribute('aria-label', T.dado(x.valore)); b.onclick = () => muovi(m);
    c.append(b, el('small', '', x.fuori ? T.via : x.tenuto ? T.tieni : '\u00a0')); d.append(c);
  });
  d.append(el('p', 'nota', scheda ? T.lanci(s.lanci) : T.ballo(s.ballo)));
  t.append(d);
  if (scheda) {
    const n = s.giocatori.length, g = el('div', 'scheda'), pr = aspetto.partita.dadi.premio, riga = (nome, valori, m) => { const r = el(m ? 'button' : 'div', `riga${m ? ' si' : ''}`); r.append(el('span', '', nome), ...valori.map((x) => el('span', 'num', x))); if (m) r.onclick = () => muovi(m); g.append(r); };
    g.style.setProperty('--n', n);
    riga('', s.giocatori.map((_, k) => chi(k).replace('Computer', 'PC').slice(0, 6)));
    scheda.forEach((c, i) => { const m = mosse.find((y) => y.voce === i); riga(c.nome, s.schede.map((x, k) => (x[i] !== null ? String(x[i]) : k === io && m ? `+${m.testo.split(': ').at(-1)}` : '–')), m); });
    if (pr) riga(`${T.premio} (${pr.prime} → ${pr.almeno})`, s.schede.map((x) => String(x.slice(0, pr.prime).reduce((a, b) => a + b, 0) >= pr.almeno ? pr.punti : 0)));
    t.append(g);
  }
  const l = bottoni(mosse.filter((m) => !m.zona && m.azione !== 'segna'));
  $('azioni').replaceChildren(...(l.length || !mosse.length ? l : [el('span', '', T.tocco)]));
}

function tavoloCaselle(t, mosse) {
  const metti = (lista, zona) => {
    const b = el('div', 'tab'); b.style.minHeight = `${Math.max(230, new Set(lista.map((c) => c.y)).size * 62)}px`; const pos = Object.fromEntries(lista.map((c) => [c.id, c]));
    const linee = w.percorso ? s.percorso.slice(1).map((k, i) => [lista[s.percorso[i]], lista[k]]) : lista.flatMap((c) => (c.collegamenti || []).map((k) => [c, pos[k]])).filter((x) => x[1]);
    if (linee.length) { const g = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); g.setAttribute('viewBox', '0 0 100 100'); g.setAttribute('preserveAspectRatio', 'none');
      for (const [p, r] of linee) { const l = document.createElementNS(g.namespaceURI, 'line'); for (const [k, v] of [['x1', p.x], ['y1', p.y], ['x2', r.x], ['y2', r.y]]) l.setAttribute(k, v * 100); l.setAttribute('stroke', 'rgb(255 255 255/.5)'); l.setAttribute('stroke-width', '3'); l.setAttribute('vector-effect', 'non-scaling-stroke'); g.append(l); } b.append(g); }
    lista.forEach((c, i) => {
      const m = mosse.find((y) => y.zona === zona && y.indice === i), x = el(m ? 'button' : 'div', `cas ${c.forma === 'cerchio' ? 'cerchio' : ''}${m ? ' si' : ''}`);
      x.style.cssText = `left:${c.x * 100}%;top:${c.y * 100}%;width:${c.l * 100}%;height:${c.h * 100}%`; if (colore(c.colore)) x.style.setProperty('--c', c.colore);
      x.append(el('strong', '', c.nome || ''), el('span', '', tx(c.testo)));
      const p = el('span'); for (const k of c.pezzi) { const y = el('i', 'ped'); y.style.background = COLORI[k.giocatore]; p.append(y); } x.append(p);
      if (m) x.onclick = () => muovi(m);
      b.append(x);
    });
    return b;
  };
  t.append(metti(s.caselle, 'caselle'));
  if (s.plance[io].caselle.length) t.append(metti(s.plance[io].caselle, 'caselle_plancia'));
  const az = $('azioni'); az.replaceChildren(); $('mano').hidden = true;
  if (s.dadi) { const m = mosse[0], r = el('div', 'dadi'); for (const x of s.dadi) { const d = el('button', 'dado', x.valore); d.disabled = !m; d.setAttribute('aria-label', `${T.tira}: ${x.valore}`); d.onclick = () => muovi(m); r.append(d); } t.append(r); }
  for (const m of mosse.filter((y) => y.passa || y.tira)) { const b = el('button', 'btn', m.tira ? T.tira : tx(m.testo)); b.onclick = () => muovi(m); az.append(b); }
}

const uguale = (a, b) => ['azione', 'zona', 'indice', 'tira', 'passa', 'quante', 'chi', 'voce'].every((k) => (a[k] ?? null) == (b[k] ?? null));
function applica(m) { const prima = suoni?.foto(s); M?.mossa(nomeMossa(s, s.turno, m), s.turno === io); w.applica(s, m, caso); suoni?.mossa(prima); fatte++; scelta = -1; guarda = null; disegna(); if (w.finita(s)) fine(); }
let occupato = false;
async function muovi(m) {
  if (!m || occupato) return;
  occupato = true;
  try {
    if (stanza) await manda(m);
    applica(m);
  } catch { M?.rifiutata(); $('dice').textContent = T.rete; } finally { occupato = false; }
  if (!stanza) computer();
}
async function computer() {
  const mio = giro;
  while (!w.finita(s) && s.turno !== io) {
    await pausa(s.evento ? 1500 : s.dadi?.some((d) => d.tenuto && !d.fuori) ? 350 : 650);   // una presa finita si guarda, i dadi tenuti si scorrono
    if (mio !== giro) return;   // è partita una partita nuova
    applica(scegli(w, s, s.turno, new Caso(Math.floor(Math.random() * 2 ** 31))));
  }
}

function foglio(titolo, righe, bottone, fare) {
  const d = el('dialog'); d.append(el('h2', '', titolo), ...righe.map((r) => el('p', '', r)));
  const b = el('button', 'btn', bottone); b.onclick = () => { d.close(); fare?.(); }; d.append(b);
  d.onclose = () => d.remove(); document.body.append(d); d.showModal(); return d;
}
$('regole').onclick = () => { M?.regole(); suoni?.suona('foglio-gira'); foglio(aspetto?.partita.nome || '', (aspetto?.partita.regole_brevi || aspetto?.partita.descrizione || '').split('\n').filter(Boolean), T.chiudi); };
function fine() {
  const v = w.vincitore(s), p = w.punteggi(s), ordine = p.map((_, g) => g).sort((a, b) => p[b] - p[a]);
  const altri = p.filter((_, g) => g !== v);
  M?.fine({ esito: v < 0 ? 'pareggio' : stanza ? `posto ${v + 1}` : v === io ? 'vinta' : 'persa', posto: v, distacco: v < 0 || !altri.length ? 0 : p[v] - Math.max(...altri) });
  const d = foglio(v < 0 ? T.pari : v === io ? T.vinci : T.vince(s.giocatori[v].nome), ordine.map((g) => `${chi(g)}: ${p[g]}`), stanza ? T.chiudi : T.ancora, stanza ? null : comincia);
  chiediVoto(d);
}

const manda = () => {};

function comincia() {
  const [min, max] = aspetto.partita.giocatori || [2, 4], n = Math.min(max, Math.max(2, min));
  io = 0;
  nuova(Array.from({ length: n }, (_, i) => (i ? `Computer ${n > 2 ? i : ''}`.trim() : T.io)), Math.floor(Math.random() * 2 ** 31));
  computer();
}
try {
  await carica();
  comincia();
  stato.fase = 'pronto'; stato.percento = 100;
  M?.evento('carica', { secondi: Math.round(performance.now() / 100) / 10 });
} catch (e) { M?.errore(e.message); stato.fase = 'errore'; $('dice').textContent = T.errore; console.error(e); }
