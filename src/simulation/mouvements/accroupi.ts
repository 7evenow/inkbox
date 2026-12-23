import { approcher } from '../../commun/maths'
import { freiner, suivreLeSol } from './au-sol'
import type { Mouvement } from './contrat'
import { VITESSE_DE_GLISSE } from './glissade'

/** Une fois relevé, il garde sa force ce temps-là : assez pour prendre une direction et sauter. */
const MEMOIRE = 0.2

/** Maj gardé à l'arrêt : il se ramasse, et son prochain saut monte bien plus haut. */
export const accroupi: Mouvement = {
  nom: 'accroupi',
  bas: true,

  peutCommencer: ({ corps, ordres }) =>
    corps.auSol && ordres.glisseGarde && ordres.force === 0 && corps.vitesse < VITESSE_DE_GLISSE,

  commencer(jeu) {
    jeu.charge = 0
  },

  avancer(jeu, dt) {
    const { ordres, reglages } = jeu
    freiner(jeu, reglages.course.freinage, dt)
    jeu.charge = approcher(jeu.charge, 1, dt / reglages.saut.charge)
    jeu.finDeCharge = jeu.temps + MEMOIRE
    const fini = !ordres.glisseGarde || ordres.force > 0
    return suivreLeSol(jeu, dt) ?? (fini ? 'course' : null)
  },
}
