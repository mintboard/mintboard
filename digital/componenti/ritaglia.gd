extends SceneTree
## D12/D13: ritaglia un foglio di simboli (griglia 4×4 su fondo piatto) in PNG trasparenti e aggiorna il catalogo.
##   godot --headless --path digital -s res://componenti/ritaglia.gd -- --foglio componenti/fogli/foglio-01.png [--lato 4] [--px 256]
##   M47.1: [--colonne C --righe R] per griglie non quadrate (i segnalini dei temi sono 4×2), [--riquadri] se ogni oggetto sta su un
##   riquadro di colore su fondo bianco (si taglia prima il riquadro), [--meta file.json] se il JSON non sta accanto al foglio.
##   M52.4: [--sconfina [f]] se gli oggetti escono dalla loro cella (fogli di Gemini non in griglia esatta): si guarda la cella
##   allargata di f (0,25) per lato e resta il pezzo più vicino al centro della cella; i frammenti dei vicini toccano il bordo e vanno via.
## Accanto al foglio un JSON con lo stesso nome: {"tipo": "costi"|"risorse", "stile": id|null, "voci": [{id, nome, sinonimi}|null, ...]}
## in ordine di lettura. Esce in componenti/<tipo>/<id>.png (<id>--<stile>.png se lo stile non è null) e componenti/<tipo>/<tipo>.json ({id, nome, sinonimi, file, stile}).
## Per cella: il fondo è la mediana del bordo della cella; si toglie con un riempimento dal bordo (il bianco chiuso dentro il simbolo resta),
## i pixel di bordo prendono l'alfa dalla distanza dal fondo e perdono il colore del fondo (niente alone), le briciole sotto lo 0,2% spariscono.

const T_FONDO := 0.06   # sotto: fondo pieno
const T_PIENO := 0.30   # sopra: simbolo pieno; in mezzo l'orlo, con alfa graduale

func _init() -> void:
	var args := OS.get_cmdline_user_args()
	var foglio := ""
	var lato := 4
	var px := 256
	var colonne := 0
	var righe := 0
	var meta_file := ""
	var riquadri := "--riquadri" in args
	var sconfina := 0.0
	for i in args.size() - 1:
		match args[i]:
			"--foglio": foglio = args[i + 1]
			"--lato": lato = int(args[i + 1])
			"--px": px = int(args[i + 1])
			"--colonne": colonne = int(args[i + 1])
			"--righe": righe = int(args[i + 1])
			"--meta": meta_file = args[i + 1]
			"--sconfina": sconfina = float(args[i + 1]) if args[i + 1].is_valid_float() else 0.25
	if args.size() > 0 and args[-1] == "--sconfina":
		sconfina = 0.25
	var percorso := foglio if foglio.is_absolute_path() else ProjectSettings.globalize_path("res://" + foglio)
	var meta = JSON.parse_string(FileAccess.get_file_as_string(meta_file if meta_file != "" else percorso.get_basename() + ".json"))
	var img := Image.load_from_file(percorso)
	if img == null or not meta is Dictionary or not meta.get("tipo") in ["costi", "risorse"]:
		print("RITAGLIO {\"ok\": false, \"errore\": \"foglio o JSON mancante/non valido\"}")
		quit(1)
		return
	img.convert(Image.FORMAT_RGBA8)
	var cartella := ProjectSettings.globalize_path("res://componenti/%s" % meta.tipo)
	DirAccess.make_dir_recursive_absolute(cartella)
	var file_cat := cartella.path_join("%s.json" % meta.tipo)
	var cat = JSON.parse_string(FileAccess.get_file_as_string(file_cat)) if FileAccess.file_exists(file_cat) else null
	var voci_cat: Array = cat.get(meta.tipo, []) if cat is Dictionary else []
	var fatti := []
	var vuote := []
	var riserve := []
	if colonne <= 0: colonne = lato
	if righe <= 0: righe = lato
	var cw := img.get_width() / colonne
	var ch := img.get_height() / righe
	var voci: Array = meta.get("voci", [])
	for n in mini(voci.size(), colonne * righe):
		var v = voci[n]
		if not v is Dictionary:
			continue
		var rc := Rect2i((n % colonne) * cw, (n / colonne) * ch, cw, ch)
		var centro := Vector2i(-1, -1)
		# con --sconfina il fondo viene dal bordo della cella vera: quello della finestra allargata passa sugli oggetti vicini
		var fondo_cella := _fondo_di(img.get_region(rc)) if sconfina > 0.0 else Color(0, 0, 0, 0)
		if sconfina > 0.0:
			var c0 := rc.get_center()
			rc = rc.grow_individual(int(cw * sconfina), int(ch * sconfina), int(cw * sconfina), int(ch * sconfina)).intersection(Rect2i(Vector2i.ZERO, img.get_size()))
			centro = c0 - rc.position
		var cella := img.get_region(rc)
		if riquadri:
			cella = _riquadro(cella)
		var out = _ritaglia(cella, px, riquadri, centro, fondo_cella)
		# M47.1: se il fondo non è venuto via tutto (riquadri sfumati o storti) vale il ritaglio già fatto, se la voce ne indica uno
		if riquadri and v.has("riserva") and (out == null or _fondo_rimasto(out)):
			var r = _da_riserva(str(v.riserva), px)
			if r != null:
				out = r
				riserve.append(str(v.id))
		if out == null:
			vuote.append(str(v.id))
			continue
		var stile = meta.get("stile")   # una variante di stile ha lo stesso id della base: file <id>--<stile>.png
		var nome_file := ("%s.png" % v.id) if stile == null else ("%s--%s.png" % [v.id, stile])
		out.save_png(cartella.path_join(nome_file))
		var voce := {"id": str(v.id), "nome": str(v.get("nome", v.id)), "sinonimi": v.get("sinonimi", []), "file": nome_file, "stile": stile}
		voci_cat = voci_cat.filter(func(x): return not (x.id == voce.id and x.get("stile") == voce.stile))
		voci_cat.append(voce)
		fatti.append(voce.id)
	var f := FileAccess.open(file_cat, FileAccess.WRITE)
	f.store_string(JSON.stringify({meta.tipo: voci_cat}, "  ") + "\n")
	f.close()
	print("RITAGLIO " + JSON.stringify({"ok": vuote.is_empty(), "tipo": meta.tipo, "ritagliati": fatti, "vuote": vuote, "riserve": riserve}))
	quit(0 if vuote.is_empty() else 1)

