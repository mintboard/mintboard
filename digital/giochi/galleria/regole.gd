extends "res://nucleo/regole.gd"
## Galleria — modello ASTE (il genere di Modern Art), regole e nomi originali.
## A turno ognuno mette all'asta un quadro dalla mano. Asta a giro unico: ogni altro giocatore, in ordine, offre
## di più o passa; per ultimo decide il banditore. Chi vince paga il banditore (o la banca, se vince il banditore).
## Quando di un pittore esce il quinto quadro la stagione finisce: i tre pittori più presenti prendono valore
## (30, 20, 10, che si somma stagione dopo stagione) e i quadri posseduti si vendono. Tre stagioni: vince chi ha più soldi.
## M21 (R7, aste di più tipi): ogni quadro dice come si vende. A giro: un'offerta a testa, il banditore per ultimo.
## Aperta: si rilancia a giro finché restano in gara, chi passa esce. Nascosta: tutti offrono in segreto insieme,
## vince la più alta. A prezzo fisso: il banditore fissa il prezzo, il primo che accetta compra (se nessuno, compra lui).
## Doppia: il banditore può aggiungere un secondo quadro dello stesso pittore; si vendono insieme con l'asta del secondo.

const PITTORI := {"Ocra": "#C98A2B", "Indaco": "#3E4FA0", "Cinabro": "#C0392B", "Salvia": "#6E9A5A"}
const QUANTI := {"Ocra": 10, "Indaco": 11, "Cinabro": 12, "Salvia": 13}
const STAGIONI := 3
const PREMI := [30, 20, 10]
const ASTE := ["giro", "aperta", "nascosta", "fisso", "doppia"]
const NOMI_ASTE := {"giro": "a giro", "aperta": "aperta", "nascosta": "nascosta", "fisso": "a prezzo fisso", "doppia": "doppia"}
const RILANCI := [1, 2, 3, 5, 8, 12, 20]

func info() -> Dictionary:
	return {
		"nome_en": "Gallery", "nome": "Galleria", "giocatori": {"min": 3, "max": 5},
		"descrizione_en": "Buy and sell paintings at auction: you decide what a painter is worth, by buying.", "descrizione": "Compra e vendi quadri all'asta: il valore di un pittore lo decidete voi, comprando.",
		"regole_brevi_en": "On your turn put up for auction a painting from your hand.\nThe others, one at a time, bid higher or pass; the auctioneer decides last whether to keep it by paying the bank.\nThe winner pays the auctioneer: selling well matters as much as buying.\nWhen a painter's fifth painting comes out the season ends: the three painters seen most are worth 30, 20 and 10 (added to the values of earlier seasons) and whoever owns their paintings sells them.\nAfter three seasons the most money wins.", "regole_brevi": "Al tuo turno metti all'asta un quadro della tua mano.\nGli altri, uno alla volta, offrono di più o passano; il banditore decide per ultimo se tenerlo pagando la banca.\nChi vince paga il banditore: vendere bene è importante quanto comprare.\nQuando esce il quinto quadro di un pittore la stagione finisce: i tre pittori più usciti valgono 30, 20 e 10 (si somma ai valori delle stagioni prima) e chi ha i loro quadri li vende.\nDopo tre stagioni vince chi ha più soldi.",
	}

func setup(giocatori: Array, rng: RandomNumberGenerator) -> Dictionary:
	var mazzo := []
	for p in QUANTI:
		for i in QUANTI[p]:
			var tipo: String = ASTE[i % ASTE.size()]
			mazzo.append({"titolo": p, "colore": PITTORI[p], "asta": tipo, "testo": "Quadro di %s · asta %s" % [p, NOMI_ASTE[tipo]]})
	mescola(mazzo, rng)
	var s := {"giocatori": giocatori, "turno": 0, "log": [], "mazzo": mazzo, "mani": [], "comprati": [], "soldi": [],
		"stagione": 1, "usciti": {}, "valori": {}, "asta": {}, "finita": false}
	for p in PITTORI:
		s.usciti[p] = 0
		s.valori[p] = 0
	for g in giocatori.size():
		s.mani.append(pesca(mazzo, 8))
		s.comprati.append([])
		s.soldi.append(60)
	return s

func di_turno(s: Dictionary) -> int:
	var sp := turno_speciale(s)   # l'asta nascosta: tocca a chi deve ancora offrire
	if sp >= 0:
		return sp
	return int(s.asta.chi) if not s.asta.is_empty() else int(s.turno)

