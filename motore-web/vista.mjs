// La pagina di gioco del motore web: telefono prima di tutto, nessuna libreria. Legge lo stesso pacchetto e gli stessi parametri
// di /motore/ (pacchetto, lingua, stanza, invito) e avvisa la pagina di arrivo allo stesso modo (window.tabulaCaricamento).
import { creaRegole } from './motore.mjs';
import { Caso } from './caso.mjs';
import { scegli } from './ia.mjs';
import { costoTesto } from './carte.mjs';
import { effetti } from './racconto.mjs';

const q = new URLSearchParams(location.search), $ = (id) => document.getElementById(id), en = q.get('lingua') === 'en', de = q.get('lingua') === 'de';
const DE = { tu: 'Du', io: 'Spieler', turno: 'Du bist am Zug', tocca: (n) => `${n} ist am Zug…`, regole: 'Regeln', chiudi: 'Schließen', ancora: 'Noch einmal', vince: (n) => `${n} gewinnt`, vinci: 'Du hast gewonnen!', pari: 'Unentschieden', mano: (n) => `${n} auf der Hand`, mazzo: 'Deck', tira: 'Würfeln', scegli: 'Wähl eine Karte', attesa: 'Warte auf die anderen', copia: 'Einladungslink kopieren', copiato: 'Link kopiert', errore: 'Das Spiel wurde nicht geladen. Versuch es noch einmal.', rete: 'Verbindung verloren: neuer Versuch…', mie: 'Vor dir', round: 'Runde', briscola: 'Trumpf', senza: 'Ohne Trumpf', presa: 'Stich', ultima: (n) => `${n} hat den letzten Stich gemacht`, apre: 'Noch hat niemand ausgespielt', promette: (n) => `Ansage ${n}`, prese: (n) => `Stiche ${n}`, mazzetto: (m, x) => `Deck ${m} · Ablage ${x}`, scelto: 'hat gewählt', vede: 'Tipp auf eine Karte, um ihre Wirkung zu sehen', lanci: (n) => `Würfe übrig: ${n}`, ballo: (n) => `Im Spiel: ${n}`, premio: 'Bonus', totale: 'Gesamt', tieni: 'behalten', via: 'beiseite', dado: (n) => `Würfel: ${n}`, pile: 'übrig', tocco: 'Tipp auf die Würfel, die du behältst', asta: 'Auktion', offerta: (q, n) => `Höchstes Gebot: ${q} (${n})`, nessuna: 'Noch kein Gebot', segreta: 'Geheime Gebote', passato: 'passt', presaDa: (n, c, q) => `${n} ersteigert ${c} für ${q}`, invenduta: (c) => `Kein Gebot: ${c} wird abgeworfen`, offri: 'Bieten' };
// Le mosse e la cronaca del motore sono in italiano (sono le stesse di Godot, confrontate mossa per mossa): in tedesco si traducono solo a schermo.
// I nomi di carte, caselle e risorse restano quelli del designer.
const FRASI_DE = [
  [/^Si comincia\.$/, 'Es geht los.'], [/^Fine della partita\.$/, 'Spielende.'], [/^Tira i dadi$/, 'Würfeln'], [/^Libera il (\d+)$/, '$1 freigeben'], [/^Ritira (\d+) (?:dado|dadi)$/, '$1 Würfel neu würfeln'], [/^Metti da parte (\d+) e tira 1 dado$/, '$1 beiseitelegen und 1 Würfel würfeln'], [/^Metti da parte (\d+) e tira (\d+) dadi$/, '$1 beiseitelegen und $2 Würfel würfeln'],
  [/^(.+) segna (.+) in (.+)\.$/, '$1 trägt $2 bei $3 ein.'], [/^(.+) si ferma: \+(\d+)\.$/, '$1 hört auf: +$2.'], [/^(.+) tira ([\d, ]+): perde (\d+)\.$/, '$1 würfelt $2 und verliert $3.'], [/^(.+) tira (\d+, [\d, ]+)\.$/, '$1 würfelt $2.'], [/^(.+) tira (\d+)\.$/, '$1 würfelt $2.'], [/^Pesca dal mazzo$/, 'Vom Deck ziehen'], [/^Gioca tutte le risorse$/, 'Alle Ressourcen ausspielen'], [/^Non eliminare$/, 'Nicht entfernen'], [/^Passa$/, 'Passen'], [/^Finisci$/, 'Fertig'], [/^Chiudi il round$/, 'Runde beenden'], [/^Tira il dado$/, 'Würfeln'], [/^Tira ancora$/, 'Noch einmal würfeln'], [/^Tira$/, 'Würfeln'], [/^Fermati: \+(\d+)$/, 'Aufhören: +$1'],
  // le aste
  [/^Non offro$/, 'Nicht bieten'], [/^Offri (\d+)$/, '$1 bieten'], [/^Offerte: (.+)\.$/, 'Gebote: $1.'], [/^Nessuna offerta: (.+) si scarta\.$/, 'Kein Gebot: $1 wird abgeworfen.'], [/^(.+) vince (.+) per (\d+)\.$/, '$1 ersteigert $2 für $3.'], [/^(.+) ha deciso\.$/, '$1 hat sich entschieden.'], [/^(.+) offre (\d+)\.$/, '$1 bietet $2.'],
  [/^Prometti (\d+)$/, '$1 ansagen'], [/^Tieni il (\d+)$/, '$1 behalten'], [/^Tieni (.+)$/, '$1 behalten'], [/^Gioca (.+)$/, '$1 ausspielen'], [/^Prendi (.+)$/, '$1 nehmen'], [/^Scarta (.+?): \+(.+)$/, '$1 abwerfen: +$2'], [/^Scarta (.+)$/, '$1 abwerfen'], [/^Elimina (.+)$/, '$1 entfernen'], [/^Compra (.+)$/, '$1 kaufen'], [/^Incassa (.+)$/, '$1 kassieren'],
  [/^Mano (\d+): (\d+) carte a testa, briscola (.+)\.$/, 'Hand $1: $2 Karten pro Person, Trumpf $3.'], [/^Mano (\d+): (\d+) carte a testa, senza briscola\.$/, 'Hand $1: $2 Karten pro Person, ohne Trumpf.'], [/^Fine della mano: (.+)\.$/, 'Ende der Hand: $1.'], [/^Fine della mano (\d+)\.$/, 'Ende von Hand $1.'], [/^Round (\d+): i meeple tornano a casa\.$/, 'Runde $1: Die Meeple kehren zurück.'],
  [/^(.+) promette (\d+)\.$/, '$1 sagt $2 an.'], [/^(.+) ha scelto\.$/, '$1 hat gewählt.'], [/^(.+) pesca dal mazzo\.$/, '$1 zieht vom Deck.'], [/^(.+) ruba una carta a (.+)\.$/, '$1 stiehlt eine Karte von $2.'], [/^(.+) toglie (\d+) a (.+)\.$/, '$1 nimmt $3 $2 weg.'], [/^(.+) salta il turno\.$/, '$1 setzt aus.'], [/^(.+) chiude il round\.$/, '$1 beendet die Runde.'], [/^(.+) arriva in fondo e vince\.$/, '$1 erreicht das Ziel und gewinnt.'],
  [/^(.+) tira (\d+): serve il numero esatto, resta dov'è\.$/, '$1 würfelt $2: Die genaue Zahl ist nötig, die Figur bleibt stehen.'], [/^(.+) tira (\d+) e arriva a (.*?)\.$/, '$1 würfelt $2 und landet auf $3.'], [/^(.+) va su (.+)\.$/, '$1 setzt auf $2.'], [/^(.+) passa\.$/, '$1 passt.'],
  [/^(.+) gioca (.+)\.$/, '$1 spielt $2.'], [/^(.+) tiene (.+)\.$/, '$1 behält $2.'], [/^(.+) scarta (.+)\.$/, '$1 wirft $2 ab.'], [/^(.+) elimina (.+)\.$/, '$1 entfernt $2.'], [/^(.+) prende (.+)\.$/, '$1 nimmt $2.'], [/^(.+) compra (.+)\.$/, '$1 kauft $2.'], [/^(.+) incassa (.+)\.$/, '$1 kassiert $2.'],
];
// le azioni delle caselle (azioneTesto), anche dentro una frase
const PEZZI_DE = [[/\bpaga (?=\d)/g, 'zahle '], [/\bprendi (?=\d)/g, 'erhalte '], [/(\d) punti\b/g, '$1 Punkte'], [/\bavanti di (\d+)/g, '$1 vor'], [/\bindietro di (\d+)/g, '$1 zurück'], [/\bsalti un turno\b/g, '1-mal aussetzen'], [/\bsalti (\d+) turni\b/g, '$1-mal aussetzen'], [/\britiri il dado\b/g, 'noch einmal würfeln']];
const tx = (s) => {
  if (!de || typeof s !== 'string') return s;
  const f = FRASI_DE.find(([re]) => re.test(s));
  return PEZZI_DE.reduce((a, [re, b]) => a.replace(re, b), f ? s.replace(f[0], f[1]) : s);
};
const T = de ? DE : en ? { tu: 'You', io: 'Player', turno: 'Your turn', tocca: (n) => `${n} is playing…`, regole: 'Rules', chiudi: 'Close', ancora: 'Play again', vince: (n) => `${n} wins`, vinci: 'You win!', pari: 'It\'s a draw', mano: (n) => `${n} in hand`, mazzo: 'Deck', tira: 'Roll the die', scegli: 'Choose a card', attesa: 'Waiting for the other players', copia: 'Copy the invitation link', copiato: 'Link copied', errore: 'The game did not load. Try again.', rete: 'Connection lost: trying again…', mie: 'In front of you', round: 'Round', briscola: 'Trumps', senza: 'No trumps', presa: 'Trick', ultima: (n) => `${n} won the last trick`, apre: 'Nobody has played yet', promette: (n) => `bid ${n}`, prese: (n) => `won ${n}`, mazzetto: (m, x) => `deck ${m} · discards ${x}`, scelto: 'has chosen', vede: 'Tap a card to see what it does', lanci: (n) => `Rolls left: ${n}`, ballo: (n) => `At stake: ${n}`, premio: 'Bonus', totale: 'Total', tieni: 'kept', via: 'set aside', dado: (n) => `Die: ${n}`, pile: 'left', tocco: 'Tap the dice to keep', asta: 'Auction', offerta: (q, n) => `Highest bid: ${q} (${n})`, nessuna: 'No bids yet', segreta: 'Secret bids', passato: 'passed', presaDa: (n, c, q) => `${n} won ${c} for ${q}`, invenduta: (c) => `No bids: ${c} discarded`, offri: 'Bid' }
  : { tu: 'Tu', io: 'Giocatore', turno: 'Tocca a te', tocca: (n) => `Tocca a ${n}…`, regole: 'Regole', chiudi: 'Chiudi', ancora: 'Gioca ancora', vince: (n) => `Vince ${n}`, vinci: 'Hai vinto!', pari: 'Pareggio', mano: (n) => `${n} in mano`, mazzo: 'Mazzo', tira: 'Tira il dado', scegli: 'Scegli una carta', attesa: 'Aspetto gli altri giocatori', copia: 'Copia il link d\'invito', copiato: 'Link copiato', errore: 'Il gioco non si è caricato. Riprova.', rete: 'Connessione persa: riprovo…', mie: 'Davanti a te', round: 'Round', briscola: 'Briscola', senza: 'Senza briscola', presa: 'La presa', ultima: (n) => `L'ultima presa: ${n}`, apre: 'Nessuno ha ancora giocato', promette: (n) => `promesse ${n}`, prese: (n) => `prese ${n}`, mazzetto: (m, x) => `mazzo ${m} · scarti ${x}`, scelto: 'ha scelto', vede: 'Tocca una carta per vedere che cosa fa', lanci: (n) => `Lanci rimasti: ${n}`, ballo: (n) => `In ballo: ${n}`, premio: 'Premio', totale: 'Totale', tieni: 'tenuto', via: 'da parte', dado: (n) => `Dado: ${n}`, pile: 'rimaste', tocco: 'Tocca i dadi da tenere', asta: 'Asta', offerta: (q, n) => `Offerta più alta: ${q} (${n})`, nessuna: 'Ancora nessuna offerta', segreta: 'Offerte segrete', passato: 'passa', presaDa: (n, c, q) => `${n}: ${c} per ${q}`, invenduta: (c) => `Nessuna offerta: ${c} si scarta`, offri: 'Offri' };
const stato = window.tabulaCaricamento = { fase: 'gioco', percento: 0 };
const COLORI = ['#2E6FD8', '#D64541', '#E2A72E', '#3C9A5F', '#8B5FBF', '#E07B39', '#4AA8A8', '#C76B98'];
const el = (tag, cl, testo) => { const e = document.createElement(tag); if (cl) e.className = cl; if (testo !== undefined) e.textContent = testo; if (tag === 'button') e.type = 'button'; return e; };
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
const COLORE = /^#[0-9a-f]{3,8}$/i;   // i colori arrivano dai dati del gioco: in uno stile entra solo un colore
const colore = (c, se) => (COLORE.test(c) ? c : se);

// M59.7: gli stessi eventi di Godot per chi apre un link (aperto, partita, fine, uscita): niente nomi né cookie
let fatte = 0, inizio = Date.now();
const minuti = () => Math.round((Date.now() - inizio) / 6000) / 10, sessione = Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, '0')).join('');
function traccia(evento, dati = {}) {
}
const esci = () => s && traccia('uscita', { schermata: 'partita', modo: stanza ? 'online' : 'ai', mosse: fatte, minuti: minuti(), finita: w.finita(s) });
addEventListener('pagehide', esci);
document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && esci());

