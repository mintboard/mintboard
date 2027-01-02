// Solo per test.mjs. La versione da scaricare è solo in inglese, ma le prove confrontano i testi italiani (la prima voce di ogni
// coppia): qui si mette l'italiano al posto dell'inglese prima che gli altri file leggano il dizionario. Online non fa niente.
import { T, LINGUE } from './public/lingua.js';
const inglese = Object.fromEntries(Object.entries(T).map(([k, v]) => [k, v[1]])), solo = LINGUE.length === 1;
if (solo) for (const v of Object.values(T)) v[1] = v[0];
export const rimetti = () => { if (solo) for (const [k, v] of Object.entries(T)) v[1] = inglese[k]; };
