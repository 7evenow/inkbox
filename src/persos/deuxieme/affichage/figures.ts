import { cote } from '../../../affichage/animations'
import { palier } from '../../../commun/maths'

/**
 * Comment une explosion la jette. Rien n'est tiré au sort, et rien n'est là pour faire joli : c'est la poussée qui choisit, et elle se laisse emporter.
 * Tout droit, elle part la poitrine en avant et ses jambes la rattrapent. De loin, la première explosion la renverse, et la seconde finit son tour.
 * Elle change de route : une main pousse, et tout son corps vire autour.
 * Elle repart en arrière : le souffle l'emporte à reculons, et elle se retourne.
 */
export interface Figure {
  readonly nom: string
  /** La même, où une seule main pousse, et la part que celle-ci prend dans sa pose, de 0 à 1. */
  readonly virage: string
  readonly part: number
}

/** Un vol plus court que ça, en secondes : une grande enjambée suffit. */
const COURT = 0.5
/** Elle change de route entre ces deux angles, de pas du tout à tout à fait, en radians. Plus loin que le dernier, elle repart en arrière. */
const [VIRE, REPART] = [[0.2, 0.85], 1.9] as const

/** Toutes ses figures. Le jeu a les miroirs. */
export const LES_FIGURES: readonly string[] = [...['Jetee', 'Bond', 'Virage', 'Volte', 'Renversee', 'Relancee', 'Saut de mains', 'Roue'].flatMap((nom) => [nom, cote(nom, true)]), 'Fusee']

/** `duree` : combien dure son vol, en secondes. `tourne` : de combien l'explosion la fait tourner, en radians, positif vers sa gauche. `droite` : tout droit, c'est la jambe droite qui passera devant. `suivie` : une autre explosion l'attend au bout. */
export function jetee(duree: number, tourne: number, droite: boolean, suivie = false): Figure {
  // Sa jambe du dedans mène le virage.
  const miroir = Math.abs(tourne) > VIRE[0] ? tourne < 0 : droite
  if (Math.abs(tourne) > REPART) return { nom: cote('Volte', miroir), virage: cote('Virage', miroir), part: 0 }
  return { nom: cote(suivie ? 'Renversee' : duree < COURT ? 'Bond' : 'Jetee', miroir), virage: cote('Virage', miroir), part: suivie ? 0 : palier(...VIRE, Math.abs(tourne)) }
}

/** Une autre explosion va la relancer : la tête en bas, ses deux paumes vers ce qu'elle quitte. Vraiment ailleurs, sur celle du dehors. */
export function relance(tourne: number, droite: boolean): Figure {
  const virage = cote('Virage', tourne < 0)
  return { nom: Math.abs(tourne) > VIRE[1] ? virage : cote('Relancee', droite), virage, part: 0 }
}

/** Les mains posées sur le bord, elle passe par-dessus. Pour repartir de côté, elle roule autour d'elles. */
export function rebond(tourne: number, droite: boolean): Figure {
  const nom = Math.abs(tourne) > VIRE[1] ? cote('Roue', tourne < 0) : cote('Saut de mains', droite)
  return { nom, virage: nom, part: 0 }
}

/** Son super saut : toute droite, vers le ciel. */
export const FUSEE: Figure = { nom: 'Fusee', virage: 'Fusee', part: 0 }
