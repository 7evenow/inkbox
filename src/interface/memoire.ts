import { estChange, lister, type Reglages } from '../reglages'

const PLACE = 'inkbox.reglages'

/**
 * Garde les réglages changés dans le navigateur, d'une visite à l'autre.
 * Le navigateur peut refuser : le jeu marche alors sans mémoire.
 */
export function garder(reglages: Reglages): void {
  // Seules les valeurs changées sont gardées : les autres suivront si leur valeur de départ évolue.
  const changes = lister(reglages).filter((reglage) => estChange(reglage) && reglage.groupe !== 'temps')
  try {
    if (changes.length === 0) localStorage.removeItem(PLACE)
    else localStorage.setItem(PLACE, JSON.stringify(Object.fromEntries(changes.map(({ cle, valeur }) => [cle, valeur]))))
  } catch {
    // Mémoire interdite ou pleine.
  }
}

/** Remet dans `reglages` les valeurs gardées à la visite précédente. */
export function reprendre(reglages: Reglages): void {
  let gardes: Record<string, unknown>
  try {
    gardes = JSON.parse(localStorage.getItem(PLACE) ?? '{}') ?? {}
  } catch {
    return
  }
  for (const reglage of lister(reglages)) {
    const valeur = gardes[reglage.cle]
    if (typeof valeur === 'number' && Number.isFinite(valeur)) reglage.valeur = valeur
  }
}
