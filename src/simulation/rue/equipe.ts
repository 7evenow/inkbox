import type { Mannequin as Place } from '../../ville/elements'
import type { Mannequin } from '../adversaires/mannequin'
import type { Bande } from '../ennemis/bande'
import type { Jeu } from '../jeu'

type Equipe = NonNullable<Place['surgit']>

/** Ceux de la bande qu'un événement fait venir. Vide dans une ville qui n'en a pas. */
export const equipe = ({ adversaires: { mannequins } }: Jeu, nom: Equipe): Mannequin[] => mannequins.filter(({ depart }) => depart.surgit === nom)

/** Ils ont leur groupe, qui n'est à personne d'autre. */
export const bandeDe = (jeu: Jeu, nom: Equipe): Bande => jeu.adversaires.bandes.de(equipe(jeu, nom)[0]!.depart.groupe!)!
