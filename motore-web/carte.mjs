// Giochi di carte descritti solo con i dati (aspetto.json: "partita": {"tipo": "carte", …}). Gemello di digital/nucleo/carte_dati.gd:
// ogni modifica va fatta in tutti e due, prove/parita.mjs controlla che giochino la stessa partita. Formato: motore-web/guida-carte.md
// Le famiglie con un turno tutto loro stanno accanto: prese.mjs, draft.mjs, dadi.mjs. Qui: turno a passi, costi, bersagli, mazzo personale.
import { mescola } from './caso.mjs';

export const int = (v) => Math.trunc(Number(v) || 0);
/** I nomi con cui i dati parlano di una carta: il suo nome, il suo seme, il suo valore. */
export const chiavi = (c) => [...new Set([c.titolo, c.seme, String(c.valore)])];
export const costoTesto = (c) => Object.entries(c || {}).map(([k, v]) => `${int(v)} ${k}`).join(', ');
const somma = (o) => Object.values(o || {}).reduce((a, v) => a + int(v), 0);

export default class Carte {
  constructor(aspetto) {
    this.p = aspetto.partita; this.massimo = 1000;   // mosse, contro le partite senza fine
    this.fasi = []; this.libere = [];
    for (const f of this.p.turno || []) for (let k = 0; k < (f.volte === 'libere' ? 1 : int(f.volte ?? 1)); k++) { this.fasi.push(f.scegli); this.libere.push(f.volte === 'libere'); }
  }
  di_turno(s) { return s.turno; }
  finita(s) { return s.finita; }
  _nome(s, g) { return s.giocatori[g].nome; }
  _scrivi(s, t) { s.log.push(t); }

  _carta(c, semi = this.p.mazzo?.semi || {}) {
    const x = { titolo: String(c.nome), seme: String(c.seme ?? ''), valore: int(c.valore), colore: c.colore ?? semi[c.seme] ?? '#8A8F98' };
    for (const q of ['testo', 'immagine', 'costo', 'per_giocare']) if (c[q] !== undefined) x[q] = c[q];
    return this._prezza(x);
  }
  _prezza(x) {
    const k = chiavi(x).find((y) => this.p.costi?.[y]);
    if (!x.costo && k !== undefined) x.costo = this.p.costi[k];
    for (const q of ['costo', 'per_giocare']) if (x[q]) x[q] = Object.fromEntries(Object.entries(x[q]).map(([r, v]) => [r, int(v)]));
    return x;
  }
  _mazzo() {
    const m = this.p.mazzo || {}, out = [], semi = m.semi || {};
    for (const seme of Object.keys(semi)) for (const v of m.valori || []) for (let k = 0; k < int(m.copie ?? 1); k++) out.push(this._prezza({ titolo: `${seme} ${int(v)}`, seme, valore: int(v), colore: semi[seme] }));
    for (const c of m.carte || []) for (let k = 0; k < int(c.copie ?? 1); k++) out.push(this._carta(c));
    return out;
  }
  _iniziali() { return Object.fromEntries(Object.entries(this.p.risorse || {}).map(([k, v]) => [k, int(v)])); }

  setup(giocatori, caso) {
    const vuoti = () => giocatori.map(() => []);
    const s = { giocatori, turno: 0, fase: 0, round: 1, mosse: 0, log: [], mazzo: this._mazzo(), fila: [], scarti: [], mani: vuoti(), davanti: vuoti(), extra: giocatori.map(() => 0), ancora: false, finita: false };
    if (this.p.risorse) s.risorse = giocatori.map(() => this._iniziali());
    this._prepara(s, caso);
    return s;
  }
  _prepara(s, caso) {
    const n = s.giocatori.length;
    if (this.p.mazzetto) {
      s.mazzi = s.giocatori.map(() => (this.p.mazzetto.carte || []).flatMap((c) => Array.from({ length: int(c.copie ?? 1) }, () => this._carta(c))));
      s.scartati = s.giocatori.map(() => []);
      for (const m of s.mazzi) mescola(m, caso);
    }
    if (this.p.mercato) {   // le carte in vendita: una pila scoperta per nome
      s.mercato = [];
      for (const c of s.mazzo) { const x = s.mercato.find((y) => y.titolo === c.titolo); if (x) x.copie++; else s.mercato.push({ ...c, copie: 1 }); }
      s.mazzo = [];
    }
    mescola(s.mazzo, caso);
    for (let k = 0; k < int(this.p.mano); k++) for (let g = 0; g < n; g++) this._pesca(s, g, caso);
    for (let k = 0; k < int(this.p.fila); k++) if (s.mazzo.length) s.fila.push(s.mazzo.pop());
    this._scrivi(s, 'Si comincia.');
    this._rendita(s, 0);
    this._salta(s, caso);
  }

