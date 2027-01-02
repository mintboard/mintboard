extends "res://nucleo/regole.gd"
## Giochi di carte descritti solo con i dati (aspetto.json: "partita": {"tipo": "carte", …}), senza regole scritte a mano.
## Il gioco ha un regole.gd di una riga: extends "res://nucleo/carte_dati.gd". Formato: motore-web/guida-carte.md
## Gemello di motore-web/carte.mjs: ogni modifica va fatta in tutti e due, motore-web/prove/parita.mjs controlla che
## giochino la stessa partita. Qui: turno a passi, costi, bersagli, mazzo personale. Le famiglie con un turno tutto loro
## stanno accanto (prese_dati.gd, draft_dati.gd, dadi_dati.gd, aste_dati.gd): questo file passa a loro, il gioco estende sempre questo.

const FAMIGLIE := {"prese": "res://nucleo/prese_dati.gd", "draft": "res://nucleo/draft_dati.gd", "dadi": "res://nucleo/dadi_dati.gd", "asta": "res://nucleo/aste_dati.gd"}
var massimo := 1000   # mosse, contro le partite senza fine
var _asp := {}
var _fasi := []
var _libere := []
var _fam = null   # chi gioca davvero, se il gioco è di una famiglia

func _p() -> Dictionary:
	if _asp.is_empty():
		var a = JSON.parse_string(FileAccess.get_file_as_string((get_script() as Script).resource_path.get_base_dir().path_join("aspetto.json")))
		_asp = a if a is Dictionary else {"partita": {}}
		for f in _asp.get("partita", {}).get("turno", []):
			var libera: bool = str(f.get("volte", 1)) == "libere"
			for k in (1 if libera else int(f.get("volte", 1))):
				_fasi.append(f.get("scegli", []))
				_libere.append(libera)
		for k in FAMIGLIE:
			if _asp.get("partita", {}).has(k):
				_fam = load(FAMIGLIE[k]).new()
				_fam._asp = _asp
	return _asp.get("partita", {})

func info() -> Dictionary:
	var p := _p()
	var n: Array = p.get("giocatori", [2, 4])
	var out := {"nome": str(p.get("nome", "Gioco di carte")), "giocatori": {"min": int(n[0]), "max": int(n[1])},
		"descrizione": str(p.get("descrizione", "")), "regole_brevi": str(p.get("regole_brevi", ""))}
	for k in ["nome_en", "descrizione_en", "regole_brevi_en"]:   # l'inglese scritto nei dati
		if str(p.get(k, "")) != "":
			out[k] = str(p[k])
	return out

## I nomi con cui i dati parlano di una carta: il suo nome, il suo seme, il suo valore.
static func chiavi(c: Dictionary) -> Array:
	var out := []
	for k in [str(c.titolo), str(c.seme), str(c.valore)]:
		if not k in out:
			out.append(k)
	return out

static func costo_testo(c) -> String:
	return ", ".join((c as Dictionary).keys().map(func(k): return "%d %s" % [int(c[k]), k])) if c is Dictionary else ""

static func _somma(o) -> int:
	var t := 0
	if o is Dictionary:
		for v in o.values():
			t += int(v)
	return t

func _carta(c: Dictionary) -> Dictionary:
	var semi: Dictionary = _p().get("mazzo", {}).get("semi", {})
	var x := {"titolo": str(c.nome), "seme": str(c.get("seme", "")), "valore": int(c.get("valore", 0)), "colore": c.get("colore", semi.get(c.get("seme", ""), "#8A8F98"))}
	for q in ["testo", "immagine", "costo", "per_giocare"]:
		if c.has(q):
			x[q] = c[q]
	return _prezza(x)

func _prezza(x: Dictionary) -> Dictionary:
	var costi: Dictionary = _p().get("costi", {})
	if not x.has("costo"):
		for k in chiavi(x):
			if costi.has(k):
				x["costo"] = costi[k]
				break
	for q in ["costo", "per_giocare"]:
		if x.has(q):
			x[q] = _interi(x[q])
	return x

static func _interi(o: Dictionary) -> Dictionary:
	var out := {}
	for k in o:
		out[k] = int(o[k])
	return out

func _crea_mazzo() -> Array:
	var m: Dictionary = _p().get("mazzo", {})
	var out := []
	var semi: Dictionary = m.get("semi", {})
	for seme in semi:
		for v in m.get("valori", []):
			for k in int(m.get("copie", 1)):
				out.append(_prezza({"titolo": "%s %d" % [seme, int(v)], "seme": seme, "valore": int(v), "colore": semi[seme]}))
	for c in m.get("carte", []):
		for k in int(c.get("copie", 1)):
			out.append(_carta(c))
	return out

