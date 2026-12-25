import type { Jeu } from '../jeu'
import { suivreLeSol } from '../mouvements/au-sol'
import type { Mouvement } from '../mouvements/contrat'
import type { Forme } from './formes'
import type { Mannequin } from './mannequin'

/** Sa pose dure ce temps-là, comme dans animations_ripostes.py. En secondes. */
export const POSE = 1.3
/** Il s'arrête à cette vivacité, et tourne le dos en nombre de fois son allure habituelle. */
const [S_ARRETE, PIVOT] = [12, 0.7]

export interface Victoire {
  forme: Forme
  lui: Mannequin | null
}

/** Le finisher est fini : il tourne le dos à ce qu'il en reste. Rien ne le retient : pousser le manche ou presser une touche le relance aussitôt. */
export const victoire: Mouvement = {
  nom: 'victoire',
  sec: true,

  peutCommencer: () => false,

  commencer() {},

  avancer(jeu: Jeu, dt) {
    const { combat: { victoire: { lui } }, corps, ordres } = jeu
    corps.filer(corps.direction, corps.vitesse * Math.exp(-S_ARRETE * dt))
    if (lui) jeu.tournerVers(corps.x - lui.x, corps.z - lui.z, dt * PIVOT)
    return suivreLeSol(jeu, dt) ?? (ordres.force > 0 || jeu.depuisDebut >= POSE ? 'course' : null)
  },
}
