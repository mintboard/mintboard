extends "res://nucleo/regole.gd"
## M13: le regole di un gioco fatto solo di caselle (aspetto.json: "caselle" + "partita"), senza regole.gd scritto a mano.
## Il gioco ha un regole.gd di una riga, `extends "res://nucleo/caselle.gd"`, che il co-designer può sempre estendere.
##
## aspetto.partita: {tipo: "lavoratori" | "percorso", nome, descrizione, lavoratori: 2, round: 4, risorse: {legna: 0}}
## caselle: [{id, forma, x, y, l, h, contenitore: "tabellone" | "plancia", nome, azione, posti, illimitato, colore,
##            collegamenti: [id], ordine}]
## lavoratori: al tuo turno metti un meeple su una casella con un posto libero (paghi il "paga" dell'azione e ricevi il
##   resto); finiti i meeple chiudi il round. Quando tutti l'hanno chiuso i meeple tornano. Dopo l'ultimo round vince chi
##   ha più punti (punti delle azioni più uno ogni tre risorse avanzate).
## percorso: tiri il dado e avanzi lungo le caselle in ordine; l'azione della casella d'arrivo si applica (una sola per
##   mossa: "muovi" sposta e basta). Vince chi arriva per primo all'ultima casella.
## M81.7, facoltative: giocatori [min, max] · dadi (quanti), facce, arrivo "rimbalza" | "fermo" (serve il numero esatto) ·
##   azioni "fermo": n (salti n turni) e "ancora": true (ritiri) nel percorso · avanzo: ogni quante risorse un punto, 0 = mai.

var _aspetto := {}

func _cfg() -> Dictionary:
	if _aspetto.is_empty():
		# aspetto.json sta accanto al regole.gd del gioco (lo script che estende questo)
		var p: String = (get_script() as Script).resource_path.get_base_dir().path_join("aspetto.json")
		var a = JSON.parse_string(FileAccess.get_file_as_string(p)) if FileAccess.file_exists(p) else null
		_aspetto = a if a is Dictionary else {}
	return _aspetto

func _partita() -> Dictionary:
	var pa = _cfg().get("partita", {})
	return pa if pa is Dictionary else {}

func _percorso() -> bool:
	return str(_partita().get("tipo", "lavoratori")) == "percorso"

func _posa() -> bool:
	return str(_partita().get("tipo", "lavoratori")) == "posa"

func _territori() -> bool:
	return str(_partita().get("tipo", "lavoratori")) == "territori"

func info() -> Dictionary:
	var pa := _partita()
	var regole_brevi := "Tiri il dado e avanzi lungo il percorso: la casella d'arrivo fa quello che c'è scritto. Vince chi arriva per primo in fondo." if _percorso() \
		else "Al tuo turno metti un meeple su una casella con un posto libero: paghi quello che chiede e ricevi quello che dà. Finiti i meeple chiudi il round. Dopo %d round vince chi ha più punti %s." % [int(pa.get("round", 4)), {0: "(le risorse avanzate non contano)", 3: "(uno ogni tre risorse avanzate)"}.get(int(pa.get("avanzo", 3)), "(uno ogni %d risorse avanzate)" % int(pa.get("avanzo", 3)))]
	var out := {"nome": str(pa.get("nome", "Gioco a caselle")), "giocatori": {"min": int(pa.giocatori[0]), "max": int(pa.giocatori[1])} if pa.has("giocatori") else {"min": 2, "max": 4, "ipotesi": true},   # M19.1: il regolamento non lo dice
		"descrizione": str(pa.get("descrizione", "Un gioco costruito con le caselle.")), "regole_brevi": str(pa.get("regole_brevi", regole_brevi))}
	# l'inglese: i campi _en di partita; le regole brevi generate hanno già il loro
	for k in ["nome_en", "descrizione_en", "regole_brevi_en"]:
		if str(pa.get(k, "")) != "":
			out[k] = str(pa[k])
	if not pa.has("regole_brevi") and (_percorso() or not _posa() and not _territori()):
		var avanzo := int(pa.get("avanzo", 3))
		out["regole_brevi_en"] = "Roll the die and move along the path: the space you land on does what it says. The first to reach the end wins." if _percorso() \
			else "On your turn put a meeple on a space with a free spot: pay what it asks and get what it gives. When you run out of meeples, close the round. After %d rounds the most points wins %s." % [int(pa.get("round", 4)), {0: "(leftover resources do not count)", 3: "(one for every three leftover resources)"}.get(avanzo, "(one for every %d leftover resources)" % avanzo)]
	return out

