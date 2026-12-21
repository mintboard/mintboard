extends RefCounted
## M57.8c: plance, tappetino e segnapunti sul tavolo della Digital (contratto in contesto/digital.md, «Collezioni e
## componenti»; aspetto in contesto/richieste-design.md, richiesta 35 §6). Sono righe di carte.json con "componente",
## "misure" in mm, "immagine" (il fronte esportato dall'editor) e "aree". Il tavolo (tavolo.gd) chiede qui:
##   layout(): dove stanno, a ogni disegno; pos_zona(): il centro di una zona del gioco spostata sul tappetino;
##   disegna_sotto(): tappetino e plance, sotto le zone; disegna_segnapunti(): il tracciato e un segnalino per giocatore.
## Un progetto senza queste righe non cambia niente (vuoto() = true).

const Stile = preload("res://interfaccia/stile.gd")

var tappetino := {}       # la riga del tappetino (la prima)
var plance: Array = []    # le righe delle plance, ripetute secondo le copie
var segnapunti := {}      # la riga del segnapunti (la prima)

# il layout dell'ultimo disegno (coordinate del tavolo)
var r_tappetino := Rect2()
var r_plance := {}        # giocatore → Rect2
var r_segnapunti := Rect2()
var ruotato := false      # la striscia del segnapunti sta in verticale: il disegno è girato di 90° in senso orario
var telefono := false     # sotto 600 px: foglio della plancia, avatar degli avversari, riga dei punteggi
var foglio_aperto := false
var cassetto := false     # desktop: la tua plancia larga 420 px non sta in basso, va in un cassetto come al telefono
var traccia_aperta := false
var _r_maniglia := Rect2()   # schermo
var _r_pillola := Rect2()
var _r_aperto := Rect2()     # il foglio o il tracciato aperto: un clic fuori lo chiude
var fazioni: Array = []   # la fazione di ogni giocatore (vista › giocatori), per dargli la sua plancia
var _zone := {}           # id della zona del gioco → centro sul tappetino
var _aree := {}           # id della zona del gioco → il rettangolo della sua area sul tappetino
var h_carta := 0.0        # desktop: l'altezza massima delle carte, per entrare nelle zone del tappetino (0 = quella di sempre)
var _segnalini := {}      # giocatore → {"da": Vector2, "a": Vector2, "t0": secondi}

func _init(cj: Dictionary = {}) -> void:
	var righe = null
	for k in cj:
		if k != "opzioni" and cj[k] is Array:
			righe = cj[k]
			break
	for r in (righe if righe is Array else []):
		if not r is Dictionary or not r.get("misure") is Dictionary:
			continue
		match str(r.get("componente", "")):
			"tappetino":
				if tappetino.is_empty():
					tappetino = r
			"segnapunti":
				if segnapunti.is_empty():
					segnapunti = r
			"plancia":
				for i in clampi(int(r.get("copie", 1)), 1, 99):
					plance.append(r)

func vuoto() -> bool:
	return tappetino.is_empty() and plance.is_empty() and segnapunti.is_empty()

static func _mm(r: Dictionary) -> Vector2:
	var m: Dictionary = r.get("misure", {})
	return Vector2(maxf(1.0, float(m.get("w", 1))), maxf(1.0, float(m.get("h", 1))))

## Il rettangolo più grande con le proporzioni di dim dentro dentro, centrato (niente tagli).
static func _adatta(dim: Vector2, dentro: Rect2) -> Rect2:
	var k := minf(dentro.size.x / dim.x, dentro.size.y / dim.y)
	return Rect2(dentro.get_center() - dim * k / 2, dim * k)

## La plancia del giocatore g: quella della sua fazione se c'è, se no le righe in ordine, ripetute se sono poche.
func plancia_di(g: int) -> Dictionary:
	if plance.is_empty():
		return {}
	var fazione: String = fazioni[g] if g < fazioni.size() else ""
	if fazione != "":
		for p in plance:
			if str(p.get("fazione", "")) == fazione:
				return p
	return plance[g % plance.size()]

