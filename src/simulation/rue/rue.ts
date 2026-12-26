import type { Croisement } from '../../ville/elements'
import type { Jeu } from '../jeu'
import type { Terrain } from '../terrain'
import { Agression } from './agression'
import { Feux } from './feux'
import { type Passant, Passants } from './passants'
import { type Gene, Voitures } from './voitures'

/** Tout s'anime déjà un peu avant qu'il arrive, en mètres. */
const AVANT = 35

/** Ce qui vit au croisement : les feux, les voitures et les passants. Rien n'y bouge quand il est ailleurs. */
export class Rue {
  readonly feux = new Feux()
  readonly voitures: Voitures
  readonly passants: Passants
  readonly agression: Agression
  /** Il est là : tout s'anime. */
  eveillee = false

  constructor(
    readonly lieu: Croisement,
    private readonly terrain: Terrain,
  ) {
    this.voitures = new Voitures(lieu)
    this.passants = new Passants(lieu)
    this.agression = new Agression(lieu)
  }

  avancer(jeu: Jeu, dt: number): void {
    const { corps } = jeu
    const { x: [x1, x2], z: [z1, z2] } = this.lieu.zone
    this.eveillee = corps.x > x1 - AVANT && corps.x < x2 + AVANT && corps.z > z1 - AVANT && corps.z < z2 + AVANT
    if (!this.eveillee) {
      this.terrain.mobiles = []
      if (this.agression.victime) this.agression.avancer(jeu, this.passants, dt)
      return
    }
    this.feux.avancer(dt)
    this.agression.avancer(jeu, this.passants, dt)
    const { victime } = this.agression
    this.passants.avancer(corps, this, victime ? [victime] : [], dt)
    if (jeu.vientDeSeRecevoir) this.voitures.enfoncer(corps, jeu.choc)
    for (const { x, z } of this.voitures.avancer(corps, [...this.passants.tous.flatMap(surSaRoute), ...jeu.adversaires.mannequins.filter(({ depart, etat }) => depart.surgit && etat !== 'défait')], this.feux, dt)) jeu.signaler({ nom: 'klaxon', x, z })
    this.terrain.mobiles = this.voitures.solides
  }
}

/** Là où est un passant, et là où il sera dans une seconde. */
const surSaRoute = ({ x, z, cap, vitesse, cede }: Passant): Gene[] =>
  cede ? [{ x, z, ecart: 1.2 }] : [{ x, z }, { x: x + Math.sin(cap) * vitesse, z: z + Math.cos(cap) * vitesse }]
