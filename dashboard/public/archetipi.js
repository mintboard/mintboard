import { slugify } from './lib.js'; import { t as tr } from './lingua.js';
/* M53.6: i 10 archetipi di impaginazione. Le posizioni vengono dagli archetipi misurati (contesto/shufflekit-editor.md),
 * la grafica è nostra (specifiche di Design in contesto/piano.md): fondo crema, inchiostro #1E2230, filetti da 2, angoli 10,
 * costo nel cerchio M48, statistiche in riquadro scuro, pillole per tipo, gemma della rarità a rombo, codice del set in basso a destra.
 * Unità 0,1 mm come il resto dell'editor: poker 630 × 880, tarocco 700 × 1200, orizzontale 880 × 630.
 * Ogni archetipo ha la sua palette (1 · 2 · 3 → primario · secondario · fondo) e 3 carte d'esempio coi nostri costi. */

export const FORMATI = { poker: { w: 630, h: 880, nome: `${tr('x.oggetti.poker')} 63 × 88` }, tarocco: { w: 700, h: 1200, nome: `${tr('x.oggetti.tarocco')} 70 × 120` }, orizzontale: { w: 880, h: 630, nome: `${tr('x.archetipi.orizzontale')} 88 × 63` } };
// M57.7: i formati di Nuova collezione (misure in decimi di mm, come gli altri); «mm:63x88» è un formato personalizzato
Object.assign(FORMATI, { bridge: { w: 570, h: 890, nome: `${tr('x.oggetti.bridge')} 57 × 89` }, mini: { w: 440, h: 630, nome: `${tr('x.oggetti.mini')} 44 × 63` }, quadrata: { w: 700, h: 700, nome: `${tr('x.oggetti.quadrata')} 70 × 70` }, grande: { w: 890, h: 1270, nome: `${tr('x.oggetti.grande')} 89 × 127` } });
// M57.8b (richiesta 35 §2): plance, tappetini e segnapunti; «-o» = orizzontale
Object.assign(FORMATI, { a4: { w: 2100, h: 2970, nome: 'A4 210 × 297' }, 'a4-o': { w: 2970, h: 2100, nome: 'A4 297 × 210' }, a5: { w: 1480, h: 2100, nome: 'A5 148 × 210' }, 'a5-o': { w: 2100, h: 1480, nome: 'A5 210 × 148' },
  'plancia-q': { w: 2500, h: 2500, nome: `${tr('x.oggetti.quadrata')} 250 × 250` }, tappetino: { w: 6000, h: 3500, nome: `${tr('x.oggetti.tappetino')} 600 × 350` }, 'a3-o': { w: 4200, h: 2970, nome: 'A3 420 × 297' }, a3: { w: 2970, h: 4200, nome: 'A3 297 × 420' },
  mezzo: { w: 3500, h: 3000, nome: `${tr('x.oggetti.mezzo')} 350 × 300` }, 'mezzo-v': { w: 3000, h: 3500, nome: `${tr('x.oggetti.mezzo')} 300 × 350` }, striscia: { w: 3000, h: 600, nome: `${tr('x.oggetti.striscia')} 300 × 60` },
  'bordo-a4': { w: 2970, h: 2100, nome: `${tr('x.oggetti.bordo_a4')} 297 × 210` }, 'bordo-q': { w: 2500, h: 2500, nome: `${tr('x.oggetti.bordo_q')} 250 × 250` } });
/** «A4 297 × 210» → ['A4', '297 × 210'] */
export const nomeFormato = (f) => { const m = /^(.*?)\s(\d.*)$/.exec(f.nome); return m ? [m[1], m[2]] : [f.nome, '']; };
export const formatoMm = (f) => { const m = /^mm:(\d{2,4})x(\d{2,4})$/.exec(String(f || '')); return m && { w: m[1] * 10, h: m[2] * 10, nome: `${tr('x.archetipi.personalizzato', { w: m[1], h: m[2] })}` }; };
export const dimFormato = (f) => FORMATI[f] || formatoMm(f) || FORMATI.poker;

const INK = '#1E2230', CREMA = '#F4EFE6', BIANCO = '#FFFFFF', GRIGIO = '#8A8A93';
const pal = (p1, p2, p3, acc = p1) => ({ primario: p1, secondario: p2, fondo: p3, testo: INK, accento: acc });

// i pezzi del linguaggio comune
const fondo = (w, h) => ({ id: 'fondo', tipo: 'riquadro', x: 0, y: 0, w, h, colore: '@fondo', bloccato: true });
const filetto = (id, x, y, w, h, colore = '@testo') => ({ id, tipo: 'riquadro', x, y, w, h, colore: 'none', bordo: colore, spessore: 2, raggio: 10 });
const arte = (x, y, w, h, extra = {}) => ({ id: 'ill', tipo: 'immagine', campo: 'illustrazione', x, y, w, h, raggio: 10, bordo: '@testo', bordoW: 2, ...extra });
const costo = (x, y, s, allinea, w = s) => ({ id: 'costo', tipo: 'costo', x, y, w, h: s, ...(allinea ? { allinea } : {}) });   // in alto a destra: allineato a destra, i simboli crescono verso l'interno
const pillola = (id, campo, x, y, w, h) => [
  { id: `${id}-fondo`, tipo: 'riquadro', campo, soloSePieno: true, x, y, w, h, colore: '@secondario', opacita: 0.15, raggio: h / 2 },
  { id, tipo: 'testo', campo, soloSePieno: true, x, y, w, h, colore: '@secondario', misura: Math.round(h * 0.5), peso: 600, allinea: 'center', pad: 0 },
];
const gemma = (x, y, s = 24) => ({ id: 'gemma', tipo: 'riquadro', campo: 'badge', soloSePieno: true, x, y, w: s, h: s, rot: 45, colore: '@secondario', bordo: '@testo', spessore: 2, raggio: 2 });
const codice = (w, h, colore = GRIGIO) => ({ id: 'set', tipo: 'testo', testo: 'RE1', x: w - 150, y: h - 34, w: 128, h: 20, colore, misura: 10, allinea: 'right', pad: 0, opacita: 0.9 });
const corpo = (x, y, w, h, extra = {}) => ({ id: 'testo', tipo: 'testo', campo: 'testo', x, y, w, h, colore: '@testo', misura: 24, vallinea: 'alto', modoTesto: 'adatta', corpoMin: 14, pad: 0, ...extra });
const statBox = (id, campo, x, y, w, h, icona) => [
  { id: `${id}-box`, tipo: 'riquadro', x, y, w, h, colore: INK, raggio: 10 },
  ...(icona ? [{ id: `${id}-ic`, tipo: 'immagine', src: `/componenti/costi/${icona}.png`, x: x + (w - h * 0.42) / 2, y: y + h * 0.08, w: h * 0.42, h: h * 0.42 }] : []),
  { id, tipo: 'testo', testo: `{${campo}}`, x, y: icona ? y + h * 0.48 : y, w, h: icona ? h * 0.48 : h, colore: BIANCO, misura: Math.round(h * (icona ? 0.34 : 0.5)), peso: 700, allinea: 'center', pad: 0 },
];

