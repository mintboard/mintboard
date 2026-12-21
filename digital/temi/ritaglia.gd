extends SceneTree
## Ritaglia terreni.png e segnalini.png di ogni tema (fogli 4×2) in <id>/ritagli/terreni-<nome>.png e
## <id>/ritagli/segnalini-<nome>.png, con i nomi e l'ordine di temi.json (riga in alto da sinistra, poi riga in basso).
## Il fondo del foglio si legge dagli angoli: le righe e colonne quasi tutte di quel colore separano i riquadri.
## Nei segnalini diventano trasparenti il fondo del foglio e il riquadro grigio dietro ogni oggetto.
## Si ferma con errore se un foglio non ha 8 riquadri. Non cancella né modifica mai gli originali.
##   godot --headless -s digital/temi/ritaglia.gd              (tutti i temi che hanno i fogli)
##   godot --headless -s digital/temi/ritaglia.gd -- vichinghi (un tema solo)

const SEPARA := 0.97    # quota di pixel di fondo oltre cui una riga o colonna è spazio tra i riquadri
const DISTANZA := 0.10  # quanto un pixel può scostarsi dal colore di fondo ed essere ancora fondo (per trovare i riquadri)
const SFUMA := 0.10     # oltre DISTANZA, la trasparenza dei segnalini sfuma per altri SFUMA (bordi morbidi e filo del riquadro)

func _init() -> void:
	var dir: String = (get_script() as Script).resource_path.get_base_dir()
	var catalogo = JSON.parse_string(FileAccess.get_file_as_string(dir + "/temi.json"))
	var solo := OS.get_cmdline_user_args()
	if solo.size() >= 2 and solo[0] == "--cartella":
		_cartella(solo[1], solo.slice(2))
		return
	var fatti := 0
	for tema in catalogo.temi:
		if not solo.is_empty() and not (tema.id in solo):
			continue
		for tipo in ["terreni", "segnalini"]:
			var file: String = "%s/%s/%s.png" % [dir, tema.id, tipo]
			if not FileAccess.file_exists(file):
				continue
			var nomi: Array = tema[tipo].map(func(x): return str(x[0]))
			var errore := ritaglia(file, "%s/%s/ritagli" % [dir, tema.id], tipo, nomi, tipo == "segnalini")
			if errore != "":
				printerr("ERRORE %s/%s: %s" % [tema.id, tipo, errore])
				quit(1)
				return
			fatti += nomi.size()
	print("RITAGLI TEMI OK ", fatti)
	quit(0)

## Richiesta 21: il tema su misura di un gioco (una cartella con tema.json, terreni.png/.jpg, segnalini.png/.jpg).
##   godot --headless -s digital/temi/ritaglia.gd -- --cartella <percorso>/digital/tema [terreni|segnalini]
## Stesse regole e stessi errori dei temi del catalogo; i ritagli in <cartella>/ritagli.
func _cartella(cartella: String, tipi: Array) -> void:
	var voce = JSON.parse_string(FileAccess.get_file_as_string(cartella.path_join("tema.json")))
	if not voce is Dictionary:
		printerr("ERRORE tema.json: illeggibile")
		quit(1)
		return
	var fatti := 0
	for tipo in (tipi if not tipi.is_empty() else ["terreni", "segnalini"]):
		var file := ""
		for est in ["png", "jpg", "jpeg"]:
			if FileAccess.file_exists(cartella.path_join("%s.%s" % [tipo, est])):
				file = cartella.path_join("%s.%s" % [tipo, est])
		if file == "":
			continue
		var nomi: Array = (voce.get(tipo, []) as Array).map(func(x): return str(x[0]) if x is Array else str(x))
		var errore := ritaglia(file, cartella.path_join("ritagli"), tipo, nomi, tipo == "segnalini")
		if errore != "":
			printerr("ERRORE %s: %s" % [tipo, errore])
			quit(1)
			return
		fatti += nomi.size()
	print("RITAGLI TEMA OK ", fatti)
	quit(0)

## Ritaglia un foglio: "" se va tutto bene, altrimenti il motivo dell'errore.
static func ritaglia(file: String, uscita: String, prefisso: String, nomi: Array, trasparente: bool) -> String:
	var img := Image.load_from_file(file)
	if img == null:
		return "foglio illeggibile"
	img.convert(Image.FORMAT_RGBA8)
	var fondo := colore_fondo(img)
	var riquadri := riquadri(img, fondo)
	if riquadri.size() != 8:
		# riquadri attaccati senza spazi (cyberpunk) o un riquadro chiaro come il fondo (cielo e nuvole): griglia regolare 4×2,
		# ogni cella rifilata dal fondo intorno. Lo si dice in uscita, così chi controlla sa quale foglio guardare.
		var trovati := riquadri.size()
		riquadri = griglia(img, fondo)
		if riquadri.is_empty():
			return "trovati %d riquadri e la griglia regolare non regge (servono 8)" % trovati
		print("  %s: trovati %d riquadri, uso la griglia regolare 4×2 (da controllare a occhio)" % [file.get_base_dir().get_file() + "/" + file.get_file(), trovati])
	if nomi.size() != 8:
		return "servono 8 nomi in temi.json, ce ne sono %d" % nomi.size()
	DirAccess.make_dir_recursive_absolute(uscita)
	for i in 8:
		var r: Image = img.get_region(riquadri[i])
		if trasparente:
			# ogni segnalino sta su un riquadro grigio (Gemini lo fa #C9C9C9-#D0D0D0) dentro il foglio bianco:
			# si tolgono il grigio del riquadro (letto dai suoi angoli) e il bianco del foglio rimasto negli angoli arrotondati
			togli_fondo(r, fondo)
		r.save_png("%s/%s-%s.png" % [uscita, prefisso, nomi[i]])
	return ""

