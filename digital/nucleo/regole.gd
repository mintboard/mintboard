extends RefCounted
## Il contratto delle regole di un gioco digitale. Ogni gioco è un file giochi/<gioco>/regole.gd che estende questo.
## Lo stato è un Dictionary di soli dati (numeri, testi, array, dizionari): si copia, si salva, si manda in rete.
## Le mosse sono Dictionary con almeno "testo" (cosa vede il giocatore) e i dati che servono ad applicarle;
## con "zona" e "indice" la mossa si fa cliccando quell'oggetto sul tavolo (es. la carta 2 della propria mano).
## Formato completo e regole di scrittura: digital/README.md.

## M59.1: nel motore web il catalogo (componenti/, temi/) non c'è; le immagini che servono al gioco arrivano col
## pacchetto del link in user://giochi/<slug>/res/<percorso dopo res://>. Vuoto fuori dal link.
static var pacchetto := ""

## Il percorso con cui leggere un file del catalogo: quello del progetto se c'è, se no la sua copia nel pacchetto.
static func risolvi(p: String) -> String:
	if pacchetto == "" or not p.begins_with("res://") or FileAccess.file_exists(p) or ResourceLoader.exists(p):
		return p
	var q := pacchetto.path_join(p.trim_prefix("res://"))
	return q if FileAccess.file_exists(q) else p

## Nome, numero di giocatori, descrizione, regole brevi (mostrate in "Come si gioca").
func info() -> Dictionary:
	return {"nome": "Gioco", "giocatori": {"min": 2, "max": 4, "ipotesi": true}, "descrizione": "", "regole_brevi": ""}

## Lo stato iniziale della partita. giocatori: [{nome, colore}]. rng: il caso, con seme (uguale per tutti online).
func setup(giocatori: Array, rng: RandomNumberGenerator) -> Dictionary:
	return {"giocatori": giocatori, "turno": 0, "log": []}

## Chi deve muovere adesso (indice del giocatore). Se sovrascrivi questa funzione, chiama prima turno_speciale(stato):
## durante una finestra di risposta o una scelta segreta tocca a chi deve ancora rispondere o scegliere (M12).
func di_turno(stato: Dictionary) -> int:
	var sp := turno_speciale(stato)
	return sp if sp >= 0 else int(stato.get("turno", 0))

static func turno_speciale(stato: Dictionary) -> int:
	if stato.get("finestra") is Dictionary and not (stato.finestra.get("attesa", []) as Array).is_empty():
		return int(stato.finestra.attesa[0])
	if stato.get("segreta") is Dictionary and not (stato.segreta.get("attesa", []) as Array).is_empty():
		return int(stato.segreta.attesa[0])
	return -1

## Le mosse possibili per il giocatore g (vuoto se non tocca a lui).
func mosse(stato: Dictionary, g: int) -> Array:
	return []

## Applica una mossa legale allo stato (lo modifica). Scrive nel log cosa è successo.
func applica(stato: Dictionary, mossa: Dictionary, rng: RandomNumberGenerator) -> void:
	pass

## La partita è finita?
func finita(stato: Dictionary) -> bool:
	return true

## I punti di ogni giocatore, nell'ordine dei giocatori.
func punteggi(stato: Dictionary) -> Array:
	return []

## Ciò che il giocatore g può vedere: di base tutto. I giochi con informazione nascosta coprono le carte degli altri.
func vista(stato: Dictionary, g: int) -> Dictionary:
	return copri_segreti(stato, g, chi_vede())

## M12: chi vede chi tra i ruoli segreti, {ruolo: [ruoli che vede]}. Di base ognuno vede solo il suo.
## Avalon: {"merlino": ["spia"], "spia": ["spia"]}. I giochi con i ruoli la sovrascrivono.
func chi_vede() -> Dictionary:
	return {}

## Copre per g le scelte segrete degli altri (finché non sono state scoperte) e i ruoli che g non vede.
static func copri_segreti(stato: Dictionary, g: int, vede := {}) -> Dictionary:
	if not stato.has("segreta") and not stato.has("ruoli"):
		return stato
	var v := stato.duplicate(true)
	if v.get("segreta") is Dictionary and not v.segreta.get("scoperte", false):
		for k in v.segreta.get("scelte", {}).keys():
			if int(k) != g:
				v.segreta.scelte[k] = {"coperta": true}
	if v.get("ruoli") is Array:
		var mio: String = str(stato.ruoli[g]) if g >= 0 and g < stato.ruoli.size() else ""
		var visibili: Array = vede.get(mio, [])
		for i in v.ruoli.size():
			if i != g and not (str(stato.ruoli[i]) in visibili):
				v.ruoli[i] = "?"
	return v

## Per l'AI: uno stato possibile coerente con ciò che g sa (mescola le carte che non vede). Di base: lo stato vero.
func determinizza(stato: Dictionary, g: int, rng: RandomNumberGenerator) -> Dictionary:
	return determinizza_segreti(stato, g, rng, chi_vede())

## Per l'AI: le scelte segrete già fatte dagli altri tornano da fare (le sceglieranno nelle simulazioni), e i ruoli che g
## non vede si rimescolano tra i giocatori che non conosce.
static func determinizza_segreti(stato: Dictionary, g: int, rng: RandomNumberGenerator, vede := {}) -> Dictionary:
	var s := stato.duplicate(true)
	if s.get("segreta") is Dictionary and not s.segreta.get("scoperte", false):
		for k in s.segreta.get("scelte", {}).keys():
			if int(k) != g:
				s.segreta.scelte.erase(k)
				s.segreta.attesa.append(int(k))
	if s.get("ruoli") is Array:
		var mio: String = str(stato.ruoli[g])
		var visibili: Array = vede.get(mio, [])
		var ignoti := []
		for i in s.ruoli.size():
			if i != g and not (str(s.ruoli[i]) in visibili):
				ignoti.append(i)
		var mazzo := ignoti.map(func(i): return s.ruoli[i])
		mescola(mazzo, rng)
		for j in ignoti.size():
			s.ruoli[ignoti[j]] = mazzo[j]
	return s

## Per l'AI: quanto è buona la posizione per g (più alto = meglio). Di base: punti di g meno il migliore degli altri.
func valuta(stato: Dictionary, g: int) -> float:
	var p := punteggi(stato)
	if p.is_empty():
		return 0.0
	var mio := float(p[g])
	var altri := -INF
	for i in p.size():
		if i != g:
			altri = maxf(altri, float(p[i]))
	return mio - (altri if altri > -INF else 0.0)

## Il vincitore (o -1 in caso di pareggio): di base chi ha più punti.
func vincitore(stato: Dictionary) -> int:
	var p := punteggi(stato)
	var best := -1
	var pari := false
	for i in p.size():
		if best < 0 or float(p[i]) > float(p[best]):
			best = i
			pari = false
		elif float(p[i]) == float(p[best]):
			pari = true
	return -1 if pari else best

# ---------- informazioni a colpo d'occhio (facoltative: di base il motore se la cava da solo) ----------

## Le parole chiave del gioco con la loro spiegazione: passando col mouse su una carta che le contiene, compare la
## spiegazione. {"Scudo": "Riduce i danni subiti di 1 per ogni scudo.", ...}
func glossario() -> Dictionary:
	return {}

## M61.7: i testi del gioco in inglese (mosse, cronaca, riepilogo, effetti, tutorial, nomi di zone e carte).
## Chiave = il testo italiano esatto, o il suo modello con %s / %d nello stesso ordine ({"Vai a %s": "Go to %s"});
## valore = l'inglese con gli stessi segnaposto. Senza voce il testo resta in italiano.
func inglese() -> Dictionary:
	return {}

## I contatori sempre visibili sopra il tavolo per chi guarda (g): quanto manca alla fine, carte nel mazzo, carte in
## mano agli altri… [{testo, valore}]. Di base: round o stagione, mazzo, mani degli altri, se lo stato li ha.
func riepilogo(stato: Dictionary, g: int) -> Array:
	var out := []
	for k in ["round", "stagione", "turno_di", "round_di"]:
		if stato.has(k) and (stato[k] is int or stato[k] is float or stato[k] is String):
			out.append({"testo": k.replace("_di", "").capitalize(), "valore": str(stato[k])})
			break
	if stato.get("mazzo") is Array:
		out.append({"testo": "Mazzo", "valore": str(stato.mazzo.size())})
	if stato.get("mani") is Array:
		for i in stato.mani.size():
			if i != g and stato.mani[i] is Array:
				out.append({"testo": "In mano a %s" % str(stato.giocatori[i].nome), "valore": str(stato.mani[i].size())})
	return out

## Gli effetti permanenti in gioco, nel riquadro a lato: [{chi, testo, durata}] (es. "Anna · +1 carta a ogni turno · fino
## a fine round"). Di base: nessuno.
func effetti(stato: Dictionary, g: int) -> Array:
	return []

## Le intenzioni degli avversari automatici (giochi contro il sistema, cooperativi): cosa faranno al prossimo turno,
## mostrato sul tavolo sopra il luogo interessato. [{zona, indice | x,y | nodo, icona, testo, colore}]
## (es. {"zona": "nemici", "indice": 0, "icona": "⚔", "testo": "12"}). Di base: nessuna.
func intenzioni(stato: Dictionary, g: int) -> Array:
	return []

