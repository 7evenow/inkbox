import { type Atelier, PEINTURE } from './atelier'
import { cadre, type Coque, rond } from './tole'

/** Un coupé japonais tout en angles : ailes élargies, grande bouche, quatre feux ronds, et un aileron sur deux pieds. */
const [AVANT, ARRIERE, ROUES] = [2.3, -2.3, [1.37, -1.295]] as const

const CAISSE: Coque = {
  avant: [[0, AVANT - 0.03], [0.2, AVANT], [0.62, AVANT - 0.02], [0.8, AVANT - 0.05], [1, AVANT - 0.15]],
  arriere: [[0, ARRIERE + 0.1], [0.2, ARRIERE + 0.01], [0.5, ARRIERE], [0.56, ARRIERE + 0.035], [0.94, ARRIERE + 0.06], [1, ARRIERE + 0.085]],
  large: [[-2.3, 0.8], [-1.9, 0.83], [-1.3, 0.845], [0, 0.84], [1.3, 0.85], [1.9, 0.83], [2.3, 0.78]],
  retrait: [[0, 0.03], [0.14, 0], [0.62, 0], [0.8, 0.012], [0.93, 0.035], [1, 0.075]],
  bas: [[-2.3, 0.24], [-1.7, 0.18], [1.7, 0.16], [2.3, 0.14]],
  haut: [[-2.25, 0.94], [-1.5, 0.945], [-0.6, 0.915], [0.7, 0.885], [1.4, 0.855], [1.9, 0.805], [2.15, 0.75]],
  dessus: [[-2.22, 0.965], [-1.5, 0.98], [0.7, 0.955], [1.4, 0.915], [1.9, 0.84], [2.15, 0.76]],
  bombe: 5,
  bouts: { avant: [0.13, 0.17], arriere: [0.07, 0.12] },
  ailes: [{ z: ROUES[0], gonfle: 0.06, etendue: 0.58 }, { z: ROUES[1], gonfle: 0.06, etendue: 0.7, haut: 0.66 }],
}

const CABINE: Coque = {
  avant: [[0, 0.86], [0.5, 0.46], [0.86, 0.17], [1, 0.02]],
  arriere: [[0, -1.6], [0.5, -1.27], [0.86, -1.0], [1, -0.88]],
  large: 0.755,
  retrait: [[0, 0], [0.5, 0.075], [0.84, 0.145], [0.94, 0.18], [1, 0.225]],
  bas: 0.87,
  haut: [[-1.1, 1.315], [-0.5, 1.33], [0.1, 1.315]],
  dessus: [[-0.95, 1.335], [-0.45, 1.36], [0.05, 1.335]],
  bombe: 2.6,
  bouts: { avant: [0.16, 0.12], arriere: [0.1, 0.12] },
  pli: 34,
}

