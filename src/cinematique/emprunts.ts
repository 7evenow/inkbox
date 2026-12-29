/**
 * Une scène peut faire jouer à l'un une animation faite pour l'autre : ils ont le même squelette. Elle s'écrit alors avec
 * son propriétaire devant, « lui:Fouette » : deux animations de même nom ne se confondent pas. Un os que celui qui
 * l'emprunte n'a pas ne bouge simplement pas. En dehors des scènes, chacun ne charge que les siennes.
 */
import type { Moule, Mouvements } from '../affichage/moule'

export type Preteur = 'lui' | 'elle'

const EMPRUNT = /^(lui|elle):/

/** Le nom de l'animation, sans son propriétaire. */
export const sansPreteur = (nom: string): string => nom.replace(EMPRUNT, '')
/** À qui elle est empruntée, s'il l'est. */
export const preteurDe = (nom: string): Preteur | null => (EMPRUNT.exec(nom)?.[1] as Preteur | undefined) ?? null
/** Comme on la lit : « Fouette (à lui) ». */
export const nomClair = (nom: string): string => nom.replace(/^(lui|elle):(.*)$/, '$2 (à $1)')

/** Les mouvements d'une scène, plus toutes les animations du modèle de `preteur`, sous leur nom d'emprunt. */
export function avecEmprunts({ animations, infos }: Mouvements, moule: Moule, preteur: Preteur): Mouvements {
  return {
    animations: new Map([...animations, ...[...moule.animations].map(([nom, clip]) => [`${preteur}:${nom}`, clip] as const)]),
    infos: { ...infos, ...Object.fromEntries(Object.entries(moule.infos).map(([nom, info]) => [`${preteur}:${nom}`, info])) },
  }
}
