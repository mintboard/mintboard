// Giochi di dadi a dati ("partita.dadi"): una scheda di combinazioni, oppure tenta la sorte. Gemello di digital/nucleo/dadi_dati.gd.
// Formato: motore-web/guide/dadi.md
import Carte, { int } from './carte.mjs';

export default class Dadi extends Carte {
  constructor(aspetto) { super(aspetto); this.r = this.p.dadi; this.f = int(this.r.facce ?? 6); this.n = int(this.r.quanti ?? 5); this.memo = {}; this.massimo = 2500; }
  _prepara(s) {
    s.dadi = Array.from({ length: this.n }, () => ({ facce: this.f, valore: 1, colore: '#F4EFE6', tenuto: false, fuori: false, lancio: 0 }));
    s.ballo = 0;
    if (this.r.scheda) s.schede = s.giocatori.map(() => this.r.scheda.map(() => null));
    this._scrivi(s, 'Si comincia.');
    this._daCapo(s);
  }
  _daCapo(s) { s.tirati = false; s.lanci = int(this.r.lanci ?? 3); for (const d of s.dadi) d.tenuto = d.fuori = false; }

  _conti(v) { const n = Array(this.f + 1).fill(0); for (const x of v) n[x]++; return n; }
  _serie(n) { let m = 0, k = 0; for (let f = 1; f <= this.f; f++) { k = n[f] ? k + 1 : 0; m = Math.max(m, k); } return m; }
  /** I punti di una casella della scheda con questi dadi. */
  _vale(c, v) {
    const n = this._conti(v), tot = v.reduce((a, b) => a + b, 0), ord = n.slice(1).sort((a, b) => b - a);
    if (c.faccia !== undefined) return n[int(c.faccia)] * int(c.punti ?? c.faccia);
    if (c.uguali && ord[0] < int(c.uguali)) return 0;
    if (c.gruppi && !c.gruppi.every((q, i) => (ord[i] ?? 0) >= int(q))) return 0;
    if (c.scala && this._serie(n) < int(c.scala)) return 0;
    return c.punti === 'somma' ? tot : int(c.punti);
  }
  /** Tenta la sorte: i punti di dadi messi da parte tutti insieme, -1 se uno non serve a niente. */
  _parte(v) {
    if (!v.length) return 0;
    const k = [...v].sort((a, b) => a - b).join();
    if (this.memo[k] !== undefined) return this.memo[k];
    const n = this._conti(v), f = Math.min(...v);
    let best = -1;
    const prova = (via, punti) => {   // toglie i dadi della combinazione e conta il resto
      const m = [...n];
      for (const x of via) if (--m[x] < 0) return;
      const resto = this._parte(m.flatMap((q, x) => Array(q).fill(x)));
      if (resto >= 0) best = Math.max(best, resto + punti);
    };
    for (const c of this.r.sorte.vale) {
      const p = Array.isArray(c.punti) ? int(c.punti[f - 1]) : int(c.punti);
      if (c.faccia !== undefined) { if (int(c.faccia) === f) prova([f], p); }
      else if (c.uguali) prova(Array(int(c.uguali)).fill(f), p);
      else if (c.scala) prova(Array.from({ length: int(c.scala) }, (_, i) => f + i).map((x) => (x > this.f ? 0 : x)), p);
      else if (c.gruppi && v.length === c.gruppi.reduce((a, b) => a + int(b), 0) && this._vale({ gruppi: [...c.gruppi].sort((a, b) => b - a), punti: 1 }, v)) best = Math.max(best, p);
    }
    return (this.memo[k] = best);
  }
  /** I gruppi di dadi (posizioni) che si possono mettere da parte, con i loro punti. */
  _validi(v) {
    const out = [];
    for (let m = 1; m < 2 ** v.length; m++) { const i = v.map((_, k) => k).filter((k) => m & (1 << k)), p = this._parte(i.map((k) => v[k])); if (p > 0) out.push({ i, p }); }
    return out;
  }

  _opzioni(s, g) {
    const tira = (testo) => ({ testo, azione: 'tira' }), out = [];
    if (!s.tirati) return [tira('Tira i dadi')];
    const blocca = (d, i) => ({ testo: `${d.tenuto ? 'Libera' : 'Tieni'} il ${d.valore}`, azione: 'blocca', zona: 'dadi', indice: i });
    if (s.schede) {
      if (s.lanci > 0) {
        const liberi = s.dadi.filter((d) => !d.tenuto).length;
        if (liberi) out.push(tira(`Ritira ${liberi} ${liberi === 1 ? 'dado' : 'dadi'}`));
        s.dadi.forEach((d, i) => out.push(blocca(d, i)));
      }
      this.r.scheda.forEach((c, i) => { if (s.schede[g][i] === null) out.push({ testo: `${c.nome}: ${this._vale(c, s.dadi.map((d) => d.valore))}`, azione: 'segna', voce: i }); });
      return out;
    }
    const min = int(this.r.sorte.minimo);
    if (!this.r.sorte.vale) { out.push(tira('Tira ancora')); if (s.ballo >= min) out.push({ testo: `Fermati: +${s.ballo}`, azione: 'ferma' }); return out; }
    const vivi = s.dadi.map((_, i) => i).filter((i) => !s.dadi[i].fuori), presi = vivi.filter((i) => s.dadi[i].tenuto), utili = new Set(this._validi(vivi.map((i) => s.dadi[i].valore)).flatMap((x) => x.i.map((k) => vivi[k])));
    const p = this._parte(presi.map((i) => s.dadi[i].valore)), liberi = vivi.length - presi.length;
    if (p > 0) {
      out.push(tira(`Metti da parte ${p} e tira ${liberi || this.n} ${(liberi || this.n) === 1 ? 'dado' : 'dadi'}`));
      if (s.ballo + p >= min) out.push({ testo: `Fermati: +${s.ballo + p}`, azione: 'ferma' });
    }
    for (const i of vivi) if (utili.has(i)) out.push(blocca(s.dadi[i], i));
    return out;
  }