  /* costi: una carta di "sconti" davanti a te vale come risorsa a ogni pagamento, senza consumarsi */
  _daPagare(s, g, costo) {
    const c = { ...costo };
    for (const x of this.p.sconti ? s.davanti[g] : []) for (const k of chiavi(x)) for (const [r, v] of Object.entries(this.p.sconti[k] || {})) if (c[r]) c[r] = Math.max(0, c[r] - int(v));
    return c;
  }
  _puo(s, g, costo) { return Object.entries(this._daPagare(s, g, costo)).every(([r, v]) => (s.risorse?.[g][r] ?? 0) >= v); }
  _paga(s, g, costo) { for (const [r, v] of Object.entries(this._daPagare(s, g, costo))) if (v) s.risorse[g][r] -= v; }
  _prendi(s, g, che) { for (const [r, v] of Object.entries(che || {})) s.risorse[g][r] = (s.risorse[g][r] ?? 0) + int(v); }
  _rendita(s, g) { if (this.p.rendita) this._prendi(s, g, this.p.rendita); }
  _prezzoGioco(c) { return this.p.mazzetto ? c.per_giocare : c.costo; }
  _prezzoCompra(c) { return this.p.risorse && 'acquisti' in this.p.risorse ? { ...c.costo, acquisti: 1 } : c.costo; }

  _effetti(c) { return chiavi(c).flatMap((k) => this.p.poteri?.[k] || []); }
  _soloRisorse(c) { const e = this._effetti(c); return e.length > 0 && !c.per_giocare && e.every((x) => Object.keys(x).join() === 'prendi'); }

  mosse(s, g) { return g !== s.turno || s.finita ? [] : this._opzioni(s, g); }
  _opzioni(s, g) {
    const x = s.scelte?.[0], out = [], mano = s.mani[g];
    if (x) {
      if (x.tipo === 'bersaglio') for (const h of this._bersagli(s, g, x.effetto)) out.push({ testo: this._testoBersaglio(s, h, x.effetto), azione: 'bersaglio', chi: h });
      else {
        mano.forEach((c, i) => out.push({ testo: `${x.tipo === 'elimina' ? 'Elimina' : 'Scarta'} ${c.titolo}`, azione: x.tipo, zona: 'mano', indice: i }));
        if (x.tipo === 'elimina' && out.length) out.push({ testo: 'Non eliminare', azione: 'passa' });
      }
      return out;
    }
    for (const a of this.fasi[s.fase] || []) {
      if (a === 'pesca_mazzo' && (s.mazzo.length || s.mazzi && s.mazzi[g].length + s.scartati[g].length)) out.push({ testo: 'Pesca dal mazzo', azione: a, zona: 'mazzo', indice: 0 });
      else if (a === 'pesca_fila') s.fila.forEach((c, i) => out.push({ testo: `Prendi ${c.titolo}`, azione: a, zona: 'fila', indice: i }));
      else if (a === 'gioca') {
        // con il mazzo personale le carte senza poteri (quelle che danno solo punti) non si giocano
        if (s.mazzi && mano.filter((c) => this._soloRisorse(c)).length > 1) out.push({ testo: 'Gioca tutte le risorse', azione: 'gioca_tutte' });
        mano.forEach((c, i) => { if (this._puo(s, g, this._prezzoGioco(c)) && (!s.mazzi || this._effetti(c).length)) out.push({ testo: `Gioca ${c.titolo}`, azione: a, zona: 'mano', indice: i }); });
      } else if (a === 'scarta') mano.forEach((c, i) => out.push({ testo: `Scarta ${c.titolo}`, azione: a, zona: 'mano', indice: i }));
      else if (a === 'compra_fila' || a === 'compra_mercato') {
        const zona = a.slice(7);
        s[zona].forEach((c, i) => { if (c.copie !== 0 && this._puo(s, g, this._prezzoCompra(c))) out.push({ testo: `Compra ${c.titolo}${c.costo ? ` (${costoTesto(c.costo)})` : ''}`, azione: a, zona, indice: i }); });
      } else if (a === 'incassa') out.push({ testo: `Incassa ${costoTesto(this.p.incasso)}`, azione: a });
      else if (a === 'passa') out.push({ testo: 'Passa', azione: a });
    }
    if (this.libere[s.fase] && out.length) out.push({ testo: 'Finisci', azione: 'fine' });
    return out;
  }

