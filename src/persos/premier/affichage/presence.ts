import { type Choix, type Outils, Presence } from '../../../affichage/presence'
import { palier } from '../../../commun/maths'
import type { Evenement } from '../simulation/evenements'
import type { Jeu } from '../simulation/jeu'
import { BruitsDuPremier } from '../son/bruits'
import { ConsignesDuPremier } from './consignes'
import { CordeDEncre } from './corde'
import { CorpsDuPremier } from './corps'
import { EffetDesCoups } from './coups'
import { EffetDeLaCourse } from './course-encre'
import { EffetDuDash } from './dash'
import { EffetDeLEsquive } from './esquive'
import { EncreAuSol } from './flaque'
import { Metamorphose } from './formes/metamorphose'
import { GestesDuPremier } from './gestes'
import { Gouttes } from './gouttes'
import { CoupDeGrace } from './grace'
import { JambesDEncre } from './jambes'
import { JetsDEncre } from './jets'
import { Manches } from './manches'
import { Possession } from './possession'
import { PoussiereDuPremier } from './poussiere'
import { EffetDeLaPropulsion } from './propulsion'
import { RailDEncre } from './rail'
import { MiseEnScene } from './scenes'
import { Signe } from './signe'
import { VueDuPremier } from './vue'

/** Ce dont il est fait. Il change un peu chaque partie de la base. */
function lesSiennes({ moule, loge, son }: Outils<Jeu>) {
  const corps = new CorpsDuPremier(moule)
  return { corps, vue: new VueDuPremier(), gestes: new GestesDuPremier(corps), poussiere: new PoussiereDuPremier(loge), bruits: new BruitsDuPremier(son), consignes: new ConsignesDuPremier() }
}

/** Le premier perso à l'image et à l'oreille : ce que fait la base, et tout ce que fait son encre. */
export class PresenceDuPremier extends Presence<ReturnType<typeof lesSiennes>, Jeu> {
  private readonly grace = new CoupDeGrace()
  override readonly eclair = this.grace.eclair
  override readonly choix: readonly Choix[] = [
    { nom: 'Transformé', lire: () => this.parties.corps.tenue.noir, changer: (noir) => this.parties.corps.habiller({ noir }) },
    { nom: 'Capuche', action: 'capuche', lire: () => this.parties.corps.tenue.capuche, changer: (capuche) => this.parties.corps.habiller({ capuche }) },
  ]
  private readonly scene: MiseEnScene
  private readonly manches: Manches
  private readonly gouttes: Gouttes
  private readonly dash: EffetDuDash
  private readonly corde: CordeDEncre
  private readonly propulsion: EffetDeLaPropulsion
  private readonly course: EffetDeLaCourse
  private readonly rail: RailDEncre
  private readonly jambes: JambesDEncre
  private readonly jets: JetsDEncre
  private readonly metamorphose: Metamorphose
  private readonly coups: EffetDesCoups
  private readonly esquive: EffetDeLEsquive
  private readonly signe: Signe
  private readonly encreAuSol: EncreAuSol
  private readonly possession: Possession

  constructor(outils: Outils<Jeu>) {
    super(outils, lesSiennes(outils))
    const { loge, mannequins, jeu: { terrain } } = outils
    const { corps } = this.parties
    this.scene = new MiseEnScene(terrain)
    this.manches = new Manches(corps)
    this.gouttes = new Gouttes(loge)
    this.dash = new EffetDuDash(loge, corps, terrain, this.gouttes)
    this.corde = new CordeDEncre(loge, corps, this.gouttes)
    this.propulsion = new EffetDeLaPropulsion(loge, this.gouttes)
    this.course = new EffetDeLaCourse(loge, corps, this.gouttes)
    this.rail = new RailDEncre(loge, corps, this.gouttes, this.manches, terrain)
    this.jambes = new JambesDEncre(loge, corps, this.gouttes)
    this.jets = new JetsDEncre(loge, corps, this.gouttes, this.manches, terrain)
    this.metamorphose = new Metamorphose(loge, corps, mannequins, this.gouttes, this.manches, terrain)
    this.coups = new EffetDesCoups(loge, corps, this.gouttes, this.manches, this.jambes, this.metamorphose)
    this.esquive = new EffetDeLEsquive(loge, corps, this.gouttes)
    this.signe = new Signe(loge, corps)
    this.encreAuSol = new EncreAuSol(loge, this.gouttes, terrain)
    this.possession = new Possession(corps, this.gouttes)
  }

