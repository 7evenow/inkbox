import { cote } from '../../../affichage/animations'
import { palier } from '../../../commun/maths'

/**
 * Comment une explosion la jette. Rien n'est tiré au sort : c'est la poussée qui choisit, et elle se laisse emporter.
 * Vers le haut ou vers le bas, le souffle est sous elle : un salto. À plat, une main pousse plus que l'autre : une vrille autour de sa route.
 * De loin, la première explosion la renverse, et la seconde finit son tour en la faisant rouler.
 * Elle repart en arrière : le souffle l'emporte à reculons, et elle se retourne.
 */
export interface Figure {
  readonly nom: string
  /** La même, où une seule main pousse, et la part que celle-ci prend dans sa pose, de 0 à 1. */
  readonly virage: string
  readonly part: number
  /** Combien de tours l'explosion lui donne : par-dessus elle-même, et autour de sa route, positif vers sa gauche. */
  readonly salto?: number
  readonly vrille?: number
}

/** Un vol plus court que ça, en secondes : elle n'a pas le temps de tourner. */
const COURT = 0.31
/** Sa route monte ou descend d'au moins ça, en radians : le souffle, sous elle, la fait passer par-dessus elle-même. À plat, il la fait rouler. */
const EN_PENTE = 0.22
/** Elle change de route entre ces deux angles, de pas du tout à tout à fait, en radians. Plus loin que le dernier, elle repart en arrière. */
const [VIRE, REPART] = [[0.2, 0.85], 1.9] as const

/** Toutes ses figures. Le jeu a les miroirs. */
export const LES_FIGURES: readonly string[] = [...['Bond', 'Culbute', 'Toupie', 'Virage', 'Volte', 'Renversee', 'Relancee', 'Saut de mains', 'Roue'].flatMap((nom) => [nom, cote(nom, true)]), 'Fusee']

/** `duree` : combien dure son vol, en secondes. `tourne` : de combien l'explosion la fait tourner, en radians, positif vers sa gauche. `droite` : tout droit, c'est la jambe droite qui passera devant. `suivie` : une autre explosion l'attend au bout. `pente` : celle de sa route, en radians. */
export function jetee(duree: number, tourne: number, droite: boolean, suivie = false, pente = 0): Figure {
  // Sa jambe du dedans mène le virage.
  const miroir = Math.abs(tourne) > VIRE[0] ? tourne < 0 : droite
  if (Math.abs(tourne) > REPART) return { nom: cote('Volte', miroir), virage: cote('Virage', miroir), part: 0 }
  const virage = cote('Virage', miroir)
  if (suivie) return { nom: cote('Renversee', miroir), virage, part: 0 }
  const part = palier(...VIRE, Math.abs(tourne))
  if (duree < COURT) return { nom: cote('Bond', miroir), virage, part }
  // Quand elle change de route, elle roule vers là où elle va.
  if (part < 0.5 && Math.abs(pente) > EN_PENTE) return { nom: cote('Culbute', miroir), virage, part: 0, salto: 1 }
  return { nom: cote('Toupie', miroir), virage, part: part * 0.6, vrille: miroir ? -1 : 1 }
}

/** Une autre explosion va la relancer : la tête en bas, ses deux paumes vers ce qu'elle quitte. Vraiment ailleurs, sur celle du dehors. */
export function relance(tourne: number, droite: boolean): Figure {
  const virage = cote('Virage', tourne < 0)
  return { nom: Math.abs(tourne) > VIRE[1] ? virage : cote('Relancee', droite), virage, part: 0, vrille: (Math.abs(tourne) > VIRE[1] ? tourne < 0 : droite) ? -1 : 1 }
}

/** Les mains posées sur le bord, elle passe par-dessus. Pour repartir de côté, elle roule autour d'elles. */
export function rebond(tourne: number, droite: boolean): Figure {
  const nom = Math.abs(tourne) > VIRE[1] ? cote('Roue', tourne < 0) : cote('Saut de mains', droite)
  return { nom, virage: nom, part: 0 }
}

/** Son super saut : toute droite, vers le ciel. */
export const FUSEE: Figure = { nom: 'Fusee', virage: 'Fusee', part: 0 }
