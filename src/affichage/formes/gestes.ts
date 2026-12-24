import { borner } from '../../commun/maths'
import type { Effort } from './muscle'

/**
 * Ce que veulent les tentacules pendant chaque animation, pose par pose. Leur mouvement, lui, vient du muscle : de son épaule, de leur poids, de leur élan.
 *
 * Repères : ma référence est la planche de Théo, et les vraies pieuvres. Au repos elles sont courtes, jusqu'aux genoux, et se recourbent.
 * Elles ne s'allongent que pour frapper. Un seul bras frappe, l'autre reste en arrière et l'équilibre.
 */
export interface Geste extends Effort {
  /** De 0 à 1, combien les fibres ont poussé. */
  pousse: number
  /** De 0 à 1 : au bout, elles s'ouvrent en gerbe. */
  gerbe: number
  /** De 0 à 1 : tressées serré, comme une mèche de perceuse. */
  vrille: number
  /** De 0 à 1 : enroulées autour de ce qu'elles visent. */
  enroule: number
  /** De 0 à 1 : `long` se compte au-delà de ce qu'elles visent, et non depuis l'épaule. */
  atteint: number
}

interface Pose extends Partial<Geste> {
  quand: number
}

const REPOS: Geste = { long: 1.16, raide: 22, poids: 0.4, plie: 0.5, crochet: 2.7, front: 0, tourne: 0, tourneBout: 0, accroche: 0, pousse: 1, gerbe: 0, vrille: 0, enroule: 0, atteint: 0 }
const NOMS = Object.keys(REPOS) as (keyof Geste)[]

