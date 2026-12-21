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
    if ([...SOLO_IT].some((k) => prima.includes(`"${k}":`))) continue;
    out.add(x);
  }
  return [...out];
}

/** Le chiavi del dizionario restituito da func inglese(). */
export function chiaviInglese(src) {
  const f = src.match(/func inglese\(\)[\s\S]*?(?=\nfunc |\nstatic func |$)/)?.[0] || '';
  return [...f.matchAll(/"((?:[^"\\]|\\.)*)"\s*:/g)].map((m) => m[1].replace(/\\n/g, '\n').replace(/\\"/g, '"'));
}

const modello = (k) => new RegExp(`^${k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%[sd]/g, '(.+?)')}$`, 's');

/** I testi senza inglese: né chiave esatta né un modello con %s/%d che combacia; un testo che è esso stesso un modello vale se è chiave. */
export function senzaInglese(src) {
  const chiavi = chiaviInglese(src), esatte = new Set(chiavi), modelli = chiavi.filter((k) => /%[sd]/.test(k)).map(modello);
  return testiRegole(src).filter((t) => !esatte.has(t) && !modelli.some((re) => re.test(t)));
}

if (process.argv[1]?.endsWith('testi-regole.mjs') && process.argv[2]) {
  const mancano = senzaInglese(fs.readFileSync(process.argv[2], 'utf8'));
  console.log(`func inglese() -> Dictionary:\n\treturn {\n${mancano.map((t) => `\t\t${JSON.stringify(t)}: "",`).join('\n')}\n\t}`);
}
