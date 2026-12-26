import type { Partition } from './partition'

/** Ses coups de grâce des poings. */
export const DES_POINGS: readonly Partition[] = [
  // Le passage à tabac : elle l'attrape au col, le front, puis elle le fait reculer d'un pas à chaque coup. Il retombe plié sur sa paume tendue, et elle lâche tout à bout portant. Il part comme un boulet, et le recul la jette en arrière.
  {
    nom: 'Passage a tabac',
    ...{ arrive: 0.2, libre: 1.4, duree: 1.75 },
    moi: {
      sol: [[0, [-1.34, 0]], [0.11, [-1.22, 0]], [0.17, [-1.02, 0]], [0.24, [-0.86, 0]], [0.31, [-0.58, 0]], [0.385, [-0.44, 0]], [0.45, [-0.16, 0]], [0.51, [0, 0]], [0.62, [0.62, 0]], [0.74, [0.8, 0]], [0.98, [0.9, 0]], [1.42, [-1.5, 0], 'freine'], [1.75, [-1.6, 0]]],
    },
    lui: {
      sol: [[0, [0, 0]], [0.17, [0.24, 0]], [0.31, [0.62, 0]], [0.45, [1.06, 0]], [0.62, [1.92, 0], 'freine'], [0.74, [2.32, 0]], [0.98, [2.48, 0]]],
      haut: [[0.62, [0]], [0.7, [0.62], 'freine'], [0.76, [0.5]], [0.98, [0.62]]],
      bascule: [[0.62, [0, 0]], [0.74, [24, 0]], [0.98, [34, 0]]],
      gestes: [[0, 'Encaisse visage', 0.08, 0.42], [0.17, 'Encaisse ventre', 0.08, 0.4], [0.31, 'Encaisse (miroir)', 0.08, 0.4], [0.45, 'Encaisse tour', 0.08, 0.5], [0.62, 'Air cambre', 0.05, 0.3], [0.7, 'Air plie', 0.1, 0.6]],
    },
    chocs: [
      { quand: 0, membre: 'tete', poids: 0.8, arret: 0.07, hauteur: 1.4 },
      { quand: 0.17, membre: 'main', poids: 0.7, arret: 0.06, hauteur: 1 },
      { quand: 0.31, membre: 'main', autre: true, poids: 0.75, arret: 0.06, hauteur: 1.44 },
      { quand: 0.45, membre: 'main', poids: 0.9, arret: 0.09, hauteur: 1.46 },
      { quand: 0.62, membre: 'main', autre: true, poids: 0.95, arret: 0.1, hauteur: 1.3 },
      { quand: 0.74, membre: 'main', poids: 0.6, arret: 0.04, hauteur: 1 },
      { quand: 0.98, membre: 'main', contre: true, poids: 1, arret: 0.16, hauteur: 1 },
    ],
    eclats: [{ quand: 0.4, genre: 'accélère' }, { quand: 0.62, genre: 'poing', mains: 'autre' }, { quand: 0.98, genre: 'canon' }],
    amasse: { de: 0.75, a: 0.975 },
    ralentis: [[0.78, { lent: 0.24, tient: 0.24, revient: 0.06 }]],
    fin: { effet: { genre: 'projette', plie: true, pousse: 24, monte: 3.4, vol: 'culbute' }, boulet: true },
  },
  // La tornade : sa paume le soulève, elle monte en spirale autour de lui, et retombe dessus en vrille, la tête la première. Elle l'enfonce dans le sol, et tout saute. Le souffle la rejette plus loin.
  {
    nom: 'Tornade',
    ...{ arrive: 0.2, libre: 1.4, duree: 1.75 },
    moi: {
      sol: [[0, [-0.98, 0]], [0.07, [-0.86, 0]], [0.17, [-0.78, 0]], [0.54, [0.09, 0]], [0.86, [0.5, 0]], [0.94, [0.6, 0]], [1.36, [-2.3, 0]], [1.75, [-2.9, 0], 'freine']],
      autour: [[0.17, [180, 0.87]], [0.34, [350, 1.2]], [0.54, [540, 0.12]]],
      haut: [[0.16, [0]], [0.5, [4.9], 'freine'], [0.62, [5.1], 'freine'], [0.86, [2.5], 'tombe'], [0.94, [0.55]], [1.13, [2.1], 'freine'], [1.36, [0], 'tombe']],
      cap: [[0.17, [0]], [0.54, [360]]],
    },
    lui: {
      sol: [[0, [0, 0]], [0.17, [0.09, 0]], [0.54, [0.21, 0]], [0.94, [0.3, 0]]],
      haut: [[0, [0]], [0.44, [2.4], 'freine'], [0.56, [2.45]], [0.86, [1.25], 'tombe'], [0.94, [0]]],
      bascule: [[0, [0, 0]], [0.5, [-62, 0], 'freine'], [0.86, [-84, 0]], [0.935, [-84, 0]], [0.94, [0, 0]]],
      gestes: [[0, 'Air cambre', 0.02, 0.5], [0.86, 'Air plie', 0.05, 0.2], [0.94, 'Ecrase', 0.06, 0.4]],
    },
    chocs: [
      { quand: 0, membre: 'main', poids: 0.85, arret: 0.09, hauteur: 1.15 },
      { quand: 0.86, membre: 'main', contre: true, poids: 0.8, arret: 0.05, hauteur: 1 },
      { quand: 0.94, poids: 1, arret: 0.17, souffle: { rayon: 4.6, effet: { genre: 'projette', plie: false, pousse: 9, monte: 5.5, vol: 'culbute' } } },
    ],
    eclats: [{ quand: 0, genre: 'poing' }, { quand: 0.165, genre: 'décolle', mains: 'deux' }, { quand: 0.24, genre: 'accélère', mains: 'autre', force: 0.55 }, { quand: 0.31, genre: 'accélère', mains: 'autre', force: 0.55 }, { quand: 0.38, genre: 'accélère', mains: 'autre', force: 0.55 }, { quand: 0.45, genre: 'accélère', mains: 'autre', force: 0.55 }, { quand: 0.68, genre: 'accélère', mains: 'deux', force: 0.4 }, { quand: 0.76, genre: 'accélère', mains: 'deux', force: 0.4 }, { quand: 0.94, genre: 'cratère' }],
    amasse: { de: 0.5, a: 0.86 },
    rubans: [0.18, 0.62],
    vrille: [0.56, 0.94],
    ralentis: [[0.55, { lent: 0.22, tient: 0.22, revient: 0.08 }]],
    fin: { effet: { genre: 'projette', plie: false, pousse: 2.5, monte: 6, vol: 'culbute' } },
  },
]
