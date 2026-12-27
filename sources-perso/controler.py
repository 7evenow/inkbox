"""Passe au crible tous les gestes d'un perso, image par image, sans refaire son modèle : c'est ce qui dit si le rig a été bien servi.

Usage : python controler.py deuxieme|premier|ennemis|pnj ["Grand swing,Contre poing"]     (mêmes modules que construire_perso.py ; moins d'une minute)

Ce qu'il cherche, et à partir d'où un geste est à regarder de près :
- dedans : de combien un bras entre dans le buste ou la tête, en pixels du dessin (1000 = 1,79 m) ;
- bras, jambe, tronc : de combien un os tourne d'une image à l'autre, en degrés, vu de son parent. Un vrai coup de poing monte à 60. Au-delà de 90, un os se retourne ;
- jambes : de combien les deux jambes se traversent.
Le genou et le coude n'ont pas besoin d'être contrôlés : articulations.py les empêche de se retourner. Aucun chiffre ne remplace un regard sur la planche du geste.
"""
import importlib
import multiprocessing as mp
import sys
from pathlib import Path

import numpy as np

ICI = Path(__file__).resolve().parent
A_REGARDER = {"dedans": 22, "bras": 60, "jambe": 60, "tronc": 30, "jambes": 12}
OS_SUIVIS = {"bras": ("bras.", "avantbras."), "jambe": ("cuisse.", "mollet.", "pied."), "tronc": ("dos", "torse", "tete")}
TOUT = {}


def charger(qui, noms=None):
    """Son squelette de calcul, et ses gestes : nom -> (fonction, durée, boucle, …)."""
    dossiers = {"deuxieme": ["deuxieme"], "premier": ["combat", "parkour", "pouvoirs"], "ennemis": ["ennemis", "pnj"], "pnj": ["pnj"]}[qui]
    sys.path[:0] = [str(ICI / d) for d in dossiers] + [str(ICI)]
    import animations
    import construire_perso as commun
    sans_les_siens = {n: o for n, o in commun.OS.items() if qui == "premier" or not n.startswith(("crin_", "aile", "meche"))}
    if qui == "deuxieme":
        sans_les_siens |= importlib.import_module("souplesse").OS
    v = lambda q: np.array([q[0] - commun.CX, commun.CD - q[1], commun.SOL - q[2]], float)
    corps = animations.Corps({n: (parent, v(a), v(b)) for n, (parent, a, b) in sans_les_siens.items()}, np.zeros((1, 3)), {"bassin": np.zeros(1)})
    if qui == "deuxieme":
        import animations_bagarre
        gestes = animations_bagarre.clips(corps, noms)
        if not noms:
            gestes |= importlib.import_module("animations_explosions").clips()
    elif qui == "premier":
        for ligne in (ICI / "combat" / "construire_avec_combat.py").read_text("utf8").splitlines():
            if ".installer(animations)" in ligne:
                importlib.import_module(ligne.split(".")[0].strip()).installer(animations)
        gestes = animations.clips()
    else:
        gestes = importlib.import_module("animations_" + qui).clips()
    return corps, {n: g for n, g in gestes.items() if not noms or n in noms}, animations.IPS


def angle(M):
    return np.degrees(np.arccos(np.clip((np.trace(M, axis1=1, axis2=2) - 1) / 2, -1, 1)))


def ecart(a, b, c, d, n=6):
    """La plus petite distance entre deux os, à chaque image."""
    t = np.linspace(0, 1, n)[:, None]
    p, q = a[:, None] + (b - a)[:, None] * t, c[:, None] + (d - c)[:, None] * t
    return np.linalg.norm(p[:, :, None] - q[:, None], axis=-1).min((1, 2))


def un(nom):
    import articulations
    corps, gestes, ips = TOUT["tout"]
    fn, duree, boucle = gestes[nom][:3]
    n = max(1, round(duree * ips))
    images = [corps.monde(*corps.poser(fn(i / n))) for i in range(n + (not boucle))]
    ou = lambda os: np.array([T[os] for _, T in images])
    tour = lambda os: np.array([R[os] for R, _ in images])
    vu = {}
    torse, base = tour("torse"), ou("torse")
    ici = lambda p: np.einsum("nji,nj->ni", torse, p - base) + corps.os["torse"][1]
    pire = np.zeros(len(images))
    for c in "GD":
        epaule, coude, main = (ici(ou(os + c)) for os in ("bras.", "avantbras.", "main."))
        for a, b, ou_ in ((epaule, coude, (.6, .8, 1)), (coude, main + (main - coude) * .3, (.25, .5, .75, 1))):
            for t in ou_:
                pire = np.maximum(pire, articulations.dedans(a + (b - a) * t)[0])
    vu["dedans"] = pire.max(), int(pire.argmax())
    for quoi, os in OS_SUIVIS.items():
        vu[quoi] = 0, 0
        for k in [o + c for o in os for c in "GD"] if os[0].endswith(".") else os:
            L = np.einsum("nji,njk->nik", tour(corps.os[k][0]), tour(k))
            if len(L) > 1:
                w = angle(np.einsum("nji,njk->nik", L[:-1], L[1:]))
                vu[quoi] = max(vu[quoi], (float(w.max()), int(w.argmax())))
    G, D = ([ou(os + c) for os in ("cuisse.", "mollet.", "pied.")] for c in "GD")
    for j in (G, D):
        j[0] = j[0] * .6 + j[1] * .4                             # en haut des cuisses, elles se touchent forcément
    entre = 45 - np.minimum.reduce([ecart(G[i], G[i + 1], D[j], D[j + 1]) for i in (0, 1) for j in (0, 1)])
    vu["jambes"] = float(entre.max()), int(entre.argmax())
    return nom, vu


def controler(qui, noms=None):
    TOUT["tout"] = charger(qui, noms)
    with mp.get_context("fork").Pool() as p:
        vus = p.map(un, TOUT["tout"][1], chunksize=2)
    print(f"{qui} : {len(vus)} gestes")
    for quoi, seuil in A_REGARDER.items():
        pires = sorted(((v[quoi][0], nom, v[quoi][1]) for nom, v in vus), reverse=True)
        loin = [p for p in pires if p[0] > seuil]
        print(f"  {quoi:7}{len(loin):4} au-delà de {seuil} |", ", ".join(f"{nom} {x:.0f} (image {i})" for x, nom, i in (loin or pires[:1])[:12]))


if __name__ == "__main__":
    controler(sys.argv[1], sys.argv[2].split(",") if len(sys.argv) > 2 else None)
