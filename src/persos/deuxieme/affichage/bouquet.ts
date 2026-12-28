import * as THREE from 'three'
import { hasard, melanger } from '../../../commun/maths'
import { A_BOUT_PORTANT, AU_RAS, DU_CIEL, DU_CRATERE, type Gerbes, PETITE } from './gerbes'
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
/** Dans le ciel : sa taille, en mètres, et à quelle vitesse tout retombe, en m/s. D'autres, plus petites, éclatent encore autour, à ces moments-là, en secondes, et jusqu'à cette distance, en mètres. */
const [IMMENSE, RETOMBE, ENCORE, AUTOUR] = [2.3, new THREE.Vector3(0, -1.8, 0), [0.14, 0.22, 0.3, 0.38, 0.47, 0.58, 0.7], [3, 6]] as const
/** Celui qui monte perd une étincelle tous les tant, en secondes. */
const UNE_ETINCELLE = 0.007
const BAS = new THREE.Vector3(0, -1, 0)
const HAUT = new THREE.Vector3(0, 1, 0)

/** Le bouquet final : les explosions de ses coups de grâce, plus grosses que toutes les autres. */
export class Bouquet {
  private avantUne = 0
  private avantUneAutre = 0
  /** Celles qui éclateront encore dans le ciel : dans combien de temps, et où. */
  private readonly encore: { dans: number; ou: THREE.Vector3 }[] = []
  private readonly tirage = hasard(101)

  /** `luire` : la lumière que ça jette sur la ville, et qui s'éteint peu à peu. `allumer` : celle qui suit quelque chose, à redemander à chaque image. */
  constructor(
    private readonly gerbes: Gerbes,
    private readonly paumes: Paumes,
    private readonly luire: (ou: THREE.Vector3, portee: number, force: number, duree: number) => void,
    private readonly allumer: (ou: THREE.Vector3, portee: number, force: number) => void,
  ) {}

  /** À bout portant, tout part de là, droit devant : une étoile immense, des anneaux qui filent, et le sol qui brûle dessous. `echelle` : 1 pour son coup de grâce, moins pour le même en plus petit. */
  tirer(la: THREE.Vector3, souffle: THREE.Vector3, echelle = 1): void {
    const { gerbes } = this
    OU.copy(la).addScaledVector(souffle, 0.3 * echelle)
    gerbes.jaillir(A_BOUT_PORTANT, OU, souffle, 1.25 * echelle)
    ANNEAUX.forEach(([loin, rayon], i) => gerbes.etoiles.cercler(LA.copy(OU).addScaledVector(souffle, loin * echelle), souffle, rayon * echelle, 0.3, { retard: i * L_UN_APRES_L_AUTRE }))
    COTE.set(souffle.z, 0, -souffle.x)
    if (COTE.lengthSq() < 0.01) COTE.set(1, 0, 0)
    COTE.normalize()
    TRAVERS.crossVectors(souffle, COTE)
    for (let i = 0; i < TRAITS; i++) {
      const [angle, loin] = [(i / TRAITS) * Math.PI * 2, this.entre(0.35, 1.5) * echelle]
      LA.copy(OU).addScaledVector(COTE, Math.cos(angle) * loin).addScaledVector(TRAVERS, Math.sin(angle) * loin).addScaledVector(souffle, this.entre(0, 2.5) * echelle)
      gerbes.rayons.naitre(LA, VERS.copy(souffle).multiplyScalar(this.entre(4, 9) * echelle), this.entre(0.16, 0.3), this.entre(0.03, 0.08) * echelle)
    }
    if (souffle.y > -0.7) for (const loin of BRULE) gerbes.frapper(LA.copy(OU).addScaledVector(souffle, loin * echelle), BAS, 1.7 * echelle, 12)
    gerbes.frapper(OU, souffle, 2 * echelle, 18)
    this.luire(LA.copy(OU).addScaledVector(souffle, 0.8), 20 * echelle, 1.15, 0.6)
  }

  /** Là où il s'écrase, le sol s'ouvre. */
  creuser(ou: THREE.Vector3): void {
    const { gerbes } = this
    const sol = ou.y
    OU.copy(ou).setY(sol + 0.15)
    gerbes.jaillir(DU_CRATERE, OU, HAUT, 1.25)
    gerbes.jaillir(AU_RAS, OU, HAUT, 2.1)
    gerbes.frapper(LA.copy(OU).setY(sol + 0.4), BAS, 2.9, 40)
    this.luire(LA.setY(sol + 1.1), 20, 1.15, 0.6)
  }

