import type { Mouvement } from './contrat'
import { monter } from './en-lair'

/** Il vient d'être lancé, par une barre, un poteau ou un obstacle repoussé des mains. */
export const envol: Mouvement = {
  nom: 'envol',
  peutCommencer: () => false,
  commencer() {},
  avancer: (jeu, dt) => monter(jeu, dt, true),
}
