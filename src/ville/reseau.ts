import type { Rues, Troncon } from './elements'

/**
 * La forme des carrefours, déduite des rues qui s'y rejoignent : où s'arrondissent les trottoirs, où l'on traverse, où l'on s'arrête.
 * La ville s'en sert pour poser ses trottoirs, et la simulation pour y faire marcher les gens et rouler les voitures.
 */

/** Une rue vue d'un carrefour : elle en part, vers `x, z`. */
export interface Bras {
  readonly troncon: Troncon
  readonly noeud: number
  /** Le carrefour au bout. */
  readonly vers: number
  readonly x: number
  readonly z: number
  readonly long: number
  /** À quelle distance du milieu commence son trottoir, à gauche et à droite en partant. */
  gauche: number
  droite: number
  /** À quelle distance du milieu on la traverse. */
  recul: number
  /** Deux rues qui se prolongent ont leur feu vert ensemble. */
  axe: 'x' | 'z'
}

/** Un coin de trottoir arrondi. */
interface Coin {
  x: number
  z: number
  rayon: number
}

export interface Carrefour {
  readonly x: number
  readonly z: number
  /** Dans l'ordre, en tournant vers la gauche. */
  readonly bras: readonly Bras[]
  readonly coins: readonly Coin[]
  /** Trois rues ou plus : il y a des feux et des passages piétons. */
  readonly feux: boolean
  /** La rue s'arrête là, dans le noir. */
  readonly bout: boolean
}

/** L'arrondi d'un coin, en part du trottoir. */
const ARRONDI = 0.6
/** De la fin de l'arrondi au milieu du passage piéton, puis à la ligne où s'arrêtent les voitures. */
const PASSAGE = 1.5
export const ARRET = 2.6

/** De combien avancer le long d'un bras, puis de l'autre, pour arriver là où se croisent deux lignes à côté d'eux : à gauche du premier, à droite du second. */
export function croiser(angle: number, cote: number, autre: number): [number, number] {
  const [s, c] = [Math.sin(angle), Math.cos(angle)]
  return Math.abs(s) < 0.02 ? [0, 0] : [(autre + cote * c) / s, (cote + autre * c) / s]
}

/** Un point près d'un bras : à cette distance du milieu, et décalé vers la gauche. */
export const lelong = ({ x, z }: { x: number; z: number }, bras: Pick<Bras, 'x' | 'z'>, loin: number, gauche: number): { x: number; z: number } => ({
  x: x + bras.x * loin + bras.z * gauche,
  z: z + bras.z * loin - bras.x * gauche,
})

const angleDe = ({ x, z }: Bras): number => Math.atan2(x, z)
/** De combien tourner vers la gauche pour aller d'un bras à l'autre : un tour entier s'il est seul. */
export const entre = (un: Bras, autre: Bras): number => {
  const angle = (angleDe(autre) - angleDe(un) + 4 * Math.PI) % (2 * Math.PI)
  return angle < 1e-6 ? 2 * Math.PI : angle
}

export function carrefours({ noeuds, troncons }: Pick<Rues, 'noeuds' | 'troncons'>): Carrefour[] {
  return noeuds.map((ici, noeud) => {
    const bras: Bras[] = troncons
      .filter(({ de, a }) => de === noeud || a === noeud)
      .map((troncon) => {
        const vers = troncon.de === noeud ? troncon.a : troncon.de
        const la = noeuds[vers]!
        const long = Math.hypot(la.x - ici.x, la.z - ici.z)
        return { troncon, noeud, vers, x: (la.x - ici.x) / long, z: (la.z - ici.z) / long, long, gauche: 0, droite: 0, recul: 0, axe: 'x' as const }
      })
      .sort((un, autre) => angleDe(un) - angleDe(autre))
    const feux = bras.length > 2
    const coins: Coin[] = []
    bras.forEach((un, i) => {
      const autre = bras[(i + 1) % bras.length]!
      const angle = entre(un, autre)
      if (bras.length < 2) return
      const [t, u] = [un.troncon, autre.troncon]
      const rentrant = angle < Math.PI - 0.03
      const rayon = Math.min(t.trottoir, u.trottoir) * ARRONDI
      const bord = (troncon: Troncon) => troncon.chaussee + (rentrant ? rayon : troncon.trottoir)
      ;[un.gauche, autre.droite] = croiser(angle, bord(t), bord(u))
      if (rentrant) coins.push({ ...lelong(ici, un, un.gauche, bord(t)), rayon })
    })
    for (const un of bras) un.recul = bras.length === 1 ? 14 : Math.max(un.gauche, un.droite, 0) + PASSAGE
    // Les deux rues qui se prolongent le mieux sont la grande : l'autre attend son tour.
    let mieux = Infinity
    let grande: readonly Bras[] = bras.slice(0, 1)
    for (const un of bras) {
      for (const autre of bras) {
        const ecart = Math.abs(entre(un, autre) - Math.PI)
        if (un !== autre && ecart < mieux - 1e-6) [mieux, grande] = [ecart, [un, autre]]
      }
    }
    for (const un of grande) un.axe = 'z'
    return { x: ici.x, z: ici.z, bras, coins, feux, bout: bras.length === 1 }
  })
}

/** D'un point à une rue : la distance au bord de sa chaussée, négative dessus, et vers où est la rue. */
export interface Ecart {
  bord: number
  /** Jusqu'où va le trottoir, depuis ce bord. */
  trottoir: number
  x: number
  z: number
}

/** Répond à « est-ce la rue, ici ? ». */
export class Plan {
  private readonly lignes: readonly { x: number; z: number; dx: number; dz: number; long: number; troncon: Troncon }[]
  private readonly reponse: Ecart = { bord: 0, trottoir: 0, x: 0, z: 0 }

  constructor({ noeuds, troncons }: Pick<Rues, 'noeuds' | 'troncons'>) {
    this.lignes = troncons.map((troncon) => {
      const [de, a] = [noeuds[troncon.de]!, noeuds[troncon.a]!]
      const long = Math.hypot(a.x - de.x, a.z - de.z)
      return { x: de.x, z: de.z, dx: (a.x - de.x) / long, dz: (a.z - de.z) / long, long, troncon }
    })
  }

  /** La rue la plus proche. */
  ecart(x: number, z: number): Readonly<Ecart> {
    const { reponse } = this
    reponse.bord = Infinity
    for (const ligne of this.lignes) {
      const [px, pz] = [x - ligne.x, z - ligne.z]
      const avance = Math.min(Math.max(px * ligne.dx + pz * ligne.dz, 0), ligne.long)
      const [ex, ez] = [ligne.dx * avance - px, ligne.dz * avance - pz]
      const loin = Math.hypot(ex, ez)
      const bord = loin - ligne.troncon.chaussee
      if (bord >= reponse.bord) continue
      reponse.bord = bord
      reponse.trottoir = ligne.troncon.trottoir
      reponse.x = loin > 0 ? ex / loin : 0
      reponse.z = loin > 0 ? ez / loin : 0
    }
    return reponse
  }
}
