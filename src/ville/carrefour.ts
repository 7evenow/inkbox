import { hasard } from '../commun/maths'
import type { Croisement, Element, Mannequin, Lampe, Peinture, Reprise, Zone } from './elements'
import { boite, climatiseur, cloture, cylindre, gouttiere, type Partie, poteau, reservoir } from './formes'
import {
  antenne, applique, assembler, batir, benne, borne, boutique, cable, type Cote, devant, drapeau, enseigne, escalierDeSecours, type Facade, facade, feu, type Immeuble, lampadaire, type Morceau, morceau, porte,
} from './rue'
import { RUE } from './toits'

/**
 * Le carrefour : un premier bout de la grande ville, pour juger ses immeubles et sa lumière.
 * Il est à droite de la salle d'essai, au bout d'un pont. Quand on y entre, la nuit tombe.
 *
 * Deux rues se croisent en son milieu. `u` et `v` : la distance à ce milieu, en x et en z. La salle est du côté des `u` positifs.
 */

/** Le bord droit de la terrasse, et l'ouverture dans son muret, en z. */
const BORD = -34.5
export const PASSAGE = { de: 51.6, a: 58.4 }
export const CENTRE = { x: -110, z: 55 }
const { x: X, z: Z } = CENTRE
/** Du milieu au bord du carrefour, au trottoir, et aux façades. */
export const DEMI = 38
export const CHAUSSEE = 5
export const FACADES = 8.4
const TROTTOIR = 0.15

/** Rien d'autre ne doit pousser ici. */
export const dansLeCarrefour = (x: number, z: number): boolean => x < -58 && Math.abs(x - X) < DEMI + 22 && Math.abs(z - Z) < DEMI + 22

/** Le ciel change dès le milieu du pont. */
export const NUIT: Zone = { x: [X - DEMI - 40, -54], z: [Z - DEMI - 40, Z + DEMI + 40] }

const pate = (u: readonly [number, number], v: readonly [number, number], haut: number, matiere: Immeuble['matiere']): Immeuble => ({ x: [X + u[0], X + u[1]], z: [Z + v[0], Z + v[1]], haut, matiere })
const F = FACADES

/** Les immeubles, par coin. Entre eux, des ruelles de trois mètres. */
export const IMMEUBLES = {
  hotel: pate([F, 21], [F, 23], 26, 'brique'),
  epicerie: pate([24, DEMI], [F, 20], 11.6, 'crepi'),
  studio: pate([F, 22], [26, DEMI], 18.6, 'crepi'),
  arriere: pate([25, DEMI], [23, DEMI], 22, 'briqueSombre'),

  tour: pate([-23, -F], [F, 24], 46, 'verre'),
  salon: pate([-DEMI, -26], [F, 22], 15, 'briqueSombre'),
  garage: pate([-21, -F], [27, DEMI], 13, 'brique'),
  bureaux: pate([-DEMI, -24], [27, DEMI], 32, 'immeuble'),

  cinema: pate([-24, -F], [-21, -F], 14.6, 'crepi'),
  logements: pate([-DEMI, -27], [-22, -F], 25.6, 'brique'),
  loft: pate([-20, -F], [-DEMI, -24], 22, 'brique'),
  banque: pate([-DEMI, -23], [-DEMI, -25], 37, 'verre'),

  diner: pate([F, 21], [-19, -F], 8, 'crepi'),
  lofts: pate([24, DEMI], [-21, -F], 21.8, 'briqueSombre'),
  siege: pate([F, 22], [-DEMI, -22], 34, 'immeuble'),
  atelier: pate([25, DEMI], [-DEMI, -24], 15, 'brique'),
} as const
const I = IMMEUBLES

/** Les façades, nommées par leur immeuble et le côté où elles regardent. */
const mur = (nom: keyof typeof IMMEUBLES, cote: Cote): Facade => facade(I[nom], cote)

