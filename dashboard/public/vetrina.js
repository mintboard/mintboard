// M60.1, M60.2, M60.6: la vetrina del gioco (come la vedranno gli editori nel catalogo), la visibilità e il controllo
// prima del catalogo. La scheda del catalogo ricalca quella della landing (ramo landing, catalogo.html), così il
// designer vede come apparirà.
// shortcut: catalogo solo in locale; quello online (M60.3-M60.5) aspetta gli account del proprietario (M59.2-M59.3).

import { chiediSuoni } from './suoni.js'; import { t as tr } from './lingua.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const enc = encodeURIComponent;
const STATI = { proto: tr('x.vetrina.prototipo'), cerca: tr('x.vetrina.cerca_editore') };
// la tinta del fondo della copertina, stabile per gioco (la landing la sceglie a mano)
const tinta = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);
const giocatori = (gi) => (!gi ? '' : Number(gi.min) === Number(gi.max) ? `${gi.min}` : `${gi.min}-${gi.max}`);

/** La scheda come nel catalogo della landing: copertina col badge, genere, nome, descrizione, dati, meccaniche, Chiedi di provarlo. */
export function schedaCatalogo(v) {
  const genere = (v.generi.find(([k]) => k === v.vetrina.genere) || [])[1] || '';
  const meta = [giocatori(v.giocatori) && `${tr('x.vetrina.n_giocatori', { n: giocatori(v.giocatori) })}`, v.durata_minuti && `${v.durata_minuti} min`, v.eta_minima && `${v.eta_minima}+`].filter(Boolean).join(' · ');
  const cop = v.copertina
    ? `<img src="/api/vetrina/copertina?g=${enc(v.gioco)}&w=480" alt="">`
    : `<span class="vt-iniziale" aria-hidden="true">${esc(v.nome.slice(0, 1).toUpperCase())}</span>`;
  return `<article class="vt-card">
    <div class="vt-cov" style="--h:${tinta(v.gioco)}">${cop}<span class="vt-badge${v.vetrina.stato === 'cerca' ? '' : ' muted'}">${STATI[v.vetrina.stato]}</span></div>
    <div class="vt-body">${genere ? `<small class="mono">${esc(genere)}</small>` : ''}<h3>${esc(v.nome)}</h3>
      ${v.pitch ? `<p>${esc(v.pitch)}</p>` : ''}${meta ? `<p class="vt-meta mono">${esc(meta)}</p>` : ''}
      ${v.meccaniche.length ? `<p class="vt-mec">${v.meccaniche.map((m) => `<span>${esc(m)}</span>`).join('')}</p>` : ''}
      <span class="btn vt-ask" aria-disabled="true">${tr('x.vetrina.chiedi')}</span></div></article>`;
}