  applica(s, m, caso) {
    const g = s.turno, i = int(m.indice), nome = this._nome(s, g);
    s.mosse++;
    if (s.scelte?.length) { this._risolvi(s, g, m, caso); return this._salta(s, caso); }
    if (m.azione === 'pesca_mazzo') { this._pesca(s, g, caso); this._scrivi(s, `${nome} pesca dal mazzo.`); }
    else if (m.azione === 'pesca_fila') {
      const [c] = s.fila.splice(i, 1);
      s.mani[g].push(c);
      if (s.mazzo.length) s.fila.splice(i, 0, s.mazzo.pop());
      this._scrivi(s, `${nome} prende ${c.titolo}.`);
    } else if (m.azione === 'gioca') this._gioca(s, g, i, caso);
    else if (m.azione === 'gioca_tutte') { for (let k = s.mani[g].length - 1; k >= 0; k--) if (this._soloRisorse(s.mani[g][k])) this._gioca(s, g, k, caso); }
    else if (m.azione === 'scarta') {
      const [c] = s.mani[g].splice(i, 1);
      (s.scartati?.[g] ?? s.scarti).push(c);
      this._scrivi(s, `${nome} scarta ${c.titolo}.`);
      if (this.p.scarto_rende) this._prendi(s, g, this.p.scarto_rende);
    } else if (m.azione === 'compra_fila' || m.azione === 'compra_mercato') {
      let c;
      if (m.azione === 'compra_fila') { [c] = s.fila.splice(i, 1); if (s.mazzo.length) s.fila.splice(i, 0, s.mazzo.pop()); }
      else { s.mercato[i].copie--; c = { ...s.mercato[i] }; delete c.copie; }
      this._paga(s, g, this._prezzoCompra(c));
      this._scrivi(s, `${nome} compra ${c.titolo}.`);
      if (s.mazzi) s.scartati[g].push(c); else { s.davanti[g].push(c); this._poteri(s, g, c, caso); }
    } else if (m.azione === 'incassa') { this._prendi(s, g, this.p.incasso); this._scrivi(s, `${nome} incassa ${costoTesto(this.p.incasso)}.`); }
    else if (m.azione !== 'fine') this._scrivi(s, `${nome} passa.`);
    if (!this.libere[s.fase] || m.azione === 'fine') s.fase++;
    this._salta(s, caso);
  }
  _gioca(s, g, i, caso) {
    const [c] = s.mani[g].splice(i, 1);
    this._paga(s, g, this._prezzoGioco(c));
    s.davanti[g].push(c);
    this._scrivi(s, `${this._nome(s, g)} gioca ${c.titolo}.`);
    this._poteri(s, g, c, caso);
  }

