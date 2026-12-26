/** Les modèles de voitures : la place qu'ils prennent, et combien de fois on les croise. Leur dessin est dans `src/voitures/`. */
export const MODELES = {
  // `capot` et `toit` : les hauteurs où l'on se pose. `cabine` : la longueur du toit, et son recul depuis le milieu. En mètres.
  r34: { long: 4.6, large: 1.8, capot: 0.93, toit: 1.35, cabine: 1.5, recul: 0.42, rarete: 1 },
  supra: { long: 4.52, large: 1.81, capot: 0.9, toit: 1.265, cabine: 1.3, recul: 0.45, rarete: 1 },
  sportive: { long: 4.45, large: 1.8, capot: 0.84, toit: 1.29, cabine: 1.4, recul: 0.2, rarete: 1.4 },
  kangoo: { long: 4.0, large: 1.68, capot: 1.02, toit: 1.82, cabine: 2.6, recul: 0.62, rarete: 5 },
  citadine: { long: 3.43, large: 1.63, capot: 0.88, toit: 1.42, cabine: 1.9, recul: 0.45, rarete: 6 },
  berline: { long: 4.6, large: 1.78, capot: 0.92, toit: 1.43, cabine: 1.7, recul: 0.25, rarete: 5 },
  van: { long: 4.6, large: 1.9, capot: 1.1, toit: 2.3, cabine: 3.2, recul: 0.6, rarete: 3 },
  taxi: { long: 4.6, large: 1.78, capot: 0.92, toit: 1.43, cabine: 1.7, recul: 0.25, rarete: 4 },
} as const satisfies Record<string, { long: number; large: number; capot: number; toit: number; cabine: number; recul: number; rarete: number }>

export type Modele = keyof typeof MODELES
export const NOMS = Object.keys(MODELES) as Modele[]
/** Aucune ne dépasse cette longueur ni cette largeur : la route est tracée pour elles. */
export const GABARIT = { long: 4.6, large: 1.9 }

const TOTAL = NOMS.reduce((somme, nom) => somme + MODELES[nom].rarete, 0)

/** `part` : un tirage de 0 à 1. */
export function choisirUnModele(part: number): Modele {
  let reste = part * TOTAL
  return NOMS.find((nom) => (reste -= MODELES[nom].rarete) < 0) ?? 'citadine'
}
