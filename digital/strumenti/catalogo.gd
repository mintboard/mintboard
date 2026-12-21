extends SceneTree
## Genera le immagini del catalogo componenti (quelle che il co-designer mostra nelle domande):
##   componenti/carte/<stile>.png · componenti/tavoli/<tipo>.png · componenti/prova_pezzi.png (pezzi 3D colorati)
## Con finestra: godot --path digital -s res://strumenti/catalogo.gd -- --scrivi

const Tavolo = preload("res://interfaccia/tavolo.gd")
const Stile = preload("res://interfaccia/stile.gd")
const Regole = preload("res://nucleo/regole.gd")
## Temi con un ambiente da rifare: le loro anteprime restano senza tema finché non arriva l'ambiente nuovo (richiesta 7)
## Anteprime dove ogni casella prende un terreno del tema, e mappe il cui fondo pieno diventa la trama del tema (richiesta 8)
const PIENI := ["esagoni", "esagoni_catan", "griglia", "confini_esagoni", "nebbia", "pianeta", "spazio"]
const CON_TRAMA := ["rete_citta", "territori", "mondo", "antica", "luoghi", "bosco", "galassia", "valli", "sentiero"]
const TEMI_IN_ATTESA := ["guerra-fredda", "rivoluzione-industriale"]
static var _temi := {}

## Veste l'anteprima con il tema ("" = nessuno): ambiente, trama, dorso e pillole li porta il motore; qui si legano
## le risorse d'esempio ai segnalini del tema e, sugli esagoni, i colori d'esempio ai terreni del tema.
## Una copia dell'immagine senza una fascia (frazione) per lato, in user://: l'originale non si tocca.
static func _rifilata(percorso: String, fascia: float) -> String:
	var img := Image.load_from_file(percorso)
	var m := Vector2i(int(img.get_width() * fascia), int(img.get_height() * fascia))
	var uscita := "user://rifilata_%s" % percorso.get_file()
	img.get_region(Rect2i(m, img.get_size() - m * 2)).save_png(uscita)
	return uscita

static func con_tema(tema, zone: Array, vista: Dictionary, risorse_base: Dictionary, anteprima := "") -> void:
	if _temi.is_empty():
		var cat = JSON.parse_string(FileAccess.get_file_as_string("res://temi/temi.json"))
		for tm in (cat.get("temi", []) if cat is Dictionary else []):
			_temi[tm.id] = tm
	var id: String = tema if tema is String and not (tema in TEMI_IN_ATTESA) else ""
	Stile.tema_visivo = id
	Stile.risorse = risorse_base.duplicate(true)
	Stile.dorso = {}
	if id == "":
		return
	var def: Dictionary = _temi.get(id, {})
	if Stile.da_tema("dorso.png"):
		Stile.dorso = {"immagine": "res://temi/%s/dorso.png" % id}
	var segnalini: Array = def.get("segnalini", [])
	var i := 0
	for k in Stile.risorse:
		var f := "res://temi/%s/ritagli/segnalini-%s.png" % [id, segnalini[i % segnalini.size()][0]] if not segnalini.is_empty() else ""
		if f != "" and FileAccess.file_exists(f):
			Stile.risorse[k]["immagine"] = f
		i += 1
	var terreni: Array = def.get("terreni", []).filter(func(x): return FileAccess.file_exists("res://temi/%s/ritagli/terreni-%s.png" % [id, x[0]]))
	# richiesta 8: tabelloni pieni di terreni (a rotazione, seme fisso), scacchiera a due terreni, mappe con la trama del tema
	if anteprima in PIENI and not terreni.is_empty():
		var rng := RandomNumberGenerator.new()
		rng.seed = 11
		var due: Array = ["piastrella-bianca", "marmo"] if terreni.any(func(x): return x[0] == "marmo") else [terreni[0][0], terreni[mini(1, terreni.size() - 1)][0]]
		for z in zone:
			var tipo := str(z.get("tipo", ""))
			if tipo != "esagoni" and tipo != "griglia":
				continue
			if not z.has("colori"):
				z["colori"] = "_terra"
			var celle: Dictionary = vista.get(z.colori, {}) if vista.get(z.colori) is Dictionary else {}
			if tipo == "esagoni":
				var R := int(z.get("raggio", 3))
				for q in range(-R, R + 1):
					for rr in range(maxi(-R, -q - R), mini(R, -q + R) + 1):
						celle["%d,%d" % [q, rr]] = terreni[rng.randi() % terreni.size()][0]
			else:
				for x in int(z.get("colonne", 8)):
					for y in int(z.get("righe", 8)):
						celle["%d,%d" % [x, y]] = due[(x + y) % 2]
			vista[z.colori] = celle
	if anteprima in CON_TRAMA:
		for z in zone:
			z["trama"] = true
	for z in zone:
		if str(z.get("tipo", "")) == "esagoni" and z.has("colori") and vista.get(z.colori) is Dictionary and not terreni.is_empty():
			var celle: Dictionary = vista[z.colori]
			var visti := []
			for k in celle:
				if not (str(celle[k]) in visti):
					visti.append(str(celle[k]))
				var nome: String = terreni[visti.find(str(celle[k])) % terreni.size()][0]
				if FileAccess.file_exists("res://temi/%s/ritagli/terreni-%s.png" % [id, nome]):
					celle[k] = nome


class Foglio extends Control:
	var disegna: Callable
	func _draw() -> void:
		disegna.call(self)

func _salva(nodo: Control, rect: Rect2, file: String) -> void:
	for i in 4:
		await process_frame
	var img := root.get_texture().get_image().get_region(Rect2i(rect))
	# un'immagine tutta uguale vuol dire che la finestra non ha disegnato (es. coperta o ridotta a icona):
	# meglio fermarsi che sovrascrivere le anteprime buone (è successo il 2026-11-28)
	var visti := {}
	for k in 64:
		visti[img.get_pixel(int(img.get_width() * (k % 8 + 0.5) / 8.0), int(img.get_height() * (k / 8 + 0.5) / 8.0)).to_html()] = true
	if visti.size() < 2:
		push_error("%s: anteprima vuota, non salvata. La finestra di Godot deve restare visibile." % file)
		quit(1)
		return
	img.save_png("res://componenti/%s" % file)
	nodo.queue_free()
	await process_frame

## Il colore della carta d'esempio di ogni stile, scelto sull'illustrazione (richiesta 11): non tutte cobalto.
const COLORI_ESEMPIO := {"classica": "#A8322A", "dominion": "#8C5A3C", "magic": "#A8322A", "hearthstone": "#B5462E", "schizzo": "#A8322A",
	"minimale": "#E86A2C", "progetto": "#3E7D3A", "scheda": "#5E8A5A", "avventura": "#8E2F3A", "fazioni": "#1F2E5A", "duello": "#B8402F",
	"due_meta": "#4A3F6B", "potenziato": "#3D5FA8", "centrale": "#6B4A2E", "luogo": "#2E6F9E"}

## Un ventaglio di 5 carte generate dai dati di un mazzo (richieste 12 e 13): semi diversi, un valore alto, uno basso,
## una speciale se c'è. Con la base del mazzo se il file c'è, altrimenti il fondo dello stile numerata.
func _ventaglio(cd: Dictionary, file: String) -> void:
	var mazzo: Array = Regole.genera_mazzo(cd)
	var normali := mazzo.filter(func(c): return not c.get("speciale", false))
	var speciali := mazzo.filter(func(c): return c.get("speciale", false))
	var semi: Array = cd.get("semi", [])
	var vals: Array = cd.get("valori", [])
	var voluti := [[0, vals.size() - 1], [1, 2], [2, vals.size() / 2], [3, 0]]
	var scelte := []
	for v in voluti:
		if v[0] < semi.size() and v[1] < vals.size():
			scelte.append(normali[v[0] * vals.size() + v[1]])
	scelte.append(speciali[0] if not speciali.is_empty() else normali[mini(normali.size() - 1, vals.size() + 4)])
	var fo := Foglio.new()
	fo.size = Vector2(420, 560)
	fo.disegna = func(ci):
		ci.draw_rect(Rect2(Vector2.ZERO, ci.size), Color("#15120F"))
		Stile.base_carte = str(cd.get("base", ""))
		Stile.zone_carte = cd.get("zone", {})
		var perno := Vector2(210, 990)
		for i in scelte.size():
			Stile.trasf = Transform2D((i - (scelte.size() - 1) / 2.0) * 0.1, perno) * Transform2D(0.0, -perno)
			ci.draw_set_transform_matrix(Stile.trasf)
			var cc: Dictionary = scelte[i].duplicate()
			cc["stile"] = "numerata"
			Stile.carta(ci, Rect2(Vector2(145, 205), Vector2(130, 204)), cc)
		Stile.trasf = Transform2D.IDENTITY
		ci.draw_set_transform_matrix(Transform2D.IDENTITY)
		Stile.base_carte = ""
		Stile.zone_carte = {}
	root.add_child(fo)
	await _salva(fo, Rect2(0, 0, 420, 560), file)

## Il mazzo d'esempio "Prese a 4 semi" (componenti/mazzi/prese.json) → carte/prese.png, e i 12 mazzi a tema del catalogo
## (componenti/mazzi/mazzi.json) → mazzi/anteprime/<id>.png.
func _ventaglio_prese() -> void:
	await _ventaglio(JSON.parse_string(FileAccess.get_file_as_string("res://componenti/mazzi/prese.json")), "carte/prese.png")
	DirAccess.make_dir_recursive_absolute("res://componenti/mazzi/anteprime")
	var cat: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://componenti/mazzi/mazzi.json"))
	for m in cat.mazzi:
		await _ventaglio(Regole.carte_complete({"mazzo": m.id}), "mazzi/anteprime/%s.png" % m.id)
		await _foglio_mazzo(Regole.carte_complete({"mazzo": m.id}), m.id)

## Tutte le carte di un mazzo, una riga per seme e gli speciali in fondo, per il pulsante Ispeziona della dashboard:
## mazzi/anteprime/<id>-carte.png e <id>-carte.json (per ogni carta seme, valore, speciale e il riquadro nel foglio).
func _foglio_mazzo(cd: Dictionary, id: String) -> void:
	var mazzo: Array = Regole.genera_mazzo(cd)
	var cw := 220   # risoluzione doppia: la carta ingrandita in Ispeziona resta nitida
	var ch := 344
	var passo := Vector2(cw + 16, ch + 16)
	var righe := []
	for c in mazzo:
		if righe.is_empty() or righe[-1][0].seme != c.seme:
			righe.append([])
		righe[-1].append(c)
	var colonne := 0
	for r in righe:
		colonne = maxi(colonne, r.size())
	var dim := Vector2i(int(16 + colonne * passo.x), int(16 + righe.size() * passo.y))
	var indice := []
	var fo := Foglio.new()
	fo.size = Vector2(dim)
	fo.disegna = func(ci):
		ci.draw_rect(Rect2(Vector2.ZERO, ci.size), Color("#15120F"))
		Stile.base_carte = str(cd.get("base", ""))
		Stile.zone_carte = cd.get("zone", {})
		for y in righe.size():
			for x in righe[y].size():
				var cc: Dictionary = righe[y][x].duplicate()
				cc["stile"] = "numerata"
				Stile.carta(ci, Rect2(Vector2(16, 16) + Vector2(x, y) * passo, Vector2(cw, ch)), cc)
		Stile.base_carte = ""
		Stile.zone_carte = {}
	for y in righe.size():
		for x in righe[y].size():
			var c: Dictionary = righe[y][x]
			indice.append({"seme": c.seme, "valore": c.get("valore", ""), "speciale": c.get("speciale", false), "colore": c.colore, "x": 16 + x * passo.x, "y": 16 + y * passo.y, "w": cw, "h": ch})
	# un viewport fuori schermo: il foglio può essere più grande della finestra
	var vp := SubViewport.new()
	vp.size = dim
	vp.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	root.add_child(vp)
	vp.add_child(fo)
	# il primo disegno con le basi vere è lento (tinta per seme, zone): si aspetta finché il foglio non è più vuoto
	var img: Image
	for i in 120:
		await RenderingServer.frame_post_draw
		img = vp.get_texture().get_image()
		var visti := {}
		for k in 64:
			visti[img.get_pixel(int(img.get_width() * (k % 8 + 0.5) / 8.0), int(img.get_height() * (k / 8 + 0.5) / 8.0)).to_html()] = true
		if i >= 3 and visti.size() > 2:
			break
	img.save_png("res://componenti/mazzi/anteprime/%s-carte.png" % id)
	vp.queue_free()
	var f := FileAccess.open("res://componenti/mazzi/anteprime/%s-carte.json" % id, FileAccess.WRITE)
	f.store_string(JSON.stringify({"foglio": [dim.x, dim.y], "scala": 2, "v": int(Time.get_unix_time_from_system()), "carte": indice}))
	f.close()

