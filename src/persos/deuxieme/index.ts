import type { FicheDePerso } from '../contrat'
import { PresenceDuDeuxieme } from './affichage/presence'
import { TEINTES } from './teintes'

/** Le deuxième perso. Elle n'a encore que la base : ni pouvoir, ni arme, ni touche, ni son, ni HUD à elle. */
export const deuxieme: FicheDePerso = {
  nom: 'Le nouveau',
  apparence: { modele: () => import('./deuxieme.glb?inline'), teintes: TEINTES, trait: 'sur sombre' },
  presence: (outils) => new PresenceDuDeuxieme(outils),
}