## Dove stanno le cose, a ogni disegno: in alto le plance degli avversari al 50%, in basso la tua intera, a destra il
## segnapunti, il tappetino nel resto. zone: le zone del gioco (aspetto.json), per mettere mazzo e scarti sul tappetino.
func layout(dim: Vector2, io: int, altri: Array, zone: Array) -> void:
	var resto := Rect2(Vector2.ZERO, dim).grow(-18)
	r_plance.clear()
	telefono = dim.x < 600.0 or dim.y > dim.x * 1.3   # sul web al telefono la larghezza logica supera 600: conta che sia in verticale
	if telefono:   # le plance e il segnapunti vanno nei comandi del telefono (disegna_telefono): il tappetino prende tutto
		var u := scala_telefono(dim)
		resto = Rect2(Vector2.ZERO, dim).grow(-8 * u)
		resto.position.y += (48 + SOTTO_TARGA) * u
		resto.size.y -= (48 + SOTTO_TARGA + (40 if not plance.is_empty() else 0)) * u
	r_segnapunti = Rect2()
	ruotato = false
	if not segnapunti.is_empty() and not telefono:
		var m := _mm(segnapunti)
		ruotato = m.x > m.y * 2.0   # una striscia orizzontale: in verticale sul lato destro
		var visto := Vector2(m.y, m.x) if ruotato else m
		# shortcut: anche il segnapunti «bordo» sta in una colonna a destra, non intorno al tavolo; da rifare se la Design lo chiede
		var larg_col := clampf(resto.size.y * visto.x / visto.y, 40.0, resto.size.x * (0.12 if ruotato else 0.3))
		r_segnapunti = _adatta(visto, Rect2(resto.end.x - larg_col, resto.position.y, larg_col, resto.size.y))
		if ruotato:   # la striscia si disegna semplice (numeri ogni 5 e tacche): basta una colonna stretta, alta quanto il tavolo
			r_segnapunti = Rect2(resto.end.x - 40, resto.position.y, 40, resto.size.y)
		resto.size.x -= r_segnapunti.size.x + 14
	var mano_tua = null       # desktop: la tua mano sta in una fascia sopra la tua plancia
	var mano_altri = null     # e quella degli avversari accanto alle loro plance, in alto
	h_carta = 0.0
	cassetto = false
	if not telefono and not (tappetino.is_empty() and plance.is_empty()):
		if not plance.is_empty():   # la tua plancia in basso al centro, intera e larga almeno 420 px (se no le caselle non si leggono)
			var mp := _mm(plancia_di(io))
			var rt := Rect2(Vector2.ZERO, Vector2(PLANCIA_MIN, PLANCIA_MIN * mp.y / mp.x))
			cassetto = rt.size.y > resto.size.y * 0.3
			if cassetto:   # non c'è posto in altezza: resta fuori, sotto, un cassetto di 96 px che si apre col clic
				resto.size.y -= CASSETTO + 8
			else:
				rt.position = Vector2(resto.get_center().x - rt.size.x / 2, resto.end.y - rt.size.y)
				r_plance[io] = rt
				resto.size.y -= rt.size.y + 8
			if not altri.is_empty():   # gli avversari in alto al centro, al 50% della tua
				resto.position.y += 44   # sotto la targhetta del turno, che sta in alto al centro
				resto.size.y -= 44
				var d: Vector2 = rt.size * 0.5
				var x0 := resto.get_center().x - (d.x * altri.size() + 12 * (altri.size() - 1)) / 2
				for k in altri.size():
					r_plance[altri[k]] = _adatta(_mm(plancia_di(altri[k])), Rect2(x0 + k * (d.x + 12), resto.position.y, d.x, d.y))
				mano_altri = Vector2((resto.position.x + x0) / 2, resto.position.y + d.y / 2)
				resto.position.y += d.y + 8
				resto.size.y -= d.y + 8
		var h_mano := resto.size.y * 0.26
		mano_tua = Vector2(resto.get_center().x, resto.end.y - h_mano / 2)
		resto.size.y -= h_mano
		h_carta = h_mano * 0.9
	r_tappetino = _adatta(_mm(tappetino), resto) if not tappetino.is_empty() else Rect2()
	_zone.clear()
	_aree.clear()
	if not tappetino.is_empty():
		var s := r_tappetino.size.x / _mm(tappetino).x
		for a in tappetino.get("aree", []):
			if not a is Dictionary or str(a.get("tipo", "")) != "zona":
				continue
			var z := _zona_per(a, zone, _zone)
			if z != "":
				_aree[z] = Rect2(r_tappetino.position + Vector2(float(a.get("x", 0)), float(a.get("y", 0))) * s, Vector2(float(a.get("w", 0)), float(a.get("h", 0))) * s)
				_zone[z] = (_aree[z] as Rect2).get_center()
				var h_area := float(a.get("h", 0)) * s * 0.92   # le carte entrano nelle zone del tappetino
				if telefono:   # al telefono non sotto il 10% dell'altezza, se no la mano non si legge
					h_carta = maxf(h_area, dim.y * 0.1) if h_carta == 0.0 else minf(h_carta, maxf(h_area, dim.y * 0.1))
				else:
					h_carta = minf(h_carta, h_area)
	if mano_tua == null:
		return
	var campo := r_tappetino if not tappetino.is_empty() else resto
	if mano_altri != null and campo.position.x - resto.position.x > h_carta * 1.6:   # c'è posto a sinistra del tappetino: lì non copre niente
		mano_altri = Vector2((resto.position.x + campo.position.x) / 2, campo.position.y + h_carta * 0.7)
	for z in zone:   # il resto delle zone: le mani nelle loro fasce, le altre al loro posto ma dentro il tappetino
		if not z is Dictionary or _zone.has(str(z.get("id", ""))):
			continue
		var id := str(z.get("id", ""))
		if str(z.get("tipo", "")) == "mano" and (mano_altri != null or not "altri" in id):
			_zone[id] = mano_altri if "altri" in id else mano_tua
		else:
			_zone[id] = campo.position + Vector2(float(z.get("x", 0.5)), float(z.get("y", 0.5))) * campo.size