export const GESTES: Record<string, { G: readonly Pose[]; D: readonly Pose[] }> = {
  'Garde tentacules': { G: [{ quand: 0 }], D: [{ quand: 0 }] },

  // Elles crèvent ses bras en gerbe, se tressent en montant, claquent au sol, et se rétractent.
  'Tentacules poussent': deuxBras([
    { quand: 0, pousse: 0, long: 0.5, raide: 87, plie: 0, crochet: 0 },
    { quand: 0.29, pousse: 0, long: 0.5, raide: 87, plie: 0, crochet: 0, gerbe: 1, poids: 0 },
    { quand: 0.37, pousse: 0.8, long: 1.25, raide: 58, plie: 0, crochet: 0.3, gerbe: 1, poids: 0 },
    { quand: 0.5, long: 1.5, raide: 23, plie: 0, crochet: 0.9, gerbe: 0.35, poids: 0.1 },
    { quand: 0.57, long: 1.55, raide: 23, plie: 0, crochet: 0.4, poids: 0.3 },
    { quand: 0.64, long: 1.6, raide: 49, plie: 0, crochet: 0, poids: 1 },
    { quand: 0.74, long: 1.5, raide: 10, plie: 0, crochet: 0.4, poids: 1 },
    { quand: 0.88, long: 1.18, raide: 20, crochet: 1.9 },
    { quand: 1 },
  ]),

  // Le bras droit part de la hanche ; il s'allonge en se dévidant, et le pli court jusqu'au bout, qui claque sur eux.
  Fouette: {
    D: [
      { quand: 0 },
      { quand: 0.28, long: 1.6, raide: 18, plie: 0, crochet: 0.6, poids: 0.35 },
      { quand: 0.36, long: 1.9, raide: 20, plie: 0, crochet: 0, poids: 0.2, tourne: -100, tourneBout: -150 },
      { quand: 0.43, long: 0.1, atteint: 0.8, raide: 30, plie: 0, crochet: 0, poids: 0, front: 0.7, tourne: -48, tourneBout: -112 },
      { quand: 0.5, long: 0.5, atteint: 1, raide: 30, plie: 0, crochet: 0, poids: 0, front: 1, tourne: 8, tourneBout: -6 },
      { quand: 0.57, long: 0.5, atteint: 1, raide: 26, plie: 0, crochet: 0, poids: 0, front: 0.8, tourne: 62, tourneBout: 60 },
      { quand: 0.64, long: 2.9, raide: 14, plie: 0, crochet: 0.2, poids: 0.3, tourne: 95, tourneBout: 110 },
      { quand: 0.74, long: 2.1, raide: 13, plie: 0.1, crochet: 0.8, poids: 0.5, tourne: 95, tourneBout: 110 },
      { quand: 0.84, long: 1.4, raide: 18, plie: 0.3, crochet: 1.8 },
      { quand: 1 },
    ],
    G: [{ quand: 0 }, { quand: 0.3, long: 1.2, raide: 20, plie: 0.3, crochet: 1.6, poids: 0.3 }, { quand: 0.55, long: 1.4, raide: 17, plie: 0.1, crochet: 1, poids: 0.15, gerbe: 0.4 }, { quand: 0.75, long: 1.3, raide: 18, plie: 0.2, crochet: 1.4, poids: 0.3 }, { quand: 1 }],
  },

  // Il l'arme derrière son épaule, recourbé comme un dard, puis il part en vrille. L'autre s'ouvre en gerbe derrière lui.
  Pique: {
    D: [
      { quand: 0 },
      { quand: 0.2, long: 1.25, raide: 32, plie: 0, crochet: 2.4, poids: 0.05 },
      { quand: 0.35, long: 1.15, raide: 38, plie: 0, crochet: 3, poids: 0, vrille: 0.7 },
      { quand: 0.385, long: 0, atteint: 0.45, raide: 44, plie: 0, crochet: 0.8, poids: 0, vrille: 1, front: 0.4 },
      { quand: 0.42, long: 0, atteint: 1, raide: 58, plie: 0, crochet: 0, poids: 0, vrille: 1, front: 1 },
      { quand: 0.48, long: 0, atteint: 1, raide: 58, plie: 0, crochet: 0, poids: 0, vrille: 0.8, front: 1, gerbe: 1 },
      { quand: 0.58, long: 0, atteint: 1, raide: 58, plie: 0, crochet: 0, poids: 0, vrille: 0.6, front: 1, gerbe: 0.8 },
      { quand: 0.66, long: 1.7, raide: 14, plie: 0, crochet: 0.6, poids: 0.3 },
      { quand: 0.82, long: 1.2, raide: 19, crochet: 1.9 },
      { quand: 1 },
    ],
    G: [{ quand: 0 }, { quand: 0.35, long: 1.1, raide: 20, poids: 0.2 }, { quand: 0.44, long: 1.35, raide: 20, plie: 0.2, crochet: 0.8, poids: 0.1, gerbe: 0.7 }, { quand: 0.6, long: 1.35, raide: 17, plie: 0.3, crochet: 0.8, poids: 0.2, gerbe: 0.6 }, { quand: 1 }],
  },

  // Les deux bras partent de loin derrière lui, chacun de son côté, et se croisent sur eux.
  Ciseaux: enMiroir([
    { quand: 0 },
    { quand: 0.24, long: 1.9, raide: 26, plie: 0, crochet: 0.3, poids: 0.1 },
    { quand: 0.36, long: 2.1, raide: 26, plie: 0, crochet: 0, poids: 0.1, tourne: -110, tourneBout: -160 },
    { quand: 0.42, long: 0.2, atteint: 0.8, raide: 30, plie: 0, crochet: 0, poids: 0, front: 0.8, tourne: -56, tourneBout: -108 },
    { quand: 0.48, long: 0.5, atteint: 1, raide: 32, plie: 0, crochet: 0, poids: 0, front: 1, tourne: 6, tourneBout: -4 },
    { quand: 0.56, long: 0.5, atteint: 1, raide: 28, plie: 0, crochet: 0, poids: 0, front: 0.9, tourne: 46, tourneBout: 62, gerbe: 0.5 },
    { quand: 0.66, long: 2.4, raide: 14, plie: 0, crochet: 0.5, poids: 0.35, tourne: 60, tourneBout: 80 },
    { quand: 0.8, long: 1.5, raide: 17, plie: 0.2, crochet: 1.6 },
    { quand: 1 },
  ]),

  // Grands ouverts, ils tournent avec lui comme une hélice : le droit passe sur celui qu'il vise au moment où ça touche, le gauche est à l'opposé.
  Toupie: { D: helice(0), G: helice(180) },

  // En l'air. Le bras droit part de derrière sa tête et claque de haut en bas ; l'autre s'ouvre derrière lui.
  'Air fouet': {
    D: [
      { quand: 0 },
      { quand: 0.19, long: 1.7, raide: 30, plie: 0, crochet: 0.2, poids: 0 },
      { quand: 0.28, long: 0, atteint: 0.7, raide: 34, plie: 0, crochet: 0, poids: 0, front: 0.45 },
      { quand: 0.36, long: 0.4, atteint: 1, raide: 40, plie: 0, crochet: 0, poids: 0, front: 1 },
      { quand: 0.46, long: 0.4, atteint: 1, raide: 30, plie: 0, crochet: 0, poids: 0.4, front: 0.7, gerbe: 0.5 },
      { quand: 0.62, long: 2, raide: 15, plie: 0, crochet: 0.4, poids: 0.6 },
      { quand: 1 },
    ],
    G: [{ quand: 0 }, { quand: 0.36, long: 1.5, raide: 19, plie: 0, crochet: 0.9, poids: 0.1, gerbe: 0.5 }, { quand: 1 }],
  },
  'Air ciseaux': enMiroir([
    { quand: 0 },
    { quand: 0.22, long: 1.9, raide: 24, plie: 0, crochet: 0.2, poids: 0, tourne: -100, tourneBout: -140 },
    { quand: 0.32, long: 0.2, atteint: 0.8, raide: 32, plie: 0, crochet: 0, poids: 0, front: 0.8, tourne: -52, tourneBout: -96 },
    { quand: 0.4, long: 0.4, atteint: 1, raide: 34, plie: 0, crochet: 0, poids: 0, front: 1, tourne: 6, tourneBout: -4 },
    { quand: 0.52, long: 0.4, atteint: 1, raide: 28, plie: 0, crochet: 0, poids: 0, front: 0.9, tourne: 48, tourneBout: 66, gerbe: 0.5 },
    { quand: 0.68, long: 1.8, raide: 17, plie: 0, crochet: 0.6, poids: 0.1, tourne: 60, tourneBout: 80 },
    { quand: 1 },
  ]),
  // Les deux bras se tressent au-dessus de lui en une seule masse, qui tombe sur l'autre et éclate.
  Massue: deuxBras([
    { quand: 0 },
    { quand: 0.24, long: 1.9, raide: 32, plie: 0, crochet: 0.1, poids: 0, vrille: 0.7 },
    { quand: 0.37, long: 1.9, raide: 36, plie: 0, crochet: -0.3, poids: 0, vrille: 1 },
    { quand: 0.43, long: 0, atteint: 0.7, raide: 40, plie: 0, crochet: 0, poids: 0, vrille: 1, front: 0.5 },
    { quand: 0.48, long: 0.1, atteint: 1, raide: 50, plie: 0, crochet: 0, poids: 0, vrille: 1, front: 1 },
    { quand: 0.6, long: 0.3, atteint: 1, raide: 34, plie: 0, crochet: 0, poids: 0.4, vrille: 0.4, front: 0.8, gerbe: 0.9 },
    { quand: 0.74, long: 1.9, raide: 16, plie: 0, crochet: 0.3, poids: 0.6, gerbe: 0.3 },
    { quand: 1 },
  ]),

  // Il se jette sur lui, s'enroule, et tire comme une corde jusqu'à l'écraser au sol.
  Attrape: {
    D: [
      { quand: 0 },
      { quand: 0.09, long: 1.25, raide: 23, plie: 0, crochet: 1, poids: 0.15 },
      { quand: 0.15, long: 0, atteint: 0.6, raide: 44, plie: 0, crochet: 0, poids: 0, front: 0.5 },
      { quand: 0.19, long: 0, atteint: 1, raide: 44, plie: 0, crochet: 0, poids: 0, front: 1 },
      { quand: 0.24, long: 0.08, atteint: 1, raide: 9, plie: 0, crochet: 0, poids: 0.3, front: 0, accroche: 1, enroule: 1 },
      { quand: 0.36, long: 0.02, atteint: 1, raide: 6, plie: 0, crochet: 0, poids: 0.2, accroche: 1, enroule: 1 },
      { quand: 0.6, long: 0.12, atteint: 1, raide: 6, plie: 0, crochet: 0, poids: 0, accroche: 1, enroule: 1 },
      { quand: 0.72, long: 0.15, atteint: 1, raide: 6, plie: 0, crochet: 0, poids: 0.2, accroche: 1, enroule: 1 },
      { quand: 0.77, long: 2, raide: 12, plie: 0, crochet: 0.5, poids: 0.8, gerbe: 0.4 },
      { quand: 0.9, long: 1.25, raide: 19, crochet: 1.8 },
      { quand: 1 },
    ],
    G: [{ quand: 0 }, { quand: 0.19, long: 1.25, raide: 19, plie: 0.2, crochet: 1, poids: 0.2, gerbe: 0.4 }, { quand: 0.55, long: 1.25, raide: 17, plie: 0.2, crochet: 1.2, poids: 0.2 }, { quand: 0.72, long: 1.25, raide: 17, plie: 0.3, crochet: 1, poids: 0.5 }, { quand: 1 }],
  },
}