// carte d'esempio: dati come quelli dell'editor; le arti sono segnaposto finché la coda Gemini non le produce
const es = (nome, tipo, testo, x = {}) => ({ nome, tipo, testo, costo: [], numero: 0, attacco: { on: false, v: 0 }, difesa: { on: false, v: 0 }, badge: '', ambientazione: '', ...x });
const st = (v) => ({ on: true, v });

const P = { w: 630, h: 880 };
export const ARCHETIPI = {
  'arch-completo': { nome: 'Completo', palette: pal('#2547D0', '#D64545', CREMA), elementi: [
    fondo(P.w, P.h), filetto('cornice', 12, 12, 606, 856),
    { id: 'fascia', tipo: 'riquadro', x: 38, y: 44, w: 454, h: 54, colore: '@primario', raggio: 10 },
    { id: 'nome', tipo: 'testo', campo: 'nome', x: 38, y: 44, w: 454, h: 54, colore: BIANCO, misura: 30, peso: 700 },
    costo(372, 34, 74, 'right', 214),
    arte(50, 114, 530, 378),
    ...pillola('tipo', 'tipo', 50, 508, 260, 40), gemma(546, 516),
    corpo(52, 566, 526, 196),
    ...statBox('stat', 'attacco', 472, 774, 113, 62), codice(P.w, P.h + 0),
  ], esempi: [
    es('Guardiana del faro', 'Creatura · Umana', 'Quando entra in gioco, guarda le prime 3 carte del mazzo e rimettile in qualsiasi ordine.', { numero: 3, attacco: st(2), badge: 'Rara' }),
    es('Lupo di brina', 'Creatura · Bestia', 'Non può essere bloccato da creature con 2 o meno attacco.', { numero: 2, attacco: st(3), badge: 'Comune' }),
    es('Araldo del vento', 'Creatura · Spirito', 'Volare. Quando attacca, pesca una carta.', { numero: 4, attacco: st(4), badge: 'Mitica' }),
  ] },
  'arch-statistiche': { nome: 'Statistiche', palette: pal('#3FA35B', '#F08A24', CREMA), elementi: [
    fondo(P.w, P.h), filetto('cornice', 12, 12, 606, 856),
    costo(26, 26, 72),
    { id: 'nome', tipo: 'testo', campo: 'nome', x: 112, y: 32, w: 490, h: 60, colore: '@testo', misura: 32, peso: 700, pad: 0 },
    arte(50, 112, 530, 392),
    ...statBox('att', 'attacco', 50, 520, 168, 96, 'spada'), ...statBox('dif', 'difesa', 231, 520, 168, 96, 'scudo'), ...statBox('vita', 'vita', 412, 520, 168, 96, 'salute'),
    corpo(52, 634, 526, 116),
    { id: 'fascia', tipo: 'riquadro', x: 38, y: 762, w: 554, h: 72, colore: '@secondario', opacita: 0.15, raggio: 10 },
    { id: 'tipo', tipo: 'testo', campo: 'tipo', x: 38, y: 762, w: 554, h: 72, colore: '@secondario', misura: 22, peso: 600, allinea: 'center' },
    gemma(64, 786), codice(P.w, P.h),
  ], esempi: [
    es('Orso delle querce', 'Creatura · Bestia', 'Quando subisce danno, guadagna +1 difesa.', { numero: 4, attacco: st(4), difesa: st(5), vita: 6, badge: 'Comune' }),
    es('Cavaliere errante', 'Creatura · Umano', 'Può attaccare il turno in cui entra in gioco.', { numero: 3, attacco: st(3), difesa: st(2), vita: 4, badge: 'Non comune' }),
    es('Golem di muschio', 'Creatura · Costrutto', 'Rigenera 1 vita all\'inizio del tuo turno.', { costo: [{ simbolo: 'gemma-verde', n: 1 }], attacco: st(2), difesa: st(6), vita: 8, badge: 'Rara' }),
  ] },
  'arch-arte-piena': { nome: 'Arte piena', palette: pal(INK, '#F2C230', BIANCO, '#F2C230'), elementi: [
    fondo(P.w, P.h), { ...arte(0, 0, P.w, P.h), raggio: 0, bordoW: 0 },
    { id: 'sfuma', tipo: 'riquadro', x: 0, y: 528, w: P.w, h: 352, colore: '@primario', sfuma: true },
    costo(400, 26, 66, 'right', 206), gemma(44, 44),
    { id: 'nome', tipo: 'testo', campo: 'nome', x: 44, y: 722, w: 542, h: 80, colore: BIANCO, misura: 42, peso: 700, pad: 0, vallinea: 'basso' },
    { id: 'tipo', tipo: 'testo', campo: 'tipo', x: 44, y: 808, w: 542, h: 36, colore: '@secondario', misura: 20, peso: 600, pad: 0 },
    codice(P.w, P.h, '#C9CBD3'),
  ], esempi: [
    es('Notte sulle dune', 'Luogo · Deserto', '', { numero: 2, badge: 'Rara' }),
    es('Città sommersa', 'Luogo · Rovine', '', { costo: [{ simbolo: 'gemma-blu', n: 2 }], badge: 'Comune' }),
    es('Il primo fuoco', 'Evento · Leggenda', '', { costo: [{ simbolo: 'gemma-rossa', n: 1 }, { simbolo: 'gemma-gialla', n: 1 }], badge: 'Mitica' }),
  ] },
  'arch-ritratto': { nome: 'Ritratto incorniciato', palette: pal('#8A5A3B', '#F2C230', CREMA), elementi: [
    fondo(P.w, P.h),
    { id: 'nome', tipo: 'testo', campo: 'nome', x: 44, y: 40, w: 542, h: 88, colore: '@primario', misura: 40, peso: 600, allinea: 'center', maiuscoletto: true, pad: 0 },
    { id: 'linea', tipo: 'linea', x: 165, y: 136, w: 300, h: 4, colore: '@testo', spessore: 2 },
    filetto('filetto-esterno', 44, 160, 542, 664, '@primario'), filetto('filetto-interno', 54, 170, 522, 644, '@primario'),
    arte(64, 180, 502, 624, { bordoW: 0, raggio: 4 }),
    costo(456, 18, 56, 'right', 156),
    ...pillola('tipo', 'tipo', 215, 834, 200, 32), gemma(64, 838, 22), codice(P.w, P.h),
  ], esempi: [
    es('La cartografa', 'Personaggio', 'Una volta per turno, puoi guardare la prima carta di un mazzo.', { numero: 2, badge: 'Rara' }),
    es('Il vecchio custode', 'Personaggio', 'Le tue carte Luogo costano 1 in meno.', { costo: [{ simbolo: 'moneta', n: 3 }], badge: 'Comune' }),
    es('Regina d\'inverno', 'Personaggio', 'Quando entra in gioco, congela una creatura.', { costo: [{ simbolo: 'ghiaccio', n: 2 }], badge: 'Mitica' }),
  ] },
  'arch-laterali': { nome: 'Statistiche laterali', palette: pal('#7B4FC9', '#26A8A4', CREMA, '#26A8A4'), elementi: [
    fondo(P.w, P.h),
    { id: 'colonna', tipo: 'riquadro', x: 0, y: 0, w: 88, h: P.h, colore: '@primario' },
    costo(12, 24, 64),
    { id: 'att-ic', tipo: 'immagine', src: '/componenti/costi/spada.png', x: 22, y: 128, w: 44, h: 44 }, { id: 'att', tipo: 'testo', testo: '{attacco}', x: 0, y: 174, w: 88, h: 44, colore: BIANCO, misura: 30, peso: 700, allinea: 'center', pad: 0 },
    { id: 'dif-ic', tipo: 'immagine', src: '/componenti/costi/scudo.png', x: 22, y: 238, w: 44, h: 44 }, { id: 'dif', tipo: 'testo', testo: '{difesa}', x: 0, y: 284, w: 88, h: 44, colore: BIANCO, misura: 30, peso: 700, allinea: 'center', pad: 0 },
    { id: 'vita-ic', tipo: 'immagine', src: '/componenti/costi/salute.png', x: 22, y: 348, w: 44, h: 44 }, { id: 'vita', tipo: 'testo', testo: '{vita}', x: 0, y: 394, w: 88, h: 44, colore: BIANCO, misura: 30, peso: 700, allinea: 'center', pad: 0 },
    { id: 'nome', tipo: 'testo', campo: 'nome', x: 110, y: 28, w: 496, h: 60, colore: '@testo', misura: 32, peso: 700, pad: 0 },
    ...pillola('tipo', 'tipo', 110, 94, 220, 34), gemma(576, 100, 22),
    arte(110, 144, 496, 400),
    corpo(112, 564, 492, 250), codice(P.w, P.h),
  ], esempi: [
    es('Sciamana delle maree', 'Creatura · Elfa', 'Quando lanci una Magia, cura 2 vita a una tua creatura.', { numero: 3, attacco: st(2), difesa: st(3), vita: 4, badge: 'Rara' }),
    es('Predone delle sabbie', 'Creatura · Umano', 'Quando infligge danno a un giocatore, ruba 1 moneta.', { numero: 2, attacco: st(3), difesa: st(1), vita: 3, badge: 'Comune' }),
    es('Colosso di vetro', 'Creatura · Costrutto', 'Riflette la prima Magia che lo bersaglia ogni turno.', { numero: 6, attacco: st(5), difesa: st(5), vita: 7, badge: 'Mitica' }),
  ] },
  'arch-nome-centro': { nome: 'Nome al centro', palette: pal('#26A8A4', '#E86A9A', CREMA), elementi: [
    fondo(P.w, P.h), { ...arte(0, 0, P.w, 420), raggio: 0, bordoW: 0 },
    { id: 'fascia', tipo: 'riquadro', x: 0, y: 392, w: P.w, h: 88, colore: '@primario', coda: true },
    { id: 'nome', tipo: 'testo', campo: 'nome', x: 70, y: 392, w: 490, h: 88, colore: BIANCO, misura: 36, peso: 700, allinea: 'center', pad: 0 },
    costo(24, 24, 66),
    corpo(60, 506, 510, 252, { allinea: 'center' }),
    ...pillola('tipo', 'tipo', 195, 776, 240, 42), gemma(64, 786), codice(P.w, P.h),
  ], esempi: [
    es('Tempesta improvvisa', 'Magia · Azione', 'Ogni creatura senza Volare subisce 2 danni.', { costo: [{ simbolo: 'fulmine', n: 2 }], badge: 'Non comune' }),
    es('Raccolto abbondante', 'Magia · Azione', 'Pesca 2 carte e guadagna 1 cibo.', { costo: [{ simbolo: 'gemma-verde', n: 1 }], badge: 'Comune' }),
    es('Patto di sangue', 'Magia · Rituale', 'Perdi 3 vita: cerca nel mazzo una carta qualsiasi.', { numero: 1, badge: 'Rara' }),
  ] },
  'arch-numero-angolo': { nome: 'Numero d\'angolo', palette: pal('#D64545', INK, BIANCO), elementi: [
    fondo(P.w, P.h), filetto('cornice', 12, 12, 606, 856),
    { id: 'num-su', tipo: 'testo', campo: 'numero', segna69: true, x: 34, y: 24, w: 160, h: 158, colore: '@primario', misura: 150, peso: 700, pad: 0 },
    { id: 'num-giu', tipo: 'testo', campo: 'numero', segna69: true, x: 436, y: 698, w: 160, h: 158, colore: '@primario', misura: 150, peso: 700, pad: 0, rot: 180 },
    arte(120, 200, 390, 400),
    { id: 'nome', tipo: 'testo', campo: 'nome', x: 120, y: 614, w: 390, h: 52, colore: '@secondario', misura: 30, peso: 700, allinea: 'center', pad: 0 },
    corpo(130, 670, 370, 70, { allinea: 'center', misura: 20 }),
    gemma(303, 172, 22), codice(P.w - 140, P.h),
  ], esempi: [
    es('Sei di fiamme', 'Numero', 'Gioca su un 5 o su un 7.', { numero: 6, badge: 'Comune' }),
    es('Due di onde', 'Numero', 'Gioca su un 1 o su un 3.', { numero: 2, badge: 'Comune' }),
    es('Nove di stelle', 'Numero', 'Se chiudi con questa carta, pesca 1.', { numero: 9, badge: 'Rara' }),
  ] },
  'arch-solo-testo': { nome: 'Solo testo', palette: pal('#F2C230', INK, CREMA), elementi: [
    fondo(P.w, P.h),
    { id: 'striscia', tipo: 'riquadro', x: 0, y: 0, w: P.w, h: 22, colore: '@primario' },
    filetto('cornice', 12, 34, 606, 834),
    { id: 'testo', tipo: 'testo', campo: 'testo', x: 70, y: 150, w: 490, h: 500, colore: '@testo', misura: 46, peso: 600, allinea: 'center', modoTesto: 'adatta', corpoMin: 24, pad: 0 },
    { id: 'linea', tipo: 'linea', x: 275, y: 726, w: 80, h: 6, colore: '@primario', spessore: 5 },
    { id: 'tipo', tipo: 'testo', campo: 'tipo', x: 115, y: 746, w: 400, h: 44, colore: '@secondario', misura: 20, peso: 700, allinea: 'center', maiuscoletto: true, pad: 0 },
    codice(P.w, P.h),
  ], esempi: [
    es('Domanda 12', 'Quiz', 'Qual è l\'ultima cosa che hai imparato e che vorresti insegnare a qualcuno?'),
    es('Sfida 4', 'Festa', 'Racconta una storia in tre frasi. Gli altri indovinano quale frase è falsa.'),
    es('Dilemma 7', 'Conversazione', 'Preferiresti ricordare tutto o dimenticare quando vuoi?'),
  ] },
  'arch-tarocco': { nome: 'Tarocco', formato: 'tarocco', palette: pal('#2F6FD6', '#F2C230', CREMA), elementi: [
    fondo(700, 1200), filetto('cornice', 14, 14, 672, 1172),
    { id: 'cartiglio', tipo: 'riquadro', x: 250, y: 40, w: 200, h: 64, colore: '@secondario', raggio: 32, bordo: '@testo', spessore: 2 },
    { id: 'romano', tipo: 'testo', campo: 'numero', romano: true, x: 250, y: 40, w: 200, h: 64, colore: '@testo', misura: 34, peso: 700, allinea: 'center', pad: 0 },
    { id: 'nome', tipo: 'testo', campo: 'nome', x: 60, y: 112, w: 580, h: 70, colore: '@primario', misura: 40, peso: 600, allinea: 'center', maiuscoletto: true, pad: 0 },
    arte(70, 196, 560, 700, { maschera: 'arco', raggio: 0 }),
    corpo(90, 920, 520, 200, { allinea: 'center', corsivo: true, misura: 28 }),
    gemma(338, 1134, 22), codice(700, 1200),
  ], esempi: [
    es('La Stella', 'Arcano maggiore', 'Speranza, rinnovamento, una guida nel buio.', { numero: 17 }),
    es('La Ruota', 'Arcano maggiore', 'Il ciclo che gira: fortuna, cambiamento, destino.', { numero: 10 }),
    es('Il Mondo', 'Arcano maggiore', 'Compimento, viaggio concluso, armonia.', { numero: 21 }),
  ] },
  'arch-orizzontale': { nome: 'Orizzontale', formato: 'orizzontale', palette: pal('#8A93A3', '#2547D0', CREMA), elementi: [
    fondo(880, 630), filetto('cornice', 12, 12, 856, 606),
    arte(30, 30, 480, 404),
    { id: 'pannello', tipo: 'riquadro', x: 528, y: 30, w: 322, h: 404, colore: '@secondario', opacita: 0.1, raggio: 10 },
    { id: 'nome', tipo: 'testo', campo: 'nome', x: 548, y: 42, w: 290, h: 64, colore: '@testo', misura: 30, peso: 700, pad: 0, modoTesto: 'adatta', corpoMin: 20 },
    ...pillola('tipo', 'tipo', 548, 110, 200, 32), gemma(812, 116, 20),
    { id: 'costo', tipo: 'costo', x: 548, y: 160, w: 282, h: 260, posti: [0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => ({ x: 595 + c * 94, y: 205 + r * 86, d: 70 }))) },
    { id: 'box', tipo: 'riquadro', x: 30, y: 452, w: 820, h: 140, colore: BIANCO, raggio: 10, bordo: '@primario', spessore: 2 },
    corpo(52, 466, 776, 110), codice(880, 630),
  ], esempi: [
    es('Porto di levante', 'Luogo · Città', 'Alla fine del tuo turno, scambia 1 merce con la riserva.', { costo: [{ simbolo: 'moneta', n: 2 }, { simbolo: 'legno', n: 1 }, { simbolo: 'pietra', n: 1 }], badge: 'Comune' }),
    es('Miniera profonda', 'Luogo · Risorsa', 'Produce 1 pietra a ogni tuo turno.', { costo: [{ simbolo: 'lavoro', n: 2 }, { simbolo: 'moneta', n: 1 }], badge: 'Non comune' }),
    es('Osservatorio', 'Luogo · Scienza', 'Guarda le prime 2 carte del mazzo eventi.', { costo: [{ simbolo: 'conoscenza', n: 2 }, { simbolo: 'moneta', n: 3 }], badge: 'Rara' }),
  ] },
};

