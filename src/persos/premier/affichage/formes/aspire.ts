import * as THREE from 'three'
import type { Rendu } from '../../../../affichage/rendu'
import { borner, hasard, melanger, palier } from '../../../../commun/maths'
import { Fibres } from './fibres'

/** Les filets d'encre, et les points le long de chacun. */
const [FILETS, ANNEAUX] = [14, 16]
/** Chacun prend cette part du chemin, et le refait tant de fois par seconde : à vide, puis à fond. */
const [LONG, VITE] = [0.42, [0.9, 2.1]] as const
/** Ils partent du sol à cette distance de lui, en mètres, et tournent autour de lui de cet angle, en radians. */
const [AUTOUR, TOURNE] = [[0.9, 1.75], 2.3] as const
/** Ils partent de sa lame plantée et rampent jusque-là, à vide puis à fond, en mètres. Tant d'entre eux vont devant lui, dans cet angle. Les autres font le tour, moins loin. */
const [RAMPE, DEVANT, OUVERTURE, DERRIERE] = [[0.4, 3.6], 8, 1.1, 0.46] as const

/** Tant qu'il charge, l'encre du sol monte en filets jusqu'à son arme. Ou elle descend dans le sol par sa lame, et y rampe devant lui. */
export class Aspire {
  private readonly fibres: Fibres
  private readonly filets: { angle: number; loin: number; depart: number; onde: number; gros: number; vers: number; long: number }[]
  private readonly points = Array.from({ length: ANNEAUX }, () => new THREE.Vector3())
  private temps = 0
  /** Où en sont les filets qui montent : de plus en plus vite. */
  private tour = 0

  constructor(rendu: Rendu) {
    this.fibres = new Fibres(rendu, FILETS, ANNEAUX, (n) => n % 4 === 1)
    const tirage = hasard(91)
    this.filets = Array.from({ length: FILETS }, (_, n) => ({
      angle: ((n + tirage() * 0.7) / FILETS) * Math.PI * 2,
      loin: melanger(AUTOUR[0], AUTOUR[1], tirage()),
      depart: (n * 0.618) % 1,
      onde: tirage() * 6.3,
      gros: 0.016 + 0.02 * tirage(),
      vers: n < DEVANT ? (n / (DEVANT - 1) - 0.5) * OUVERTURE : OUVERTURE / 2 + ((n - DEVANT + 0.6) / (FILETS - DEVANT)) * (Math.PI * 2 - OUVERTURE),
      long: (n < DEVANT ? 1 : DERRIERE) * (n % 3 === 1 ? 1 : 0.5 + 0.5 * tirage()),
    }))
  }

  effacer(): void {
    this.temps = this.tour = 0
    this.fibres.montrer(false)
  }

  /** Du sol, tout autour de lui, jusqu'à son arme. `charge` : de 0 à 1. */
  monter({ x, y, z }: THREE.Vector3, arme: THREE.Vector3, charge: number, dt: number): void {
    this.tour += melanger(VITE[0], VITE[1], charge) * dt
    this.filets.forEach(({ angle, loin, depart, gros }, n) => {
      const tete = ((this.tour + depart) % 1) * (1 + LONG)
      this.points.forEach((point, a) => {
        const u = borner(tete - LONG * (1 - a / (ANNEAUX - 1)), 0, 1)
        const [ici, large] = [angle + TOURNE * u, loin * (1 - u) ** 1.25]
        const vers = u ** 1.6
        point.set(melanger(x, arme.x, vers) + Math.sin(ici) * large, melanger(y + 0.03, arme.y, u ** 1.9), melanger(z, arme.z, vers) + Math.cos(ici) * large)
      })
      const present = palier(n / FILETS - 0.35, n / FILETS + 0.1, charge * 1.2)
      this.fibres.poser(n, this.points, (s) => gros * present * Math.sin(Math.PI * s) ** 0.7)
    })
    this.fibres.montrer(true)
  }

  /** Dans le sol, depuis sa lame : tout autour, et surtout droit devant lui. */
  ramper({ x, y, z }: THREE.Vector3, cap: number, charge: number, dt: number): void {
    this.temps += dt
    this.filets.forEach(({ vers, onde, gros, long }, n) => {
      const loin = melanger(RAMPE[0], RAMPE[1], palier(0, 1, charge)) * long
      const [sin, cos] = [Math.sin(cap + vers), Math.cos(cap + vers)]
      this.points.forEach((point, a) => {
        const s = a / (ANNEAUX - 1)
        // Elle serpente.
        const cote = (0.05 + 0.07 * loin) * Math.sin(s * 9 + onde) * s
        point.set(x + sin * loin * s + cos * cote, y + 0.02, z + cos * loin * s - sin * cote)
      })
      // L'encre y bat, de plus en plus fort.
      this.fibres.poser(n, this.points, (s) => 1.5 * gros * (1 - s) ** 0.55 * (1 + (0.25 + 0.45 * charge) * Math.sin(s * 13 - this.temps * 17 + onde)))
    })
    this.fibres.montrer(true)
  }
}
