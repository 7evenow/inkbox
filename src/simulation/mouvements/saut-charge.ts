import { accroupi } from './accroupi'
import { surPlace } from './au-sol'
import type { Mouvement } from './contrat'
import { decoller, monter, peutSauter } from './en-lair'

/** À partir de cette force ramassée, c'est un super saut. */
const SUPER = 0.7
/** Vers une direction, il quitte le sol à cette part de sa vitesse de croisière. */
const DEPART = 0.5

/** À l'arrêt, il saute quand Espace est lâché. Plus Espace est resté appuyé, plus il monte. */
export const sautCharge: Mouvement = {
  nom: 'saut chargé',
  vol: true,

  peutCommencer: (jeu) =>
    !jeu.ordres.sautGarde && !jeu.pouvoirs.retientLeSaut(jeu) && (jeu.mouvement === accroupi.nom || (surPlace(jeu) && peutSauter(jeu))),

  commencer(jeu) {
    const { corps, ordres, reglages } = jeu
    const charge = jeu.precedent === accroupi.nom ? jeu.charge : 0
    jeu.bonds = 0
    if (ordres.force > 0) corps.filer(Math.atan2(ordres.x, ordres.z), reglages.course.croisiere * DEPART * ordres.force)
    decoller(jeu, reglages.saut.impulsion + reglages.saut.superSaut * charge, charge > SUPER ? 'super' : 'simple')
  },

  // Espace est déjà lâché : la hauteur est choisie, il va jusqu'au bout.
  avancer: (jeu, dt) => monter(jeu, dt, true),
}