  /** Il éclate dans le ciel, comme un feu d'artifice, et toute la rue s'éclaire. */
  eclore(ou: THREE.Vector3): void {
    OU.copy(ou).setY(ou.y + 0.9)
    this.gerbes.jaillir(DU_CIEL, OU, HAUT, IMMENSE, RETOMBE)
    for (const dans of ENCORE) this.encore.push({ dans, ou: this.vers(VERS).multiplyScalar(this.entre(...AUTOUR)).add(OU).clone() })
    this.luire(OU, 36, 1.1, 0.9)
  }

  oublier(): void {
    this.encore.length = 0
  }

  avancer(vue: VueDuDeuxieme, dt: number): void {
    this.scintiller(dt)
    this.monter(vue, dt)
    this.amasser(vue, dt)
  }

  private scintiller(dt: number): void {
    for (const une of this.encore) une.dans -= dt
    for (let une = this.encore[0]; une && une.dans <= 0; une = this.encore[0]) {
      this.gerbes.jaillir(PETITE, une.ou, HAUT, this.entre(1.5, 2.5), RETOMBE)
      this.luire(une.ou, 20, 0.5, 0.25)
      this.encore.shift()
    }
  }

  /** Il monte : des étincelles tombent derrière lui. */
  private monter({ scene }: VueDuDeuxieme, dt: number): void {
    if (!scene?.fusee) return
    const { x, y, z } = scene.lui
    this.avantUneAutre -= dt
    while (this.avantUneAutre <= 0) {
      this.avantUneAutre += UNE_ETINCELLE
      this.vers(VERS).multiplyScalar(this.entre(0.05, 0.4))
      this.gerbes.etoiles.naitre(LA.set(x, y + 0.7, z).add(VERS), VERS, this.entre(0.14, 0.5), this.entre(0.3, 0.75), { penche: this.entre(-0.3, 0.3), large: 0.75, creux: 0.45 }, { elan: RETOMBE })
    }
    this.allumer(LA.set(x, y + 0.7, z), 10, 0.85)
  }

  /** Une direction au hasard, de longueur 1. */
  private vers(ou: THREE.Vector3): THREE.Vector3 {
    return ou.set(this.entre(-1, 1), this.entre(-1, 1), this.entre(-1, 1)).normalize()
  }

  /** Avant de lâcher tout, tout revient dans ses paumes. */
  private amasser({ scene }: VueDuDeuxieme, dt: number): void {
    if (scene && scene.amasse > 0) this.recueillir(scene.mains, scene.amasse, dt)
  }

  /** Des étincelles tombent de partout dans ces paumes, et l'étoile y grandit. `amasse` : de 0 à 1. `grandeur` : 1 pour son coup de grâce. */
  recueillir(mains: readonly number[], amasse: number, dt: number, grandeur = 1): void {
    this.avantUne = Math.max(this.avantUne, -0.05) - dt
    while (this.avantUne <= 0) {
      this.avantUne += melanger(...UNE_TOUTES_LES, amasse)
      for (const main of mains) {
        this.paumes.trouver(main, OU)
        VERS.set(this.entre(-1, 1), this.entre(-0.8, 1), this.entre(-1, 1)).normalize().multiplyScalar(this.entre(...DE_LOIN) * grandeur)
        this.gerbes.etoiles.naitre(LA.copy(OU).add(VERS), VERS.negate(), this.entre(0.1, 0.32) * grandeur, this.entre(...REVIENT), { penche: this.entre(-0.22, 0.22), large: 0.7, creux: 0.45 })
        if (this.tirage() < 0.34) this.gerbes.etoiles.naitre(OU, SUR_PLACE, melanger(...DANS_SA_PAUME, amasse) * grandeur * this.entre(0.75, 1.2), 0.035, { penche: this.entre(-0.3, 0.3), large: 0.85, creux: 0.45 })
      }
    }
    for (const main of mains) this.allumer(this.paumes.trouver(main, OU), 7 * grandeur, (0.35 + 0.6 * amasse) / mains.length)
  }

  private entre(a: number, b: number): number {
    return melanger(a, b, this.tirage())
  }
}

const vecteur = () => new THREE.Vector3()
const [OU, LA, VERS, COTE, TRAVERS] = [vecteur(), vecteur(), vecteur(), vecteur(), vecteur()]
const SUR_PLACE = new THREE.Vector3()
