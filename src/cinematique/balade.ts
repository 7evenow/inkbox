/**
 * La première cinématique. `lui` attend au bout du pont, `elle` l'y rejoint, ils marchent dans la rue puis s'assoient au bord d'un toit.
 *
 * Tout ce qu'elle dit, fait et montre est dans `balade.json`, au format des films (`film/format.ts`) : on le change à la main ou
 * dans l'éditeur (`outils/editeur/`), et le jeu le joue tel quel.
 */
import json from './balade.json'
import type { Film, Point } from './film/format'

export const BALADE = json as unknown as Film

const attente = BALADE.acteurs.lui.places[0]!
/** Où il l'attend, au bout du pont. */
export const RENDEZ = { x: attente.ou![0], y: attente.ou![1], z: attente.ou![2], cap: attente.cap! } as const

export type { Point }
