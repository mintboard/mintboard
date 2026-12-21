extends SceneTree
## M68.3: il rapporto di una partita archiviata (M66.1), in tre blocchi: dove l'AI ha sbagliato, cosa poteva fare
## meglio, quali strategie hanno funzionato. Rigioca la partita e per ogni mossa delle AI guarda:
##   errori · punti persi con la mossa, risorse non spese a fine partita, gli errori che il gioco dichiara con
##            regole.errori(prima, mossa, dopo, g) -> Array[String] (facoltativo)
##   meglio · la mossa che avrebbe scelto il Difficile, se le simulazioni (stessi semi) la danno chiaramente migliore
##   strategie · per chi ha vinto e per il designer: l'archetipo del gioco cresciuto di più (regole.strategie), se no
##            il tipo di mossa che ha portato più punti
##   godot --headless --path digital -s res://strumenti/rapporto.gd -- --gioco <slug> --file <partita.json> [--tempo 80]
## Ultima riga: RAPPORTO {"errori": [{turno, mossa, chi, testo}], "meglio": [...], "strategie": [...], "mosse", "ok"}.

const Partita = preload("res://nucleo/partita.gd")
const IA = preload("res://nucleo/ia.gd")
const PROVE := 6   # simulazioni per confrontare la mossa fatta e quella del Difficile
const SOGLIA := 0.3   # quanto meglio (in parte dell'ampiezza dei valori) deve andare la mossa del Difficile

func _init() -> void:
	var o := {"gioco": "", "file": "", "tempo": "80"}
	var args := OS.get_cmdline_user_args()
	for i in args.size() - 1:
		if args[i].begins_with("--") and o.has(args[i].substr(2)):
			o[args[i].substr(2)] = args[i + 1]
	var d = JSON.parse_string(FileAccess.get_file_as_string(o.file))
	var script = load("res://giochi/%s/regole.gd" % o.gioco)
	if not (d is Dictionary) or script == null:
		print("RAPPORTO ", JSON.stringify({"ok": false, "errore": "partita o regole non trovate"}))
		quit(1)
		return
	print("RAPPORTO ", JSON.stringify(analizza(script, d, int(o.tempo))))
	quit()

static func analizza(script, d: Dictionary, tempo: int) -> Dictionary:
	var regole = script.new()
	var posti: Array = d.get("cfg", {}).get("posti", [])
	var nomi := []
	for i in posti.size():
		nomi.append("Tu" if posti[i].get("tipo", "") == "umano" else str(posti[i].get("nome", "AI %d" % i)))
	var gioc := nomi.map(func(n): return {"nome": n, "colore": "#888888"})
	var p = Partita.new(regole, gioc, int(d.seme))
	var caso: Array = d.get("caso", [])
	var errori := []
	var meglio := []
	var resa := []   # per giocatore: {tipo di mossa: [punti, mosse, primo turno]}
	for i in gioc.size():
		resa.append({})
	var strat_inizio := _strategie(regole, p.stato, gioc.size())
	var rng := RandomNumberGenerator.new()
	var ok := true
	for i in d.mosse.size():
		if i < caso.size():
			p.rng.state = int(str(caso[i]))
		var m: Dictionary = d.mosse[i]
		var g: int = int(m._g) if m.has("_g") else p.di_turno()
		var prima: Dictionary = p.stato.duplicate(true)
		var turno := _turno(prima, i, gioc.size())
		var ai: bool = g < posti.size() and posti[g].get("tipo", "") == "ai"
		var legali: Array = p.mosse(g)
		var punti_prima := float(regole.punteggi(prima)[g])
		# cosa avrebbe fatto il Difficile (prima di giocare: il caso della partita non si tocca)
		var alt := {}
		if ai and legali.size() > 1:
			rng.seed = 1000 + i
			alt = IA.scegli(regole, prima.duplicate(true), g, "difficile", rng, tempo)
		if not p.gioca(m):
			ok = false
			break
		var guadagno: float = float(regole.punteggi(p.stato)[g]) - punti_prima
		var tipo := str(m.get("testo", "")).split(" ")[0]
		var r: Array = resa[g].get(tipo, [0.0, 0, turno])
		resa[g][tipo] = [r[0] + guadagno, r[1] + 1, r[2]]
		if not ai:
			continue
		if guadagno < 0:
			errori.append({"turno": turno, "mossa": i, "chi": nomi[g], "testo": "Ha perso %s punti con «%s»." % [_n(-guadagno), str(m.get("testo", ""))], "peso": -guadagno})
		if regole.has_method("errori"):
			for e in regole.errori(prima, m, p.stato, g):
				errori.append({"turno": turno, "mossa": i, "chi": nomi[g], "testo": str(e), "peso": 1.0})
		if not alt.is_empty() and not Partita._uguali(alt, m):
			var v_fatta := _valore(regole, prima, m, g, i)
			var v_alt := _valore(regole, prima, alt, g, i)
			var ampiezza := maxf(1.0, maxf(absf(v_fatta), absf(v_alt)))
			if v_alt - v_fatta > SOGLIA * ampiezza:
				meglio.append({"turno": turno, "mossa": i, "chi": nomi[g], "testo": "Invece di «%s» poteva «%s»." % [str(m.get("testo", "")), str(alt.get("testo", ""))], "peso": (v_alt - v_fatta) / ampiezza})
	# a fine partita: risorse e carte rimaste in mano alle AI
	var fine := _turno(p.stato, d.mosse.size(), gioc.size())
	for g in gioc.size():
		if g < posti.size() and posti[g].get("tipo", "") == "ai" and p.finita():
			var resto := IA.scorta(p.stato, g)
			if resto > 0:
				errori.append({"turno": fine, "mossa": d.mosse.size(), "chi": nomi[g], "testo": "Ha finito con %s tra risorse e carte non spese." % _n(resto), "peso": resto * 0.5})
	var strategie := _riuscite(regole, p, strat_inizio, resa, nomi, posti)
	var per_peso := func(a, b): return float(a.peso) > float(b.peso)
	errori.sort_custom(per_peso)
	meglio.sort_custom(per_peso)
	for x in errori + meglio:
		x.erase("peso")
	meglio = meglio.slice(0, 20)   # le 20 più chiare: oltre è rumore delle simulazioni
	return {"ok": ok, "mosse": d.mosse.size(), "errori": errori, "meglio": meglio, "strategie": strategie, "vince": regole.vincitore(p.stato) if p.finita() else -1}