export function r34(atelier: Atelier): void {
  const { corps, pleine, toit, face, dos } = atelier.chassis({ caisse: CAISSE, cabine: CABINE, roues: ROUES, jante: { rayon: 0.335, jante: 0.78, branches: 6, epaisse: 0.075, matiere: 'grisAuto' }, dehors: 0.01 })

  // Les vitres : le pare-brise, la portière, la petite vitre arrière qui remonte, et la lunette.
  atelier.panneau('vitreAuto', toit, 'avant', [[0, 0.95], [0.63, 0.94], [0.52, 1.27], [0, 1.295]])
  atelier.panneau('vitreAuto', toit, 'cote', [[0.46, 0.945], [0.06, 1.255], [-0.02, 1.275], [-0.5, 1.282], [-0.5, 0.955]])
  atelier.panneau('vitreAuto', toit, 'cote', [[-0.57, 0.955], [-0.57, 1.28], [-0.8, 1.262], [-1.12, 1.01], [-1.08, 0.975]])
  atelier.panneau('vitreAuto', toit, 'arriere', [[0, 0.995], [0.61, 0.99], [0.52, 1.25], [0, 1.28]])

  // L'ouverture du capot, des portières et du coffre, et la poignée.
  atelier.panneau(PEINTURE, corps, 'dessus', [[0, 0.84], [0.64, 0.8], [0.655, 1.5], [0.6, 2.05], [0, 2.12]], 0.004)
  atelier.panneau(PEINTURE, corps, 'cote', [[0.66, 0.98], [0.7, 0.72], [0.66, 0.3], [-0.62, 0.3], [-0.72, 0.62], [-0.66, 0.98]], 0.003)
  atelier.panneau(PEINTURE, corps, 'dessus', [[0, -1.62], [0.66, -1.62], [0.66, -2.2], [0, -2.21]], 0.004)
  atelier.panneau('encre', corps, 'cote', cadre(-0.6, 0.79, -0.43, 0.82, 0.012), 0.01)

  // L'avant : de larges phares presque carrés, la calandre entre eux, et la grande bouche du pare-chocs.
  atelier.panneau('encre', face, 'avant', [[0.4, 0.585], [0.7, 0.6], [0.95, 0.635], [0.95, 0.735], [0.76, 0.752], [0.43, 0.735]], 0.006)
  atelier.panneau('neonBlanc', face, 'avant', rond(0.53, 0.66, 0.05), 0.012)
  atelier.panneau('neonBlanc', face, 'avant', rond(0.675, 0.672, 0.056), 0.012)
  atelier.panneau('encre', face, 'avant', [[0, 0.6], [0.35, 0.6], [0.37, 0.69], [0, 0.7]], 0.006)
  atelier.panneau('encre', face, 'avant', [[0, 0.215], [0.34, 0.215], [0.38, 0.44], [0, 0.44]], 0.006)
  atelier.panneau('encre', face, 'avant', [[0.48, 0.25], [0.72, 0.27], [0.7, 0.37], [0.48, 0.355]], 0.006)
  atelier.panneau('orangeAuto', face, 'avant', cadre(0.6, 0.45, 0.72, 0.51, 0.012), 0.008)
  atelier.panneau('mur', face, 'avant', cadre(-0.2, 0.42, 0.2, 0.52, 0.005), 0.02)
  // Une lame noire au ras du sol, et des bas de caisse.
  atelier.panneau('encre', face, 'avant', [[0, 0.1], [0.95, 0.1], [0.95, 0.185], [0, 0.185]], 0.03)
  atelier.panneau('encre', pleine, 'cote', [[0.94, 0.1], [0.94, 0.225], [-0.86, 0.235], [-0.86, 0.1]], 0.012)

  // L'arrière : ses quatre feux ronds, qu'on reconnaît entre mille.
  for (const [x, r] of [[0.65, 0.115], [0.385, 0.098]] as const) {
    atelier.panneau('encre', dos, 'arriere', rond(x, 0.765, r), 0.008)
    atelier.feu(dos, rond(x, 0.765, r * 0.8))
    atelier.panneau(r > 0.1 ? 'corail' : 'orangeAuto', dos, 'arriere', rond(x, 0.765, r * 0.36), 0.024)
  }
  atelier.panneau('mur', dos, 'arriere', cadre(-0.24, 0.42, 0.24, 0.54, 0.005), 0.014)
  atelier.panneau('encre', dos, 'arriere', [[0, 0.2], [0.6, 0.2], [0.52, 0.32], [0, 0.32]], 0.008)
  atelier.pot([0.5, 0.29, -2.3], 0.062)

  // L'aileron, haut sur ses deux pieds, et ses joues.
  atelier.bloc(PEINTURE, [0.5, 1.06, -2.06], [0.045, 0.2, 0.15])
  atelier.lame(PEINTURE, [0, 0.4, 0.8].map((x) => ({ p: [x, 1.175, -2.1] as const, profonde: 0.26, epaisse: 0.045 })))
  atelier.bloc(PEINTURE, [0.81, 1.185, -2.1], [0.03, 0.12, 0.3])
  atelier.galet(PEINTURE, [0.87, 0.99, 0.55], [0.115, 0.066, 0.07], 0.5)
}
