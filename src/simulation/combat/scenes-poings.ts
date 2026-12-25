import { type Effet, recule } from './coups'
import type { Geste, Partition } from './partition'

/** Les scènes à mains nues. Les moments où ses gestes touchent sont ceux de animations_poings.py et animations_ripostes.py. */
const [PETIT_POING, MIROIR] = [0.025, ' (miroir)']
/** Il prend des coups à la suite, d'un côté puis de l'autre. */
const secousses = (...quand: number[]): Geste[] => quand.map((a, i) => [a, `Encaisse secousse${i % 2 ? MIROIR : ''}`, 0.08, 0.32])

/** La comète : il l'envoie en l'air et le suit, trois coups de pied en tournant, lui passe au-dessus, et retombe sur lui à pieds joints. Le sol s'ouvre, et tout le monde part. */
const COMETE: Partition = {
  nom: 'Comète',
  elan: { geste: [0, 'Uppercut', 0, 0.36], duree: 0.2 },
  moi: {
    gestes: [
      [0, 'Uppercut', 0.36, 0.66],
      [0.3, 'Air helice', 0.04, 0.2],
      [0.4, 'Air helice', 0.2, 0.62],
      [0.64, 'Final comete', 0, 1],
    ],
    sol: [
      [0, [-0.5, 0]],
      [0.34, [-0.6, 0]],
      [0.4, [-0.9, 0]],
      [0.62, [-0.85, 0]],
      [0.9, [-0.1, 0], 'doux'],
      [1.15, [0, 0]],
      [1.25, [0, 0]],
      [1.62, [-1.5, 0]],
    ],
    haut: [
      [0, [0]],
      [0.34, [2.3], 'vif'],
      [0.62, [2.9], 'vif'],
      [0.88, [5.6], 'vif'],
      [1, [4.75], 'lourd'],
      [1.15, [0.3]],
      [1.24, [0.3]],
      [1.44, [1.3], 'vif'],
      [1.62, [0], 'lourd'],
    ],
  },
  lui: {
    gestes: [
      [0, 'Air cambre', 0, 0.4],
      [0.4, 'Air plie', 0, 0.35],
      [0.5, 'Air cambre', 0, 0.35],
      [0.6, 'Air cambre', 0, 0.5],
      [0.7, 'Ecrase', 0.28, 0.36],
      [1, 'Ecrase', 0, 0.02],
    ],
    sol: [[0, [0, 0]]],
    haut: [
      [0, [0]],
      [0.34, [2.7], 'vif'],
      [0.4, [2.72]],
      [0.6, [3.2]],
      [0.7, [3.5]],
      [0.76, [4.45]],
      [0.88, [4.6], 'vif'],
      [1, [4.45], 'lourd'],
      [1.15, [0]],
    ],
    cap: [
      [0, [180]],
      [0.6, [180]],
      [1, [360], 'vif'],
    ],
  },
  contacts: [
    { quand: 0, coup: 'Uppercut', arret: 0.11, fort: true },
    { quand: 0.4, coup: 'Air helice', arret: 0.03 },
    { quand: 0.5, coup: 'Air helice', rang: 1, arret: 0.03 },
    { quand: 0.6, coup: 'Air helice', rang: 2, arret: 0.07 },
    { quand: 1, coup: 'Final comete', arret: 0.05 },
    { quand: 1.15, coup: 'Final comete', rang: 1, arret: 0.17, fort: true, fracas: 26, souffle: { rayon: 3.6, effet: { genre: 'projette', plie: true, pousse: 8, monte: 4.4, vol: 'culbute' } } },
  ],
  ralentis: [[0.8, { lent: 0.22, tient: 0.2, revient: 0.1 }]],
  fin: { effet: { genre: 'projette', plie: false, pousse: 0, monte: -4 } },
  libre: 1.62,
  duree: 1.74,
}

