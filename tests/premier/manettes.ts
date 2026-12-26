import type { Agir } from '../../src/commandes/commandes'
import { Manette } from '../../src/commandes/manette'
import { reunir } from '../../src/commandes/touches'
import { TOUCHES } from '../../src/persos/premier/touches'

/** Une manette avec les touches du premier perso. */
export function prendre(agir: Agir): Manette {
  const manette = new Manette(agir)
  manette.donner(reunir(TOUCHES))
  return manette
}