# ---------- lati della griglia: staccionate, recinti, muri ----------
# Un lato tra due caselle si chiama "h:x,y" (orizzontale, sopra la casella x,y) o "v:x,y" (verticale, a sinistra della
# casella x,y). La casella x,y ha sopra "h:x,y", sotto "h:x,y+1", a sinistra "v:x,y", a destra "v:x+1,y".

## I quattro lati di una casella: [sopra, destra, sotto, sinistra].
static func lati_cella(x: int, y: int) -> Array:
	return ["h:%d,%d" % [x, y], "v:%d,%d" % [x + 1, y], "h:%d,%d" % [x, y + 1], "v:%d,%d" % [x, y]]

## I recinti chiusi (pascoli di Agricola): gruppi di caselle tutte circondate da lati occupati in "lati" (un dizionario
## lato → qualcosa). Restituisce [[Vector2i…], …]; le caselle che toccano un'uscita aperta non sono recinti.
static func recinti(lati: Dictionary, colonne: int, righe: int) -> Array:
	var visti := {}
	var out := []
	for y in righe:
		for x in colonne:
			if visti.has(Vector2i(x, y)):
				continue
			var gruppo := []
			var chiuso := true
			var coda := [Vector2i(x, y)]
			visti[Vector2i(x, y)] = true
			while not coda.is_empty():
				var c: Vector2i = coda.pop_back()
				gruppo.append(c)
				var lc := lati_cella(c.x, c.y)
				var passi := [Vector2i(0, -1), Vector2i(1, 0), Vector2i(0, 1), Vector2i(-1, 0)]
				for k in 4:
					if lati.has(lc[k]):
						continue
					var n: Vector2i = c + passi[k]
					if n.x < 0 or n.y < 0 or n.x >= colonne or n.y >= righe:
						chiuso = false
						continue
					if not visti.has(n):
						visti[n] = true
						coda.append(n)
			if chiuso:
				out.append(gruppo)
	return out

# ---------- tessere a forme (poliomini: Patchwork, A Feast for Odin, Cartographers) ----------
# Una forma è una lista di celle [[x, y], …]. Il pezzo da mostrare: {"forma": "poliomino", "celle": forma, "colore"}.

## La forma ruotata di k quarti di giro in senso orario (riportata ad avere il minimo in 0,0).
static func ruota_forma(celle: Array, k := 1) -> Array:
	var out := celle.duplicate(true)
	for i in posmod(k, 4):
		out = out.map(func(c): return [-int(c[1]), int(c[0])])
	return _normalizza(out)

## La forma specchiata (destra ↔ sinistra).
static func specchia_forma(celle: Array) -> Array:
	return _normalizza(celle.map(func(c): return [-int(c[0]), int(c[1])]))

static func _normalizza(celle: Array) -> Array:
	var mx := 999
	var my := 999
	for c in celle:
		mx = mini(mx, int(c[0]))
		my = mini(my, int(c[1]))
	return celle.map(func(c): return [int(c[0]) - mx, int(c[1]) - my])

## Le caselle che la forma occupa se il suo angolo in alto a sinistra va in x, y.
static func celle_forma(celle: Array, x: int, y: int) -> Array:
	return celle.map(func(c): return "%d,%d" % [x + int(c[0]), y + int(c[1])])

## La forma entra in x, y? (dentro la griglia, senza coprire caselle già occupate in "occupate": {"x,y": …}).
static func entra_forma(celle: Array, x: int, y: int, colonne: int, righe: int, occupate: Dictionary) -> bool:
	for c in celle:
		var cx := x + int(c[0])
		var cy := y + int(c[1])
		if cx < 0 or cy < 0 or cx >= colonne or cy >= righe or occupate.has("%d,%d" % [cx, cy]):
			return false
	return true

## La rendita di una plancia a diagonale (A Feast for Odin): il valore della prima casella della diagonale non
## ancora coperta. diagonale = [{"cella": "x,y", "valore": n}, …] in ordine; occupate = {"x,y": …}.
static func rendita(diagonale: Array, occupate: Dictionary) -> int:
	var ultimo := 0
	for d in diagonale:
		if occupate.has(str(d.cella)):
			ultimo = int(d.valore)
		else:
			return ultimo
	return ultimo

## I bonus circondati (A Feast for Odin): le caselle bonus non coperte con le 4 vicine tutte coperte.
## bonus = {"x,y": qualcosa}; restituisce le chiavi ottenute.
static func circondati(bonus: Dictionary, occupate: Dictionary) -> Array:
	var out := []
	for k in bonus:
		if occupate.has(k):
			continue
		var xy := str(k).split(",")
		var x := int(xy[0])
		var y := int(xy[1])
		if occupate.has("%d,%d" % [x, y - 1]) and occupate.has("%d,%d" % [x + 1, y]) and occupate.has("%d,%d" % [x, y + 1]) and occupate.has("%d,%d" % [x - 1, y]):
			out.append(k)
	return out

## Le icone visibili di una pila a ventaglio (Innovation): la carta in cima mostra tutte le sue icone, quelle sotto
## solo la parte scoperta dal ventaglio. Carta: {"icone": {"as": …, "bs": …, "bc": …, "bd": …}} (alto-sinistra,
## basso-sinistra, basso-centro, basso-destra). verso: "" · "sinistra" (si vede bd) · "destra" (as, bs) ·
## "su" (bs, bc, bd). Restituisce {icona: quante}.
static func icone_visibili(pila: Array, verso: String) -> Dictionary:
	var conta := {}
	var visibili: Array = {"sinistra": ["bd"], "destra": ["as", "bs"], "su": ["bs", "bc", "bd"]}.get(verso, [])
	for i in pila.size():
		var icone: Dictionary = pila[i].get("icone", {}) if pila[i] is Dictionary else {}
		var posti: Array = icone.keys() if i == pila.size() - 1 else visibili
		for p in posti:
			if icone.has(p) and str(icone[p]) != "":
				conta[icone[p]] = int(conta.get(icone[p], 0)) + 1
	return conta

## Chi controlla un paese (Twilight Struggle): il lato con influenza ≥ stabilità + influenza dell'altro, o -1.
static func controllo(influenza: Array, stabilita: int) -> int:
	for g in influenza.size():
		var altri := 0
		for h in influenza.size():
			if h != g:
				altri = maxi(altri, int(influenza[h]))
		if int(influenza[g]) - altri >= stabilita:
			return g
	return -1

## Giochi senza turni (The Mind): con info().tempo_reale = true chiunque può muovere in qualunque momento; mosse(stato, g)
## restituisce le mosse di g anche se non "tocca a lui". attesa_ia: quanti secondi aspetta un giocatore AI prima di
## fare quella mossa (in The Mind: più è alta la carta, più aspetta). Di base 1,5 secondi.
func attesa_ia(stato: Dictionary, g: int, mossa: Dictionary) -> float:
	return 1.5

## Il tutorial passo passo: [{testo, zona (opzionale, la mette in luce sul tavolo), attendi: "mossa" (opzionale, aspetta che il giocatore muova)}].
## Di base: una riga di regole_brevi per passo, poi "fai la tua prima mossa". Sovrascrivilo per un tutorial su misura.
func tutorial() -> Array:
	var passi := []
	for riga in str(info().get("regole_brevi", "")).split("\n", false):
		var t := riga.strip_edges().trim_prefix("•").trim_prefix("-").strip_edges()
		if t != "":
			passi.append({"testo": t})
	passi.append({"testo": "Ora tocca a te: fai la tua prima mossa.", "attendi": "mossa"})
	return passi

# ---------- aiuti comuni ----------

## M36.5: rimette una carta nel mazzo a una posizione contata dalla cima (0 = in cima, mazzo.size() = in fondo).
## Convenzione: la cima del mazzo è la fine dell'array (si pesca con pop_back()).
static func metti_nel_mazzo(mazzo: Array, carta, posizione: int) -> void:
	var p := clampi(posizione, 0, mazzo.size())
	mazzo.insert(mazzo.size() - p, carta)

## M36.5: le mosse "rimetti a una posizione" per ogni posto possibile, dalla cima al fondo. L'interfaccia le mostra al
## giocatore come un solo controllo (posizione + Rimetti); l'AI sceglie tra loro come tra le altre mosse.
static func mosse_posizione(mazzo: Array, testo := "Rimetti", extra := {}) -> Array:
	var out := []
	for p in mazzo.size() + 1:
		var m := {"testo": "%s %s" % [testo, "in cima" if p == 0 else ("in fondo" if p == mazzo.size() else "%d° dalla cima" % (p + 1))], "posizione": p}
		m.merge(extra)
		out.append(m)
	return out

## Mescola un array usando il caso della partita (mai shuffle(): non è deterministico).
static func mescola(a: Array, rng: RandomNumberGenerator) -> void:
	for i in range(a.size() - 1, 0, -1):
		var j := rng.randi_range(0, i)
		var t = a[i]
		a[i] = a[j]
		a[j] = t

## Le prime n carte del mazzo (le toglie dal mazzo).
static func pesca(mazzo: Array, n: int) -> Array:
	var out := []
	for i in mini(n, mazzo.size()):
		out.append(mazzo.pop_back())
	return out

