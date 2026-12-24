import type { Jeu } from '../jeu'
import { freiner, suivreLeSol, virer } from './au-sol'
import type { Mouvement } from './contrat'

/** L'éclatement lui coupe son élan : il garde au plus cette part de sa vitesse, puis freine jusqu'à celle qui lui reste, en m/s². */
const [GARDE, FREIN] = [0.6, 30]
/** Il se dirige encore, en degrés par seconde. */
const VIRAGE = 240
/** Un second saut fait juste avant le sol le sauve : son choc est bien plus faible que celui d'une chute libre de cette hauteur. */
const VRAIE_CHUTE = 0.85

/** Ses jambes casseront-elles, tombé de cette hauteur et à cette vitesse ? En encre, il ne risque rien. */
export function vaCasser({ ordres, reglages }: Jeu, hauteur: number, choc: number): boolean {
  const { saut, chute } = reglages
  if (chute.duree <= 0 || ordres.encreGardee || hauteur < chute.hauteur) return false
  return choc >= VRAIE_CHUTE * Math.min(saut.chuteMax, Math.sqrt(2 * saut.chute * chute.hauteur))
}

/**
 * Tombé de trop haut, ses jambes éclatent en encre. Il continue lentement, le temps qu'elles se refassent.
 * Un pouvoir l'en sort tout de suite ; un saut attend la fin.
 */
export const jambesBrisees: Mouvement = {
  nom: 'jambes brisées',
  tient: true,

  peutCommencer: (jeu) => jeu.vientDeSeRecevoir && vaCasser(jeu, jeu.hauteurDeChute, jeu.choc),

  commencer(jeu) {
    const { corps } = jeu
    jeu.elan = 0
    jeu.bonds = 0
    corps.filer(corps.direction, corps.vitesse * GARDE)
    jeu.signaler({ nom: 'jambes brisées' })
  },

  avancer(jeu, dt) {
    const { corps, ordres } = jeu
    const { allure, duree } = jeu.reglages.chute
    jeu.garderLeSaut()
    const but = allure * ordres.force
    if (corps.vitesse > but) freiner(jeu, Math.min(FREIN, (corps.vitesse - but) / dt), dt)
    else corps.filer(ordres.force > 0 && corps.vitesse < 0.1 ? Math.atan2(ordres.x, ordres.z) : corps.direction, Math.min(but, corps.vitesse + FREIN * dt))
    virer(jeu, VIRAGE, dt)
    return suivreLeSol(jeu, dt) ?? (jeu.depuisDebut >= duree ? 'course' : null)
  },
}
