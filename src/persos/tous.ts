import type { FicheDePerso } from './contrat'
import { deuxieme } from './deuxieme'
import { premier } from './premier'

/** Tous les persos, dans l'ordre de l'accueil. Pour en ajouter un : son dossier, sa fiche, et une ligne ici. Le nom de la ligne est celui de son dossier. */
export const PERSOS = { premier, deuxieme } as const satisfies Record<string, FicheDePerso>

export type Qui = keyof typeof PERSOS
export const QUI = Object.keys(PERSOS) as Qui[]

/** La première cinématique : qui attend à l'entrée de la ville, et qui vient l'y retrouver. */
export const RENDEZ_VOUS = { attend: 'premier', rejoint: 'deuxieme' } as const satisfies Record<'attend' | 'rejoint', Qui>
