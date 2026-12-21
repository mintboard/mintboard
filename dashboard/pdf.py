# M26: legge un PDF allegato perché il co-designer riceva solo testo e immagini, mai il PDF.
# Uso: uv run --with pymupdf --with numpy python -I pdf.py file.pdf <cartella-carte> <prefisso-carte> <cartella-pagine>
# Stampa un JSON con "tipo":
#   "mockup":    carte (una per pagina, o più per pagina in un foglio di stampa) → immagini in <cartella-carte>, icone in /icone
#   "scansione": pagine senza testo → un'immagine per pagina in <cartella-pagine>
#   "testo":     il testo, pagina per pagina
import sys, os, json, re, hashlib, pymupdf, numpy as np
sys.stdout.reconfigure(encoding="utf-8")

# M30.3, comandi singoli per la griglia dei ritagli:
#   pdf.py --pagina file.pdf <n> uscita.png           l'immagine di una pagina (per correggere i ritagli a mano)
#   pdf.py --ritaglia file.pdf <n> x0 y0 x1 y1 uscita  rifà il ritaglio di una carta (riquadro in punti PDF)
if sys.argv[1] in ("--pagina", "--ritaglia"):
    d = pymupdf.open(sys.argv[2])
    p = d[int(sys.argv[3]) - 1]
    if sys.argv[1] == "--pagina":
        p.get_pixmap(dpi=60).save(sys.argv[4])
    else:
        r = pymupdf.Rect(*map(float, sys.argv[4:8])) & p.rect
        p.get_pixmap(dpi=80 if r == p.rect else 150, clip=r).save(sys.argv[8], jpg_quality=85)
    print("ok")
    sys.exit()

pdf, cartella, prefisso, cartella_pagine = sys.argv[1:5]
doc = pymupdf.open(pdf)
pagine = list(doc)
MAX_PAGINE_IMG = 80   # shortcut: una scansione più lunga si legge solo nelle prime 80 pagine, alzare se servono manuali interi

def parole(p, clip=None):   # le parole senza i doppioni del contorno (stesso testo spostato di meno di 3 punti)
    tenute = []
    for w in p.get_text("words", clip=clip):
        if not any(t[4] == w[4] and abs(t[0] - w[0]) < 3 and abs(t[1] - w[1]) < 3 for t in tenute):
            tenute.append(w)
    return tenute

def carta_intera(p):   # una carta per pagina: un'illustrazione grande almeno un quarto della pagina e poco testo
    a = p.rect.get_area()
    return any(pymupdf.Rect(i["bbox"]).intersect(p.rect).get_area() > 0.25 * a for i in p.get_image_info()) and 0 < len(parole(p)) <= 120

def fasce(chiaro, minimo):   # le fasce piene tra due spazi bianchi: [(inizio, fine)] in pixel
    out, inizio = [], None
    for i, c in enumerate(list(chiaro) + [True]):
        if not c and inizio is None: inizio = i
        elif c and inizio is not None:
            if i - inizio >= minimo: out.append((inizio, i))
            inizio = None
    return out

def griglia(p):   # foglio di stampa: carte separate da spazi bianchi in righe e colonne; [Rect] in punti, [] se non lo è
    dpi = 40
    pix = p.get_pixmap(dpi=dpi, colorspace=pymupdf.csGRAY)
    a = np.frombuffer(pix.samples, dtype=np.uint8).reshape(pix.height, pix.stride)[:, :pix.width]
    scuro = a < 235
    col = fasce(scuro.mean(axis=0) < 0.03, pix.width * 0.12)
    if len(col) < 2: return []
    # le righe spesso si toccano e le fasce chiare del testo sembrano spazi: si contano dalla proporzione di una carta (1,4)
    # shortcut: carte verticali; un foglio di carte orizzontali si legge come scansione, aggiungere il caso se capita
    pieno = np.nonzero(scuro.mean(axis=1) >= 0.03)[0]
    if not len(pieno): return []
    y0, y1 = pieno[0], pieno[-1] + 1
    larg = float(np.median([b - a for a, b in col]))
    spazio = float(np.median([col[i + 1][0] - col[i][1] for i in range(len(col) - 1)]))
    n = max(1, round((y1 - y0 + spazio) / (larg * 1.4 + spazio)))
    alt = (y1 - y0 - (n - 1) * spazio) / n
    rig = [(int(y0 + i * (alt + spazio)), int(y0 + i * (alt + spazio) + alt)) for i in range(n)]
    k = 72 / dpi
    celle = []
    for y0, y1 in rig:
        for x0, x1 in col:
            if scuro[y0:y1, x0:x1].mean() > 0.3:   # una cella vuota (l'ultima riga non piena) non è una carta
                # rifilo: righe e colonne della cella quasi tutte bianche ai bordi vanno via
                cella = scuro[y0:y1, x0:x1]
                rr = np.nonzero(cella.mean(axis=1) > 0.05)[0]
                cc = np.nonzero(cella.mean(axis=0) > 0.05)[0]
                if len(rr) and len(cc):
                    y0, y1, x0, x1 = y0 + rr[0], y0 + rr[-1] + 1, x0 + cc[0], x0 + cc[-1] + 1
                m = 1.5 * k   # a 40 dpi il bordo della carta cade a metà pixel: un margine per non tagliarlo
                celle.append(pymupdf.Rect(x0 * k - m, y0 * k - m, x1 * k + m, y1 * k + m) & p.rect)
    return celle if len(celle) >= 2 else []

