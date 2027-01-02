import { borner } from '../../../../commun/maths'
import { suivreLeSol, surPlace } from '../../../../simulation/mouvements/au-sol'
import type { Jeu, Mouvement } from '../jeu'
import { veutEsquiver } from '../esquive-libre'

/** Un appui bref la couvre au moins ce temps-là, en secondes. */
const AU_MOINS = 0.28
/** Sous les coups, elle avance encore là où il pousse, à cette vitesse, et la prend à cette vivacité. Son pas en fait tant par tour. En m/s et en mètres. */
export const AVANCE = 2.6
const [VIVE, FOULEE] = [11, 1.5]
/** Un coup arrêté la repousse à cette vitesse, qui s'use en ce temps-là, et elle ne baisse pas les bras avant. En m/s et en secondes. */
const [RECULE, TIENT_BON] = [3.6, 0.24]
/** Son geste, alors, dure autant : comme « Garde encaisse » dans `garde_et_contres.py`. En secondes. */
export const ENCAISSE = 0.38
/** Le bras de l'autre en revient : il chancelle, et recule à cette vitesse. Tout s'arrête un instant. En m/s et en secondes. */
const [REVIENT, ARRET] = [2.2, 0.05]
/** Il s'arrête sur ses avant-bras : à cette hauteur, et à cette distance devant elle, en mètres. */
const [FRONT, DEVANT] = [1.2, 0.5]
/** Elle fait face à qui se bat avec elle, jusqu'à cette distance, en mètres. */
const AUTOUR = 6.5
/** Sa touche gardée, elle se couvre dès qu'elle court à nouveau. Le reste, elle le finit d'abord. */
const ELLE_COURT = ['course', 'demi-tour']

export interface Garde {
  /** Où en est son pas, de 0 à 1. */
  pas: number
  /** Temps depuis le dernier coup arrêté, en secondes, là où il allait, et de quel côté elle l'a pris. */
  depuisLeChoc: number
  readonly dx: number
  readonly dz: number
  readonly aGauche: boolean
}

/** Il demande autre chose, qui peut partir tout de suite : elle baisse les bras aussitôt. Ses coups, ses esquives et ses explosions, eux, passent devant d'eux-mêmes. */
function passeAAutreChose(jeu: Jeu): boolean {
  const { ordres, pouvoirs } = jeu
  return jeu.sautDemande > 0 || pouvoirs.seCharge || (ordres.sautGarde && surPlace(jeu)) || veutEsquiver(jeu)
}

/** La touche du contre, sans personne à contrer : elle rentre la tête, et avance sous les coups tant qu'elle est gardée. Ils s'arrêtent sur ses avant-bras. */
export const garde: Mouvement = {
  nom: 'garde',

  peutCommencer(jeu) {
    const { corps, terrain, pouvoirs: { combat, gardes } } = jeu
    if (!corps.auSol || jeu.tient || !corps.peutSeRelever(terrain) || passeAAutreChose(jeu)) return false
    return combat.seCouvre || (gardes.contre && !gardes.charge && ELLE_COURT.includes(jeu.mouvement))
  },

  commencer(jeu) {
    const { pouvoirs, pouvoirs: { combat } } = jeu
    pouvoirs.neRienCharger()
    jeu.verrou = 0
    combat.garde = { pas: 0, depuisLeChoc: Infinity, dx: 0, dz: 0, aGauche: false }
  },

  finir({ pouvoirs: { combat } }) {
    combat.garde = null
  },

  avancer(jeu, dt) {
    const { corps, ordres, adversaires: { menace }, pouvoirs: { combat, gardes, volNeuf } } = jeu
    const tenue = combat.garde!
    tenue.depuisLeChoc += dt
    const choc = 1 - borner(tenue.depuisLeChoc / TIENT_BON, 0, 1)
    if (choc > 0) corps.filer(Math.atan2(tenue.dx, tenue.dz), RECULE * choc)
    else {
      const part = 1 - Math.exp(-VIVE * dt)
      corps.vx += (ordres.x * ordres.force * AVANCE - corps.vx) * part
      corps.vz += (ordres.z * ordres.force * AVANCE - corps.vz) * part
    }
    const tombe = suivreLeSol(jeu, dt)
    if (tombe) return tombe
    if (passeAAutreChose(jeu) || volNeuf) return 'course'
    // Tant qu'on ne l'attaque pas, elle regarde là où elle va.
    const lui = menace.attaquant ?? (ordres.force > 0 ? null : menace.plusProche(jeu, AUTOUR))
    if (lui) jeu.tournerVers(lui.x - corps.x, lui.z - corps.z, dt)
    else if (ordres.force > 0) jeu.tournerVers(ordres.x, ordres.z, dt)
    const recule = corps.vx * Math.sin(corps.cap) + corps.vz * Math.cos(corps.cap) < 0
    tenue.pas = (tenue.pas + ((recule ? -1 : 1) * corps.vitesse * dt) / FOULEE + 1) % 1
    return gardes.contre || jeu.depuisDebut < AU_MOINS || choc > 0 ? null : 'course'
  },
}

/** Le coup s'arrête sur elle : elle recule à peine, son enchaînement continue, et c'est l'autre qui chancelle. `dx`, `dz` : là où va le coup. */
export function arreter(jeu: Jeu, dx: number, dz: number): void {
  const { corps, adversaires, pouvoirs: { combat } } = jeu
  const { pas, aGauche } = combat.garde!
  combat.garde = { pas, depuisLeChoc: 0, dx, dz, aGauche: !aGauche }
  combat.tenirLaSuite()
  corps.cap = Math.atan2(-dx, -dz)
  adversaires.mannequins.find(({ tape }) => tape)?.bousculer('secousse', aGauche, REVIENT, -dx, -dz, ARRET)
  jeu.signaler({ nom: 'bloqué', x: corps.x - dx * DEVANT, y: corps.y + FRONT, z: corps.z - dz * DEVANT, dx, dz })
}
