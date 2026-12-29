import { palier } from '../commun/maths'
import type { Evenement } from '../simulation/evenements'
import { DEMI_RAME, type Metro } from '../simulation/metro'
import type { Rue } from '../simulation/rue/rue'
import type { Boucle } from './atelier'
import type { Son } from './son'

/** On n'entend plus rien d'une voiture à cette distance, en mètres. */
const PORTEE = 38

/** Celui qui écoute : l'œil de la caméra. `matrixWorld` dit où est sa droite. */
interface Oreille {
  readonly position: { x: number; y: number; z: number }
  readonly matrixWorld: { elements: ArrayLike<number> }
}

/** Le bruit de la rue : la pluie, les voitures qui passent sur le sol mouillé, et leurs klaxons. */
export class BruitsDeRue {
  private pluie: Boucle | null = null
  private pneus: Boucle | null = null
  private moteur: Boucle | null = null
  private rails: Boucle | null = null

  constructor(private readonly son: Son) {}

  reagir(evenement: Evenement, oreille: Oreille): void {
    if (evenement.nom === 'klaxon') this.klaxonner(evenement, oreille)
    else if (evenement.nom === 'agression') this.crier(evenement, oreille)
    else if (evenement.nom === 'vol') this.crier(evenement, oreille)
    else if (evenement.nom === 'vitrine') this.briser(evenement, oreille)
    else if (evenement.nom === 'alarme') this.sonner(evenement, oreille)
    else if (evenement.nom === 'fracas') this.cogner(evenement, oreille)
    else if (evenement.nom === 'crissement') this.crisser(evenement, oreille)
    else if (evenement.nom === 'miaou') this.miauler(evenement, oreille)
    else if (evenement.nom === 'attrapé') this.attraper()
    else if (evenement.nom === 'libéré') this.feter()
    else if (evenement.nom === 'secouru') this.remercier()
  }

  private klaxonner({ x, z }: { x: number; z: number }, oreille: Oreille): void {
    const { atelier } = this.son
    const [loin, cote] = placer(x, z, oreille)
    const force = 0.16 * palier(PORTEE, 4, loin)
    if (!atelier || force <= 0) return
    // Deux notes tenues, un petit coup puis un long.
    for (const [retard, duree] of [[0, 0.13], [0.2, 0.42]] as const) {
      for (const de of [392, 494]) atelier.note({ de, duree, force, retard, onde: 'sawtooth' })
      atelier.souffle({ de: 900, vers: 700, duree, force: force * 0.6, retard, cote })
    }
  }

  /** Un cri, puis des bruits de lutte : on sait de quel côté aller. */
  private crier({ x, z }: { x: number; z: number }, oreille: Oreille): void {
    const { atelier } = this.son
    if (!atelier) return
    const [loin, cote] = placer(x, z, oreille)
    const force = 0.1 + 0.2 * palier(60, 8, loin)
    for (const [retard, duree] of [[0, 0.32], [0.42, 0.5]] as const) {
      atelier.note({ de: 640, vers: 880, duree: duree * 0.4, force, retard, onde: 'triangle' })
      atelier.note({ de: 880, vers: 520, duree: duree * 0.7, force, retard: retard + duree * 0.35, onde: 'triangle' })
      atelier.souffle({ de: 1500, vers: 1000, duree, force: force * 1.6, retard, finesse: 3, cote })
    }
  }

  /** Une vitre tombe en morceaux : un choc sec, puis des éclats qui tintent. */
  private briser({ x, z }: { x: number; z: number }, oreille: Oreille): void {
    const { atelier } = this.son
    if (!atelier) return
    const [loin, cote] = placer(x, z, oreille)
    const force = 0.08 + 0.22 * palier(70, 8, loin)
    atelier.souffle({ de: 5200, vers: 2600, duree: 0.34, force: force * 1.5, cote })
    ;[3100, 4200, 2700, 3700, 4900].forEach((de, n) => atelier.note({ de, duree: 0.09, force: force * 0.3, retard: 0.06 + n * 0.07, onde: 'triangle' }))
  }

  /** Des objets s'entrechoquent : un coup sourd, puis ce qui retombe. */
  private cogner({ x, z, force: combien }: { x: number; z: number; force: number }, oreille: Oreille): void {
    const { atelier } = this.son
    const [loin, cote] = placer(x, z, oreille)
    const force = (0.08 + 0.2 * combien) * palier(PORTEE, 4, loin)
    if (!atelier || force <= 0) return
    atelier.note({ de: 130, vers: 52, duree: 0.16, force, onde: 'triangle' })
    atelier.souffle({ de: 900, vers: 260, duree: 0.2 + 0.16 * combien, force: force * 1.2, cote })
    if (combien > 0.6) for (const retard of [0.16, 0.27, 0.42]) atelier.souffle({ de: 620, vers: 240, duree: 0.09, force: force * 0.5, retard, cote })
  }

