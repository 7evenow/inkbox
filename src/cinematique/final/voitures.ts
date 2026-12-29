/**
 * Les trois voitures du final et les tentacules qui les portent, l'encre qui file les chercher, et la caméra qui suit tout ça.
 * Chacune suit sa route, écrite au même temps que la partition : une courbe qui passe par ses points sans à-coups, et ne casse que là
 * où un coup la frappe. La deuxième est tranchée en deux : ses moitiés finissent chacune de son côté.
 */

import * as THREE from 'three'
import type { EffetsDeScene } from '../../affichage/scene-effets'
import { borner, palier } from '../../commun/maths'
import type { VoitureLancee } from '../../simulation/boss/voiture-lancee'
import { MODELES } from '../../simulation/rue/modeles'
import { GAREES } from '../../ville/grand-quartier/toit-du-parking'
import type { DecorDuDuel, Moitie } from '../duel/decor'
import { type Cadre, placer, type Supplement } from '../duel/duel'
import type { Partition, Place, Qui } from '../duel/partition'
import type { AncreDePrise } from '../film/format'
import { Camera } from '../film/prises'
import { CLES } from './camera'
import { ARENE, CHEMINS, CONTACTS, COUPS, DECALE, ESQUIVE, PORTES } from './partition'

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

/** Quand son tentacule l'arrache de sa place, et quand il la lâche. */
const PRISES = [
  { arrache: 1.6, lache: 4.9 },
  { arrache: 2.3, lache: 9.1 },
  { arrache: 2.5, lache: 14 },
] as const
/** Quand sa lame tranche la deuxième, et quand tout saute. */
const [COUPE, SAUTENT] = [11.5, 15.85]

/** La route de la voiture `i`, partie de sa place. */
function route(i: number, rang: number): Point[] {
  const garee = GAREES[rang]!
  const demi = MODELES[garee.modele].long / 2
  const chez: Place = [garee.a - DECALE, MILIEU, garee.b]
  const cap = (garee.cap * Math.PI) / 180
  const haut = EN_L_AIR[i]!
  const [ca, ch, cb] = CONTACTS[i]!
  const { arrache } = PRISES[i]!
  const debut: Point[] = [
    point(0, chez, cap, 0, 0, 'arret'),
    point(arrache, chez, cap, 0, 0, 'arret'),
    // L'encre l'arrache : un à-coup, elle résiste, puis monte en se balançant.
    point(arrache + 0.3, [chez[0], 1.3, chez[2]], cap, 0.12, 0.18),
    point(arrache + 1.3, haut, EST, -0.12, -0.14),
    point(arrache + 1.9, [haut[0], haut[1] + 0.25, haut[2]], EST, -0.05, 0.1),
  ]
  if (i === 0) {
    return [
      ...debut,
      // Armée loin derrière, puis jetée au ras du sol.
      point(4.3, haut, EST, 0, -0.05, 'arret'),
      point(4.75, [haut[0] - 1.6, haut[1] + 0.5, haut[2] - 0.4], EST - 0.45, -0.35, 0.25, 'arret'),
      point(5.1, [-3.6, 2.9, -2], EST - 0.15, 0.12, 0.12),
      point(5.55, [-2, 1.7, -0.3], EST, 0.05, 0),
      point(6.15, [0.7, 1.55, 0], EST, -0.02, 0),
      point(6.2, [0.9, 1.55, 0], EST, -0.02, 0, 'choc'),
      // Son coup de pied par-dessous la renvoie en l'air, cul par-dessus tête.
      point(6.75, [1.5, 4.4, 0], EST + 0.4, -1.7, 0.3),
      point(7.35, [-1.6, 4, -1.2], EST + 1, -3.9, 0.8),
      point(7.9, [-4.8, 0.95, -3.8], EST + 1.5, -6.28, 1.57, 'choc'),
      point(8.7, [-7.2, 0.95, -5.3], EST + 2.3, -6.28, 1.57, 'arret'),
      point(15.5, [-7.2, 0.95, -5.3], EST + 2.3, -6.28, 1.57, 'arret'),
      point(16, [-8.2, 1.6, -5.8], EST + 2.6, -6.6, 1.3),
    ]
  }
  if (i === 1) {
    const nez = ca - demi
    return [
      ...debut,
      point(8.5, [haut[0], haut[1] + 0.3, haut[2]], EST, -0.05, 0.08, 'arret'),
      point(8.95, [haut[0] - 1.9, haut[1] + 0.9, haut[2] + 0.5], EST + 0.4, -0.35, -0.2, 'arret'),
      point(9.35, [-3.2, 5, 3], EST + 0.15, 0.1, -0.1),
      point(10.2, [-1.9, 5.5, 0.9], EST, 0.14, 0),
      point(10.85, [nez - 0.55, ch + 0.15, cb], EST, 0.05, 0),
      point(11, [nez, ch, cb], EST, 0, 0, 'choc'),
      point(11.1, [nez + 0.04, ch, cb], EST, -0.03, 0, 'choc'),
      point(COUPE, [-3.1, 2.3, ESQUIVE], EST + 0.1, 0.25, 0.1, 'choc'),
      point(COUPE + 0.1, [-3.1, 2.3, ESQUIVE], EST + 0.1, 0.25, 0.1),
    ]
  }
  const nez = ca - demi
  return [
    ...debut,
    point(13.6, [haut[0], haut[1] + 0.3, haut[2]], EST, -0.04, -0.06, 'arret'),
    // Armée pendant qu'elle vole encore, et jetée droit sur elle.
    point(13.9, [-8.2, 7, 1], EST, -0.55, 0.2, 'arret'),
    point(14.15, [-6, 7.6, 0.6], EST, -0.2, 0.1),
    point(14.65, [-2, 7.2, 0], EST, 0.1, 0),
    point(14.95, [nez - 0.15, ch, cb], EST, 0.02, 0),
    point(15, [nez, ch, cb], EST, 0, 0, 'choc'),
    point(15.14, [nez + 0.03, ch, cb], EST, -0.03, 0, 'choc'),
    point(15.55, [-4.1, 1.5, ESQUIVE], EST, 1.3, 0.3, 'choc'),
    point(15.85, [-4, 1.35, ESQUIVE], EST, 1.5, 0.35),
  ]
}

