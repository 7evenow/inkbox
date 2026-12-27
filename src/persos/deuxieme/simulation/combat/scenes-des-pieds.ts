import type { Contact, Partition } from './partition'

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
  // Le retourné : un coup bas, le genou au visage, et il décolle. Elle passe dessous, s'arrache du sol à la renverse, et le frappe au-dessus d'elle, en ciseaux. Il part droit à l'horizon.
  {
    nom: 'Retourne',
    ...{ arrive: 0.2, libre: 1.24, duree: 1.6 },
    moi: {
      sol: [[0, [-0.8, 0]], [0.08, [-0.68, 0]], [0.19, [-0.5, 0]], [0.28, [-0.22, 0]], [0.4, [0.3, 0]], [0.76, [0.24, 0]], [1.1, [-0.1, 0]], [1.36, [-0.8, 0], 'freine'], [1.6, [-0.85, 0]]],
      haut: [[0.4, [0]], [0.68, [1.35], 'freine'], [0.76, [1.32]], [1.1, [0], 'tombe']],
      cap: [[0.24, [0]], [0.4, [180], 'doux'], [0.8, [180]], [1.08, [360], 'doux']],
    },
    lui: {
      sol: [[0, [0, 0]], [0.19, [0.06, 0]], [0.45, [0.16, 0]], [0.76, [0.56, 0]]],
      haut: [[0, [0]], [0.07, [0.16], 'freine'], [0.16, [0], 'tombe'], [0.19, [0]], [0.5, [2.5], 'freine'], [0.64, [2.75], 'freine'], [0.76, [1.95], 'tombe']],
      bascule: [[0.19, [0, 0]], [0.5, [-46, 0], 'freine'], [0.76, [-70, 0]]],
      gestes: [[0, 'Encaisse ventre', 0.08, 0.36], [0.19, 'Air cambre', 0.02, 0.5]],
    },
    chocs: [
      { quand: 0, membre: 'pied', poids: 0.75, arret: 0.09, hauteur: 0.85 },
      { quand: 0.19, membre: 'genou', autre: true, poids: 0.85, arret: 0.09, hauteur: 1.2 },
      { quand: 0.76, membre: 'pied', poids: 1, arret: 0.17, hauteur: 0.9 },
    ],
    eclats: [{ quand: 0.15, genre: 'pousse' }, { quand: 0.4, genre: 'décolle', mains: 'deux', force: 0.8 }, { quand: 0.76, genre: 'canon', pied: true }],
    amasse: { de: 0.52, a: 0.72, mains: 'deux' },
    rubans: [0.41, 0.8],
    ralentis: [[0.62, { lent: 0.24, tient: 0.24, revient: 0.05 }]],
    fin: { effet: { genre: 'projette', plie: true, pousse: 28, monte: 1.6, vol: 'culbute' }, boulet: true },
  },
  // Le feu d'artifice : elle lui court dessus et bascule. La tête en bas, portée par ses paumes, elle le mitraille vers le haut, puis ses deux pieds l'envoient dans le ciel. Il y explose, elle est déjà retombée.
  {
    nom: "Feu d'artifice",
    ...{ arrive: 0.2, libre: 1.58, duree: 1.9 },
    moi: {
      sol: [[0, [-0.76, 0]], [0.11, [-0.72, 0]], [0.22, [-0.7, 0]], [0.42, [-0.06, 0]], [0.84, [-0.06, 0]], [0.96, [-0.2, 0]], [1.3, [-0.7, 0]], [1.9, [-0.7, 0]]],
      haut: [[-0.12, [0]], [0, [0.2], 'freine'], [0.11, [0.6]], [0.22, [0.95], 'freine'], [0.3, [1]], [0.42, [0.5], 'tombe'], [0.47, [0.8]], [0.78, [2.1]], [0.92, [2.25], 'freine'], [0.96, [2.5]], [1.02, [2.55]], [1.3, [0], 'tombe']],
    },
    lui: {
      sol: [[0, [0, 0]], [0.22, [0.04, 0]], [0.42, [0.06, 0]], [0.96, [0.1, 0]], [1.42, [6, 0]]],
      haut: [[0.22, [0]], [0.4, [1.75], 'freine'], [0.47, [1.5], 'tombe'], [0.78, [2.85]], [0.86, [2.9]], [0.94, [2.6]], [0.96, [3]], [1.42, [10], 'freine']],
      bascule: [[0.22, [0, 0]], [0.42, [-58, 0], 'freine'], [0.96, [-72, 0]], [1.42, [-560, 0], 'freine']],
      gestes: [[0, 'Encaisse ventre', 0.08, 0.2], [0.11, 'Encaisse visage', 0.08, 0.24], [0.22, 'Air cambre', 0.02, 0.6], [0.96, 'Air plie', 0.05, 0.5]],
    },
    chocs: [
      { quand: 0, membre: 'pied', poids: 0.6, arret: 0.05, hauteur: 0.92 },
      { quand: 0.11, membre: 'pied', autre: true, poids: 0.65, arret: 0.05, hauteur: 1.22 },
      { quand: 0.22, membre: 'pied', poids: 0.85, arret: 0.09, hauteur: 1.5 },
      ...[0.47, 0.54, 0.61, 0.68, 0.75].map((quand, i): Contact => ({ quand, membre: 'pied', ...(i % 2 === 0 && { autre: true }), poids: i < 4 ? 0.36 : 0.5, arret: 0.03, hauteur: 0.7 })),
      { quand: 0.96, membre: 'pied', poids: 0.95, arret: 0.12, hauteur: 0.7 },
      { quand: 1.42, ciel: true, poids: 1, arret: 0.12 },
    ],
    eclats: [{ quand: 0.42, genre: 'décolle', mains: 'deux', force: 0.8 }, { quand: 0.56, genre: 'dessous' }, { quand: 0.7, genre: 'dessous' }, { quand: 0.94, genre: 'dessous' }],
    amasse: { de: 0.76, a: 0.94, mains: 'deux' },
    fusee: [0.96, 1.42],
    ralentis: [[0.86, { lent: 0.24, tient: 0.2, revient: 0.05 }]],
    fin: { effet: { genre: 'projette', plie: false, pousse: 4, monte: 3, vol: 'culbute' } },
  },
]
