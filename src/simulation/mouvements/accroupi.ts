import { palier } from '../../commun/maths'
import { freiner, pivoter, suivreLeSol, surPlace } from './au-sol'
import type { Mouvement } from './contrat'

/** Resté appuyé depuis le saut d'avant, Espace ne compte qu'après ce temps au sol : le relâcher en retombant ne fait rien. */
const REPIT = 0.3

/** Espace gardé à l'arrêt : il se ramasse et sa force monte. Dès qu'Espace est lâché, le saut chargé prend la suite. */
export const accroupi: Mouvement = {
  nom: 'accroupi',
  bas: true,

  peutCommencer: (jeu) =>
    jeu.ordres.sautGarde &&
    (jeu.appuiNeuf || jeu.depuisReception > REPIT) &&
    surPlace(jeu) &&
    jeu.corps.peutSeRelever(jeu.terrain),

  commencer(jeu) {
    jeu.charge = 0
  },

  avancer(jeu, dt) {
    const { ordres, reglages } = jeu
    freiner(jeu, reglages.course.freinage, dt)
    // Une direction ne le fait pas partir : elle dit vers où il va sauter.
    if (ordres.force > 0) pivoter(jeu, Math.atan2(ordres.x, ordres.z), dt)
    jeu.charge = palier(0, reglages.saut.charge, jeu.depuisDebut)
    return suivreLeSol(jeu, dt)
  },
}
