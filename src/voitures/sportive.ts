import { type Atelier, PEINTURE } from './atelier'
import { cadre, type Coque, garder, rond } from './tole'

/** Une sportive au moteur à l'arrière : phares ronds posés sur les ailes, capot plongeant, et un dos qui coule jusqu'au pare-chocs. */
const [AVANT, ARRIERE, ROUES] = [2.22, -2.22, [1.25, -1.1]] as const

const CAISSE: Coque = {
  avant: [[0, AVANT - 0.14], [0.25, AVANT - 0.01], [0.5, AVANT], [0.75, AVANT - 0.09], [1, AVANT - 0.32]],
  arriere: [[0, ARRIERE + 0.2], [0.25, ARRIERE + 0.03], [0.5, ARRIERE], [0.72, ARRIERE + 0.06], [1, ARRIERE + 0.36]],
  large: [[-2.22, 0.76], [-1.7, 0.86], [-1.1, 0.88], [-0.3, 0.81], [0.4, 0.8], [1.25, 0.825], [1.8, 0.79], [2.22, 0.7]],
  retrait: [[0, 0.07], [0.2, 0.015], [0.45, 0], [0.65, 0.02], [0.8, 0.055], [0.92, 0.1], [1, 0.17]],
  bas: [[-2.22, 0.28], [-1.6, 0.2], [1.6, 0.18], [2.22, 0.2]],
  haut: [[-1.9, 0.8], [-1.4, 0.9], [-1, 0.915], [-0.3, 0.86], [0.5, 0.83], [1.1, 0.835], [1.5, 0.81], [1.8, 0.735], [1.95, 0.64]],
  dessus: [[-1.85, 0.82], [-1.3, 0.96], [-0.5, 1.0], [0.55, 0.9], [1.1, 0.755], [1.6, 0.665], [1.95, 0.6]],
  bombe: 3,
  bouts: { avant: [0.36, 0.46], arriere: [0.34, 0.44] },
  ailes: [{ z: ROUES[0], gonfle: 0.04, etendue: 0.65 }, { z: ROUES[1], gonfle: 0.05, etendue: 0.85, haut: 0.72 }],
  pli: 46,
}

const CABINE: Coque = {
  avant: [[0, 0.8], [0.45, 0.5], [0.8, 0.25], [0.93, 0.12], [1, -0.02]],
  arriere: [[0, -1.95], [0.25, -1.62], [0.55, -1.12], [0.85, -0.62], [1, -0.36]],
  large: [[-1.9, 0.5], [-1.2, 0.68], [-0.3, 0.735], [0.7, 0.7]],
  retrait: [[0, 0], [0.4, 0.07], [0.72, 0.155], [0.88, 0.22], [0.96, 0.275], [1, 0.33]],
  bas: [[-1.9, 0.7], [-1.2, 0.8], [-0.5, 0.82], [0.7, 0.82]],
  haut: [[-0.6, 1.275], [-0.15, 1.285], [0.15, 1.27]],
  dessus: [[-0.5, 1.29], [-0.15, 1.3], [0.1, 1.295]],
  bombe: 2.2,
  bouts: { avant: [0.24, 0.2], arriere: [0.3, 0.26] },
  niveaux: [0, 0.14, 0.28, 0.42, 0.56, 0.68, 0.78, 0.87, 0.94, 1],
  pli: 48,
}

export function sportive(atelier: Atelier): void {
  const { corps, toit, face, dos } = atelier.chassis({ caisse: CAISSE, cabine: CABINE, roues: ROUES, jante: { rayon: 0.33, jante: 0.74, branches: 5, epaisse: 0.13, matiere: 'grisAuto' }, dehors: 0.01 })
  const ailes = garder(corps, 1.3, 2.3)

  atelier.panneau('vitreAuto', toit, 'avant', [[0, 0.935], [0.3, 0.93], [0.53, 0.91], [0.46, 1.08], [0.375, 1.205], [0.2, 1.235], [0, 1.24]])
  atelier.panneau('vitreAuto', toit, 'cote', [[0.47, 0.915], [0.28, 1.07], [0.1, 1.175], [-0.08, 1.21], [-0.4, 1.21], [-0.42, 0.93]])
  atelier.panneau('vitreAuto', toit, 'cote', [[-0.48, 0.935], [-0.46, 1.205], [-0.68, 1.16], [-0.9, 1.06], [-1.08, 0.96], [-1.02, 0.94]])
  atelier.panneau('vitreAuto', toit, 'dessus', [[0, -0.55], [0.28, -0.57], [0.4, -0.66], [0.47, -1.02], [0.36, -1.2], [0, -1.27]])
  // La grille du moteur, sous la lunette.
  atelier.panneau('encre', toit, 'dessus', cadre(-0.34, -1.6, 0.34, -1.4, 0.03), 0.006)

  atelier.panneau(PEINTURE, corps, 'dessus', [[0, 0.86], [0.46, 0.8], [0.45, 1.4], [0.34, 1.78], [0, 1.88]], 0.004)
  atelier.panneau(PEINTURE, corps, 'cote', [[0.66, 0.95], [0.72, 0.7], [0.64, 0.28], [-0.42, 0.28], [-0.56, 0.5], [-0.48, 0.95]], 0.003)
  atelier.panneau('encre', corps, 'cote', cadre(-0.42, 0.74, -0.26, 0.77, 0.012), 0.01)

  // Ses yeux ronds, sur le bout des ailes.
  atelier.panneau('encre', ailes, 'avant', rond(0.59, 0.655, 0.125, 0.115), 0.012)
  atelier.panneau('neonBlanc', ailes, 'avant', rond(0.59, 0.655, 0.1, 0.092), 0.022)
  atelier.panneau('encre', face, 'avant', [[0, 0.27], [0.34, 0.28], [0.38, 0.37], [0, 0.37]], 0.006)
  atelier.panneau('encre', face, 'avant', [[0.44, 0.29], [0.66, 0.33], [0.68, 0.42], [0.46, 0.39]], 0.006)
  atelier.panneau('orangeAuto', face, 'avant', cadre(0.5, 0.44, 0.68, 0.485, 0.02), 0.01)
  atelier.panneau('mur', face, 'avant', cadre(-0.2, 0.41, 0.2, 0.5, 0.005), 0.02)

  // Un bandeau rouge d'une aile à l'autre.
  atelier.panneau('encre', dos, 'arriere', cadre(-0.8, 0.585, 0.8, 0.7, 0.02), 0.006)
  atelier.panneau('rougeAuto', dos, 'arriere', cadre(-0.42, 0.61, 0.42, 0.675, 0.01), 0.012)
  atelier.feu(dos, cadre(0.46, 0.605, 0.76, 0.685, 0.02))
  atelier.panneau('mur', dos, 'arriere', cadre(-0.24, 0.44, 0.24, 0.55, 0.005), 0.014)
  atelier.panneau('encre', dos, 'arriere', [[0, 0.3], [0.62, 0.3], [0.6, 0.35], [0, 0.35]], 0.008)
  atelier.pot([0.5, 0.29, -2.14], 0.05, {})
  atelier.galet(PEINTURE, [0.82, 0.945, 0.5], [0.11, 0.066, 0.075], 0.85)
}
