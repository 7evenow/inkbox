import { angleCourt, borner, hasard } from '../../commun/maths'
import type { Plan } from '../../ville/reseau'
import type { Jeu } from '../jeu'
import type { Terrain } from '../terrain'
import { ecart, type Incident, MERCI } from './incident'
import { Passant, type Passants } from './passants'

/** Sa vitesse, en m/s, et ce qu'il gagne par seconde. Plus lent que lui : on le rattrape. */
const [COURT, ELAN, PIVOT] = [9.3, 11, 9]
/** On l'attrape à cette distance, en mètres. */
const ATTRAPE = 1.25
/** Au bout de ce temps, s'il a pris cette avance, il est semé pour de bon. En secondes, et en mètres. */
const [SEME, AVANCE] = [24, 45]
/** Attrapé, il reste à terre un instant, puis s'enfuit sans rien. */
const SONNE = 1.6
/** Il choisit où aller à ce rythme, en secondes, parmi autant de directions. */
const [REFLEXE, DIRECTIONS] = [0.14, 24]
/** Il passe à cette distance des façades. */
const MUR = 0.5
/** Le perso est parti trop loin. */
const ABANDON = 80

/** Un voleur arrache le sac d'un passant et s'enfuit. On le rattrape en courant : pas besoin de savoir se battre. */
export class Vol implements Incident {
  victime: Passant | null = null
  readonly danger = false
  readonly voleur = new Passant(0, 0, 0, 1)
  /** Il court quelque part dans la rue. */
  present = false
  aLeSac = false
  private depuis = 0
  private but = 0
  private reflexion = 0
  private readonly tirage = hasard(83)

  constructor(private readonly plan: Plan) {}

  get repere(): Passant | null {
    return this.aLeSac ? this.voleur : null
  }

  oublier(): void {
    this.victime?.liberer(0)
    this.victime = null
    this.present = this.aLeSac = false
  }

  commencer(jeu: Jeu, passants: Passants): boolean {
    const victime = this.present ? null : passants.choisirUneVictime(jeu.corps, this.tirage())
    if (!victime) return false
    const { voleur } = this
    this.victime = victime
    this.present = this.aLeSac = true
    this.depuis = 0
    const [sin, cos] = [Math.sin(victime.cap), Math.cos(victime.cap)]
    const place = { x: victime.x + sin * 0.9, y: victime.y, z: victime.z + cos * 0.9, cap: victime.cap }
    Object.assign(voleur, place, { avant: { ...place }, vitesse: 3, etat: 'fuit' })
    this.reflexion = 0
    victime.appeler()
    jeu.signaler({ nom: 'vol', x: victime.x, z: victime.z })
    return true
  }

  avancer(jeu: Jeu, passants: Passants, dt: number): boolean {
    const { corps } = jeu
    const { voleur } = this
    const victime = this.victime!
    this.depuis += dt
    voleur.avant = { x: voleur.x, y: voleur.y, z: voleur.z, cap: voleur.cap }
    victime.regarder(voleur, dt)
    if (this.aLeSac && ecart(corps, voleur) < ATTRAPE && Math.abs(corps.y - voleur.y) < 1.7) {
      this.aLeSac = false
      this.depuis = 0
      voleur.vitesse = 0
      voleur.trembler()
      victime.liberer(MERCI)
      jeu.signaler({ nom: 'attrapé', x: voleur.x, z: voleur.z })
      jeu.signaler({ nom: 'secouru', x: victime.x, z: victime.z })
    }
    if (voleur.etat === 'tremble') {
      if (this.depuis < SONNE) return true
      voleur.etat = 'fuit'
    }
    this.courir(jeu, passants, dt)
    if (ecart(corps, voleur) < (this.depuis > SEME || !this.aLeSac ? AVANCE : ABANDON)) return true
    // Il a filé, avec ou sans le sac.
    if (this.aLeSac) victime.liberer(0)
    this.victime = null
    this.present = this.aLeSac = false
    return false
  }

  /** Il fuit là où la voie est libre et où le perso n'est pas. */
  private courir({ terrain, corps }: Jeu, passants: Passants, dt: number): void {
    const { voleur } = this
    this.reflexion -= dt
    if (this.reflexion <= 0) {
      this.reflexion = REFLEXE
      this.but = this.fuir(terrain, corps)
    }
    voleur.cap += borner(angleCourt(this.but - voleur.cap), -PIVOT * dt, PIVOT * dt)
    voleur.vitesse = Math.min(COURT, voleur.vitesse + ELAN * dt)
    voleur.x += Math.sin(voleur.cap) * voleur.vitesse * dt
    voleur.z += Math.cos(voleur.cap) * voleur.vitesse * dt
    // Jamais dans une façade.
    const { bord, trottoir, x, z } = this.plan.ecart(voleur.x, voleur.z)
    const trop = bord - (trottoir - MUR)
    if (trop > 0) {
      voleur.x += x * trop
      voleur.z += z * trop
    }
    voleur.y = passants.hauteur(voleur.x, voleur.z)
  }

  /** La meilleure direction : loin du perso, sans rien devant, et sans trop se retourner. */
  private fuir(terrain: Terrain, corps: { x: number; z: number }): number {
    const { voleur } = this
    let [choix, mieux] = [voleur.cap, -Infinity]
    for (let n = 0; n < DIRECTIONS; n++) {
      const cap = voleur.cap + (n / DIRECTIONS) * 2 * Math.PI
      const [sin, cos] = [Math.sin(cap), Math.cos(cap)]
      let note = 3 * Math.cos(cap - voleur.cap)
      let pres = Infinity
      for (const loin of [1.5, 4, 8, 13]) {
        const la = { x: voleur.x + sin * loin, z: voleur.z + cos * loin }
        const { bord, trottoir } = this.plan.ecart(la.x, la.z)
        const ferme = bord > trottoir - MUR || terrain.mur(la.x, la.z, 0.4, 0.6, 1.5) !== null
        if (ferme) {
          note -= 70 / loin
          break
        }
        pres = Math.min(pres, ecart(la, corps) - loin * 0.4)
        note += loin * 0.25
      }
      note += Math.min(pres, 14) * 1.6
      if (note > mieux) [choix, mieux] = [cap, note]
    }
    return choix
  }
}
