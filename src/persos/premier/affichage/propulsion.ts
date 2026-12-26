import type { Camera } from '../../../affichage/camera'
import { FormeVive } from '../../../affichage/forme-vive'
import type { Rendu } from '../../../affichage/rendu'
import { hasard, melanger, palier } from '../../../commun/maths'
import type { Matiere } from '../../../ville/elements'
import type { Evenement } from '../simulation/evenements'
import type { Gouttes } from './gouttes'
import type { VueDuPremier } from './vue'

/** Traits de vitesse par départ, et leur finesse : anneaux dans la longueur, points par anneau. */
const TRAITS = 14
const ANNEAUX = 9
const COTES = 5
const PAR_TRAIT = ANNEAUX * COTES
/** Après les numéros des filets de sa main. */
const PREMIER_NUMERO = 49_440
/** Un trait naît à son passage, tant qu'il n'a pas filé plus loin que ça. En mètres. */
const JUSQUE_LA = 13
/** Son écart avec lui, sa longueur et son épaisseur, au moins et au plus, en mètres. */
const [ECART, LONG, EPAIS] = [[0.75, 1.9], [3, 7], [0.02, 0.055]] as const
/** Aucun ne naît au-dessus de lui, dans cette part du tour : la caméra passe par là. */
const LIBRE = 0.3
/** Il jaillit vers l'avant en ce temps-là, puis sa queue le rattrape entre ces deux moments, en secondes. */
const [JAILLIT, SECHE] = [0.1, [0.08, 0.32]] as const
/** Le milieu de son corps, au-dessus de ses pieds. */
const MILIEU = 0.9
const MATIERES: readonly Matiere[] = ['encre', 'encre', 'violet']

/** Sous sa poussée, l'encre du bord gicle derrière lui en éventail : tant de gouttes, et leurs vitesses vers l'arrière, sur les côtés et vers le haut. */
const [GOUTTES, ARRIERE, OUVERT, HAUT] = [14, [1, 7], [2, 10], [0.5, 4]] as const
/** De combien l'image tremble au départ. */
const SECOUE = 0.6

type Point = readonly [number, number, number]

interface Trait {
  /** À quelle distance du bord il naît. */
  a: number
  /** Son écart avec le milieu de son corps : à sa gauche, et au-dessus. */
  cote: number
  haut: number
  long: number
  epais: number
  /** Depuis quand il est né, négatif avant. Où, et vers où il file. */
  age: number
  ou: Point
  vers: Point
}

/** Il se propulse d'un bord : l'encre gicle derrière lui, et des traits de pinceau filent avec lui, tout autour de son chemin. */
export class EffetDeLaPropulsion {
  private readonly tirage = hasard(83)
  private readonly forme: FormeVive
  private traits: Trait[] = []
  private fait = Infinity

  constructor(rendu: Rendu, private readonly gouttes: Gouttes) {
    const triangles: number[] = []
    for (let n = 0; n < TRAITS; n++) {
      for (let a = 0; a < ANNEAUX - 1; a++) {
        for (let c = 0; c < COTES; c++) {
          const [i, j] = [n * PAR_TRAIT + a * COTES + c, n * PAR_TRAIT + a * COTES + ((c + 1) % COTES)]
          triangles.push(i, j + COTES, j, i, i + COTES, j + COTES)
        }
      }
    }
    this.forme = new FormeVive(rendu, TRAITS * PAR_TRAIT, triangles, (sommet) => {
      const n = Math.floor(sommet / PAR_TRAIT)
      return { matiere: MATIERES[n % MATIERES.length]!, numero: PREMIER_NUMERO + n }
    })
  }

