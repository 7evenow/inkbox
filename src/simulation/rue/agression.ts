import { hasard } from '../../commun/maths'
import type { Croisement } from '../../ville/elements'
import type { Mannequin } from '../adversaires/mannequin'
import type { Jeu } from '../jeu'
import { ecart, type Incident, MERCI } from './incident'
import type { Passant, Passants } from './passants'

/** Il s'approche à cette distance : ils se retournent contre lui. En mètres. */
const REMARQUE = 6
/** Personne n'est venu : ils s'en vont au bout de ce temps, en secondes, ou s'il part à cette distance. */
const [PATIENCE, ABANDON] = [60, 75]
/** Ils se tiennent à cette distance de lui. */
const AUTOUR = 1.75

/** Des mannequins d'encre surgissent autour d'un passant. On les bat, et il remercie. */
export class Agression implements Incident {
  victime: Passant | null = null
  readonly danger = true
  /** Il est arrivé : ils ne s'occupent plus que de lui. */
  engagee = false
  private depuis = 0
  private readonly tirage = hasard(71)

  constructor(private readonly lieu: Croisement) {}

  get repere(): Passant | null {
    return this.engagee ? null : this.victime
  }

  oublier(): void {
    this.victime?.liberer(0)
    this.victime = null
  }

  commencer(jeu: Jeu, passants: Passants): boolean {
    // Celui qui ne sait pas se battre n'y pourrait rien : il ne se passe rien devant lui.
    const victime = jeu.pouvoirs.seBat ? passants.choisirUneVictime(jeu.corps, this.tirage()) : null
    if (!victime) return false
    this.victime = victime
    this.engagee = false
    this.depuis = 0
    victime.trembler()
    // Un de chaque côté de lui sur le trottoir, et un du côté de la chaussée. Le mur ferme le cercle.
    const [u, v] = [victime.x - this.lieu.x, victime.z - this.lieu.z]
    const versLaRue = Math.abs(u) < Math.abs(v) ? [-Math.sign(u), 0] : [0, -Math.sign(v)]
    const places = [[versLaRue[1]!, versLaRue[0]!], [-versLaRue[1]!, -versLaRue[0]!], versLaRue]
    agresseurs(jeu).forEach((lui, n) => {
      const [dx, dz] = places[n % places.length] as [number, number]
      lui.surgir(victime.x + dx * AUTOUR, victime.y, victime.z + dz * AUTOUR, Math.atan2(-dx, -dz), victime)
    })
    jeu.signaler({ nom: 'agression', x: victime.x, z: victime.z })
    return true
  }

  avancer(jeu: Jeu, _passants: Passants, dt: number): boolean {
    const victime = this.victime!
    const { corps, adversaires: { menace } } = jeu
    const eux = agresseurs(jeu)
    this.depuis += dt
    if (eux.every(({ etat }) => etat === 'défait')) {
      victime.liberer(MERCI)
      jeu.signaler({ nom: 'secouru', x: victime.x, z: victime.z })
      this.victime = null
      return false
    }
    const loin = ecart(corps, victime)
    if (loin > ABANDON || !jeu.pouvoirs.seBat || (!this.engagee && this.depuis > PATIENCE)) {
      for (const lui of eux) lui.disparaitre()
      this.oublier()
      return false
    }
    if (this.engagee) return true
    this.engagee = eux.some(({ etat }) => etat !== 'garde' && etat !== 'revient') || (loin < REMARQUE && Math.abs(corps.y - victime.y) < 2)
    if (!this.engagee) return true
    for (const lui of eux) lui.proie = null
    menace.reveiller(jeu)
    return true
  }
}

const agresseurs = ({ adversaires: { mannequins } }: Jeu): Mannequin[] => mannequins.filter(({ depart }) => depart.surgit)