  // passa alla prima fase in cui si può fare qualcosa; a fine turno guarda se la partita è finita
  _salta(s, caso) {
    const n = s.giocatori.length;
    while (s.scelte?.length) { if (this._opzioni(s, s.turno).length) return; s.scelte.shift(); }
    for (let k = 0; k <= n * (this.fasi.length + 1) * (this.p.rendita ? 20 : 1); k++) {
      if (s.fase >= this.fasi.length) {
        if (s.mazzi) this._ripulisci(s, s.turno, caso);
        if (!s.ancora) { s.turno = (s.turno + 1) % n; if (s.turno === 0) s.round++; }
        s.ancora = false;
        s.fase = 0;
        if (this._fine(s)) return this._chiudi(s);
        this._rendita(s, s.turno);
      }
      if (this._opzioni(s, s.turno).length) return;
      s.fase++;
    }
    this._chiudi(s);   // nessuno può più fare niente
  }
  // mazzo personale, a fine turno: carte giocate e mano negli scarti, risorse da capo, mano nuova
  _ripulisci(s, g, caso) {
    s.scartati[g].push(...s.davanti[g], ...s.mani[g]);
    s.davanti[g] = []; s.mani[g] = [];
    if (s.risorse) s.risorse[g] = this._iniziali();
    for (let k = 0; k < int(this.p.mano); k++) this._pesca(s, g, caso);
  }
  _chiudi(s) { s.finita = true; this._scrivi(s, 'Fine della partita.'); }
  _fine(s) {
    if (s.mosse >= this.massimo) return true;
    return (this.p.fine || []).some((f) => (!f.fine_giro || s.turno === 0) && ((f.mazzo_vuoto && !s.mazzo.length) || (f.davanti && s.davanti.some((d) => d.length >= int(f.davanti)))
      || (f.round && s.round > int(f.round)) || (f.punti && this.punteggi(s).some((x) => (f.punti > 0 ? x >= int(f.punti) : x <= int(f.punti))))
      || (f.pile_vuote && (s.mercato || []).filter((c) => !c.copie).length >= int(f.pile_vuote)) || (f.pila && (s.mercato || []).some((c) => c.titolo === f.pila && !c.copie))));
  }

  _pesca(s, g, caso) {
    if (s.mazzi) {
      if (!s.mazzi[g].length) { s.mazzi[g] = s.scartati[g]; s.scartati[g] = []; mescola(s.mazzi[g], caso); }
      if (s.mazzi[g].length) s.mani[g].push(s.mazzi[g].pop());
    } else if (s.mazzo.length) s.mani[g].push(s.mazzo.pop());
  }
  _poteri(s, g, c, caso) { for (const e of this._effetti(c)) this._effetto(s, g, e, caso); }
  _altri(s, g) { return s.giocatori.map((_, i) => (g + i) % s.giocatori.length).slice(1); }
  _effetto(s, g, e, caso) {
    for (let k = 0; k < int(e.pesca); k++) this._pesca(s, g, caso);
    if (e.prendi) this._prendi(s, g, e.prendi);
    if (e.da === 'scelto') {   // un solo bersaglio possibile: niente domanda
      const chi = this._bersagli(s, g, e);
      if (chi.length === 1) this._colpo(s, g, chi[0], e, caso);
      else if (chi.length) (s.scelte ??= []).push({ tipo: 'bersaglio', effetto: Object.fromEntries(['ruba', 'scartano', 'colpisce'].filter((q) => e[q]).map((q) => [q, int(e[q])])) });
    } else {
      const altri = this._altri(s, g);
      let da = e.ruba || e.colpisce ? altri : [];
      if (!da.length) ; else if (e.da === 'prossimo') da = da.slice(0, 1);
      else if (e.da !== 'tutti' && !(e.colpisce && !e.da)) { const max = Math.max(...da.map((x) => s.mani[x].length)); da = [da.find((x) => s.mani[x].length === max)]; }
      for (const x of da) this._colpo(s, g, x, { ruba: e.ruba, colpisce: e.colpisce }, caso);
      if (e.scartano) for (const x of altri) this._colpo(s, g, x, { scartano: e.scartano }, caso);
    }
    for (const q of ['scarti', 'elimina']) for (let k = 0; k < int(e[q]); k++) (s.scelte ??= []).push({ tipo: q });
    s.extra[g] += int(e.punti);
    if (e.ancora) s.ancora = true;
  }
  _bersagli(s, g, e) { return this._altri(s, g).filter((x) => e.colpisce || s.mani[x].length); }
  _testoBersaglio(s, x, e) {
    const n = this._nome(s, x);
    return [e.ruba && `Ruba ${e.ruba} a ${n}`, e.scartano && `${n} scarta ${e.scartano}`, e.colpisce && `Togli ${e.colpisce} ${e.colpisce === 1 ? 'punto' : 'punti'} a ${n}`].filter(Boolean).join(', ');
  }
  _colpo(s, g, x, e, caso) {
    for (let k = 0; k < int(e.ruba); k++) if (s.mani[x].length) {
      s.mani[g].push(s.mani[x].splice(caso.randi_range(0, s.mani[x].length - 1), 1)[0]);
      this._scrivi(s, `${this._nome(s, g)} ruba una carta a ${this._nome(s, x)}.`);
    }
    for (let k = 0; k < int(e.scartano); k++) if (s.mani[x].length) (s.scartati?.[x] ?? s.scarti).push(s.mani[x].splice(caso.randi_range(0, s.mani[x].length - 1), 1)[0]);
    if (e.colpisce) { s.extra[x] -= int(e.colpisce); this._scrivi(s, `${this._nome(s, g)} toglie ${int(e.colpisce)} a ${this._nome(s, x)}.`); }
  }
  _risolvi(s, g, m, caso) {
    const x = s.scelte.shift();
    if (m.azione === 'bersaglio') return this._colpo(s, g, m.chi, x.effetto, caso);
    if (m.azione === 'passa') return;
    const [c] = s.mani[g].splice(int(m.indice), 1);
    (x.tipo === 'scarti' && s.scartati?.[g] || s.scarti).push(c);
    this._scrivi(s, `${this._nome(s, g)} ${x.tipo === 'scarti' ? 'scarta' : 'elimina'} ${c.titolo}.`);
  }