## La zona del gioco che un'area del tappetino accoglie: per nome (id o etichetta), se no per ruolo: mazzo → la zona
## mazzo, scarti → quella che si chiama scarti, comune → la prima fila (o carta) al centro, giocatore → «davanti».
## prese: le zone già messe su un'altra area.
static func _zona_per(a: Dictionary, zone: Array, prese: Dictionary) -> String:
	zone = zone.filter(func(z): return z is Dictionary and not prese.has(str(z.get("id", ""))))
	var nome := str(a.get("nome", "")).to_lower()
	for z in zone:
		if z is Dictionary and nome != "" and (str(z.get("id", "")).to_lower() == nome or str(z.get("etichetta", "")).to_lower() == nome):
			return str(z.id)
	var ruolo := str(a.get("ruolo", ""))
	for z in zone:
		if not z is Dictionary:
			continue
		var testo := ("%s %s %s" % [z.get("id", ""), z.get("dati", ""), z.get("etichetta", "")]).to_lower()
		if ruolo == "mazzo" and str(z.get("tipo", "")) == "mazzo":
			return str(z.get("id", ""))
		if ruolo == "scarti" and "scart" in testo:
			return str(z.get("id", ""))
		if ruolo == "giocatore" and str(z.get("tipo", "")) == "davanti":
			return str(z.get("id", ""))
	if ruolo == "comune":
		for tipo in ["fila", "carta"]:
			for z in zone:
				if str(z.get("tipo", "")) == tipo and not "prese" in str(z.get("id", "")):
					return str(z.get("id", ""))
	return ""

