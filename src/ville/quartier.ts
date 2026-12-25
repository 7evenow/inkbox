import type { Element, Mannequin, Peinture, Place, Reprise } from './elements'
import { bloc, boite, climatiseur, cloture, fleche, gouttiere, immeuble, mot, type Partie, pente, poteau, reservoir } from './formes'
import { RUE } from './toits'

/**
 * Le quartier : derrière la fresque, des rues, une place et des toits, tenus par des groupes d'adversaires.
 * Il sert à juger les combats selon le nombre, et le chemin de l'un à l'autre : au sol, par les toits, ou au fouet.
 *
 * On y entre par la gauche du mur du fond. Le nombre peint au sol est celui du groupe.
 */

/** Le bord avant de la terrasse, où il commence, et l'ouverture dans son mur, en x. */
const DEBUT = 62.5
export const ENTREE = { de: 23, a: 33 }
const AXE_ENTREE = (ENTREE.de + ENTREE.a) / 2
const DEMI_X = 34.5
export const FIN = 148

/** Un immeuble du quartier : de quel x à quel x, de quel z à quel z, et sa hauteur. */
interface Pate {
  x: readonly [de: number, a: number]
  z: readonly [de: number, a: number]
  haut: number
}
const milieu = ([de, a]: readonly [number, number]): number => (de + a) / 2

/** Le premier se monte d'un bond, les autres par une gouttière, une rampe, un mur ou le fouet. */
export const GUET: Pate = { x: [19, 33], z: [84, 96], haut: 3.4 }
export const BAS: Pate = { x: [-4, 14], z: [68, 82], haut: 5.2 }
export const HAUT: Pate = { x: [-32, -12], z: [67, 80], haut: 8.4 }
export const RAMPE: Pate = { x: [-33, -23], z: [86, 110], haut: 6 }
export const PASSAGE: Pate = { x: [20, 33], z: [102, 120], haut: 6.4 }
export const ENTREPOT: Pate = { x: [-33, -10], z: [117, 130], haut: 9.6 }
export const GARAGE: Pate = { x: [-4, 14], z: [118, 129], haut: 4.4 }
const PATES = [GUET, BAS, HAUT, RAMPE, PASSAGE, ENTREPOT, GARAGE]

/** Un groupe : où il se tient, combien ils sont, sur combien de mètres ils s'étalent, et vers où ils regardent, en degrés. */
interface Groupe {
  x: number
  y: number
  z: number
  nombre: number
  large: number
  cap: number
}

const sur = ({ x, z, haut }: Pate, dx = 0, dz = 0) => ({ x: milieu(x) + dx, y: haut, z: milieu(z) + dz })

/** Du plus petit au plus grand. */
export const GROUPES: readonly Groupe[] = [
  { ...sur(GUET), nombre: 1, large: 0, cap: 180 },
  { x: AXE_ENTREE, y: 0, z: 77, nombre: 2, large: 1.2, cap: 180 },
  { ...sur(BAS), nombre: 3, large: 1.9, cap: 90 },
  { x: -7, y: 0, z: 124, nombre: 3, large: 1.5, cap: 180 },
  { ...sur(HAUT, 1), nombre: 4, large: 2.4, cap: 90 },
  { x: -3, y: 0, z: 99, nombre: 6, large: 3.6, cap: 30 },
  { x: 6, y: 0, z: 139, nombre: 8, large: 4.6, cap: 180 },
]

/** Ceux d'un groupe forment un cercle un peu bousculé. À partir de six, l'un d'eux est au milieu. */
function membres({ x, y, z, nombre, large, cap }: Groupe, groupe: number): Mannequin[] {
  const autour = nombre >= 6 ? nombre - 1 : nombre
  return Array.from({ length: nombre }, (_, n) => {
    const angle = ((n + groupe * 0.37) / autour) * 2 * Math.PI
    const loin = n < autour ? large * (n % 2 ? 0.88 : 1.1) : 0
    return { x: x + Math.sin(angle) * loin, y, z: z + Math.cos(angle) * loin, cap: cap + ((n * 47) % 50) - 25, groupe }
  })
}

/** Rien d'autre ne doit pousser ici. */
export function dansLeQuartier(x: number, z: number): boolean {
  const marge = 32
  return Math.abs(x) < DEMI_X + marge && z > DEBUT - 10 && z < FIN + marge
}

