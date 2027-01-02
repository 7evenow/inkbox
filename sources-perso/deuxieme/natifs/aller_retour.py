"""Le squelette de Blender est-il bien celui du jeu ? Un geste d'essai, exporté puis relu par le jeu, doit y prendre la pose que montrait Blender.

Usage : python aller_retour.py ATELIER.blend DOSSIER     (modules : bpy numpy scipy scikit-image pillow shapely trimesh)
Puis  : npm run alleger-gestes -- DOSSIER/essai-brut.glb DOSSIER/essai.glb
Puis  : ALLER_RETOUR=DOSSIER npx vitest run tests/natifs.test.ts
"""
import json
import math
import sys
from pathlib import Path

ICI = Path(__file__).resolve().parent
sys.path[:0] = [str(ICI)]
import atelier  # noqa: E402
import bpy  # noqa: E402
from mathutils import Matrix, Quaternion, Vector  # noqa: E402

FIN = 30
# De Blender (le haut est z) au jeu (le haut est y).
VERS_JEU = Matrix(((1, 0, 0), (0, 0, 1), (0, -1, 0)))
arm, sortie = atelier.ouvrir(Path(sys.argv[1]).resolve()), Path(sys.argv[2]).resolve()

# Tout bouge fort et en même temps : les quatre poignées, le tronc, la racine, les mains.
for k in range(0, FIN + 1, 6):
    u = 2 * math.pi * k / FIN
    for i, n in enumerate(("pied.G", "pied.D", "main.G", "main.D")):
        o, s = bpy.data.objects[n], math.sin(u + i * 1.7)
        if k == 0:
            o["depart"], o["tour"] = o.location, o.rotation_quaternion
        o.location = Vector(o["depart"]) + Vector((.05 * s, -.28 * abs(s), .30 * abs(s)))
        o.rotation_quaternion = Quaternion((1, .3, 0), .6 * s) @ Quaternion(o["tour"])
        o.keyframe_insert("location", frame=k)
        o.keyframe_insert("rotation_quaternion", frame=k)
    for n, axe, angle in (("bassin", (0, 1, .2), .5), ("torse", (.3, 1, 0), .7), ("tete", (1, .4, 0), .6), ("doigts.G", (1, 0, 0), 1.2), ("epaule.G", (.2, 0, 1), .3)):
        b = arm.pose.bones[n]
        b.rotation_quaternion = Quaternion(Vector(axe).normalized(), angle * math.sin(u + 1))
        b.keyframe_insert("rotation_quaternion", frame=k)
    r = arm.pose.bones["racine"]
    r.location = (.04 * math.sin(u), .08 * math.cos(u), .03 * math.sin(2 * u))
    r.keyframe_insert("location", frame=k)

images = atelier.cuire(arm, 0, FIN)
repos = {b.name: (arm.matrix_world @ b.matrix_local).to_3x3() for b in arm.data.bones}
attendu = []
for k in range(0, FIN + 1, 3):
    pose = {}
    for nom, m in images[k].items():
        if nom.startswith(atelier.AUTOMATIQUES):
            continue
        m = arm.matrix_world @ m
        q = (VERS_JEU @ (m.to_3x3() @ repos[nom].inverted()) @ VERS_JEU.transposed()).to_quaternion()
        pose[nom.replace(".", "")] = [*(VERS_JEU @ m.translation), q.x, q.y, q.z, q.w]
    attendu.append({"t": k / atelier.IPS, "os": pose})
(sortie / "attendu.json").write_text(json.dumps(attendu))
atelier.exporter(arm, {"Son attente": (images, FIN / atelier.IPS, True, 0)}, sortie / "essai-brut.glb")
