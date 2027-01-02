import { CorpsCommun } from '../../../affichage/corps-commun'
import { type Outils, Presence } from '../../../affichage/presence'
import type { Evenement } from '../simulation/evenements'
import type { Jeu } from '../simulation/jeu'
import { BruitsDuDeuxieme } from '../son/bruits'
import { Chocs } from './chocs'
import { Souffle } from './souffle'
import { ConsignesDuDeuxieme } from './consignes'
import { Explosions } from './explosions'
import { Frappes } from './frappes'
import { GestesDuDeuxieme } from './gestes'
import { MiseEnScene } from './mise-en-scene'
import { Pesee } from './pesee'
import { PoussiereDuDeuxieme } from './poussiere'
import { Tournoiement } from './tournoiement'
import { Souplesse } from './souplesse'
import { VueDuDeuxieme } from './vue'

/** Ce dont elle est faite. Ses pas sont ceux de tout le monde, sa poussière aussi, plus celle de son freinage. */
function lesSiennes({ moule, loge, son }: Outils<Jeu>) {
  const corps = new CorpsCommun(moule)
  return { corps, vue: new VueDuDeuxieme(), gestes: new GestesDuDeuxieme(corps), poussiere: new PoussiereDuDeuxieme(loge), bruits: new BruitsDuDeuxieme(son), consignes: new ConsignesDuDeuxieme() }
}

/** Elle à l'image et à l'oreille : la base, ses étoffes et ses mèches qui suivent ses mouvements, ses explosions, le poids de ses coups, et la mise en scène de ceux qui achèvent. */
export class PresenceDuDeuxieme extends Presence<ReturnType<typeof lesSiennes>, Jeu> {
  private readonly souplesse: Souplesse
  private readonly explosions: Explosions
  private readonly chocs: Chocs
  private readonly souffle: Souffle
  private readonly frappes: Frappes
  private readonly tournoiement: Tournoiement
  private readonly pesee = new Pesee()
  private readonly scene: MiseEnScene
  override readonly eclair = this.pesee.eclair

  constructor(outils: Outils<Jeu>) {
    super(outils, lesSiennes(outils))
    this.souplesse = new Souplesse(this.parties.corps)
    this.explosions = new Explosions(outils.loge, this.parties.corps, outils.jeu.terrain)
    this.frappes = new Frappes(outils.loge, this.parties.corps)
    this.tournoiement = new Tournoiement(outils.loge, this.parties.corps)
    this.chocs = new Chocs(outils.loge, outils.jeu.terrain)
    this.souffle = new Souffle(outils.loge)
    this.scene = new MiseEnScene(outils.jeu.terrain)
  }

  override rythme(dt: number): number {
    return this.pesee.avancer(this.outils.camera, dt, this.outils.jeu.pouvoirs.reglages.combat.camera / 100)
  }

  override reagir(evenement: Evenement): void {
    super.reagir(evenement)
    const { camera, jeu } = this.outils
    this.explosions.reagir(evenement, camera)
    this.pesee.reagir(evenement)
    this.souffle.reagir(evenement, jeu.pouvoirs.reglages.combat.impact / 100)
    this.scene.reagir(evenement, this.parties.vue)
    if (evenement.nom === 'retour') {
      this.frappes.effacer()
      this.tournoiement.oublier()
    }
    this.chocs.reagir(evenement, camera, jeu.pouvoirs.reglages.combat.secousse / 100, jeu.pouvoirs.reglages.combat.impact / 100)
  }

  override bouger(dt: number): void {
    super.bouger(dt)
    this.souplesse.avancer(dt, this.parties.gestes.mainPosee, this.parties.gestes.doigtsNatifs, this.parties.gestes.mainsAuJeu)
  }

  override suivre(dt: number, dtReel: number): void {
    const { vue, gestes, poussiere } = this.parties
    if (gestes.freinageEnCours) poussiere.deraper(vue, gestes.freinageEnCours, dt)
    super.suivre(dt, dtReel)
    const { file, copies, grossit } = this.outils.jeu.pouvoirs.reglages.combat
    this.frappes.avancer(vue, dt, { file: file / 100, copies: copies / 100, grossit: grossit / 100 })
    this.tournoiement.avancer(vue, file / 100, dt)
    if (vue.visee?.pied) poussiere.tournoyer(vue, this.tournoiement.force, dt)
    this.explosions.avancer(vue, gestes.filee, dt)
    for (const { ou, taille } of this.frappes.claques) this.explosions.lancerUnMembre(ou, taille, vue)
    for (const claquement of gestes.claquements) {
      this.explosions.amuser(claquement)
      this.parties.bruits.amuser(claquement.taille)
    }
    if (gestes.lanceuse !== null) {
      this.explosions.lancerLaVrille(gestes.lanceuse, vue)
      this.parties.bruits.amuser(0.5)
    }
    this.montrer(vue.eclipse?.phase !== 'file')
    this.pesee.assombrir(vue.eclipse?.phase === 'arme', dtReel)
    this.chocs.avancer(dt)
    this.souffle.avancer(dt)
  }

  override cache(n: number): boolean {
    return this.scene.cache(n)
  }

  /** Un coup de grâce a sa propre caméra, et son dernier choc fait claquer l'image. */
  override filmer(bouge: boolean, dt: number): void {
    const { camera, jeu } = this.outils
    this.scene.filmer(camera.oeil, this.parties.vue, bouge, dt)
    this.pesee.eclairer(camera, jeu.pouvoirs.reglages.combat.eclair / 100, jeu.pouvoirs.reglages.combat.dessin / 100)
  }
}
