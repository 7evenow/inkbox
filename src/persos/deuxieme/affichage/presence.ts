import { type Outils, Presence } from '../../../affichage/presence'
import { Perso } from '../../../affichage/perso'
import { Poussiere } from '../../../affichage/poussiere'
import type { Evenement } from '../simulation/evenements'
import type { Jeu } from '../simulation/jeu'
import { BruitsDuDeuxieme } from '../son/bruits'
import { ConsignesDuDeuxieme } from './consignes'
import { Explosions } from './explosions'
import { GestesDuDeuxieme } from './gestes'
import { Souplesse } from './souplesse'
import { VueDuDeuxieme } from './vue'

/** Ce dont elle est faite. Ses pas et sa poussière sont ceux de tout le monde. */
function lesSiennes({ moule, loge, son }: Outils<Jeu>) {
  const corps = new Perso(moule)
  return { corps, vue: new VueDuDeuxieme(), gestes: new GestesDuDeuxieme(corps), poussiere: new Poussiere(loge), bruits: new BruitsDuDeuxieme(son), consignes: new ConsignesDuDeuxieme() }
}

/** Elle à l'image et à l'oreille : la base, ses étoffes et ses mèches qui suivent ses mouvements, et ses explosions. */
export class PresenceDuDeuxieme extends Presence<ReturnType<typeof lesSiennes>, Jeu> {
  private readonly souplesse: Souplesse
  private readonly explosions: Explosions

  constructor(outils: Outils<Jeu>) {
    super(outils, lesSiennes(outils))
    this.souplesse = new Souplesse(this.parties.corps)
    this.explosions = new Explosions(outils.loge, this.parties.corps, outils.jeu.terrain)
  }

  override reagir(evenement: Evenement): void {
    super.reagir(evenement)
    this.explosions.reagir(evenement, this.outils.camera)
  }

  override bouger(dt: number): void {
    super.bouger(dt)
    this.souplesse.avancer(dt)
  }

  override suivre(dt: number, dtReel: number): void {
    super.suivre(dt, dtReel)
    const { vue, gestes } = this.parties
    if (gestes.claque !== 0) this.explosions.claquer(vue, gestes.claque)
    this.explosions.avancer(vue, gestes.filee, dt)
  }
}
