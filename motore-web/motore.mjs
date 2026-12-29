// Sceglie chi fa girare un gioco, senza AI: se i dati bastano al motore web, il link usa quello; se no Godot.
import Carte from './carte.mjs';
import Prese from './prese.mjs';
import Draft from './draft.mjs';
import Aste from './aste.mjs';
import Dadi from './dadi.mjs';
import Caselle from './caselle.mjs';

const VOCI = {
  mazzo: ['semi', 'valori', 'copie', 'carte'], carta: ['nome', 'seme', 'valore', 'copie', 'colore', 'testo', 'immagine', 'costo', 'per_giocare'],
  azioni: ['pesca_mazzo', 'pesca_fila', 'gioca', 'scarta', 'passa', 'compra_fila', 'compra_mercato', 'incassa'],
  effetti: ['pesca', 'ruba', 'da', 'scartano', 'punti', 'ancora', 'prendi', 'colpisce', 'scarti', 'elimina'],
  fine: ['mazzo_vuoto', 'davanti', 'round', 'punti', 'pile_vuote', 'pila', 'fine_giro'],
  punti: ['valori', 'mano', 'seme', 'maggioranza', 'scala', 'gruppo', 'quanti', 'punti', 'valore', 'carta', 'risorsa', 'ogni', 'prese', 'ultima_presa'],
  gruppi: ['semi_diversi', 'stesso_seme', 'stesso_valore', 'uguali'], pareggio: ['meno_mano', 'piu_davanti'], da: ['piu_carte', 'prossimo', 'tutti', 'scelto'],
  prese: ['obbligo', 'briscola', 'forza', 'vince_sempre', 'perde_sempre', 'distribuisci', 'pesca', 'promessa'], promessa: ['giusta', 'per_presa', 'scarto', 'ultimo_vincolato'],
  draft: ['passa', 'resto', 'azzera'], asta: ['tipo', 'moneta', 'lotto', 'minimo', 'apre'], mazzetto: ['carte'], dadi: ['quanti', 'facce', 'lanci', 'scheda', 'premio', 'sorte'], sorte: ['perde', 'vale', 'minimo'],
  casella: ['nome', 'faccia', 'uguali', 'gruppi', 'scala', 'punti'], premio: ['prime', 'almeno', 'punti'],
};
const PARTITA = ['tipo', 'nome', 'descrizione', 'regole_brevi', 'giocatori', 'mazzo', 'mano', 'fila', 'turno', 'poteri', 'fine', 'punti', 'pareggio',
  'risorse', 'rendita', 'incasso', 'costi', 'sconti', 'scarto_rende', 'mazzetto', 'mercato', 'prese', 'draft', 'dadi', 'asta'];
// Voci che gioca solo il motore web: Godot non le sa ancora fare, quindi chi crea un gioco le rifiuta.
// Quando digital/nucleo le impara, si tolgono da qui (contesto/richieste-dal-cloud.md)
const SOLO_WEB = ['asta'];
const chiuse = (p) => SOLO_WEB.filter((k) => p?.[k] !== undefined).map((k) => `partita: «${k}» non c'è ancora nel motore Godot`);

// Il colore di un seme che il regolamento chiama per nome, poi una tavolozza ben distinguibile per i semi senza colore
const COLORI = { rosso: '#C8443A', red: '#C8443A', blu: '#3E6FB5', blue: '#3E6FB5', azzurro: '#6FB1DE', verde: '#4C9A5B', green: '#4C9A5B', giallo: '#E8C23F', yellow: '#E8C23F', oro: '#D9A62E', gold: '#D9A62E', viola: '#8257A8', purple: '#8257A8', arancione: '#E07F35', orange: '#E07F35', rosa: '#DD7FA3', pink: '#DD7FA3', marrone: '#8A5F41', brown: '#8A5F41', nero: '#3B3B42', black: '#3B3B42', grigio: '#8A8F98', grey: '#8A8F98', gray: '#8A8F98', argento: '#A9B2BD', silver: '#A9B2BD', bianco: '#E9E4D8', white: '#E9E4D8' };
const TAVOLOZZA = ['#C8443A', '#3E6FB5', '#4C9A5B', '#E8C23F', '#8257A8', '#E07F35', '#3AA6A0', '#DD7FA3', '#8A5F41'];
const ESADECIMALE = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

/** Prima di salvare: rimette al loro posto le voci che i modelli piccoli spostano ("carte" in partita invece che in mazzo, semi come elenco)
 *  e dà un colore ai semi che non l'hanno, senza AI. */
