import { relancer } from './au-sol'
import type { Mouvement } from './contrat'
import { decoller, monter, peutSauter } from './en-lair'
import { glissade } from './glissade'

/** Un appui bref le raccourcit moins qu'un saut ordinaire : c'est la longueur qu'on cherche. */
const COUPE = 0.3

/** Espace pendant une glissade : plus bas, plus tendu, plus rapide. */
export const sautLong: Mouvement = {
  nom: 'saut long',

  peutCommencer(jeu) {
    // S'il vient de glisser dans le vide, un appui un peu trop tard compte quand même.
    const enGlissade = jeu.mouvement === glissade.nom || (!jeu.corps.auSol && jeu.precedent === glissade.nom)
    return enGlissade && peutSauter(jeu)
  },

  commencer(jeu) {
    const { corps, reglages } = jeu
    jeu.bonds = 0
    jeu.elan = 1
    relancer(jeu, corps.vitesse + reglages.glisse.elanLong)
    decoller(jeu, reglages.glisse.sautLong, 'long')
  },

  avancer: (jeu, dt) => monter(jeu, dt, jeu.reglages.saut.appuiCourt * COUPE),
}
