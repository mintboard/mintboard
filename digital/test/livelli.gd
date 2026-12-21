extends SceneTree
## M66.3: Normale e Difficile distinti. Un gioco finto con una sola scelta: «Punto» (+1 PV subito) o «Seme» (+10 di
## potenziale, 0 PV). Il normale guarda solo i punti e prende il Punto; il difficile guarda valuta() + potenziale()
## e prende il Seme. Poi la politica: con la rosa il difficile simula solo le mosse più pesate.
##   godot --headless --path digital -s res://test/livelli.gd

const IA = preload("res://nucleo/ia.gd")

class Finto extends "res://nucleo/regole.gd":
	var con_politica := false
	func setup(giocatori: Array, _rng: RandomNumberGenerator) -> Dictionary:
		return {"giocatori": giocatori, "turno": 0, "log": [], "punti": [0, 0], "semi": [0, 0], "fatte": 0}
	func mosse(s: Dictionary, g: int) -> Array:
		if g != int(s.turno):
			return []
		if int(s.fatte) == 0:
			var out := [{"testo": "Punto"}, {"testo": "Seme"}]
			if con_politica:
				for i in 8:
					out.append({"testo": "Niente %d" % i})
			return out
		return [{"testo": "Passa"}]
	func applica(s: Dictionary, m: Dictionary, _rng: RandomNumberGenerator) -> void:
		if m.testo == "Punto":
			s.punti[int(s.turno)] += 1
		elif m.testo == "Seme":
			s.semi[int(s.turno)] += 10
		s.fatte += 1
		s.turno = 1 - int(s.turno)
	func finita(s: Dictionary) -> bool:
		return int(s.fatte) >= 5000   # mai dentro l'orizzonte: niente bonus di vittoria nelle simulazioni
	func punteggi(s: Dictionary) -> Array:
		return s.punti
	func potenziale(s: Dictionary, g: int) -> float:
		return float(s.semi[g])
	func politica(_s: Dictionary, _g: int, legali: Array, _rapido := false) -> Array:
		return legali.map(func(m): return 5.0 if m.testo in ["Punto", "Seme"] else 1.0)

func _init() -> void:
	assert(bool(IA.profilo("normale").solo_punti) and not bool(IA.profilo("difficile").get("solo_punti", false)), "profili")
	assert(float(IA.TEMPO.difficile) > float(IA.TEMPO.normale), "il difficile pensa più a lungo")
	var r := Finto.new()
	var rng := RandomNumberGenerator.new()
	var s: Dictionary = r.setup([{"nome": "A"}, {"nome": "B"}], rng)
	for seme in [1, 2, 3]:
		rng.seed = seme
		var n: Dictionary = IA.scegli(r, s, 0, "normale", rng, 200)
		assert(n.testo in ["Punto", "Seme"], "mossa legale")
		rng.seed = seme
		assert(IA.scegli(r, s, 0, "difficile", rng, 200).testo == "Seme", "il difficile vede il potenziale")
	var punti := 0
	for seme in 20:
		rng.seed = seme
		punti += int(IA.scegli(r, s, 0, "normale", rng, 200).testo == "Punto")
	assert(punti >= 17, "il normale guarda i punti (salvo il 5%% a caso): %d/20" % punti)
	# con la politica: 10 mosse legali, si simula solo la rosa (le più pesate) e il difficile sceglie ancora il Seme
	r.con_politica = true
	rng.seed = 9
	assert(IA.scegli(r, s, 0, "difficile", rng, 200).testo == "Seme", "scelta con la politica")
	print("LIVELLI OK: normale sceglie i punti %d/20, difficile il potenziale" % punti)
	quit()