/** Le même geste des deux côtés. Le droit part un peu plus tard, pour que rien ne soit jumeau. */
function deuxBras(poses: readonly Pose[]): { G: readonly Pose[]; D: readonly Pose[] } {
  return { G: poses, D: poses.map((pose) => ({ ...pose, quand: pose.quand > 0 && pose.quand < 1 ? pose.quand + 0.012 : pose.quand })) }
}

/** Le geste du bras droit, et le même en miroir : ils se croisent. */
function enMiroir(poses: readonly Pose[]): { G: readonly Pose[]; D: readonly Pose[] } {
  return { D: poses, G: poses.map((pose) => ({ ...pose, tourne: -(pose.tourne ?? 0), tourneBout: -(pose.tourneBout ?? 0) })) }
}

/** Un bras grand ouvert qui fait deux tours. `decale` : en avance de tant de degrés sur le droit. */
function helice(decale: number): readonly Pose[] {
  const tour = (quand: number, angle: number, traine: number, reste: Partial<Geste>): Pose => ({ quand, raide: 28, plie: 0, crochet: 0, poids: 0, tourne: angle + decale, tourneBout: angle + decale - traine, ...reste })
  return [
    tour(0, -810, 0, { raide: 22, plie: 0.5, crochet: 2.7, poids: 0.4 }),
    tour(0.15, -840, 20, { long: 1.35, raide: 24, crochet: 1.7, poids: 0.2 }),
    tour(0.24, -750, 70, { long: 1.9, front: 0.6 }),
    tour(0.34, -560, 70, { long: 0.3, atteint: 1, front: 1 }),
    tour(0.44, -360, 30, { long: 0.5, atteint: 1, front: 1 }),
    tour(0.55, -200, 60, { long: 0.5, atteint: 1, front: 1 }),
    tour(0.65, -110, 60, { long: 2.2, front: 0.5, poids: 0.2 }),
    tour(0.76, -80, 20, { long: 1.8, raide: 14, crochet: 0.7, poids: 0.5 }),
    { quand: 1 },
  ]
}

