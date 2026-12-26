import { type Atelier, PEINTURE } from './atelier'
import { cadre, type Coque, rond } from './tole'

/** Un coupé japonais tout en rondeurs : long capot, toit qui coule jusqu'au bout, hanches larges, et un grand aileron en arceau. */
const [AVANT, ARRIERE, ROUES] = [2.26, -2.26, [1.31, -1.24]] as const

const CAISSE: Coque = {
  avant: [[0, AVANT - 0.12], [0.2, AVANT - 0.02], [0.5, AVANT], [0.75, AVANT - 0.07], [1, AVANT - 0.26]],
  arriere: [[0, ARRIERE + 0.22], [0.25, ARRIERE + 0.06], [0.5, ARRIERE], [0.75, ARRIERE + 0.03], [1, ARRIERE + 0.13]],
  large: [[-2.26, 0.76], [-1.8, 0.84], [-1.24, 0.87], [-0.4, 0.825], [0.3, 0.82], [1.3, 0.855], [1.8, 0.83], [2.26, 0.74]],
  retrait: [[0, 0.07], [0.2, 0.015], [0.45, 0], [0.65, 0.015], [0.8, 0.045], [0.92, 0.09], [1, 0.15]],
  bas: [[-2.26, 0.27], [-1.7, 0.2], [1.7, 0.17], [2.26, 0.17]],
  haut: [[-2.2, 0.9], [-1.8, 0.94], [-1.3, 0.955], [-0.5, 0.88], [0.5, 0.845], [1.2, 0.815], [1.7, 0.725], [2.05, 0.6]],
  dessus: [[-2.15, 0.93], [-1.75, 0.985], [-1.2, 1.0], [0.6, 0.93], [1.2, 0.855], [1.7, 0.745], [2.05, 0.61]],
  bombe: 3.2,
  bouts: { avant: [0.3, 0.42], arriere: [0.24, 0.36] },
  ailes: [{ z: ROUES[0], gonfle: 0.045, etendue: 0.7 }, { z: ROUES[1], gonfle: 0.055, etendue: 0.85, haut: 0.7 }],
  pli: 44,
}

const CABINE: Coque = {
  avant: [[0, 0.78], [0.45, 0.4], [0.8, 0.09], [0.93, -0.06], [1, -0.18]],
  arriere: [[0, -1.98], [0.35, -1.62], [0.65, -1.23], [0.88, -0.85], [1, -0.6]],
  large: [[-1.95, 0.6], [-1.2, 0.72], [-0.3, 0.745], [0.7, 0.72]],
  retrait: [[0, 0], [0.4, 0.075], [0.72, 0.16], [0.88, 0.225], [0.96, 0.28], [1, 0.33]],
  bas: 0.83,
  haut: [[-0.8, 1.245], [-0.3, 1.255], [0, 1.24]],
  dessus: [[-0.75, 1.255], [-0.35, 1.275], [-0.1, 1.265]],
  bombe: 2.2,
  bouts: { avant: [0.24, 0.2], arriere: [0.3, 0.26] },
  niveaux: [0, 0.14, 0.28, 0.42, 0.56, 0.68, 0.78, 0.87, 0.94, 1],
  pli: 48,
}

