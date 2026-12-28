import type { FicheDePerso } from '../contrat'
import { EffetsDeSceneDuPremier } from './affichage/cinema'
import { CorpsDuPremier } from './affichage/corps'
import { PresenceDuPremier } from './affichage/presence'
import { HudDuPremier } from './interface/hud'
import { FICHES_DU_PREMIER } from './reglages'
import type { Jeu } from './simulation/jeu'
import { Premier } from './simulation/premier'
import { TEINTES } from './teintes'
import { TOUCHES } from './touches'

/** Le premier perso : l'encre, le dash, le fouet, le rail, la lame et les tentacules, le corps à corps, les finishers, son territoire. */
export const premier: FicheDePerso<Jeu, PresenceDuPremier, typeof FICHES_DU_PREMIER> = {
  nom: 'Le premier',
  resume: 'L’encre : dash, fouet, rail, lame et tentacules.',
  apparence: { modele: () => import('./premier.glb?inline'), teintes: TEINTES },
  figurant(moule) {
    const corps = new CorpsDuPremier(moule)
    return { corps, effets: (outils) => new EffetsDeSceneDuPremier(outils, corps) }
  },
  reglages: FICHES_DU_PREMIER,
  touches: TOUCHES,
  pouvoirs: (reglages) => new Premier(reglages),
  presence: (outils) => new PresenceDuPremier(outils),
  hud: (presence, racine) => new HudDuPremier(presence, racine),
}
