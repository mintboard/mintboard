extends "res://nucleo/regole.gd"
## Campo minato — gioco d'esempio di M21 (R7, blocco 2), regole e nomi originali. Il genere di Exploding Kittens.
## Nel mazzo ci sono delle mine. Al tuo turno giochi quante carte azione vuoi, poi peschi: se peschi una mina e hai
## un disinnesco la rimetti nel mazzo dove vuoi, di nascosto; se no salti in aria e sei eliminato. Sbircia mostra
## solo a te le prime 3 carte del mazzo; Salta chiude il turno senza pescare; Mescola rimescola il mazzo.
## In 4 o 6 si gioca a squadre (posti alterni): la squadra vince quando gli avversari sono tutti eliminati.
## Copre: eliminazione (segna "eliminato", giro che salta chi è uscito), squadre con vittoria comune,
## informazione privata momentanea (l'occhiata di Sbircia, la mina rimessa in una posizione segreta).

const AZIONI := {"Sbircia": 4, "Salta": 4, "Mescola": 3}

func info() -> Dictionary:
	return {
		"nome_en": "Minefield", "nome": "Campo minato", "giocatori": {"min": 2, "max": 6},
		"descrizione_en": "Draw and hope: mines knock you out, defusers save you. In teams with 4 or 6 players.", "descrizione": "Pesca e spera: le mine eliminano, i disinneschi salvano. In 4 o 6 a squadre.",
		"regole_brevi_en": "On your turn play as many action cards as you like, then draw.\nIf you draw a mine and have a defuser, you put it back in the deck wherever you want without the others seeing; if not, you are out.\nPeek: look at the top 3 cards on your own. Skip: end your turn without drawing. Shuffle: shuffle the deck.\nWith 4 or 6 you play in teams, seated alternately; the last team (or the last player) still in wins.", "regole_brevi": "Al tuo turno gioca quante carte azione vuoi, poi pesca.\nSe peschi una mina e hai un disinnesco, la rimetti nel mazzo dove vuoi senza che gli altri vedano; se no sei eliminato.\nSbircia: guardi da solo le prime 3 carte. Salta: finisci il turno senza pescare. Mescola: rimescoli il mazzo.\nIn 4 o 6 si gioca a squadre a posti alterni; vince l'ultima squadra (o l'ultimo giocatore) in gioco.",
	}

func setup(giocatori: Array, rng: RandomNumberGenerator) -> Dictionary:
	var n := giocatori.size()
	var s := {"giocatori": giocatori, "turno": 0, "log": [], "mani": [], "mazzo": [], "scarti": [], "occhiata": {}, "rimetti": false, "finita": false}
	for nome in AZIONI:
		for k in AZIONI[nome]:
			s.mazzo.append({"titolo": nome})
	s.mazzo.append({"titolo": "Disinnesco"})
	for k in 4 * n + 4:
		s.mazzo.append({"titolo": "Scorta"})   # carte senza effetto: allungano il mazzo
	mescola(s.mazzo, rng)
	for g in n:
		var mano := pesca(s.mazzo, 3)
		mano.append({"titolo": "Disinnesco"})
		s.mani.append(mano)
	for k in n - 1:
		s.mazzo.append({"titolo": "Mina"})
	mescola(s.mazzo, rng)
	if n in [4, 6]:
		s["squadre"] = [range(0, n, 2), range(1, n, 2)]
	scrivi(s, "Nel mazzo ci sono %d mine.%s" % [n - 1, " Si gioca a squadre." if s.has("squadre") else ""])
	return s

func mosse(s: Dictionary, g: int) -> Array:
	if finita(s) or g != di_turno(s):
		return []
	if s.rimetti:
		var out := []
		for k in mini(4, s.mazzo.size()) + 1:
			out.append({"testo": "Rimetti la mina " + ("in cima" if k == 0 else ("in fondo" if k == s.mazzo.size() else "come %dª carta" % (k + 1))), "rimetti": k})
		if s.mazzo.size() > 4:
			out.append({"testo": "Rimetti la mina in fondo", "rimetti": s.mazzo.size()})
		return out
	var out := []
	var viste := {}
	for i in s.mani[g].size():
		var t := str(s.mani[g][i].titolo)
		if t in AZIONI and not viste.has(t):
			viste[t] = true
			out.append({"testo": "Gioca %s" % t, "zona": "mano", "indice": i})
	out.append({"testo": "Pesca", "pesca": true, "zona": "mazzo"})
	return out

