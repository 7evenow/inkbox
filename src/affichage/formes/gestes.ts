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

const REPOS: Geste = { long: 1.16, raide: 22, poids: 0.4, plie: 0.5, crochet: 2.7, front: 0, tourne: 0, tourneBout: 0, leve: 0, leveBout: 0, accroche: 0, pousse: 1, gerbe: 0, vrille: 0, enroule: 0, atteint: 0 }
const NOMS = Object.keys(REPOS) as (keyof Geste)[]

/** Un bras jeté derrière lui, long, prêt à claquer au coup suivant. */
const ARME: Partial<Geste> = { long: 1.9, raide: 20, plie: 0, crochet: 0.4, poids: 0.15 }
/** Enroulées autour du poignet de la main géante ; plantées dans le sol et tendues ; ou autour de celui qu'il tient au bout de ses bras. */
const TENU: Partial<Geste> = { plie: 0, crochet: 0, poids: 0, atteint: 1, accroche: 1 }
const AU_POIGNET: Partial<Geste> = { ...TENU, long: 0.12, raide: 16, enroule: 0.8, vrille: 0.4 }
const TENDUES: Partial<Geste> = { ...TENU, long: 0, raide: 40, front: 1, vrille: 0.6 }
const LIGOTE: Partial<Geste> = { ...TENU, long: 0.06, raide: 6, enroule: 1 }
/** Pliées comme deux avant-bras de boxeur, debout devant son visage, le bout roulé en poing. */
const BOUCLIER: Partial<Geste> = { long: 1.08, raide: 60, plie: -4.4, crochet: -4, poids: 0, vrille: 0.5 }
/** Raides, tressées l'une contre l'autre, plantées dans celui qu'elles visent. */
const MECHE: Partial<Geste> = { long: 0, atteint: 1, raide: 60, plie: 0, crochet: 0, poids: 0, vrille: 1, front: 1 }
/** Le dernier coup de la rafale, des deux bras. Comme dans animations_tentacules.py et coups-formes.ts. */
const DERNIERE = 0.6

