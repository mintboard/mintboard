// M18: dal file del regolamento al testo, in locale e senza AI (conoscenza/leggere-un-regolamento.md § 1).
// PDF con pdftotext (c'è in Git for Windows), Word e LibreOffice leggendo lo zip a mano (zlib di Node),
// testo e Markdown così come sono. Poi la pulizia e la divisione nei chip (da digital/ricerca/regolamenti/pulisci.mjs).
import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { execFile } from 'node:child_process';

const MAX_APERTO = 150 * 1024 * 1024;   // un file piccolo può aprirsi in gigabyte: oltre, non si legge
const leggiFile = async (f) => { if ((await fs.stat(f)).size > MAX_APERTO) throw new Error('Il file è troppo grande da leggere'); return fs.readFile(f); };
/** I file di uno zip (docx, odt): nome → Buffer. Legge la directory centrale; metodi 0 (stored) e 8 (deflate). */
export function leggiZip(buf, massimo = MAX_APERTO) {
  let fine = buf.length - 22;
  while (fine >= 0 && buf.readUInt32LE(fine) !== 0x06054b50) fine--;
  if (fine < 0) throw new Error('Non è uno zip valido');
  const n = buf.readUInt16LE(fine + 10);
  let p = buf.readUInt32LE(fine + 16);
  const out = {};
  let resto = massimo;
  for (let i = 0; i < n; i++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) break;
    const metodo = buf.readUInt16LE(p + 10), compresso = buf.readUInt32LE(p + 20);
    const lNome = buf.readUInt16LE(p + 28), lExtra = buf.readUInt16LE(p + 30), lComm = buf.readUInt16LE(p + 32);
    const locale = buf.readUInt32LE(p + 42);
    const nome = buf.toString('utf8', p + 46, p + 46 + lNome);
    const inizio = locale + 30 + buf.readUInt16LE(locale + 26) + buf.readUInt16LE(locale + 28);
    const dati = buf.subarray(inizio, inizio + compresso);
    if (metodo === 0) out[nome] = dati;
    else if (metodo === 8) {
      try { out[nome] = zlib.inflateRawSync(dati, { maxOutputLength: Math.max(1, resto) }); } catch (e) { throw e.code === 'ERR_BUFFER_TOO_LARGE' ? new Error('Il file, aperto, è troppo grande da leggere') : e; }
      resto -= out[nome].length;
    }
    p += 46 + lNome + lExtra + lComm;
  }
  return out;
}

const entita = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (m, d) => String.fromCharCode(+d)).replace(/&amp;/g, '&');

/** Word: i paragrafi di word/document.xml, con i titoli (Heading1..3, Titolo1..3) come "#" e le tabelle come righe "a | b". */
export function testoDocx(xml) {
  const righe = [];
  const corpo = xml.replace(/<w:tbl>[\s\S]*?<\/w:tbl>/g, (t) => '\n' + [...t.matchAll(/<w:tr[\s>][\s\S]*?<\/w:tr>/g)].map((r) => [...r[0].matchAll(/<w:tc[\s>][\s\S]*?<\/w:tc>/g)].map((c) => [...c[0].matchAll(/<w:t[^>]*>([^<]*)<\/w:t>/g)].map((x) => x[1]).join('')).join(' | ')).join('\n') + '\n');
  for (const blocco of corpo.split(/<\/w:p>/)) {
    const testo = entita([...blocco.matchAll(/<w:t[^>]*>([^<]*)<\/w:t>|<w:tab\/>|<w:br\/>/g)].map((m) => m[1] ?? ' ').join('')).trim();
    const fuori = entita(blocco.replace(/<[^>]+>/g, '')).trim();   // le righe delle tabelle già scritte sopra
    const stile = blocco.match(/<w:pStyle w:val="([^"]+)"/)?.[1] || '';
    const liv = stile.match(/^(?:Heading|Titolo|Title)(\d)?$/i);
    if (testo) righe.push(liv ? `${'#'.repeat(Math.min(3, +(liv[1] || 1)))} ${testo}` : testo);
    else if (fuori.includes(' | ')) righe.push(...fuori.split('\n').map((r) => r.trim()).filter(Boolean));
  }
  return righe.join('\n');
}