// le arti vere di Design (digital/componenti/illustrazioni/archetipi/<id>.jpg) sulla prima carta d'esempio; le altre restano segnaposto
for (const [k, a] of Object.entries(ARCHETIPI)) if (k !== 'arch-solo-testo') a.esempi[0].illustrazione = `/componenti/illustrazioni/archetipi/${k}.jpg`;

/** L'arte segnaposto delle carte d'esempio: un paesaggio nei colori dell'archetipo, finché la coda Gemini non fa le arti vere. */
export function segnaposto(p) {
  const s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice"><rect width="400" height="300" fill="${p.secondario}" opacity=".35"/><rect width="400" height="300" fill="${p.fondo}" opacity=".35"/><circle cx="290" cy="90" r="38" fill="${p.secondario}"/><path d="M0 300 L120 140 L210 300Z" fill="${p.primario}" opacity=".85"/><path d="M130 300 L270 160 L400 300Z" fill="${INK}" opacity=".75"/></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(s)}`;
}

/* ---------- M53.11: la Collezione, modelli impaginati come i pacchetti di riferimento (layout.json), grafica di Design ----------
 * Ogni modello vive in digital/componenti/modelli/<id>/ (servito da /componenti/modelli/<id>/), formato di Design:
 *   sotto.svg e sopra.svg: gli strati della grafica (viewBox del modello), colori come var(--primario, #hex) …; sotto va sotto l'arte, sopra sopra;
 *   slot.json: {formato: [w, h], <campo>: {x, y, w, h, font, corpo, peso, allinea, colore, stile, maiuscolo, spaziatura, simbolo?: {file, x, y, w, h}}}
 *     nel viewBox del modello; costo = il numero, set e marchio = testi fissi, rarita = il campo Badge scritto, vita = statistica come attacco e difesa,
 *     badge = l'emblema della fazione, icona_tipo = il simbolo del tipo;
 *   palette.json: {base, varianti: {<fazione>: {primario, secondario, fondo, testo, accento, metallo}}};
 *   simboli/*.svg: i simboli del modello (simboli/fazione-<fazione>.svg, simboli/tipo-<tipo>.svg per badge e icona_tipo). */
