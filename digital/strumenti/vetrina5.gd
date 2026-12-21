extends SceneTree
## Vetrina dei pacchetti 10-17: rete con costi e posti (Power Grid, Brass), righe di lunghezza diversa e numeri sugli
## esagoni, livelli impilati (Santorini), diagonale di rendita e bonus, luoghi a più lavoratori, plancia a sezioni,
## mappa di carte e soglie (Arkham), carte centrale e bordi con ventaglio (Power Grid, Innovation), paesi e tiro alla
## fune (Twilight Struggle), quadrante (Wavelength), elementi (Gloomhaven), sistemi (Cosmic Encounter).
##   godot --path digital -s res://strumenti/vetrina5.gd -- <cartella>   (oppure -- --scrivi: riscrive componenti/tavoli/)

const Tavolo = preload("res://interfaccia/tavolo.gd")
const Regole = preload("res://nucleo/regole.gd")
const Stile = preload("res://interfaccia/stile.gd")
const Catalogo = preload("res://strumenti/catalogo.gd")
var _risorse_base := {}
var _anteprime := {}

func _scatto(zone: Array, vista: Dictionary, file: String, legali: Array = []) -> void:
	# il tema dell'anteprima (temi/anteprime.json, richiesta 7), come in catalogo.gd
	Catalogo.con_tema(_anteprime.get("tavoli", {}).get(file.get_file().get_basename()), zone, vista, _risorse_base, file.get_file().get_basename())
	var t = Tavolo.new()
	t.aspetto = {"tavolo": {"colore": "#2F4A3A"}, "zone": zone}
	t.size = Vector2(1600, 900)
	t.nomi = ["Anna", "Bruno", "Carla", "Dario"]
	root.add_child(t)
	vista["giocatori"] = [{"nome": "Anna", "colore": "#D64541"}, {"nome": "Bruno", "colore": "#2E6FD8"}, {"nome": "Carla", "colore": "#2E9E5B"}, {"nome": "Dario", "colore": "#F2C232"}]
	vista["turno"] = 0
	t.aggiorna(vista, legali, 0, not legali.is_empty())
	t._p = 1.0
	for i in 6:
		await process_frame
	root.get_texture().get_image().save_png(file)
	t.queue_free()
	await process_frame

