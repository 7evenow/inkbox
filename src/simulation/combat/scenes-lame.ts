import type { Effet } from './coups'
import type { Geste, Partition } from './partition'
import { type Bout, milieux, tourner, traversees } from './trajectoires'

/** Les scènes à la lame. Les moments où ses gestes touchent sont ceux de animations_lame.py et animations_finishers.py. */

/** La tempête : il l'arrache au sol, et la traverse, de plus en plus vite, de tous les côtés. Puis il est tout en haut. La lame l'ouvre en deux, de la tête aux pieds. */
const EN_LAIR = 3
/** Ses bouts font une étoile autour d'elle : elle est toujours à sa droite, du côté de sa lame. */
const bout = (quand: number, tour: number, monte: number, roulis: number): Bout => {
  const angle = (tour * Math.PI) / 180
  return [quand, 2.3 * Math.cos(angle), 2.3 * Math.sin(angle), EN_LAIR + monte, roulis]
}
const BOUTS: readonly Bout[] = [
  [0.26, -1.2, 0, 0.5, 20],
  bout(0.44, 30, 1.1, -34),
  bout(0.58, -120, -0.9, 30),
  bout(0.7, 90, 0.8, -40),
  bout(0.8, -60, -0.9, 36),
  bout(0.88, 150, 0.7, -30),
  bout(0.95, 0, -1.2, 0),
  [1.13, -1, 0, EN_LAIR + 3],
]
const PASSAGES = milieux(BOUTS)
const LUI_VOLE = traversees(BOUTS, 0)
/** Un coup sur deux est un revers. */
const file = (i: number): Geste<'Final tempete'> => [BOUTS[i]![0], 'Final tempete', i % 2 ? 0.5 : 0, i % 2 ? 1 : 0.5]

const TEMPETE: Partition = {
  nom: 'Tempête',
  elan: { geste: [0, 'Lame remonte', 0, 0.36], duree: 0.2 },
  moi: {
    gestes: [[0, 'Lame remonte', 0.36, 0.6], ...BOUTS.slice(0, -1).map((_, i) => file(i)), [1.13, 'Final couperet', 0.18, 0.5], [1.25, 'Final couperet', 0.5, 0.66], [1.38, 'Final couperet', 0.66, 1]],
    sol: [[0, [-1.45, 0]], ...LUI_VOLE.sol, [1.36, [-1.35, 0]]],
    haut: [[0, [0]], [0.12, [0.35], 'vif'], ...LUI_VOLE.haut, [1.25, [EN_LAIR + 2.8], 'lourd'], [1.38, [0], 'lourd']],
    cap: [[0, [0]], ...LUI_VOLE.cap],
    bascule: [[0, [0, 0]], [0.2, [0, 0]], ...LUI_VOLE.bascule, [1.38, [0, 0]]],
  },
  lui: {
    gestes: [[0, 'Air cambre', 0, 0.4], ...PASSAGES.map((quand, i): Geste => [quand, i % 2 ? 'Air plie' : 'Air cambre', 0, 0.36])],
    sol: [[0, [0, 0]]],
    haut: [
      [0, [0]],
      [0.32, [EN_LAIR], 'vif'],
      [0.95, [EN_LAIR + 0.1]],
      [1.13, [EN_LAIR + 0.7], 'vif'],
      [1.38, [1.7], 'lourd'],
    ],
    cap: [[0, [180]], [0.35, [180]], ...PASSAGES.map((quand, i) => [quand + 0.09, [180 + (i + 1) * 60 - (i % 2) * 30], 'vif'] as const), [1.3, [580]]],
  },
  contacts: [
    { quand: 0, coup: 'Lame remonte', arret: 0.09, fort: true },
    ...PASSAGES.map((quand, rang) => ({ quand, coup: 'Final tempete', rang, arret: rang === 6 ? 0.06 : 0.02 }) as const),
    { quand: 1.33, coup: 'Final couperet', arret: 0.03 },
    { quand: 1.38, coup: 'Final couperet', rang: 1, arret: 0.16, fort: true },
  ],
  ralentis: [[1.12, { lent: 0.2, tient: 0.2, revient: 0.08 }]],
  fin: { effet: { genre: 'fend', angle: 0, pousse: 0, monte: 2.4, ecarte: 6 } },
  libre: 1.56,
  duree: 1.76,
}