func mosse(s: Dictionary, g: int) -> Array:
	if g != di_turno(s) or finita(s):
		return []
	var out := []
	if s.asta.is_empty():
		for i in s.mani[g].size():
			out.append({"testo": "Metti all'asta %s" % s.mani[g][i].titolo, "zona": "mano", "indice": i})
		if out.is_empty():
			out.append({"testo": "Passa (niente da vendere)", "passa": true})
		return out
	var a: Dictionary = s.asta
	match str(a.tipo):
		"doppia":
			for i in s.mani[g].size():
				if str(s.mani[g][i].titolo) == str(a.quadri[0].titolo):
					out.append({"testo": "Aggiungi un %s (asta %s)" % [s.mani[g][i].titolo, NOMI_ASTE[_tipo_doppia(s.mani[g][i])]], "zona": "mano", "indice": i, "aggiungi": true})
			out.append({"testo": "Vendi da solo (asta a giro)", "da_solo": true})
			return out
		"nascosta":
			out.append({"testo": "Offri 0", "segreta": 0})
			for x in RILANCI:
				if int(x) <= int(s.soldi[g]):
					out.append({"testo": "Offri %d in segreto" % int(x), "segreta": int(x)})
			return out
		"fisso":
			if a.prezzo < 0:
				for x in RILANCI:
					out.append({"testo": "Prezzo %d" % int(x), "prezzo": int(x)})
				return out
			out.append({"testo": "Passa", "passa": true})
			if int(a.prezzo) <= int(s.soldi[g]):
				out.append({"testo": "Compra a %d" % int(a.prezzo), "accetta": true})
			return out
	out.append({"testo": "Passa" if g != int(a.banditore) or str(a.tipo) == "aperta" else "Lascia il quadro", "passa": true})
	var base := int(a.offerta)
	for x in RILANCI:
		var o: int = base + int(x)
		if o <= int(s.soldi[g]):
			out.append({"testo": "Offri %d" % o, "offerta": o})
	return out

## Il tipo d'asta con cui si vende una doppia: quello del secondo quadro (una doppia sopra una doppia va a giro).
static func _tipo_doppia(q: Dictionary) -> String:
	var t := str(q.get("asta", "giro"))
	return "giro" if t == "doppia" else t

func applica(s: Dictionary, m: Dictionary, rng: RandomNumberGenerator) -> void:
	var g := di_turno(s)
	var n: int = s.giocatori.size()
	var nome := str(s.giocatori[g].nome)
	if s.asta.is_empty():
		if m.has("passa"):
			s.turno = (g + 1) % n
			_controlla_fine(s)
			return
		var q: Dictionary = s.mani[g][int(m.indice)]
		s.mani[g].remove_at(int(m.indice))
		s.usciti[q.titolo] = int(s.usciti[q.titolo]) + 1
		scrivi(s, "%s mette all'asta un %s." % [nome, q.titolo])
		if int(s.usciti[q.titolo]) >= 5:
			scrivi(s, "È il quinto %s: la stagione finisce." % q.titolo)
			_fine_stagione(s)
			return
		s.asta = {"quadri": [q], "banditore": g, "chi": g, "offerta": 0, "migliore": -1, "tipo": str(q.get("asta", "giro")), "prezzo": -1, "attivi": range(n)}
		s.evento = {"n": int(s.get("evento", {}).get("n", 0)) + 1, "testo": "All'asta %s: %s" % [NOMI_ASTE[s.asta.tipo], q.titolo], "zona": "asta", "carte": [q]}
		_avvia(s)
		return
	var a: Dictionary = s.asta
	match str(a.tipo):
		"doppia":
			if m.has("aggiungi"):
				var q2: Dictionary = s.mani[g][int(m.indice)]
				s.mani[g].remove_at(int(m.indice))
				a.quadri.append(q2)
				s.usciti[q2.titolo] = int(s.usciti[q2.titolo]) + 1
				scrivi(s, "%s aggiunge un secondo %s: si vendono insieme." % [nome, q2.titolo])
				if int(s.usciti[q2.titolo]) >= 5:
					s.asta = {}
					scrivi(s, "È il quinto %s: la stagione finisce." % q2.titolo)
					_fine_stagione(s)
					return
				a.tipo = _tipo_doppia(q2)
			else:
				a.tipo = "giro"
			_avvia(s)
		"nascosta":
			if scegli_segreto(s, g, int(m.segreta)):
				# si scoprono insieme: vince la più alta, a parità chi è più vicino al banditore (lui compreso)
				var best := -1
				for k in n:
					var h := (int(a.banditore) + k) % n
					var o := int(s.segreta.scelte[str(h)])
					if o > 0 and (best < 0 or o > int(a.offerta)):
						best = h
						a.offerta = o
				a.migliore = best
				scrivi(s, "Offerte scoperte: " + ", ".join(range(n).map(func(h): return "%s %d" % [s.giocatori[h].nome, int(s.segreta.scelte[str(h)])])) + ".")
				chiudi_segreta(s)
				_chiudi_asta(s)
		"fisso":
			if m.has("prezzo"):
				a.prezzo = int(m.prezzo)
				scrivi(s, "%s fissa il prezzo a %d." % [nome, int(m.prezzo)])
				a.chi = (g + 1) % n
			elif m.has("accetta"):
				a.migliore = g
				a.offerta = int(a.prezzo)
				_chiudi_asta(s)
			else:
				a.chi = (g + 1) % n
				if int(a.chi) == int(a.banditore):
					# nessuno compra: il banditore compra al suo prezzo (paga la banca), se può
					if int(s.soldi[a.banditore]) >= int(a.prezzo):
						a.migliore = a.banditore
						a.offerta = int(a.prezzo)
					_chiudi_asta(s)
		"aperta":
			if m.has("offerta"):
				a.offerta = int(m.offerta)
				a.migliore = g
				scrivi(s, "%s rilancia a %d." % [nome, int(m.offerta)])
			else:
				a.attivi.erase(g)
			# finisce quando in gara resta solo chi ha l'offerta migliore (o nessuno)
			var altri: Array = a.attivi.filter(func(h): return h != int(a.migliore))
			if altri.is_empty():
				_chiudi_asta(s)
			else:
				for k in range(1, n + 1):
					var h := (g + k) % n
					if h in a.attivi and h != int(a.migliore):
						a.chi = h
						break
		_:
			if m.has("offerta"):
				a.offerta = int(m.offerta)
				a.migliore = g
				scrivi(s, "%s offre %d." % [nome, int(m.offerta)])
			if g == int(a.banditore):
				_chiudi_asta(s)
			else:
				a.chi = (g + 1) % n

