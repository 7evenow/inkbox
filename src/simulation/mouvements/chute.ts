import type { Mouvement } from './contrat'
import { dirigerEnLair, seRecevoir } from './en-lair'

/** Tomber, après un saut ou en quittant un bord. */
export const chute: Mouvement = {
  nom: 'chute',
  vol: true,

  peutCommencer: (jeu) => !jeu.corps.auSol,

  commencer() {},

  avancer(jeu, dt) {
    const regles = jeu.reglages.saut
    dirigerEnLair(jeu, dt)
    const choc = jeu.corps.voler(jeu.terrain, jeu.pouvoirs.pesanteur(jeu, regles.chute), jeu.pouvoirs.chuteAuPlus(jeu), dt)
    return choc === null ? null : seRecevoir(jeu, choc)
  },
}
