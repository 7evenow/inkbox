import { Jeu } from 'JEU/simulation/jeu'
const DEMANDES: any = { saut: 'demanderSaut', glisse: 'demanderGlisse', dash: 'demanderDash', fouet: 'demanderFouet', rail: 'demanderRail', contre: 'demanderContre' }
const GARDES: any = { saut: 'sautGarde', glisse: 'glisseGarde', fouet: 'fouetGarde', rail: 'railGarde', encre: 'encreGardee', frappe: 'frappeGardee', arme: 'armeGardee', contre: 'contreGarde' }
export function adapter(ville: any, reglages: any): any {
  const jeu: any = new Jeu(ville, reglages)
  const { corps, combat, encre } = jeu
  return {
    jeu,
    mannequins: () => combat.mannequins,
    barre: (n: number) => (combat.finisher.barre = n),
    presser(t: string) {
      if (t === 'encre') return
      if (t === 'frappe') jeu.demanderFrappe()
      else if (t === 'arme') jeu.demanderFrappe('arme')
      else jeu[DEMANDES[t]]()
    },
    garder(t: string, oui: boolean) {
      if (GARDES[t]) jeu.ordres[GARDES[t]] = oui
    },
    changer: () => jeu.changerDArme(),
    finisher: () => jeu.demanderFinisher(),
    textes: () => [jeu.mouvement, jeu.precedent, combat.formes.actuelle, combat.formes.arme, combat.frappe.coup.nom, combat.attaque, combat.flaque.la ? 'la' : 'non', ...combat.mannequins.map((m: any) => m.etat + m.geste + m.reaction)],
    nombres: () => [
      ...[corps.x, corps.y, corps.z, corps.vx, corps.vy, corps.vz, corps.cap, +corps.auSol, corps.hauteur, corps.vitesse],
      ...[jeu.temps, jeu.depuisDebut, jeu.elan, jeu.bonds, jeu.charge, jeu.sautsEnLAir, jeu.choc, jeu.tempsEnLAir, jeu.sommet, jeu.verrou, jeu.depuisReception, jeu.sautDemande, jeu.glisseDemandee, jeu.depuisLacher, jeu.tempsDepuisLeBord],
      ...[jeu.appui.nx, jeu.appui.nz, jeu.appui.x, jeu.appui.y, jeu.appui.z, jeu.appui.angle, jeu.trajet.fait, +jeu.tient, +jeu.intouchable, +jeu.vientDeSeRecevoir],
      ...[jeu.jets, +jeu.liquide, encre.gouttes, jeu.dashDemande, jeu.fouetDemande, jeu.railDemande, jeu.depuisDash, jeu.depuisRebord, jeu.depuisFouet, jeu.fouetReforme, jeu.sansDirection],
      ...[jeu.trait.fait ?? 0, jeu.fouet.charge ?? 0, jeu.fouet.x ?? 0, jeu.fouet.reste ?? 0, jeu.rail.fait ?? 0],
      ...[combat.demande, combat.depuisAppui, combat.vols, combat.frappe.place, combat.frappe.arret, combat.frappe.charge, combat.frappe.dx, combat.frappe.dz, combat.finisher.barre, combat.menace.reste, combat.enchainement.depuis, combat.flaque.x ?? 0, combat.flaque.rayon ?? 0],
      ...combat.mannequins.flatMap((m: any) => [m.x, m.y, m.z, m.cap, m.depuis, m.arret, m.penche, m.etire, +m.englue]),
    ],
  }
}
