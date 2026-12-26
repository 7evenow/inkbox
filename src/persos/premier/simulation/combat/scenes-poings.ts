import type { Geste, Partition } from './partition'

/** Les scènes à mains nues. Les moments où ses gestes touchent sont ceux de animations_poings.py et animations_finishers.py. */
const [PETIT_POING, MIROIR] = [0.025, ' (miroir)']
/** Il prend des coups à la suite, d'un côté puis de l'autre. */
const secousses = (...quand: number[]): Geste[] => quand.map((a, i) => [a, `Encaisse secousse${i % 2 ? MIROIR : ''}`, 0.08, 0.32])

/** La comète : les deux paumes sous le menton, et ils s'envolent tous les deux. En l'air, il le tient par le col et le martèle, de plus en plus fort, puis un coup de tête. Il lui passe au-dessus, et retombe sur lui à pieds joints. Le sol s'ouvre, et tout le monde part. */
const COMETE: Partition = {
  nom: 'Comète',
  elan: { geste: [0, 'Final envol', 0, 0.156], duree: 0.2 },
  moi: {
    gestes: [[0, 'Final envol', 0.156, 0.889], [0.66, 'Final comete', 0, 1]],
    sol: [[0, [-0.5, 0]], [0.24, [-0.66, 0]], [0.47, [-0.64, 0]], [0.58, [-0.5, 0]], [0.66, [-0.6, 0]], [0.92, [-0.1, 0], 'doux'], [1.17, [0, 0]], [1.27, [0, 0]], [1.64, [-1.5, 0]]],
    haut: [
      [0, [0]],
      [0.24, [2.6], 'vif'],
      [0.47, [3.3]],
      [0.58, [3.5]],
      [0.66, [3.7]],
      [0.9, [5.7], 'vif'],
      [1.02, [4.75], 'lourd'],
      [1.17, [0.3]],
      [1.26, [0.3]],
      [1.46, [1.3], 'vif'],
      [1.64, [0], 'lourd'],
    ],
  },
  lui: {
    gestes: [[0, 'Air cambre', 0, 0.34], [0.26, 'Martele', 0, 1], [0.58, 'Air cambre', 0, 0.5], [0.72, 'Ecrase', 0.28, 0.36], [1.02, 'Ecrase', 0, 0.02]],
    sol: [[0, [0, 0]]],
    haut: [[0, [0]], [0.24, [2.6], 'vif'], [0.47, [3.3]], [0.58, [3.5]], [0.72, [3.5]], [0.78, [4.45]], [0.9, [4.6], 'vif'], [1.02, [4.45], 'lourd'], [1.17, [0]]],
    cap: [[0, [180]], [0.62, [180]], [1.02, [360], 'vif']],
  },
  contacts: [
    { quand: 0, coup: 'Final envol', arret: 0.1, fort: true },
    ...[0.26, 0.33, 0.4].map((quand, i) => ({ quand, coup: 'Final envol', rang: i + 1, arret: PETIT_POING }) as const),
    { quand: 0.47, coup: 'Final envol', rang: 4, arret: 0.05 },
    { quand: 0.58, coup: 'Final envol', rang: 5, arret: 0.09, fort: true },
    { quand: 1.02, coup: 'Final comete', arret: 0.05 },
    { quand: 1.17, coup: 'Final comete', rang: 1, arret: 0.17, fort: true, fracas: 26, souffle: { rayon: 3.6, effet: { genre: 'projette', plie: true, pousse: 8, monte: 4.4, vol: 'culbute' } } },
  ],
  ralentis: [[0.82, { lent: 0.22, tient: 0.2, revient: 0.1 }]],
  fin: { effet: { genre: 'projette', plie: false, pousse: 0, monte: -4 } },
  libre: 1.64,
  duree: 1.76,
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

/** La traînée : sa main se referme sur le visage, lui plaque la tête au sol, et l'y traîne à toute vitesse. Il freine, le brandit à bout de bras et le lance devant lui : le temps se suspend. Son poing, plus gros que lui, fait tout le tour. L'autre part comme un boulet de canon, et emporte tous ceux qu'il croise. */
const COUCHE = -86
const TRAINEE: Partition = {
  nom: 'Traînée',
  elan: { geste: [0, 'Final traine', 0, 0.08], duree: 0.16 },
  moi: {
    gestes: [[0, 'Final traine', 0.08, 1]],
    sol: [[0, [-1.15, 0]], [0.08, [0.2, 0]], [0.41, [5, 0]], [0.5, [5.7, 0], 'vif'], [0.58, [5.95, 0]], [0.76, [6, 0]], [0.85, [6.2, 0], 'vif'], [1.05, [6.25, 0]], [1.38, [6.85, 0], 'doux']],
  },
  lui: {
    gestes: [[0, 'Encaisse visage', 0.08, 0.16], [0.07, 'Traine', 0, 1], [0.5, 'Pendu', 0, 0.3], [0.62, 'Air cambre', 0, 0.4]],
    sol: [[0, [0, 0]], [0.08, [0.5, -0.3]], [0.41, [5.12, -0.44]], [0.5, [5.85, -0.4], 'vif'], [0.58, [6.62, -0.06]], [0.62, [6.7, 0]], [0.85, [9, 0]]],
    haut: [[0, [0]], [0.08, [-0.72], 'lourd'], [0.5, [-0.7]], [0.58, [0.25], 'vif'], [0.62, [0.32]], [0.71, [0.62]], [0.85, [0.05], 'lourd']],
    bascule: [[0, [0, 0]], [0.08, [COUCHE, 0], 'lourd'], [0.48, [COUCHE, 0]], [0.58, [22, 0], 'vif'], [0.72, [0, 0]], [0.85, [-14, 0]]],
  },
  contacts: [
    { quand: 0, coup: 'Direct', arret: 0.07 },
    { quand: 0.08, coup: 'Marteau', arret: 0.05, fort: true, fracas: 20 },
    { quand: 0.85, coup: 'Final traine', arret: 0.18, fort: true, canon: true, souffle: { rayon: 4.6, effet: { genre: 'projette', plie: true, pousse: 10, monte: 5, vol: 'vrille' } } },
  ],
  fonce: [0.1, 0.5],
  ralentis: [[0.66, { lent: 0.22, tient: 0.16, revient: 0.06 }]],
  fin: { effet: { genre: 'projette', plie: true, pousse: 26, monte: 3.6 } },
  libre: 1.1,
  duree: 1.38,
}

export const AUX_POINGS: readonly Partition[] = [COMETE, DRAGON, TRAINEE]
