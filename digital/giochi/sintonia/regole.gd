extends "res://nucleo/regole.gd"
## Sintonia — modello COOPERATIVO IN TEMPO REALE (il genere di The Mind), regole e nomi originali.
## Niente turni: ognuno ha delle carte da 1 a 100 e insieme dovete metterle in tavola in ordine crescente, senza
## parlare. Chiunque gioca la sua carta più bassa quando sente che è il momento. Se qualcuno aveva una carta più
## bassa di quella giocata, si perde una vita e quelle carte si scartano. Livello N = N carte a testa.
## Azione di gruppo: chiunque può proporre di usare una stella; se tutti sono d'accordo, ognuno scarta la carta più bassa.

const LIVELLI := 6

func info() -> Dictionary:
	return {
		"nome_en": "In Tune", "nome": "Sintonia", "giocatori": {"min": 2, "max": 4}, "tempo_reale": true,
		"descrizione_en": "Play your cards in rising order without talking: timing is all that counts.", "descrizione": "Mettete le carte in ordine crescente senza parlarvi: conta solo il tempismo.",
		"regole_brevi_en": "There are no turns: anyone can play whenever they want.\nPlay your lowest card when you feel nobody has a lower one: cards must come out in rising order.\nIf someone had a card lower than the one played you lose a life and those cards are discarded.\nAt each level you have one more card each. A star, if you all agree, lets everyone discard their lowest card.\nYou win if you beat every level before your lives run out.", "regole_brevi": "Non ci sono turni: chiunque può giocare quando vuole.\nGioca la tua carta più bassa quando senti che nessuno ne ha una più bassa: le carte devono uscire in ordine crescente.\nSe qualcuno aveva una carta più bassa di quella giocata perdete una vita e quelle carte si scartano.\nA ogni livello avete una carta in più a testa. Una stella, se siete tutti d'accordo, fa scartare a ognuno la carta più bassa.\nVincete se superate tutti i livelli prima di finire le vite.",
	}

func setup(giocatori: Array, rng: RandomNumberGenerator) -> Dictionary:
	var s := {"giocatori": giocatori, "turno": 0, "log": [], "livello": 1, "vite": giocatori.size(), "stelle": 1,
		"mani": [], "tavola": [], "proposta": {}, "finita": false, "vinto": false, "mosse": 0}
	_distribuisci(s, rng)
	return s

func _distribuisci(s: Dictionary, rng: RandomNumberGenerator) -> void:
	var mazzo := range(1, 101)
	mescola(mazzo, rng)
	s.mani = []
	for g in s.giocatori.size():
		var mano: Array = pesca(mazzo, int(s.livello))
		mano.sort()
		s.mani.append(mano)
	s.tavola = []
	scrivi(s, "Livello %d: %d carte a testa." % [int(s.livello), int(s.livello)])

## Senza turni: "di turno" serve solo all'AI nelle simulazioni (chi ha la carta più bassa).
func di_turno(s: Dictionary) -> int:
	var meglio := 0
	var minimo := 999
	for g in s.mani.size():
		if not s.mani[g].is_empty() and int(s.mani[g][0]) < minimo:
			minimo = int(s.mani[g][0])
			meglio = g
	return meglio

func mosse(s: Dictionary, g: int) -> Array:
	if finita(s) or g >= s.mani.size():
		return []
	var out := []
	if not s.proposta.is_empty():
		if not g in s.proposta.si:
			out.append({"testo": "D'accordo: usiamo la stella", "accordo": true})
			out.append({"testo": "No", "accordo": false})
		return out
	if not s.mani[g].is_empty():
		out.append({"testo": "Gioca il %d" % int(s.mani[g][0]), "zona": "mano", "indice": 0})
		if int(s.stelle) > 0:
			out.append({"testo": "Proponi la stella", "stella": true})
	return out