## Il centro della zona del gioco sul tappetino, o null se resta dov'è.
func pos_zona(id: String):
	return _zone.get(id)

## Il rettangolo dell'area del tappetino che accoglie la zona del gioco, o null.
func rect_zona(id: String):
	return _aree.get(id)

## Tappetino e plance, sotto le zone del gioco. viste: l'array del tavolo per aprire una plancia in grande con un clic.
func disegna_sotto(c: CanvasItem, io: int, viste: Array) -> void:
	if not tappetino.is_empty():
		var tex := Stile.texture(str(tappetino.get("immagine", "")))
		_ombra(c, r_tappetino)
		if tex:
			c.draw_texture_rect(tex, r_tappetino, false)
		else:
			Stile._rett(c, r_tappetino, Color("#2A3A30"), 10)
		# il nome di ogni zona in un'etichetta da 12 px sopra quello stampato (minuscolo a questa scala); se non ci sta, niente
		var s := r_tappetino.size.x / _mm(tappetino).x
		var f: Font = c.get_theme_default_font() if c is Control else ThemeDB.fallback_font
		for a in tappetino.get("aree", []):
			if not a is Dictionary or str(a.get("tipo", "")) != "zona" or str(a.get("nome", "")) == "":
				continue
			var ra := Rect2(r_tappetino.position + Vector2(float(a.get("x", 0)), float(a.get("y", 0))) * s, Vector2(float(a.get("w", 0)), float(a.get("h", 0))) * s)
			var w: float = f.get_string_size(str(a.nome), HORIZONTAL_ALIGNMENT_LEFT, -1, 12).x + 14
			if w > ra.size.x - 4 or ra.size.y < 30:
				continue
			var rc := Rect2(ra.position + Vector2(2, 2), Vector2(w, 20))
			Stile._rett(c, rc, Color(0.07, 0.07, 0.08, 0.85), 10)
			c.draw_string(f, rc.position + Vector2(7, 14.5), str(a.nome), HORIZONTAL_ALIGNMENT_LEFT, -1, 12, TESTO)
	for g in r_plance:
		var r: Rect2 = r_plance[g]
		var tex := Stile.texture(str(plancia_di(g).get("immagine", "")))
		_ombra(c, r)
		if tex:
			c.draw_texture_rect(tex, r, false, Color(1, 1, 1, 1.0 if g == io else 0.92))
			viste.append([Stile.trasf * r, tex])
		else:
			Stile._rett(c, r, Color("#3A3026"), 8)

static func _ombra(c: CanvasItem, r: Rect2) -> void:
	c.draw_rect(Rect2(r.position + Vector2(0, 4), r.size), Color(0, 0, 0, 0.25))

## Il punto del segnapunti (in mm del suo disegno) sul tavolo, girato se la striscia sta in verticale.
func _su_segnapunti(p: Vector2) -> Vector2:
	var m := _mm(segnapunti)
	var s := r_segnapunti.size.y / m.x if ruotato else r_segnapunti.size.x / m.x
	return Vector2(r_segnapunti.end.x - p.y * s, r_segnapunti.position.y + p.x * s) if ruotato else r_segnapunti.position + p * s

## Il tracciato che segue i punti: quello con "punteggio", se no il primo.
func tracciato() -> Dictionary:
	var primo := {}
	for a in segnapunti.get("aree", []):
		if a is Dictionary and str(a.get("tipo", "")) == "tracciato" and a.get("caselle") is Array and not (a.caselle as Array).is_empty():
			if bool(a.get("punteggio", false)):
				return a
			if primo.is_empty():
				primo = a
	return primo

## La casella dei punti pt: quella con n uguale, se no l'ultima con n più piccolo (la prima se pt è sotto tutte).
static func casella_per(caselle: Array, pt: int) -> int:
	var k := 0
	for i in caselle.size():
		if caselle[i] is Dictionary and int(caselle[i].get("n", i)) <= pt:
			k = i
	return k

