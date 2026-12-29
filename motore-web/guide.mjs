// Quali guide servono all'AI per un regolamento: parole chiave, senza AI. Così legge solo la sua famiglia.
const FAMIGLIE = {
  prese: /(?<!\bcart[ae] )\bpres[ae]\b(?! (?:in|da|dal|dalla|dallo) )|briscol|\btrump|\btricks?\b|follow suit|rispondere al seme|atout/gi,
  draft: /\bdraft|pass(?:a|ano|ate|are) (?:la|le|il)[^.]{0,20}\b(?:mano|mani|carte rimaste|resto)\b|pass (?:your|the|their)[^.]{0,20}(?:hand|cards)|carta di ogni mano|last card of each hand/gi,
  mazzetto: /deck.?build|(?:proprio|tuo|suo|personale) mazzo|mazzo (?:personale|di partenza|iniziale)|(?:your|own|starting) deck|(?:tuoi|propri) scarti|your discard/gi,
  aste: /\bast[ae]\b|\boffert[aei]\b|rilanc|\boffr(?:e|i|ono)\b|\bauctions?\b|\bbid(?:s|ding)?\b/gi,
  dadi: /\bdad[oi]\b|\bdice\b|\bdie\b/gi,
  caselle: /casell[ae]|percorso|tracciato|traguardo|\bpedin[ae]|lavorator[ei]|\bmeeple|\bworkers?\b|\bspaces?\b|\btrack\b|\bboard\b|tabellone/gi,
  costi: /\bcost[oia]|\bpag(?:a|hi|are|ando)\b|\bmonet[ae]\b|risors[ae]|\bcoins?\b|\bpay|\bresources?|a (?:tua )?scelta|giocatore (?:a scelta|che vuoi)|of your choice|\bcompra/gi,
};
/** I nomi dei file da dare all'AI, nell'ordine in cui leggerli, relativi a motore-web/. Il gioco di base legge sempre guida-carte.md.
 *  soloWeb: anche le famiglie che gioca solo il browser (le aste, finché Godot non le sa fare). */
export function guidePer(testo, { soloWeb = false } = {}) {
  const n = Object.fromEntries(Object.entries(FAMIGLIE).map(([k, r]) => [k, (String(testo).match(r) || []).length])), carte = (String(testo).match(/\bcart[ae]\b|\bcards?\b|mazzo|\bdeck\b/gi) || []).length;
  const pedine = /\bavanz(?:i|a|are|ano)\b|percorso|tracciato|traguardo|\bpedin|lavorator|\bmeeple|\bworker|\bpawn|\btrack\b|\bboard\b|tabellone/i.test(testo);   // «casella» da sola è anche quella di una scheda di dadi
  if (n.caselle && n.caselle > carte && (pedine || !n.dadi)) return ['guide/caselle.md'];
  if (n.dadi && n.dadi > carte) return ['guide/dadi.md'];
  // le aste vengono prima: «rilancio» e «offerta» non stanno nei testi delle altre famiglie (le promesse delle prese si «dicono»)
  if (soloWeb && n.aste > 1 && !(n.prese > n.aste)) return ['guida-carte.md', 'guide/aste.md'];
  if (n.prese === 1 && String(testo).length > 1500) n.prese = 0;   // un gioco di prese lo dice molte volte: una sola in un testo lungo è «dopo ogni presa»
  const [prima] = ['prese', 'draft', 'mazzetto'].filter((k) => n[k]).sort((a, b) => n[b] - n[a]), costi = prima === 'mazzetto' || (prima !== 'prese' && n.costi);
  return ['guida-carte.md', ...(costi ? ['guide/costi.md'] : []), ...(prima ? [`guide/${prima}.md`] : [])];
}