func setup(giocatori: Array, rng: RandomNumberGenerator) -> Dictionary:
	var p := _p()
	if _fam:
		return _fam.setup(giocatori, rng)
	var s := {"giocatori": giocatori, "turno": 0, "fase": 0, "round": 1, "mosse": 0, "log": [], "mazzo": _crea_mazzo(), "fila": [], "scarti": [],
		"mani": [], "davanti": [], "extra": [], "ancora": false, "finita": false}
	for g in giocatori.size():
		s.mani.append([])
		s.davanti.append([])
		s.extra.append(0)
	if p.has("risorse"):
		s["risorse"] = giocatori.map(func(_g): return _interi(p.risorse))
	_prepara(s, rng)
	return s

func _prepara(s: Dictionary, rng: RandomNumberGenerator) -> void:
	var p := _p()
	if p.has("mazzetto"):
		s["mazzi"] = []
		s["scartati"] = []
		for g in s.giocatori.size():
			var m := []
			for c in p.mazzetto.get("carte", []):
				for k in int(c.get("copie", 1)):
					m.append(_carta(c))
			mescola(m, rng)
			s.mazzi.append(m)
			s.scartati.append([])
	if p.get("mercato", false):   # le carte in vendita: una pila scoperta per nome
		s["mercato"] = []
		for c in s.mazzo:
			var x: Array = s.mercato.filter(func(y): return y.titolo == c.titolo)
			if x.is_empty():
				c["copie"] = 1
				s.mercato.append(c)
			else:
				x[0].copie += 1
		s.mazzo = []
	mescola(s.mazzo, rng)
	for k in int(p.get("mano", 0)):
		for g in s.giocatori.size():
			_pesca_una(s, g, rng)
	for k in int(p.get("fila", 0)):
		if not s.mazzo.is_empty():
			s.fila.append(s.mazzo.pop_back())
	scrivi(s, "Si comincia.")
	_rendita(s, 0)
	_salta(s, rng)

# ---------- costi: una carta di "sconti" davanti a te vale come risorsa a ogni pagamento, senza consumarsi ----------
func _da_pagare(s: Dictionary, g: int, costo) -> Dictionary:
	var c: Dictionary = (costo as Dictionary).duplicate() if costo is Dictionary else {}
	var sconti: Dictionary = _p().get("sconti", {})
	if not sconti.is_empty():
		for x in s.davanti[g]:
			for k in chiavi(x):
				for r in sconti.get(k, {}):
					if int(c.get(r, 0)) > 0:
						c[r] = maxi(0, int(c[r]) - int(sconti[k][r]))
	return c

func _puo(s: Dictionary, g: int, costo) -> bool:
	var c := _da_pagare(s, g, costo)
	for r in c:
		if (int(s.risorse[g].get(r, 0)) if s.has("risorse") else 0) < int(c[r]):
			return false
	return true

func _paga(s: Dictionary, g: int, costo) -> void:
	var c := _da_pagare(s, g, costo)
	for r in c:
		if int(c[r]) != 0:
			s.risorse[g][r] -= int(c[r])

func _prendi(s: Dictionary, g: int, che) -> void:
	if che is Dictionary:
		for r in che:
			s.risorse[g][r] = int(s.risorse[g].get(r, 0)) + int(che[r])

func _rendita(s: Dictionary, g: int) -> void:
	_prendi(s, g, _p().get("rendita"))

func _prezzo_gioco(c: Dictionary):
	return c.get("per_giocare") if _p().has("mazzetto") else c.get("costo")

func _prezzo_compra(c: Dictionary):
	if not _p().get("risorse", {}).has("acquisti"):
		return c.get("costo")
	var x: Dictionary = c.get("costo", {}).duplicate()
	x["acquisti"] = 1
	return x

func _effetti(c: Dictionary) -> Array:
	var po: Dictionary = _p().get("poteri", {})
	var out := []
	for k in chiavi(c):
		out.append_array(po.get(k, []))
	return out

func _solo_risorse(c: Dictionary) -> bool:
	var e := _effetti(c)
	return not e.is_empty() and not c.has("per_giocare") and e.all(func(x): return x.keys() == ["prendi"])

func mosse(s: Dictionary, g: int) -> Array:
	_p()
	return [] if g != int(s.turno) or s.finita else (_fam if _fam else self)._opzioni(s, g)

