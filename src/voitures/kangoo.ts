import { type Atelier, PEINTURE } from './atelier'
import { cadre, type Coque, rond } from './tole'

/** Un petit utilitaire bien rond : capot court, haut toit bombé, et un arrière droit à deux battants. */
const [AVANT, ARRIERE, ROUES] = [2, -2, [1.27, -1.33]] as const

const CAISSE: Coque = {
  avant: [[0, AVANT - 0.08], [0.2, AVANT], [0.45, AVANT - 0.01], [0.75, AVANT - 0.1], [1, AVANT - 0.32]],
  arriere: [[0, ARRIERE + 0.08], [0.2, ARRIERE], [0.6, ARRIERE + 0.03], [1, ARRIERE + 0.06]],
  large: [[-2, 0.8], [-1.4, 0.825], [1.2, 0.825], [1.7, 0.8], [2, 0.74]],
  retrait: [[0, 0.03], [0.2, 0], [0.7, 0.005], [0.88, 0.03], [1, 0.085]],
  bas: [[-2, 0.3], [-1.5, 0.24], [1.5, 0.22], [2, 0.24]],
  haut: [[-2, 0.98], [0.6, 0.98], [1, 0.96], [1.4, 0.9], [1.7, 0.78]],
  dessus: [[-2, 1.0], [0.7, 1.05], [1.05, 1.02], [1.4, 0.95], [1.7, 0.8]],
  bombe: 3,
  bouts: { avant: [0.22, 0.34], arriere: [0.05, 0.12] },
  ailes: [{ z: ROUES[0], gonfle: 0.025, etendue: 0.55 }, { z: ROUES[1], gonfle: 0.02, etendue: 0.55 }],
  pli: 40,
}

const CABINE: Coque = {
  avant: [[0, 1.12], [0.45, 0.82], [0.82, 0.5], [0.94, 0.34], [1, 0.12]],
  arriere: [[0, -1.93], [0.5, -1.9], [0.85, -1.83], [1, -1.68]],
  large: 0.775,
  retrait: [[0, 0], [0.45, 0.035], [0.8, 0.09], [0.92, 0.14], [1, 0.23]],
  bas: 0.93,
  haut: [[-1.6, 1.76], [-0.6, 1.79], [0.2, 1.745]],
  dessus: [[-1.6, 1.79], [-0.6, 1.83], [0.15, 1.79]],
  bombe: 2.4,
  bouts: { avant: [0.2, 0.18], arriere: [0.05, 0.13] },
  pli: 40,
}

export function kangoo(atelier: Atelier): void {
  const { corps, pleine, toit, face, dos } = atelier.chassis({ caisse: CAISSE, cabine: CABINE, roues: ROUES, jante: { rayon: 0.305, jante: 0.66, branches: 7, epaisse: 0.06, matiere: 'grisAuto' } })

  atelier.panneau('vitreAuto', toit, 'avant', [[0, 1.075], [0.6, 1.06], [0.555, 1.6], [0.45, 1.655], [0, 1.68]])
  atelier.panneau('vitreAuto', toit, 'cote', [[0.72, 1.08], [0.4, 1.46], [0.24, 1.6], [-0.18, 1.605], [-0.18, 1.08]])
  atelier.panneau('vitreAuto', toit, 'cote', cadre(-1.05, 1.08, -0.26, 1.605, 0.06))
  atelier.panneau('vitreAuto', toit, 'cote', cadre(-1.72, 1.1, -1.16, 1.59, 0.09))
  atelier.panneau('vitreAuto', toit, 'arriere', cadre(0.03, 1.1, 0.58, 1.6, 0.05))

  atelier.panneau(PEINTURE, corps, 'dessus', [[0, 1.12], [0.62, 1.08], [0.6, 1.45], [0.5, 1.64], [0, 1.7]], 0.004)
  atelier.panneau(PEINTURE, corps, 'cote', [[0.88, 1.03], [0.86, 0.62], [0.8, 0.32], [-0.18, 0.32], [-0.2, 1.03]], 0.003)
  atelier.panneau(PEINTURE, corps, 'cote', [[-0.23, 1.03], [-0.22, 0.32], [-0.93, 0.32], [-1.02, 0.62], [-1.12, 1.03]], 0.003)
  atelier.panneau('encre', corps, 'cote', cadre(-0.15, 0.86, 0, 0.9, 0.015), 0.01)
  atelier.panneau('encre', corps, 'cote', cadre(-0.42, 0.86, -0.27, 0.9, 0.015), 0.01)
  // Une bande de plastique tout le long.
  atelier.panneau('encre', pleine, 'cote', [[0.95, 0.52], [0.95, 0.6], [-1, 0.6], [-1, 0.52]], 0.014)

  // De gros phares ronds, une calandre étroite, et un pare-chocs sombre.
  atelier.panneau('encre', face, 'avant', [[0.4, 0.62], [0.66, 0.6], [0.86, 0.64], [0.86, 0.78], [0.72, 0.83], [0.48, 0.8], [0.4, 0.72]], 0.006)
  atelier.panneau('neonBlanc', face, 'avant', rond(0.6, 0.7, 0.085, 0.08), 0.014)
  atelier.panneau('encre', face, 'avant', [[0, 0.64], [0.3, 0.64], [0.33, 0.71], [0, 0.71]], 0.006)
  atelier.panneau('metal', face, 'avant', [[0, 0.24], [0.95, 0.24], [0.95, 0.52], [0, 0.52]], 0.02)
  atelier.panneau('encre', face, 'avant', cadre(-0.4, 0.31, 0.4, 0.4, 0.02), 0.028)
  atelier.panneau('mur', face, 'avant', cadre(-0.2, 0.42, 0.2, 0.5, 0.005), 0.03)

  // Deux battants, et des feux tout en hauteur.
  atelier.panneau(PEINTURE, dos, 'arriere', cadre(0.012, 0.53, 0.66, 0.99, 0.02), 0.004)
  atelier.panneau('encre', dos, 'arriere', cadre(0.7, 0.62, 0.84, 0.97, 0.02), 0.008)
  atelier.feu(dos, cadre(0.715, 0.76, 0.84, 0.95, 0.02), 0.014)
  atelier.panneau('orangeAuto', dos, 'arriere', cadre(0.715, 0.65, 0.84, 0.74, 0.02), 0.014)
  atelier.panneau('metal', dos, 'arriere', [[0, 0.28], [0.95, 0.28], [0.95, 0.48], [0, 0.48]], 0.02)
  atelier.panneau('mur', dos, 'arriere', cadre(-0.24, 0.56, 0.24, 0.67, 0.005), 0.014)
  atelier.galet('encre', [0.9, 1.12, 0.78], [0.09, 0.12, 0.07], 0.6)
}
