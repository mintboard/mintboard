// M72.3: valuta le misure «al tavolo vero» (strumenti/tavolo_vero.gd) con le soglie di digital/tavolo-vero.json.
// Un solo modulo per il rapporto di AI Playtest e la chat: le soglie sono indicative, si cambiano nel file di config.

/** Il target dal peso del gioco (scala BGG 1-5): senza peso vale il gioco medio, cioè le soglie così come sono. */
export function target(peso, cfg) {
  if (!peso) return 'medio';
  for (const [k, max] of Object.entries(cfg.pesi || {})) if (peso < max) return k;
  return 'evento';
}

/** Le soglie ok/problema di una misura, corrette per il target secondo la sua «scala». */
export function soglie(def, cfg, peso) {
  const m = cfg.moltiplicatori?.[target(peso, cfg)] ?? 1;
  const f = def.scala === 'peso' ? m : def.scala === 'attesa' ? Math.min(m, cfg.moltiplicatore_max_attesa ?? 1.25) : 1;
  return { ok: def.ok * f, problema: def.problema * f };
}

/** [{chiave, def, valore, ok, problema, stato}] nell'ordine del config; stato: ok | attenzione | problema | non_misurabile. */
export function valuta(misure, cfg, peso) {
  return Object.entries(cfg.misure || {}).map(([chiave, def]) => {
    const valore = misure?.[chiave];
    const s = soglie(def, cfg, peso);
    const stato = typeof valore !== 'number' ? 'non_misurabile' : valore > s.problema ? 'problema' : valore > s.ok ? 'attenzione' : 'ok';
    return { chiave, def, valore: typeof valore === 'number' ? valore : null, ...s, stato };
  });
}

/** Il valore come lo legge un designer: 44%, 2 min 40 s, 120. */
export function formato(v, unita) {
  if (v == null) return '—';
  if (unita === '%') return `${Math.round(v * 100)}%`;
  if (unita === 'min') {
    const s = Math.round(v * 60);
    return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min${s % 60 ? ` ${s % 60} s` : ''}`;
  }
  return (Math.round(v * 10) / 10).toLocaleString(globalThis.localStorage?.getItem('reiner.lingua') === 'en' ? 'en-US' : 'it-IT');
}

/** Gli avvisi da mostrare: fuori soglia, non chiusi con «Non è un problema» (salvo peggioramento ≥ 25%), il più grave per primo. */
export function avvisi(righe, chiusi = {}) {
  const grav = (r) => (r.stato === 'problema' ? 2 : 1) * 1000 + r.valore / r.ok;
  return righe.filter((r) => (r.stato === 'attenzione' || r.stato === 'problema') && !(chiusi[r.chiave] != null && r.valore < chiusi[r.chiave] * 1.25))
    .sort((a, b) => grav(b) - grav(a));
}
