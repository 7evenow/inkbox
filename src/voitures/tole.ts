import { ShapeUtils, Vector2 } from 'three'
import { borner } from '../commun/maths'

export type Coin = readonly [x: number, y: number, z: number]
/** Un point d'une tôle, et vers où elle regarde là. */
interface Sommet {
  readonly p: Coin
  readonly n: Coin
}
export type Triangle = readonly [Sommet, Sommet, Sommet]
/** De la tôle : des triangles, du côté gauche de la voiture seulement (x positif). L'autre côté est son miroir. */
export type Tole = readonly Triangle[]
/** Des points de passage, du plus petit au plus grand, ou une seule valeur partout. */
export type Courbe = number | readonly (readonly [ou: number, combien: number])[]
/** D'où l'on regarde pour découper : les deux mesures du dessin sont alors (x, y), (z, y) ou (x, z). */
export type Sens = 'avant' | 'arriere' | 'cote' | 'dessus'
export type Dessin = readonly (readonly [number, number])[]

const moins = (a: Coin, b: Coin): Coin => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const croix = (a: Coin, b: Coin): Coin => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const unir = (a: Coin): Coin => {
  const long = Math.hypot(...a) || 1
  return [a[0] / long, a[1] / long, a[2] / long]
}
export const meler = (a: number, b: number, t: number): number => a + (b - a) * t

/** Passe par tous les points, sans jamais les dépasser entre deux : une ligne de carrosserie. */
export function lire(courbe: Courbe, x: number): number {
  if (typeof courbe === 'number') return courbe
  const n = courbe.length
  if (x <= courbe[0]![0]) return courbe[0]![1]
  if (x >= courbe[n - 1]![0]) return courbe[n - 1]![1]
  const i = courbe.findIndex(([ou]) => ou > x) - 1
  const pente = (k: number) => (courbe[k + 1]![1] - courbe[k]![1]) / (courbe[k + 1]![0] - courbe[k]![0])
  const tangente = (k: number) => {
    if (k === 0) return pente(0)
    if (k === n - 1) return pente(n - 2)
    const [a, b] = [pente(k - 1), pente(k)]
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b)
  }
  const [[x1, y1], [x2, y2]] = [courbe[i]!, courbe[i + 1]!]
  const h = x2 - x1
  const t = (x - x1) / h
  const [t2, t3] = [t * t, t * t * t]
  return (2 * t3 - 3 * t2 + 1) * y1 + (t3 - 2 * t2 + t) * h * tangente(i) + (3 * t2 - 2 * t3) * y2 + (t3 - t2) * h * tangente(i + 1)
}

/**
 * Une coque fermée en haut : une peau qui fait le tour, et un couvercle posé dessus. Une carrosserie en a deux, la caisse et l'habitacle.
 * `v` va de 0, en bas de la peau, à 1, en haut.
 */
export interface Coque {
  /** Où elle commence et où elle finit, selon `v`. */
  avant: Courbe
  arriere: Courbe
  /** Sa demi-largeur selon z, et ce qu'on lui retire selon `v`. */
  large: Courbe
  retrait?: Courbe
  /** Ses hauteurs selon z : le bas et le haut de la peau, puis le milieu du couvercle. */
  bas: Courbe
  haut: Courbe
  dessus: Courbe
  /** Plus il est grand, plus le couvercle est plat, et tombe tard vers les bords. */
  bombe?: number
  /** De combien ses bouts sont arrondis vus d'en haut, et le rayon de leurs coins, en mètres. */
  bouts: { avant: readonly [rond: number, coin: number]; arriere: readonly [rond: number, coin: number] }
  /** Des ailes gonflées autour des roues. */
  ailes?: readonly { z: number; gonfle: number; etendue: number; haut?: number }[]
  /** Les niveaux de la peau : serrés là où elle tourne. */
  niveaux?: readonly number[]
  /** Au-delà de cet angle, en degrés, une arête reste vive. */
  pli?: number
}

const NIVEAUX = [0, 0.16, 0.42, 0.66, 0.82, 0.93, 1] as const
const RAYONS = [1, 0.92, 0.76, 0.45, 0] as const