export const COLLEZIONE = [
  { id: 'torre', nome: 'Torre', esempi: [
    es('Titano della forgia', 'Creatura · Costrutto', 'Guardia. Costa 1 in meno per ogni creatura che controlli. Quando entra in gioco, togli tutti i danni dalle tue creature.', { numero: 8, attacco: st(8), difesa: st(8), badge: 'Rara', ambientazione: 'Quarant\'anni per costruirlo, quattro minuti per pentirsene.', fazione: 'Acciaio' }),
    es('Scintilla', 'Magia', 'Guadagni 2 scintille. Pesca una carta: se è una magia, puoi lanciarla subito con 1 scintilla in meno.', { numero: 1, badge: 'Non comune', ambientazione: 'Le finestre della torre restano aperte nelle notti di tempesta.', fazione: 'Rame' }),
    es('Custode del ponte', 'Creatura · Umana', 'Quando entra in gioco, guarda la prima carta del mazzo.', { numero: 3, attacco: st(2), difesa: st(4), badge: 'Comune', fazione: 'Bosco' }),
  ] },
  { id: 'notturno', nome: 'Notturno', esempi: [
    es('Sentinella dei rovi', 'Creatura — Sentinella', 'Vigile. Finché è in piedi, le creature che entrano in una corsia vicina costano 1 in più. Quando lascia il campo, chi l\'ha evocata pesca una carta.', { attacco: st(4), difesa: st(6), ambientazione: 'Trecento inverni al cancello, e nessuno le ha chiesto di spostarsi.', fazione: 'Notte' }),
    es('Richiamo della marea', 'Magia — Istantanea', 'Riporta una creatura in mano al suo proprietario. Se stava bloccando, chi la controlla scarta una carta a caso.', { ambientazione: 'Il porto c\'era al mattino. A sera il mare se l\'era ripreso.', fazione: 'Porpora' }),
    es('Elisir di vigore', 'Oggetto — Pozione', 'Cura cinque ferite. Pesca una carta.', { attacco: st(2), difesa: st(0), ambientazione: 'Sa di pino e di qualcosa che è meglio non chiedere.', fazione: 'Foresta' }),
  ] },
  { id: 'bastione', nome: 'Bastione', esempi: [
    es('Guscio di guardia', 'Difesa', 'Blocca 6 danni. Se blocca tutto l\'attacco, peschi una carta e il tuo eroe recupera 2 vita.', { numero: 4, fazione: 'Mare' }),
    es('Criniera d\'ottone', 'Attacco', 'Infliggi 5 danni. Se in questo turno hai già giocato una carta Sole, infliggine 7 e pesca una carta.', { numero: 3, fazione: 'Sole' }),
    es('Zanna di cardo', 'Attacco', 'Infliggi 3 danni.', { numero: 2, fazione: 'Prato' }),
  ] },
  { id: 'brace', nome: 'Brace', esempi: [
    es('Vedetta delle braci', 'Creatura — Sentinella', 'Vigilanza. Quando questa creatura blocca, infliggi 2 danni alla creatura bloccata.', { numero: 4, attacco: st(7), ambientazione: '«Il muro non dorme. Noi facciamo a turno.»', fazione: 'Muschio' }),
    es('Lanterna di cenere', 'Artefatto', 'All\'inizio del tuo turno, guarda la prima carta del mazzo. Puoi metterla in fondo.', { numero: 2, ambientazione: 'Brucia piano, e ricorda tutto quello che ha bruciato.', fazione: 'Cenere' }),
    es('Mastino arrugginito', 'Creatura — Bestia', 'Rapidità. Quando muore, il tuo prossimo artefatto costa 1 in meno.', { numero: 3, attacco: st(4), fazione: 'Ruggine' }),
  ] },
  { id: 'corazza', nome: 'Corazza', esempi: [
    es('Titano d\'assedio', 'Mech · Guerriero', 'Colpisce per primo. Quando Titano d\'assedio attacca, distruggi una barricata nemica.', { numero: 4, attacco: st(8), difesa: st(6), ambientazione: 'Il comando chiese un carro armato. Gli ingegneri capirono male.', fazione: 'Cobalto' }),
    es('Saetta d\'arco', 'Mech · Incursore', 'Rapidità. Può attaccare due volte se hai giocato un\'altra unità in questo turno.', { numero: 2, attacco: st(5), difesa: st(3), ambientazione: 'Colpisce la linea prima che la linea lo veda.', fazione: 'Ruggine' }),
    es('Guardiano del bastione', 'Mech · Difensore', 'Guardia. Le unità nemiche devono attaccare questa unità per prima.', { numero: 3, attacco: st(2), difesa: st(9), ambientazione: 'Non passa niente. Ci ha provato anche il vento.', fazione: 'Muschio' }),
  ] },
  { id: 'araldo', nome: 'Araldo', esempi: [
    es('Filo di luce', 'Eroe', 'Sovraccarico: quando Filo di luce attacca, ogni altro eroe che controlli guadagna +1 attacco fino a fine turno.', { numero: 4, tratti: 'Guardiano. Inventrice.', attacco: st(3), difesa: st(2), vita: 10, ambientazione: '«Ogni luce di questa città l\'ho accesa io.»', fazione: 'Cielo' }),
    es('Signor Miraggio', 'Cattivo', 'Sala degli specchi: quando entra in gioco, crea due copie di sé con 1 vita.', { numero: 5, tratti: 'Criminale. Illusionista.', attacco: st(3), difesa: st(2), vita: 14, ambientazione: '«Non stavi combattendo me. Non l\'hai mai fatto.»', fazione: 'Notte' }),
    es('Segugio di cronaca', 'Alleato', 'Prima pagina: quando entra in gioco, guarda la mano di un avversario.', { numero: 2, tratti: 'Robot. Reporter.', attacco: st(1), difesa: st(1), vita: 3, ambientazione: '«Seduto. Fermo. Portami la notizia.»', fazione: 'Fiamma' }),
  ] },
  { id: 'fiera', nome: 'Fiera', esempi: [
    es('Saltastagno', 'Palude', 'Salta il primo bloccante e colpisce la torre dietro di lui.', { numero: 2, attacco: st(30), fazione: 'Circo' }),
    es('Piumatempesta', 'Tempesta', 'Colpisce il nemico più vicino e quello subito dietro.', { numero: 3, attacco: st(50), fazione: 'Menta' }),
    es('Montone sgangherato', 'Natura', 'Carica lungo la sua corsia e spinge indietro tutto quello che incontra.', { numero: 4, attacco: st(80), fazione: 'Viola' }),
  ] },
  { id: 'arcano', nome: 'Arcano', esempi: [
    es('La Stella', '', 'Speranza che arriva piano. Una guida nel buio, una ferita che comincia a guarire.', { tratti: 'XVII · Arcani maggiori', ambientazione: 'Rovesciata: la fiducia trattenuta, la luce che non si vuole vedere.', fazione: 'Notte' }),
    es('Sette di Coppe', '', 'Sette coppe, e solo una è vera. Scegliere tra i sogni senza perdersi dentro.', { tratti: 'Arcani minori · Coppe', ambientazione: 'Rovesciata: la nebbia si dirada, resta una scelta sola.', fazione: 'Aurora' }),
    es('Regina di Bastoni', '', 'Un calore che fa succedere le cose. Coraggio, generosità, una casa sempre aperta.', { tratti: 'Corte · Bastoni', ambientazione: 'Rovesciata: fuoco senza focolare, energia che brucia invece di scaldare.', fazione: 'Bosco' }),
  ] },
  { id: 'contado', nome: 'Contado', esempi: [
    es('Lepre di brina', '', 'Ricompensa: guadagni 1 dado eroe e scegli una tessera del mercato.', { fazione: 'Gelo' }),
    es('Rospo di cenere', '', 'Ricompensa: guadagni 1 dado eroe e rimetti in gioco un alleato scartato.', { fazione: 'Brughiera' }),
    es('Zannafango', '', 'Ricompensa: guadagni 2 dadi eroe. Tutti gli altri giocatori pescano una carta.', { fazione: 'Pascolo' }),
  ] },
  { id: 'vetta', nome: 'Vetta', esempi: [
    es('Solvara, guardiana del mezzogiorno', 'Creatura', 'Guardiana: quando una creatura nemica attacca, puoi girarla. Una volta per turno, recupera 500 vita.', { numero: 7, tratti: 'Sentinella del cielo', attacco: st(6500), badge: 'Rara', ambientazione: '«Tiene l\'ora quando il sole se ne dimentica.»', fazione: 'Oro' }),
    es('Colosso della marea', 'Creatura', 'Quando questa creatura entra in gioco, rimanda in mano tutte le magie sul campo.', { numero: 6, tratti: 'Leviatano degli abissi', attacco: st(7000), badge: 'Rara', ambientazione: '«I marinai la chiamano tempesta. La tempesta la chiama casa.»', fazione: 'Argento' }),
    es('Lama del vespro', 'Creatura', 'Agguato: può entrare in gioco durante il turno avversario se una tua creatura è stata distrutta.', { numero: 4, tratti: 'Assassina d\'ombra', attacco: st(4000), badge: 'Non comune', ambientazione: '«Non la sentirai arrivare. Nessuno l\'ha mai sentita.»', fazione: 'Rosa' }),
  ] },
  { id: 'officina', nome: 'Officina', esempi: [
    es('Ala d\'ingranaggi', 'Costrutto — Drone', 'Vola. Quando questo gettone entra in gioco, guarda la prima carta del mazzo.', { attacco: st(1), difesa: st(1), badge: 'Comune', fazione: 'Carbone' }),
    es('Razza di filo', 'Costrutto — Razza', 'Vola, protezione 1. Ogni volta che blocca, pesca una carta.', { attacco: st(2), difesa: st(3), badge: 'Non comune', fazione: 'Progetto' }),
    es('Segugio di ruggine', 'Costrutto — Segugio', 'Rapidità. Quando questo gettone attacca, infligge 1 danno a ogni bloccante.', { attacco: st(3), difesa: st(2), badge: 'Rara', fazione: 'Segnale' }),
  ] },
  { id: 'penombra', nome: 'Penombra', esempi: [
    es('Cornospino', 'Bestia', 'Vive tra i rovi più vecchi del bosco e carica chiunque calpesti le sue radici. Ferito, si ritira e torna più forte.', { numero: 4, tratti: 'Cornuto · Territoriale', fazione: 'Pergamena' }),
    es('Lumicino', 'Spirito', 'Fluttua sulle paludi al tramonto e attira i viandanti lontano dal sentiero. Svanisce se lo guardi dritto.', { numero: 2, tratti: 'Errante · Richiamo', fazione: 'Muschio' }),
    es('Serpe dei canneti', 'Drago', 'Si avvolge tra le canne e aspetta. Il suo veleno addormenta, non uccide: preferisce le prede vive.', { numero: 6, tratti: 'Velenosa · Avvolgente', fazione: 'Notte' }),
  ] },
];