func applica(s: Dictionary, m: Dictionary, rng: RandomNumberGenerator) -> void:
	var g := di_turno(s)
	var nome := str(s.giocatori[g].nome)
	if m.has("rimetti"):
		s.mazzo.insert(int(m.rimetti), {"titolo": "Mina"})
		s.rimetti = false
		scrivi(s, "%s rimette la mina nel mazzo, di nascosto." % nome)
		_fine_turno(s, g)
	elif m.has("pesca"):
		var c: Dictionary = s.mazzo.pop_front()
		if str(c.titolo) != "Mina":
			s.mani[g].append(c)
			scrivi(s, "%s pesca." % nome)
			_fine_turno(s, g)
			return
		var d := _indice(s.mani[g], "Disinnesco")
		if d >= 0:
			s.scarti.append(s.mani[g].pop_at(d))
			s.rimetti = true
			s.occhiata = {}
			scrivi(s, "%s pesca una mina e la disinnesca!" % nome)
		else:
			segna(s, g, "eliminato")
			s.scarti.append(c)
			scrivi(s, "%s pesca una mina: eliminato." % nome)
			_controlla_fine(s)
			if not finita(s):
				_fine_turno(s, g)
	elif m.has("indice"):
		var c: Dictionary = s.mani[g].pop_at(int(m.indice))
		s.scarti.append(c)
		match str(c.titolo):
			"Sbircia":
				s.occhiata = {"g": g, "carte": s.mazzo.slice(0, 3)}   # solo g la vede, fino alla fine del suo turno
				scrivi(s, "%s sbircia le prime 3 carte." % nome)
			"Mescola":
				mescola(s.mazzo, rng)
				s.occhiata = {}
				scrivi(s, "%s mescola il mazzo." % nome)
			"Salta":
				scrivi(s, "%s salta la pesca." % nome)
				_fine_turno(s, g)

func _indice(mano: Array, titolo: String) -> int:
	for i in mano.size():
		if str(mano[i].titolo) == titolo:
			return i
	return -1

func _fine_turno(s: Dictionary, g: int) -> void:
	s.occhiata = {}
	var p := prossimo_in_gioco(s, g)
	s.turno = p if p >= 0 else g
	if s.mazzo.is_empty():
		s.finita = true
		scrivi(s, "Il mazzo è finito: vince chi è ancora in gioco.")

## Finisce quando resta in gioco una squadra sola (o un giocatore solo).
func _controlla_fine(s: Dictionary) -> void:
	var vivi := range(s.giocatori.size()).filter(func(h): return in_gioco(s, h))
	var parti := {}
	for h in vivi:
		parti[squadra_di(s, h) if s.has("squadre") else h] = true
	if parti.size() <= 1:
		s.finita = true
		scrivi(s, "Vince %s." % ("la squadra di " + str(s.giocatori[vivi[0]].nome) if s.has("squadre") and not vivi.is_empty() else (str(s.giocatori[vivi[0]].nome) if not vivi.is_empty() else "nessuno")))

func finita(s: Dictionary) -> bool:
	return bool(s.get("finita", false))

## In gioco = 1 punto; a squadre il punto è della squadra: 1 a tutti i suoi membri se uno è ancora in gioco.
func punteggi(s: Dictionary) -> Array:
	var p := []
	for h in s.giocatori.size():
		var vivo := in_gioco(s, h)
		if s.has("squadre"):
			vivo = (s.squadre[squadra_di(s, h)] as Array).any(func(x): return in_gioco(s, x))
		p.append(1 if vivo else 0)
	return p

func vincitore(s: Dictionary) -> int:
	var p := punteggi(s)
	var primi := range(p.size()).filter(func(h): return p[h] == 1)
	if primi.is_empty():
		return -1
	if s.has("squadre"):
		# la squadra vince insieme (il primo dei suoi); due squadre ancora in gioco = pareggio
		return primi[0] if primi.all(func(h): return squadra_di(s, h) == squadra_di(s, primi[0])) else -1
	return primi[0] if primi.size() == 1 else -1