## Il segnapunti e un segnalino per giocatore (cerchio pieno del suo colore, bordo bianco 2 px), sfalsati di 4 px sulla
## stessa casella; seguono i punti con un'animazione di 250 ms (subito con il movimento ridotto).
## shortcut: senza punteggio nelle regole i segnalini restano sulla prima casella e non si trascinano; da fare se un gioco lo chiede.
func disegna_segnapunti(c: CanvasItem, punteggi: Array, colori: Array, ridotto: bool) -> bool:
	if segnapunti.is_empty():
		return false
	var caselle: Array = tracciato().get("caselle", [])
	_ombra(c, r_segnapunti)
	var verticale := r_segnapunti.size.y > r_segnapunti.size.x
	var lungo := maxf(r_segnapunti.size.x, r_segnapunti.size.y)
	if not caselle.is_empty() and (ruotato or lungo / caselle.size() < 18.0):   # striscia o caselle piccole: numeri ogni 5 e tacche
		var passo := lungo / caselle.size()
		_traccia_semplice(c, r_segnapunti, verticale, caselle, passo, 0.0, 11)
		return _segnalini_su(c, caselle, punteggi, colori, ridotto, func(i): return _centro_semplice(r_segnapunti, verticale, passo, 0.0, i), minf(passo, minf(r_segnapunti.size.x, r_segnapunti.size.y)), 1.0)
	var tex := Stile.texture(str(segnapunti.get("immagine", "")))
	if tex:
		var m := _mm(segnapunti)
		if ruotato:
			var s := r_segnapunti.size.y / m.x
			c.draw_set_transform_matrix(Stile.trasf * Transform2D(PI / 2, Vector2(r_segnapunti.end.x, r_segnapunti.position.y)))
			c.draw_texture_rect(tex, Rect2(Vector2.ZERO, m * s), false)
			c.draw_set_transform_matrix(Stile.trasf)
		else:
			c.draw_texture_rect(tex, r_segnapunti, false)
	else:
		Stile._rett(c, r_segnapunti, Color("#F2EAD8"), 6)
	if caselle.is_empty():
		return false
	var q0: Dictionary = caselle[0]
	var lato0 := _su_segnapunti(Vector2(float(q0.get("w", 8)), 0)).distance_to(_su_segnapunti(Vector2.ZERO))
	return _segnalini_su(c, caselle, punteggi, colori, ridotto, func(i):
		var q: Dictionary = caselle[i]
		return _su_segnapunti(Vector2(float(q.get("x", 0)) + float(q.get("w", 0)) / 2, float(q.get("y", 0)) + float(q.get("h", 0)) / 2)), lato0, 1.0)

## Il tracciato senza l'immagine: una striscia con le caselle in fila (dal basso in verticale), il numero ogni 5 in
## mono e una tacca per le altre. spost: quanto è scorsa (per centrare il segnalino in testa al telefono).
func _traccia_semplice(c: CanvasItem, r: Rect2, verticale: bool, caselle: Array, passo: float, spost: float, fs: int) -> void:
	Stile._rett(c, r, Color("#F2EAD8"), 6)
	var fm := Stile.font_mono(500)
	var inchiostro := Color("#0B0B0C")
	var largo := minf(r.size.x, r.size.y)
	for i in caselle.size():
		var p := _centro_semplice(r, verticale, passo, spost, i)
		if not r.grow(0.5).has_point(p):
			continue
		var n := int(caselle[i].get("n", i)) if caselle[i] is Dictionary else i
		if n % 5 == 0:
			var t := str(n)
			var w := fm.get_string_size(t, HORIZONTAL_ALIGNMENT_LEFT, -1, fs).x
			c.draw_string(fm, p + Vector2(-w / 2, fs * 0.35), t, HORIZONTAL_ALIGNMENT_LEFT, -1, fs, inchiostro)
		else:
			var d := Vector2(largo * 0.14, 0) if verticale else Vector2(0, largo * 0.14)
			c.draw_line(p - d, p + d, Color(inchiostro, 0.45), maxf(1.0, fs / 11.0))