  /** De la gomme sur l'asphalte mouillé : un cri aigu qui descend. */
  private crisser({ x, z }: { x: number; z: number }, oreille: Oreille): void {
    const { atelier } = this.son
    const [loin, cote] = placer(x, z, oreille)
    const force = 0.2 * palier(80, 6, loin)
    if (!atelier || force <= 0) return
    atelier.souffle({ de: 2300, vers: 1500, duree: 0.7, force, finesse: 9, cote })
    atelier.souffle({ de: 1250, vers: 820, duree: 0.6, force: force * 0.7, finesse: 7, cote })
  }

  /** L'alarme d'une boutique : deux tons, qu'on entend de plus en plus fort en approchant. */
  private sonner({ x, z }: { x: number; z: number }, oreille: Oreille): void {
    const force = 0.012 + 0.05 * palier(75, 6, placer(x, z, oreille)[0])
    ;[988, 740].forEach((de, n) => this.son.atelier?.note({ de, duree: 0.42, force, retard: n * 0.5, onde: 'square' }))
  }

  /** Une plainte qui monte, puis retombe. */
  private miauler({ x, z }: { x: number; z: number }, oreille: Oreille): void {
    const { atelier } = this.son
    const force = 0.05 + 0.15 * palier(45, 5, placer(x, z, oreille)[0])
    atelier?.note({ de: 620, vers: 980, duree: 0.2, force, onde: 'triangle' })
    atelier?.note({ de: 980, vers: 560, duree: 0.42, force, onde: 'triangle', retard: 0.15 })
  }

  /** Il le tient : deux notes vives. */
  private attraper(): void {
    ;[587, 880].forEach((de, n) => this.son.atelier?.note({ de, duree: 0.14, force: 0.12, retard: 0.08 * n, onde: 'triangle' }))
  }

  /** Un coin de rue est libre : la même joie, en plus grand. */
  private feter(): void {
    ;[392, 523, 659, 784, 1047].forEach((de, n) => this.son.atelier?.note({ de, duree: n === 4 ? 0.7 : 0.3, force: 0.13, retard: 0.13 * n, onde: 'triangle' }))
    ;[262, 330].forEach((de) => this.son.atelier?.note({ de, duree: 0.8, force: 0.08, retard: 0.52, onde: 'triangle' }))
  }

  /** Il est tiré d'affaire : trois notes claires. */
  private remercier(): void {
    ;[523, 659, 784].forEach((de, n) => this.son.atelier?.note({ de, duree: 0.26, force: 0.12, retard: 0.12 * n, onde: 'triangle' }))
  }

  /** `nuit` et `averse` : de 0 à 1. */
  suivre({ voitures: { toutes }, eveillee }: Rue, oreille: Oreille, nuit: number, averse: number): void {
    const { atelier } = this.son
    if (!atelier) return
    this.pluie ??= atelier.boucle(0.35)
    this.pneus ??= atelier.boucle(0.6)
    this.moteur ??= atelier.boucle(2.5)
    // Sous terre, on ne l'entend presque plus.
    this.pluie.regler(nuit * averse * 0.1 * (0.12 + 0.88 * palier(-4, 1, oreille.position.y)), 3400)
    let [force, vite] = [0, 0]
    if (eveillee) {
      for (const { x, z, vitesse, attente } of toutes) {
        const ici = attente > 0 ? 0 : palier(PORTEE, 3, placer(x, z, oreille)[0]) ** 2
        if (ici > force) [force, vite] = [ici, vitesse]
      }
    }
    this.pneus.regler(force * Math.min(1, vite / 9) * 0.3, 900 + vite * 130)
    this.moteur.regler(force * 0.24, 85 + vite * 9)
  }

  /** Une rame gronde sur ses rails : à travers le sol, on l'entend à peine passer. */
  gronder({ rames, ligne }: Metro, { position }: Oreille): void {
    const { atelier } = this.son
    if (!atelier) return
    this.rails ??= atelier.boucle(1.6)
    let [force, vite] = [0, 0]
    for (const { x, z, vitesse, presente } of rames) {
      const loin = Math.hypot(position.x - x, Math.max(0, Math.abs(position.z - z) - DEMI_RAME), (position.y - ligne.bas) * 1.6)
      const ici = presente ? palier(60, 3, loin) ** 2 : 0
      if (ici > force) [force, vite] = [ici, vitesse]
    }
    this.rails.regler(force * Math.min(1, vite / 12) * 0.4, 130 + vite * 22)
  }
}

/** À quelle distance est ce point, et de quel côté : de -1, à gauche, à 1. */
function placer(x: number, z: number, { position, matrixWorld: { elements } }: Oreille): [loin: number, cote: number] {
  const [dx, dz] = [x - position.x, z - position.z]
  const loin = Math.hypot(dx, dz)
  return [loin, ((dx * elements[0]! + dz * elements[2]!) / (loin || 1)) * 0.7]
}
