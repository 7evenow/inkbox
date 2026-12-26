import './hud.css'
import type { Hud } from '../../../interface/hud'
import type { PresenceDuPremier } from '../affichage/presence'
import type { Evenement } from '../simulation/evenements'
import { Barre } from './barre'
import { Reserve } from './reserve'
import { Visee } from './visee'

/** Là où flotte sa réserve d'encre, en mètres : à côté de lui, et au-dessus de ses pieds. */
const [A_COTE, POITRINE] = [0.62, 1.15]

/** Une place dans la page, en pixels. */
type Ou = { x: number; y: number } | null

/** Son HUD : sa réserve d'encre, la marque de son fouet, et sa barre de finisher. */
export class HudDuPremier implements Hud {
  private readonly reserve: Reserve
  private readonly barre: Barre
  private readonly visee: Visee

  constructor(
    private readonly presence: PresenceDuPremier,
    racine: HTMLElement,
  ) {
    this.reserve = new Reserve(racine)
    this.barre = new Barre(racine)
    this.visee = new Visee(racine)
  }

  reagir(evenement: Evenement): void {
    const { nom } = evenement
    if (nom === 'à sec') this.reserve.refuser()
    if (nom === 'fouet' && evenement.genre === 'pas prête') this.visee.refuser()
    if (nom === 'propulsion') this.visee.eclater()
    if (nom === 'finisher prêt') this.barre.annoncer()
    if (nom === 'finisher refusé') this.barre.refuser()
  }

  montrer(dt: number): void {
    const { pouvoirs } = this.presence.outils.jeu
    this.reserve.montrer(pouvoirs.encre.gouttes, pouvoirs.reglages.pouvoirs.gouttes, this.aSaDroite(), dt)
    this.barre.montrer(pouvoirs.combat.finisher.barre, dt)
    this.viser()
  }

  /** La marque sur le mannequin ou le bord qu'attraperait le fouet, ou sur celui où il l'emmène. */
  private viser(): void {
    const { outils: { jeu }, parties: { vue } } = this.presence
    const { fouet } = vue
    const tend = jeu.mouvement === 'fouet'
    const vole = jeu.mouvement === 'catapulte'
    const { enAvance, enRetard } = jeu.pouvoirs.reglages.grappins
    const arrive = !tend && !vole && jeu.pouvoirs.depuisRebord < enRetard
    const but = tend || vole || arrive ? fouet : vue.vise
    const reste = arrive ? 0 : vole ? fouet.reste : null
    this.visee.montrer(but && this.situer(but.x, but.y, but.z), reste, enAvance, tend ? fouet.charge : 0, vole && fouet.pret, tend || vole || arrive ? 1 : vue.reforme)
  }

  /** À sa droite, à hauteur de poitrine. */
  private aSaDroite(): Ou {
    const { outils: { camera: { lacet } }, parties: { vue } } = this.presence
    return this.situer(vue.x - Math.cos(lacet) * A_COTE, vue.y + POITRINE, vue.z + Math.sin(lacet) * A_COTE)
  }

  private situer(x: number, y: number, z: number): Ou {
    const place = this.presence.outils.camera.situer(x, y, z)
    return place && { x: place.x * innerWidth, y: place.y * innerHeight }
  }
}