static func _centro_semplice(r: Rect2, verticale: bool, passo: float, spost: float, i: int) -> Vector2:
	var lungo := (i + 0.5) * passo - spost
	return Vector2(r.get_center().x, r.end.y - lungo) if verticale else Vector2(r.position.x + lungo, r.get_center().y)

## Un segnalino per giocatore sulla casella dei suoi punti: centro(i) dà il centro della casella i, lato la sua misura.
func _segnalini_su(c: CanvasItem, caselle: Array, punteggi: Array, colori: Array, ridotto: bool, centro: Callable, lato: float, scala: float) -> bool:
	var ora := Time.get_ticks_msec() / 1000.0
	var su := {}
	var in_moto := false
	for g in colori.size():
		var i := casella_per(caselle, int(punteggi[g]) if g < punteggi.size() else int(caselle[0].get("n", 0)))
		var quanti := int(su.get(i, 0))
		su[i] = quanti + 1
		var a: Vector2 = centro.call(i) + Vector2(quanti * 4, -quanti * 4) * scala
		var st: Dictionary = _segnalini.get(g, {})
		if st.is_empty() or ridotto:
			st = {"da": a, "a": a, "t0": -10.0}
		elif st.a != a:
			st = {"da": _pos_segnalino(st, ora), "a": a, "t0": ora}
		_segnalini[g] = st
		var p := _pos_segnalino(st, ora)
		in_moto = in_moto or ora - float(st.t0) < 0.25
		var raggio := clampf(lato * 0.36, 5.0 * scala, 14.0 * scala)
		c.draw_circle(p, raggio + 2.0 * scala, Color.WHITE, true, -1.0, true)
		c.draw_circle(p, raggio, colori[g], true, -1.0, true)
	return in_moto