func _opzioni(s: Dictionary, g: int) -> Array:
	_p()
	var out := []
	var mano: Array = s.mani[g]
	if not s.get("scelte", []).is_empty():
		var x: Dictionary = s.scelte[0]
		if x.tipo == "bersaglio":
			for h in _bersagli(s, g, x.effetto):
				out.append({"testo": _testo_bersaglio(s, h, x.effetto), "azione": "bersaglio", "chi": h})
			return out
		for i in mano.size():
			out.append({"testo": "%s %s" % ["Elimina" if x.tipo == "elimina" else "Scarta", mano[i].titolo], "azione": x.tipo, "zona": "mano", "indice": i})
		if x.tipo == "elimina" and not out.is_empty():
			out.append({"testo": "Non eliminare", "azione": "passa"})
		return out
	var libera: bool = int(s.fase) < _libere.size() and _libere[int(s.fase)]
	for a in (_fasi[int(s.fase)] if int(s.fase) < _fasi.size() else []):
		match a:
			"pesca_mazzo":
				if not s.mazzo.is_empty() or (s.has("mazzi") and s.mazzi[g].size() + s.scartati[g].size() > 0):
					out.append({"testo": "Pesca dal mazzo", "azione": a, "zona": "mazzo", "indice": 0})
			"pesca_fila":
				for i in s.fila.size():
					out.append({"testo": "Prendi %s" % s.fila[i].titolo, "azione": a, "zona": "fila", "indice": i})
			"gioca":
				# con il mazzo personale le carte senza poteri (quelle che danno solo punti) non si giocano
				if s.has("mazzi") and mano.filter(_solo_risorse).size() > 1:
					out.append({"testo": "Gioca tutte le risorse", "azione": "gioca_tutte"})
				for i in mano.size():
					if _puo(s, g, _prezzo_gioco(mano[i])) and (not s.has("mazzi") or not _effetti(mano[i]).is_empty()):
						out.append({"testo": "Gioca %s" % mano[i].titolo, "azione": a, "zona": "mano", "indice": i})
			"scarta":
				for i in mano.size():
					out.append({"testo": "Scarta %s" % mano[i].titolo, "azione": a, "zona": "mano", "indice": i})
			"compra_fila", "compra_mercato":
				var zona: String = a.trim_prefix("compra_")
				for i in s[zona].size():
					var c: Dictionary = s[zona][i]
					if int(c.get("copie", 1)) > 0 and _puo(s, g, _prezzo_compra(c)):
						out.append({"testo": "Compra %s%s" % [c.titolo, " (%s)" % costo_testo(c.costo) if c.has("costo") else ""], "azione": a, "zona": zona, "indice": i})
			"incassa":
				out.append({"testo": "Incassa %s" % costo_testo(_p().incasso), "azione": a})
			"passa":
				out.append({"testo": "Passa", "azione": a})
	if libera and not out.is_empty():
		out.append({"testo": "Finisci", "azione": "fine"})
	return out

func applica(s: Dictionary, m: Dictionary, rng: RandomNumberGenerator) -> void:
	_p()
	if _fam:
		_fam._forzati = _forzati
		_fam.applica(s, m, rng)
		return
	var g := int(s.turno)
	var i := int(m.get("indice", 0))
	var nome := str(s.giocatori[g].nome)
	s.mosse += 1
	if not s.get("scelte", []).is_empty():
		_risolvi(s, g, m, rng)
		_salta(s, rng)
		return
	var libera: bool = _libere[int(s.fase)]
	match str(m.azione):
		"pesca_mazzo":
			_pesca_una(s, g, rng)
			scrivi(s, "%s pesca dal mazzo." % nome)
		"pesca_fila":
			var c: Dictionary = s.fila.pop_at(i)
			s.mani[g].append(c)
			if not s.mazzo.is_empty():
				s.fila.insert(i, s.mazzo.pop_back())
			scrivi(s, "%s prende %s." % [nome, c.titolo])
		"gioca":
			_gioca(s, g, i, rng)
		"gioca_tutte":
			for k in range(s.mani[g].size() - 1, -1, -1):
				if _solo_risorse(s.mani[g][k]):
					_gioca(s, g, k, rng)
		"scarta":
			var c: Dictionary = s.mani[g].pop_at(i)
			_scarti_di(s, g).append(c)
			scrivi(s, "%s scarta %s." % [nome, c.titolo])
			_prendi(s, g, _p().get("scarto_rende"))
		"compra_fila", "compra_mercato":
			var c: Dictionary
			if str(m.azione) == "compra_fila":
				c = s.fila.pop_at(i)
				if not s.mazzo.is_empty():
					s.fila.insert(i, s.mazzo.pop_back())
			else:
				s.mercato[i].copie -= 1
				c = s.mercato[i].duplicate(true)
				c.erase("copie")
			_paga(s, g, _prezzo_compra(c))
			scrivi(s, "%s compra %s." % [nome, c.titolo])
			if s.has("mazzi"):
				s.scartati[g].append(c)
			else:
				s.davanti[g].append(c)
				_poteri(s, g, c, rng)
		"incassa":
			_prendi(s, g, _p().incasso)
			scrivi(s, "%s incassa %s." % [nome, costo_testo(_p().incasso)])
		"fine":
			pass
		_:
			scrivi(s, "%s passa." % nome)
	if not libera or str(m.azione) == "fine":
		s.fase += 1
	_salta(s, rng)

