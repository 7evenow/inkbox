import type { BufferGeometry } from 'three'
import { Ebauche } from '../affichage/decor'
import type { Matiere } from '../ville/elements'
import { type Coin, lisser } from '../voitures/tole'

type Face = readonly [Coin, Coin, Coin]

/** Un arrondi entre le rond (1) et le carré (vers 0) : sinus et cosinus, tirés vers les coins. */
const tirer = (v: number, carre: number): number => Math.sign(v) * Math.abs(v) ** carre

/** Une tranche d'un volume : son milieu, ses deux demi-tailles, et à quel point elle est carrée. */
export interface Tranche {
  readonly ou: number
  readonly milieu?: readonly [number, number]
  readonly tailles: readonly [number, number]
  readonly carre: number
}

/** De quoi fabriquer un objet qui se porte : des volumes cousus, des sangles et des boucles. Chaque pièce a son numéro, donc son trait. */
export class Etabli {
  private readonly ebauche = new Ebauche()

  constructor(private numero: number) {}

  /** `voile` : l'air le pâlit comme les voitures. D'habitude, non : il voyage. */
  terminer(voile = false): BufferGeometry {
    const forme = this.ebauche.terminer()
    if (voile) return forme
    const loin = forme.getAttribute('loin')
    for (let n = 0; n < loin.count; n++) loin.setZ(n, 0)
    return forme
  }

  /** `meme` : elle ne fait qu'une avec la pièce d'avant, sans trait entre elles. `pli` : l'angle au-delà duquel une arête reste vive, en degrés. */
  piece(matiere: Matiere, faces: readonly Face[], pli = 50, meme = false): void {
    if (meme) this.numero--
    this.ebauche.commencer({ x: 0, y: 0, z: 0, matiere }, this.numero++)
    const deja = new Map<string, number>()
    for (const triangle of lisser(faces, pli)) {
      const [a, b, c] = triangle.map(({ p, n }) => {
        const cle = [...p.map((v) => Math.round(v * 2e3)), ...n.map((v) => Math.round(v * 50))].join(' ')
        let rang = deja.get(cle)
        if (rang === undefined) deja.set(cle, (rang = this.ebauche.sommet([...p], [...n], p[0] + p[2], p[1])))
        return rang
      }) as [number, number, number]
      this.ebauche.triangle(a, b, c)
    }
  }

  /** Un volume cousu d'une tranche à la suivante, fermé aux deux bouts. `axe` : couché le long de x, ou debout le long de y. */
  volume(matiere: Matiere, axe: 'x' | 'y', tranches: readonly Tranche[], tours = 24, meme = false): void {
    const anneaux = tranches.map(({ ou, milieu: [mu, mv] = [0, 0], tailles: [a, b], carre }) =>
      Array.from({ length: tours }, (_, i): Coin => {
        const angle = (i / tours) * 2 * Math.PI
        const [u, v] = [mu + a * tirer(Math.sin(angle), carre), mv + b * tirer(Math.cos(angle), carre)]
        return axe === 'y' ? [u, ou, v] : [ou, u, v]
      }),
    )
    const faces: Face[] = []
    for (let j = 0; j + 1 < anneaux.length; j++) {
      for (let i = 0; i < tours; i++) {
        const k = (i + 1) % tours
        const [p, q, r, s] = [anneaux[j]![i]!, anneaux[j]![k]!, anneaux[j + 1]![k]!, anneaux[j + 1]![i]!]
        faces.push([p, q, r], [p, r, s])
      }
    }
    for (const [anneau, dehors] of [[anneaux[0]!, false], [anneaux.at(-1)!, true]] as const) {
      const milieu = anneau.reduce<Coin>((somme, p) => [somme[0] + p[0] / tours, somme[1] + p[1] / tours, somme[2] + p[2] / tours], [0, 0, 0])
      anneau.forEach((p, i) => {
        const q = anneau[(i + 1) % tours]!
        faces.push(dehors ? [milieu, p, q] : [milieu, q, p])
      })
    }
    this.piece(matiere, axe === 'y' ? faces : faces.map(([p, q, r]): Face => [p, r, q]), 50, meme)
  }

  /** Une sangle ou un cordon qui suit ces points. `plat` : son plus grand côté tourné vers là. */
  sangle(matiere: Matiere, points: readonly Coin[], large: number, epais: number, plat: Coin = [0, 0, 1], ferme = false, meme = false): void {
    this.piece(matiere, tresser(points, large, epais, () => plat, ferme), 60, meme)
  }
}

const croix = (a: Coin, b: Coin): Coin => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const unir = (a: Coin): Coin => {
  const long = Math.hypot(...a) || 1
  return [a[0] / long, a[1] / long, a[2] / long]
}

const PROFIL = [[-0.5, -0.3], [-0.5, 0.3], [-0.36, 0.5], [0.36, 0.5], [0.5, 0.3], [0.5, -0.3], [0.36, -0.5], [-0.36, -0.5]] as const

/** Le tour de cette sangle. `dehors` : ce vers quoi regarde son dessus, à chaque point. */
function tresser(points: readonly Coin[], large: number, epais: number, dehors: (n: number) => Coin, ferme: boolean): Face[] {
  const total = points.length
  const anneaux = points.map((p, n) => {
    const [a, b] = ferme ? [points[(n + total - 1) % total]!, points[(n + 1) % total]!] : [points[Math.max(0, n - 1)]!, points[Math.min(total - 1, n + 1)]!]
    const long = unir([b[0] - a[0], b[1] - a[1], b[2] - a[2]])
    const cote = unir(croix(dehors(n), long))
    const haut = croix(long, cote)
    return PROFIL.map(([u, v]): Coin => [0, 1, 2].map((k) => p[k as 0]! + cote[k as 0]! * u * large + haut[k as 0]! * v * epais) as unknown as Coin)
  })
  const faces: Face[] = []
  const N = PROFIL.length
  for (let j = 0; j < (ferme ? total : total - 1); j++) {
    const [ici, la] = [anneaux[j]!, anneaux[(j + 1) % total]!]
    for (let i = 0; i < N; i++) {
      const k = (i + 1) % N
      faces.push([ici[i]!, la[k]!, ici[k]!], [ici[i]!, la[i]!, la[k]!])
    }
  }
  if (!ferme) for (let i = 1; i + 1 < N; i++) faces.push([anneaux[0]![0]!, anneaux[0]![i]!, anneaux[0]![i + 1]!], [anneaux.at(-1)![0]!, anneaux.at(-1)![i + 1]!, anneaux.at(-1)![i]!])
  return faces
}

/** Une courbe douce par ces points. `pas` : autant de points entre deux. */
export function courber(points: readonly Coin[], pas: number, ferme = false): Coin[] {
  const total = points.length
  const lire = (n: number): Coin => (ferme ? points[(n + total) % total]! : points[Math.min(total - 1, Math.max(0, n))]!)
  const faits: Coin[] = []
  for (let n = 0; n < (ferme ? total : total - 1); n++) {
    const [a, b, c, d] = [lire(n - 1), lire(n), lire(n + 1), lire(n + 2)]
    for (let i = 0; i < pas; i++) {
      const t = i / pas
      faits.push([0, 1, 2].map((k) => {
        const [p, q, r, s] = [a[k as 0], b[k as 0], c[k as 0], d[k as 0]]
        return 0.5 * (2 * q + (r - p) * t + (2 * p - 5 * q + 4 * r - s) * t * t + (3 * q - p - 3 * r + s) * t ** 3)
      }) as unknown as Coin)
    }
  }
  if (!ferme) faits.push(points[total - 1]!)
  return faits
}