## Il telefono (richiesta 35 §6), in coordinate dello schermo sopra il tavolo: gli avversari sono avatar in alto (un
## tocco apre la loro plancia in grande, viste), i punteggi una pillola «Tu 12 · AI 9» che apre il tracciato intero, la
## tua plancia un foglio in basso con la maniglia. Torna true se un segnalino si sta muovendo.
const FOGLIO := Color("#1C1C1F")
const SOTTO_TARGA := 48.0   # al telefono i comandi stanno sotto la targhetta del turno, in alto al centro
const MANIGLIA := Color("#3A3A40")
const TESTO := Color("#EDEDEF")
func disegna_telefono(c: CanvasItem, dim: Vector2, sopra: float, io: int, altri: Array, nomi: Array, punteggi: Array, colori: Array, viste: Array, ridotto: bool) -> bool:
	if not telefono:
		return false
	var u := scala_telefono(dim)   # sul web la vista logica è più larga dei px CSS: i comandi crescono con lei
	var f: Font = c.get_theme_default_font() if c is Control else ThemeDB.fallback_font
	var x := 12.0 * u
	var riga := maxf(SOTTO_TARGA * u, sopra + 4 * u)   # la fila di avatar e punteggi scende sotto la targhetta del turno, anche su due righe
	for g in altri:   # gli avatar degli avversari, col colore e l'iniziale
		var tex := Stile.texture(str(plancia_di(g).get("immagine", "")))
		if plance.is_empty():
			break
		var centro := Vector2(x + 18 * u, riga + 26 * u)
		c.draw_circle(centro, 18 * u, Color.WHITE, true, -1.0, true)
		c.draw_circle(centro, 16 * u, colori[g] if g < colori.size() else Color.GRAY, true, -1.0, true)
		var ini := str(nomi[g] if g < nomi.size() else "?").substr(0, 1).to_upper()
		var fi := int(15 * u)
		c.draw_string(f, centro + Vector2(-f.get_string_size(ini, HORIZONTAL_ALIGNMENT_LEFT, -1, fi).x / 2, fi * 0.35), ini, HORIZONTAL_ALIGNMENT_LEFT, -1, fi, Color.WHITE)
		if tex:
			viste.append([Rect2(centro - Vector2(22, 22) * u, Vector2(44, 44) * u), tex])
		x += 44 * u
	_r_pillola = Rect2()
	if not segnapunti.is_empty():   # la riga dei punteggi
		var pezzi := []   # «● 12 · ● 9»: il pallino col colore del giocatore (al posto del nome) e i punti in mono
		var fm := Stile.font_mono(500)
		var fp := int(14 * u)
		for g in [io] + altri:
			if g != io:
				pezzi.append([" · ", f])
			pezzi.append([colori[g] if g < colori.size() else Color.GRAY, null])
			pezzi.append([str(int(punteggi[g]) if g < punteggi.size() else 0), fm])
		var w := 28 * u
		for p in pezzi:
			w += 16 * u if p[1] == null else (p[1] as Font).get_string_size(p[0], HORIZONTAL_ALIGNMENT_LEFT, -1, fp).x
		_r_pillola = Rect2(dim.x - w - 12 * u, riga + 8 * u, w, 36 * u)
		Stile._rett(c, _r_pillola, FOGLIO, 18 * u)
		var px := _r_pillola.position + Vector2(14 * u, 18 * u + fp * 0.35)
		for p in pezzi:
			if p[1] == null:
				c.draw_circle(Vector2(px.x + 5 * u, _r_pillola.get_center().y), 5 * u, p[0], true, -1.0, true)
				px.x += 16 * u
				continue
			c.draw_string(p[1], px, p[0], HORIZONTAL_ALIGNMENT_LEFT, -1, fp, TESTO)
			px.x += (p[1] as Font).get_string_size(p[0], HORIZONTAL_ALIGNMENT_LEFT, -1, fp).x
	_r_maniglia = Rect2()
	_r_aperto = Rect2()
	var in_moto := false
	if not plance.is_empty():   # il foglio della tua plancia
		_foglio(c, f, dim, io, u, Rect2(0, 0, dim.x, 40 * u), dim.y * 0.55)
	var caselle: Array = tracciato().get("caselle", [])
	if traccia_aperta and not caselle.is_empty():   # il tracciato in una riga: caselle da 28 px, centrato sul segnalino in testa
		var pannello := Rect2(8 * u, riga + 52 * u, dim.x - 16 * u, 76 * u)
		Stile._rett(c, pannello, FOGLIO, 16 * u)
		_r_aperto = pannello
		var r := pannello.grow(-12 * u)
		var passo := maxf(28 * u, r.size.x / caselle.size())
		var testa := 0
		for g in colori.size():
			testa = maxi(testa, casella_per(caselle, int(punteggi[g]) if g < punteggi.size() else 0))
		# shortcut: scorre da solo verso il segnalino in testa, non col dito; da fare se un tracciato lungo lo chiede
		var spost := clampf((testa + 0.5) * passo - r.size.x / 2, 0.0, maxf(0.0, caselle.size() * passo - r.size.x))
		_traccia_semplice(c, r, false, caselle, passo, spost, int(12 * u))
		var anim := _segnalini   # segnalini fermi qui: due mete per frame riavvierebbero l'animazione all'infinito
		_segnalini = {}
		_segnalini_su(c, caselle, punteggi, colori, true, func(i): return _centro_semplice(r, false, passo, spost, i).clamp(r.position, r.end), minf(passo, r.size.y), u)
		_segnalini = anim
	return in_moto

