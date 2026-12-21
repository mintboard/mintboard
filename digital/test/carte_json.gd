extends SceneTree
## M58.2: il mazzo da carte.json (nucleo/regole.gd: mazzo_carte, opzioni, mazzo):
##   godot --headless --path digital -s res://test/carte_json.gd
## Copie ripetute (assente = 1), titolo dal nome, colore della fazione dalle opzioni, numeri interi; senza carte.json niente cambia.

const Regole = preload("res://nucleo/regole.gd")

var errori := []

func _ok(c: bool, msg: String) -> void:
	if not c:
		errori.append(msg)

func _init() -> void:
	var r = Regole.new()
	r._carte_json = {"carte": [
		{"id": "a", "nome": "Corvo", "copie": 3, "fazione": "Valdombra", "costo": {"moneta": 1.0}},
		{"id": "b", "nome": "Quercia", "copie": 1, "fazione": "Bosco"},
		{"id": "c", "titolo": "Pioggia", "fazione": ""},
		{"id": "d", "nome": "Due", "fazione": ["Bosco", "Valdombra"]}],
		"opzioni": {"fazione": {"nome": "Fazione", "multipla": false, "valori": [{"nome": "Bosco", "colore": "#DDEFE3"}, {"nome": "Valdombra", "colore": "#6B3FA0"}]}}}
	var m: Array = r.mazzo()
	_ok(m.size() == 6, "6 carte (3 + 1 + 1 + 1), non %d" % m.size())
	_ok(m.filter(func(c): return c.id == "a").size() == 3, "3 copie di a")
	_ok(m.map(func(c): return c.n) == [0, 1, 2, 3, 4, 5], "ogni copia ha il suo n")
	_ok(m[0].titolo == "Corvo" and m[4].titolo == "Pioggia", "titolo dal nome, o il suo")
	_ok(m[0].costo.moneta is int, "i numeri interi restano interi")
	_ok(m[0].fazione_colore == "#6B3FA0" and m[3].fazione_colore == "#DDEFE3", "colore della fazione")
	_ok(not m[4].has("fazione_colore"), "senza fazione niente colore")
	_ok(m[5].fazione_colore == "#DDEFE3", "più fazioni: il colore della prima")
	_ok(r.opzioni().fazione.valori.size() == 2, "opzioni leggibili dalle regole")
	m[0].titolo = "x"
	_ok(m[1].titolo == "Corvo", "le copie sono indipendenti")
	var vuoto = Regole.new()
	vuoto._carte_json = {}
	_ok(vuoto.mazzo().is_empty() and vuoto.opzioni().is_empty(), "senza carte.json il mazzo resta vuoto")
	# M57.8c: filtro per collezione (aspetto.json › tavolo.collezioni; "base" = senza collezione); plance & co. fuori dal mazzo
	var col = Regole.new()
	col._carte_json = {"carte": [{"id": "a"}, {"id": "b", "collezione": "c-x", "copie": 2}, {"id": "c", "collezione": "c-y", "componente": "carte"},
		{"id": "p", "collezione": "c-p", "componente": "plancia"}]}
	col._collezioni = []
	_ok(col.mazzo_carte().size() == 4, "senza scelta tutte le carte, plancia esclusa")
	col._collezioni = ["c-x"]
	_ok(col.mazzo_carte().map(func(c): return c.id) == ["b", "b"], "solo la collezione scelta")
	col._collezioni = ["base", "c-y"]
	_ok(col.mazzo_carte().map(func(c): return c.id) == ["a", "c"], "base = le carte senza collezione")
	_ok(col.mazzo_carte("", "c-x").size() == 2 and col.mazzo_carte("", "").size() == 4, "collezione esplicita e tutte")
	_ok(col.mazzo_carte("", "c-p").is_empty(), "una plancia non è mai una carta")
	col._collezioni = ["c-sparita"]
	_ok(col.mazzo_carte().size() == 4, "collezioni scelte sparite: tutte le carte")
	print("carte_json: ", "ok" if errori.is_empty() else "ERRORI %s" % [errori])
	quit(0 if errori.is_empty() else 1)
