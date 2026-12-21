extends SceneTree
## M72.2: i problemi del tavolo vero, misurati su partite simulate (AI contro AI). Nomi, secondi per operazione e soglie
## stanno in res://tavolo-vero.json (dalla guida conoscenza/problemi-tavolo-reale.md, M72.1); qui solo le misure, le soglie le
## applica la dashboard. Una misura che il gioco non permette di calcolare vale null («Non misurabile»).
##   godot --headless --path digital -s res://strumenti/tavolo_vero.gd -- --gioco <slug> [--partite 12] [--livello normale]
##        [--tempo 40] [--seme 9100] [--giocatori 3]
## Ultima riga: TAVOLO {"partite", "giocatori", "misure": {nome: valore o null}, "durata_min", "turno_sec"}.
##   lanci_totali              mosse dopo cui cambiano i dadi (o «Tira…/Lancia i dadi»), a partita
##   quota_lanci_senza_scelta  lanci obbligati (unica mossa) seguiti da nessuna scelta dello stesso giocatore
##   ripetizioni_consecutive   la serie più lunga della stessa azione dello stesso giocatore
##   attesa_stimata            minuti fra due turni dello stesso giocatore (somma dei turni altrui, secondi per mossa dal file)
##   opzioni_legali_per_turno  mediana delle mosse possibili alle decisioni vere (almeno 2)
##   operazioni_upkeep_round   valori dello stato cambiati dalla mossa che chiude il round, oltre a quelli di una mossa normale
##   voci_conteggio            regole.voci_punteggio().size(), se il gioco la dichiara
##   effetti_a_memoria         regole.effetti_a_memoria(stato, g), se il gioco la dichiara (picco mediano)
## shortcut: l'upkeep è contato sui valori dello stato, non sui gesti veri; un gioco che lo dichiara (regole.upkeep) andrà letto da lì.

const Partita = preload("res://nucleo/partita.gd")
const IA = preload("res://nucleo/ia.gd")
const MAX_MOSSE := 3000
const ROUND := ["round", "round_di", "stagione"]

func _init() -> void:
	var cfg: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://tavolo-vero.json"))
	var o := {"gioco": "", "partite": str(cfg.get("partite", 12)), "livello": "normale", "tempo": "40", "seme": "9100", "giocatori": ""}
	var args := OS.get_cmdline_user_args()
	for i in args.size() - 1:
		if args[i].begins_with("--") and o.has(args[i].substr(2)):
			o[args[i].substr(2)] = args[i + 1]
	var script = load("res://giochi/%s/regole.gd" % o.gioco)
	if script == null:
		print("TAVOLO ", JSON.stringify({"ok": false, "errore": "gioco non trovato"}))
		quit(1)
		return
	print("TAVOLO ", JSON.stringify(misura(script, cfg, int(o.partite), o.livello, int(o.tempo), int(o.seme), int(o.giocatori) if o.giocatori != "" else 0)))
	quit()

static func misura(script, cfg: Dictionary, n: int, livello: String, tempo: int, seme: int, n_gioc := 0) -> Dictionary:
	var info: Dictionary = script.new().info() if script.new().has_method("info") else {}
	var gi: Dictionary = info.get("giocatori", {"min": 2, "max": 4}) if info.get("giocatori") is Dictionary else {"min": 2, "max": 4}
	var k := n_gioc if n_gioc > 0 else clampi(3, int(gi.get("min", 2)), int(gi.get("max", 4)))   # le soglie della guida sono per 3-4 giocatori
	var per := {}
	var durate := []
	var turni := []
	for x in n:
		var r := _una(script, cfg, k, livello, tempo, seme + x)
		if r.is_empty():
			continue
		for m in r.misure:
			if r.misure[m] != null:
				per[m] = per.get(m, []) + [float(r.misure[m])]
			elif not per.has(m):
				per[m] = []
		durate.append(float(r.durata_min))
		turni.append(float(r.turno_sec))
	var misure := {}
	for m in per:
		misure[m] = _mediana(per[m]) if not per[m].is_empty() else null
	return {"ok": not durate.is_empty(), "partite": durate.size(), "giocatori": k, "livello": livello, "misure": misure,
		"durata_min": _mediana(durate), "turno_sec": _mediana(turni)}