func _init() -> void:
	if not "--scrivi" in OS.get_cmdline_user_args():   # scrive nel repo solo se lo chiedi
		print("Questo script riscrive le anteprime in componenti/ (carte, tavoli, plance, mazzi, tabelloni): rilancialo con -- --scrivi")
		quit(2)
		return
	var solo: Array = []   # -- solo=prese,colonne: rigenera solo questi tavoli (niente carte né plance)
	for a in OS.get_cmdline_user_args():
		if a.begins_with("solo="):
			solo = Array(a.trim_prefix("solo=").split(","))
		if a.begins_with("mazzi="):   # -- mazzi=anime,folla-pop: solo ventaglio e foglio di questi mazzi del catalogo
			DirAccess.make_dir_recursive_absolute("res://componenti/mazzi/anteprime")
			for id in a.trim_prefix("mazzi=").split(","):
				await _ventaglio(Regole.carte_complete({"mazzo": id}), "mazzi/anteprime/%s.png" % id)
				await _foglio_mazzo(Regole.carte_complete({"mazzo": id}), id)
			quit()
			return
	DirAccess.make_dir_recursive_absolute("res://componenti/carte")
	DirAccess.make_dir_recursive_absolute("res://componenti/tavoli")
	# carte: un esempio per stile
	var esempio := {"titolo": "Drago di brace", "testo": "Quando entra in gioco infligge 2 danni a una creatura.", "tipo": "Creatura — Drago",
		"costo": 4, "attacco": 5, "difesa": 3, "punti": 2, "colore": "#2547D0", "immagine": "res://componenti/pezzi/legno_fiamma.png"}
	var img := "res://componenti/pezzi/"
	var speciali := {
		"progetto": {"titolo": "Voliera tropicale", "testo": "Ogni volta che giochi un uccello: +1 attrattiva.", "tipo": "Recinto speciale", "costo": 12, "icone": ["Uccelli", "★"], "requisito": "Serve: 2 animali uccello", "punti": 3, "colore": "#2547D0", "immagine": img + "animale_gufo.png"},
		"scheda": {"titolo": "Airone del canneto", "testo": "Quando viene attivato: pesca 1 carta, poi scartane 1.", "costo": {"pesce": 2, "seme": 1}, "attributi": {"nido": "coppa", "uova": 3, "ali": "120"}, "punti": 5, "colore": "#7A99F5", "potere_colore": "#E2B84A", "immagine": img + "animale_anatra.png"},
		"avventura": {"titolo": "Fendente", "testo": "Infliggi 6 danni.
Pesca 1 carta.", "tipo": "Attacco", "costo": 1, "colore": "#2547D0", "immagine": img + "legno_spada.png"},
		"fazioni": {"titolo": "Incrociatore", "fazione": "Ⓑ", "costo": 5, "colore": "#2547D0", "icone": ["⚑", "✦"], "abilita": [{"icona": "⚔", "testo": "+4 attacco", "colore": "#E2B84A"}, {"icona": "Ⓑ", "testo": "Alleato: pesca 1 carta", "colore": "#2547D0"}], "immagine": img + "legno_razzo.png"},
		"numerata": {"titolo": "Blu", "valore": 7, "valore2": 3, "colore": "#2547D0", "colore2": "#7A99F5"},
		"duello": {"titolo": "Torre di guardia", "icone": ["⚔", "⚔"], "costo": {"pietra": 2}, "catena": "⚑", "colore": "#1B1B1F", "immagine": img + "legno_torre.png"},
		"biglietto": {"titolo": "Arco – Dosso", "citta": ["Arco", "Dosso"], "punti": 12, "colore": "#2547D0"},
		"due_meta": {"titolo": "Lama gemella", "livello": 1, "iniziativa": 23, "sopra": "Attacco 3
Gittata 2", "sotto": "Movimento 4
Salta", "perdita_sotto": true, "colore": "#7A99F5", "immagine": img + "legno_spada.png"},
		"centrale": {"titolo": "Centrale", "numero": 13, "consumo": {"carbone": 2}, "resa": 3, "colore": "#1B1B1F", "immagine": img + "legno_ingranaggio.png"},
		"luogo": {"titolo": "Birmingham", "testo": "Si costruiscono fabbriche di cotone e miniere di carbone.", "tipo": "Luogo · Midlands", "icone": ["⚙"], "colore": "#2E6F9E"},
		"bordi": {"titolo": "Ruota", "eta": 1, "colore": "#E2B84A", "icone": {"as": "♜", "bs": "♛", "bc": "", "bd": "♜"}, "testo": "Pesca due carte di età 1."},
		"potenziato": {"titolo": "Marcia forzata", "testo": "Movimento 2", "potenziato": "Movimento 4
Puoi attraversare le foreste", "colore_potenziato": "#E2B84A", "di_lato": "1 movimento", "colore": "#2547D0", "immagine": img + "legno_freccia.png"},
	}
	Stile.risorse = {"legno": {"colore": "#A0652E", "forma": "tronco"}, "pietra": {"colore": "#A7AFB5", "forma": "gemma"}, "monete": {"colore": "#D9B44A", "forma": "moneta"}, "pesce": {"colore": "#4A90C2", "forma": "goccia"}, "seme": {"colore": "#C9A227", "forma": "disco"}, "carbone": {"colore": "#3A3A3A", "forma": "cubo"}}
	for st in Stile.STILI_CARTE:
		if "plance" in OS.get_cmdline_user_args() or not solo.is_empty():   # -- plance: solo le anteprime delle plance
			break
		var fo := Foglio.new()
		fo.size = Vector2(420, 560)
		fo.disegna = func(ci):
			ci.draw_rect(Rect2(Vector2.ZERO, ci.size), Color("#15120F"))
			var c: Dictionary = (speciali[st] if speciali.has(st) else esempio).duplicate()
			c["stile"] = st
			c["colore"] = COLORI_ESEMPIO.get(st, c.colore)   # un colore adatto all'illustrazione d'esempio
			if st == "hearthstone":   # gli elementi irrinunciabili (mazzi-digitali.md §5)
				c["tribu"] = "Drago"
				c["rarita"] = "epica"
			if st == "magic":
				c["rarita"] = "mitica"
			# l'illustrazione dello stile (componenti/illustrazioni/<stile>.png), se c'è: al posto del pezzo di legno
			for est in ["png", "jpg"]:   # l'illustrazione dello stile, png o jpg
				if not c.has("illustrata") and FileAccess.file_exists("res://componenti/illustrazioni/%s.%s" % [st, est]):
					c["immagine"] = "res://componenti/illustrazioni/%s.%s" % [st, est]
					c["illustrata"] = true
			if st == "centrale" and c.has("illustrata"):
				c["immagine"] = _rifilata(c.immagine, 0.03)   # l'illustrazione ha un bordino crema ai lati
			Stile.carta(ci, Rect2(Vector2(60, 40), Vector2(300, 470)), c)
		root.add_child(fo)
		await _salva(fo, Rect2(0, 0, 420, 560), "carte/%s.png" % st)
	if not "plance" in OS.get_cmdline_user_args() and solo.is_empty():
		await _ventaglio_prese()
	if "carte" in OS.get_cmdline_user_args():   # -- carte: solo le anteprime delle carte
		quit()
		return
	# tavoli: una zona per immagine
	var v0 := Regole.incroci_esagono(0, 0)
	var l0 := Regole.lati_esagono(0, 0)
	var g := [{"nome": "A", "colore": "#D64541"}, {"nome": "B", "colore": "#2E6FD8"}, {"nome": "C", "colore": "#2E9E5B"}]
	var tavoli := {
		"griglia": [{"id": "z", "tipo": "griglia", "dati": "celle", "colonne": 8, "righe": 8, "x": 0.5, "y": 0.5, "larghezza": 0.8, "altezza": 0.85}, {"celle": {"1,1": {"modello": "scacchi_cavallo", "colore": "#F4EFE6"}, "6,6": {"modello": "scacchi_re", "colore": "#3A3A3A"}, "3,4": {"forma": "meeple", "giocatore": 0}}}],
		"esagoni": [{"id": "z", "tipo": "esagoni", "dati": "pezzi", "colori": "terreni", "raggio": 3, "x": 0.5, "y": 0.5, "larghezza": 0.85, "altezza": 0.9}, {"pezzi": {"0,0": {"modello": "legno_castello", "colore": "#C9A86A"}, "2,-1": {"forma": "pedina", "giocatore": 1}}, "terreni": {"1,0": "#6E9A5A", "-1,1": "#9AA3A8", "0,-1": "#E2C46A", "-2,2": "#3F7A2A", "1,1": "#7FB2D9"}}],
		"esagoni_catan": [{"id": "z", "tipo": "esagoni", "dati": "nulla", "colori": "terreni", "raggio": 2, "incroci": "case", "lati": "strade", "x": 0.5, "y": 0.5, "larghezza": 0.85, "altezza": 0.9}, {"terreni": {"0,0": "#C9A86A", "1,0": "#6E9A5A", "-1,1": "#9AA3A8", "0,-1": "#E2C46A", "1,-1": "#3F7A2A", "-1,0": "#B5651D"}, "case": {v0[0]: {"forma": "casa", "giocatore": 0}, v0[3]: {"forma": "citta", "giocatore": 1}}, "strade": {l0[0]: {"giocatore": 0}, l0[3]: {"giocatore": 1}}}],
		"percorso": [{"id": "z", "tipo": "tracciato", "dati": "pos", "segni": "segni", "caselle": 24, "per_riga": 8, "x": 0.5, "y": 0.5, "larghezza": 0.9, "altezza": 0.3}, {"pos": [3, 9, 9], "segni": {"5": "+2", "12": "ritira", "18": "-3"}}],
		"rete_citta": [{"id": "z", "tipo": "mappa", "dati": "rete", "x": 0.5, "y": 0.5, "larghezza": 0.88, "altezza": 0.85}, {"rete": {"nodi": [{"nome": "Arco", "x": 0.1, "y": 0.2}, {"nome": "Borgo", "x": 0.55, "y": 0.12}, {"nome": "Cava", "x": 0.9, "y": 0.5}, {"nome": "Dosso", "x": 0.3, "y": 0.85}], "tratte": [{"da": 0, "a": 1, "lunghezza": 3, "colore": "#C0392B", "giocatore": 0}, {"da": 1, "a": 2, "lunghezza": 4, "colore": "#2E6FD8"}, {"da": 0, "a": 3, "lunghezza": 4, "colore": "#E2B84A", "giocatore": 1}, {"da": 3, "a": 2, "lunghezza": 5, "colore": "#9A9A9A"}]}}],
		"territori": [{"id": "z", "tipo": "mappa", "dati": "mondo", "x": 0.5, "y": 0.5, "larghezza": 0.88, "altezza": 0.85, "colore": "#9CC3D5"}, {"mondo": {"nodi": [{"nome": "Valle", "x": 0.15, "y": 0.3, "dimensione": 2.2, "colore": "#CFE3B4", "pezzi": [{"forma": "cubo", "giocatore": 0}, {"forma": "cubo", "giocatore": 0}]}, {"nome": "Monti", "x": 0.45, "y": 0.2, "dimensione": 2.2, "colore": "#D9D2CA", "pezzi": [{"forma": "cubo", "giocatore": 1}]}, {"nome": "Bosco", "x": 0.8, "y": 0.35, "dimensione": 2.2, "colore": "#9FC38A", "pezzi": [{"modello": "animale_volpe", "colore": "#EE8A2E"}]}, {"nome": "Lago", "x": 0.35, "y": 0.75, "dimensione": 2.2, "colore": "#E6D3B0", "pezzi": [{"forma": "cubo", "giocatore": 2}, {"forma": "cubo", "giocatore": 1}, {"forma": "cubo", "giocatore": 0}]}, {"nome": "Rovine", "x": 0.72, "y": 0.78, "dimensione": 2.2, "colore": "#E9C9C2", "pezzi": []}],
			"tratte": [{"da": 0, "a": 1, "colore": "#7A5233"}, {"da": 1, "a": 2, "colore": "#7A5233"}, {"da": 0, "a": 3, "colore": "#7A5233"}, {"da": 3, "a": 4, "colore": "#7A5233"}, {"da": 2, "a": 4, "colore": "#7A5233"}, {"da": 1, "a": 3, "colore": "#7A5233"}]}}],
		"luoghi": [{"id": "z", "tipo": "luoghi", "dati": "l", "colonne": 3, "x": 0.5, "y": 0.5, "larghezza": 0.9, "altezza": 0.85}, {"l": [{"nome": "Bosco", "premio": {"legno": 2}, "posti": 1, "colore": "#CFE3B4", "pezzi": [{"modello": "meeple_lavoratore", "giocatore": 0}]}, {"nome": "Cava", "premio": {"pietra": 1}, "posti": 2, "colore": "#D9DCDF", "pezzi": []}, {"nome": "Mercato", "costo": {"legno": 1}, "premio": {"monete": 3}, "posti": 1, "colore": "#F2E2C0", "pezzi": [{"modello": "meeple_donna", "giocatore": 1}]}, {"nome": "Porto", "testo": "Pesca 2 carte", "posti": 3, "colore": "#CFE0F0", "pezzi": []}, {"nome": "Castello", "testo": "Primo giocatore", "posti": 1, "colore": "#E6D3EC", "pezzi": []}, {"nome": "Locanda", "premio": {"monete": 1}, "posti": 4, "colore": "#EBD9C4", "pezzi": [{"modello": "meeple_classico", "giocatore": 2}]}]}],
		"plancia": [{"id": "z", "tipo": "plancia", "dati": "pl", "di": "io", "x": 0.5, "y": 0.5, "larghezza": 0.92, "altezza": 0.8}, {"pl": [{"risorse": {"legno": 3, "pietra": 1, "monete": 5}, "pezzi": [{"modello": "meeple_classico", "giocatore": 0}, {"modello": "meeple_classico", "giocatore": 0}], "punti": 12, "carte": [{"titolo": "Mulino", "testo": "+1 grano", "colore": "#6A7F92", "punti": 3}, {"titolo": "Torre", "colore": "#5A5F66", "punti": 5}, {"titolo": "Fattoria", "colore": "#5E8A3A", "punti": 2}]}]}],
	}
	var casa := {"modello": "legno_casa", "giocatore": 0}
	var trad := func(n: int, valori: Array, pezzo): return valori.slice(0, n).map(func(v): return {"valore": v, "pezzo": pezzo})
	tavoli["plancia_tracciati"] = [{"id": "z", "tipo": "plancia", "dati": "pl", "di": "io", "x": 0.5, "y": 0.5, "larghezza": 0.92, "altezza": 0.85}, {"pl": [{"colore": "#7A5233", "risorse": {"legno": 2, "monete": 4}, "punti": 7,
		"tracciati": [{"nome": "Case", "colore": "#E9DCC0", "caselle": [{"valore": "+1"}, {"valore": "+1"}] + trad.call(5, ["+2", "+2", "+3", "+3", "+4"], casa)}, {"nome": "Torri", "colore": "#D9CCE6", "caselle": [{"valore": "★"}] + trad.call(3, ["★2", "★3", "★4"], {"modello": "legno_torre", "giocatore": 0})}, {"nome": "Officine", "colore": "#D3E3C4", "caselle": trad.call(4, ["+1", "+1", "+2", "+2"], {"modello": "legno_ingranaggio", "giocatore": 0})}]}]}]
	tavoli["plancia_azioni"] = [{"id": "z", "tipo": "plancia", "dati": "pl", "di": "io", "x": 0.5, "y": 0.5, "larghezza": 0.92, "altezza": 0.85}, {"pl": [{"colore": "#2E5A4A", "risorse": {"monete": 25}, "punti": 14,
		"azioni": [{"titolo": "Carte", "colore": "#2E6FD8", "stile": "minimale"}, {"titolo": "Costruisci", "colore": "#8A5A2B", "stile": "minimale"}, {"titolo": "Animali", "colore": "#C0392B", "stile": "minimale"}, {"titolo": "Soci", "colore": "#7D4FC4", "stile": "minimale"}, {"titolo": "Sponsor", "colore": "#E2A02A", "stile": "minimale"}],
		"griglia": {"nome": "Lo zoo", "colonne": 5, "righe": 4, "colori": {"1,1": "#7FB2D9", "2,1": "#7FB2D9", "3,3": "#9AA3A8"}, "celle": {"0,0": {"modello": "animale_elefante", "colore": "#B5B0A8"}, "4,2": {"modello": "animale_orso", "colore": "#8A5A2B"}}}}]}]
	tavoli["plancia_griglia"] = [{"id": "z", "tipo": "plancia", "dati": "pl", "di": "io", "x": 0.5, "y": 0.5, "larghezza": 0.92, "altezza": 0.85}, {"pl": [{"colore": "#6A2E3A", "risorse": {"monete": 6}, "punti": 4, "pezzi": [{"modello": "meeple_classico", "giocatore": 0}, {"modello": "meeple_classico", "giocatore": 0}],
		"griglia": {"nome": "Cantina", "colonne": 9, "righe": 3, "colori": {"0,0": "#C0392B", "1,1": "#E9D9A0", "2,2": "#E9A0B5"}, "celle": {"2,0": {"forma": "disco", "colore": "#8E1B2E", "testo": "3"}, "5,1": {"forma": "disco", "colore": "#F2E6B0", "testo": "6"}}},
		"carte": [{"titolo": "Vigna", "colore": "#5E8A3A", "punti": 1}, {"titolo": "Torchio", "colore": "#8A5A2B"}]}]}]
	var rngm := RandomNumberGenerator.new()
	rngm.seed = 42
	var sts := Regole.genera_mappa_a_piani(rngm, 12, 7, 6)
	for k in 3:
		sts.nodi[k]["visitato"] = true
	var cubo := func(col: String): return {"forma": "cubo", "colore": col}
	tavoli["mondo"] = [{"id": "z", "tipo": "mappa", "dati": "m", "stile": "mondo", "x": 0.5, "y": 0.5, "larghezza": 0.92, "altezza": 0.88}, {"m": {"nodi": [
		{"nome": "Atlanta", "x": 0.18, "y": 0.3, "colore": "#2E6FD8", "pezzi": [{"modello": "legno_casa", "colore": "#F4EFE6"}]}, {"nome": "Madrid", "x": 0.43, "y": 0.27, "colore": "#2E6FD8", "pezzi": [cubo.call("#2E6FD8")]},
		{"nome": "Lagos", "x": 0.47, "y": 0.52, "colore": "#E2C232", "pezzi": [cubo.call("#E2C232"), cubo.call("#E2C232")]}, {"nome": "Lima", "x": 0.25, "y": 0.68, "colore": "#E2C232"},
		{"nome": "Mosca", "x": 0.6, "y": 0.18, "colore": "#3A3A3A", "pezzi": [cubo.call("#3A3A3A")]}, {"nome": "Delhi", "x": 0.7, "y": 0.35, "colore": "#3A3A3A"},
		{"nome": "Tokyo", "x": 0.88, "y": 0.27, "colore": "#C0392B", "pezzi": [cubo.call("#C0392B"), cubo.call("#C0392B"), cubo.call("#C0392B")]}, {"nome": "Sydney", "x": 0.87, "y": 0.72, "colore": "#C0392B"}],
		"tratte": [{"da": 0, "a": 1}, {"da": 1, "a": 2}, {"da": 0, "a": 3}, {"da": 1, "a": 4}, {"da": 4, "a": 5}, {"da": 5, "a": 6}, {"da": 6, "a": 7}, {"da": 2, "a": 5}, {"da": 3, "a": 2}]}}]
	tavoli["antica"] = [{"id": "z", "tipo": "mappa", "dati": "m", "stile": "antica", "x": 0.5, "y": 0.5, "larghezza": 0.92, "altezza": 0.88}, {"m": {"nodi": [
		{"nome": "Roma", "x": 0.42, "y": 0.42, "colore": "#8A2E2E", "pezzi": [{"modello": "legno_casa", "giocatore": 0}]}, {"nome": "Neapolis", "x": 0.55, "y": 0.62, "colore": "#C9A227"},
		{"nome": "Massilia", "x": 0.15, "y": 0.3, "colore": "#2E6F5A", "pezzi": [{"modello": "legno_casa", "giocatore": 1}]}, {"nome": "Carthago", "x": 0.25, "y": 0.8, "colore": "#8A5A2B"},
		{"nome": "Athenae", "x": 0.8, "y": 0.6, "colore": "#5A4A8A"}, {"nome": "Ravenna", "x": 0.5, "y": 0.18, "colore": "#2E6F5A"}],
		"tratte": [{"da": 0, "a": 1, "tipo": "terra"}, {"da": 0, "a": 5, "tipo": "terra"}, {"da": 0, "a": 2, "tipo": "mare"}, {"da": 2, "a": 3, "tipo": "mare"}, {"da": 1, "a": 4, "tipo": "mare"}, {"da": 3, "a": 1, "tipo": "mare"}]}}]
	tavoli["bosco"] = [{"id": "z", "tipo": "mappa", "dati": "m", "stile": "bosco", "x": 0.5, "y": 0.5, "larghezza": 0.92, "altezza": 0.88}, {"m": {"nodi": [
		{"x": 0.12, "y": 0.2, "dimensione": 2.6, "posti": 1, "colore": "#E8742A", "pezzi": [{"modello": "animale_gatto", "colore": "#E8742A"}, {"modello": "animale_gatto", "colore": "#E8742A"}]},
		{"x": 0.42, "y": 0.15, "dimensione": 2.6, "posti": 2, "colore": "#E2C46A"}, {"x": 0.8, "y": 0.2, "dimensione": 2.6, "posti": 1, "colore": "#7FB2D9", "pezzi": [{"modello": "animale_gufo", "colore": "#2E6FD8"}]},
		{"x": 0.27, "y": 0.55, "dimensione": 2.6, "posti": 2, "colore": "#7FB2D9"}, {"x": 0.6, "y": 0.5, "dimensione": 2.6, "posti": 3, "colore": "#E8742A", "pezzi": [{"modello": "animale_volpe", "colore": "#E8742A"}, {"modello": "animale_gufo", "colore": "#2E6FD8"}]},
		{"x": 0.13, "y": 0.85, "dimensione": 2.6, "posti": 1, "colore": "#E2C46A"}, {"x": 0.5, "y": 0.86, "dimensione": 2.6, "posti": 2, "colore": "#7FB2D9"}, {"x": 0.86, "y": 0.8, "dimensione": 2.6, "posti": 1, "colore": "#E2C46A", "pezzi": [{"modello": "animale_coniglio", "colore": "#2E9E5B"}]}],
		"tratte": [{"da": 0, "a": 1}, {"da": 1, "a": 2}, {"da": 0, "a": 3}, {"da": 1, "a": 4}, {"da": 2, "a": 4}, {"da": 3, "a": 4}, {"da": 3, "a": 5}, {"da": 4, "a": 6}, {"da": 5, "a": 6}, {"da": 6, "a": 7}, {"da": 4, "a": 7}, {"da": 3, "a": 6, "tipo": "fiume"}]}}]
	tavoli["percorsi"] = [{"id": "z", "tipo": "mappa", "dati": "m", "stile": "percorsi", "x": 0.5, "y": 0.5, "larghezza": 0.6, "altezza": 0.94}, {"m": sts}]
	tavoli["corsa"] = [{"id": "z", "tipo": "tracciato", "forma": "curva", "dati": "pos", "segni": "segni", "caselle": 30, "onde": 1.5, "x": 0.5, "y": 0.5, "larghezza": 0.95, "altezza": 0.9, "colore": "#F2E6B0"}, {"pos": [4, 9, 9, 13], "segni": {"6": "+2", "15": "-1", "22": "★"}}]
	tavoli["circuito"] = [{"id": "z", "tipo": "tracciato", "forma": "circuito", "dati": "pos", "curve": {"7": 3, "17": 5, "25": 2}, "caselle": 32, "corsie": 2, "x": 0.5, "y": 0.5, "larghezza": 0.92, "altezza": 0.85, "pezzo": {"modello": "legno_auto"}}, {"pos": [2, 2, 5, 11]}]
	tavoli["anello"] = [{"id": "z", "tipo": "tracciato", "forma": "anello", "dati": "pos", "info": "info", "caselle": 32, "titolo": "LA CITTÀ", "x": 0.5, "y": 0.5, "larghezza": 0.95, "altezza": 0.95}, {"pos": [0, 6, 6, 20],
		"info": {"0": {"nome": "VIA"}, "1": {"nome": "V. Roma", "colore": "#8A5A2B"}, "3": {"nome": "V. Po", "colore": "#8A5A2B"}, "5": {"nome": "Stazione"}, "6": {"nome": "Piazza", "colore": "#7FB2D9"}, "7": {"nome": "Corso", "colore": "#7FB2D9"}, "8": {"nome": "Prigione"}, "10": {"nome": "Viale", "colore": "#C2457A"}, "16": {"nome": "Parco"}, "18": {"nome": "Torre", "colore": "#E8742A"}, "24": {"nome": "Vai!"}, "26": {"nome": "Ponte", "colore": "#E2C232"}, "29": {"nome": "Porto", "colore": "#2E9E5B"}, "31": {"nome": "Colle", "colore": "#2E6FD8"}}}]
	var porte := {"3,2": "E", "6,4": "S", "9,2": "O"}
	tavoli["dungeon"] = [{"id": "z", "tipo": "griglia", "stile": "dungeon", "dati": "celle", "colori": "stanze", "muri": "muri", "porte": "porte", "colonne": 13, "righe": 9, "x": 0.5, "y": 0.5, "larghezza": 0.92, "altezza": 0.92}, {"stanze": {"1,1": "#7A6A55", "2,1": "#7A6A55", "3,1": "#7A6A55", "1,2": "#7A6A55", "2,2": "#7A6A55", "3,2": "#7A6A55", "9,1": "#5E6E7A", "10,1": "#5E6E7A", "11,1": "#5E6E7A", "9,2": "#5E6E7A", "10,2": "#5E6E7A", "11,2": "#5E6E7A", "5,5": "#6E5A6A", "6,5": "#6E5A6A", "7,5": "#6E5A6A", "5,6": "#6E5A6A", "6,6": "#6E5A6A", "7,6": "#6E5A6A"},
		"muri": {"1,1": "NO", "2,1": "N", "3,1": "NE", "1,2": "SO", "2,2": "S", "3,2": "S", "9,1": "NO", "10,1": "N", "11,1": "NE", "9,2": "S", "10,2": "S", "11,2": "SE", "5,5": "NO", "6,5": "N", "7,5": "NE", "5,6": "SO", "6,6": "S", "7,6": "SE", "6,4": ""}, "porte": porte,
		"celle": {"2,2": {"modello": "meeple_cappello", "colore": "#2E6FD8"}, "4,2": {"modello": "meeple_classico", "colore": "#C0392B"}, "10,1": {"modello": "scacchi_pedone", "colore": "#3A3A3A"}, "6,6": {"modello": "legno_forziere", "colore": "#C9A227"}, "11,2": {"modello": "legno_teschio", "colore": "#E9E2D0"}}}]
	tavoli["citta_zombi"] = [{"id": "z", "tipo": "griglia", "stile": "citta", "dati": "celle", "colori": "palazzi", "muri": "muri", "porte": "porte", "colonne": 12, "righe": 7, "x": 0.5, "y": 0.5, "larghezza": 0.94, "altezza": 0.92}, {"palazzi": {"0,0": "#8A6A4A", "1,0": "#8A6A4A", "0,1": "#8A6A4A", "1,1": "#8A6A4A", "4,0": "#6A5A7A", "5,0": "#6A5A7A", "6,0": "#6A5A7A", "4,1": "#6A5A7A", "5,1": "#6A5A7A", "6,1": "#6A5A7A", "9,4": "#7A6A3A", "10,4": "#7A6A3A", "9,5": "#7A6A3A", "10,5": "#7A6A3A", "9,6": "#7A6A3A", "10,6": "#7A6A3A", "2,5": "#5A7A6A", "3,5": "#5A7A6A", "2,6": "#5A7A6A", "3,6": "#5A7A6A"},
		"muri": {"0,1": "S", "1,1": "SE", "1,0": "E", "4,1": "SO", "5,1": "S", "6,1": "SE", "6,0": "E", "4,0": "O", "9,4": "NO", "10,4": "NE", "10,5": "E", "10,6": "E", "9,5": "O", "9,6": "O", "2,5": "NO", "3,5": "NE", "3,6": "E", "2,6": "O"}, "porte": {"1,1": "S", "5,1": "S", "9,4": "N", "2,5": "N"},
		"celle": {"3,3": [{"modello": "meeple_classico", "colore": "#2E6FD8"}, {"modello": "meeple_donna", "colore": "#E2C232"}], "7,3": [{"modello": "meeple_uomo", "colore": "#6E8A4A"}, {"modello": "meeple_uomo", "colore": "#6E8A4A"}], "11,1": {"modello": "meeple_uomo", "colore": "#6E8A4A"}, "10,5": {"modello": "legno_croce", "colore": "#C0392B"}}}]
	tavoli["pianeta"] = [[{"id": "z", "tipo": "esagoni", "stile": "pianeta", "dati": "tes", "colori": "terreni", "raggio": 4, "x": 0.42, "y": 0.52, "larghezza": 0.7, "altezza": 0.85},
		{"id": "t", "tipo": "tracciato", "dati": "temp", "caselle": 14, "per_riga": 1, "x": 0.9, "y": 0.5, "larghezza": 0.06, "altezza": 0.06, "colore": "#E8A06A", "etichetta": "°C"}],
		{"terreni": {"0,0": "#3E7FB8", "1,0": "#3E7FB8", "0,1": "#3E7FB8", "-2,1": "#5E9A4A", "-1,1": "#5E9A4A", "2,-2": "#9AA3A8", "-3,2": "#3E7FB8", "3,-1": "#5E9A4A"}, "tes": {"2,-2": {"modello": "legno_citta", "giocatore": 0}, "-1,1": {"forma": "esagono", "giocatore": 1}}, "temp": [6]}]
	tavoli["villaggio"] = [[{"id": "v", "tipo": "luoghi", "dati": "l", "colonne": 4, "x": 0.5, "y": 0.24, "larghezza": 0.94, "altezza": 0.42},
		{"id": "r", "tipo": "mappa", "dati": "m", "stile": "antica", "x": 0.5, "y": 0.74, "larghezza": 0.94, "altezza": 0.44}],
		{"l": [{"nome": "Molo", "premio": {"monete": 1}, "posti": 1, "colore": "#C9DCE6", "pezzi": [{"modello": "meeple_lavoratore", "giocatore": 0}]}, {"nome": "Casa lunga", "testo": "Recluta", "posti": 1, "colore": "#E6D3B0"}, {"nome": "Fucina", "premio": {"pietra": 1}, "posti": 1, "colore": "#D9D2CA"}, {"nome": "Mercato", "costo": {"monete": 2}, "posti": 1, "colore": "#F2E2C0", "pezzi": [{"modello": "meeple_lavoratore", "giocatore": 1}]}],
		"m": {"nodi": [{"nome": "Porto", "x": 0.1, "y": 0.5, "pezzi": [{"modello": "legno_nave", "giocatore": 0}]}, {"nome": "Fattoria", "x": 0.35, "y": 0.3}, {"nome": "Monastero", "x": 0.6, "y": 0.65, "pezzi": [{"modello": "legno_cattedrale", "colore": "#E6D3A8"}]}, {"nome": "Fortezza", "x": 0.88, "y": 0.4}], "tratte": [{"da": 0, "a": 1, "tipo": "mare"}, {"da": 1, "a": 2, "tipo": "mare"}, {"da": 2, "a": 3, "tipo": "mare"}]}}]
	tavoli["stagioni"] = [[{"id": "v", "tipo": "luoghi", "dati": "l", "colonne": 4, "x": 0.5, "y": 0.42, "larghezza": 0.94, "altezza": 0.72},
		{"id": "s", "tipo": "tracciato", "dati": "sveglia", "caselle": 7, "x": 0.5, "y": 0.88, "larghezza": 0.6, "altezza": 0.1, "colore": "#F2EAD8", "etichetta": "Ordine di sveglia"}],
		{"l": [{"nome": "Pianta", "testo": "Primavera", "posti": 2, "colore": "#CFE3B4"}, {"nome": "Costruisci", "testo": "Estate", "posti": 2, "colore": "#F2E6B0", "pezzi": [{"modello": "meeple_lavoratore", "giocatore": 0}]}, {"nome": "Raccogli", "testo": "Autunno", "posti": 2, "colore": "#F2C9A0"}, {"nome": "Vinifica", "testo": "Inverno", "posti": 2, "colore": "#C9DCEB", "pezzi": [{"modello": "meeple_lavoratore", "giocatore": 1}]},
			{"nome": "Visitatore", "testo": "Primavera", "posti": 2, "colore": "#CFE3B4"}, {"nome": "Vendi uva", "testo": "Estate", "posti": 2, "colore": "#F2E6B0"}, {"nome": "Ospiti", "testo": "Autunno", "posti": 2, "colore": "#F2C9A0"}, {"nome": "Ordini", "testo": "Inverno", "posti": 2, "colore": "#C9DCEB"}], "sveglia": [1, 4]}]
	# --- seconda serie di mappe ---
	var rgi := RandomNumberGenerator.new()
	rgi.seed = 3
	var isola := Regole.genera_isola(rgi, 2)
	for k in isola.regioni.size():   # partenza come su una tavola: villaggi, una città, la piaga
		var reg: Dictionary = isola.regioni[k]
		if int(reg.numero) % 3 == 1:
			reg["pezzi"] = [{"modello": "meeple_classico", "colore": "#D9B48A"}]
		if int(reg.numero) == 2:
			reg["pezzi"] = [{"modello": "legno_citta", "colore": "#8A8A8A"}]
		if int(reg.numero) == 9:
			reg["pezzi"] = [{"modello": "legno_teschio", "colore": "#3A3A3A"}]
	tavoli["isola"] = [{"id": "z", "tipo": "regioni", "dati": "m", "x": 0.5, "y": 0.5, "larghezza": 0.94, "altezza": 0.9}, {"m": isola}]
	tavoli["regioni_storiche"] = [{"id": "z", "tipo": "regioni", "dati": "m", "x": 0.5, "y": 0.5, "larghezza": 0.94, "altezza": 0.9}, {"m": {"forma": "rettangolo", "regioni": [
		{"nome": "Ovest", "x": 0.12, "y": 0.45, "colore": "#C9B07A", "pezzi": [{"forma": "cubo", "colore": "#C0392B"}]}, {"nome": "Nord", "x": 0.4, "y": 0.15, "colore": "#B8A06A"},
		{"nome": "Valle", "x": 0.42, "y": 0.55, "colore": "#D8C08A", "pezzi": [{"forma": "cubo", "colore": "#2E6FD8"}, {"forma": "cubo", "colore": "#2E6FD8"}]}, {"nome": "Passo", "x": 0.68, "y": 0.3, "colore": "#A89060"},
		{"nome": "Sud", "x": 0.5, "y": 0.88, "colore": "#E2CC96"}, {"nome": "Est", "x": 0.88, "y": 0.65, "colore": "#BFA672", "pezzi": [{"forma": "cubo", "colore": "#2E9E5B"}]}],
		"confini": {"0-2": [{"forma": "strada", "colore": "#C0392B"}], "2-3": [{"forma": "strada", "colore": "#2E6FD8"}, {"forma": "strada", "colore": "#2E6FD8"}], "3-5": [{"forma": "strada", "colore": "#2E9E5B"}]}}}]
	var sistemi := [["Hoth", 0.1, 0.18, "Orlo", "#DDEBF4", false], ["Bespin", 0.25, 0.4, "Orlo", "#E8A06A", true], ["Endor", 0.12, 0.7, "Orlo", "#5E9A4A", false],
		["Kuat", 0.48, 0.2, "Nucleo", "#9AA3A8", false], ["Coruscant", 0.55, 0.45, "Nucleo", "#E2C46A", false], ["Corellia", 0.42, 0.62, "Nucleo", "#7FB2D9", false],
		["Tatooine", 0.82, 0.25, "Margine", "#E8C77A", false], ["Naboo", 0.88, 0.55, "Margine", "#5E9A4A", true], ["Mustafar", 0.75, 0.82, "Margine", "#C0392B", false]]
	tavoli["galassia"] = [{"id": "z", "tipo": "mappa", "dati": "m", "stile": "galassia", "x": 0.5, "y": 0.5, "larghezza": 0.94, "altezza": 0.9, "colori_regioni": {"Orlo": "#7FB2D9", "Nucleo": "#E2C46A", "Margine": "#E8742A"}},
		{"m": {"nodi": sistemi.map(func(x): return {"nome": x[0], "x": x[1], "y": x[2], "regione": x[3], "colore": x[4], "anelli": x[5], "dimensione": 1.3}), "tratte": [{"da": 0, "a": 1}, {"da": 1, "a": 2}, {"da": 1, "a": 4}, {"da": 3, "a": 4}, {"da": 4, "a": 5}, {"da": 3, "a": 6}, {"da": 6, "a": 7}, {"da": 7, "a": 8}, {"da": 5, "a": 8}]}}]
	var pianeti := {}
	var col_p := ["#C0392B", "#2E6FD8", "#E2C232", "#2E9E5B", "#E8742A", "#7D4FC4", "#9AA3A8", "#5FD3E0"]
	var rgs := RandomNumberGenerator.new()
	rgs.seed = 11
	for q in range(-3, 4):
		for r in range(maxi(-3, -q - 3), mini(3, -q + 3) + 1):
			if rgs.randf() < 0.28:
				pianeti["%d,%d" % [q, r]] = {"forma": "pianeta", "colore": col_p[rgs.randi() % col_p.size()]}
	pianeti["0,0"] = {"modello": "legno_razzo", "giocatore": 0}
	tavoli["spazio"] = [{"id": "z", "tipo": "esagoni", "stile": "spazio", "dati": "p", "raggio": 3, "x": 0.5, "y": 0.5, "larghezza": 0.9, "altezza": 0.9}, {"p": pianeti}]
	var scoperte := {"0,0": true, "1,0": true, "0,1": true, "-1,1": true, "1,-1": true, "-1,0": true, "2,-1": true}
	tavoli["nebbia"] = [{"id": "z", "tipo": "esagoni", "dati": "p", "colori": "t", "scoperte": "sc", "raggio": 3, "x": 0.5, "y": 0.5, "larghezza": 0.9, "altezza": 0.9}, {"sc": scoperte, "t": {"0,0": "#B8C97A", "1,0": "#3E7D3A", "0,1": "#4A90C2", "-1,1": "#9AA3A8", "1,-1": "#B8C97A", "-1,0": "#E2C98A", "2,-1": "#3E7D3A"}, "p": {"0,0": {"modello": "meeple_cappello", "giocatore": 0}, "2,-1": {"modello": "legno_tenda", "giocatore": 1}}}]
	var pir := Regole.genera_piramide(4, 4, 3)
	var nomi_pir := ["Mercato", "Porto", "Foro", "Terme", "Campo", "Tribunale", "Teatro", "Arena", "Basilica", "Tempio", "Senato", "Palazzo", "Curia", "Vertice"]
	for k in pir.nodi.size():
		pir.nodi[k]["nome"] = nomi_pir[k % nomi_pir.size()] if k < pir.nodi.size() - 1 else "Vertice"
	pir.nodi[1]["pezzi"] = [{"modello": "meeple_classico", "giocatore": 0}]
	pir.nodi[5]["pezzi"] = [{"modello": "meeple_classico", "giocatore": 1}, {"modello": "meeple_classico", "giocatore": 2}]
	tavoli["piramide"] = [{"id": "z", "tipo": "mappa", "dati": "m", "stile": "piramide", "vagone": 0.085, "x": 0.5, "y": 0.5, "larghezza": 0.94, "altezza": 0.9}, {"m": pir}]
	var lab := Regole.genera_labirinto(rgi, 7)
	lab.celle["3,3"]["contenuto"] = true
	var celle_lab: Dictionary = lab.celle.duplicate()
	celle_lab["0,0"] = [lab.celle["0,0"], {"modello": "meeple_re", "giocatore": 0}]
	celle_lab["6,6"] = [lab.celle["6,6"], {"modello": "meeple_donna", "giocatore": 1}]
	celle_lab["3,2"] = [lab.celle["3,2"], {"modello": "legno_forziere", "colore": "#C9A227"}]
	tavoli["labirinto"] = [[{"id": "z", "tipo": "griglia", "dati": "c", "colonne": 7, "righe": 7, "x": 0.42, "y": 0.5, "larghezza": 0.7, "altezza": 0.9, "colore": "#4E7A3A", "colore_alterno": "#4E7A3A", "cornice": "#2E4A22"},
		{"id": "m", "tipo": "pezzi", "dati": "mano", "x": 0.88, "y": 0.5, "dimensione": 0.06, "etichetta": "In mano"}], {"c": celle_lab, "mano": [{"forma": "cubo", "colore": "#E9DCB0", "testo": "↻"}]}]
	tavoli["sentiero"] = [{"id": "z", "tipo": "mappa", "dati": "m", "stile": "sentiero", "x": 0.5, "y": 0.5, "larghezza": 0.95, "altezza": 0.85}, {"m": Regole.genera_pista(rgi, 16, 3)}]
	tavoli["valli"] = [{"id": "z", "tipo": "mappa", "dati": "m", "stile": "valli", "vagone": 0.06, "x": 0.5, "y": 0.5, "larghezza": 0.94, "altezza": 0.9}, {"m": {"nodi": [
		{"nome": "Sorgente A", "x": 0.2, "y": 0.12, "tipo": "bacino"}, {"nome": "Sorgente B", "x": 0.7, "y": 0.1, "tipo": "bacino"},
		{"x": 0.22, "y": 0.3, "tipo": "diga", "pezzi": [{"forma": "cubo", "giocatore": 0}]}, {"x": 0.65, "y": 0.28, "tipo": "diga"}, {"nome": "Lago", "x": 0.45, "y": 0.5, "tipo": "bacino"},
		{"x": 0.3, "y": 0.62, "tipo": "diga", "pezzi": [{"forma": "cubo", "giocatore": 1}]}, {"x": 0.7, "y": 0.62, "tipo": "diga"}, {"nome": "Centrale", "x": 0.5, "y": 0.86, "tipo": "bacino"}],
		"tratte": [{"da": 0, "a": 2, "tipo": "fiume"}, {"da": 1, "a": 3, "tipo": "fiume"}, {"da": 2, "a": 4, "tipo": "fiume"}, {"da": 3, "a": 4, "tipo": "fiume"}, {"da": 4, "a": 5, "tipo": "fiume"}, {"da": 4, "a": 6, "tipo": "fiume"}, {"da": 5, "a": 7, "tipo": "fiume"}, {"da": 6, "a": 7, "tipo": "fiume"}]}}]
	var ruota := func(nome: String, x: float, y: float, rr: float, colore: String, posti: Array, pezzi := {}): return {"nome": nome, "x": x, "y": y, "raggio": rr, "colore": colore, "posti": posti, "pezzi": pezzi}
	tavoli["ingranaggi"] = [{"id": "z", "tipo": "ingranaggi", "dati": "g", "x": 0.5, "y": 0.5, "larghezza": 0.94, "altezza": 0.9}, {"g": {"giro": 0, "ruote": [
		ruota.call("Calendario", 0.5, 0.5, 0.42, "#C9A86A", ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12", "13"]),
		ruota.call("Mais", 0.14, 0.24, 0.2, "#E2C46A", ["1", "2", "3", "4", "5", "6", "7"], {"2": {"modello": "meeple_lavoratore", "giocatore": 0}}),
		ruota.call("Legno", 0.86, 0.24, 0.2, "#8A5A2B", ["1", "2", "3", "4", "5", "6"]),
		ruota.call("Tempio", 0.14, 0.78, 0.2, "#9AA3A8", ["1", "2", "3", "4", "5", "6", "7"], {"4": {"modello": "meeple_lavoratore", "giocatore": 1}}),
		ruota.call("Città", 0.86, 0.78, 0.2, "#7FB2D9", ["1", "2", "3", "4", "5", "6"])]}}]
	var valori_q := {}
	for k in 34:
		valori_q[str(k)] = {"nome": str(k / 2 + 1) if k % 2 == 0 else str(k / 3), "sfondo": "#E9DCC0" if k % 5 != 4 else "#C0392B"}
	tavoli["spirale"] = [{"id": "z", "tipo": "tracciato", "forma": "spirale", "dati": "pos", "info": "info", "caselle": 34, "giri": 2.3, "x": 0.5, "y": 0.5, "larghezza": 0.9, "altezza": 0.95, "pezzo": {"forma": "disco"}}, {"pos": [11], "info": valori_q}]
	var tappe := {}
	var tipi_t := [["Locanda", "#C0392B"], ["Bottega", "#E2C46A"], ["Terme", "#4A90C2"], ["Tempio", "#7D4FC4"], ["Panorama", "#2E9E5B"], ["Incontro", "#E8742A"]]
	for k in 26:
		var tt: Array = tipi_t[0] if k % 7 == 0 else tipi_t[1 + (k * 5) % 5]
		tappe[str(k)] = {"nome": tt[0], "sfondo": tt[1]}
	tavoli["viaggio"] = [{"id": "z", "tipo": "tracciato", "forma": "curva", "onde": 0.6, "dati": "pos", "info": "info", "caselle": 26, "x": 0.5, "y": 0.5, "larghezza": 0.95, "altezza": 0.55, "pezzo": {"modello": "meeple_cappello"}}, {"pos": [3, 5, 8], "info": tappe}]
	tavoli["fiumi"] = [{"id": "z", "tipo": "mappa", "dati": "m", "stile": "antica", "x": 0.5, "y": 0.5, "larghezza": 0.92, "altezza": 0.88}, {"m": {"nodi": [
		{"nome": "Orléans", "x": 0.5, "y": 0.35, "colore": "#8A2E2E", "pezzi": [{"modello": "legno_casa", "giocatore": 0}]}, {"nome": "Blois", "x": 0.3, "y": 0.45, "colore": "#2E6F5A"}, {"nome": "Tours", "x": 0.12, "y": 0.55, "colore": "#2E6F5A", "pezzi": [{"modello": "meeple_classico", "giocatore": 1}]},
		{"nome": "Chartres", "x": 0.35, "y": 0.12, "colore": "#8A5A2B"}, {"nome": "Montargis", "x": 0.8, "y": 0.4, "colore": "#8A5A2B"}, {"nome": "Vierzon", "x": 0.55, "y": 0.8, "colore": "#5A4A8A"}],
		"tratte": [{"da": 0, "a": 1, "tipo": "fiume"}, {"da": 1, "a": 2, "tipo": "fiume"}, {"da": 0, "a": 3, "tipo": "terra"}, {"da": 0, "a": 4, "tipo": "terra"}, {"da": 0, "a": 5, "tipo": "terra"}, {"da": 3, "a": 1, "tipo": "terra"}, {"da": 5, "a": 2, "tipo": "terra"}]}}]
	var lotti := {}
	var col_l := ["#C98A6A", "#E2C46A", "#8FB070", "#B5A58A", "#9AA3A8"]
	for y in 6:
		for x in 10:
			if x % 3 != 2 and y % 3 != 2:
				lotti["%d,%d" % [x, y]] = col_l[(x * 3 + y * 5) % col_l.size()]
	tavoli["lotti"] = [{"id": "z", "tipo": "griglia", "stile": "citta", "dati": "c", "colori": "l", "colonne": 10, "righe": 6, "x": 0.5, "y": 0.5, "larghezza": 0.94, "altezza": 0.9}, {"l": lotti, "c": {"0,0": {"modello": "legno_casa", "giocatore": 0}, "4,1": {"modello": "legno_torre", "giocatore": 1}, "7,3": {"modello": "legno_cattedrale", "colore": "#E9E4DA"}, "1,4": {"forma": "cubo", "colore": "#6A5A4A", "testo": "R"}}}]
	var st := {}
	for l in Regole.lati_cella(0, 0) + Regole.lati_cella(1, 0) + Regole.lati_cella(3, 1):
		st[l] = {"colore": "#8A5A2B"}
	st.erase("v:1,0")
	tavoli["recinti"] = [{"id": "z", "tipo": "griglia", "dati": "a", "lati": "st", "colonne": 5, "righe": 3, "x": 0.5, "y": 0.5, "larghezza": 0.9, "altezza": 0.85, "colore": "#9CC47A", "colore_alterno": "#94BC72"}, {"st": st, "a": {"0,0": {"modello": "animale_pecora", "colore": "#F4EFE6"}, "1,0": {"modello": "animale_pecora", "colore": "#F4EFE6"}, "3,1": {"modello": "animale_maiale", "colore": "#E9A0B5"}}}]
	var le0 := Regole.lati_esagono(0, 0)
	var le1 := Regole.lati_esagono(1, -1)
	tavoli["confini_esagoni"] = [{"id": "z", "tipo": "esagoni", "dati": "p", "colori": "t", "lati": "c", "raggio": 2, "x": 0.5, "y": 0.5, "larghezza": 0.85, "altezza": 0.9}, {"t": {"0,0": "#B8C97A", "1,-1": "#3E7D3A", "-1,1": "#9AA3A8", "1,0": "#E2C98A"}, "c": {le0[0]: {"tipo": "fiume"}, le0[1]: {"tipo": "fiume"}, le0[5]: {"tipo": "fiume"}, le0[3]: {"tipo": "muro"}, le0[4]: {"tipo": "porta"}, le1[2]: {"tipo": "porta", "aperta": true}, le1[4]: {"tipo": "tunnel"}}, "p": {"0,0": {"modello": "meeple_cappello", "giocatore": 0}}}]
	# --- pacchetti 6-9 della ricerca ---
	var hint := func(col: String, num: String): return {"coperta": true, "indizi": [{"testo": col, "colore": {"rosso": "#C0392B", "blu": "#2E6FD8", "verde": "#2E9E5B"}.get(col, "#F4EFE6")} if col != "" else "nessun indizio"] + ([num] if num != "" else [])}
	tavoli["mano_indizi"] = [[{"id": "a", "tipo": "mano", "dati": "mani", "di": "altri", "x": 0.5, "y": 0.22}, {"id": "m", "tipo": "mano", "dati": "mani", "di": "io", "x": 0.5, "y": 0.72}],
		{"mani": [[hint.call("rosso", ""), hint.call("", "è un 3"), hint.call("blu", "non è 5"), hint.call("", "")], [{"stile": "numerata", "valore": 2, "colore": "#2E9E5B"}, {"stile": "numerata", "valore": 5, "colore": "#C0392B"}, {"stile": "numerata", "valore": 1, "colore": "#F2C232"}, {"stile": "numerata", "valore": 3, "colore": "#2E6FD8"}]]}]
	var Lf := [[0, 0], [0, 1], [0, 2], [1, 2]]
	tavoli["poliomini"] = [[{"id": "toppe", "tipo": "pezzi", "dati": "toppe", "x": 0.2, "y": 0.5, "dimensione": 0.09, "per_riga": 2, "etichetta": "Toppe"},
		{"id": "coperta", "tipo": "griglia", "dati": "coperta", "valori": "valori", "colonne": 7, "righe": 7, "x": 0.66, "y": 0.5, "larghezza": 0.55, "altezza": 0.85, "colore": "#E9DCC0", "colore_alterno": "#E2D3B4"}],
		{"toppe": [{"forma": "poliomino", "celle": Lf, "colore": "#C0392B"}, {"forma": "poliomino", "celle": [[0, 0], [1, 0], [2, 0], [1, 1]], "colore": "#2E6FD8"}, {"forma": "poliomino", "celle": Regole.ruota_forma(Lf, 1), "colore": "#2E9E5B"}, {"forma": "poliomino", "celle": [[0, 0], [1, 0], [0, 1], [1, 1]], "colore": "#E2B84A"}],
		"coperta": {"0,0": {"tipo": "tessera", "colore": "#7D4FC4"}, "1,0": {"tipo": "tessera", "colore": "#7D4FC4"}, "0,1": {"tipo": "tessera", "colore": "#7D4FC4"}, "4,4": {"tipo": "tessera", "colore": "#E2B84A"}, "5,4": {"tipo": "tessera", "colore": "#E2B84A"}, "4,5": {"tipo": "tessera", "colore": "#E2B84A"}, "5,5": {"tipo": "tessera", "colore": "#E2B84A"}},
		"valori": {"2,2": "-1", "3,3": "-1", "4,1": "-2", "6,6": "-1", "1,4": "+2", "6,0": "-1"}}]
	tavoli["mappa_crescente"] = [[{"id": "terra", "tipo": "griglia", "crescente": true, "dati": "tessere", "x": 0.3, "y": 0.5, "larghezza": 0.5, "altezza": 0.8, "lato_max": 0.18},
		{"id": "mondo", "tipo": "esagoni", "crescente": true, "dati": "nulla", "colori": "esplorato", "x": 0.77, "y": 0.5, "larghezza": 0.4, "altezza": 0.8, "lato_max": 0.12}],
		{"tessere": {"0,0": {"tipo": "tessera", "colore": "#8FB070", "testo": "⌂"}, "1,0": {"tipo": "tessera", "colore": "#B8C97A"}, "1,1": {"tipo": "tessera", "colore": "#6E9A5A", "testo": "+"}, "-1,0": {"tipo": "tessera", "colore": "#C9B07A"}, "1,2": {"tipo": "tessera", "colore": "#B8C97A"}},
		"esplorato": {"0,0": "#B8C97A", "1,0": "#3E7D3A", "0,1": "#9AA3A8", "-1,1": "#E2C98A", "1,-1": "#3E7D3A", "-1,0": "#B8C97A", "0,-1": "#4A90C2"}}]
	tavoli["mercati"] = [[{"id": "carbone", "tipo": "mercato", "dati": "carbone", "x": 0.5, "y": 0.18, "larghezza": 0.9, "altezza": 0.16, "etichetta": "Carbone: si compra dal più economico"},
		{"id": "centrali", "tipo": "fila", "dati": "centrali", "attuali": 4, "monete": "monete", "scala": 0.7, "x": 0.5, "y": 0.66}],
		{"carbone": {"risorsa": "carbone", "prezzi": [1, 2, 3, 4, 5, 6, 7, 8], "per_casella": 3, "disponibili": 14}, "centrali": [3, 4, 5, 6, 7, 8, 9, 10].map(func(n): return {"stile": "numerata", "valore": n, "titolo": "centrale", "colore": "#2E6F5A" if n < 7 else "#6A7F92"}), "monete": [0, 2, 1, 0]}]
	tavoli["espositori"] = [{"id": "fab", "tipo": "espositori", "dati": "fab", "x": 0.5, "y": 0.5, "larghezza": 0.6, "altezza": 0.95}, {"fab": {"dischi": [[{"forma": "cubo", "colore": "#2E6FD8"}, {"forma": "cubo", "colore": "#2E6FD8"}, {"forma": "cubo", "colore": "#C0392B"}, {"forma": "cubo", "colore": "#F2C232"}], [{"forma": "cubo", "colore": "#3A3A3A"}, {"forma": "cubo", "colore": "#C0392B"}, {"forma": "cubo", "colore": "#C0392B"}, {"forma": "cubo", "colore": "#5FD3E0"}], [{"forma": "cubo", "colore": "#F2C232"}, {"forma": "cubo", "colore": "#F2C232"}, {"forma": "cubo", "colore": "#2E6FD8"}, {"forma": "cubo", "colore": "#5FD3E0"}], [], [{"forma": "cubo", "colore": "#3A3A3A"}, {"forma": "cubo", "colore": "#2E6FD8"}, {"forma": "cubo", "colore": "#3A3A3A"}, {"forma": "cubo", "colore": "#C0392B"}]],
		"centro": [{"forma": "disco", "colore": "#F4EFE6", "testo": "1"}, {"forma": "cubo", "colore": "#5FD3E0"}, {"forma": "cubo", "colore": "#C0392B"}]}}]
	# le pelli delle plance: una plancia d'esempio per stile
	var torri := {"modello": "legno_torre", "giocatore": 0}
	var plance := {
		"fazione": {"stile": "fazione", "colore": "#E8742A", "titolo": "La Marchesa", "risorse": {"legno": 3}, "punti": 9, "tracciati": [{"nome": "Segherie", "colore": "#F4EAD2", "caselle": [{"valore": "0"}, {"valore": "1"}] + trad.call(4, ["2", "3", "3", "4"], torri)}, {"nome": "Officine", "colore": "#F4EAD2", "caselle": trad.call(6, ["0", "2", "2", "3", "4", "5"], {"modello": "legno_ingranaggio", "giocatore": 0})}, {"nome": "Reclutatori", "colore": "#F4EAD2", "caselle": trad.call(6, ["0", "1", "2", "3", "3", "4"], {"modello": "legno_tenda", "giocatore": 0})}]},
		"pergamena": {"stile": "pergamena", "risorse": {"monete": 15, "pietra": 2}, "punti": 20, "tracciati": [{"nome": "Abitazioni", "colore": "#E9DCC0", "caselle": [{"valore": "+1"}] + trad.call(7, ["+1", "+1", "+1", "+1", "+1", "+1", "+1"], casa)}, {"nome": "Botteghe", "colore": "#E9DCC0", "caselle": trad.call(4, ["+2", "+2", "+3", "+3"], {"modello": "legno_ponte", "giocatore": 0})}, {"nome": "Templi", "colore": "#E9DCC0", "caselle": trad.call(3, ["P", "P", "P"], {"modello": "legno_colonna", "giocatore": 0})}]},
		"vigna": {"stile": "vigna", "titolo": "Tenuta di Anna", "risorse": {"monete": 6}, "punti": 4, "pezzi": [{"modello": "meeple_lavoratore", "giocatore": 0}, {"modello": "meeple_lavoratore", "giocatore": 0}], "griglia": {"nome": "Cantina", "colonne": 9, "righe": 3, "colori": {"0,0": "#6A2E3A", "1,0": "#6A2E3A", "0,1": "#E9D9A0", "0,2": "#E9A0B5"}, "celle": {"3,0": {"forma": "disco", "colore": "#8E1B2E", "testo": "4"}, "6,1": {"forma": "disco", "colore": "#F2E6B0", "testo": "7"}}}, "carte": [{"titolo": "Vigna 1", "colore": "#5E8A3A", "testo": "2 viti", "stile": "minimale"}, {"titolo": "Vigna 2", "colore": "#5E8A3A", "stile": "minimale"}, {"titolo": "Torchio", "colore": "#8A5A2B", "stile": "minimale"}]},
		"colonia": {"stile": "colonia", "titolo": "Colonia Sigma", "risorse": {"monete": 8, "pietra": 4}, "punti": 11, "testo": "popolazione 6", "tracciati": [{"nome": "Moduli", "colore": "#3A4450", "caselle": trad.call(5, ["⚡", "⚡", "★", "★", "★"], {"modello": "cubo", "colore": "#5FD3E0"})}, {"nome": "Coloni", "colore": "#3A4450", "caselle": trad.call(6, ["1", "2", "3", "4", "5", "6"], {"modello": "meeple_classico", "colore": "#E6F4F6"})}]},
		"zoo": {"stile": "zoo", "titolo": "Zoo di Anna", "risorse": {"monete": 25}, "punti": 14, "azioni": [{"titolo": "Carte", "colore": "#2E6FD8", "stile": "minimale"}, {"titolo": "Costruisci", "colore": "#8A5A2B", "stile": "minimale"}, {"titolo": "Animali", "colore": "#C0392B", "stile": "minimale"}, {"titolo": "Soci", "colore": "#7D4FC4", "stile": "minimale"}, {"titolo": "Sponsor", "colore": "#E2A02A", "stile": "minimale"}], "griglia": {"nome": "Recinti", "colonne": 5, "righe": 4, "colori": {"1,1": "#7FB2D9", "2,1": "#7FB2D9", "3,3": "#9AA3A8", "0,0": "#8FC47A", "1,0": "#8FC47A"}, "celle": {"0,0": {"modello": "animale_elefante", "colore": "#B5B0A8"}, "4,2": {"modello": "animale_orso", "colore": "#8A5A2B"}}}},
	}
	plance["scura"] = plance.fazione.duplicate(true)   # la pelle senza stile: pannello scuro con la testata del giocatore
	plance.scura.erase("stile")
	plance.scura.erase("colore")
	plance.scura["titolo"] = "Anna"
	# U3 di M11: le plance dei template
	var cc := func(tit, col): return {"titolo": tit, "colore": col}
	plance["citta"] = {"stile": "citta", "titolo": "La città di Anna", "risorse": {"legno": 3, "pietra": 1}, "punti": 18, "citta": {"carte": [cc.call("Fattoria", "#3E7D3A"), cc.call("Mulino", "#3E7D3A"), cc.call("Locanda", "#C0392B"), cc.call("Torre", "#7A7A7A"), cc.call("Re", "#7D4FC4"), cc.call("Bardo", "#2E6FD8"), cc.call("Cava", "#8A5A2B"), cc.call("Mercante", "#D9B44A"), cc.call("Giudice", "#2E6FD8")]}}
	plance["habitat"] = {"stile": "habitat", "titolo": "La riserva di Anna", "risorse": {"monete": 4}, "punti": 12, "habitat": [
		{"nome": "Foresta", "colore": "#3E6B3A", "azione": "Prendi cibo dal mangiatoio", "carte": [cc.call("Picchio", "#3E6B3A"), cc.call("Gufo", "#3E6B3A")]},
		{"nome": "Prateria", "colore": "#B8A04A", "azione": "Deponi uova", "carte": [cc.call("Allodola", "#B8A04A")]},
		{"nome": "Zona umida", "colore": "#3E7FA8", "azione": "Pesca carte uccello", "carte": []}]}
	plance["azul"] = {"stile": "azul", "titolo": "Anna", "punti": 23, "azul": {"righe": [["#2E6FD8"], ["#C0392B", "#C0392B"], [], ["#E8B93A"], []], "muro": {"0,0": true, "1,0": true, "2,1": true, "3,2": true, "1,3": true}, "pavimento": ["#1B1B1F"]}}
	plance["cruscotto"] = {"stile": "cruscotto", "titolo": "Auto rossa", "punti": 0, "cruscotto": {"marcia": 3, "marce": 4, "motore": 5, "velocita": 9}}
	plance["azioni_doppie"] = {"stile": "azioni_doppie", "colore": "#C0392B", "titolo": "Fazione rossa", "risorse": {"monete": 6, "legno": 2}, "sezioni": [
		{"titolo": "Muovi", "sopra": {"testo": "Muovi 2 unità", "premio": {}}, "sotto": {"testo": "Migliora", "costo": {"pietra": 3}, "premio": {"monete": 1}}},
		{"titolo": "Commercia", "sopra": {"testo": "Prendi 2 risorse", "premio": {"legno": 2}}, "sotto": {"testo": "Schiera", "costo": {"legno": 3}, "premio": {}}},
		{"titolo": "Produci", "sopra": {"testo": "Produci in 2 territori", "premio": {}}, "sotto": {"testo": "Costruisci", "costo": {"pietra": 2}, "premio": {"monete": 2}}},
		{"titolo": "Rafforza", "sopra": {"testo": "+1 potere", "premio": {"monete": 1}}, "sotto": {"testo": "Arruola", "costo": {"monete": 4}, "premio": {}}}]}
	plance["spirito"] = {"stile": "spirito", "titolo": "Fiamma che divora", "tracciati": [
		{"nome": "Energia", "colore": "#E8C872", "caselle": trad.call(6, ["1", "2", "2", "3", "4", "5"], {"forma": "disco", "colore": "#E8742A"})},
		{"nome": "Carte", "colore": "#A8D0E6", "caselle": trad.call(5, ["1", "2", "2", "3", "4"], {"forma": "disco", "colore": "#E8742A"})}],
		"poteri": [{"nome": "Fuoco crescente", "soglie": [{"elementi": "2 fuoco", "effetto": "+1 danno"}, {"elementi": "3 fuoco, 1 aria", "effetto": "spingi un esploratore"}]},
			{"nome": "Cenere che soffoca", "soglie": [{"elementi": "1 fuoco, 2 terra", "effetto": "1 paura"}, {"elementi": "4 fuoco", "effetto": "distruggi un villaggio"}]}]}
	plance["meraviglia"] = {"stile": "meraviglia", "titolo": "Il Colosso", "immagine": "res://componenti/illustrazioni/duello.png", "risorse": {"pietra": 1}, "punti": 7, "stadi": [
		{"costo": {"pietra": 2}, "premio": "3 punti", "costruito": true}, {"costo": {"legno": 3}, "premio": "2 scudi"}, {"costo": {"pietra": 4}, "premio": "7 punti"}]}
	DirAccess.make_dir_recursive_absolute("res://componenti/plance")
	Stile.risorse = {"legno": {"colore": "#A0652E", "forma": "tronco"}, "pietra": {"colore": "#A7AFB5", "forma": "gemma"}, "monete": {"colore": "#D9B44A", "forma": "moneta"}, "carbone": {"colore": "#3A3A3A", "forma": "cubo"}}
	var risorse_base := Stile.risorse.duplicate(true)
	var anteprime = JSON.parse_string(FileAccess.get_file_as_string("res://temi/anteprime.json")) if FileAccess.file_exists("res://temi/anteprime.json") else {}
	for nome in plance:
		if not solo.is_empty():
			break
		var t = Tavolo.new()
		t.aspetto = {"tavolo": {"colore": "#2F4A3A"}, "zone": [{"id": "z", "tipo": "plancia", "dati": "pl", "di": "io", "x": 0.5, "y": 0.5, "larghezza": 0.94, "altezza": 0.88}]}
		con_tema(anteprime.get("plance", {}).get(nome), t.aspetto.zone, {}, risorse_base)
		t.size = Vector2(800, 500)
		t.nomi = ["Anna"]
		root.add_child(t)
		t.aggiorna({"giocatori": [g[0]], "turno": 0, "pl": [plance[nome]]}, [], 0, false)
		await _salva(t, Rect2(0, 0, 800, 500), "plance/%s.png" % nome)
	if "plance" in OS.get_cmdline_user_args():
		quit()
		return
	tavoli["dadi"] = [[{"id": "a", "tipo": "dadi", "dati": "a", "dimensione": 0.1, "x": 0.5, "y": 0.27, "etichetta": "d2 · d3 · d4 · d6 · d8 · d10 · d100 · d12 · d20 · d30"},
		{"id": "b", "tipo": "dadi", "dati": "b", "dimensione": 0.1, "x": 0.5, "y": 0.7, "etichetta": "colori, simboli (Fudge, battaglia), dado tenuto"}],
		{"a": [{"facce": 2, "valore": 1, "colore": "#9AA3A8"}, {"facce": 3, "valore": 2, "colore": "#E2C98A"}, {"facce": 4, "valore": 3, "colore": "#C9762B"}, {"facce": 6, "valore": 5, "colore": "#F4EFE6"}, {"facce": 8, "valore": 7, "colore": "#2E6F9E"}, {"facce": 10, "valore": 9, "colore": "#2E9E5B"}, {"facce": 100, "valore": "70", "colore": "#1F7A6A"}, {"facce": 12, "valore": 11, "colore": "#8A3A8A"}, {"facce": 20, "valore": 20, "colore": "#B8302E"}, {"facce": 30, "valore": 27, "colore": "#3A3A3A"}],
		 "b": [{"facce": 6, "valore": 2, "colore": "#1E1E1E"}, {"facce": 6, "valore": 6, "colore": "#D9B44A", "tenuto": true}, {"facce": 6, "valore": 5, "colore": "#F4EFE6", "simboli": ["−", "−", "", "", "+", "+"]}, {"facce": 6, "valore": 1, "colore": "#B8302E", "simboli": ["⚔", "⚔", "⛨", "★", "", "✚"]}, {"facce": 6, "valore": 4, "colore": "#4A90C2", "simboli": ["", "1", "2", "⚔", "★", "★"]}]}]
	# U1 (M11): cornice dei punti attorno a un tabellone, parametri globali, tracciati speciali
	var bosco: Array = tavoli["bosco"]
	tavoli["cornice_bosco"] = [[(bosco[0] as Dictionary).merged({"larghezza": 0.78, "altezza": 0.7}, true),
		{"id": "pt", "tipo": "tracciato", "dati": "punti", "caselle": 31, "attorno": "z", "colore": "#E9DCC0", "pezzo": {"forma": "disco"}}], bosco[1].merged({"punti": [12, 7, 30]})]
	var pianeta: Array = tavoli["pianeta"]
	tavoli["pianeta_parametri"] = [[(pianeta[0][0] as Dictionary).merged({"x": 0.4, "larghezza": 0.6, "altezza": 0.72}, true),
		{"id": "pt", "tipo": "tracciato", "dati": "punti", "caselle": 40, "attorno": "z", "colore": "#E8C89A", "pezzo": {"forma": "cubo"}},
		{"id": "par", "tipo": "parametri", "dati": "glob", "x": 0.86, "y": 0.47, "larghezza": 0.22, "altezza": 0.66, "parametri": [
			{"nome": "Temperatura", "da": -30, "a": 8, "passo": 2, "colore": "#C0392B", "unita": "°C"}, {"nome": "Ossigeno", "da": 0, "a": 14, "colore": "#3FA35B", "unita": "%"}, {"nome": "Oceani", "da": 0, "a": 9, "colore": "#2E6FD8"}]}],
		pianeta[1].merged({"punti": [24, 31, 19], "glob": {"Temperatura": -12, "Ossigeno": 6, "Oceani": 4}})]
	tavoli["tracciati_speciali"] = [[{"id": "a", "tipo": "tracciato", "dati": "rend", "caselle": 16, "x": 0.5, "y": 0.16, "larghezza": 0.9, "altezza": 0.1, "colore": "#E9DCC0", "pezzo": {"forma": "disco"}, "etichetta": "Due segnalini per giocatore · fasce con premio",
			"fasce": [{"da": 0, "a": 4, "colore": "#E9DCC0"}, {"da": 5, "a": 9, "colore": "#D9C08A", "premio": "+2 monete"}, {"da": 10, "a": 15, "colore": "#C9A86A", "premio": "+5 monete"}]},
		{"id": "b", "tipo": "tracciato", "dati": "app", "caselle": 12, "verso": "contrario", "x": 0.5, "y": 0.44, "larghezza": 0.9, "altezza": 0.1, "colore": "#CFE0D2", "pezzo": {"forma": "cubo"}, "giri": true, "etichetta": "Verso contrario · oltre l'ultima casella si ricomincia (+12)"},
		{"id": "c", "tipo": "tracciato", "forma": "ordine", "dati": "ord", "caselle": 3, "x": 0.5, "y": 0.77, "larghezza": 0.5, "altezza": 0.3, "colore": "#F2E6C8", "pezzo": {"forma": "meeple"}, "premi": ["1 moneta", "1 carta", "1 vino e un lavoratore in più"], "etichetta": "Ordine di turno a righe con il premio"}],
		{"rend": [[3, 8], [6, 12], [1, 5]], "app": [4, 15, 9], "ord": [1, 0, 2]}]
	# U6 (M11): mercati con costo per posizione, divisore e coppie; mercato a righe con eventi
	# le carte d'esempio dei mercati hanno le illustrazioni d'esempio, così il mercato sembra vero
	var ill_es := ["progetto", "scheda", "dominion", "fazioni", "duello", "potenziato", "magic", "hearthstone", "avventura", "due_meta", "centrale", "schizzo"]
	var n_es := [0]
	var cm := func(tit, col):
		var st_es: String = ill_es[n_es[0] % ill_es.size()]
		n_es[0] += 1
		var im := "res://componenti/illustrazioni/%s.png" % st_es
		return {"titolo": tit, "colore": col, "immagine": im} if FileAccess.file_exists(im) else {"titolo": tit, "colore": col}
	tavoli["mercati_speciali"] = [[
		{"id": "a", "tipo": "fila", "dati": "conc", "costi": [0, 1, 1, 2, 2, 3], "x": 0.27, "y": 0.2, "scala": 0.7, "etichetta": "Costo in più per posizione"},
		{"id": "b", "tipo": "fila", "dati": "arn", "divisore": "div", "x": 0.73, "y": 0.2, "scala": 0.7, "etichetta": "Due mercati con il divisore"},
		{"id": "c", "tipo": "fila", "dati": "casc", "coppie": "gett", "x": 0.27, "y": 0.66, "scala": 0.7, "etichetta": "Coppie: la carta e il gettone sotto"},
		{"id": "d", "tipo": "mercato_righe", "dati": "lav", "per_riga": 3, "righe": 4, "eventi": {"0": "Treno +1", "1": "Mercato si riempie", "3": "Fine partita"}, "x": 0.76, "y": 0.64, "larghezza": 0.4, "altezza": 0.5, "etichetta": "Mercato del lavoro a righe"}],
		{"conc": [cm.call("Architetto", "#8A5A2B"), cm.call("Prefetto", "#C0392B"), cm.call("Mercante", "#D9B44A"), cm.call("Colono", "#3E7D3A"), cm.call("Console", "#7D4FC4"), cm.call("Senatore", "#2E6FD8")],
		"arn": [cm.call("Machete", "#8A5A2B"), cm.call("Bussola", "#8A5A2B"), cm.call("Lampada", "#8A5A2B"), cm.call("Idolo", "#7D4FC4"), cm.call("Amuleto", "#7D4FC4")], "div": 3,
		"casc": [cm.call("Fiume", "#2E6FD8"), cm.call("Bosco", "#3E7D3A"), cm.call("Prateria", "#B8A04A"), cm.call("Monti", "#7A7A7A")],
		"gett": [{"forma": "disco", "colore": "#C0392B", "testo": "Vo"}, {"forma": "disco", "colore": "#8A5A2B", "testo": "Or"}, {"forma": "disco", "colore": "#E8B93A", "testo": "Fa"}, {"forma": "disco", "colore": "#3E7FB8", "testo": "Sa"}],
		"lav": [{"forma": "meeple", "colore": "#2E6FD8"}, {"forma": "meeple", "colore": "#C0392B"}, {"forma": "meeple", "colore": "#3E7D3A"}, {"forma": "meeple", "colore": "#E8B93A"}, {"forma": "meeple", "colore": "#2E6FD8"}]}]
	# U8 (M11): tessere con lati che combaciano, dadi tenuti, ghiera della vita
	var tess := func(lati, seg = null): return {"tipo": "tessera", "lati": lati, "seguace": seg} if seg != null else {"tipo": "tessera", "lati": lati}
	tavoli["tessere_dadi"] = [[
		{"id": "t", "tipo": "griglia", "crescente": true, "dati": "tes", "x": 0.3, "y": 0.5, "larghezza": 0.5, "altezza": 0.8, "lato_max": 0.17, "etichetta": "Tessere con città, strade e prati"},
		{"id": "d", "tipo": "dadi", "dati": "dadi", "dimensione": 0.09, "x": 0.76, "y": 0.2, "etichetta": "Dadi tenuti tra un lancio e l'altro"},
		{"id": "v", "tipo": "tracciato", "forma": "ghiera", "dati": "vita", "caselle": 10, "x": 0.76, "y": 0.66, "larghezza": 0.3, "altezza": 0.5, "colore": "#E9DCC0", "titolo": "VITA", "pezzo": {"forma": "disco"}}],
		{"tes": {"0,0": tess.call("CSPS", {"dove": "N", "giocatore": 0}), "1,0": tess.call("PSPS"), "-1,0": tess.call("PSCS"), "0,1": tess.call("PPCP"), "1,1": tess.call("SSPP", {"dove": "centro", "giocatore": 1})},
		"dadi": [{"facce": 6, "valore": 3, "colore": "#2A2F36", "tenuto": true}, {"facce": 6, "valore": 3, "colore": "#2A2F36", "tenuto": true}, {"facce": 6, "valore": 1, "colore": "#2A2F36"}, {"facce": 6, "valore": 6, "colore": "#2A2F36"}, {"facce": 6, "valore": 5, "colore": "#2A2F36"}, {"facce": 6, "valore": 2, "colore": "#2A2F36", "tenuto": true}],
		"vita": [7, 3, 9]}]
	# U7 (M11): gruppi con maggioranza, numeri di Catan, tratte con pezzi / oltre il bordo / porti; sentiero e battaglia
	tavoli["gruppi_rotte"] = [[
		{"id": "g", "tipo": "griglia", "dati": "cg", "gruppi": "prov", "colonne": 5, "righe": 4, "x": 0.19, "y": 0.56, "larghezza": 0.3, "altezza": 0.56, "etichetta": "Gruppi con la maggioranza"},
		{"id": "e", "tipo": "esagoni", "dati": "num", "colori": "ter", "raggio": 1, "x": 0.52, "y": 0.5, "larghezza": 0.26, "altezza": 0.56, "etichetta": "Numeri di produzione"},
		{"id": "m", "tipo": "mappa", "dati": "rot", "x": 0.83, "y": 0.47, "larghezza": 0.28, "altezza": 0.7, "etichetta": "Tratte e porti"}],
		{"cg": {"0,0": {"forma": "cubo", "giocatore": 0}, "1,0": {"forma": "cubo", "giocatore": 0}, "0,1": {"forma": "cubo", "giocatore": 1}, "3,2": {"forma": "cubo", "giocatore": 2}, "4,3": {"forma": "cubo", "giocatore": 1}, "3,3": {"forma": "cubo", "giocatore": 1}},
		"prov": [{"nome": "Lazio", "premio": "+3", "colore": "#E2B84A", "celle": ["0,0", "1,0", "0,1", "1,1"]}, {"nome": "Etruria", "premio": "+2", "colore": "#6FB0D8", "celle": ["3,0", "4,0", "4,1"]}, {"nome": "Sannio", "premio": "+4", "colore": "#C77DD6", "celle": ["3,2", "4,2", "3,3", "4,3", "2,3"]}],
		"num": {"0,0": {"numero_dado": 6}, "1,0": {"numero_dado": 3}, "-1,1": {"numero_dado": 8}, "0,-1": {"numero_dado": 11}, "1,-1": {"numero_dado": 4}, "-1,0": {"numero_dado": 10}, "0,1": {"numero_dado": 5}},
		"ter": {"0,0": "#6E9A5A", "1,0": "#C9A86A", "-1,1": "#E2C46A", "0,-1": "#9AA3A8", "1,-1": "#3F7A2A", "-1,0": "#B5651D", "0,1": "#6E9A5A"},
		"rot": {"nodi": [{"nome": "Porto", "x": 0.25, "y": 0.2, "porto": "3:1"}, {"nome": "Borgo", "x": 0.7, "y": 0.45}, {"nome": "Cava", "x": 0.3, "y": 0.8}, {"nome": "Est", "x": 0.9, "y": 0.85}],
			"tratte": [{"da": 0, "a": 1, "posti": 3, "pezzi": [{"forma": "meeple", "giocatore": 0}, {"forma": "meeple", "giocatore": 1}]}, {"da": 1, "a": 2}, {"da": 2, "a": 3, "attraverso_bordo": true}]}}]
	tavoli["sentiero_battaglia"] = [[
		{"id": "s", "tipo": "tracciato", "dati": "sent", "tappe": "tappe", "x": 0.5, "y": 0.18, "larghezza": 0.9, "altezza": 0.13, "colore": "#E9DCC0", "pezzo": {"forma": "meeple"}, "etichetta": "Sentiero che cresce: 6 tappe in questa stagione"},
		{"id": "b", "tipo": "battaglia", "dati": "bat", "premi": ["4 punti", "2 monete", "1 carta"], "forza_max": 20, "x": 0.5, "y": 0.45, "larghezza": 0.6, "altezza": 0.5, "etichetta": "Zona di battaglia"}],
		{"sent": [0, 3, 5], "tappe": [{"nome": "Inizio"}, {"nome": "Bosco", "gettone": {"forma": "disco", "colore": "#3E7D3A", "testo": "+1"}}, {"nome": "Fiume"}, {"nome": "Monte", "gettone": {"forma": "disco", "colore": "#7A7A7A", "testo": "+2"}}, {"nome": "Lago"}, {"nome": "Fine"}],
		"bat": {"truppe": [4, 2, 6], "forza": [9, 4, 13]}}]
	# U4 e U5 (M11): carte giocate in colonne per colore e tavolo dei giochi di prese
	var nc := func(v, col, sim): return {"stile": "numerata", "valore": v, "colore": col, "simbolo": sim}
	tavoli["colonne"] = [{"id": "c", "tipo": "colonne", "dati": "c", "x": 0.5, "y": 0.6, "scala": 1.4, "etichetta": "Carte giocate, per colore"}, {"c": [
		{"titolo": "Cava", "colore": "#8A5A2B"}, {"titolo": "Segheria", "colore": "#8A5A2B"}, {"titolo": "Mercato", "colore": "#D9B44A"}, {"titolo": "Caserma", "colore": "#C0392B"}, {"titolo": "Torre", "colore": "#C0392B"}, {"titolo": "Mura", "colore": "#C0392B"}, {"titolo": "Scuola", "colore": "#2E9E5B"}, {"titolo": "Teatro", "colore": "#2E6FD8"}, {"titolo": "Statua", "colore": "#2E6FD8"}]}]
	tavoli["prese"] = [{"id": "p", "tipo": "presa", "dati": "presa", "missioni": "mis", "comunicazione": "com", "x": 0.5, "y": 0.5, "larghezza": 0.9, "altezza": 0.88, "scala": 1.1}, {
		"presa": [nc.call(7, "#E0457B", "cerchio"), nc.call(9, "#E0457B", "cerchio"), nc.call(2, "#1B1B1F", "razzo")],
		"mis": [[nc.call(3, "#3FA35B", "foglia")], [nc.call(5, "#2F6FD6", "rombo"), nc.call(1, "#E8B93A", "stella")], []],
		"com": [null, {"carta": nc.call(8, "#2F6FD6", "rombo"), "segno": "alta"}, {"carta": nc.call(4, "#3FA35B", "foglia"), "segno": "unica"}]}]
	# richiesta 16: il tavolo delle carte (mazzo, pila con colore attivo e verso, file davanti, nemico, fiche) e il cerchio
	var cn := func(t: String, val: int, colore: String) -> Dictionary: return {"titolo": t, "valore": val, "colore": colore}
	tavoli["carte"] = [[
		{"id": "m", "tipo": "mazzo", "dati": "mazzo", "etichetta": "Mazzo", "x": 0.12, "y": 0.28},
		{"id": "s", "tipo": "carta", "dati": "scarto", "colore": "colore", "verso": "verso", "etichetta": "Scarti", "x": 0.3, "y": 0.28},
		{"id": "n", "tipo": "nemico", "dati": "nemico", "castello": "castello", "x": 0.5, "y": 0.3, "scala": 1.1},
		{"id": "d", "tipo": "davanti", "dati": "davanti", "somma": true, "x": 0.78, "y": 0.42, "larghezza": 0.38, "altezza": 0.72},
		{"id": "f", "tipo": "fiche", "dati": "fiche", "etichetta": "Fiche", "x": 0.25, "y": 0.78}], {
		"mazzo": 23, "scarto": cn.call("7", 7, "#2E6FD8"), "colore": "#2E6FD8", "verso": -1, "castello": 9,
		"nemico": {"carta": {"titolo": "Fante di picche", "valore": 10}, "vita": 14, "attacco": 10},
		"davanti": [[cn.call("3", 3, "#D64541"), cn.call("8", 8, "#2E9E5B")], [cn.call("5", 5, "#E8B93A")], [cn.call("12", 12, "#2E6FD8"), cn.call("1", 1, "#D64541"), cn.call("6", 6, "#2E9E5B")]],
		"fiche": [{"stelle": 1, "colore": "#E8E2D4"}, {"stelle": 2, "colore": "#E8B93A"}, {"stelle": 3, "colore": "#D64541"}],
		"segni_giocatori": {"1": "protetto"}}]
	tavoli["cerchio"] = [{"id": "c", "tipo": "cerchio", "dati": "posti", "portata": "portata", "x": 0.5, "y": 0.5, "larghezza": 0.92, "altezza": 0.86}, {
		"posti": [{"vita": 4, "vita_max": 5, "personaggio": "Lo sceriffo", "carte": [{"titolo": "Barile"}]}, {"vita": 3, "vita_max": 4, "personaggio": "La pistolera", "carte": [{"titolo": "Mirino"}, {"titolo": "Cavallo"}]},
			{"vita": 0, "vita_max": 4, "personaggio": "Il bandito"}, {"vita": 2, "vita_max": 4, "personaggio": "Il rinnegato"}],
		"portata": 1, "ruoli": [{"titolo": "Sceriffo", "scoperto": true}, {"titolo": "Vice"}, {"titolo": "Fuorilegge"}, {"titolo": "Rinnegato"}],
		"segni_giocatori": {"2": "eliminato"}}]
	# richiesta 17: piramide di carte con il tracciato a inseguimento; tessere a due caselle e pezzi impilati
	var cp := func(t: String, colore: String) -> Dictionary: return {"titolo": t, "colore": colore}
	var cop := {"coperta": true}
	tavoli["piramide_carte"] = [[
		{"id": "i", "tipo": "inseguimento", "dati": "ins", "x": 0.5, "y": 0.1, "larghezza": 0.86},
		{"id": "p", "tipo": "piramide_carte", "dati": "pir", "x": 0.5, "y": 0.6, "larghezza": 0.74, "altezza": 0.7}], {
		"ins": {"caselle": 13, "pos": [3, 9], "segni": {"0": "A", "12": "B"}},
		"pir": [[cp.call("Mura", "#B8392E"), cp.call("Forno", "#8A5A2B")], [cop, cop, cop], [cp.call("Mercato", "#D9B44A"), cp.call("Tempio", "#2E6FD8"), null, cp.call("Scuola", "#2E9E5B")],
			[cop, cop, cop, cop, cop], [cp.call("Cava", "#8A5A2B"), null, cp.call("Torre", "#B8392E"), cp.call("Porto", "#2E6FD8"), cp.call("Vigna", "#2E9E5B"), cp.call("Bosco", "#3F7A2A")]]}]
	tavoli["tessere_corone"] = [[
		{"id": "t", "tipo": "tessere_fila", "dati": "tes", "x": 0.25, "y": 0.5, "altezza": 0.8},
		{"id": "h", "tipo": "esagoni", "dati": "alv", "raggio": 2, "x": 0.68, "y": 0.5, "larghezza": 0.55, "altezza": 0.85}], {
		"tes": [{"terreni": ["#E2C46A", "#E2C46A"], "corone": [0, 1], "numero": 7, "re": 0}, {"terreni": ["#3F7A2A", "#4A8FC2"], "corone": [0, 0], "numero": 18},
			{"terreni": ["#4A8FC2", "#9AA3A8"], "corone": [2, 0], "numero": 33, "re": 1}, {"terreni": ["#6E9A5A", "#5A4630"], "corone": [0, 3], "numero": 47}],
		"alv": {"0,0": {"forma": "esagono", "colore": "#F2EDE2", "simbolo": "stella", "pila": 3}, "1,0": {"forma": "esagono", "colore": "#2A2A2E", "simbolo": "cerchio"},
			"-1,1": {"forma": "esagono", "colore": "#F2EDE2", "simbolo": "rombo"}, "0,-1": {"forma": "esagono", "colore": "#2A2A2E", "simbolo": "foglia", "pila": 2}}}]
	# richiesta 17, mappe: campo esagonale con settori; mari, coste doppie e ordini; borsa a griglia e tabella dei prezzi
	var ter_m := {}
	for k in [["2,1", "#3F7A2A"], ["3,1", "#3F7A2A"], ["6,3", "#9AA3A8"], ["7,3", "#9AA3A8"], ["0,5", "#4A90C2"], ["1,5", "#4A90C2"], ["9,6", "#B5A58A"], ["4,7", "#3F7A2A"]]:
		ter_m[k[0]] = k[1]
	tavoli["campo_settori"] = [{"id": "c", "tipo": "esagoni", "dati": "unita", "colori": "ter", "colonne": 13, "righe": 9, "settori": [4, 9], "attivo": "settore", "x": 0.5, "y": 0.54, "larghezza": 0.92, "altezza": 0.8}, {
		"ter": ter_m, "settore": 1, "unita": {"5,2": {"forma": "cubo", "colore": "#C0392B"}, "3,6": {"forma": "cubo", "colore": "#2E6FD8"}}}]
	var reg := func(n: String, x: float, y: float, extra := {}) -> Dictionary: var d := {"nome": n, "x": x, "y": y}; d.merge(extra); return d
	tavoli["mari_ordini"] = [{"id": "z", "tipo": "regioni", "dati": "m", "x": 0.5, "y": 0.5, "larghezza": 0.94, "altezza": 0.9}, {"m": {"forma": "rettangolo", "regioni": [
		reg.call("Francia", 0.3, 0.3, {"colore": "#C9B07A", "pezzi": [{"forma": "cubo", "colore": "#2E6FD8"}]}), reg.call("Spagna", 0.22, 0.72, {"colore": "#D8C08A", "coste": {"nord": [-1.2, -0.2], "sud": [0.4, 1]}}),
		reg.call("Golfo", 0.08, 0.45, {"mare": true}), reg.call("Mediterraneo", 0.55, 0.82, {"mare": true, "pezzi": [{"forma": "nave", "colore": "#C0392B"}]}),
		reg.call("Italia", 0.62, 0.45, {"colore": "#B8A06A", "pezzi": [{"forma": "cubo", "colore": "#C0392B"}]}), reg.call("Austria", 0.85, 0.22, {"colore": "#A89060", "pezzi": [{"forma": "cubo", "colore": "#2E9E5B"}]})],
		"ordini": [{"da": 0, "a": 1, "tipo": "muovi", "giocatore": 1}, {"da": 4, "a": 0, "tipo": "muovi", "giocatore": 0, "esito": "fallito"}, {"da": 3, "a": 4, "tipo": "sostieni", "giocatore": 0}, {"da": 5, "tipo": "tieni", "giocatore": 2}]}}]
	var prezzi := []
	for r_b in 6:
		var riga := []
		for c_b in 12:
			riga.append(null if c_b < r_b else 60 + (c_b - r_b) * 10 - r_b * 4)
		prezzi.append(riga)
	tavoli["borsa"] = [[
		{"id": "b", "tipo": "borsa", "dati": "borsa", "x": 0.5, "y": 0.3, "larghezza": 0.9, "altezza": 0.5},
		{"id": "t", "tipo": "tabella", "dati": "tab", "x": 0.5, "y": 0.78, "larghezza": 0.8, "altezza": 0.38}], {
		"borsa": {"prezzi": prezzi, "zone": {"60": "#E8D58A", "70": "#E8D58A", "100": "#F2B89A"}, "segnalini": [{"nome": "PR", "colore": "#2E9E5B", "riga": 0, "col": 3}, {"nome": "NY", "colore": "#2E6FD8", "riga": 0, "col": 3}, {"nome": "B&O", "colore": "#2A2A2E", "riga": 2, "col": 7}]},
		"tab": {"colonne": ["2", "3", "4", "5", "6-10", "11+"], "righe": [{"nome": "Tower", "colore": "#D64541", "valori": [200, 300, 400, 500, 600, 700]}, {"nome": "Festival", "colore": "#2E9E5B", "valori": [300, 400, 500, 600, 700, 800]}, {"nome": "Imperial", "colore": "#E8B93A", "valori": [400, 500, 600, 700, 800, 900]}], "acceso": [1, 2]}}]
	# richiesta 17, momenti: anello di tessere, righe di combattimento, voto e ruoli, schermo e taccuino
	var forme := [[[0, 0], [1, 0], [1, 1]], [[0, 0], [1, 0], [2, 0]], [[0, 0], [0, 1], [1, 1], [1, 2]], [[0, 0], [1, 0], [0, 1], [1, 1]], [[0, 0], [1, 0], [2, 0], [1, 1]], [[0, 0], [0, 1]], [[0, 0], [1, 0], [2, 0], [2, 1]], [[0, 0], [1, 1], [1, 0], [2, 1]], [[0, 0], [1, 0], [2, 0], [3, 0]], [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]]]
	var col_t := ["#C77D4A", "#6E9A5A", "#4A7FB2", "#B85A7A", "#D9B44A"]
	tavoli["anello_tessere"] = [{"id": "a", "tipo": "anello_tessere", "dati": "an", "x": 0.5, "y": 0.5, "larghezza": 0.9, "altezza": 0.88}, {
		"an": {"pedina": 2, "tessere": range(forme.size()).map(func(i): return {"celle": forme[i], "colore": col_t[i % col_t.size()], "costo": [2, 3, 5, 4, 1, 2, 7, 3, 6, 4][i], "tempo": [3, 2, 4, 1, 2, 1, 5, 3, 2, 4][i]})}}]
	tavoli["combattimento"] = [{"id": "c", "tipo": "combattimento", "dati": "co", "x": 0.5, "y": 0.52, "larghezza": 0.92, "altezza": 0.86}, {"co": {
		"righe": [{"giocatore": 0, "eroe": {"nome": "Guerriera", "vita": 54, "max": 80, "blocco": 6}, "nemici": [{"nome": "Lumaca", "vita": 12, "max": 18, "intento": "⚔ 7"}]},
			{"giocatore": 1, "eroe": {"nome": "Ladro", "vita": 41, "max": 70}, "nemici": [{"nome": "Cultista", "vita": 30, "max": 48, "intento": "↑ forza"}]}],
		"boss": {"nome": "Il Guardiano", "vita": 180, "max": 250, "intento": "⚔ 32"}}}]
	tavoli["voto_ruoli"] = [[
		{"id": "c", "tipo": "cerchio", "dati": "posti", "squadra": "squadra", "voti": "voti", "voti_scoperti": "scoperti", "x": 0.5, "y": 0.46, "larghezza": 0.92, "altezza": 0.78},
		{"id": "m", "tipo": "fila", "dati": "missione", "etichetta": "Carte missione", "x": 0.5, "y": 0.47, "scala": 0.55}], {
		"posti": [{"personaggio": "Merlino"}, {"personaggio": "Servo leale"}, {"personaggio": "Assassino"}, {"personaggio": "Servo leale"}, {"personaggio": "Morgana"}],
		"ruoli": [{"titolo": "Merlino", "scoperto": true}, {"titolo": "Servo"}, {"titolo": "Assassino"}, {"titolo": "Servo"}, {"titolo": "Morgana"}],
		"squadra": [0, 2, 3], "voti": {"0": "si", "1": "no", "2": "si", "3": "si", "4": "no"}, "scoperti": true,
		"missione": [{"coperta": true}, {"coperta": true}, {"coperta": true}]}]
	tavoli["schermo_taccuino"] = [[
		{"id": "p", "tipo": "plancia", "dati": "pl", "di": "altri", "x": 0.32, "y": 0.5, "larghezza": 0.55, "altezza": 0.8},
		{"id": "t", "tipo": "taccuino", "dati": "tac", "x": 0.8, "y": 0.5, "larghezza": 0.34, "altezza": 0.92}], {
		"pl": [{"risorse": {"monete": 40}, "punti": 0}, {"risorse": {"monete": 35}, "punti": 0, "schermo": true}, {"risorse": {"monete": 22}, "punti": 0, "schermo": true}],
		"tac": {"colonne": ["Anna", "Bruno", "Carla"], "sezioni": [{"titolo": "Chi", "voci": ["Mustard", "Scarlett", "Plum"]}, {"titolo": "Arma", "voci": ["Corda", "Pugnale", "Candeliere"]}, {"titolo": "Dove", "voci": ["Cucina", "Biblioteca", "Serra"]}],
			"segni": {"Mustard|Bruno": "x", "Plum|Carla": "v", "Corda|Anna": "x", "Pugnale|Bruno": "?", "Serra|Carla": "x"}}}]
	for nome in tavoli:
		if not solo.is_empty() and not nome in solo:
			continue
		var t = Tavolo.new()
		var zone = tavoli[nome][0]
		t.aspetto = {"tavolo": {"colore": "#2F4A3A"}, "zone": zone if zone is Array else [zone]}
		t.size = Vector2(800, 500)
		t.nomi = ["Anna", "Bruno", "Carla"]
		root.add_child(t)
		var vista: Dictionary = tavoli[nome][1]
		con_tema(anteprime.get("tavoli", {}).get(nome), t.aspetto.zone, vista, risorse_base, nome)
		vista["giocatori"] = g
		vista["turno"] = 0
		t.aggiorna(vista, [], 0, false)
		t._p = 1.0   # niente animazione d'ingresso nello scatto
		await _salva(t, Rect2(0, 0, 800, 500), "tavoli/%s.png" % nome)
	# M8: le anteprime dei tabelloni del catalogo (componenti/tabelloni/tabelloni.json): la base sotto, sopra gli spazi
	# disegnati dal motore con l'esempio del tavolo del suo tipo di base (o i luoghi d'esempio dei suoi spazi)
	if solo.is_empty() or "tabelloni" in solo:
		DirAccess.make_dir_recursive_absolute("res://componenti/tabelloni/anteprime")
		if not FileAccess.file_exists("res://componenti/tabelloni/anteprime/.gdignore"):
			FileAccess.open("res://componenti/tabelloni/anteprime/.gdignore", FileAccess.WRITE).close()
		var cat_t = JSON.parse_string(FileAccess.get_file_as_string("res://componenti/tabelloni/tabelloni.json"))
		for tb in cat_t.tabelloni:
			var t = Tavolo.new()
			var tipo := str(tb.get("tipo_base", "luoghi"))
			var zone_t: Array = []
			var vista_t := {}
			if tipo != "luoghi" and tavoli.has(tipo):
				var es = tavoli[tipo]
				zone_t = (es[0] if es[0] is Array else [es[0]]).duplicate(true)
				vista_t = (es[1] as Dictionary).duplicate(true)
			else:
				zone_t = [{"id": "z", "tipo": "luoghi", "dati": "l", "colonne": 4, "x": 0.5, "y": 0.5, "larghezza": 0.9, "altezza": 0.84}]
			t.aspetto = {"tavolo": {"colore": "#2F4A3A"}, "tabellone": {"modello": tb.id}, "zone": zone_t}
			t.size = Vector2(800, 500)
			t.nomi = ["Anna", "Bruno", "Carla"]
			root.add_child(t)
			vista_t["giocatori"] = g
			vista_t["turno"] = 0
			t.aggiorna(vista_t, [], 0, false)
			t._p = 1.0
			await process_frame   # il primo disegno misura le zone: la base usa il loro riquadro
			t.queue_redraw()
			await _salva(t, Rect2(0, 0, 800, 500), "tabelloni/anteprime/%s.png" % tb.id)
	con_tema(null, [], {}, risorse_base)
	# pezzi 3D colorati: controllo della tinta
	var fo2 := Foglio.new()
	fo2.size = Vector2(800, 200)
	fo2.disegna = func(ci):
		ci.draw_rect(Rect2(Vector2.ZERO, ci.size), Color("#2F4A3A"))
		var nomi := ["meeple_classico", "meeple_re", "meeple_abate", "animale_volpe", "legno_casa", "legno_locomotiva", "legno_nave", "scacchi_cavallo"]
		var cols := ["#D64541", "#2E6FD8", "#2E9E5B", "#EE8A2E", "#F2C232", "#7D4FC4", "#8A5A2B", "#F4EFE6"]
		for i in nomi.size():
			Stile.pezzo(ci, Vector2(60 + i * 95, 100), 34, {"modello": nomi[i], "colore": cols[i]})
	root.add_child(fo2)
	await _salva(fo2, Rect2(0, 0, 800, 200), "prova_pezzi.png")
	print("CATALOGO OK")
	quit(0)
