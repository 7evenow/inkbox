import { FICHES_DU_DEUXIEME } from '../../src/persos/deuxieme/reglages'
import { Deuxieme } from '../../src/persos/deuxieme/simulation/deuxieme'
import type { Evenement, EvenementDuDeuxieme } from '../../src/persos/deuxieme/simulation/evenements'
import { valeursDeDepart } from '../../src/reglages'
import type { Ville } from '../../src/ville/elements'
import { RobotDe } from '../robots'

export { terrainVague } from '../robots'

/** Un robot qui joue le deuxième perso, avec toutes ses explosions. */
export class Robot extends RobotDe<Deuxieme, EvenementDuDeuxieme> {
  constructor(ville?: Ville) {
    super(new Deuxieme(valeursDeDepart(FICHES_DU_DEUXIEME)), ville)
  }

  override relever(): readonly Evenement[] {
    return super.relever() as readonly Evenement[]
  }

  get explosions(): string[] {
    return this.relever().flatMap((evenement) => (evenement.nom === 'explosion' ? [evenement.genre] : []))
  }

  /** Presse Espace, le garde ce temps-là, et le lâche. */
  garderLeSaut(duree: number): this {
    this.jeu.presser('saut')
    this.jeu.garder('saut', true)
    this.jouer(duree)
    this.jeu.garder('saut', false)
    return this
  }

  /** Presse la propulsion, et joue un pas. */
  propulser(): this {
    this.jeu.presser('propulsion')
    this.pas()
    return this
  }
}
