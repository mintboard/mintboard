/* M57.4: ZIP senza dipendenze. leggiZip apre un file .zip (xlsx compreso: deflate con DecompressionStream),
 * scriviZip ne fa uno senza compressione (le immagini PNG e JPEG sono già compresse). Va nel browser e in Node 18+. */

const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
export function crc32(b) { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }

const testo = new TextEncoder();
const inByte = async (x) => (x instanceof Uint8Array ? x : typeof x === 'string' ? testo.encode(x) : new Uint8Array(await x.arrayBuffer()));

/** I file di uno zip: Map nome → Uint8Array (le cartelle si saltano). */
export async function leggiZip(dati) {
  const b = await inByte(dati), v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  let e = b.length - 22;
  while (e >= 0 && v.getUint32(e, true) !== 0x06054B50) e--;   // fine della directory centrale (c'è un commento facoltativo in coda)
  if (e < 0) throw new Error('Non è un file ZIP (né un Excel .xlsx)');
  const n = v.getUint16(e + 10, true), out = new Map();
  let p = v.getUint32(e + 16, true);
  for (let i = 0; i < n; i++) {
    if (v.getUint32(p, true) !== 0x02014B50) throw new Error('ZIP rovinato');
    const metodo = v.getUint16(p + 10, true), dim = v.getUint32(p + 20, true), ln = v.getUint16(p + 28, true), lx = v.getUint16(p + 30, true), lc = v.getUint16(p + 32, true), loc = v.getUint32(p + 42, true);
    const nome = new TextDecoder().decode(b.subarray(p + 46, p + 46 + ln));
    p += 46 + ln + lx + lc;
    if (nome.endsWith('/')) continue;
    const ini = loc + 30 + v.getUint16(loc + 26, true) + v.getUint16(loc + 28, true), grezzi = b.subarray(ini, ini + dim);
    if (metodo === 0) out.set(nome, grezzi.slice());
    else if (metodo === 8) out.set(nome, new Uint8Array(await new Response(new Blob([grezzi]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()));
    else throw new Error(`ZIP con una compressione che non conosco (${metodo})`);
  }
  return out;
}

/** Uno zip (Blob) da [{nome, dati}], dati = stringa, Uint8Array o Blob. */
export async function scriviZip(file) {
  const parti = [], centrale = [];
  let off = 0;
  const ora = new Date(), dt = ((ora.getFullYear() - 1980) << 25) | ((ora.getMonth() + 1) << 21) | (ora.getDate() << 16) | (ora.getHours() << 11) | (ora.getMinutes() << 5) | (ora.getSeconds() >> 1);
  for (const f of file) {
    const nome = testo.encode(f.nome), d = await inByte(f.dati), crc = crc32(d);
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034B50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true); h.setUint32(10, dt, true);
    h.setUint32(14, crc, true); h.setUint32(18, d.length, true); h.setUint32(22, d.length, true); h.setUint16(26, nome.length, true);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014B50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint32(12, dt, true);
    c.setUint32(16, crc, true); c.setUint32(20, d.length, true); c.setUint32(24, d.length, true); c.setUint16(28, nome.length, true); c.setUint32(42, off, true);
    parti.push(new Uint8Array(h.buffer), nome, d); centrale.push(new Uint8Array(c.buffer), nome);
    off += 30 + nome.length + d.length;
  }
  const dimC = centrale.reduce((s, x) => s + x.length, 0), fine = new DataView(new ArrayBuffer(22));
  fine.setUint32(0, 0x06054B50, true); fine.setUint16(8, file.length, true); fine.setUint16(10, file.length, true); fine.setUint32(12, dimC, true); fine.setUint32(16, off, true);
  return new Blob([...parti, ...centrale, new Uint8Array(fine.buffer)], { type: 'application/zip' });
}

/** Il primo foglio di un .xlsx come righe di testo (stringhe condivise, numeri, booleani, testo in linea). */
export async function leggiXlsx(dati, { DOMParser: DP = globalThis.DOMParser } = {}) {
  const z = await leggiZip(dati), xml = (n) => (z.has(n) ? new DP().parseFromString(new TextDecoder().decode(z.get(n)), 'application/xml') : null);
  const condivise = [...(xml('xl/sharedStrings.xml')?.getElementsByTagName('si') || [])].map((si) => [...si.getElementsByTagName('t')].map((t) => t.textContent).join(''));
  // il primo foglio del libro, nell'ordine delle schede
  const wb = xml('xl/workbook.xml'), rel = xml('xl/_rels/workbook.xml.rels');
  const rid = wb?.getElementsByTagName('sheet')[0]?.getAttribute('r:id');
  const dest = rid && [...(rel?.getElementsByTagName('Relationship') || [])].find((r) => r.getAttribute('Id') === rid)?.getAttribute('Target');
  const foglio = xml(dest ? `xl/${dest.replace(/^\/?xl\//, '')}` : 'xl/worksheets/sheet1.xml');
  if (!foglio) throw new Error('Nessun foglio nel file Excel');
  const col = (ref) => { let n = 0; for (const ch of ref.replace(/\d+$/, '')) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1; };
  const righe = [];
  for (const r of foglio.getElementsByTagName('row')) {
    const riga = [];
    for (const c of r.getElementsByTagName('c')) {
      const t = c.getAttribute('t'), v = c.getElementsByTagName('v')[0]?.textContent ?? '';
      riga[col(c.getAttribute('r') || 'A1')] = t === 's' ? condivise[Number(v)] ?? '' : t === 'inlineStr' ? [...c.getElementsByTagName('t')].map((x) => x.textContent).join('') : t === 'b' ? (v === '1' ? 'TRUE' : 'FALSE') : v;
    }
    righe[Number(r.getAttribute('r') || righe.length + 1) - 1] = Array.from(riga, (x) => x ?? '');
  }
  return Array.from(righe, (x) => x || []).filter((x, i, a) => x.some(Boolean) || a.slice(i).some((y) => y?.some(Boolean)));
}
