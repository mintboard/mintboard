/* M61.7: i testi che il giocatore vede in un regole.gd e la loro copertura in func inglese().
 * Uso: node dashboard/testi-regole.mjs <regole.gd>  → lo scheletro di inglese() con i testi che mancano.
 * shortcut: i testi si riconoscono a occhio (letterali con una lettera, non chiavi né percorsi né colori); un testo costruito
 * concatenando pezzi ("Scarti " + x) sfugge: se serve, si aggiunge a mano il suo modello ("Scarti %s"). */
import fs from 'node:fs';

const NON_TESTO = /^(res|user):\/\/|\.(png|jpe?g|svg|gd|json|tscn|md)$|^#[0-9a-f]{3,8}$|^[%\d\s.,:;+\-×x/()]*[a-z]?$/i;
const SOLO_IT = new Set(['descrizione', 'regole_brevi']);   // hanno i loro campi _en in info()

/** I letterali che sembrano testo visibile, senza duplicati (le chiavi di dizionario e il corpo di inglese() esclusi). */
export function testiRegole(src) {
  const corpo = src.replace(/func inglese\(\)[\s\S]*?(?=\nfunc |\nstatic func |$)/, '').replace(/^\s*#.*$/gm, '').replace(/##.*$/gm, '');
  const out = new Set();
  for (const m of corpo.matchAll(/"((?:[^"\\\n]|\\.)*)"(\s*:)?/g)) {
    const x = m[1].replace(/\\n/g, '\n').replace(/\\"/g, '"');
    if (m[2] || !/\p{L}{2}/u.test(x) || NON_TESTO.test(x) || /^[a-z0-9_]+$/.test(x)) continue;   // id interni minuscoli: non si mostrano
    const prima = corpo.slice(Math.max(0, m.index - 20), m.index);
    if (/_en":\s*$/.test(prima)) continue;   // è già l'inglese
    if ([...SOLO_IT].some((k) => prima.includes(`"${k}":`))) continue;
    out.add(x);
  }
  return [...out];
}

const FUNC = /func inglese\(\)[\s\S]*?(?=\nfunc |\nstatic func |$)/;
const chiaro = (x) => x.replace(/\\n/g, '\n').replace(/\\"/g, '"');
/** Le chiavi del dizionario restituito da func inglese(). */
export function chiaviInglese(src) {
  return [...(src.match(FUNC)?.[0] || '').matchAll(/"((?:[^"\\]|\\.)*)"\s*:/g)].map((m) => chiaro(m[1]));
}
/** Le coppie italiano → inglese già scritte in func inglese(). */
export function vociInglese(src) {
  return new Map([...(src.match(FUNC)?.[0] || '').matchAll(/"((?:[^"\\]|\\.)*)"\s*:\s*"((?:[^"\\]|\\.)*)"/g)].map((m) => [chiaro(m[1]), chiaro(m[2])]));
}

const modello = (k) => new RegExp(`^${k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%[sd]/g, '(.+?)')}$`, 's');

/** I testi senza inglese: né chiave esatta né un modello con %s/%d che combacia; un testo che è esso stesso un modello vale se è chiave. */
export function senzaInglese(src) {
  const chiavi = chiaviInglese(src), esatte = new Set(chiavi), modelli = chiavi.filter((k) => /%[sd]/.test(k)).map(modello);
  return testiRegole(src).filter((t) => !esatte.has(t) && !modelli.some((re) => re.test(t)));
}

// ---------- M78.4 (E15): l'inglese lo scrive il server con Haiku ----------
const CAMPI = ['nome', 'descrizione', 'regole_brevi'];   // in info(): l'inglese sta accanto, in <campo>_en
const INFO = /func info\(\)[\s\S]*?(?=\nfunc |\nstatic func |$)/;
const campo = (src, k) => { const m = (src.match(INFO)?.[0] || '').match(new RegExp(`"${k}":\\s*"((?:[^"\\\\]|\\\\.)*)"`)); return m ? chiaro(m[1]) : ''; };
export const segnaposto = (t) => (t.match(/%[sd]/g) || []).join();
/** Cosa manca in inglese: { campi: {descrizione, regole_brevi}, testi: [...] }. prima = il file com'era prima del turno (un campo cambiato
 *  con il suo inglese rimasto uguale va rifatto); altri = testi che il giocatore vede e che non stanno nel codice (nomi delle zone). */
export function daTradurre(src, prima = '', altri = []) {
  const campi = {};
  for (const k of CAMPI) { const it = campo(src, k), en = campo(src, k + '_en'); if (it && (!en || (campo(prima, k) && campo(prima, k) !== it && campo(prima, k + '_en') === en))) campi[k] = it; }
  const chiavi = new Set(chiaviInglese(src));
  const nomi = [...src.replace(FUNC, '').matchAll(/"(\p{Lu}\p{L}[^"\\\n]*)"\s*:/gu)].map((m) => m[1]);   // {"Rosso": …}: nomi usati come chiavi, che finiscono nei testi con %s
  return { campi, testi: [...new Set([...senzaInglese(src), ...[...nomi, ...altri].filter((t) => typeof t === 'string' && /\p{L}{2}/u.test(t) && !chiavi.has(t))])] };
}
const APRE = /(func inglese\(\)[^\n]*\n(?:\s*#[^\n]*\n)*\s*return \{)[ \t]*\n?/;
/** false se inglese() è scritto a mano in un altro modo: lì non si aggiunge niente, quindi non si traduce nemmeno. */
export const siTraduce = (src) => !FUNC.test(src) || APRE.test(src);
/** regole.gd con le traduzioni aggiunte (Map italiano → inglese); una traduzione con segnaposto diversi si scarta e resta l'italiano. */
export function conInglese(src, { campi, testi }, traduzioni) {
  let info = src.match(INFO)?.[0] || '';
  const prima = info;
  for (const [k, it] of Object.entries(campi)) {
    const en = traduzioni.get(it);
    if (!en) continue;
    const riga = `"${k}_en": ${JSON.stringify(en)}`, vecchia = new RegExp(`"${k}_en":\\s*"(?:[^"\\\\]|\\\\.)*"`);
    info = vecchia.test(info) ? info.replace(vecchia, () => riga) : info.replace(`"${k}":`, () => `${riga}, "${k}":`);
  }
  src = src.replace(prima, () => info);
  const righe = testi.filter((t) => traduzioni.get(t) && segnaposto(t) === segnaposto(traduzioni.get(t)));
  if (!righe.length) return src;
  const rientro = /^\t/m.test(src) ? '\t' : src.match(/^ +/m)?.[0] || '\t';   // Godot non accetta spazi e tabulazioni nello stesso file
  const voci = righe.map((t) => `${rientro}${rientro}${JSON.stringify(t)}: ${JSON.stringify(traduzioni.get(t))},\n`).join('');
  if (!FUNC.test(src)) return `${src.trimEnd()}\n\nfunc inglese() -> Dictionary:\n${rientro}return {\n${voci}${rientro}}\n`;
  return src.replace(APRE, (x) => `${x.trimEnd()}\n${voci}`);
}

if (process.argv[1]?.endsWith('testi-regole.mjs') && process.argv[2]) {
  const mancano = senzaInglese(fs.readFileSync(process.argv[2], 'utf8'));
  console.log(`func inglese() -> Dictionary:\n\treturn {\n${mancano.map((t) => `\t\t${JSON.stringify(t)}: "",`).join('\n')}\n\t}`);
}