## Le caselle di un contenitore, copiate nello stato con i loro pezzi.
func _caselle(contenitore: String) -> Array:
	var out := []
	for c in _cfg().get("caselle", []):
		var k_id := str(c.get("contenitore", "tabellone")) if c is Dictionary else ""
		# il tabellone comune comprende i contenitori aggiunti dalla libreria ("tabellone-valle-del-fiume"): tutto tranne le plance
		if c is Dictionary and (k_id == contenitore or contenitore == "tabellone" and not k_id.begins_with("plancia")):
			var k: Dictionary = c.duplicate(true)
			k["pezzi"] = []
			if not k.has("posti"):
				k["posti"] = 0 if _percorso() else 1
			k["testo"] = azione_testo(k.get("azione", {}))
			out.append(k)
	return out

## L'ordine del percorso: le caselle con "ordine", dalla più bassa; senza, l'ordine dell'elenco.
func _ordine_percorso(caselle: Array) -> Array:
	var idx := range(caselle.size())
	if caselle.any(func(c): return c.has("ordine")):
		idx = idx.filter(func(i): return caselle[i].has("ordine"))
		idx.sort_custom(func(a, b): return float(caselle[a].ordine) < float(caselle[b].ordine))
	return idx

func _lavoratori(g: int, n: int) -> Array:
	var out := []
	for i in n:
		out.append({"forma": "meeple", "giocatore": g})
	return out

func setup(giocatori: Array, rng: RandomNumberGenerator) -> Dictionary:
	var pa := _partita()
	var risorse := {}
	if pa.get("risorse") is Dictionary:
		for k in pa.risorse:
			risorse[k] = int(pa.risorse[k])   # il JSON legge 0 come 0.0
	# ogni risorsa nominata da un'azione parte da 0, così la plancia la mostra subito
	for c in _cfg().get("caselle", []):
		if c is Dictionary and c.get("azione") is Dictionary:
			for chiave in ["prendi", "paga"]:
				for k in c.azione.get(chiave, {}):
					if not risorse.has(k):
						risorse[k] = 0
	var stato := {"giocatori": giocatori, "turno": 0, "log": [], "round": 1, "vincitore": -2, "passato": [],
		"caselle": _caselle("tabellone"), "plance": []}
	for g in giocatori.size():
		stato.plance.append({"risorse": risorse.duplicate(), "punti": 0,
			"pezzi": [] if _percorso() or _posa() or _territori() else _lavoratori(g, int(pa.get("lavoratori", 2))), "caselle": _caselle("plancia")})
		stato.passato.append(false)
	if _territori():
		_prepara_territori(stato, rng)
	if _percorso():
		stato["pedine"] = []
		for g in giocatori.size():
			stato.pedine.append(0)
		stato["dadi"] = range(int(pa.get("dadi", 1))).map(func(_i): return {"facce": int(pa.get("facce", 6)), "valore": 1, "colore": "#2A2F36"})
		stato["percorso"] = _ordine_percorso(stato.caselle)
		_metti_pedine(stato)
	scrivi(stato, "Si comincia.")
	return stato

## Le pedine del percorso stanno nei "pezzi" della loro casella, così la zona le disegna.
func _metti_pedine(stato: Dictionary) -> void:
	for c in stato.caselle:
		c.pezzi = []
	for g in stato.pedine.size():
		var i: int = stato.percorso[int(stato.pedine[g])]
		stato.caselle[i].pezzi.append({"forma": "pedina", "giocatore": g})