/** Le sol : une dalle, les deux chaussées, et un trottoir à chaque coin. */
function sol(): Morceau {
  const [large, bord] = [2 * DEMI + 2, DEMI + 1]
  const coin = (bord - CHAUSSEE) / 2
  return morceau({
    elements: [
      boite([X, -1, Z], [large, 1, large], 'asphalte'),
      boite([X, RUE, Z], [large, -1 - RUE, large], 'immeuble'),
      ...[-1, 1].flatMap((cu) => [-1, 1].map((cv) => boite([X + cu * (CHAUSSEE + coin), 0, Z + cv * (CHAUSSEE + coin)], [2 * coin, TROTTOIR, 2 * coin], 'trottoir'))),
    ],
    peintures: [...marquages()],
  })
}

/** Ce qui est peint sur la chaussée : les passages piétons et les lignes du milieu. */
function marquages(): Peinture[] {
  const trait = (u: number, v: number, taille: number, longueur: number, cap: number, matiere: Peinture['matiere'] = 'mur'): Peinture => ({ motif: 'trait', x: X + u, y: 0, z: Z + v, taille, longueur, cap, auSol: true, matiere })
  const traits: Peinture[] = []
  for (const sens of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      const place = -4.2 + i * 1.4
      traits.push(trait(place, sens * 7.2, 2.6, 0.7, 0), trait(sens * 7.2, place, 2.6, 0.7, 90))
    }
    traits.push(trait(sens * 2.5, sens * 9.4, 0.4, 4.6, 0), trait(sens * 9.4, sens * -2.5, 0.4, 4.6, 90))
    for (let d = 11.5; d < DEMI; d += 4) traits.push(trait(0, sens * d, 2, 0.16, 0, 'jaune'), trait(sens * d, 0, 2, 0.16, 90, 'jaune'))
  }
  return traits
}

/** Le pont, depuis la terrasse : des garde-corps bas, des lampadaires, et une arche en néon au bout. */
function pont(): Morceau {
  const [de, a] = [X + DEMI + 1, BORD]
  const [x, long] = [(de + a) / 2, a - de]
  const large = PASSAGE.a - PASSAGE.de
  const garde = (cote: number) => [
    boite([x, 0, Z + cote * (large / 2 + 0.15)], [long, 0.9, 0.3], 'mur'),
    boite([x, 0.9, Z + cote * (large / 2 + 0.15)], [long, 0.12, 0.42], 'corail'),
    ...[0.2, 0.5, 0.8].map((part) => boite([de + long * part, -7, Z + cote * (large / 2 - 0.6)], [0.7, 6.4, 0.7], 'beton', { role: 'decor' })),
  ]
  const arche: Facade = { x: de - 0.4, z: Z, cap: 90, largeur: large }
  return assembler(
    morceau({
      elements: [
        boite([x, -0.6, Z], [long, 0.6, large + 0.6], 'trottoir'),
        ...garde(-1),
        ...garde(1),
        ...[-1, 1].map((cote) => boite([arche.x, 0, Z + cote * 4.2], [0.5, 7.4, 0.5], 'metal')),
        boite([arche.x, 7.4, Z], [0.6, 0.5, 9.4], 'metal'),
      ],
    }),
    enseigne(arche, 0, 6.3, 'LA VILLE', 1, 'neonRose', 1.2),
    lampadaire(x + 7, Z - large / 2 + 0.35, 0),
    lampadaire(x - 6, Z + large / 2 - 0.35, 180),
  )
}

