extends SceneTree
## Prova dei mazzi generati dai dati (richiesta 12): dal mazzo d'esempio componenti/mazzi/prese.json escono 40 carte
## diverse (4 semi × 9 valori + 4 razzi). Con un file in uscita disegna le 40 carte e una carta per stile a misura di
## mano (100 px di larghezza), per controllarle a occhio.
##   godot --headless --path digital -s res://test/mazzi.gd                 (solo il conto)
##   godot --path digital -s res://test/mazzi.gd -- <uscita.png>           (con finestra: il foglio)

const Stile = preload("res://interfaccia/stile.gd")

class Foglio extends Control:
	var disegna: Callable
	func _draw() -> void:
		disegna.call(self)

func _init() -> void:
	var dati: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://componenti/mazzi/prese.json"))
	var mazzo: Array = load("res://nucleo/regole.gd").genera_mazzo(dati)
	var diverse := {}
	var speciali := 0
	for c in mazzo:
		diverse["%s|%s" % [c.seme, str(c.get("valore", ""))]] = true
		if c.get("speciale", false):
			speciali += 1
	if mazzo.size() != 40 or diverse.size() != 40 or speciali != 4:
		push_error("MAZZI: attese 40 carte diverse con 4 speciali, trovate %d (%d diverse, %d speciali)" % [mazzo.size(), diverse.size(), speciali])
		quit(1)
		return
	print("MAZZI OK 40 carte diverse, 4 speciali")
	# richiesta 13: un mazzo del catalogo per id, e i campi scritti a mano vincono
	var R = load("res://nucleo/regole.gd")
	var pirati: Array = R.genera_mazzo(R.carte_complete({"mazzo": "pirati"}))
	var corto: Array = R.genera_mazzo(R.carte_complete({"mazzo": "pirati", "valori": [1, 2, 3]}))
	if pirati.size() != 61 or corto.size() != 17:
		push_error("MAZZI: pirati %d carte (attese 61), con valori a mano %d (attese 17)" % [pirati.size(), corto.size()])
		quit(1)
		return
	print("MAZZI OK pirati 61 carte, valori scritti a mano vincono")
	# U8: i lati delle tessere ruotano e combaciano
	if R.ruota_lati("CSPS", 1) != "SCSP" or not R.lati_combaciano("CSPS", "PPCP", "N") or R.lati_combaciano("CSPS", "PPPP", "N"):
		push_error("TESSERE: ruota_lati o lati_combaciano sbagliati")
		quit(1)
		return
	print("TESSERE OK lati che ruotano e combaciano")
	# U7: numeri di Catan, 6 e 8 mai vicini
	var celle_c := []
	for q in range(-2, 3):
		for r in range(maxi(-2, -q - 2), mini(2, -q + 2) + 1):
			if not (q == 0 and r == 0):
				celle_c.append("%d,%d" % [q, r])
	var rng := RandomNumberGenerator.new()
	rng.seed = 7
	var nums: Dictionary = R.numeri_catan(celle_c, rng)
	for k in nums:
		if nums[k] == 6 or nums[k] == 8:
			var qr: PackedStringArray = (k as String).split(",")
			for d in [Vector2i(1, 0), Vector2i(-1, 0), Vector2i(0, 1), Vector2i(0, -1), Vector2i(1, -1), Vector2i(-1, 1)]:
				var nk := "%d,%d" % [int(qr[0]) + d.x, int(qr[1]) + d.y]
				if nums.has(nk) and (nums[nk] == 6 or nums[nk] == 8):
					push_error("CATAN: 6 e 8 vicini in %s e %s" % [k, nk])
					quit(1)
					return
	print("CATAN OK %d numeri, 6 e 8 mai vicini" % nums.size())
	# M13: dal testo all'azione e ritorno
	var casi := {
		"prendi 3 legna": {"prendi": {"legna": 3}},
		"paga 2 oro e prendi 1 pietra": {"paga": {"oro": 2}, "prendi": {"pietra": 1}},
		"paga 2 oro e 1 pietra": {"paga": {"oro": 2, "pietra": 1}},
		"+2 punti": {"punti": 2},
		"torna indietro di 2": {"muovi": -2},
	}
	for t in casi:
		var az: Dictionary = R.azione_da_testo(t)
		if JSON.stringify(az, "", true) != JSON.stringify(casi[t], "", true):
			push_error("AZIONE: '%s' dà %s invece di %s" % [t, JSON.stringify(az), JSON.stringify(casi[t])])
			quit(1)
			return
	var pl := {"risorse": {"oro": 3}}
	R.applica_azione(pl, {"paga": {"oro": 2}, "prendi": {"pietra": 1}, "punti": 4})
	if int(pl.risorse.oro) != 1 or int(pl.risorse.pietra) != 1 or int(pl.punti) != 4:
		push_error("AZIONE: applica_azione sbaglia: %s" % JSON.stringify(pl))
		quit(1)
		return
	print("AZIONI OK %d testi capiti, paga e prendi applicati" % casi.size())
	var args := OS.get_cmdline_user_args()
	if args.is_empty():
		quit()
		return
	var cw := 100.0
	var ch := 157.0
	var fo := Foglio.new()
	fo.size = Vector2(1120, 7 * (ch + 12) + 30)
	DisplayServer.window_set_size(Vector2i(fo.size))
	root.size = Vector2i(fo.size)
	fo.disegna = func(ci):
		ci.draw_rect(Rect2(Vector2.ZERO, ci.size), Color("#15120F"))
		Stile.base_carte = str(dati.base)
		for i in mazzo.size():
			var cc: Dictionary = mazzo[i].duplicate()
			cc["stile"] = "numerata"
			Stile.carta(ci, Rect2(Vector2(10 + (i % 10) * (cw + 10), 10 + (i / 10) * (ch + 12)), Vector2(cw, ch)), cc)
		Stile.base_carte = ""
		for i in Stile.STILI_CARTE.size():
			var st: String = Stile.STILI_CARTE[i]
			var c := {"stile": st, "titolo": "Drago di brace", "testo": "Quando entra in gioco infligge 2 danni.", "tipo": "Creatura", "costo": 4,
				"attacco": 5, "difesa": 3, "punti": 2, "valore": 7, "colore": "#A8322A", "numero": 13, "citta": ["Arco", "Dosso"]}
			for est in ["png", "jpg"]:   # l'illustrazione dello stile, png o jpg
				if not c.has("illustrata") and FileAccess.file_exists("res://componenti/illustrazioni/%s.%s" % [st, est]):
					c["immagine"] = "res://componenti/illustrazioni/%s.%s" % [st, est]
					c["illustrata"] = true
			Stile.carta(ci, Rect2(Vector2(10 + (i % 10) * (cw + 10), 10 + (4 + i / 10) * (ch + 12) + 10), Vector2(cw, ch)), c)
	var fs2 := Foglio.new()   # tutti i simboli dei semi di mazzi.json, a 14 px e a 40 px
	var nomi := []
	var cat: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://componenti/mazzi/mazzi.json"))
	for mz in cat.mazzi:
		for se in mz.semi:
			if not se[2] in nomi:
				nomi.append(se[2])
		if mz.get("speciali") is Dictionary and not mz.speciali.simbolo in nomi:
			nomi.append(mz.speciali.simbolo)
	fs2.position = Vector2(10, 6 * (ch + 12) + 20)
	fs2.size = Vector2(1100, 160)
	fs2.disegna = func(ci):
		for i in nomi.size():
			var q := Vector2(20 + (i % 24) * 45, 20 + (i / 24) * 75)
			Stile.simbolo_seme(ci, nomi[i], q, 7, Color("#E0457B"))
			Stile.simbolo_seme(ci, nomi[i], q + Vector2(0, 34), 18, Color("#3FA35B"))
	root.add_child(fo)
	root.add_child(fs2)
	for i in 6:
		await process_frame
	root.get_texture().get_image().get_region(Rect2i(Vector2i.ZERO, Vector2i(fo.size))).save_png(args[0])
	print("MAZZI foglio: ", args[0])
	quit()