icone, per_hash = {}, {}   # la stessa icona ha un xref diverso in ogni pagina: si riconosce dal contenuto
def icona(xref):
    h = hashlib.md5(doc.extract_image(xref)["image"]).hexdigest()
    if h not in per_hash:
        pix = pymupdf.Pixmap(doc, xref)
        smask = doc.extract_image(xref).get("smask")
        if smask: pix = pymupdf.Pixmap(pix, pymupdf.Pixmap(doc, smask))
        if pix.n - pix.alpha > 3: pix = pymupdf.Pixmap(pymupdf.csRGB, pix)
        per_hash[h] = f"icone/icona-{len(per_hash) + 1}.png"
        os.makedirs(os.path.join(cartella, "icone"), exist_ok=True)
        pix.save(os.path.join(cartella, per_hash[h]))
    return "[" + per_hash[h][6:-4] + "]"

def righe(elementi):   # (x, y, testo) in righe dall'alto, da sinistra a destra
    out = []
    for e in sorted(elementi, key=lambda e: (e[1], e[0])):
        if out and abs(out[-1][0] - e[1]) < 12: out[-1][1].append(e)
        else: out.append((e[1], [e]))
    return [" ".join(t for _, _, t in sorted(r, key=lambda e: e[0])) for _, r in out]

def scheda(p, r, n, pagina):   # titolo, fascia in alto, testo con le icone, immagine di una carta nel riquadro r
    ws, H = parole(p, r), r.height
    alto_y = r.y0 + 0.15 * H
    corpo = [w for w in ws if w[1] > alto_y]
    alt = max((w[3] - w[1] for w in corpo if not w[4].isdigit()), default=0)
    titolo_w = [w for w in corpo if w[3] - w[1] > 0.8 * alt]
    titolo = " ".join(w[4] for w in sorted(titolo_w, key=lambda w: w[0]))
    img = [i for i in p.get_image_info(xrefs=True) if i["xref"] and pymupdf.Rect(i["bbox"]).get_area() < 0.05 * r.get_area() and pymupdf.Rect(i["bbox"]) in r]
    testo = righe([(w[0], w[1], w[4]) for w in corpo if w not in titolo_w] + [(i["bbox"][0], i["bbox"][1] + 5, icona(i["xref"])) for i in img if i["bbox"][1] > alto_y])
    in_alto = righe([(w[0], w[1], w[4]) for w in ws if w[1] <= alto_y] + [(i["bbox"][0], i["bbox"][1], icona(i["xref"])) for i in img if i["bbox"][3] <= alto_y])
    file = f"carta-{n:02d}-{re.sub(r'[^a-z0-9]+', '-', titolo.lower()).strip('-')[:30] or 'p' + str(pagina)}.jpg"
    p.get_pixmap(dpi=80 if r == p.rect else 150, clip=r).save(os.path.join(cartella, file), jpg_quality=85)
    dubbi = [d for d, c in [("testo solo nell'immagine", not ws), ("senza titolo", bool(ws) and not titolo),
                            ("titolo lungo: forse contiene testo", len(titolo.split()) > 4)] if c]
    return {"pagina": pagina, "rect": [round(v, 1) for v in r], "titolo": titolo, "in_alto": " ".join(in_alto), "testo": " / ".join(testo), "immagine": f"{prefisso}/{file}", "dubbi": dubbi}

riquadri = [[p.rect] if carta_intera(p) else griglia(p) for p in pagine]
if pagine and sum(1 for q in riquadri if q) >= 0.8 * len(pagine) and (len(pagine) >= 3 or sum(map(len, riquadri)) >= 4):
    os.makedirs(cartella, exist_ok=True)
    for f in os.listdir(cartella):   # le carte di un mockup precedente non devono mescolarsi a queste
        if f.startswith("carta-"): os.remove(os.path.join(cartella, f))
    carte = []
    for n_p, (p, qs) in enumerate(zip(pagine, riquadri), 1):
        for r in qs: carte.append(scheda(p, r, len(carte) + 1, n_p))
    print(json.dumps({"tipo": "mockup", "pagine": len(pagine), "misure": [[round(p.rect.width, 1), round(p.rect.height, 1)] for p in pagine], "carte": carte, "icone": [f"{prefisso}/{v}" for v in per_hash.values()]}, ensure_ascii=False))
elif sum(len(parole(p)) for p in pagine) < 20 * len(pagine):
    os.makedirs(cartella_pagine, exist_ok=True)
    files = []
    for n, p in enumerate(pagine[:MAX_PAGINE_IMG], 1):
        f = f"pagina-{n:02d}.jpg"
        p.get_pixmap(dpi=110).save(os.path.join(cartella_pagine, f), jpg_quality=80)
        files.append(f)
    print(json.dumps({"tipo": "scansione", "pagine": len(pagine), "immagini": files}))
else:
    print(json.dumps({"tipo": "testo", "pagine": len(pagine), "testo": "\n\n".join(f"## Pagina {n}\n\n{p.get_text()}" for n, p in enumerate(pagine, 1))}, ensure_ascii=False))
