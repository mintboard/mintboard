// M52.2: i controlli "alla Canva" in comune fra gli editor della dashboard (tabellone, carte, plancia): allinea e distribuisci,
// ordine dei livelli, selezione con il riquadro, gruppi. Funzioni pure su elenchi di elementi {id, x, y, w, h, bloccato?, gruppo?}.

const ALLINEA = [
  ['sinistra', 'Allinea a sinistra', 'M4 3v18M8 7h10M8 15h6'], ['centro', 'Centra in orizzontale', 'M12 3v18M6 7h12M8 15h8'], ['destra', 'Allinea a destra', 'M20 3v18M6 7h10M10 15h6'],
  ['alto', 'Allinea in alto', 'M3 4h18M7 8v10M15 8v6'], ['mezzo', 'Centra in verticale', 'M3 12h18M7 6v12M15 8v8'], ['basso', 'Allinea in basso', 'M3 20h18M7 6v10M15 10v6'],
  ['dist-o', 'Distribuisci in orizzontale', 'M3 4v16M21 4v16M9 8v8M15 8v8'], ['dist-v', 'Distribuisci in verticale', 'M4 3h16M4 21h16M8 9h8M8 15h8'], ['misura', 'Stessa misura', 'M4 6h7v7H4zM13 6h7v7h-7z'],
];

/** La barra Allinea (bottoni data-allinea="<k>"). */
export const barraAllinea = () => `<div class="ec-allinea" role="toolbar" aria-label="Allinea">${ALLINEA.map(([k, t, d]) => `<button type="button" class="btn ghost small icon" data-allinea="${k}" title="${t}" aria-label="${t}"><svg viewBox="0 0 24 24" width="18" height="18"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2"/></svg></button>`).join('')}</div>`;

/** Allinea o distribuisce gli elementi (almeno 2) dentro il riquadro che li contiene tutti; "misura" dà a tutti la misura del primo. */
export function allinea(cc, k) {
  if (cc.length < 2) return;
  const minX = Math.min(...cc.map((c) => c.x)), maxX = Math.max(...cc.map((c) => c.x + c.w));
  const minY = Math.min(...cc.map((c) => c.y)), maxY = Math.max(...cc.map((c) => c.y + c.h));
  if (k === 'sinistra') cc.forEach((c) => { c.x = minX; });
  if (k === 'destra') cc.forEach((c) => { c.x = maxX - c.w; });
  if (k === 'centro') cc.forEach((c) => { c.x = (minX + maxX) / 2 - c.w / 2; });
  if (k === 'alto') cc.forEach((c) => { c.y = minY; });
  if (k === 'basso') cc.forEach((c) => { c.y = maxY - c.h; });
  if (k === 'mezzo') cc.forEach((c) => { c.y = (minY + maxY) / 2 - c.h / 2; });
  if (k === 'dist-o') { const s = [...cc].sort((a, z) => a.x - z.x); const tot = s.reduce((t, c) => t + c.w, 0); const gap = (maxX - minX - tot) / (s.length - 1); let x = minX; s.forEach((c) => { c.x = x; x += c.w + gap; }); }
  if (k === 'dist-v') { const s = [...cc].sort((a, z) => a.y - z.y); const tot = s.reduce((t, c) => t + c.h, 0); const gap = (maxY - minY - tot) / (s.length - 1); let y = minY; s.forEach((c) => { c.y = y; y += c.h + gap; }); }
  if (k === 'misura') { const m = cc[0]; cc.forEach((c) => { c.w = m.w; c.h = m.h; }); }
}

const ORDINE = [
  ['avanti', 'Porta avanti', 'Ctrl+]', '<rect x="9" y="9" width="11" height="11" rx="1.5" fill="currentColor"/><rect x="4" y="4" width="11" height="11" rx="1.5" fill="none" stroke="currentColor" stroke-width="2"/>'],
  ['indietro', 'Porta indietro', 'Ctrl+[', '<rect x="9" y="9" width="11" height="11" rx="1.5" fill="none" stroke="currentColor" stroke-width="2"/><rect x="4" y="4" width="11" height="11" rx="1.5" fill="currentColor"/>'],
  ['primo', 'In primo piano', 'Ctrl+Maiusc+]', '<path d="M12 3v10M7 8l5-5 5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M4 17h16M4 21h16" stroke="currentColor" stroke-width="2"/>'],
  ['fondo', 'In fondo', 'Ctrl+Maiusc+[', '<path d="M4 3h16M4 7h16" stroke="currentColor" stroke-width="2"/><path d="M12 21V11M7 16l5 5 5-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'],
];
/** Design (M52.2): i 4 comandi d'ordine come un gruppo segmentato di icone da 32 px (bottoni data-<attr>="<k>"). */
export const barraOrdine = (attr = 'fai') => `<div class="cv-segmenti" role="group" aria-label="Ordine">${ORDINE.map(([k, t, s, d]) => `<button type="button" data-${attr}="${k}" title="${t} (${s})" aria-label="${t}"><svg viewBox="0 0 24 24" width="18" height="18">${d}</svg></button>`).join('')}</div>`;

