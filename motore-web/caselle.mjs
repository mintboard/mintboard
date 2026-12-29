// Giochi a caselle fatti solo di dati, tipi «percorso» e «lavoratori»: gemello di digital/nucleo/caselle.gd (posa e territori
// restano su Godot). prove/parita.mjs controlla che i due giochino la stessa partita.
const int = (v) => Math.trunc(Number(v) || 0);
const mod = (a, n) => ((a % n) + n) % n;

export const puoPagare = (r, costo) => Object.entries(costo || {}).every(([k, v]) => int(r[k]) >= int(v));
export function azioneTesto(a) {
  if (!a || !Object.keys(a).length) return '';
  const lista = (d) => Object.entries(d).map(([k, v]) => `${int(v)} ${k}`).join(', '), pieno = (d) => d && Object.keys(d).length;
  let t = [pieno(a.paga) && 'paga ' + lista(a.paga), pieno(a.prendi) && 'prendi ' + lista(a.prendi)].filter(Boolean).join(' → ');
  if ('punti' in a) t += (t && ', ') + `${int(a.punti) < 0 ? '' : '+'}${int(a.punti)} punti`;
  if ('muovi' in a) t += (t && ', ') + (int(a.muovi) >= 0 ? `avanti di ${int(a.muovi)}` : `indietro di ${-int(a.muovi)}`);
  if (int(a.fermo)) t += (t && ', ') + (int(a.fermo) === 1 ? 'salti un turno' : `salti ${int(a.fermo)} turni`);
  if (a.ancora) t += (t && ', ') + 'ritiri il dado';
  return t;
}
function applicaAzione(pl, a = {}) {
  for (const [k, v] of Object.entries(a.paga || {})) pl.risorse[k] = int(pl.risorse[k]) - int(v);
  for (const [k, v] of Object.entries(a.prendi || {})) pl.risorse[k] = int(pl.risorse[k]) + int(v);
  if ('punti' in a) pl.punti = int(pl.punti) + int(a.punti);
  return { testo: azioneTesto(a), muovi: int(a.muovi) };
}