## Il mazzo generato dai dati (conoscenza/mazzi-digitali.md §3): aspetto.json → "carte": {semi, valori, speciali}.
## Ogni carta è {seme, valore, colore, simbolo}; gli speciali hanno anche "speciale": true. Si chiama in setup():
## var mazzo := mazzo(); mescola(mazzo, rng). Le carte scritte a mano nelle regole restano possibili e vincono.
var carte_dati := {}   # di solito vuoto: lo legge da aspetto.json accanto a regole.gd
func mazzo() -> Array:
	var cd := carte_dati
	if cd.is_empty():
		var p := (get_script() as Script).resource_path.get_base_dir().path_join("aspetto.json")
		if FileAccess.file_exists(p):
			var a = JSON.parse_string(FileAccess.get_file_as_string(p))
			if a is Dictionary and a.get("carte") is Dictionary:
				cd = a.carte
	if cd.is_empty() and not carte_json().is_empty():
		return mazzo_carte()   # M58.2: nessun mazzo a semi in aspetto.json: le carte dell'editor (carte.json)
	return genera_mazzo(carte_complete(cd))

## M58.2: carte.json accanto alle regole, come lo scrive l'editor di carte (formato in contesto/digital.md).
## Una radice lista diventa {"carte": lista}; {} se il file manca.
var _carte_json = null
func carte_json() -> Dictionary:
	if _carte_json == null:
		var p := (get_script() as Script).resource_path.get_base_dir().path_join("carte.json")
		var d = JSON.parse_string(FileAccess.get_file_as_string(p)) if FileAccess.file_exists(p) else null
		_carte_json = d if d is Dictionary else ({"carte": d} if d is Array else {})
	return _carte_json

## M58.2: le opzioni delle colonne Scelta, per chiave: {"fazione": {"nome", "multipla", "valori": [{"nome", "colore"}]}}.
func opzioni() -> Dictionary:
	var o = carte_json().get("opzioni")
	return o if o is Dictionary else {}

## M58.2: il mazzo da carte.json. Ogni carta compare "copie" volte (assente = 1) e ogni copia ha il suo "n"; "titolo"
## viene dal "nome" se manca; con una fazione nota la carta prende "fazione_colore" (il tavolo ne colora il bordo).
## Le regole leggono carta.fazione (o le altre colonne Scelta per chiave). lista: la chiave della lista ("" = la prima).
## M57.8c: collezione "*" = quelle scelte nella Digital (aspetto.json › tavolo.collezioni, assente = tutte); "base" = le
## carte senza collezione; un id "c-…" = solo quella collezione (un secondo mazzo: mazzo_carte("", "c-obiettivi")); "" = tutte.
func mazzo_carte(lista := "", collezione := "*") -> Array:
	var ammesse: Array = collezioni_in_gioco() if collezione == "*" else ([] if collezione == "" else [collezione])
	var d := carte_json()
	var carte = d.get(lista) if lista != "" else null
	if lista == "":
		for k in d:
			if k != "opzioni" and d[k] is Array:
				carte = d[k]
				break
	var colori := {}
	var fz = opzioni().get("fazione")
	for v in (fz.get("valori", []) if fz is Dictionary else []):
		if v is Dictionary:
			colori[str(v.get("nome", ""))] = str(v.get("colore", ""))
	var out := []
	for c in (carte if carte is Array else []):
		if not c is Dictionary:
			continue
		if not str(c.get("componente", "carte")) in ["", "carte"]:
			continue   # M57.8b: plance, tappetini e segnapunti sono righe di carte.json ma non vanno nel mazzo
		var coll := str(c.get("collezione", ""))
		if not ammesse.is_empty() and not ammesse.has(coll if coll != "" else "base"):
			continue
		var base: Dictionary = _interi_json(c)
		if not base.has("titolo") and base.has("nome"):
			base["titolo"] = base.nome
		var f = base.get("fazione", "")
		f = str(f[0]) if f is Array and not f.is_empty() else str(f)   # più valori: il colore della prima
		if colori.has(f) and colori[f] != "":
			base["fazione_colore"] = colori[f]
		for i in clampi(int(base.get("copie", 1)), 1, 99):
			var copia: Dictionary = base.duplicate(true)
			copia["n"] = out.size()
			out.append(copia)
	if out.is_empty() and collezione == "*" and not ammesse.is_empty():
		return mazzo_carte(lista, "")   # le collezioni scelte non ci sono più (rinominate o cancellate): tutte le carte
	return out

## M57.8c: le collezioni messe nel mazzo dalla Digital (aspetto.json › tavolo.collezioni); [] = tutte le carte.
var _collezioni = null
func collezioni_in_gioco() -> Array:
	if _collezioni == null:
		var p := (get_script() as Script).resource_path.get_base_dir().path_join("aspetto.json")
		var a = JSON.parse_string(FileAccess.get_file_as_string(p)) if FileAccess.file_exists(p) else null
		var t = a.get("tavolo") if a is Dictionary else null
		var l = t.get("collezioni") if t is Dictionary else null
		_collezioni = (l as Array).map(func(x): return str(x)) if l is Array else []
	return _collezioni

## JSON legge 3 come 3.0: i numeri interi tornano interi (costi e punti si scrivono "3", non "3.0").
static func _interi_json(v):
	if v is float and v == floorf(v):
		return int(v)
	if v is Dictionary:
		var o := {}
		for k in v:
			o[k] = _interi_json(v[k])
		return o
	if v is Array:
		return v.map(func(x): return _interi_json(x))
	return v

## I dati del mazzo completi: con "mazzo": "<id>" prende semi, valori, speciali, base e dorso dal catalogo
## (componenti/mazzi/mazzi.json, richiesta 13); ogni campo scritto a mano in aspetto.json vince. Base e dorso solo se
## il file c'è già: finché manca resta il fondo dello stile (e il dorso del tema).
static func carte_complete(cd: Dictionary) -> Dictionary:
	var id := str(cd.get("mazzo", ""))
	if id == "" or not FileAccess.file_exists("res://componenti/mazzi/mazzi.json"):
		return cd
	var cat = JSON.parse_string(FileAccess.get_file_as_string("res://componenti/mazzi/mazzi.json"))
	var m := {}
	for x in (cat.get("mazzi", []) if cat is Dictionary else []):
		if str(x.get("id", "")) == id:
			m = x
	if m.is_empty():
		return cd
	var intervallo := func(v) -> Array:   # nel catalogo i valori sono [minimo, massimo]
		var a: Array = v if v is Array else []
		return range(int(a[0]), int(a[1]) + 1) if a.size() == 2 else a
	var out := {"semi": [], "valori": intervallo.call(m.get("valori", [])), "speciali": []}   # lo stile va sulle carte del mazzo, non su tutte quelle del gioco
	for s in m.get("semi", []):
		out.semi.append({"id": str(s[0]), "nome": str(s[0]).capitalize(), "colore": str(s[1]), "simbolo": str(s[2])} if s is Array else s)
	var sp = m.get("speciali")
	for x in (sp if sp is Array else ([sp] if sp is Dictionary else [])):
		out.speciali.append({"id": str(x.get("nome", "")).to_lower().replace(" ", "-"), "nome": str(x.get("nome", "")), "colore": str(x.get("colore", "#1B1B1F")), "simbolo": str(x.get("simbolo", "")), "valori": intervallo.call(x.get("valori", []))})
	if m.get("zone") is Dictionary:   # zone scritte a mano nel catalogo: vincono sul rilevamento dalla base
		out["zone"] = m.zone
	for k in ["base", "dorso"]:
		var f := risolvi("res://componenti/mazzi/%s" % str(m.get(k, "")))
		if str(m.get(k, "")) != "" and FileAccess.file_exists(f):
			out[k] = f if k == "base" else {"immagine": f}
	for k in cd:
		if k != "mazzo":
			out[k] = cd[k]
	return out

static func genera_mazzo(cd: Dictionary) -> Array:
	var out := []
	var intero := func(v): return int(v) if v is float and v == floorf(v) else v   # il JSON legge 3 come 3.0
	for s in cd.get("semi", []):
		var seme: Dictionary = s if s is Dictionary else {"id": str(s)}
		for v in cd.get("valori", []):
			out.append({"seme": str(seme.get("id", seme.get("nome", ""))), "valore": intero.call(v), "colore": str(seme.get("colore", "#2E6FD8")), "simbolo": str(seme.get("simbolo", "")), "stile": str(cd.get("stile", "numerata"))})
	for sp in cd.get("speciali", []):
		var vals: Array = sp.get("valori", [])
		for v in (vals if not vals.is_empty() else [null]):
			var c := {"seme": str(sp.get("id", "")), "colore": str(sp.get("colore", "#1B1B1F")), "simbolo": str(sp.get("simbolo", "")), "speciale": true, "stile": str(cd.get("stile", "numerata"))}
			if v != null:
				c["valore"] = intero.call(v)
			else:
				c["titolo"] = str(sp.get("nome", sp.get("id", "")))
			out.append(c)
	return out