  applica(s, m, caso) {
    const g = s.turno, nome = this._nome(s, g);
    s.mosse++;
    if (m.azione === 'blocca') { const d = s.dadi[int(m.indice)]; d.tenuto = !d.tenuto; return; }
    if (m.azione === 'segna') {
      const c = this.r.scheda[int(m.voce)], p = this._vale(c, s.dadi.map((d) => d.valore));
      s.schede[g][int(m.voce)] = p;
      this._scrivi(s, `${nome} segna ${p} in ${c.nome}.`);
      return this._passa(s);
    }
    const vale = this.r.sorte?.vale;
    if (vale && s.tirati) {   // i dadi scelti vanno da parte
      const presi = s.dadi.filter((d) => d.tenuto && !d.fuori);
      s.ballo += this._parte(presi.map((d) => d.valore));
      for (const d of presi) d.fuori = true;
    }
    if (m.azione === 'ferma') {
      s.extra[g] += s.ballo;
      this._scrivi(s, `${nome} si ferma: +${s.ballo}.`);
      return this._passa(s);
    }
    if (vale && s.dadi.every((d) => d.fuori)) for (const d of s.dadi) d.tenuto = d.fuori = false;   // tutti da parte: si tirano di nuovo tutti
    const tirati = s.dadi.filter((d) => !d.tenuto);
    for (const d of tirati) { d.valore = caso.randi_range(1, this.f); d.lancio++; }
    const v = tirati.map((d) => d.valore), esce = `${nome} tira ${v.join(', ')}`;
    s.tirati = true;
    s.lanci--;
    if (s.schede) return this._scrivi(s, `${esce}.`);
    if (vale ? !this._validi(v).length : v.some((x) => this.r.sorte.perde.map(int).includes(x))) {
      this._scrivi(s, `${esce}: perde ${s.ballo}.`);
      return this._passa(s);
    }
    if (!vale) s.ballo += v.reduce((a, b) => a + b, 0);
    this._scrivi(s, `${esce}.`);
  }
  _passa(s) {
    s.ballo = 0;
    this._daCapo(s);
    s.turno = (s.turno + 1) % s.giocatori.length;
    if (s.turno === 0) s.round++;
    if (this._fine(s) || s.schede?.every((x) => x.every((y) => y !== null))) this._chiudi(s);
  }

  /** Il premio della scheda: {prime: n, almeno: n, punti: n}. */
  _premio(x) { const b = this.r.premio; return b && x.slice(0, int(b.prime)).reduce((a, v) => a + (v ?? 0), 0) >= int(b.almeno) ? int(b.punti) : 0; }
  punteggi(s) { return s.extra.map((x, g) => x + (s.schede ? s.schede[g].reduce((a, v) => a + (v ?? 0), 0) + this._premio(s.schede[g]) : 0)); }
  valuta(s, g) { const p = this.punteggi(s); return p[g] - Math.max(0, ...p.filter((_, i) => i !== g)); }
  determinizza(st) { return structuredClone(st); }   // niente di nascosto