export default class Caselle {
  constructor(aspetto) { this.a = aspetto; this.p = aspetto.partita; this.percorso = this.p.tipo === 'percorso'; }
  di_turno(s) { return s.turno; }
  finita(s) { return s.vincitore !== -2; }
  _caselle(dove) {
    return (this.a.caselle || []).filter((c) => { const k = c.contenitore ?? 'tabellone'; return k === dove || (dove === 'tabellone' && !k.startsWith('plancia')); })
      .map((c) => ({ ...structuredClone(c), pezzi: [], posti: c.posti ?? (this.percorso ? 0 : 1), testo: azioneTesto(c.azione) }));
  }
  _lavoratori(g) { return Array.from({ length: int(this.p.lavoratori ?? 2) }, () => ({ forma: 'meeple', giocatore: g })); }
  setup(giocatori) {
    const ris = {};
    for (const [k, v] of Object.entries(this.p.risorse || {})) ris[k] = int(v);
    for (const c of this.a.caselle || []) for (const q of ['prendi', 'paga']) for (const k of Object.keys(c.azione?.[q] || {})) ris[k] ??= 0;
    const s = { giocatori, turno: 0, log: ['Si comincia.'], round: 1, vincitore: -2, passato: giocatori.map(() => false), caselle: this._caselle('tabellone'),
      plance: giocatori.map((_, g) => ({ risorse: { ...ris }, punti: 0, pezzi: this.percorso ? [] : this._lavoratori(g), caselle: this._caselle('plancia') })) };
    if (this.percorso) {
      s.pedine = giocatori.map(() => 0);
      s.dadi = Array.from({ length: int(this.p.dadi ?? 1) }, () => ({ facce: int(this.p.facce ?? 6), valore: 1, colore: '#2A2F36' }));
      const idx = s.caselle.map((_, i) => i);
      s.percorso = s.caselle.some((c) => 'ordine' in c) ? idx.filter((i) => 'ordine' in s.caselle[i]).sort((a, b) => s.caselle[a].ordine - s.caselle[b].ordine) : idx;
      this._pedine(s);
    }
    return s;
  }
  _pedine(s) { for (const c of s.caselle) c.pezzi = []; s.pedine.forEach((p, g) => s.caselle[s.percorso[p]].pezzi.push({ forma: 'pedina', giocatore: g })); }
  _nome(c) { return c.nome || c.testo || (c.ordine !== undefined ? `il ${c.forma ?? 'casella'} ${int(c.ordine)} del percorso` : `un ${c.forma ?? 'casella'}`); }
  mosse(s, g) {
    if (g !== s.turno || this.finita(s)) return [];
    if (this.percorso) return [{ testo: 'Tira il dado', tira: true, zona: 'dadi', indice: 0 }];
    const pl = s.plance[g], out = [];
    const libera = (c) => !(c.chi === 'primo' && c.pezzi.length) && (c.illimitato || c.pezzi.length < int(c.posti)) && !(c.una_volta && (s.usate?.[g] || []).includes(c.id ?? ''));
    if (pl.pezzi.length) for (const [lista, zona, t] of [[s.caselle, 'caselle', 'Meeple su'], [pl.caselle, 'caselle_plancia', 'Meeple sulla tua']])
      lista.forEach((c, i) => { if (int(c.posti) > 0 && libera(c) && puoPagare(pl.risorse, c.azione?.paga)) out.push({ testo: `${t} ${this._nome(c)} (${c.testo})`, zona, indice: i }); });
    return out.length ? out : [{ testo: 'Chiudi il round', passa: true }];
  }
  applica(s, m, caso) {
    const g = s.turno, pl = s.plance[g], nome = s.giocatori[g].nome, n = s.giocatori.length;
    if (m.tira) {
      let v = 0;
      for (const d of s.dadi) v += d.valore = caso.randi_range(1, d.facce);
      const ultima = s.percorso.length - 1;
      let pos = s.pedine[g] + v;
      delete s.salto;
      if (pos > ultima && this.p.arrivo === 'fermo') { s.log.push(`${nome} tira ${v}: serve il numero esatto, resta dov'è.`); return this._turnoPercorso(s, g); }
      if (pos > ultima) pos = this.p.arrivo === 'rimbalza' ? Math.max(0, 2 * ultima - pos) : ultima;
      const c = s.caselle[s.percorso[pos]], e = applicaAzione(pl, c.azione);
      if (e.muovi && pos < ultima) { s.salto = { da: s.percorso[pos] }; pos = Math.max(0, Math.min(ultima, pos + e.muovi)); }
      s.pedine[g] = pos;
      this._pedine(s);
      s.log.push(`${nome} tira ${v} e arriva a ${c.nome ?? ''}${e.testo ? ': ' + e.testo : ''}.`);
      if (pos === ultima) { s.vincitore = g; s.log.push(`${nome} arriva in fondo e vince.`); return; }
      if (int(c.azione?.fermo) > 0) (s.fermi ??= s.giocatori.map(() => 0))[g] = int(c.azione.fermo);
      if (!c.azione?.ancora) this._turnoPercorso(s, g);
      return;
    }
    if (m.passa) { s.passato[g] = true; s.log.push(`${nome} chiude il round.`); }
    else {
      const c = (m.zona === 'caselle' ? s.caselle : pl.caselle)[m.indice];
      c.pezzi.push(pl.pezzi.pop());
      s.usate ??= s.giocatori.map(() => []);
      s.usate[g].push(c.id ?? '');
      const e = applicaAzione(pl, c.azione);
      s.log.push(`${nome} va su ${this._nome(c)}${e.testo ? ': ' + e.testo : ''}.`);
      if (!pl.pezzi.length) s.passato[g] = true;
    }
    for (let k = 1; k <= n; k++) if (!s.passato[(g + k) % n]) { s.turno = (g + k) % n; return; }
    if (s.round >= int(this.p.round ?? 4)) { s.vincitore = this._perPunti(s); s.log.push('Fine della partita.'); return; }
    s.round++;
    delete s.usate;
    for (const c of [...s.caselle, ...s.plance.flatMap((p) => p.caselle)]) c.pezzi = [];
    s.plance.forEach((p, i) => { s.passato[i] = false; p.pezzi = this._lavoratori(i); });
    s.turno = mod(s.round - 1, n);
    s.log.push(`Round ${s.round}: i meeple tornano a casa.`);
  }
  // il turno passa al primo che non deve saltarlo
  _turnoPercorso(s, g) {
    const n = s.giocatori.length;
    s.turno = (g + 1) % n;
    while (s.fermi?.[s.turno] > 0) { s.fermi[s.turno]--; s.log.push(`${s.giocatori[s.turno].nome} salta il turno.`); s.turno = (s.turno + 1) % n; }
  }
  _perPunti(s) { const p = this.punteggi(s), max = Math.max(...p), t = p.filter((x) => x === max); return t.length > 1 ? -1 : p.indexOf(max); }
  punteggi(s) {
    if (this.percorso) return [...s.pedine];
    const ogni = int(this.p.avanzo ?? 3);
    return s.plance.map((pl) => pl.punti + (ogni > 0 ? Math.floor(Object.values(pl.risorse).reduce((a, v) => a + Math.max(0, v), 0) / ogni) : 0));
  }
  vincitore(s) { return s.vincitore; }
  valuta(s, g) { const p = this.punteggi(s); return p[g] - Math.max(0, ...p.filter((_, i) => i !== g)) + 0.2 * Object.values(s.plance[g].risorse).reduce((a, v) => a + v, 0); }
  determinizza(s) { return structuredClone(s); }   // niente di nascosto
}
