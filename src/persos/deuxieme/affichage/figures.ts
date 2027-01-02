import { cote } from '../../../affichage/animations'
import { palier } from '../../../commun/maths'
import type { GenreDeRenvoi, Renvoi } from '../simulation/renvois'

/**
 * Comment une explosion la jette. Rien n'est tiré au sort : c'est la poussée qui choisit, et elle se laisse emporter.
 * Vers le haut ou vers le bas, le souffle est sous elle : un salto. À plat, une main pousse plus que l'autre : une vrille autour de sa route.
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
/** Ce qui fait un départ vers le haut ou vers le bas, et la pente de ceux qui sont dessinés à plat, en radians. Plus vite que le dernier, elle courait, en m/s. */
const [TRES_HAUT, PLUS_BAS, A_PLAT, COURAIT] = [0.75, -0.35, 0.2, 2.5]
/** Un tour entier par-dessus elle-même lui demande ce temps-là : vers un bord tout proche, elle doit voir où elle va. */
const UN_TOUR = 0.6
/** Sa route monte ou descend d'au moins ça, en radians : le souffle, sous elle, la fait passer par-dessus elle-même. À plat, il la fait rouler. */
const EN_PENTE = 0.22
/** Elle change de route entre ces deux angles, de pas du tout à tout à fait, en radians. Plus loin que le dernier, elle repart en arrière. */
const [VIRE, REPART] = [[0.2, 0.85], 1.9] as const

/** Ce que montre chaque renvoi (`renvois.ts`). */
const SES_RENVOIS: Readonly<Record<GenreDeRenvoi, string>> = { mains: 'Renvoi', pieds: 'Renvoi pieds', main: 'Renvoi main', 'demi-tour': 'Renvoi demi-tour', ciel: 'Renvoi ciel', foulee: 'Renvoi foulee' }
const SES_DEPARTS = ['arret', 'course', 'air', 'haut', 'bas', 'derriere'].map((nom) => `Depart ${nom}`)
/** Leurs noms : ils ont leurs propres doigts. */
export const DU_R1: readonly string[] = [...Object.values(SES_RENVOIS), ...SES_DEPARTS].flatMap((nom) => [nom, cote(nom, true)])
/** Toutes ses figures. Le jeu a les miroirs. */
export const LES_FIGURES: readonly string[] = [...['Bond', 'Culbute', 'Toupie', 'Virage', 'Volte', ...Object.values(SES_RENVOIS), 'Roue', ...SES_DEPARTS].flatMap((nom) => [nom, cote(nom, true)]), 'Fusee']

/** `duree` : combien dure son vol, en secondes. `tourne` : de combien l'explosion la fait tourner, en radians, positif vers sa gauche. `droite` : tout droit, c'est la jambe droite qui passera devant. `pente` : celle de sa route, en radians. */
export function jetee(duree: number, tourne: number, droite: boolean, pente = 0): Figure {
  // Sa jambe du dedans mène le virage.
  const miroir = Math.abs(tourne) > VIRE[0] ? tourne < 0 : droite
  if (Math.abs(tourne) > REPART) return { nom: cote('Volte', miroir), virage: cote('Virage', miroir), part: 0 }
  const virage = cote('Virage', miroir)
  const part = palier(...VIRE, Math.abs(tourne))
  if (duree < COURT) return { nom: cote('Bond', miroir), virage, part }
  // Quand elle change de route, elle roule vers là où elle va.
  if (part < 0.5 && Math.abs(pente) > EN_PENTE && duree < UN_TOUR) return { nom: cote('Bond', miroir), virage, part }
  if (part < 0.5 && Math.abs(pente) > EN_PENTE) return { nom: cote('Culbute', miroir), virage, part: 0, salto: 1 }
  return { nom: cote('Toupie', miroir), virage, part: part * 0.6, vrille: miroir ? -1 : 1 }
}

/** Elle quitte un bord. Dessinés vers sa gauche, sauf le demi-tour. D'une barre, pour repartir de côté, elle roule autour de ses mains. */
export function rebond(tourne: number, droite: boolean, renvoi: Renvoi = { genre: 'mains', aGauche: !droite }): Figure {
  const nom = renvoi.genre !== 'mains' ? cote(SES_RENVOIS[renvoi.genre], renvoi.aGauche === (renvoi.genre === 'demi-tour')) : Math.abs(tourne) > VIRE[1] ? cote('Roue', tourne < 0) : cote('Renvoi', droite)
  return { nom, virage: nom, part: 0 }
}

/** Comment elle part, selon ce qu'elle faisait et où elle va. `tourne` : de combien elle change de route. `pente` : celle de sa route. En radians. */
export function depart(auSol: boolean, vitesse: number, tourne: number, pente: number, droite: boolean): { readonly nom: string; readonly pente: number } {
  // Dessiné vers sa droite : en miroir, vers sa gauche.
  if (Math.abs(tourne) > REPART) return { nom: cote('Depart derriere', tourne > 0), pente: A_PLAT }
  if (pente > TRES_HAUT) return { nom: cote('Depart haut', droite), pente: 1 }
  if (pente < PLUS_BAS) return { nom: cote('Depart bas', droite), pente: -1.05 }
  return { nom: cote(!auSol ? 'Depart air' : vitesse > COURAIT ? 'Depart course' : 'Depart arret', droite), pente: A_PLAT }
}

/** Son super saut : toute droite, vers le ciel. */
export const FUSEE: Figure = { nom: 'Fusee', virage: 'Fusee', part: 0 }
