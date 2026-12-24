import { MONTEE_EN_ENCRE, suivreLeTrajet } from '../trajet'
import type { Mouvement } from './contrat'
import { tracerLePlongeon } from './obstacles'

/** Il repousse l'obstacle des deux mains : de quoi repartir vers le haut. */
const DETENTE = 4.6

/** Espace juste avant un obstacle : il plonge par-dessus, les deux mains devant, et ressort en l'air. */
export const sautDeChat: Mouvement = {
  nom: 'saut de chat',
  tient: true,
  rend: true,

  peutCommencer: (jeu) => jeu.sautDemande > 0 && jeu.corps.auSol && tracerLePlongeon(jeu) !== null,

  commencer(jeu) {
    jeu.trajet = tracerLePlongeon(jeu)!
    jeu.sautDemande = 0
    jeu.appuiNeuf = false
    jeu.corps.quitterLeSol()
    jeu.signaler({ nom: 'obstacle', genre: 'plongeon' })
  },

  avancer(jeu, dt) {
    const { corps, trajet } = jeu
    if (!suivreLeTrajet(corps, trajet, dt, jeu.liquide ? MONTEE_EN_ENCRE : undefined)) return null
    corps.vy = DETENTE
    return 'envol'
  },
}