func _gioca(s: Dictionary, g: int, i: int, rng: RandomNumberGenerator) -> void:
	var c: Dictionary = s.mani[g].pop_at(i)
	_paga(s, g, _prezzo_gioco(c))
	s.davanti[g].append(c)
	scrivi(s, "%s gioca %s." % [s.giocatori[g].nome, c.titolo])
	_poteri(s, g, c, rng)

## Dove vanno le carte scartate da g: nei suoi scarti se ha il mazzo personale.
func _scarti_di(s: Dictionary, g: int) -> Array:
	return s.scartati[g] if s.has("scartati") else s.scarti

## Passa alla prima fase in cui si può fare qualcosa; a fine turno guarda se la partita è finita.
func _salta(s: Dictionary, rng: RandomNumberGenerator) -> void:
	var n: int = s.giocatori.size()
	while not s.get("scelte", []).is_empty():
		if not _opzioni(s, int(s.turno)).is_empty():
			return
		s.scelte.pop_front()
	for k in n * (_fasi.size() + 1) * (20 if _p().has("rendita") else 1) + 1:
		if int(s.fase) >= _fasi.size():
			if s.has("mazzi"):
				_ripulisci(s, int(s.turno), rng)
			if not s.ancora:
				s.turno = (int(s.turno) + 1) % n
				if s.turno == 0:
					s.round += 1
			s.ancora = false
			s.fase = 0
			if _fine(s):
				_chiudi(s)
				return
			_rendita(s, int(s.turno))
		if not _opzioni(s, int(s.turno)).is_empty():
			return
		s.fase += 1
	_chiudi(s)   # nessuno può più fare niente

## Mazzo personale, a fine turno: carte giocate e mano negli scarti, risorse da capo, mano nuova.
func _ripulisci(s: Dictionary, g: int, rng: RandomNumberGenerator) -> void:
	s.scartati[g].append_array(s.davanti[g])
	s.scartati[g].append_array(s.mani[g])
	s.davanti[g] = []
	s.mani[g] = []
	if s.has("risorse"):
		s.risorse[g] = _interi(_p().risorse)
	for k in int(_p().get("mano", 0)):
		_pesca_una(s, g, rng)

func _chiudi(s: Dictionary) -> void:
	s.finita = true
	scrivi(s, "Fine della partita.")

func _fine(s: Dictionary) -> bool:
	if int(s.mosse) >= massimo:
		return true
	for f in _p().get("fine", []):
		if f.get("fine_giro", false) and int(s.turno) != 0:
			continue
		if f.get("mazzo_vuoto", false) and s.mazzo.is_empty():
			return true
		if f.has("davanti") and s.davanti.any(func(d): return d.size() >= int(f.davanti)):
			return true
		if f.has("round") and int(s.round) > int(f.round):
			return true
		if f.has("punti") and punteggi(s).any(func(x): return x >= int(f.punti) if int(f.punti) > 0 else x <= int(f.punti)):
			return true
		if f.has("pile_vuote") and s.get("mercato", []).filter(func(c): return int(c.copie) == 0).size() >= int(f.pile_vuote):
			return true
		if f.has("pila") and s.get("mercato", []).any(func(c): return c.titolo == f.pila and int(c.copie) == 0):
			return true
	return false

func _pesca_una(s: Dictionary, g: int, rng: RandomNumberGenerator) -> void:
	if s.has("mazzi"):
		if s.mazzi[g].is_empty():
			s.mazzi[g] = s.scartati[g]
			s.scartati[g] = []
			mescola(s.mazzi[g], rng)
		if not s.mazzi[g].is_empty():
			s.mani[g].append(s.mazzi[g].pop_back())
	elif not s.mazzo.is_empty():
		s.mani[g].append(s.mazzo.pop_back())

func _poteri(s: Dictionary, g: int, c: Dictionary, rng: RandomNumberGenerator) -> void:
	for e in _effetti(c):
		_effetto(s, g, e, rng)

func _altri(s: Dictionary, g: int) -> Array:
	var n: int = s.giocatori.size()
	return range(1, n).map(func(k): return (g + k) % n)

