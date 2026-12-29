extends "res://nucleo/carte_dati.gd"
## Giochi di dadi a dati ("partita.dadi"): una scheda di combinazioni, oppure tenta la sorte. Gemello di motore-web/dadi.mjs.
## Formato: motore-web/guide/dadi.md. Non si estende da un gioco: ci passa carte_dati.gd.

var _memo := {}

func _init() -> void:
	massimo = 2500

func _r() -> Dictionary:
	return _p().dadi

func _f() -> int:
	return int(_r().get("facce", 6))

func _quanti() -> int:
	return int(_r().get("quanti", 5))

func _prepara(s: Dictionary, _rng: RandomNumberGenerator) -> void:
	s["dadi"] = []
	for i in _quanti():
		s.dadi.append({"facce": _f(), "valore": 1, "colore": "#F4EFE6", "tenuto": false, "fuori": false, "lancio": 0})
	s["ballo"] = 0
	if _r().has("scheda"):
		s["schede"] = s.giocatori.map(func(_g): return _r().scheda.map(func(_c): return null))
	scrivi(s, "Si comincia.")
	_da_capo(s)

func _da_capo(s: Dictionary) -> void:
	s["tirati"] = false
	s["lanci"] = int(_r().get("lanci", 3))
	for d in s.dadi:
		d.tenuto = false
		d.fuori = false

func _conti(v: Array) -> Array:
	var n := []
	n.resize(_f() + 1)
	n.fill(0)
	for x in v:
		n[x] += 1
	return n

func _serie(n: Array) -> int:
	var m := 0
	var k := 0
	for f in range(1, _f() + 1):
		k = k + 1 if n[f] > 0 else 0
		m = maxi(m, k)
	return m

static func _tot(v: Array) -> int:
	var t := 0
	for x in v:
		t += int(x) if x != null else 0
	return t

static func _somma_punti(c: Dictionary) -> bool:
	return c.get("punti") is String

## I punti di una casella della scheda con questi dadi.
func _vale(c: Dictionary, v: Array) -> int:
	var n := _conti(v)
	if c.has("faccia"):
		return n[int(c.faccia)] * int(c.get("punti", c.faccia))
	var ord := n.slice(1)
	ord.sort()
	ord.reverse()
	if c.has("uguali") and ord[0] < int(c.uguali):
		return 0
	if c.has("gruppi"):
		for i in c.gruppi.size():
			if i >= ord.size() or ord[i] < int(c.gruppi[i]):
				return 0
	if c.has("scala") and _serie(n) < int(c.scala):
		return 0
	return _tot(v) if _somma_punti(c) else int(c.get("punti", 0))

## Tenta la sorte: i punti di dadi messi da parte tutti insieme, -1 se uno non serve a niente.
func _parte(v: Array) -> int:
	if v.is_empty():
		return 0
	var k := v.duplicate()
	k.sort()
	if _memo.has(k):
		return _memo[k]
	var n := _conti(k)
	var f: int = k[0]
	var best := -1
	for c in _r().sorte.vale:
		var p: int = int(c.punti[f - 1]) if c.punti is Array else int(c.punti)
		var via := []
		if c.has("faccia"):
			if int(c.faccia) != f:
				continue
			via = [f]
		elif c.has("uguali"):
			via.resize(int(c.uguali))
			via.fill(f)
		elif c.has("scala"):
			if f + int(c.scala) - 1 > _f():
				continue
			via = range(f, f + int(c.scala))
		else:
			var g: Array = c.gruppi.duplicate()
			g.sort()
			g.reverse()
			if v.size() == _tot(g) and _vale({"gruppi": g, "punti": 1}, v) > 0:
				best = maxi(best, p)
			continue
		var resto := k.duplicate()   # toglie i dadi della combinazione e conta il resto
		var ci_sono := true
		for x in via:
			var i := resto.find(x)
			if i < 0:
				ci_sono = false
				break
			resto.remove_at(i)
		if ci_sono:
			var r := _parte(resto)
			if r >= 0:
				best = maxi(best, r + p)
	_memo[k] = best
	return best

## I gruppi di dadi (posizioni) che si possono mettere da parte, con i loro punti.
func _validi(v: Array) -> Array:
	var out := []
	for m in range(1, 1 << v.size()):
		var i := range(v.size()).filter(func(k): return m & (1 << k) != 0)
		var p := _parte(i.map(func(k): return v[k]))
		if p > 0:
			out.append({"i": i, "p": p})
	return out

