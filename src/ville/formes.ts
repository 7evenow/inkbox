import type { Barre, Boite, Cylindre, Element, Matiere, Peinture, Pente } from './elements'

/** De quoi écrire une ville en peu de mots : une place, des mesures, une matière. */

type Place = readonly [x: number, y: number, z: number]
type Mesures = readonly [largeur: number, hauteur: number, profondeur: number]
type Plus = Partial<Pick<Boite, 'cap' | 'role' | 'fin' | 'masque'>>

/** Un morceau de ville : ce qui se touche, et ce qui est peint dessus. */
export interface Partie {
  elements: Element[]
  peintures: Peinture[]
}

export const boite = ([x, y, z]: Place, [largeur, hauteur, profondeur]: Mesures, matiere: Matiere, plus: Plus = {}): Boite => ({
  forme: 'boite',
  x,
  y,
  z,
  largeur,
  hauteur,
  profondeur,
  matiere,
  ...plus,
})

export const pente = ([x, y, z]: Place, [largeur, hauteur, profondeur]: Mesures, matiere: Matiere, plus: Plus = {}): Pente => ({
  forme: 'pente',
  x,
  y,
  z,
  largeur,
  hauteur,
  profondeur,
  matiere,
  ...plus,
})

export const cylindre = (
  [x, y, z]: Place,
  rayon: number,
  hauteur: number,
  matiere: Matiere,
  plus: Plus & Pick<Cylindre, 'prise'> = {},
): Cylindre => ({ forme: 'cylindre', x, y, z, rayon, hauteur, matiere, ...plus })

const REBORD = 0.16
/** L'épaisseur d'un muret, et la hauteur du grillage planté dessus. */
const [MURET, GRILLAGE] = [0.5, 5]

/** Un bloc blanc au rebord corail : on peut monter dessus. `base` : la hauteur du sol sous lui. */
export function bloc(x: number, z: number, largeur: number, hauteur: number, profondeur: number, base = 0): Element[] {
  return [
    boite([x, base, z], [largeur, hauteur - REBORD, profondeur], 'mur'),
    boite([x, base + hauteur - REBORD, z], [largeur + 0.08, REBORD, profondeur + 0.08], 'corail'),
  ]
}

/** Un immeuble : des fenêtres, un toit dallé, et un rebord corail à attraper. */
export function immeuble([x, y, z]: Place, [largeur, hauteur, profondeur]: Mesures): Element[] {
  const rebord = 0.4
  const toit = y + hauteur - REBORD
  const bord = (dx: number, dz: number, l: number, p: number) => boite([x + dx, toit, z + dz], [l, REBORD, p], 'corail')
  const [cx, cz] = [(largeur - rebord) / 2 + 0.04, (profondeur - rebord) / 2 + 0.04]
  const dedans = largeur - 2 * rebord + 0.08
  return [
    boite([x, y, z], [largeur, hauteur - REBORD, profondeur], 'immeuble'),
    boite([x, toit, z], [dedans, REBORD, profondeur - 2 * rebord + 0.08], 'sol'),
    bord(-cx, 0, rebord, profondeur + 0.08),
    bord(cx, 0, rebord, profondeur + 0.08),
    bord(0, -cz, dedans, rebord),
    bord(0, cz, dedans, rebord),
  ]
}

/** Une barre où se suspendre, posée en travers sur deux montants. `y` : sa hauteur dans la ville. */
export function barreSurMontants(x: number, y: number, z: number, longueur: number, sol = 0): Element[] {
  const montant = (cote: number) => cylindre([x + (cote * longueur) / 2, sol, z], 0.09, y - sol + 0.25, 'encre', { fin: true })
  const barre: Barre = { forme: 'barre', x, y, z, longueur, rayon: 0.055, matiere: 'corail' }
  return [barre, montant(-1), montant(1)]
}

/** Un poteau à attraper en l'air, pour tourner autour. */
export const poteau = (x: number, z: number, hauteur: number): Element[] => [
  cylindre([x, 0, z], 0.32, 0.12, 'encre', { fin: true, role: 'decor' }),
  cylindre([x, 0, z], 0.08, hauteur, 'corail', { fin: true, prise: 'poteau' }),
  cylindre([x, hauteur, z], 0.12, 0.1, 'encre', { fin: true, role: 'decor' }),
]

