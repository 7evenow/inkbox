import { MONTEE_EN_ENCRE, suivreLeTrajet } from '../trajet'
import type { Mouvement } from './contrat'
import { dirigerEnLair, seRecevoir } from './en-lair'
import { peutEncorePlonger, tracerLaMontee, tracerLeFranchissement } from './obstacles'

/** Tombé plus bas que ça derrière l'obstacle, c'est une chute. */
const GRAND_VIDE = 0.8

/** Un obstacle à mi-hauteur sur sa route : il passe par-dessus sans ralentir. */
export const franchir: Mouvement = {
  nom: 'franchir',
  tient: true,
  rend: true,

  peutCommencer: (jeu) => tracerLeFranchissement(jeu) !== null,

  commencer(jeu) {
    jeu.trajet = tracerLeFranchissement(jeu)!
    jeu.corps.quitterLeSol()
    jeu.signaler({ nom: 'obstacle', genre: 'franchi' })
  },

  avancer(jeu, dt) {
    const { corps, trajet, reglages } = jeu
    if (trajet.fait < trajet.longueur) {
      if (peutEncorePlonger(jeu)) return 'saut de chat'
      jeu.garderLeSaut()
      if (suivreLeTrajet(corps, trajet, dt, jeu.liquide ? MONTEE_EN_ENCRE : undefined)) corps.vy = 0
      return null
    }
    // Derrière, il retombe. Un autre obstacle peut déjà arriver.
    if (tracerLeFranchissement(jeu)) return 'franchir'
    if (tracerLaMontee(jeu)) return 'monter'
    jeu.garderLeSaut()
    dirigerEnLair(jeu, dt)
    const choc = corps.voler(jeu.terrain, reglages.saut.chute, reglages.saut.chuteMax, dt)
    if (choc !== null) return seRecevoir(jeu, choc)
    return corps.y < Math.min(trajet.y, trajet.sommet) - GRAND_VIDE ? 'chute' : null
  },
}
