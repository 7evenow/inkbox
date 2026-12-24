import { RAYON_PIEDS } from '../corps'
import { MONTEE_EN_ENCRE, suivreLeTrajet } from '../trajet'
import type { Mouvement } from './contrat'
import { peutEncorePlonger, tracerLaMontee } from './obstacles'

/** Un obstacle à mi-hauteur, trop épais pour passer par-dessus : il bondit dessus et continue de courir. */
export const monter: Mouvement = {
  nom: 'monter',
  tient: true,
  rend: true,

  peutCommencer: (jeu) => !(jeu.corps.auSol && jeu.sautDemande > 0) && tracerLaMontee(jeu) !== null,

  commencer(jeu) {
    jeu.trajet = tracerLaMontee(jeu)!
    jeu.corps.quitterLeSol()
    jeu.signaler({ nom: 'obstacle', genre: 'monte' })
  },

  avancer(jeu, dt) {
    const { corps, terrain, trajet } = jeu
    if (peutEncorePlonger(jeu)) return 'saut de chat'
    jeu.garderLeSaut()
    if (!suivreLeTrajet(corps, trajet, dt, jeu.liquide ? MONTEE_EN_ENCRE : undefined)) return null
    const sol = terrain.sol(corps.x, corps.z, RAYON_PIEDS, corps.y + 0.25)
    if (!sol || sol.hauteur < corps.y - 0.25) return 'chute'
    corps.prendrePied(sol)
    return 'course'
  },
}
