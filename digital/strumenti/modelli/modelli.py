"""Genera i pezzi in legno di Reiner Engine (GLB + miniature) con Blender, senza interfaccia.

Avvio: blender -b --python digital/strumenti/modelli/modelli.py   (aggiungi -- --solo-miniature per rifare solo le miniature); -- --nuovi per i soli pezzi aggiunti il 2026-11-27

Le forme seguono i pezzi in legno classici dei giochi da tavolo (meeple tipo Carcassonne, abate, persona con cappello
tipo Agricola, uomo, donna, lavoratore, re; case, città, castelli, barili, corone, navi, treni…), come quelli dei
negozi di materiali per giochi: profili disegnati qui come poligoni, estrusi e smussati come i pezzi tagliati al laser;
i solidi di rotazione (pedone, barile, scacchi) sono torniti. Gli animali usano solo il contorno esterno delle sagome
game-icons.net (CC BY 3.0), senza dettagli interni e con smusso largo, come gli animeeple. Colore e venatura: Godot.
"""
import math
import os
import sys
import bpy
import bmesh
import mathutils

QUI = os.path.dirname(os.path.abspath(__file__))
DIGITAL = os.path.dirname(os.path.dirname(QUI))
ICONE = os.path.join(QUI, "icone")
OUT = os.path.join(DIGITAL, "componenti", "modelli3d")   # i .glb che il tavolo 3D della Digital carica
MINI = os.path.join(OUT, "miniature")
os.makedirs(OUT, exist_ok=True)
os.makedirs(MINI, exist_ok=True)

ANIMALI = ["pecora", "mucca", "maiale", "cane", "gatto", "gallo", "anatra", "coniglio", "volpe", "orso", "elefante",
           "leone", "cervo", "gufo", "rana", "tartaruga", "riccio", "scoiattolo", "delfino", "balena", "polpo", "granchio"]
# sagome fatte di più contorni separati (il leone: criniera e muso): si tengono tutti
TUTTI_I_CONTORNI = ["leone"]


def pulisci():
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete()
    for raccolta in (bpy.data.curves, bpy.data.meshes):
        for x in list(raccolta):
            raccolta.remove(x)


def attivo(o):
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o


def esporta(o, nome):
    attivo(o)
    o.name = nome
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, nome + ".glb"), use_selection=True,
                              export_format="GLB", export_apply=True, export_materials="NONE")


def base_a_terra(o, altezza=1.0):
    """Altezza normalizzata, origine al centro della base (z = 0)."""
    bpy.context.view_layer.update()
    pts = [o.matrix_world @ v.co for v in o.data.vertices]
    h = max(p.z for p in pts) - min(p.z for p in pts)
    k = altezza / h
    o.scale = [s * k for s in o.scale]
    attivo(o)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    pts = [o.matrix_world @ v.co for v in o.data.vertices]
    cx = (min(p.x for p in pts) + max(p.x for p in pts)) / 2
    cy = (min(p.y for p in pts) + max(p.y for p in pts)) / 2
    z0 = min(p.z for p in pts)
    for v in o.data.vertices:
        v.co.x -= cx - o.location.x
        v.co.y -= cy - o.location.y
        v.co.z -= z0 - o.location.z
    o.location = (0, 0, 0)


def arco(cx, cy, r, a0, a1, n=10):
    return [(cx + r * math.cos(math.radians(a0 + (a1 - a0) * i / n)), cy + r * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]


def specchio(destra):
    """Metà profilo destro (dal centro in basso al centro in alto, x >= 0) → poligono simmetrico."""
    return destra + [(-x, y) for x, y in reversed(destra) if abs(x) > 1e-6]


def estrudi(punti, nome, spessore, smusso=0.05, in_piedi=True):
    """Profilo 2D (y in alto) estruso e smussato; altezza finale 1, spessore e smusso in proporzione."""
    pulisci()
    ys = [p[1] for p in punti]
    h = max(ys) - min(ys)
    curva = bpy.data.curves.new(nome, "CURVE")
    curva.dimensions = "2D"
    curva.fill_mode = "BOTH"
    sp = curva.splines.new("POLY")
    sp.points.add(len(punti) - 1)
    for i, (x, y) in enumerate(punti):
        sp.points[i].co = (x / h, y / h, 0, 1)
    sp.use_cyclic_u = True
    curva.extrude = spessore / 2
    curva.bevel_depth = smusso
    curva.bevel_resolution = 3
    o = bpy.data.objects.new(nome, curva)
    bpy.context.collection.objects.link(o)
    attivo(o)
    bpy.ops.object.convert(target="MESH")
    o = bpy.context.view_layer.objects.active
    if in_piedi:
        o.rotation_euler = (math.radians(90), 0, 0)
        bpy.ops.object.transform_apply(rotation=True)
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(40))
    base_a_terra(o, 1.0)
    return o


def tornito(profilo, nome, vertici=48, pulire=True):
    """Solido di rotazione da (r, z), come un pezzo tornito."""
    if pulire:
        pulisci()
    me = bpy.data.meshes.new(nome)
    bm = bmesh.new()
    anelli = []
    for r, z in profilo:
        rr = max(r, 0.0001)
        anelli.append([bm.verts.new((rr * math.cos(2 * math.pi * k / vertici), rr * math.sin(2 * math.pi * k / vertici), z)) for k in range(vertici)])
    for a, b in zip(anelli, anelli[1:]):
        for k in range(vertici):
            bm.faces.new((a[k], a[(k + 1) % vertici], b[(k + 1) % vertici], b[k]))
    bm.faces.new(list(reversed(anelli[0])))
    bm.faces.new(anelli[-1])
    bm.normal_update()
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(nome, me)
    bpy.context.collection.objects.link(o)
    attivo(o)
    bpy.ops.object.shade_smooth()
    base_a_terra(o, profilo[-1][1] - profilo[0][1])
    return o


