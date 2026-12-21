extends SceneTree
## Vetrina dei pacchetti 6-9: mano con indizi (Hanabi), tessere a forme con ombra (Patchwork), mappa che cresce
## (griglia ed esagoni), mercato a prezzi crescenti, fila attuale/futuro con monete, espositori in cerchio (Azul).
## Con finestra: godot --path digital -s res://strumenti/vetrina4.gd -- <file.png>

const Tavolo = preload("res://interfaccia/tavolo.gd")
const Regole = preload("res://nucleo/regole.gd")
const Stile = preload("res://interfaccia/stile.gd")

func _init() -> void:
	var out: String = OS.get_cmdline_user_args()[0] if OS.get_cmdline_user_args().size() else "user://vetrina4.png"
	Stile.risorse = {"carbone": {"colore": "#3A3A3A", "forma": "cubo"}}
	var t = Tavolo.new()
	t.aspetto = {"tavolo": {"colore": "#2F4A3A"}, "zone": [
		{"id": "toppe", "tipo": "pezzi", "dati": "toppe", "x": 0.14, "y": 0.1, "dimensione": 0.05, "per_riga": 4, "etichetta": "Toppe"},
		{"id": "coperta", "tipo": "griglia", "dati": "coperta", "valori": "valori", "colonne": 6, "righe": 6, "x": 0.14, "y": 0.45, "larghezza": 0.24, "altezza": 0.42, "colore": "#E9DCC0", "colore_alterno": "#E2D3B4"},
		{"id": "terra", "tipo": "griglia", "crescente": true, "dati": "tessere", "x": 0.42, "y": 0.3, "larghezza": 0.28, "altezza": 0.45, "lato_max": 0.09, "etichetta": "Mappa che cresce"},
		{"id": "mondo", "tipo": "esagoni", "crescente": true, "dati": "nulla", "colori": "esplorato", "x": 0.42, "y": 0.78, "larghezza": 0.26, "altezza": 0.36},
		{"id": "carbone", "tipo": "mercato", "dati": "carbone", "x": 0.77, "y": 0.08, "larghezza": 0.42, "altezza": 0.09, "etichetta": "Carbone"},
		{"id": "centrali", "tipo": "fila", "dati": "centrali", "attuali": 4, "monete": "monete", "scala": 0.6, "x": 0.77, "y": 0.36},
		{"id": "fabbriche", "tipo": "espositori", "dati": "fab", "x": 0.77, "y": 0.76, "larghezza": 0.3, "altezza": 0.4},
	]}
	t.size = Vector2(1600, 900)
	root.add_child(t)
	var L := [[0, 0], [0, 1], [0, 2], [1, 2]]
	var T := [[0, 0], [1, 0], [2, 0], [1, 1]]
	var vista := {"giocatori": [{"nome": "A", "colore": "#D64541"}, {"nome": "B", "colore": "#2E6FD8"}], "turno": 0,
		"toppe": [{"forma": "poliomino", "celle": L, "colore": "#C0392B"}, {"forma": "poliomino", "celle": T, "colore": "#2E6FD8"}, {"forma": "poliomino", "celle": Regole.ruota_forma(L, 1), "colore": "#2E9E5B"}],
		"coperta": {"0,0": {"tipo": "tessera", "colore": "#E2B84A"}, "1,0": {"tipo": "tessera", "colore": "#E2B84A"}, "0,1": {"tipo": "tessera", "colore": "#E2B84A"}},
		"valori": {"2,2": "-1", "3,3": "-1", "4,1": "-2", "5,5": "-1", "1,4": "+2"},
		"tessere": {"0,0": {"tipo": "tessera", "colore": "#8FB070", "testo": "⌂"}, "1,0": {"tipo": "tessera", "colore": "#B8C97A"}, "1,1": {"tipo": "tessera", "colore": "#6E9A5A", "testo": "+"}, "-1,0": {"tipo": "tessera", "colore": "#C9B07A"}},
		"esplorato": {"0,0": "#B8C97A", "1,0": "#3E7D3A", "0,1": "#9AA3A8", "-1,1": "#E2C98A", "1,-1": "#3E7D3A", "-1,0": "#B8C97A", "0,-1": "#4A90C2"},
		"carbone": {"risorsa": "carbone", "prezzi": [1, 2, 3, 4, 5, 6, 7, 8], "per_casella": 3, "disponibili": 14},
		"centrali": [3, 4, 5, 6, 7, 8, 9, 10].map(func(n): return {"stile": "numerata", "valore": n, "titolo": "centrale", "colore": "#2E6F5A" if n < 7 else "#6A7F92"}),
		"monete": [0, 2, 1, 0],
		"fab": {"dischi": [[{"forma": "cubo", "colore": "#2E6FD8"}, {"forma": "cubo", "colore": "#2E6FD8"}, {"forma": "cubo", "colore": "#C0392B"}, {"forma": "cubo", "colore": "#F2C232"}], [{"forma": "cubo", "colore": "#3A3A3A"}, {"forma": "cubo", "colore": "#C0392B"}, {"forma": "cubo", "colore": "#C0392B"}, {"forma": "cubo", "colore": "#5FD3E0"}], [{"forma": "cubo", "colore": "#F2C232"}, {"forma": "cubo", "colore": "#F2C232"}, {"forma": "cubo", "colore": "#2E6FD8"}, {"forma": "cubo", "colore": "#5FD3E0"}], [], [{"forma": "cubo", "colore": "#3A3A3A"}, {"forma": "cubo", "colore": "#2E6FD8"}, {"forma": "cubo", "colore": "#3A3A3A"}, {"forma": "cubo", "colore": "#C0392B"}]],
			"centro": [{"forma": "disco", "colore": "#F4EFE6", "testo": "1"}, {"forma": "cubo", "colore": "#5FD3E0"}, {"forma": "cubo", "colore": "#C0392B"}]}}
	var legali := []
	for k in [[2, 0], [0, 1], [-2, 0], [1, 2], [-1, -1]]:
		legali.append({"testo": "posa", "zona": "terra", "x": k[0], "y": k[1]})
	for k in [[2, -1], [-1, 2], [1, 1]]:
		legali.append({"testo": "esplora", "zona": "mondo", "x": k[0], "y": k[1]})
	for y in 6:
		for x in 6:
			legali.append({"testo": "toppa", "da": {"zona": "toppe", "indice": 0}, "a": {"zona": "coperta", "x": x, "y": y}})
	t.aggiorna(vista, legali, 0, true)
	for i in 4:
		await process_frame
	# scegli la toppa a L e porta il mouse sulla casella 3,2 della coperta: compare l'ombra
	t._scelto = {"zona": "toppe", "indice": 0}
	for e in t._posti:
		if e.luogo == {"zona": "coperta", "x": 3, "y": 2}:
			var mv := InputEventMouseMotion.new()
			mv.position = (e.rect as Rect2).get_center()
			t._gui_input(mv)
	for i in 30:
		await process_frame
	root.get_texture().get_image().save_png(out)
	print("VETRINA4 ", out)
	quit(0)