/** Au bout des trois autres rues, un immeuble enjambe la chaussée. Dessous, le noir : on ne va pas plus loin. */
function porches(): Element[] {
  return ([[0, 1], [0, -1], [-1, 0]] as const).flatMap(([du, dv], i) => {
    const enX = du !== 0
    const la = (loin: number, cote: number): [number, number] => (enX ? [X + du * loin, Z + cote] : [X + cote, Z + dv * loin])
    const mesures = (cote: number, haut: number, epais: number): [number, number, number] => (enX ? [epais, haut, cote] : [cote, haut, epais])
    const bloc = (loin: number, cote: number, bas: number, m: [number, number, number], matiere: Element['matiere'], role?: 'decor' | 'limite') => {
      const [x, z] = la(loin, cote)
      return boite([x, bas, z], m, matiere, role ? { role } : {})
    }
    const haut = [19, 24, 28][i]!
    return [
      bloc(DEMI + 7, 0, 6, mesures(2 * F, haut - 6, 14), (['brique', 'crepi', 'briqueSombre'] as const)[i]!),
      bloc(DEMI + 7, 0, 5.8, mesures(2 * F + 0.3, 0.4, 14.3), 'trottoir'),
      bloc(DEMI + 7, 0, haut, mesures(2 * F + 0.4, 0.5, 14.4), 'trottoir'),
      ...[-1, 1].map((c) => bloc(DEMI + 7, c * (F + CHAUSSEE + 0.4) / 2, 0, mesures(F - CHAUSSEE - 0.4, 6, 14), 'beton')),
      bloc(DEMI + 7, 0, -0.5, mesures(2 * CHAUSSEE + 1, 0.5, 14), 'asphalte'),
      bloc(DEMI + 13, 0, 0, mesures(2 * CHAUSSEE + 1, 6, 0.5), 'encre', 'decor'),
      bloc(DEMI + 1.2, 0, 0, mesures(2 * F, 6, 0.4), 'mur', 'limite'),
    ]
  })
}

/** Le tour du carrefour, entre les immeubles : un muret et son grillage. */
const contour = (): Element[] => {
  const [g, d, b, h] = [X - DEMI - 0.6, X + DEMI + 0.6, Z - DEMI - 0.6, Z + DEMI + 0.6]
  const large = (PASSAGE.a - PASSAGE.de) / 2
  return [
    ...cloture([d, b], [d, Z - large], 3), ...cloture([d, Z + large], [d, h], 3),
    ...cloture([g, b], [g, Z - F], 3), ...cloture([g, Z + F], [g, h], 3),
    ...[b, h].flatMap((z) => [...cloture([g, z], [X - F, z], 3), ...cloture([X + F, z], [d, z], 3)]),
  ]
}

/** Les enseignes : ce sont elles qui éclairent les rues. */
const enseignes = (): Morceau[] => [
  drapeau(mur('hotel', 'ouest'), 3.6, 21, 'HOTEL', 1.7, 'neonRose', 1.5),
  enseigne(mur('hotel', 'sud'), -1.6, 5.7, 'BAR', 1.1, 'neonCyan'),
  drapeau(mur('epicerie', 'sud'), 4, 10.4, '24H', 1.15, 'neonVert'),
  drapeau(mur('studio', 'ouest'), 1, 14.6, 'JAZZ', 1.3, 'neonJaune'),
  drapeau(mur('tour', 'est'), -2.5, 16.4, 'ARCADE', 1.35, 'neonCyan', 1.4),
  enseigne(mur('tour', 'sud'), 0, 6.1, 'DISCO', 1.3, 'neonRose', 1.2),
  enseigne(mur('garage', 'est'), 0, 6, 'PIZZA', 1.1, 'neonRouge'),
  enseigne(mur('cinema', 'est'), 0, 8, 'CINEMA', 1.6, 'neonJaune', 1.5),
  drapeau(mur('cinema', 'nord'), -5.4, 12.6, 'FILM', 1.2, 'neonRouge', 1.1),
  drapeau(mur('logements', 'nord'), -1, 14, 'CAFE', 1.2, 'neonVert'),
  drapeau(mur('loft', 'est'), 2, 16, 'TATOO', 1.2, 'neonRose', 1.2),
  enseigne(mur('diner', 'nord'), 0.4, 5.9, 'RAMEN', 1.4, 'neonRouge', 1.3),
  enseigne(mur('diner', 'ouest'), 0, 5.9, 'RAMEN', 1.2, 'neonJaune'),
  drapeau(mur('lofts', 'nord'), 1, 15.4, 'MOTEL', 1.25, 'neonCyan', 1.2),
]

/** Les lampadaires, sur les trottoirs. Leur tête est au-dessus de la chaussée. */
const lampadaires = (): Morceau[] => [
  lampadaire(X + 6, Z + 6, 225, TROTTOIR),
  lampadaire(X - 6, Z - 6, 45, TROTTOIR),
  lampadaire(X + 24, Z - 5.7, 0, TROTTOIR),
  lampadaire(X - 25, Z + 5.7, 180, TROTTOIR),
  lampadaire(X - 5.7, Z + 28, 90, TROTTOIR),
  lampadaire(X + 5.7, Z - 27, 270, TROTTOIR),
]

