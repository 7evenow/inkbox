import { FormeVive } from '../../../affichage/forme-vive'
import type { Rendu } from '../../../affichage/rendu'
import { hasard, melanger, palier } from '../../../commun/maths'
import type { Matiere } from '../../../ville/elements'
import { avanceA, hauteurA, type Trait } from '../simulation/pouvoirs/dash'

/** Dashs dont l'encre se voit en même temps. */
const DASHS = 3
/** Filets par dash, et leur finesse : anneaux dans la longueur, points par anneau. */
const FILETS = 18
const ANNEAUX = 11
const COTES = 5
const PAR_FILET = ANNEAUX * COTES
/** Après les numéros de la poussière. */
const PREMIER_NUMERO = 49_100
/** Un filet a fini de sécher après ce temps, en secondes. */
const DUREE = 0.5
/** Le milieu de son corps, au-dessus de ses pieds. */
const MILIEU = 0.8
/** Des couleurs du perso : surtout de l'encre, un peu de son sweat. */
const MATIERES: readonly Matiere[] = ['encre', 'encre', 'violet', 'encre', 'encre', 'violet']

/** Un coup de pinceau, parallèle à son chemin. */
interface Filet {
  /** Écart avec le chemin que suit le milieu de son corps : à sa gauche, et au-dessus. */
  cote: number
  haut: number
  epais: number
  /** Avance ou retard de sa pointe sur le perso, en mètres. */
  avance: number
  /** Temps avant que sa queue se décolle du départ. */
  retard: number
  phase: number
}

interface Passage {
  trait: Readonly<Trait>
  age: number
  /** Ce qu'il a déjà parcouru, en mètres. */
  fait: number
  filets: Filet[]
}

/** Le chemin du dash, en longs filets d'encre : ils jaillissent du départ, le rattrapent et sèchent. */
export class Filets {
  private readonly tirage = hasard(41)
  private readonly passages: Passage[] = []
  private readonly forme: FormeVive

  constructor(rendu: Rendu) {
    const nombre = DASHS * FILETS
    const triangles: number[] = []
    for (let n = 0; n < nombre; n++) {
      for (let a = 0; a < ANNEAUX - 1; a++) {
        for (let c = 0; c < COTES; c++) {
          const [i, j] = [n * PAR_FILET + a * COTES + c, n * PAR_FILET + a * COTES + ((c + 1) % COTES)]
          triangles.push(i, j + COTES, j, i, i + COTES, j + COTES)
        }
      }
    }
    this.forme = new FormeVive(rendu, nombre * PAR_FILET, triangles, (sommet) => {
      const n = Math.floor(sommet / PAR_FILET)
      return { matiere: MATIERES[n % MATIERES.length]!, numero: PREMIER_NUMERO + n }
    })
  }

  jaillir(trait: Readonly<Trait>): void {
    const filets = Array.from({ length: FILETS }, (_, i): Filet => {
      // Répartis dans tout son corps, sans se toucher : un tour complet, plus ou moins loin du milieu.
      const angle = ((i + this.entre(-0.3, 0.3)) / FILETS) * Math.PI * 2
      const loin = Math.sqrt(this.entre(0.12, 1))
      return {
        cote: Math.sin(angle) * loin * 0.34,
        haut: Math.cos(angle) * loin * 0.72,
        epais: this.entre(0.018, 0.05) * (i % 5 === 0 ? 1.8 : 1),
        avance: this.entre(-0.7, 0.35),
        retard: this.entre(0.03, 0.13),
        phase: this.entre(0, 6.3),
      }
    })
    this.passages.unshift({ trait, age: 0, fait: 0, filets })
    this.passages.length = Math.min(this.passages.length, DASHS)
  }

  effacer(): void {
    this.passages.length = 0
    this.forme.montrer(0)
  }

  /** `fait` : ce que le perso a parcouru de son dernier chemin. */
  avancer(fait: number, dt: number): void {
    if (this.passages.length === 0) return
    this.passages[0]!.fait = fait
    for (const passage of this.passages) passage.age += dt
    while (this.passages.at(-1) && this.passages.at(-1)!.age > DUREE) this.passages.pop()
    this.passages.forEach((passage, rang) => passage.filets.forEach((filet, i) => this.poser(passage, filet, rang * FILETS + i)))
    this.forme.montrer(this.passages.length * FILETS * (ANNEAUX - 1) * COTES * 2, true)
  }

  private poser({ trait, age, fait }: Passage, { cote, haut, epais, avance, retard, phase }: Filet, numero: number): void {
    const { positions, normales } = this.forme
    const { x, z, dx, dz, pente, longueur } = trait
    // En travers de son chemin, vers le haut.
    const [hx, hy, hz] = [-dx * Math.sin(pente), Math.cos(pente), -dz * Math.sin(pente)]
    const tete = Math.max(0, fait + avance * palier(0, 0.08, age))
    const queue = Math.min(tete, (longueur + avance) * palier(retard, retard + 0.24, age))
    const gros = epais * (1 - palier(0.2, DUREE, age)) * Math.min(1, (tete - queue) / 0.4)
    const onde = 0.05 * palier(0, 0.35, age)
    let place = numero * PAR_FILET * 3
    for (let a = 0; a < ANNEAUX; a++) {
      const s = a / (ANNEAUX - 1)
      const d = melanger(queue, tete, s)
      // En arrière, ils s'ouvrent : vus de derrière, ils filent tous vers lui.
      const ouvert = 1 + 0.45 * (1 - s)
      const lateral = cote * ouvert + Math.sin(d * 2.3 + phase) * onde
      const dessus = haut * (1 + 0.2 * (1 - s)) + Math.cos(d * 1.9 + phase) * onde
      // Leur pointe dépasse un peu le bout du chemin.
      const trop = Math.max(0, d - longueur)
      const avance = avanceA(trait, d) + trop * Math.cos(pente)
      const px = x + dx * avance + dz * lateral + hx * dessus
      const py = hauteurA(trait, d) + trop * Math.sin(pente) + MILIEU + hy * dessus
      const pz = z + dz * avance - dx * lateral + hz * dessus
      // Un coup de pinceau : il part en pointe, gonfle, et finit en pointe devant.
      const rayon = gros * Math.min(1, 1.9 * s ** 0.7) * Math.sqrt(Math.max(0, 1 - s))
      for (let c = 0; c < COTES; c++) {
        const angle = (c / COTES) * Math.PI * 2
        const [sin, cos] = [Math.sin(angle), Math.cos(angle)]
        const [nx, ny, nz] = [dz * sin + hx * cos, hy * cos, -dx * sin + hz * cos]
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

  private entre(min: number, max: number): number {
    return min + (max - min) * this.tirage()
  }
}