/** La broche : il la lui plante dans le ventre, court avec, le soulève à bout de bras, et tourne avec lui au bout de la lame : il balaie tous les autres. Puis il s'en débarrasse vers le ciel, et le tour d'après passe à plat. */
const COURSE = 3
/** Une seule animation d'un bout à l'autre : il la plante à cette part. */
const PLANTE = 0.059
const TOURNE = tourner({ de: 0.8, a: 1.2, autour: [COURSE, 0], rayon: [0.8, 1.25], angle: [0, 360] })
const BALAIE: Effet = { genre: 'projette', plie: true, pousse: 9, monte: 4.4, vol: 'vrille' }
const BROCHE: Partition = {
  nom: 'Broche',
  elan: { geste: [0, 'Final broche', 0, PLANTE], duree: 0.18 },
  moi: {
    gestes: [[0, 'Final broche', PLANTE, 1]],
    sol: [[0, [-1.15, 0]], [0.07, [-0.9, 0]], [0.44, [COURSE - 0.5, 0]], [0.55, [COURSE, 0], 'vif'], [1.2, [COURSE, 0]], [1.45, [COURSE + 0.5, 0], 'doux'], [1.6, [COURSE + 1, 0], 'vif']],
    cap: [[0, [0]], [0.8, [0]], [1.2, [360]], [1.42, [720]]],
  },
  lui: {
    gestes: [
      [0, 'Embroche', 0, 0.5],
      [0.56, 'Embroche', 0.5, 0.8],
      [0.84, 'Souleve', 0, 0.5],
      [1.22, 'Vole vrille', 0, 0.4],
    ],
    sol: [[0, [0, 0]], [0.07, [0.25, 0]], [0.44, [COURSE + 0.62, 0]], [0.55, [COURSE + 1.12, 0], 'vif'], [0.6, [COURSE + 0.95, 0]], [0.66, [COURSE - 0.3, 0]], [0.74, [COURSE - 0.45, 0]], ...TOURNE.sol, [1.42, [COURSE + 1.7, 0]]],
    haut: [[0, [0]], [0.07, [0.16]], [0.55, [0.1]], [0.6, [0.7]], [0.66, [1.42]], [0.76, [1.5]], [0.88, [0.5], 'doux'], [1.2, [0.42]], [1.31, [0.75], 'vif'], [1.42, [0.4], 'lourd']],
    cap: [[0, [180]], ...TOURNE.cap, [1.42, [600]]],
    bascule: [[0, [0, 0]], [0.53, [0, 0]], [0.66, [86, 0]], [0.76, [84, 0]], [0.9, [-34, 0], 'doux'], [1.2, [-40, 0]], [1.42, [0, 0]]],
  },
  contacts: [
    { quand: 0, coup: 'Final broche', arret: 0.1, fort: true },
    { quand: 1.02, coup: 'Final broche', rang: 1, arret: 0.05, souffle: { rayon: 3.6, effet: BALAIE } },
    { quand: 1.42, coup: 'Final broche', rang: 2, arret: 0.17, fort: true },
  ],
  ralentis: [[0.66, { lent: 0.35, tient: 0.08, revient: 0.08 }]],
  fin: { effet: { genre: 'fend', angle: 80, pousse: 3, monte: 3.4, ecarte: 7 } },
  libre: 1.56,
  duree: 1.64,
}

/** L'éclair : tassé au ras du sol, il disparaît. Un seul trait, le temps se fige, tout n'est plus que de l'encre sur du papier. Il glisse déjà de l'autre côté quand sa lame claque : elle s'ouvre en deux, et tous les autres avec. */
const [TRAIT, CLAQUE] = [0.3, 0.74]
const ECLAIR: Partition = {
  nom: 'Éclair',
  elan: { geste: [0, 'Final eclair', 0, 0.12], duree: 0.2 },
  moi: {
    gestes: [
      [0, 'Final eclair', 0.12, 0.3],
      [0.24, 'Final eclair', 0.3, 0.36],
      [TRAIT, 'Final eclair', 0.36, 0.72],
      [CLAQUE, 'Final eclair', 0.72, 1],
    ],
    sol: [[0, [-2.5, 0]], [0.24, [-2.65, 0]], [TRAIT, [-0.3, 0.55]], [0.36, [2, 0.55]], [CLAQUE, [3.7, 0.4], 'vif'], [1, [4.3, 0.4]]],
  },
  lui: {
    gestes: [
      [0, 'Garde', 0, 0.3],
      [TRAIT, 'Encaisse coupe', 0, 0.8],
    ],
    sol: [[0, [0, 0]]],
  },
  contacts: [
    { quand: TRAIT, coup: 'Final eclair', arret: 0.02, souffle: { rayon: 6.5, effet: { genre: 'tranche', pousse: 0, apres: CLAQUE - TRAIT }, autourDeLui: true } },
    { quand: CLAQUE, coup: 'Final eclair', rang: 1, arret: 0.14, fort: true },
  ],
  ralentis: [
    [0.05, { lent: 0.35, tient: 0.14, revient: 0.06 }],
    [TRAIT + 0.022, { lent: 0.05, tient: 0.38, revient: 0.05, dessine: true }],
  ],
  fin: { effet: { genre: 'fend', angle: 66, pousse: 0, monte: 0, ecarte: 3.4 } },
  libre: 0.86,
  duree: 1,
}

export const A_LA_LAME: readonly Partition[] = [TEMPETE, BROCHE, ECLAIR]
