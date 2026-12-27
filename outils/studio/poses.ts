/** Les poses clés des gestes de combat du deuxième perso, telles qu'elles sont écrites dans `sources-perso/deuxieme/`. `poses.py` les y lit. */

/** Ce qui se retouche dans une pose. `ou` : ses hanches. `g`, `d` : ses poings. `cg`, `cd` : ses coudes. `pasG`, `pasD` : ses chevilles. Le reste : des angles. */
export type NomDeValeur = 'ou' | 'avant' | 'gauche' | 'tour' | 'regarde' | 'menton' | 'g' | 'd' | 'cg' | 'cd' | 'pasG' | 'pasD'
/** Un point, en (côté, devant, haut), ou un angle en degrés. */
export type Valeur = number | readonly number[]
export type Valeurs = Partial<Record<NomDeValeur, Valeur>>
/** Un nom, et trois nombres. */
type Triplet = readonly number[]

export interface Pose {
  /** Où elle est dans le geste, de 0 à 1. */
  readonly u: number
  readonly tronc: readonly Triplet[]
  readonly tete: Triplet
  /** À quel point chaque pied est posé où on l'a dit : le gauche, le droit. */
  readonly cale: readonly number[]
  readonly lieux: Partial<Record<'g' | 'd' | 'cg' | 'cd', Triplet>>
  /** Les poings posés à une place qui a un nom, comme « garde » : elle suit son buste. */
  readonly noms?: Partial<Record<string, string>>
  /** Rien : elle est partagée avec d'autres gestes, ou calculée. Elle ne se retouche pas ici. */
  readonly ligne?: number
  readonly valeurs?: Valeurs
  readonly calcules?: readonly NomDeValeur[]
  readonly vire?: number
  readonly partage?: Triplet
  /** Là où regardent ses hanches, quand c'est écrit à part de ses épaules. */
  readonly hanches?: number
}

export interface GesteEcrit {
  readonly duree: number
  readonly boucle: boolean
  readonly fichier: string | null
  readonly poses: readonly Pose[]
  /** Les moments où un poing ou un coude passe par une place de plus, entre deux poses. */
  readonly passages: Partial<Record<string, readonly number[]>>
  /** Relevé sur un vrai mouvement : aucune partie du corps ne prend d'avance en plus. */
  readonly releve?: true
}

interface Poses {
  /** Mètres par unité de dessin. */
  readonly echelle: number
  /** L'avance de chaque partie du corps sur le poing, en secondes. */
  readonly avance: Readonly<Record<string, number>>
  /** Du poignet au poing, au repos, en (côté, devant, haut). */
  readonly poing: Readonly<Record<string, Triplet>>
  readonly gestes: Readonly<Record<string, GesteEcrit>>
}

const lus = import.meta.glob<Poses>('./poses.json', { eager: true, import: 'default' })
/** Sans `poses.json`, le studio montre les gestes sans pouvoir les retoucher. */
export const POSES: Poses = Object.values(lus)[0] ?? { echelle: 1, avance: {}, poing: {}, gestes: {} }

export const ANGLES: Readonly<Partial<Record<NomDeValeur, string>>> = { avant: 'Buste en avant', gauche: 'Buste à gauche', tour: 'Buste tourné', menton: 'Menton', regarde: 'Regard' }
export const POINTS: Readonly<Partial<Record<NomDeValeur, string>>> = {
  ...{ d: 'Poing droit', g: 'Poing gauche', cd: 'Coude droit', cg: 'Coude gauche' },
  ...{ pasD: 'Pied droit', pasG: 'Pied gauche', ou: 'Hanches' },
}
export const TOUTES = [...Object.keys(POINTS), ...Object.keys(ANGLES)] as readonly NomDeValeur[]

/** Ce que `P(...)` prend quand rien n'est écrit. Pour un poing ou un coude, rien : il passe là où sa route le mène. */
const SANS_RIEN: Readonly<Valeurs> = { ou: [0, 0, 0], avant: 0, gauche: 0, tour: 0, regarde: 0, menton: 8 }
export const ecrite = (pose: Pose, nom: NomDeValeur): Valeur | undefined => pose.valeurs?.[nom] ?? SANS_RIEN[nom]

/** Peut-on y toucher ? Un pied qui n'est pas posé suit la jambe, pas une place. */
export function retouchable(pose: Pose, nom: NomDeValeur): boolean {
  if (!pose.valeurs || pose.calcules?.includes(nom)) return false
  if (nom === 'pasG' || nom === 'pasD') return pose.valeurs[nom] !== undefined && pose.cale[nom === 'pasG' ? 0 : 1]! > 0.5
  return true
}

/** La même valeur, arrondie comme elle sera écrite. */
export const arrondir = (valeur: Valeur): Valeur => (typeof valeur === 'number' ? Math.round(valeur) : valeur.map(Math.round))
export const pareilles = (a: Valeur | undefined, b: Valeur | undefined): boolean => JSON.stringify(a) === JSON.stringify(b)

/** Vient-elle d'ailleurs (de Claude, de la base) ? On ne garde que ce qui a la bonne forme. */
export function lireValeurs(pose: Pose | undefined, brut: unknown): Valeurs {
  const gardees: Valeurs = {}
  if (!pose || typeof brut !== 'object' || brut === null) return gardees
  for (const nom of TOUTES) {
    const valeur = (brut as Record<string, unknown>)[nom]
    if (valeur === undefined || !retouchable(pose, nom)) continue
    const nombres = Array.isArray(valeur) ? valeur : [valeur]
    if (nombres.length !== (nom in ANGLES ? 1 : 3) || !nombres.every((n) => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) < 3000)) continue
    gardees[nom] = arrondir(nom in ANGLES ? (nombres[0] as number) : (nombres as number[]))
  }
  return gardees
}