## M47.1: il riquadro colorato dentro la cella (fondo bianco o righe nere intorno): il suo colore è la mediana di un anello
## al 12% dentro la cella; si taglia sui pixel di quel colore, stretto di 4 px per non portarsi dietro l'orlo sfumato.
func _riquadro(c: Image) -> Image:
	var w := c.get_width()
	var h := c.get_height()
	var mx := int(w * 0.12)
	var my := int(h * 0.12)
	var anello := []
	for x in range(mx, w - mx, 3):
		anello.append(c.get_pixel(x, my)); anello.append(c.get_pixel(x, h - 1 - my))
	for y in range(my, h - my, 3):
		anello.append(c.get_pixel(mx, y)); anello.append(c.get_pixel(w - 1 - mx, y))
	var tinta := Color(_mediana(anello, "r"), _mediana(anello, "g"), _mediana(anello, "b"))
	var box := Rect2i()
	var primo := true
	for y in range(0, h, 2):
		for x in range(0, w, 2):
			var p := c.get_pixel(x, y)
			if maxf(absf(p.r - tinta.r), maxf(absf(p.g - tinta.g), absf(p.b - tinta.b))) < 0.05:
				box = Rect2i(x, y, 1, 1) if primo else box.expand(Vector2i(x, y))
				primo = false
	if primo or box.size.x < w / 4 or box.size.y < h / 4:
		return c
	return c.get_region(box.grow(-4))

