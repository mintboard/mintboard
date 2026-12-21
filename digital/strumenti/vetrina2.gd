extends SceneTree
## Vetrina degli strumenti: esagoni con case e strade, mappa con tratte e treni, sacchetto, clessidra, moneta,
## segnalini di ogni forma. Con finestra: godot --path digital -s res://strumenti/vetrina2.gd -- <file.png>

const Tavolo = preload("res://interfaccia/tavolo.gd")
const Regole = preload("res://nucleo/regole.gd")

func _init() -> void:
	var out: String = OS.get_cmdline_user_args()[0] if OS.get_cmdline_user_args().size() else "user://vetrina2.png"
	var t = Tavolo.new()
	t.aspetto = {"tavolo": {"colore": "#26404F"}, "zone": [
		{"id": "isola", "tipo": "esagoni", "dati": "nulla", "colori": "terreni", "raggio": 2, "incroci": "case", "lati": "strade", "x": 0.2, "y": 0.42, "larghezza": 0.36, "altezza": 0.7},
		{"id": "rete", "tipo": "mappa", "dati": "rete", "x": 0.6, "y": 0.3, "larghezza": 0.38, "altezza": 0.46},
		{"id": "sacco", "tipo": "sacchetto", "dati": "sacco", "x": 0.88, "y": 0.18, "etichetta": "Sacchetto"},
		{"id": "tempo", "tipo": "clessidra", "x": 0.88, "y": 0.5, "durata": 30, "etichetta": "Clic per girare"},
		{"id": "moneta", "tipo": "moneta", "dati": "moneta", "x": 0.88, "y": 0.8, "etichetta": "Moneta"},
		{"id": "forme", "tipo": "pezzi", "dati": "forme", "x": 0.6, "y": 0.72, "dimensione": 0.03, "per_riga": 8, "etichetta": "casa · città · strada · treno · nave · meeple · cubo · moneta"},
	]}
	t.size = Vector2(1600, 900)
	root.add_child(t)
	var v0 := Regole.incroci_esagono(0, 0)
	var l0 := Regole.lati_esagono(0, 0)
	var vista := {"giocatori": [{"nome": "A", "colore": "#D64541"}, {"nome": "B", "colore": "#2E6FD8"}], "turno": 0,
		"terreni": {"0,0": "#C9A86A", "1,0": "#6E9A5A", "-1,1": "#9AA3A8", "0,-1": "#E2C46A", "1,-1": "#3F7A2A", "-1,0": "#B5651D"},
		"case": {v0[0]: {"forma": "casa", "giocatore": 0}, v0[3]: {"forma": "citta", "giocatore": 1}},
		"strade": {l0[0]: {"giocatore": 0}, l0[3]: {"giocatore": 1}, l0[4]: {"giocatore": 1}},
		"rete": {"nodi": [{"nome": "Arco", "x": 0.1, "y": 0.2}, {"nome": "Borgo", "x": 0.55, "y": 0.12}, {"nome": "Cava", "x": 0.9, "y": 0.5}, {"nome": "Dosso", "x": 0.3, "y": 0.85}],
			"tratte": [{"da": 0, "a": 1, "lunghezza": 3, "colore": "#C0392B", "giocatore": 0}, {"da": 1, "a": 2, "lunghezza": 4, "colore": "#2E6FD8"}, {"da": 0, "a": 3, "lunghezza": 4, "colore": "#E2B84A", "giocatore": 1}, {"da": 3, "a": 2, "lunghezza": 5, "colore": "#9A9A9A"}]},
		"sacco": [{"forma": "cubo"}, {"forma": "cubo"}, {"forma": "disco"}],
		"moneta": {"valore": "testa"},
		"forme": [{"forma": "casa", "giocatore": 0}, {"forma": "citta", "giocatore": 1}, {"forma": "strada", "giocatore": 0, "angolo": 30}, {"forma": "treno", "giocatore": 1}, {"forma": "nave", "colore": "#8A5A2B"}, {"forma": "meeple", "colore": "#2E9E5B"}, {"forma": "cubo", "colore": "#7D4FC4"}, {"forma": "moneta", "colore": "#D9B44A"}]}
	var legali := [{"testo": "casa", "zona": "isola", "incrocio": v0[1]}, {"testo": "strada", "zona": "isola", "lato": l0[1]}, {"testo": "tratta", "zona": "rete", "indice": 1}]
	t.aggiorna(vista, legali, 0, true)
	t._gira_clessidra("tempo")
	for i in 90:
		await process_frame
	root.get_texture().get_image().save_png(out)
	print("VETRINA2 ", out)
	quit(0)
