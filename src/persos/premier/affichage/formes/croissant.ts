import * as THREE from 'three'
import type { Rendu } from '../../../../affichage/rendu'
import { hasard, palier } from '../../../../commun/maths'
import type { Onde } from '../../simulation/combat/ondes'
import { Fibres } from './fibres'
import { Tranchants } from './tranchants'

/** Il vole à cette hauteur au-dessus du sol, en mètres, penché du côté où la lame est partie, en radians. */
const [HAUTEUR, PENCHE] = [1.05, 0.42]
/** Pour un mètre de chaque côté : de combien sa pointe est en avant, sa largeur au milieu, et son épaisseur. */
const [BOMBE, LARGE, EPAIS] = [0.78, 0.44, 0.045]
/** Il s'ouvre en ce temps, en secondes, et s'amincit sur ses derniers mètres. */
const [OUVRE, MEURT] = [0.09, 3.2]
/** L'encre qui traîne derrière lui : les filets, les points le long de chacun, et leur longueur, en mètres. */
const [FILETS, ANNEAUX, TRAINE] = [10, 14, 2.6]

/** Un croissant d'encre au fil clair, qui file à plat droit devant lui. */
export class Croissant {
  private readonly lame: Tranchants
  private readonly fibres: Fibres
  private readonly filets: { part: number; long: number; onde: number; gros: number }[]
  private readonly points = Array.from({ length: ANNEAUX }, () => new THREE.Vector3())
  /** Son milieu, là où il en est. */
  readonly ou = new THREE.Vector3()
  onde: Onde | null = null
  private age = 0

  constructor(rendu: Rendu) {
    this.lame = new Tranchants(rendu, 1, 45)
    this.fibres = new Fibres(rendu, FILETS, ANNEAUX, (n) => n % 4 === 1)
    const tirage = hasard(23)
    this.filets = Array.from({ length: FILETS }, (_, n) => ({ part: ((n + 0.5) / FILETS) * 1.7 - 0.85, long: 0.45 + 0.55 * tirage(), onde: tirage() * 6.3, gros: 0.022 + 0.03 * tirage() }))
  }

  partir(onde: Onde): void {
    this.onde = onde
    this.age = 0
  }

  effacer(): void {
    this.onde = null
    this.lame.effacer()
    this.fibres.montrer(false)
  }

  /** `fait` : le chemin qu'il a parcouru, en mètres. */
  avancer(fait: number, dt: number): void {
    if (!this.onde) return
    this.age += dt
    const { x, y, z, dx, dz, large, loin, pleine } = this.onde
    const reste = palier(0, MEURT, loin - fait)
    const envergure = large * (0.35 + 0.65 * palier(0, OUVRE, this.age)) * (0.55 + 0.45 * reste)
    this.ou.set(x + dx * fait, y + HAUTEUR, z + dz * fait)
    DEVANT.set(dx, 0, dz)
    // Sa gauche, plus basse que sa droite : la lame est partie de sa hanche.
    const roule = PENCHE - 0.12 * palier(0, 0.5, this.age)
    GAUCHE.set(dz * Math.cos(roule), -Math.sin(roule), -dx * Math.cos(roule))
    DESSUS.crossVectors(DEVANT, GAUCHE)
    this.lame.poser(0, (part, { dos, fil, travers }) => {
      const cote = part * 2 - 1
      const plein = 1 - Math.abs(cote) ** 1.7
      this.bord(cote, envergure, fil)
      dos.copy(fil).addScaledVector(DEVANT, -envergure * LARGE * plein * (0.35 + 0.65 * reste))
      travers.copy(DESSUS).multiplyScalar(envergure * EPAIS * plein ** 0.5)
    })
    this.lame.montrer(pleine ? 1 : 0.96, (this.age * 3.2) % 1.6, dt)
    this.filets.forEach(({ part, long, onde, gros }, n) => {
      const traine = TRAINE * long * palier(0, 0.16, this.age) * (0.3 + 0.7 * reste)
      this.points.forEach((point, a) => {
        const s = a / (ANNEAUX - 1)
        const vague = Math.sin(s * 6 + onde - this.age * 26) * 0.09 * s
        this.bord(part * (1 - 0.18 * s), envergure, point)
        point.addScaledVector(DEVANT, -envergure * LARGE * 0.7 * (1 - Math.abs(part) ** 1.7) - traine * s).addScaledVector(DESSUS, vague).addScaledVector(GAUCHE, vague * 0.6)
      })
      this.fibres.poser(n, this.points, (s) => gros * Math.sin(Math.PI * (0.25 + 0.75 * s)) ** 0.8 * reste)
    })
    this.fibres.montrer(true)
  }

  /** Un point de son fil : `cote` va de -1, sa pointe de droite, à 1. */
  private bord(cote: number, envergure: number, vers: THREE.Vector3): THREE.Vector3 {
    return vers.copy(this.ou).addScaledVector(GAUCHE, envergure * cote).addScaledVector(DEVANT, envergure * BOMBE * (1 - Math.abs(cote) ** 2.1) - envergure * BOMBE * 0.6)
  }
}

const vecteur = () => new THREE.Vector3()
const [DEVANT, GAUCHE, DESSUS] = [vecteur(), vecteur(), vecteur()]