## Una cella → PNG quadrato trasparente, simbolo centrato con margine uniforme; null se la cella è vuota.
func _ritaglia(c: Image, px: int, buchi := false, centro := Vector2i(-1, -1), fondo := Color(0, 0, 0, 0)):
	var w := c.get_width()
	var h := c.get_height()
	if fondo.a == 0.0:   # il fondo è la mediana del bordo della cella (con --sconfina quello della cella vera)
		fondo = _fondo_di(c)
	var dist := PackedFloat32Array()
	dist.resize(w * h)
	for y in h:
		for x in w:
			var p := c.get_pixel(x, y)
			dist[y * w + x] = maxf(absf(p.r - fondo.r), maxf(absf(p.g - fondo.g), absf(p.b - fondo.b)))
	# fondo = raggiungibile dal bordo passando per pixel quasi-fondo o di orlo (così l'orlo resta graduale, il bianco chiuso resta)
	var e_fondo := PackedByteArray()
	e_fondo.resize(w * h)
	var coda := []
	for x in w:
		coda.append(x); coda.append((h - 1) * w + x)
	for y in h:
		coda.append(y * w); coda.append(y * w + w - 1)
	while not coda.is_empty():
		var i: int = coda.pop_back()
		if e_fondo[i] or dist[i] >= T_PIENO:
			continue
		e_fondo[i] = 1
		var x := i % w
		var y := i / w
		if x > 0: coda.append(i - 1)
		if x < w - 1: coda.append(i + 1)
		if y > 0: coda.append(i - w)
		if y < h - 1: coda.append(i + w)
	# M47.1: i buchi chiusi del colore esatto del fondo (il foro di un ingranaggio) spariscono anche loro, se non sono briciole
	if buchi:
		var visti := PackedByteArray()
		visti.resize(w * h)
		for s in w * h:
			if e_fondo[s] or visti[s] or dist[s] >= T_FONDO:
				continue
			var comp := [s]
			visti[s] = 1
			var k := 0
			while k < comp.size():
				var i: int = comp[k]
				k += 1
				for j in [i - 1 if i % w > 0 else -1, i + 1 if i % w < w - 1 else -1, i - w, i + w]:
					if j >= 0 and j < w * h and not visti[j] and not e_fondo[j] and dist[j] < T_FONDO:
						visti[j] = 1
						comp.append(j)
			if comp.size() > w * h * 0.005:
				for i in comp:
					e_fondo[i] = 1
	var a := PackedFloat32Array()
	a.resize(w * h)
	for i in w * h:
		a[i] = clampf((dist[i] - T_FONDO) / (T_PIENO - T_FONDO), 0.0, 1.0) if e_fondo[i] else 1.0
	# pezzi staccati (orlo compreso): resta il più grande; gli altri spariscono se toccano il bordo della cella (frammenti
	# delle celle vicine) o se sono briciole (sotto il 3% del più grande o lo 0,2% della cella)
	var visto := PackedByteArray()
	visto.resize(w * h)
	var pezzi := []
	# con --sconfina i pezzi si contano sui pixel pieni: le ombre sfumate tra un oggetto e il vicino li unirebbero
	var soglia := 0.5 if centro.x >= 0 else 0.05
	for s in w * h:
		if visto[s] or a[s] < soglia:
			continue
		var comp := [s]
		var pila := [s]
		var bordo_c := false
		visto[s] = 1
		while not pila.is_empty():
			var i: int = pila.pop_back()
			var xi := i % w
			var yi := i / w
			if xi == 0 or yi == 0 or xi == w - 1 or yi == h - 1:
				bordo_c = true
			for j in [i - 1, i + 1, i - w, i + w]:
				if j >= 0 and j < w * h and absi(j % w - xi) <= 1 and not visto[j] and a[j] >= soglia:
					visto[j] = 1
					pila.append(j)
					comp.append(j)
		pezzi.append({"px": comp, "bordo": bordo_c})
	var grande := 0
	var principale = null   # il pezzo che resta comunque: il più grande o, con --sconfina, il più vicino al centro della cella
	var vicino := INF
	for p in pezzi:
		grande = maxi(grande, (p.px as Array).size())
		if centro.x >= 0 and (p.px as Array).size() > w * h * 0.002:
			for i in p.px:
				var d2 := Vector2(i % w - centro.x, i / w - centro.y).length_squared()
				if d2 < vicino:
					vicino = d2
					principale = p
	var minimo := maxi(int(w * h * 0.002), int(grande * 0.03))
	for p in pezzi:
		var n: int = (p.px as Array).size()
		if (p != principale if principale != null else n < grande) and (p.bordo or n < minimo):
			for i in p.px:
				a[i] = 0.0
	if centro.x >= 0:   # l'orlo sfumato resta solo a 6 px da un pezzo tenuto (via gli aloni dei frammenti tolti)
		var vicino_a := PackedByteArray()
		vicino_a.resize(w * h)
		for i in w * h:
			vicino_a[i] = 1 if a[i] >= soglia else 0
		for passo in 6:
			var prima := vicino_a.duplicate()
			for i in w * h:
				if not prima[i] and ((i % w > 0 and prima[i - 1]) or (i % w < w - 1 and prima[i + 1]) or (i >= w and prima[i - w]) or (i < w * h - w and prima[i + w])):
					vicino_a[i] = 1
		for i in w * h:
			if a[i] < soglia and not vicino_a[i]:
				a[i] = 0.0
	var box := Rect2i()
	var trovato := false
	for y in h:
		for x in w:
			if a[y * w + x] > 0.1:
				box = Rect2i(x, y, 1, 1) if not trovato else box.expand(Vector2i(x, y))
				trovato = true
	if not trovato:
		return null
	box.size += Vector2i.ONE
	# colore senza il fondo (decontaminazione) e premoltiplicato, per ridimensionare senza aloni
	var lato := int(maxf(box.size.x, box.size.y) * 1.16)   # margine 8% per lato
	var q := Image.create(lato, lato, false, Image.FORMAT_RGBA8)
	q.fill(Color(0, 0, 0, 0))
	var off := Vector2i((lato - box.size.x) / 2, (lato - box.size.y) / 2)
	for y in box.size.y:
		for x in box.size.x:
			var i := (box.position.y + y) * w + box.position.x + x
			var al := a[i]
			if al <= 0.0:
				continue
			var p := c.get_pixel(box.position.x + x, box.position.y + y)
			var pulito := Color((p.r - (1.0 - al) * fondo.r) / al, (p.g - (1.0 - al) * fondo.g) / al, (p.b - (1.0 - al) * fondo.b) / al).clamp()
			q.set_pixel(off.x + x, off.y + y, Color(pulito.r * al, pulito.g * al, pulito.b * al, al))
	q.resize(px, px, Image.INTERPOLATE_LANCZOS)
	for y in px:
		for x in px:
			var p := q.get_pixel(x, y)
			q.set_pixel(x, y, Color(p.r / p.a, p.g / p.a, p.b / p.a, p.a).clamp() if p.a > 0.004 else Color(0, 0, 0, 0))
	return q

