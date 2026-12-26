import { glissade } from '../../../../simulation/mouvements/glissade'
import type { Jeu } from '../jeu'

/** Elle esquive en glissant là où il pousse, à cette vitesse, en m/s. */
const ESQUIVE = 8.4

export const veutEsquiver = ({ corps, ordres, glisseDemandee }: Jeu): boolean => corps.auSol && glisseDemandee > 0 && ordres.force > 0

/** Rend le mouvement qui suit. */
export function esquiver({ corps, ordres }: Jeu): string {
  corps.filer(Math.atan2(ordres.x, ordres.z), ESQUIVE)
  return glissade.nom
}
