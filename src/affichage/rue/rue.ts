import type * as THREE from 'three'
import { enRadians } from '../../commun/maths'
import type { Couleur } from '../../simulation/rue/feux'
import type { Rue } from '../../simulation/rue/rue'
import type { Loge } from '../loge'
import type { Moule } from '../moule'
import type { Phare } from '../nuit'
import type { Vue } from '../vue'
import { Passants } from './passants'
import { carrosser, Voitures } from './voitures'

const COULEURS = ['vert', 'orange', 'rouge'] as const satisfies readonly Couleur[]
const NEONS = { vert: 'neonVert', orange: 'neonJaune', rouge: 'neonRouge' } as const
/** Le devant du boîtier, depuis son poteau, en mètres. */
const DEVANT = 0.24
const NUMERO = 32_000

/** Ce qui vit au croisement, à l'image : ses voitures, ses passants, et les ampoules de ses feux. */
export class RueAnimee {
  private readonly voitures: Voitures
  private readonly passants: Passants
  /** Au-dessus de celui qu'on agresse, un signe rouge qui se voit de loin. */
  private readonly alerte: readonly THREE.Object3D[]
  private temps = 0
  private readonly ampoules: { rue: 'x' | 'z'; couleur: Couleur; objets: readonly THREE.Object3D[] }[]

  constructor(
    loge: Loge,
    moule: Moule,
    private readonly rue: Rue,
  ) {
    const { feux, ampoules } = rue.lieu
    this.voitures = new Voitures(loge, rue.voitures.toutes.length)
    this.passants = new Passants(loge, moule, rue.passants.tous.length)
    this.alerte = loge.porter(carrosser(({ bloc }) => {
      bloc('neonRouge', [0, 0.62, 0], [0.2, 0.62, 0.2])
      bloc('neonRouge', [0, 0.1, 0], [0.2, 0.2, 0.2])
    }, NUMERO + 60)).slice(0, 2)
    this.ampoules = (['x', 'z'] as const).flatMap((axe, a) =>
      COULEURS.map((couleur, n) => {
        const forme = carrosser(({ bloc }) => {
          for (const { x, z, cap } of feux.filter(({ rue }) => rue === axe)) {
            const [sin, cos] = [Math.sin(enRadians(cap)), Math.cos(enRadians(cap))]
            const plat = 0.06 + 0.2 * Math.abs(cos)
            bloc(NEONS[couleur], [x + sin * DEVANT, ampoules[n]!, z + cos * DEVANT], [plat, 0.26, 0.32 - plat])
          }
        }, NUMERO + (a * 3 + n) * 4)
        return { rue: axe, couleur, objets: loge.porter(forme).slice(0, 2) }
      }),
    )
  }

  get phares(): readonly Phare[] {
    return this.voitures.phares
  }

  avancer(vue: Vue, oeil: THREE.Vector3, part: number, dt: number): void {
    const { rue } = this
    this.voitures.placer(rue, part)
    this.passants.avancer(rue, vue, oeil, part, dt)
    const { victime, engagee } = rue.agression
    this.temps += dt
    for (const objet of this.alerte) {
      objet.visible = victime !== null && !engagee
      if (!victime) continue
      objet.position.set(victime.x, victime.y + 2.5 + Math.abs(Math.sin(this.temps * 4)) * 0.18, victime.z)
      objet.rotation.y = Math.atan2(oeil.x - victime.x, oeil.z - victime.z)
      objet.updateMatrixWorld()
    }
    for (const { rue: axe, couleur, objets } of this.ampoules) for (const objet of objets) objet.visible = rue.eveillee && rue.feux.couleur(axe) === couleur
  }
}