  /** Le carte che danno punti: quelle davanti; con il mazzo personale tutte le proprie. */
  _contate(s, g) { return s.mazzi ? [...s.mazzi[g], ...s.scartati[g], ...s.mani[g], ...s.davanti[g]] : s.davanti[g]; }
  punteggi(s) {
    const tutte = s.giocatori.map((_, g) => this._contate(s, g));
    return tutte.map((d, g) => {
      let t = s.extra[g];
      for (const r of this.p.punti || []) {
        const p = int(r.punti);
        if (r.valori) t += d.reduce((a, c) => a + c.valore, 0);
        else if (r.mano) t += int(r.mano) * s.mani[g].length;
        else if (r.seme) t += p * d.filter((c) => c.seme === r.seme).length;
        else if (r.valore !== undefined) t += p * d.filter((c) => c.valore === int(r.valore)).length;
        else if (r.carta) t += p * d.filter((c) => c.titolo === r.carta).length;
        else if (r.risorsa) t += p * Math.floor((s.risorse?.[g][r.risorsa] ?? 0) / int(r.ogni ?? 1));
        else if (r.maggioranza) {
          const n = tutte.map((x) => x.filter((c) => c.seme === r.maggioranza).length), max = Math.max(...n);
          if (max > 0 && n[g] === max && n.filter((x) => x === max).length === 1) t += p;
        } else if (r.scala) t += p * this._scale(d, int(r.scala));
        else if (r.gruppo) t += p * this._gruppi(d, r.gruppo, int(r.quanti));
      }
      return t;
    });
  }
  // una carta senza seme o senza valore (0) non fa gruppo
  _conta(d, chiave) { const n = {}; for (const c of d) { const k = chiave(c); if (k) n[k] = (n[k] || 0) + 1; } return Object.values(n); }
  _gruppi(d, tipo, q) {
    if (q < 1) return 0;
    if (tipo === 'semi_diversi') {
      let n = this._conta(d, (c) => c.seme), out = 0;
      for (;;) { n = n.filter((x) => x > 0).sort((a, b) => b - a); if (n.length < q) return out; for (let i = 0; i < q; i++) n[i]--; out++; }
    }
    const k = { stesso_seme: (c) => c.seme, stesso_valore: (c) => c.valore, uguali: (c) => c.titolo }[tipo];
    return k ? this._conta(d, k).reduce((a, x) => a + Math.floor(x / q), 0) : 0;
  }
  _scale(d, q) {
    if (q < 1) return 0;
    let out = 0;
    for (const seme of new Set(d.map((c) => c.seme).filter(Boolean))) {
      const v = [...new Set(d.filter((c) => c.seme === seme).map((c) => c.valore))].sort((a, b) => a - b);
      let lung = 0;
      v.forEach((x, i) => { lung = i && x === v[i - 1] + 1 ? lung + 1 : 1; if (lung === q) { out++; lung = 0; v[i] = -999; } });
    }
    return out;
  }