## A squadre conta il vantaggio della propria squadra sull'altra, non sui compagni.
func valuta(s: Dictionary, g: int) -> float:
	var p := punteggi(s)
	var vivi_miei := 0
	var vivi_altri := 0
	for h in s.giocatori.size():
		if in_gioco(s, h):
			if h == g or (s.has("squadre") and squadra_di(s, h) == squadra_di(s, g)):
				vivi_miei += 1
			else:
				vivi_altri += 1
	return float(p[g]) * 10.0 + vivi_miei - vivi_altri

func vista(s: Dictionary, g: int) -> Dictionary:
	var v := copri(s, g, "mani")
	v.mazzo = s.mazzo.map(func(_c): return {"coperta": true})
	v["occhiata_v"] = s.occhiata.carte if s.occhiata.has("g") and int(s.occhiata.g) == g else []
	v["posti"] = []
	for h in s.giocatori.size():
		v.posti.append({"personaggio": "%d carte%s" % [s.mani[h].size(), (" · squadra %s" % ["A", "B"][squadra_di(s, h)]) if s.has("squadre") else ""]})
	v["mia_squadra"] = s.squadre[squadra_di(s, g)] if s.has("squadre") else [g]
	return v

## Per l'AI: le mani degli altri e il mazzo si rimescolano tra loro (tranne le carte che g ha appena sbirciato).
func determinizza(s: Dictionary, g: int, rng: RandomNumberGenerator) -> Dictionary:
	var t := s.duplicate(true)
	var note: int = (t.occhiata.carte as Array).size() if t.occhiata.has("g") and int(t.occhiata.g) == g else 0
	var pool: Array = t.mazzo.slice(note)
	for h in t.giocatori.size():
		if h != g:
			pool.append_array(t.mani[h])
	mescola(pool, rng)
	var k := 0
	for h in t.giocatori.size():
		if h != g:
			var n: int = t.mani[h].size()
			t.mani[h] = pool.slice(k, k + n)
			k += n
	t.mazzo = t.mazzo.slice(0, note) + pool.slice(k)
	return t

func riepilogo(s: Dictionary, g: int) -> Array:
	return [{"testo": "Carte nel mazzo", "valore": str(s.mazzo.size())}, {"testo": "Mine", "valore": str(s.mazzo.filter(func(c): return str(c.titolo) == "Mina").size())}]

func inglese() -> Dictionary:
	return {
		"Campo minato": "Minefield",
		"Disinnesco": "Defuser",
		"Scorta": "Supplies",
		"Mina": "Mine",
		" Si gioca a squadre.": " You play in teams.",
		"Rimetti la mina ": "Put the mine back ",
		"in cima": "on top",
		"in fondo": "at the bottom",
		"come %dª carta": "as card number %d",
		"Rimetti la mina in fondo": "Put the mine back at the bottom",
		"Gioca %s": "Play %s",
		"Pesca": "Draw",
		"%s rimette la mina nel mazzo, di nascosto.": "%s puts the mine back in the deck, in secret.",
		"%s pesca.": "%s draws.",
		"%s pesca una mina e la disinnesca!": "%s draws a mine: defused!",
		"%s pesca una mina: eliminato.": "%s draws a mine: eliminated.",
		"%s sbircia le prime 3 carte.": "%s peeks at the top 3 cards.",
		"%s mescola il mazzo.": "%s shuffles the deck.",
		"%s salta la pesca.": "%s skips the draw.",
		"Il mazzo è finito: vince chi è ancora in gioco.": "The deck has run out: whoever is still in wins.",
		"Vince %s.": "Winner: %s.",
		"la squadra di ": "the team of ",
		" · squadra %s": " · team %s",
		"Carte nel mazzo": "Cards in the deck",
		"Mine": "Mines",
		"Sbircia": "Peek",
		"Salta": "Skip",
		"Mescola": "Shuffle",
		"Mazzo": "Deck",
		"Solo tu vedi": "Only you can see",
		"La tua mano": "Your hand",
		"Nel mazzo ci sono %d mine.": "There are %d mines in the deck.",
		"Nel mazzo ci sono %d mine. Si gioca a squadre.": "There are %d mines in the deck. You play in teams.",
		"Rimetti la mina %s": "Put the mine back %s",
		"la squadra di %s": "the team of %s",
		"%d carte": "%d cards",
		"%d carte · squadra %s": "%d cards · team %s",
		"eliminato": "eliminated",
		"nessuno": "nobody",
	}