## Una partita simulata e le sue misure.
static func _una(script, cfg: Dictionary, k: int, livello: String, tempo: int, seme: int) -> Dictionary:
	var regole = script.new()
	var gioc := []
	for i in k:
		gioc.append({"nome": "G%d" % (i + 1), "colore": "#888888"})
	var p = Partita.new(regole, gioc, seme)
	var sec: Dictionary = cfg.get("secondi", {})
	var soglie: Dictionary = cfg.get("opzioni", {"semplice": 3, "media": 8})
	var mosse := []   # {g, n, tipo, lancio, round, foglie, sec}
	var effetti := []
	while not p.finita() and mosse.size() < MAX_MOSSE:
		var g: int = p.di_turno()
		var legali: Array = p.mosse(g)
		if legali.is_empty():
			break
		var m: Dictionary = IA.scegli(regole, p.stato, g, livello, p.rng, tempo)
		var prima: Dictionary = p.stato.duplicate(true)
		if m.is_empty() or not p.gioca(m):
			break
		var testo := str(m.get("testo", ""))
		var lancio: bool = (prima.has("dadi") and str(prima.dadi) != str(p.stato.get("dadi"))) or testo.to_lower().begins_with("tira") or testo.to_lower().begins_with("lancia i dad")
		var nl := legali.size()
		var s: float = float(sec.get("lancio", 5)) if lancio else float(sec.get("forzata", 3)) if nl <= 1 else float(sec.get("semplice", 10)) if nl <= int(soglie.semplice) else float(sec.get("media", 25)) if nl <= int(soglie.media) else float(sec.get("complessa", 60))
		mosse.append({"g": g, "n": nl, "tipo": testo.split(" ")[0], "lancio": lancio, "round": _round(prima) != _round(p.stato) and _round(prima) != null, "foglie": _foglie(prima, p.stato, 0), "sec": s})
		if regole.has_method("effetti_a_memoria"):
			effetti.append(float(regole.effetti_a_memoria(p.stato, g)))
	if mosse.is_empty():
		return {}
	# lanci e lanci senza scelta
	var lanci := 0
	var senza := 0
	for i in mosse.size():
		if not mosse[i].lancio:
			continue
		lanci += 1
		var dopo_scelta: bool = i + 1 < mosse.size() and mosse[i + 1].g == mosse[i].g and mosse[i + 1].n > 1
		if mosse[i].n <= 1 and not dopo_scelta:
			senza += 1
	# la serie più lunga della stessa azione dello stesso giocatore (i lanci obbligati contano come azioni)
	var serie := 1
	var cur := 1
	for i in range(1, mosse.size()):
		cur = cur + 1 if mosse[i].g == mosse[i - 1].g and mosse[i].tipo == mosse[i - 1].tipo and mosse[i].tipo != "" else 1
		serie = maxi(serie, cur)
	# turni (mosse di fila dello stesso giocatore) e attesa fra due turni dello stesso giocatore
	var t_turni := []   # [g, secondi]
	for x in mosse:
		if t_turni.is_empty() or t_turni[-1][0] != x.g:
			t_turni.append([x.g, 0.0])
		t_turni[-1][1] += float(x.sec)
	var attese := []
	var ultimo := {}
	for i in t_turni.size():
		var g: int = t_turni[i][0]
		if ultimo.has(g):
			var s := 0.0
			for j in range(int(ultimo[g]) + 1, i):
				s += float(t_turni[j][1])
			attese.append(s)
		ultimo[g] = i
	var opzioni := []
	var normali := []
	var giri := []
	for x in mosse:
		if x.n > 1:
			opzioni.append(float(x.n))
		(giri if x.round else normali).append(float(x.foglie))
	var upkeep = null
	if not giri.is_empty():
		upkeep = maxf(0.0, _mediana(giri) - _mediana(normali))
	var voci = regole.voci_punteggio().size() if regole.has_method("voci_punteggio") else null
	var tot := 0.0
	for x in t_turni:
		tot += float(x[1])
	if voci != null:
		tot += float(voci) * float(sec.get("voce_conteggio", 20)) * gioc.size()
	return {"misure": {
		"lanci_totali": lanci,
		"quota_lanci_senza_scelta": float(senza) / lanci if lanci > 0 else null,
		"ripetizioni_consecutive": serie,
		"attesa_stimata": _mediana(attese) / 60.0 if not attese.is_empty() else null,
		"opzioni_legali_per_turno": _mediana(opzioni) if not opzioni.is_empty() else null,
		"operazioni_upkeep_round": upkeep,
		"voci_conteggio": voci,
		"effetti_a_memoria": effetti.max() if not effetti.is_empty() else null,
	}, "durata_min": tot / 60.0, "turno_sec": _mediana(t_turni.map(func(x): return float(x[1])))}

static func _round(s: Dictionary):
	for k in ROUND:
		if s.get(k) is int or s.get(k) is float:
			return int(s[k])
	return null

## Quanti valori (foglie) sono diversi fra due stati; i log di testo non contano.
static func _foglie(a, b, prof: int) -> int:
	if prof > 6:
		return 0 if str(a) == str(b) else 1
	if a is Dictionary and b is Dictionary:
		var n := 0
		for k in a:
			if k == "log":
				continue
			n += _foglie(a[k], b.get(k), prof + 1)
		for k in b:
			if not a.has(k) and k != "log":
				n += 1
		return n
	if a is Array and b is Array:
		var n := absi(a.size() - b.size())
		for i in mini(a.size(), b.size()):
			n += _foglie(a[i], b[i], prof + 1)
		return n
	return 0 if typeof(a) == typeof(b) and a == b else 1

static func _mediana(v: Array) -> float:
	if v.is_empty():
		return 0.0
	var s := v.duplicate()
	s.sort()
	var m := s.size() / 2
	return float(s[m]) if s.size() % 2 == 1 else (float(s[m - 1]) + float(s[m])) / 2.0
