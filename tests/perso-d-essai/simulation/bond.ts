import { monter } from '../../../src/simulation/mouvements/en-lair'
import type { Mouvement } from './jeu'

/** Il part droit vers le ciel, d'où qu'il soit : il interrompt même ce qui tient une prise. */
export const bond: Mouvement = {
  nom: 'bond',
  coupe: true,
  vol: true,
  peutCommencer: ({ pouvoirs }) => pouvoirs.demande > 0 && pouvoirs.reste > 0,

  commencer(jeu) {
    const { corps, pouvoirs } = jeu
    pouvoirs.demande = 0
    pouvoirs.reste--
    corps.quitterLeSol()
    corps.vy = pouvoirs.reglages.bond.force
    jeu.signaler({ nom: 'bond' })
  },

  // Une fois en haut, il retombe comme tout le monde.
  avancer: (jeu, dt) => monter(jeu, dt, true),
}
