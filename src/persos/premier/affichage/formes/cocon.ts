import * as THREE from 'three'
import type { Loge } from '../../../../affichage/loge'
import { borner, hasard, melanger, palier } from '../../../../commun/maths'
import { Fibres } from './fibres'

/** Les coulées d'encre qui l'enferment, et les points le long de chacune. */
const [BRINS, ANNEAUX, COTES] = [52, 40, 10]
/** Fermé sur lui : son rayon et sa hauteur, en mètres. Elles partent du sol à tant de fois ce rayon. */
const [RAYON, HAUTEUR, AU_SOL] = [0.92, 1.62, 2.1]
/** L'épaisseur d'une coulée, et le temps qu'elles mettent à voler en éclats. */
const [GROS, ECLATE] = [0.135, 0.42]

/** L'encre monte du sol en coulées qui s'enroulent et se referment sur lui, bat comme un cœur, puis vole en éclats. */
export class Cocon {
  private readonly fibres: Fibres
  private readonly brins: { angle: number; tour: number; depart: number; gros: number; haut: number; large: number }[]
  private readonly points = Array.from({ length: ANNEAUX }, () => new THREE.Vector3())
  private readonly ou = new THREE.Vector3()
  private temps = 0
  private monte = 0
  private dure = 1
  private battement = 0
  private eclats = Infinity
  private la = false

  constructor(loge: Loge) {
    this.fibres = new Fibres(loge, BRINS, ANNEAUX, (n) => n % 7 === 3, COTES)
    const tirage = hasard(57)
    // Inégales : presque droites ou enroulées, certaines à rebours, des filets et de grosses coulées.
    this.brins = Array.from({ length: BRINS }, (_, n) => ({
      angle: ((n + 0.8 * tirage()) / BRINS) * Math.PI * 2,
      tour: (n % 3 === 0 ? -1 : 1) * (0.25 + 0.95 * tirage()),
      depart: 0.3 * tirage(),
      gros: n % 5 === 0 ? 1.35 : 0.55 + 0.7 * tirage(),
      haut: 0.72 + 0.28 * ((n * 0.618) % 1),
      large: 0.88 + 0.24 * tirage(),
    }))
  }

  effacer(): void {
    this.la = false
    this.eclats = Infinity
    this.fibres.montrer(false)
  }

  /** Autour de `ou`, au sol, il se ferme en `duree` secondes. */
  monter(ou: THREE.Vector3, duree: number): void {
    this.ou.copy(ou)
    this.dure = duree
    this.monte = this.temps = this.battement = 0
    this.eclats = Infinity
    this.la = true
  }

  /** Un coup de cœur : il gonfle et retombe. */
  battre(): void {
    this.battement = 1
  }

  eclater(): void {
    if (this.la) this.eclats = 0
  }

  avancer(dt: number): void {
    if (!this.la) return
    this.temps += dt
    this.monte = Math.min(1, this.monte + dt / this.dure)
    this.battement = Math.max(0, this.battement - dt * 3.2)
    if (this.eclats !== Infinity) {
      this.eclats += dt
      if (this.eclats >= ECLATE) return this.effacer()
    }
    const vole = this.eclats === Infinity ? 0 : this.eclats / ECLATE
    const gonfle = 1 + 0.13 * Math.sin(Math.PI * this.battement) + 2.6 * (1 - (1 - vole) ** 2)
    this.brins.forEach(({ angle, tour, depart, gros, haut, large }, n) => {
      const pousse = palier(depart, depart + 0.7, this.monte)
      this.points.forEach((point, a) => {
        // En éclatant, chaque coulée se détache du sol et se ramasse en une larme qui file.
        const s = melanger(0.72 * vole ** 0.5, 1, a / (ANNEAUX - 1)) * pousse
        // Du sol, loin de lui, puis le long d'une coque qui se referme au-dessus de sa tête.
        const pied = 1 - palier(0, 0.22, s)
        const coque = Math.sin(Math.PI * borner(0.14 + 0.86 * s, 0, 1)) ** 0.65
        const rayon = RAYON * large * melanger(coque, AU_SOL, pied ** 2) * gonfle + 0.06 * Math.sin(s * 11 - this.temps * 5 + n * 2.3)
        const ici = angle + tour * s * Math.PI + this.temps * (0.5 + 2.4 * vole)
        const h = 0.02 + HAUTEUR * haut * palier(0.08, 1, s) * (1 + 0.5 * vole)
        point.set(this.ou.x + Math.sin(ici) * rayon, this.ou.y + h, this.ou.z + Math.cos(ici) * rayon)
      })
      // Elle sort de la flaque en filet, et n'épaissit qu'en s'allongeant.
      const epais = GROS * gros * (1 - vole) * palier(0, 0.45, pousse)
      this.fibres.poser(n, this.points, (s) => {
        const coule = 0.82 + 0.3 * Math.max(0, Math.sin(s * 5 + this.temps * 6 + n * 1.7)) ** 2
        const goutte = vole > 0 ? Math.sin(Math.PI * borner(0.04 + 0.92 * s, 0, 1)) ** 0.6 : 0.25 + 0.75 * palier(0, 0.25, s)
        return epais * (1 - 0.7 * s ** 3) * coule * goutte
      })
    })
    this.fibres.montrer(true)
  }
}