func applica(s: Dictionary, m: Dictionary, rng: RandomNumberGenerator) -> void:
	var g: int = m.get("_g", di_turno(s))
	s.mosse = int(s.mosse) + 1
	if m.has("accordo"):
		if not bool(m.accordo):
			s.proposta = {}
			scrivi(s, "Qualcuno non è d'accordo: niente stella.")
		else:
			s.proposta.si.append(g)
			if s.proposta.si.size() >= s.giocatori.size():
				s.stelle = int(s.stelle) - 1
				for mano in s.mani:
					if not mano.is_empty():
						mano.pop_front()
				s.proposta = {}
				scrivi(s, "Tutti d'accordo: ognuno scarta la carta più bassa.")
	elif m.has("stella"):
		s.proposta = {"da": g, "si": [g]}
		scrivi(s, "%s propone di usare la stella." % s.giocatori[g].nome)
	else:
		var carta: int = s.mani[g].pop_front()
		s.tavola.append(carta)
		var sbagliate := 0
		for mano in s.mani:
			while not mano.is_empty() and int(mano[0]) < carta:
				mano.pop_front()
				sbagliate += 1
		if sbagliate > 0:
			s.vite = int(s.vite) - 1
			scrivi(s, "%s gioca il %d: c'erano %d carte più basse. Una vita in meno." % [s.giocatori[g].nome, carta, sbagliate])
		else:
			scrivi(s, "%s gioca il %d." % [s.giocatori[g].nome, carta])
	if int(s.vite) <= 0:
		s.finita = true
		scrivi(s, "Le vite sono finite.")
	elif s.mani.all(func(mm): return mm.is_empty()):
		if int(s.livello) >= LIVELLI:
			s.finita = true
			s.vinto = true
			scrivi(s, "Tutti i livelli superati: siete in sintonia!")
		else:
			s.livello = int(s.livello) + 1
			if int(s.livello) % 3 == 0:
				s.vite = int(s.vite) + 1
			_distribuisci(s, rng)
	elif int(s.mosse) > 500:
		s.finita = true

func finita(s: Dictionary) -> bool:
	return bool(s.get("finita", false))

## Cooperativo: tutti hanno lo stesso punteggio (livelli superati), si vince o si perde insieme.
func punteggi(s: Dictionary) -> Array:
	var p := (int(s.livello) - (0 if bool(s.vinto) else 1)) * 10 + int(s.vite)
	return s.giocatori.map(func(_g): return p)

func vincitore(s: Dictionary) -> int:
	return 0 if bool(s.get("vinto", false)) else -1

## L'AI aspetta tanto più quanto la sua carta è lontana dall'ultima giocata (circa un decimo di secondo per numero).
func attesa_ia(s: Dictionary, g: int, mossa: Dictionary) -> float:
	if mossa.has("accordo"):
		return 1.0
	if mossa.has("stella"):
		return 99.0
	var ultima: int = s.tavola[-1] if not s.tavola.is_empty() else 0
	return 0.6 + 0.11 * float(int(s.mani[g][0]) - ultima)

func vista(s: Dictionary, g: int) -> Dictionary:
	var v := s.duplicate(true)
	for i in v.mani.size():
		v.mani[i] = v.mani[i].map(func(c): return {"stile": "numerata", "valore": c, "colore": "#2E6FD8"} if i == g else {"coperta": true})
	v["ultima"] = [{"stile": "numerata", "valore": s.tavola[-1], "colore": "#7D4FC4"}] if not s.tavola.is_empty() else []
	v["stato_partita"] = "Livello %d · vite %d · stelle %d" % [int(s.livello), int(s.vite), int(s.stelle)]
	return v

func riepilogo(s: Dictionary, g: int) -> Array:
	var out := [{"testo": "Livello", "valore": "%d di %d" % [int(s.livello), LIVELLI]}, {"testo": "Vite", "valore": str(s.vite)}, {"testo": "Stelle", "valore": str(s.stelle)}]
	for i in s.mani.size():
		if i != g:
			out.append({"testo": "Carte di %s" % s.giocatori[i].nome, "valore": str(s.mani[i].size())})
	return out

func effetti(s: Dictionary, g: int) -> Array:
	if s.proposta.is_empty():
		return []
	return [{"chi": str(s.giocatori[int(s.proposta.da)].nome), "testo": "propone la stella", "durata": "d'accordo %d di %d" % [s.proposta.si.size(), s.giocatori.size()]}]

func inglese() -> Dictionary:
	return {
		"Sintonia": "In Tune",
		"Livello %d: %d carte a testa.": "Level %d: %d cards each.",
		"D'accordo: usiamo la stella": "Agreed: let's use the star",
		"No": "No",
		"Gioca il %d": "Play the %d",
		"Proponi la stella": "Propose the star",
		"Qualcuno non è d'accordo: niente stella.": "Someone does not agree: no star.",
		"Tutti d'accordo: ognuno scarta la carta più bassa.": "All agreed: everyone discards their lowest card.",
		"%s propone di usare la stella.": "%s proposes to use the star.",
		"%s gioca il %d: c'erano %d carte più basse. Una vita in meno.": "%s plays the %d: there were %d lower cards. One life less.",
		"%s gioca il %d.": "%s plays the %d.",
		"Le vite sono finite.": "No lives left.",
		"Tutti i livelli superati: siete in sintonia!": "Every level beaten: you are in tune!",
		"Livello %d · vite %d · stelle %d": "Level %d · lives %d · stars %d",
		"Livello": "Level",
		"%d di %d": "%d of %d",
		"Vite": "Lives",
		"Stelle": "Stars",
		"Carte di %s": "Cards: %s",
		"propone la stella": "proposes the star",
		"d'accordo %d di %d": "agreed %d of %d",
		"Ultima carta giocata": "Last card played",
	}
