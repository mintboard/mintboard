extends RefCounted
## Una partita: le regole, lo stato, il caso con il seme, la storia delle mosse.
## Tutto è deterministico: stesso seme + stesse mosse = stessa partita (così l'online manda solo le mosse).

signal cambiata

var regole
var stato := {}
var seme := 0
var rng := RandomNumberGenerator.new()
var mosse_fatte: Array = []
var _istantanee: Array = []   # per annullare in locale

func _init(r, giocatori: Array, s: int) -> void:
	regole = r
	seme = s
	rng.seed = s
	stato = regole.setup(giocatori, rng)

func di_turno() -> int:
	return regole.di_turno(stato)

func mosse(g: int) -> Array:
	return [] if finita() else regole.mosse(stato, g)

func finita() -> bool:
	return regole.finita(stato)

## Applica una mossa (deve essere tra quelle legali del giocatore di turno). Restituisce false se non è legale.
## Una mossa legale con "chiede_testo" arriva con "valore" (il testo scritto dal giocatore), che passa alle regole.
## forzati: i risultati che tira() deve dare durante questa mossa (per correggere un lancio di dadi).
func gioca(mossa: Dictionary, forzati: Array = [], giocatore := -1) -> bool:
	# nei giochi senza turni (info().tempo_reale) la mossa è di chi la fa, non di chi "è di turno"
	var g := giocatore if giocatore >= 0 else (int(mossa._g) if mossa.has("_g") else di_turno())
	var legali: Array = mosse(g)
	var trovata = null
	for m in legali:
		if _uguali(m, mossa):
			trovata = m
			break
	if trovata == null:
		push_warning("Mossa non legale: %s" % JSON.stringify(mossa))
		return false
	if mossa.has("valore"):
		trovata = trovata.duplicate(true)
		trovata["valore"] = mossa.valore
	if giocatore >= 0 or mossa.has("_g"):
		# senza turni le regole leggono chi ha mosso da "_g"
		trovata = trovata.duplicate(true)
		trovata["_g"] = g
	# M43.3: la storia tiene una copia: una mossa può puntare a dati dello stato (una carta) che poi cambiano
	var registrata: Dictionary = trovata.duplicate(true)
	_istantanee.append({"stato": stato.duplicate(true), "rng": rng.state, "n": mosse_fatte.size()})
	regole._forzati = forzati.duplicate()
	regole.applica(stato, trovata, rng)
	regole._forzati = []
	mosse_fatte.append(registrata)
	cambiata.emit()
	return true

## Torna a prima dell'ultima mossa (solo in locale).
func annulla() -> bool:
	if _istantanee.is_empty():
		return false
	var s: Dictionary = _istantanee.pop_back()
	stato = s.stato
	rng.state = s.rng
	mosse_fatte.resize(s.n)
	cambiata.emit()
	return true

## Torna all'inizio (stesso seme: la partita rigiocata con le stesse mosse è identica).
func ricomincia() -> void:
	while annulla():
		pass

## Cambia il risultato di un dado: torna alla mossa che l'ha tirato, la rigioca con quel risultato (le regole lo
## ricevono da tira()) e rifà le mosse successive finché restano legali. percorso: dove stanno i dadi nello stato.
## Restituisce quante mosse successive non si sono potute rifare (0 = tutto rifatto).
func cambia_dado(percorso: String, indice: int, valore) -> int:
	var ora = _leggi(stato, percorso)
	if not ora is Array or indice >= ora.size():
		return 0
	# la mossa che ha prodotto i dadi attuali: l'ultima dopo la quale i dadi sono cambiati
	var k := _istantanee.size() - 1
	var dopo = ora
	while k >= 0:
		var prima = _leggi(_istantanee[k].stato, percorso)
		if JSON.stringify(prima) != JSON.stringify(dopo):
			break
		dopo = prima
		k -= 1
	var voluti: Array = (ora as Array).duplicate(true)
	if voluti[indice] is Dictionary:
		voluti[indice]["valore"] = valore
	else:
		voluti[indice] = valore
	if k < 0:   # dadi mai tirati da una mossa (stato iniziale): si cambia il valore e basta
		_scrivi_dado(percorso, indice, valore)
		cambiata.emit()
		return 0
	var da_rifare: Array = mosse_fatte.slice(int(_istantanee[k].n))
	while _istantanee.size() > k:
		annulla()
	var forzati := voluti.map(func(d): return d.get("valore") if d is Dictionary else d)
	gioca(da_rifare[0], forzati)
	var saltate := 0
	for i in range(1, da_rifare.size()):
		if not gioca(da_rifare[i]):
			saltate = da_rifare.size() - i
			break
	# se le regole non usano tira(), il valore si scrive direttamente
	var adesso = _leggi(stato, percorso)
	if adesso is Array and indice < adesso.size():
		var v = adesso[indice].get("valore") if adesso[indice] is Dictionary else adesso[indice]
		if str(v) != str(valore):
			_scrivi_dado(percorso, indice, valore)
	cambiata.emit()
	return saltate

func _scrivi_dado(percorso: String, indice: int, valore) -> void:
	var a = _leggi(stato, percorso)
	if a[indice] is Dictionary:
		a[indice]["valore"] = valore
	else:
		a[indice] = valore

static func _leggi(d, percorso: String):
	for parte in percorso.split("."):
		if d is Dictionary and d.has(parte):
			d = d[parte]
		else:
			return null
	return d

## Due mosse sono la stessa se coincidono tutti i campi tranne il testo.
## Confronto profondo che ignora "testo" e tratta 2 e 2.0 come uguali (il JSON dell'online rende float tutti i numeri).
static func _uguali(a: Dictionary, b: Dictionary) -> bool:
	for k in a:
		if not k in ["testo", "valore", "_g"] and (not b.has(k) or not _pari(a[k], b[k])):
			return false
	for k in b:
		if not k in ["testo", "valore", "_g"] and not a.has(k):
			return false
	return true

static func _pari(x, y) -> bool:
	if (x is int or x is float) and (y is int or y is float):
		return is_equal_approx(float(x), float(y))
	if x is Dictionary and y is Dictionary:
		return _uguali(x, y)
	if x is Array and y is Array:
		if x.size() != y.size():
			return false
		for i in x.size():
			if not _pari(x[i], y[i]):
				return false
		return true
	return str(x) == str(y)
