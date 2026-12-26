import { borner, melanger, palier } from '../../../../commun/maths'
import type { Effet } from '../../../../simulation/adversaires/effets'
import type { NomDeCoup } from './coups'

/** Comment il va d'une étape à la suivante : d'une traite, en ralentissant (il monte), en accélérant (il tombe), ou en douceur. */
type Allure = 'droit' | 'vif' | 'lourd' | 'doux'
/** Une étape : à quel moment, en secondes, ce qu'elle vaut, et comment on y arrive. */
export type Etape = readonly [quand: number, valeurs: readonly number[], allure?: Allure]
/** Un geste : à quel moment il commence, son animation, et de quelle part à quelle part il en est jusqu'au suivant. */
export type Geste<Nom extends string = string> = readonly [quand: number, nom: Nom, de: number, vers: number]

/** Ce que fait l'un des deux pendant une scène. Sa place se compte depuis celle de la victime au départ, dans le sens où le perso la regardait. */
export interface Role<Nom extends string = string> {
  readonly gestes: readonly Geste<Nom>[]
  /** Devant, et à gauche, en mètres. */
  readonly sol: readonly Etape[]
  /** Au-dessus du sol, en mètres. */
  readonly haut?: readonly Etape[]
  /** Vers où il est tourné, en degrés : 0 devant, 90 à gauche, 180 vers le perso. */
  readonly cap?: readonly Etape[]
  /** Couché en avant, et penché à sa gauche, en degrés, autour du milieu de son corps. */
  readonly bascule?: readonly Etape[]
  /** Étiré dans sa longueur : à 1, tel quel. */
  readonly etire?: readonly Etape[]
}

/** Le temps ralentit : à quelle part de sa vitesse, combien de temps, et combien il met à en revenir. En secondes. `dessine` : l'image n'est plus que de l'encre sur du papier, tant qu'il tient. */
export interface Ralenti {
  readonly lent: number
  readonly tient: number
  readonly revient: number
  readonly dessine?: true
}

/** Un temps fort : quelque chose touche. */
export interface Contact {
  readonly quand: number
  /** Le coup dont il a l'éclat et le bruit, et sa combientième touche. */
  readonly coup: NomDeCoup
  readonly rang?: number
  /** Tout s'arrête un instant, en secondes. */
  readonly arret: number
  readonly fort?: true
  /** Il emporte aussi les autres, à cette distance de l'un des deux, en mètres. */
  readonly souffle?: { readonly rayon: number; readonly effet: Effet; readonly autourDeLui?: true }
  /** Il s'écrase par terre : le sol gicle, à cette vitesse, en m/s. */
  readonly fracas?: number
  /** Il l'écrase dans son poing : l'encre jaillit de partout. */
  readonly broie?: true
  /** Il l'envoie comme un boulet de canon : l'encre part avec lui, droit devant. */
  readonly canon?: true
}

/** Une scène réglée à deux, comme une cascade : chacun a son rôle, et ils jouent sur la même horloge. Le dernier contact l'achève. */
export interface Partition {
  readonly nom: string
  /** Il se jette vers elle avec ce geste-là, au moins pendant ce temps, avant que l'horloge parte de zéro. */
  readonly elan: { readonly geste: Geste<NomDeCoup>; readonly duree: number }
  readonly moi: Role<NomDeCoup>
  readonly lui: Role
  /** Il se déchire en deux à la taille, à ce moment-là : `lui` n'est plus que le haut de son corps, et ses jambes suivent leur propre rôle. */
  readonly dechire?: { readonly quand: number; readonly jambes: Omit<Role, 'gestes' | 'etire'> }
  readonly contacts: readonly Contact[]
  /** Il fonce, entre ces deux moments : ceux qui sont sur son chemin sont jetés de côté. */
  readonly fonce?: readonly [de: number, a: number]
  /** À ces moments-là, le temps se suspend. */
  readonly ralentis?: readonly (readonly [quand: number, ralenti: Ralenti])[]
  /** Ce que le dernier fait à la victime, et dans quel sens, en degrés : 0 devant. */
  readonly fin: { readonly effet: Effet; readonly sens?: number }
  /** Puis il repart dès que le joueur pousse, à partir de ce moment. Sinon, il finit son geste à cet autre. En secondes. */
  readonly libre: number
  readonly duree: number
}

const ALLURES: Readonly<Record<Allure, (part: number) => number>> = {
  droit: (part) => part,
  vif: (part) => 1 - (1 - part) ** 2,
  lourd: (part) => part ** 2,
  doux: (part) => palier(0, 1, part),
}

/** Où il en est à cet instant, entre deux étapes. */
export function lire(suite: readonly Etape[], quand: number): readonly number[] {
  const apres = suite.findIndex(([a]) => a > quand)
  if (apres === 0) return suite[0]![1]
  if (apres < 0) return suite[suite.length - 1]![1]
  const [[de, depart], [vers, arrivee, allure = 'droit']] = [suite[apres - 1]!, suite[apres]!]
  const part = ALLURES[allure]((quand - de) / (vers - de))
  return depart.map((valeur, i) => melanger(valeur, arrivee[i]!, part))
}

/** Le geste en cours à cet instant, son rang, et où il en est, de 0 à 1. Le dernier va jusqu'à `fin`. */
export function lireLeGeste<Nom extends string>(gestes: readonly Geste<Nom>[], quand: number, fin: number): { rang: number; nom: Nom; place: number } {
  let rang = 0
  while (gestes[rang + 1] && gestes[rang + 1]![0] <= quand) rang++
  const [debut, nom, de, vers] = gestes[rang]!
  const suivant = gestes[rang + 1]?.[0] ?? fin
  return { rang, nom, place: melanger(de, vers, borner((quand - debut) / (suivant - debut), 0, 1)) }
}

/** Ce geste reprend l'animation d'avant là où elle en était : ce n'est pas un nouveau geste, juste un autre rythme. */
export const reprend = (gestes: readonly Geste[], rang: number): boolean => rang > 0 && gestes[rang]![1] === gestes[rang - 1]![1] && gestes[rang]![2] === gestes[rang - 1]![3]
