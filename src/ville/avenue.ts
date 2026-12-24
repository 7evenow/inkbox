import type { Element, Peinture, Reprise } from './elements'
import { climatiseur, fleche, immeuble, mot, type Partie } from './formes'
import { RUE } from './toits'

/**
 * L'avenue de la mèche : derrière la terrasse, un couloir de grands immeubles au-dessus du vide.
 *
 * Un premier vide se passe en un balancier, le second en deux ou trois. Au bout, une tour à gravir : d'en haut, il replonge.
 * Elle part du bord de la terrasse, vers -z : `de` et `a` sont des distances depuis ce bord.
 */

/** Le bord arrière de la terrasse, et l'ouverture dans son muret. */
export const BORD = -24.5
export const OUVERTURE = { de: -6, a: 6 }
/** Du milieu de l'avenue à ses façades. */
export const DEMI_LARGEUR = 10
const PROFONDEUR = 15
/** Au bout de sa mèche, il passe parfois plus bas que les toits : il peut descendre jusque-là. */
const FOND = -18

interface Bloc {
  de: number
  a: number
  haut: number
}

/** Là où il se pose entre deux vides. */
export const PREMIERE: Bloc = { de: 30, a: 46, haut: 0 }
export const SECONDE: Bloc = { de: 106, a: 122, haut: 0 }
export const TOUR: Bloc = { de: 138, a: 154, haut: 34 }

/** Les immeubles où la mèche s'accroche. `cote` : 1 vers x positif, -1 de l'autre côté. */
const FACADES: readonly (Bloc & { cote: 1 | -1 })[] = [
  { cote: 1, de: 3, a: 31, haut: 25 },
  { cote: -1, de: 5, a: 33, haut: 31 },
  { cote: 1, de: 47, a: 73, haut: 22 },
  { cote: -1, de: 43, a: 69, haut: 27 },
  { cote: 1, de: 82, a: 108, haut: 30 },
  { cote: -1, de: 78, a: 104, haut: 23 },
]

/** Une distance depuis le bord, en z dans la ville. */
export const enZ = (distance: number): number => BORD - distance

const dresser = (x: number, largeur: number, { de, a, haut }: Bloc): Element[] => immeuble([x, RUE, enZ((de + a) / 2)], [largeur, haut - RUE, a - de])

/** Rien d'autre ne doit pousser ici : il se balance dans l'avenue, et tout autour. */
export function dansLAvenue(x: number, z: number): boolean {
  const marge = 34
  return Math.abs(x) < DEMI_LARGEUR + PROFONDEUR + marge && z < BORD && z > enZ(TOUR.a) - marge
}

const mots = (): Peinture[] => [
  mot('LA MÈCHE', 0, 0, BORD + 6.6, 1.2, 180),
  fleche(0, 0, BORD + 4.6, 180, 1.8),
  mot('30 m', 0, 0, BORD + 2.2, 1.6, 180, 'corail'),
  fleche(0, PREMIERE.haut, enZ(PREMIERE.de + 4), 180),
  mot('60 m', 0, PREMIERE.haut, enZ(PREMIERE.a - 2.4), 1.8, 180, 'corail'),
  fleche(0, SECONDE.haut, enZ(SECONDE.de + 4), 180),
  mot('LA TOUR', 0, SECONDE.haut, enZ(SECONDE.a - 2.4), 1.4, 180, 'corail'),
  fleche(0, TOUR.haut, enZ(TOUR.de + 4), 0),
]

export function avenue(): Partie & { reprises: Reprise[] } {
  return {
    elements: [
      ...FACADES.flatMap((facade) => dresser(facade.cote * (DEMI_LARGEUR + PROFONDEUR / 2), PROFONDEUR, facade)),
      ...[PREMIERE, SECONDE].flatMap((plateforme) => dresser(0, 13, plateforme)),
      ...dresser(0, 16, TOUR),
      ...climatiseur(5, TOUR.haut, enZ(TOUR.a - 3)),
      ...climatiseur(-15, 31, enZ(20), 90),
      ...climatiseur(19, 22, enZ(66)),
    ],
    peintures: mots(),
    reprises: [
      { x: 0, y: 0, z: BORD + 2, cap: 180, rayon: 7, fond: FOND },
      { x: 0, y: PREMIERE.haut, z: enZ(PREMIERE.de + 2), cap: 180, rayon: 16, fond: FOND },
      { x: 0, y: SECONDE.haut, z: enZ(SECONDE.de + 2), cap: 180, rayon: 16, fond: FOND },
      { x: 0, y: TOUR.haut, z: enZ(TOUR.a - 5), cap: 0, rayon: 16, fond: FOND },
    ],
  }
}