  vincitore(s) {
    const p = this.punteggi(s), max = Math.max(...p);
    let in_testa = p.map((_, g) => g).filter((g) => p[g] === max);
    for (const r of this.p.pareggio || []) {
      const v = in_testa.map((g) => (r === 'meno_mano' ? -s.mani[g].length : r === 'piu_davanti' ? s.davanti[g].length : 0)), m = Math.max(...v);
      in_testa = in_testa.filter((_, i) => v[i] === m);
    }
    return in_testa.length === 1 ? in_testa[0] : -1;
  }
  valuta(s, g) {
    const p = this.punteggi(s);
    let v = p[g] - Math.max(0, ...p.filter((_, i) => i !== g)) + 0.3 * s.mani[g].length;
    if (s.mazzi) v += s.finita ? 0 : 0.2 * this._contate(s, g).reduce((a, c) => a + somma(c.costo), 0);   // un mazzo più ricco promette punti
    else if (s.risorse) v += 0.2 * somma(s.risorse[g]);
    return v;
  }

  // per l'avversario artificiale: le carte che g non vede si rimescolano
  determinizza(st, g, caso) {
    const s = structuredClone(st);
    if (s.mazzi) {   // di ognuno si sa quali carte ha, non in che ordine
      s.mani.forEach((m, i) => { const p = i === g ? s.mazzi[i] : [...s.mazzi[i], ...m]; mescola(p, caso); if (i !== g) s.mani[i] = p.splice(0, m.length); s.mazzi[i] = p; });
      mescola(s.mazzo, caso);
      return s;
    }
    const ignote = [...s.mazzo], quante = s.mani.map((m) => m.length);
    s.mani.forEach((m, i) => { if (i !== g) ignote.push(...m); });
    mescola(ignote, caso);
    s.mani.forEach((_, i) => { if (i !== g) s.mani[i] = ignote.splice(0, quante[i]); });
    s.mazzo = ignote;
    return s;
  }

  /** Le mosse che un avversario sensato prende in considerazione. Con il mazzo personale: prima si gioca tutto, poi si compra il meglio. */
  mosse_ia(s, g) {
    const l = this.mosse(s, g);
    if (!s.mazzi || l.length < 2) return l;
    const per = (f) => { const v = l.map(f), max = Math.max(...v); return l.filter((_, i) => v[i] === max && max > -99).slice(0, 1); };
    const mano = (m) => s.mani[g][m.indice];
    if (s.scelte?.[0]?.tipo === 'elimina') return per((m) => (m.azione === 'passa' ? -0.5 : -somma(mano(m).costo) - (this._effetti(mano(m)).length ? 0.4 : 0)));
    if (s.scelte?.length) return l;
    const tutte = l.filter((m) => m.azione === 'gioca_tutte');
    if (tutte.length) return tutte;
    if (l.some((m) => m.azione === 'gioca')) return per((m) => (m.azione !== 'gioca' ? -99 : Math.max(...this._effetti(mano(m)).map((e) => (e.prendi?.azioni ? 3 : e.pesca ? 2 : 1)))));
    const compra = l.filter((m) => m.azione.startsWith('compra'));
    if (!compra.length) return l;
    const che = (m) => s[m.zona][m.indice], vendita = [...(s.mercato || []), ...s.fila].filter((c) => c.copie !== 0);
    const caro = Math.max(...vendita.map((c) => somma(c.costo)));
    const buone = compra.filter((m) => this._effetti(che(m)).length ? somma(che(m).costo) > 0 : somma(che(m).costo) === caro || this._tardi(s));
    const top = Math.max(0, ...buone.map((m) => somma(che(m).costo)));
    const scelte = buone.filter((m) => somma(che(m).costo) >= top - 1);
    return scelte.length ? scelte : l.filter((m) => m.azione === 'fine' || m.azione === 'passa').slice(0, 1).concat(l).slice(0, 1);
  }
  _tardi(s) {
    const n = s.giocatori.length;
    return (this.p.fine || []).some((f) => (f.round && s.round > int(f.round) - 3) || (f.pila && (s.mercato || []).some((c) => c.titolo === f.pila && c.copie <= n + 1))
      || (f.pile_vuote && (s.mercato || []).filter((c) => c.copie < 2).length >= int(f.pile_vuote) - 1) || (f.mazzo_vuoto && s.mazzo.length < 4 * n));
  }
}
