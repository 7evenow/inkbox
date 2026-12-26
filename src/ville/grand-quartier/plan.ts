import type { Rues, Troncon, Zone } from '../elements'

/**
 * Le plan du premier quartier, vu d'en haut : 400 mètres sur 400.
 *
 * Aucune rue ne montre son bout. L'avenue tourne deux fois, les autres se décalent d'un carrefour à l'autre et butent sur une façade.
 * Du plus large au plus serré : l'avenue, les rues, les petites rues, puis les ruelles entre les immeubles.
 *
 * `u` et `v` : la place depuis l'arrivée du pont, en x et en z. Le quartier est du côté des `u` négatifs.
 */
export const ORIGINE = { x: -72, z: 55 }
export const enX = (u: number): number => ORIGINE.x + u
export const enZ = (v: number): number => ORIGINE.z + v

/** Le bord du quartier : à l'ouest, au nord et au sud, le noir. À l'est, le vide et la salle d'essai. */
export const BORDS = { ouest: -404, sud: -204, nord: 204, est: 0 }
/** Au sud du pont, le bord recule. */
export const DECROCHE = { u: -26, v: -26 }
/** Là où une rue s'enfonce sous un porche. */
export const PORCHE = 14

/** Le ciel change au bout du pont. */
export const NUIT: Zone = { x: [enX(BORDS.ouest - 60), -65], z: [enZ(BORDS.sud - 60), enZ(BORDS.nord + 60)] }

type Genre = Pick<Troncon, 'chaussee' | 'trottoir' | 'voie' | 'pieton'>
const AVENUE: Genre = { chaussee: 9, trottoir: 4.5, voie: 3.4 }
const RUE: Genre = { chaussee: 5, trottoir: 3.4, voie: 2.5 }
const PETITE: Genre = { chaussee: 3.6, trottoir: 2.4, voie: 1.85 }
const PIETONNE: Genre = { chaussee: 2, trottoir: 6.4, voie: 0, pieton: true }

/** Du milieu d'une rue à ses façades. */
export const facades = ({ chaussee, trottoir }: Pick<Troncon, 'chaussee' | 'trottoir'>): number => chaussee + trottoir
/** Les mêmes, pour poser les immeubles : grande, moyenne et petite. */
export const [GRANDE, MOYENNE, SERREE] = [AVENUE, RUE, PETITE].map(facades) as [number, number, number]

/** La partie de l'avenue qui coupe en biais : d'où elle part, et vers où. */
export const BIAIS = (() => {
  const [de, a] = [{ u: -170, v: -62 }, { u: -250, v: 73 }]
  const long = Math.hypot(a.u - de.u, a.v - de.v)
  const [du, dv] = [(a.u - de.u) / long, (a.v - de.v) / long]
  return { ...de, du, dv, long, cap: (Math.atan2(du, dv) * 180) / Math.PI }
})()
/** Où est le milieu de l'avenue en biais, à cette hauteur du plan. */
const surLeBiais = (v: number): number => BIAIS.u + ((v - BIAIS.v) * BIAIS.du) / BIAIS.dv

const FOND = BORDS.nord - 1
/** Chaque rue : sa largeur, et les endroits par où elle passe. Deux rues qui passent par le même endroit s'y croisent. */
const RUES: readonly (readonly [Genre, readonly (readonly [u: number, v: number])[]])[] = [
  // L'avenue, du sud au nord.
  [AVENUE, [[-170, -FOND], [-170, -150], [-170, -105], [-170, -62], [surLeBiais(0), 0], [surLeBiais(35), 35], [-250, 73], [-250, 115], [-250, 155], [-250, FOND]]],
  // La rue du pont, puis celle des restaurants.
  [PIETONNE, [[-9, 0], [-58, 0]]],
  [RUE, [[-58, 0], [-92, 0], [-130, 0], [surLeBiais(0), 0]]],
  // À l'est de l'avenue.
  [PETITE, [[-58, 0], [-58, -62], [-58, -105], [-110, -105]]],
  [RUE, [[-170, -62], [-130, -62], [-58, -62]]],
  [RUE, [[-130, 0], [-130, -62]]],
  [PETITE, [[-110, -105], [-170, -105]]],
  [PETITE, [[-110, -105], [-110, -FOND]]],
  [RUE, [[-92, 0], [-92, 73]]],
  [RUE, [[-250, 73], [-140, 73], [-92, 73], [-40, 73]]],
  [PETITE, [[-40, 73], [-40, 155], [-40, FOND]]],
  [PETITE, [[-140, 73], [-140, 155]]],
  [RUE, [[-250, 155], [-185, 155], [-140, 155], [-40, 155]]],
  [PETITE, [[-185, 155], [-185, FOND]]],
  // À l'ouest.
  [RUE, [[-170, -150], [-262, -150], [-310, -150], [-403, -150]]],
  [PETITE, [[-310, -150], [-310, -FOND]]],
  [RUE, [[-170, -62], [-262, -62]]],
  [RUE, [[-262, -150], [-262, -95], [-262, -62], [-262, 35]]],
  [PETITE, [[-262, -95], [-335, -95], [-403, -95]]],
  [PETITE, [[-335, -95], [-335, 35]]],
  [RUE, [[surLeBiais(35), 35], [-262, 35], [-300, 35], [-335, 35], [-403, 35]]],
  [PETITE, [[-300, 35], [-300, 115]]],
  [RUE, [[-250, 115], [-300, 115], [-340, 115], [-403, 115]]],
  [PETITE, [[-340, 115], [-340, FOND]]],
]

function relier(): Pick<Rues, 'noeuds' | 'troncons'> {
  const noeuds: { x: number; z: number }[] = []
  const rangs = new Map<string, number>()
  const rang = ([u, v]: readonly [number, number]): number => {
    const cle = `${u.toFixed(2)} ${v.toFixed(2)}`
    if (!rangs.has(cle)) rangs.set(cle, noeuds.push({ x: enX(u), z: enZ(v) }) - 1)
    return rangs.get(cle)!
  }
  const troncons = RUES.flatMap(([genre, points]) => points.slice(1).map((point, i): Troncon => ({ ...genre, de: rang(points[i]!), a: rang(point) })))
  return { noeuds, troncons }
}

export const RESEAU = relier()
/** La hauteur des trottoirs. */
export const TROTTOIR = 0.15

/** Le métro passe tout droit sous la place, du sud au nord. Entre ses deux voies, le quai. */
export const METRO = { u: -148, quai: 3.5, voie: 4.95, mur: 7.4, bas: -7.4, stations: [-31, 119], demiStation: 23 }
/** Les trois escaliers qui y descendent : du haut vers le bas, en `v`. */
export const BOUCHES = [
  { haut: -12, bas: -23.5 },
  { haut: -51, bas: -39.5 },
  { haut: 105, bas: 116.5 },
] as const
