"""Relit le fichier que Théo a retouché (`a_retoucher.py`) et en garde le haut du corps dans `sprint.json` ou `course.json`, que `sequence.py` met dans le jeu.

Usage : python relire.py RETOUCHE.blend ATELIER.blend [sprint|course]
Les jambes et le bassin restent ceux de `course.py` (sprint) et de `foulee.py` (course), qui les posent au sol image par image. S'ils ont été retouchés, le script s'arrête : il faudra les relire aussi.
"""
import json
import sys
from pathlib import Path

ICI = Path(__file__).resolve().parent
sys.path[:0] = [str(ICI)]
import atelier  # noqa: E402
import bpy  # noqa: E402

HAUT = ["dos", "torse", "cou", "tete", *(f"{os}.{c}" for os in ("epaule", "bras", "avantbras", "main") for c in "GD")]
IMAGES = 80


def main(blend, atelier_, geste="sprint"):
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
