import { lHeure } from './partage.js'

// Le rendu du jeu, My Hero : chaque effet avec son interrupteur et ses valeurs, au même endroit.
// Ce sont celles que Théo a réglées sur la page des looks le 30 décembre, à 10 h 30. Le code qui les lit est celui de la page (partage.js).
// De futurs préréglages (maximum, moyen, faible) n'auront qu'à changer ce qui est ici.

export const EFFETS = {
  /** La nuit, chaque lampe projette ses ombres. `flaque` : la largeur de ce qu'elle éclaire. */
  lampe: { oui: true, flaque: 0.9 },
  /** La nuit, les fenêtres allumées éclairent leur façade. `portee` en mètres. */
  fenetres: { oui: true, force: 1, portee: 2.2 },
  /** Ombres douces : nettes au contact, de plus en plus larges loin de ce qui les porte. */
  douces: { oui: true, douceur: 1 },
  /** Occlusion ambiante : les creux et les contacts. */
  occlusion: { oui: true, force: 1, largeur: 0.8 },
  /** Les très clairs sont repliés au lieu d'être coupés au blanc. */
  tone: { oui: true, force: 1, seuil: 0.72, exposition: 1 },
  /** Ombres froides, lumières chaudes. */
  etalonnage: { oui: true, chaud: 1, couleur: 1.12, contraste: 0.3 },
  /** Le débordement des sources : néons, fenêtres, pouvoirs. */
  bloom: { oui: true, force: 0.95, etendue: 1.9 },
  /** Une nappe de brouillard au ras du sol où l'on se tient, et les cônes des lampes dedans. Voir aussi LIEUX. */
  brume: { oui: true, densite: 1, hauteur: 1.2, depuis: 0, lampe: 1.1 },
  /** Profondeur de champ. Lui et ses adversaires sont toujours nets. */
  champ: { oui: true, flou: 0.2, zone: 0.5 },
  /** Le vent dans ses mèches. */
  vent: { oui: true, force: 1 },
  /** Des poussières et des pétales dans l'air autour de lui. Voir aussi LIEUX. */
  grains: { oui: true, nombre: 300, taille: 0.8, petales: 0.1 },
  /** Reflets des matières : métal, cuir, verre, cheveux. */
  pbr: { oui: true, force: 0.2 },
  /** Le grain calculé des murs, des sols, des tissus et des cheveux. */
  bruit: { oui: true, force: 0.4, taille: 1 },
  /** Illumination globale : la lumière qui rebondit d'une surface à l'autre. */
  rebond: { oui: true, force: 1 },
  /** Les effets les plus lourds prennent environ deux fois moins d'échantillons. Pour plus tard, dans un préréglage. */
  leger: false,
}

/**
 * Le brouillard et les particules dépendent de la situation. Pour chaque lieu, de combien on multiplie leurs valeurs ci-dessus :
 * 0, il n'y en a pas ; 1, autant que sur la page des looks.
 */
export interface Air {
  brume: number
  grains: number
  petales: number
}
export const LIEUX = {
  /** La salle d'entraînement et ce qui l'entoure. */
  salle: { brume: 0.35, grains: 0.5, petales: 0 },
  /** Les rues de la ville. */
  rue: { brume: 0.8, grains: 0.7, petales: 0.5 },
  /** Ses toits : le lieu de la page. */
  toit: { brume: 1, grains: 1, petales: 1 },
  /** Le métro. */
  dessous: { brume: 0.6, grains: 0.4, petales: 0 },
} as const satisfies Record<string, Air>
export type Lieu = keyof typeof LIEUX
/** Quand il pleut : l'air se charge, et plus rien n'y flotte. */
export const SOUS_LA_PLUIE: Air = { brume: 1.2, grains: 0, petales: 0 }

const degres = (radians: number): number => (radians * 180) / Math.PI
/** Un moment de la journée, avec la lumière que la page des looks lui donne. `soleil` : d'où il vient dans la ville, en degrés. */
const moment = (heure: number, soleil: number) => {
  const { nuit, dore, hauteur } = lHeure(heure)
  return { nuit, dore, soleil, hauteur: degres(hauteur) }
}
/** L'heure choisie dans les réglages : comme le jeu, matin, midi, fin de journée, soir. */
export const HEURES = [null, moment(10.5, 87), moment(13, 115), moment(17.5, 192), moment(21, 108)] as const

/** La brise qui pousse les mèches : réglée à chaque image, lue par les brins. */
export const brise = { force: 0 }