export async function viewVetrina(page, g, { api, head, toast, raw, upload }) {
  let v = await api(`/api/vetrina?g=${enc(g)}`);
  let catalogo = null;
  let controllando = false;
  const disegna = () => {
    const c = v.controllo;
    const voci = c?.voci || [];
    const dati = [[tr('x.vetrina.giocatori'), giocatori(v.giocatori)], [tr('x.vetrina.durata'), v.durata_minuti ? `${v.durata_minuti} min` : ''], [tr('x.vetrina.eta'), v.eta_minima ? `${v.eta_minima}+` : ''],
      [tr('x.vetrina.meccaniche'), v.meccaniche.join(', ')], [tr('x.vetrina.stato'), STATI[v.vetrina.stato]]];
    page.innerHTML = `${head(tr('x.vetrina.titolo'), tr('x.vetrina.sotto'), `<a class="btn small" href="#/g/${enc(g)}/panoramica">${tr('x.vetrina.modifica_scheda')}</a>`)}
      <div class="vt">
        <section class="vt-pagina" aria-labelledby="vt-h">
          <div class="vt-hero" style="--h:${tinta(g)}">${v.copertina ? `<img src="/api/vetrina/copertina?g=${enc(g)}&w=1200" alt="${tr('x.vetrina.copertina', { nome: esc(v.nome) })}">` : `<span class="vt-iniziale" aria-hidden="true">${esc(v.nome.slice(0, 1).toUpperCase())}</span>`}</div>
          <h2 id="vt-h">${esc(v.nome)}</h2>
          ${v.pitch ? `<p class="vt-pitch">${esc(v.pitch)}</p>` : `<p class="vt-manca">${tr('x.vetrina.manca_descr')}</p>`}
          <dl class="vt-dati">${dati.map(([k, x]) => `<div><dt>${k}</dt><dd>${x ? esc(x) : `<span class="vt-manca">${tr('x.vetrina.da_scrivere')}</span>`}</dd></div>`).join('')}</dl>
          <div class="vt-sez"><h3>${tr('x.vetrina.schermate')}</h3><label class="btn small">${tr('x.vetrina.aggiungi')}<input type="file" accept="image/png,image/jpeg,image/webp" multiple hidden data-carica></label></div>
          ${v.schermate.length ? `<div class="vt-schermate">${v.schermate.map((p) => `<img src="${raw(g, p)}&w=480" alt="" loading="lazy">`).join('')}</div>`
            : `<p class="vt-manca">${tr('x.vetrina.nessuna_schermata')}</p>`}
        </section>
        <aside class="vt-lato">
          <div class="panel vt-blocco"><h3>${tr('x.vetrina.nel_catalogo')}</h3>${schedaCatalogo(v)}</div>
          <div class="panel vt-blocco">
            <div class="vt-blocco" data-visibilita><h3>${tr('x.vetrina.visibilita')}</h3>
            <div class="seg" role="group" aria-label="${tr('x.vetrina.visibilita')}">
              <button type="button" aria-pressed="${v.vetrina.visibilita === 'privato'}" data-vis="privato">${tr('x.vetrina.privato')}</button>
              <button type="button" aria-pressed="${v.vetrina.visibilita === 'catalogo'}" data-vis="catalogo"${c?.ok ? '' : ` disabled title="${tr('x.vetrina.prima_controllo')}"`}>${tr('x.vetrina.nel_catalogo')}</button>
            </div>
            <p class="vt-nota">${v.vetrina.visibilita === 'catalogo' ? tr('x.vetrina.vis_catalogo') : tr('x.vetrina.vis_privato')}</p></div>
            <label class="field"><span>${tr('x.vetrina.genere')}</span><select data-genere><option value="">${tr('x.vetrina.scegli')}</option>${v.generi.map(([k, n]) => `<option value="${k}"${k === v.vetrina.genere ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></label>
            <div class="field"><span>${tr('x.vetrina.stato_catalogo')}</span><div class="seg" role="group" aria-label="${tr('x.vetrina.stato_catalogo')}">${Object.entries(STATI).map(([k, n]) => `<button type="button" aria-pressed="${v.vetrina.stato === k}" data-stato="${k}">${n}</button>`).join('')}</div></div>
          </div>
          <div class="panel vt-blocco">
            <div class="row"><h3>${tr('x.vetrina.controllo')}</h3><span class="spacer"></span><button type="button" class="btn small${c?.ok ? '' : ' ink'}" data-controlla${controllando ? ' disabled' : ''}>${controllando ? tr('x.vetrina.controllo_in_corso') : c ? tr('x.vetrina.rifai') : tr('x.vetrina.fai_controllo')}</button></div>
            ${controllando ? `<p class="vt-nota">${tr('x.vetrina.attesa')}</p>` : ''}
            ${voci.length ? `<ul class="vt-voci">${voci.map((x) => `<li class="${x.ok ? 'ok' : 'no'}"><span aria-hidden="true">${x.ok ? '✓' : '✕'}</span><span>${esc(x.testo)}${x.nota ? `<small>${esc(x.nota)}</small>` : ''}</span><span class="sr-only">${x.ok ? tr('x.vetrina.fatto') : tr('x.vetrina.da_sistemare')}</span></li>`).join('')}</ul>
              <p class="vt-nota mono">${tr('x.vetrina.ultimo')}: ${esc(c.data.slice(0, 16).replace('T', ' '))} · ${c.ok ? tr('x.vetrina.pronto') : `${tr('x.vetrina.n_da_sistemare', { n: voci.filter((x) => !x.ok).length })}`}</p>`
              : controllando ? '' : `<p class="vt-nota">${tr('x.vetrina.non_fatto')}</p>`}
          </div>
        </aside>
      </div>`;
    catalogo?.();
    const salva = async (dati) => { try { v = await api(`/api/vetrina?g=${enc(g)}`, { method: 'POST', body: JSON.stringify(dati) }); disegna(); } catch (e) { toast(e.message, true); } };
    page.querySelectorAll('[data-vis]').forEach((b) => b.addEventListener('click', async () => {
      try { if (b.dataset.vis === 'catalogo' && v.vetrina.visibilita !== 'catalogo' && !(await chiediSuoni(g, api))) return; } catch (e) { toast(e.message, true); return; }
      salva({ visibilita: b.dataset.vis });
    }));
    page.querySelectorAll('[data-stato]').forEach((b) => b.addEventListener('click', () => salva({ stato: b.dataset.stato })));
    page.querySelector('[data-genere]').addEventListener('change', (e) => salva({ genere: e.target.value }));
    page.querySelector('[data-carica]').addEventListener('change', async (e) => {
      try { for (const f of e.target.files) await upload(g, 'vetrina', f); v = await api(`/api/vetrina?g=${enc(g)}`); disegna(); } catch (err) { toast(err.message, true); }
    });
    page.querySelector('[data-controlla]').addEventListener('click', async () => {
      controllando = true; disegna();
      try { v.controllo = await api(`/api/vetrina/controllo?g=${enc(g)}`, { method: 'POST' }); } catch (e) { toast(e.message, true); }
      controllando = false;
      if (page.isConnected) disegna();
    });
  };
  disegna();
}
