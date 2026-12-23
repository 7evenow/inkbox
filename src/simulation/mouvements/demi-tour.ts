import { angleCourt } from '../../commun/maths'
import type { Jeu } from '../jeu'
import { freiner, PETITE_VITESSE, pivoter, suivreLeSol } from './au-sol'
import type { Mouvement } from './contrat'

/** Il ne freine plus si la demande revient à moins de cet angle de sa course, en degrés. */
const RENONCE = 90
/** Il commence à se retourner un peu avant l'arrêt, en secondes. */
const ANTICIPATION = 0.06

/** Repartir dans l'autre sens : il freine sur sa lancée, se retourne, et la course reprend. */
export const demiTour: Mouvement = {
  nom: 'demi-tour',

  peutCommencer: (jeu) =>
    jeu.corps.auSol && jeu.corps.vitesse > PETITE_VITESSE && ecartDemande(jeu) > jeu.reglages.course.angleDemiTour,

  commencer() {},

  avancer(jeu, dt) {
    const { corps, ordres } = jeu
    const force = jeu.reglages.course.demiTour
    freiner(jeu, force, dt)
    const fini = corps.vitesse === 0 || ecartDemande(jeu) < RENONCE
    if (!fini && corps.vitesse < force * ANTICIPATION) pivoter(jeu, Math.atan2(ordres.x, ordres.z), dt)
    return suivreLeSol(jeu, dt) ?? (fini ? 'course' : null)
  },
}

/** L'angle entre sa course et la direction demandée, en degrés. 0 quand rien n'est demandé. */
function ecartDemande({ corps, ordres }: Jeu): number {
  if (ordres.force === 0) return 0
  const ecart = angleCourt(Math.atan2(ordres.x, ordres.z) - Math.atan2(corps.vx, corps.vz))
  return (Math.abs(ecart) * 180) / Math.PI
}
