import { hasard } from '../../commun/maths'
import { bandes, coins, equipesDesCoins } from './bandes'
import type { Element, Lampe, Mannequin, Reprise, Rues } from '../elements'
import { boite, cloture, type Partie } from '../formes'
import { assembler, enseigne, type Facade, lampadaire, type Morceau, morceau } from '../rue'
import { RUE as VIDE } from '../toits'
import { AMPOULES, chaussees, FEUX } from './chaussees'
import { BORDS_DE_TOIT, COMMERCES, immeubles } from './facades'
import { CHANTIER, IMMEUBLES, PARC, PARKING } from './immeubles'
import { alentours, lieux } from './lieux'
import { LIGNE, metro } from './metro'
import { BORDS, BOUCHES, DECROCHE, enX, enZ, METRO, NUIT, ORIGINE, RESEAU, TROTTOIR } from './plan'

/**
 * Le premier quartier, à sa vraie taille : 400 mètres sur 400, à droite de la salle d'essai, au bout d'un pont. Quand on y entre, la nuit tombe.
 *
 * `plan` : les rues. `immeubles` : ce qui remplit les pâtés de maisons. `facades` : ce qui s'y accroche. `chaussees` : ce qui est au sol.
 * `lieux` : la place, la tour, le parc, le parking, le chantier. `metro` : ce qui passe dessous.
 */

/** Le bord droit de la terrasse, et l'ouverture dans son muret, en z. */
const TERRASSE = -34.5
export const PASSAGE = { de: 51.6, a: 58.4 }
export { LIGNE, NUIT }

/** Rien d'autre ne doit pousser ici. */
export const dansLeGrandQuartier = (x: number, z: number): boolean => x < -58 && x > enX(BORDS.ouest - 90) && z > enZ(BORDS.sud - 90) && z < enZ(BORDS.nord + 90)

/** Le sol : une dalle, percée au-dessus de chaque escalier du métro, et la falaise qui la porte. */
function sol(): Element[] {
  const [ouest, sud, nord, est] = [enX(BORDS.ouest) - 1, enZ(BORDS.sud) - 1, enZ(BORDS.nord) + 1, enX(BORDS.est) + 1]
  const [ex, ez] = [enX(DECROCHE.u), enZ(DECROCHE.v)]
  const dalle = (x1: number, x2: number, z1: number, z2: number): Element => boite([(x1 + x2) / 2, -1, (z1 + z2) / 2], [x2 - x1, 1, z2 - z1], 'asphalte')
  const falaise = (x1: number, x2: number, z1: number, z2: number): Element => boite([(x1 + x2) / 2, VIDE, (z1 + z2) / 2], [x2 - x1, -1 - VIDE, z2 - z1], 'immeuble')
  const [m1, m2] = [enX(METRO.u - 1.6), enX(METRO.u + 1.6)]
  const trous = BOUCHES.map(({ haut, bas }) => [enZ(Math.min(haut, bas)), enZ(Math.max(haut, bas))] as const).sort((un, autre) => un[0] - autre[0])
  const entreLesTrous: Element[] = []
  let de = sud
  for (const [debut, fin] of [...trous, [nord, nord] as const]) {
    entreLesTrous.push(dalle(m1, m2, de, debut))
    de = fin
  }
  return [
    dalle(ouest, m1, sud, nord), ...entreLesTrous, dalle(m2, ex, sud, nord), dalle(ex, est, ez, nord),
    falaise(ouest, ouest + 2, sud, nord), falaise(ouest, ex, sud, sud + 2), falaise(ouest, est, nord - 2, nord),
    falaise(ex - 2, ex, sud, ez), falaise(ex - 2, est, ez, ez + 2), falaise(est - 2, est, ez, nord),
  ]
}

/** Au-dessus du vide, un muret et son grillage. Des trois autres côtés, un mur qu'on ne voit pas, jusqu'au ciel. */
function contour(): Element[] {
  const [est, ex, ez] = [enX(BORDS.est) + 0.6, enX(DECROCHE.u) - 0.3, enZ(DECROCHE.v) - 0.3]
  const [ouest, sud, nord] = [enX(BORDS.ouest) - 0.6, enZ(BORDS.sud) - 0.6, enZ(BORDS.nord) + 0.6]
  const limite = (x1: number, x2: number, z1: number, z2: number) => boite([(x1 + x2) / 2, -8, (z1 + z2) / 2], [Math.max(1, x2 - x1), 150, Math.max(1, z2 - z1)], 'mur', { role: 'limite' })
  return [
    ...cloture([est, ez], [est, PASSAGE.de], 3), ...cloture([est, PASSAGE.a], [est, nord], 3),
    ...cloture([ex, ez], [est, ez], 3), ...cloture([ex, sud], [ex, ez], 3),
    limite(ouest, ouest, sud, nord), limite(ouest, ex, sud, sud), limite(ouest, est, nord, nord),
  ]
}

