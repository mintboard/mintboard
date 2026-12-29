extends "res://nucleo/carte_dati.gd"
## Giochi di draft a dati ("partita.draft"): ognuno sceglie in segreto una carta, si scoprono insieme, le mani girano.
## Gemello di motore-web/draft.mjs. Formato: motore-web/guide/draft.md. Non si estende da un gioco: ci passa carte_dati.gd.

func _r() -> Dictionary:
	return _p().draft

func _prepara(s: Dictionary, rng: RandomNumberGenerator) -> void:
	s["scelta"] = s.giocatori.map(func(_g): return null)
	mescola(s.mazzo, rng)
	scrivi(s, "Si comincia.")
	_dai(s, rng)

func _dai(s: Dictionary, rng: RandomNumberGenerator) -> void:
	for k in int(_p().get("mano", 0)):
		for g in s.giocatori.size():
			_pesca_una(s, g, rng)
	for g in s.giocatori.size():
		_rendita(s, g)
	s.turno = 0

func _verso(s: Dictionary) -> int:
	var v := str(_r().get("passa", "sinistra"))
	return -1 if v == "destra" or (v == "alterna" and int(s.round) % 2 == 0) else 1

func _opzioni(s: Dictionary, g: int) -> Array:
	var out := []
	var mano: Array = s.mani[g]
	var rende: Dictionary = _p().get("scarto_rende", {})
	for i in mano.size():
		if _puo(s, g, mano[i].get("costo")):
			out.append({"testo": "Tieni %s%s" % [mano[i].titolo, " (%s)" % costo_testo(mano[i].costo) if mano[i].has("costo") else ""], "azione": "tieni", "zona": "mano", "indice": i})
	if not rende.is_empty() or out.is_empty():
		for i in mano.size():
			out.append({"testo": "Scarta %s%s" % [mano[i].titolo, ": +%s" % costo_testo(rende) if not rende.is_empty() else ""], "azione": "scarta", "zona": "mano", "indice": i})
	return out

func applica(s: Dictionary, m: Dictionary, rng: RandomNumberGenerator) -> void:
	var g := int(s.turno)
	var n: int = s.giocatori.size()
	s.mosse += 1
	s.scelta[g] = {"azione": str(m.azione), "indice": int(m.indice)}
	scrivi(s, "%s ha scelto." % s.giocatori[g].nome)
	s.turno = (g + 1) % n
	if int(s.turno) != 0:
		return
	# si scoprono tutte insieme
	for h in n:
		var c: Dictionary = s.mani[h].pop_at(int(s.scelta[h].indice))
		var tiene: bool = s.scelta[h].azione == "tieni"
		scrivi(s, "%s %s %s." % [s.giocatori[h].nome, "tiene" if tiene else "scarta", c.titolo])
		if tiene:
			_paga(s, h, c.get("costo"))
			s.davanti[h].append(c)
			_poteri(s, h, c, rng)
		else:
			s.scarti.append(c)
			_prendi(s, h, _p().get("scarto_rende"))
	for h in n:
		s.scelta[h] = null
	var v := _verso(s)
	var mani: Array = s.mani
	s.mani = range(n).map(func(h): return mani[(h - v + n) % n])
	if s.mani[0].size() <= int(_r().get("resto", 0)):
		_fine_mano(s, rng)

func _fine_mano(s: Dictionary, rng: RandomNumberGenerator) -> void:
	for g in s.mani.size():
		s.scarti.append_array(s.mani[g])
		s.mani[g] = []
	if _r().get("azzera", false):   # si segnano i punti e le carte davanti se ne vanno
		s.extra = punteggi(s)
		for g in s.davanti.size():
			s.scarti.append_array(s.davanti[g])
			s.davanti[g] = []
	scrivi(s, "Fine della mano %d." % int(s.round))
	s.round += 1
	if s.get("immaginata", false) or _fine(s) or s.mazzo.size() < s.giocatori.size() * int(_p().get("mano", 0)):
		_chiudi(s)
	else:
		_dai(s, rng)

func determinizza(stato: Dictionary, g: int, rng: RandomNumberGenerator) -> Dictionary:
	var s := super(stato, g, rng)
	for h in s.scelta.size():   # la scelta degli altri non si conosce
		if h != g and s.scelta[h] != null:
			s.scelta[h].azione = "tieni" if _puo(s, h, s.mani[h][int(s.scelta[h].indice)].get("costo")) else "scarta"
	if _r().get("azzera", false):
		s["immaginata"] = true
	return s

func vista(s: Dictionary, g: int) -> Dictionary:
	var v := super(s, g)
	for h in s.scelta.size():
		if h != g and s.scelta[h] != null:
			v.scelta[h] = {"coperta": true}
		if s.scelta[h] != null:
			v.plance[h]["testo"] = "ha scelto"
	return v

func riepilogo(s: Dictionary, g: int) -> Array:
	return super(s, g) + [{"testo": "Le mani vanno", "valore": "a sinistra" if _verso(s) == 1 else "a destra"}]
