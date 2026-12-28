import * as THREE from 'three'
import type { Loge } from '../../../../affichage/loge'
import { hasard, melanger, palier } from '../../../../commun/maths'
import type { Onde } from '../../simulation/combat/ondes'
import { Tranchants } from './tranchants'

/** Les lames d'une rangée, au plus, et l'écart entre deux, en mètres. */
const [LAMES, ECART] = [18, 0.62]
/** Chacune crève le sol en ce temps, y reste, puis s'y enfonce. En secondes. */
const [SORT, RESTE, RENTRE] = [0.05, 0.34, 0.2]
/** À peine sortie, elle vibre, à cette vitesse et de cette part de sa taille. */
const [TREMBLE, FREMIT] = [62, 0.07]
/** La première et la dernière, en mètres. Chargées à fond, elles sont plus grandes de cette part. */
const [PETITE, GRANDE, A_FOND] = [1.15, 2.15, 0.35]
/** Pour un mètre de haut : sa largeur au sol, son épaisseur, et de combien sa pointe part en avant. */
const [LARGE, EPAIS, COURBE] = [0.3, 0.05, 0.42]
/** Le sol fendu en deux : l'écart entre deux paires, celui des deux bords au plus près puis au plus loin, et la plus haute. En mètres. */
const FENTE = { ecart: 0.72, bords: [0.5, 0.95], haut: 1.9 } as const

/** D'où elles partent, vers où, et jusqu'à quelle distance. */
export type Depart = Pick<Onde, 'x' | 'y' | 'z' | 'dx' | 'dz' | 'loin' | 'large' | 'pleine' | 'fait'> & { readonly taille?: number }

interface Lame {
  /** À quelle distance du départ elle sort, et de combien sur le côté, en mètres. */
  loin: number
  cote: number
  haut: number
  /** Elle est tournée de cet angle, et penche sur le côté de cet autre, en radians. */
  tourne: number
  penche: number
  /** Le sol à cet endroit, et le temps depuis qu'elle l'a crevé. Négatif : pas encore. */
  sol: number
  age: number
}

/** Une rangée de lames qui sortent du sol l'une après l'autre, droit devant lui. */
export class Geyser {
  private readonly tranchants: Tranchants
  private readonly tirage = hasard(37)
  private lames: Lame[] = []
  onde: Depart | null = null
  private temps = 0

  constructor(loge: Loge) {
    this.tranchants = new Tranchants(loge, LAMES, 13)
  }

  partir(onde: Depart): void {
    this.onde = onde
    const depart = onde.fait
    const nombre = Math.min(LAMES, Math.round((onde.loin - depart) / ECART))
    this.lames = Array.from({ length: nombre }, (_, n) => {
      const cote = n % 2 ? 1 : -1
      return {
        loin: melanger(depart, onde.loin, (n + 0.6) / nombre),
        cote: cote * onde.large * this.entre(0.05, 0.42),
        haut: melanger(PETITE, GRANDE, (n / nombre) ** 0.8) * this.entre(0.85, 1.15) * (onde.pleine ? 1 + A_FOND : 1) * (onde.taille ?? 1),
        tourne: this.entre(-0.35, 0.35),
        penche: cote * this.entre(0.12, 0.42),
        sol: onde.y,
        age: -1,
      }
    })
  }

  /** Le sol s'ouvre en deux : elles sortent par paires, et se courbent vers le dehors. */
  fendre(onde: Depart): void {
    this.onde = onde
    const paires = Math.min(LAMES / 2, Math.round((onde.loin - onde.fait) / FENTE.ecart))
    this.lames = Array.from({ length: paires * 2 }, (_, n) => {
      const [cote, part] = [n % 2 ? 1 : -1, (Math.floor(n / 2) + 0.5) / paires]
      return {
        loin: melanger(onde.fait, onde.loin, part) + this.entre(-0.12, 0.12),
        cote: cote * onde.large * melanger(FENTE.bords[0], FENTE.bords[1], part) * this.entre(0.9, 1.15),
        haut: onde.large * FENTE.haut * Math.sin(Math.PI * (0.22 + 0.6 * part)) * this.entre(0.85, 1.15) * (onde.pleine ? 1 : 0.62),
        // Son fil regarde dehors, et un peu devant.
        tourne: cote * this.entre(0.95, 1.3),
        penche: this.entre(-0.18, 0.18),
        sol: onde.y,
        age: -1,
      }
    })
  }

  effacer(): void {
    this.onde = null
    this.lames = []
    this.tranchants.effacer()
  }

  /** `fait` : jusqu'où le sol s'est ouvert, en mètres. Null : il ne s'ouvre plus. `crever` : une lame sort ici ; renvoie la hauteur du sol. */
  avancer(fait: number | null, crever: (x: number, z: number, haut: number) => number, dt: number): void {
    if (!this.onde) return
    const { x, z, dx, dz, pleine } = this.onde
    let vivantes = 0
    this.lames.forEach((lame, n) => {
      const [px, pz] = [x + dx * lame.loin + dz * lame.cote, z + dz * lame.loin - dx * lame.cote]
      if (lame.age < 0 && fait !== null && fait >= lame.loin) {
        lame.age = 0
        lame.sol = crever(px, pz, lame.haut)
      } else if (lame.age >= 0) lame.age += dt
      if (lame.age < 0 || lame.age > SORT + RESTE + RENTRE) return this.tranchants.cacher(n)
      vivantes++
      this.dresser(n, lame, px, pz)
    })
    for (let n = this.lames.length; n < LAMES; n++) this.tranchants.cacher(n)
    if (fait === null && vivantes === 0) return this.effacer()
    this.temps += dt
    this.tranchants.montrer(pleine ? 1 : 0.96, (this.temps * 2.4) % 1.5, dt)
  }

  private dresser(n: number, { haut, tourne, penche, sol, age }: Lame, x: number, z: number): void {
    const { dx, dz } = this.onde!
    const sorti = palier(0, SORT, age) * (1 + FREMIT * Math.sin(age * TREMBLE) * Math.exp(-age * 12))
    const rentre = palier(SORT + RESTE, SORT + RESTE + RENTRE, age) ** 1.6
    const long = haut * sorti
    // Devant elle, tournée d'un peu, et sur le côté.
    const [sin, cos] = [Math.sin(tourne), Math.cos(tourne)]
    DEVANT.set(dx * cos + dz * sin, 0, dz * cos - dx * sin)
    COTE.set(DEVANT.z * Math.cos(penche), Math.sin(penche), -DEVANT.x * Math.cos(penche))
    MONTE.crossVectors(DEVANT, COTE)
    this.tranchants.poser(n, (part, { dos, fil, travers }) => {
      const large = LARGE * haut * (1 - part) ** 0.72 * (1 + 0.35 * Math.sin(Math.PI * part)) * palier(0, 0.3, sorti)
      MILIEU.set(x, sol - 0.06 - haut * 1.05 * rentre, z).addScaledVector(MONTE, long * part).addScaledVector(DEVANT, COURBE * haut * part * part * sorti)
      dos.copy(MILIEU).addScaledVector(DEVANT, -large * 0.55)
      fil.copy(MILIEU).addScaledVector(DEVANT, large * 0.45)
      travers.copy(COTE).multiplyScalar(EPAIS * haut * (1 - part) ** 0.6)
    })
  }

  private entre(min: number, max: number): number {
    return min + (max - min) * this.tirage()
  }
}

const vecteur = () => new THREE.Vector3()
const [DEVANT, COTE, MONTE, MILIEU] = [vecteur(), vecteur(), vecteur(), vecteur()]