func _effetto(s: Dictionary, g: int, e: Dictionary, rng: RandomNumberGenerator) -> void:
	var altri := _altri(s, g)
	for k in int(e.get("pesca", 0)):
		_pesca_una(s, g, rng)
	_prendi(s, g, e.get("prendi"))
	var su := str(e.get("da", ""))
	if su == "scelto":   # un solo bersaglio possibile: niente domanda
		var chi := _bersagli(s, g, e)
		if chi.size() == 1:
			_colpo(s, g, chi[0], e, rng)
		elif chi.size() > 1:
			var x := {}
			for q in ["ruba", "scartano", "colpisce"]:
				if int(e.get(q, 0)) != 0:
					x[q] = int(e[q])
			_domanda(s, {"tipo": "bersaglio", "effetto": x})
	else:
		if e.has("ruba") or e.has("colpisce"):
			var da: Array = altri
			if su == "prossimo":
				da = altri.slice(0, 1)
			elif su != "tutti" and not (e.has("colpisce") and su == ""):
				var piu: int = altri[0]
				for x in altri:
					if s.mani[x].size() > s.mani[piu].size():
						piu = x
				da = [piu]
			for x in da:
				_colpo(s, g, x, {"ruba": e.get("ruba", 0), "colpisce": e.get("colpisce", 0)}, rng)
		if e.has("scartano"):
			for x in altri:
				_colpo(s, g, x, {"scartano": e.scartano}, rng)
	for q in ["scarti", "elimina"]:
		for k in int(e.get(q, 0)):
			_domanda(s, {"tipo": q})
	s.extra[g] += int(e.get("punti", 0))
	if e.get("ancora", false):
		s.ancora = true

func _domanda(s: Dictionary, x: Dictionary) -> void:
	if not s.has("scelte"):
		s["scelte"] = []
	s.scelte.append(x)

func _bersagli(s: Dictionary, g: int, e: Dictionary) -> Array:
	return _altri(s, g).filter(func(x): return int(e.get("colpisce", 0)) != 0 or not s.mani[x].is_empty())

func _testo_bersaglio(s: Dictionary, x: int, e: Dictionary) -> String:
	var n := str(s.giocatori[x].nome)
	var out := []
	if e.has("ruba"):
		out.append("Ruba %d a %s" % [int(e.ruba), n])
	if e.has("scartano"):
		out.append("%s scarta %d" % [n, int(e.scartano)])
	if e.has("colpisce"):
		out.append("Togli %d %s a %s" % [int(e.colpisce), "punto" if int(e.colpisce) == 1 else "punti", n])
	return ", ".join(out)

func _colpo(s: Dictionary, g: int, x: int, e: Dictionary, rng: RandomNumberGenerator) -> void:
	for k in int(e.get("ruba", 0)):
		if not s.mani[x].is_empty():
			s.mani[g].append(s.mani[x].pop_at(rng.randi_range(0, s.mani[x].size() - 1)))
			scrivi(s, "%s ruba una carta a %s." % [s.giocatori[g].nome, s.giocatori[x].nome])
	for k in int(e.get("scartano", 0)):
		if not s.mani[x].is_empty():
			_scarti_di(s, x).append(s.mani[x].pop_at(rng.randi_range(0, s.mani[x].size() - 1)))
	if int(e.get("colpisce", 0)) != 0:
		s.extra[x] -= int(e.colpisce)
		scrivi(s, "%s toglie %d a %s." % [s.giocatori[g].nome, int(e.colpisce), s.giocatori[x].nome])

func _risolvi(s: Dictionary, g: int, m: Dictionary, rng: RandomNumberGenerator) -> void:
	var x: Dictionary = s.scelte.pop_front()
	if str(m.azione) == "bersaglio":
		_colpo(s, g, int(m.chi), x.effetto, rng)
	elif str(m.azione) != "passa":
		var c: Dictionary = s.mani[g].pop_at(int(m.indice))
		(_scarti_di(s, g) if x.tipo == "scarti" else s.scarti).append(c)
		scrivi(s, "%s %s %s." % [s.giocatori[g].nome, "scarta" if x.tipo == "scarti" else "elimina", c.titolo])

func finita(s: Dictionary) -> bool:
	return bool(s.finita)

## Le carte che danno punti: quelle davanti; con il mazzo personale tutte le proprie.
func _contate(s: Dictionary, g: int) -> Array:
	return s.mazzi[g] + s.scartati[g] + s.mani[g] + s.davanti[g] if s.has("mazzi") else s.davanti[g]