## Il turno da mostrare: il round dello stato se il gioco lo tiene, se no il giro di mosse.
static func _turno(s: Dictionary, i: int, n: int) -> int:
	for k in ["round", "turno_di", "round_di", "stagione"]:
		if s.get(k) is int or s.get(k) is float:
			return int(s[k])
	return i / maxi(1, n) + 1

## Quanto vale per g fare la mossa m nello stato s: la media di PROVE simulazioni del Difficile, stessi semi per tutte le mosse.
static func _valore(regole, s: Dictionary, m: Dictionary, g: int, i: int) -> float:
	var tot := 0.0
	var rng := RandomNumberGenerator.new()
	for k in PROVE:
		rng.seed = 77 * i + k
		var x: Dictionary = s.duplicate(true)
		regole.applica(x, m, rng)
		tot += IA._simula(regole, x, g, rng, 120, false, 1.0, true)
	return tot / PROVE

static func _strategie(regole, s: Dictionary, n: int) -> Array:
	if not regole.has_method("strategie") or not regole.has_method("valuta_strategia"):
		return []
	var out := []
	for g in n:
		var v := {}
		for x in regole.strategie():
			v[str(x.id)] = float(regole.valuta_strategia(s, g, str(x.id)))
		out.append(v)
	return out

## Le strategie che hanno funzionato, per chi ha vinto e per il designer (se ha giocato).
static func _riuscite(regole, p, inizio: Array, resa: Array, nomi: Array, posti: Array) -> Array:
	var w: int = regole.vincitore(p.stato) if p.finita() else -1
	var chi := []
	if w >= 0:
		chi.append(w)
	for g in posti.size():
		if posti[g].get("tipo", "") == "umano" and not chi.has(g):
			chi.append(g)
	var out := []
	var fine := _strategie(regole, p.stato, nomi.size())
	for g in chi:
		var esito := "ha vinto" if g == w else "non è bastato"
		if not inizio.is_empty():
			var meglio_id := ""
			var crescita := -INF
			for x in regole.strategie():
				var c: float = float(fine[g][str(x.id)]) - float(inizio[g][str(x.id)])
				if c > crescita:
					crescita = c
					meglio_id = str(x.id)
			for x in regole.strategie():
				if str(x.id) == meglio_id:
					out.append({"turno": 1, "mossa": 0, "chi": nomi[g], "testo": "Stile «%s» (%s): %s." % [str(x.nome), str(x.get("descrizione", "")).trim_suffix("."), esito], "strategia": meglio_id})
			continue
		var tipo := ""
		var punti := 0.0
		for t in resa[g]:
			if float(resa[g][t][0]) > punti:
				punti = float(resa[g][t][0])
				tipo = t
		if tipo != "":
			out.append({"turno": int(resa[g][tipo][2]), "mossa": 0, "chi": nomi[g], "testo": "«%s…»: %s punti in %d mosse, %s." % [tipo, _n(punti), int(resa[g][tipo][1]), esito]})
	return out

static func _n(x: float) -> String:
	return str(int(x)) if is_equal_approx(x, roundf(x)) else str(snappedf(x, 0.1))