/** Le demi-tour d'une coque vue d'en haut, de l'avant vers l'arrière : la part de sa largeur, et celle de sa longueur. */
function tour({ bouts, large }: Coque, longueur: number): [number, number][] {
  const largeur = lire(large, 0)
  const bout = ([rond, coin]: readonly [number, number]): [number, number][] => {
    const plat = 1 - coin / largeur
    const recul = (x: number) => (rond * x * x) / longueur
    const points: [number, number][] = [0, 0.35, 0.7, 1].map((t) => [t * plat, recul(t * plat)])
    for (let i = 1; i <= 5; i++) {
      const a = (i / 5) * (Math.PI / 2)
      const x = plat + (coin / largeur) * Math.sin(a)
      points.push([x, recul(plat) + ((coin * (1 - Math.cos(a))) + (recul(x) - recul(plat)) * longueur * (1 - Math.sin(a) * 0.5)) / longueur])
    }
    return points
  }
  const [devant, derriere] = [bout(bouts.avant), bout(bouts.arriere)]
  const [de, a] = [1 - devant.at(-1)![1], derriere.at(-1)![1]]
  const COTE = 22
  return [
    ...devant.map(([x, z]): [number, number] => [x, 1 - z]),
    ...Array.from({ length: COTE - 1 }, (_, i): [number, number] => [1, meler(de, a, (i + 1) / COTE)]),
    ...derriere.reverse(),
  ]
}

/** Le demi-tour d'une coque, et où tombe chacun de ses points à la hauteur `v` de la peau. */
function peler(coque: Coque): { contour: [number, number][]; point: (place: readonly [number, number], v: number) => Coin } {
  const { avant, arriere, large, retrait = 0, bas, haut, ailes = [] } = coque
  const contour = tour(coque, lire(avant, 0.5) - lire(arriere, 0.5))
  const point = ([part, le]: readonly [number, number], v: number): Coin => {
    const z = meler(lire(arriere, v), lire(avant, v), le)
    const y = meler(lire(bas, z), lire(haut, z), v)
    const gonfle = ailes.reduce((somme, aile) => {
      const d = Math.hypot((z - aile.z) / aile.etendue, Math.max(0, y - (aile.haut ?? 0.62)) / 0.3)
      return somme + aile.gonfle * (1 - borner(d, 0, 1) ** 2) ** 2
    }, 0)
    return [part * (lire(large, z) - lire(retrait, v) + gonfle), y, z]
  }
  return { contour, point }
}

/** Le bord du bas d'une coque, de l'avant vers l'arrière : ce que suit son plancher. */
export function semelle(coque: Coque): Coin[] {
  const { contour, point } = peler(coque)
  return contour.map((place) => point(place, (coque.niveaux ?? NIVEAUX)[0]!))
}

export function former(coque: Coque): Tole {
  const { dessus, bombe = 4, niveaux = NIVEAUX, pli = 30 } = coque
  const { contour, point } = peler(coque)
  const peau = niveaux.map((v) => contour.map((place) => point(place, v)))
  const bord = peau.at(-1)!
  const [zAvant, zArriere] = [bord[0]![2], bord.at(-1)![2]]
  const retraitDuFil = Math.min(0.5, (zAvant - zArriere) * 0.22)
  const couvercle = RAYONS.map((r) =>
    bord.map(([x, y, z]): Coin => {
      const la = meler(borner(z, zArriere + retraitDuFil, zAvant - retraitDuFil), z, r)
      return [x * r, meler(lire(dessus, la), y, r ** bombe), la]
    }),
  )
  const faces: [Coin, Coin, Coin][] = []
  const coudre = (rangs: Coin[][]) => {
    for (let j = 0; j + 1 < rangs.length; j++) {
      for (let i = 0; i + 1 < contour.length; i++) {
        const [a, b, c, d] = [rangs[j]![i]!, rangs[j]![i + 1]!, rangs[j + 1]![i + 1]!, rangs[j + 1]![i]!]
        faces.push([a, b, c], [a, c, d])
      }
    }
  }
  coudre(peau)
  coudre(couvercle)
  return lisser(faces, pli)
}

