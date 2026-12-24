import { borner } from '../../commun/maths'

/**
 * Les gestes des tentacules, pose par pose, comme on anime un personnage.
 *
 * Un tentacule passe par cinq points au-delà de sa main. Chacun se place autour de lui : de quel côté, en degrés (0 devant, + à sa gauche),
 * à quelle distance et à quelle hauteur, en mètres. Tourner autour de lui donne donc toujours un bel arc.
 */
type Point = readonly [cote: number, loin: number, haut: number]

interface Reglages {
  /** De 0 à 1, combien les fibres ont poussé. */
  pousse: number
  /** De 0 à 1 : au bout, elles s'ouvrent en gerbe. */
  gerbe: number
  /** De 0 à 1 : tressées serré, comme une mèche de perceuse. */
  vrille: number
  /** De 0 à 1 : tendues droit vers ce qu'elles visent. */
  tendues: number
  /** De 0 à 1 : enroulées autour. */
  enroule: number
  /** De 0 à 1 : les distances s'étirent jusqu'à celui qu'il frappe. Elles sont dessinées pour quelqu'un à 3 mètres. */
  portee: number
  /** À quelle vivacité elles suivent le dessin. Bas : elles traînent. */
  raide: number
}

interface Pose extends Partial<Reglages> {
  quand: number
  points: readonly [Point, Point, Point, Point, Point]
}

const HABITUDE: Reglages = { pousse: 1, gerbe: 0, vrille: 0, tendues: 0, enroule: 0, portee: 0, raide: 26 }
const NOMS = Object.keys(HABITUDE) as (keyof Reglages)[]
export const POINTS = 5
const DESSINEE = 3

/** Au repos : elles descendent, frôlent le sol, remontent et retombent en crochet. */
const GARDE: Pose['points'] = [[60, 0.62, 0.42], [73, 1, 0.12], [84, 1.45, 0.2], [91, 1.86, 0.84], [97, 2.28, 0.6]]
/** Les mêmes points, un tour plus loin : là où il finit après une pirouette. */
const plusLoin = (points: Pose['points'], degres: number) => points.map(([cote, loin, haut]) => [cote + degres, loin, haut]) as unknown as Pose['points']
const miroir = (poses: readonly Pose[]): Pose[] => poses.map((pose) => ({ ...pose, points: pose.points.map(([cote, loin, haut]) => [-cote, loin, haut]) as unknown as Pose['points'] }))

/** Le même geste des deux côtés, décrit pour la gauche. `apres` : la droite part un peu plus tard, pour que rien ne soit jumeau. */
const deuxBras = (poses: readonly Pose[], apres = 0) => ({
  G: poses,
  D: miroir(poses).map((pose) => ({ ...pose, quand: pose.quand > 0 && pose.quand < 1 ? pose.quand + apres : pose.quand })),
})

