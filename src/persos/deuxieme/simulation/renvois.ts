import { angleCourt } from '../../../commun/maths'
import type { Jeu } from './jeu'

/**
 * Comment elle se renvoie d'un bord. Jamais au hasard : sa façon d'arriver et de repartir choisit.
 * `temps` : combien elle tient le bord, en secondes. `avance` : de combien son corps passe par-dessus, en mètres, au plus. Le geste dessiné compte dessus
 * (`r1-poses/outils/cuire_variantes.py`) : plus loin, ses pieds ou ses mains glisseraient. `vite` et `haut` : sa part de la vitesse et de la hauteur du renvoi.
 */
export const RENVOIS = {
  /** À plat, tout droit : par-dessus ses deux mains. */
  mains: { temps: 0.13, avance: 1.35, vite: 1, haut: 1 },
  /** Elle arrive d'en haut : accroupie sur le bord. */
  pieds: { temps: 0.13, avance: 0.5, vite: 1, haut: 1 },
  /** Elle repart de côté : tout son corps pivote autour d'une main. */
  main: { temps: 0.19, avance: 0.6, vite: 1, haut: 1 },
  /** Elle repart en arrière : les deux pieds contre le bord. */
  'demi-tour': { temps: 0.15, avance: 0, vite: 1, haut: 1 },
  /** Espace gardé : pieds joints, toute droite vers le ciel. */
  ciel: { temps: 0.13, avance: 0.12, vite: 0.2, haut: 1.9 },
  /** Le bord est tout près : un seul pied, en pleine course. */
  foulee: { temps: 0.08, avance: 0.9, vite: 1, haut: 0.7 },
} as const
export type GenreDeRenvoi = keyof typeof RENVOIS
/** `aGauche` : elle part vers sa gauche, ou c'est son pied gauche qui pousse. */
export interface Renvoi {
  readonly genre: GenreDeRenvoi
  readonly aGauche: boolean
}

/** Elle le choisit ce temps-là avant le bord, en secondes : son corps s'y prépare. */
export const SE_PREPARE = 0.2
/** Tant qu'il tient Espace sans qu'on sache s'il le garde, elle attend encore, jusque-là, en secondes. Ensuite elle se prépare quand même, et se ravise s'il le garde. */
export const AU_PLUS_TARD = 0.1
/** Elle repart de côté au-delà du premier angle, et en arrière au-delà du second. Elle arrive d'en haut à partir de cette pente. En radians. */
const [DE_COTE, EN_ARRIERE, D_EN_HAUT] = [0.7, 2, -0.3]
/** Un vol plus court que ça est une foulée, en secondes. */
const TOUT_PRES = 0.34

/** Espace tombe dans la fenêtre : tapé, elle repart là où il pousse ; gardé, vers le haut. On ne le sait qu'un instant plus tard : voir `suivreCroix`. */
export function prendreCroix({ pouvoirs }: Jeu): void {
  pouvoirs.croix = 0
  pouvoirs.croixGardee = false
}

/** Il lâche Espace, ou le garde assez pour repartir vers le haut, même si elle s'apprêtait à repartir autrement. */
export function suivreCroix({ ordres, pouvoirs }: Jeu, dt: number): void {
  if (pouvoirs.croix === null) return
  pouvoirs.croix = ordres.sautGarde ? pouvoirs.croix + dt : null
  if (pouvoirs.croix === null || pouvoirs.croix < pouvoirs.reglages.propulsion.garde) return
  pouvoirs.croix = null
  pouvoirs.croixGardee = true
  if (pouvoirs.renvoi) pouvoirs.renvoi = { ...pouvoirs.renvoi, genre: 'ciel' }
}

export function choisirLeRenvoi({ corps, ordres, pouvoirs }: Jeu): Renvoi {
  const { bordTouche, elan, venue } = pouvoirs
  const bord = elan?.bord ?? bordTouche
  const tour = ordres.force > 0.3 ? angleCourt(Math.atan2(ordres.x, ordres.z) - venue.cap) : 0
  const aGauche = tour > 0
  if (pouvoirs.croixGardee) return { genre: 'ciel', aGauche }
  // Une barre ou un poteau se prend à deux mains.
  if (bord && bord.genre !== 'bord') return { genre: 'mains', aGauche }
  if (Math.abs(tour) > EN_ARRIERE) return { genre: 'demi-tour', aGauche }
  if (Math.abs(tour) > DE_COTE) return { genre: 'main', aGauche }
  if (venue.pente < D_EN_HAUT) return { genre: 'pieds', aGauche }
  // Un pied, puis l'autre : d'une fois sur l'autre, elle change.
  if (venue.duree < TOUT_PRES) return { genre: 'foulee', aGauche: (pouvoirs.foulees++ & 1) === 0 }
  return { genre: 'mains', aGauche: corps.direction > 0 }
}
