// M60.1, M60.2, M60.6: la vetrina del gioco (come la vedranno gli editori nel catalogo), la visibilità e il controllo
// prima del catalogo. La scheda del catalogo ricalca quella della landing (ramo landing, catalogo.html), così il
// designer vede come apparirà.
// shortcut: catalogo solo in locale; quello online (M60.3-M60.5) aspetta gli account del proprietario (M59.2-M59.3).

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const enc = encodeURIComponent;
const STATI = { proto: 'Prototipo', cerca: 'Cerca editore' };
// la tinta del fondo della copertina, stabile per gioco (la landing la sceglie a mano)
const tinta = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);
const giocatori = (gi) => (!gi ? '' : Number(gi.min) === Number(gi.max) ? `${gi.min}` : `${gi.min}-${gi.max}`);

/** La scheda come nel catalogo della landing: copertina col badge, genere, nome, descrizione, dati, meccaniche, Chiedi di provarlo. */
export function schedaCatalogo(v) {
  const genere = (v.generi.find(([k]) => k === v.vetrina.genere) || [])[1] || '';
  const meta = [giocatori(v.giocatori) && `${giocatori(v.giocatori)} giocatori`, v.durata_minuti && `${v.durata_minuti} min`, v.eta_minima && `${v.eta_minima}+`].filter(Boolean).join(' · ');
  const cop = v.copertina
    ? `<img src="/api/vetrina/copertina?g=${enc(v.gioco)}" alt="">`
    : `<span class="vt-iniziale" aria-hidden="true">${esc(v.nome.slice(0, 1).toUpperCase())}</span>`;
  return `<article class="vt-card">
    <div class="vt-cov" style="--h:${tinta(v.gioco)}">${cop}<span class="vt-badge${v.vetrina.stato === 'cerca' ? '' : ' muted'}">${STATI[v.vetrina.stato]}</span></div>
    <div class="vt-body">${genere ? `<small class="mono">${esc(genere)}</small>` : ''}<h3>${esc(v.nome)}</h3>
      ${v.pitch ? `<p>${esc(v.pitch)}</p>` : ''}${meta ? `<p class="vt-meta mono">${esc(meta)}</p>` : ''}
      ${v.meccaniche.length ? `<p class="vt-mec">${v.meccaniche.map((m) => `<span>${esc(m)}</span>`).join('')}</p>` : ''}
      <span class="btn vt-ask" aria-disabled="true">Chiedi di provarlo</span></div></article>`;
}