export const GESTES: Record<string, { G: readonly Pose[]; D: readonly Pose[] }> = {
  'Garde tentacules': deuxBras([{ quand: 0, points: GARDE, raide: 13 }]),

  // Elles crèvent ses bras en gerbe, montent très haut en se tressant, et claquent au sol de chaque côté.
  'Tentacules poussent': deuxBras([
    { quand: 0, points: [[50, 0.4, 0.8], [55, 0.5, 0.8], [60, 0.6, 0.8], [65, 0.7, 0.8], [70, 0.8, 0.8]], pousse: 0, raide: 60 },
    { quand: 0.28, points: [[60, 0.5, 0.9], [66, 0.7, 1], [70, 0.9, 1.1], [74, 1.1, 1.2], [76, 1.3, 1.3]], pousse: 0, gerbe: 1, raide: 90 },
    { quand: 0.3, points: [[60, 0.5, 0.9], [66, 0.7, 1], [70, 0.9, 1.1], [74, 1.1, 1.2], [76, 1.3, 1.3]], pousse: 0.05, gerbe: 1, raide: 90 },
    { quand: 0.36, points: [[74, 0.6, 1.15], [82, 0.9, 1.4], [86, 1.2, 1.65], [90, 1.5, 1.85], [92, 1.8, 2]], pousse: 0.62, gerbe: 1, raide: 90 },
    { quand: 0.46, points: [[76, 0.55, 1.5], [88, 0.85, 2], [98, 1.2, 2.35], [108, 1.65, 2.45], [116, 2.1, 2.3]], pousse: 0.9, gerbe: 0.7, raide: 60 },
    { quand: 0.56, points: [[56, 0.42, 1.6], [80, 0.65, 2.2], [104, 1, 2.6], [124, 1.5, 2.6], [138, 1.95, 2.2]], gerbe: 0.15, raide: 60 },
    { quand: 0.64, points: [[50, 0.62, 0.95], [55, 1.05, 0.85], [58, 1.5, 0.62], [60, 1.95, 0.3], [61, 2.4, 0.05]], raide: 110 },
    { quand: 0.7, points: [[50, 0.62, 0.55], [55, 1.05, 0.2], [59, 1.55, 0.06], [61, 2.05, 0.05], [62, 2.55, 0.05]], gerbe: 0.25, raide: 90 },
    { quand: 0.84, points: [[57, 0.62, 0.42], [67, 1, 0.1], [76, 1.5, 0.32], [82, 1.8, 0.98], [88, 2.1, 1.3]], raide: 40 },
    { quand: 1, points: GARDE, raide: 16 },
  ], 0.012),

  // Il tourne sur lui-même en sautant, les bras ouverts : la droite fauche à hauteur de poitrine, la gauche suit de l'autre côté.
  Fouette: {
    D: [
      { quand: 0, points: miroir([{ quand: 0, points: GARDE }])[0]!.points, raide: 20 },
      { quand: 0.28, points: [[-122, 0.6, 1.05], [-142, 1.05, 0.95], [-162, 1.5, 0.7], [-180, 1.9, 0.4], [-197, 2.2, 0.3]], raide: 40 },
      { quand: 0.4, points: [[-74, 0.75, 1.3], [-98, 1.35, 1.3], [-124, 1.95, 1.2], [-150, 2.45, 1.05], [-174, 2.8, 0.9]], portee: 0.6, raide: 110 },
      { quand: 0.48, points: [[8, 0.75, 1.25], [4, 1.4, 1.2], [0, 2.1, 1.12], [-5, 2.8, 1.06], [-10, 3.45, 1.05]], portee: 1, raide: 130 },
      { quand: 0.56, points: [[96, 0.7, 1.15], [90, 1.35, 1.15], [80, 2, 1.12], [70, 2.7, 1.1], [58, 3.3, 1.12]], portee: 1, raide: 110 },
      { quand: 0.67, points: [[200, 0.6, 0.85], [192, 1.1, 0.8], [182, 1.7, 0.78], [170, 2.25, 0.82], [156, 2.7, 0.95]], portee: 0.4, raide: 80 },
      { quand: 0.8, points: [[272, 0.6, 0.45], [262, 1, 0.16], [250, 1.5, 0.12], [238, 1.95, 0.3], [226, 2.3, 0.7]], raide: 45 },
      { quand: 1, points: plusLoin(miroir([{ quand: 0, points: GARDE }])[0]!.points, 360), raide: 16 },
    ],
    G: [
      { quand: 0, points: GARDE, raide: 20 },
      { quand: 0.28, points: [[16, 0.55, 0.9], [0, 0.95, 0.85], [-18, 1.35, 0.7], [-38, 1.65, 0.6], [-58, 1.9, 0.7]], raide: 40 },
      { quand: 0.4, points: [[104, 0.7, 1.5], [76, 1.2, 1.55], [46, 1.65, 1.45], [16, 2, 1.25], [-14, 2.2, 1]], raide: 110 },
      { quand: 0.48, points: [[186, 0.7, 1.45], [168, 1.25, 1.6], [146, 1.8, 1.7], [124, 2.3, 1.7], [100, 2.7, 1.6]], raide: 110 },
      { quand: 0.56, points: [[274, 0.7, 1.3], [262, 1.3, 1.35], [246, 1.9, 1.4], [228, 2.4, 1.45], [208, 2.8, 1.5]], raide: 110 },
      { quand: 0.67, points: [[372, 0.6, 0.9], [364, 1.1, 0.95], [352, 1.7, 1], [338, 2.25, 1.05], [322, 2.7, 1.15]], portee: 0.4, raide: 80 },
      { quand: 0.8, points: [[414, 0.6, 0.45], [408, 1, 0.16], [402, 1.5, 0.12], [394, 1.95, 0.35], [386, 2.3, 0.8]], raide: 45 },
      { quand: 1, points: plusLoin(GARDE, 360), raide: 16 },
    ],
  },

  // Elles se dressent au-dessus de ses épaules comme deux scorpions, visent, et partent en vrille. Derrière lui, elles éclatent en gerbe.
  Pique: deuxBras([
    { quand: 0, points: GARDE, raide: 22 },
    { quand: 0.2, points: [[104, 0.6, 0.95], [122, 0.95, 1.45], [116, 0.95, 2], [78, 0.75, 2.35], [30, 0.8, 2.25]], raide: 40 },
    { quand: 0.35, points: [[140, 0.6, 1.05], [148, 1.05, 1.6], [140, 1.05, 2.25], [100, 0.7, 2.62], [16, 0.5, 2.5]], vrille: 0.6, raide: 40 },
    { quand: 0.39, points: [[30, 0.5, 1.35], [18, 0.8, 1.7], [10, 1.2, 1.9], [6, 1.7, 1.85], [3, 2.3, 1.6]], vrille: 1, tendues: 0.35, portee: 1, raide: 140 },
    { quand: 0.42, points: [[16, 0.7, 1.2], [8, 1.3, 1.2], [4, 2, 1.2], [2, 2.7, 1.15], [1, 3.4, 1.1]], vrille: 1, tendues: 1, portee: 1, raide: 160 },
    { quand: 0.48, points: [[16, 0.7, 1.2], [8, 1.3, 1.2], [4, 2, 1.2], [2, 2.7, 1.15], [1, 3.4, 1.1]], vrille: 0.8, tendues: 1, gerbe: 1, portee: 1, raide: 120 },
    { quand: 0.59, points: [[16, 0.7, 1.2], [8, 1.3, 1.2], [4, 2, 1.2], [2, 2.7, 1.15], [1, 3.4, 1.1]], vrille: 0.6, tendues: 1, gerbe: 0.85, portee: 1, raide: 90 },
    { quand: 0.73, points: [[64, 0.5, 1.45], [96, 0.8, 2.05], [122, 1.2, 2.35], [142, 1.7, 2.2], [156, 2.1, 1.75]], raide: 70 },
    { quand: 0.86, points: [[66, 0.62, 0.6], [80, 1, 0.38], [88, 1.45, 0.55], [94, 1.8, 1.15], [99, 2.1, 1.4]], raide: 34 },
    { quand: 1, points: GARDE, raide: 16 },
  ], 0.008),

  // Elles se jettent sur lui, s'enroulent, et ne le lâchent qu'écrasé au sol.
  Attrape: deuxBras([
    { quand: 0, points: GARDE, raide: 22 },
    { quand: 0.09, points: [[118, 0.6, 1.1], [138, 1, 1.4], [150, 1.4, 1.5], [158, 1.8, 1.4], [164, 2.1, 1.1]], raide: 45 },
    { quand: 0.17, points: [[40, 0.7, 1.35], [36, 1.3, 1.6], [28, 1.9, 1.7], [18, 2.5, 1.55], [8, 3, 1.25]], tendues: 0.5, portee: 1, raide: 130 },
    { quand: 0.2, points: [[20, 0.7, 1.2], [14, 1.3, 1.3], [8, 2, 1.3], [4, 2.7, 1.2], [0, 3, 1.1]], tendues: 1, portee: 1, raide: 130 },
    { quand: 0.27, points: [[20, 0.7, 1.2], [14, 1.3, 1.3], [8, 2, 1.3], [4, 2.7, 1.2], [0, 3, 1.1]], tendues: 1, enroule: 1, portee: 1, raide: 130 },
    { quand: 0.73, points: [[20, 0.7, 0.6], [14, 1.3, 0.5], [8, 2, 0.4], [4, 2.7, 0.3], [0, 3, 0.2]], tendues: 1, enroule: 1, portee: 1, raide: 130 },
    { quand: 0.78, points: [[30, 0.7, 0.7], [36, 1.2, 0.9], [40, 1.7, 1.2], [44, 2.1, 1.5], [46, 2.4, 1.6]], gerbe: 0.6, raide: 60 },
    { quand: 0.9, points: [[60, 0.62, 0.5], [74, 1, 0.3], [84, 1.45, 0.45], [90, 1.8, 1], [95, 2.1, 1.2]], raide: 34 },
    { quand: 1, points: GARDE, raide: 16 },
  ], 0.02),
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

/** Ce que fait un tentacule à cet instant. */
export interface Instant extends Reglages {
  /** Cinq points, chacun : le côté en radians, la distance, la hauteur. */
  points: number[]
}
export const instant = (): Instant => ({ ...HABITUDE, points: new Array<number>(POINTS * 3).fill(0) })

/** Lit un geste. `loin` : la distance de celui qu'il frappe, en mètres. */
export type Lecture = (u: number, loin: number, vers: Instant) => void

function preparer(poses: readonly Pose[]): Lecture {
  const quand = poses.map((pose) => pose.quand)
  const reglages = NOMS.map((nom) => courbe(quand, poses.map((pose) => pose[nom] ?? HABITUDE[nom])))
  const places = Array.from({ length: POINTS * 3 }, (_, i) => courbe(quand, poses.map((pose) => pose.points[Math.floor(i / 3)]![i % 3]!)))
  return (u, loin, vers) => {
    NOMS.forEach((nom, i) => (vers[nom] = reglages[i]!(u)))
    const etire = 1 + (loin / DESSINEE - 1) * vers.portee
    places.forEach((lire, i) => (vers.points[i] = lire(u) * (i % 3 === 0 ? Math.PI / 180 : i % 3 === 1 ? etire : 1)))
  }
}

export const LECTURES = Object.fromEntries(Object.entries(GESTES).map(([nom, { G, D }]) => [nom, { G: preparer(G), D: preparer(D) }]))