## Il nome da scrivere nella cronaca: il nome, oppure l'azione, oppure "una casella".
func _nome(c: Dictionary) -> String:
	if str(c.get("nome", "")) != "":
		return str(c.nome)
	if c.has("chiave"):
		return ("%s %s" % [str(c.get("terreno", "la cella")), str(int(c.numero)) if c.has("numero") else ""]).strip_edges()
	if str(c.get("testo", "")) != "":
		return str(c.testo)
	var forma := str(c.get("forma", "casella"))
	return ("il %s %d del percorso" % [forma, int(c.ordine)]) if c.has("ordine") else ("un " + forma)

func _libera(c: Dictionary) -> bool:
	if str(c.get("chi", "tutti")) == "primo" and not c.pezzi.is_empty():
		return false   # il primo che arriva la blocca fino al round dopo
	return bool(c.get("illimitato", false)) or c.pezzi.size() < int(c.get("posti", 1))

## "una_volta": ognuno la usa al massimo una volta per round.
func _gia_usata(stato: Dictionary, g: int, c: Dictionary) -> bool:
	return bool(c.get("una_volta", false)) and stato.has("usate") and str(c.get("id", "")) in stato.usate[g]

func mosse(stato: Dictionary, g: int) -> Array:
	if g != di_turno(stato) or finita(stato):
		return []
	if _percorso():
		return [{"testo": "Tira il dado", "tira": true, "zona": "dadi", "indice": 0}]
	if _posa():
		return _mosse_posa(stato, g)
	if _territori():
		return _mosse_territori(stato, g)
	var out := []
	var pl: Dictionary = stato.plance[g]
	if not pl.pezzi.is_empty():
		for i in stato.caselle.size():
			var c: Dictionary = stato.caselle[i]
			if int(c.get("posti", 1)) > 0 and _libera(c) and not _gia_usata(stato, g, c) and puo_pagare(pl.risorse, c.get("azione", {}).get("paga", {})):
				out.append({"testo": "Meeple su %s (%s)" % [_nome(c), c.testo], "zona": "caselle", "indice": i})
		for i in pl.caselle.size():
			var c: Dictionary = pl.caselle[i]
			if int(c.get("posti", 1)) > 0 and _libera(c) and not _gia_usata(stato, g, c) and puo_pagare(pl.risorse, c.get("azione", {}).get("paga", {})):
				out.append({"testo": "Meeple sulla tua %s (%s)" % [_nome(c), c.testo], "zona": "caselle_plancia", "indice": i})
	if out.is_empty():
		out.append({"testo": "Chiudi il round", "passa": true})
	return out