export const GESTES: Record<string, { G: readonly Pose[]; D: readonly Pose[] }> = {
  'Garde tentacules': { G: [{ quand: 0 }], D: [{ quand: 0 }] },

  // Il se couvre derrière elles. Un coup les tasse contre lui, serrées, puis elles se redéploient.
  'Garde haute tentacules': deuxBras([{ quand: 0, ...BOUCLIER }]),
  'Bloque tentacules': deuxBras([
    { quand: 0, ...BOUCLIER },
    { quand: 0.16, ...BOUCLIER, long: 0.95, raide: 66, plie: -4.8, crochet: -4.4, gerbe: 0.2 },
    { quand: 0.55, ...BOUCLIER, gerbe: 0.1 },
    { quand: 1, ...BOUCLIER },
  ]),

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

  // Un coup de hanche : le bras droit part de derrière lui et claque de droite à gauche. L'autre s'arme déjà dans son dos.
  Fouette: {
    D: [{ quand: 0 }, ...claque(0.31, -1), { quand: 1 }],
    G: [{ quand: 0 }, { quand: 0.16, long: 1.3, raide: 20, plie: 0.3, crochet: 1.4, poids: 0.3 }, { quand: 0.36, long: 1.6, raide: 18, plie: 0, crochet: 0.7, poids: 0.1, gerbe: 0.3 }, { quand: 0.6, ...ARME }, { quand: 1 }],
  },
  // Le retour : le gauche claque dans l'autre sens, porté par le tour du corps.
  'Fouette revers': {
    G: [{ quand: 0, ...ARME }, ...claque(0.3, 1), { quand: 1 }],
    D: [{ quand: 0, long: 2, raide: 14, plie: 0, crochet: 0.5, poids: 0.3 }, { quand: 0.3, long: 1.6, raide: 17, plie: 0, crochet: 0.8, poids: 0.1, gerbe: 0.4 }, { quand: 0.6, ...ARME }, { quand: 1 }],
  },
  // Les deux passent par-dessus sa tête et s'abattent ensemble, jusque sur le sol.
  Claque: deuxBras([
    { quand: 0, ...ARME },
    { quand: 0.13, long: 1.7, raide: 24, plie: 0, crochet: 0.4, poids: 0.1 },
    { quand: 0.25, long: 2.4, raide: 28, plie: 0, crochet: 0, poids: 0, front: 0.35, leve: 140, leveBout: 205 },
    { quand: 0.32, long: 0.2, atteint: 0.9, raide: 32, plie: 0, crochet: 0, poids: 0, front: 0.9, leve: 74, leveBout: 158 },
    { quand: 0.38, long: 0.5, atteint: 1, raide: 38, plie: 0, crochet: 0, poids: 0, front: 1, leve: 2, leveBout: -4 },
    { quand: 0.44, long: 0.6, atteint: 1, raide: 30, plie: 0, crochet: 0, poids: 0.8, front: 1, leve: -20, leveBout: -22 },
    { quand: 0.56, long: 0.5, atteint: 1, raide: 16, plie: 0, crochet: 0, poids: 1, front: 0.4, leve: -24, leveBout: -24, gerbe: 0.4 },
    { quand: 0.7, long: 2.2, raide: 13, plie: 0, crochet: 0.5, poids: 0.6 },
    { quand: 0.86, long: 1.4, raide: 18, plie: 0.3, crochet: 1.8 },
    { quand: 1 },
  ]),

  // Il l'arme derrière son épaule, recourbé comme un dard, puis il part en vrille. L'autre s'ouvre en gerbe derrière lui.
  Pique: {
    D: [
      { quand: 0 },
      { quand: 0.14, long: 1.25, raide: 34, plie: 0, crochet: 2.4, poids: 0.05 },
      { quand: 0.24, long: 1.15, raide: 40, plie: 0, crochet: 3, poids: 0, vrille: 0.7 },
      { quand: 0.27, long: 0, atteint: 0.45, raide: 46, plie: 0, crochet: 0.8, poids: 0, vrille: 1, front: 0.4 },
      { quand: 0.3, long: 0, atteint: 1, raide: 58, plie: 0, crochet: 0, poids: 0, vrille: 1, front: 1 },
      { quand: 0.38, long: 0, atteint: 1, raide: 58, plie: 0, crochet: 0, poids: 0, vrille: 0.8, front: 1, gerbe: 1 },
      { quand: 0.5, long: 0, atteint: 1, raide: 58, plie: 0, crochet: 0, poids: 0, vrille: 0.6, front: 1, gerbe: 0.8 },
      { quand: 0.62, long: 1.9, raide: 14, plie: 0, crochet: 0.6, poids: 0.3 },
      { quand: 0.82, long: 1.3, raide: 19, crochet: 1.9 },
      { quand: 1 },
    ],
    G: [{ quand: 0 }, { quand: 0.24, long: 1.2, raide: 20, poids: 0.2 }, { quand: 0.34, long: 1.5, raide: 20, plie: 0.2, crochet: 0.8, poids: 0.1, gerbe: 0.7 }, { quand: 0.62, ...ARME }, { quand: 1 }],
  },
  // En rafale : ils partent l'un après l'autre comme des aiguilles, puis les deux ensemble.
  Mitraille: { D: darde([0.16, 0.36]), G: darde([0.26, 0.46]) },

  // Les deux bras partent de loin derrière lui, chacun de son côté, et se croisent sur eux.
  Ciseaux: enMiroir([
    { quand: 0 },
    { quand: 0.16, long: 1.9, raide: 26, plie: 0, crochet: 0.3, poids: 0.1 },
    { quand: 0.25, long: 2.1, raide: 26, plie: 0, crochet: 0, poids: 0.1, tourne: -110, tourneBout: -160 },
    { quand: 0.31, long: 0.2, atteint: 0.8, raide: 30, plie: 0, crochet: 0, poids: 0, front: 0.8, tourne: -56, tourneBout: -108 },
    { quand: 0.36, long: 0.5, atteint: 1, raide: 32, plie: 0, crochet: 0, poids: 0, front: 1, tourne: 6, tourneBout: -4 },
    { quand: 0.45, long: 0.5, atteint: 1, raide: 28, plie: 0, crochet: 0, poids: 0, front: 0.9, tourne: 46, tourneBout: 62, gerbe: 0.5 },
    { quand: 0.58, long: 2.4, raide: 14, plie: 0, crochet: 0.5, poids: 0.35, tourne: 60, tourneBout: 80 },
    { quand: 0.78, long: 1.5, raide: 17, plie: 0.2, crochet: 1.6 },
    { quand: 1 },
  ]),

  // Grands ouverts, ils tournent avec lui comme une hélice : le droit passe sur celui qu'il vise au moment où ça touche, le gauche est à l'opposé.
  Toupie: { D: helice(0), G: helice(180) },
  // Il retient le cyclone : ramenées contre lui, elles se tressent serré. Puis elles font trois tours avec lui, de plus en plus haut, et s'ouvrent.
  'Charge cyclone': deuxBras([
    { quand: 0 },
    { quand: 0.13, long: 1.35, raide: 24, plie: 0, crochet: 1.7, poids: 0.2 },
    { quand: 0.45, long: 1.25, raide: 32, plie: 0, crochet: 2.4, poids: 0, vrille: 0.8 },
    { quand: 1, long: 1.25, raide: 32, plie: 0, crochet: 2.4, poids: 0, vrille: 0.8 },
  ]),
  Cyclone: { D: tourbillonne(0), G: tourbillonne(180) },

  // Elles portent la main géante par le poignet, enroulées autour, et la lâchent une fois qu'elle a fondu. Voir `paume.ts`.
  'Charge paume': deuxBras([
    { quand: 0 },
    { quand: 0.05, ...AU_POIGNET },
    { quand: 1, ...AU_POIGNET },
  ]),
  Paume: deuxBras([
    { quand: 0, ...AU_POIGNET },
    { quand: 0.56, ...AU_POIGNET },
    { quand: 0.7, long: 1.9, raide: 15, plie: 0, crochet: 0.6, poids: 0.3, gerbe: 0.6 },
    { quand: 0.88, long: 1.4, raide: 18, plie: 0.3, crochet: 1.8 },
    { quand: 1 },
  ]),
  // Plantées loin devant lui, tendues comme des élastiques. Il passe entre les deux, et elles s'arrachent du sol derrière lui.
  'Charge fronde': deuxBras([
    { quand: 0 },
    { quand: 0.06, long: 1.5, raide: 34, plie: 0, crochet: 0.2, poids: 0 },
    { quand: 0.12, ...TENDUES },
    { quand: 1, ...TENDUES },
  ]),
  Fronde: deuxBras([
    { quand: 0, ...TENDUES },
    { quand: 0.17, ...TENDUES, front: 0, raide: 12, long: 0.25 },
    { quand: 0.27, long: 2.2, raide: 13, plie: 0, crochet: 0.2, poids: 0 },
    { quand: 0.42, long: 2.1, raide: 14, plie: 0, crochet: 0.5, poids: 0.1, gerbe: 0.5 },
    { quand: 0.7, long: 1.8, raide: 15, plie: 0, crochet: 0.7, poids: 0.3 },
    { quand: 1 },
  ]),

  // En l'air. Le bras droit passe par-dessus sa tête et claque de haut en bas ; l'autre s'ouvre derrière lui.
  'Air fouet': {
    D: [
      { quand: 0 },
      { quand: 0.17, long: 1.9, raide: 28, plie: 0, crochet: 0, poids: 0, front: 0.3, leve: 120, leveBout: 195 },
      { quand: 0.28, long: 0.2, atteint: 0.9, raide: 34, plie: 0, crochet: 0, poids: 0, front: 0.9, leve: 58, leveBout: 138 },
      { quand: 0.36, long: 0.5, atteint: 1, raide: 40, plie: 0, crochet: 0, poids: 0, front: 1, leve: 2, leveBout: -4 },
      { quand: 0.46, long: 0.5, atteint: 1, raide: 28, plie: 0, crochet: 0, poids: 0.2, front: 0.8, leve: -54, leveBout: -50 },
      { quand: 0.62, long: 2, raide: 15, plie: 0, crochet: 0.4, poids: 0.6 },
      { quand: 1 },
    ],
    G: [{ quand: 0 }, { quand: 0.36, long: 1.6, raide: 19, plie: 0, crochet: 0.9, poids: 0.1, gerbe: 0.5 }, { quand: 0.7, ...ARME }, { quand: 1 }],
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

  // Jetés au ciel, puis plantés dans le sol devant lui : ce qui en ressort sous l'autre est dans `pieux.ts`.
  Pieux: plongent(0.3, 0.52),
  Couronne: plongent(0.4, 0.62),
  // Le droit part comme un harpon, s'enroule, et le ramène d'un coup sec. Il le lâche juste avant la ruade.
  Harpon: {
    D: [
      { quand: 0 },
      { quand: 0.19, long: 1.4, raide: 26, plie: 0, crochet: 1, poids: 0.15 },
      { quand: 0.23, long: 0, atteint: 0.6, raide: 44, plie: 0, crochet: 0, poids: 0, front: 0.5 },
      { quand: 0.26, long: 0, atteint: 1, raide: 44, plie: 0, crochet: 0, poids: 0, front: 1 },
      { quand: 0.3, long: 0.1, atteint: 1, raide: 9, plie: 0, crochet: 0, poids: 0.3, accroche: 1, enroule: 1 },
      { quand: 0.34, long: 0.02, atteint: 1, raide: 8, plie: 0, crochet: 0, poids: 0.1, accroche: 1, enroule: 1 },
      { quand: 0.42, long: 0.3, atteint: 1, raide: 8, plie: 0, crochet: 0, poids: 0.1, accroche: 1, enroule: 1 },
      { quand: 0.47, long: 1.6, raide: 12, plie: 0, crochet: 0.6, poids: 0.1, gerbe: 0.5 },
      { quand: 0.7, long: 1.9, raide: 15, plie: 0, crochet: 0.6, poids: 0.4 },
      { quand: 1 },
    ],
    G: [{ quand: 0 }, { quand: 0.24, long: 1.3, raide: 20, plie: 0.2, crochet: 1, poids: 0.2, gerbe: 0.4 }, { quand: 0.42, long: 1.5, raide: 16, plie: 0, crochet: 0.9, poids: 0.1 }, { quand: 0.62, long: 1.9, raide: 14, plie: 0, crochet: 0.5, poids: 0.3 }, { quand: 1 }],
  },
  // Plantés de chaque côté, ils le soulèvent, raides, puis lâchent : ils traînent au-dessus de lui pendant qu'il tombe, et claquent après lui.
  Echasses: deuxBras([
    { quand: 0 },
    { quand: 0.19, long: 1.3, raide: 40, plie: 0, crochet: 0, poids: 0.2 },
    { quand: 0.22, long: 0, atteint: 1, raide: 44, plie: 0, crochet: 0, poids: 0, front: 1, accroche: 1 },
    { quand: 0.36, long: 0, atteint: 1, raide: 40, plie: 0, crochet: 0, poids: 0, front: 1, accroche: 1 },
    { quand: 0.43, long: 2.4, raide: 14, plie: 0, crochet: 0.6, poids: 0 },
    { quand: 0.5, long: 2, raide: 12, plie: 0, crochet: 0.4, poids: 0.2, gerbe: 0.4 },
    { quand: 0.6, long: 1.9, raide: 15, plie: 0, crochet: 0, poids: 1 },
    { quand: 0.76, long: 1.7, raide: 14, plie: 0, crochet: 0.7, poids: 0.8 },
    { quand: 1 },
  ]),

  // Le droit se jette sur lui et s'enroule, le gauche le rejoint, et ils tirent comme des cordes jusqu'à l'écraser au sol.
  Attrape: {
    D: [
      { quand: 0 },
      { quand: 0.08, long: 1.25, raide: 23, plie: 0, crochet: 1, poids: 0.15 },
      { quand: 0.12, long: 0, atteint: 0.6, raide: 44, plie: 0, crochet: 0, poids: 0, front: 0.5 },
      { quand: 0.15, long: 0, atteint: 1, raide: 44, plie: 0, crochet: 0, poids: 0, front: 1 },
      { quand: 0.19, long: 0.08, atteint: 1, raide: 9, plie: 0, crochet: 0, poids: 0.3, front: 0, accroche: 1, enroule: 1 },
      { quand: 0.29, ...LIGOTE },
      { quand: 0.66, ...LIGOTE },
      { quand: 0.72, long: 2, raide: 12, plie: 0, crochet: 0.5, poids: 0.8, gerbe: 0.4 },
      { quand: 0.87, long: 1.25, raide: 19, crochet: 1.8 },
      { quand: 1 },
    ],
    G: [
      { quand: 0 },
      { quand: 0.15, long: 1.25, raide: 19, plie: 0.2, crochet: 1, poids: 0.2, gerbe: 0.4 },
      { quand: 0.2, long: 0, atteint: 0.7, raide: 40, plie: 0, crochet: 0, poids: 0, front: 0.8 },
      { quand: 0.24, long: 0.06, atteint: 1, raide: 12, plie: 0, crochet: 0, poids: 0, front: 0.4, accroche: 1, enroule: 0.6 },
      { quand: 0.3, ...LIGOTE },
      { quand: 0.67, ...LIGOTE },
      { quand: 0.75, long: 1.9, raide: 13, plie: 0, crochet: 0.6, poids: 0.7, gerbe: 0.4 },
      { quand: 0.9, long: 1.25, raide: 19, crochet: 1.8 },
      { quand: 1 },
    ],
  },
  // Tressées en bélier : une seule fois, et loin.
  'Riposte belier': deuxBras([
    { quand: 0 },
    { quand: 0.2, long: 1.2, raide: 40, plie: 0, crochet: 1.6, poids: 0, vrille: 1 },
    { quand: 0.36, ...MECHE },
    { quand: 0.46, ...MECHE, long: 0.3, gerbe: 0.6 },
    { quand: 0.7, long: 1.8, raide: 15, plie: 0, crochet: 0.7, poids: 0.4 },
    { quand: 1 },
  ]),
  // Du ras du sol vers le ciel : il est retourné en l'air.
  'Riposte arrache': deuxBras([
    { quand: 0, long: 1.5, raide: 22, plie: 0, crochet: 1, poids: 0.5 },
    { quand: 0.18, long: 1.9, raide: 26, plie: 0, crochet: 0.3, poids: 0.2, front: 0.4, leve: -40, leveBout: -76 },
    { quand: 0.28, long: 0.2, atteint: 0.8, raide: 34, plie: 0, crochet: 0, poids: 0, front: 0.9, leve: -26, leveBout: -52 },
    { quand: 0.36, long: 0.4, atteint: 1, raide: 38, plie: 0, crochet: 0, poids: 0, front: 1, leve: 6, leveBout: -6 },
    { quand: 0.5, long: 2.2, raide: 28, plie: 0, crochet: 0, poids: 0, front: 0.7, leve: 66, leveBout: 74 },
    { quand: 0.74, long: 1.8, raide: 15, plie: 0, crochet: 0.7, poids: 0.4 },
    { quand: 1 },
  ]),
  // Un seul tour, au ras du sol. Le gauche est à l'opposé du droit.
  'Riposte ras': { D: ras(0), G: ras(180) },
  // Elles se jettent sur lui, s'enroulent, et ne le lâchent qu'une fois qu'il est dans le sol.
  'Final fleau': deuxBras([
    { quand: 0, long: 1.5, raide: 22, plie: 0, crochet: 1, poids: 0.3 },
    { quand: 0.05, long: 0, atteint: 0.7, raide: 44, plie: 0, crochet: 0, poids: 0, front: 0.8 },
    { quand: 0.083, ...LIGOTE, raide: 20, front: 0.6, enroule: 0.5 },
    { quand: 0.12, ...LIGOTE },
    { quand: 0.2, ...LIGOTE, long: 0.5 },
    { quand: 0.78, ...LIGOTE, long: 0.4 },
    { quand: 0.82, ...LIGOTE },
    { quand: 0.88, long: 1.9, raide: 16, plie: 0, crochet: 0.5, poids: 0.6, gerbe: 0.5 },
    { quand: 1 },
  ]),
  // Une à chaque bout, elles tirent jusqu'à ce qu'il cède, et ne lâchent les morceaux qu'au sol.
  'Final dechire': deuxBras([
    { quand: 0, long: 1.5, raide: 22, plie: 0, crochet: 1, poids: 0.3 },
    { quand: 0.06, long: 0, atteint: 0.7, raide: 44, plie: 0, crochet: 0, poids: 0, front: 0.8 },
    { quand: 0.108, ...LIGOTE, raide: 20, front: 0.6, enroule: 0.5 },
    { quand: 0.14, ...LIGOTE },
    { quand: 0.24, ...LIGOTE, long: 0.4 },
    { quand: 0.4, ...LIGOTE },
    { quand: 0.7, ...LIGOTE },
    { quand: 0.78, long: 1.9, raide: 16, plie: 0, crochet: 0.5, poids: 0.6, gerbe: 0.5 },
    { quand: 1 },
  ]),
  // Elles portent la main géante, du départ jusqu'à ce qu'elle ait fondu.
  'Final poigne': deuxBras([
    { quand: 0, ...AU_POIGNET, raide: 24 },
    { quand: 0.86, ...AU_POIGNET },
    { quand: 0.95, long: 1.6, raide: 16, plie: 0, crochet: 0.9, poids: 0.3, gerbe: 0.4 },
    { quand: 1 },
  ]),
  // Tressées en une seule mèche contre sa hanche, elles le percent, reculent d'un rien, et le percent encore. La dernière fois, elles éclatent en gerbe.
  'Final foreuse': deuxBras([
    { quand: 0 },
    { quand: 0.12, long: 1.2, raide: 40, plie: 0, crochet: 1.6, poids: 0, vrille: 1 },
    { quand: 0.2, ...MECHE },
    { quand: 0.24, ...MECHE, long: -0.5 },
    { quand: 0.28, ...MECHE },
    { quand: 0.32, ...MECHE, long: -0.5 },
    { quand: 0.36, ...MECHE },
    { quand: 0.4, ...MECHE, long: -0.5 },
    { quand: 0.44, ...MECHE },
    { quand: 0.53, long: 1.3, raide: 40, plie: 0, crochet: 1.8, poids: 0, vrille: 1 },
    { quand: 0.6, ...MECHE, long: 0.5 },
    { quand: 0.7, ...MECHE, long: 0.5, vrille: 0.6, gerbe: 1 },
    { quand: 0.84, long: 1.9, raide: 14, plie: 0, crochet: 0.6, poids: 0.3 },
    { quand: 1 },
  ]),
  // Du ras du sol jusqu'au ciel, des deux bras, puis du ciel jusqu'au sol.
  'Final etau': deuxBras([
    { quand: 0, long: 1.5, raide: 22, plie: 0, crochet: 1, poids: 0.5 },
    { quand: 0.12, long: 1.9, raide: 26, plie: 0, crochet: 0.3, poids: 0.2, front: 0.4, leve: -40, leveBout: -76 },
    { quand: 0.18, long: 0.2, atteint: 0.8, raide: 34, plie: 0, crochet: 0, poids: 0, front: 0.9, leve: -26, leveBout: -52 },
    { quand: 0.24, long: 0.4, atteint: 1, raide: 38, plie: 0, crochet: 0, poids: 0, front: 1, leve: 6, leveBout: -6 },
    { quand: 0.33, long: 0.5, atteint: 1, raide: 30, plie: 0, crochet: 0, poids: 0, front: 0.9, leve: 50, leveBout: 44 },
    { quand: 0.46, long: 2.4, raide: 28, plie: 0, crochet: 0, poids: 0, front: 0.5, leve: 110, leveBout: 170 },
    { quand: 0.53, long: 0.2, atteint: 0.9, raide: 34, plie: 0, crochet: 0, poids: 0, front: 0.9, leve: 60, leveBout: 130 },
    { quand: 0.58, long: 0.5, atteint: 1, raide: 40, plie: 0, crochet: 0, poids: 0, front: 1, leve: 2, leveBout: -4 },
    { quand: 0.66, long: 0.5, atteint: 1, raide: 24, plie: 0, crochet: 0, poids: 1, front: 0.6, leve: -10, leveBout: -12, gerbe: 0.5 },
    { quand: 0.82, long: 1.8, raide: 15, plie: 0, crochet: 0.7, poids: 0.6 },
    { quand: 1 },
  ]),
  // Un tour au ras du sol dans un sens, puis un autre plus haut dans l'autre sens. Le gauche est toujours à l'opposé.
  'Final corolle': { D: corolle(0), G: corolle(180) },

  // Tant qu'il le bat contre le sol, elles ne le lâchent pas.
  'Charge battage': deuxBras([{ quand: 0, ...LIGOTE }]),
}

/** Le même geste des deux côtés. Le droit part un peu plus tard, pour que rien ne soit jumeau. */
function deuxBras(poses: readonly Pose[]): { G: readonly Pose[]; D: readonly Pose[] } {
  return { G: poses, D: poses.map((pose) => ({ ...pose, quand: pose.quand > 0 && pose.quand < 1 ? pose.quand + 0.012 : pose.quand })) }
}

/** Le geste du bras droit, et le même en miroir : ils se croisent. */
function enMiroir(poses: readonly Pose[]): { G: readonly Pose[]; D: readonly Pose[] } {
  return { D: poses, G: poses.map((pose) => ({ ...pose, tourne: -(pose.tourne ?? 0), tourneBout: -(pose.tourneBout ?? 0) })) }
}

/** Les deux bras au ciel, puis dans le sol à `touche`. Ils y restent plantés, et s'en arrachent à `sort`. */
function plongent(touche: number, sort: number): { G: readonly Pose[]; D: readonly Pose[] } {
  const plante: Partial<Geste> = { long: 0, atteint: 1, raide: 44, plie: 0, crochet: 0, poids: 0, front: 1, accroche: 1, vrille: 0.7 }
  return deuxBras([
    { quand: 0 },
    { quand: touche - 0.12, long: 1.9, raide: 26, plie: 0, crochet: 0.2, poids: 0, vrille: 0.4 },
    { quand: touche - 0.04, long: 0, atteint: 0.7, raide: 40, plie: 0, crochet: 0, poids: 0, front: 0.8, vrille: 0.7 },
    { quand: touche, ...plante },
    { quand: sort, ...plante },
    { quand: sort + 0.09, long: 1.8, raide: 18, plie: 0, crochet: 0.4, poids: 0.1, gerbe: 0.6 },
    { quand: sort + 0.26, long: 1.4, raide: 17, plie: 0.2, crochet: 1.6 },
    { quand: 1 },
  ])
}

/** Un bras grand ouvert qui fait deux tours. `decale` : en avance de tant de degrés sur le droit. */
function helice(decale: number): readonly Pose[] {
  const tour = (quand: number, angle: number, traine: number, reste: Partial<Geste>): Pose => ({ quand, raide: 28, plie: 0, crochet: 0, poids: 0, tourne: angle + decale, tourneBout: angle + decale - traine, ...reste })
  return [
    tour(0, -810, 0, { raide: 22, plie: 0.5, crochet: 2.7, poids: 0.4 }),
    tour(0.13, -840, 20, { long: 1.35, raide: 24, crochet: 1.7, poids: 0.2 }),
    tour(0.21, -750, 70, { long: 1.9, front: 0.6 }),
    tour(0.31, -560, 70, { long: 0.3, atteint: 1, front: 1 }),
    tour(0.4, -360, 30, { long: 0.5, atteint: 1, front: 1 }),
    tour(0.51, -200, 60, { long: 0.5, atteint: 1, front: 1 }),
    tour(0.62, -110, 60, { long: 2.2, front: 0.5, poids: 0.2 }),
    tour(0.74, -80, 20, { long: 1.8, raide: 14, crochet: 0.7, poids: 0.5 }),
    { quand: 1 },
  ]
}

/** Un bras au ras du sol : il fait un tour, et passe sur l'autre quand ça touche. `decale` : en avance de tant de degrés sur le droit. */
function ras(decale: number): readonly Pose[] {
  const tour = (quand: number, angle: number, traine: number, reste: Partial<Geste>): Pose => ({ quand, raide: 30, plie: 0, crochet: 0, poids: 0, front: 1, tourne: angle + decale, tourneBout: angle + decale - traine, ...reste })
  return [
    tour(0, -300, 0, { long: 1.3, raide: 24, crochet: 1.6, poids: 0.3, front: 0 }),
    tour(0.12, -310, 20, { long: 1.5, crochet: 1, front: 0.4, leve: -14, leveBout: -20 }),
    tour(0.24, -180, 70, { long: 0.2, atteint: 1, leve: -16, leveBout: -18 }),
    tour(0.36, 0, 20, { long: 0.5, atteint: 1, leve: -16, leveBout: -18 }),
    tour(0.5, 150, 40, { long: 0.5, atteint: 1, leve: -10, leveBout: -14 }),
    tour(0.7, 230, 20, { long: 1.8, raide: 15, crochet: 0.6, front: 0.2, poids: 0.4 }),
    { quand: 1 },
  ]
}

/** Un bras de la corolle. Il passe sur l'autre aux deux moments où ça touche. `decale` : en avance de tant de degrés sur le droit. */
function corolle(decale: number): readonly Pose[] {
  const tour = (quand: number, angle: number, traine: number, reste: Partial<Geste>): Pose => ({ quand, raide: 30, plie: 0, crochet: 0, poids: 0, front: 1, tourne: angle + decale, tourneBout: angle + decale - traine, ...reste })
  return [
    tour(0, -300, 0, { long: 1.3, raide: 24, crochet: 1.6, poids: 0.3, front: 0 }),
    tour(0.1, -310, 20, { long: 1.5, crochet: 1, front: 0.4, leve: -14, leveBout: -20 }),
    tour(0.19, -180, 70, { long: 0.2, atteint: 1, leve: -16, leveBout: -18 }),
    tour(0.28, 0, 20, { long: 0.5, atteint: 1, leve: -16, leveBout: -18 }),
    tour(0.36, 150, 40, { long: 0.5, atteint: 1, leve: -10, leveBout: -14 }),
    tour(0.43, 190, -20, { long: 2.4, front: 0.8 }),
    tour(0.52, 130, -80, { long: 0.3, atteint: 1, leve: 6, leveBout: 4 }),
    tour(0.6, 0, -20, { long: 0.5, atteint: 1 }),
    tour(0.7, -170, -60, { long: 0.5, atteint: 1 }),
    tour(0.8, -270, -50, { long: 2.2, front: 0.5, poids: 0.2 }),
    tour(0.9, -300, 0, { long: 1.6, raide: 14, crochet: 1, front: 0, poids: 0.5 }),
    { quand: 1 },
  ]
}

/** Un bras du cyclone : trois tours grand ouvert, du ras du sol jusqu'au-dessus de lui. Il passe sur l'autre aux deux moments où ça touche. `decale` : en avance de tant de degrés sur le droit. */
function tourbillonne(decale: number): readonly Pose[] {
  const tour = (quand: number, angle: number, leve: number, long: number, reste: Partial<Geste> = {}): Pose => ({ quand, long, raide: 30, plie: 0, crochet: 0, poids: 0, front: 1, tourne: angle + decale, tourneBout: angle + decale - 75, leve, leveBout: leve, ...reste })
  return [
    { ...tour(0, -1180, 0, 1.25), front: 0, raide: 32, crochet: 2.4, vrille: 0.8 },
    tour(0.07, -1110, -6, 1.7, { front: 0.4 }),
    tour(0.15, -920, -10, 3),
    tour(0.24, -660, -6, 3.9),
    tour(0.34, -360, 6, 4),
    tour(0.44, -60, 20, 3.9),
    tour(0.53, 220, 28, 3.8),
    tour(0.6, 435, 10, 4.5, { raide: 34 }),
    tour(0.68, 500, 0, 3.6, { front: 0.6, raide: 18, gerbe: 0.5, tourneBout: 500 + decale - 30 }),
    tour(0.8, 520, 0, 2, { front: 0, raide: 14, crochet: 0.7, poids: 0.5, tourneBout: 520 + decale }),
    { quand: 1 },
  ]
}

/** Un coup de fouet à plat, qui touche à `touche`. `cote` : le côté d'où il part, 1 pour sa gauche. Son bout traîne loin derrière, le rattrape à l'impact, et le dépasse. */
function claque(touche: number, cote: 1 | -1): readonly Pose[] {
  const balaie = (apres: number, tourne: number, tourneBout: number, reste: Partial<Geste>): Pose => ({ quand: touche + apres, plie: 0, crochet: 0, poids: 0, tourne: cote * tourne, tourneBout: cote * tourneBout, ...reste })
  return [
    balaie(-0.13, 110, 168, { long: 2, raide: 24, poids: 0.1 }),
    balaie(-0.06, 48, 122, { long: 0.1, atteint: 0.8, raide: 32, front: 0.8 }),
    balaie(0, -8, 8, { long: 0.5, atteint: 1, raide: 34, front: 1 }),
    balaie(0.07, -62, -60, { long: 0.5, atteint: 1, raide: 26, front: 0.85 }),
    balaie(0.15, -100, -116, { long: 2.6, raide: 15, crochet: 0.2, poids: 0.2 }),
    balaie(0.32, -100, -116, { long: 2, raide: 14, crochet: 0.6, poids: 0.35 }),
    balaie(0.5, 0, 0, { long: 1.4, raide: 18, plie: 0.3, crochet: 1.8, poids: 0.4 }),
  ]
}

/** Un bras de la rafale : il pique à chacun de ces moments, puis une dernière fois avec l'autre. */
function darde(moments: readonly number[]): readonly Pose[] {
  const replie: Partial<Geste> = { long: 1.1, raide: 36, plie: 0, crochet: 1.8, poids: 0, vrille: 0.8 }
  const pointe: Partial<Geste> = { long: 0, atteint: 1, raide: 60, plie: 0, crochet: 0, poids: 0, vrille: 1, front: 1 }
  return [
    { quand: 0 },
    ...moments.flatMap((quand) => [{ quand: quand - 0.06, ...replie }, { quand, ...pointe }, { quand: quand + 0.035, ...pointe, gerbe: 0.4 }]),
    { quand: DERNIERE - 0.06, ...replie, crochet: 2.4 },
    { quand: DERNIERE, ...pointe },
    { quand: DERNIERE + 0.1, ...pointe, vrille: 0.7, gerbe: 1 },
    { quand: DERNIERE + 0.2, long: 1.9, raide: 14, plie: 0, crochet: 0.6, poids: 0.3 },
    { quand: 0.92, long: 1.3, raide: 19, crochet: 2 },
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