const ALLINEA = { sinistra: 'left', centro: 'center', destra: 'right' };
const nomeFazione = (k) => k.charAt(0).toUpperCase() + k.slice(1);
const tok = (c) => (!c ? '@testo' : c.startsWith('#') || c.startsWith('@') ? c : `@${c}`);
const TESTI = { nome: 'nome', tipo: 'tipo', testo: 'testo', ambientazione: 'ambientazione', tratti: 'tratti' };

/** Gli elementi di un modello nel viewBox di Design (prima della scala): [{id, tipo, campo?, testo?, src?, …}], strati compresi. */
export function slotModello(id, slot) {
  // costo: {ripeti: "costo", simbolo} = tanti simboli quanto il numero della carta
  const out = [], vedi = (k) => slot[k] && typeof slot[k] === 'object' && !Array.isArray(slot[k]) ? slot[k] : null;
  const testo = (k, s, extra) => {
    const sp = Number(s.spaziatura) || 0, corpo = s.corpo || 24;
    return { id: k, tipo: 'testo', x: s.x, y: s.y, w: s.w, h: s.h, font: s.font, corpo, peso: s.peso || 400, allinea: ALLINEA[s.allinea] || s.allinea || 'left', colore: tok(s.colore), pad: 0,
      ...(s.stile === 'corsivo' ? { corsivo: true } : {}), ...(s.maiuscolo ? { maiuscolo: true } : {}), ...(sp ? { spaziatura: Math.round((sp / corpo) * 1000) / 1000 } : {}), ...(s.vallinea ? { vallinea: s.vallinea } : s.h > 2.2 * corpo ? { vallinea: 'alto' } : {}), ...(s.rotazione ? { rot: s.rotazione } : {}), ...extra };
  };
  const simbolo = (k, s, extra = {}) => ({ id: k, tipo: 'strato', src: `${id}/${String(s.file).replace(/\.svg$/, '')}`, x: s.x, y: s.y, w: s.w, h: s.h, ...extra });
  const arte = vedi('illustrazione');
  out.push({ id: 'sotto', tipo: 'strato', src: `${id}/sotto`, x: 0, y: 0, w: 0, h: 0, intera: true, bloccato: true });
  if (arte) out.push({ id: 'illustrazione', tipo: 'immagine', campo: 'illustrazione', x: arte.x, y: arte.y, w: arte.w, h: arte.h, raggio: arte.raggio || 0 });
  out.push({ id: 'sopra', tipo: 'strato', src: `${id}/sopra`, x: 0, y: 0, w: 0, h: 0, intera: true, bloccato: true });
  for (const [k, s] of Object.entries(slot)) {
    if (!vedi(k) || k === 'illustrazione' || s.x == null) continue;
    const n0 = out.length;
    const adatta = { modoTesto: 'adatta', corpoMin: Math.round((s.corpo || 24) * 0.6) };
    if (TESTI[k] && s.testo != null) out.push(testo(k, s, { testo: String(s.testo), ...adatta }));   // M54.7: un testo fisso del modello al posto del campo
    else if (TESTI[k]) out.push(testo(k, s, { campo: TESTI[k], soloSePieno: k !== 'nome', ...(['testo', 'nome', 'ambientazione', 'tipo'].includes(k) ? { modoTesto: 'adatta', corpoMin: Math.round((s.corpo || 24) * 0.6) } : {}) }));
    else if (k === 'costo' && s.ripeti) out.push(simbolo(k, { file: s.simbolo, ...s }, { ripeti: 'numero', allinea: ALLINEA[s.allinea] || s.allinea || 'left' }));   // un'icona per punto di costo (M53.4)
    else if (k === 'costo') out.push(testo(k, s, { campo: 'numero', soloSePieno: true }));   // M54.8: senza numero il costo sparisce; uno 0 scritto resta
    else if (k === 'rarita') out.push(testo(k, s, { campo: 'badge', soloSePieno: true }));   // la rarità scritta (badge è l'emblema)
    else if (k === 'attacco' || k === 'difesa' || k === 'vita') {
      if (s.simbolo?.file) out.push(simbolo(`${k}-ic`, s.simbolo, { campo: k, soloSePieno: true }));   // prima il simbolo: se fa da fondo (la borchia di Brace) il numero resta sopra
      out.push(testo(k, s, { campo: k, soloSePieno: true }));
    } else if (k === 'set') out.push(testo(k, s, { testo: s.testo ?? 'RE1 · IT' }));
    else if (k === 'marchio') out.push(testo(k, s, { testo: s.testo ?? 'Mintboard', ...adatta }));
    else if (k === 'badge') out.push(simbolo(k, { file: s.file || 'simboli/fazione-{fazione}', ...s }, { campo: 'fazione', soloSePieno: true }));
    else if (k === 'icona_tipo') out.push(simbolo(k, { file: s.file || 'simboli/tipo-{tipo}', ...s }, { campo: 'tipo', soloSePieno: true }));
    // M54.7: specchio = lo stesso valore ripetuto in altri box (il numero capovolto di Baraonda); una lista = una copia per box, ognuna col suo corpo
    const copie = out.slice(n0).filter((e) => e.tipo === 'testo');
    [s.specchio || []].flat().filter((sp) => sp?.w).forEach((sp, i) => { for (const e of copie) out.push({ ...e, id: `${e.id}-specchio${i ? `-${i + 1}` : ''}`, x: sp.x, y: sp.y, w: sp.w, h: sp.h, ...(sp.corpo ? { corpo: sp.corpo, ...(e.corpoMin ? { corpoMin: Math.round(sp.corpo * 0.6) } : {}) } : {}), ...(sp.peso ? { peso: sp.peso } : {}), ...(sp.rotazione ? { rot: sp.rotazione } : {}) }); });
  }
  // M54.7: fissi = etichette fisse del modello («TIPO:», «ATT:»)
  (Array.isArray(slot.fissi) ? slot.fissi : []).forEach((f, i) => { if (f?.x != null && f.testo != null) out.push(testo(`fisso-${i + 1}`, f, { testo: String(f.testo) })); });
  return out;
}