func applica(stato: Dictionary, mossa: Dictionary, rng: RandomNumberGenerator) -> void:
	var g := di_turno(stato)
	var pl: Dictionary = stato.plance[g]
	var nome := str(stato.giocatori[g].get("nome", "Giocatore %d" % (g + 1)))
	if mossa.has("tira"):
		var v := 0
		for d in stato.dadi:
			d.valore = tira(rng, int(d.facce))
			v += int(d.valore)
		var ultima: int = stato.percorso.size() - 1
		var pos := int(stato.pedine[g]) + v
		var arrivo := str(_partita().get("arrivo", ""))
		stato.erase("salto")
		if pos > ultima and arrivo == "fermo":
			scrivi(stato, "%s tira %d: serve il numero esatto, resta dov'è." % [nome, v])
			_turno_percorso(stato, g)
			return
		if pos > ultima:
			pos = maxi(0, 2 * ultima - pos) if arrivo == "rimbalza" else ultima
		var c: Dictionary = stato.caselle[stato.percorso[pos]]
		var azione: Dictionary = c.get("azione", {}) if c.get("azione") is Dictionary else {}
		var esito := applica_azione(pl, azione)
		if int(esito.muovi) != 0 and pos < ultima:
			stato["salto"] = {"da": stato.percorso[pos]}   # il tavolo mostra la curva per un attimo
			pos = clampi(pos + int(esito.muovi), 0, ultima)   # una sola azione per mossa: niente catena
		stato.pedine[g] = pos
		_metti_pedine(stato)
		scrivi(stato, "%s tira %d e arriva a %s%s." % [nome, v, str(c.get("nome", "")), (": " + str(esito.testo)) if str(esito.testo) != "" else ""])
		if pos == ultima:
			stato.vincitore = g
			scrivi(stato, "%s arriva in fondo e vince." % nome)
			return
		if int(azione.get("fermo", 0)) > 0:
			if not stato.has("fermi"):
				stato["fermi"] = stato.giocatori.map(func(_g): return 0)
			stato.fermi[g] = int(azione.fermo)
		if not azione.get("ancora", false):
			_turno_percorso(stato, g)
		return
	if mossa.has("territorio"):
		_applica_territori(stato, g, mossa, nome)
		return
	if mossa.has("posa"):
		var cel: Dictionary = stato.caselle[int(mossa.indice)]
		cel.pezzi.append({"forma": "disco", "giocatore": g})
		var esito_p := applica_azione(pl, cel.get("azione", {}))
		pl.punti = int(pl.punti) + 1   # ogni cella presa vale un punto
		scrivi(stato, "%s prende %s%s." % [nome, _nome(cel), (": " + str(esito_p.testo)) if str(esito_p.testo) != "" else ""])
		if _mosse_posa(stato, (g + 1) % stato.giocatori.size()).is_empty() and _mosse_posa(stato, g).is_empty():
			stato.vincitore = vincitore_per_punti(stato)
			scrivi(stato, "Le celle sono finite.")
			return
		stato.turno = (g + 1) % stato.giocatori.size()
		return
	if mossa.has("passa"):
		stato.passato[g] = true
		scrivi(stato, "%s chiude il round." % nome)
	else:
		var lista: Array = stato.caselle if str(mossa.zona) == "caselle" else pl.caselle
		var c: Dictionary = lista[int(mossa.indice)]
		c.pezzi.append(pl.pezzi.pop_back())
		if not stato.has("usate"):
			stato["usate"] = []
			for k in stato.giocatori.size():
				stato.usate.append([])
		stato.usate[g].append(str(c.get("id", "")))
		var esito := applica_azione(pl, c.get("azione", {}))
		scrivi(stato, ("%s va su %s: %s." % [nome, _nome(c), esito.testo]) if str(esito.testo) != "" else ("%s va su %s." % [nome, _nome(c)]))
		if pl.pezzi.is_empty():
			stato.passato[g] = true
	_prossimo(stato)

## Il turno passa al primo che non deve saltarlo.
func _turno_percorso(stato: Dictionary, g: int) -> void:
	stato.turno = (g + 1) % stato.giocatori.size()
	while stato.has("fermi") and int(stato.fermi[stato.turno]) > 0:
		stato.fermi[stato.turno] -= 1
		scrivi(stato, "%s salta il turno." % str(stato.giocatori[stato.turno].nome))
		stato.turno = (int(stato.turno) + 1) % stato.giocatori.size()

func _prossimo(stato: Dictionary) -> void:
	var n: int = stato.giocatori.size()
	for k in range(1, n + 1):
		var g := (int(stato.turno) + k) % n
		if not stato.passato[g]:
			stato.turno = g
			return
	if int(stato.round) >= int(_partita().get("round", 4)):
		stato.vincitore = vincitore_per_punti(stato)
		scrivi(stato, "Fine della partita.")
		return
	stato.round = int(stato.round) + 1
	stato.erase("usate")
	for c in stato.caselle:
		c.pezzi = []
	for g in n:
		stato.passato[g] = false
		for c in stato.plance[g].caselle:
			c.pezzi = []
		stato.plance[g].pezzi = _lavoratori(g, int(_partita().get("lavoratori", 2)))
	stato.turno = (int(stato.round) - 1) % n
	scrivi(stato, "Round %d: i meeple tornano a casa." % int(stato.round))

