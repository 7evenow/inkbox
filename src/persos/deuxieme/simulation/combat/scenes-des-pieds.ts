import type { Partition } from './partition'

/** Ses coups de grâce des pieds. */
export const DES_PIEDS: readonly Partition[] = [
  // Plus vite que lui : sa semelle l'envoie droit devant, et elle est déjà de l'autre côté quand il arrive. Elle le renvoie vers le haut, arrive encore avant lui, et le talon le plante dans le sol.
  {
    nom: 'Plus vite que lui',
    ...{ arrive: 0.2, libre: 1.3, duree: 1.7 },
    moi: {
      sol: [[0, [-1.06, 0]], [0.06, [-0.86, 0]], [0.31, [6.9, 0]], [0.44, [7.2, 0], 'freine'], [0.56, [7.2, 0]], [0.81, [7.18, 0]], [0.99, [7.1, 0]], [1.22, [7.7, 0]], [1.7, [7.8, 0], 'freine']],
      haut: [[-0.12, [0]], [0, [0.34], 'freine'], [0.06, [0.55]], [0.18, [2.6], 'freine'], [0.31, [0], 'tombe'], [0.51, [0]], [0.78, [4.1], 'freine'], [0.87, [4.2]], [0.93, [3.9]], [0.99, [2.5]], [1.22, [0], 'droit']],
      cap: [[0.08, [0]], [0.28, [180], 'doux']],
    },
    lui: {
      sol: [[0, [0, 0]], [0.44, [6.86, 0]], [0.81, [6.55, 0]], [0.99, [6.6, 0]]],
      haut: [[0, [0]], [0.2, [0.7], 'freine'], [0.44, [0.45], 'tombe'], [0.78, [3.5], 'freine'], [0.93, [3.4]], [1, [0]]],
      cap: [[0, [180]]],
      bascule: [[0, [0, 0]], [0.2, [-40, 0]], [0.44, [-70, 0]], [0.8, [-96, 0]], [0.99, [-90, 0]], [0.995, [0, 0]]],
      gestes: [[0, 'Air plie', 0.05, 0.5], [0.44, 'Air cambre', 0.02, 0.5], [0.93, 'Air plie', 0.02, 0.1], [0.995, 'Ecrase', 0.06, 0.4]],
    },
    chocs: [
      { quand: 0, membre: 'pied', poids: 0.85, arret: 0.09, hauteur: 1.1 },
      { quand: 0.44, membre: 'pied', poids: 0.85, arret: 0.09, hauteur: 0.9 },
      { quand: 0.93, membre: 'pied', poids: 0.95, arret: 0.08, hauteur: 1 },
      { quand: 1, poids: 1, arret: 0.17, souffle: { rayon: 4.6, effet: { genre: 'projette', plie: false, pousse: 9, monte: 5.5, vol: 'culbute' } } },
    ],
    eclats: [{ quand: -0.05, genre: 'accélère' }, { quand: 0.05, genre: 'pousse', mains: 'deux' }, { quand: 0.51, genre: 'décolle', mains: 'deux' }, { quand: 0.88, genre: 'plonge' }, { quand: 1, genre: 'cratère' }],
    amasse: { de: 0.72, a: 0.88, mains: 'deux' },
    rubans: [0.05, 0.58],
    balaie: [0.05, 0.42],
    ralentis: [[0.81, { lent: 0.2, tient: 0.24, revient: 0.06 }]],
    fin: { effet: { genre: 'projette', plie: false, pousse: 2.5, monte: 6, vol: 'culbute' }, sens: 180 },
  },
]
