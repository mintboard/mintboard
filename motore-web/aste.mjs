// Giochi di aste a dati ("partita.asta"): le carte si vendono a lotti e chi offre di più paga e se le tiene davanti.
// Ancora SENZA gemello in Godot (digital/nucleo): per questo controllaCarte le rifiuta, se non lo si chiede. Formato: motore-web/guide/aste.md
import Carte, { int } from './carte.mjs';
import { mescola } from './caso.mjs';

export default class Aste extends Carte {
  constructor(aspetto) { super(aspetto); this.a = this.p.asta; this.lotto = int(this.a.lotto ?? 1); this.minimo = int(this.a.minimo ?? 1); }
  _soldi(s, g) { return s.risorse[g][this.a.moneta] ?? 0; }
  /** Il meno che si può offrire adesso. */
  _serve(s) { return this.a.tipo === 'segreta' ? this.minimo : Math.max(this.minimo, s.offerta + 1); }

  _prepara(s, caso) {
    mescola(s.mazzo, caso);
    s.apre = 0;
    this._scrivi(s, 'Si comincia.');
    this._lotto(s);
  }
  // un'asta nuova: rendita a tutti, le carte in vendita al centro
  _lotto(s) {
    s.fila = []; s.offerte = s.giocatori.map(() => null); s.fuori = s.giocatori.map(() => false); s.offerta = 0; s.vincente = -1;
    if (this._fine(s) || s.mazzo.length < this.lotto) return this._chiudi(s);
    for (let g = 0; g < s.giocatori.length; g++) this._rendita(s, g);
    for (let k = 0; k < this.lotto; k++) s.fila.push(s.mazzo.pop());
    s.turno = s.apre;
    this._avanza(s);
  }
  // il primo, da s.turno in poi, che ha ancora da dire la sua e può permetterselo; se non c'è, si assegna
  _avanza(s) {
    const n = s.giocatori.length, rilancio = this.a.tipo === 'rilancio';
    for (let k = 0; k < n; k++) {
      const g = (s.turno + k) % n;
      if (rilancio ? s.fuori[g] || g === s.vincente : s.offerte[g] !== null) continue;
      if (this._soldi(s, g) >= this._serve(s)) { s.turno = g; return; }
      if (rilancio) s.fuori[g] = true; else s.offerte[g] = 0;
    }
    this._assegna(s);
  }
  _assegna(s) {
    const n = s.giocatori.length;
    if (this.a.tipo === 'segreta') {
      // a parità vince chi viene prima a partire da chi ha aperto
      for (let k = 0; k < n; k++) { const g = (s.apre + k) % n; if (s.offerte[g] >= this.minimo && s.offerte[g] > s.offerta) { s.offerta = s.offerte[g]; s.vincente = g; } }
      this._scrivi(s, `Offerte: ${s.offerte.map((q, g) => `${this._nome(s, g)} ${q}`).join(', ')}.`);
    }
    const g = s.vincente, carte = s.fila, titoli = carte.map((c) => c.titolo).join(', ');
    s.evento = { carte, chi: g, prezzo: s.offerta };
    s.fila = [];
    if (g < 0) { s.scarti.push(...carte); this._scrivi(s, `Nessuna offerta: ${titoli} si scarta.`); }
    else {
      s.risorse[g][this.a.moneta] -= s.offerta;
      this._scrivi(s, `${this._nome(s, g)} vince ${titoli} per ${s.offerta}.`);
      for (const c of carte) { s.davanti[g].push(c); this._poteri(s, g, c, null); }   // i poteri delle aste non pescano: il caso non serve
    }
    s.apre = this.a.apre === 'vincitore' && g >= 0 ? g : (s.apre + 1) % n;
    s.round++;
    this._lotto(s);
  }

  _opzioni(s, g) {
    const out = [], segreta = this.a.tipo === 'segreta';
    if (segreta) out.push({ testo: 'Non offro', azione: 'passa', quante: 0 });
    for (let q = this._serve(s); q <= this._soldi(s, g); q++) out.push({ testo: `Offri ${q}`, azione: 'offri', quante: q });
    if (!segreta) out.push({ testo: 'Passa', azione: 'passa', quante: 0 });
    return out;
  }
  applica(s, m) {
    const g = s.turno, nome = this._nome(s, g), q = int(m.quante);
    s.mosse++;
    s.evento = null;
    if (this.a.tipo === 'segreta') { s.offerte[g] = m.azione === 'offri' ? q : 0; this._scrivi(s, `${nome} ha deciso.`); }
    else if (m.azione === 'offri') { s.offerte[g] = q; s.offerta = q; s.vincente = g; this._scrivi(s, `${nome} offre ${q}.`); }
    else { s.offerte[g] = 0; s.fuori[g] = true; this._scrivi(s, `${nome} passa.`); }
    s.turno = (g + 1) % s.giocatori.length;
    if (s.mosse >= this.massimo) return this._chiudi(s);
    this._avanza(s);
  }

  // quanto un giocatore sensato arriva a spendere per un lotto: circa il doppio della sua parte, se le aste che restano sono tante
  _tetto(s, g) {
    const round = (this.p.fine || []).find((f) => f.round)?.round, carte = Math.floor(s.mazzo.length / this.lotto) + 1;
    const restano = Math.max(2, Math.min(carte, round ? int(round) - s.round + 1 : carte));
    return Math.max(this.minimo, Math.ceil(2 * this._soldi(s, g) / restano));
  }
  mosse_ia(s, g) {
    const l = this.mosse(s, g);
    if (l.length < 2) return l;
    const tetto = this._tetto(s, g), buone = l.filter((m) => m.quante <= tetto);
    if (this.a.tipo !== 'rilancio') return buone;
    return [...buone.filter((m) => m.azione === 'offri').slice(0, 1), ...l.filter((m) => m.azione === 'passa')];   // a rilancio si sale di uno alla volta
  }
  determinizza(st, g, caso) {
    const s = super.determinizza(st, g, caso);
    // le offerte segrete degli altri non si conoscono
    if (this.a.tipo === 'segreta') s.offerte.forEach((x, h) => { if (x !== null && h !== g) { const q = caso.randi_range(0, Math.min(this._soldi(s, h), this._tetto(s, h))); s.offerte[h] = q >= this.minimo ? q : 0; } });
    return s;
  }
  valuta(s, g) {
    const p = this.punteggi(s);
    return p[g] - Math.max(0, ...p.filter((_, i) => i !== g)) + 0.2 * this._soldi(s, g) + 0.3 * s.davanti[g].length;
  }
}