/** Il template di un modello della Collezione dai suoi file: strato sotto, arte, strato sopra, poi testi e simboli, scalati sul formato. */
export function modelloTemplate(m, slot, palette) {
  const [vw, vh] = Array.isArray(slot.formato) ? slot.formato : [750, 1050];
  const formato = vw > vh ? 'orizzontale' : vh / vw > 1.6 ? 'tarocco' : 'poker', { w: W, h: H } = dimFormato(formato);
  const kx = W / vw, ky = H / vh, r = (v) => Math.round(v * 10) / 10;
  const varianti = Object.fromEntries(Object.entries(palette?.varianti || {}).map(([k, p]) => [nomeFazione(k), p]));
  const base = varianti[nomeFazione(palette?.base || '')] || Object.values(varianti)[0] || {};
  const elementi = slotModello(m.id, slot).map(({ corpo, intera, ...e }) => ({ ...e, ...(intera ? { x: 0, y: 0, w: W, h: H } : { x: r(e.x * kx), y: r(e.y * ky), w: r(e.w * kx), h: r(e.h * ky) }),
    ...(e.tipo === 'testo' ? { misura: Math.round(corpo * ky), ...(e.corpoMin ? { corpoMin: Math.round(e.corpoMin * ky) } : {}) } : {}) }));
  // M58.12: gli spazi di costo e risorse del modello, scalati: l'AI editor ci mette le colonne di icone
  const AL = { destra: 'right', centro: 'center', sinistra: 'left' };
  const spazi = Object.fromEntries(['costo', 'risorse'].filter((k) => slot[k]?.x != null).map((k) => [k, { x: r(slot[k].x * kx), y: r(slot[k].y * ky), w: r(slot[k].w * kx), h: r(slot[k].h * ky), allinea: AL[slot[k].allinea] || (k === 'costo' ? 'right' : 'left'), ...(slot[k].fondo ? { fondo: slot[k].fondo } : {}), ...(slot[k].max ? { max: slot[k].max } : {}) }]));
  return { spazi, nome: m.nome, collezione: true, ...(m.pacchetto ? { pacchetto: m.pacchetto } : {}), ...(m.dorso ? { dorso: true } : {}), ...(slot.fonte ? { fonte: String(slot.fonte) } : {}), ...(formato !== 'poker' ? { formato } : {}), palette: { ...base }, ...(Object.keys(varianti).length > 1 ? { fazioni: varianti } : {}), esempi: m.esempi, elementi };
}

