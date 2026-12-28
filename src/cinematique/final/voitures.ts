/**
 * Les trois voitures du final, et les tentacules qui les portent. Chacune suit sa route, écrite au même temps que la partition :
 * une courbe qui passe par ses points sans à-coups, et ne casse que là où un coup la frappe.
 */

import * as THREE from 'three'
import type { EffetsDeScene } from '../../affichage/scene-effets'
import { borner, palier } from '../../commun/maths'
import type { VoitureLancee } from '../../simulation/boss/voiture-lancee'
import { MODELES } from '../../simulation/rue/modeles'
import { GAREES } from '../../ville/grand-quartier/toit-du-parking'
import type { DecorDuDuel } from '../duel/decor'
import type { Supplement } from '../duel/duel'
import type { Partition, Place, Qui } from '../duel/partition'
import { ARENE, CONTACTS, COUPS, DECALE, PORTES } from './partition'

const EST = Math.PI / 2
/** Le milieu d'une voiture garée, au-dessus de la dalle. */
const MILIEU = 0.7
/** Où les trois attendent, autour de lui. */
const EN_L_AIR: readonly Place[] = [[-3.6, 3.4, -4.2], [-3.6, 3.7, 4.2], [-6.8, 5.8, 0]]

/** Un point de sa route : quand, où, son cap, son assiette. `arret` : elle s'y pose. `choc` : elle y change d'un coup. */
interface Point {
  t: number
  v: readonly [a: number, h: number, b: number, cap: number, tangage: number, roulis: number]
  genre?: 'arret' | 'choc'
}

const point = (t: number, [a, h, b]: Place, cap: number, tangage = 0, roulis = 0, genre?: Point['genre']): Point => ({ t, v: [a, h, b, cap, tangage, roulis], ...(genre && { genre }) })

/** La route d'une courbe douce par ses points (Hermite) : sa vitesse ne saute qu'aux chocs. */
function lire(route: readonly Point[], t: number, sortie: number[]): void {
  let i = 0
  while (i < route.length - 2 && t >= route[i + 1]!.t) i++
  const [p, q] = [route[i]!, route[i + 1]!]
  const duree = q.t - p.t
  const u = borner((t - p.t) / duree, 0, 1)
  const [u2, u3] = [u * u, u * u * u]
  for (let k = 0; k < 6; k++) {
    const pente = (q.v[k]! - p.v[k]!) / duree
    const tangente = (j: number, seul: number): number => {
      const { genre, v, t: quand } = route[j]!
      if (genre === 'arret' || j === 0 || j === route.length - 1) return 0
      if (genre === 'choc') return seul
      const [avant, apres] = [route[j - 1]!, route[j + 1]!]
      const [g, d] = [(v[k]! - avant.v[k]!) / (quand - avant.t), (apres.v[k]! - v[k]!) / (apres.t - quand)]
      // Jamais plus vite que ses voisins : elle ne dépasse pas ses points.
      return g * d <= 0 ? 0 : (2 * g * d) / (g + d)
    }
    const [m, n] = [tangente(i, pente), tangente(i + 1, pente)]
    sortie[k] = (2 * u3 - 3 * u2 + 1) * p.v[k]! + (u3 - 2 * u2 + u) * duree * m + (3 * u2 - 2 * u3) * q.v[k]! + (u3 - u2) * duree * n
  }
}

