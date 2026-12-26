import { angleCourt, borner, hasard } from '../../commun/maths'
import type { Croisement } from '../../ville/elements'
import type { Jeu } from '../jeu'
import type { Terrain } from '../terrain'
import { ecart, type Incident, MERCI } from './incident'
import { Passant, type Passants } from './passants'

/** Sa vitesse, en m/s, et ce qu'il gagne par seconde. Plus lent que lui : on le rattrape. */
const [COURT, ELAN, PIVOT] = [9.3, 11, 9]
/** On l'attrape à cette distance, en mètres. */
const ATTRAPE = 1.25
/** Il court dans les rues pendant ce temps, puis file par un porche. En secondes. */
const SEME = 24
/** Attrapé, il reste à terre un instant, puis s'enfuit sans rien. */
const SONNE = 1.6
/** Il choisit où aller à ce rythme, en secondes, parmi autant de directions. */
const [REFLEXE, DIRECTIONS] = [0.14, 24]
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
  /** Le porche par où il veut filer, et s'il y est. */
  private sortie: { x: number; z: number } | null = null
  private dehors = false
  private but = 0
  private reflexion = 0
  private readonly tirage = hasard(83)

  constructor(private readonly lieu: Croisement) {}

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
    this.sortie = null
    this.dehors = false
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
    const dehors = Math.max(Math.abs(voleur.x - this.lieu.x), Math.abs(voleur.z - this.lieu.z)) > this.lieu.loin
    if (!dehors && ecart(corps, voleur) < ABANDON) return true
    // Il a filé, avec ou sans le sac.
    if (this.aLeSac) victime.liberer(0)
    this.victime = null
    this.present = this.aLeSac = false
    return false
  }

  /** Il fuit là où la voie est libre et où le perso n'est pas. À la fin, il vise le noir d'un porche. */
  private courir({ terrain, corps }: Jeu, passants: Passants, dt: number): void {
    const { voleur, lieu } = this
    this.reflexion -= dt
    if (this.sortie && ecart(voleur, this.sortie) < 2) this.dehors = true
    if (this.dehors) {
      // Tout droit dans le porche.
      const [u, v] = [voleur.x - lieu.x, voleur.z - lieu.z]
      this.but = Math.abs(u) > Math.abs(v) ? Math.atan2(Math.sign(u), 0) : Math.atan2(0, Math.sign(v))
    } else if (this.reflexion <= 0) {
      this.reflexion = REFLEXE
      if (!this.sortie && (this.depuis > SEME || !this.aLeSac)) this.sortie = this.choisirUnPorche(passants, corps)
      this.but = this.fuir(terrain, corps)
    }
    voleur.cap += borner(angleCourt(this.but - voleur.cap), -PIVOT * dt, PIVOT * dt)
    voleur.vitesse = Math.min(COURT, voleur.vitesse + ELAN * dt)
    voleur.x += Math.sin(voleur.cap) * voleur.vitesse * dt
    voleur.z += Math.cos(voleur.cap) * voleur.vitesse * dt
    if (this.dehors) return
    // Jamais dans une façade, ni plus loin que le bout de la rue.
    const [u, v] = [voleur.x - lieu.x, voleur.z - lieu.z]
    const large = lieu.trottoir + 0.8
    if (Math.abs(u) < Math.abs(v)) voleur.x = lieu.x + borner(u, -large, large)
    else voleur.z = lieu.z + borner(v, -large, large)
    voleur.x = lieu.x + borner(voleur.x - lieu.x, -lieu.bout, lieu.bout)
    voleur.z = lieu.z + borner(voleur.z - lieu.z, -lieu.bout, lieu.bout)
    voleur.y = passants.hauteur(voleur.x, voleur.z)
  }

  /** La meilleure direction : loin du perso, sans rien devant, et sans trop se retourner. */
  private fuir(terrain: Terrain, corps: { x: number; z: number }): number {
    const { voleur, lieu, sortie } = this
    let [choix, mieux] = [voleur.cap, -Infinity]
    for (let n = 0; n < DIRECTIONS; n++) {
      const cap = voleur.cap + (n / DIRECTIONS) * 2 * Math.PI
      const [sin, cos] = [Math.sin(cap), Math.cos(cap)]
      let note = 3 * Math.cos(cap - voleur.cap)
      let pres = Infinity
      for (const loin of [1.5, 4, 8, 13]) {
        const la = { x: voleur.x + sin * loin, z: voleur.z + cos * loin }
        const [u, v] = [Math.abs(la.x - lieu.x), Math.abs(la.z - lieu.z)]
        const ferme = Math.min(u, v) > lieu.trottoir + 0.8 || Math.max(u, v) > lieu.bout || terrain.mur(la.x, la.z, 0.4, 0.6, 1.5) !== null
        if (ferme) {
          note -= 70 / loin
          break
        }
        pres = Math.min(pres, ecart(la, corps) - loin * 0.4)
        note += loin * 0.25
        // Un cul-de-sac : il l'évite tant qu'il ne veut pas s'en aller.
        if (!sortie) note -= Math.max(0, Math.max(u, v) - 22) * 0.12
      }
      note += Math.min(pres, 14) * 1.6
      if (sortie) note += 14 * Math.cos(Math.atan2(sortie.x - voleur.x, sortie.z - voleur.z) - cap)
      if (note > mieux) [choix, mieux] = [cap, note]
    }
    return choix
  }

  /** Le bout de trottoir le plus loin du perso, et le plus près de lui. Pas vers l'est : là-bas il n'y a pas de porche, mais le pont. */
  private choisirUnPorche({ noeuds }: Passants, corps: { x: number; z: number }): { x: number; z: number } {
    const bouts = noeuds.filter(({ liens, x }) => liens.length === 1 && x < this.lieu.x + this.lieu.trottoir + 1)
    const note = (bout: { x: number; z: number }) => ecart(bout, corps) - ecart(bout, this.voleur)
    return bouts.reduce((un, autre) => (note(autre) > note(un) ? autre : un))
  }
}