/** Une courbe par nombre : elle passe par toutes les poses sans jamais les dépasser, et sans s'y arrêter en plein élan. */
function courbe(quand: readonly number[], valeurs: readonly number[]): (u: number) => number {
  const n = quand.length
  if (n === 1) return () => valeurs[0]!
  const pas = quand.slice(1).map((q, i) => q - quand[i]!)
  const pentes = pas.map((h, i) => (valeurs[i + 1]! - valeurs[i]!) / h)
  const tangentes = valeurs.map((_, i) => {
    const [avant, apres] = [pentes[i - 1], pentes[i]]
    if (avant === undefined || apres === undefined || avant * apres <= 0) return 0
    const [a, b] = [2 * pas[i]! + pas[i - 1]!, pas[i]! + 2 * pas[i - 1]!]
    return (a + b) / (a / avant + b / apres)
  })
  return (u) => {
    let i = 0
    while (i < n - 2 && u > quand[i + 1]!) i++
    const h = pas[i]!
    const t = borner((u - quand[i]!) / h, 0, 1)
    const [t2, t3] = [t * t, t * t * t]
    return (2 * t3 - 3 * t2 + 1) * valeurs[i]! + (t3 - 2 * t2 + t) * h * tangentes[i]! + (3 * t2 - 2 * t3) * valeurs[i + 1]! + (t3 - t2) * h * tangentes[i + 1]!
  }
}

export const repos = (): Geste => ({ ...REPOS })

/** Lit un geste à cet instant, de 0 à 1. */
export type Lecture = (u: number, vers: Geste) => void

function preparer(poses: readonly Pose[]): Lecture {
  const quand = poses.map((pose) => pose.quand)
  const courbes = NOMS.map((nom) => courbe(quand, poses.map((pose) => pose[nom] ?? REPOS[nom])))
  return (u, vers) => NOMS.forEach((nom, i) => (vers[nom] = courbes[i]!(u)))
}

export const LECTURES = Object.fromEntries(Object.entries(GESTES).map(([nom, { G, D }]) => [nom, { G: preparer(G), D: preparer(D) }]))