  /** Un coup de grâce, une esquive ou un contre ralentit le jeu. */
  override rythme(dt: number): number {
    const { camera, jeu: { pouvoirs: { reglages } } } = this.outils
    this.grace.avancer(reglages, camera, dt)
    camera.tremblement = reglages.combat.secousse
    return this.grace.rythme
  }

  override reagir(evenement: Evenement): void {
    const { camera } = this.outils
    const { vue } = this.parties
    if (evenement.nom === 'retour') {
      this.manches.effacer()
      this.esquive.effacer()
      this.possession.effacer()
    }
    super.reagir(evenement)
    this.gouttes.reagir(evenement, vue)
    this.dash.reagir(evenement, vue, camera)
    this.corde.reagir(evenement, vue)
    this.propulsion.reagir(evenement, vue, camera)
    this.course.reagir(evenement, vue)
    this.rail.reagir(evenement, vue)
    this.jambes.reagir(evenement, vue)
    this.jets.reagir(evenement)
    this.metamorphose.reagir(evenement)
    this.coups.reagir(evenement, vue, camera)
    this.encreAuSol.reagir(evenement, camera)
    this.grace.reagir(evenement)
    this.scene.reagir(evenement, vue)
  }

  /** Ses pouvoirs le déplacent, l'enfoncent dans l'encre, ou lui brisent les jambes. */
  protected override preparer(dt: number): void {
    const { vue, gestes } = this.parties
    const { dash, jambes, encreAuSol } = this
    dash.avancer(vue, this.outils.jeu.pouvoirs.reglages, dt)
    jambes.avancer(vue, this.outils.jeu.pouvoirs.reglages, dt)
    encreAuSol.avaler(vue)
    gestes.enfoncer(Math.max(jambes.enfonce, encreAuSol.enfonce), jambes.manque)
  }

  override cache(n: number): boolean {
    return this.scene.cache(n)
  }

  override suivre(dt: number, dtReel: number): void {
    const { vue, gestes, bruits } = this.parties
    const { camera } = this.outils
    const { oeil } = camera
    this.corde.avancer(vue, dt)
    this.propulsion.avancer(vue, dt)
    this.course.avancer(vue, dt)
    this.jambes.couler(dt)
    this.rail.avancer(vue, gestes.mainDevant, dt)
    this.jets.avancer(vue, oeil.position, dt)
    this.metamorphose.avancer(vue, gestes, camera, dt)
    this.coups.avancer(vue, oeil, dt, this.grace.dessine ? dtReel : dt)
    this.esquive.avancer(vue, dt)
    this.signe.avancer(vue, oeil, dt)
    this.encreAuSol.avancer(vue, dt)
    this.possession.avancer(vue, dt)
    this.manches.avancer(dt)
    if (this.course.rebondit) bruits.eclabousser(palier(3, 20, Math.hypot(vue.vitesse, vue.vy)))
    super.suivre(dt, dtReel)
    this.gouttes.avancer(dt, oeil.position)
  }

  /** Un finisher a ses propres plans, et le dernier coup son éclair. */
  override filmer(bouge: boolean, dt: number): void {
    const { camera, jeu } = this.outils
    this.scene.filmer(camera.oeil, this.parties.vue, bouge, dt)
    this.grace.eclairer(jeu.pouvoirs.reglages, camera)
  }
}
