import type { Jeu } from '../jeu'
import { relancer, suivreLeSol, virer } from './au-sol'
import type { Mouvement } from './contrat'

/** Il faut un peu d'élan pour rouler, et tomber d'assez haut. */
const VITESSE_MIN = 3.2
const CHOC_MIN = 6.5
/** Une roulade avance au moins à cette vitesse. */
const ALLURE = 7
/** Il peut encore se diriger en roulant, en degrés par seconde. */
const VIRAGE = 200

/** Roulera-t-il en touchant le sol à cette vitesse, dans `delai` secondes ? */
export function vaRouler({ corps, ordres, glisseDemandee, reglages }: Jeu, choc: number, delai = 0): boolean {
  if (corps.vitesse < VITESSE_MIN) return false
  const voulue = glisseDemandee > delai || ordres.glisseGarde
  return choc > reglages.glisse.chocRoulade || (voulue && choc > CHOC_MIN)
}

/** Maj juste avant le sol : la chute devient de la vitesse. Tombé de très haut, il roule tout seul. */
export const roulade: Mouvement = {
  nom: 'roulade',
  bas: true,

  peutCommencer: (jeu) => jeu.vientDeSeRecevoir && vaRouler(jeu, jeu.choc),

  commencer(jeu) {
    const nette = jeu.glisseDemandee > 0
    const gain = nette ? jeu.reglages.glisse.gainRoulade / 100 : 0
    relancer(jeu, Math.max(ALLURE, jeu.corps.vitesse * (1 + gain)))
    if (nette) jeu.elan = 1
    jeu.glisseDemandee = 0
    jeu.signaler({ nom: 'roulade', nette })
  },

  avancer(jeu, dt) {
    virer(jeu, VIRAGE, dt)
    const suite = suivreLeSol(jeu, dt)
    if (suite || jeu.depuisDebut < jeu.reglages.glisse.dureeRoulade) return suite
    return jeu.corps.peutSeRelever(jeu.terrain) ? 'course' : 'glissade'
  },
}