func punteggi(s: Dictionary) -> Array:
	_p()
	if _fam:
		return _fam.punteggi(s)
	var tutte := range(s.giocatori.size()).map(func(g): return _contate(s, g))
	var out := []
	for g in s.giocatori.size():
		var d: Array = tutte[g]
		var t := int(s.extra[g])
		for r in _p().get("punti", []):
			var p := int(r.get("punti", 0))
			if r.get("valori", false):
				for c in d:
					t += int(c.valore)
			elif r.has("mano"):
				t += int(r.mano) * s.mani[g].size()
			elif r.has("seme"):
				t += p * d.filter(func(c): return c.seme == r.seme).size()
			elif r.has("valore"):
				t += p * d.filter(func(c): return int(c.valore) == int(r.valore)).size()
			elif r.has("carta"):
				t += p * d.filter(func(c): return c.titolo == r.carta).size()
			elif r.has("risorsa"):
				t += p * ((int(s.risorse[g].get(r.risorsa, 0)) if s.has("risorse") else 0) / int(r.get("ogni", 1)))
			elif r.has("maggioranza"):
				var n: Array = tutte.map(func(x): return x.filter(func(c): return c.seme == r.maggioranza).size())
				if n[g] > 0 and n[g] == n.max() and n.count(n[g]) == 1:
					t += p
			elif r.has("scala"):
				t += p * _scale(d, int(r.scala))
			elif r.has("gruppo"):
				t += p * _gruppi(d, str(r.gruppo), int(r.get("quanti", 0)))
		out.append(t)
	return out

## Solo per chi guarda: i punti di adesso senza le voci sulle carte in mano, che contano a fine partita.
func punti_in_vista(s: Dictionary) -> Array:
	var out := punteggi(s)
	if finita(s):
		return out
	for r in _p().get("punti", []):
		if r.has("mano") and not r.get("valori", false):
			for g in out.size():
				out[g] -= int(r.mano) * s.mani[g].size()
	return out

func _conta(d: Array, tipo: String) -> Array:
	var n := {}
	for c in d:
		var k := str({"stesso_valore": c.valore, "uguali": c.titolo}.get(tipo, c.seme))
		if k != "" and k != "0":   # una carta senza seme o senza valore non fa gruppo
			n[k] = int(n.get(k, 0)) + 1
	return n.values()

func _gruppi(d: Array, tipo: String, q: int) -> int:
	if q < 1 or not tipo in ["semi_diversi", "stesso_seme", "stesso_valore", "uguali"]:
		return 0
	var n := _conta(d, tipo)
	var out := 0
	if tipo != "semi_diversi":
		for x in n:
			out += int(x) / q
		return out
	while true:
		n = n.filter(func(x): return x > 0)
		n.sort()
		n.reverse()
		if n.size() < q:
			break
		for i in q:
			n[i] -= 1
		out += 1
	return out

func _scale(d: Array, q: int) -> int:
	if q < 1:
		return 0
	var per_seme := {}
	for c in d:
		if c.seme == "":
			continue
		if not per_seme.has(c.seme):
			per_seme[c.seme] = []
		if not int(c.valore) in per_seme[c.seme]:
			per_seme[c.seme].append(int(c.valore))
	var out := 0
	for seme in per_seme:
		var v: Array = per_seme[seme]
		v.sort()
		var lung := 0
		var prima := -999
		for x in v:
			lung = lung + 1 if x == prima + 1 else 1
			prima = x
			if lung == q:
				out += 1
				lung = 0
				prima = -999
	return out

func vincitore(s: Dictionary) -> int:
	var p := punteggi(s)
	var testa := range(p.size()).filter(func(g): return p[g] == p.max())
	for r in _p().get("pareggio", []):
		var v := testa.map(func(g): return -s.mani[g].size() if r == "meno_mano" else s.davanti[g].size() if r == "piu_davanti" else 0)
		var tenuti := []
		for i in testa.size():
			if v[i] == v.max():
				tenuti.append(testa[i])
		testa = tenuti
	return testa[0] if testa.size() == 1 else -1

func valuta(s: Dictionary, g: int) -> float:
	var p := punteggi(s)
	var altri := 0
	for i in p.size():
		if i != g:
			altri = maxi(altri, p[i])
	var out := float(p[g] - altri)
	if _fam and s.has("offerte"):   # le aste contano anche i soldi e le carte vinte
		return _fam.valuta(s, g)
	if _fam:
		return out + (0.3 * s.mani[g].size() if not s.has("dadi") else 0.0)
	out += 0.3 * s.mani[g].size()
	if s.has("mazzi"):
		if not s.finita:   # un mazzo più ricco promette punti
			for c in _contate(s, g):
				out += 0.2 * _somma(c.get("costo"))
	elif s.has("risorse"):
		out += 0.2 * _somma(s.risorse[g])
	return out