/** M54.7: i valori di ripiego del foglio di confronto di Design (modelli/genera/confronto-pacchetti.mjs) per i campi che l'esempio non dà. */
const ES_PACCHETTO = { nome: 'Lanterna di ferro', costo: '3', tipo: 'Creatura — Guardiano', testo: 'Quando entra in gioco, guarda le prime due carte del mazzo e rimettile in qualsiasi ordine.', ambientazione: '«Il ponte non dorme. Noi facciamo a turno.»', attacco: '4', difesa: '3', vita: '6', tratti: 'Notturno · Vigile', rarita: 'Rara' };

/** M54.7: la carta d'esempio di un design di pacchetto (costo = numero, rarita = badge scritto, fazione = la variante di palette). */
export function esempioPacchetto(x = {}, variante = '') {
  // il valore così com'è («IX», «Q», «—», «600»): numero solo se lo è; vuoto = non disegnato (Design, M54.7)
  const v = { ...ES_PACCHETTO, ...x }, n = (k) => { const t = String(v[k] ?? '').trim(); return t !== '' && String(Number(t)) === t ? Number(t) : t; };   // «+5», «05» restano scritti così
  const stat = (k) => (n(k) === '' ? { on: false, v: 0 } : st(n(k)));
  return es(String(v.nome), String(v.tipo), String(v.testo), { numero: n('costo'), attacco: stat('attacco'), difesa: stat('difesa'), vita: n('vita'), tratti: String(v.tratti), ambientazione: String(v.ambientazione), badge: String(v.rarita), fazione: nomeFazione(String(x.fazione || variante)), ...(variante ? { variante: nomeFazione(String(variante)) } : {}) });   // variante = i colori del design, fazione = l'emblema (in Mirabilia sono diversi)
}

