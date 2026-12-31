"""Relit le fichier que Théo a retouché (`a_retoucher.py`) et en garde le haut du corps dans `sprint.json` ou `course.json`, que `sequence.py` met dans le jeu.

Usage : python relire.py RETOUCHE.blend ATELIER.blend [sprint|course|attente|frein]
Les jambes et le bassin restent ceux de `course.py` (sprint) et de `foulee.py` (course), qui les posent au sol image par image. S'ils ont été retouchés, le script s'arrête : il faudra les relire aussi.
L'attente et le freinage se relisent entiers, bassin et jambes compris.
"""
import json
import sys
from pathlib import Path

ICI = Path(__file__).resolve().parent
sys.path[:0] = [str(ICI)]
import atelier  # noqa: E402
import bpy  # noqa: E402
from mathutils import Matrix  # noqa: E402

HAUT = ["dos", "torse", "cou", "tete", *(f"{os}.{c}" for os in ("epaule", "bras", "avantbras", "main") for c in "GD")]
IMAGES = 80


def tout(blend, nom="attente", pas=4, fin=None, debut=0):
    """Chaque os sous son parent, une image sur `pas` jusqu'à `fin` ; un os qui ne bouge pas n'est noté qu'une fois."""
    import autour_d_envol as envol
    bpy.ops.wm.open_mainfile(filepath=str(blend))
    arm = bpy.data.objects["Perso"]
    poses = [envol.montrer(arm, k) for k in range(debut, (bpy.context.scene.frame_end if fin is None else fin) + 1, pas)]
    ses_os = {}
    for b in arm.data.bones:
        if b.name.startswith(("Main ", "Pied ", "Coude ", "Genou ")):  # les poignées
            continue
        suite, avant = [], None
        for p in poses:
            place, q, _ = ((p[b.parent.name].inverted() if b.parent else Matrix()) @ p[b.name]).decompose()
            if avant and avant.dot(q) < 0:
                q.negate()
            avant = q
            suite.append([round(v, 5) for v in (*place, *q)])
        fixe = all(abs(x - y) < 3e-5 for s in suite for x, y in zip(s, suite[0]))
        ses_os[b.name] = suite[:1] if fixe else suite
    (ICI / f"{nom}.json").write_text(json.dumps(ses_os, separators=(",", ":")))
    print("relu", len(ses_os), "os, dont", sum(len(s) > 1 for s in ses_os.values()), "bougent")


def main(blend, atelier_, geste="sprint"):
    if geste == "attente":
        return tout(blend)
    if geste == "frein":  # image par image, jusqu'à la fin de son redressement ; après, elle reste posée
        return tout(blend, "frein", 1, 48)
    import autour_d_envol as envol
    from a_retoucher import GESTES
    bpy.ops.wm.open_mainfile(filepath=str(blend))
    arm, os_ = bpy.data.objects["Perso"], bpy.data.objects["Perso"].data.bones
    poses = [envol.montrer(arm, k) for k in range(IMAGES)]
    haut = {nom: [[round(v, 5) for v in (p[os_[nom].parent.name].to_quaternion().inverted() @ p[nom].to_quaternion())] for p in poses] for nom in HAUT}
    pieds = [{n: p[n].translation.copy() for n in ("bassin", "pied.G", "pied.D", "mollet.G", "mollet.D")} for p in poses[::10]]
    arm = atelier.ouvrir(atelier_)
    for k, vus in enumerate(pieds):
        GESTES[geste][0].courir(arm, k / 8)
        ici = atelier.poser(arm)
        for nom, v in vus.items():
            if (ici[nom].translation - v).length > .003:
                raise SystemExit(f"{nom} a été retouché à l'image {k * 10} : le bas du corps n'est pas encore relu")
    (ICI / f"{geste}.json").write_text(json.dumps(haut, separators=(",", ":")))
    print("relu", len(haut), "os")


if __name__ == "__main__":
    main(*(Path(a).resolve() for a in sys.argv[1:3]), *sys.argv[3:4])