export async function viewVetrina(page, g, { api, head, toast, raw, upload }) {
  let v = await api(`/api/vetrina?g=${enc(g)}`);
  let controllando = false;
  const disegna = () => {
    const c = v.controllo;
    const voci = c?.voci || [];
    const dati = [['Giocatori', giocatori(v.giocatori)], ['Durata', v.durata_minuti ? `${v.durata_minuti} min` : ''], ['Età', v.eta_minima ? `${v.eta_minima}+` : ''],
      ['Meccaniche', v.meccaniche.join(', ')], ['Stato', STATI[v.vetrina.stato]]];
    page.innerHTML = `${head('Vetrina', 'Come vedranno il gioco gli editori nel catalogo. I dati vengono dalla scheda del gioco.', `<a class="btn small" href="#/g/${enc(g)}/panoramica">Modifica la scheda</a>`)}
      <div class="vt">
        <section class="vt-pagina" aria-labelledby="vt-h">
          <div class="vt-hero" style="--h:${tinta(g)}">${v.copertina ? `<img src="/api/vetrina/copertina?g=${enc(g)}" alt="Copertina di ${esc(v.nome)}">` : `<span class="vt-iniziale" aria-hidden="true">${esc(v.nome.slice(0, 1).toUpperCase())}</span>`}</div>
          <h2 id="vt-h">${esc(v.nome)}</h2>
          ${v.pitch ? `<p class="vt-pitch">${esc(v.pitch)}</p>` : '<p class="vt-manca">Manca la descrizione: aggiungila nella scheda.</p>'}
          <dl class="vt-dati">${dati.map(([k, x]) => `<div><dt>${k}</dt><dd>${x ? esc(x) : '<span class="vt-manca">da scrivere</span>'}</dd></div>`).join('')}</dl>
          <div class="vt-sez"><h3>Schermate</h3><label class="btn small">Aggiungi<input type="file" accept="image/png,image/jpeg,image/webp" multiple hidden data-carica></label></div>
          ${v.schermate.length ? `<div class="vt-schermate">${v.schermate.map((p) => `<img src="${raw(g, p)}&w=480" alt="" loading="lazy">`).join('')}</div>`
            : '<p class="vt-manca">Nessuna schermata. Si crea da sola con la prima verifica del gioco digitale, oppure caricane una.</p>'}
        </section>
        <aside class="vt-lato">
          <div class="panel vt-blocco"><h3>Nel catalogo</h3>${schedaCatalogo(v)}</div>
          <div class="panel vt-blocco">
            <h3>Visibilità</h3>
            <div class="seg" role="group" aria-label="Visibilità">
              <button type="button" aria-pressed="${v.vetrina.visibilita === 'privato'}" data-vis="privato">Privato · solo link</button>
              <button type="button" aria-pressed="${v.vetrina.visibilita === 'catalogo'}" data-vis="catalogo"${c?.ok ? '' : ' disabled title="Prima serve un controllo riuscito"'}>Nel catalogo</button>
            </div>
            <p class="vt-nota">${v.vetrina.visibilita === 'catalogo' ? 'Gli editori lo trovano nel catalogo e chiedono il link.' : 'Lo vede solo chi riceve un link da te.'}</p>
            <label class="field"><span>Genere</span><select data-genere><option value="">Scegli…</option>${v.generi.map(([k, n]) => `<option value="${k}"${k === v.vetrina.genere ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></label>
            <div class="field"><span>Stato nel catalogo</span><div class="seg" role="group" aria-label="Stato nel catalogo">${Object.entries(STATI).map(([k, n]) => `<button type="button" aria-pressed="${v.vetrina.stato === k}" data-stato="${k}">${n}</button>`).join('')}</div></div>
          </div>
          <div class="panel vt-blocco">
            <div class="row"><h3>Controllo prima del catalogo</h3><span class="spacer"></span><button type="button" class="btn small${c?.ok ? '' : ' ink'}" data-controlla${controllando ? ' disabled' : ''}>${controllando ? 'Controllo…' : c ? 'Rifai' : 'Fai il controllo'}</button></div>
            ${controllando ? '<p class="vt-nota">Testi e immagini, poi l\'AI gioca una partita fino alla fine: ci vogliono da 1 a 3 minuti.</p>' : ''}
            ${voci.length ? `<ul class="vt-voci">${voci.map((x) => `<li class="${x.ok ? 'ok' : 'no'}"><span aria-hidden="true">${x.ok ? '✓' : '✕'}</span><span>${esc(x.testo)}${x.nota ? `<small>${esc(x.nota)}</small>` : ''}</span><span class="sr-only">${x.ok ? 'fatto' : 'da sistemare'}</span></li>`).join('')}</ul>
              <p class="vt-nota mono">Ultimo controllo: ${esc(c.data.slice(0, 16).replace('T', ' '))} · ${c.ok ? 'pronto per il catalogo' : `${voci.filter((x) => !x.ok).length} da sistemare`}</p>`
              : controllando ? '' : '<p class="vt-nota">Non ancora fatto. Serve per mettere il gioco nel catalogo.</p>'}
          </div>
        </aside>
      </div>`;
    const salva = async (dati) => { try { v = await api(`/api/vetrina?g=${enc(g)}`, { method: 'POST', body: JSON.stringify(dati) }); disegna(); } catch (e) { toast(e.message, true); } };
    page.querySelectorAll('[data-vis]').forEach((b) => b.addEventListener('click', () => salva({ visibilita: b.dataset.vis })));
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
