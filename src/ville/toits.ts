import { enRadians } from '../commun/maths'
import type { Barre, Element, Peinture, Reprise } from './elements'
import { bloc, boite, cylindre, fleche, mot, type Partie } from './formes'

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

/** Une grue au-dessus du vide, et deux barres qui pendent à sa flèche. */
function grue(): Element[] {
  const fleche = 16.5
  const [debut, fin] = [PREMIER.a - 5, DEUXIEME.de + 4]
  const milieu = (debut + fin) / 2
  const enPlus = { fin: true, role: 'decor' } as const
  const elements: Element[] = []
  for (const cote of [-0.6, 0.6]) elements.push(boite([X + cote, fleche, milieu], [0.16, 0.16, fin - debut], 'jaune', enPlus))
  elements.push(boite([X, fleche + 1.1, milieu], [0.16, 0.16, fin - debut], 'jaune', enPlus))
  for (let z = debut; z <= fin; z += 2) {
    elements.push(boite([X, fleche, z], [1.2, 0.1, 0.1], 'jaune', enPlus), cylindre([X, fleche, z], 0.05, 1.1, 'jaune', enPlus))
  }
  for (const { y, z } of BARRES) {
    const longueur = 6.4
    const barre: Barre = { forme: 'barre', x: X, y, z, longueur, rayon: 0.055, matiere: 'corail' }
    elements.push(barre, boite([X, fleche - 0.2, z], [longueur, 0.18, 0.18], 'encre', enPlus))
    for (const cote of [-1, 1]) elements.push(cylindre([X + (cote * (longueur - 0.3)) / 2, y, z], 0.025, fleche - 0.2 - y, 'encre', enPlus))
  }
  return elements
}
const BARRES = [
  { y: PREMIER.haut + 2.6, z: PREMIER.a + 8.6 },
  { y: PREMIER.haut + 3.6, z: PREMIER.a + 18.8 },
]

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
    peintures: [{ motif: 'texte', texte: 'INK', ...texte, taille: 4.4, cap: 270 + cap, matiere: 'violet' }],
  }
}

/** Au bout, un mur violet barre la route : trop haut pour le sauter, assez mince pour que le dash passe au travers. */
export const MUR = { x: 35.1, haut: 13, epais: 0.5 }
function murViolet(): Partie {
  const { x, haut, epais } = MUR
  const taille = { motif: 'texte', texte: 'DASH', y: haut - 3.4, z: AXE_RETOUR, taille: 2.6 } as const
  return {
    elements: [
      boite([x, -1, AXE_RETOUR], [epais, haut + 1, RETOUR.a - RETOUR.de], 'violet'),
      boite([x, haut, AXE_RETOUR], [epais + 0.1, 0.16, RETOUR.a - RETOUR.de + 0.1], 'corail'),
    ],
    peintures: [{ ...taille, x: x + epais / 2, cap: 90, matiere: 'mur' }],
  }
}

export function toits(): Partie & { reprises: Reprise[] } {
  const parties = [panneau(), murViolet()]
  const peintures: Peinture[] = [
    mot('LES TOITS', 7, 0, AXE_SORTIE + 0.6, 1.2, 90),
    fleche(13, 0, AXE_SORTIE + 0.6, 90, 2),
    mot('ESPACE', 29.4, 0, AXE_SORTIE, 0.9, 90, 'corail'),
    mot('PUIS DASH', 31.6, 0, AXE_SORTIE, 0.9, 90),
    fleche(X, PREMIER.haut, PREMIER.a - 3, 0),
    fleche(X, DEUXIEME.haut, DEUXIEME.a - 3, 20),
    fleche(BORD + 3, TROISIEME.haut, AXE_RETOUR, -90),
  ]
  return {
    elements: [
      // Un muret avant le premier vide : il part toujours avec de l'encre.
      ...bloc(20, AXE_SORTIE, 0.35, 0.9, SORTIE.a - SORTIE.de),
      ...[PREMIER, DEUXIEME, TROISIEME].flatMap(immeuble),
      ...grue(),
      ...parties.flatMap((partie) => partie.elements),
    ],
    peintures: [...peintures, ...parties.flatMap((partie) => partie.peintures)],
    reprises: [
      { x: 17, y: 0, z: AXE_SORTIE, cap: 90, rayon: 18 },
      { x: X, y: PREMIER.haut, z: PREMIER.de + 2, cap: 0, rayon: 12 },
      { x: X, y: DEUXIEME.haut, z: DEUXIEME.de + 1.2, cap: 0, rayon: 12 },
      { x: X + 4, y: TROISIEME.haut, z: AXE_RETOUR, cap: -90, rayon: 12 },
    ],
  }
}
