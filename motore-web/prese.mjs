// Giochi di prese a dati ("partita.prese"). Gemello di digital/nucleo/prese_dati.gd. Formato: motore-web/guide/prese.md
import Carte, { int, chiavi } from './carte.mjs';
import { mescola } from './caso.mjs';

export default class Prese extends Carte {
  constructor(aspetto) { super(aspetto); this.r = this.p.prese; }
  _prepara(s, caso) {
    const zero = (v) => s.giocatori.map(() => v);
    Object.assign(s, { presa: [], chi: [], prese: zero(0), promesse: zero(-1), apre: 0, ultima: -1, briscola: '', briscola_carta: {} });
    this._scrivi(s, 'Si comincia.');
    this._distribuisci(s, caso);
  }
  _distribuisci(s, caso) {
    const n = s.giocatori.length, d = this.r.distribuisci;
    s.mazzo = this._mazzo();
    mescola(s.mazzo, caso);
    const quante = Array.isArray(d) ? int(d[s.round - 1]) : d === 'tutte' ? Math.floor(s.mazzo.length / n) : int(this.p.mano);
    for (let k = 0; k < quante; k++) for (let g = 0; g < n; g++) this._pesca(s, g, caso);
    s.briscola = this.r.briscola === 'scoperta' ? '' : this.r.briscola || '';
    s.briscola_carta = {};
    if (this.r.briscola === 'scoperta' && s.mazzo.length) {   // va in fondo al mazzo: se si pesca, è l'ultima
      s.briscola_carta = s.mazzo.pop();
      s.mazzo.unshift(s.briscola_carta);
      s.briscola = s.briscola_carta.seme;
    }
    s.turno = s.apre = (s.round - 1) % n;
    this._scrivi(s, `Mano ${s.round}: ${quante} carte a testa${s.briscola ? `, briscola ${s.briscola}` : ', senza briscola'}.`);
  }

  _e(c, elenco) { return chiavi(c).some((k) => (elenco || []).map(String).includes(k)); }
  /** Il seme a cui rispondere: quello della prima carta con un seme; nessuno se prima è uscita una carta che vince sempre. */
  _seme(s) {
    for (const c of s.presa) { if (this._e(c, this.r.vince_sempre)) return ''; if (c.seme && !this._e(c, this.r.perde_sempre)) return c.seme; }
    return '';
  }
  _forza(c) { return this.r.forza ? this.r.forza.map(int).indexOf(c.valore) : c.valore; }
  /** La posizione della carta che vince la presa. */
  _vince(s) {
    const p = s.presa, i = p.findIndex((c) => this._e(c, this.r.vince_sempre));
    if (i >= 0) return i;
    const seme = this._seme(s);
    let v = 0, meglio = -1;
    p.forEach((c, k) => {
      if (this._e(c, this.r.perde_sempre) || !c.seme) return;
      const x = c.seme === s.briscola ? 2000 + this._forza(c) : c.seme === seme ? 1000 + this._forza(c) : -1;
      if (x > meglio) { meglio = x; v = k; }
    });
    return v;
  }

  _opzioni(s, g) {
    const mano = s.mani[g], pr = this.r.promessa;
    if (pr && s.promesse[g] < 0) {
      const altre = s.promesse.filter((_, i) => i !== g), vietata = pr.ultimo_vincolato && altre.every((x) => x >= 0) ? mano.length - altre.reduce((a, b) => a + b, 0) : -1;
      return Array.from({ length: mano.length + 1 }, (_, k) => k).filter((k) => k !== vietata).map((k) => ({ testo: `Prometti ${k}`, azione: 'prometti', quante: k }));
    }
    const seme = this._seme(s), obbligo = this.r.obbligo || 'seme', speciale = (c) => !c.seme || this._e(c, this.r.vince_sempre) || this._e(c, this.r.perde_sempre);
    let ok = () => true;
    if (seme && obbligo !== 'nessuno') {
      const ha = (x) => mano.some((c) => c.seme === x && !speciale(c));
      const deve = ha(seme) ? seme : obbligo === 'seme_poi_briscola' && s.briscola && ha(s.briscola) ? s.briscola : '';
      if (deve) ok = (c) => c.seme === deve || speciale(c);
    }
    return mano.map((c, i) => [c, i]).filter(([c]) => ok(c)).map(([c, i]) => ({ testo: `Gioca ${c.titolo}`, azione: 'gioca', zona: 'mano', indice: i }));
  }

  applica(s, m, caso) {
    const g = s.turno, n = s.giocatori.length;
    s.mosse++;
    delete s.evento;
    s.turno = (g + 1) % n;
    if (m.azione === 'prometti') { s.promesse[g] = int(m.quante); this._scrivi(s, `${this._nome(s, g)} promette ${int(m.quante)}.`); return; }
    const [c] = s.mani[g].splice(int(m.indice), 1);
    s.presa.push(c);
    s.chi.push(g);
    this._scrivi(s, `${this._nome(s, g)} gioca ${c.titolo}.`);
    if (s.presa.length < n) return;
    const w = s.chi[this._vince(s)], t = `${this._nome(s, w)} vince la presa.`;
    this._scrivi(s, t);
    s.evento = { n: s.mosse, testo: t, zona: 'presa', carte: s.presa, chi: s.chi, verso: w };
    s.davanti[w].push(...s.presa);
    s.prese[w]++;
    s.presa = []; s.chi = [];
    if (this.r.pesca) for (let k = 0; k < n; k++) this._pesca(s, (w + k) % n, caso);
    s.turno = s.apre = s.ultima = w;
    if (s.mani.every((x) => !x.length)) this._fineMano(s, caso);
  }

  // fine della mano: si segnano i punti, poi si ridistribuisce tutto il mazzo
  _fineMano(s, caso) {
    const prima = s.extra, p = this.punteggi(s), pr = this.r.promessa;
    s.extra = p.map((x, g) => {
      let t = x;
      for (const r of this.p.punti || []) if (r.ultima_presa && g === s.ultima) t += int(r.ultima_presa);
      if (pr) { const d = Math.abs(s.prese[g] - s.promesse[g]); t += d ? int(pr.scarto) * d : int(pr.giusta) + int(pr.per_presa) * s.prese[g]; }
      return t;
    });
    this._scrivi(s, `Fine della mano: ${s.extra.map((x, g) => `${this._nome(s, g)} ${x - prima[g] < 0 ? '' : '+'}${x - prima[g]}`).join(', ')}.`);
    s.davanti = s.davanti.map(() => []);
    s.prese = s.prese.map(() => 0);
    s.promesse = s.promesse.map(() => -1);
    s.round++;
    const d = this.r.distribuisci;
    if (s.immaginata || (Array.isArray(d) && s.round > d.length) || this._fine(s)) return this._chiudi(s);
    this._distribuisci(s, caso);
  }

  punteggi(s) {
    const per = (this.p.punti || []).reduce((a, r) => a + int(r.prese), 0);
    return super.punteggi(s).map((x, g) => x + per * s.prese[g]);
  }
  // l'avversario ragiona su questa mano sola: le altre sono solo rumore
  determinizza(st, g, caso) {
    const nota = st.briscola_carta.titolo && st.mazzo.length;
    const s = super.determinizza(nota ? { ...st, mazzo: st.mazzo.slice(1) } : st, g, caso);
    if (nota) s.mazzo.unshift(s.briscola_carta);
    s.immaginata = true;
    return s;
  }
}