func vista(s: Dictionary, g: int) -> Dictionary:
	_p()
	if _fam:
		return _fam.vista(s, g)
	var v := s.duplicate(true)
	var coperte := func(n: int) -> Array: return range(n).map(func(_i): return {"coperta": true})
	v.mazzo = coperte.call(s.mazzo.size())
	v["plance"] = []
	var pt := punti_in_vista(s)
	for i in s.giocatori.size():
		if i != g:
			v.mani[i] = coperte.call(s.mani[i].size())
		v.plance.append({"carte": s.davanti[i], "punti": pt[i], "vuota": "Nessuna carta"})
		if s.has("risorse"):
			v.plance[i]["risorse"] = s.risorse[i]
	if s.has("mazzi"):   # al centro del tavolo c'è il proprio mazzo; quello degli altri si vede solo come numero
		v["mio_mazzo"] = coperte.call(s.mazzi[g].size())
		for i in s.giocatori.size():
			v.mazzi[i] = coperte.call(s.mazzi[i].size())
			v.plance[i]["testo"] = "mazzo %d · scarti %d" % [s.mazzi[i].size(), s.scartati[i].size()]
	for z in ["fila", "mercato"]:
		if s.has(z):
			v["costi_" + z] = s[z].map(func(c): return "/".join((c.costo as Dictionary).values().map(func(x): return str(x))) if c.has("costo") else "")
	if s.has("mercato"):
		v["copie"] = s.mercato.map(func(c): return {"tipo": "tessera", "colore": "#F4EFE6", "testo": "×%d" % int(c.copie)})
	return v

## Per l'AI: le carte che g non vede si rimescolano.
func determinizza(stato: Dictionary, g: int, rng: RandomNumberGenerator) -> Dictionary:
	_p()
	if _fam:
		return _fam.determinizza(stato, g, rng)
	var s := stato.duplicate(true)
	if s.has("mazzi"):   # di ognuno si sa quali carte ha, non in che ordine
		for i in s.mani.size():
			var p: Array = s.mazzi[i] if i == g else s.mazzi[i] + s.mani[i]
			mescola(p, rng)
			if i != g:
				var q: int = s.mani[i].size()
				s.mani[i] = p.slice(0, q)
				p = p.slice(q)
			s.mazzi[i] = p
		mescola(s.mazzo, rng)
		return s
	var ignote: Array = s.mazzo.duplicate()
	for i in s.mani.size():
		if i != g:
			ignote.append_array(s.mani[i])
	mescola(ignote, rng)
	for i in s.mani.size():
		if i != g:
			var n: int = s.mani[i].size()
			s.mani[i] = ignote.slice(0, n)
			ignote = ignote.slice(n)
	s.mazzo = ignote
	return s

## Le mosse che un avversario sensato prende in considerazione (ia.gd). Con il mazzo personale: prima si gioca tutto, poi si
## compra il meglio.
func mosse_ia(s: Dictionary, g: int) -> Array:
	var l := mosse(s, g)
	if _fam:
		return _fam.mosse_ia(s, g)
	if not s.has("mazzi") or l.size() < 2:
		return l
	var mano: Array = s.mani[g]
	if not s.get("scelte", []).is_empty():
		if s.scelte[0].tipo != "elimina":
			return l
		return _migliore(l, func(m): return -0.5 if m.azione == "passa" else -_somma(mano[m.indice].get("costo")) - (0.4 if not _effetti(mano[m.indice]).is_empty() else 0.0))
	var tutte := l.filter(func(m): return m.azione == "gioca_tutte")
	if not tutte.is_empty():
		return tutte
	var gioca := l.filter(func(m): return m.azione == "gioca")
	if not gioca.is_empty():
		return _migliore(gioca, func(m): return _effetti(mano[m.indice]).map(func(e): return 3 if e.get("prendi", {}).has("azioni") else 2 if e.has("pesca") else 1).max())
	var compra := l.filter(func(m): return str(m.azione).begins_with("compra"))
	if compra.is_empty():
		return l
	var vendita: Array = (s.get("mercato", []) + s.fila).filter(func(c): return int(c.get("copie", 1)) > 0)
	var caro: int = vendita.map(func(c): return _somma(c.get("costo"))).max()
	var tardi := _tardi(s)
	var costo := func(m) -> int: return _somma(s[m.zona][m.indice].get("costo"))
	var buone := compra.filter(func(m): return costo.call(m) > 0 if not _effetti(s[m.zona][m.indice]).is_empty() else (costo.call(m) == caro or tardi))
	if buone.is_empty():
		var via := l.filter(func(m): return m.azione in ["fine", "passa"])
		return (via + l).slice(0, 1)
	var top: int = buone.map(costo).max()
	return buone.filter(func(m): return costo.call(m) >= top - 1)

static func _migliore(l: Array, voto: Callable) -> Array:
	var v := l.map(voto)
	return [l[v.find(v.max())]]

func _tardi(s: Dictionary) -> bool:
	var n: int = s.giocatori.size()
	for f in _p().get("fine", []):
		if f.has("round") and int(s.round) > int(f.round) - 3 or f.get("mazzo_vuoto", false) and s.mazzo.size() < 4 * n:
			return true
		if f.has("pila") and s.get("mercato", []).any(func(c): return c.titolo == f.pila and int(c.copie) <= n + 1):
			return true
		if f.has("pile_vuote") and s.get("mercato", []).filter(func(c): return int(c.copie) < 2).size() >= int(f.pile_vuote) - 1:
			return true
	return false

