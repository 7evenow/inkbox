import { estChange, lister, type Tiroir } from '../reglages'

/** La version d'essai vit à la même adresse que le jeu : elle range ses réglages à part. */
const DEVANT = import.meta.env.MODE === 'essai' ? 'essai.' : ''
const PLACE = `${DEVANT}inkbox.reglages`
const PLACE_DU_PERSO = `${DEVANT}inkbox.perso`

/** Là où étaient ces réglages quand il n'y avait qu'un perso. Tous les autres du premier avaient la même clé, sans son nom devant. */
const AVANT: Readonly<Record<string, string>> = {
  'adversaires.attaque': 'combat.attaque',
  'adversaires.signe': 'combat.signe',
  'adversaires.parade': 'combat.parade',
  'adversaires.retour': 'combat.retour',
  'premier.effets.mots': 'dessin.mots',
}
const ancienne = (cle: string): string => AVANT[cle] ?? cle.replace(/^premier\./, '')

/**
 * Garde les réglages changés dans le navigateur, d'une visite à l'autre : ceux de tout le monde, et ceux de chaque perso.
 * Le navigateur peut refuser : le jeu marche alors sans mémoire.
 */
export function garder(tiroirs: readonly Tiroir[]): void {
  // Seules les valeurs changées sont gardées : les autres suivront si leur valeur de départ évolue.
  const changes = tiroirs.flatMap(lister).filter((reglage) => estChange(reglage) && reglage.groupe !== 'temps')
  try {
    if (changes.length === 0) localStorage.removeItem(PLACE)
    else localStorage.setItem(PLACE, JSON.stringify(Object.fromEntries(changes.map(({ cle, valeur }) => [cle, valeur]))))
  } catch {
    // Mémoire interdite ou pleine.
  }
}

/** Remet dans ces tiroirs les valeurs gardées à la visite précédente. */
export function reprendre(tiroirs: readonly Tiroir[]): void {
  let gardes: Record<string, unknown>
  try {
    gardes = JSON.parse(localStorage.getItem(PLACE) ?? '{}') ?? {}
  } catch {
    return
  }
  for (const reglage of tiroirs.flatMap(lister)) {
    const valeur = gardes[reglage.cle] ?? gardes[ancienne(reglage.cle)]
    if (typeof valeur === 'number' && Number.isFinite(valeur)) reglage.valeur = valeur
  }
}

/** Garde le perso choisi, d'une visite à l'autre. */
export function garderLePerso(qui: string): void {
  try {
    localStorage.setItem(PLACE_DU_PERSO, qui)
  } catch {
    // Mémoire interdite ou pleine.
  }
}

/** Le perso de la visite précédente, s'il existe toujours. Sinon, le premier de la liste. */
export function reprendreLePerso<Q extends string>(tous: readonly Q[]): Q {
  try {
    const garde = localStorage.getItem(PLACE_DU_PERSO)
    return tous.find((qui) => qui === garde) ?? tous[0]!
  } catch {
    return tous[0]!
  }
}