/** M54.7: i modelli di un pacchetto (digital/componenti/pacchetti/<id>.json), in ordine di striscia e col dorso per ultimo:
 *  i fronti con la stessa disposizione sono le varianti di palette di un modello; ogni design è una carta d'esempio del suo modello. */
export function modelliPacchetto(pk) {
  const out = new Map();
  for (const d of pk?.design || []) {
    if (!d?.modello) continue;
    if (!out.has(d.modello)) {
      const suff = d.modello.startsWith(`${pk.id}-`) ? d.modello.slice(pk.id.length + 1) : '';
      out.set(d.modello, { id: d.modello, nome: d.dorso ? `${pk.nome} · ${d.nome || 'Dorso'}` : suff ? `${pk.nome} ${suff.toUpperCase()}` : pk.nome, pacchetto: pk.id, ...(d.dorso ? { dorso: true } : {}), esempi: [] });
    }
    out.get(d.modello).esempi.push({ ...esempioPacchetto(d.esempio, d.variante), design: String(d.nome || '') });
  }
  return [...out.values()].sort((a, b) => Boolean(a.dorso) - Boolean(b.dorso));
}

/** Gli strati da caricare per un modello: sotto, sopra e i simboli (con {fazione} uno per fazione della palette, con {tipo} uno per i valori dello slot icona_tipo). */
export function stratiModello(m, slot, palette) {
  const fazioni = [...new Set([...Object.keys(palette?.varianti || {}), ...(m.esempi || []).map((x) => slugify(String(x.fazione || ''))).filter(Boolean)])];   // anche gli emblemi delle carte d'esempio
  return [...new Set(slotModello(m.id, slot).filter((e) => e.tipo === 'strato').flatMap((e) => (e.src.includes('{fazione}') ? fazioni.map((f) => e.src.replace('{fazione}', f.toLowerCase()))
    : e.src.includes('{tipo}') ? (slot.icona_tipo?.valori || []).map((v) => e.src.replace('{tipo}', slugify(String(v)))) : e.src.includes('{') ? [] : [e.src])))];
}
