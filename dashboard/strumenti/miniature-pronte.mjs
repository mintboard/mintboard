// Fa in un colpo le miniature (?w=480) delle immagini dei cataloghi, quando si costruisce l'immagine dello studio online.
// Uso: node dashboard/strumenti/miniature-pronte.mjs <godot>     Esce con 1 se ne manca qualcuna.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { fileMiniatura } from '../server.mjs';

const QUI = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.join(QUI, '..', '..'), DIGITAL = path.join(ROOT, 'digital');
const voci = [];
for (const dir of ['template-giochi', 'meccaniche', 'digital/anteprime', 'digital/modelli', 'digital/temi', 'digital/componenti']) {
  const base = path.join(ROOT, dir);
  if (!fs.existsSync(base)) continue;
  for (const n of fs.readdirSync(base, { recursive: true })) {
    const p = path.join(base, n), st = /\.(png|jpe?g|webp)$/i.test(n) && fs.statSync(p);
    if (st && st.size > 60 * 1024) voci.push([p, fileMiniatura(p, 480), 480]);
  }
}
const cartella = path.dirname(voci[0][1]), n = Math.min(4, availableParallelism());
fs.mkdirSync(cartella, { recursive: true });
await Promise.all(Array.from({ length: n }, (_, i) => new Promise((ok) => {
  const lista = path.join(cartella, `pronte-${i}.json`);
  fs.writeFileSync(lista, JSON.stringify(voci.filter((_v, k) => k % n === i)));
  spawn(process.argv[2], ['--headless', '--path', DIGITAL, '-s', path.join(QUI, 'miniature.gd'), '--', lista], { stdio: 'inherit' })
    .on('error', console.error).on('close', () => { fs.rmSync(lista); ok(); });
})));
const mancano = voci.filter((v) => !fs.existsSync(v[1]));
const mb = (f) => Math.round(voci.reduce((n, v) => n + (fs.existsSync(v[f]) ? fs.statSync(v[f]).size : 0), 0) / 1e6);
console.log(`miniature pronte: ${voci.length - mancano.length} su ${voci.length}, da ${mb(0)} a ${mb(1)} MB`);
if (mancano.length) { console.error(mancano.slice(0, 10).map((v) => v[0]).join('\n')); process.exit(1); }
process.exit(0);