## Fa partire l'asta del tipo scritto sul quadro.
func _avvia(s: Dictionary) -> void:
	var a: Dictionary = s.asta
	var n: int = s.giocatori.size()
	match str(a.tipo):
		"doppia", "fisso":
			a.chi = a.banditore
		"nascosta":
			apri_segreta(s, range(n))
		_:
			a.chi = (int(a.banditore) + 1) % n

func _chiudi_asta(s: Dictionary) -> void:
	var a: Dictionary = s.asta
	var w := int(a.migliore)
	var b := int(a.banditore)
	if w < 0:
		w = b
		scrivi(s, "Nessuna offerta: %s tiene il quadro gratis." % s.giocatori[b].nome)
	else:
		s.soldi[w] = int(s.soldi[w]) - int(a.offerta)
		if w != b:
			s.soldi[b] = int(s.soldi[b]) + int(a.offerta)
		scrivi(s, "%s compra %s per %d." % [s.giocatori[w].nome, " e ".join(a.quadri.map(func(q): return "un " + str(q.titolo))), int(a.offerta)])
	s.comprati[w].append_array(a.quadri)
	s.asta = {}
	s.turno = (b + 1) % s.giocatori.size()
	_controlla_fine(s)

func _controlla_fine(s: Dictionary) -> void:
	if s.mani.all(func(m): return m.is_empty()):
		scrivi(s, "Le mani sono vuote: la stagione finisce.")
		_fine_stagione(s)

func _fine_stagione(s: Dictionary) -> void:
	var ordine := PITTORI.keys()
	ordine.sort_custom(func(x, y): return int(s.usciti[x]) > int(s.usciti[y]))
	var premiati := []
	for i in 3:
		if int(s.usciti[ordine[i]]) > 0:
			s.valori[ordine[i]] = int(s.valori[ordine[i]]) + PREMI[i]
			premiati.append(ordine[i])
	for g in s.giocatori.size():
		var incasso := 0
		for q in s.comprati[g]:
			if q.titolo in premiati:
				incasso += int(s.valori[q.titolo])
		s.soldi[g] = int(s.soldi[g]) + incasso
		s.comprati[g] = []
	scrivi(s, "Fine stagione %d: valgono %s." % [int(s.stagione), ", ".join(premiati.map(func(p): return "%s %d" % [p, int(s.valori[p])]))])
	for p in PITTORI:
		s.usciti[p] = 0
	s.asta = {}
	if int(s.stagione) >= STAGIONI:
		s.finita = true
		return
	s.stagione = int(s.stagione) + 1
	for g in s.giocatori.size():
		s.mani[g].append_array(pesca(s.mazzo, 4))

