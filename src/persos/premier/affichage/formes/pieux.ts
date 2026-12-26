import * as THREE from 'three'
import type { Rendu } from '../../../../affichage/rendu'
import { borner, hasard, palier } from '../../../../commun/maths'
import { Fibres } from './fibres'

/** Les pieux d'une salve, les fibres tressées de chacun, et les points le long de chacune. */
const [PIEUX, BRINS, ANNEAUX] = [16, 4, 18]
/** Ils percent le sol en ce temps, y restent, puis y rentrent. En secondes. */
const [SORT, RESTE, RENTRE] = [0.055, 0.3, 0.17]
/** À peine sortis, ils tremblent, à cette vitesse et de cette part de leur taille. */
const [TREMBLE, FREMIT] = [70, 0.05]
/** L'épaisseur de chacun au ras du sol, et celle de ses fibres, en mètres pour un mètre de haut. */
const [LARGE, GROS] = [0.055, 0.05]

interface Pieu {
  /** Où il sort, depuis le centre, par où il penche, de combien, et sa hauteur. En mètres et en radians. */
  x: number
  z: number
  vers: number
  penche: number
  haut: number
  /** Il sort un peu après les autres, en secondes. */
  retard: number
}

/** Ses tentacules ressortent du sol en pieux tressés : en bouquet sous quelqu'un, ou en couronne autour de lui. */
export class Pieux {
  private readonly fibres: Fibres
  private readonly tirage = hasard(73)
  private readonly points = Array.from({ length: ANNEAUX }, () => new THREE.Vector3())
  private readonly ou = new THREE.Vector3()
  private pieux: Pieu[] = []
  private age = Infinity

  constructor(rendu: Rendu) {
    this.fibres = new Fibres(rendu, PIEUX * BRINS, ANNEAUX, (n) => n % BRINS === 0)
  }

  effacer(): void {
    this.age = Infinity
    this.fibres.montrer(false)
  }

  /** Un grand au milieu, sous l'autre, et les autres qui s'écartent autour. */
  enBouquet(ou: THREE.Vector3): void {
    this.jaillir(ou, (n) => {
      if (n === 0) return { x: 0, z: 0, penche: 0.04, haut: 2.6, retard: 0 }
      const dedans = n < 6
      const vers = (n / (dedans ? 5 : PIEUX - 6)) * Math.PI * 2 + this.entre(-0.25, 0.25)
      const loin = dedans ? this.entre(0.16, 0.26) : this.entre(0.42, 0.62)
      return { vers, x: Math.sin(vers) * loin, z: Math.cos(vers) * loin, penche: dedans ? this.entre(0.16, 0.3) : this.entre(0.5, 0.85), haut: dedans ? this.entre(1.6, 2.2) : this.entre(0.7, 1.25), retard: dedans ? 0.012 : 0.03 }
    })
  }

  /** Tout autour, sur deux rangs, penchés vers dehors. Ceux qui sont entre lui et l'œil restent petits : ils ne doivent pas le cacher. */
  enCouronne(ou: THREE.Vector3, oeil: THREE.Vector3): void {
    const devant = Math.atan2(oeil.x - ou.x, oeil.z - ou.z)
    this.jaillir(ou, (n) => {
      const dehors = n % 2 === 1
      const vers = devant + ((n + 0.5) / PIEUX) * Math.PI * 2 + this.entre(-0.1, 0.1)
      const loin = dehors ? this.entre(2.6, 3.3) : this.entre(1.35, 1.7)
      const cache = n === 0 || n === PIEUX - 1
      return { vers, x: Math.sin(vers) * loin, z: Math.cos(vers) * loin, penche: this.entre(0.3, 0.55), haut: (dehors ? this.entre(1.9, 2.5) : this.entre(1.2, 1.7)) * (cache ? 0.45 : 1), retard: loin * 0.02 }
    })
  }

  avancer(dt: number): void {
    if (this.age === Infinity) return
    this.age += dt
    if (this.age > SORT + RESTE + RENTRE + 0.1) return this.effacer()
    this.pieux.forEach((pieu, n) => this.dresser(pieu, n))
    this.fibres.montrer(true)
  }

  private jaillir(ou: THREE.Vector3, pieu: (n: number) => Omit<Pieu, 'vers'> & { vers?: number }): void {
    this.ou.copy(ou)
    this.age = 0
    this.pieux = Array.from({ length: PIEUX }, (_, n) => ({ vers: 0, ...pieu(n) }))
  }

  private entre(min: number, max: number): number {
    return min + (max - min) * this.tirage()
  }

  private dresser({ x, z, vers, penche, haut, retard }: Pieu, n: number): void {
    const age = this.age - retard
    const sorti = palier(0, SORT, age)
    const rentre = palier(SORT + RESTE, SORT + RESTE + RENTRE, age) ** 2
    const fremit = 1 + FREMIT * Math.sin(age * TREMBLE) * Math.exp(-age * 14) * sorti
    const long = haut * sorti * (1 - rentre) * fremit
    const [ux, uz] = [Math.sin(vers), Math.cos(vers)]
    for (let brin = 0; brin < BRINS; brin++) {
      const angle = (brin / BRINS) * Math.PI * 2 + n
      // Ils se tressent jusqu'à une seule pointe. Rentrés ou pas encore sortis, ils n'ont pas d'épaisseur.
      this.points.forEach((point, a) => {
        const s = a / (ANNEAUX - 1)
        const loin = long * s
        // Penché dès le sol, il se redresse un peu vers la pointe, comme une griffe.
        const incline = penche * (1 - 0.35 * s)
        const ecart = LARGE * haut * (1 - s) ** 0.8 * borner(long * 3, 0, 1)
        const tourne = angle + s * 5
        const [cote, devant] = [Math.cos(tourne) * ecart, Math.sin(tourne) * ecart]
        point.set(
          this.ou.x + x + ux * (Math.sin(incline) * loin + devant) + uz * cote,
          this.ou.y - 0.05 + Math.cos(incline) * loin,
          this.ou.z + z + uz * (Math.sin(incline) * loin + devant) - ux * cote,
        )
      })
      this.fibres.poser(n * BRINS + brin, this.points, (s) => GROS * haut ** 0.5 * (1 - s) ** 0.7 * borner(long * 3, 0, 1))
    }
  }
}
