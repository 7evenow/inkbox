// Le rendu My Hero : chaque effet avec son interrupteur et ses valeurs, au même endroit.
// Les valeurs de départ sont celles que Théo a réglées sur la page des looks le 30 décembre, à 10 h 30.
// De futurs préréglages (maximum, moyen, faible) n'auront qu'à changer ce qui est ici.

export const EFFETS = {
  /** Occlusion ambiante : les creux et les contacts. */
  occlusion: { oui: true, force: 1, largeur: 0.8 },
  /** Les très clairs sont repliés au lieu d'être coupés au blanc. */
  tone: { oui: true, force: 1, seuil: 0.72, exposition: 1 },
  /** Ombres froides, lumières chaudes. */
  etalonnage: { oui: true, chaud: 1, couleur: 1.12, contraste: 0.3 },
  /** Le débordement des sources : néons, fenêtres, pouvoirs. */
  bloom: { oui: true, force: 0.95, etendue: 1.9 },
  /** Une nappe de brouillard au ras du sol où l'on se tient. */
  brume: { oui: true, densite: 0.35, hauteur: 1.2, depuis: 0 },
  /** Profondeur de champ : seulement pendant les scènes, pour que le combat reste lisible. */
  champ: { oui: true, flou: 0.2, zone: 0.5 },
  /** Reflets des matières : métal, cuir, verre, cheveux. */
  pbr: { oui: true, force: 0.2 },
  /** Le grain calculé des murs et des sols. */
  bruit: { oui: true, force: 0.4, taille: 1 },
  /** La lumière qui rebondit d'une surface à l'autre. */
  rebond: { oui: true, force: 1 },
  /** La pénombre s'élargit loin de ce qui porte l'ombre. */
  douces: { oui: true, douceur: 1 },
  /** La nuit, la lumière des lampes baisse sans marches. De 0 (lisse) à 1 (deux aplats, comme avant). */
  paliers: { oui: true, force: 0.2 },
  /** La nuit, les fenêtres allumées éclairent leur façade. */
  fenetres: { oui: true, force: 1, portee: 2.2 },
  /** Le vent dans ses mèches. */
  vent: { oui: true, force: 1 },
  /** Les effets les plus lourds prennent environ deux fois moins d'échantillons. */
  leger: true,
}

/** L'heure choisie dans les réglages : comme le jeu, matin, midi, fin de journée, soir. `soleil` et `hauteur` en degrés. */
export const HEURES = [
  null,
  { nuit: 0, soleil: 87, hauteur: 50, dore: 0 },
  { nuit: 0, soleil: 115, hauteur: 57, dore: 0 },
  { nuit: 0, soleil: 192, hauteur: 15, dore: 0.9 },
  { nuit: 1, soleil: 108, hauteur: 46, dore: 0 },
] as const

/** La brise qui pousse les mèches : réglée à chaque image, lue par les brins. */
export const brise = { force: 0 }
