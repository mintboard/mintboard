// M77.3: i suoni del gioco. Prima di un link o del catalogo, se sono spenti, si chiede una volta se accenderli.
import { t } from './lingua.js';

export const accendiSuoni = (g, api, acceso) => api(`/api/digital/scelte?g=${encodeURIComponent(g)}`, { method: 'POST', body: JSON.stringify({ audio: acceso }) });

/** true = si va avanti (con o senza suoni), false = il designer ha chiuso la domanda. */
export async function chiediSuoni(g, api) {
  const d = await api(`/api/digital?g=${encodeURIComponent(g)}`).catch(() => ({}));
  if (d.suoni !== false) return true;   // già accesi, o suoni non disponibili
  const dlg = document.createElement('dialog');
  dlg.className = 'scelta-dialog';
  dlg.innerHTML = `<h2>${t('su.domanda')}</h2><p>${t('su.info')}</p><div class="row scelta-azioni"><button type="button" class="btn ghost" data-senza>${t('su.senza')}</button><button type="button" class="btn ink" data-accendi>${t('su.accendi')}</button></div>`;
  document.body.append(dlg);
  dlg.showModal();
  return new Promise((fine, errore) => {
    let vai = false;
    dlg.querySelector('[data-senza]').addEventListener('click', () => { vai = true; dlg.close(); });
    dlg.querySelector('[data-accendi]').addEventListener('click', () => accendiSuoni(g, api, true).then(() => { vai = true; dlg.close(); }, (e) => { dlg.remove(); errore(e); }));
    dlg.addEventListener('close', () => { dlg.remove(); fine(vai); });
  });
}