## Posa: una cella libera; dopo la prima, vicina a una delle proprie (se ce n'è una libera). La prima va sulla propria
## partenza, se la griglia ne ha.
func _mosse_posa(stato: Dictionary, g: int) -> Array:
	var mie := {}
	for c in stato.caselle:
		for pz in c.pezzi:
			if pz is Dictionary and int(pz.get("giocatore", -1)) == g:
				mie[str(c.id)] = true
	var libere := []
	var vicine := []
	var partenze := []
	for i in stato.caselle.size():
		var c: Dictionary = stato.caselle[i]
		if not c.pezzi.is_empty() or not c.has("chiave"):
			continue
		var m := {"testo": "Prendi %s" % _nome(c), "posa": true, "zona": "caselle", "indice": i}
		libere.append(m)
		if (c.get("vicini", []) as Array).any(func(v): return mie.has(str(v))):
			vicine.append(m)
		if int(c.get("partenza", 0)) == g + 1:
			partenze.append(m)
	if mie.is_empty() and not partenze.is_empty():
		return partenze
	return vicine if not vicine.is_empty() else libere

# ---------- territori: rinforza, occupa, attacca (controllo dell'area, senza dadi) ----------
## Ogni giocatore parte dalla sua partenza (o da una regione a caso) con 3 truppe.
func _prepara_territori(stato: Dictionary, rng: RandomNumberGenerator) -> void:
	var n: int = stato.giocatori.size()
	# si parte solo da una regione: un tabellone aggiunto accanto (caselle dei lavoratori, dalla libreria) non ha vicini
	var libere := range(stato.caselle.size()).filter(func(j): return stato.caselle[j].has("regione"))
	if libere.is_empty():
		libere = range(stato.caselle.size())
	for g in n:
		var i := -1
		for j in stato.caselle.size():
			if int(stato.caselle[j].get("partenza", 0)) == g + 1:
				i = j
		if i < 0:
			var vuote := libere.filter(func(j): return stato.caselle[j].pezzi.is_empty())
			i = vuote[rng.randi_range(0, vuote.size() - 1)]
		for k in 3:
			stato.caselle[i].pezzi.append({"forma": "cubo", "giocatore": g})
	stato["mossa_n"] = 0

func _padrone(c: Dictionary) -> int:
	return int(c.pezzi[0].get("giocatore", -1)) if not c.pezzi.is_empty() and c.pezzi[0] is Dictionary else -1

func _mosse_territori(stato: Dictionary, g: int) -> Array:
	var per_id := {}
	for i in stato.caselle.size():
		per_id[str(stato.caselle[i].id)] = i
	var out := []
	for i in stato.caselle.size():
		var c: Dictionary = stato.caselle[i]
		if _padrone(c) != g:
			continue
		if c.pezzi.size() < 12:
			out.append({"testo": "Rinforza %s (+2)" % _nome(c), "territorio": "rinforza", "zona": "caselle", "indice": i})
		if c.pezzi.size() < 2:
			continue
		for vid in c.get("vicini", []):
			if not per_id.has(str(vid)):
				continue
			var j: int = per_id[str(vid)]
			var d: Dictionary = stato.caselle[j]
			var p := _padrone(d)
			if p < 0:
				out.append({"testo": "Occupa %s da %s" % [_nome(d), _nome(c)], "territorio": "occupa", "da": i, "zona": "caselle", "indice": j})
			elif p != g and c.pezzi.size() - 1 > d.pezzi.size():
				out.append({"testo": "Attacca %s da %s (%d contro %d)" % [_nome(d), _nome(c), c.pezzi.size() - 1, d.pezzi.size()], "territorio": "attacca", "da": i, "zona": "caselle", "indice": j})
	return out