/** La route de la voiture `i`, partie de sa place. */
function route(i: number, rang: number): Point[] {
  const garee = GAREES[rang]!
  const demi = MODELES[garee.modele].long / 2
  const chez: Place = [garee.a - DECALE, MILIEU, garee.b]
  const cap = (garee.cap * Math.PI) / 180
  const haut = EN_L_AIR[i]!
  const [ca, ch, cb] = CONTACTS[i]!
  /** Son nez à `ecart` du point que le coup atteint, tournée vers elle. */
  const devant = (ecart: number, monte = 0): Place => [ca - demi - ecart, ch + monte, cb]
  const decale = i * 0.12
  const debut: Point[] = [
    point(0, chez, cap, 0, 0, 'arret'),
    point(1.35 + decale, chez, cap, 0, 0, 'arret'),
    // L'encre l'arrache : un à-coup, elle résiste, puis monte en se balançant.
    point(1.75 + decale, [chez[0], 1.25, chez[2]], cap, 0.1, 0.14),
    point(3.05 + decale, haut, EST, -0.12, -0.14),
    point(3.7 + decale, [haut[0], haut[1] + 0.25, haut[2]], EST, -0.05, 0.1),
  ]
  const s = haut[2] < 0 ? -1 : 1
  if (i === 0) {
    return [
      ...debut,
      point(4.35, haut, EST, 0, -0.05, 'arret'),
      // Armée loin derrière, puis jetée.
      point(4.95, [haut[0] - 1.8, haut[1] + 0.8, haut[2] - 0.6], EST - 0.4, -0.35, 0.2, 'arret'),
      point(5.25, [-3.2, 4.3, -3], EST - 0.1, 0.1, 0.1),
      point(5.85, devant(3.4, 0.6), EST, 0.14, 0),
      point(6.2, devant(1.6, 0.15), EST, 0.06, 0),
      point(6.45, devant(0.35), EST, 0.02, 0),
      point(6.5, devant(0), EST, 0, 0, 'choc'),
      point(6.62, devant(0.02), EST, -0.02, 0, 'choc'),
      point(7.1, [-1.4, 3.2, -2.2], EST + 0.5, -2.4, 0.7),
      point(7.45, [-2.7, 1.9, -1.8], EST + 1, -4.2, 1.1, 'choc'),
      point(8, [-3, 0.95, -3.6], EST + 1.5, -6.28, 1.57, 'arret'),
      point(12.95, [-3, 0.95, -3.6], EST + 1.5, -6.28, 1.57, 'arret'),
      point(13.45, [-4.3, 1.1, -0.9], EST + 1.9, -6.6, 1.2),
    ]
  }
  if (i === 1) {
    return [
      ...debut,
      point(5.6, haut, EST, 0.05, -0.08, 'arret'),
      point(7.8, [haut[0], haut[1] + 0.3, haut[2]], EST, -0.05, 0.08, 'arret'),
      point(8.4, [haut[0] - 1.9, haut[1] + 0.9, haut[2] + 0.5], EST + 0.4, -0.35, -0.2, 'arret'),
      point(8.68, [-3.2, 4.6, 3.3], EST + 0.1, 0.1, -0.1),
      point(9, devant(2.6, 0.45), EST, 0.1, 0),
      point(9.25, devant(0.4), EST, 0.02, 0),
      point(9.3, devant(0), EST, 0, 0, 'choc'),
      point(9.42, devant(0.02), EST, -0.02, 0, 'choc'),
      point(9.95, [-2.8, 2.5, 1.7], EST - 0.9, -3.8, -1, 'choc'),
      point(10.5, [-3.1, 0.95, 3.6], EST - 1.4, -6.28, -1.57, 'arret'),
      point(12.95, [-3.1, 0.95, 3.6], EST - 1.4, -6.28, -1.57, 'arret'),
      point(13.45, [-3.7, 1.5, 0.9], EST - 1.8, -6.7, -1.2),
    ]
  }
  return [
    ...debut,
    point(6.4, haut, EST, 0.06, 0.06 * s, 'arret'),
    point(10.3, [haut[0], haut[1] + 0.3, haut[2]], EST, -0.04, -0.06, 'arret'),
    point(11.15, [-8, 6.9, 0], EST, -0.55, 0, 'arret'),
    point(11.5, [-5.4, 6.6, 0], EST, -0.1, 0),
    point(11.9, devant(2.2, 0.5), EST, 0.12, 0),
    point(12.15, devant(0.35), EST, 0.02, 0),
    point(12.2, devant(0), EST, 0, 0, 'choc'),
    point(12.5, devant(0.05), EST, -0.03, 0, 'arret'),
    point(13.4, [-4, 1.7, 0], EST, 2.2, 0.3, 'choc'),
    point(13.6, [-4, 1.4, 0], EST, 2.5, 0.35),
  ]
}

/** Quand son tentacule sort du sol, la saisit, et la lâche. */
const PRISES = [
  { sort: 0.6, lache: 5.22 },
  { sort: 0.72, lache: 8.66 },
  { sort: 0.84, lache: 11.48 },
] as const
/** Quand tout saute, et qu'il n'en reste plus rien. */
const SAUTENT = 13.55