func _blocca(s: Dictionary, i: int) -> Dictionary:
	return {"testo": "%s il %d" % ["Libera" if s.dadi[i].tenuto else "Tieni", int(s.dadi[i].valore)], "azione": "blocca", "zona": "dadi", "indice": i}

static func _quanti_dadi(n: int) -> String:
	return "%d %s" % [n, "dado" if n == 1 else "dadi"]

func _opzioni(s: Dictionary, g: int) -> Array:
	if not s.tirati:
		return [{"testo": "Tira i dadi", "azione": "tira"}]
	var out := []
	var tutti := range(s.dadi.size())
	if s.has("schede"):
		if int(s.lanci) > 0:
			var liberi_n: int = tutti.filter(func(i): return not s.dadi[i].tenuto).size()
			if liberi_n > 0:
				out.append({"testo": "Ritira %s" % _quanti_dadi(liberi_n), "azione": "tira"})
			for i in tutti:
				out.append(_blocca(s, i))
		var v := tutti.map(func(i): return int(s.dadi[i].valore))
		for i in _r().scheda.size():
			if s.schede[g][i] == null:
				out.append({"testo": "%s: %d" % [_r().scheda[i].nome, _vale(_r().scheda[i], v)], "azione": "segna", "voce": i})
		return out
	var minimo := int(_r().sorte.get("minimo", 0))
	if not _r().sorte.has("vale"):
		out.append({"testo": "Tira ancora", "azione": "tira"})
		if int(s.ballo) >= minimo:
			out.append({"testo": "Fermati: +%d" % int(s.ballo), "azione": "ferma"})
		return out
	var vivi := tutti.filter(func(i): return not s.dadi[i].fuori)
	var presi := vivi.filter(func(i): return s.dadi[i].tenuto)
	var utili := {}
	for x in _validi(vivi.map(func(i): return int(s.dadi[i].valore))):
		for k in x.i:
			utili[vivi[k]] = true
	var p := _parte(presi.map(func(i): return int(s.dadi[i].valore)))
	var liberi := vivi.size() - presi.size()
	if p > 0:
		out.append({"testo": "Metti da parte %d e tira %s" % [p, _quanti_dadi(liberi if liberi > 0 else _quanti())], "azione": "tira"})
		if int(s.ballo) + p >= minimo:
			out.append({"testo": "Fermati: +%d" % (int(s.ballo) + p), "azione": "ferma"})
	for i in vivi:
		if utili.has(i):
			out.append(_blocca(s, i))
	return out

func applica(s: Dictionary, m: Dictionary, rng: RandomNumberGenerator) -> void:
	var g := int(s.turno)
	var nome := str(s.giocatori[g].nome)
	s.mosse += 1
	if str(m.azione) == "blocca":
		var d: Dictionary = s.dadi[int(m.indice)]
		d.tenuto = not d.tenuto
		return
	if str(m.azione) == "segna":
		var c: Dictionary = _r().scheda[int(m.voce)]
		var p := _vale(c, s.dadi.map(func(d): return int(d.valore)))
		s.schede[g][int(m.voce)] = p
		scrivi(s, "%s segna %d in %s." % [nome, p, c.nome])
		_passa(s)
		return
	var con_vale: bool = _r().has("sorte") and _r().sorte.has("vale")
	if con_vale and s.tirati:   # i dadi scelti vanno da parte
		var presi: Array = s.dadi.filter(func(d): return d.tenuto and not d.fuori)
		s.ballo += _parte(presi.map(func(d): return int(d.valore)))
		for d in presi:
			d.fuori = true
	if str(m.azione) == "ferma":
		s.extra[g] += int(s.ballo)
		scrivi(s, "%s si ferma: +%d." % [nome, int(s.ballo)])
		_passa(s)
		return
	if con_vale and s.dadi.all(func(d): return d.fuori):   # tutti da parte: si tirano di nuovo tutti
		for d in s.dadi:
			d.tenuto = false
			d.fuori = false
	var v := []
	for d in s.dadi:
		if d.tenuto:
			_forzati.pop_front()   # la correzione di un lancio dice i valori di tutti i dadi, anche di quelli fermi
			continue
		d.valore = tira(rng, _f())
		d.lancio += 1
		v.append(d.valore)
	var esce := "%s tira %s" % [nome, ", ".join(v.map(func(x): return str(x)))]
	s.tirati = true
	s.lanci -= 1
	if s.has("schede"):
		scrivi(s, "%s." % esce)
		return
	if _validi(v).is_empty() if con_vale else v.any(func(x): return _perde(x)):
		scrivi(s, "%s: perde %d." % [esce, int(s.ballo)])
		_passa(s)
		return
	if not con_vale:
		s.ballo += _tot(v)
	scrivi(s, "%s." % esce)

