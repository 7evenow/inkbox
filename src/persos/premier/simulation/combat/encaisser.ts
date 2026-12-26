import { suivreLeSol } from '../../../../simulation/mouvements/au-sol'
import type { Mouvement } from '../jeu'

/** Le coup le pousse à cette vitesse, puis il freine, en m/s et en m/s². */
const [POUSSE, FREIN] = [6.5, 15]
/** Il reprend la main après ce temps, en secondes. */
export const SONNE = 0.42

/** Un coup l'a touché : il recule, plié, et son enchaînement est perdu. `Premier.encaisser` le commence. */
export const encaisser: Mouvement = {
  nom: 'encaisser',
  tient: true,
  coupe: true,
  sec: true,
  intouchable: true,

  peutCommencer: () => false,

  commencer(jeu) {
    jeu.elan = jeu.bonds = jeu.verrou = 0
    jeu.pouvoirs.combat.demande = 0
    jeu.pouvoirs.combat.enchainement.depuis = Infinity
    jeu.corps.filer(jeu.corps.cap + Math.PI, POUSSE)
  },

  avancer(jeu, dt) {
    const { corps } = jeu
    corps.filer(corps.direction, Math.max(0, corps.vitesse - FREIN * dt))
    return suivreLeSol(jeu, dt) ?? (jeu.depuisDebut >= SONNE ? 'course' : null)
  },
}
