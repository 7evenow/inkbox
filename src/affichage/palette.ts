import type { Matiere } from '../ville/elements'

/** Une couleur telle qu'on la voit à l'écran, de 0 à 255. */
export type Couleur = readonly [number, number, number]

/** Les couleurs du doc de passation. */
const VIOLET: Couleur = [166, 142, 232]
const CORAIL: Couleur = [255, 107, 66]
const JAUNE: Couleur = [255, 204, 84]
/** La teinte de l'air : l'horizon, et les immeubles qui s'y fondent. */
export const AIR: Couleur = [214, 233, 244]

/** Un néon brille pareil au soleil et à l'ombre. */
const seul = (couleur: Couleur) => ({ clair: couleur, ombre: couleur })

/** Chaque matière a deux tons nets : au soleil, et à l'ombre. */
export const TONS: Record<Matiere, { clair: Couleur; ombre: Couleur }> = {
  sol: { clair: [222, 217, 230], ombre: [160, 150, 208] },
  mur: { clair: [252, 250, 244], ombre: [198, 190, 234] },
  beton: { clair: [229, 225, 234], ombre: [176, 167, 214] },
  corail: { clair: CORAIL, ombre: [196, 66, 74] },
  jaune: { clair: JAUNE, ombre: [214, 146, 84] },
  violet: { clair: VIOLET, ombre: [112, 88, 190] },
  encre: { clair: [52, 46, 68], ombre: [28, 24, 38] },
  immeuble: { clair: [246, 244, 243], ombre: [196, 189, 232] },
  grillage: { clair: [70, 62, 104], ombre: [70, 62, 104] },
  brique: { clair: [226, 112, 84], ombre: [150, 62, 86] },
  briqueSombre: { clair: [150, 92, 128], ombre: [92, 56, 104] },
  crepi: { clair: [244, 208, 150], ombre: [190, 138, 148] },
  verre: { clair: [112, 176, 200], ombre: [66, 100, 156] },
  vitrine: { clair: [150, 196, 214], ombre: [96, 118, 170] },
  asphalte: { clair: [112, 106, 130], ombre: [72, 66, 98] },
  trottoir: { clair: [190, 184, 200], ombre: [134, 124, 170] },
  metal: { clair: [74, 92, 108], ombre: [42, 48, 74] },
  verreAuto: { clair: [92, 158, 190], ombre: [52, 88, 146] },
  vitreAuto: { clair: [84, 96, 128], ombre: [44, 48, 82] },
  bleuAuto: { clair: [58, 112, 226], ombre: [34, 58, 158] },
  rougeAuto: { clair: [228, 48, 58], ombre: [142, 24, 62] },
  orangeAuto: { clair: [255, 138, 40], ombre: [204, 84, 50] },
  grisAuto: { clair: [178, 184, 200], ombre: [116, 118, 158] },
  vertAuto: { clair: [70, 148, 116], ombre: [38, 88, 96] },
  bordeauxAuto: { clair: [146, 62, 84], ombre: [86, 36, 72] },
  cuir: { clair: [198, 122, 72], ombre: [128, 68, 66] },
  cuirSombre: { clair: [134, 74, 54], ombre: [82, 42, 54] },
  nylon: { clair: [78, 84, 104], ombre: [44, 46, 70] },
  sangle: { clair: [214, 208, 200], ombre: [148, 138, 164] },
  laiton: { clair: [246, 206, 112], ombre: [186, 124, 74] },
  billet: { clair: [156, 206, 150], ombre: [92, 142, 126] },
  neonRose: seul([255, 62, 150]),
  neonCyan: seul([60, 226, 255]),
  neonJaune: seul([255, 196, 70]),
  neonVert: seul([96, 255, 150]),
  neonRouge: seul([255, 70, 60]),
  neonBlanc: seul([255, 226, 180]),
}

export const MATIERES = Object.keys(TONS) as Matiere[]

export const estUnNeon = (matiere: Matiere): boolean => matiere.startsWith('neon')
/** Les murs percés de fenêtres. */
export const aDesFenetres = (matiere: Matiere): boolean => ['immeuble', 'brique', 'briqueSombre', 'crepi', 'verre'].includes(matiere)

export const numeroDeMatiere = (matiere: Matiere): number => MATIERES.indexOf(matiere)

/** Ce qu'est une surface, pour le look : il ne traite pas de la même façon une peau, un tissu, un mur. Les numéros sont ceux de `heros/partage.js`. */
export const FAMILLES = { peau: 1, cheveux: 2, tissu: 3, dessin: 4, sol: 5, mur: 6, ville: 7, accent: 8, fenetre: 9, enseigne: 10, allumee: 11 } as const

/** Les façades, ce qui a une couleur franche ou du métal, et les vitres. Tout le reste est un mur. Le sol se reconnaît à sa face, dans `decor.frag.glsl`. */
export const familleDeMatiere = (matiere: Matiere): number => {
  if (aDesFenetres(matiere)) return FAMILLES.ville
  if (['verreAuto', 'vitreAuto', 'vitrine'].includes(matiere)) return FAMILLES.fenetre
  return ['corail', 'jaune', 'violet', 'metal', 'laiton'].includes(matiere) || matiere.endsWith('Auto') ? FAMILLES.accent : FAMILLES.mur
}

export const enUnites = (couleur: Couleur): [number, number, number] => [couleur[0] / 255, couleur[1] / 255, couleur[2] / 255]