export function sistemaCarte(p) {
  if (p?.tipo === 'carte' && Array.isArray(p.carte) && !p.mazzo?.carte) { p.mazzo = { ...p.mazzo, carte: p.carte }; delete p.carte; }
  const m = p?.tipo === 'carte' ? p.mazzo : null;
  if (p?.mazzetto && m) {   // le voci del deck building che stanno in partita, scritte nel mazzo o sulle carte; gli acquisti sono una risorsa
    for (const o of [m, ...(Array.isArray(m.carte) ? m.carte : [])]) if (o?.mercato !== undefined) { p.mercato ??= o.mercato; delete o.mercato; }
    for (const k of ['acquisti', 'azioni']) if (Number.isInteger(p[k])) { p.risorse = { [k]: p[k], ...p.risorse }; delete p[k]; }
  }
  if (Array.isArray(m?.semi)) m.semi = Object.fromEntries(m.semi.map((s) => [String(s), null]));
  if (m?.semi && typeof m.semi === 'object') {
    const semi = m.semi;
    for (const s of Object.keys(semi)) if (!ESADECIMALE.test(semi[s])) semi[s] = COLORI[String(semi[s] ?? '').toLowerCase()] ?? COLORI[s.toLowerCase()] ?? null;
    const libere = TAVOLOZZA.filter((c) => !Object.values(semi).includes(c));
    for (const s of Object.keys(semi)) semi[s] ??= libere.shift() ?? '#8A8F98';
  }
  return p;
}

/** Le voci arrivate con M81.7 usate da una partita: chi non sa ancora raccontarle (il riassunto della dashboard) non deve accettarle. */
function vociNuove(p) {
  const l = (v) => (Array.isArray(v) ? v : []), tra = (o, q) => q.filter((k) => o?.[k] !== undefined);
  return [...new Set([...tra(p, ['risorse', 'rendita', 'incasso', 'costi', 'sconti', 'scarto_rende', 'mazzetto', 'mercato', 'prese', 'draft', 'dadi', 'asta']), ...l(p.mazzo?.carte).flatMap((c) => tra(c, ['costo', 'per_giocare'])),
    ...l(p.turno).flatMap((f) => [...l(f?.scegli).filter((a) => ['compra_fila', 'compra_mercato', 'incassa'].includes(a)), ...(f?.volte === 'libere' ? ['volte: libere'] : [])]),
    ...Object.values(p.poteri || {}).flatMap(l).flatMap((e) => [...tra(e, ['prendi', 'colpisce', 'scarti', 'elimina']), ...(e?.da === 'scelto' ? ['da: scelto'] : [])]),
    ...l(p.fine).flatMap((f) => tra(f, ['pile_vuote', 'pila', 'fine_giro'])), ...l(p.punti).flatMap((r) => tra(r, ['valore', 'carta', 'risorsa', 'prese', 'ultima_presa']))])];
}

/** Gli errori di un gioco di carte a dati, in italiano: vuoto se è giocabile. Una voce sconosciuta è un errore, mai ignorata.
 *  famiglie: true da chi dà all'AI le guide di guide/ e racconta le regole con racconto.mjs; senza, valgono solo le voci di guida-carte.md.
 *  soloWeb: true per chi gioca solo nel browser (le prove): ammette anche le voci di SOLO_WEB. */