## Il tabellone completo (M8): con "modello": "<id>" prende nome, tipo di base, spazi, tracciati sul bordo, tema consigliato
## e base da componenti/tabelloni/tabelloni.json; "faccia": "B" usa la seconda faccia se la voce ha "facce"; ogni campo
## scritto a mano vince. La base c'è solo se il file esiste (finché manca il tavolo usa il tema).
static func tabellone_completo(td: Dictionary) -> Dictionary:
	var id := str(td.get("modello", ""))
	var f := "res://componenti/tabelloni/tabelloni.json"
	if id == "" or not FileAccess.file_exists(f):
		return td
	var cat = JSON.parse_string(FileAccess.get_file_as_string(f))
	var m := {}
	for x in (cat.get("tabelloni", []) if cat is Dictionary else []):
		if str(x.get("id", "")) == id:
			m = x.duplicate(true)
	if m.is_empty():
		return td
	if td.has("faccia") and m.get("facce") is Dictionary and m.facce.has(str(td.faccia)):
		m.merge(m.facce[str(td.faccia)], true)
	var out := {"modello": id, "nome": m.get("nome", id), "tipo_base": m.get("tipo_base", ""), "spazi": m.get("spazi", []),
		"tracciati_bordo": m.get("tracciati_bordo", []), "tema_consigliato": m.get("tema_consigliato", ""), "formato": m.get("formato", "")}
	var base := risolvi("res://componenti/tabelloni/%s" % str(m.get("base", "")))
	if str(m.get("base", "")) != "" and FileAccess.file_exists(base):
		out["base"] = base
	for k in td:
		out[k] = td[k]
	return out

## I luoghi d'esempio di un tabellone a luoghi, dai suoi spazi: un luogo per ogni spazio (al più 12), con il tipo come
## nome e il premio come testo. Servono all'anteprima e ai giochi che non scrivono ancora i loro luoghi.
static func luoghi_da_spazi(spazi: Array) -> Array:
	var out := []
	for sp in spazi:
		for k in mini(int(sp.get("quanti", 1)) if str(sp.get("quanti", 1)).is_valid_int() else 1, 3):
			if out.size() >= 12:
				break
			var posti = sp.get("posti", 1)
			var l := {"nome": str(sp.get("tipo", "luogo")).replace("_", " ").capitalize(), "testo": str(sp.get("premio", "")) if sp.get("premio") != null else ""}
			if str(posti).begins_with("illim"):
				l["illimitato"] = true
			else:
				l["posti"] = maxi(0, str(posti).strip_edges().get_slice(" ", 0).to_int())   # "1 (quello da 2: illimitati)" vale 1, non 12
			if sp.get("costo") != null and str(sp.costo) != "":
				if str(sp.costo).length() <= 18:
					l["requisito"] = str(sp.costo)
				else:   # un costo lungo va nel testo, non nell'etichetta
					l["testo"] = ("%s · costo: %s" % [l.testo, str(sp.costo)]).trim_prefix(" · ")
			out.append(l)
	return out

## I gettoni numero di Catan sulle caselle date ("q,r" degli esagoni, il deserto escluso): 2-12 senza il 7, con 6 e 8
## mai vicini; ritenta fino a 200 volte. Restituisce {"q,r": n}; in una casella si mostra con {"numero_dado": n}.
static func numeri_catan(celle: Array, rng: RandomNumberGenerator) -> Dictionary:
	var base := [2, 3, 3, 4, 4, 5, 5, 6, 6, 8, 8, 9, 9, 10, 10, 11, 11, 12]
	var vicini := [Vector2i(1, 0), Vector2i(-1, 0), Vector2i(0, 1), Vector2i(0, -1), Vector2i(1, -1), Vector2i(-1, 1)]
	var out := {}
	for tentativo in 200:
		var nums: Array = []
		while nums.size() < celle.size():
			nums.append_array(base)
		nums = nums.slice(0, celle.size())
		mescola(nums, rng)
		out = {}
		for i in celle.size():
			out[str(celle[i])] = nums[i]
		var ok := true
		for k in out:
			if out[k] == 6 or out[k] == 8:
				var qr := (k as String).split(",")
				for d in vicini:
					var nk := "%d,%d" % [int(qr[0]) + d.x, int(qr[1]) + d.y]
					if out.has(nk) and (out[nk] == 6 or out[nk] == 8):
						ok = false
		if ok:
			return out
	return out

## Tessere con i lati (Carcassonne): "lati" = 4 lettere per N, E, S, O (C città, S strada, P prato).
## ruota_lati("CSPS", 1) gira la tessera di 90° in senso orario: "SCSP".
static func ruota_lati(lati: String, volte: int) -> String:
	var k := posmod(volte, 4)
	return lati.substr(4 - k) + lati.substr(0, 4 - k) if k > 0 else lati

## La tessera b si può posare accanto ad a nella direzione dir ("N", "E", "S", "O" vista da a): i lati che si toccano
## devono essere uguali (città con città, strada con strada, prato con prato).
static func lati_combaciano(a: String, b: String, dir: String) -> bool:
	var i := "NESO".find(dir)
	return i >= 0 and a.length() == 4 and b.length() == 4 and a[i] == b[(i + 2) % 4]

## Copia lo stato coprendo le carte che g non deve vedere: chiave = array per giocatore (es. "mani").
static func copri(stato: Dictionary, g: int, chiave: String) -> Dictionary:
	var v := stato.duplicate(true)
	if v.has(chiave):
		for i in v[chiave].size():
			if i != g:
				v[chiave][i] = v[chiave][i].map(func(c): return coperta(c))
	return v

## M53.8: la carta c vista coperta: {"coperta": true} più il suo "dorso" (carte.json, scritto dall'editor per regola), così
## due tipi con dorsi diversi si distinguono anche coperti. Nella vista: v.mazzo = s.mazzo.map(func(c): return coperta(c)).
static func coperta(c) -> Dictionary:
	return {"coperta": true, "dorso": c.dorso} if c is Dictionary and str(c.get("dorso", "")) != "" else {"coperta": true}

# ---------- mappe generate: avventura a piani (come Slay the Spire) ----------

## Genera una mappa a piani, diversa a ogni partita: alcuni percorsi salgono dal basso verso il boss, ognuno può
## spostarsi di una colonna a ogni piano e non incrocia gli altri. Ogni stanza ha un tipo: battaglia, evento,
## elite, riposo, negozio, tesoro (i pesi si possono cambiare); il primo piano è di battaglie, a metà c'è un
## tesoro, l'ultimo piano è di riposo, in cima il boss. Risultato per la zona "mappa" con "stile": "percorsi":
## {"nodi": [{tipo, piano, colonna, x, y}], "tratte": [{da, a}]}. Le stanze raggiungibili: successivi(mappa, i).
static func genera_mappa_a_piani(rng: RandomNumberGenerator, piani := 12, colonne := 7, percorsi := 6, pesi := {}) -> Dictionary:
	var p_tipi: Dictionary = pesi if not pesi.is_empty() else {"battaglia": 45, "evento": 22, "elite": 14, "riposo": 12, "negozio": 7}
	var archi := {}      # "f,c" → [colonne del piano sopra]
	var presenti := {}   # "f,c" → true
	var prima := -1
	for k in percorsi:
		var c := rng.randi_range(0, colonne - 1)
		if k == 1:
			while c == prima and colonne > 1:
				c = rng.randi_range(0, colonne - 1)
		prima = c
		for f in piani - 1:
			presenti["%d,%d" % [f, c]] = true
			var scelte := [c - 1, c, c + 1].filter(func(x): return x >= 0 and x < colonne)
			mescola(scelte, rng)
			var dopo: int = scelte[0]
			for cand in scelte:
				# non incrociare: andare a destra è vietato se il vicino di destra scende a sinistra (e viceversa)
				var vicino := "%d,%d" % [f, cand]
				var incrocia: bool = cand != c and archi.has(vicino) and c in archi[vicino]
				if not incrocia:
					dopo = cand
					break
			var ch := "%d,%d" % [f, c]
			if not archi.has(ch):
				archi[ch] = []
			if not dopo in archi[ch]:
				archi[ch].append(dopo)
			c = dopo
		presenti["%d,%d" % [piani - 1, c]] = true
	var chiavi := presenti.keys()
	chiavi.sort_custom(func(a, b):
		var pa: PackedStringArray = a.split(",")
		var pb: PackedStringArray = b.split(",")
		return int(pa[0]) < int(pb[0]) or (int(pa[0]) == int(pb[0]) and int(pa[1]) < int(pb[1])))
	var indice := {}
	var nodi := []
	for k in chiavi:
		var fc: PackedStringArray = k.split(",")
		var f := int(fc[0])
		var col := int(fc[1])
		var tipo := "battaglia"
		if f == piani - 1:
			tipo = "riposo"
		elif f == piani / 2:
			tipo = "tesoro"
		elif f > 0:
			var tot := 0
			for t in p_tipi:
				if f < 4 and t in ["elite", "riposo"]:
					continue
				tot += int(p_tipi[t])
			var x := rng.randi_range(1, maxi(1, tot))
			for t in p_tipi:
				if f < 4 and t in ["elite", "riposo"]:
					continue
				x -= int(p_tipi[t])
				if x <= 0:
					tipo = t
					break
		indice[k] = nodi.size()
		nodi.append({"tipo": tipo, "piano": f, "colonna": col, "x": (col + 0.5) / colonne + rng.randf_range(-0.12, 0.12) / colonne, "y": 1.0 - (f + 0.7) / (piani + 1.4)})
	var tratte := []
	for k in archi:
		var f := int(k.split(",")[0])
		for c2 in archi[k]:
			tratte.append({"da": indice[k], "a": indice["%d,%d" % [f + 1, c2]]})
	var boss := nodi.size()
	nodi.append({"tipo": "boss", "piano": piani, "colonna": colonne / 2, "x": 0.5, "y": 0.06})
	for k in chiavi:
		if int(k.split(",")[0]) == piani - 1:
			tratte.append({"da": indice[k], "a": boss})
	return {"nodi": nodi, "tratte": tratte}