/** Où finit chaque moitié : l'une de son côté, l'autre par-dessus la camionnette, qu'elle ne doit pas traverser. */
function moitie(cote: -1 | 1): Point[] {
  const depart = point(COUPE, [-3.1, 2.3, ESQUIVE], EST + 0.1, 0.25, 0.1, 'choc')
  const b = ESQUIVE
  if (cote > 0) {
    const [loin, couche] = [b + 3.2, -1.57]
    return [
      depart,
      point(COUPE + 0.3, [-4.4, 2.3, b + 1.5], EST + 0.15, 0.1, -0.7),
      point(COUPE + 0.8, [-6.6, 0.8, b + 2.8], EST + 0.45, -0.2, -1.5, 'choc'),
      point(COUPE + 1.6, [-7.8, 0.8, loin], EST + 0.8, -0.2, couche, 'arret'),
      point(SAUTENT, [-7.8, 0.8, loin], EST + 0.8, -0.2, couche, 'arret'),
    ]
  }
  return [
    depart,
    point(COUPE + 0.3, [-5.2, 3.9, b - 1.2], EST - 0.2, -0.2, 0.8),
    point(COUPE + 0.6, [-7.8, 4, b - 2], EST - 0.5, -0.6, 1.6),
    point(COUPE + 1.1, [-10.8, 0.8, b - 2.4], EST - 0.8, -0.2, 1.57, 'choc'),
    point(COUPE + 1.7, [-12, 0.8, b - 2.6], EST - 1, -0.2, 1.57, 'arret'),
    point(SAUTENT, [-12, 0.8, b - 2.6], EST - 1, -0.2, 1.57, 'arret'),
  ]
}