/** Donne à chaque point la direction moyenne de ce qui l'entoure, sauf de part et d'autre d'une arête vive. */
export function lisser(faces: readonly (readonly [Coin, Coin, Coin])[], pli: number): Tole {
  const cle = ([x, y, z]: Coin) => `${Math.round(x * 2e3)} ${Math.round(y * 2e3)} ${Math.round(z * 2e3)}`
  const limite = Math.cos((pli * Math.PI) / 180)
  const autour = new Map<string, { n: Coin; aire: number }[]>()
  const vues = faces.flatMap((face) => {
    const brute = croix(moins(face[1], face[0]), moins(face[2], face[0]))
    const aire = Math.hypot(...brute)
    if (aire < 1e-8) return []
    const n = unir(brute)
    for (const p of face) {
      const k = cle(p)
      if (!autour.has(k)) autour.set(k, [])
      autour.get(k)!.push({ n, aire })
    }
    return [{ face, n }]
  })
  return vues.map(({ face, n }) => face.map((p): Sommet => {
    const somme: [number, number, number] = [0, 0, 0]
    for (const voisin of autour.get(cle(p))!) {
      if (n[0] * voisin.n[0] + n[1] * voisin.n[1] + n[2] * voisin.n[2] < limite) continue
      for (const k of [0, 1, 2] as const) somme[k] += voisin.n[k] * voisin.aire
    }
    // Au milieu de la voiture, l'autre moitié équilibre celle-ci.
    if (p[0] < 1e-4 && Math.abs(n[0]) < 0.5) somme[0] = 0
    return { p, n: unir(somme) }
  }) as unknown as Triangle)
}

const aPlat = (sens: Sens, [x, y, z]: Coin): readonly [number, number] => (sens === 'cote' ? [z, y] : sens === 'dessus' ? [x, z] : [x, y])
const face = (sens: Sens, [x, y, z]: Coin): number => (sens === 'cote' ? x : sens === 'dessus' ? y : sens === 'avant' ? z : -z)

const entre = (a: Sommet, b: Sommet, t: number): Sommet => ({
  p: [meler(a.p[0], b.p[0], t), meler(a.p[1], b.p[1], t), meler(a.p[2], b.p[2], t)],
  n: unir([meler(a.n[0], b.n[0], t), meler(a.n[1], b.n[1], t), meler(a.n[2], b.n[2], t)]),
})

/** Coupe un morceau de tôle le long d'une droite du dessin. Renvoie ce qui est à sa gauche, et le reste. */
function trancher(morceau: readonly Sommet[], sens: Sens, [ax, ay]: readonly [number, number], [bx, by]: readonly [number, number]): [Sommet[], Sommet[]] {
  const cotes = morceau.map(({ p }) => {
    const [u, v] = aPlat(sens, p)
    return (bx - ax) * (v - ay) - (by - ay) * (u - ax)
  })
  const [gauche, droite]: [Sommet[], Sommet[]] = [[], []]
  morceau.forEach((un, i) => {
    const j = (i + 1) % morceau.length
    const [c, d] = [cotes[i]!, cotes[j]!]
    if (c >= 0) gauche.push(un)
    if (c <= 0) droite.push(un)
    if (c * d < 0) {
      const milieu = entre(un, morceau[j]!, c / (c - d))
      gauche.push(milieu)
      droite.push(milieu)
    }
  })
  return [gauche, droite]
}

const enTriangles = (morceau: readonly Sommet[]): Triangle[] => morceau.slice(2).map((_, i) => [morceau[0]!, morceau[i + 1]!, morceau[i + 2]!])
const dansLOrdre = (dessin: Dessin): Dessin => (ShapeUtils.area(dessin.map(([x, y]) => new Vector2(x, y))) < 0 ? [...dessin].reverse() : dessin)

/** Le morceau de tôle qui tombe dans ce dessin, vu de là. `hors` : de combien il dépasse. */
export function decouper(tole: Tole, sens: Sens, dessin: Dessin, hors = 0): Tole {
  const contour = dansLOrdre(dessin)
  const parts = ShapeUtils.triangulateShape(contour.map(([x, y]) => new Vector2(x, y)), []).map((trois) => dansLOrdre(trois.map((i) => contour[i]!)))
  return tole.flatMap((triangle) => {
    if (Math.min(...triangle.map(({ n }) => face(sens, n))) < 0.02) return []
    return parts.flatMap((part) => {
      let reste: Sommet[] = [...triangle]
      for (let i = 0; i < 3 && reste.length > 2; i++) reste = trancher(reste, sens, part[i]!, part[(i + 1) % 3]!)[0]
      return enTriangles(reste.map(({ p, n }) => ({ p: [p[0] + n[0] * hors, p[1] + n[1] * hors, p[2] + n[2] * hors] as const, n })))
    })
  })
}

