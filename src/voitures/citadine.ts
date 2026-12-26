import { type Atelier, PEINTURE } from './atelier'
import { cadre, type Coque, rond } from './tole'

/** Une toute petite voiture à la bouille ronde : un seul élan du capot au toit, des roues aux quatre coins, et de gros yeux. */
const [AVANT, ARRIERE, ROUES] = [1.715, -1.715, [1.14, -1.2]] as const

const CAISSE: Coque = {
  avant: [[0, AVANT - 0.07], [0.25, AVANT], [0.5, AVANT - 0.015], [0.78, AVANT - 0.1], [1, AVANT - 0.3]],
  arriere: [[0, ARRIERE + 0.09], [0.25, ARRIERE], [0.6, ARRIERE + 0.03], [1, ARRIERE + 0.1]],
  large: [[-1.7, 0.75], [-1.2, 0.795], [1, 0.795], [1.4, 0.775], [1.7, 0.7]],
  retrait: [[0, 0.04], [0.22, 0], [0.6, 0], [0.8, 0.025], [0.92, 0.06], [1, 0.115]],
  bas: [[-1.7, 0.28], [-1.3, 0.22], [1.3, 0.2], [1.7, 0.22]],
  haut: [[-1.6, 0.88], [0, 0.885], [0.7, 0.87], [1.1, 0.81], [1.42, 0.69]],
  dessus: [[-1.6, 0.9], [0.5, 0.96], [0.85, 0.92], [1.15, 0.845], [1.42, 0.705]],
  bombe: 2.8,
  bouts: { avant: [0.2, 0.36], arriere: [0.1, 0.24] },
  ailes: [{ z: ROUES[0], gonfle: 0.03, etendue: 0.5 }, { z: ROUES[1], gonfle: 0.03, etendue: 0.5 }],
  pli: 44,
}

const CABINE: Coque = {
  avant: [[0, 1.0], [0.45, 0.66], [0.82, 0.33], [0.94, 0.17], [1, -0.02]],
  arriere: [[0, -1.6], [0.5, -1.47], [0.82, -1.33], [0.94, -1.24], [1, -1.08]],
  large: [[-1.6, 0.68], [-0.8, 0.715], [0.9, 0.69]],
  retrait: [[0, 0], [0.45, 0.055], [0.8, 0.13], [0.92, 0.185], [1, 0.28]],
  bas: 0.84,
  haut: [[-1.1, 1.365], [-0.4, 1.395], [0.1, 1.37]],
  dessus: [[-1.05, 1.385], [-0.4, 1.42], [0.05, 1.4]],
  bombe: 2.3,
  bouts: { avant: [0.2, 0.2], arriere: [0.1, 0.2] },
  pli: 46,
}

export function citadine(atelier: Atelier): void {
  const { corps, toit, face, dos } = atelier.chassis({ caisse: CAISSE, cabine: CABINE, roues: ROUES, jante: { rayon: 0.275, jante: 0.66, branches: 4, epaisse: 0.12, matiere: 'grisAuto' } })

  atelier.panneau('vitreAuto', toit, 'avant', [[0, 0.975], [0.52, 0.955], [0.47, 1.2], [0.4, 1.295], [0, 1.325]])
  atelier.panneau('vitreAuto', toit, 'cote', [[0.6, 0.955], [0.32, 1.16], [0.12, 1.26], [-0.4, 1.27], [-0.4, 0.955]])
  atelier.panneau('vitreAuto', toit, 'cote', [[-0.48, 0.955], [-0.48, 1.27], [-1.02, 1.245], [-1.22, 1.08], [-1.24, 0.975]])
  atelier.panneau('vitreAuto', toit, 'arriere', cadre(-0.52, 0.99, 0.52, 1.28, 0.07))
  // Le toit de toile, qui s'ouvre.
  atelier.panneau('encre', toit, 'dessus', cadre(-0.42, -0.85, 0.42, 0.0, 0.05), 0.008)

  atelier.panneau(PEINTURE, corps, 'dessus', [[0, 1.0], [0.55, 0.94], [0.52, 1.22], [0.4, 1.38], [0, 1.44]], 0.004)
  atelier.panneau(PEINTURE, corps, 'cote', [[0.72, 0.95], [0.72, 0.6], [0.66, 0.3], [-0.42, 0.3], [-0.5, 0.95]], 0.003)
  atelier.panneau('encre', corps, 'cote', rond(-0.36, 0.77, 0.035), 0.01)

  // Deux gros yeux en demi-lune, et trois fentes d'un seul côté du capot.
  atelier.panneau('encre', face, 'avant', [[0.36, 0.565], [0.7, 0.565], [0.755, 0.62], [0.72, 0.71], [0.62, 0.755], [0.5, 0.755], [0.4, 0.71], [0.35, 0.63]], 0.006)
  atelier.panneau('neonBlanc', face, 'avant', [[0.4, 0.59], [0.66, 0.59], [0.69, 0.63], [0.65, 0.695], [0.56, 0.725], [0.47, 0.71], [0.4, 0.655]], 0.014)
  atelier.panneau('metal', face, 'avant', [[0, 0.22], [0.9, 0.22], [0.9, 0.5], [0, 0.5]], 0.018)
  atelier.panneau('encre', face, 'avant', cadre(-0.36, 0.29, 0.36, 0.38, 0.03), 0.026)
  atelier.panneau('orangeAuto', face, 'avant', cadre(0.46, 0.41, 0.62, 0.46, 0.02), 0.026)
  atelier.panneau('mur', face, 'avant', cadre(-0.2, 0.4, 0.2, 0.49, 0.005), 0.03)
  atelier.panneau('encre', face, 'avant', cadre(-0.2, 0.62, 0.2, 0.65, 0.012), 0.006)

  atelier.panneau('encre', dos, 'arriere', cadre(0.57, 0.58, 0.8, 0.8, 0.03), 0.006)
  atelier.feu(dos, cadre(0.59, 0.67, 0.76, 0.78, 0.02), 0.013)
  atelier.panneau('orangeAuto', dos, 'arriere', cadre(0.59, 0.6, 0.76, 0.655, 0.02), 0.013)
  atelier.panneau(PEINTURE, dos, 'arriere', cadre(-0.52, 0.52, 0.52, 0.86, 0.03), 0.004)
  atelier.panneau('metal', dos, 'arriere', [[0, 0.26], [0.9, 0.26], [0.9, 0.48], [0, 0.48]], 0.018)
  atelier.panneau('mur', dos, 'arriere', cadre(-0.22, 0.6, 0.22, 0.7, 0.005), 0.014)
  atelier.galet(PEINTURE, [0.82, 0.99, 0.62], [0.09, 0.07, 0.07], 0.85)
}