func _applica_territori(stato: Dictionary, g: int, mossa: Dictionary, nome: String) -> void:
	var d: Dictionary = stato.caselle[int(mossa.indice)]
	match str(mossa.territorio):
		"rinforza":
			for k in 2:
				d.pezzi.append({"forma": "cubo", "giocatore": g})
			scrivi(stato, "%s rinforza %s." % [nome, _nome(d)])
		"occupa":
			var c: Dictionary = stato.caselle[int(mossa.da)]
			var sposta: int = c.pezzi.size() / 2
			for k in sposta:
				d.pezzi.append(c.pezzi.pop_back())
			scrivi(stato, "%s occupa %s con %d %s." % [nome, _nome(d), sposta, "truppa" if sposta == 1 else "truppe"])
		"attacca":
			var c: Dictionary = stato.caselle[int(mossa.da)]
			var prima: int = _padrone(d)
			var restano: int = c.pezzi.size() - 1 - d.pezzi.size()
			d.pezzi = []
			for k in maxi(1, restano):
				d.pezzi.append({"forma": "cubo", "giocatore": g})
			c.pezzi = [{"forma": "cubo", "giocatore": g}]
			scrivi(stato, "%s conquista %s da %s." % [nome, _nome(d), str(stato.giocatori[prima].get("nome", "un rivale"))])
	for i in stato.plance.size():
		stato.plance[i].punti = _punti_territori(stato, i)
	stato.mossa_n = int(stato.get("mossa_n", 0)) + 1
	var n: int = stato.giocatori.size()
	stato.round = int(stato.mossa_n) / n + 1
	var padroni := {}
	for c in stato.caselle:
		if _padrone(c) >= 0:
			padroni[_padrone(c)] = true
	if int(stato.round) > int(_partita().get("round", 12)) or padroni.size() <= 1 and int(stato.mossa_n) > n:
		stato.vincitore = vincitore_per_punti(stato)
		scrivi(stato, "Fine della partita.")
		return
	stato.turno = (g + 1) % n
	if _mosse_territori(stato, stato.turno).is_empty():
		stato.turno = g   # chi non ha mosse salta il turno

## Un punto per regione e il bonus dei gruppi tenuti per intero.
func _punti_territori(stato: Dictionary, g: int) -> int:
	var p := 0
	var per_gruppo := {}
	for c in stato.caselle:
		var gr := str(c.get("gruppo", ""))
		if not per_gruppo.has(gr):
			per_gruppo[gr] = true
		if _padrone(c) == g:
			p += 1
		else:
			per_gruppo[gr] = false
	for gr in _partita().get("gruppi", []):
		if per_gruppo.get(str(gr.get("id", "")), false):
			p += int(gr.get("bonus", 0))
	return p

func vincitore_per_punti(stato: Dictionary) -> int:
	var p := punteggi(stato)
	var meglio := 0
	var pari := false
	for g in p.size():
		if p[g] > p[meglio]:
			meglio = g
			pari = false
		elif g != meglio and p[g] == p[meglio]:
			pari = true
	return -1 if pari else meglio

func finita(stato: Dictionary) -> bool:
	return int(stato.get("vincitore", -2)) != -2

func punteggi(stato: Dictionary) -> Array:
	if _territori():
		return range(stato.plance.size()).map(func(i): return _punti_territori(stato, i))
	if _percorso():
		return stato.pedine.map(func(x): return int(x))
	return stato.plance.map(func(pl):
		var avanzo := 0
		for k in pl.risorse:
			avanzo += maxi(0, int(pl.risorse[k]))
		var ogni := int(_partita().get("avanzo", 3))
		return int(pl.punti) + (avanzo / ogni if ogni > 0 else 0))

func vincitore(stato: Dictionary) -> int:
	return int(stato.get("vincitore", -1))

## L'AI: punti, più un po' per ogni risorsa (servono a pagare le caselle che danno punti).
func valuta(stato: Dictionary, g: int) -> float:
	if _percorso():
		return float(stato.pedine[g]) - float(stato.pedine.max())
	var mio := func(i: int) -> float:
		var pl: Dictionary = stato.plance[i]
		var r := 0
		for k in pl.risorse:
			r += int(pl.risorse[k])
		return float(pl.punti) + r * 0.4
	var altri := -INF
	for i in stato.plance.size():
		if i != g:
			altri = maxf(altri, mio.call(i))
	return mio.call(g) - (altri if altri > -INF else 0.0)
