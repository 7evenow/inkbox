import { FICHES_DU_PREMIER } from '../../src/persos/premier/reglages'
import type { Evenement, EvenementDuPremier } from '../../src/persos/premier/simulation/evenements'
import { Premier } from '../../src/persos/premier/simulation/premier'
import { valeursDeDepart } from '../../src/reglages'
import type { Ville } from '../../src/ville/elements'
import { RobotDe } from '../robots'

export { terrainVague } from '../robots'

/** Un robot qui joue le premier perso, avec tous ses pouvoirs. */
export class Robot extends RobotDe<Premier, EvenementDuPremier> {
  constructor(ville?: Ville) {
    super(new Premier(valeursDeDepart(FICHES_DU_PREMIER)), ville)
  }

  override relever(): readonly Evenement[] {
    return super.relever() as readonly Evenement[]
  }
}
