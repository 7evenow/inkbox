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
  brume: { oui: true, densite: 1, bas: 0, sommet: 3, plafond: 0.65, depuis: 0, lampe: 1.1 },
  /**
   * Profondeur de champ. Lui et ses adversaires sont toujours nets. En jeu, seul le lointain se floute : à partir de `loin`
   * mètres derrière lui. Dans les scènes, c'est le réglage de la page, `zone`, une part de la distance à l'objectif.
   */
  champ: { oui: true, flou: 0.2, loin: 35, zone: 0.5 },
  /** Le vent dans ses mèches. */
  vent: { oui: true, force: 1 },
  /** Des poussières et des pétales dans l'air autour de lui. Voir aussi LIEUX. */
  grains: { oui: true, nombre: 300, taille: 0.8, petales: 0.1 },
  /** Les tenues de qui a ses cartes : coutures, plis, satin et métal. */
  habits: { oui: true, force: 1 },
  /** Reflets des matières : métal, cuir, verre, cheveux. */
  pbr: { oui: true, force: 0.2 },
  /** Le grain calculé des murs, des sols, des tissus et des cheveux. */
  bruit: { oui: true, force: 0.4, taille: 1 },
  /** Illumination globale : la lumière qui rebondit d'une surface à l'autre. */
  rebond: { oui: true, force: 1 },
  /** Les effets les plus lourds prennent environ deux fois moins d'échantillons. Pour plus tard, dans un préréglage. */
  leger: false,
}

/** Un curseur : la valeur qu'il change, son nom sur la page, ses limites, son unité, et combien il en affiche pour 1. */
type Curseur = readonly [cle: string, nom: string, bornes: readonly [min: number, max: number, pas: number], unite: string, par: number, aide: string]

/** Les réglages à la main, dans l'onglet Ambiance : chaque effet, son nom et ses curseurs, comme sur la page des looks. */
export const CURSEURS: readonly (readonly [effet: Effet, nom: string, curseurs: readonly Curseur[]])[] = [
  ['douces', 'Ombres douces', [['douceur', 'Douceur', [0, 300, 10], '%', 100, 'Plus haut : l’ombre s’étale plus loin de ce qui la porte.']]],
  ['lampe', 'Ombres de la lampe', [['flaque', 'Largeur de la flaque', [50, 160, 5], '%', 100, 'La nuit : ce que chaque lampe éclaire au sol.']]],
  ['fenetres', 'Lumière des fenêtres', [['force', 'Force', [0, 250, 5], '%', 100, 'La nuit : ce que les fenêtres allumées jettent sur leur mur.'], ['portee', 'Portée', [80, 300, 10], 'cm', 100, 'Jusqu’où elles l’éclairent.']]],
  ['occlusion', 'Occlusion ambiante', [['force', 'Force', [0, 180, 5], '%', 100, 'Les creux et les contacts.'], ['largeur', 'Largeur', [50, 200, 5], '%', 100, 'Jusqu’où ils s’étalent.']]],
  ['rebond', 'Illumination globale', [['force', 'Force', [0, 300, 5], '%', 100, 'La couleur qui rebondit d’une surface à l’autre.']]],
  ['habits', 'Tenues en relief', [['force', 'Force', [0, 200, 5], '%', 100, 'Coutures, plis, satin et métal des habits.']]],
  ['pbr', 'Matières PBR', [['force', 'Force des reflets', [0, 200, 5], '%', 100, 'Métal, cuir, verre et cheveux.']]],
  ['bruit', 'Bruit procédural', [['force', 'Force', [0, 200, 5], '%', 100, 'Le grain des murs, des sols et des tissus.'], ['taille', 'Taille des motifs', [50, 300, 5], '%', 100, 'Plus haut : des motifs plus gros.']]],
  ['etalonnage', 'Étalonnage', [['chaud', 'Chaud et froid', [0, 200, 5], '%', 100, 'Ombres froides, lumières chaudes.'], ['couleur', 'Couleur', [80, 140, 1], '%', 100, 'À 100 : les couleurs telles quelles.'], ['contraste', 'Contraste', [0, 80, 2], '%', 100, 'Des noirs plus noirs, des clairs plus clairs.']]],
  ['tone', 'Tone mapping', [['force', 'Force', [0, 100, 5], '%', 100, 'Replie les très clairs au lieu de les couper au blanc.'], ['seuil', 'N’agit qu’au-dessus de', [60, 96, 1], '%', 100, 'De clarté. En dessous, rien ne change.'], ['exposition', 'Exposition', [90, 120, 1], '%', 100, 'Toute l’image, plus ou moins claire.']]],
  ['bloom', 'Bloom des sources', [['force', 'Force', [0, 250, 5], '%', 100, 'Le débordement des néons, des fenêtres et des pouvoirs.'], ['etendue', 'Étendue', [40, 220, 5], '%', 100, 'Jusqu’où il déborde.']]],
  ['champ', 'Profondeur de champ', [['flou', 'Flou', [0, 250, 5], '%', 100, 'La force du flou au loin.'], ['loin', 'Commence à', [5, 150, 5], 'm', 1, 'En jeu, derrière le perso. Tout ce qui est plus près reste net.']]],
  ['brume', 'Brouillard en volume', [['densite', 'Densité', [0, 300, 5], '%', 100, 'Dosé ensuite selon le lieu et la pluie.'], ['bas', 'Commence à la hauteur', [0, 40, 0.5], 'm', 1, 'Au-dessus de la rue. 0 : au ras du sol.'], ['sommet', 'S’arrête à la hauteur', [0.5, 60, 0.5], 'm', 1, 'Plus haut que le début : le brouillard est entre les deux.'], ['plafond', 'Opacité maximale', [10, 100, 5], '%', 100, 'Ce qu’il cache au plus, même épais et loin.'], ['depuis', 'Commence à la distance', [0, 40, 0.5], 'm', 1, 'Devant la caméra, rien avant cette distance.'], ['lampe', 'Sous le réverbère', [0, 250, 5], '%', 100, 'La nuit : le cône de lumière dans le brouillard.']]],
  ['grains', 'Particules', [['nombre', 'Nombre', [100, 3000, 50], '', 1, 'Dosé ensuite selon le lieu et la pluie.'], ['taille', 'Taille', [40, 250, 5], '%', 100, 'De chaque poussière et de chaque pétale.'], ['petales', 'Part de pétales', [0, 100, 2], '%', 100, 'Le reste est de la poussière.']]],
  ['vent', 'Vent', [['force', 'Force', [0, 300, 5], '%', 100, 'Dans les mèches.']]],
]

export type Effet = Exclude<keyof typeof EFFETS, 'leger'>

/** Le nom d'un curseur dans les réglages de l'ambiance : `douces`, puis `doucesDouceur`. */
export const nomDuCurseur = (effet: Effet, cle: string): string => effet + cle[0]!.toUpperCase() + cle.slice(1)

/** Met dans EFFETS ce qui est réglé à la main : un interrupteur par effet (0, allumé), puis ses curseurs. */
export function appliquer(ambiance: Readonly<Record<string, number>>): void {
  for (const [effet, , curseurs] of CURSEURS) {
    const valeurs = EFFETS[effet] as unknown as Record<string, number | boolean>
    valeurs.oui = ambiance[effet] === 0
    for (const [cle, , , , par] of curseurs) valeurs[cle] = ambiance[nomDuCurseur(effet, cle)]! / par
  }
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