/** Le pont, depuis la terrasse : des garde-corps bas, des lampadaires, et une arche en néon au bout. */
function pont(): Morceau {
  const { x: X, z: Z } = ORIGINE
  const [de, a] = [X + 1, TERRASSE]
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

/** Ceux qui s'en prennent parfois à un passant : le premier l'attrape. C'est aussi lui qui arrache des sacs. Leur groupe n'est à personne d'autre. */
const AGRESSEURS: Mannequin[] = (['couteau', 'batte', 'poing américain'] as const).map((arme) => ({ x: ORIGINE.x - 20, y: 0, z: ORIGINE.z, cap: 0, groupe: 100, surgit: 'agression', arme }))
/** Ceux qui vident une vitrine : les deux premiers y plongent le bras, les autres font le guet. On ne voit que leurs yeux. */
const BRAQUEURS: Mannequin[] = (['couteau', 'poing américain', 'batte', 'tuyau'] as const).map((arme) => ({ x: ORIGINE.x - 20, y: 0, z: ORIGINE.z, cap: 0, groupe: 101, surgit: 'braquage', arme }))
/** Là où R le ramène quand il est dans le quartier. */
export const DEPART = { x: ORIGINE.x - 5, y: TROTTOIR, z: ORIGINE.z, cap: -90 }

/** S'il saute dans le vide, il réapparaît au bord. */
const reprises = (): Reprise[] => [
  { x: TERRASSE + 3, y: 0, z: ORIGINE.z, cap: -90, rayon: 14 },
  { x: -53, y: 0, z: ORIGINE.z, cap: -90, rayon: 14 },
  ...[10, 40, 70, 100, 130, 160, 190].map((v) => ({ x: enX(-4), y: 0.2, z: enZ(v), cap: -90, rayon: 20 })),
  ...[-20, -50, -80, -108].map((v) => ({ x: enX(DECROCHE.u - 3), y: 0.2, z: enZ(v), cap: -90, rayon: 18 })),
  ...[-130, -160, -190].map((v) => ({ x: enX(DECROCHE.u - 1.8), y: 0.2, z: enZ(v), cap: -90, rayon: 18 })),
]

/** Assez de monde autour de lui pour que ça vive, assez peu pour que l'image reste fluide. */
const [VOITURES, PASSANTS] = [11, 20]

/** Les endroits que la carte nomme. */
function surLaCarte(): Rues['lieux'] {
  const milieu = ({ u, v }: { u: readonly [number, number]; v: readonly [number, number] }) => ({ x: enX((u[0] + u[1]) / 2), z: enZ((v[0] + v[1]) / 2) })
  const pied = IMMEUBLES.find(({ nom }) => nom === 'tour')!
  return [
    { x: enX(-3), z: enZ(0), nom: 'Le pont' },
    { x: enX(-160), z: enZ(-31), nom: 'Le marché' },
    { x: (pied.x[0] + pied.x[1]) / 2, z: (pied.z[0] + pied.z[1]) / 2, nom: 'La tour' },
    { ...milieu(PARC), nom: 'Le parc' },
    { ...milieu(PARKING), nom: 'Le parking' },
    { ...milieu(CHANTIER), nom: 'Le chantier' },
    ...BOUCHES.map(({ haut }) => ({ x: enX(METRO.u), z: enZ(haut), nom: 'Métro', metro: true as const })),
  ]
}

export function grandQuartier(): Partie & { lampes: Lampe[]; reprises: Reprise[]; rues: Rues; mannequins: Mannequin[] } {
  const ville = assembler(morceau({ elements: [...sol(), ...contour(), ...alentours()] }), ...chaussees(), ...immeubles(), lieux(), ...metro(), pont())
  const tirage = hasard(17)
  return {
    ...ville,
    reprises: reprises(),
    mannequins: [...bandes(), ...AGRESSEURS, ...BRAQUEURS, ...equipesDesCoins()],
    rues: { zone: NUIT, haut: TROTTOIR, ...RESEAU, feux: FEUX, ampoules: AMPOULES, voitures: VOITURES, passants: PASSANTS, perches: BORDS_DE_TOIT.filter(() => tirage() < 0.8), commerces: COMMERCES, coins: coins(), lieux: surLaCarte() },
  }
}
