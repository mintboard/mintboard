extends SceneTree
## M61.7: i testi del gioco in inglese (Lingua.g): voce esatta, modello con %s/%d, pezzi tradotti, italiano se manca.

const Lingua = preload("res://interfaccia/lingua.gd")

func _init() -> void:
	Lingua.codice = "en"
	Lingua.imposta_gioco({
		"Pesca una carta": "Draw a card",
		"Antidoti": "Cures",
		"Vai a %s": "Go to %s",
		"%s prende %d monete": "%s takes %d coins",
		"Scarti %s": "Discard %s %s",   # segnaposto sbagliati: la voce si ignora
		"%s parte con %s": "%s starts with %s",
		"%s pesca %d carte": "%s draws %d cards",
		"%s ha vinto": "%s has won",
		"%s raccoglie %s": "%s carries %s",
		"%s passa": "%s passes",
	})
	var casi := {
		"AI 1 parte con Antidoti": "AI 1 starts with Cures",
		"Tu parte con Antidoti": "You start with Cures",
		"You pesca 2 carte": "You draw 2 cards",
		"Tu ha vinto": "You have won",
		"Tu raccoglie Roma": "You carry Roma",
		"Tu passa": "You pass",
		"Pesca una carta": "Draw a card",
		"Vai a Antidoti": "Go to Cures",
		"Vai a Roma": "Go to Roma",
		"AI 1 prende 3 monete": "AI 1 takes 3 coins",
		"Scarti Roma": "Scarti Roma",
		"Nessuna voce": "Nessuna voce",
		"": "",
	}
	var ok := true
	for s in casi:
		var r := Lingua.g(s)
		if r != casi[s]:
			printerr("LINGUA GIOCO: «%s» → «%s», atteso «%s»" % [s, r, casi[s]])
			ok = false
	Lingua.codice = "it"
	if Lingua.g("Pesca una carta") != "Pesca una carta":
		printerr("LINGUA GIOCO: in italiano il testo deve restare com'è")
		ok = false
	Lingua.scegli(PackedStringArray([]))
	var solo_inglese: bool = Lingua.codice == "en"   # la versione da scaricare
	ok = ok and solo_inglese
	print("LINGUA GIOCO OK" if ok else "LINGUA GIOCO ERRORE")
	quit(0 if ok else 1)
