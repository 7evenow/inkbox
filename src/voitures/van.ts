import { type Atelier, PEINTURE } from './atelier'
import { cadre, type Coque } from './tole'

/** Un van de livraison : une grande boîte haute, un nez court, et une porte qui coulisse. */
const [AVANT, ARRIERE, ROUES] = [2.3, -2.3, [1.5, -1.42]] as const

const CAISSE: Coque = {
  avant: [[0, AVANT - 0.06], [0.2, AVANT], [0.45, AVANT - 0.01], [0.75, AVANT - 0.1], [1, AVANT - 0.34]],
  arriere: [[0, ARRIERE + 0.05], [0.2, ARRIERE], [1, ARRIERE + 0.02]],
  large: [[-2.3, 0.91], [1.4, 0.92], [1.9, 0.9], [2.3, 0.82]],
  retrait: [[0, 0.03], [0.2, 0], [0.8, 0.005], [1, 0.05]],
  bas: [[-2.3, 0.34], [-1.6, 0.28], [1.6, 0.26], [2.3, 0.28]],
  haut: [[-2.3, 1.15], [1.2, 1.15], [1.6, 1.08], [1.96, 0.94]],
  dessus: [[-2.3, 1.17], [1.2, 1.2], [1.6, 1.13], [1.96, 0.96]],
  bombe: 3.4,
  bouts: { avant: [0.16, 0.24], arriere: [0.02, 0.07] },
  ailes: [{ z: ROUES[0], gonfle: 0.02, etendue: 0.55 }, { z: ROUES[1], gonfle: 0.015, etendue: 0.55 }],
  pli: 38,
}

const CABINE: Coque = {
  avant: [[0, 1.62], [0.35, 1.3], [0.62, 1.05], [0.82, 0.84], [0.93, 0.66], [1, 0.42]],
  arriere: [[0, -2.27], [0.6, -2.26], [0.92, -2.2], [1, -2.12]],
  large: 0.88,
  retrait: [[0, 0], [0.5, 0.03], [0.85, 0.07], [0.94, 0.11], [1, 0.19]],
  bas: 1.08,
  haut: [[-2.1, 2.24], [0, 2.25], [0.5, 2.21]],
  dessus: [[-2.1, 2.27], [0, 2.3], [0.45, 2.25]],
  bombe: 3,
  bouts: { avant: [0.14, 0.16], arriere: [0.02, 0.07] },
  pli: 38,
}

export function van(atelier: Atelier): void {
  const { corps, pleine, toit, face, dos } = atelier.chassis({ caisse: CAISSE, cabine: CABINE, roues: ROUES, jante: { rayon: 0.34, jante: 0.6, branches: 8, epaisse: 0.06, matiere: 'grisAuto' } })

  atelier.panneau('vitreAuto', toit, 'avant', [[0, 1.24], [0.74, 1.215], [0.69, 1.82], [0.6, 1.88], [0, 1.9]])
  atelier.panneau('vitreAuto', toit, 'cote', [[1.24, 1.22], [0.92, 1.62], [0.76, 1.79], [0.42, 1.8], [0.42, 1.22]])
  atelier.panneau(PEINTURE, corps, 'dessus', [[0, 1.6], [0.72, 1.54], [0.66, 1.86], [0, 1.95]], 0.004)
  atelier.panneau(PEINTURE, corps, 'cote', [[1.3, 1.2], [1.1, 0.7], [1.04, 0.36], [0.38, 0.36], [0.38, 1.2]], 0.003)
  // La porte coulissante, son rail, et une bande de couleur sur le flanc.
  atelier.panneau(PEINTURE, corps, 'cote', [[0.34, 1.2], [0.34, 0.36], [-0.86, 0.36], [-0.86, 1.2]], 0.003)
  atelier.panneau(PEINTURE, toit, 'cote', cadre(-0.86, 1.14, 0.34, 2.1, 0.04), 0.004)
  atelier.panneau('corail', toit, 'cote', [[0.3, 1.42], [0.3, 1.62], [-2.14, 1.62], [-2.14, 1.42]], 0.01)
  atelier.panneau('jaune', toit, 'cote', [[0.3, 1.3], [0.3, 1.38], [-2.14, 1.38], [-2.14, 1.3]], 0.01)
  for (const [z, y] of [[0.44, 0.98], [0.1, 0.98]] as const) atelier.panneau('encre', corps, 'cote', cadre(z, y, z + 0.17, y + 0.04, 0.015), 0.012)
  atelier.panneau('encre', pleine, 'cote', [[1.0, 0.5], [1.0, 0.58], [-0.95, 0.58], [-0.95, 0.5]], 0.014)

  atelier.panneau('encre', face, 'avant', [[0.5, 0.66], [0.92, 0.7], [0.92, 0.95], [0.78, 0.96], [0.52, 0.86]], 0.006)
  atelier.panneau('neonBlanc', face, 'avant', [[0.55, 0.7], [0.78, 0.72], [0.77, 0.87], [0.57, 0.82]], 0.014)
  atelier.panneau('encre', face, 'avant', [[0, 0.68], [0.42, 0.68], [0.44, 0.82], [0, 0.82]], 0.006)
  atelier.panneau('metal', face, 'avant', [[0, 0.28], [1, 0.28], [1, 0.58], [0, 0.58]], 0.02)
  atelier.panneau('encre', face, 'avant', cadre(-0.5, 0.34, 0.5, 0.44, 0.02), 0.028)
  atelier.panneau('mur', face, 'avant', cadre(-0.2, 0.46, 0.2, 0.55, 0.005), 0.03)

  // Deux grands battants à l'arrière, et des feux en hauteur.
  atelier.panneau(PEINTURE, dos, 'arriere', cadre(0.012, 0.6, 0.76, 1.14, 0.02), 0.004)
  atelier.panneau(PEINTURE, toit, 'arriere', cadre(0.012, 1.18, 0.72, 2.12, 0.04), 0.004)
  atelier.panneau('vitreAuto', toit, 'arriere', cadre(0.1, 1.45, 0.64, 1.95, 0.05), 0.012)
  atelier.panneau('encre', dos, 'arriere', cadre(0.79, 0.66, 0.9, 1.1, 0.02), 0.008)
  atelier.feu(dos, cadre(0.8, 0.86, 0.895, 1.08, 0.015), 0.014)
  atelier.panneau('orangeAuto', dos, 'arriere', cadre(0.8, 0.69, 0.895, 0.84, 0.015), 0.014)
  atelier.panneau('metal', dos, 'arriere', [[0, 0.34], [1, 0.34], [1, 0.54], [0, 0.54]], 0.02)
  atelier.panneau('mur', dos, 'arriere', cadre(-0.24, 0.63, 0.24, 0.74, 0.005), 0.014)
  atelier.galet('encre', [1.0, 1.34, 1.3], [0.08, 0.16, 0.07], 0.55)
}