## Un'isola (o una terra) divisa in regioni, diversa a ogni partita, con le regole delle tavole di Spirit Island:
## 8 regioni per tavola (tavole = numero di giocatori, 1-4), ogni terreno lo stesso numero di volte, regioni costiere
## sul bordo, il meno possibile due regioni vicine con lo stesso terreno. Risultato per la zona "regioni":
## {"forma": "isola" | "rettangolo", "seme", "regioni": [{x, y, terreno, costa, vicini, numero}]}.
## Per una mappa con regioni fisse (Pax Pamir) si scrivono a mano x, y, nome, colore e vicini.
static func genera_isola(rng: RandomNumberGenerator, tavole := 2, terreni: Array = ["montagna", "giungla", "sabbia", "palude"], forma := "isola", per_tavola := 8) -> Dictionary:
	var n := maxi(3, tavole * per_tavola)
	var punti := PackedVector2Array()
	var d := 0.8 / sqrt(n)
	var tentativi := 0
	while punti.size() < n and tentativi < 6000:
		tentativi += 1
		if tentativi % 1500 == 0:
			d *= 0.85   # se non ci stanno, si avvicinano un po'
		var q := Vector2(rng.randf_range(0.06, 0.94), rng.randf_range(0.08, 0.92))
		if forma == "isola" and pow((q.x - 0.5) / 0.4, 2) + pow((q.y - 0.5) / 0.38, 2) > 1.0:
			continue
		var ok := true
		for t in punti:
			if t.distance_to(q) < d:
				ok = false
				break
		if ok:
			punti.append(q)
	n = punti.size()
	var vicini := []
	for i in n:
		vicini.append([])
	var tri := Geometry2D.triangulate_delaunay(punti)
	for k in range(0, tri.size(), 3):
		for e in [[tri[k], tri[k + 1]], [tri[k + 1], tri[k + 2]], [tri[k + 2], tri[k]]]:
			var a: int = e[0]
			var b: int = e[1]
			if punti[a].distance_to(punti[b]) < d * 2.4 and not b in vicini[a]:
				vicini[a].append(b)
				vicini[b].append(a)
	var guscio := Geometry2D.convex_hull(punti)
	var terr := []
	for i in n:
		terr.append(terreni[i % terreni.size()])
	mescola(terr, rng)
	var conflitti := func() -> int:
		var c := 0
		for i in n:
			for j in vicini[i]:
				if j > i and terr[i] == terr[j]:
					c += 1
		return c
	var ora: int = conflitti.call()
	for k in 600:   # scambi che riducono le regioni vicine dello stesso terreno
		if ora == 0:
			break
		var i := rng.randi_range(0, n - 1)
		var j := rng.randi_range(0, n - 1)
		var t = terr[i]
		terr[i] = terr[j]
		terr[j] = t
		var dopo: int = conflitti.call()
		if dopo <= ora:
			ora = dopo
		else:
			terr[j] = terr[i]
			terr[i] = t
	var regioni := []
	for i in n:
		var q: Vector2 = punti[i]
		var costa: bool = guscio.has(q) or (forma == "isola" and pow((q.x - 0.5) / 0.4, 2) + pow((q.y - 0.5) / 0.38, 2) > 0.55)
		regioni.append({"x": q.x, "y": q.y, "terreno": terr[i], "costa": costa, "vicini": vicini[i]})
	# numeri come sulle tavole: prima le costiere, poi le interne, in giro attorno al centro
	var ordine := range(n)
	ordine.sort_custom(func(a, b):
		var ca: bool = regioni[a].costa
		var cb: bool = regioni[b].costa
		if ca != cb:
			return ca
		return (punti[a] - Vector2(0.5, 0.5)).angle() < (punti[b] - Vector2(0.5, 0.5)).angle())
	for k in n:
		regioni[ordine[k]]["numero"] = k + 1
	return {"forma": forma, "seme": rng.randi() % 100000, "regioni": regioni}

## Una piramide di luoghi collegati verso l'alto (i comitati di Quo Vadis, i recinti di Zoo Vadis, i piani del
## castello di The White Castle): base luoghi in basso, uno in meno a ogni livello; con livelli = base in cima resta
## un solo luogo, il vertice.
## Per la zona "mappa" con "stile": "piramide": {"nodi": [{nome, livello, posti, x, y}], "tratte": [{da, a}]}.
static func genera_piramide(livelli := 4, base := 4, posti_base := 3) -> Dictionary:
	var nodi := []
	var righe := []
	for l in livelli:
		var nel := maxi(1, base - l)
		var riga := []
		for i in nel:
			riga.append(nodi.size())
			nodi.append({"nome": "", "livello": l, "posti": maxi(1, posti_base - l), "x": (i + 0.5) / nel * (1.0 - l * 0.08) + l * 0.04, "y": 0.88 - l * 0.72 / maxf(1, livelli - 1)})
		righe.append(riga)
	var tratte := []
	for l in livelli - 1:
		var su: Array = righe[l + 1]
		for i in righe[l].size():
			for j in [i - 1, i]:
				if j >= 0 and j < su.size():
					tratte.append({"da": righe[l][i], "a": su[j]})
	nodi[nodi.size() - 1]["nome"] = "Vertice"
	return {"nodi": nodi, "tratte": tratte}

## Un labirinto di tessere scorrevoli (come il Labirinto magico): lato×lato tessere con "vie" (i lati aperti:
## "NESO"), quelle in posizione pari fisse, più una tessera in mano. Per la zona "griglia": dati {"x,y": tessera}.
static func genera_labirinto(rng: RandomNumberGenerator, lato := 7) -> Dictionary:
	var forme := ["NS", "NE", "NES"]   # dritta, curva, a T
	var celle := {}
	for y in lato:
		for x in lato:
			var vie: String = forme[rng.randi_range(0, 2)]
			if x % 2 == 0 and y % 2 == 0:
				vie = "NES" if (x > 0 and x < lato - 1) or (y > 0 and y < lato - 1) else "ES"
			for k in rng.randi_range(0, 3):
				vie = ruota_vie(vie)
			celle["%d,%d" % [x, y]] = {"tipo": "tessera", "vie": vie, "fissa": x % 2 == 0 and y % 2 == 0, "colore": "#E9DCB0"}
	var fuori: String = forme[rng.randi_range(0, 2)]
	return {"celle": celle, "lato": lato, "in_mano": {"tipo": "tessera", "vie": fuori, "colore": "#E9DCB0"}}

## Ruota le vie di una tessera di un quarto di giro in senso orario.
static func ruota_vie(vie: String) -> String:
	var dopo := {"N": "E", "E": "S", "S": "O", "O": "N"}
	var out := ""
	for c in vie:
		out += dopo[c]
	return out

## Fa scorrere una riga (o colonna) dispari del labirinto: la tessera in mano entra da un lato, quella dall'altro
## lato esce e diventa la nuova tessera in mano. verso = 1 (da sinistra/alto) o -1.
static func scorri_labirinto(lab: Dictionary, riga: bool, indice: int, verso: int) -> void:
	var lato: int = lab.lato
	var chiavi := []
	for k in lato:
		chiavi.append("%d,%d" % ([k, indice] if riga else [indice, k]))
	if verso < 0:
		chiavi.reverse()
	var uscita: Dictionary = lab.celle[chiavi[lato - 1]]
	for k in range(lato - 1, 0, -1):
		lab.celle[chiavi[k]] = lab.celle[chiavi[k - 1]]
	lab.celle[chiavi[0]] = lab.in_mano
	lab.in_mano = uscita

## Una pista con tappe e biforcazioni che si ricongiungono (come Great Western Trail): tipi "edificio" (posto
## per costruire), "rischio", "vuoto" e la "citta" d'arrivo. Per la zona "mappa" con "stile": "sentiero".
static func genera_pista(rng: RandomNumberGenerator, tappe := 16, biforcazioni := 3) -> Dictionary:
	var nodi := [{"tipo": "vuoto", "nome": "Partenza", "x": 0.04, "y": 0.5}]
	var tratte := []
	var ultimo := 0
	var k := 1
	var restano := biforcazioni
	while k < tappe:
		var x := 0.04 + 0.86 * k / tappe
		if restano > 0 and k < tappe - 4 and rng.randf() < 0.35:
			# biforcazione: due rami di 2 tappe che si ricongiungono
			restano -= 1
			var rami := []
			for lato in [-1, 1]:
				var prec := ultimo
				for s in 2:
					var i := nodi.size()
					nodi.append({"tipo": "rischio" if s == 0 and lato > 0 else "edificio", "x": 0.04 + 0.86 * (k + s) / tappe, "y": 0.5 + lato * 0.2})
					tratte.append({"da": prec, "a": i})
					prec = i
				rami.append(prec)
			var giunta := nodi.size()
			nodi.append({"tipo": "edificio", "x": 0.04 + 0.86 * (k + 2) / tappe, "y": 0.5})
			for r in rami:
				tratte.append({"da": r, "a": giunta})
			ultimo = giunta
			k += 3
			continue
		var i := nodi.size()
		nodi.append({"tipo": ["edificio", "edificio", "vuoto", "rischio"][rng.randi_range(0, 3)], "x": x, "y": 0.5 + rng.randf_range(-0.06, 0.06)})
		tratte.append({"da": ultimo, "a": i})
		ultimo = i
		k += 1
	var fine := nodi.size()
	nodi.append({"tipo": "citta", "nome": "Città", "x": 0.95, "y": 0.5})
	tratte.append({"da": ultimo, "a": fine})
	return {"nodi": nodi, "tratte": tratte}