## La media dei quattro angoli: il colore del fondo del foglio.
static func colore_fondo(img: Image) -> Color:
	var w := img.get_width() - 1
	var h := img.get_height() - 1
	var c := Color(0, 0, 0)
	for p in [Vector2i(1, 1), Vector2i(w - 1, 1), Vector2i(1, h - 1), Vector2i(w - 1, h - 1)]:
		c += img.get_pixelv(p) / 4.0
	return Color(c.r, c.g, c.b)

static func _distanza(a: Color, b: Color) -> float:
	return maxf(absf(a.r - b.r), maxf(absf(a.g - b.g), absf(a.b - b.b)))

## Toglie il fondo partendo dai bordi del ritaglio, come un secchiello: diventa trasparente solo il fondo collegato
## al bordo, così un oggetto grigio o bianco (un sasso, il marmo) resta intero anche se ha il colore del fondo.
## Il fondo del riquadro si misura sulla sua fascia esterna (che è tutta fondo): colore medio e quanto varia. Un grigio
## pieno ha la tolleranza minima; un grigio con trama di carta o sfumato (fattoria, natura) una tolleranza più larga.
static func togli_fondo(img: Image, fondo_foglio: Color) -> void:
	var w := img.get_width()
	var h := img.get_height()
	var fascia := []
	for x in range(0, w, 2):
		for y in [1, 3, h - 2, h - 4]:
			fascia.append(img.get_pixel(x, y))
	for y in range(0, h, 2):
		for x in [1, 3, w - 2, w - 4]:
			fascia.append(img.get_pixel(x, y))
	var media := Color(0, 0, 0)
	for c in fascia:
		media += c / fascia.size()
	media = Color(media.r, media.g, media.b)
	var scarti := fascia.map(func(c): return _distanza(c, media))
	scarti.sort()
	var tolleranza := clampf(float(scarti[int(scarti.size() * 0.95)]) + 0.05, DISTANZA, 0.26)
	var fondi := [fondo_foglio, media]
	var visto := PackedByteArray()
	visto.resize(w * h)
	var coda: Array[Vector2i] = []
	for x in w:
		coda.append(Vector2i(x, 0))
		coda.append(Vector2i(x, h - 1))
	for y in h:
		coda.append(Vector2i(0, y))
		coda.append(Vector2i(w - 1, y))
	while not coda.is_empty():
		var p: Vector2i = coda.pop_back()
		if p.x < 0 or p.y < 0 or p.x >= w or p.y >= h or visto[p.y * w + p.x]:
			continue
		visto[p.y * w + p.x] = 1
		var c := img.get_pixelv(p)
		var d := 1.0
		for fo in fondi:
			d = minf(d, _distanza(c, fo))
		if d >= tolleranza + SFUMA:
			continue   # qui comincia l'oggetto: il secchiello si ferma
		c.a = clampf((d - tolleranza) / SFUMA, 0.0, 1.0)
		img.set_pixelv(p, c)
		coda.append_array([p + Vector2i.LEFT, p + Vector2i.RIGHT, p + Vector2i.UP, p + Vector2i.DOWN])