type Image = VoitureLancee & { pose: NonNullable<VoitureLancee['pose']>; moities?: readonly [Moitie, Moitie] }

export class VoituresDuFinal implements Supplement {
  private routes: Point[][] = []
  private readonly moities = [moitie(-1), moitie(1)] as const
  private rangs: readonly number[] = []
  private jetees: ReadonlySet<number> = new Set()
  private readonly valeurs = [0, 0, 0, 0, 0, 0]
  private readonly images: Image[] = []
  private readonly camera = new Camera(CLES, ARENE.y)
  /** Jusqu'où chaque traînée d'encre est allée. */
  private readonly trainees = [0, 0, 0]

  constructor(private readonly decor: DecorDuDuel) {}

  /** Les voitures qu'il prend cette fois, et toutes celles qui ne sont plus à leur place. */
  choisir(rangs: readonly number[], jetees: ReadonlySet<number>): void {
    this.rangs = rangs
    this.jetees = jetees
    this.routes = rangs.map((rang, i) => route(i, rang))
    this.trainees.fill(0)
    this.camera.revenir()
    this.images.length = 0
    for (const rang of rangs) this.images.push({ rang, ou: { x: 0, y: 0, z: 0 }, tour: 0, etat: 'renvoyee', pose: { cap: 0, tangage: 0, roulis: 0 } } as never)
  }

  filmer(t: number, dt: number, attend: boolean, partition: Partition): Cadre | null {
    // Manquée, la suite a ses propres plans.
    if (partition.MANQUE !== undefined || this.routes.length === 0) return null
    return this.camera.cadrer(t, dt, attend, (nom, quand, sortie) => this.ancre(nom, quand, sortie) ?? sortie)
  }

  /** Où est ce qu'une prise suit, à cet instant. Null : la scène s'en charge. */
  ancre(nom: AncreDePrise, quand: number, sortie: THREE.Vector3): THREE.Vector3 | null {
    if (nom === 'elle' || nom === 'lui') {
      // Sa place moyenne sur un instant : la caméra la suit sans ses à-coups.
      sortie.set(0, 0, 0)
      for (let k = -2; k <= 2; k++) {
        placer(ARENE, CHEMINS[nom], quand + k * 0.07, ICI)
        sortie.addScaledVector(ICI, 0.2)
      }
      return sortie
    }
    const route = this.routes[['v1', 'v2', 'v3'].indexOf(nom)]
    if (!route) return null
    lire(route, quand, this.valeurs)
    return sortie.set(ARENE.x + this.valeurs[0]!, ARENE.y + this.valeurs[1]!, ARENE.z + this.valeurs[2]!)
  }

  avancer(t: number, effets: Readonly<Record<Qui, EffetsDeScene | null>>, partition: Partition, os: (qui: Qui, nom: string) => THREE.Vector3): void {
    const rate = partition.MANQUE ?? -1
    const visibles: Image[] = []
    for (const [i, chemin] of this.routes.entries()) {
      const quand = rate < 0 ? t : PORTES[rate]!.t
      const image = this.images[i]!
      this.lire(rate === i ? chute(i, this.rangs[i]!) : chemin, rate === i ? t : quand, image.ou, image.pose)
      if (i === 1 && rate !== 1 && quand >= COUPE) {
        image.moities = this.moities.map((une) => {
          const morceau = { ou: { x: 0, y: 0, z: 0 }, pose: { cap: 0, tangage: 0, roulis: 0 } }
          this.lire(une, quand, morceau.ou, morceau.pose)
          return morceau
        }) as unknown as [Moitie, Moitie]
      } else delete image.moities
      if (rate === i ? t < 2.4 : quand < SAUTENT) visibles.push(image)
      this.porter(i, chemin, quand, rate >= 0, effets.lui)
      if (rate < 0) this.trainer(i, t, effets.lui)
    }
    this.decor.suivre(this.jetees, visibles)
    this.saisir(rate < 0 ? t : 0, effets.lui, os)
  }

