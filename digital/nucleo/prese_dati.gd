extends "res://nucleo/carte_dati.gd"
## Giochi di prese a dati ("partita.prese"). Gemello di motore-web/prese.mjs. Formato: motore-web/guide/prese.md
## Non si estende da un gioco: ci passa carte_dati.gd.

func _r() -> Dictionary:
	return _p().prese

func _prepara(s: Dictionary, rng: RandomNumberGenerator) -> void:
	s.merge({"presa": [], "chi": [], "prese": [], "promesse": [], "apre": 0, "ultima": -1, "briscola": "", "briscola_carta": {}})
	for g in s.giocatori.size():
		s.prese.append(0)
		s.promesse.append(-1)
	scrivi(s, "Si comincia.")
	_distribuisci(s, rng)

func _distribuisci(s: Dictionary, rng: RandomNumberGenerator) -> void:
	var n: int = s.giocatori.size()
	var d = _r().get("distribuisci")
	s.mazzo = _crea_mazzo()
	mescola(s.mazzo, rng)
	var quante: int = int(d[int(s.round) - 1]) if d is Array else (s.mazzo.size() / n if d is String else int(_p().get("mano", 0)))
	for k in quante:
		for g in n:
			_pesca_una(s, g, rng)
	var b := str(_r().get("briscola", ""))
	s.briscola = "" if b == "scoperta" else b
	s.briscola_carta = {}
	if b == "scoperta" and not s.mazzo.is_empty():   # va in fondo al mazzo: se si pesca, è l'ultima
		s.briscola_carta = s.mazzo.pop_back()
		s.mazzo.push_front(s.briscola_carta)
		s.briscola = s.briscola_carta.seme
	s.apre = (int(s.round) - 1) % n
	s.turno = s.apre
	scrivi(s, "Mano %d: %d carte a testa%s." % [int(s.round), quante, ", briscola %s" % s.briscola if s.briscola != "" else ", senza briscola"])

func _e(c: Dictionary, quale: String) -> bool:
	var elenco: Array = _r().get(quale, [])
	return not elenco.is_empty() and chiavi(c).any(func(k): return elenco.any(func(x): return (str(int(x)) if x is float else str(x)) == k))

## Il seme a cui rispondere: quello della prima carta con un seme; nessuno se prima è uscita una carta che vince sempre.
func _seme(s: Dictionary) -> String:
	for c in s.presa:
		if _e(c, "vince_sempre"):
			return ""
		if c.seme != "" and not _e(c, "perde_sempre"):
			return c.seme
	return ""

func _forza(c: Dictionary) -> int:
	return _r().forza.map(func(x): return int(x)).find(int(c.valore)) if _r().has("forza") else int(c.valore)

## La posizione della carta che vince la presa.
func _vince(s: Dictionary) -> int:
	for i in s.presa.size():
		if _e(s.presa[i], "vince_sempre"):
			return i
	var seme := _seme(s)
	var v := 0
	var meglio := -1
	for k in s.presa.size():
		var c: Dictionary = s.presa[k]
		if c.seme == "" or _e(c, "perde_sempre"):
			continue
		var x := 2000 + _forza(c) if c.seme == s.briscola else (1000 + _forza(c) if c.seme == seme else -1)
		if x > meglio:
			meglio = x
			v = k
	return v

func _opzioni(s: Dictionary, g: int) -> Array:
	var mano: Array = s.mani[g]
	var out := []
	if _r().has("promessa") and int(s.promesse[g]) < 0:
		var vietata := -1
		if _r().promessa.get("ultimo_vincolato", false):
			var tot := 0
			var tutte := true
			for i in s.promesse.size():
				if i != g:
					tot += int(s.promesse[i])
					tutte = tutte and int(s.promesse[i]) >= 0
			if tutte:
				vietata = mano.size() - tot
		for k in mano.size() + 1:
			if k != vietata:
				out.append({"testo": "Prometti %d" % k, "azione": "prometti", "quante": k})
		return out
	var seme := _seme(s)
	var obbligo := str(_r().get("obbligo", "seme"))
	var speciale := func(c) -> bool: return c.seme == "" or _e(c, "vince_sempre") or _e(c, "perde_sempre")
	var deve := ""
	if seme != "" and obbligo != "nessuno":
		var ha := func(x) -> bool: return mano.any(func(c): return c.seme == x and not speciale.call(c))
		if ha.call(seme):
			deve = seme
		elif obbligo == "seme_poi_briscola" and s.briscola != "" and ha.call(s.briscola):
			deve = s.briscola
	for i in mano.size():
		if deve == "" or mano[i].seme == deve or speciale.call(mano[i]):
			out.append({"testo": "Gioca %s" % mano[i].titolo, "azione": "gioca", "zona": "mano", "indice": i})
	return out

