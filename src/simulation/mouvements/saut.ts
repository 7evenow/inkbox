import type { Jeu } from '../jeu'
import { relancer, surPlace } from './au-sol'
import type { Mouvement } from './contrat'
import { decoller, monter, peutSauter } from './en-lair'

/** Un bond s'enchaîne après une vraie chute, et presque à pleine course. */
const CHOC_MIN = 3
const ALLURE_MIN = 0.9

/** Espace en courant : un saut, plus haut s'il reste appuyé. Dès la réception, un bond plus rapide. */
export const saut: Mouvement = {
  nom: 'saut',
  vol: true,

  // À l'arrêt, le saut chargé s'en occupe.
  peutCommencer: (jeu) => peutSauter(jeu) && !surPlace(jeu),

  commencer(jeu) {
    const regles = jeu.reglages.saut
    jeu.bonds = enchaine(jeu) ? jeu.bonds + 1 : 0
    if (jeu.bonds > 0) {
      relancer(jeu, jeu.corps.vitesse * (1 + regles.bond / 100))
      jeu.elan = 1
    }
    decoller(jeu, regles.impulsion, 'simple')
  },

  avancer: (jeu, dt) => monter(jeu, dt, jeu.ordres.sautGarde),
}

function enchaine({ corps, choc, depuisReception, reglages }: Jeu): boolean {
  return depuisReception < reglages.saut.delaiBond && choc > CHOC_MIN && corps.vitesse > reglages.course.croisiere * ALLURE_MIN
}
