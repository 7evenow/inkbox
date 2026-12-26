import { deuxieme } from '../../src/persos/deuxieme'
import type { FicheDePerso } from '../../src/persos/contrat'
import { PresenceDEssai } from './affichage/presence'
import { HudDEssai } from './interface/hud'
import { FICHES_D_ESSAI } from './reglages'
import type { Jeu } from './simulation/jeu'
import { PouvoirsDEssai } from './simulation/pouvoirs'
import { TOUCHES } from './touches'

/**
 * Le plus petit perso qui ait un peu de tout : un pouvoir, une touche, un réglage, un effet, un bruit, un HUD.
 * Il n'existe que pour les tests, et comme modèle à copier : voir `src/persos/LISEZMOI.md`. Dans le jeu, un perso a son propre corps ; lui en emprunte un.
 */
export const essai: FicheDePerso<Jeu, PresenceDEssai, typeof FICHES_D_ESSAI> = {
  nom: 'L’essai',
  apparence: deuxieme.apparence,
  reglages: FICHES_D_ESSAI,
  touches: TOUCHES,
  pouvoirs: (reglages) => new PouvoirsDEssai(reglages),
  presence: (outils) => new PresenceDEssai(outils),
  hud: (presence, racine) => new HudDEssai(presence, racine),
}
