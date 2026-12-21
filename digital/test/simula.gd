extends SceneTree
## Verifica delle regole di un gioco digitale, senza finestra:
##   godot --headless --path digital -s res://test/simula.gd -- [--gioco <slug>] [--partite N] [--secondi S]
## Gioca N partite a mosse casuali e qualcuna con l'AI normale; controlla che la partita parta, che chi è di turno
## abbia sempre almeno una mossa, che ogni mossa si applichi e che la partita finisca. Ultima riga: RISULTATO {json}.

const Partita = preload("res://nucleo/partita.gd")
const IA = preload("res://nucleo/ia.gd")
const MAX_MOSSE := 3000

func _init() -> void:
	var args := OS.get_cmdline_user_args()
	var solo := ""
	var n := 30
	var secondi := 200   # tempo massimo per gioco: le partite con l'AI che non ci stanno si saltano (tempo_scaduto), non sono errori
	var senza_ai := "--senza-ai" in args   # E7: la prova rapida, solo partite a mosse casuali (le 3 con l'AI costano ~2,5 minuti)
	for i in args.size():
		if args[i] == "--gioco" and i + 1 < args.size():
			solo = args[i + 1]
		elif args[i] == "--partite" and i + 1 < args.size():
			n = int(args[i + 1])
		elif args[i] == "--secondi" and i + 1 < args.size():
			secondi = int(args[i + 1])
	var giochi := []
	for d in DirAccess.get_directories_at("res://giochi"):
		if solo == "" or d == solo:
			giochi.append(d)
	var risultato := {}
	for gid in giochi:
		risultato[gid] = _verifica(gid, n, senza_ai, secondi)
		print("%s: %s" % [gid, JSON.stringify(risultato[gid])])
	print("RISULTATO " + JSON.stringify(risultato))
	quit(0 if risultato.values().all(func(r): return r.errori.is_empty()) else 1)

func _verifica(gid: String, n: int, senza_ai := false, secondi := 200) -> Dictionary:
	var fine_ms := Time.get_ticks_msec() + secondi * 1000
	var out := {"partite": 0, "finite": 0, "mosse_medie": 0.0, "vittorie": {}, "errori": []}
	var percorso := "res://giochi/%s/regole.gd" % gid
	if not ResourceLoader.exists(percorso):
		out.errori.append("manca regole.gd")
		return out
	var script = load(percorso)
	if script == null or not script.can_instantiate():
		out.errori.append("regole.gd non si carica: controlla gli errori di sintassi")
		return out
	var regole = script.new()
	var info: Dictionary = regole.info()
	var ng := int(info.get("giocatori", {}).get("min", 2))
	var ng_max := mini(6, int(info.get("giocatori", {}).get("max", ng)))
	if not FileAccess.file_exists("res://giochi/%s/aspetto.json" % gid):
		out.errori.append("manca aspetto.json")
	elif JSON.parse_string(FileAccess.get_file_as_string("res://giochi/%s/aspetto.json" % gid)) == null:
		out.errori.append("aspetto.json non è un JSON valido")
	var totale := 0
	for k in n + 6:
		var giocatori := []
		for g in (ng_max if k >= n + 3 else ng):   # le ultime 3 con il massimo dei giocatori (fino a 6)
			giocatori.append({"nome": "G%d" % (g + 1), "colore": "#888888"})
		var p = Partita.new(regole, giocatori, 1000 + k)
		var ai := k >= n and k < n + 3 and not senza_ai   # 3 con l'AI normale
		if ai and out.has("tempo_scaduto"):
			continue
		var passi := 0
		var scaduta := false
		while not p.finita() and passi < MAX_MOSSE:
			if ai and Time.get_ticks_msec() > fine_ms:
				scaduta = true
				out.tempo_scaduto = true
				break
			var chi: int = p.di_turno()
			if bool(info.get("tempo_reale", false)):
				# senza turni: muove a caso uno di quelli che hanno mosse
				var con := range(ng if k < n + 3 else ng_max).filter(func(g): return not regole.mosse(p.stato, g).is_empty())
				chi = con[p.rng.randi() % con.size()] if not con.is_empty() else chi
			var legali: Array = regole.mosse(p.stato, chi) if not p.finita() else []
			if legali.is_empty():
				out.errori.append("partita %d: il giocatore %d è di turno ma non ha mosse (passo %d)" % [k, chi, passi])
				break
			for m in legali:
				if not m.has("testo"):
					out.errori.append("mossa senza testo: %s" % JSON.stringify(m))
					return out
			var m: Dictionary = IA.scegli(regole, p.stato, chi, "normale", p.rng, 200) if ai else legali[p.rng.randi() % legali.size()]
			if not p.gioca(m, [], chi):
				out.errori.append("partita %d: mossa rifiutata %s" % [k, JSON.stringify(m)])
				break
			passi += 1
		if scaduta:
			continue
		out.partite += 1
		totale += passi
		if p.finita():
			out.finite += 1
			var w: int = regole.vincitore(p.stato)
			out.vittorie[str(w)] = int(out.vittorie.get(str(w), 0)) + 1
		elif passi >= MAX_MOSSE:
			out.errori.append("partita %d: non finisce dopo %d mosse" % [k, MAX_MOSSE])
		if out.errori.size() > 5:
			break
		var v: Dictionary = regole.vista(p.stato, 0)
		if v.is_empty():
			out.errori.append("vista vuota")
	out.mosse_medie = snappedf(float(totale) / maxi(1, out.partite), 0.1)
	return out
