extends SceneTree
## M57.8c: plance, tappetino e segnapunti sul tavolo (interfaccia/componenti.gd):
##   godot --headless --path digital -s res://test/componenti.gd
## Righe lette da carte.json, plancia per fazione o in ordine con le copie, mazzo e scarti sul tappetino, casella dei punti.

const Componenti = preload("res://interfaccia/componenti.gd")

var errori := []

func _ok(c: bool, msg: String) -> void:
	if not c:
		errori.append(msg)

func _init() -> void:
	_ok(Componenti.new({"carte": [{"id": "a"}]}).vuoto(), "solo carte: niente componenti")
	var c = Componenti.new({"carte": [
		{"id": "a"},
		{"id": "t", "componente": "tappetino", "misure": {"w": 600, "h": 300}, "aree": [
			{"tipo": "zona", "nome": "Pesca", "ruolo": "mazzo", "x": 0, "y": 0, "w": 100, "h": 100},
			{"tipo": "zona", "nome": "Scarti", "ruolo": "scarti", "x": 500, "y": 200, "w": 100, "h": 100},
			{"tipo": "zona", "nome": "Mercato", "x": 200, "y": 100, "w": 200, "h": 100}]},
		{"id": "p1", "componente": "plancia", "misure": {"w": 200, "h": 100}, "copie": 2},
		{"id": "p2", "componente": "plancia", "misure": {"w": 200, "h": 100}, "fazione": "Lago"},
		{"id": "s", "componente": "segnapunti", "misure": {"w": 300, "h": 60}, "aree": [
			{"tipo": "tracciato", "nome": "Giri", "caselle": [{"n": 0}]},
			{"tipo": "tracciato", "nome": "Punti", "punteggio": true, "caselle": [{"n": 0}, {"n": 5}, {"n": 10}]}]}]})
	_ok(not c.vuoto() and c.plance.size() == 3, "3 plance (2 copie + 1)")
	c.fazioni = ["", "Lago", ""]
	_ok(c.plancia_di(0).id == "p1" and c.plancia_di(1).id == "p2" and c.plancia_di(2).id == "p2", "per fazione, se no in ordine")
	c.fazioni = []
	_ok(c.plancia_di(3).id == "p1", "ripetute se sono meno dei giocatori")
	var zone := [{"id": "mazzo", "tipo": "mazzo"}, {"id": "pila_scarti", "tipo": "pila"}, {"id": "mercato", "tipo": "fila", "etichetta": "Mercato"}, {"id": "mano", "tipo": "mano"}]
	c.layout(Vector2(1600, 900), 0, [1], zone)
	_ok(c.pos_zona("mazzo") != null and c.pos_zona("pila_scarti") != null and c.pos_zona("mercato") != null, "mazzo, scarti e per nome sul tappetino")
	_ok(c.pos_zona("mano") != null and c.pos_zona("mano").y > c.r_tappetino.end.y and c.pos_zona("mano").y < c.r_plance[0].position.y, "la mano tra il tappetino e la tua plancia")
	_ok(c.h_carta > 0.0 and c.h_carta <= 100.0 * c.r_tappetino.size.x / 600.0, "le carte entrano nelle zone del tappetino")
	_ok(c.r_tappetino.encloses(Rect2(c.pos_zona("mazzo"), Vector2.ZERO)), "il mazzo cade dentro il tappetino")
	_ok(c.r_plance[0].position.y > c.r_tappetino.end.y and c.r_plance[1].end.y < c.r_tappetino.position.y, "la tua plancia sotto, quella dell'avversario sopra")
	_ok(absf(c.r_plance[0].get_center().x - c.r_plance[1].get_center().x) < 1.0 and absf(c.r_plance[1].size.x - c.r_plance[0].size.x * 0.5) < 1.0, "plance al centro, l'avversario al 50%")
	_ok(c.ruotato and c.r_segnapunti.size.y > c.r_segnapunti.size.x and c.r_segnapunti.position.x > c.r_tappetino.end.x, "la striscia in verticale a destra")
	_ok(c.tracciato().nome == "Punti", "il tracciato con punteggio vince sul primo")
	var cs: Array = c.tracciato().caselle
	_ok(Componenti.casella_per(cs, 0) == 0 and Componenti.casella_per(cs, 7) == 1 and Componenti.casella_per(cs, 99) == 2 and Componenti.casella_per(cs, -3) == 0, "casella dei punti")
	var alta = Componenti.new({"carte": [{"id": "p", "componente": "plancia", "misure": {"w": 297, "h": 210}}]})
	alta.layout(Vector2(1600, 900), 0, [1], [])
	_ok(alta.cassetto and not alta.r_plance.has(0) and absf(alta.r_plance[1].size.x - 210.0) < 1.0, "plancia larga 420 px che non sta: nel cassetto")
	print("componenti: ", "ok" if errori.is_empty() else "ERRORI %s" % [errori])
	quit(0 if errori.is_empty() else 1)
