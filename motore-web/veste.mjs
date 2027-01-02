// M82.5: l'aspetto scelto dal designer nel motore leggero: tema e immagine del tavolo, con le stesse regole di
// digital/interfaccia/tavolo.gd e stile.gd. Tutto arriva dal pacchetto del gioco: i dati del gioco servono solo a scegliere
// una chiave del pacchetto o un colore controllato, mai a comporre un indirizzo o dell'HTML.
const COLORE = /^#[0-9a-f]{3,8}$/i, NOME = /^[\w-]+$/;
const esiste = (o, k) => Object.hasOwn(o, k);

// gli stili delle carte che questa pagina sa disegnare: gli altri restano su Godot (paginaLeggera in server.mjs)
export const STILI = ['classica', 'minimale', 'numerata', 'illustrata'];
// il carattere dei titoli di ogni stile (Stile.FAMIGLIE)
export const CARATTERI = { classica: 'fraunces-latin-700-italic', illustrata: 'fraunces-latin-700-italic', minimale: 'archivo-black-latin-400-normal', numerata: 'archivo-black-latin-400-normal' };
const rgb = (c) => { const h = c.slice(1), l = h.length < 6 ? [...h].slice(0, 3).map((x) => x + x) : [0, 2, 4].map((i) => h.slice(i, i + 2)); return l.map((x) => parseInt(x, 16)); };
/** a mescolato con b: t = quanto b. */
const fondi = (a, b, t) => { const x = rgb(a), y = rgb(b); return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('')}`; };
const luce = (c) => rgb(c).reduce((s, v, i) => { v /= 255; return s + (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4) * [0.2126, 0.7152, 0.0722][i]; }, 0);
// la carta piccola di stile.gd in CSS: le misure seguono --w, il testo non scende sotto gli 11 px
const CSS_CARTE = `
.carta.s-classica,.carta.s-minimale,.carta.s-numerata,.carta.s-illustrata{--w2:var(--w,72px)}
.carta[class*=' s-'] .n{font-family:CartaTitolo,Georgia,serif;font-size:max(11px,calc(var(--w2)*.14));line-height:1.05;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden;padding:0 2px;max-width:100%}
@media (max-height:480px){.carta[class*=' s-'] .n{-webkit-line-clamp:2}.carta[class*=' s-'] .v{font-size:calc(var(--w2)*.36)}.s-classica .v{flex-basis:52%}.s-classica img{height:48%}}
.carta.s-classica{background:linear-gradient(var(--su),var(--giu));border-color:var(--scuro);justify-content:flex-start;padding:3px}
.s-classica img{position:absolute;inset:4px 4px auto;width:calc(100% - 8px);height:54%;border-radius:4px}
.s-classica .v{display:flex;align-items:center;justify-content:center;width:100%;flex:0 0 58%;border-radius:4px;background:var(--scuro);color:#F4EFE6;font-size:calc(var(--w2)*.36)}
.s-classica.figura .v{visibility:hidden}
.s-classica .n{width:100%;flex:0 1 auto;margin:auto 0;border-radius:4px;background:#F3E7CB;color:#1B140C;text-align:center}
.carta.s-minimale{background:var(--col);border-color:var(--giu);color:var(--sul);justify-content:space-between;align-items:flex-start;text-align:left;padding:5px 3px}
.s-minimale .n{order:-1;font-weight:800;letter-spacing:-.02em}
.s-minimale .n::after{content:'';display:block;width:16px;height:3px;border-radius:2px;background:currentColor;margin-top:3px}
.s-minimale .v{align-self:center;margin-bottom:6px;font-size:calc(var(--w2)*.4)}
.s-minimale img{position:absolute;inset:48% 6px auto;width:calc(100% - 12px);height:40%;object-fit:contain}
.s-minimale.figura .v{position:absolute;bottom:2px;left:5px;margin:0;font-size:calc(var(--w2)*.2)}
.carta.s-numerata{background:var(--chiaro);border:4px solid var(--col);color:var(--inchiostro)}
.s-numerata .v{font-family:CartaTitolo,system-ui,sans-serif;font-size:calc(var(--w2)*.48)}
.s-numerata img{opacity:.15}
.carta.s-illustrata{background:linear-gradient(var(--su),var(--giu));border-color:#14110E;color:#F4EFE6;justify-content:flex-end}
.s-illustrata img{z-index:0}
.s-illustrata .v{flex:1;display:flex;align-items:center}
.s-illustrata.figura .v{visibility:hidden}
.s-illustrata .n{position:relative;z-index:1;align-self:stretch;background:rgb(0 0 0/.62);text-align:center}
.pile:not(.mia) .carta[class*=' s-']{padding:0}
.pile:not(.mia) .carta[class*=' s-'] .n{font-size:10px}
`;

export async function creaVeste(aspetto, pacchetto, buio = false) {
  const stile = document.createElement('style'), regole = [];
  const regola = (r) => { regole.push(r); stile.textContent = regole.join('\n'); };
  document.head.append(stile);

  // ---------- il pacchetto ----------
  const chiave = (p) => String(p || '').replace(/^res:\/\//, 'res/');
  const byte = (k) => Uint8Array.from(atob(pacchetto[k]), (c) => c.charCodeAt(0));
  const json = (k) => { try { return esiste(pacchetto, k) ? JSON.parse(new TextDecoder().decode(byte(k))) : null; } catch { return null; } };
  const indirizzi = new Map();
  /** L'indirizzo blob: di un'immagine del pacchetto, o '' se manca. Il formato lo dicono i byte (le grandi sono webp col nome di prima). */
  function immagine(p) {
    const k = chiave(p);
    if (!k || !esiste(pacchetto, k)) return '';
    if (!indirizzi.has(k)) {
      const d = byte(k), t = d[0] === 0x89 ? 'image/png' : d[0] === 0xff ? 'image/jpeg' : d[0] === 0x52 ? 'image/webp' : d[0] === 0x3c ? 'image/svg+xml' : '';
      indirizzi.set(k, t ? URL.createObjectURL(new Blob([d], { type: t })) : '');
    }
    return indirizzi.get(k);
  }
  /** Carica e, se l'immagine è rotta, torna null: mai un errore e mai in mezzo alla partita. */
  const carica = (url) => new Promise((ok) => { if (!url) return ok(null); const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = url; });

  // ---------- la veste e il materiale (M76) ----------
  const CARTELLA = 'res/componenti/interfacce/', modo = buio ? 'scuro' : 'chiaro';
  const voce = (file, lista, id) => (typeof id === 'string' && json(CARTELLA + file)?.[lista]?.find((v) => v?.id === id)) || null;
  const veste = voce('interfacce.json', 'vesti', aspetto.interfaccia), materiale = voce('materiali.json', 'materiali', aspetto.materiale);
  const delPezzo = (n) => { const p = veste?.pezzi?.[n], f = (buio && p?.file_scuro) || p?.file; return f ? immagine(`${CARTELLA}${veste.id}/${f}`) : ''; };
  const diModo = (d, senza) => (COLORE.test(d?.[modo]) ? d[modo] : senza);
  // l'immagine che si ripete attorno al tavolo: il materiale scelto, se no la trama della veste
  const fondo = (materiale && immagine(`${CARTELLA}materiali/${materiale.file}`)) || delPezzo('trama');
  const scena = fondo ? 'body.scena main' : 'body.scena';

  /** Il centro di un'immagine in un colore (Stile._centro_di). */
  function centro(img, senza) {
    if (!img) return senza;
    const c = document.createElement('canvas'); c.width = c.height = 1;
    const x = c.getContext('2d'); x.drawImage(img, img.width / 4, img.height / 4, img.width / 2, img.height / 2, 0, 0, 1, 1);
    const d = x.getImageData(0, 0, 1, 1).data;
    return `#${[d[0], d[1], d[2]].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
  }
  /** Il pezzo grigio moltiplicato per la tinta (modulate_color di Godot): CSS non lo sa fare su un border-image. */
  function tinto(img, colore) {
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
    const x = c.getContext('2d'); x.drawImage(img, 0, 0);
    x.globalCompositeOperation = 'multiply'; x.fillStyle = colore; x.fillRect(0, 0, c.width, c.height);
    x.globalCompositeOperation = 'destination-in'; x.drawImage(img, 0, 0);
    return c.toDataURL();
  }
  const misure = (l, senza) => (Array.isArray(l) && l.length === 4 ? l.map((n) => Math.min(200, Math.max(0, Number(n) || 0))) : senza);
  /** Una scatola a nove parti: margini e contenuto del catalogo (sinistra, alto, destra, basso), in pixel. */
  function nove(nome, url, contenuto) {
    const p = veste.pezzi[nome], [l, a, d, b] = misure(p.margini, [0, 0, 0, 0]), dentro = contenuto || misure(p.contenuto, [l, a, d, b]);
    const bordo = [a, d, b, l].map((m, i) => Math.min(m, dentro[[1, 2, 3, 0][i]]));
    return `border-style:solid;border-color:transparent;border-width:${bordo.map((v) => `${v}px`).join(' ')};border-image:url(${url}) ${a} ${d} ${b} ${l} fill/${a}px ${d}px ${b}px ${l}px stretch;`
      + `padding:${bordo.map((v, i) => `${dentro[[1, 2, 3, 0][i]] - v}px`).join(' ')};background:none;border-radius:0`;
  }

  async function vestiCornice() {
    if (!fondo && !veste) return;
    // il tavolo sta in un riquadro, attorno si vede il materiale (Godot lascia il margine di «Incassato»)
    if (await carica(fondo)) {
      regola(`body{background:url(${fondo}) 0 0/512px}main{background:var(--tavolo);border-radius:14px;margin:6px auto;padding:8px 10px;width:calc(100% - 12px)}header,footer{background:rgb(0 0 0/.6)}`);
      document.body.classList.add('incorniciato');
    }
    if (!veste) return;
    const immagini = Object.fromEntries(await Promise.all(['pannello', 'dialogo', 'incassato', 'bottone', 'bottone-icona'].map(async (n) => [n, await carica(delPezzo(n))])));
    const inchiostro = diModo(veste.testo, buio ? '#EDEDEF' : '#0B0B0C'), focus = diModo(veste.focus, buio ? '#5EE0B4' : '#0A7B63');
    const carta = centro(immagini.pannello, buio ? '#141416' : '#FFFFFF'), incavo = centro(immagini.incassato, carta);
    const tinte = veste.tinte || {}, bottone = diModo(tinte.bottone, carta), primo = diModo(tinte.primario, inchiostro);
    const testoBottone = diModo(tinte.bottone?.testo, inchiostro), testoPrimo = diModo(tinte.primario?.testo, carta);
    regola(`button:focus-visible{outline-color:${focus};box-shadow:0 0 0 6px ${buio || focus.toUpperCase() === '#5EE0B4' ? '#0b0b0c' : '#fff'}}`);
    const barra = immagini.incassato ? nove('incassato', immagini.incassato.src, [16, 6, 16, 6]) : `background:${incavo}`;
    // sotto il pezzo un colore pieno: se i bordi dell'immagine sono trasparenti il testo resta su un fondo leggibile
    regola(`header,.incorniciato header{${barra};color:${inchiostro}}footer,.incorniciato footer{${barra};color:${inchiostro}}`);
    regola(`body .gioc,body .scheda{${immagini.incassato ? nove('incassato', immagini.incassato.src, [12, 9, 12, 9]) : `background:${incavo}`};color:${inchiostro};text-shadow:none}`);
    regola(`body .gioc.ora{outline:3px solid ${primo};outline-offset:0;box-shadow:0 0 0 5px ${testoPrimo}}.riga{border-bottom-color:currentColor}.riga.si{background:${carta}}`);
    regola('header,.incorniciato header{padding-top:max(8px,env(safe-area-inset-top));padding-bottom:6px}footer,.incorniciato footer{padding-bottom:max(10px,env(safe-area-inset-bottom))}');
    // telefono sdraiato: le cornici non devono mangiarsi il tavolo
    regola('@media (max-height:480px){header,.incorniciato header{padding-top:max(0px,env(safe-area-inset-top));padding-bottom:0}footer,.incorniciato footer{padding-bottom:max(0px,env(safe-area-inset-bottom));padding-top:0}.incorniciato main{margin:2px auto;padding:4px 8px}}');
    const pulsante = (dove, nome, url, colore, testo, dentro) => regola(`${dove}{${url ? nove(nome, url, dentro) : `background:${colore}`};color:${testo};text-shadow:none}`);
    const b = immagini.bottone, i = immagini['bottone-icona'];
    pulsante('body .btn', 'bottone', b && tinto(b, bottone), bottone, testoBottone, [18, 6, 18, 6]);
    pulsante('body .pil', 'bottone', b && tinto(b, bottone), bottone, testoBottone, [13, 4, 13, 4]);
    pulsante('body #muto', 'bottone-icona', i && tinto(i, bottone), bottone, testoBottone, [9, 4, 9, 4]);
    regola('.pil,.btn{min-width:44px}.btn:active,.pil:active{filter:brightness(.88);translate:0 2px}.btn:hover,.pil:hover{filter:brightness(1.08)}');
    const d = immagini.dialogo;
    regola(`dialog{${d ? nove('dialogo', d.src) : `background:${carta}`};color:${inchiostro}}`);
    pulsante('body dialog .btn', 'bottone', b && tinto(b, primo), primo, testoPrimo, [18, 6, 18, 6]);
  }

  // ---------- il tema ----------
  const tema = typeof aspetto.tema === 'string' && NOME.test(aspetto.tema) ? aspetto.tema : '';
  const riserva = tema === 'su-misura' ? String(json('tema/tema.json')?.riserva || '') : '';
  /** Il percorso di un file del tema: per "su-misura" prima la cartella tema/ del gioco (PNG o JPG), poi la riserva. */
  function delTema(nome) {
    if (!tema) return '';
    if (tema !== 'su-misura') return immagine(`res/temi/${tema}/${nome}`);
    return immagine(`tema/${nome}`) || immagine(`tema/${nome.replace(/\.\w+$/, '.jpg')}`) || (NOME.test(riserva) ? immagine(`res/temi/${riserva}/${nome}`) : '');
  }
  /** Il velo scuro sull'immagine: la formula di Stile.velo, ma qui le scritte sono piccole e stanno anche sullo sfondo nudo:
   *  si scurisce quanto basta perché il bianco sul riquadro più chiaro abbia contrasto 4,5:1 (grigio 0,46). */
  function velo(img, minimo) {
    const c = document.createElement('canvas'); c.width = c.height = 16;
    const x = c.getContext('2d'); x.drawImage(img, 0, 0, 16, 16);
    const d = x.getImageData(0, 0, 16, 16).data;
    let l = 0, max = 0;
    for (let i = 0; i < d.length; i += 4) { const v = (d[i] * 0.2126 + d[i + 1] * 0.7152 + d[i + 2] * 0.0722) / 255; l += v; max = Math.max(max, v); }
    return Math.min(0.75, Math.max(minimo, (l / 256 - 0.3) * 1.3, 1 - 0.44 / max));
  }
  const scuro = (a) => `linear-gradient(rgb(0 0 0/${a.toFixed(2)}),rgb(0 0 0/${a.toFixed(2)}))`;
  // i caratteri di Godot (quelli dello studio), se il pacchetto li porta
  async function carattere(famiglia, nome, peso) {
    const k = `res/fonts/${nome}.woff2`;
    if (!esiste(pacchetto, k)) return false;
    try { const f = new FontFace(famiglia, byte(k), { weight: peso }); await f.load(); document.fonts.add(f); return true; } catch { return false; }
  }

  async function vestiTavolo() {
    // l'immagine del designer vince sul tema: come in Godot sta dentro il tavolo, sopra il suo colore
    const mia = immagine(aspetto.tavolo?.immagine);
    const img = await carica(mia || delTema('ambiente.png'));
    if (!img) return;
    const sopra = `${scuro(velo(img, mia ? 0.35 : 0.4))},url(${img.src})`;
    regola(`${scena}{background:${sopra} center/cover no-repeat,var(--tavolo)}`);
    regola('.scena main .nota,.scena .col small{text-shadow:0 1px 2px #000,0 0 6px #000}.scena .gioc,.scena .scheda{background:rgb(0 0 0/.55)}');
    if (!fondo) regola('.scena header{text-shadow:0 1px 2px #000;background:rgb(0 0 0/.45)}.scena footer{background:rgb(0 0 0/.6)}');
    if (mia && COLORE.test(aspetto.tavolo?.colore)) document.body.style.setProperty('--tavolo', '#2B1D12');
    document.body.classList.add('scena');
  }

  // le plance dei giocatori con il materiale del tema, velato perché il testo si legga
  async function vestiPlance() {
    const img = await carica(delTema('plancia.png'));
    if (img && !veste) regola(`body.scena .gioc,body.scena .scheda{background:${scuro(velo(img, 0.55))},url(${img.src}) 0 0/320px}`);
  }
  async function vestiDorso() {
    const url = delTema('dorso.png');
    if (!aspetto.carte?.dorso && await carica(url)) regola(`.carta.dorso{background:url(${url}) center/cover}`);
  }

  // ---------- risorse e terreni del tema ----------
  const risorse = aspetto.risorse || {};
  const segno = (k) => {
    const r = esiste(risorse, k) ? risorse[k] : null;
    return immagine(r?.immagine) || (NOME.test(String(r?.segnalino || k)) ? delTema(`ritagli/segnalini-${r?.segnalino || k}.png`) : '');
  };
  /** Accanto al nome di una risorsa mette il suo segnalino: il testo resta, per leggerlo e per chi non vede le immagini. */
  function segnalini(riga) {
    const parti = riga.textContent.split(' · '), pezzi = [];
    let trovati = 0;
    parti.forEach((t, i) => {
      const m = t.match(/^(\S+) (\d+)$/) || null, al = t.match(/^(\d+) (\S+)$/);
      const url = (m && segno(m[1])) || (al && segno(al[2]));
      if (i) pezzi.push(' · ');
      if (url) { const x = document.createElement('img'); x.src = url; x.alt = ''; x.className = 'segno'; pezzi.push(x); trovati++; }
      pezzi.push(t);
    });
    if (trovati) riga.replaceChildren(...pezzi);
  }
  regola('.carta.intera{background:#1B140C;border-color:#1B140C}.carta.intera img{object-fit:contain}.segno{width:18px;height:18px;object-fit:contain;vertical-align:-4px;margin-right:2px}');

  // ---------- le carte: stile, immagine intera, dorso (stile.gd) ----------
  const carte = aspetto.carte || {}, stileCarte = STILI.includes(carte.stile) ? carte.stile : '';
  const dorso = typeof carte.dorso === 'string' ? { immagine: carte.dorso } : carte.dorso || {};
  async function vestiCarte() {
    // come Godot: il dorso scelto, se no con uno stile quello rosso di sempre; il dorso del tema vince (vestiDorso, prima)
    const c = COLORE.test(dorso.colore) ? dorso.colore : stileCarte && !(await carica(delTema('dorso.png'))) ? '#7A1F24' : '';
    if (c) regola(`.carta.dorso{background:${fondi(c, '#000000', 0.25)};box-shadow:inset 0 0 0 4px ${c},0 2px 5px rgb(0 0 0/.35);border-color:#E2B84A}`);
    const url = immagine(dorso.immagine);
    if (await carica(url)) regola(`.carta.dorso{background:#1B140C url(${url}) center/cover;padding:0}`);
  }
  if (stileCarte) regola(CSS_CARTE);
  const pronto = Promise.all([tema || veste ? carattere('Mintboard', 'schibsted-grotesk-latin-400-normal', '400') : false, tema || veste ? carattere('Mintboard', 'schibsted-grotesk-latin-600-normal', '600 800') : false,
    stileCarte ? carattere('CartaTitolo', CARATTERI[stileCarte], '400 800') : false])
    .then(([ok]) => ok && regola('body{font-family:Mintboard,system-ui,sans-serif}'));
  // le immagini arrivano dopo: la partita è già giocabile
  Promise.all([pronto, vestiCornice().then(vestiTavolo).then(vestiPlance), vestiDorso().then(vestiCarte)]).catch((e) => console.warn(e)).finally(() => { document.body.dataset.veste = 'pronta'; });

  return {
    /** Ogni carta appena fatta: lo stile scelto e, per le carte già impaginate, l'immagine intera senza scritte sopra. */
    carta(b, c) {
      if (c.immagine && (c.finita ?? carte.finite) && b.querySelector('img')) b.classList.add('intera');
      else if (stileCarte) {
        const col = COLORE.test(c.colore) ? c.colore : '#888888';
        b.classList.add(`s-${stileCarte}`);
        if (b.querySelector('img')) b.classList.add('figura');
        const chiaro = fondi(col, '#FBF6EA', 0.84);
        for (const [k, v] of [['--col', col], ['--su', fondi(col, '#ffffff', 0.1)], ['--giu', fondi(col, '#000000', 0.18)], ['--scuro', fondi(col, '#000000', 0.6)],
          ['--chiaro', chiaro], ['--inchiostro', fondi(col, '#000000', 0.5)], ['--sul', luce(col) > 0.18 ? '#1B140C' : '#F4EFE6']]) b.style.setProperty(k, v);
      }
    },
    /** Dopo ogni disegno del tavolo. */
    dopo(s) {
      if (!tema && !Object.keys(risorse).length) return;
      for (const x of document.querySelectorAll('#tavolo .gioc small, #azioni .nota')) segnalini(x);
      if (!tema) return;
      // il "colore" di una casella può essere il nome di un terreno del tema ("prato")
      const tabelle = [s.caselle, ...(s.plance || []).map((p) => p.caselle)];
      document.querySelectorAll('#tavolo .tab').forEach((t, n) => {
        const lista = n ? tabelle.find((l, i) => i && l?.length) : tabelle[0];
        t.querySelectorAll('.cas').forEach((x, i) => {
          const v = lista?.[i]?.colore, url = typeof v === 'string' && NOME.test(v) ? delTema(`ritagli/terreni-${v}.png`) : '';
          if (url) { x.style.background = `url(${url}) center/cover`; x.classList.add('terreno'); }
        });
      });
    },
  };
}
