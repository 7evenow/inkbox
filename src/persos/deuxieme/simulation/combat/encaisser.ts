import { encaisserComme } from '../../../../simulation/mouvements/encaisser'
import type { Jeu } from '../jeu'

/** Un petit coup la retient ce temps-là, en secondes. */
const DEBOUT = 0.38

/** Un coup la touche : son enchaînement est perdu. `Deuxieme.encaisser` le prépare, et `simulation/mouvements/encaisser.ts` le mène. */
export const encaisser = encaisserComme<Jeu>(
  (jeu) => jeu.pouvoirs.encaissement,
  ({ pouvoirs, pouvoirs: { combat } }) => {
    combat.demande = 0
    combat.recommencer()
    pouvoirs.neRienCharger()
    pouvoirs.propulsionDemandee = 0
  },
  DEBOUT,
)