export function supra(atelier: Atelier): void {
  const { corps, pleine, toit, face, dos } = atelier.chassis({ caisse: CAISSE, cabine: CABINE, roues: ROUES, jante: { rayon: 0.335, jante: 0.75, branches: 5, epaisse: 0.11, matiere: 'grisAuto' }, dehors: 0.01 })

  // Les vitres : une seule courbe, du pare-brise à la pointe arrière.
  atelier.panneau('vitreAuto', toit, 'avant', [[0, 0.935], [0.3, 0.93], [0.545, 0.91], [0.47, 1.07], [0.375, 1.185], [0.2, 1.212], [0, 1.217]])
  atelier.panneau('vitreAuto', toit, 'cote', [[0.33, 0.915], [0.14, 1.05], [-0.05, 1.145], [-0.24, 1.182], [-0.52, 1.187], [-0.55, 0.93]])
  atelier.panneau('vitreAuto', toit, 'cote', [[-0.61, 0.935], [-0.58, 1.185], [-0.82, 1.15], [-1.08, 1.05], [-1.22, 0.985], [-1.16, 0.955]])
  atelier.panneau('vitreAuto', toit, 'dessus', [[0, -0.78], [0.3, -0.8], [0.42, -0.9], [0.5, -1.4], [0.42, -1.66], [0.2, -1.76], [0, -1.78]])

  atelier.panneau(PEINTURE, corps, 'dessus', [[0, 0.78], [0.6, 0.7], [0.6, 1.35], [0.48, 1.8], [0.28, 1.93], [0, 1.97]], 0.004)
  atelier.panneau(PEINTURE, corps, 'cote', [[0.6, 0.98], [0.68, 0.7], [0.62, 0.28], [-0.55, 0.28], [-0.72, 0.55], [-0.62, 0.98]], 0.003)
  atelier.panneau('encre', corps, 'cote', cadre(-0.56, 0.76, -0.4, 0.79, 0.012), 0.01)

  // L'avant : des phares en amande, une bouche basse en sourire, et deux petites prises d'air.
  atelier.panneau('encre', face, 'avant', [[0.36, 0.555], [0.46, 0.528], [0.64, 0.535], [0.8, 0.585], [0.9, 0.665], [0.82, 0.722], [0.66, 0.705], [0.5, 0.662], [0.39, 0.61]], 0.006)
  atelier.panneau('neonBlanc', face, 'avant', rond(0.5, 0.594, 0.045), 0.013)
  atelier.panneau('neonBlanc', face, 'avant', rond(0.645, 0.62, 0.06), 0.013)
  atelier.panneau('encre', face, 'avant', [[0, 0.29], [0.4, 0.31], [0.47, 0.36], [0.43, 0.415], [0, 0.4]], 0.006)
  atelier.panneau('encre', face, 'avant', [[0.56, 0.32], [0.7, 0.36], [0.72, 0.43], [0.58, 0.43]], 0.006)
  atelier.panneau('orangeAuto', face, 'avant', cadre(0.575, 0.435, 0.72, 0.485, 0.02), 0.01)
  atelier.panneau('mur', face, 'avant', cadre(-0.2, 0.385, 0.2, 0.48, 0.005), 0.02)
  atelier.panneau('encre', face, 'avant', [[0, 0.1], [0.95, 0.1], [0.95, 0.225], [0, 0.215]], 0.02)
  atelier.panneau('encre', pleine, 'cote', [[0.88, 0.1], [0.88, 0.24], [-0.8, 0.25], [-0.8, 0.1]], 0.008)
  // La prise d'air devant la roue arrière.
  atelier.panneau('encre', corps, 'cote', rond(-0.77, 0.5, 0.035, 0.065), 0.008)

  // L'arrière : deux blocs sombres, avec leurs feux ronds en ligne.
  atelier.panneau('encre', dos, 'arriere', [[0.29, 0.64], [0.35, 0.6], [0.7, 0.61], [0.79, 0.68], [0.74, 0.775], [0.37, 0.765], [0.3, 0.71]], 0.008)
  atelier.panneau('mur', dos, 'arriere', rond(0.37, 0.688, 0.047), 0.016)
  for (const x of [0.485, 0.602]) atelier.feu(dos, rond(x, 0.688, 0.052))
  atelier.panneau('orangeAuto', dos, 'arriere', rond(0.708, 0.692, 0.047), 0.016)
  atelier.panneau('mur', dos, 'arriere', cadre(-0.24, 0.46, 0.24, 0.575, 0.005), 0.014)
  atelier.panneau('encre', dos, 'arriere', [[0, 0.3], [0.55, 0.3], [0.5, 0.36], [0, 0.36]], 0.008)
  atelier.pot([0.48, 0.3, -2.17], 0.06)

  // Le grand arceau : il part des ailes, monte, et passe d'un bord à l'autre.
  atelier.lame(PEINTURE, [
    { p: [0, 1.275, -2.12], profonde: 0.2, epaisse: 0.032 },
    { p: [0.35, 1.27, -2.12], profonde: 0.2, epaisse: 0.032 },
    { p: [0.56, 1.255, -2.11], profonde: 0.21, epaisse: 0.034 },
    { p: [0.66, 1.21, -2.08], profonde: 0.23, epaisse: 0.04 },
    { p: [0.7, 1.12, -2.02], profonde: 0.27, epaisse: 0.05 },
    { p: [0.725, 1.0, -1.93], profonde: 0.36, epaisse: 0.06 },
    { p: [0.74, 0.86, -1.84], profonde: 0.5, epaisse: 0.07 },
  ])
  atelier.galet(PEINTURE, [0.85, 0.955, 0.4], [0.115, 0.062, 0.075], 0.75)
}