## Fondo rimasto: sull'anello al 9% (subito dentro il margine dell'8%) più di un terzo dei pixel è semitrasparente
## (un oggetto vero lì è pieno, un fondo rimasto è velato).
func _fondo_rimasto(q: Image) -> bool:
	var n := q.get_width()
	var m := int(n * 0.09)
	var pieni := 0
	var tot := 0
	for t in range(m, n - m, 2):
		for p in [Vector2i(t, m), Vector2i(t, n - 1 - m), Vector2i(m, t), Vector2i(n - 1 - m, t)]:
			tot += 1
			var al := q.get_pixelv(p).a
			if al > 0.1 and al < 0.85:
				pieni += 1
	return tot > 0 and pieni > tot * 0.35

## Un PNG già trasparente nello stesso formato dei ritagli: quadrato, margine 8%, px di lato, ridimensionato premoltiplicato.
func _da_riserva(file: String, px: int):
	var img := Image.load_from_file(file if file.is_absolute_path() else ProjectSettings.globalize_path("res://" + file))
	if img == null:
		return null
	img.convert(Image.FORMAT_RGBA8)
	var box := img.get_used_rect()
	if box.size.x < 2 or box.size.y < 2:
		return null
	var lato := int(maxf(box.size.x, box.size.y) * 1.16)
	var q := Image.create(lato, lato, false, Image.FORMAT_RGBA8)
	q.fill(Color(0, 0, 0, 0))
	var off := Vector2i((lato - box.size.x) / 2, (lato - box.size.y) / 2)
	for y in box.size.y:
		for x in box.size.x:
			var p := img.get_pixel(box.position.x + x, box.position.y + y)
			q.set_pixel(off.x + x, off.y + y, Color(p.r * p.a, p.g * p.a, p.b * p.a, p.a))
	q.resize(px, px, Image.INTERPOLATE_LANCZOS)
	for y in px:
		for x in px:
			var p := q.get_pixel(x, y)
			q.set_pixel(x, y, Color(p.r / p.a, p.g / p.a, p.b / p.a, p.a).clamp() if p.a > 0.004 else Color(0, 0, 0, 0))
	return q

func _fondo_di(c: Image) -> Color:
	var w := c.get_width()
	var h := c.get_height()
	var bordo := []
	for x in w:
		bordo.append(c.get_pixel(x, 0)); bordo.append(c.get_pixel(x, h - 1))
	for y in h:
		bordo.append(c.get_pixel(0, y)); bordo.append(c.get_pixel(w - 1, y))
	return Color(_mediana(bordo, "r"), _mediana(bordo, "g"), _mediana(bordo, "b"))

func _mediana(cs: Array, k: String) -> float:
	var v := cs.map(func(x): return x[k])
	v.sort()
	return v[v.size() / 2]