def unisci(oggetti):
    bpy.ops.object.select_all(action="DESELECT")
    for o in oggetti:
        o.select_set(True)
    bpy.context.view_layer.objects.active = oggetti[0]
    bpy.ops.object.join()
    return bpy.context.view_layer.objects.active


def smussa(o, larghezza, segmenti=3):
    m = o.modifiers.new("smusso", "BEVEL")
    m.width = larghezza
    m.segments = segmenti
    attivo(o)
    bpy.ops.object.modifier_apply(modifier="smusso")
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(40))


def cubo(nome, dim, smusso):
    pulisci()
    bpy.ops.mesh.primitive_cube_add(size=1)
    o = bpy.context.active_object
    o.scale = dim
    bpy.ops.object.transform_apply(scale=True)
    smussa(o, smusso)
    base_a_terra(o, dim[2])
    esporta(o, nome)


def cilindro(nome, raggio, altezza, smusso, sdraiato=False, vertici=40):
    pulisci()
    bpy.ops.mesh.primitive_cylinder_add(radius=raggio, depth=altezza, vertices=vertici)
    o = bpy.context.active_object
    smussa(o, smusso)
    if sdraiato:
        o.rotation_euler = (0, math.radians(90), 0)
        bpy.ops.object.transform_apply(rotation=True)
    base_a_terra(o, 2 * raggio if sdraiato else altezza)
    esporta(o, nome)


def svg_curva(percorso, solo_esterno):
    bpy.ops.import_curve.svg(filepath=percorso)
    curve = [o for o in bpy.context.scene.objects if o.type == "CURVE"]
    o = unisci(curve) if len(curve) > 1 else curve[0]
    attivo(o)
    if solo_esterno:
        def area(sp):
            pts = [p.co for p in sp.bezier_points] or [p.co for p in sp.points]
            return abs(sum(pts[i].x * pts[i - 1].y - pts[i - 1].x * pts[i].y for i in range(len(pts)))) / 2
        def scatola(sp):
            pts = [p.co for p in sp.bezier_points] or [p.co for p in sp.points]
            return (max(p.x for p in pts) - min(p.x for p in pts)) * (max(p.y for p in pts) - min(p.y for p in pts))
        ordinate = sorted(o.data.splines, key=area, reverse=True)
        # l'area dei punti di controllo sbaglia su alcuni tracciati (leone, tartaruga): se la scelta ha un ingombro molto
        # più piccolo del contorno più grande, si tiene quello con l'ingombro maggiore
        grande = max(o.data.splines, key=scatola)
        if scatola(ordinate[0]) < 0.5 * scatola(grande):
            ordinate.remove(grande)
            ordinate.insert(0, grande)
        for sp in ordinate[1:]:
            o.data.splines.remove(sp)
    bpy.context.view_layer.update()
    return o


def da_svg(percorso, nome, spessore, smusso, solo_esterno=True):
    pulisci()
    o = svg_curva(percorso, solo_esterno)
    if os.path.basename(percorso)[:-4] in TUTTI_I_CONTORNI:
        # maniglie impazzite in alcuni tracciati (punte lunghissime): si ricalcolano automatiche
        for sp in o.data.splines:
            for p in sp.bezier_points:
                p.handle_left_type = "AUTO"
                p.handle_right_type = "AUTO"
    h = max(o.dimensions.x, o.dimensions.y) or 1.0
    o.data.dimensions = "2D"
    o.data.fill_mode = "BOTH"
    o.data.extrude = spessore / 2 * h
    o.data.bevel_depth = smusso * h
    o.data.bevel_resolution = 3
    o.data.resolution_u = 4
    bpy.ops.object.convert(target="MESH")
    o = bpy.context.view_layer.objects.active
    o.rotation_euler = (math.radians(90), 0, 0)
    bpy.ops.object.transform_apply(rotation=True)
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(40))
    base_a_terra(o, 1.0)
    return o


# ---------- profili dei pezzi classici (unità 100, y in alto) ----------

def meeple():
    d = [(0, 24), (7, 0), (31, 0), (24, 32), (19, 44), (36, 44)] + arco(40, 52, 8.5, -90, 90, 8)[1:] + [(30, 61), (13, 65), (9, 67)]
    d += arco(0, 81, 14, -50, 90, 12)
    return specchio(d)


def abate():
    d = [(0, 0), (26, 0), (24, 10), (20, 46), (21, 58)] + arco(13, 62, 8, -20, 90, 6) + [(10, 72)] + arco(0, 80, 12, -40, 60, 8) + [(0, 98)]
    return specchio(d)


def persona_cappello():
    d = [(0, 0), (22, 0), (21, 6), (16, 10), (19, 26), (16, 42), (11, 52), (7, 56)] + arco(0, 66, 10, -45, 20, 5)
    d += [(17, 72), (17, 76), (9, 77), (9, 92)] + arco(0, 92, 9, 0, 90, 5)
    return specchio(d)


def uomo():
    return specchio([(0, 30), (4, 0), (14, 0), (15, 34), (18, 56), (14, 60), (8, 62)] + arco(0, 74, 12, -40, 90, 10))


def donna():
    return specchio([(0, 0), (24, 0), (16, 34), (10, 44), (14, 56), (11, 60), (7, 62)] + arco(0, 73, 11, -40, 60, 8) + [(5, 87)] + arco(0, 90, 6, 0, 90, 4))


