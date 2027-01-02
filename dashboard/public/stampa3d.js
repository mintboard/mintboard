// M73.2: «Esporta per la stampa 3D» (richiesta 43). Ricette OpenSCAD sul server, controllo di stampabilità, anteprima su canvas.
import { t as tr, lingua, locale } from './lingua.js';
import { esc, slugify } from './lib.js';

const lin = () => (lingua() === 'it' ? 0 : 1);   // nomi [it, en] delle ricette: nelle altre lingue l'inglese
const IC = {
  ok: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  avviso: '<path d="M12 3.5l9.5 17h-19z"/><path d="M12 10v4.5M12 17.5v.01"/>',
  errore: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.5v.01"/>',
  non_controllato: '<circle cx="12" cy="12" r="9"/><path d="M8 12h8"/>',
};
const ic = (s) => `<svg class="s3-ic ${s}" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[s]}</svg>`;
const virgola = () => !lin() || ['fr', 'es'].includes(lingua());   // separatore dei decimali
const mm = (x) => String(Math.round(x * 10) / 10).replace('.', virgola() ? ',' : '.');

/** M73.3/M73.4: quanto costa un pezzo e N copie, in casa, col servizio online e in legno. P = strumenti/stampa3d/prezzi.json. */
export function stima(volCm3, P, tecnologia, copie) {
  const v = (k) => P.voci[k].valore, resina = tecnologia === 'resina';
  const grammi = volCm3 * v('frazione_stampata') * v(resina ? 'densita_resina' : 'densita_pla');
  const ore = grammi / v('grammi_ora');
  const pezzo = { grammi, ore, materiale: (grammi * v(resina ? 'resina_kg' : 'pla_kg')) / 1000, energia: (ore * v(resina ? 'watt_resina' : 'watt_fdm') * v('kwh')) / 1000 };
  return {
    pezzo, copie,
    casa: copie * (pezzo.materiale + pezzo.energia), ore_casa: copie * ore,
    servizio: [Math.max(v('servizio_minimo'), copie * v('servizio_pezzo_min')), Math.max(v('servizio_minimo'), copie * v('servizio_pezzo_max'))],
    legno: copie * v('legno_serie'),
    legno_forma: copie >= v('legno_forma_minimo') ? copie * v('legno_forma') : null,
    meglio_legno: copie >= v('soglia_legno'),
  };
}

/** Disegna i triangoli (array piatto x,y,z ×9) ruotati di yaw/pitch; evid = indici da colorare (sbalzi). */
function disegna(cv, tri, yaw, pitch, evid) {
  const g = cv.getContext('2d'), W = cv.width, n = tri.length / 9;
  const warn = getComputedStyle(cv).getPropertyValue('--warn').trim() || '#c80';
  g.clearRect(0, 0, W, W);
  if (!n) return;
  let mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < tri.length; i += 3) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], tri[i + k]); mx[k] = Math.max(mx[k], tri[i + k]); }
  const c = mn.map((v, k) => (v + mx[k]) / 2), r = Math.max(...mx.map((v, k) => v - mn[k])) || 1, s = (W * 0.62) / r;
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  const P = (i) => { const x = tri[i] - c[0], y = tri[i + 1] - c[1], z = tri[i + 2] - c[2]; const x1 = x * cy - y * sy, y1 = x * sy + y * cy; return [x1, y1 * sp + z * cp, y1 * cp - z * sp]; };
  const facce = [];
  for (let t = 0; t < n; t++) {
    const a = P(t * 9), b = P(t * 9 + 3), d = P(t * 9 + 6);
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    const nn = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...nn) || 1;
    facce.push({ a, b, d, z: (a[2] + b[2] + d[2]) / 3, luce: Math.abs((nn[1] * 0.5 - nn[2] * 0.85) / l), t });
  }
  facce.sort((p, q) => q.z - p.z);
  // grigio neutro opaco, chiaro dove arriva la luce e scuro in ombra: l'unico colore forte resta quello degli avvisi
  g.lineWidth = 0.6;
  for (const f of facce) {
    g.beginPath(); g.moveTo(W / 2 + f.a[0] * s, W / 2 - f.a[1] * s); g.lineTo(W / 2 + f.b[0] * s, W / 2 - f.b[1] * s); g.lineTo(W / 2 + f.d[0] * s, W / 2 - f.d[1] * s); g.closePath();
    g.fillStyle = g.strokeStyle = `hsl(0 0% ${Math.round(32 + 52 * f.luce)}%)`;
    g.fill(); g.stroke();
    if (evid?.has(f.t)) { g.globalAlpha = 0.85; g.fillStyle = warn; g.fill(); g.globalAlpha = 1; }
  }
}

