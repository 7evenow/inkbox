import { FICHES_DU_PREMIER } from 'JEU/persos/premier/reglages'
import { Premier } from 'JEU/persos/premier/simulation/premier'
import { valeursDeDepart } from 'JEU/reglages'
import { Jeu } from 'JEU/simulation/jeu'
export function adapter(ville: any, reglages: any): any {
  const p: any = new Premier(valeursDeDepart(FICHES_DU_PREMIER))
  const jeu: any = new Jeu(ville, reglages, p)
  const { corps, adversaires } = jeu
  const { combat, encre } = p
  const relever = jeu.relever.bind(jeu)
  jeu.relever = () => relever().map((e: any) => (e.nom === 'reception' ? { nom: e.nom, choc: e.choc, amortie: e.amortie, casse: e.aSaFacon } : e))
  return {
    jeu,
    mannequins: () => adversaires.mannequins,
    barre: (n: number) => (combat.finisher.barre = n),
    presser: (t: string) => jeu.presser(t),
    garder: (t: string, oui: boolean) => jeu.garder(t, oui),
    changer: () => jeu.presser('changer'),
    finisher: () => jeu.presser('finisher'),
    textes: () => [jeu.mouvement, jeu.precedent, combat.formes.actuelle, combat.formes.arme, combat.frappe.coup.nom, combat.attaque, combat.flaque.la ? 'la' : 'non', ...adversaires.mannequins.map((m: any) => m.etat + m.geste + m.reaction)],
    nombres: () => [
      ...[corps.x, corps.y, corps.z, corps.vx, corps.vy, corps.vz, corps.cap, +corps.auSol, corps.hauteur, corps.vitesse],
      ...[jeu.temps, jeu.depuisDebut, jeu.elan, jeu.bonds, jeu.charge, jeu.sautsEnLAir, jeu.choc, jeu.tempsEnLAir, jeu.sommet, jeu.verrou, jeu.depuisReception, jeu.sautDemande, jeu.glisseDemandee, jeu.depuisLacher, jeu.tempsDepuisLeBord],
      ...[jeu.appui.nx, jeu.appui.nz, jeu.appui.x, jeu.appui.y, jeu.appui.z, jeu.appui.angle, jeu.trajet.fait, +jeu.tient, +jeu.intouchable, +jeu.vientDeSeRecevoir],
      ...[p.jets, +p.liquide, encre.gouttes, p.dashDemande, p.fouetDemande, p.railDemande, p.depuisDash, p.depuisRebord, p.depuisFouet, p.fouetReforme, p.sansDirection],
      ...[p.trait.fait ?? 0, p.fouet.charge ?? 0, p.fouet.x ?? 0, p.fouet.reste ?? 0, p.rail.fait ?? 0],
      ...[combat.demande, combat.depuisAppui, combat.vols, combat.frappe.place, combat.frappe.arret, combat.frappe.charge, combat.frappe.dx, combat.frappe.dz, combat.finisher.barre, adversaires.menace.reste, combat.enchainement.depuis, combat.flaque.x ?? 0, combat.flaque.rayon ?? 0],
      ...adversaires.mannequins.flatMap((m: any) => [m.x, m.y, m.z, m.cap, m.depuis, m.arret, m.penche, m.etire, +m.englue]),
    ],
  }
}
