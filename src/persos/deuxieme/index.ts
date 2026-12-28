import { Orage } from './affichage/orage'
import type { FicheDePerso } from '../contrat'
import { PresenceDuDeuxieme } from './affichage/presence'
import { HudDuDeuxieme } from './interface/hud'
import { FICHES_DU_DEUXIEME } from './reglages'
import { Deuxieme } from './simulation/deuxieme'
import type { Jeu } from './simulation/jeu'
import { TEINTES } from './teintes'
import { TOUCHES } from './touches'

/** Le deuxième perso : les explosions. Celles qui la déplacent, la propulsion, la charge, le vol et le super saut, et son corps à corps, aux poings et aux pieds. */
export const deuxieme: FicheDePerso<Jeu, PresenceDuDeuxieme, typeof FICHES_DU_DEUXIEME> = {
  nom: 'Le nouveau',
  resume: 'Les explosions : propulsion, vol, poings et pieds.',
  apparence: { modele: () => import('./deuxieme.glb?inline'), teintes: TEINTES, trait: 'sur sombre' },
  reglages: FICHES_DU_DEUXIEME,
  touches: TOUCHES,
  pouvoirs: (reglages) => new Deuxieme(reglages),
  presence: (outils) => new PresenceDuDeuxieme(outils),
  duel: (partie, rival, x, z, calme) => new Orage(partie, rival, x, z, calme),
  hud: (presence, racine) => new HudDuDeuxieme(presence, racine),
}