/** Les escaliers de secours, sur la rue et dans les ruelles : on monte de palier en palier. */
const escaliers = (): Element[] => [
  ...escalierDeSecours(mur('hotel', 'ouest'), -3.4, I.hotel.haut),
  ...escalierDeSecours(mur('hotel', 'est'), 1, I.hotel.haut),
  ...escalierDeSecours(mur('studio', 'ouest'), -3.2, I.studio.haut),
  ...escalierDeSecours(mur('logements', 'nord'), 2.8, I.logements.haut),
  ...escalierDeSecours(mur('loft', 'est'), -3.6, I.loft.haut),
  ...escalierDeSecours(mur('lofts', 'nord'), -3.6, I.lofts.haut),
  ...escalierDeSecours(mur('salon', 'sud'), 0, I.salon.haut),
]

/** Des gouttières jusqu'aux toits : le chemin de ceux qui n'ont pas de fouet. L'immeuble, le côté, et où sur la façade. */
export const GOUTTIERES = [
  ['hotel', 'sud', 5.6], ['epicerie', 'sud', -6], ['studio', 'ouest', 5], ['cinema', 'est', 5.6], ['logements', 'nord', 5], ['diner', 'nord', -5.6], ['lofts', 'nord', 6.4], ['garage', 'est', 4.8], ['salon', 'sud', 5.4],
] as const satisfies readonly (readonly [keyof typeof IMMEUBLES, Cote, number])[]
const gouttieres = (): Element[] =>
  GOUTTIERES.flatMap(([nom, cote, u]) => {
    const [x, , z] = devant(mur(nom, cote), u, 0, 0)
    return gouttiere(x, z, I[nom].haut + 0.6, mur(nom, cote).cap)
  })

/** Le pied des immeubles : des vitrines, des stores et des portes. */
const boutiques = (): Element[] => [
  ...boutique(mur('hotel', 'sud'), -2.4, 5.4, 'violet'), ...porte(mur('hotel', 'sud'), 3.6),
  ...boutique(mur('hotel', 'ouest'), 3.4, 5.6, 'corail'), ...porte(mur('hotel', 'ouest'), -4.6),
  ...boutique(mur('epicerie', 'sud'), 0, 8.4, 'jaune'),
  ...boutique(mur('studio', 'ouest'), 1.6, 6, 'jaune'),
  ...boutique(mur('tour', 'est'), 0, 11, 'violet'), ...boutique(mur('tour', 'sud'), 0, 10, 'violet'),
  ...boutique(mur('salon', 'sud'), 1.4, 6.6, 'corail'),
  ...boutique(mur('garage', 'est'), 0, 7.4, 'corail'),
  ...boutique(mur('cinema', 'est'), 0, 9, 'jaune'), ...boutique(mur('cinema', 'nord'), 1.6, 8, 'corail'),
  ...porte(mur('logements', 'nord'), -3.4),
  ...boutique(mur('loft', 'est'), 2, 6.4, 'violet'), ...porte(mur('loft', 'est'), -4),
  ...boutique(mur('diner', 'nord'), 0, 9.4, 'corail'), ...boutique(mur('diner', 'ouest'), 0, 7.6, 'jaune'),
  ...boutique(mur('lofts', 'nord'), 2.2, 6, 'violet'), ...porte(mur('lofts', 'nord'), -4.8),
  ...boutique(mur('siege', 'ouest'), 0, 10, 'violet'),
]