export function controllaCarte(p, famiglie = false, { soloWeb = false } = {}) {
  if (!soloWeb && chiuse(p).length) return chiuse(p);
  if (!famiglie && p && typeof p === 'object') { const nuove = vociNuove(p); if (nuove.length) return [`partita: qui non si usano ancora «${nuove.join('», «')}»`]; }
  return controllaTutto(p);
}
function controllaTutto(p) {
  const e = [], solo = (o, ammesse, dove) => { for (const k of Object.keys(o || {})) if (!ammesse.includes(k)) e.push(`${dove}: «${k}» non esiste`); };
  const elenco = (v, dove) => { if (v === undefined) return []; if (Array.isArray(v)) return v; e.push(`${dove}: deve essere un elenco`); return []; };
  const intero = (v, dove, min = -999, max = 999) => { if (v !== undefined && !(Number.isInteger(v) && v >= min && v <= max)) e.push(`${dove}: serve un numero intero tra ${min} e ${max}`); };
  if (!p || typeof p !== 'object') return ['partita: manca'];
  solo(p, PARTITA, 'partita');
  const famiglie = ['prese', 'draft', 'dadi', 'mazzetto', 'asta'].filter((k) => p[k] !== undefined);
  if (famiglie.length > 1) e.push(`partita: «${famiglie.join('» e «')}» non si usano insieme`);
  for (const k of famiglie) if (!p[k] || typeof p[k] !== 'object' || Array.isArray(p[k])) return [...e, `${k}: deve essere un oggetto`];
  if (p.dadi) return [...e, ...controllaDadi(p)];
  const m = p.mazzo || {}, semi = Object.keys(m.semi || {}), carte = elenco(m.carte, 'mazzo.carte');
  solo(m, VOCI.mazzo, 'mazzo');
  intero(m.copie, 'mazzo.copie', 1, 20); intero(p.mano, 'mano', 0, 20); intero(p.fila, 'fila', 0, 12);
  for (const v of elenco(m.valori, 'mazzo.valori')) intero(v, 'mazzo.valori');
  for (const c of carte) { solo(c, VOCI.carta, `carta ${c.nome}`); if (!c.nome) e.push('mazzo.carte: una carta senza nome'); intero(c.valore, `carta ${c.nome}, valore`); intero(c.copie, `carta ${c.nome}, copie`, 1, 60); }
  const quante = semi.length * (m.valori?.length || 0) * (m.copie ?? 1) + carte.reduce((a, c) => a + (c.copie ?? 1), 0);
  const [min, max] = p.giocatori || [2, 4];
  if (!(Number.isInteger(min) && Number.isInteger(max) && min >= 1 && max >= min && max <= 8)) e.push('giocatori: serve [minimo, massimo]');
  if (quante > 400) e.push(`mazzo: ${quante} carte, il massimo è 400`);
  const servono = p.mazzetto ? p.fila || 1 : max * (p.mano || 0) + (p.fila || 0);
  if (p.prese || p.draft || p.asta ? quante < servono : quante <= servono) e.push(`mazzo: ${quante} carte non bastano per ${max} giocatori`);
  const turno = elenco(p.turno, 'turno');
  if (p.prese || p.draft || p.asta) { if (p.turno !== undefined) e.push(`turno: con «${famiglie[0]}» non si scrive, il turno è già quello`); } else if (!turno.length) e.push('turno: manca');
  turno.forEach((f, i) => { solo(f, ['scegli', 'volte'], `turno, passo ${i + 1}`); if (f.volte !== 'libere') intero(f.volte, `turno, passo ${i + 1}, volte`, 1, 10); else if (f.scegli?.some?.((a) => ['passa', 'incassa', 'pesca_fila'].includes(a))) e.push(`turno, passo ${i + 1}: «passa», «incassa» e «pesca_fila» non stanno in un passo con volte "libere"`);
    const s = elenco(f.scegli, `turno, passo ${i + 1}`); if (!s.length) e.push(`turno, passo ${i + 1}: niente da scegliere`); for (const a of s) if (!VOCI.azioni.includes(a)) e.push(`turno: l'azione «${a}» non esiste`); });
  const mie = elenco(p.mazzetto?.carte, 'mazzetto.carte');
  const nomi = new Set([...semi, ...[...carte, ...mie].flatMap((c) => [String(c.nome), String(c.seme ?? '')]), ...(m.valori || []).map(String), ...[...carte, ...mie].map((c) => String(c.valore ?? 0)), ...semi.flatMap((s) => (m.valori || []).map((v) => `${s} ${v}`))]);
  const note = p.risorse && typeof p.risorse === 'object' ? p.risorse : {};
  const risorse = (o, dove) => { if (o === undefined) return; if (!o || typeof o !== 'object' || Array.isArray(o)) { e.push(`${dove}: serve {"risorsa": quante}`); return; } for (const [r, v] of Object.entries(o)) { if (!(r in note)) e.push(`${dove}: la risorsa «${r}» non è in "risorse"`); intero(v, `${dove}.${r}`, 0, 99); } };
  risorse(p.risorse, 'risorse'); risorse(p.rendita, 'rendita'); risorse(p.incasso, 'incasso'); risorse(p.scarto_rende, 'scarto_rende');
  for (const q of ['costi', 'sconti']) for (const [k, v] of Object.entries(p[q] || {})) { if (!nomi.has(k)) e.push(`${q}: nessuna carta, seme o valore si chiama «${k}»`); risorse(v, `${q}.${k}`); }
  for (const c of [...carte, ...mie]) { risorse(c.costo, `carta ${c.nome}, costo`); risorse(c.per_giocare, `carta ${c.nome}, per_giocare`); if (c.per_giocare && !p.mazzetto) e.push(`carta ${c.nome}: "per_giocare" vale solo con "mazzetto"; altrimenti usa "costo"`); }
  for (const c of mie) { solo(c, VOCI.carta, `mazzetto, carta ${c.nome}`); if (!c.nome) e.push('mazzetto.carte: una carta senza nome'); intero(c.valore, `mazzetto, carta ${c.nome}, valore`); intero(c.copie, `mazzetto, carta ${c.nome}, copie`, 1, 30); }
  const usa = (a) => turno.some((f) => f.scegli?.includes?.(a));
  if (usa('incassa') && !p.incasso) e.push('incasso: manca, e un passo del turno usa «incassa»');
  if (usa('compra_fila') && !p.fila) e.push('fila: manca, e un passo del turno usa «compra_fila»');
  if (usa('compra_mercato') !== Boolean(p.mercato)) e.push('mercato: "mercato": true e l\'azione «compra_mercato» vanno insieme');
  if (p.mercato && p.fila) e.push('mercato: con le pile in vendita la fila resta vuota, togli "fila"');
  if (p.mazzetto) {
    solo(p.mazzetto, VOCI.mazzetto, 'mazzetto');
    if (!mie.length) e.push('mazzetto.carte: manca il mazzo di partenza di ognuno');
    if (!p.mano) e.push('mano: con "mazzetto" dice quante carte si pescano a ogni turno');
    if (!usa('compra_fila') && !usa('compra_mercato')) e.push('turno: con "mazzetto" serve un passo «compra_fila» o «compra_mercato»');
    if (!Object.keys(p.poteri || {}).length) e.push('poteri: con "mazzetto" le carte devono dare qualcosa quando si giocano');
  }
  if (p.draft) {
    solo(p.draft, VOCI.draft, 'draft'); intero(p.draft.resto, 'draft.resto', 0, 5);
    if (p.draft.passa !== undefined && !['sinistra', 'destra', 'alterna'].includes(p.draft.passa)) e.push(`draft.passa: «${p.draft.passa}» non esiste`);
    if (!(p.mano > (p.draft.resto || 0))) e.push('mano: nel draft servono le carte da passarsi');
    if (min < 2) e.push('giocatori: nel draft servono almeno 2 giocatori');
    if (p.fila || p.mercato) e.push('draft: «fila» e «mercato» non si usano');
    const mani = Math.max(1, ...elenco(p.fine, 'fine').map((f) => f.round || 0));
    if (quante < max * (p.mano || 0) * mani) e.push(`mazzo: ${quante} carte non bastano per ${mani} mani da ${p.mano} carte in ${max} giocatori`);
  }
  if (p.asta) {
    const a = p.asta, soldi = note[a.moneta];
    solo(a, VOCI.asta, 'asta');
    if (!['rilancio', 'segreta', 'giro'].includes(a.tipo)) e.push('asta.tipo: serve "rilancio", "segreta" o "giro"');
    if (a.apre !== undefined && !['turno', 'vincitore'].includes(a.apre)) e.push(`asta.apre: «${a.apre}» non esiste`);
    intero(a.lotto, 'asta.lotto', 1, 5); intero(a.minimo, 'asta.minimo', 1, 40);
    if (soldi === undefined) e.push('asta.moneta: serve il nome di una risorsa di "risorse"');
    else if (soldi > 40) e.push('asta: si parte al massimo con 40, le offerte sono un bottone per numero');
    else if (!(soldi + (p.rendita?.[a.moneta] || 0) >= (a.minimo ?? 1))) e.push('asta: con quello che si ha all\'inizio nessuno può offrire');
    if (min < 2) e.push('giocatori: nelle aste servono almeno 2 giocatori');
    if (quante < (a.lotto ?? 1)) e.push('mazzo: non basta nemmeno per la prima asta');
    for (const q of ['mano', 'fila', 'mercato', 'incasso', 'costi', 'sconti', 'scarto_rende']) if (p[q] !== undefined) e.push(`asta: «${q}» non si usa`);
    if (carte.some((c) => c.costo)) e.push('asta: le carte non hanno un costo, il prezzo è l\'offerta');
    if (elenco(p.fine, 'fine').some((f) => f.fine_giro)) e.push('fine: con le aste «fine_giro» non si usa');
    if (elenco(p.punti, 'punti').some((r) => r.mano !== undefined)) e.push('punti: con le aste non c\'è una mano');
  }
  if (p.prese) {
    const r = p.prese, d = r.distribuisci, pr = r.promessa;
    solo(r, VOCI.prese, 'prese');
    if (min < 2) e.push('giocatori: con le prese servono almeno 2 giocatori');
    if (r.obbligo !== undefined && !['seme', 'seme_poi_briscola', 'nessuno'].includes(r.obbligo)) e.push(`prese.obbligo: «${r.obbligo}» non esiste`);
    if (r.briscola !== undefined && r.briscola !== 'scoperta' && !semi.includes(r.briscola)) e.push(`prese.briscola: «${r.briscola}» non è un seme (senza briscola, togli la voce)`);
    for (const q of ['vince_sempre', 'perde_sempre']) for (const k of elenco(r[q], `prese.${q}`)) if (!nomi.has(String(k))) e.push(`prese.${q}: nessuna carta si chiama «${k}»`);
    if (r.forza !== undefined) for (const v of new Set([...(m.valori || []), ...carte.filter((c) => c.seme).map((c) => c.valore ?? 0)])) if (!elenco(r.forza, 'prese.forza').includes(v)) e.push(`prese.forza: manca il valore ${v}`);
    if (Array.isArray(d)) { if (!d.length) e.push('prese.distribuisci: elenco vuoto'); for (const v of d) { intero(v, 'prese.distribuisci', 1, 60); if (v * max + (r.briscola === 'scoperta' && r.pesca ? 1 : 0) > quante) e.push(`prese.distribuisci: ${v} carte a testa in ${max} giocatori, ma il mazzo ne ha ${quante}`); } }
    else if (d !== undefined && d !== 'tutte') e.push('prese.distribuisci: serve "tutte" o un elenco di numeri');
    else if (d === undefined && !p.mano) e.push('mano: quante carte a testa?');
    if (r.pesca) for (let n = min; n <= Math.min(max, 8); n++) if (d !== undefined || (quante - n * (p.mano || 0)) % n) { e.push(d !== undefined ? 'prese.pesca: si usa con "mano", non con "distribuisci"' : `prese.pesca: in ${n} giocatori le ${quante} carte non si dividono in parti uguali`); break; }
    if (pr !== undefined) { solo(pr, VOCI.promessa, 'prese.promessa'); for (const q of ['giusta', 'per_presa', 'scarto']) intero(pr[q], `prese.promessa.${q}`); if (r.pesca) e.push('prese.promessa: con "pesca" non si può'); }
    for (const q of ['poteri', 'fila', 'mercato', 'risorse', 'costi']) if (p[q] !== undefined) e.push(`prese: «${q}» non si usa`);
    if (elenco(p.fine, 'fine').some((f) => f.mazzo_vuoto || f.davanti)) e.push('fine: con le prese si usano solo round (mani giocate) e punti');
  }
  for (const [k, l] of Object.entries(p.poteri || {})) {
    if (!nomi.has(k)) e.push(`poteri: nessuna carta, seme o valore si chiama «${k}»`);
    for (const x of elenco(l, `poteri.${k}`)) { solo(x, VOCI.effetti, `poteri.${k}`); if (x.da !== undefined && !VOCI.da.includes(x.da)) e.push(`poteri.${k}: «${x.da}» non esiste`); for (const q of ['pesca', 'ruba', 'scartano', 'colpisce', 'scarti', 'elimina']) intero(x[q], `poteri.${k}.${q}`, 0, 20); intero(x.punti, `poteri.${k}.punti`); risorse(x.prendi, `poteri.${k}.prendi`);
      if (x.da === 'scelto' && !x.ruba && !x.scartano && !x.colpisce) e.push(`poteri.${k}: "da": "scelto" vuole ruba, scartano o colpisce`);
      if (p.draft || p.asta) for (const q of Object.keys(x)) if (!['punti', 'prendi', 'colpisce', 'da'].includes(q) || x[q] === 'scelto') e.push(`poteri.${k}: ${p.asta ? 'nelle aste' : 'nel draft'} «${q === 'da' ? 'da: scelto' : q}» non si può`); }
  }
  const fine = elenco(p.fine, 'fine');
  if (!fine.length && !Array.isArray(p.prese?.distribuisci)) e.push('fine: manca');
  for (const f of fine) controllaFine(f, solo, intero, e);
  for (const f of fine) {
    if ((f.pile_vuote || f.pila) && !p.mercato) e.push('fine: «pile_vuote» e «pila» vogliono "mercato": true');
    if (f.mazzo_vuoto && p.mercato) e.push('fine: con "mercato" il mazzo è sempre vuoto, usa «pile_vuote», «pila» o «round»');
    if (f.davanti && p.mazzetto) e.push('fine: con "mazzetto" le carte davanti tornano negli scarti, usa «round», «pila» o «punti»');
    if (f.pila && !carte.some((c) => c.nome === f.pila)) e.push(`fine.pila: nessuna carta si chiama «${f.pila}»`);
  }
  const punti = elenco(p.punti, 'punti');
  if (!punti.length && !p.prese?.promessa) e.push('punti: manca');
  for (const r of punti) {
    solo(r, VOCI.punti, 'punti');
    if (r.gruppo !== undefined && (!VOCI.gruppi.includes(r.gruppo) || !(r.quanti >= 1))) e.push(`punti: gruppo «${r.gruppo}» senza "quanti" o inesistente`);
    for (const q of ['seme', 'maggioranza']) if (r[q] !== undefined && !nomi.has(r[q])) e.push(`punti: il seme «${r[q]}» non esiste`);
    for (const q of ['punti', 'mano', 'scala', 'quanti', 'valore', 'prese', 'ultima_presa']) intero(r[q], `punti.${q}`);
    intero(r.ogni, 'punti.ogni', 1);
    if (r.carta !== undefined && !nomi.has(r.carta)) e.push(`punti: nessuna carta si chiama «${r.carta}»`);
    if (r.valore !== undefined && !nomi.has(String(r.valore))) e.push(`punti: nessuna carta vale ${r.valore}`);
    if (r.risorsa !== undefined && !(r.risorsa in note)) e.push(`punti: la risorsa «${r.risorsa}» non è in "risorse"`);
    if ((r.prese !== undefined || r.ultima_presa !== undefined) && !p.prese) e.push('punti: «prese» e «ultima_presa» vogliono la voce "prese"');
  }
  for (const r of elenco(p.pareggio, 'pareggio')) if (!VOCI.pareggio.includes(r)) e.push(`pareggio: «${r}» non esiste`);
  return e;
}

