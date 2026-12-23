import type { Jeu } from '../jeu'
import { relancer } from './au-sol'
import type { Mouvement } from './contrat'
import { decoller, monter, peutSauter } from './en-lair'

/** À partir de cette force ramassée, c'est un super saut. */
const SUPER = 0.7
/** Un bond s'enchaîne après une vraie chute, et presque à pleine course. */
const CHOC_MIN = 3
const ALLURE_MIN = 0.9

/** Espace : un saut. Dès la réception, un bond plus rapide. Après s'être accroupi, un super saut. */
export const saut: Mouvement = {
  nom: 'saut',

  peutCommencer: peutSauter,

  commencer(jeu) {
    const { corps, reglages } = jeu
    const regles = reglages.saut
    jeu.bonds = enchaine(jeu) ? jeu.bonds + 1 : 0
    if (jeu.bonds > 0) {
      relancer(jeu, corps.vitesse * (1 + regles.bond / 100))
      jeu.elan = 1
    }
    const charge = jeu.temps < jeu.finDeCharge ? jeu.charge : 0
    jeu.charge = 0
    decoller(jeu, regles.impulsion + regles.superSaut * charge, charge > SUPER ? 'super' : 'simple')
  },

  avancer: monter,
}

function enchaine({ corps, choc, depuisReception, reglages }: Jeu): boolean {
  return depuisReception < reglages.saut.delaiBond && choc > CHOC_MIN && corps.vitesse > reglages.course.croisiere * ALLURE_MIN
}
