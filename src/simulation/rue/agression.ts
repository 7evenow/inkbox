import { hasard } from '../../commun/maths'
import type { Croisement } from '../../ville/elements'
import type { Mannequin } from '../adversaires/mannequin'
import type { Jeu } from '../jeu'
import type { Passant, Passants } from './passants'

/** Le calme avant la première, puis entre deux : au moins ça, et au plus ça en plus. En secondes. */
const [PREMIERE, ENTRE_DEUX, HASARD] = [14, 28, 30]
/** Elle éclate à cette distance de lui : ni sous son nez, ni trop loin pour y aller. En mètres. */
const [PRES, LOIN] = [11, 42]
/** Il s'approche à cette distance : ils se retournent contre lui. */
const REMARQUE = 6
/** Personne n'est venu : ils s'en vont au bout de ce temps, en secondes, ou s'il part à cette distance. */
const [PATIENCE, ABANDON] = [60, 75]
/** Ils se tiennent à cette distance de lui. */
const AUTOUR = 1.75
/** Le temps qu'il remercie avant de repartir. */
const MERCI = 3.2

/** Un événement de la rue : des mannequins d'encre surgissent autour d'un passant. On les bat, et il remercie. */
export class Agression {
  victime: Passant | null = null
  /** Il est arrivé : ils ne s'occupent plus que de lui. */
  engagee = false
  private attente = PREMIERE
  private depuis = 0
  private readonly tirage = hasard(71)

  constructor(private readonly lieu: Croisement) {}

  /** Tout est oublié, et la rue reste calme un moment. */
  oublier(): void {
    this.victime?.liberer(0)
    this.finir()
  }

  avancer(jeu: Jeu, passants: Passants, dt: number): void {
    const eux = jeu.adversaires.mannequins.filter(({ depart }) => depart.surgit)
    if (!this.victime) {
      // Celui qui ne sait pas se battre n'y pourrait rien : il ne se passe rien devant lui.
      if (!jeu.pouvoirs.seBat || jeu.adversaires.menace.enColere) return
      this.attente -= dt
      if (this.attente <= 0) this.eclater(jeu, passants, eux)
      return
    }
    const { victime } = this
    const { corps, adversaires: { menace } } = jeu
    this.depuis += dt
    if (eux.every(({ etat }) => etat === 'défait')) {
      victime.liberer(MERCI)
      jeu.signaler({ nom: 'secouru', x: victime.x, z: victime.z })
      return this.finir()
    }
    const loin = Math.hypot(corps.x - victime.x, corps.z - victime.z)
    if (loin > ABANDON || !jeu.pouvoirs.seBat || (!this.engagee && this.depuis > PATIENCE)) {
      for (const lui of eux) lui.disparaitre()
      victime.liberer(0)
      return this.finir()
    }
    if (this.engagee) return
    this.engagee = eux.some(({ etat }) => etat !== 'garde' && etat !== 'revient') || (loin < REMARQUE && Math.abs(corps.y - victime.y) < 2)
    if (!this.engagee) return
    for (const lui of eux) lui.proie = null
    menace.reveiller(jeu)
  }

  private eclater(jeu: Jeu, { tous }: Passants, eux: readonly Mannequin[]): void {
    const { corps } = jeu
    const { x, z, chaussee, bout } = this.lieu
    const possibles = tous.filter((passant) => {
      const loin = Math.hypot(passant.x - corps.x, passant.z - corps.z)
      const [u, v] = [Math.abs(passant.x - x), Math.abs(passant.z - z)]
      return passant.tranquille && loin > PRES && loin < LOIN && Math.min(u, v) > chaussee + 1 && Math.max(u, v) < bout - 3
    })
    const victime = possibles[Math.floor(this.tirage() * possibles.length)]
    if (!victime) {
      this.attente = 1
      return
    }
    this.victime = victime
    this.engagee = false
    this.depuis = 0
    victime.trembler()
    // Un de chaque côté de lui sur le trottoir, et un du côté de la chaussée. Le mur ferme le cercle.
    const [u, v] = [victime.x - x, victime.z - z]
    const versLaRue = Math.abs(u) < Math.abs(v) ? [-Math.sign(u), 0] : [0, -Math.sign(v)]
    const places = [[versLaRue[1]!, versLaRue[0]!], [-versLaRue[1]!, -versLaRue[0]!], versLaRue]
    eux.forEach((lui, n) => {
      const [dx, dz] = places[n % places.length] as [number, number]
      lui.surgir(victime.x + dx * AUTOUR, victime.y, victime.z + dz * AUTOUR, Math.atan2(-dx, -dz), victime)
    })
    jeu.signaler({ nom: 'agression', x: victime.x, z: victime.z })
  }

  private finir(): void {
    this.victime = null
    this.engagee = false
    this.attente = ENTRE_DEUX + this.tirage() * HASARD
  }
}