/** Ce qui est entre ces deux distances, de l'arrière vers l'avant. */
export const garder = (tole: Tole, z1: number, z2: number): Tole => tole.flatMap((triangle) => {
  const devant = trancher(triangle, 'cote', [z1, 1], [z1, 0])[0]
  return devant.length < 3 ? [] : enTriangles(trancher(devant, 'cote', [z2, 0], [z2, 1])[0])
})

/** La même tôle, percée de ce trou sans angle rentrant. */
export function percer(tole: Tole, sens: Sens, trou: Dessin): Tole {
  const contour = dansLOrdre(trou)
  const [u, v] = [contour.map(([a]) => a), contour.map(([, b]) => b)]
  const [u1, u2, v1, v2] = [Math.min(...u), Math.max(...u), Math.min(...v), Math.max(...v)]
  return tole.flatMap((triangle) => {
    const plats = triangle.map(({ p }) => aPlat(sens, p))
    const loin = plats.every(([a]) => a < u1) || plats.every(([a]) => a > u2) || plats.every(([, b]) => b < v1) || plats.every(([, b]) => b > v2)
    if (loin || Math.max(...triangle.map(({ n }) => face(sens, n))) < 0.02) return [triangle]
    const gardes: Triangle[] = []
    let reste: Sommet[] = [...triangle]
    for (let i = 0; i < contour.length && reste.length > 2; i++) {
      const [dedans, dehors] = trancher(reste, sens, contour[i]!, contour[(i + 1) % contour.length]!)
      if (dehors.length > 2) gardes.push(...enTriangles(dehors))
      reste = dedans
    }
    return gardes
  })
}

/** Où est la tôle à cet endroit du dessin, vue de là : la plus proche de celui qui regarde. */
export function toucher(tole: Tole, sens: Sens, [u, v]: readonly [number, number]): Coin | null {
  let trouve: Coin | null = null
  for (const triangle of tole) {
    const [a, b, c] = triangle.map(({ p }) => aPlat(sens, p)) as [readonly [number, number], readonly [number, number], readonly [number, number]]
    const aire = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
    if (Math.abs(aire) < 1e-9) continue
    const s = ((u - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (v - a[1])) / aire
    const t = ((b[0] - a[0]) * (v - a[1]) - (u - a[0]) * (b[1] - a[1])) / aire
    if (s < -1e-6 || t < -1e-6 || s + t > 1 + 1e-6) continue
    const [p, q, r] = [triangle[0].p, triangle[1].p, triangle[2].p]
    const ici: Coin = [p[0] + (q[0] - p[0]) * s + (r[0] - p[0]) * t, p[1] + (q[1] - p[1]) * s + (r[1] - p[1]) * t, p[2] + (q[2] - p[2]) * s + (r[2] - p[2]) * t]
    if (!trouve || face(sens, ici) > face(sens, trouve)) trouve = ici
  }
  return trouve
}

/** Un rond, ou un ovale. */
export const rond = (u: number, v: number, rayon: number, haut = rayon, pas = 18): Dessin => Array.from({ length: pas }, (_, i) => [u + Math.cos((i / pas) * 2 * Math.PI) * rayon, v + Math.sin((i / pas) * 2 * Math.PI) * haut] as const)
/** Un rectangle aux coins arrondis, d'un coin à l'autre. */
export function cadre(u1: number, v1: number, u2: number, v2: number, coin = 0.02): Dessin {
  const coins = [[u2 - coin, v2 - coin, 0], [u1 + coin, v2 - coin, 1], [u1 + coin, v1 + coin, 2], [u2 - coin, v1 + coin, 3]] as const
  return coins.flatMap(([u, v, quart]) => [0, 1, 2, 3].map((i) => {
    const a = ((quart + i / 3) * Math.PI) / 2
    return [u + Math.cos(a) * coin, v + Math.sin(a) * coin] as const
  }))
}