let aspetto, immagini = {}, w, s, caso, io = 0, scelta = -1, guarda = null, stanza = null, giro = 0;
$('regole').textContent = T.regole;

async function carica() {
  const via = q.get('pacchetto') || q.get('dati');
  const u = new URL(via, location.href);
  if (u.origin !== location.origin) throw new Error('origine');
  const chiaro = (() => { try { return parent !== window && parent.tabulaPacchettoChiaro; } catch { return null; } })();   // link con password: già decifrato
  const d = chiaro ? JSON.parse(new TextDecoder().decode(chiaro)) : await fetch(u).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });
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
}

const chi = (g) => (g === io ? T.tu : s.giocatori[g].nome);
function nuova(nomi, seme) { giro++; caso = new Caso(seme); s = w.setup(nomi.map((nome) => ({ nome })), caso); scelta = -1; guarda = null; fatte = 0; inizio = Date.now(); traccia('partita', { modo: stanza ? 'online' : 'ai', giocatori: nomi.length }); disegna(); }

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
const cheFa = (c) => c.testo || effetti([c.titolo, c.seme, String(c.valore)].flatMap((k) => aspetto.partita.poteri?.[k] || []), de ? 'de' : en ? 'en' : 'it');

function carta(c, mossa, i) {
  const b = el('button', `carta${mossa ? ' si' : ''}${i !== undefined && i === scelta ? ' scelta' : ''}`);
  b.style.setProperty('--c', colore(c.colore, '#888'));
  b.append(el('span', 'v', c.valore || ''), el('span', 'n', c.seme && c.titolo.startsWith(c.seme) ? c.seme : c.titolo));
  const img = c.immagine && immagini[c.immagine];
  if (img) { const x = el('img'); x.alt = ''; x.src = `data:image/${img[0] === 'i' ? 'png' : img[0] === 'U' ? 'webp' : 'jpeg'};base64,${img}`; b.append(x); }
  b.setAttribute('aria-label', c.titolo + (c.testo ? `. ${c.testo}` : ''));
  b.disabled = !mossa;
  return b;
}
const cartina = (c) => { const x = carta(c); const d = el('span', 'carta'); d.style.cssText = x.style.cssText; d.append(...x.childNodes); d.title = c.titolo; return d; };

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
  t.scrollTop = su;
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
function applica(m) { w.applica(s, m, caso); fatte++; scelta = -1; guarda = null; disegna(); if (w.finita(s)) fine(); }
let occupato = false;
async function muovi(m) {
  if (!m || occupato) return;
  occupato = true;
  try {
    if (stanza) await manda(m);
    applica(m);
  } catch { $('dice').textContent = T.rete; } finally { occupato = false; }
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
$('regole').onclick = () => foglio(aspetto?.partita.nome || '', (aspetto?.partita.regole_brevi || aspetto?.partita.descrizione || '').split('\n').filter(Boolean), T.chiudi);
function fine() {
  const v = w.vincitore(s), p = w.punteggi(s), ordine = p.map((_, g) => g).sort((a, b) => p[b] - p[a]);
  traccia('fine', { modo: stanza ? 'online' : 'ai', mosse: fatte, minuti: minuti(), esito: v < 0 ? 'pareggio' : stanza ? `posto ${v + 1}` : v === io ? 'vinta' : 'persa' });
  foglio(v < 0 ? T.pari : v === io ? T.vinci : T.vince(s.giocatori[v].nome), ordine.map((g) => `${chi(g)}: ${p[g]}`), stanza ? T.chiudi : T.ancora, stanza ? null : comincia);
}

/* Partita online: le stesse stanze di Godot (dashboard/stanze.mjs). Viaggiano solo il seme e le mosse. */
const chiama = async (via, corpo) => { const r = await fetch(via, corpo && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) }); const d = await r.json(); if (!r.ok) throw new Error(d.errore); return d; };
const manda = async (m) => { await chiama('/api/stanze/mossa', { id: stanza.id, posto: io, gettone: stanza.gettone, n: stanza.n, mossa: m }); stanza.n++; stanza.attesa = 1000; };
async function online(id) {
  const d = await chiama('/api/stanze/entra', { id, nome: q.get('nome') || undefined });
  io = d.posto; stanza = { id, gettone: d.gettone, n: 0, attesa: 1000 };
  let sala = foglio(T.attesa, [id], T.copia, () => {});
  const b = sala.querySelector('button'), invito = new URL(q.get('invito') || location.href);
  invito.searchParams.set('stanza', id);
  b.onclick = async () => { await navigator.clipboard.writeText(invito.href).catch(() => {}); b.textContent = T.copiato; };
  sala.oncancel = (e) => e.preventDefault();
  for (;;) {
    let r = null;
    try { r = await chiama(`/api/stanze/stato?id=${id}&da=${stanza.n}`); } catch { $('dice').textContent = T.rete; }
    if (r && sala && r.posti.every(Boolean)) { sala.close(); sala = null; nuova(r.posti, r.seme); }
    if (r && !sala && !occupato) for (const m of r.mosse) {
      if (m.n !== stanza.n) continue;   // già applicata qui
      const l = w.mosse(s, s.turno).find((x) => uguale(x, m.mossa));
      if (!l) { $('dice').textContent = T.errore; return; }
      stanza.n++; stanza.attesa = 1000; applica(l);
    }
    if (!sala && w.finita(s)) return;
    // tavolo fermo o pagina nascosta: si chiede più di rado
    await pausa(document.hidden ? 5000 : stanza.attesa);
    stanza.attesa = Math.min(5000, stanza.attesa + 250);
  }
}
document.addEventListener('visibilitychange', () => { if (stanza) stanza.attesa = 1000; });

function comincia() {
  const [min, max] = aspetto.partita.giocatori || [2, 4], n = Math.min(max, Math.max(2, min));
  io = 0;
  nuova(Array.from({ length: n }, (_, i) => (i ? `Computer ${n > 2 ? i : ''}`.trim() : T.io)), Math.floor(Math.random() * 2 ** 31));
  computer();
}
try {
  await carica();
  traccia('aperto');
  const id = (q.get('stanza') || '').toUpperCase();
  if (/^[A-Z]{4,6}$/.test(id)) { s = w.setup([{ nome: '1' }, { nome: '2' }], new Caso(1)); online(id).catch((e) => { document.querySelector('dialog')?.close(); $('dice').textContent = e.message || T.errore; }); } else comincia();
  stato.fase = 'pronto'; stato.percento = 100;
} catch (e) { stato.fase = 'errore'; $('dice').textContent = T.errore; console.error(e); }