func _perde(x: int) -> bool:
	return _r().sorte.perde.any(func(y): return int(y) == x)

func _passa(s: Dictionary) -> void:
	s.ballo = 0
	_da_capo(s)
	s.turno = (int(s.turno) + 1) % s.giocatori.size()
	if s.turno == 0:
		s.round += 1
	if _fine(s) or (s.has("schede") and s.schede.all(func(x): return x.all(func(y): return y != null))):
		_chiudi(s)

## Il premio della scheda: {prime: n, almeno: n, punti: n}.
func _premio(x: Array) -> int:
	var b = _r().get("premio")
	return int(b.punti) if b is Dictionary and _tot(x.slice(0, int(b.prime))) >= int(b.almeno) else 0

func punteggi(s: Dictionary) -> Array:
	return range(s.extra.size()).map(func(g): return int(s.extra[g]) + (_tot(s.schede[g]) + _premio(s.schede[g]) if s.has("schede") else 0))

func determinizza(stato: Dictionary, _g: int, _rng: RandomNumberGenerator) -> Dictionary:
	return stato.duplicate(true)   # niente di nascosto

func vista(s: Dictionary, g: int) -> Dictionary:
	var v := s.duplicate(true)
	var p := punteggi(s)
	v["plance"] = p.map(func(x): return {"punti": x})
	if s.has("schede"):
		var righe := []
		for i in _r().scheda.size():
			righe.append({"nome": _r().scheda[i].nome, "colore": str(s.giocatori[g].get("colore", "#D9B44A")), "valori": s.schede.map(func(x): return str(int(x[i])) if x[i] != null else "")})
		v["tabella"] = {"colonne": s.giocatori.map(func(x): return str(x.nome).left(8)), "righe": righe}
		v["in_ballo"] = "Lanci rimasti: %d" % int(s.lanci)
	else:
		v["in_ballo"] = "In ballo: %d" % int(s.ballo)
	return v

func riepilogo(s: Dictionary, _g: int) -> Array:
	return [{"testo": "Round", "valore": str(s.round)}, {"testo": "Lanci rimasti", "valore": str(s.lanci)} if s.has("schede") else {"testo": "In ballo", "valore": str(s.ballo)}]

## L'avversario fa i conti, non prove a caso: una mossa sola.
func mosse_ia(s: Dictionary, g: int) -> Array:
	var l := mosse(s, g)
	if l.size() < 2:
		return l
	var fai := func(azione: String, voce := -1) -> Array: return l.filter(func(m): return m.azione == azione and (voce < 0 or m.voce == voce)).slice(0, 1)
	var metti := func(tieni: Array) -> Array:
		for k in s.dadi.size():
			if not s.dadi[k].fuori and s.dadi[k].tenuto != (k in tieni):
				return l.filter(func(m): return m.azione == "blocca" and m.indice == k)
		return []
	var meta := 1000000000
	for f in _p().get("fine", []):
		if f.has("punti"):
			meta = mini(meta, int(f.punti) - int(s.extra[g]))
	if s.has("schede"):
		var v: Array = s.dadi.map(func(d): return int(d.valore))
		var best := {}
		for i in _r().scheda.size():
			if s.schede[g][i] != null:
				continue
			var x := _piano(_r().scheda[i], v, int(s.lanci))
			x["y"] = x.stima - _piano(_r().scheda[i], [], int(_r().get("lanci", 3))).stima   # quanto va meglio del solito
			x["voce"] = i
			if best.is_empty() or x.y > best.y:
				best = x
		if int(s.lanci) <= 0 or best.tieni.size() == _quanti():
			return fai.call("segna", best.voce)
		var b: Array = metti.call(best.tieni)
		return b if not b.is_empty() else fai.call("tira")
	if not _r().sorte.has("vale"):
		var q := _sorte(_quanti())
		var f: Array = fai.call("ferma")
		return f if not f.is_empty() and (int(s.ballo) >= meta or (1.0 - q[0]) * (s.ballo + q[1]) <= s.ballo) else fai.call("tira")
	var vivi := range(s.dadi.size()).filter(func(i): return not s.dadi[i].fuori)
	var minimo := int(_r().sorte.get("minimo", 0))
	var best := {}
	for x in _validi(vivi.map(func(i): return int(s.dadi[i].valore))):
		var ora: int = int(s.ballo) + x.p
		var resto: int = vivi.size() - x.i.size()
		var q := _sorte(resto if resto > 0 else _quanti())
		var ancora: float = (1.0 - q[0]) * (ora + q[1])
		var ferma := ora >= minimo and (ora >= meta or ora >= ancora)
		var y := float(ora) if ferma else ancora
		if best.is_empty() or y > best.y:
			best = {"y": y, "ferma": ferma, "tieni": x.i.map(func(k): return vivi[k])}
	var b: Array = metti.call(best.tieni)
	return b if not b.is_empty() else fai.call("ferma" if best.ferma else "tira")

