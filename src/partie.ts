import { Camera } from './affichage/camera'
import { Mannequins } from './affichage/mannequins'
import type { Perso } from './affichage/perso'
import { Rendu } from './affichage/rendu'
import type { Demande } from './commandes/commandes'
import { palier } from './commun/maths'
import { Souplesse } from './persos/deuxieme/affichage/souplesse'
import { ConsignesDuPremier } from './persos/premier/affichage/consignes'
import { CordeDEncre } from './persos/premier/affichage/corde'
import { EffetDesCoups } from './persos/premier/affichage/coups'
import { EffetDeLaCourse } from './persos/premier/affichage/course-encre'
import { EffetDuDash } from './persos/premier/affichage/dash'
import { EffetDeLEsquive } from './persos/premier/affichage/esquive'
import { EncreAuSol } from './persos/premier/affichage/flaque'
import { Metamorphose } from './persos/premier/affichage/formes/metamorphose'
import { GestesDuPremier } from './persos/premier/affichage/gestes'
import { Gouttes } from './persos/premier/affichage/gouttes'
import { CoupDeGrace } from './persos/premier/affichage/grace'
import { JambesDEncre } from './persos/premier/affichage/jambes'
import { JetsDEncre } from './persos/premier/affichage/jets'
import { Manches } from './persos/premier/affichage/manches'
import { Possession } from './persos/premier/affichage/possession'
import { PoussiereDuPremier } from './persos/premier/affichage/poussiere'
import { EffetDeLaPropulsion } from './persos/premier/affichage/propulsion'
import { RailDEncre } from './persos/premier/affichage/rail'
import { MiseEnScene } from './persos/premier/affichage/scenes'
import { Signe } from './persos/premier/affichage/signe'
import { VueDuPremier } from './persos/premier/affichage/vue'
import { FICHES_DU_PREMIER } from './persos/premier/reglages'
import type { Evenement, EvenementDuPremier } from './persos/premier/simulation/evenements'
import { Premier } from './persos/premier/simulation/premier'
import { BruitsDuPremier } from './persos/premier/son/bruits'
import { type Reglages, valeursDeDepart } from './reglages'
import { Horloge } from './simulation/horloge'
import { Jeu } from './simulation/jeu'
import { Mesures } from './simulation/mesures'
import { Son } from './son/son'
import type { Ville } from './ville/elements'

/**
 * Relie le jeu à ce qui le commande et à ce qui le montre.
 * Tout va dans un seul sens : la demande du joueur, puis le jeu, puis l'image.
 */
export class Partie {
  readonly jeu: Jeu<Premier, EvenementDuPremier>
  readonly mesures = new Mesures()
  readonly vue = new VueDuPremier()
  private readonly consignes = new ConsignesDuPremier()
  readonly camera: Camera
  readonly gestes: GestesDuPremier
  readonly rendu: Rendu
  readonly poussiere: PoussiereDuPremier
  readonly gouttes: Gouttes
  readonly dash: EffetDuDash
  readonly corde: CordeDEncre
  readonly propulsion: EffetDeLaPropulsion
  readonly course: EffetDeLaCourse
  readonly rail: RailDEncre
  readonly jambes: JambesDEncre
  readonly jets: JetsDEncre
  readonly coups: EffetDesCoups
  readonly esquive: EffetDeLEsquive
  readonly signe: Signe
  readonly encreAuSol: EncreAuSol
  readonly possession: Possession
  private readonly souplesse: Souplesse
  readonly mannequins: Mannequins
  readonly metamorphose: Metamorphose
  readonly grace = new CoupDeGrace()
  readonly scene: MiseEnScene
  private readonly manches = new Manches()
  readonly son = new Son()
  private readonly bruits = new BruitsDuPremier(this.son)
  /** Prévient la page de ce qui arrive dans le jeu. */
  quandArrive: (evenement: Evenement) => void = () => {}
  private readonly horloge = new Horloge()
  private temps = 0

  constructor(
    toile: HTMLCanvasElement,
    ville: Ville,
    readonly perso: Perso,
    readonly reglages: Reglages,
    options: { legere: boolean },
  ) {
    this.jeu = new Jeu(ville, reglages, new Premier(valeursDeDepart(FICHES_DU_PREMIER)))
    this.camera = new Camera(this.jeu.terrain)
    this.scene = new MiseEnScene(this.jeu.terrain)
    this.rendu = new Rendu(toile, ville, perso, options.legere ? 'legere' : 'haute')
    this.mannequins = new Mannequins(this.rendu, perso, this.jeu.adversaires.mannequins.length)
    this.gestes = new GestesDuPremier(perso)
    this.poussiere = new PoussiereDuPremier(this.rendu)
    this.gouttes = new Gouttes(this.rendu)
    this.dash = new EffetDuDash(this.rendu, perso, this.jeu.terrain, this.gouttes)
    this.corde = new CordeDEncre(this.rendu, perso, this.gouttes)
    this.propulsion = new EffetDeLaPropulsion(this.rendu, this.gouttes)
    this.course = new EffetDeLaCourse(this.rendu, perso, this.gouttes)
    this.rail = new RailDEncre(this.rendu, perso, this.gouttes, this.manches, this.jeu.terrain)
    this.jambes = new JambesDEncre(this.rendu, perso, this.gouttes)
    this.jets = new JetsDEncre(this.rendu, perso, this.gouttes, this.manches, this.jeu.terrain)
    this.metamorphose = new Metamorphose(this.rendu, perso, this.mannequins, this.gouttes, this.manches, this.jeu.terrain)
    this.coups = new EffetDesCoups(this.rendu, perso, this.gouttes, this.manches, this.jambes, this.metamorphose)
    this.esquive = new EffetDeLEsquive(this.rendu, perso, this.gouttes)
    this.signe = new Signe(this.rendu, perso)
    this.encreAuSol = new EncreAuSol(this.rendu, this.gouttes, this.jeu.terrain)
    this.possession = new Possession(perso, this.gouttes)
    this.souplesse = new Souplesse(perso)
  }