  reagir(evenement: Evenement, { x, y, z, vx, vz, vitesse }: VueDuPremier, camera: Camera): void {
    if (evenement.nom === 'retour') this.traits = []
    if (evenement.nom !== 'propulsion') return
    const [dx, dz] = [vx / (vitesse || 1), vz / (vitesse || 1)]
    for (let i = 0; i < GOUTTES; i++) {
      const [arriere, cote] = [-this.entre(ARRIERE), this.entre(OUVERT) * (i % 2 === 0 ? 1 : -1)]
      this.gouttes.semer([x, y, z], [dx * arriere + dz * cote, this.entre(HAUT), dz * arriere - dx * cote], -Infinity)
    }
    camera.secouer(SECOUE)
    this.fait = 0
    this.traits = Array.from({ length: TRAITS }, (_, i): Trait => {
      // Répartis tout autour de lui, sauf au-dessus, et tout le long de son départ.
      const angle = Math.PI * 2 * melanger(LIBRE / 2, 1 - LIBRE / 2, ((i * 5) % TRAITS + this.tirage()) / TRAITS)
      const loin = this.entre(ECART)
      return {
        ...{ a: (JUSQUE_LA * (i + this.tirage())) / TRAITS, cote: Math.sin(angle) * loin, haut: Math.cos(angle) * loin * 0.8 },
        ...{ long: this.entre(LONG), epais: this.entre(EPAIS), age: -1, ou: [0, 0, 0], vers: [0, 0, 1] },
      }
    })
  }

  avancer({ x, y, z, vx, vy, vz, mouvement }: VueDuPremier, dt: number): void {
    if (this.traits.length === 0) return
    const allure = Math.hypot(vx, vy, vz)
    this.fait = mouvement === 'fusée' ? this.fait + allure * dt : Infinity
    for (const trait of this.traits) {
      if (trait.age >= 0) trait.age += dt
      else if (this.fait >= trait.a && this.fait < Infinity) Object.assign(trait, { age: 0, ou: [x, y + MILIEU, z], vers: [vx / allure, vy / allure, vz / allure] })
    }
    // Ceux qui sont secs, et ceux qui ne naîtront plus.
    this.traits = this.traits.filter(({ age }) => age < SECHE[1] && (age >= 0 || this.fait < Infinity))
    this.traits.forEach((trait, n) => this.poser(trait, n))
    this.forme.montrer(this.traits.length * (ANNEAUX - 1) * COTES * 2, true)
  }

  private poser({ cote, haut, long, epais, age, ou, vers: [dx, dy, dz] }: Trait, n: number): void {
    const { positions, normales } = this.forme
    const plat = Math.hypot(dx, dz) || 1
    // En travers de son chemin : vers sa gauche, et vers le haut.
    const [gx, gz] = [dz / plat, -dx / plat]
    const [hx, hy, hz] = [-dx * (dy / plat), plat, -dz * (dy / plat)]
    const tete = long * palier(0, JAILLIT, age)
    const queue = long * palier(SECHE[0], SECHE[1], age)
    const gros = epais * Math.min(1, (tete - queue) / 0.5)
    let place = n * PAR_TRAIT * 3
    for (let a = 0; a < ANNEAUX; a++) {
      const s = a / (ANNEAUX - 1)
      const d = melanger(queue, tete, s)
      const [px, py, pz] = [ou[0] + dx * d + gx * cote + hx * haut, ou[1] + dy * d + hy * haut, ou[2] + dz * d + gz * cote + hz * haut]
      // Un coup de pinceau : fin derrière, plein vers l'avant, et il finit en pointe.
      const rayon = age < 0 ? 0 : gros * Math.min(1, 1.6 * s ** 0.8) * Math.sqrt(Math.max(0, 1 - s))
      for (let c = 0; c < COTES; c++) {
        const angle = (c / COTES) * Math.PI * 2
        const [sin, cos] = [Math.sin(angle), Math.cos(angle)]
        const [nx, ny, nz] = [gx * sin + hx * cos, hy * cos, gz * sin + hz * cos]
        positions[place] = px + nx * rayon
        positions[place + 1] = py + ny * rayon
        positions[place + 2] = pz + nz * rayon
        normales[place] = nx
        normales[place + 1] = ny
        normales[place + 2] = nz
        place += 3
      }
    }
  }

  private entre([min, max]: readonly [number, number]): number {
    return melanger(min, max, this.tirage())
  }
}
