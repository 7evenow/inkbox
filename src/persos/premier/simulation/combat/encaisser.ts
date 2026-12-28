import { encaisserComme } from '../../../../simulation/mouvements/encaisser'
import type { Jeu } from '../jeu'

/** Un petit coup le retient ce temps-là, en secondes. */
const DEBOUT = 0.45

/** Un coup l'a touché : son enchaînement est perdu. `Premier.encaisser` le prépare, et `simulation/mouvements/encaisser.ts` le mène. */
export const encaisser = encaisserComme<Jeu>(
  (jeu) => jeu.pouvoirs.encaissement,
  (jeu) => {
    jeu.elan = jeu.bonds = jeu.verrou = 0
    jeu.pouvoirs.combat.demande = 0
    jeu.pouvoirs.combat.enchainement.depuis = Infinity
  },
  DEBOUT,
)