function controllaFine(f, solo, intero, e) {
  solo(f, VOCI.fine, 'fine');
  for (const q of ['davanti', 'round', 'pile_vuote']) intero(f[q], `fine.${q}`, 1);
  intero(f.punti, 'fine.punti', -99999, 99999);
  if (f.punti === 0) e.push('fine.punti: non può essere 0');
  if (Object.keys(f).every((k) => k === 'fine_giro')) e.push('fine: una condizione vuota');
}

/** I giochi di dadi: una scheda di combinazioni oppure "tenta la sorte". */
function controllaDadi(p) {
  const e = [], solo = (o, ammesse, dove) => { for (const k of Object.keys(o || {})) if (!ammesse.includes(k)) e.push(`${dove}: «${k}» non esiste`); };
  const intero = (v, dove, min, max, serve) => { if (v === undefined ? serve : !(Number.isInteger(v) && v >= min && v <= max)) e.push(`${dove}: serve un numero intero tra ${min} e ${max}`); };
  const elenco = (v, dove) => { if (Array.isArray(v)) return v; e.push(`${dove}: deve essere un elenco`); return []; };
  const d = p.dadi, facce = d.facce ?? 6, quanti = d.quanti ?? 5, [min, max] = p.giocatori || [2, 4];
  for (const k of ['mazzo', 'mano', 'fila', 'turno', 'poteri', 'punti', 'pareggio', 'risorse', 'rendita', 'incasso', 'costi', 'sconti', 'scarto_rende', 'mercato']) if (p[k] !== undefined) e.push(`dadi: «${k}» non si usa`);
  if (!(Number.isInteger(min) && Number.isInteger(max) && min >= 1 && max >= min && max <= 8)) e.push('giocatori: serve [minimo, massimo]');
  solo(d, VOCI.dadi, 'dadi'); intero(d.quanti, 'dadi.quanti', 1, 8, true); intero(d.facce, 'dadi.facce', 2, 20); intero(d.lanci, 'dadi.lanci', 1, 10);
  if (Boolean(d.scheda) === Boolean(d.sorte)) return [...e, 'dadi: serve "scheda" oppure "sorte", una sola delle due'];
  const combinazione = (c, dove, liste) => {
    solo(c, VOCI.casella, dove);
    if (['faccia', 'uguali', 'gruppi', 'scala'].filter((k) => c[k] !== undefined).length > 1) e.push(`${dove}: una sola tra faccia, uguali, gruppi e scala`);
    intero(c.faccia, `${dove}, faccia`, 1, facce); intero(c.uguali, `${dove}, uguali`, 2, quanti); intero(c.scala, `${dove}, scala`, 2, Math.min(facce, quanti));
    if (c.gruppi !== undefined) { const g = elenco(c.gruppi, `${dove}, gruppi`); for (const q of g) intero(q, `${dove}, gruppi`, 1, quanti); if (g.reduce((a, b) => a + b, 0) > quanti) e.push(`${dove}: gruppi più grandi dei dadi`); if (g.some((q, i) => i && q > g[i - 1])) e.push(`${dove}: gruppi dal più grande al più piccolo`); }
    if (liste && Array.isArray(c.punti)) { if (c.uguali === undefined || c.punti.length !== facce) e.push(`${dove}: l'elenco dei punti va con "uguali", un numero per ogni faccia`); for (const v of c.punti) intero(v, `${dove}, punti`, 1, 99999); }
    else if (!(c.punti === 'somma' && !liste) && !(c.punti === undefined && c.faccia !== undefined && !liste)) intero(c.punti, `${dove}, punti`, 1, 99999, true);
  };
  if (d.scheda) {
    const s = elenco(d.scheda, 'dadi.scheda');
    if (!s.length || s.length > 20) e.push('dadi.scheda: da 1 a 20 caselle');
    s.forEach((c, i) => { if (!c.nome) e.push(`dadi.scheda, casella ${i + 1}: senza nome`); combinazione(c, `dadi.scheda, ${c.nome}`, false); });
    if (d.premio !== undefined) { solo(d.premio, VOCI.premio, 'dadi.premio'); intero(d.premio.prime, 'dadi.premio.prime', 1, s.length, true); intero(d.premio.almeno, 'dadi.premio.almeno', 1, 9999, true); intero(d.premio.punti, 'dadi.premio.punti', 1, 9999, true); }
  } else {
    solo(d.sorte, VOCI.sorte, 'dadi.sorte'); intero(d.sorte.minimo, 'dadi.sorte.minimo', 0, 99999);
    if (d.lanci !== undefined || d.premio !== undefined) e.push('dadi: «lanci» e «premio» valgono solo con "scheda"');
    if (Boolean(d.sorte.vale) === Boolean(d.sorte.perde)) e.push('dadi.sorte: serve "perde" oppure "vale", una sola delle due');
    else if (d.sorte.vale) elenco(d.sorte.vale, 'dadi.sorte.vale').forEach((c, i) => { if (c.faccia === undefined && !c.uguali && !c.gruppi && !c.scala) e.push(`dadi.sorte.vale, voce ${i + 1}: serve faccia, uguali, gruppi o scala`); combinazione(c, `dadi.sorte.vale, voce ${i + 1}`, true); });
    else { const l = elenco(d.sorte.perde, 'dadi.sorte.perde'); for (const v of l) intero(v, 'dadi.sorte.perde', 1, facce); if (!l.length || new Set(l).size >= facce) e.push('dadi.sorte.perde: almeno una faccia, non tutte'); }
  }
  const fine = p.fine === undefined ? [] : elenco(p.fine, 'fine');
  if (d.sorte && !fine.some((f) => f.punti || f.round)) e.push('fine: con "sorte" servono i punti da raggiungere o i round');
  for (const f of fine) { controllaFine(f, solo, intero, e); for (const k of Object.keys(f)) if (!['round', 'punti', 'fine_giro'].includes(k)) e.push(`fine: con i dadi «${k}» non si usa`); }
  return e;
}