## La griglia regolare 4×2 del foglio, ogni cella rifilata dalle righe e colonne di fondo ai suoi bordi.
## Vuota se una cella rifilata resta sotto metà della sua misura (il foglio non è una griglia 4×2).
static func griglia(img: Image, fondo: Color) -> Array:
	var out := []
	var cw := img.get_width() / 4.0
	var ch := img.get_height() / 2.0
	for i in 8:
		var cella := Rect2i(int((i % 4) * cw), int((i / 4) * ch), int(cw), int(ch))
		var col := _quote(img, cella, true, fondo)
		var rig := _quote(img, cella, false, fondo)
		var x0 := 0
		var x1 := col.size()
		var y0 := 0
		var y1 := rig.size()
		while x0 < x1 - 1 and col[x0] >= SEPARA: x0 += 1
		while x1 > x0 + 1 and col[x1 - 1] >= SEPARA: x1 -= 1
		while y0 < y1 - 1 and rig[y0] >= SEPARA: y0 += 1
		while y1 > y0 + 1 and rig[y1 - 1] >= SEPARA: y1 -= 1
		if x1 - x0 < cw / 2 or y1 - y0 < ch / 2:
			return []
		var rc := Rect2i(cella.position + Vector2i(x0, y0), Vector2i(x1 - x0, y1 - y0))
		# una cornice bianca attorno al riquadro (foglio del deserto) non è fondo: si toglie con un secondo giro sul bianco
		# la cornice bianca attorno al riquadro (fogli del deserto e della Grecia): due giri, ognuno toglie i bordi bianchi
		# per almeno il 60% (il fondo no: su un foglio scuro mangerebbe le parti scure del disegno)
		for giro in 2:
			var cb := _quote(img, rc, true, Color.WHITE)
			var rb := _quote(img, rc, false, Color.WHITE)
			var cf := _quote(img, rc, true, Color("#F2EFE8"))   # anche il bianco crema della carta (riga sotto il vulcano del deserto)
			var rf := _quote(img, rc, false, Color("#F2EFE8"))
			var via := func(q1: PackedFloat32Array, q2: PackedFloat32Array, i: int) -> bool: return q1[i] >= 0.6 or q2[i] >= 0.6
			var a0 := 0
			var a1 := cb.size()
			var b0 := 0
			var b1 := rb.size()
			# fino a 4 colonne o righe di bordo grigio (lo spazio tra i riquadri) prima della cornice bianca: si saltano
			for k in range(1, 5):
				if k < cb.size() and via.call(cb, cf, k) and not via.call(cb, cf, 0): a0 = k
				if k < cb.size() and via.call(cb, cf, cb.size() - 1 - k) and not via.call(cb, cf, cb.size() - 1): a1 = cb.size() - k
				if k < rb.size() and via.call(rb, rf, k) and not via.call(rb, rf, 0): b0 = k
				if k < rb.size() and via.call(rb, rf, rb.size() - 1 - k) and not via.call(rb, rf, rb.size() - 1): b1 = rb.size() - k
			while a0 < a1 - 1 and via.call(cb, cf, a0): a0 += 1
			while a1 > a0 + 1 and via.call(cb, cf, a1 - 1): a1 -= 1
			while b0 < b1 - 1 and via.call(rb, rf, b0): b0 += 1
			while b1 > b0 + 1 and via.call(rb, rf, b1 - 1): b1 -= 1
			if a1 - a0 > rc.size.x / 2 and b1 - b0 > rc.size.y / 2:
				rc = Rect2i(rc.position + Vector2i(a0, b0), Vector2i(a1 - a0, b1 - b0))
		rc = rc.grow(-maxi(3, int(mini(rc.size.x, rc.size.y) * 0.015)))   # 1,5% per lato: via gli ultimi fili della cornice
		out.append(rc)
	return out

## Le bande di righe (o colonne) che non sono fondo; si scartano quelle sottili (sbavature ai bordi).
static func _bande(quote: PackedFloat32Array, minimo: int) -> Array:
	var out := []
	var inizio := -1
	for i in quote.size() + 1:
		var dentro := i < quote.size() and quote[i] < SEPARA
		if dentro and inizio < 0:
			inizio = i
		elif not dentro and inizio >= 0:
			if i - inizio >= minimo:
				out.append([inizio, i])
			inizio = -1
	return out

## Per ogni colonna (o riga) del rettangolo r, la quota di pixel di fondo.
static func _quote(img: Image, r: Rect2i, per_colonna: bool, fondo: Color) -> PackedFloat32Array:
	var n := r.size.x if per_colonna else r.size.y
	var m := r.size.y if per_colonna else r.size.x
	var out := PackedFloat32Array()
	out.resize(n)
	for i in n:
		var c := 0
		for j in range(0, m, 2):
			var p := Vector2i(r.position.x + i, r.position.y + j) if per_colonna else Vector2i(r.position.x + j, r.position.y + i)
			if _distanza(img.get_pixelv(p), fondo) < DISTANZA:
				c += 1
		out[i] = float(c) / (m / 2.0)
	return out

## Prima le due righe di riquadri, poi in ognuna le colonne, poi per ogni riquadro il suo alto e basso esatti.
static func riquadri(img: Image, fondo: Color) -> Array:
	var tutto := Rect2i(Vector2i.ZERO, img.get_size())
	var out := []
	for rb in _bande(_quote(img, tutto, false, fondo), img.get_height() / 10):
		var fascia := Rect2i(0, rb[0], img.get_width(), rb[1] - rb[0])
		for cb in _bande(_quote(img, fascia, true, fondo), img.get_width() / 20):
			var col := Rect2i(cb[0], rb[0], cb[1] - cb[0], rb[1] - rb[0])
			var vert := _bande(_quote(img, col, false, fondo), col.size.y / 2)
			var y0: int = rb[0] + (vert[0][0] if vert.size() == 1 else 0)
			var y1: int = rb[0] + (vert[0][1] if vert.size() == 1 else rb[1] - rb[0])
			out.append(Rect2i(cb[0], y0, cb[1] - cb[0], y1 - y0))
	return out