  private lire(chemin: readonly Point[], t: number, ou: { x: number; y: number; z: number }, pose: { cap: number; tangage: number; roulis: number }): void {
    lire(chemin, t, this.valeurs)
    const [a, h, b, cap, tangage, roulis] = this.valeurs as [number, number, number, number, number, number]
    Object.assign(ou, { x: ARENE.x + a, y: ARENE.y + h, z: ARENE.z + b })
    Object.assign(pose, { cap, tangage, roulis })
  }

  private porter(i: number, chemin: readonly Point[], t: number, rate: boolean, lui: EffetsDeScene | null): void {
    const { arrache, lache } = PRISES[i]!
    const sort = arrache - 0.45
    const parti = t - lache
    const sorti = rate ? 0 : palier(sort, sort + 0.45, t) * (1 - palier(0.05, 0.5, parti))
    const serre = palier(sort + 0.4, sort + 0.75, t) * (1 - palier(0, 0.2, parti))
    // Lâchée, il reste là où il l'a jetée, et rentre.
    lire(chemin, Math.min(t, lache), this.valeurs)
    const [a, h, b, cap, tangage] = this.valeurs as [number, number, number, number, number, number]
    AXE.set(Math.sin(cap) * Math.cos(tangage), -Math.sin(tangage), Math.cos(cap) * Math.cos(tangage))
    lui?.signal('porte', { genre: String(i), ou: OU.set(ARENE.x + a, ARENE.y + h, ARENE.z + b), vers: AXE, force: sorti, nombre: serre })
  }

  /** De ses pieds à la voiture qu'il va prendre, l'encre file au sol. */
  private trainer(i: number, t: number, lui: EffetsDeScene | null): void {
    const { arrache } = PRISES[i]!
    const part = palier(arrache - 0.95, arrache - 0.1, t)
    const garee = GAREES[this.rangs[i]!]!
    const [a, b] = [garee.a - DECALE, garee.b]
    while (this.trainees[i]! < Math.floor(part * 14)) {
      const u = ++this.trainees[i]! / 14
      OU.set(ARENE.x - 4 + (a + 4) * u, ARENE.y + 0.03, ARENE.z + b * u)
      lui?.signal('mare', { ou: OU, force: 0.45 + 0.35 * u, nombre: 2.5 })
      lui?.signal('gouttes', { ou: OU, vers: HAUT, force: 1.1, nombre: 9 })
    }
  }

  /** Un tentacule sorti de sous lui la cueille à la cheville, la fait tournoyer, et la lance. */
  private saisir(t: number, lui: EffetsDeScene | null, os: (qui: Qui, nom: string) => THREE.Vector3): void {
    const sorti = palier(11.95, 12.2, t) * (1 - palier(13, 13.3, t))
    const serre = palier(12.14, 12.24, t) * (1 - palier(12.93, 13, t))
    if (sorti > 0 && t < 12.97) CHEVILLE.copy(os('elle', 'piedG'))
    placer(ARENE, CHEMINS.lui, t, RACINE)
    lui?.signal('porte', { genre: '3', ou: CHEVILLE, vers: RACINE, force: sorti, nombre: serre })
  }
}

/** Manquée : elle la percute, et l'explosion l'envoie au loin. */
function chute(i: number, rang: number): Point[] {
  const demi = MODELES[GAREES[rang]!.modele].long / 2
  const [a, h, b] = COUPS[i]!.poste
  const [, ch, cb] = CONTACTS[i]!
  return [
    point(0, [a - demi - 1.2, ch, cb], EST, 0, 0),
    point(0.25, [a - demi + 0.2, h + 0.9, b], EST, 0.1, 0, 'choc'),
    point(0.75, [a + 1.6, 1.1, b], EST, 0.9, 0.3, 'arret'),
    point(1.45, [a + 1.6, 1.1, b], EST, 0.9, 0.3, 'choc'),
    point(2.4, [a + 7, 5, b + 4], EST + 1, 5, 1.5),
  ]
}

const [OU, AXE, ICI, CHEVILLE, RACINE] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
const HAUT = new THREE.Vector3(0, 1, 0)