/** Lavoratori e percorso: le caselle senza misure si dispongono da sole (serpentina o griglia), così l'AI non inventa coordinate.
 *  In un percorso "lunghezza": n crea le caselle che mancano: l'AI scrive solo quelle speciali, con il loro "ordine". */
export function sistemaCaselle(a) {
  const n = a.partita?.tipo === 'percorso' && Number.isInteger(a.partita.lunghezza) && a.partita.lunghezza <= 100 ? a.partita.lunghezza : 0;
  if (n && (a.caselle || []).every((c) => c.ordine >= 1 && c.ordine <= n)) {
    const date = Object.fromEntries((a.caselle || []).map((c) => [c.ordine, c]));
    a.caselle = Array.from({ length: n }, (_, i) => ({ id: `c${i + 1}`, nome: String(i + 1), ordine: i + 1, ...date[i + 1] }));
    delete a.partita.lunghezza;
  }
  const l = (a.caselle || []).filter((c) => (c.contenitore ?? 'tabellone') === 'tabellone');
  if (!l.length || l.some((c) => c.x !== undefined)) return a;
  const percorso = a.partita?.tipo === 'percorso';
  if (percorso) l.sort((p, q) => (p.ordine ?? 0) - (q.ordine ?? 0));
  const colonne = Math.min(l.length, percorso ? 6 : l.length > 9 ? 4 : 3), righe = Math.ceil(l.length / colonne), due = (v) => Math.round(v * 1000) / 1000;
  l.forEach((c, i) => {
    const r = Math.floor(i / colonne), k = i % colonne, col = percorso && r % 2 ? colonne - 1 - k : k;   // il percorso sale dal basso
    Object.assign(c, { forma: c.forma ?? 'rettangolo', x: due((col + 0.5) / colonne), y: due(((percorso ? righe - 1 - r : r) + 0.5) / righe), l: due(0.86 / colonne), h: due(0.8 / righe) });
    if (percorso) c.ordine ??= i + 1;
  });
  return a;
}

