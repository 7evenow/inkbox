import { suivreLeSol } from '../../../../simulation/mouvements/au-sol'
import type { Mouvement } from '../jeu'

/** Le coup la pousse à cette vitesse, puis elle freine, en m/s et en m/s² : elle est lourde sur ses jambes. */
const [POUSSE, FREIN] = [4.6, 13]
/** Elle reprend la main après ce temps, en secondes. */
export const SONNEE = 0.34

/** Un coup la touche : sa tête part, elle recule d'un pas, et son enchaînement est perdu. */
export const encaisser: Mouvement = {
  nom: 'encaisser',
  tient: true,
  coupe: true,
  intouchable: true,

  peutCommencer: () => false,

  commencer({ corps, pouvoirs, pouvoirs: { combat } }) {
    combat.demande = 0
    combat.recommencer()
    pouvoirs.neRienCharger()
    pouvoirs.propulsionDemandee = 0
    corps.filer(corps.cap + Math.PI, POUSSE)
  },

  avancer(jeu, dt) {
    const { corps } = jeu
    corps.filer(corps.direction, Math.max(0, corps.vitesse - FREIN * dt))
    const tombe = suivreLeSol(jeu, dt)
    if (tombe) return tombe
    return jeu.depuisDebut >= SONNEE ? 'course' : null
  },
}