/** Cinq poings, un sixième qui l'envoie reculer, le genou au visage, le coude au ventre, puis le poing jusqu'au ciel, en vrille. */
const DRAGON: Partition = {
  nom: 'Dragon',
  elan: { geste: [0, 'Rafale', 0, 0.13], duree: 0.11 },
  moi: {
    gestes: [
      [0, 'Rafale', 0.13, 0.8],
      [0.58, 'Genou', 0.15, 0.38],
      [0.75, 'Genou', 0.38, 0.62],
      [0.88, 'Final dragon', 0, 1],
    ],
    sol: [
      [0, [-1.28, 0]],
      [0.31, [-1.1, 0]],
      [0.47, [-1.03, 0]],
      [0.75, [0.5, 0], 'doux'],
      [1.08, [0.55, 0]],
      [1.31, [0.62, 0]],
      [1.86, [0.7, 0]],
    ],
  },
  lui: {
    gestes: [...secousses(0, 0.08, 0.16, 0.23, 0.31), [0.47, 'Encaisse fort', 0.08, 0.42], [0.75, 'Encaisse visage', 0.08, 0.66], [1.08, 'Encaisse ventre', 0.08, 0.47]],
    sol: [
      [0, [0, 0]],
      [0.31, [0.2, 0]],
      [0.47, [0.25, 0]],
      [0.75, [1.2, 0], 'vif'],
      [1.08, [1.6, 0], 'vif'],
      [1.31, [1.67, 0]],
    ],
  },
  contacts: [
    ...[0, 0.08, 0.16, 0.23, 0.31].map((quand, rang) => ({ quand, coup: 'Rafale', rang, arret: PETIT_POING }) as const),
    { quand: 0.47, coup: 'Rafale', rang: 5, arret: 0.11, fort: true },
    { quand: 0.75, coup: 'Genou', arret: 0.09 },
    { quand: 1.08, coup: 'Final dragon', arret: 0.08 },
    { quand: 1.31, coup: 'Final dragon', rang: 1, arret: 0.15, fort: true },
  ],
  fin: { effet: { genre: 'projette', plie: false, pousse: 2.2, monte: 9.5, vol: 'culbute' } },
  libre: 1.7,
  duree: 1.86,
}

/** Le genou au visage, la roue sur la tête, puis deux tours en l'air, la jambe à plat : le premier les sonne tous, le second les envoie. */
const BALAIE: Effet = { genre: 'projette', plie: true, pousse: 9, monte: 4.6, vol: 'vrille' }
const HELICES: Partition = {
  nom: 'Hélices',
  elan: { geste: [0, 'Genou', 0, 0.38], duree: 0.2 },
  moi: {
    gestes: [
      [0, 'Genou', 0.38, 0.62],
      [0.13, 'Roue', 0.18, 0.46],
      [0.45, 'Roue', 0.46, 0.68],
      [0.61, 'Final helices', 0, 1],
    ],
    sol: [
      [0, [-0.7, 0]],
      [0.45, [-0.6, 0], 'doux'],
      [0.92, [-0.4, 0], 'doux'],
      [1.18, [-0.33, 0]],
    ],
  },
  lui: {
    gestes: [
      [0, 'Encaisse visage', 0.08, 0.88],
      [0.45, 'Encaisse dessus', 0.08, 0.7],
      [0.92, 'Encaisse tour', 0.08, 0.5],
    ],
    sol: [
      [0, [0, 0]],
      [0.45, [0.4, 0], 'vif'],
      [0.92, [0.65, 0], 'vif'],
      [1.18, [0.72, 0]],
    ],
  },
  contacts: [
    { quand: 0, coup: 'Genou', arret: 0.09 },
    { quand: 0.45, coup: 'Roue', arret: 0.1 },
    { quand: 0.92, coup: 'Final helices', arret: 0.06, souffle: { rayon: 2.6, effet: recule(0.4, 'tour') } },
    { quand: 1.18, coup: 'Final helices', rang: 1, arret: 0.13, fort: true, souffle: { rayon: 2.6, effet: BALAIE } },
  ],
  fin: { effet: BALAIE },
  libre: 1.46,
  duree: 1.63,
}

export const AUX_POINGS: readonly Partition[] = [COMETE, DRAGON, HELICES]
