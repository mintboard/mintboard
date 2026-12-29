// Giochi di draft a dati ("partita.draft"): ognuno sceglie in segreto una carta, si scoprono insieme, le mani girano.
// Gemello di digital/nucleo/draft_dati.gd. Formato: motore-web/guide/draft.md
import Carte, { int, costoTesto } from './carte.mjs';
import { mescola } from './caso.mjs';

export default class Draft extends Carte {
  constructor(aspetto) { super(aspetto); this.r = this.p.draft; }
  _prepara(s, caso) {
    s.scelta = s.giocatori.map(() => null);
    mescola(s.mazzo, caso);
    this._scrivi(s, 'Si comincia.');
    this._dai(s, caso);
  }
  _dai(s, caso) {
    for (let k = 0; k < int(this.p.mano); k++) for (let g = 0; g < s.giocatori.length; g++) this._pesca(s, g, caso);
    for (let g = 0; g < s.giocatori.length; g++) this._rendita(s, g);
    s.turno = 0;
  }
  _verso(s) { return this.r.passa === 'destra' || (this.r.passa === 'alterna' && s.round % 2 === 0) ? -1 : 1; }

  _opzioni(s, g) {
    const out = [];
    s.mani[g].forEach((c, i) => { if (this._puo(s, g, c.costo)) out.push({ testo: `Tieni ${c.titolo}${c.costo ? ` (${costoTesto(c.costo)})` : ''}`, azione: 'tieni', zona: 'mano', indice: i }); });
    if (this.p.scarto_rende || !out.length) s.mani[g].forEach((c, i) => out.push({ testo: `Scarta ${c.titolo}${this.p.scarto_rende ? `: +${costoTesto(this.p.scarto_rende)}` : ''}`, azione: 'scarta', zona: 'mano', indice: i }));
    return out;
  }
  applica(s, m, caso) {
    const g = s.turno, n = s.giocatori.length;
    s.mosse++;
    s.scelta[g] = { azione: m.azione, indice: int(m.indice) };
    this._scrivi(s, `${this._nome(s, g)} ha scelto.`);
    s.turno = (g + 1) % n;
    if (s.turno) return;
    // si scoprono tutte insieme
    s.scelta.forEach((x, h) => {
      const [c] = s.mani[h].splice(x.indice, 1), tiene = x.azione === 'tieni';
      this._scrivi(s, `${this._nome(s, h)} ${tiene ? 'tiene' : 'scarta'} ${c.titolo}.`);
      if (tiene) { this._paga(s, h, c.costo); s.davanti[h].push(c); this._poteri(s, h, c, caso); }
      else { s.scarti.push(c); if (this.p.scarto_rende) this._prendi(s, h, this.p.scarto_rende); }
    });
    s.scelta = s.scelta.map(() => null);
    const v = this._verso(s), mani = s.mani;
    s.mani = mani.map((_, h) => mani[(h - v + n) % n]);
    if (s.mani[0].length <= int(this.r.resto)) this._fineMano(s, caso);
  }
  _fineMano(s, caso) {
    for (const m of s.mani) s.scarti.push(...m);
    s.mani = s.mani.map(() => []);
    if (this.r.azzera) {   // si segnano i punti e le carte davanti se ne vanno
      s.extra = this.punteggi(s);
      s.scarti.push(...s.davanti.flat());
      s.davanti = s.davanti.map(() => []);
    }
    this._scrivi(s, `Fine della mano ${s.round}.`);
    s.round++;
    if (s.immaginata || this._fine(s) || s.mazzo.length < s.giocatori.length * int(this.p.mano)) return this._chiudi(s);
    this._dai(s, caso);
  }
  determinizza(st, g, caso) {
    const s = super.determinizza(st, g, caso);
    s.scelta.forEach((x, h) => { if (x && h !== g) x.azione = this._puo(s, h, s.mani[h][x.indice].costo) ? 'tieni' : 'scarta'; });   // la scelta degli altri non si conosce
    if (this.r.azzera) s.immaginata = true;
    return s;
  }
}
