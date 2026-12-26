import { type Atelier, PEINTURE } from './atelier'
import { cadre, type Coque, former, rond } from './tole'

/** Une vieille berline carrée : trois volumes bien nets, des chromes, et une calandre droite entre ses phares ronds. */
const [AVANT, ARRIERE, ROUES] = [2.27, -2.27, [1.4, -1.33]] as const

const CAISSE: Coque = {
  avant: [[0, AVANT - 0.05], [0.3, AVANT - 0.01], [0.6, AVANT], [0.95, AVANT - 0.03], [1, AVANT - 0.06]],
  arriere: [[0, ARRIERE + 0.08], [0.4, ARRIERE + 0.01], [0.7, ARRIERE], [0.95, ARRIERE + 0.03], [1, ARRIERE + 0.06]],
  large: [[-2.27, 0.8], [-1.5, 0.85], [1.4, 0.85], [2.27, 0.8]],
  retrait: [[0, 0.04], [0.2, 0.005], [0.68, 0], [0.75, 0.012], [0.92, 0.03], [1, 0.07]],
  bas: [[-2.27, 0.3], [-1.6, 0.24], [1.6, 0.24], [2.27, 0.28]],
  haut: [[-2.2, 0.86], [-1.2, 0.895], [0.8, 0.895], [2.2, 0.82]],
  dessus: [[-2.2, 0.885], [-1.2, 0.935], [0.8, 0.945], [2.2, 0.85]],
  bombe: 4,
  bouts: { avant: [0.06, 0.09], arriere: [0.06, 0.1] },
  ailes: [{ z: ROUES[0], gonfle: 0.012, etendue: 0.5 }, { z: ROUES[1], gonfle: 0.012, etendue: 0.5 }],
}

const CABINE: Coque = {
  avant: [[0, 0.82], [0.5, 0.52], [0.88, 0.28], [1, 0.12]],
  arriere: [[0, -1.42], [0.5, -1.22], [0.88, -1.03], [1, -0.9]],
  large: 0.755,
  retrait: [[0, 0], [0.5, 0.05], [0.84, 0.105], [0.94, 0.14], [1, 0.2]],
  bas: 0.86,
  haut: [[-1.0, 1.385], [-0.4, 1.4], [0.2, 1.385]],
  dessus: [[-0.95, 1.405], [-0.4, 1.425], [0.15, 1.405]],
  bombe: 3,
  bouts: { avant: [0.1, 0.1], arriere: [0.09, 0.1] },
  pli: 34,
}

export function berline(atelier: Atelier): void {
  const { corps, pleine, toit, face, dos } = atelier.chassis({ caisse: CAISSE, cabine: CABINE, roues: ROUES, jante: { rayon: 0.325, jante: 0.62, branches: 10, epaisse: 0.05, matiere: 'beton' } })

  atelier.panneau('vitreAuto', toit, 'avant', [[0, 0.95], [0.655, 0.935], [0.585, 1.325], [0, 1.345]])
  atelier.panneau('vitreAuto', toit, 'cote', [[0.55, 0.935], [0.24, 1.325], [-0.2, 1.335], [-0.2, 0.935]])
  atelier.panneau('vitreAuto', toit, 'cote', [[-0.27, 0.935], [-0.27, 1.335], [-0.84, 1.325], [-1.0, 1.05], [-1.0, 0.935]])
  atelier.panneau('vitreAuto', toit, 'arriere', [[0, 0.95], [0.62, 0.94], [0.56, 1.32], [0, 1.34]])

  atelier.panneau(PEINTURE, corps, 'dessus', [[0, 0.86], [0.7, 0.84], [0.68, 2.12], [0, 2.17]], 0.004)
  atelier.panneau(PEINTURE, corps, 'dessus', [[0, -1.46], [0.7, -1.44], [0.68, -2.12], [0, -2.17]], 0.004)
  atelier.panneau(PEINTURE, corps, 'cote', [[0.7, 0.92], [0.72, 0.36], [-0.2, 0.36], [-0.22, 0.92]], 0.003)
  atelier.panneau(PEINTURE, corps, 'cote', [[-0.25, 0.92], [-0.23, 0.36], [-0.85, 0.36], [-0.95, 0.6], [-1.02, 0.92]], 0.003)
  for (const z of [-0.12, -0.92]) atelier.panneau('beton', corps, 'cote', cadre(z, 0.79, z + 0.16, 0.825, 0.01), 0.012)
  // Un jonc chromé d'un bout à l'autre.
  atelier.panneau('beton', pleine, 'cote', [[0.95, 0.58], [0.95, 0.615], [-0.93, 0.615], [-0.93, 0.58]], 0.012)

  // Deux phares ronds de chaque côté d'une calandre droite.
  atelier.panneau('encre', face, 'avant', cadre(0.34, 0.58, 0.765, 0.79, 0.02), 0.006)
  for (const x of [0.445, 0.645]) atelier.panneau('neonBlanc', face, 'avant', rond(x, 0.685, 0.078), 0.014)
  atelier.panneau('beton', face, 'avant', cadre(-0.31, 0.55, 0.31, 0.83, 0.02), 0.016)
  for (const x of [0.03, 0.1, 0.17, 0.24]) atelier.panneau('encre', face, 'avant', cadre(x, 0.58, x + 0.05, 0.8, 0.005), 0.022)
  atelier.panneau('beton', face, 'avant', [[0, 0.38], [0.95, 0.38], [0.95, 0.49], [0, 0.49]], 0.045)
  atelier.panneau('mur', face, 'avant', cadre(-0.2, 0.37, 0.2, 0.47, 0.005), 0.055)

  atelier.panneau('encre', dos, 'arriere', cadre(0.44, 0.58, 0.765, 0.79, 0.02), 0.006)
  atelier.feu(dos, cadre(0.46, 0.6, 0.645, 0.77, 0.01), 0.013)
  atelier.panneau('orangeAuto', dos, 'arriere', cadre(0.66, 0.6, 0.75, 0.77, 0.01), 0.013)
  atelier.panneau('beton', dos, 'arriere', [[0, 0.38], [0.95, 0.38], [0.95, 0.49], [0, 0.49]], 0.045)
  atelier.panneau('mur', dos, 'arriere', cadre(-0.24, 0.6, 0.24, 0.71, 0.005), 0.014)
  atelier.pot([0.52, 0.27, -2.28], 0.035)
  atelier.galet('beton', [0.87, 0.985, 0.6], [0.09, 0.06, 0.055], 0.5)
}

/** La même, avec sa lanterne et son damier. */
export function taxi(atelier: Atelier): void {
  berline(atelier)
  atelier.bloc('encre', [0, 1.435, -0.25], [0.6, 0.03, 0.24], { seule: true })
  atelier.bloc('neonJaune', [0, 1.515, -0.25], [0.52, 0.14, 0.18], { seule: true })
  // Une rangée de cases noires, une sur deux.
  const flanc = former(CAISSE)
  for (let i = 0; i < 18; i++) atelier.panneau('encre', flanc, 'cote', cadre(-0.9 + i * 0.1, i % 2 ? 0.68 : 0.63, -0.8 + i * 0.1, i % 2 ? 0.73 : 0.68, 0.001), 0.013, i > 0)
}
