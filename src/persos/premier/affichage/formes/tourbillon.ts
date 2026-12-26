import * as THREE from 'three'
import type { Rendu } from '../../../../affichage/rendu'
import { hasard, melanger, palier } from '../../../../commun/maths'
import { Fibres } from './fibres'

/** Les rubans d'encre, et les points le long de chacun. */
const [RUBANS, ANNEAUX] = [16, 30]
/** Un entonnoir : son rayon au ras du sol, et ce qu'il gagne par mètre de haut, en mètres. */
const [RAYON, EVASE] = [1.05, 0.62]
/** Le plus haut ruban, en mètres, et combien de tours par seconde font les plus lents et les plus vifs. */
const [HAUT, TOURS] = [3.9, [2.6, 4.2]] as const
/** Quand il les jette, l'entonnoir s'ouvre d'autant. */
const S_OUVRE = 1.5

/** Le cyclone : des rubans d'encre qui tournent autour de lui, de plus en plus haut, puis s'ouvrent d'un coup. */
export class Tourbillon {
  private readonly fibres: Fibres
  private readonly points = Array.from({ length: ANNEAUX }, () => new THREE.Vector3())
  private readonly rubans: { haut: number; depart: number; long: number; vite: number; gros: number; onde: number }[]
  private temps = 0

  constructor(rendu: Rendu) {
    this.fibres = new Fibres(rendu, RUBANS, ANNEAUX, (n) => n % 5 === 2)
    const tirage = hasard(37)
    this.rubans = Array.from({ length: RUBANS }, (_, n) => ({
      haut: ((n + 0.8 * tirage()) / RUBANS) ** 1.15,
      depart: n * 2.4,
      long: melanger(1.5, 3.4, tirage()),
      vite: melanger(TOURS[0], TOURS[1], tirage()),
      gros: melanger(0.022, 0.06, tirage()),
      onde: tirage() * 6.3,
    }))
  }

  effacer(): void {
    this.temps = 0
    this.fibres.montrer(false)
  }

  /** `leve` : de 0 à 1, combien il est monté. `ouvre` : de 0 à 1, il se défait. */
  avancer(x: number, y: number, z: number, leve: number, ouvre: number, dt: number): void {
    if (leve <= 0 || ouvre >= 1) return this.effacer()
    this.temps += dt
    this.rubans.forEach(({ haut, depart, long, vite, gros, onde }, n) => {
      // Les plus hauts sortent les derniers.
      const la = palier(haut * 0.7, haut * 0.7 + 0.3, leve)
      const monte = HAUT * haut * melanger(0.35, 1, leve) + 0.08
      const tete = depart + this.temps * vite * Math.PI * 2
      this.points.forEach((point, a) => {
        const s = a / (ANNEAUX - 1)
        const angle = tete - long * (1 - s)
        const large = (RAYON + EVASE * monte + 0.16 * Math.sin(s * 5 + onde + this.temps * 6)) * (1 + S_OUVRE * ouvre) * melanger(1.12, 0.94, s)
        point.set(x + Math.sin(angle) * large, y + monte + 0.3 * (s - 0.5) + 0.08 * Math.sin(s * 7 + onde), z + Math.cos(angle) * large)
      })
      this.fibres.poser(n, this.points, (s) => gros * la * (1 - ouvre) * Math.sin(Math.PI * Math.min(1, 0.04 + s ** 1.7)) ** 0.7)
    })
    this.fibres.montrer(true)
  }
}
