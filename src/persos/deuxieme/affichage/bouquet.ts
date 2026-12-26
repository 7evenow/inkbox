import * as THREE from 'three'
import { hasard, melanger } from '../../../commun/maths'
import { A_BOUT_PORTANT, AU_RAS, DU_CRATERE, type Gerbes } from './gerbes'
import type { Paumes } from './paumes'
import type { VueDuDeuxieme } from './vue'

/** Des anneaux s'ouvrent l'un après l'autre devant sa paume : à quelle distance, et leur rayon, en mètres. Chacun naît tant de secondes après celui d'avant. */
const ANNEAUX = [[0.6, 0.8], [1.9, 1.4], [3.8, 2], [6.2, 2.5]] as const
const L_UN_APRES_L_AUTRE = 0.03
/** Autant de traits filent autour. Et le sol brûle sous leur passage à ces distances-là, en mètres. */
const [TRAITS, BRULE] = [18, [0.8, 2.6, 4.6]] as const
/** Tout revient dans sa paume : une étincelle tous les tant, en secondes, du début à la fin, qui part de cette distance, en mètres, et qui met ce temps-là, en secondes. */
const [UNE_TOUTES_LES, DE_LOIN, REVIENT] = [[0.011, 0.004], [0.7, 1.9], [0.07, 0.13]] as const
/** L'étoile qui grandit dans sa paume, en mètres. */
const DANS_SA_PAUME = [0.25, 1.15] as const
const BAS = new THREE.Vector3(0, -1, 0)
const HAUT = new THREE.Vector3(0, 1, 0)

/** Le bouquet final : les explosions de ses coups de grâce, plus grosses que toutes les autres. */
export class Bouquet {
  private avantUne = 0
  private readonly tirage = hasard(101)

  /** `luire` : la lumière que ça jette sur la ville. */
  constructor(
    private readonly gerbes: Gerbes,
    private readonly paumes: Paumes,
    private readonly luire: (ou: THREE.Vector3, portee: number, force: number, duree: number) => void,
  ) {}

  /** À bout portant, tout part droit devant : une étoile immense, des anneaux qui filent, et le sol qui brûle dessous. */
  tirer(main: number, souffle: THREE.Vector3): void {
    const { gerbes } = this
    this.paumes.trouver(main, OU).addScaledVector(souffle, 0.3)
    gerbes.jaillir(A_BOUT_PORTANT, OU, souffle, 1.25)
    ANNEAUX.forEach(([loin, rayon], i) => gerbes.etoiles.cercler(LA.copy(OU).addScaledVector(souffle, loin), souffle, rayon, 0.3, { retard: i * L_UN_APRES_L_AUTRE }))
    COTE.set(souffle.z, 0, -souffle.x)
    if (COTE.lengthSq() < 0.01) COTE.set(1, 0, 0)
    COTE.normalize()
    TRAVERS.crossVectors(souffle, COTE)
    for (let i = 0; i < TRAITS; i++) {
      const [angle, loin] = [(i / TRAITS) * Math.PI * 2, this.entre(0.35, 1.5)]
      LA.copy(OU).addScaledVector(COTE, Math.cos(angle) * loin).addScaledVector(TRAVERS, Math.sin(angle) * loin).addScaledVector(souffle, this.entre(0, 2.5))
      gerbes.rayons.naitre(LA, VERS.copy(souffle).multiplyScalar(this.entre(4, 9)), this.entre(0.16, 0.3), this.entre(0.03, 0.08))
    }
    if (souffle.y > -0.7) for (const loin of BRULE) gerbes.frapper(LA.copy(OU).addScaledVector(souffle, loin), BAS, 1.7, 12)
    gerbes.frapper(OU, souffle, 2, 18)
    this.luire(LA.copy(OU).addScaledVector(souffle, 0.8), 20, 1.15, 0.6)
  }

  /** Là où il s'écrase, le sol s'ouvre. */
  creuser(ou: THREE.Vector3, sol: number): void {
    const { gerbes } = this
    OU.copy(ou).setY(sol + 0.15)
    gerbes.jaillir(DU_CRATERE, OU, HAUT, 1.25)
    gerbes.jaillir(AU_RAS, OU, HAUT, 2.1)
    gerbes.frapper(LA.copy(OU).setY(sol + 0.4), BAS, 2.9, 40)
    this.luire(LA.setY(sol + 1.1), 20, 1.15, 0.6)
  }

  /** Avant de lâcher tout, tout revient dans ses paumes : des étincelles y tombent de partout, et l'étoile y grandit. */
  avancer({ scene }: VueDuDeuxieme, dt: number): void {
    if (!scene || scene.amasse <= 0) {
      this.avantUne = 0
      return
    }
    const { amasse, mains } = scene
    this.avantUne -= dt
    while (this.avantUne <= 0) {
      this.avantUne += melanger(...UNE_TOUTES_LES, amasse)
      for (const main of mains) {
        this.paumes.trouver(main, OU)
        VERS.set(this.entre(-1, 1), this.entre(-0.8, 1), this.entre(-1, 1)).normalize().multiplyScalar(this.entre(...DE_LOIN))
        this.gerbes.etoiles.naitre(LA.copy(OU).add(VERS), VERS.negate(), this.entre(0.1, 0.32), this.entre(...REVIENT), { penche: this.entre(-0.22, 0.22), large: 0.7, creux: 0.45 })
        if (this.tirage() < 0.34) this.gerbes.etoiles.naitre(OU, SUR_PLACE, melanger(...DANS_SA_PAUME, amasse) * this.entre(0.75, 1.2), 0.035, { penche: this.entre(-0.3, 0.3), large: 0.85, creux: 0.45 })
      }
    }
    for (const main of mains) this.luire(this.paumes.trouver(main, OU), 7, 0.25 + 0.6 * amasse, 0.05)
  }

  private entre(a: number, b: number): number {
    return melanger(a, b, this.tirage())
  }
}

const vecteur = () => new THREE.Vector3()
const [OU, LA, VERS, COTE, TRAVERS] = [vecteur(), vecteur(), vecteur(), vecteur(), vecteur()]
const SUR_PLACE = new THREE.Vector3()