## Le stanze raggiungibili dalla stanza i (per le mosse: {"zona": "mappa", "nodo": j}).
static func successivi(mappa: Dictionary, i: int) -> Array:
	return mappa.tratte.filter(func(t): return int(t.da) == i).map(func(t): return int(t.a))

# ---------- caso: dadi e monete ----------

const _Dadi = preload("res://nucleo/dadi3d.gd")
var _forzati: Array = []   # risultati imposti dal giocatore che corregge un lancio (vedi Partita.cambia_dado)

## Tira un dado: usa SEMPRE questo (non rng.randi) per i dadi che si vedono sul tavolo, così il giocatore può
## correggere il risultato. Consuma il caso anche quando il risultato è imposto: il resto della partita non cambia.
func tira(rng: RandomNumberGenerator, facce := 6) -> int:
	var v := rng.randi_range(1, facce)
	if not _forzati.is_empty():
		var f = _forzati.pop_front()
		if f != null and str(f).is_valid_int():
			return int(f)
	return v

## Tira tutti i dadi di un array [{facce, valore}], nell'ordine: è il modo standard per una zona "dadi".
func lancia(dadi: Array, rng: RandomNumberGenerator) -> void:
	for d in dadi:
		d["valore"] = tira(rng, int(d.get("facce", 6)))
		d["lancio"] = int(d.get("lancio", 0)) + 1

## M51.6: carta a due facce, {"nome": …, "immagine": …, "retro": {"nome": …, "immagine": …, "testo": …}} (l'editor di carte
## la scrive così in carte.json). Gira nello stato: i campi del retro vanno in alto e quelli di prima nel retro; "girata" dice
## quale faccia è in alto. Chi guarda può anche solo sbirciare l'altra faccia (F sul tavolo): quello non cambia lo stato.
static func gira_carta(c: Dictionary) -> void:
	if not c.get("retro") is Dictionary:
		return
	var sotto: Dictionary = c.retro
	var sopra := {}
	for k in sotto:
		sopra[k] = c.get(k)   # null = il campo c'è solo sull'altra faccia: girando di nuovo si toglie
	for k in sotto:
		if sotto[k] == null:
			c.erase(k)
		else:
			c[k] = sotto[k]
	c["retro"] = sopra
	c["girata"] = not bool(c.get("girata", false))

## Tira n dadi uguali e li dà pronti per una zona "dadi" (sul tavolo diventano dadi 3D che rotolano):
## stato.dadi = tira_dadi(rng, 2, 6). facce: 2, 3, 4, 6, 8, 10, 12, 20, 30 o 100. Passa da tira(): si possono correggere.
func tira_dadi(rng: RandomNumberGenerator, n := 1, facce := 6, colore := "#F4EFE6") -> Array:
	var out := []
	for i in n:
		out.append({"facce": facce, "valore": tira(rng, facce), "lancio": 1, "colore": colore})
	return out

## Il solido 3D che il tavolo usa per un dado da `facce` facce: 4, 6, 8, 10, 12, 20, 30; il d2 e il d3 sono cubi
## con i numeri ripetuti, il d100 è un d10 (decine), un numero di facce che non esiste come solido è un cubo.
static func solido_del_dado(facce: int) -> int:
	return _Dadi.n_di(str(facce))

## Il valore della faccia in alto di un dado da `facce` facce girato con `rotazione` (dadi fisici, es. una rotazione
## salvata nello stato o letta da un lancio 3D): stessi numeri del dado sul tavolo (d2/d3 ripetuti, d100 in decine 0-90).
static func faccia_in_alto(facce: int, rotazione: Basis) -> int:
	var k := _Dadi.faccia_in_alto(solido_del_dado(facce), rotazione)
	match facce:
		2, 3:
			return (k - 1) % facce + 1
		100:
			return (k - 1) * 10
	return k

## Testa o croce. Per la zona "moneta": stato.moneta = {"valore": moneta(rng), "lancio": n + 1}.
func moneta(rng: RandomNumberGenerator) -> String:
	return "testa" if tira(rng, 2) == 1 else "croce"

# ---------- incroci e lati degli esagoni (case, città, strade) ----------
# Per i tabelloni a esagoni con la punta in alto: ogni incrocio (vertice) e ogni lato ha un nome "i,j" fatto di
# interi, uguale per tutti gli esagoni che lo condividono. Servono per giochi alla Catan: case sugli incroci,
# strade sui lati. Nello stato: incroci = {"i,j": pezzo}, lati = {"i,j": pezzo}.

const _ANGOLI := [Vector2i(0, -2), Vector2i(1, -1), Vector2i(1, 1), Vector2i(0, 2), Vector2i(-1, 1), Vector2i(-1, -1)]
const _PASSI := [Vector2i(0, 2), Vector2i(1, 1), Vector2i(1, -1), Vector2i(0, -2), Vector2i(-1, -1), Vector2i(-1, 1)]

static func _v(id: String) -> Vector2i:
	var p := id.split(",")
	return Vector2i(int(p[0]), int(p[1]))

static func _id(v: Vector2i) -> String:
	return "%d,%d" % [v.x, v.y]

## I 6 incroci dell'esagono q, r.
static func incroci_esagono(q: int, r: int) -> Array:
	var out := []
	for a in _ANGOLI:
		out.append(_id(Vector2i(2 * q + r, 3 * r) + a))
	return out

## I 6 lati dell'esagono q, r.
static func lati_esagono(q: int, r: int) -> Array:
	var v := incroci_esagono(q, r)
	var out := []
	for i in 6:
		out.append(lato_tra(v[i], v[(i + 1) % 6]))
	return out

## Il lato tra due incroci vicini.
static func lato_tra(a: String, b: String) -> String:
	return _id(_v(a) + _v(b))

## I due incroci alle estremità di un lato.
static func estremi(lato: String) -> Array:
	var s := _v(lato)
	for d in [Vector2i(0, 2), Vector2i(1, 1), Vector2i(1, -1)]:
		var doppio: Vector2i = s - d
		if doppio.x % 2 == 0 and doppio.y % 2 == 0:
			var v1: Vector2i = doppio / 2
			var v2: Vector2i = v1 + d
			if not esagoni_di(_id(v1)).is_empty() and not esagoni_di(_id(v2)).is_empty():
				return [_id(v1), _id(v2)]
	return []

## Gli incroci collegati a un incrocio da un lato (3; sul bordo del tabellone controlla tu che esistano).
static func incroci_vicini(incrocio: String) -> Array:
	var v := _v(incrocio)
	var out := []
	for d in _PASSI:
		if not esagoni_di(_id(v + d)).is_empty():
			out.append(_id(v + d))
	return out

## Gli esagoni (q, r) che toccano un incrocio.
static func esagoni_di(incrocio: String) -> Array:
	var v := _v(incrocio)
	var out := []
	for a in _ANGOLI:
		var c: Vector2i = v - a
		if posmod(c.y, 3) == 0:
			var r: int = c.y / 3
			var q2: int = c.x - r
			if posmod(q2, 2) == 0:
				out.append(Vector2i(q2 / 2, r))
	return out

# ---------- M12: scelte segrete, finestre di risposta, ruoli segreti ----------

## Apre una scelta segreta: ognuno dei giocatori sceglie a turno, sotto copertura; le scelte restano coperte finché tutti
## non hanno scelto. Le mosse della fase le dà il gioco (in mosse(), quando in_segreta() e tocca a g).
static func apri_segreta(stato: Dictionary, giocatori: Array) -> void:
	stato["segreta"] = {"attesa": giocatori.duplicate(), "scelte": {}, "scoperte": false}

static func in_segreta(stato: Dictionary) -> bool:
	return stato.get("segreta") is Dictionary and not stato.segreta.get("scoperte", false)

## Registra la scelta di g. Restituisce true quando hanno scelto tutti: allora le scelte si scoprono (stato.segreta.scelte).
static func scegli_segreto(stato: Dictionary, g: int, scelta) -> bool:
	var sg: Dictionary = stato.segreta
	sg.scelte[str(g)] = scelta
	sg.attesa.erase(g)
	if (sg.attesa as Array).is_empty():
		sg.scoperte = true
		return true
	return false

## Chiude la fase dopo averne usato le scelte.
static func chiudi_segreta(stato: Dictionary) -> void:
	stato.erase("segreta")

## Apre una finestra di risposta fuori turno (Nope, Mancato!): i giocatori in "chi" possono rispondere entro "secondi".
## Nel prototipo chi può rispondere vede i pulsanti nella barra (senza turni) e le AI rispondono con una regola fissa;
## senza tempo reale (simulazioni) rispondono uno alla volta. Le risposte le dà il gioco con mosse_finestra().
## primo = true: "per tutti nello stesso istante" (Uno!): vince chi risponde per primo; la risposta che il gioco applica
## chiude la finestra (chiudi_finestra) e le AI rispondono con un tempo di reazione a caso.
static func apri_finestra(stato: Dictionary, chi: Array, motivo := "", secondi := 6.0, primo := false) -> void:
	stato["finestra"] = {"chi": chi.duplicate(), "attesa": chi.duplicate(), "motivo": motivo, "secondi": secondi, "n": int(stato.get("finestre", 0)) + 1, "primo": primo}
	stato["finestre"] = int(stato.get("finestre", 0)) + 1

