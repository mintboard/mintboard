extends RefCounted
## M66.1: l'archivio delle partite finite del designer (serve per studiare e allenare l'AI).
## Un file per partita: <dir>/<data>-<seme>-<n mosse>.json con cfg (i posti: umano o AI, livello, persona), seme,
## mosse, punti e "caso": lo stato del caso prima di ogni mossa (l'AI pesca da partita.rng, quindi le mosse da sole
## non bastano a ricostruire la partita). Come testo: un intero a 64 bit in JSON perderebbe precisione. Stesso seme + stesse mosse = stessa partita: strumenti/rigioca.gd la ricostruisce.
## shortcut: i dadi corretti a mano (Partita.cambia_dado) non si salvano, quella partita non si rigioca uguale; se serve, salvare i forzati per mossa.

static func salva(dir: String, cfg: Dictionary, partita, punti: Array) -> String:
	if dir == "":
		return ""
	DirAccess.make_dir_recursive_absolute(dir)
	var nome := "%s-%d-%d.json" % [Time.get_date_string_from_system(), int(partita.seme), partita.mosse_fatte.size()]
	var f := FileAccess.open(dir.path_join(nome), FileAccess.WRITE)
	if f == null:
		return ""
	f.store_string(JSON.stringify({"cfg": cfg, "seme": partita.seme, "mosse": partita.mosse_fatte, "punti": punti,
		"caso": partita._istantanee.map(func(x): return str(x.rng))}))
	return nome

## Rigioca su una partita nuova (stesse regole, stesso seme) le mosse archiviate d. Restituisce quante ne ha applicate:
## meno di d.mosse.size() se una non è più legale (regole cambiate dopo la partita).
static func rigioca(partita, d: Dictionary, dopo_mossa := Callable()) -> int:
	var caso: Array = d.get("caso", [])
	for i in d.mosse.size():
		if i < caso.size():
			partita.rng.state = int(str(caso[i]))
		if not partita.gioca(d.mosse[i]):
			return i
		if dopo_mossa.is_valid():
			dopo_mossa.call()
	return d.mosse.size()
