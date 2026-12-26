import { hasard } from '../../commun/maths'
import type { Jeu } from '../jeu'
import type { Incident } from './incident'
import type { Passants } from './passants'

/** Le calme avant le premier, puis entre deux : au moins ça, et au plus ça en plus. En secondes. */
const [PREMIER, ENTRE_DEUX, HASARD] = [12, 15, 17]

/** Ce qui arrive au hasard dans la rue : un incident à la fois, et jamais deux fois le même de suite s'il y en a d'autres. */
export class Hasards {
  enCours: Incident | null = null
  private dernier: Incident | null = null
  private attente = PREMIER
  private readonly tirage = hasard(71)

  constructor(private readonly incidents: readonly Incident[]) {}

  /** La rue redevient calme un moment. */
  oublier(): void {
    for (const incident of this.incidents) incident.oublier()
    this.finir()
  }

  avancer(jeu: Jeu, passants: Passants, dt: number): void {
    if (this.enCours) {
      if (!this.enCours.avancer(jeu, passants, dt)) this.finir()
      return
    }
    if (jeu.adversaires.menace.enColere) return
    this.attente -= dt
    if (this.attente > 0) return
    // Dans un ordre tiré au sort, le premier qui peut arriver.
    const autres = this.incidents.filter((incident) => incident !== this.dernier)
    const debut = Math.floor(this.tirage() * autres.length)
    const choix = [...autres.slice(debut), ...autres.slice(0, debut)].find((incident) => incident.commencer(jeu, passants))
    if (choix) this.enCours = this.dernier = choix
    else this.attente = 1
  }

  private finir(): void {
    this.enCours = null
    this.attente = ENTRE_DEUX + this.tirage() * HASARD
  }
}
