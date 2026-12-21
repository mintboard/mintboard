extends SceneTree
## Vetrina delle informazioni a colpo d'occhio e dei lati: carte due_meta e potenziato, staccionate con recinti,
## esagoni con fiume, muro e porte, intenzioni degli avversari, carta ingrandita con glossario.
## Con finestra: godot --path digital -s res://strumenti/vetrina3.gd -- <file.png>

const Tavolo = preload("res://interfaccia/tavolo.gd")
const Regole = preload("res://nucleo/regole.gd")

func _init() -> void:
	var out: String = OS.get_cmdline_user_args()[0] if OS.get_cmdline_user_args().size() else "user://vetrina3.png"
	var t = Tavolo.new()
	t.aspetto = {"tavolo": {"colore": "#2F4A3A"}, "zone": [
		{"id": "fattoria", "tipo": "griglia", "dati": "animali", "colori": "campi", "lati": "staccionate", "colonne": 5, "righe": 3, "x": 0.22, "y": 0.25, "larghezza": 0.38, "altezza": 0.4, "colore": "#9CC47A", "colore_alterno": "#94BC72", "etichetta": "Fattoria: le staccionate chiudono i pascoli"},
		{"id": "terra", "tipo": "esagoni", "dati": "nulla", "colori": "terreni", "lati": "confini", "raggio": 2, "x": 0.22, "y": 0.72, "larghezza": 0.36, "altezza": 0.46},
		{"id": "nemici", "tipo": "luoghi", "dati": "nemici", "colonne": 3, "x": 0.62, "y": 0.2, "larghezza": 0.4, "altezza": 0.22},
		{"id": "mano", "tipo": "mano", "dati": "mani", "di": "io", "x": 0.62, "y": 0.75},
	]}
	t.size = Vector2(1600, 900)
	root.add_child(t)
	var staccionate := {}
	for l in Regole.lati_cella(0, 0) + Regole.lati_cella(1, 0):
		staccionate[l] = {"colore": "#8A5A2B"}
	staccionate.erase("v:1,0")   # le due caselle formano un unico pascolo
	var pascoli := Regole.recinti(staccionate, 5, 3)
	assert(pascoli.size() == 1 and pascoli[0].size() == 2, "un pascolo di 2 caselle")
	var l0 := Regole.lati_esagono(0, 0)
	var l1 := Regole.lati_esagono(1, -1)
	var vista := {"giocatori": [{"nome": "Anna", "colore": "#D64541"}, {"nome": "Sistema", "colore": "#3A3A3A"}], "turno": 0,
		"staccionate": staccionate, "campi": {"3,1": "#C9B07A", "4,1": "#C9B07A"},
		"animali": {"0,0": {"modello": "animale_pecora", "colore": "#F4EFE6"}, "1,0": {"modello": "animale_pecora", "colore": "#F4EFE6"}},
		"terreni": {"0,0": "#B8C97A", "1,-1": "#3E7D3A", "-1,1": "#9AA3A8", "1,0": "#E2C98A"},
		"confini": {l0[0]: {"tipo": "fiume"}, l0[1]: {"tipo": "fiume"}, l0[3]: {"tipo": "muro"}, l0[4]: {"tipo": "porta"}, l1[2]: {"tipo": "porta", "aperta": true}},
		"nemici": [{"nome": "Bandito", "testo": "vita 12", "colore": "#E9D3C9", "pezzi": [{"modello": "meeple_cappello", "colore": "#3A3A3A"}]}, {"nome": "Lupo", "testo": "vita 8", "colore": "#E9D3C9", "pezzi": [{"modello": "animale_volpe", "colore": "#6A6A6A"}]}, {"nome": "Torre", "testo": "vita 20", "colore": "#D9D2CA"}],
		"mani": [[{"stile": "due_meta", "titolo": "Lama gemella", "livello": 1, "iniziativa": 23, "sopra": "Attacco 3\
Gittata 2", "sotto": "Movimento 4\
Salta", "perdita_sotto": true, "colore": "#7D4FC4"},
			{"stile": "potenziato", "titolo": "Marcia forzata", "testo": "Movimento 2", "potenziato": "Movimento 4\
Puoi muovere attraverso le foreste", "colore_potenziato": "#2E9E5B", "di_lato": "1 movimento", "colore": "#2E6F5A", "immagine": "res://componenti/pezzi/legno_freccia.png"},
			{"stile": "avventura", "titolo": "Scudo d'ossa", "testo": "Guadagni 5 Scudo.\
Esausta.", "tipo": "Abilità", "costo": 1, "colore": "#4A6A8A"}]]}
	t.glossario = {"Scudo": "Assorbe i danni fino al tuo prossimo turno.", "Esausta": "Dopo averla giocata la carta esce dalla partita.", "Gittata": "Distanza massima del bersaglio, in esagoni."}
	t.intenzioni = [{"zona": "nemici", "indice": 0, "icona": "⚔", "testo": "12"}, {"zona": "nemici", "indice": 1, "icona": "⚔", "testo": "6 ×2"}, {"zona": "nemici", "indice": 2, "icona": "⛨", "testo": "difesa 10", "colore": "#2E6FD8"}]
	t.aggiorna(vista, [{"testo": "staccionata", "zona": "fattoria", "lato": "h:3,1"}, {"testo": "staccionata", "zona": "fattoria", "lato": "v:3,1"}], 0, true)
	for i in 5:
		await process_frame
	# il mouse sopra la seconda carta della mano: si ingrandisce con il glossario
	for e in t._posti:
		if e.has("carta") and str(e.carta.get("titolo", "")) == "Scudo d'ossa":
			var mv := InputEventMouseMotion.new()
			mv.position = (e.rect as Rect2).get_center()
			t._gui_input(mv)
	for i in 50:
		await process_frame
	root.get_texture().get_image().save_png(out)
	print("VETRINA3 ", out)
	quit(0)