def lavoratore():
    return specchio([(0, 30), (4, 0), (15, 0), (16, 34), (19, 56), (15, 60), (9, 62)] + arco(0, 72, 11, -40, 10, 4)
                    + [(15, 75), (15, 78), (11, 79)] + arco(0, 79, 11, 0, 90, 6))


def re_meeple():
    d = [(0, 24), (7, 0), (31, 0), (24, 32), (19, 44), (36, 44)] + arco(40, 52, 8.5, -90, 90, 8)[1:] + [(30, 61), (13, 65), (9, 67)]
    d += arco(0, 81, 14, -50, 20, 8) + [(13, 96), (13, 110), (7, 103), (0, 112)]
    return specchio(d)


FORME = {
    "cuore": [(16 * math.sin(t) ** 3 * 3, (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)) * 3 + 51) for t in [math.pi * i / 24 for i in range(48)]],
    "freccia": [(0, 0), (12, 0), (12, 60), (28, 60), (0, 100), (-28, 60), (-12, 60), (-12, 0)],
    "croce": [(-12, 0), (12, 0), (12, 60), (36, 60), (36, 84), (12, 84), (12, 100), (-12, 100), (-12, 84), (-36, 84), (-36, 60), (-12, 60)],
    "corona": [(-40, 0), (40, 0), (40, 34), (46, 70), (24, 44), (12, 80), (0, 48), (-12, 80), (-24, 44), (-46, 70), (-40, 34)],
    "fiamma": [(0, 0), (18, 4), (28, 18), (30, 36), (24, 54), (16, 66), (18, 80), (6, 100), (2, 84), (-8, 78), (-10, 90), (-22, 70), (-30, 48), (-30, 26), (-22, 8), (-10, 2)],
    "abete": [(-8, 0), (8, 0), (8, 12), (40, 12), (18, 40), (32, 40), (12, 66), (24, 66), (0, 100), (-24, 66), (-12, 66), (-32, 40), (-18, 40), (-40, 12), (-8, 12)],
    "albero": [(-7, 0), (7, 0), (7, 30)] + arco(0, 62, 34, -70, 250, 24) + [(-7, 30)],
    "casa": [(-50, 0), (50, 0), (50, 55), (0, 100), (-50, 55)],
    "citta": [(-75, 0), (75, 0), (75, 60), (0, 60), (0, 75), (-37, 105), (-75, 75)],
    "cattedrale": [(-50, 0), (50, 0), (50, 70), (38, 70), (38, 100), (30, 110), (22, 100), (22, 70), (10, 70), (10, 82), (0, 130), (-10, 82), (-10, 70), (-22, 70), (-22, 100), (-30, 110), (-38, 100), (-38, 70), (-50, 70)],
    "castello": [(-60, 0), (60, 0), (60, 90), (52, 90), (52, 82), (44, 82), (44, 90), (36, 90), (36, 60), (12, 60), (12, 70), (4, 70), (4, 62), (-4, 62), (-4, 70), (-12, 70), (-12, 60), (-36, 60), (-36, 90), (-44, 90), (-44, 82), (-52, 82), (-52, 90), (-60, 90)],
    "torre": [(-22, 0), (22, 0), (22, 84), (28, 90), (28, 104), (20, 104), (20, 96), (12, 96), (12, 104), (4, 104), (4, 96), (-4, 96), (-4, 104), (-12, 104), (-12, 96), (-20, 96), (-20, 104), (-28, 104), (-28, 90), (-22, 84)],
    "ponte": [(-70, 0), (-46, 0)] + arco(0, 0, 46, 180, 0, 16)[1:-1] + [(46, 0), (70, 0), (70, 54), (-70, 54)],
    "barca": [(-36, 14), (36, 14), (52, 34), (4, 34), (4, 100), (40, 42), (6, 40), (4, 34), (-52, 34)],
    "nave": [(-60, 10), (54, 10), (72, 34), (40, 34), (40, 80), (60, 42), (38, 40), (36, 34), (6, 34), (6, 100), (36, 44), (4, 42), (2, 34), (-28, 34), (-28, 86), (-4, 44), (-30, 42), (-32, 34), (-72, 34)],
    "locomotiva": [(-60, 0)] + arco(-38, 12, 12, 180, 360, 6)[1:] + arco(-2, 12, 12, 180, 360, 6)[1:] + arco(34, 12, 12, 180, 360, 6)[1:]
                  + [(60, 12), (60, 56), (40, 56), (40, 74), (48, 74), (48, 80), (24, 80), (24, 56), (-20, 56), (-20, 96), (-64, 96), (-64, 88), (-60, 88), (-60, 12)],
    "camion": [(-60, 6)] + arco(-38, 10, 10, 180, 360, 6)[1:] + arco(34, 10, 10, 180, 360, 6)[1:] + [(64, 10), (64, 44), (54, 66), (24, 66), (24, 76), (-60, 76)],
    "auto": [(-64, 8)] + arco(-38, 10, 10, 180, 360, 6)[1:] + arco(38, 10, 10, 180, 360, 6)[1:] + [(64, 10), (66, 28), (40, 34), (18, 54), (-26, 54), (-46, 34), (-66, 30)],
    "razzo": [(-28, 0), (-14, 14), (14, 14), (28, 0), (18, 30), (18, 72)] + arco(0, 72, 18, 0, 180, 12)[1:-1] + [(-18, 72), (-18, 30)],
    "stella": [(math.cos(math.pi / 2 + math.pi * i / 5) * (50 if i % 2 == 0 else 22), math.sin(math.pi / 2 + math.pi * i / 5) * (50 if i % 2 == 0 else 22) + 50) for i in range(10)],
    "goccia_piatta": [(0, 100)] + [(30 * math.cos(math.radians(a)), 32 + 30 * math.sin(math.radians(a))) for a in range(60, -241, -15)],
    # risorse e segnalini dei negozi di materiali per giochi
    "mela": specchio([(0, 6)] + arco(18, 42, 34, -100, 70, 12) + [(3, 72), (3, 90), (0, 90)]),
    "uva": specchio([(0, 0)] + arco(8, 12, 10, -90, 40, 4) + arco(20, 34, 11, -60, 60, 4) + arco(28, 58, 12, -60, 80, 5) + [(10, 74), (4, 78), (4, 92), (0, 92)]),
    "grano": specchio([(0, 0), (16, 0), (9, 34), (16, 40), (9, 46), (26, 92), (14, 86), (10, 100), (0, 88)]),
    "pane": [(48 * math.cos(math.radians(a)), 30 * math.sin(math.radians(a))) for a in range(0, 181, 12)],
    "pesce": [(5 + 40 * math.cos(math.radians(a)), 30 + 22 * math.sin(math.radians(a))) for a in range(-150, 151, 15)] + [(-62, 50), (-56, 30), (-62, 10)],
    "osso": [(-52, 10), (-40, 18), (40, 18), (52, 10), (60, 22), (54, 32), (60, 42), (52, 54), (40, 46), (-40, 46), (-52, 54), (-60, 42), (-54, 32), (-60, 22)],
    "chiave": arco(-36, 30, 18, 15, 345, 16) + [(24, 25), (24, 18), (30, 18), (30, 24), (38, 24), (38, 16), (46, 16), (46, 24), (52, 24), (52, 35)],
    "foglia": specchio([(0, 0), (4, 6), (22, 30), (28, 56), (18, 82), (0, 100)]),
    "fulmine": [(10, 100), (40, 100), (22, 60), (42, 60), (-6, 0), (6, 44), (-14, 44)],
    "forziere": [(-50, 0), (50, 0)] + [(50 * math.cos(math.radians(a)), 40 + 26 * math.sin(math.radians(a))) for a in range(0, 181, 12)],
    "ingranaggio": [((50 if (i // 2) % 2 == 0 else 38) * math.cos(math.pi * 2 * i / 48), 50 + (50 if (i // 2) % 2 == 0 else 38) * math.sin(math.pi * 2 * i / 48)) for i in range(48)],
    "spada": [(0, 100), (6, 88), (6, 30), (20, 30), (20, 22), (6, 22), (6, 6), (10, 0), (-10, 0), (-6, 6), (-6, 22), (-20, 22), (-20, 30), (-6, 30), (-6, 88)],
    "scudo": specchio([(0, 0), (22, 12), (38, 36), (42, 66), (42, 96), (20, 100), (0, 94)]),
    "teschio": specchio([(0, 0), (14, 0), (16, 10), (24, 14), (30, 30), (36, 56), (30, 80), (14, 94), (0, 98)]),
    "lapide": specchio([(0, 0), (34, 0), (34, 64)] + arco(0, 64, 34, 0, 90, 8)),
    "tenda": [(-50, 0), (50, 0), (0, 80)],
}


# ---------- set aggiunti il 2026-11-27: Carcassonne 2.1, fantasy, Monopoly, Risiko, Wingspan, spielmaterial ----------

def _corpo_meeple():
    """Mezzo meeple classico dai piedi al collo (per mettergli sopra testa e cappelli diversi)."""
    return [(0, 24), (7, 0), (31, 0), (24, 32), (19, 44), (36, 44)] + arco(40, 52, 8.5, -90, 90, 8)[1:] + [(30, 61), (13, 65), (9, 67)]


MEEPLE_NUOVI = {
    # Carcassonne 2.1
    "costruttore": (specchio([(0, 20), (5, 0), (20, 0), (16, 40), (14, 60), (26, 62)] + arco(28, 68, 6, -90, 90, 6)[1:] + [(20, 74), (9, 77)] + arco(0, 88, 11, -50, 90, 10)), 0.45),
    "sindaco": (specchio([(0, 14), (8, 0), (40, 0), (44, 20), (42, 44), (34, 58), (20, 66)] + arco(0, 80, 14, -50, 90, 10)), 0.6),
    "messaggero": (specchio([(0, 0), (30, 0), (20, 34), (15, 46), (30, 52)] + arco(32, 57, 5, -90, 90, 5)[1:] + [(24, 62), (9, 67)] + arco(0, 79, 12, -50, 90, 10)), 0.45),
    "brigante": (specchio(_corpo_meeple() + arco(0, 78, 12, -60, 10, 6) + [(26, 82), (26, 86), (10, 88), (9, 100), (0, 101)]), 0.55),
    "domatore": (specchio(_corpo_meeple() + arco(0, 78, 12, -60, 0, 5) + [(22, 84), (22, 87), (12, 88), (12, 108), (0, 108)]), 0.55),
    # fantasy
    "mago": (specchio(_corpo_meeple() + arco(0, 78, 12, -60, 0, 5) + [(28, 84), (28, 88), (10, 90), (0, 128)]), 0.5),
    "principessa": (specchio([(0, 0), (36, 0), (22, 30), (13, 46), (26, 54)] + arco(28, 58, 4.5, -90, 90, 5)[1:] + [(20, 63), (8, 67)] + arco(0, 78, 11, -55, 40, 6) + [(12, 88), (13, 98), (8, 93), (4, 99), (0, 94)]), 0.45),
    "nano": (specchio([(0, 16), (8, 0), (32, 0), (30, 22), (34, 40), (44, 42)] + arco(46, 48, 6, -90, 90, 6)[1:] + [(36, 56), (20, 60)] + arco(0, 70, 18, -35, 25, 5) + [(30, 92), (12, 86), (0, 88)]), 0.6),
    "cavaliere": (specchio(_corpo_meeple() + [(14, 68), (14, 90), (4, 90), (4, 104), (0, 106)]), 0.55),
    "elfo": (specchio([(0, 20), (5, 0), (22, 0), (18, 40), (16, 56), (28, 58)] + arco(30, 63, 5, -90, 90, 5)[1:] + [(22, 68), (8, 72)] + arco(0, 82, 10, -60, -10, 3) + [(22, 90), (10, 88)] + arco(0, 82, 10, 30, 90, 4)), 0.45),
    "goblin": (specchio([(0, 12), (6, 0), (24, 0), (22, 26), (32, 30)] + arco(34, 34, 4, -90, 90, 4)[1:] + [(24, 40), (10, 44)] + arco(0, 54, 11, -65, -20, 3) + [(30, 64), (10, 58)] + arco(0, 54, 11, 40, 90, 4)), 0.45),
    "barbaro": (specchio([(0, 22), (8, 0), (32, 0), (28, 30), (26, 42), (46, 46)] + arco(48, 53, 7, -90, 90, 6)[1:] + [(34, 62), (12, 66)] + arco(0, 77, 12, -60, 0, 4) + [(26, 92), (30, 100), (18, 90), (11, 84)] + arco(0, 78, 12, 30, 90, 4)), 0.6),
    "ladro": (specchio(_corpo_meeple() + [(16, 72), (18, 84), (8, 100), (0, 104)]), 0.55),
    "chierico": (specchio(_corpo_meeple() + arco(0, 77, 11, -60, 0, 4) + [(11, 84), (13, 100), (5, 110), (0, 104)]), 0.55),
    "demone": (specchio([(0, 22), (8, 0), (30, 0), (24, 32), (20, 44), (30, 48), (56, 70), (46, 52), (40, 56), (30, 62), (14, 66), (9, 68)] + arco(0, 79, 12, -60, 20, 4) + [(20, 96), (9, 86)] + arco(0, 79, 12, 55, 90, 3)), 0.5),
    "titano": (specchio([(0, 18), (12, 0), (40, 0), (40, 34), (48, 58), (56, 60)] + arco(56, 68, 8, -90, 90, 6)[1:] + [(44, 78), (18, 82)] + arco(0, 90, 12, -45, 90, 8)), 0.65),
    "drago": (specchio([(0, 0), (14, 0), (16, 20), (30, 30), (60, 20), (54, 40), (70, 46), (52, 58), (64, 72), (40, 64), (22, 62), (12, 70)] + arco(0, 80, 12, -55, 10, 4) + [(16, 96), (8, 88)] + arco(0, 80, 12, 50, 90, 3)), 0.5),
    "signore_oscuro": (specchio([(0, 0), (42, 0), (30, 40), (36, 58), (22, 62), (12, 66)] + arco(0, 78, 12, -50, 30, 5) + [(12, 90), (16, 104), (7, 95), (5, 108), (0, 98)]), 0.5),
}

# sagome di game-icons.net (CC BY 3.0, crediti in icone/CREDITS.md) → id del pezzo
SAGOME = {"animale": ["ape", "medusa", "cavalluccio", "paperella", "tirannosauro", "pinguino", "cane_seduto", "verme"],
          "legno": ["fienile", "mulino", "cannone", "corazzata"]}

PROFILI_NUOVI = {   # sagome estruse (unità 100, y in alto) → (profilo, spessore)
    "ferro_da_stiro": ([(-50, 0), (50, 0), (60, 8), (26, 30), (14, 30), (14, 52), (-34, 52), (-34, 30), (-50, 30)], 0.5),
    "scarpone": ([(-40, 0), (54, 0), (56, 12), (40, 20), (14, 26), (10, 100), (-30, 100), (-34, 40), (-42, 20)], 0.4),
    "carrarmatino": ([(-50, 0), (44, 0), (54, 14), (50, 26), (28, 30), (26, 46), (62, 48), (62, 54), (24, 56), (18, 64), (-20, 64), (-26, 46), (-50, 40), (-58, 22)], 0.5),
    "bandierina": ([(-4, 0), (4, 0), (4, 58), (46, 58), (46, 96), (4, 96), (4, 100), (-4, 100)], 0.12),
    "topo": ([(-40, 0), (30, 0), (46, 8), (60, 18), (46, 28), (42, 42), (34, 50), (26, 46), (24, 40), (10, 44), (-10, 44), (-30, 38), (-40, 28), (-64, 34), (-70, 30), (-46, 16), (-44, 8)], 0.4),
    "carro": ([(-46, 24), (-19.7, 24)] + arco(0, 20, 20, 192, 348, 10) + [(19.7, 24), (46, 24), (70, 34), (70, 38), (46, 32), (46, 56), (-46, 56)], 0.45),
    "chiesa": ([(-60, 0), (40, 0), (40, 72), (46, 72), (30, 112), (14, 72), (20, 72), (20, 48), (-20, 66), (-60, 48)], 0.5),
    "tempio": ([(-60, 0), (60, 0), (60, 8), (52, 8), (52, 56), (60, 56), (60, 62), (0, 90), (-60, 62), (-60, 56), (-52, 56), (-52, 8), (-60, 8)], 0.45),
    "carriola": ([(-66, 54), (-64, 48), (-34, 40), (-30, 30), (-26, 0), (-20, 0), (-18, 26), (28, 26)] + arco(44, 16, 16, 190, 400, 14) + [(60, 60), (-30, 60), (-60, 58)], 0.4),
    "fiore": ([((34 + 14 * math.cos(5 * t)) * math.cos(t), 50 + (34 + 14 * math.cos(5 * t)) * math.sin(t)) for t in [math.pi * 2 * i / 60 + math.pi / 2 for i in range(60)]], 0.22),
}

TORNITI_NUOVI = {   # solidi di rotazione (r, z)
    "cappello_cilindro": [(0, 0), (0.5, 0), (0.5, 0.05), (0.3, 0.07), (0.29, 0.1), (0.3, 0.95), (0.31, 1.0), (0, 1.0)],
    "ditale": [(0, 0), (0.36, 0), (0.38, 0.06), (0.33, 0.12), (0.3, 0.8), (0.24, 0.95), (0.12, 1.0), (0, 1.0)],
    "sacco_monete": [(0, 0), (0.3, 0.02), (0.46, 0.18), (0.5, 0.38), (0.42, 0.6), (0.18, 0.74), (0.14, 0.78), (0.24, 0.9), (0.2, 0.98), (0, 0.98)],
    "uovo": [(0, 0), (0.2, 0.02), (0.32, 0.12), (0.38, 0.3), (0.36, 0.52), (0.28, 0.74), (0.16, 0.9), (0, 0.96)],
    "faro": [(0, 0), (0.32, 0), (0.32, 0.05), (0.26, 0.08), (0.2, 0.75), (0.26, 0.76), (0.26, 0.8), (0.2, 0.8), (0.2, 0.9), (0.24, 0.9), (0.12, 1.0), (0, 1.0)],
    "bacca": [(0, 0), (0.28, 0.04), (0.42, 0.2), (0.44, 0.4), (0.36, 0.62), (0.18, 0.74), (0.04, 0.76), (0.04, 0.88), (0, 0.9)],
    "ghianda": [(0, 0), (0.12, 0.04), (0.3, 0.2), (0.34, 0.42), (0.38, 0.5), (0.36, 0.62), (0.24, 0.7), (0.04, 0.72), (0.04, 0.84), (0, 0.84)],
    "tappo": [(0, 0), (0.5, 0), (0.5, 0.3), (0.42, 0.3), (0.42, 0.12), (0, 0.12)],
}


def nuovi(solo=None):
    """I pezzi aggiunti il 2026-11-27; con solo = [id…] rifà solo quelli."""
    fatti = []

    def vuoi(nome):
        if solo is None or nome in solo:
            fatti.append(nome)
            return True
        return False
    if vuoi("meeple_grande"):
        esporta(estrudi(meeple(), "meeple_grande", 0.8, 0.07), "meeple_grande")
    for nome, (forma, sp) in MEEPLE_NUOVI.items():
        if vuoi("meeple_" + nome):
            esporta(estrudi(forma, "meeple_" + nome, sp, 0.07), "meeple_" + nome)
    for prefisso, nomi in SAGOME.items():
        for a in nomi:
            if vuoi(prefisso + "_" + a):
                esporta(da_svg(os.path.join(ICONE, a + ".svg"), prefisso + "_" + a, 0.42, 0.07, a not in TUTTI_I_CONTORNI), prefisso + "_" + a)
    for nome, (forma, sp) in PROFILI_NUOVI.items():
        if vuoi("legno_" + nome):
            esporta(estrudi(forma, "legno_" + nome, sp, 0.05), "legno_" + nome)
    for nome, prof in TORNITI_NUOVI.items():
        if vuoi("legno_" + nome):
            esporta(tornito(prof, "legno_" + nome), "legno_" + nome)
    return fatti


def scacchi():
    for nome, prof in [
        ("scacchi_pedone", [(0, 0), (0.42, 0), (0.42, 0.06), (0.36, 0.12), (0.2, 0.2), (0.15, 0.48), (0.26, 0.52), (0.26, 0.56), (0.14, 0.6), (0.2, 0.68), (0.23, 0.76), (0.2, 0.86), (0.12, 0.92), (0.0, 0.94)]),
        ("scacchi_torre", [(0, 0), (0.46, 0), (0.46, 0.07), (0.38, 0.13), (0.3, 0.2), (0.28, 0.62), (0.36, 0.66), (0.38, 0.86), (0.3, 0.86), (0.3, 0.92), (0.0, 0.92)]),
        ("scacchi_alfiere", [(0, 0), (0.44, 0), (0.44, 0.06), (0.36, 0.12), (0.18, 0.22), (0.14, 0.5), (0.26, 0.54), (0.26, 0.58), (0.16, 0.6), (0.24, 0.72), (0.2, 0.86), (0.08, 0.95), (0.1, 0.98), (0.0, 1.03)]),
        ("scacchi_regina", [(0, 0), (0.48, 0), (0.48, 0.07), (0.38, 0.13), (0.2, 0.24), (0.15, 0.62), (0.28, 0.68), (0.28, 0.72), (0.18, 0.74), (0.34, 0.95), (0.2, 0.96), (0.12, 1.02), (0.0, 1.08)])]:
        esporta(tornito(prof, nome), nome)
    croce = estrudi(FORME["croce"], "croce_re", 0.4, 0.04)
    croce.scale = (0.26, 0.26, 0.26)
    croce.location = (0, 0, 0.96)
    attivo(croce)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    corpo = tornito([(0, 0), (0.5, 0), (0.5, 0.07), (0.4, 0.13), (0.22, 0.25), (0.16, 0.66), (0.3, 0.72), (0.3, 0.76), (0.19, 0.78), (0.33, 0.98), (0.0, 0.98)], "corpo_re", pulire=False)
    re_ = unisci([corpo, croce])
    base_a_terra(re_, 1.24)
    esporta(re_, "scacchi_re")
    # cavallo: testa sagomata sopra una base tornita
    testa = da_svg(os.path.join(QUI, "svg", "cavallo_scacchi.svg"), "testa_cavallo", 0.4, 0.03)
    testa.scale = (0.92, 0.92, 0.92)
    testa.location = (0, 0, 0.12)
    attivo(testa)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    base = tornito([(0, 0), (0.44, 0), (0.44, 0.07), (0.36, 0.13), (0.3, 0.2), (0.0, 0.2)], "base_cavallo", pulire=False)
    cav = unisci([base, testa])
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(40))
    base_a_terra(cav, 1.0)
    esporta(cav, "scacchi_cavallo")


def miniature(solo=None):
    """Miniatura bianca 160 px (Workbench, sfondo trasparente): Godot la colora con il colore del pezzo."""
    for f in sorted(os.listdir(OUT)):
        if not f.endswith(".glb") or (solo and f[:-4] not in solo):
            continue
        pulisci()
        bpy.ops.import_scene.gltf(filepath=os.path.join(OUT, f))
        objs = [o for o in bpy.context.scene.objects if o.type == "MESH"]
        bpy.context.view_layer.update()
        pts = [o.matrix_world @ v.co for o in objs for v in o.data.vertices]
        c = [(min(p[i] for p in pts) + max(p[i] for p in pts)) / 2 for i in range(3)]
        r = max(max(p[i] for p in pts) - min(p[i] for p in pts) for i in range(3))
        cam_data = bpy.data.cameras.new("cam")
        cam_data.type = "ORTHO"
        cam_data.ortho_scale = r * 1.35
        cam = bpy.data.objects.new("cam", cam_data)
        bpy.context.collection.objects.link(cam)
        d = r * 3
        cam.location = (c[0] + d * 0.55, c[1] - d * 0.75, c[2] + d * 0.45)
        cam.rotation_euler = mathutils.Vector((c[0] - cam.location[0], c[1] - cam.location[1], c[2] - cam.location[2])).to_track_quat("-Z", "Y").to_euler()
        sc = bpy.context.scene
        sc.camera = cam
        sc.render.engine = "BLENDER_WORKBENCH"
        sc.display.shading.light = "STUDIO"
        sc.display.shading.color_type = "SINGLE"
        sc.display.shading.single_color = (0.92, 0.92, 0.92)
        sc.display.shading.show_cavity = True
        sc.render.film_transparent = True
        sc.render.image_settings.file_format = "PNG"
        sc.render.image_settings.color_mode = "RGBA"
        sc.render.resolution_x = 160
        sc.render.resolution_y = 160
        sc.render.filepath = os.path.join(MINI, f[:-4] + ".png")
        bpy.ops.render.render(write_still=True)


def main():
    # --solo animale_leone,animale_tartaruga: rifà solo quegli animali (modello e miniatura), il resto resta com'è
    if "--solo" in sys.argv:
        solo = sys.argv[sys.argv.index("--solo") + 1].split(",")
        for nome in solo:
            a = nome.replace("animale_", "")
            esporta(da_svg(os.path.join(ICONE, a + ".svg"), nome, 0.42, 0.07, a not in TUTTI_I_CONTORNI), nome)
        miniature(solo)
        print("MODELLI RIFATTI", solo)
        return
    # --nuovi: fa solo i pezzi aggiunti il 2026-11-27 (modello e miniatura)
    if "--nuovi" in sys.argv:
        fatti = nuovi()
        miniature(fatti)
        print("NUOVI FATTI", len(fatti))
        return
    if "--solo-miniature" not in sys.argv:
        for cartella, est in ((OUT, ".glb"), (MINI, ".png")):
            for f in os.listdir(cartella):
                if f.endswith(est):
                    os.remove(os.path.join(cartella, f))
        for nome, forma, spessore in [("classico", meeple(), 0.58), ("abate", abate(), 0.5), ("cappello", persona_cappello(), 0.5),
                                      ("uomo", uomo(), 0.42), ("donna", donna(), 0.42), ("lavoratore", lavoratore(), 0.42), ("re", re_meeple(), 0.55)]:
            esporta(estrudi(forma, "meeple_" + nome, spessore, 0.07), "meeple_" + nome)
        for a in ANIMALI:
            if os.path.exists(os.path.join(ICONE, a + ".svg")):
                esporta(da_svg(os.path.join(ICONE, a + ".svg"), "animale_" + a, 0.42, 0.07, a not in TUTTI_I_CONTORNI), "animale_" + a)
        spessori = {"casa": 0.7, "citta": 0.6, "cattedrale": 0.45, "castello": 0.45, "torre": 0.45, "ponte": 0.35, "barca": 0.3,
                    "nave": 0.25, "locomotiva": 0.4, "camion": 0.4, "auto": 0.42, "razzo": 0.4, "stella": 0.3, "cuore": 0.32,
                    "freccia": 0.25, "croce": 0.3, "corona": 0.3, "fiamma": 0.35, "abete": 0.35, "albero": 0.35, "goccia_piatta": 0.35}
        spessori.update({"mela": 0.55, "uva": 0.45, "grano": 0.35, "pane": 0.7, "pesce": 0.3, "osso": 0.3, "chiave": 0.25, "foglia": 0.2,
                         "fulmine": 0.3, "forziere": 0.7, "ingranaggio": 0.3, "spada": 0.2, "scudo": 0.25, "teschio": 0.5, "lapide": 0.3, "tenda": 0.9})
        for nome, sp in spessori.items():
            esporta(estrudi(FORME[nome], "legno_" + nome, sp, 0.05), "legno_" + nome)
        esporta(tornito([(0, 0), (0.42, 0), (0.45, 0.06), (0.38, 0.14), (0.24, 0.24), (0.17, 0.5), (0.22, 0.58), (0.14, 0.64),
                         (0.2, 0.74), (0.21, 0.84), (0.17, 0.93), (0.1, 0.98), (0.0, 1.0)], "pedone"), "pedone")
        esporta(tornito([(0, 0), (0.36, 0), (0.42, 0.1), (0.46, 0.3), (0.47, 0.5), (0.46, 0.7), (0.42, 0.9), (0.36, 1.0), (0.0, 1.0)], "legno_barile"), "legno_barile")
        esporta(tornito([(0, 0), (0.3, 0), (0.24, 0.86), (0.0, 1.0)], "legno_obelisco", vertici=4), "legno_obelisco")
        esporta(tornito([(0, 0), (0.6, 0), (0.0, 0.62)], "legno_piramide", vertici=4), "legno_piramide")
        esporta(tornito([(0, 0), (0.5, 0), (0.0, 0.7)], "legno_cono"), "legno_cono")
        for nome, prof in [("legno_bottiglia", [(0, 0), (0.28, 0), (0.3, 0.05), (0.3, 0.55), (0.2, 0.68), (0.1, 0.74), (0.1, 0.92), (0.12, 0.94), (0.12, 1.0), (0, 1.0)]),
                           ("legno_anfora", [(0, 0), (0.16, 0), (0.14, 0.05), (0.3, 0.3), (0.34, 0.48), (0.28, 0.7), (0.14, 0.82), (0.12, 0.92), (0.18, 0.96), (0.18, 1.0), (0, 1.0)]),
                           ("legno_zucca", [(0, 0), (0.3, 0.02), (0.48, 0.18), (0.52, 0.38), (0.46, 0.58), (0.3, 0.7), (0.08, 0.72), (0.06, 0.86), (0.0, 0.88)]),
                           ("legno_fungo", [(0, 0), (0.16, 0), (0.14, 0.4), (0.18, 0.44), (0.5, 0.5), (0.46, 0.66), (0.32, 0.8), (0.0, 0.86)]),
                           ("legno_colonna", [(0, 0), (0.4, 0), (0.4, 0.1), (0.28, 0.14), (0.24, 0.86), (0.36, 0.9), (0.36, 1.0), (0, 1.0)]),
                           ("legno_piolo", [(0, 0), (0.18, 0), (0.2, 0.65), (0.3, 0.75), (0.3, 0.9), (0.2, 1.0), (0, 1.0)])]:
            esporta(tornito(prof, nome), nome)
        esporta(tornito([(0, 0), (0.5, 0), (0.5, 0.4), (0, 0.4)], "legno_ottagono", vertici=8), "legno_ottagono")
        cubo("legno_libro", (1.0, 0.72, 0.24), 0.04)
        cubo("cubo", (1, 1, 1), 0.06)
        cubo("legno_cuboide", (1.6, 0.8, 0.8), 0.06)
        cilindro("disco", 0.5, 0.35, 0.05)
        cilindro("cilindro", 0.4, 0.8, 0.05)
        cubo("strada", (2.0, 0.32, 0.32), 0.04)
        cubo("muro", (2.0, 0.4, 0.7), 0.04)
        esporta(estrudi([(-100, 0), (100, 0), (100, 62), (-100, 62)], "vagone", 0.62, 0.08), "vagone")
        cilindro("tronco", 0.28, 1.4, 0.05, sdraiato=True, vertici=10)
        cilindro("rametto", 0.12, 1.6, 0.03, sdraiato=True, vertici=8)
        cubo("mattone", (1.0, 0.5, 0.36), 0.05)
        cubo("lingotto", (1.0, 0.5, 0.32), 0.12)
        pulisci()
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=0.5)
        o = bpy.context.active_object
        for v in o.data.vertices:
            n = 1 + 0.08 * math.sin(v.co.x * 9.1) * math.cos(v.co.y * 7.3) + 0.05 * math.sin(v.co.z * 11)
            v.co.x *= 1.25 * n
            v.co.y *= 0.95 * n
            v.co.z *= 0.6 * n
        bpy.ops.object.shade_smooth()
        base_a_terra(o, 0.6)
        esporta(o, "ciottolo")
        pulisci()
        bpy.ops.mesh.primitive_cone_add(vertices=6, radius1=0.5, radius2=0.32, depth=0.35)
        a = bpy.context.active_object
        bpy.ops.mesh.primitive_cone_add(vertices=6, radius1=0.5, radius2=0.0, depth=0.45, location=(0, 0, -0.4), rotation=(math.pi, 0, 0))
        g = unisci([a, bpy.context.active_object])
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.select_all(action="SELECT")
        bpy.ops.mesh.remove_doubles(threshold=0.01)
        bpy.ops.object.mode_set(mode="OBJECT")
        base_a_terra(g, 0.8)
        esporta(g, "gemma")
        pulisci()
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.5, segments=32, ring_count=16)
        o = bpy.context.active_object
        for v in o.data.vertices:
            if v.co.z > 0:
                k = 1 - v.co.z / 0.5
                v.co.x *= 0.35 + 0.65 * k
                v.co.y *= 0.35 + 0.65 * k
                v.co.z *= 1.6
        bpy.ops.object.shade_smooth()
        base_a_terra(o, 1.0)
        esporta(o, "goccia")
        pulisci()
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.5, segments=24, ring_count=12)
        bpy.ops.object.shade_smooth()
        o = bpy.context.active_object
        base_a_terra(o, 1.0)
        esporta(o, "sfera")
        esporta(estrudi(FORME["stella"], "stella", 0.3, 0.04), "stella")
        nuovi()
        scacchi()
    miniature()
    print("MODELLI FATTI", len([f for f in os.listdir(OUT) if f.endswith(".glb")]))


main()