## Il foglio della tua plancia, in basso: chiuso mostra la maniglia e «La tua plancia» (riga: x, larghezza e altezza da
## chiuso), aperto la plancia intera, alto al massimo h_max.
func _foglio(c: CanvasItem, f: Font, dim: Vector2, io: int, u: float, riga: Rect2, h_max: float) -> void:
	var mp := _mm(plancia_di(io))
	var h := minf(h_max, (riga.size.x - 32 * u) * mp.y / maxf(mp.x, 1.0) + 64 * u) if foglio_aperto else riga.size.y
	var r := Rect2(riga.position.x, dim.y - h, riga.size.x, h + 20 * u)
	Stile._rett(c, r, FOGLIO, 16 * u)
	_r_maniglia = Rect2(r.position.x, r.position.y, r.size.x, minf(riga.size.y, 48 * u))
	var cx := r.get_center().x
	Stile._rett(c, Rect2(cx - 18 * u, r.position.y + 8 * u, 36 * u, 4 * u), MANIGLIA, 2 * u)
	var et := "La tua plancia"
	var fe := int(13 * u)
	c.draw_string(f, Vector2(cx - f.get_string_size(et, HORIZONTAL_ALIGNMENT_LEFT, -1, fe).x / 2, r.position.y + 30 * u), et, HORIZONTAL_ALIGNMENT_LEFT, -1, fe, TESTO)
	if foglio_aperto:
		_r_aperto = r
		var tex := Stile.texture(str(plancia_di(io).get("immagine", "")))
		if tex:
			var rp := _adatta(mp, Rect2(r.position.x + 16 * u, r.position.y + 44 * u, r.size.x - 32 * u, h - 60 * u))
			rp.position.y = r.position.y + 48 * u   # sotto il titolo, non a metà del foglio
			c.draw_texture_rect(tex, rp, false)
	elif riga.size.y >= 80 * u:   # il cassetto chiuso: in fondo spunta la parte alta della plancia
		var tex := Stile.texture(str(plancia_di(io).get("immagine", "")))
		if tex:
			var w := minf(r.size.x - 32 * u, PLANCIA_MIN)
			var vis := riga.size.y - 44 * u   # quanto se ne vede, in px
			var k := tex.get_size().x / w
			c.draw_texture_rect_region(tex, Rect2(cx - w / 2, r.position.y + 44 * u, w, vis), Rect2(0, 0, tex.get_size().x, minf(vis * k, tex.get_size().y)))

const PLANCIA_MIN := 420.0   # richiesta 35: sotto questa larghezza le caselle della plancia non si leggono
const CASSETTO := 96.0
## Desktop, quando la tua plancia non sta in basso: il cassetto centrato sotto il tavolo (coordinate dello schermo).
func disegna_cassetto(c: CanvasItem, dim: Vector2, io: int) -> void:
	if telefono or not cassetto:
		return
	_r_aperto = Rect2()
	var larg := minf(dim.x - 36, PLANCIA_MIN * 1.5)
	var f: Font = c.get_theme_default_font() if c is Control else ThemeDB.fallback_font
	_foglio(c, f, dim, io, 1.0, Rect2((dim.x - larg) / 2, 0, larg, CASSETTO), dim.y * 0.8)

## Un tocco sui comandi del telefono o sul cassetto: true se l'ha preso (apre o chiude il foglio o il tracciato).
func clic(pt: Vector2) -> bool:
	if not telefono and not cassetto:
		return false
	if _r_maniglia.has_point(pt):
		foglio_aperto = not foglio_aperto
		traccia_aperta = false
		return true
	if _r_pillola.has_point(pt):
		traccia_aperta = not traccia_aperta
		foglio_aperto = false
		return true
	if (foglio_aperto or traccia_aperta) and not _r_aperto.has_point(pt):
		foglio_aperto = false
		traccia_aperta = false
		return true
	return _r_aperto.has_point(pt)   # dentro il foglio aperto il tavolo sotto non risponde

static func scala_telefono(dim: Vector2) -> float:
	return maxf(1.0, dim.x / 400.0)

static func _pos_segnalino(st: Dictionary, ora: float) -> Vector2:
	var k := clampf((ora - float(st.t0)) / 0.25, 0.0, 1.0)
	return (st.da as Vector2).lerp(st.a, 1.0 - pow(1.0 - k, 3.0))