/** Gli errori di un gioco a caselle (aspetto con partita e caselle): vuoto se è giocabile. Lo usa chi crea il gioco, non chi lo apre. */
export function controllaCaselle(a) {
  const e = [], p = a?.partita, l = a?.caselle, solo = (o, ammesse, dove) => { for (const k of Object.keys(o || {})) if (!ammesse.includes(k)) e.push(`${dove}: «${k}» non esiste`); };
  const intero = (v, dove, min, max) => { if (v !== undefined && !(Number.isInteger(v) && v >= min && v <= max)) e.push(`${dove}: serve un numero intero tra ${min} e ${max}`); };
  const quante = (o, dove) => { if (o === undefined) return; if (!o || typeof o !== 'object' || Array.isArray(o)) return void e.push(`${dove}: serve {"risorsa": quante}`); for (const [k, v] of Object.entries(o)) intero(v, `${dove}.${k}`, 0, 99); };
  if (!['percorso', 'lavoratori'].includes(p?.tipo)) return ['partita.tipo: serve "percorso" o "lavoratori"'];
  if (!Array.isArray(l) || !l.length) return ['caselle: mancano'];
  const percorso = p.tipo === 'percorso';
  solo(p, ['tipo', 'nome', 'descrizione', 'regole_brevi', 'giocatori', ...(percorso ? ['dadi', 'facce', 'arrivo'] : ['lavoratori', 'round', 'risorse', 'avanzo'])], 'partita');
  const [min, max] = p.giocatori || [2, 4];
  if (!(Number.isInteger(min) && Number.isInteger(max) && min >= 2 && max >= min && max <= 8)) e.push('giocatori: serve [minimo, massimo], da 2 a 8');
  intero(p.dadi, 'dadi', 1, 5); intero(p.facce, 'facce', 2, 20); intero(p.lavoratori, 'lavoratori', 1, 12); intero(p.round, 'round', 1, 30); intero(p.avanzo, 'avanzo', 0, 20); quante(p.risorse, 'risorse');
  if (p.arrivo !== undefined && !['rimbalza', 'fermo'].includes(p.arrivo)) e.push(`arrivo: «${p.arrivo}» non esiste`);
  const ids = l.map((c) => c.id);
  if (ids.some((x) => !x) || new Set(ids).size < ids.length) e.push('caselle: ognuna vuole un "id" diverso');
  for (const c of l) {
    const dove = `casella ${c.nome || c.id}`, z = c.azione || {};
    solo(c, ['id', 'forma', 'x', 'y', 'l', 'h', 'contenitore', 'nome', 'azione', 'colore', ...(percorso ? ['ordine', 'collegamenti'] : ['posti', 'illimitato', 'collegamenti', 'chi', 'una_volta'])], dove);
    solo(z, percorso ? ['muovi', 'fermo', 'ancora'] : ['prendi', 'paga', 'punti'], `${dove}, azione`);
    quante(z.prendi, `${dove}, prendi`); quante(z.paga, `${dove}, paga`); intero(z.punti, `${dove}, punti`, -99, 99); intero(z.muovi, `${dove}, muovi`, -99, 99); intero(z.fermo, `${dove}, fermo`, 1, 5); intero(c.posti, `${dove}, posti`, 1, 20);
    for (const q of ['x', 'y', 'l', 'h']) if (!(c[q] >= 0 && c[q] <= 1)) { e.push(`${dove}: «${q}» fuori dal tabellone`); break; }
    for (const k of c.collegamenti || []) if (!ids.includes(k)) e.push(`${dove}: collegata a «${k}», che non c'è`);
    if (c.chi !== undefined && c.chi !== 'primo') e.push(`${dove}, chi: solo "primo"`);
  }
  if (percorso) {
    if (l.length < 5) e.push('caselle: un percorso ne vuole almeno 5');
    if (l.at(-1).azione && Object.keys(l.at(-1).azione).length) e.push("caselle: l'ultima è il traguardo, senza azione");
  } else {
    if (!l.some((c) => !Object.keys(c.azione?.paga || {}).length)) e.push('caselle: ne serve almeno una che non fa pagare');
    if (!l.some((c) => c.azione?.punti > 0) && p.avanzo === 0) e.push('caselle: nessuna dà punti');
    const date = new Set([...Object.keys(p.risorse || {}).filter((k) => p.risorse[k] > 0), ...l.flatMap((c) => Object.keys(c.azione?.prendi || {}))]);
    for (const c of l) for (const k of Object.keys(c.azione?.paga || {})) if (!date.has(k)) e.push(`casella ${c.nome || c.id}: nessuna casella dà «${k}»`);
  }
  return e;
}

