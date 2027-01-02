"""Les quatre « bis » deviennent le miroir exact des quatre poses de Théo, dans le fichier ouvert. Ses poses ne bougent pas. À lancer avec autour_d_envol.py à côté."""
import bpy, autour_d_envol as a
def refaire():
    arm, scene = bpy.data.objects["Perso"], bpy.context.scene
    ici, tout = scene.frame_current, a.HAUT_DU_CORPS + a.BOUTS
    mat = lambda k: a.montrer(arm, k)
    avant = {k: mat(k) for k in (0, 10, 20, 30)}
    for k in (0, 10, 20, 30):
        a.miroir(arm, k, k + a.PAS, tout)
    a.boucler(arm); a.finir(arm)
    pire = {"ses poses": 0, "miroir": 0}
    for k in avant:
        p, m = mat(k), mat(k + a.PAS)
        pire["ses poses"] = max([pire["ses poses"]] + [(p[n].translation - avant[k][n].translation).length * 1000 for n in p])
        for n in p:
            q = a.autre(n)
            d = (a.MIROIR @ p[n].translation - m[q].translation).length * 1000 if q in m else 0
            if d > pire["miroir"]: pire["miroir"], pire["os"] = d, n
    scene.frame_set(ici)
    return pire