func finita(s: Dictionary) -> bool:
	return bool(s.get("finita", false))

func punteggi(s: Dictionary) -> Array:
	return s.soldi.duplicate()

func vista(s: Dictionary, g: int) -> Dictionary:
	var v := copri_segreti(copri(s, g, "mani"), g)
	v["all_asta"] = s.asta.quadri[-1] if not s.asta.is_empty() else {}
	v["offerta"] = "%d (di %s)" % [int(s.asta.offerta), s.giocatori[int(s.asta.migliore)].nome] if not s.asta.is_empty() and int(s.asta.migliore) >= 0 else "nessuna"
	v["plance"] = []
	for i in s.giocatori.size():
		v.plance.append({"risorse": {"monete": int(s.soldi[i])}, "carte": s.comprati[i], "vuota": "Nessun quadro"})
	return v

func determinizza(s: Dictionary, g: int, rng: RandomNumberGenerator) -> Dictionary:
	var c := s.duplicate(true)
	var ignote := []
	for i in c.mani.size():
		if i != g:
			ignote.append_array(c.mani[i])
	ignote.append_array(c.mazzo)
	mescola(ignote, rng)
	for i in c.mani.size():
		if i != g:
			var k: int = c.mani[i].size()
			c.mani[i] = ignote.slice(0, k)
			ignote = ignote.slice(k)
	c.mazzo = ignote
	return determinizza_segreti(c, g, rng)

func inglese() -> Dictionary:
	return {
		"a giro": "once around",
		"a prezzo fisso": "fixed price",
		"Galleria": "Gallery",
		"Quadro di %s · asta %s": "Painting by %s · auction: %s",
		"Metti all'asta %s": "Put %s up for auction",
		"Passa (niente da vendere)": "Pass (nothing to sell)",
		"Aggiungi un %s (asta %s)": "Add one %s (auction: %s)",
		"Vendi da solo (asta a giro)": "Sell it alone (once-around auction)",
		"Offri 0": "Bid 0",
		"Offri %d in segreto": "Bid %d in secret",
		"Prezzo %d": "Price %d",
		"Passa": "Pass",
		"Compra a %d": "Buy at %d",
		"Lascia il quadro": "Leave the painting",
		"Offri %d": "Bid %d",
		"%s mette all'asta un %s.": "%s puts up for auction: %s.",
		"È il quinto %s: la stagione finisce.": "It is the fifth %s: the season ends.",
		"All'asta %s: %s": "Auction, %s: %s",
		"%s aggiunge un secondo %s: si vendono insieme.": "%s adds a second %s: they are sold together.",
		"Offerte scoperte: ": "Bids revealed: ",
		"%s fissa il prezzo a %d.": "%s sets the price at %d.",
		"%s rilancia a %d.": "%s raises to %d.",
		"%s offre %d.": "%s bids %d.",
		"Nessuna offerta: %s tiene il quadro gratis.": "No bids: free painting for %s.",
		"%s compra %s per %d.": "%s buys %s for %d.",
		"un ": "one ",
		"Le mani sono vuote: la stagione finisce.": "Hands are empty: the season ends.",
		"Fine stagione %d: valgono %s.": "End of season %d: values are %s.",
		"%d (di %s)": "%d (by %s)",
		"Nessun quadro": "No paintings",
		"Ocra": "Ochre",
		"Indaco": "Indigo",
		"Cinabro": "Cinnabar",
		"Salvia": "Sage",
		"All'asta": "Up for auction",
		"Offerta": "Bid",
		"Usciti in questa stagione": "Seen this season",
		"Valore dei pittori": "Painters' value",
		"Soldi": "Money",
		"Ocra %d": "Ochre %d",
		"Indaco %d": "Indigo %d",
		"Cinabro %d": "Cinnabar %d",
		"Salvia %d": "Sage %d",
		"aperta": "open",
		"nascosta": "sealed",
		"doppia": "double",
		"Offerte scoperte: %s.": "Bids revealed: %s.",
		"un %s": "one %s",
		"un %s e un %s": "one %s and one %s",
		"nessuna": "none",
		"monete": "coins",
	}
