import type { Barre, Boite, Cylindre, Element, Matiere, Peinture, Pente } from './elements'

/** De quoi écrire une ville en peu de mots : une place, des mesures, une matière. */

type Place = readonly [x: number, y: number, z: number]
type Mesures = readonly [largeur: number, hauteur: number, profondeur: number]
type Plus = Partial<Pick<Boite, 'cap' | 'role' | 'fin'>>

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

/** Un bloc blanc au rebord corail : on peut monter dessus. `base` : la hauteur du sol sous lui. */
export function bloc(x: number, z: number, largeur: number, hauteur: number, profondeur: number, base = 0): Element[] {
  return [
    boite([x, base, z], [largeur, hauteur - REBORD, profondeur], 'mur'),
    boite([x, base + hauteur - REBORD, z], [largeur + 0.08, REBORD, profondeur + 0.08], 'corail'),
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
