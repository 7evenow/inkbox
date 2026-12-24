import { enRadians } from '../commun/maths'
import type { Element, Peinture, Reprise } from './elements'
import { bloc, boite, climatiseur, fleche, mot, type Partie, reservoir } from './formes'
import { grue } from './grue'

/**
 * De toit en toit : trois immeubles au-dessus du vide, à gauche de la terrasse.
 *
 * Le dash va loin, mais ne fait jamais monter. Chaque toit est donc plus haut que celui d'avant, ou trop loin
 * pour un saut et deux dashs. Entre les deux, il y a toujours une prise, et chaque prise rend de l'encre.
 */

/** La rue, tout en bas. */
export const RUE = -46
/** Le milieu des trois toits, leur largeur, et le bord tourné vers la terrasse. */
export const X = 54.5
const LARGEUR = 12
export const BORD = X - LARGEUR / 2
/** Chaque toit : sa hauteur, là où il commence et là où il finit, en allant vers +z. */
export const PREMIER = { haut: 4.4, de: -27, a: -13 }
export const DEUXIEME = { haut: 7.9, de: 13.5, a: 23.5 }
export const TROISIEME = { haut: 10.9, de: 50.5, a: 62 }
type Toit = typeof PREMIER

/** Le passage ouvert dans le bord de la terrasse, puis celui par où il revient, en z. */
export const SORTIE = { de: -24, a: -19 }
export const RETOUR = { de: 50, a: 62 }
export const AXE_SORTIE = (SORTIE.de + SORTIE.a) / 2
export const AXE_RETOUR = (RETOUR.de + RETOUR.a) / 2

/** Un immeuble : des fenêtres, un toit dallé, et un rebord corail à attraper. */
function immeuble({ haut, de, a }: Toit): Element[] {
  const [epais, rebord] = [0.16, 0.4]
  const [z, profondeur] = [(de + a) / 2, a - de]
  const bord = (dx: number, dz: number, l: number, p: number) => boite([X + dx, haut - epais, z + dz], [l, epais, p], 'corail')
  const [cx, cz] = [(LARGEUR - rebord) / 2 + 0.04, (profondeur - rebord) / 2 + 0.04]
  return [
    boite([X, RUE, z], [LARGEUR, haut - epais - RUE, profondeur], 'immeuble'),
    boite([X, haut - epais, z], [LARGEUR - 2 * rebord + 0.08, epais, profondeur - 2 * rebord + 0.08], 'sol'),
    bord(-cx, 0, rebord, profondeur + 0.08),
    bord(cx, 0, rebord, profondeur + 0.08),
    bord(0, -cz, LARGEUR - 2 * rebord + 0.08, rebord),
    bord(0, cz, LARGEUR - 2 * rebord + 0.08, rebord),
  ]
}

/** Les deux barres qui pendent à la grue, au-dessus du premier vide. */
const BARRES = [
  { y: PREMIER.haut + 2.6, z: PREMIER.a + 8.6 },
  { y: PREMIER.haut + 3.6, z: PREMIER.a + 18.8 },
] as const

/** Un écriteau blanc, devant lui à l'endroit où il faut dasher. `cap` : vers où il est tourné. */
function ecriteau(x: number, y: number, z: number, cap: number, taille: number): Partie {
  const angle = enRadians(cap)
  const epais = 0.06
  const centre = { x: x + (Math.sin(angle) * epais) / 2, y, z: z + (Math.cos(angle) * epais) / 2 }
  return {
    elements: [boite([x, y - taille * 0.7, z], [taille * 5.1, taille * 1.4, epais], 'mur', { cap, fin: true, role: 'decor' })],
    peintures: [{ motif: 'texte', texte: 'DASH', ...centre, taille, cap, matiere: 'violet' }],
  }
}

/** Un grand panneau publicitaire au milieu du vide : il court dessus. De biais, il s'ouvre vers celui qui arrive. */
export const PANNEAU = { x: 58.2, de: 33, a: 46, bas: DEUXIEME.haut - 2, haut: DEUXIEME.haut + 5, cap: -14 }
function panneau(): Partie {
  const { x, de, a, bas, haut, cap } = PANNEAU
  const [z, longueur, epais] = [(de + a) / 2, a - de, 0.5]
  const angle = enRadians(cap)
  const pied = (avance: number) => boite([x + Math.sin(angle) * avance, RUE, z + Math.cos(angle) * avance], [0.36, bas - RUE, 0.36], 'encre', { cap, fin: true })
  const texte = { x: x - (Math.cos(angle) * epais) / 2, y: (bas + haut) / 2, z: z + (Math.sin(angle) * epais) / 2 }
  return {
    elements: [
      boite([x, bas, z], [epais, haut - bas, longueur], 'mur', { cap }),
      boite([x, haut, z], [epais + 0.1, 0.16, longueur + 0.1], 'corail', { cap }),
      pied(-3.4),
      pied(3.4),
    ],
    peintures: [{ motif: 'texte', texte: 'DASH', ...texte, taille: 2.5, cap: 270 + cap, matiere: 'violet' }],
  }
}