/** Ce qui traîne sur les toits, chacun le sien. */
const surLesToits = (): Element[] => {
  const sur = ({ x: [x1, x2], z: [z1, z2], haut }: Immeuble, u: number, v: number): [number, number, number] => [x1 + (x2 - x1) * u, haut, z1 + (z2 - z1) * v]
  const edicule = (immeuble: Immeuble, u: number, v: number): Element[] => {
    const [x, y, z] = sur(immeuble, u, v)
    return [boite([x, y, z], [3.2, 2.7, 3.6], 'beton'), boite([x, y + 2.7, z], [3.6, 0.2, 4], 'trottoir')]
  }
  return [
    ...reservoir(...sur(I.hotel, 0.7, 0.68)), ...edicule(I.hotel, 0.28, 0.3),
    ...reservoir(...sur(I.logements, 0.5, 0.36)),
    ...reservoir(...sur(I.lofts, 0.6, 0.3)), ...climatiseur(...sur(I.lofts, 0.3, 0.75), 90),
    ...reservoir(...sur(I.loft, 0.3, 0.4)), ...edicule(I.loft, 0.74, 0.7),
    ...climatiseur(...sur(I.epicerie, 0.6, 0.6)), ...climatiseur(...sur(I.epicerie, 0.24, 0.6)),
    ...climatiseur(...sur(I.studio, 0.7, 0.3), 90), ...edicule(I.studio, 0.3, 0.7),
    ...climatiseur(...sur(I.salon, 0.5, 0.5)), ...climatiseur(...sur(I.garage, 0.7, 0.5), 90), ...climatiseur(...sur(I.cinema, 0.3, 0.3)),
    ...climatiseur(...sur(I.diner, 0.74, 0.3), 90), ...edicule(I.arriere, 0.5, 0.5), ...climatiseur(...sur(I.atelier, 0.4, 0.5)),
    ...edicule(I.tour, 0.5, 0.5), ...antenne(...sur(I.tour, 0.2, 0.8), 9), ...antenne(...sur(I.siege, 0.7, 0.3), 7), ...antenne(...sur(I.banque, 0.4, 0.4), 11),
  ]
}

/** Au-dessus des rues, des câbles et leurs lanternes : de quoi se suspendre d'une façade à l'autre. */
const cables = (): Element[] => [
  ...cable(X, 6.4, Z + 17, 2 * F, 0, ['neonRouge', 'neonJaune', 'neonRouge', 'neonJaune']),
  ...cable(X, 7.6, Z + 31, 2 * F, 0, ['neonJaune', 'neonRouge', 'neonJaune']),
  ...cable(X + 30, 7.2, Z, 2 * F, 90, ['neonRose', 'neonCyan', 'neonRose']),
  ...cable(X, 7, Z - 30, 2 * F, 0, ['neonCyan', 'neonRose', 'neonCyan']),
  ...cable(X - 32, 7.6, Z, 2 * F, 90, ['neonVert', 'neonJaune', 'neonVert']),
]

const FEUX = [
  { x: X + 5.6, z: Z + 8.9, cap: 0, rue: 'z' },
  { x: X - 5.6, z: Z - 8.9, cap: 180, rue: 'z' },
  { x: X + 8.9, z: Z - 5.6, cap: 90, rue: 'x' },
  { x: X - 8.9, z: Z + 5.6, cap: 270, rue: 'x' },
] as const

/** Sur les trottoirs et dans les ruelles. */
const mobilier = (): Element[] => [
  ...FEUX.flatMap(({ x, z, cap }) => feu(x, z, cap, TROTTOIR)),
  ...borne(X + 6, Z + 15, TROTTOIR), ...borne(X - 16, Z - 6, TROTTOIR),
  ...benne(X + 22.6, Z + 15, 90, TROTTOIR), ...benne(X - 24.6, Z + 14, 90, TROTTOIR), ...benne(X + 22.6, Z - 14.6, 90, TROTTOIR), ...benne(X + 15, Z - 20.4, 0, TROTTOIR),
  ...poteau(X - 24.6, Z + 19.4, 5),
  boite([X + 22.8, TROTTOIR, Z + 18], [1, 1, 1], 'jaune', { cap: 14 }),
  boite([X - 25, TROTTOIR, Z - 18], [1.2, 1.2, 1.2], 'violet', { cap: -20 }),
  boite([X - 25.2, TROTTOIR + 1.2, Z - 18], [0.8, 0.8, 0.8], 'corail', { cap: 12 }),
  // Des climatiseurs accrochés dans les ruelles : des marches de plus pour monter.
  ...([['hotel', 'nord', 2, 6], ['hotel', 'nord', -2, 10], ['hotel', 'nord', 2, 14.5], ['tour', 'ouest', 2, 7], ['tour', 'ouest', -1, 11], ['lofts', 'ouest', 1, 7.5], ['lofts', 'ouest', -2, 12], ['loft', 'nord', 2, 6.5], ['loft', 'nord', -1.4, 11]] as const).map(
    ([nom, cote, u, y]) => boite(devant(mur(nom, cote), u, y, 0.45), [1.4, 0.9, 0.9], 'beton', { cap: mur(nom, cote).cap }),
  ),
]

