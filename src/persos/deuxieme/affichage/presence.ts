import { type Outils, Presence } from '../../../affichage/presence'
import { Perso } from '../../../affichage/perso'
import { Poussiere } from '../../../affichage/poussiere'
import type { Evenement } from '../simulation/evenements'
import type { Jeu } from '../simulation/jeu'
import { BruitsDuDeuxieme } from '../son/bruits'
import { Chocs } from './chocs'
import { ConsignesDuDeuxieme } from './consignes'
import { Explosions } from './explosions'
import { Frappes } from './frappes'
import { GestesDuDeuxieme } from './gestes'
import { Pesee } from './pesee'
import { Souplesse } from './souplesse'
import { VueDuDeuxieme } from './vue'

/** Ce dont elle est faite. Ses pas et sa poussière sont ceux de tout le monde. */
function lesSiennes({ moule, loge, son }: Outils<Jeu>) {
  const corps = new Perso(moule)
  return { corps, vue: new VueDuDeuxieme(), gestes: new GestesDuDeuxieme(corps), poussiere: new Poussiere(loge), bruits: new BruitsDuDeuxieme(son), consignes: new ConsignesDuDeuxieme() }
}

/** Elle à l'image et à l'oreille : la base, ses étoffes et ses mèches qui suivent ses mouvements, ses explosions, et le poids de ses coups. */
export class PresenceDuDeuxieme extends Presence<ReturnType<typeof lesSiennes>, Jeu> {
  private readonly souplesse: Souplesse
  private readonly explosions: Explosions
  private readonly chocs: Chocs
  private readonly frappes: Frappes
  private readonly pesee = new Pesee()

  constructor(outils: Outils<Jeu>) {
    super(outils, lesSiennes(outils))
    this.souplesse = new Souplesse(this.parties.corps)
    this.explosions = new Explosions(outils.loge, this.parties.corps, outils.jeu.terrain)
    this.frappes = new Frappes(outils.loge, this.parties.corps)
    this.chocs = new Chocs(outils.loge, outils.jeu.terrain)
  }

  override rythme(dt: number): number {
    return this.pesee.avancer(this.outils.camera, dt)
  }

  override reagir(evenement: Evenement): void {
    super.reagir(evenement)
    const { camera, jeu } = this.outils
    this.explosions.reagir(evenement, camera)
    this.pesee.reagir(evenement)
    if (evenement.nom === 'retour') this.frappes.effacer()
    this.chocs.reagir(evenement, camera, jeu.pouvoirs.reglages.combat.secousse / 100)
  }

  override bouger(dt: number): void {
    super.bouger(dt)
    this.souplesse.avancer(dt)
  }

  override suivre(dt: number, dtReel: number): void {
    super.suivre(dt, dtReel)
    const { vue, gestes } = this.parties
    this.frappes.avancer(vue, dt)
    this.explosions.avancer(vue, gestes.filee, dt)
    this.chocs.avancer(dt)
  }
}