func riepilogo(s: Dictionary, g: int) -> Array:
	_p()
	return _fam.riepilogo(s, g) if _fam else super(s, g)

## Le zone del tavolo, quando aspetto.json non le ha: ogni famiglia mostra quello che serve per decidere.
static func zone_caselle(aspetto: Dictionary) -> Array:
	var p: Dictionary = aspetto.get("partita", {}) if aspetto.get("partita") is Dictionary else {}
	var altri := {"id": "altri", "tipo": "plancia", "dati": "plance", "di": "altri", "x": 0.85, "y": 0.12, "larghezza": 0.27, "altezza": 0.2}
	if p.has("dadi"):
		var zd := [   # i punti di tutti sono nella barra in alto e nella tabella
			{"id": "dadi", "tipo": "dadi", "dati": "dadi", "x": 0.5, "y": 0.2, "dimensione": minf(0.09, 0.36 / maxf(1.0, float(p.dadi.get("quanti", 5))))},
			{"id": "in_ballo", "tipo": "contatore", "dati": "in_ballo", "x": 0.5, "y": 0.33}]
		if p.dadi.has("scheda"):
			zd.append({"id": "scheda", "tipo": "tabella", "dati": "tabella", "x": 0.5, "y": 0.68, "larghezza": 0.86, "altezza": 0.58})
		return zd
	var zone := [
		{"id": "mazzo", "tipo": "mazzo", "dati": "mazzo", "x": 0.1, "y": 0.3, "x_telefono": 0.5, "y_telefono": 0.12, "etichetta": "Mazzo"}, altri,
		{"id": "plancia", "tipo": "plancia", "dati": "plance", "di": "io", "x": 0.4, "y": 0.58, "larghezza": 0.7, "altezza": 0.22},
		{"id": "mano", "tipo": "mano", "dati": "mani", "di": "io", "x": 0.4, "y": 0.86, "etichetta": "La tua mano"}]
	if p.has("prese"):
		zone[2] = {"id": "mie", "tipo": "contatore", "dati": "mie_prese", "x": 0.4, "y": 0.66, "x_telefono": 0.5, "y_telefono": 0.62}   # la mano può avere molte carte: la plancia le ruberebbe spazio
		if not p.prese.get("pesca", false):
			zone.remove_at(0)
		zone.append({"id": "presa", "tipo": "fila", "dati": "presa", "x": 0.42, "y": 0.28, "x_telefono": 0.5, "y_telefono": 0.42, "etichetta": "La presa in corso", "coppie": "chi_presa"})
		if p.prese.has("briscola"):
			zone.append({"id": "briscola", "tipo": "carta", "dati": "briscola_carta", "x": 0.2, "y": 0.28, "x_telefono": 0.2, "y_telefono": 0.14, "etichetta": "Briscola"})
	if p.has("draft") and not p.draft.get("azzera", false):
		zone.remove_at(0)
	if p.has("asta"):   # niente mano: al centro le carte in vendita e, se non è segreta, l'offerta più alta
		zone.pop_back()
		zone.append({"id": "fila", "tipo": "fila", "dati": "fila", "x": 0.42, "y": 0.3, "x_telefono": 0.5, "y_telefono": 0.46, "etichetta": "In vendita"})
		if p.asta.tipo != "segreta":
			zone.append({"id": "offerta", "tipo": "contatore", "dati": "offerta", "x": 0.7, "y": 0.3, "x_telefono": 0.5, "y_telefono": 0.66, "etichetta": "Offerta"})
	if p.has("mazzetto"):   # il mazzo sul tavolo è il proprio
		zone[0]["dati"] = "mio_mazzo"
		zone[0]["etichetta"] = "Il tuo mazzo"
	if int(p.get("fila", 0)) > 0:
		zone.append({"id": "fila", "tipo": "fila", "dati": "fila", "x": 0.42, "y": 0.3, "x_telefono": 0.5, "y_telefono": 0.4, "etichetta": "Al centro", "costi": "costi_fila"})
	if p.get("mercato", false):
		var n: int = p.get("mazzo", {}).get("carte", []).size()
		zone.append({"id": "mercato", "tipo": "fila", "dati": "mercato", "x": 0.44, "y": 0.24, "x_telefono": 0.5, "y_telefono": 0.36, "etichetta": "Il mercato", "costi": "costi_mercato", "coppie": "copie", "scala": minf(1.0, 7.5 / maxf(1.0, n))})
		if p.has("mazzetto"):
			zone.remove_at(0)   # il posto serve al mercato: quante carte restano nel proprio mazzo è scritto nella plancia
			zone[-1]["x"] = 0.4
	return zone