/** Il dialog. D: { api, toast, gioco } (gioco = nome per il file, facoltativo). */
export async function dialogStampa3D(D) {
  const info = await D.api('/api/stampa3d/ricette').catch((e) => { D.toast(e.message, true); return null; });
  if (!info) return;
  if (!info.pronto) { D.toast(tr('s3.manca_openscad'), true); return; }
  const d = document.createElement('dialog');
  d.className = 's3-dialog';
  document.body.append(d);
  d.addEventListener('close', () => d.remove());
  let ric = info.ricette.find((r) => r.id === 'meeple') || info.ricette[0], valori = {}, formato = '3mf', tecnologia = 'fdm', esito = null, yaw = 0.7, pitch = 0.5, evid = null, prima = null, tAnnulla = 0, giro = 0, copie = 1, perCopia = 1, costiAperti = false;
  const campi = () => Object.entries(ric.parametri).map(([k, [def, min, max]]) => `<label class="s3-campo">${esc(tr(`s3.p.${k}`))}<span class="s3-num"><input type="number" step="${max - min > 20 ? 1 : 0.1}" min="${min}" max="${max}" value="${valori[k] ?? def}" data-p="${k}">${['colonne', 'righe', 'lati', 'arrotonda'].includes(k) ? '' : '<span class="s3-suff">mm</span>'}</span></label>`).join('')
    + (ric.testo ? `<label class="s3-campo">${tr('s3.p.simbolo')}<input maxlength="4" value="${esc(valori[ric.testo] ?? '')}" data-t></label>` : '')
    + (ric.file ? `<label class="s3-campo">${tr('s3.p.modello')}<select data-modello><option value="">${tr('s3.scegli_modello')}</option>${info.modelli.map((m) => `<option${valori[ric.file] === m ? ' selected' : ''}>${esc(m)}</option>`).join('')}</select></label>
      <label class="btn small ghost">${tr('s3.carica')}<input type="file" hidden accept=".stl,.obj,.3mf,.glb" data-carica></label>
      <p class="hint">${tr('s3.attribuzione_info')}</p>
      <div class="s3-attr"><input placeholder="${tr('s3.autore')}" data-attr="autore"><input placeholder="${tr('s3.fonte')}" data-attr="fonte"><input placeholder="${tr('s3.licenza')}" value="CC BY 4.0" data-attr="licenza"></div>` : '');
  const nomeFile = () => `${slugify(`${D.gioco ? `${D.gioco}-` : ''}${ric.nome[lin()]}-${esito ? Math.round(Math.max(...esito.dimensioni)) : ''}mm`)}`;
  const riga = (v) => {
    const testo = {
      chiusa: v.stato === 'ok' ? tr('s3.chiusa_ok') : tr('s3.chiusa_ko', { n: v.spigoli_aperti }),
      pareti: v.stato === 'ok' ? tr('s3.pareti_ok', { mm: mm(v.minimo) }) : v.stato === 'non_controllato' ? tr('s3.pareti_nc') : tr('s3.pareti_ko', { mm: mm(v.minimo) }),
      misura: v.stato === 'ok' ? tr('s3.misura_ok', { mm: mm(Math.max(...esito.dimensioni)) }) : tr('s3.misura_ko'),
      base: v.stato === 'ok' ? tr('s3.base_ok') : tr('s3.base_ko'),
      sbalzi: v.stato === 'ok' ? tr('s3.sbalzi_ok', { g: v.gradi }) : tr('s3.sbalzi_ko', { p: Math.round(v.quota * 100), g: v.gradi }),
    }[v.id];
    const rimedio = v.id === 'pareti' && v.stato === 'avviso' ? 'pareti' : v.id === 'base' && v.stato === 'avviso' && ric.parametri.base ? 'base' : '';
    const grave = esito.voci.some((x) => x.stato === 'errore');
    return `<li class="s3-riga ${v.stato}" tabindex="0" data-voce="${v.id}">${ic(v.stato === 'errore' ? 'errore' : v.stato)}<span>${esc(testo)}</span>
      ${rimedio ? `<button type="button" class="btn small ${grave ? '' : 'ghost'}" data-rimedio="${rimedio}">${tr(`s3.r_${rimedio}`)}</button>` : ''}</li>`;
  };
  const lista = () => (esito ? esito.voci.map(riga).join('') : `<li class="s3-riga muted"><span class="dots"><i></i><i></i><i></i></span>${tr('s3.controllo_in_corso')}</li>`);
  const piede = () => {
    const grave = esito?.voci.some((x) => x.stato === 'errore');
    return `${tAnnulla > Date.now() ? `<button type="button" class="btn small ghost" data-annulla>${tr('s3.annulla')}</button>` : ''}<span class="spacer"></span><button class="btn ghost" data-chiudi>${tr('s3.chiudi')}</button>
      <a class="btn ${grave ? '' : 'ink'}${esito ? '' : ' disabled'}" data-scarica href="${esito ? `/api/stampa3d/scarica?ricetta=${ric.id}&formato=${formato}&nome=${encodeURIComponent(nomeFile())}&v=${encodeURIComponent(JSON.stringify(valori))}` : '#'}" download>${grave ? tr('s3.scarica_lo_stesso') : tr('s3.scarica', { f: formato.toUpperCase() })}</a>`;
  };
  const num = (x, cifre = 2) => new Intl.NumberFormat(['fr', 'es'].includes(lingua()) ? locale() : lin() ? 'en-US' : 'it-IT', { minimumFractionDigits: cifre, maximumFractionDigits: cifre, useGrouping: 'always' }).format(x);
  const euro = (x) => `${num(x)} €`;
  const valore = (tot, n) => `${euro(tot)} · ${euro(tot / n)}/${tr('s3.c.pz')}`;
  const costi = () => {
    if (!esito) return '';
    const n = perCopia * copie, s = stima(esito.volume_cm3, info.prezzi, tecnologia, n), ipotesi = Object.entries(info.prezzi.voci);
    const percopia = (tot) => euro((tot / n) * perCopia);
    return `<p class="s3-quanti">${tr('s3.c.quantita_tot', { n: num(n, 0) })}</p>
      <table class="s3-costi-tab"><tbody>
      <tr><td>${tr('s3.c.casa')}</td><td class="mono">${valore(s.casa, n)}</td><td class="muted">${tr('s3.c.casa_info', { g: mm(s.pezzo.grammi), h: num(s.ore_casa, 1) })}</td></tr>
      <tr><td>${tr('s3.c.servizio')}</td><td class="mono">${euro(s.servizio[0])} – ${euro(s.servizio[1])}</td><td class="muted">${tr('s3.c.servizio_info')}</td></tr>
      ${ric.legno ? `<tr><td>${tr('s3.c.legno')}</td><td class="mono">${valore(s.legno, n)}</td><td class="muted">${tr('s3.c.legno_info')}</td></tr>
      <tr><td>${tr('s3.c.legno_forma')}</td><td class="mono">${s.legno_forma == null ? '—' : valore(s.legno_forma, n)}</td><td class="muted">${s.legno_forma == null ? tr('s3.c.minimo', { n: info.prezzi.voci.legno_forma_minimo.valore }) : tr('s3.c.legno_forma_info')}</td></tr>` : ''}
      </tbody></table>
      ${perCopia > 1 ? `<p class="muted">${tr(ric.legno ? 's3.c.per_copia' : 's3.c.per_copia_casa', { n: perCopia, casa: percopia(s.casa), legno: percopia(s.legno) })}</p>` : ''}
      <p class="s3-consiglio">${s.meglio_legno && ric.legno ? tr('s3.c.meglio_legno', { n: num(n, 0) }) : n >= 100 ? tr('s3.c.meglio_servizio') : tr('s3.c.meglio_casa')}</p>
      <details class="s3-ipotesi"><summary>${tr('s3.c.ipotesi_n', { n: ipotesi.length })}</summary><ul>${ipotesi.map(([, x]) => `<li><span>${esc(x.nome)}</span><span class="mono">${esc(String(x.valore).replace('.', virgola() ? ',' : '.'))} ${esc(x.unita)}</span><span class="s3-pillola ${x.stato === 'verificato' ? 'ok' : ''}">${tr(x.stato === 'verificato' ? 's3.c.verificato' : 's3.c.stima')}</span><small class="muted">${esc(x.nota || '')}</small></li>`).join('')}</ul></details>
      <p class="hint">${tr('s3.c.preventivo')}</p>`;
  };
  /** Dopo un controllo cambiano solo lista, misure, anteprima e piede: i campi restano dove sono, col focus. */
  const aggiorna = () => {
    d.querySelector('[data-costi-corpo]').innerHTML = costi();
    d.querySelector('[data-lista]').innerHTML = lista();
    d.querySelector('[data-dim]').textContent = esito ? `${esito.dimensioni.map(mm).join(' × ')} mm` : '';
    d.querySelector('[data-piede]').innerHTML = piede();
    const cv = d.querySelector('[data-cv]');
    if (esito) disegna(cv, esito.anteprima, yaw, pitch, evid); else cv.getContext('2d').clearRect(0, 0, cv.width, cv.height);
  };
  const corpo = () => {
    d.innerHTML = `<header class="s3-testa"><h2>${tr('s3.titolo')}</h2><button class="btn ghost small icon" data-chiudi aria-label="${tr('lk.chiudi')}">×</button></header>
      <div class="s3-scorre"><div class="s3-corpo"><div class="s3-sx"><canvas width="200" height="200" class="s3-anteprima" aria-label="${tr('s3.anteprima')}" data-cv></canvas><p class="hint">${tr('s3.gira')}</p></div>
        <div class="s3-dx">
          <label class="s3-campo">${tr('s3.pezzo')}<select data-ricetta>${info.ricette.map((r) => `<option value="${r.id}"${r.id === ric.id ? ' selected' : ''}>${esc(r.nome[lin()])}</option>`).join('')}</select></label>
          <div class="s3-seg" role="group" aria-label="${tr('s3.formato')}">${['3mf', 'stl'].map((f) => `<button type="button" aria-pressed="${f === formato}" data-formato="${f}">${f.toUpperCase()}</button>`).join('')}</div>
          <p class="hint">${tr('s3.formato_info')}</p>
          <div class="s3-seg" role="group" aria-label="${tr('s3.tecnologia')}">${['fdm', 'resina'].map((f) => `<button type="button" aria-pressed="${f === tecnologia}" data-tec="${f}">${tr(`s3.${f}`)}</button>`).join('')}</div>
          <div class="s3-campi">${campi()}</div>
          <p class="mono muted s3-dim" data-dim>${esito ? esito.dimensioni.map(mm).join(' × ') + ' mm' : ''}</p>
        </div></div>
      <h3 class="s3-sez">${tr('s3.controllo')}</h3>
      <ul class="s3-lista" aria-live="polite" data-lista>${lista()}</ul>
      <details class="s3-costi"${costiAperti ? ' open' : ''}><summary>${tr('s3.c.quanto')}</summary>
        <div class="s3-campi"><label class="s3-campo">${tr('s3.c.per_copia_campo')}<span class="s3-num"><input type="number" min="1" max="10000" step="1" value="${perCopia}" data-percopia><span class="s3-suff">${tr('s3.c.pezzi')}</span></span></label>
        <label class="s3-campo">${tr('s3.c.copie_gioco')}<span class="s3-num"><input type="number" min="1" max="100000" step="1" value="${copie}" data-copie><span class="s3-suff">${tr('s3.c.copie')}</span></span></label></div>
        <div data-costi-corpo>${costi()}</div></details></div>
      <footer class="s3-piede" data-piede>${piede()}</footer>`;
    const cv = d.querySelector('[data-cv]');
    if (esito) disegna(cv, esito.anteprima, yaw, pitch, evid);
    let da = null;
    cv.addEventListener('pointerdown', (e) => { da = [e.clientX, e.clientY, yaw, pitch]; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', (e) => { if (!da || !esito) return; yaw = da[2] + (e.clientX - da[0]) / 60; pitch = Math.max(-1.5, Math.min(1.5, da[3] + (e.clientY - da[1]) / 60)); disegna(cv, esito.anteprima, yaw, pitch, evid); });
    cv.addEventListener('pointerup', () => { da = null; });
  };
  const controlla = async () => {
    const mio = ++giro;
    esito = null; aggiorna();
    try {
      const r = await D.api(`/api/stampa3d/controlla?ricetta=${ric.id}&tecnologia=${tecnologia}`, { method: 'POST', body: JSON.stringify(valori) });
      if (mio !== giro) return;
      esito = r;
    } catch (e) { if (mio === giro) { esito = null; aggiorna(); d.querySelector('[data-lista]').innerHTML = `<li class="s3-riga errore">${ic('errore')}<span>${esc(e.message)}</span></li>`; } return; }
    aggiorna();
  };
  let attesa;
  d.addEventListener('input', (e) => {
    const p = e.target.closest('[data-p]'), t = e.target.closest('[data-t]');
    const intero = () => Math.max(1, Math.round(Number(e.target.value) || 1));
    if (e.target.closest('[data-copie]') || e.target.closest('[data-percopia]')) { if (e.target.dataset.copie !== undefined) copie = intero(); else perCopia = intero(); d.querySelector('[data-costi-corpo]').innerHTML = costi(); return; }
    if (p) valori[p.dataset.p] = Number(p.value);
    else if (t) valori[ric.testo] = t.value;
    else return;
    clearTimeout(attesa); attesa = setTimeout(controlla, 500);
  });
  d.addEventListener('change', async (e) => {
    if (e.target.closest('[data-ricetta]')) { ric = info.ricette.find((r) => r.id === e.target.value); valori = {}; corpo(); controlla(); }
    if (e.target.closest('[data-modello]')) { valori[ric.file] = e.target.value; if (e.target.value) controlla(); }
    const f = e.target.closest('[data-carica]')?.files?.[0];
    if (f) {
      const a = Object.fromEntries([...d.querySelectorAll('[data-attr]')].map((x) => [x.dataset.attr, x.value.trim()]));
      try {
        const r = await D.api(`/api/stampa3d/modello?nome=${encodeURIComponent(f.name)}&${new URLSearchParams(a)}`, { method: 'POST', body: f });
        if (!info.modelli.includes(r.nome)) info.modelli.push(r.nome);
        valori[ric.file] = r.nome; controlla();
      } catch (err) { D.toast(err.message, true); }
    }
  });
  d.addEventListener('click', (e) => {
    if (e.target.closest('[data-chiudi]')) { d.close(); return; }
    const fm = e.target.closest('[data-formato]'); if (fm) { formato = fm.dataset.formato; corpo(); return; }
    const tc = e.target.closest('[data-tec]'); if (tc) { tecnologia = tc.dataset.tec; corpo(); controlla(); return; }
    if (e.target.closest('[data-scarica].disabled')) { e.preventDefault(); return; }
    if (e.target.closest('[data-annulla]')) { valori = prima; tAnnulla = 0; corpo(); controlla(); return; }
    const rm = e.target.closest('[data-rimedio]');
    if (rm) {
      prima = { ...valori };
      if (rm.dataset.rimedio === 'pareti') for (const k of ric.pareti) valori[k] = Math.max(Number(valori[k] ?? ric.parametri[k][0]), info.config.pareti_min[tecnologia]);
      if (rm.dataset.rimedio === 'base') valori.base = Math.max(Number(valori.base ?? 0), 25);
      tAnnulla = Date.now() + 6000; setTimeout(() => { if (tAnnulla && tAnnulla <= Date.now()) { tAnnulla = 0; d.querySelector('[data-annulla]')?.remove(); } }, 6100);
      corpo(); controlla();
    }
  });
  // passando sopra (o col focus) la riga degli sbalzi, l'anteprima li colora e gira per mostrarli da sotto
  const evidenzia = (e) => {
    const r = e.target.closest?.('[data-voce="sbalzi"].avviso');
    const nuovo = r && esito ? new Set(esito.sbalzo_tri.filter((i) => i % esito.passo === 0).map((i) => i / esito.passo)) : null;
    if (Boolean(nuovo) === Boolean(evid)) return;
    evid = nuovo; if (nuovo) pitch = -0.6;
    disegna(d.querySelector('[data-cv]'), esito.anteprima, yaw, pitch, evid);
  };
  d.addEventListener('toggle', (e) => { if (e.target.matches?.('.s3-costi')) costiAperti = e.target.open; }, true);
  d.addEventListener('pointerover', evidenzia); d.addEventListener('focusin', evidenzia);
  d.addEventListener('pointerout', (e) => { if (e.target.closest?.('[data-voce="sbalzi"]') && evid) { evid = null; pitch = 0.5; disegna(d.querySelector('[data-cv]'), esito.anteprima, yaw, pitch, null); } });
  corpo();
  d.showModal();
  controlla();
}