  /** `nettete` : pixels calculés par pixel de la page. */
  redimensionner(largeur: number, hauteur: number, nettete: number): void {
    this.rendu.redimensionner(largeur, hauteur, nettete)
    this.camera.oeil.aspect = largeur / hauteur
  }

  /** Fait vivre une image. `dt` : temps écoulé depuis la précédente, en secondes. */
  avancer(dt: number, demande: Demande): void {
    const { jeu, vue, camera, gestes, poussiere, gouttes, dash, corde, propulsion, course, rail, jambes, jets, coups, esquive, signe, encreAuSol, possession, souplesse, mannequins, metamorphose, grace, scene, manches, reglages, perso, consignes, bruits } = this
    const siens = jeu.pouvoirs.reglages
    grace.avancer(siens, camera, dt)
    camera.tremblement = siens.combat.secousse
    const dtJeu = (dt * grace.rythme * reglages.temps.vitesse) / 100

    camera.regarder(demande.lacet, demande.tangage)
    const devantX = Math.sin(camera.lacet)
    const devantZ = Math.cos(camera.lacet)
    jeu.diriger(devantX * demande.y - devantZ * demande.x, devantZ * demande.y + devantX * demande.x)
    jeu.regarder(camera.lacet, camera.hausse)
    jeu.ordres.sautGarde = demande.sautGarde
    jeu.ordres.glisseGarde = demande.glisseGarde
    jeu.pouvoirs.gardes.fouet = demande.fouetGarde
    jeu.pouvoirs.gardes.encre = demande.encreGardee
    jeu.pouvoirs.gardes.rail = demande.railGarde
    jeu.pouvoirs.gardes.frappe = demande.frappeGardee
    jeu.pouvoirs.gardes.arme = demande.armeGardee
    jeu.pouvoirs.gardes.contre = demande.contreGarde

    const part = this.horloge.avancer(dtJeu, () => {
      vue.retenir(jeu)
      jeu.pas()
      this.mesures.suivre(jeu)
    })
    vue.placer(jeu, part)

    for (const evenement of jeu.relever() as readonly Evenement[]) {
      if (evenement.nom === 'retour') {
        vue.retenir(jeu)
        vue.placer(jeu, 1)
        camera.poser(vue, reglages)
        consignes.oublier()
        this.mesures.oublier()
        manches.effacer()
        esquive.effacer()
        possession.effacer()
      }
      gestes.reagir(evenement, vue)
      poussiere.reagir(evenement, vue)
      gouttes.reagir(evenement, vue)
      dash.reagir(evenement, vue, camera)
      corde.reagir(evenement, vue)
      propulsion.reagir(evenement, vue, camera)
      course.reagir(evenement, vue)
      rail.reagir(evenement, vue)
      jambes.reagir(evenement, vue)
      jets.reagir(evenement)
      metamorphose.reagir(evenement)
      coups.reagir(evenement, vue, camera)
      encreAuSol.reagir(evenement, camera)
      mannequins.reagir(evenement)
      grace.reagir(evenement)
      scene.reagir(evenement, vue)
      bruits.reagir(evenement)
      this.quandArrive(evenement)
    }

    perso.place.position.set(vue.x, vue.y, vue.z)
    perso.place.rotation.y = vue.cap
    dash.avancer(vue, siens, dtJeu)
    jambes.avancer(vue, siens, dtJeu)
    encreAuSol.avaler(vue)
    gestes.enfoncer(Math.max(jambes.enfonce, encreAuSol.enfonce), jambes.manque)
    gestes.avancer(vue, reglages, dtJeu)
    mannequins.avancer(vue, scene, dtJeu)
    corde.avancer(vue, dtJeu)
    propulsion.avancer(vue, dtJeu)
    course.avancer(vue, dtJeu)
    jambes.couler(dtJeu)
    rail.avancer(vue, gestes.mainDevant, dtJeu)
    jets.avancer(vue, camera.oeil.position, dtJeu)
    metamorphose.avancer(vue, gestes, camera, dtJeu)
    coups.avancer(vue, camera.oeil, dtJeu, grace.dessine ? dt : dtJeu)
    esquive.avancer(vue, dtJeu)
    signe.avancer(vue, camera.oeil, dtJeu)
    encreAuSol.avancer(vue, dtJeu)
    possession.avancer(vue, dtJeu)
    if (perso.tenue.qui === 'deuxieme') souplesse.avancer(dtJeu)
    else souplesse.oublier()
    manches.avancer(dtJeu)
    if (course.rebondit) bruits.eclabousser(palier(3, 20, Math.hypot(vue.vitesse, vue.vy)))
    if (gestes.piedPose) {
      poussiere.poserUnPied(vue)
      bruits.poserUnPied(vue.surUnMur ? Math.hypot(vue.vitesse, vue.vy) : vue.vitesse)
    }
    poussiere.avancer(vue, reglages, dtJeu)
    gouttes.avancer(dtJeu, camera.oeil.position)
    bruits.suivre(vue, reglages)
    camera.cadrer(dt)
    camera.avancer(vue, reglages, consignes, dtJeu)
    scene.filmer(camera.oeil, vue, jeu.ordres.force > 0 || demande.lacet !== 0 || demande.tangage !== 0, dt)
    grace.eclairer(siens, camera, this.rendu)
    this.temps += dtJeu
  }

  dessiner(): void {
    this.rendu.dessiner(this.camera.oeil, this.reglages, this.temps)
  }
}