/** Une gouttière contre un mur. `cap` : vers où le mur est tourné. `x, z` : un point du mur. */
export function gouttiere(x: number, z: number, hauteur: number, cap: number): Element[] {
  const rayon = 0.075
  const angle = (cap * Math.PI) / 180
  const [nx, nz] = [Math.sin(angle), Math.cos(angle)]
  const elements: Element[] = [cylindre([x + nx * (rayon + 0.05), 0, z + nz * (rayon + 0.05)], rayon, hauteur, 'corail', { cap, fin: true, prise: 'gouttiere' })]
  for (let y = 0.6; y < hauteur; y += 1.5) {
    elements.push(boite([x + nx * 0.07, y, z + nz * 0.07], [0.3, 0.09, 0.14], 'encre', { cap, fin: true, role: 'decor' }))
  }
  return elements
}

/** Un climatiseur posé sur un toit. */
export const climatiseur = (x: number, y: number, z: number, cap = 0): Element[] => [
  boite([x, y, z], [2.2, 1.25, 1.5], 'beton', { cap }),
  cylindre([x, y + 1.25, z], 0.55, 0.12, 'encre'),
]

/** Un réservoir d'eau sur pilotis. */
export function reservoir(x: number, y: number, z: number): Element[] {
  const pieds = [-1.2, 1.2].flatMap((dx) => [-1.2, 1.2].map((dz) => cylindre([x + dx, y, z + dz], 0.12, 3.2, 'encre', { fin: true })))
  return [...pieds, boite([x, y + 3.2, z], [3.6, 0.2, 3.6], 'encre'), cylindre([x, y + 3.4, z], 1.7, 2.6, 'mur'), cylindre([x, y + 6, z], 1.9, 0.3, 'corail')]
}

/** Le muret et le grillage au bord d'un toit, d'un point à l'autre, droit le long de x ou de z. `arret` : jusqu'où un mur invisible l'arrête au-dessus du muret. */
export function cloture([x1, z1]: readonly [number, number], [x2, z2]: readonly [number, number], arret = GRILLAGE): Element[] {
  const enZ = x1 === x2
  const [x, z, longueur] = [(x1 + x2) / 2, (z1 + z2) / 2, Math.hypot(x2 - x1, z2 - z1)]
  /** Une boîte qui suit le bord : sa longueur, sa hauteur, son épaisseur. */
  const long = (y: number, l: number, haut: number, epais: number, matiere: Matiere, plus: Plus = {}) => boite([x, y, z], enZ ? [epais, haut, l] : [l, haut, epais], matiere, plus)
  const enPlus = { role: 'decor', fin: true } as const
  const travees = Math.max(1, Math.round(longueur / 7.2))
  return [
    long(0, longueur, 1, MURET, 'mur'),
    long(1, longueur + 0.14, 0.12, MURET + 0.14, 'mur'),
    long(1.12, longueur, arret, MURET, 'mur', { role: 'limite' }),
    long(1.12, longueur - MURET, GRILLAGE, 0.02, 'grillage', enPlus),
    long(1.12 + GRILLAGE, longueur - MURET + 0.2, 0.08, 0.08, 'encre', enPlus),
    ...Array.from({ length: travees + 1 }, (_, i) => {
      const part = (MURET / 2 + (i * (longueur - MURET)) / travees) / longueur
      return cylindre([x1 + (x2 - x1) * part, 1.12, z1 + (z2 - z1) * part], 0.045, GRILLAGE, 'encre', enPlus)
    }),
  ]
}

/** Un mot peint au sol. `cap` : la direction dans laquelle on le lit en courant. */
export const mot = (texte: string, x: number, y: number, z: number, taille: number, cap: number, matiere: Matiere = 'encre'): Peinture => ({
  motif: 'texte',
  texte,
  x,
  y,
  z,
  taille,
  cap,
  auSol: true,
  matiere,
})

/** Trois chevrons au sol, pour dire « par ici ». */
export const fleche = (x: number, y: number, z: number, cap: number, taille = 1.8): Peinture => ({
  motif: 'fleche',
  x,
  y,
  z,
  taille,
  cap,
  auSol: true,
  matiere: 'corail',
})
