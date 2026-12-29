extends "res://nucleo/carte_dati.gd"
## Giochi di aste a dati ("partita.asta"): le carte si vendono a lotti e chi offre di più paga e se le tiene davanti.
## Gemello di motore-web/aste.mjs. Formato: motore-web/guide/aste.md. Non si estende da un gioco: ci passa carte_dati.gd.

func _a() -> Dictionary:
	return _p().asta

func _lotti() -> int:
	return int(_a().get("lotto", 1))

func _minimo() -> int:
	return int(_a().get("minimo", 1))

func _soldi(s: Dictionary, g: int) -> int:
	return int(s.risorse[g].get(_a().moneta, 0))

## Il meno che si può offrire adesso.
func _serve(s: Dictionary) -> int:
	return _minimo() if _a().tipo == "segreta" else maxi(_minimo(), int(s.offerta) + 1)

func _prepara(s: Dictionary, rng: RandomNumberGenerator) -> void:
	mescola(s.mazzo, rng)
	s["apre"] = 0
	scrivi(s, "Si comincia.")
	_lotto(s)

## Un'asta nuova: rendita a tutti, le carte in vendita al centro.
func _lotto(s: Dictionary) -> void:
	s.fila = []
	s["offerte"] = s.giocatori.map(func(_g): return null)
	s["fuori"] = s.giocatori.map(func(_g): return false)
	s["offerta"] = 0
	s["vincente"] = -1
	if _fine(s) or s.mazzo.size() < _lotti():
		_chiudi(s)
		return
	for g in s.giocatori.size():
		_rendita(s, g)
	for k in _lotti():
		s.fila.append(s.mazzo.pop_back())
	s.turno = int(s.apre)
	_avanza(s)

## Il primo, da s.turno in poi, che ha ancora da dire la sua e può permetterselo; se non c'è, si assegna.
func _avanza(s: Dictionary) -> void:
	var n: int = s.giocatori.size()
	var rilancio: bool = _a().tipo == "rilancio"
	for k in n:
		var g := (int(s.turno) + k) % n
		if (s.fuori[g] or g == int(s.vincente)) if rilancio else s.offerte[g] != null:
			continue
		if _soldi(s, g) >= _serve(s):
			s.turno = g
			return
		if rilancio:
			s.fuori[g] = true
		else:
			s.offerte[g] = 0
	_assegna(s)

func _assegna(s: Dictionary) -> void:
	var n: int = s.giocatori.size()
	if _a().tipo == "segreta":   # a parità vince chi viene prima a partire da chi ha aperto
		for k in n:
			var h := (int(s.apre) + k) % n
			if int(s.offerte[h]) >= _minimo() and int(s.offerte[h]) > int(s.offerta):
				s.offerta = int(s.offerte[h])
				s.vincente = h
		scrivi(s, "Offerte: %s." % ", ".join(range(n).map(func(h): return "%s %d" % [s.giocatori[h].nome, int(s.offerte[h])])))
	var g := int(s.vincente)
	var carte: Array = s.fila
	var titoli := ", ".join(carte.map(func(c): return str(c.titolo)))
	s["evento"] = {"carte": carte, "chi": g, "prezzo": s.offerta}
	s.fila = []
	if g < 0:
		s.scarti.append_array(carte)
		scrivi(s, "Nessuna offerta: %s si scarta." % titoli)
	else:
		s.risorse[g][_a().moneta] -= int(s.offerta)
		scrivi(s, "%s vince %s per %d." % [s.giocatori[g].nome, titoli, int(s.offerta)])
		for c in carte:
			s.davanti[g].append(c)
			_poteri(s, g, c, null)   # i poteri delle aste non pescano: il caso non serve
	s.apre = g if str(_a().get("apre", "turno")) == "vincitore" and g >= 0 else (int(s.apre) + 1) % n
	s.round += 1
	_lotto(s)