/** Au bout, un mur violet barre la route : trop haut pour le sauter, assez mince pour que le dash passe au travers. */
export const MUR = { x: 34.75, bas: -12, haut: 13, epais: 0.5 }
function murViolet(): Partie {
  const { x, bas, haut, epais } = MUR
  const taille = { motif: 'texte', texte: 'DASH', y: haut - 3.2, z: AXE_RETOUR, taille: 2.2 } as const
  return {
    elements: [
      boite([x, bas, AXE_RETOUR], [epais, haut - bas, RETOUR.a - RETOUR.de], 'violet'),
      boite([x, haut, AXE_RETOUR], [epais + 0.1, 0.16, RETOUR.a - RETOUR.de + 0.1], 'corail'),
    ],
    peintures: [{ ...taille, x: x + epais / 2, cap: 90, matiere: 'mur' }],
  }
}

/** Ce qui traîne sur ces toits, loin du passage. */
const mobilier = (): Element[] => [
  ...climatiseur(X + 4.4, PREMIER.haut, -18, 90),
  ...climatiseur(X + 4.4, PREMIER.haut, -21.2, 90),
  boite([X + 4.2, PREMIER.haut, -24.6], [1.3, 1.3, 1.3], 'violet', { cap: 12 }),
  ...climatiseur(X - 4.5, DEUXIEME.haut, 16, 90),
  boite([X - 4.6, DEUXIEME.haut, 20.6], [1.2, 1.2, 1.2], 'jaune', { cap: -14 }),
  boite([X - 4.4, DEUXIEME.haut, 22], [0.9, 0.9, 0.9], 'mur', { cap: 20 }),
  ...reservoir(X + 3.9, TROISIEME.haut, 59.6),
]

/** Ce qui est peint sur chaque toit : les mêmes mots que dans la boucle. */
const mots = (): Peinture[] => [
  mot('LES TOITS', 7, 0, AXE_SORTIE + 1.4, 0.8, 90),
  fleche(13, 0, AXE_SORTIE + 0.6, 90, 2),
  mot('ESPACE', 31, 0, AXE_SORTIE, 0.7, 90, 'corail'),

  fleche(X - 2.6, PREMIER.haut, AXE_SORTIE, 45),
  mot('BARRES', X, PREMIER.haut, PREMIER.a - 3.8, 0.9, 0),
  mot('ESPACE', X, PREMIER.haut, PREMIER.a - 2.2, 0.9, 0, 'corail'),

  fleche(X, DEUXIEME.haut, DEUXIEME.de + 3.4, 15),
  mot('COURSE MURALE', X + 0.8, DEUXIEME.haut, DEUXIEME.a - 3.8, 0.6, 15),
  mot('ESPACE', X + 1, DEUXIEME.haut, DEUXIEME.a - 2.2, 0.9, 15, 'corail'),

  fleche(X + 0.6, TROISIEME.haut, TROISIEME.de + 3.4, -45),
  mot('À TRAVERS', BORD + 3.6, TROISIEME.haut, AXE_RETOUR, 0.9, -90),
  fleche(BORD + 1.8, TROISIEME.haut, AXE_RETOUR, -90),
]

export function toits(): Partie & { reprises: Reprise[] } {
  const [premiere] = BARRES
  const parties = [
    ecriteau(BORD - 0.05, PREMIER.haut - 1.9, AXE_SORTIE, 270, 1.6),
    ecriteau(X, premiere.y + 3.5, premiere.z - 0.5, 180, 1.2),
    panneau(),
    murViolet(),
  ]
  return {
    elements: [
      // Un muret avant le premier vide : il part toujours avec de l'encre.
      ...bloc(20, AXE_SORTIE, 0.35, 0.9, SORTIE.a - SORTIE.de),
      ...[PREMIER, DEUXIEME, TROISIEME].flatMap(immeuble),
      ...grue({ x: X, mat: PREMIER.de - 6, bout: DEUXIEME.de + 4, rue: RUE }, BARRES),
      ...mobilier(),
      ...parties.flatMap((partie) => partie.elements),
    ],
    peintures: [...mots(), ...parties.flatMap((partie) => partie.peintures)],
    reprises: [
      { x: 17, y: 0, z: AXE_SORTIE, cap: 90, rayon: 18 },
      { x: X, y: PREMIER.haut, z: PREMIER.de + 2, cap: 0, rayon: 12 },
      { x: X, y: DEUXIEME.haut, z: DEUXIEME.de + 1.2, cap: 0, rayon: 12 },
      { x: X + 4, y: TROISIEME.haut, z: AXE_RETOUR, cap: -90, rayon: 12 },
    ],
  }
}