export class VoituresDuFinal implements Supplement {
  private routes: Point[][] = []
  private rangs: readonly number[] = []
  private jetees: ReadonlySet<number> = new Set()
  private readonly valeurs = [0, 0, 0, 0, 0, 0]
  private readonly images: (VoitureLancee & { pose: NonNullable<VoitureLancee['pose']> })[] = []
  private readonly milieux = [0, 1, 2].map(() => new THREE.Vector3())

  constructor(private readonly decor: DecorDuDuel) {}

  /** Les voitures qu'il prend cette fois, et toutes celles qui ne sont plus à leur place. */
  choisir(rangs: readonly number[], jetees: ReadonlySet<number>): void {
    this.rangs = rangs
    this.jetees = jetees
    this.routes = rangs.map((rang, i) => route(i, rang))
    this.images.length = 0
    for (const rang of rangs) this.images.push({ rang, ou: { x: 0, y: 0, z: 0 }, tour: 0, etat: 'renvoyee', pose: { cap: 0, tangage: 0, roulis: 0 } } as never)
  }

  avancer(t: number, effets: Readonly<Record<Qui, EffetsDeScene | null>>, partition: Partition): void {
    const rate = partition.MANQUE ?? -1
    const visibles: VoitureLancee[] = []
    for (const [i, chemin] of this.routes.entries()) {
      const quand = rate < 0 ? t : PORTES[rate]!.t
      lire(rate === i ? chute(i, this.rangs[i]!) : chemin, rate === i ? t : quand, this.valeurs)
      const [a, h, b, cap, tangage, roulis] = this.valeurs as [number, number, number, number, number, number]
      const milieu = this.milieux[i]!.set(ARENE.x + a, ARENE.y + h, ARENE.z + b)
      const la = rate === i ? t < 2.4 : quand < SAUTENT
      const image = this.images[i]!
      Object.assign(image.ou, { x: milieu.x, y: milieu.y, z: milieu.z })
      Object.assign(image.pose, { cap, tangage, roulis })
      if (la) visibles.push(image)
      this.porter(i, chemin, quand, rate >= 0, effets.lui)
    }
    this.decor.suivre(this.jetees, visibles)
  }

  private porter(i: number, chemin: readonly Point[], t: number, rate: boolean, lui: EffetsDeScene | null): void {
    const { sort, lache } = PRISES[i]!
    const parti = t - lache
    const sorti = rate ? 0 : palier(sort, sort + 0.6, t) * (1 - palier(0.05, 0.55, parti))
    const serre = palier(sort + 0.55, sort + 0.95, t) * (1 - palier(0, 0.2, parti))
    // Lâchée, il reste là où il l'a jetée, et rentre.
    lire(chemin, Math.min(t, lache), this.valeurs)
    const [a, h, b, cap, tangage] = this.valeurs as [number, number, number, number, number, number]
    AXE.set(Math.sin(cap) * Math.cos(tangage), -Math.sin(tangage), Math.cos(cap) * Math.cos(tangage))
    lui?.signal('porte', { genre: String(i), ou: OU.set(ARENE.x + a, ARENE.y + h, ARENE.z + b), vers: AXE, force: sorti, nombre: serre })
  }
}

/** Manquée : elle la percute, et l'explosion l'envoie au loin. */
function chute(i: number, rang: number): Point[] {
  const demi = MODELES[GAREES[rang]!.modele].long / 2
  const [a, h, b] = COUPS[i]!.poste
  const [ca, ch, cb] = CONTACTS[i]!
  return [
    point(0, [ca - demi - 0.35, ch, cb], EST, 0, 0),
    point(0.25, [a - demi + 0.2, h + 0.9, b], EST, 0.1, 0, 'choc'),
    point(0.75, [a + 1.6, 1.1, b], EST, 0.9, 0.3, 'arret'),
    point(1.45, [a + 1.6, 1.1, b], EST, 0.9, 0.3, 'choc'),
    point(2.4, [a + 7, 5, b + 4], EST + 1, 5, 1.5),
  ]
}

const [OU, AXE] = [new THREE.Vector3(), new THREE.Vector3()]