func _opzioni(s: Dictionary, g: int) -> Array:
	var out := []
	var segreta: bool = _a().tipo == "segreta"
	if segreta:
		out.append({"testo": "Non offro", "azione": "passa", "quante": 0})
	for q in range(_serve(s), _soldi(s, g) + 1):
		out.append({"testo": "Offri %d" % q, "azione": "offri", "quante": q})
	if not segreta:
		out.append({"testo": "Passa", "azione": "passa", "quante": 0})
	return out

func applica(s: Dictionary, m: Dictionary, _rng: RandomNumberGenerator) -> void:
	var g := int(s.turno)
	var nome := str(s.giocatori[g].nome)
	var q := int(m.get("quante", 0))
	s.mosse += 1
	s["evento"] = null
	if _a().tipo == "segreta":
		s.offerte[g] = q if m.azione == "offri" else 0
		scrivi(s, "%s ha deciso." % nome)
	elif m.azione == "offri":
		s.offerte[g] = q
		s.offerta = q
		s.vincente = g
		scrivi(s, "%s offre %d." % [nome, q])
	else:
		s.offerte[g] = 0
		s.fuori[g] = true
		scrivi(s, "%s passa." % nome)
	s.turno = (g + 1) % s.giocatori.size()
	if int(s.mosse) >= massimo:
		_chiudi(s)
		return
	_avanza(s)

## Quanto un giocatore sensato arriva a spendere per un lotto: circa il doppio della sua parte, se restano tante aste.
func _tetto(s: Dictionary, g: int) -> int:
	var carte := int(s.mazzo.size() / _lotti()) + 1
	var con_round: Array = _p().get("fine", []).filter(func(f): return int(f.get("round", 0)) != 0)
	var restano := maxi(2, mini(carte, int(con_round[0].round) - int(s.round) + 1 if not con_round.is_empty() else carte))
	return maxi(_minimo(), ceili(2.0 * _soldi(s, g) / restano))

func mosse_ia(s: Dictionary, g: int) -> Array:
	var l := mosse(s, g)
	if l.size() < 2:
		return l
	var tetto := _tetto(s, g)
	var buone := l.filter(func(m): return m.quante <= tetto)
	if _a().tipo != "rilancio":
		return buone
	# a rilancio si sale di uno alla volta
	return buone.filter(func(m): return m.azione == "offri").slice(0, 1) + l.filter(func(m): return m.azione == "passa")

func determinizza(stato: Dictionary, g: int, rng: RandomNumberGenerator) -> Dictionary:
	var s := super(stato, g, rng)
	if _a().tipo == "segreta":   # le offerte segrete degli altri non si conoscono
		for h in s.offerte.size():
			if s.offerte[h] != null and h != g:
				var q := rng.randi_range(0, mini(_soldi(s, h), _tetto(s, h)))
				s.offerte[h] = q if q >= _minimo() else 0
	return s

func valuta(s: Dictionary, g: int) -> float:
	var p := punteggi(s)
	var altri := 0
	for i in p.size():
		if i != g:
			altri = maxi(altri, p[i])
	return p[g] - altri + 0.2 * _soldi(s, g) + 0.3 * s.davanti[g].size()

## Con le buste chiuse delle offerte degli altri si sa solo che ci sono (-1).
func vista(s: Dictionary, g: int) -> Dictionary:
	var v := super(s, g)
	var segreta: bool = _a().tipo == "segreta"
	for h in s.offerte.size():
		if s.offerte[h] == null:
			continue
		if segreta:
			if h != g:
				v.offerte[h] = -1
			v.plance[h]["testo"] = "ha deciso"
		else:
			v.plance[h]["testo"] = "passa" if s.fuori[h] or int(s.offerte[h]) == 0 else "offre %d" % int(s.offerte[h])
	return v

func riepilogo(s: Dictionary, g: int) -> Array:
	var base: Array = super(s, g).filter(func(x): return not str(x.testo).begins_with("In mano"))   # nelle aste non ci sono mani
	return base + ([] if _a().tipo == "segreta" else [{"testo": "Offerta", "valore": str(int(s.offerta))}])