# ---------- richiesta 16: segni sui giocatori, giro che salta chi è uscito, distanze in cerchio, squadre ----------

## Un segno su g: "fuori" (fuori dal round), "eliminato" (fuori dalla partita), "protetto" (per un giro); "" lo toglie.
## Il tavolo li mostra sul giocatore (spento, ruolo scoperto, scudo accanto al nome).
static func segna(stato: Dictionary, g: int, segno: String) -> void:
	var s: Dictionary = stato.get("segni_giocatori", {})
	if segno == "":
		s.erase(str(g))
	else:
		s[str(g)] = segno
	stato["segni_giocatori"] = s

static func segno_di(stato: Dictionary, g: int) -> String:
	return str((stato.get("segni_giocatori", {}) as Dictionary).get(str(g), ""))

static func in_gioco(stato: Dictionary, g: int) -> bool:
	return not (segno_di(stato, g) in ["fuori", "eliminato"])

## Il prossimo giocatore in gioco nel verso del giro (1 o -1), saltando chi è fuori o eliminato; -1 se non c'è nessuno.
static func prossimo_in_gioco(stato: Dictionary, g: int, verso := 1) -> int:
	var n: int = (stato.get("giocatori", []) as Array).size()
	for k in range(1, n + 1):
		var h := posmod(g + k * verso, n)
		if in_gioco(stato, h):
			return h
	return -1

## La distanza in cerchio tra a e b contando solo chi è in gioco (Bang!): cambia quando qualcuno esce.
static func distanza_cerchio(stato: Dictionary, a: int, b: int) -> int:
	var vivi := range((stato.get("giocatori", []) as Array).size()).filter(func(h): return in_gioco(stato, h))
	var i := vivi.find(a)
	var j := vivi.find(b)
	if i < 0 or j < 0:
		return -1
	var d := absi(i - j)
	return mini(d, vivi.size() - d)

## Le squadre (Regicide, The Gang, Codenames): stato.squadre = [[0, 2], [1, 3]]; -1 se g non è in una squadra.
static func squadra_di(stato: Dictionary, g: int) -> int:
	var sq: Array = stato.get("squadre", [])
	for k in sq.size():
		if g in sq[k]:
			return k
	return -1

static func finestra_aperta(stato: Dictionary) -> bool:
	return stato.get("finestra") is Dictionary

## Le mosse di g durante la finestra: le sue risposte e "Lascia passare" (con "passa_finestra").
static func mosse_finestra(stato: Dictionary, g: int, risposte: Array) -> Array:
	if not finestra_aperta(stato) or not (g in stato.finestra.attesa):
		return []
	return risposte + [{"testo": "Lascia passare", "passa_finestra": true}]

## g lascia passare; restituisce true se la finestra si chiude perché nessuno risponde più.
static func passa_finestra(stato: Dictionary, g: int) -> bool:
	stato.finestra.attesa.erase(g)
	if (stato.finestra.attesa as Array).is_empty():
		stato.erase("finestra")
		return true
	return false

static func chiudi_finestra(stato: Dictionary) -> void:
	stato.erase("finestra")

## Dà un ruolo segreto a ogni giocatore (mescolati). stato.ruoli = [ruolo di 0, ruolo di 1, …].
static func assegna_ruoli(stato: Dictionary, ruoli: Array, rng: RandomNumberGenerator) -> void:
	var r := ruoli.duplicate()
	mescola(r, rng)
	stato["ruoli"] = r.slice(0, (stato.get("giocatori", []) as Array).size())

# ---------- M22: TAP e mana (Magic) ----------

## Tappa una carta in gioco (la gira di 90°): per pagare un costo o attivare un'abilità. false se era già tappata.
static func tappa(carta: Dictionary) -> bool:
	if bool(carta.get("tappata", false)):
		return false
	carta["tappata"] = true
	return true

static func tappata(carta: Dictionary) -> bool:
	return bool(carta.get("tappata", false))

## All'inizio del turno del proprietario le sue carte si stappano.
static func stappa_tutte(carte: Array) -> void:
	for c in carte:
		if c is Dictionary:
			c.erase("tappata")

## La riserva di mana di g: stato.mana[g] = {"R": 2, "G": 1}. Si riempie tappando terre o risorse.
static func aggiungi_mana(stato: Dictionary, g: int, colore: String, n := 1) -> void:
	if not stato.has("mana"):
		stato["mana"] = []
	while stato.mana.size() <= g:
		stato.mana.append({})
	stato.mana[g][colore] = int(stato.mana[g].get(colore, 0)) + n

static func riserva(stato: Dictionary, g: int) -> Dictionary:
	return stato.mana[g] if stato.get("mana") is Array and g < stato.mana.size() else {}

## Il costo si paga con la riserva? costo = {"R": 1, "*": 2}: "*" è mana di qualsiasi colore.
static func basta_mana(pool: Dictionary, costo: Dictionary) -> bool:
	var resto := 0
	for k in pool:
		var serve := int(costo.get(k, 0)) if k != "*" else 0
		if int(pool[k]) < serve:
			return false
		resto += int(pool[k]) - serve
	for k in costo:
		if k != "*" and not pool.has(k) and int(costo[k]) > 0:
			return false
	return resto >= int(costo.get("*", 0))

## Paga il costo dalla riserva di g (prima i colori, poi il generico dal colore più abbondante). false se non basta.
static func paga_mana(stato: Dictionary, g: int, costo: Dictionary) -> bool:
	var pool := riserva(stato, g)
	if not basta_mana(pool, costo):
		return false
	for k in costo:
		if k != "*":
			pool[k] = int(pool[k]) - int(costo[k])
	for i in int(costo.get("*", 0)):
		var piu := ""
		for k in pool:
			if int(pool[k]) > 0 and (piu == "" or int(pool[k]) > int(pool[piu])):
				piu = k
		pool[piu] = int(pool[piu]) - 1
	for k in pool.keys():
		if int(pool[k]) <= 0:
			pool.erase(k)
	return true

## La riserva si svuota a fine fase: il mana non speso si perde.
static func svuota_mana(stato: Dictionary, g: int) -> void:
	if stato.get("mana") is Array and g < stato.mana.size():
		stato.mana[g] = {}

## Un'abilità attivata si può usare? abilita = {"tap": true, "mana": {"R": 1}}: la carta non dev'essere tappata (se
## l'abilità chiede il tap) e la riserva deve bastare.
static func puo_attivare(carta: Dictionary, pool: Dictionary, abilita: Dictionary) -> bool:
	if bool(abilita.get("tap", false)) and tappata(carta):
		return false
	return basta_mana(pool, abilita.get("mana", {}))

## Paga il costo di un'abilità: tappa la carta se serve e toglie il mana.
static func paga_abilita(stato: Dictionary, g: int, carta: Dictionary, abilita: Dictionary) -> bool:
	if not puo_attivare(carta, riserva(stato, g), abilita):
		return false
	if bool(abilita.get("tap", false)):
		tappa(carta)
	return paga_mana(stato, g, abilita.get("mana", {}))

# ---------- M32: primo giocatore e ordine di turno ----------
# Nello stato: "iniziale" (chi ha cominciato la partita: pareggi, "tutti lo stesso numero di turni"), "primo_giocatore"
# (chi tiene il segnalino: il tavolo lo disegna accanto al suo pannello), "ordine" (chi gioca nel round, in fila) e
# "pos_ordine" (a che punto della fila siamo). "turno" resta chi muove ora.
# Modi dell'ordine per nuovo_round (dati come in regole.gd):
#   "orario"         fisso: dal primo giocatore in senso orario (il segnalino non si muove)
#   "passa_sinistra" il segnalino passa al giocatore a sinistra a ogni round
#   "tracciato"      dalla posizione su un tracciato: dati {"posizioni": [per giocatore], "verso": 1} (1: casella più bassa prima,
#                    come il gallo sul tracciato del risveglio di Viticulture; -1: più alta prima)
#   "punteggio"      chi è indietro parte prima: dati {"punti": [per giocatore]}
#   "passaggio"      nell'ordine in cui si è passato nel round prima: dati {"passati": [giocatori]}
#   "offerta"        chi offre di più parte prima (un'asta per l'ordine, M21): dati {"offerte": [per giocatore]}
# Con dati {"segnalino": false} cambia solo l'ordine del round, il segnalino resta dov'è (Viticulture: il tracciato decide
# l'ordine dell'anno, il segnalino passa a sinistra lo stesso). I pareggi si sciolgono con l'ordine di prima. L'AI ne tiene conto da sola: simula le regole che usano queste funzioni.

## All'inizio della partita: chi comincia (di solito 0 o a caso) prende il segnalino; l'ordine è il giro da lui.
static func inizia_ordine(stato: Dictionary, primo := 0) -> void:
	stato["iniziale"] = primo
	stato["primo_giocatore"] = primo
	stato["ordine"] = giro_da(stato, primo)
	stato["pos_ordine"] = 0
	stato["turno"] = primo

## Il giro in senso orario a partire da g: [g, g+1, …].
static func giro_da(stato: Dictionary, g: int) -> Array:
	var n: int = (stato.get("giocatori", []) as Array).size()
	return range(n).map(func(k): return (g + k) % n)

