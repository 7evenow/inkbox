import { borner, melanger, palier } from '../../../../commun/maths'
import type { Effet } from '../../../../simulation/adversaires/effets'
import type { Membre, Souffle } from './coups'

/** Comment on va d'une étape à la suivante : d'une traite, de moins en moins vite, de plus en plus vite, ou en douceur. */
type Allure = 'droit' | 'freine' | 'tombe' | 'doux'
/** À quel moment, en secondes, ce que ça vaut, et comment on y arrive. */
export type Etape = readonly [quand: number, valeurs: readonly number[], allure?: Allure]
/** Un geste de l'autre : quand il commence, lequel, et de quelle part à quelle part il en est jusqu'au suivant. */
export type GesteDeLui = readonly [quand: number, nom: string, de: number, a: number]

/** Où va l'un des deux. Tout se compte depuis la place de l'autre quand elle le touche, dans le sens où elle le regardait. Pour un miroir, la gauche devient la droite. */
export interface Route {
  /** Devant elle, et à sa gauche, en mètres. */
  readonly sol: readonly Etape[]
  /** Au-dessus du sol, en mètres. */
  readonly haut?: readonly Etape[]
  /** Vers où ce corps-là est tourné, en degrés : 0 devant, 90 à gauche, 180 vers là d'où elle vient. */
  readonly cap?: readonly Etape[]
  /** Du premier au dernier de ces moments, il ne suit plus `sol` : il tourne autour de l'autre. À quel angle, en degrés comme `cap`, et à quelle distance, en mètres. */
  readonly autour?: readonly Etape[]
}

/** Ce que fait l'autre. */
export interface RoleDeLui extends Route {
  readonly gestes: readonly GesteDeLui[]
  /** Couché en avant, et penché à sa gauche, en degrés, autour du milieu de son corps. */
  readonly bascule?: readonly Etape[]
}

/** Le temps ralentit : à quelle part de sa vitesse, combien de temps il y reste, et combien il met à en revenir. En secondes, au temps du joueur. */
export interface Ralenti {
  readonly lent: number
  readonly tient: number
  readonly revient: number
}

/** Un choc. */
export interface Contact {
  readonly quand: number
  /** Ce qui le touche. Sans rien, c'est lui qui s'écrase par terre. Et si c'est de l'autre côté que le premier. */
  readonly membre?: Membre
  readonly autre?: true
  /** C'est déjà contre lui : aucun trait dans l'air. */
  readonly contre?: true
  /** Ni elle, ni le sol : il explose là-haut. */
  readonly ciel?: true
  /** Combien il pèse, de 0 à 1. Tout s'arrête autant, en secondes. */
  readonly poids: number
  readonly arret: number
  /** À quelle hauteur sur lui, en mètres. */
  readonly hauteur?: number
  /** Tous ceux qui sont à cette distance de lui partent avec, en mètres. */
  readonly souffle?: { readonly rayon: number; readonly effet: Effet }
}

/** Une de ses explosions. */
export interface Eclat {
  readonly quand: number
  readonly genre: Souffle
  readonly mains?: Mains
  /** Elle ne part pas d'une main, mais du pied qui frappe. */
  readonly pied?: true
  readonly force?: number
}

/** De l'autre main que celle de son premier coup, ou des deux. Sans rien, de celle-là. */
export type Mains = 'autre' | 'deux'

/**
 * Une scène réglée à deux, comme une cascade. Elle n'a qu'un seul geste, d'un bout à l'autre, dessiné sur la même horloge : voir `sources-perso/deuxieme/coups_de_grace.py`.
 * L'horloge part de zéro quand elle le touche. Le dernier choc l'achève.
 */
export interface Partition {
  /** Son animation. */
  readonly nom: string
  /** Elle commence ce temps-là avant de le toucher, et finit celui-ci après, en secondes. */
  readonly arrive: number
  readonly duree: number
  /** À partir de là, elle repart dès que le joueur pousse, en secondes. */
  readonly libre: number
  readonly moi: Route
  readonly lui: RoleDeLui
  readonly chocs: readonly Contact[]
  readonly eclats: readonly Eclat[]
  /** Entre ces deux moments, tout ce qu'elle a revient dans sa paume, avant de la quitter d'un coup. */
  readonly amasse?: { readonly de: number; readonly a: number; readonly mains?: Mains }
  /** Entre ces deux moments, ses mains laissent un ruban de lumière derrière elle. */
  readonly rubans?: readonly [de: number, a: number]
  /** Entre ces deux moments, elle plonge en vrille, et tout tourne autour d'elle. */
  readonly vrille?: readonly [de: number, a: number]
  /** Entre ces deux moments, il monte comme une fusée, et laisse des étincelles derrière lui. */
  readonly fusee?: readonly [de: number, a: number]
  /** À ces moments-là, le temps se suspend. */
  readonly ralentis?: readonly (readonly [quand: number, ralenti: Ralenti])[]
  /** Entre ces deux moments, ceux que l'un des deux croise volent de côté. */
  readonly balaie?: readonly [de: number, a: number]
  /** Il lui faut cette place tout autour d'elle, en mètres. */
  readonly large?: number
  /** Ce que le dernier choc lui fait, et dans quel sens, en degrés. `boulet` : il renverse ceux qu'il rencontre. */
  readonly fin: { readonly effet: Effet; readonly sens?: number; readonly boulet?: true }
}

const ALLURES: Readonly<Record<Allure, (part: number) => number>> = {
  droit: (part) => part,
  freine: (part) => 1 - (1 - part) ** 2,
  tombe: (part) => part ** 2,
  doux: (part) => palier(0, 1, part),
}

/** Ce que ça vaut à cet instant. Avant la première étape et après la dernière, rien ne change plus. */
export function lire(suite: readonly Etape[], quand: number): readonly number[] {
  const apres = suite.findIndex(([a]) => a > quand)
  if (apres === 0) return suite[0]![1]
  if (apres < 0) return suite.at(-1)![1]
  const [[de, depart], [a, arrivee, allure = 'droit']] = [suite[apres - 1]!, suite[apres]!]
  const part = ALLURES[allure]((quand - de) / (a - de))
  return depart.map((valeur, i) => melanger(valeur, arrivee[i]!, part))
}

/** Cette suite dit quelque chose à cet instant. */
export const couvre = (suite: readonly Etape[] | undefined, quand: number): suite is readonly Etape[] => suite !== undefined && quand >= suite[0]![0] && quand < suite.at(-1)![0]

/** Le geste de l'autre à cet instant : son rang, et où il en est, de 0 à 1. */
export function sonGeste({ lui: { gestes }, duree }: Partition, quand: number): { rang: number; nom: string; place: number } {
  let rang = 0
  while (gestes[rang + 1] && gestes[rang + 1]![0] <= quand) rang++
  const [debut, nom, de, a] = gestes[rang]!
  const fin = gestes[rang + 1]?.[0] ?? duree
  return { rang, nom, place: melanger(de, a, borner((quand - debut) / (fin - debut), 0, 1)) }
}

/** Ces mains-là : 1 la gauche, -1 la droite. */
export const lesMains = (mains: Mains | undefined, miroir: boolean): readonly number[] => (mains === 'deux' ? [1, -1] : [(mains === 'autre') === miroir ? -1 : 1])

/** Où en est son geste à elle, de 0 à 1. */
export const sonMoment = ({ arrive, duree }: Pick<Partition, 'arrive' | 'duree'>, quand: number): number => borner((arrive + quand) / (arrive + duree), 0, 1)