/** De quoi grimper, s'abriter et tourner autour. */
const mobilier = (): Element[] => [
  // La rampe monte de la place vers son toit, le long du mur.
  pente([-20.9, 0, 94], [4, RAMPE.haut, 14], 'corail'),
  ...bloc(-20.9, 103.5, 4, RAMPE.haut, 5),
  ...gouttiere(HAUT.x[1], 76, HAUT.haut - 0.05, 90),
  ...gouttiere(ENTREPOT.x[1], 120, ENTREPOT.haut - 0.05, 90),
  ...gouttiere(PASSAGE.x[0], 111, PASSAGE.haut - 0.05, -90),
  // La place : des murets et des caisses sur son pourtour, le milieu libre.
  ...bloc(-3, 88.6, 7, 0.9, 0.5),
  ...bloc(11.6, 99, 0.5, 0.9, 7),
  ...bloc(-14.6, 109, 3, 1.4, 3),
  ...poteau(10.5, 109.5, 4.6),
  ...poteau(-14.5, 88.5, 4.6),
  boite([-12.6, 0, 111.6], [1.1, 1.1, 1.1], 'violet', { cap: 18 }),
  // La cour du fond.
  ...bloc(-14, 139, 5, 1.05, 3),
  ...bloc(24, 136, 6, 1.9, 5),
  ...bloc(24, 143.6, 3, 0.9, 3),
  ...poteau(-4, 144.4, 4.6),
  boite([-26, 0, 144], [1.3, 1.3, 1.3], 'jaune', { cap: -12 }),
  boite([-24.4, 0, 145], [1, 1, 1], 'violet', { cap: 24 }),
  // Sur les toits, le long des bords.
  ...climatiseur(-1.6, BAS.haut, 70.4),
  ...climatiseur(-29.4, HAUT.haut, 70, 90),
  ...reservoir(-29.4, HAUT.haut, 76),
  ...climatiseur(30.6, PASSAGE.haut, 117, 90),
  ...climatiseur(-29.6, RAMPE.haut, 88.6),
  ...reservoir(-29, ENTREPOT.haut, 123.6),
  ...climatiseur(11, GARAGE.haut, 126.6),
]

const mots = (): Peinture[] => [
  mot('LE QUARTIER', AXE_ENTREE, 0, DEBUT - 8.4, 1, 0),
  fleche(AXE_ENTREE, 0, DEBUT - 5.6, 0, 2),
  ...GROUPES.map(({ x, y, z, nombre, large }) => mot(String(nombre), x, y, z - large - 2.2, 1.8, 0, 'corail')),
]

const reprise = (place: Omit<Reprise, 'cap'>, cap = 0): Reprise => ({ ...place, cap })

/** Là où R le ramène quand il est dans le quartier. */
export const DEPART: Place = { x: AXE_ENTREE, y: 0, z: DEBUT + 3, cap: 0 }

export function quartier(): Partie & { reprises: Reprise[]; mannequins: Mannequin[] } {
  const longueur = FIN - DEBUT
  return {
    elements: [
      boite([0, -1, DEBUT + longueur / 2], [2 * DEMI_X, 1, longueur], 'sol'),
      boite([0, RUE, DEBUT + longueur / 2], [2 * DEMI_X, -1 - RUE, longueur], 'immeuble'),
      ...cloture([-DEMI_X + 0.25, DEBUT], [-DEMI_X + 0.25, FIN]),
      ...cloture([DEMI_X - 0.25, DEBUT], [DEMI_X - 0.25, FIN]),
      ...cloture([-DEMI_X, FIN - 0.25], [DEMI_X, FIN - 0.25]),
      ...PATES.flatMap(({ x, z, haut }) => immeuble([milieu(x), 0, milieu(z)], [x[1] - x[0], haut, z[1] - z[0]])),
      ...mobilier(),
    ],
    peintures: mots(),
    mannequins: GROUPES.flatMap(membres),
    reprises: [
      reprise({ ...DEPART, rayon: 14 }),
      reprise({ x: 0, y: 0, z: 90.5, rayon: 22 }),
      reprise({ x: 6, y: 0, z: 132.6, rayon: 24 }),
      ...PATES.map((pate) => reprise({ ...sur(pate), rayon: 13 })),
    ],
  }
}
