extends SceneTree
## Disegna in una finestra le zone griglia e tracciato con pezzi, tessere e carte illustrate, e salva uno screenshot.
##   godot --path digital -s res://strumenti/vetrina.gd -- <file.png>

const Tavolo = preload("res://interfaccia/tavolo.gd")

func _init() -> void:
	var out: String = OS.get_cmdline_user_args()[0] if OS.get_cmdline_user_args().size() else "user://vetrina.png"
	# un'immagine di prova: sfumatura generata
	var img := Image.create(64, 96, false, Image.FORMAT_RGB8)
	for y in 96:
		for x in 64:
			img.set_pixel(x, y, Color(x / 64.0, 0.4, y / 96.0))
	img.save_png("user://prova.png")
	var t = Tavolo.new()
	t.aspetto = {"tavolo": {"colore": "#3B2A4A"}, "zone": [
		{"id": "scacchiera", "tipo": "griglia", "dati": "celle", "colonne": 6, "righe": 6, "x": 0.3, "y": 0.45, "larghezza": 0.4, "altezza": 0.7},
		{"id": "percorso", "tipo": "tracciato", "dati": "pos", "caselle": 24, "per_riga": 8, "x": 0.75, "y": 0.3, "larghezza": 0.4, "altezza": 0.3},
		{"id": "mano", "tipo": "mano", "dati": "mani", "di": "io", "x": 0.75, "y": 0.78},
		{"id": "dadi", "tipo": "dadi", "dati": "dadi", "x": 0.75, "y": 0.55, "dimensione": 0.07, "etichetta": "d4 d6 d8 d10 d12 d20 e dado con simboli"},
	]}
	t.size = Vector2(1600, 900)
	root.add_child(t)
	var vista := {"giocatori": [{"nome": "A", "colore": "#D64541"}, {"nome": "B", "colore": "#2E6FD8"}], "turno": 0,
		"celle": {"0,0": {"forma": "meeple", "giocatore": 0}, "1,1": {"forma": "cubo", "colore": "#2E9E5B"},
			"2,2": [{"forma": "disco", "giocatore": 1}, {"forma": "disco", "giocatore": 0}], "3,3": {"forma": "stella", "colore": "#F2C232"},
			"4,4": {"tipo": "tessera", "colore": "#9BC48A", "testo": "3"}, "5,5": {"forma": "esagono", "colore": "#7D4FC4", "testo": "2"},
			"5,0": {"titolo": "Drago", "immagine": "user://prova.png", "colore": "#8A2E2E"}},
		"pos": [3, 13],
		"dadi": [{"facce": 4, "valore": 3, "colore": "#D64541"}, {"facce": 6, "valore": 5}, {"facce": 8, "valore": 7, "colore": "#2E9E5B"}, {"facce": 10, "valore": 9, "colore": "#2E6FD8"}, {"facce": 12, "valore": 11, "colore": "#7D4FC4"}, {"facce": 20, "valore": 20, "colore": "#1B1B1F"}, {"facce": 6, "valore": 2, "colore": "#F2C232", "simboli": ["☆", "⚔", "⚔", "♥", "♥", "✦"], "tenuto": true}],
		"mani": [[{"titolo": "Fuoco", "testo": "+2 danni", "costo": 3, "immagine": "user://prova.png"}, {"immagine": "user://prova.png"}, {"titolo": "Scudo", "testo": "Blocca 1", "colore": "#2E6FD8"}]]}
	t.aggiorna(vista, [{"testo": "metti", "zona": "scacchiera", "x": 2, "y": 3}], 0, true)
	for i in 10:
		await process_frame
	root.get_texture().get_image().save_png(out)
	print("VETRINA ", out)
	quit(0)
