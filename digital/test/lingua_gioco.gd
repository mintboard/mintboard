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
	# tedesco: «--lingua de» è accettata, l'interfaccia in tedesco, i testi del gioco in inglese
	Lingua.scegli(PackedStringArray(["--lingua", "de"]))
	Lingua.codice = "de"
	for coppia in [[Lingua.t("Tu"), "Du"], [Lingua.t("Menu"), "Menü"], [Lingua.t("Fine turno"), "Zug beenden"], [Lingua.g("Du passa"), "You pass"], [Lingua.g("Pesca una carta"), "Draw a card"]]:
		if coppia[0] != coppia[1]:
			printerr("LINGUA GIOCO (de): «%s», atteso «%s»" % coppia)
			ok = false
	if not Lingua.de() or not Lingua.straniera() or Lingua.en():
		printerr("LINGUA GIOCO (de): scelta della lingua sbagliata")
		ok = false
	print("LINGUA GIOCO OK" if ok else "LINGUA GIOCO ERRORE")
	quit(0 if ok else 1)
