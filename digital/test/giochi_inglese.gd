extends SceneTree
## I testi dei giochi d'esempio in inglese: gioca a caso ogni gioco, traduce tutto quello che il tavolo scrive come fa chi gioca
## (Lingua.g e Lingua.vista) e lo stampa, un testo per riga. Cosa è rimasto in italiano lo cerca dashboard/test.mjs.
## Uso: godot --headless --path digital -s res://test/giochi_inglese.gd -- <gioco> …

const Partita = preload("res://nucleo/partita.gd")
const Lingua = preload("res://interfaccia/lingua.gd")
var visti := {}

func _metti(s) -> void:
	if s is String and s != "":
		visti[RegEx.create_from_string("\\d+").sub(s, "0", true)] = true

func _metti_vista(x, campo := "") -> void:
	if x is Dictionary:
		for k in x:
			if not str(k) in ["giocatori", "log", "_it"]:
				_metti_vista(x[k], str(k))
	elif x is Array:
		for y in x:
			_metti_vista(y, campo)
	elif campo in Lingua.CAMPI:
		_metti(x)

func _init() -> void:
	Lingua.codice = "en"
	for gioco in OS.get_cmdline_user_args():
		visti = {}
		var r = load("res://giochi/%s/regole.gd" % gioco).new()
		var info: Dictionary = r.info()
		Lingua.imposta_gioco(r.inglese(), info)
		for k in ["nome", "descrizione", "regole_brevi"]:
			_metti(info.get(k + "_en", info.get(k, "")))
		for p in r.tutorial():
			_metti(Lingua.g(str(p.testo)))
		var aspetto: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://giochi/%s/aspetto.json" % gioco))
		for z in aspetto.get("zone", r.zone_caselle(aspetto) if r.has_method("zone_caselle") else []):
			for k in ["etichetta", "titolo"]:
				_metti(Lingua.g(str(z.get(k, ""))))
		for k in aspetto.get("risorse", {}):
			var d = aspetto.risorse[k]
			_metti(Lingua.g(str(d.get("etichetta", k) if d is Dictionary else k)))
		for giro in 4:
			_gioca(r, info, giro)
		for s in visti:
			print("TESTO\t%s\t%s" % [gioco, JSON.stringify(s)])
	print("GIOCHI IN INGLESE FINE")
	quit()

func _gioca(r, info: Dictionary, giro: int) -> void:
	var n := int(info.giocatori.min) if giro % 2 == 0 else mini(5, int(info.giocatori.max))
	var p = Partita.new(r, range(n).map(func(i): return {"nome": "You" if i == 0 else "AI %d" % i, "colore": "#888888"}), 77 + giro)
	var rng := RandomNumberGenerator.new()
	rng.seed = giro
	for passo in 400:
		if p.finita():
			break
		var g: int = p.di_turno()
		var mosse: Array = p.mosse(g)
		for h in n:
			if mosse.is_empty():
				g = h
				mosse = p.mosse(h)
		if mosse.is_empty():
			break
		for m in mosse:
			_metti(Lingua.g(str(m.get("testo", ""))))
			_metti(Lingua.g(str(m.get("sovrimpressione", ""))))
		if passo % 10 == 0:
			_tavolo(r, p, n)
		p.gioca(mosse[rng.randi() % mosse.size()], [], g if info.get("tempo_reale", false) else -1)
	_tavolo(r, p, n)
	for l in p.stato.get("log", []):
		_metti(Lingua.g(str(l)))

func _tavolo(r, p, n: int) -> void:
	for h in n:
		_metti_vista(Lingua.vista(r.vista(p.stato, h)))
		for q in r.riepilogo(p.stato, h) + r.effetti(p.stato, h):
			for k in ["testo", "valore", "durata"]:
				_metti(Lingua.g(str(q.get(k, ""))))
