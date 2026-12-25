import type { Partition } from './partition'

/** Les scènes aux tentacules. Les moments où ses gestes touchent sont ceux de animations_ripostes.py. */

/** Elles l'arrachent du sol vers le ciel, puis l'écrasent. */
const ETAU: Partition = {
  nom: 'Étau',
  elan: { geste: [0, 'Final etau', 0, 0.24], duree: 0.24 },
  moi: { gestes: [[0, 'Final etau', 0.24, 1]], sol: [[0, [-1.9, 0]]] },
  lui: {
    gestes: [[0, 'Air cambre', 0, 0.5], [0.28, 'Ecrase', 0, 0.36]],
    sol: [[0, [0, 0]]],
    haut: [[0, [0]], [0.26, [2.4], 'vif'], [0.38, [0], 'lourd']],
  },
  contacts: [
    { quand: 0, coup: 'Final etau', arret: 0.09, fort: true },
    { quand: 0.38, coup: 'Final etau', rang: 1, arret: 0.17, fort: true, fracas: 26 },
  ],
  fin: { effet: { genre: 'projette', plie: false, pousse: 0, monte: -4 } },
  libre: 0.68,
  duree: 0.86,
}

/** Tressées en une seule mèche, elles le percent, le percent encore, et l'envoient au loin. */
const FOREUSE: Partition = {
  nom: 'Foreuse',
  elan: { geste: [0, 'Final foreuse', 0, 0.2], duree: 0.22 },
  moi: { gestes: [[0, 'Final foreuse', 0.2, 1]], sol: [[0, [-2, 0]]] },
  lui: {
    gestes: [0, 0.09, 0.18, 0.27].map((quand, i) => [quand, `Encaisse secousse${i % 2 ? ' (miroir)' : ''}`, 0.08, 0.36] as const),
    sol: [[0, [0, 0]], [0.44, [0.3, 0]]],
  },
  contacts: [
    ...[0, 0.09, 0.18, 0.27].map((quand, rang) => ({ quand, coup: 'Final foreuse', rang, arret: 0.03 }) as const),
    { quand: 0.44, coup: 'Final foreuse', rang: 4, arret: 0.16, fort: true },
  ],
  fin: { effet: { genre: 'projette', plie: true, pousse: 17, monte: 3.2, vol: 'vrille' } },
  libre: 0.7,
  duree: 0.88,
}

/** Un tour au ras du sol leur prend les jambes, et le tour d'après, dans l'autre sens, les cueille en l'air. */
const COROLLE: Partition = {
  nom: 'Corolle',
  elan: { geste: [0, 'Final corolle', 0, 0.28], duree: 0.28 },
  moi: { gestes: [[0, 'Final corolle', 0.28, 1]], sol: [[0, [-1.5, 0]]] },
  lui: {
    gestes: [[0, 'Air plie', 0, 0.8]],
    sol: [[0, [0, 0]], [0.39, [0.3, 0]]],
    haut: [[0, [0]], [0.2, [1.1], 'vif'], [0.39, [0.7], 'lourd']],
    cap: [[0, [180]], [0.39, [420]]],
  },
  contacts: [
    { quand: 0, coup: 'Final corolle', arret: 0.07, souffle: { rayon: 4.4, effet: { genre: 'suspend', plie: true, pousse: 0.4, monte: 1.1, tourne: true } } },
    { quand: 0.39, coup: 'Final corolle', rang: 1, arret: 0.14, fort: true, souffle: { rayon: 4.4, effet: { genre: 'projette', plie: true, pousse: 10.5, monte: 4.6, vol: 'vrille' } } },
  ],
  fin: { effet: { genre: 'projette', plie: true, pousse: 10.5, monte: 4.6, vol: 'vrille' } },
  libre: 0.7,
  duree: 0.88,
}

export const AUX_TENTACULES: readonly Partition[] = [ETAU, FOREUSE, COROLLE]