/** Ordine dei livelli (l'ultimo dell'elenco è davanti): avanti, indietro, primo (in primo piano), fondo. Gli elementi scelti
 *  si muovono insieme e tengono il loro ordine; sotto l'indice minimo non si scende (la cornice bloccata della carta). */
export function riordina(L, ids, a, minimo = 0) {
  const s = new Set(ids);
  if (a === 'primo') { const via = L.filter((e) => s.has(e.id)); L.splice(0, L.length, ...L.filter((e) => !s.has(e.id)), ...via); }
  if (a === 'fondo') { const via = L.filter((e, i) => s.has(e.id) && i >= minimo); const resto = L.filter((e) => !via.includes(e)); resto.splice(minimo, 0, ...via); L.splice(0, L.length, ...resto); }
  if (a === 'avanti') for (let i = L.length - 2; i >= 0; i--) if (s.has(L[i].id) && !s.has(L[i + 1].id)) [L[i], L[i + 1]] = [L[i + 1], L[i]];
  if (a === 'indietro') for (let i = minimo + 1; i < L.length; i++) if (s.has(L[i].id) && !s.has(L[i - 1].id)) [L[i], L[i - 1]] = [L[i - 1], L[i]];
}

/** Gli id degli elementi che il riquadro r {x, y, w, h} tocca (selezione col rettangolo). */
export const nelRiquadro = (L, r) => L.filter((e) => e.x < r.x + r.w && e.x + e.w > r.x && e.y < r.y + r.h && e.y + e.h > r.y).map((e) => e.id);

/** La selezione allargata ai gruppi: chi tocca un elemento di un gruppo prende tutto il gruppo. */
export function conGruppi(L, ids) {
  const s = new Set(ids), gr = new Set(L.filter((e) => s.has(e.id) && e.gruppo).map((e) => e.gruppo));
  for (const e of L) if (gr.has(e.gruppo)) s.add(e.id);
  return s;
}

/** Raggruppa gli elementi scelti (almeno 2) in un gruppo nuovo; separa toglie il gruppo. */
export function raggruppa(L, ids) {
  const s = new Set(ids);
  if (s.size < 2) return;
  const g = `g${Date.now().toString(36)}`;
  for (const e of L) if (s.has(e.id)) e.gruppo = g;
}
export function separa(L, ids) {
  const s = new Set(ids);
  for (const e of L) if (s.has(e.id)) delete e.gruppo;
}

/** Livelli: trascinare una riga la riordina; una linea cobalto di 2 px mostra dove cade. lv = la lista [data-livelli] con righe
 *  [data-liv][draggable] dal davanti al fondo; linea = l'elemento della linea (dentro un genitore con position: relative).
 *  elenco() dà gli elementi (l'ultimo è davanti), fissi(L) quelli in fondo che non si spostano (la cornice bloccata della carta),
 *  cambia(nuovo) riceve l'elenco riordinato. */
export function trascinaLivelli(lv, linea, { elenco, fissi = () => [], cambia }) {
  let da = null, dove = null;
  const posto = (ev) => {
    const righe = [...lv.querySelectorAll('[data-liv]')].filter((r) => r.draggable);
    for (const [i, r] of righe.entries()) { const b = r.getBoundingClientRect(); if (ev.clientY < b.top + b.height / 2) return { i, y: b.top }; }
    const b = righe.at(-1).getBoundingClientRect(); return { i: righe.length, y: b.bottom };
  };
  lv.addEventListener('dragstart', (ev) => { const li = ev.target.closest('[data-liv]'); da = li?.dataset.liv; if (!da) return; ev.dataTransfer.setData('application/x-reiner-liv', da); ev.dataTransfer.effectAllowed = 'move'; li.classList.add('trascinata'); });
  lv.addEventListener('dragover', (ev) => {
    if (!da) return; ev.preventDefault();
    dove = posto(ev);
    const pb = linea.parentElement, lb = pb.getBoundingClientRect(), vb = lv.getBoundingClientRect();
    Object.assign(linea.style, { top: `${dove.y - lb.top + pb.scrollTop - 1}px`, left: `${vb.left - lb.left}px`, width: `${vb.width}px` }); linea.hidden = false;
  });
  lv.addEventListener('dragend', () => { da = null; linea.hidden = true; lv.querySelector('.trascinata')?.classList.remove('trascinata'); });
  lv.addEventListener('drop', (ev) => {
    ev.preventDefault(); linea.hidden = true;
    if (!da || !dove) return;
    const L = elenco(), fondo = fissi(L);
    const ordine = L.filter((e) => !fondo.includes(e)).reverse();   // dal davanti
    const e = L.find((x) => x.id === da), prima = ordine.indexOf(e);
    let i = dove.i; if (prima < i) i--;
    da = null;
    if (prima < 0 || i === prima) return;
    ordine.splice(prima, 1); ordine.splice(i, 0, e);
    cambia([...fondo, ...ordine.reverse()]);
  });
}