/** LibreOffice: content.xml, <text:h> come titoli e <text:p> come paragrafi. */
export function testoOdt(xml) {
  return [...xml.matchAll(/<text:(h|p)\b([^>]*)>([\s\S]*?)<\/text:\1>/g)].map((m) => {
    const t = entita(m[3].replace(/<text:tab\/>/g, ' ').replace(/<[^>]+>/g, '')).trim();
    if (!t) return '';
    const liv = m[2].match(/text:outline-level="(\d)"/)?.[1];
    return m[1] === 'h' ? `${'#'.repeat(Math.min(3, +(liv || 1)))} ${t}` : t;
  }).filter(Boolean).join('\n');
}

const xmlTesto = (s) => s.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
const numeroIn = (nome) => Number(nome.match(/(\d+)\.xml$/)?.[1] || 0);

/** M23: il testo di un .xlsx (zip di XML): un blocco per foglio, righe con le celle separate da tabulazioni. */
export function testoXlsx(z) {
  const condivise = [...(z['xl/sharedStrings.xml']?.toString('utf8') || '').matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => xmlTesto(m[1]));
  const nomi = [...(z['xl/workbook.xml']?.toString('utf8') || '').matchAll(/<sheet [^>]*name="([^"]*)"/g)].map((m) => xmlTesto(m[1]));
  const fogli = Object.keys(z).filter((k) => /^xl\/worksheets\/sheet\d+\.xml$/.test(k)).sort((a, b) => numeroIn(a) - numeroIn(b));
  return fogli.map((k, i) => {
    const righe = [...z[k].toString('utf8').matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)].map((r) =>
      [...r[1].matchAll(/<c ([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)].map((c) => {
        const corpo = c[2] || '';
        if (/t="s"/.test(c[1])) return condivise[Number(corpo.match(/<v>(\d+)<\/v>/)?.[1])] ?? '';
        if (/t="inlineStr"/.test(c[1])) return xmlTesto(corpo);
        return xmlTesto(corpo.match(/<v>([\s\S]*?)<\/v>/)?.[1] || '');
      }).join('\t').replace(/\t+$/, ''));
    return `## Foglio ${nomi[i] || i + 1}\n\n${righe.filter((r) => r.trim()).join('\n')}`;
  }).join('\n\n');
}

/** M23: il testo di un .pptx: un blocco per diapositiva, un paragrafo per riga (e le note del relatore). */
export function testoPptx(z) {
  const slide = Object.keys(z).filter((k) => /^ppt\/slides\/slide\d+\.xml$/.test(k)).sort((a, b) => numeroIn(a) - numeroIn(b));
  const para = (xml) => [...xml.matchAll(/<a:p>([\s\S]*?)<\/a:p>/g)].map((p) => [...p[1].matchAll(/<a:t>([\s\S]*?)<\/a:t>/g)].map((t) => xmlTesto(t[1])).join('')).filter((t) => t.trim());
  return slide.map((k, i) => {
    const note = z[`ppt/notesSlides/notesSlide${numeroIn(k)}.xml`];
    const n = note ? para(note.toString('utf8')).filter((t) => !/^\d+$/.test(t)) : [];
    return `## Diapositiva ${i + 1}\n\n${para(z[k].toString('utf8')).join('\n')}${n.length ? `\n\nNote: ${n.join(' ')}` : ''}`;
  }).join('\n\n');
}

/** pdftotext: nel PATH o in Git for Windows. */
export function trovaPdftotext() {
  const candidati = [process.env.PDFTOTEXT, 'C:/Program Files/Git/mingw64/bin/pdftotext.exe', 'C:/Program Files (x86)/Git/mingw64/bin/pdftotext.exe'].filter(Boolean);
  return candidati.find((p) => existsSync(p)) || 'pdftotext';
}

const esegui = (exe, args) => new Promise((ok, ko) => execFile(exe, args, { maxBuffer: 64 * 1024 * 1024, windowsHide: true }, (e, out) => (e ? ko(e) : ok(out))));

/** Il testo di un regolamento. → {testo, pagine, formato, scansione, caratteri}. Le pagine del PDF sono separate da \f. */
export async function estraiTesto(file) {
  const est = path.extname(file).toLowerCase();
  let testo = '', pagine = 1, formato = est.slice(1);
  if (est === '.pdf') {
    testo = await esegui(trovaPdftotext(), ['-enc', 'UTF-8', file, '-']);
    pagine = Math.max(1, testo.split('\f').filter((p, i, a) => p.trim() || i < a.length - 1).length);
  } else if (est === '.docx') {
    const z = leggiZip(await leggiFile(file));
    if (!z['word/document.xml']) throw new Error('Il file Word non ha il documento');
    testo = testoDocx(z['word/document.xml'].toString('utf8'));
    pagine = Math.max(1, (z['docProps/app.xml']?.toString('utf8').match(/<Pages>(\d+)<\/Pages>/)?.[1] | 0) || Math.ceil(testo.length / 3000));
  } else if (est === '.odt') {
    const z = leggiZip(await leggiFile(file));
    testo = testoOdt(z['content.xml']?.toString('utf8') || '');
    pagine = Math.max(1, Math.ceil(testo.length / 3000));
  } else if (est === '.xlsx') {
    testo = testoXlsx(leggiZip(await leggiFile(file)));
    pagine = Math.max(1, Math.ceil(testo.length / 3000));
  } else if (est === '.pptx') {
    testo = testoPptx(leggiZip(await leggiFile(file)));
    pagine = Math.max(1, (testo.match(/^## Diapositiva/gm) || []).length);
  } else if (['.txt', '.md', '.markdown'].includes(est)) {
    testo = await fs.readFile(file, 'utf8');
    pagine = Math.max(1, Math.ceil(testo.length / 3000));
  } else throw new Error(`Formato non letto: ${est || 'senza estensione'} (PDF, Word, ODT, Excel, PowerPoint, testo o Markdown)`);
  const caratteri = testo.replace(/\s+/g, '').length;
  // una scansione: quasi niente testo per pagina (serve leggere le immagini, e costa di più)
  return { testo, pagine, formato, caratteri, scansione: est === '.pdf' && caratteri / pagine < 200 };
}

const CHIP = {
  componenti: /^(game )?(components?|contents?|material)\b|^componenti|^contenuto|^mat[ée]riel|^spielmaterial/i,
  preparazione: /^(game )?set ?up|^setting up|^preparation|^preparazione|^mise en place|^spielaufbau|^vorbereitung/i,
  turno: /^(the )?game turn|^game rules|^gameplay|^game overview|^how to play|^playing|^on your turn|^(il )?turno|^svolgimento|^come si gioca|^tour de jeu|^spielablauf/i,
  azioni: /actions?$|^card effects|^abilities|^drawing|^claiming|^selecting|^reserve|^buying|^azioni|^effetti/i,
  fine: /^end of (the )?(game|round)|^game end|^fine (della|del)|^fin de partie|^spielende/i,
  punteggio: /^game objective|^object of the game|^goal|^scoring|^calculating scores|^(final )?scoring|^victory|^winning|^punteggio|^vittoria|^scopo|^d[ée]compte|^wertung/i,
  eccezioni: /^important|^note|^special case|^clarifications|^faq|^importante|^chiarimenti|^precisazioni/i,
  carte: /^card details|^card list|^the .* cards$|^appendix|^glossary|^dettaglio delle carte|^appendice/i,
  scarta: /^credits|^the authors?|^the artists?|^translation|^welcome to the world|^discover more|^to unlock|^learn$|^crediti|^ringraziamenti/i,
};
const RUMORE = /^((x\s?\d+|\d+\s?pts?|\+\d+ pts|player \d.*|\d+)\s*)+$/i;
export const tokenStimati = (s) => Math.round(String(s).length / 3.5);

/** Pulizia e chip: crediti e biografie fuori, righe di soli numeri contate (sono i conteggi nelle immagini),
 *  ogni titolo breve va al chip delle parole chiave. → {sezioni, pulito, rumore, token: {estratto, pulito}, chip: [...]}. */
export function pulisci(testo) {
  const righe = testo.split(/\r?\n|\f/).map((r) => r.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const sezioni = { introduzione: [] };
  let chip = 'introduzione', rumore = 0;
  for (const r of righe) {
    if (RUMORE.test(r)) { rumore++; continue; }
    const pulita = r.replace(/^#+\s*/, '');
    const titolo = pulita.length < 48 ? Object.keys(CHIP).find((k) => CHIP[k].test(pulita)) : null;
    if (titolo) { chip = titolo; (sezioni[chip] ||= []).push('## ' + pulita); continue; }
    (sezioni[chip] ||= []).push(r);
  }
  const tenute = Object.entries(sezioni).filter(([k]) => k !== 'scarta');
  const pulito = tenute.map(([, v]) => v.join('\n')).join('\n\n');
  return { sezioni, pulito, rumore, token: { estratto: tokenStimati(righe.join('\n')), pulito: tokenStimati(pulito) },
    chip: Object.keys(CHIP).filter((k) => k !== 'scarta' && sezioni[k]?.length) };
}

/** Word in sola lettura per il visore: titoli, paragrafi, grassetti e tabelle; "semplificata" se c'erano immagini o caselle. */
export function htmlDocx(xml) {
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const run = (r) => { const t = esc(entita([...r.matchAll(/<w:t[^>]*>([^<]*)<\/w:t>/g)].map((m) => m[1]).join(''))); return /<w:b\/>|<w:b w:val="(1|true)"/.test(r) && t.trim() ? `<b>${t}</b>` : t; };
  const par = (p) => {
    const t = [...p.matchAll(/<w:r[\s>][\s\S]*?<\/w:r>/g)].map((m) => run(m[0])).join('');
    if (!t.trim()) return '';
    const liv = p.match(/<w:pStyle w:val="(?:Heading|Titolo|Title)(\d)?"/i);
    // il Titolo del documento (senza numero) è il titolo in display; Heading N sono i capitoli, un livello sotto
    const n = liv ? (liv[1] ? Math.min(3, +liv[1] + 1) : 1) : 0;
    return n ? `<h${n}>${t}</h${n}>` : `<p>${t}</p>`;
  };
  const semplificata = /<w:drawing|<w:pict|<w:txbxContent|<mc:AlternateContent/.test(xml);
  const corpo = xml.match(/<w:body>([\s\S]*)<\/w:body>/)?.[1] || xml;
  const html = corpo.split(/(<w:tbl>[\s\S]*?<\/w:tbl>)/).map((pezzo) => pezzo.startsWith('<w:tbl>')
    ? `<table>${[...pezzo.matchAll(/<w:tr[\s>][\s\S]*?<\/w:tr>/g)].map((r) => `<tr>${[...r[0].matchAll(/<w:tc[\s>][\s\S]*?<\/w:tc>/g)].map((c) => `<td>${[...c[0].matchAll(/<w:p[\s>][\s\S]*?<\/w:p>/g)].map((p) => par(p[0]).replace(/^<p>|<\/p>$/g, '')).join('<br>')}</td>`).join('')}</tr>`).join('')}</table>`
    : [...pezzo.matchAll(/<w:p[\s>][\s\S]*?<\/w:p>/g)].map((p) => par(p[0])).join('\n')).join('\n');
  return { html, semplificata };
}
