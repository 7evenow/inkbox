import { suivreLeSol, surPlace } from '../../../../simulation/mouvements/au-sol'
import type { Jeu, Mouvement } from '../jeu'
import { chercherUnBord } from '../pouvoirs/bord'
import { chercherQuelquUn } from './attraper'
import type { Forme } from './formes'
import { frapper } from './lasso'

/** Un appui bref le couvre au moins ce temps-là, en secondes. */
const AU_MOINS = 0.28
/** Il se plante sur ses pieds, à cette vivacité : son élan le fait glisser un peu. */
const S_ARRETE = 9
/** Un coup arrêté le fait reculer à cette vitesse, en m/s, et il ne baisse pas les bras avant ce temps, en secondes. */
const [RECULE, TIENT_BON] = [3.6, 0.22]
/** Il fait face à qui se bat avec lui, jusqu'à cette distance, en mètres. */
const AUTOUR = 6.5
/** Sa touche gardée, il se couvre dès qu'il court à nouveau. Le reste, il le finit d'abord. */
const IL_COURT = ['course', 'demi-tour']

export interface Garde {
  forme: Forme
  /** Temps depuis le dernier coup arrêté, en secondes. */
  depuisLeChoc: number
}
export const sansGarde = (): Garde => ({ forme: 'normale', depuisLeChoc: Infinity })

/** Il demande autre chose, qui peut partir tout de suite : sa garde s'ouvre aussitôt. */
function passeAAutreChose(jeu: Jeu): boolean {
  const { ordres } = jeu
  const { combat, encre, gardes } = jeu.pouvoirs
  if (combat.demande > 0 || jeu.sautDemande > 0 || (ordres.sautGarde && surPlace(jeu))) return true
  if (jeu.pouvoirs.railDemande > 0 && gardes.rail && encre.gouttes >= 1) return true
  return jeu.pouvoirs.fouetDemande > 0 && !jeu.lache && (chercherQuelquUn(jeu) !== null || chercherUnBord(jeu) !== null)
}

/** La touche du contre, sans personne à contrer : il se couvre, tant qu'elle est gardée. Les coups s'arrêtent sur ses bras, sa lame ou ses tentacules. */
export const garde: Mouvement = {
  nom: 'garde',
  coupe: true,
  sec: true,

  peutCommencer(jeu) {
    const { corps, terrain, adversaires } = jeu
    const { combat, gardes } = jeu.pouvoirs
    if (!corps.auSol || !corps.peutSeRelever(terrain) || passeAAutreChose(jeu)) return false
    if (!combat.seCouvre) return gardes.contre && IL_COURT.includes(jeu.mouvement)
    // Un enchaînement ne s'arrête que si un coup arrive.
    return !jeu.tient || (jeu.mouvement === 'coup' && adversaires.menace.attaquant !== null)
  },

  commencer(jeu) {
    const { combat } = jeu.pouvoirs
    if (combat.style === 'normale') combat.formes.rentrer(jeu, true)
    else combat.formes.sortir(jeu, true)
    combat.garde = { ...sansGarde(), forme: combat.formes.actuelle }
    jeu.verrou = 0
  },

  avancer(jeu, dt) {
    const { corps, ordres, adversaires } = jeu
    const { combat, gardes } = jeu.pouvoirs
    const { formes, garde: tenue } = combat
    const { menace } = adversaires
    tenue.depuisLeChoc += dt
    corps.filer(corps.direction, corps.vitesse * Math.exp(-S_ARRETE * dt))
    const tombe = suivreLeSol(jeu, dt)
    if (tombe) return tombe
    if (combat.demande > 0) return frapper(jeu)
    if (passeAAutreChose(jeu)) return 'course'
    // Son arme reste sortie tant qu'il se couvre avec, et change aussitôt s'il en change.
    if (formes.actuelle !== 'normale') formes.sortir(jeu, true)
    tenue.forme = formes.actuelle
    const lui = menace.attaquant ?? menace.plusProche(jeu, AUTOUR)
    if (lui) jeu.tournerVers(lui.x - corps.x, lui.z - corps.z, dt)
    else if (ordres.force > 0) jeu.tournerVers(ordres.x, ordres.z, dt)
    return gardes.contre || jeu.depuisDebut < AU_MOINS || tenue.depuisLeChoc < TIENT_BON ? null : 'course'
  },
}

/** Le coup s'arrête sur sa garde : il recule d'un pas, et son enchaînement continue. `dx`, `dz` : là où va le coup. */
export function arreter(jeu: Jeu, dx: number, dz: number): void {
  const { corps } = jeu
  const { combat } = jeu.pouvoirs
  combat.garde.depuisLeChoc = 0
  combat.enchainement.depuis = Math.min(combat.enchainement.depuis, 0)
  corps.cap = Math.atan2(-dx, -dz)
  corps.filer(Math.atan2(dx, dz), RECULE)
  jeu.signaler({ nom: 'bloqué', forme: combat.garde.forme, dx, dz })
}
