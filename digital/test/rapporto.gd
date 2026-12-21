extends SceneTree
## M68.3: il rapporto di una partita. Gioco finto: «Guadagna» (+1) o «Perdi» (-2). L'AI che ha scelto «Perdi»
## compare tra gli errori (punti persi) e tra i miglioramenti («poteva Guadagna»); chi ha vinto ha una strategia.
##   godot --headless --path digital -s res://test/rapporto.gd

const Rapporto = preload("res://strumenti/rapporto.gd")

class Finto extends "res://nucleo/regole.gd":
	func setup(giocatori: Array, _rng: RandomNumberGenerator) -> Dictionary:
		return {"giocatori": giocatori, "turno": 0, "log": [], "punti": [5, 5], "fatte": 0}
	func mosse(s: Dictionary, g: int) -> Array:
		return [] if g != int(s.turno) or finita(s) else [{"testo": "Guadagna", "k": 1}, {"testo": "Perdi", "k": -2}]
	func applica(s: Dictionary, m: Dictionary, _rng: RandomNumberGenerator) -> void:
		s.punti[int(s.turno)] += int(m.k)
		s.fatte += 1
		s.turno = 1 - int(s.turno)
	func finita(s: Dictionary) -> bool:
		return int(s.fatte) >= 6
	func punteggi(s: Dictionary) -> Array:
		return s.punti

func _init() -> void:
	var finto = Finto
	var d := {"seme": 1, "cfg": {"posti": [{"tipo": "umano", "nome": "Tu"}, {"tipo": "ai", "nome": "AI 1", "livello": "normale"}]},
		"mosse": [{"testo": "Guadagna", "k": 1}, {"testo": "Guadagna", "k": 1}, {"testo": "Guadagna", "k": 1}, {"testo": "Perdi", "k": -2}, {"testo": "Guadagna", "k": 1}, {"testo": "Guadagna", "k": 1}]}
	var r: Dictionary = Rapporto.analizza(finto, d, 60)
	assert(r.ok and r.mosse == 6 and r.vince == 0, "partita rigiocata: %s" % r)
	assert(r.errori.size() == 1 and r.errori[0].chi == "AI 1" and r.errori[0].mossa == 3 and "Perdi" in r.errori[0].testo, "l'errore dell'AI: %s" % r.errori)
	assert(r.meglio.size() == 1 and "Guadagna" in r.meglio[0].testo, "la mossa migliore: %s" % r.meglio)
	assert(r.strategie.size() == 1 and r.strategie[0].chi == "Tu" and "vinto" in r.strategie[0].testo, "la strategia di chi ha vinto: %s" % r.strategie)
	print("RAPPORTO OK: %s" % r.errori[0].testo)
	quit()
