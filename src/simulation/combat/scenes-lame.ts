import type { Geste, Partition } from './partition'
import { type Bout, milieux, traversees } from './trajectoires'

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

/** La démesure : une botte en plein ventre l'envoie au loin. Il file derrière elle, et sa lame laboure le sol dans son dos : elle n'en finit pas de grandir. Il plante son pied, le temps se suspend, et il l'arrache à la terre jusqu'au ciel. Le sol se fend, et tous les autres s'envolent. */
const DEMESURE: Partition = {
  nom: 'Démesure',
  elan: { geste: [0, 'Final demesure', 0, 0.103], duree: 0.18 },
  moi: {
    gestes: [[0, 'Final demesure', 0.103, 1]],
    sol: [[0, [-1.1, 0]], [0.07, [-0.95, 0]], [0.44, [4.5, 0]], [0.54, [5, 0], 'vif'], [0.65, [5.3, 0]], [0.8, [5.9, 0]], [1.02, [6.7, 0]], [1.22, [7.3, 0]]],
    haut: [[0, [0]], [0.62, [0]], [0.79, [1.3], 'vif'], [1.02, [0], 'lourd']],
  },
  lui: {
    gestes: [[0, 'Emporte', 0, 0.8], [0.42, 'Air cambre', 0, 0.3]],
    sol: [[0, [0, 0]], [0.5, [6.7, 0], 'vif'], [0.65, [7.5, 0]]],
    haut: [[0, [0]], [0.14, [0.55], 'vif'], [0.4, [0.8]], [0.65, [1.3]]],
    bascule: [[0, [0, 0]], [0.16, [-20, 0]], [0.4, [-34, 0]], [0.65, [-10, 0]]],
  },
  contacts: [
    { quand: 0, coup: 'Pied', arret: 0.09, fort: true },
    { quand: 0.65, coup: 'Final demesure', arret: 0.17, fort: true, fracas: 27, souffle: { rayon: 6, effet: { genre: 'projette', plie: true, pousse: 7, monte: 8.5, vol: 'culbute' } } },
  ],
  fonce: [0.1, 0.5],
  ralentis: [[0.47, { lent: 0.18, tient: 0.16, revient: 0.05 }]],
  fin: { effet: { genre: 'fend', angle: 18, pousse: 2.5, monte: 8.5, ecarte: 5 } },
  libre: 1.02,
  duree: 1.22,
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

export const A_LA_LAME: readonly Partition[] = [TEMPETE, DEMESURE, ECLAIR]