/** Plus loin, la ville continue : des façades où on ne peut pas aller. */
function alentours(): Element[] {
  const tirage = hasard(41)
  const elements: Element[] = []
  for (const [du, dv] of [[0, 1], [0, -1], [-1, 0]] as const) {
    for (let i = -3; i <= 3; i++) {
      const [large, loin, haut] = [13 + tirage() * 5, DEMI + 20 + tirage() * 16, 22 + tirage() ** 1.5 * 48]
      const cote = i * 18 + (tirage() - 0.5) * 4
      const [x, z] = du ? [X + du * loin, Z + cote] : [X + cote, Z + dv * loin]
      if (x > -70) continue
      const matiere = (['immeuble', 'verre', 'briqueSombre', 'immeuble', 'brique'] as const)[Math.floor(tirage() * 5)]!
      elements.push(
        boite([x, RUE, z], [large, haut - RUE, large], matiere, { role: 'decor' }),
        boite([x, haut, z], [large + 0.7, 0.8, large + 0.7], 'trottoir', { role: 'decor' }),
      )
      if (tirage() < 0.4) elements.push(cylindre([x, haut + 0.8, z], 1.8, 3.4, 'beton', { role: 'decor' }))
    }
  }
  return elements
}

const reprise = (u: number, v: number, y: number, rayon: number): Reprise => ({ x: X + u, y, z: Z + v, cap: 0, rayon })

/** Des bords de toits au-dessus de la rue, ni trop hauts, ni sans chemin pour y monter. */
const PERCHES = ([['diner', 8.65, -12], ['epicerie', 30, 8.65], ['garage', -8.65, 31], ['cinema', -8.65, -16], ['salon', -31, 8.65]] as const).map(([nom, u, v]) => ({ x: X + u, y: I[nom].haut, z: Z + v }))

export const CROISEMENT: Croisement = { zone: NUIT, x: X, z: Z, chaussee: CHAUSSEE, trottoir: 7.1, haut: TROTTOIR, loin: DEMI + 9, bout: DEMI - 3, voitures: 5, passants: 14, perches: PERCHES, feux: FEUX, ampoules: [TROTTOIR + 3.32, TROTTOIR + 3.7, TROTTOIR + 4.08] }

/** Ceux qui s'en prennent parfois à un passant. Leur groupe n'est à personne d'autre. */
export const AGRESSEURS: Mannequin[] = [0, 1, 2].map(() => ({ x: X, y: 0, z: Z, cap: 0, groupe: 100, surgit: true }))

/** Là où R le ramène quand il est au carrefour. */
export const DEPART = { x: X + DEMI - 5, y: 0, z: Z, cap: -90 }

export function carrefour(): Partie & { lampes: Lampe[]; reprises: Reprise[] } {
  return {
    ...assembler(
      sol(),
      morceau({ elements: [...Object.values(IMMEUBLES).flatMap(batir), ...porches(), ...contour(), ...escaliers(), ...gouttieres(), ...boutiques(), ...surLesToits(), ...cables(), ...mobilier(), ...alentours()] }),
      pont(),
      ...enseignes(),
      ...lampadaires(),
      applique(mur('tour', 'ouest'), 3, 4.8, 'neonJaune'),
      applique(mur('lofts', 'ouest'), -2, 4.8, 'neonRouge'),
    ),
    reprises: [
      { x: BORD + 3, y: 0, z: Z, cap: -90, rayon: 14 },
      { x: -53, y: 0, z: Z, cap: -90, rayon: 14 },
      reprise(0, 0, 0, 30),
      ...Object.values(IMMEUBLES).map(({ x, z, haut }) => ({ x: (x[0] + x[1]) / 2, y: haut, z: (z[0] + z[1]) / 2 - 3, cap: 0, rayon: 11 })),
    ],
  }
}