## Un round nuovo: calcola l'ordine con il modo, sposta il segnalino al primo della fila e dà il turno a lui. Torna l'ordine.
static func nuovo_round(stato: Dictionary, modo: String, dati := {}) -> Array:
	var prima: Array = stato.get("ordine", giro_da(stato, int(stato.get("primo_giocatore", 0))))
	var primo := int(stato.get("primo_giocatore", 0))
	var ordine: Array
	var per_valore := func(valori: Array, verso: int) -> Array:
		var o := prima.duplicate()
		o.sort_custom(func(x, y):
			var vx := float(valori[x]) * verso
			var vy := float(valori[y]) * verso
			return vx < vy if vx != vy else prima.find(x) < prima.find(y))
		return o
	match modo:
		"passa_sinistra":
			ordine = giro_da(stato, (primo + 1) % maxi(1, prima.size()))
		"tracciato":
			ordine = per_valore.call(dati.get("posizioni", []), int(dati.get("verso", 1)))
		"punteggio":
			ordine = per_valore.call(dati.get("punti", []), 1)
		"offerta":
			ordine = per_valore.call(dati.get("offerte", []), -1)
		"passaggio":
			var passati: Array = dati.get("passati", [])
			ordine = passati.duplicate() + prima.filter(func(g): return not g in passati)
		_:
			ordine = giro_da(stato, primo)
	stato["ordine"] = ordine
	stato["pos_ordine"] = 0
	stato["turno"] = int(ordine[0])
	if not bool(dati.get("segnalino", true)):
		return ordine
	stato["primo_giocatore"] = int(ordine[0])
	if int(ordine[0]) != primo and stato.has("giocatori"):
		if not stato.has("log"):
			stato["log"] = []
		stato.log.append("%s prende il segnalino del primo giocatore." % str(stato.giocatori[int(ordine[0])].nome))
	return ordine

## Il prossimo della fila del round: true se tocca a qualcuno (stato.turno aggiornato), false se il round è finito.
static func avanza_ordine(stato: Dictionary) -> bool:
	var ordine: Array = stato.get("ordine", [])
	var pos := int(stato.get("pos_ordine", 0)) + 1
	stato["pos_ordine"] = pos
	if pos >= ordine.size():
		return false
	stato["turno"] = int(ordine[pos])
	return true

## g è l'ultimo del giro di chi ha cominciato la partita? (fine "tutti hanno lo stesso numero di turni")
static func ultimo_del_giro(stato: Dictionary, g: int) -> bool:
	var giro := giro_da(stato, int(stato.get("iniziale", 0)))
	return not giro.is_empty() and int(giro[-1]) == g

func scrivi(stato: Dictionary, testo: String) -> void:
	if not stato.has("log"):
		stato["log"] = []
	stato.log.append(testo)

# ---------- M13: l'azione di una casella, scritta come dati ----------
# {"prendi": {"legna": 3}} · {"paga": {"oro": 1}} · {"punti": 2} · {"muovi": -3} · più chiavi insieme (paga e prendi = scambio)

## Ha abbastanza risorse per pagare il costo?
static func puo_pagare(risorse: Dictionary, costo) -> bool:
	if not costo is Dictionary:
		return true
	for k in costo:
		if int(risorse.get(k, 0)) < int(costo[k]):
			return false
	return true

## Applica l'azione alla plancia del giocatore (risorse, punti). Restituisce {testo, muovi}: "muovi" lo usa chi ha le
## pedine (percorso), che sposta una volta sola, senza catena.
static func applica_azione(pl: Dictionary, azione: Dictionary) -> Dictionary:
	if not pl.has("risorse"):
		pl["risorse"] = {}
	for k in azione.get("paga", {}):
		pl.risorse[k] = int(pl.risorse.get(k, 0)) - int(azione.paga[k])
	for k in azione.get("prendi", {}):
		pl.risorse[k] = int(pl.risorse.get(k, 0)) + int(azione.prendi[k])
	if azione.has("punti"):
		pl["punti"] = int(pl.get("punti", 0)) + int(azione.punti)
	return {"testo": azione_testo(azione), "muovi": int(azione.get("muovi", 0))}

## L'azione in parole: "paga 1 oro → prendi 3 legna, +2 punti".
static func azione_testo(azione) -> String:
	if not azione is Dictionary or azione.is_empty():
		return ""
	var lista := func(d: Dictionary) -> String:
		var p := []
		for k in d:
			p.append("%d %s" % [int(d[k]), k])
		return ", ".join(p)
	var parti := []
	if azione.get("paga") is Dictionary and not azione.paga.is_empty():
		parti.append("paga " + lista.call(azione.paga))
	if azione.get("prendi") is Dictionary and not azione.prendi.is_empty():
		parti.append("prendi " + lista.call(azione.prendi))
	var testo := " → ".join(parti)
	if azione.has("punti"):
		testo += (", " if testo != "" else "") + ("%+d punti" % int(azione.punti))
	if azione.has("muovi"):
		var m := int(azione.muovi)
		testo += (", " if testo != "" else "") + ("avanti di %d" % m if m >= 0 else "indietro di %d" % -m)
	if int(azione.get("fermo", 0)) > 0:   # solo nei percorsi (caselle.gd)
		testo += (", " if testo != "" else "") + ("salti un turno" if int(azione.fermo) == 1 else "salti %d turni" % int(azione.fermo))
	if azione.get("ancora", false):
		testo += (", " if testo != "" else "") + "ritiri il dado"
	return testo

## Dal testo all'azione: "prendi 3 legna", "paga 2 oro e prendi 1 pietra", "2 punti", "avanti di 3", "torna indietro di 2".
## Per il co-designer e per l'editor: quello che non capisce resta fuori (meglio un'azione vuota che una sbagliata).
static func azione_da_testo(t: String) -> Dictionary:
	var s := t.to_lower().replace(",", " e ").replace("→", " e ")
	var out := {}
	var re := RegEx.new()
	re.compile(r"(prendi|ricevi|guadagna|paga|spendi)\s+(\d+)\s+([a-zà-ù]+)")
	var verbo := ""
	for m in re.search_all(s):
		verbo = "paga" if m.get_string(1) in ["paga", "spendi"] else "prendi"
		if not out.has(verbo):
			out[verbo] = {}
		out[verbo][m.get_string(3)] = int(out[verbo].get(m.get_string(3), 0)) + int(m.get_string(2))
	# "paga 2 oro e 1 pietra": i numeri dopo il primo restano dello stesso verbo
	re.compile(r"(?:prendi|ricevi|guadagna|paga|spendi)\s+\d+\s+[a-zà-ù]+((?:\s+e\s+\d+\s+[a-zà-ù]+)+)")
	for m in re.search_all(s):
		var v := "paga" if m.get_string(0).begins_with("paga") or m.get_string(0).begins_with("spendi") else "prendi"
		var re2 := RegEx.new()
		re2.compile(r"(\d+)\s+([a-zà-ù]+)")
		for m2 in re2.search_all(m.get_string(1)):
			if m2.get_string(2) in ["punti", "punto"]:
				continue
			out[v][m2.get_string(2)] = int(out[v].get(m2.get_string(2), 0)) + int(m2.get_string(1))
	re.compile(r"([+-]?\d+)\s+punt[io]")
	var mp := re.search(s)
	if mp:
		out["punti"] = int(mp.get_string(1)) * (-1 if s.contains("perdi") else 1)
	re.compile(r"(avanti|avanza|indietro)\s+(?:di\s+)?(\d+)")
	var mm := re.search(s)
	if mm:
		out["muovi"] = int(mm.get_string(2)) * (-1 if mm.get_string(1) == "indietro" else 1)
	return out

## Le zone di un gioco fatto solo di caselle, quando aspetto.json non le ha: tabellone, plance, round.
static func zone_caselle(aspetto: Dictionary) -> Array:
	var ha_plancia := false
	for c in aspetto.get("caselle", []):
		if c is Dictionary and str(c.get("contenitore", "tabellone")) == "plancia":
			ha_plancia = true
	var percorso := str(aspetto.get("partita", {}).get("tipo", "lavoratori")) == "percorso"
	var zone := [
		{"id": "caselle", "tipo": "caselle", "dati": "caselle", "x": 0.36, "y": 0.38, "larghezza": 0.68, "altezza": 0.6},
		{"id": "plancia", "tipo": "plancia", "dati": "plance", "di": "io", "x": 0.36, "y": 0.87, "larghezza": 0.66, "altezza": 0.2},
		{"id": "altri", "tipo": "plancia", "dati": "plance", "di": "altri", "x": 0.84, "y": 0.3, "larghezza": 0.28, "altezza": 0.15},
	]
	if ha_plancia:
		zone.append({"id": "caselle_plancia", "tipo": "caselle", "contenitore": "plancia", "dati": "plance", "x": 0.84, "y": 0.7, "larghezza": 0.28, "altezza": 0.3, "etichetta": "La tua plancia"})
	if str(aspetto.get("partita", {}).get("tipo", "")) == "territori":   # la mappa prende quasi tutta l'altezza
		zone[0] = {"id": "caselle", "tipo": "caselle", "dati": "caselle", "x": 0.38, "y": 0.39, "larghezza": 0.74, "altezza": 0.74}
		zone[1]["y"] = 0.88
		zone[1]["altezza"] = 0.17
	if percorso:   # il round lo dice già la barra in alto; nel percorso serve il dado
		zone.append({"id": "dadi", "tipo": "dadi", "dati": "dadi", "x": 0.84, "y": 0.08, "etichetta": "Dado"})
	return zone
