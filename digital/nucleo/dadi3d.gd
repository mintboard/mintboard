extends RefCounted
## Solidi dei dadi (d4, d6, d8, d10, d12, d20, d30): vertici, facce trovate per inviluppo convesso, valori sulle facce
## (facce opposte sommano n+1, come nei dadi veri), lettura della faccia in alto dopo un lancio fisico.

const PHI := 1.6180339887
static var _cache := {}

static func vertici(n: int) -> PackedVector3Array:
	var v := PackedVector3Array()
	match n:
		4:
			v = PackedVector3Array([Vector3(1, 1, 1), Vector3(1, -1, -1), Vector3(-1, 1, -1), Vector3(-1, -1, 1)])
		8:
			v = PackedVector3Array([Vector3(1, 0, 0), Vector3(-1, 0, 0), Vector3(0, 1, 0), Vector3(0, -1, 0), Vector3(0, 0, 1), Vector3(0, 0, -1)])
		10:
			var h := (1.0 - cos(PI / 5)) / (1.0 + cos(PI / 5))
			v.append(Vector3(0, 1, 0))
			v.append(Vector3(0, -1, 0))
			for k in 10:
				var a := TAU * k / 10.0
				v.append(Vector3(cos(a), h if k % 2 == 0 else -h, sin(a)))
		12:
			for x in [-1, 1]:
				for y in [-1, 1]:
					for z in [-1, 1]:
						v.append(Vector3(x, y, z))
			for a in [-1, 1]:
				for b in [-1, 1]:
					v.append(Vector3(0, a / PHI, b * PHI))
					v.append(Vector3(a / PHI, b * PHI, 0))
					v.append(Vector3(a * PHI, 0, b / PHI))
		20:
			for a in [-1, 1]:
				for b in [-1, 1]:
					v.append(Vector3(0, a, b * PHI))
					v.append(Vector3(a, b * PHI, 0))
					v.append(Vector3(a * PHI, 0, b))
		30:   # triacontaedro rombico: vertici dell'icosaedro + quelli del dodecaedro duale
			for x in [-1, 1]:
				for y in [-1, 1]:
					for z in [-1, 1]:
						v.append(Vector3(x, y, z))
			for a in [-1, 1]:
				for b in [-1, 1]:
					v.append(Vector3(0, a * PHI, b / PHI))
					v.append(Vector3(a / PHI, 0, b * PHI))
					v.append(Vector3(a * PHI, b / PHI, 0))
					v.append(Vector3(0, a, b * PHI))
					v.append(Vector3(a, b * PHI, 0))
					v.append(Vector3(a * PHI, 0, b))
		_:
			for x in [-1, 1]:
				for y in [-1, 1]:
					for z in [-1, 1]:
						v.append(Vector3(x, y, z))
	var r := 0.0
	for p in v:
		r = maxf(r, p.length())
	for i in v.size():
		v[i] = v[i] / r
	return v

## Il solido per un valore di "facce" (d2 e d3: cubi con i numeri ripetuti; d100: il solido del d10; personalizzato: cubo).
static func n_di(facce: String) -> int:
	var f := int(facce) if facce.is_valid_int() else 6
	return {2: 6, 3: 6, 100: 10}.get(f, f if f in [4, 6, 8, 10, 12, 20, 30] else 6)

## {"punti", "facce": [{"c": centro, "n": normale, "poli": vertici ordinati, "valore": int}]}
static func solido(n: int) -> Dictionary:
	if _cache.has(n):
		return _cache[n]
	var pts := vertici(n)
	var facce := []
	var viste := {}
	for i in pts.size():
		for j in range(i + 1, pts.size()):
			for k in range(j + 1, pts.size()):
				var nrm := (pts[j] - pts[i]).cross(pts[k] - pts[i])
				if nrm.length() < 1e-6:
					continue
				nrm = nrm.normalized()
				var d := nrm.dot(pts[i])
				if d < 0:
					nrm = -nrm
					d = -d
				var ok := true
				var sul_piano := []
				for p in pts:
					var s := nrm.dot(p) - d
					if s > 1e-3:
						ok = false
						break
					if absf(s) <= 1e-3:
						sul_piano.append(p)
				if not ok:
					continue
				var chiave := "%d,%d,%d" % [roundi(nrm.x * 1000), roundi(nrm.y * 1000), roundi(nrm.z * 1000)]
				if viste.has(chiave):
					continue
				viste[chiave] = true
				var c := Vector3.ZERO
				for p in sul_piano:
					c += p
				c /= sul_piano.size()
				var primo: Vector3 = sul_piano[0]
				var u := (primo - c).normalized()
				var w := nrm.cross(u)
				sul_piano.sort_custom(func(a, b): return atan2((a - c).dot(w), (a - c).dot(u)) < atan2((b - c).dot(w), (b - c).dot(u)))
				facce.append({"c": c, "n": nrm, "poli": sul_piano, "valore": 0})
	# valori: facce opposte sommano n+1
	var prossimo := 1
	for f in facce:
		if f.valore != 0:
			continue
		f.valore = prossimo
		for g in facce:
			if g.valore == 0 and g.n.dot(f.n) < -0.999:
				g.valore = facce.size() + 1 - prossimo
		prossimo += 1
		while facce.any(func(x): return x.valore == prossimo):
			prossimo += 1
	var out := {"punti": pts, "facce": facce}
	_cache[n] = out
	return out

static func mesh(n: int) -> ArrayMesh:
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	for f in solido(n).facce:
		var poli: Array = f.poli
		for i in range(1, poli.size() - 1):
			for p in [poli[0], poli[i], poli[i + 1]]:
				st.set_normal(f.n)
				st.add_vertex(p)
	return st.commit()

## Valore della faccia rivolta in alto (d4: quella appoggiata sul tavolo).
static func faccia_in_alto(n: int, base: Basis) -> int:
	var migliore := 0
	var punteggio := -INF
	for f in solido(n).facce:
		var nf: Vector3 = f.n
		var s := (base * nf).dot(Vector3.UP)
		if n == 4:
			s = -s
		if s > punteggio:
			punteggio = s
			migliore = f.valore
	return migliore

## Rotazione che mette la faccia con quel valore in alto (o in basso per il d4).
static func orienta(n: int, valore: int) -> Basis:
	for f in solido(n).facce:
		if f.valore == valore:
			return Basis(Quaternion(f.n, Vector3.DOWN if n == 4 else Vector3.UP))
	return Basis()
