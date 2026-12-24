import type { Element, Peinture, Reprise } from './elements'
import { bloc, climatiseur, fleche, immeuble, mot, type Partie, reservoir } from './formes'
import { RUE } from './toits'

/**
 * Le terrain du fouet : à droite de la terrasse, trois bords au-dessus du vide.
 *
 * Un premier toit, trop haut pour y sauter. Une cheminée toute mince, d'où l'on repart avec Espace.
 * Puis un dernier toit, hors de portée tant qu'on ne s'est pas propulsé. De là, le fouet ramène à la terrasse.
 */

/** Le bord droit de la terrasse, et ses deux ouvertures : par où il part, et par où il revient. En z. */
const BORD = -34.5
export const DEPART = { de: 38, a: 50 }
export const ARRIVEE = { de: -24, a: -19 }

const X = -58
const LARGEUR = 12
const AXE = (DEPART.de + DEPART.a) / 2
export const PREMIER = { haut: 8, de: DEPART.de, a: DEPART.a }
/** Un peu de côté, pour qu'on la voie devant le dernier toit. */
export const CHEMINEE = { x: X + 5, haut: 12, de: 15.4, a: 18.6 }
export const DERNIER = { haut: 16, de: -36, a: -24 }
const milieu = ({ de, a }: { de: number; a: number }): number => (de + a) / 2

/** Rien d'autre ne doit pousser ici. */
export function presDeLaCheminee(x: number, z: number): boolean {
  const marge = 24
  return x < BORD && x > X - LARGEUR / 2 - marge && z > DERNIER.de - marge && z < PREMIER.a + marge
}

const toit = (bloc: { haut: number; de: number; a: number }): Element[] => immeuble([X, RUE, milieu(bloc)], [LARGEUR, bloc.haut - RUE, bloc.a - bloc.de])

const mots = (): Peinture[] => [
  mot('LE FOUET', -23, 0, AXE, 1.2, -90),
  fleche(-26, 0, AXE, -90),
  mot('E', -30.5, 0, AXE, 3, -90, 'corail'),

  fleche(X + 1, PREMIER.haut, AXE + 1.6, 170),
  mot('E', X, PREMIER.haut, PREMIER.de + 4.9, 1.6, 180, 'corail'),
  mot('ESPACE', X, PREMIER.haut, PREMIER.de + 2.9, 0.9, 180, 'corail'),
  mot('EN ARRIVANT', X, PREMIER.haut, PREMIER.de + 1.6, 0.7, 180),

  fleche(X + 2.4, DERNIER.haut, milieu(DERNIER), 75),
  mot('E', X + 4.4, DERNIER.haut, milieu(DERNIER) + 0.6, 1.6, 75, 'corail'),
]

export function cheminee(): Partie & { reprises: Reprise[] } {
  const { x, haut, de, a } = CHEMINEE
  return {
    elements: [
      ...toit(PREMIER),
      ...bloc(x, milieu(CHEMINEE), a - de, haut - RUE, a - de, RUE),
      ...toit(DERNIER),
      ...climatiseur(X - 4.2, PREMIER.haut, AXE + 3, 90),
      ...reservoir(X + 3.4, DERNIER.haut, DERNIER.de + 2.6),
    ],
    peintures: mots(),
    reprises: [
      { x: -29, y: 0, z: AXE, cap: -90, rayon: 8 },
      { x: X, y: PREMIER.haut, z: AXE + 2, cap: 180, rayon: 12 },
      { x, y: haut, z: milieu(CHEMINEE), cap: 180, rayon: 8 },
      { x: X, y: DERNIER.haut, z: milieu(DERNIER), cap: 75, rayon: 12 },
    ],
  }
}