/** 'web' o 'godot', con il motivo. regole: il testo di regole.gd, "" se non c'è. */
export function scegliMotore(aspetto, regole = '') {
  const tipo = aspetto?.partita?.tipo;
  // conta solo la riga di extends: una riga di codice in più vuol dire regole che il motore web non conosce
  const righe = regole.split('\n').map((r) => r.trim()).filter((r) => r && !r.startsWith('#'));
  if (righe.length > 1 || (righe[0] && !/^extends "res:\/\/nucleo\/(caselle|carte_dati)\.gd"$/.test(righe[0]))) return { motore: 'godot', motivo: 'regole scritte in codice' };
  if (tipo === 'carte') { const e = [...chiuse(aspetto.partita), ...controllaTutto(aspetto.partita)]; return e.length ? { motore: 'godot', motivo: e[0] } : { motore: 'web', motivo: 'carte descritte con i dati' }; }
  if ((tipo === 'percorso' || tipo === 'lavoratori') && aspetto.caselle?.length) return { motore: 'web', motivo: 'caselle descritte con i dati' };
  return { motore: 'godot', motivo: tipo ? `il tipo «${tipo}» gira solo su Godot` : 'gioco senza dati di partita' };
}
export const creaRegole = (aspetto) => { const p = aspetto.partita; return new (p.tipo !== 'carte' ? Caselle : p.prese ? Prese : p.draft ? Draft : p.asta ? Aste : p.dadi ? Dadi : Carte)(aspetto); };