## Con d dadi: probabilità di perdere tutto e punti medi se va bene, su un campione fisso di lanci.
func _sorte(d: int) -> Array:
	var chiave := "d%d" % d
	if _memo.has(chiave):
		return _memo[chiave]
	var tot := int(pow(_f(), d))
	var n := mini(tot, 300)
	var perse := 0
	var punti := 0
	for k in n:
		var c: int = (k * 7919 + 13) % tot if tot > n else k
		var v := []
		for i in d:
			v.append(c % _f() + 1)
			c /= _f()
		if _r().sorte.has("vale"):
			var x := _validi(v)
			if x.is_empty():
				perse += 1
			else:
				punti += x.map(func(y): return y.p).max()
		elif v.any(func(x): return _perde(x)):
			perse += 1
		else:
			punti += _tot(v)
	_memo[chiave] = [float(perse) / n, float(punti) / maxi(1, n - perse)]
	return _memo[chiave]

## Per una casella: quali dadi (posizioni) tenere e quanti punti aspettarsi con r lanci ancora. v vuoto = turno appena iniziato.
func _piano(c: Dictionary, v: Array, r: int) -> Dictionary:
	var n := _conti(v)
	var F := _f()
	var N := _quanti()
	var q := 1.0 - pow((F - 1.0) / F, r)
	var media := (F + 1) / 2.0
	if not v.is_empty() and _vale(c, v) > 0 and not c.has("faccia") and not _somma_punti(c):
		return {"stima": float(_vale(c, v)), "tieni": range(v.size())}
	var prendi := func(voglio: Array) -> Array:
		var m := voglio.duplicate()
		var out := []
		for i in v.size():
			if m[v[i]] > 0:
				m[v[i]] -= 1
				out.append(i)
		return out
	var voglio := []
	voglio.resize(F + 1)
	voglio.fill(0)
	if c.has("faccia"):
		var f := int(c.faccia)
		voglio[f] = n[f]
		return {"stima": int(c.get("punti", f)) * (n[f] + (N - n[f]) * q), "tieni": prendi.call(voglio)}
	var p := 1.0
	var facce := range(1, F + 1)
	facce.sort_custom(func(a, b): return n[a] > n[b] or (n[a] == n[b] and a > b))
	if c.has("uguali"):
		var ho: int = n[facce[0]]
		voglio[facce[0]] = ho
		p = _almeno(int(c.uguali) - ho, N - ho, q)
	elif c.has("gruppi"):
		for i in c.gruppi.size():
			var ho := mini(n[facce[i]], int(c.gruppi[i]))
			voglio[facce[i]] = ho
			p *= pow(q, int(c.gruppi[i]) - ho)
	elif c.has("scala"):
		var meglio := -1
		for da in range(1, F - int(c.scala) + 2):
			var w := range(F + 1).map(func(i): return 1 if i >= da and i < da + int(c.scala) and n[i] > 0 else 0)
			if _tot(w) > meglio:
				meglio = _tot(w)
				voglio = w
		p = pow(1.0 - pow(1.0 - 1.0 / F, r * maxi(1, N - meglio)), int(c.scala) - meglio)
	else:
		voglio = range(F + 1).map(func(i): return n[i] if i > media or r == 0 else 0)
	var t: Array = prendi.call(voglio)
	var tot: float = _tot(t.map(func(i): return v[i])) + (N - t.size()) * media * (1.0 + 0.15 * r)
	if _somma_punti(c) and c.has("uguali") and _vale(c, v) > 0:
		for i in v.size():
			if v[i] > media and not i in t:
				t.append(i)
	return {"stima": p * (tot if _somma_punti(c) else float(c.punti)) if r > 0 or v.is_empty() else float(_vale(c, v)), "tieni": t}

## Probabilità di almeno k successi su d dadi.
static func _almeno(k: int, d: int, q: float) -> float:
	var p := 0.0
	var b := 1.0
	for i in d + 1:
		if i >= k:
			p += b * pow(q, i) * pow(1.0 - q, d - i)
		b = b * (d - i) / (i + 1)
	return p
