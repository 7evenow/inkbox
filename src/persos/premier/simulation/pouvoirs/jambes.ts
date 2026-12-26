import { freiner, suivreLeSol, virer } from '../../../../simulation/mouvements/au-sol'
import type { Jeu, Mouvement } from '../jeu'

/** L'éclatement lui coupe son élan : il garde au plus cette part de sa vitesse, puis freine jusqu'à celle qui lui reste, en m/s². */
const [GARDE, FREIN] = [0.6, 30]
/** Il se dirige encore, en degrés par seconde. */
const VIRAGE = 240

/** Ses jambes casseront-elles, tombé de cette hauteur ? En encre, il ne risque rien. */
export function vaCasser({ pouvoirs: { gardes, reglages: { chute } } }: Jeu, hauteur: number): boolean {
  return chute.duree > 0 && !gardes.encre && hauteur >= chute.hauteur
}

/**
 * Tombé de trop haut, ses jambes éclatent en encre. Il continue lentement, le temps qu'elles se refassent.
 * Un pouvoir l'en sort tout de suite ; un saut attend la fin.
 */
export const jambesBrisees: Mouvement = {
  nom: 'jambes brisées',
  tient: true,

  peutCommencer: (jeu) => jeu.vientDeSeRecevoir && vaCasser(jeu, jeu.hauteurDeChute),

  commencer(jeu) {
    const { corps } = jeu
    jeu.elan = 0
    jeu.bonds = 0
    corps.filer(corps.direction, corps.vitesse * GARDE)
    jeu.signaler({ nom: 'jambes brisées' })
  },

  avancer(jeu, dt) {
    const { corps, ordres } = jeu
    const { allure, duree } = jeu.pouvoirs.reglages.chute
    jeu.garderLeSaut()
    const but = allure * ordres.force
    if (corps.vitesse > but) freiner(jeu, Math.min(FREIN, (corps.vitesse - but) / dt), dt)
    else corps.filer(ordres.force > 0 && corps.vitesse < 0.1 ? Math.atan2(ordres.x, ordres.z) : corps.direction, Math.min(but, corps.vitesse + FREIN * dt))
    virer(jeu, VIRAGE, dt)
    return suivreLeSol(jeu, dt) ?? (jeu.depuisDebut >= duree ? 'course' : null)
  },
}