func applica(s: Dictionary, m: Dictionary, rng: RandomNumberGenerator) -> void:
	var g := int(s.turno)
	var n: int = s.giocatori.size()
	s.mosse += 1
	s.erase("evento")
	s.turno = (g + 1) % n
	if str(m.azione) == "prometti":
		s.promesse[g] = int(m.quante)
		scrivi(s, "%s promette %d." % [s.giocatori[g].nome, int(m.quante)])
		return
	var c: Dictionary = s.mani[g].pop_at(int(m.indice))
	s.presa.append(c)
	s.chi.append(g)
	scrivi(s, "%s gioca %s." % [s.giocatori[g].nome, c.titolo])
	if s.presa.size() < n:
		return
	var w: int = s.chi[_vince(s)]
	var t := "%s vince la presa." % s.giocatori[w].nome
	scrivi(s, t)
	s["evento"] = {"n": s.mosse, "testo": t, "zona": "presa", "carte": s.presa, "chi": s.chi, "verso": w}   # il tavolo la mostra ancora per un momento
	s.davanti[w].append_array(s.presa)
	s.prese[w] += 1
	s.presa = []
	s.chi = []
	if _r().get("pesca", false):
		for k in n:
			_pesca_una(s, (w + k) % n, rng)
	s.turno = w
	s.apre = w
	s.ultima = w
	if s.mani.all(func(x): return x.is_empty()):
		_fine_mano(s, rng)

## Fine della mano: si segnano i punti, poi si ridistribuisce tutto il mazzo.
func _fine_mano(s: Dictionary, rng: RandomNumberGenerator) -> void:
	var p := punteggi(s)
	var pr = _r().get("promessa")
	var righe := []
	for g in s.giocatori.size():
		var t := int(p[g])
		for r in _p().get("punti", []):
			if r.has("ultima_presa") and g == int(s.ultima):
				t += int(r.ultima_presa)
		if pr is Dictionary:
			var d := absi(int(s.prese[g]) - int(s.promesse[g]))
			t += int(pr.get("scarto", 0)) * d if d > 0 else int(pr.get("giusta", 0)) + int(pr.get("per_presa", 0)) * int(s.prese[g])
		var piu := t - int(s.extra[g])
		righe.append("%s %s%d" % [s.giocatori[g].nome, "" if piu < 0 else "+", piu])
		s.extra[g] = t
		s.davanti[g] = []
	for g in s.giocatori.size():
		s.prese[g] = 0
		s.promesse[g] = -1
	scrivi(s, "Fine della mano: %s." % ", ".join(righe))
	s.round += 1
	var d = _r().get("distribuisci")
	if s.get("immaginata", false) or (d is Array and int(s.round) > d.size()) or _fine(s):
		_chiudi(s)
	else:
		_distribuisci(s, rng)

func punteggi(s: Dictionary) -> Array:
	var per := 0
	for r in _p().get("punti", []):
		per += int(r.get("prese", 0))
	var p := super(s)
	for g in p.size():
		p[g] += per * int(s.prese[g])
	return p

## L'avversario ragiona su questa mano sola: le altre sono solo rumore.
func determinizza(stato: Dictionary, g: int, rng: RandomNumberGenerator) -> Dictionary:
	var nota: bool = not stato.briscola_carta.is_empty() and not stato.mazzo.is_empty()
	if nota:
		stato = stato.duplicate()
		stato.mazzo = stato.mazzo.slice(1)
	var s := super(stato, g, rng)
	if nota:
		s.mazzo.push_front(s.briscola_carta)
	s["immaginata"] = true
	return s

func vista(s: Dictionary, g: int) -> Dictionary:
	var v := super(s, g)
	for i in s.giocatori.size():
		var r := {"promesse": s.promesse[i]} if _r().has("promessa") and int(s.promesse[i]) >= 0 else {}
		r["prese"] = s.prese[i]
		v.plance[i] = {"punti": v.plance[i].punti, "risorse": r}
	if s.briscola != "" and s.briscola_carta.is_empty():   # briscola fissa: si mostra il suo seme
		v.briscola_carta = {"titolo": s.briscola, "seme": s.briscola, "colore": _p().mazzo.get("semi", {}).get(s.briscola, "#888888")}
	var chi: Array = s.chi if not s.chi.is_empty() else s.get("evento", {}).get("chi", [])
	v["chi_presa"] = chi.map(func(x): return {"forma": "meeple", "giocatore": x})   # sotto ogni carta, chi l'ha giocata
	v["mie_prese"] = " · ".join(v.plance[g].risorse.keys().map(func(k): return "Le tue %s: %d" % [k, int(v.plance[g].risorse[k])]))
	return v

func riepilogo(s: Dictionary, g: int) -> Array:
	return super(s, g) + [{"testo": "Briscola", "valore": s.briscola if s.briscola != "" else "nessuna"}]
