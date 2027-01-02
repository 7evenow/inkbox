import type { Jeu } from '../jeu'
import { freiner, relancer, suivreLeSol, veutRebrousser, virer } from './au-sol'
import type { Mouvement } from './contrat'
import { VITESSE_DE_GLISSE } from './glissade'

/** Il faut un peu d'élan pour rouler. */
const VITESSE_MIN = 3.2
/** Une roulade avance au moins à cette vitesse. */
const ALLURE = 7
/** Il peut encore se diriger en roulant, en degrés par seconde. */
const VIRAGE = 200
/** S'il ne veut plus avancer, il s'arrête au bout de sa roulade. Son freinage le plus fort, en m/s². */
const FREIN = 35

/** Roulera-t-il en touchant le sol dans `delai` secondes, tombé de cette hauteur ? Avec Ctrl, il glisse à la place. */
export function vaRouler(jeu: Jeu, hauteur: number, delai = 0): boolean {
  const { hauteurRoulade, airRoulade } = jeu.reglages.glisse
  const glisse = (jeu.ordres.glisseGarde || jeu.glisseDemandee > delai) && jeu.pouvoirs.peutGlisser(jeu)
  if (glisse || jeu.pouvoirs.resteDebout(jeu) || jeu.corps.vitesse < VITESSE_MIN || veutRebrousser(jeu)) return false
  return hauteur >= hauteurRoulade || jeu.tempsEnLAir + delai >= airRoulade
}

/** Tombé d'assez haut, ou resté longtemps en l'air, il roule tout seul : la chute devient de la vitesse. */
export const roulade: Mouvement = {
  nom: 'roulade',
  bas: true,

  peutCommencer: (jeu) => jeu.vientDeSeRecevoir && vaRouler(jeu, jeu.hauteurDeChute),

  commencer(jeu) {
    const gain = 1 + jeu.reglages.glisse.gainRoulade / 100
    if (jeu.ordres.force > 0) relancer(jeu, Math.max(ALLURE, jeu.corps.vitesse * gain))
    jeu.signaler({ nom: 'roulade' })
  },

  avancer(jeu, dt) {
    const { corps, ordres } = jeu
    const reste = jeu.reglages.glisse.dureeRoulade - jeu.depuisDebut
    if (ordres.force > 0 && !veutRebrousser(jeu)) virer(jeu, VIRAGE, dt)
    else freiner(jeu, Math.min(FREIN, corps.vitesse / Math.max(dt, reste)), dt)
    const suite = suivreLeSol(jeu, dt)
    if (suite || reste > 0) return suite
    // Ctrl pressé entre-temps, ou un plafond trop bas : il continue en glissant.
    const glisse = ordres.glisseGarde && corps.vitesse >= VITESSE_DE_GLISSE && jeu.pouvoirs.peutGlisser(jeu)
    return glisse || !corps.peutSeRelever(jeu.terrain) ? 'glissade' : 'course'
  },
}
