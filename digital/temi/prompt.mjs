// I 5 prompt Gemini di un tema, composti dai campi della voce (temi.json o il tema su misura di un gioco).
// Stessi testi con cui sono nati i temi del catalogo: un posto solo, usato dalla coda del catalogo e dall'Asset 2D.
// Uso: import { promptTema, TIPI } from './prompt.mjs'; promptTema(voce, 'ambiente')

export const TIPI = ['ambiente', 'plancia', 'dorso', 'terreni', 'segnalini'];

export const FORMATI = { ambiente: '16:9', plancia: '1:1', dorso: '5:7', terreni: '2:1', segnalini: '2:1' };

const base = (t) => `STYLE: ${t.stile}. PALETTE: ${t.palette}.`;
const elenco = (coppie) => coppie.map(([, en], i) => `${i + 1}. ${en}.`).join(' ');

const P = {
  ambiente: (t) => `Wide image, aspect ratio 16:9, at least 1920 x 1080. The table environment of a digital board game. ${base(t)} SCENE: ${t.ambiente}. The middle 60% of the image is the play surface: flat, evenly lit, calm and low in detail, because the game board is placed on top of it. All objects and details stay near the edges. View from above with a slight angle. No people, no text.`,
  plancia: (t) => `Square image, aspect ratio 1:1, at least 2048 x 2048. A seamless tileable surface texture for a game board. ${base(t)} SURFACE: ${t.plancia}. Straight top-down view, flat even light, no perspective, no objects on it, no vignette, no border. The texture must repeat on all four sides without visible seams. No text.`,
  dorso: (t) => `Portrait image, aspect ratio 5:7, at least 1000 x 1400. The back of a playing card. ${base(t)} DESIGN: ${t.dorso}. Centered and perfectly symmetrical, background filling the whole card edge to edge, ornamental border about 6% wide. Flat artwork only: the card design itself fills the entire image edge to edge. Not a photo or mockup of a card, no card lying on a table, no background or shadow around it. No text, no letters, no numbers.`,
  terreni: (t) => `Wide image, aspect ratio 2:1, at least 2048 x 1024. A sheet of 8 square map tiles in a grid of 4 columns x 2 rows, all the same size, separated by a straight pure white gutter about 2% wide, same white margin around the outside. ${base(t)} Each tile is a terrain seen straight from above, filling its square edge to edge (no border, no rounded corners). Tiles in reading order, left to right, top row then bottom row: ${elenco(t.terreni)} The whole background outside the squares is pure white (#FFFFFF), no scenery behind the sheet. Important: the tiles are pure pictures without any writing. No text, no labels, no captions: do not write any word anywhere, not even small captions under the tiles.`,
  segnalini: (t) => `Wide image, aspect ratio 2:1, at least 2048 x 1024. A sheet of 8 game tokens in a grid of 4 columns x 2 rows of equal squares, separated by a straight pure white gutter about 2% wide, same white margin around the outside. ${base(t)} Each square has a flat plain light grey background (#D0D0D0) and ONE object in the center, three-quarter view, filling about 70% of the square, with a dark outline and a soft dark shadow under it so it can be cut out easily, even if the object is light colored. Objects in reading order, left to right, top row then bottom row: ${elenco(t.segnalini)} The whole background outside the squares is pure white (#FFFFFF), no scenery behind the sheet. No text, no letters, no numbers.`,
};

// Frase da aggiungere quando l'ambiente approvato è allegato come riferimento.
export const RIFERIMENTO = ' Match the style, palette and light of the attached image of the same theme, but do not copy its composition.';

/** Errori della voce che renderebbero i prompt inutili; lista vuota = va bene. */
export function controllaVoce(t) {
  const e = [];
  for (const k of ['id', 'nome', 'stile', 'palette', 'ambiente', 'plancia', 'dorso']) if (!t?.[k]) e.push(`manca ${k}`);
  for (const k of ['terreni', 'segnalini']) {
    if (!Array.isArray(t?.[k]) || t[k].length !== 8) e.push(`${k}: servono 8 coppie [nome, descrizione]`);
    else if (t[k].some((c) => !Array.isArray(c) || !c[0] || !c[1])) e.push(`${k}: ogni voce è [nome italiano, descrizione inglese]`);
  }
  if (t?.id && !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(t.id)) e.push('id in kebab-case');
  return e;
}

export function promptTema(t, tipo, { riferimento = false } = {}) {
  if (!P[tipo]) throw new Error(`tipo sconosciuto: ${tipo}`);
  return P[tipo](t) + (riferimento && tipo !== 'ambiente' ? RIFERIMENTO : '');
}
