import type { Qui } from '../affichage/perso'
import { estChange, FICHES, lister, type Reglages } from '../reglages'

const PLACE = 'inkbox.reglages'
const PLACE_DU_PERSO = 'inkbox.perso'

/**
 * Garde les réglages changés dans le navigateur, d'une visite à l'autre.
 * Le navigateur peut refuser : le jeu marche alors sans mémoire.
 */
export function garder(reglages: Reglages): void {
  // Seules les valeurs changées sont gardées : les autres suivront si leur valeur de départ évolue.
  const changes = lister({ de: '', groupes: FICHES, valeurs: reglages }).filter((reglage) => estChange(reglage) && reglage.groupe !== 'temps')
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
  for (const reglage of lister({ de: '', groupes: FICHES, valeurs: reglages })) {
    const valeur = gardes[reglage.cle]
    if (typeof valeur === 'number' && Number.isFinite(valeur)) reglage.valeur = valeur
  }
}

/** Garde le perso choisi, d'une visite à l'autre. */
export function garderLePerso(qui: Qui): void {
  try {
    localStorage.setItem(PLACE_DU_PERSO, qui)
  } catch {
    // Mémoire interdite ou pleine.
  }
}

/** Le perso de la visite précédente, ou le premier. */
export function reprendreLePerso(): Qui {
  try {
    return localStorage.getItem(PLACE_DU_PERSO) === 'deuxieme' ? 'deuxieme' : 'premier'
  } catch {
    return 'premier'
  }
}