func _init() -> void:
	var args := OS.get_cmdline_user_args()
	if args.is_empty():   # nel repo solo se lo chiedi
		print("Indica la cartella di uscita, o -- --scrivi per riscrivere componenti/tavoli/")
		quit(2)
		return
	var dir: String = "res://componenti/tavoli" if args[0] == "--scrivi" else args[0]
	Stile.risorse = {"carbone": {"colore": "#3A3A3A", "forma": "cubo"}, "petrolio": {"colore": "#5A3A2A", "forma": "goccia"}, "legno": {"colore": "#A0652E", "forma": "tronco"}, "pietra": {"colore": "#A7AFB5", "forma": "gemma"}, "monete": {"colore": "#D9B44A", "forma": "moneta"}}
	_risorse_base = Stile.risorse.duplicate(true)
	if FileAccess.file_exists("res://temi/anteprime.json"):
		_anteprime = JSON.parse_string(FileAccess.get_file_as_string("res://temi/anteprime.json"))
	# 1 · reti di città: Power Grid e Brass
	await _scatto([{"id": "pg", "tipo": "mappa", "dati": "pg", "x": 0.27, "y": 0.5, "larghezza": 0.48, "altezza": 0.8, "colore": "#CFC6A8"},
		{"id": "br", "tipo": "mappa", "dati": "br", "stile": "antica", "x": 0.75, "y": 0.5, "larghezza": 0.46, "altezza": 0.8}],
		{"pg": {"nodi": [{"nome": "Arco", "x": 0.15, "y": 0.2, "posti_citta": [10, 15, 20], "occupanti": [0]}, {"nome": "Borgo", "x": 0.75, "y": 0.25, "posti_citta": [10, 15, 20], "occupanti": [1, 0]}, {"nome": "Cava", "x": 0.4, "y": 0.75, "posti_citta": [10, 15, 20]}],
			"tratte": [{"da": 0, "a": 1, "costo": 12}, {"da": 1, "a": 2, "costo": 8}, {"da": 0, "a": 2, "costo": 15}]},
		"br": {"nodi": [{"nome": "Molino", "x": 0.2, "y": 0.25, "spazi": [{"icone": ["⚙", "☁"]}, {"icone": ["★"], "pezzo": {"forma": "cubo", "giocatore": 0}}]}, {"nome": "Ponte", "x": 0.8, "y": 0.3, "spazi": [{"icone": ["⚙"]}]}, {"nome": "Fonderia", "x": 0.45, "y": 0.78, "spazi": [{"icone": ["☁", "★"]}, {"icone": ["⚙"]}]}],
			"tratte": [{"da": 0, "a": 1, "tipo": "canale", "giocatore": 1}, {"da": 1, "a": 2, "tipo": "ferrovia"}, {"da": 0, "a": 2, "tipo": "entrambi"}]}}, dir + "/rete_costi.png")
	# 2 · griglie con vincoli: Azul, Welcome To, Castles of Burgundy, Santorini
	var colori_muro := {}
	var cm := ["#2E6FD8", "#F2C232", "#C0392B", "#3A3A3A", "#5FD3E0"]
	for y in 5:
		for x in 5:
			colori_muro["%d,%d" % [x, y]] = Color(cm[(x - y + 5) % 5]).lerp(Color.WHITE, 0.55).to_html()
	await _scatto([{"id": "righe", "tipo": "griglia", "dati": "r", "colonne": 5, "righe": 5, "lunghezze": [1, 2, 3, 4, 5], "allinea": "destra", "x": 0.12, "y": 0.3, "larghezza": 0.2, "altezza": 0.38, "colore": "#E9DCC0", "colore_alterno": "#E9DCC0", "etichetta": "Righe a scala"},
		{"id": "muro", "tipo": "griglia", "dati": "m", "colori": "cm", "colonne": 5, "righe": 5, "x": 0.32, "y": 0.3, "larghezza": 0.18, "altezza": 0.38, "etichetta": "Muro"},
		{"id": "via", "tipo": "griglia", "dati": "w", "colonne": 12, "righe": 3, "lunghezze": [10, 11, 12], "x": 0.22, "y": 0.78, "larghezza": 0.4, "altezza": 0.2, "colore": "#F4EFE6", "colore_alterno": "#EDE6D8", "etichetta": "Righe di lunghezza diversa"},
		{"id": "castello", "tipo": "esagoni", "dati": "c", "colori": "cc", "valori": "cv", "raggio": 2, "x": 0.62, "y": 0.32, "larghezza": 0.24, "altezza": 0.5},
		{"id": "isola", "tipo": "griglia", "dati": "s", "colonne": 5, "righe": 5, "x": 0.87, "y": 0.32, "larghezza": 0.22, "altezza": 0.42, "colore": "#9CC47A", "colore_alterno": "#94BC72", "etichetta": "Livelli"},
		{"id": "fattoria", "tipo": "griglia", "dati": "f", "valori": "fv", "diagonale": "fd", "bonus": "fb", "colonne": 6, "righe": 5, "x": 0.72, "y": 0.8, "larghezza": 0.26, "altezza": 0.3}],
		{"r": {"4,0": {"forma": "cubo", "colore": "#2E6FD8"}, "3,1": {"forma": "cubo", "colore": "#C0392B"}, "4,1": {"forma": "cubo", "colore": "#C0392B"}}, "cm": colori_muro, "m": {"0,0": {"forma": "cubo", "colore": "#2E6FD8"}},
		"w": {"0,0": {"tipo": "tessera", "colore": "#F4EFE6", "testo": "3"}, "1,0": {"tipo": "tessera", "colore": "#F4EFE6", "testo": "7"}, "0,2": {"tipo": "tessera", "colore": "#F4EFE6", "testo": "1"}},
		"cc": {"0,0": "#8FB070", "1,0": "#4A90C2", "0,1": "#E2C46A", "-1,1": "#C0392B", "1,-1": "#9AA3A8", "-1,0": "#7D4FC4", "0,-1": "#8FB070", "2,-1": "#4A90C2", "-2,1": "#E2C46A"}, "cv": {"0,0": "3", "1,0": "5", "0,1": "1", "-1,1": "6", "1,-1": "2", "-1,0": "4", "0,-1": "6", "2,-1": "1", "-2,1": "5"}, "c": {"1,0": {"forma": "esagono", "colore": "#4A90C2"}},
		"s": {"1,1": {"livelli": 1}, "2,1": {"livelli": 2, "sopra": {"modello": "meeple_classico", "giocatore": 0}}, "3,2": {"livelli": 3, "cupola": true}, "1,3": {"livelli": 3, "sopra": {"modello": "meeple_classico", "giocatore": 1}}},
		"fv": {"2,1": "-1", "4,3": "-2", "1,3": "-1"}, "fd": [{"cella": "0,4", "valore": 1}, {"cella": "1,3", "valore": 2}, {"cella": "2,2", "valore": 3}, {"cella": "3,1", "valore": 4}],
		"fb": {"3,3": "◆", "5,1": "★"}, "f": {"0,4": {"tipo": "tessera", "colore": "#C98A6A"}, "1,4": {"tipo": "tessera", "colore": "#C98A6A"}, "3,2": {"tipo": "tessera", "colore": "#E2B84A"}, "2,3": {"tipo": "tessera", "colore": "#E2B84A"}, "4,3": {"tipo": "tessera", "colore": "#E2B84A"}, "3,4": {"tipo": "tessera", "colore": "#E2B84A"}}}, dir + "/griglie_vincoli.png")
	# 3 · luoghi a più lavoratori, plancia a sezioni
	await _scatto([{"id": "odino", "tipo": "luoghi", "dati": "l", "colonne": 4, "x": 0.5, "y": 0.24, "larghezza": 0.9, "altezza": 0.38},
		{"id": "pl", "tipo": "plancia", "dati": "pl", "di": "io", "stile": "colonia", "x": 0.5, "y": 0.74, "larghezza": 0.9, "altezza": 0.44}],
		{"l": [{"nome": "Caccia", "premio": {"legno": 1}, "posti": 1, "richiede": 1, "colore": "#CFE3B4"}, {"nome": "Commercio", "premio": {"monete": 3}, "posti": 2, "richiede": 2, "colore": "#F2E2C0", "pezzi": [{"modello": "meeple_classico", "giocatore": 0}, {"modello": "meeple_classico", "giocatore": 0}]}, {"nome": "Spedizione", "premio": {"pietra": 2}, "posti": 3, "richiede": 3, "colore": "#CFE0F0"}, {"nome": "Razzia", "testo": "Tira il d12", "posti": 4, "richiede": 4, "colore": "#E9C9C2"}],
		"pl": [{"titolo": "Fazione del Nord", "risorse": {"monete": 7, "pietra": 2}, "punti": 18, "sezioni": [
			{"titolo": "Muovi", "sopra": {"testo": "Muovi 2 unità", "premio": {"monete": 1}}, "sotto": {"testo": "Migliora", "costo": {"pietra": 3}, "premio": {"monete": 2}}, "pezzi_sopra": [{"forma": "cubo", "giocatore": 0}]},
			{"titolo": "Commercia", "sopra": {"testo": "Prendi 2 risorse", "premio": {"legno": 2}}, "sotto": {"testo": "Schiera", "costo": {"pietra": 2}, "premio": {"monete": 1}}, "bloccata": true},
			{"titolo": "Produci", "sopra": {"testo": "Produci in 2 territori"}, "sotto": {"testo": "Costruisci", "costo": {"legno": 3}, "premio": {"monete": 2}}},
			{"titolo": "Rinforza", "sopra": {"testo": "Paga 1: carta potere"}, "sotto": {"testo": "Arruola", "costo": {"legno": 2}, "premio": {"monete": 3}}}]}]}, dir + "/luoghi_sezioni.png", [{"testo": "x", "zona": "pl", "azione": 2}, {"testo": "y", "zona": "pl", "slot": "2,sotto"}])
	# 4 · Arkham: luoghi-carta e soglie; Power Grid e Innovation: carte e ventaglio
	var inno := func(t: String, col: String, ic: Dictionary): return {"titolo": t, "colore": col, "icone": ic, "eta": 1, "testo": "Pesca e conserva una carta di età 1."}
	await _scatto([{"id": "luoghi", "tipo": "mappa", "dati": "m", "stile": "carte", "vagone": 0.1, "x": 0.25, "y": 0.42, "larghezza": 0.46, "altezza": 0.72, "colore": "#3A3E44"},
		{"id": "atto", "tipo": "fila", "dati": "ap", "soglie": "so", "scala": 0.8, "x": 0.25, "y": 0.86},
		{"id": "centrali", "tipo": "fila", "dati": "ce", "scala": 0.8, "x": 0.73, "y": 0.18},
		{"id": "pile", "tipo": "ventaglio", "dati": "pi", "scala": 0.75, "x": 0.73, "y": 0.68}],
		{"m": {"nodi": [{"nome": "Studio", "x": 0.2, "y": 0.25, "simbolo": "◆", "indizi": 2, "oscurita": 3, "colore": "#4A6A5A", "pezzi": [{"modello": "meeple_cappello", "giocatore": 0}]}, {"nome": "Corridoio", "x": 0.6, "y": 0.2, "simbolo": "●", "indizi": 1, "oscurita": 2, "colore": "#5A4A6A"}, {"x": 0.4, "y": 0.7, "simbolo": "▲", "coperto": true}, {"x": 0.85, "y": 0.65, "simbolo": "■", "coperto": true}],
			"tratte": [{"da": 0, "a": 1}, {"da": 1, "a": 2}, {"da": 1, "a": 3}]},
		"ap": [{"titolo": "Atto 1", "testo": "Indaga lo studio", "colore": "#2E6F5A", "stile": "minimale"}, {"titolo": "Piano 1", "testo": "Il buio avanza", "colore": "#6A2E3A", "stile": "minimale"}], "so": [[3, 8], [4, 6]],
		"ce": [{"stile": "centrale", "numero": 13, "consumo": {"carbone": 2}, "resa": 3, "colore": "#8A5A3A", "immagine": "res://componenti/pezzi/legno_ingranaggio.png"}, {"stile": "centrale", "numero": 21, "consumo": {"petrolio": 2}, "resa": 4, "colore": "#3A3A3A", "immagine": "res://componenti/pezzi/legno_barile.png"}, {"stile": "centrale", "numero": 27, "resa": 3, "colore": "#2E9E5B", "immagine": "res://componenti/pezzi/legno_fulmine.png"}],
		"pi": [{"verso": "destra", "carte": [inno.call("Ruota", "#2E9E5B", {"as": "♜", "bs": "♛", "bc": "", "bd": "♜"}), inno.call("Vela", "#2E9E5B", {"as": "♛", "bs": "♛", "bc": "♜", "bd": ""})]}, {"verso": "su", "carte": [inno.call("Ceramica", "#2E6FD8", {"as": "", "bs": "♜", "bc": "♜", "bd": "♛"}), inno.call("Scrittura", "#2E6FD8", {"as": "♣", "bs": "♣", "bc": "♛", "bd": ""}), inno.call("Lavorazione", "#2E6FD8", {"as": "♜", "bs": "", "bc": "♛", "bd": "♜"})]}, {"verso": "", "carte": [inno.call("Misticismo", "#7D4FC4", {"as": "♣", "bs": "", "bc": "♣", "bd": "♛"})]}]}, dir + "/carte_mappe.png")
	# 5 · Twilight Struggle, Wavelength, Gloomhaven, Cosmic Encounter
	await _scatto([{"id": "europa", "tipo": "mappa", "dati": "m", "stile": "paesi", "vagone": 0.08, "x": 0.25, "y": 0.3, "larghezza": 0.46, "altezza": 0.5, "colore": "#9CB8C9"},
		{"id": "punti", "tipo": "tracciato", "forma": "fune", "dati": "pu", "caselle": 21, "inizio": -10, "x": 0.25, "y": 0.66, "larghezza": 0.46, "altezza": 0.06, "etichetta": "Punti: tiro alla fune"},
		{"id": "onda", "tipo": "quadrante", "dati": "q", "x": 0.25, "y": 0.83, "larghezza": 0.28, "altezza": 0.16},
		{"id": "el", "tipo": "elementi", "dati": "e", "x": 0.73, "y": 0.08, "dimensione": 0.03},
		{"id": "cosmo", "tipo": "sistemi", "dati": "co", "x": 0.73, "y": 0.56, "larghezza": 0.5, "altezza": 0.8}],
		{"m": {"nodi": [{"nome": "Francia", "x": 0.15, "y": 0.6, "stabilita": 3, "influenza": [1, 4], "chiave": true}, {"nome": "Germania O.", "x": 0.4, "y": 0.35, "stabilita": 4, "influenza": [0, 0], "chiave": true}, {"nome": "Polonia", "x": 0.7, "y": 0.3, "stabilita": 3, "influenza": [4, 0], "chiave": true}, {"nome": "Austria", "x": 0.55, "y": 0.7, "stabilita": 4, "influenza": [1, 2]}],
			"tratte": [{"da": 0, "a": 1}, {"da": 1, "a": 2}, {"da": 1, "a": 3}, {"da": 2, "a": 3}]},
		"pu": [13, null], "q": {"sinistra": "freddo", "destra": "caldo", "bersaglio": 120, "lancetta": 105},
		"e": {"fuoco": 2, "ghiaccio": 1, "aria": 0, "terra": 2, "luce": 0, "buio": 1},
		"co": {"sistemi": [[{"navi": {"0": 4}}, {"navi": {"0": 2}}, {"navi": {"0": 4, "2": 1}}, {"navi": {"0": 3}}, {"navi": {}}], [{"navi": {"1": 4}}, {"navi": {"1": 4}}, {"navi": {"1": 1}}, {"navi": {"1": 4}}, {"navi": {"1": 4}}], [{"navi": {"2": 4}}, {"navi": {"2": 3}}, {"navi": {"2": 4}}, {"navi": {"2": 2, "0": 1}}, {"navi": {"2": 4}}]],
			"warp": {"0": 2, "1": 3}, "cono": {"verso": [1, 2], "navi": {"0": 3, "2": 1}}}}, dir + "/giochi_unici.png", [{"testo": "lancetta", "zona": "onda", "angolo": true}])
	print("VETRINA5 OK")
	quit(0)