  /** L'avversario fa i conti, non prove a caso: una mossa sola. */
  mosse_ia(s, g) {
    const l = this.mosse(s, g);
    if (l.length < 2) return l;
    const fai = (azione, voce) => l.filter((m) => m.azione === azione && (voce === undefined || m.voce === voce)).slice(0, 1);
    const metti = (tieni) => { const k = s.dadi.findIndex((d, i) => !d.fuori && d.tenuto !== tieni.includes(i)); return k < 0 ? [] : l.filter((m) => m.azione === 'blocca' && m.indice === k); };
    const meta = Math.min(...(this.p.fine || []).filter((f) => f.punti).map((f) => int(f.punti)), 1e9) - s.extra[g];
    if (s.schede) {
      const v = s.dadi.map((d) => d.valore);
      let best = null;
      this.r.scheda.forEach((c, i) => {
        if (s.schede[g][i] !== null) return;
        const x = this._piano(c, v, s.lanci), y = x.stima - this._piano(c, [], int(this.r.lanci ?? 3)).stima;   // quanto va meglio del solito
        if (!best || y > best.y) best = { ...x, y, i };
      });
      if (!s.lanci || best.tieni.length === this.n) return fai('segna', best.i);
      const b = metti(best.tieni);
      return b.length ? b : fai('tira');
    }
    if (!this.r.sorte.vale) { const [perde, dopo] = this._sorte(this.n), f = fai('ferma'); return f.length && (s.ballo >= meta || (1 - perde) * (s.ballo + dopo) <= s.ballo) ? f : fai('tira'); }
    const vivi = s.dadi.map((_, i) => i).filter((i) => !s.dadi[i].fuori), min = int(this.r.sorte.minimo);
    let best = null;
    for (const x of this._validi(vivi.map((i) => s.dadi[i].valore))) {
      const ora = s.ballo + x.p, [perde, dopo] = this._sorte(vivi.length - x.i.length || this.n), ancora = (1 - perde) * (ora + dopo);
      const ferma = ora >= min && (ora >= meta || ora >= ancora), y = ferma ? ora : ancora;
      if (!best || y > best.y) best = { y, ferma, tieni: x.i.map((k) => vivi[k]) };
    }
    const b = metti(best.tieni);
    return b.length ? b : fai(best.ferma ? 'ferma' : 'tira');
  }
  /** Con d dadi: probabilità di perdere tutto e punti medi se va bene, su un campione fisso di lanci. */
  _sorte(d) {
    if (this.memo[`d${d}`]) return this.memo[`d${d}`];
    const tot = this.f ** d, n = Math.min(tot, 300);
    let perse = 0, punti = 0;
    for (let k = 0; k < n; k++) {
      let c = tot > n ? (k * 7919 + 13) % tot : k;
      const v = Array.from({ length: d }, () => { const x = (c % this.f) + 1; c = Math.floor(c / this.f); return x; });
      if (this.r.sorte.vale) { const x = this._validi(v); if (x.length) punti += Math.max(...x.map((y) => y.p)); else perse++; } else if (v.some((x) => this.r.sorte.perde.map(int).includes(x))) perse++; else punti += v.reduce((a, b) => a + b, 0);
    }
    return (this.memo[`d${d}`] = [perse / n, punti / Math.max(1, n - perse)]);
  }
  /** Per una casella: quali dadi (posizioni) tenere e quanti punti aspettarsi con r lanci ancora. v vuoto = turno appena iniziato. */
  _piano(c, v, r) {
    const n = this._conti(v), q = 1 - ((this.f - 1) / this.f) ** r, media = (this.f + 1) / 2, tutti = v.map((_, i) => i);
    if (v.length && this._vale(c, v) > 0 && c.faccia === undefined && c.punti !== 'somma') return { stima: this._vale(c, v), tieni: tutti };
    const prendi = (voglio) => { const m = [...voglio], out = []; v.forEach((x, i) => { if (m[x] > 0) { m[x]--; out.push(i); } }); return out; };
    const almeno = (k, d) => { let p = 0, b = 1; for (let i = 0; i <= d; i++) { if (i >= k) p += b * q ** i * (1 - q) ** (d - i); b = b * (d - i) / (i + 1); } return p; };   // k successi su d dadi
    if (c.faccia !== undefined) { const f = int(c.faccia), t = prendi(n.map((x, i) => (i === f ? x : 0))); return { stima: int(c.punti ?? f) * (t.length + (this.n - t.length) * q), tieni: t }; }
    let voglio = Array(this.f + 1).fill(0), p = 1;
    const facce = n.map((x, i) => i).slice(1).sort((a, b) => n[b] - n[a] || b - a);
    if (c.uguali) { const f = facce[0], ho = n[f]; voglio[f] = ho; p = almeno(int(c.uguali) - ho, this.n - ho); }
    else if (c.gruppi) c.gruppi.forEach((k, i) => { const f = facce[i], ho = Math.min(n[f], int(k)); voglio[f] = ho; p *= int(k) - ho ? q ** (int(k) - ho) : 1; });
    else if (c.scala) {
      let meglio = -1;
      for (let da = 1; da + int(c.scala) - 1 <= this.f; da++) { const w = n.map((x, i) => (i >= da && i < da + int(c.scala) && x ? 1 : 0)), ho = w.reduce((a, b) => a + b, 0); if (ho > meglio) { meglio = ho; voglio = w; } }
      const manca = int(c.scala) - meglio; p = manca ? (1 - (1 - 1 / this.f) ** (r * Math.max(1, this.n - meglio))) ** manca : 1;
    } else voglio = n.map((x, i) => (i > media || !r ? x : 0));
    const t = prendi(voglio), tot = t.reduce((a, i) => a + v[i], 0) + (this.n - t.length) * media * (1 + 0.15 * r);
    if (c.punti === 'somma' && this._vale(c, v) > 0 && c.uguali) v.forEach((x, i) => { if (x > media && !t.includes(i)) t.push(i); });
    return { stima: r || !v.length ? p * (c.punti === 'somma' ? tot : int(c.punti)) : this._vale(c, v), tieni: t };
  }
}
