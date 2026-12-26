import { borner, hasard } from '../../commun/maths'
import type { Mannequin } from '../adversaires/mannequin'
import type { Jeu } from '../jeu'
import { Fuite } from './fuite'

/** Ils le voient à cette distance, s'il est à peu près à leur hauteur et que rien ne le cache. En mètres. */
const [VOIENT, HAUTEUR] = [11, 2.2]
/** L'un d'eux le nargue pendant ce temps avant que ça commence, en secondes. */
const NARGUE = 1.1
/** Ils l'oublient s'il est à cette distance, ou hors d'atteinte pendant ce temps. En mètres et en secondes. */
const [SEME, HORS_D_ATTEINTE] = [26, 7]
/** Tant qu'il est à cette distance, ils sont en colère. */
const TOUT_PRES = 13
/** Les deux plus proches tournent autour de lui à cette distance, les autres attendent leur tour derrière. En mètres. */
const [DEVANT, DERRIERE] = [2.5, 4]
/** Plus loin que ça, ils courent. */
const LOIN = 6.5
/** Leur vitesse en garde, en marchant, et en courant après lui, en m/s. */
const [EN_GARDE, MARCHE, COURSE] = [1.5, 1.7, 5]
/** En garde, il se déplace pendant ce temps, puis s'arrête pendant celui-là, en secondes : le moins, et ce que le hasard ajoute. */
const [BOUGE, POSE] = [[0.7, 1.4], [0.5, 1.3]] as const
/** À partir de trois, quand il n'en reste plus que cette part, les derniers s'enfuient. */
const PEUR = 0.34
/** Plus loin que ça, ils attendent sans rien calculer, une fois chacun à sa place. En mètres. */
const HORS_DE_VUE = 45

type Etat = 'calme' | 'nargue' | 'combat' | 'déroute'

/** Ce que sa bande retient de lui. */
interface Membre {
  readonly lui: Mannequin
  /** Il tourne autour du perso dans ce sens, et changera d'avis après ce temps. */
  sens: number
  reste: number
  bouge: boolean
  readonly fuite: Fuite
}

/** Des ennemis qui se tiennent ensemble : ils traînent, le repèrent, l'encerclent, et les derniers s'enfuient. Qui frappe, et quand : voir `Menace`. */
export class Bande {
  etat: Etat = 'calme'
  private depuis = 0
  private horsDAtteinte = 0
  /** Une scène de rue les occupe : c'est elle qui les dirige, tant qu'ils ne se battent pas. */
  occupee = false
  /** En fuite, ils ne disparaissent pas d'eux-mêmes au coin d'une rue. */
  private suivis = false
  /** Tous sont chez eux, et rien ne leur est arrivé depuis. */
  private installee = false
  private readonly membres: readonly Membre[]
  private readonly tirage: () => number
  private centre!: { x: number; y: number; z: number }

  constructor(eux: readonly Mannequin[], graine: number) {
    this.tirage = hasard(311 + graine * 7)
    this.membres = eux.map((lui, n) => ({ lui, sens: n % 2 ? 1 : -1, reste: 0, bouge: false, fuite: new Fuite(this.tirage) }))
    this.demenager()
  }

  /** Leur place est au milieu de celles de chacun. */
  demenager(): void {
    const moyenne = (axe: 'x' | 'y' | 'z') => this.membres.reduce((somme, { lui: { depart } }) => somme + depart[axe], 0) / this.membres.length
    this.centre = { x: moyenne('x'), y: moyenne('y'), z: moyenne('z') }
    this.revenir()
  }

  revenir(): void {
    this.passer('calme')
    this.occupee = false
  }

  /** Ils se battent ou rentrent chez eux : ils ne sont plus à leur place. */
  sortie({ corps }: Jeu): boolean {
    if (this.etat !== 'calme') return true
    if (this.installee) return false
    return this.membres.some(({ lui }) => lui.etat === 'garde' && lui.humeur !== 'traine' && Math.hypot(lui.x - corps.x, lui.z - corps.z) < HORS_DE_VUE)
  }

  /** Ils s'en prennent à lui. */
  attaquer(jeu: Jeu): void {
    if (this.etat === 'combat' || this.etat === 'déroute') return
    this.passer('combat')
    this.horsDAtteinte = 0
    for (const { lui } of this.membres) lui.proie = null
    jeu.adversaires.menace.reveiller(jeu, 0.1)
  }

  /** Chacun pour soi. `vitesse` : la leur, sinon chacun a la sienne. `suivis` : c'est l'événement qui dit quand ils sont loin. */
  fuir(vitesse?: number, suivis = false): void {
    this.passer('déroute')
    this.suivis = suivis
    if (vitesse !== undefined) for (const { fuite } of this.membres) fuite.vitesse = vitesse
  }

  avancer(jeu: Jeu, dt: number): void {
    this.depuis += dt
    if (this.installee && Math.hypot(jeu.corps.x - this.centre.x, jeu.corps.z - this.centre.z) > HORS_DE_VUE) return
    this.installee = false
    const debout = this.membres.filter(({ lui }) => !lui.fini)
    if (debout.length === 0) {
      if (this.etat !== 'calme') this.passer('calme')
      return
    }
    // Frappés, ils n'attendent pas d'y voir plus clair.
    if ((this.etat === 'calme' || this.etat === 'nargue') && debout.some(({ lui }) => lui.etat !== 'garde')) this.attaquer(jeu)
    if (this.etat === 'calme') this.trainer(jeu, debout)
    else if (this.etat === 'nargue') {
      if (this.depuis >= NARGUE) this.attaquer(jeu)
    } else if (this.etat === 'combat') this.combattre(jeu, debout, dt)
    else this.detaler(jeu, debout, dt)
  }

  private trainer(jeu: Jeu, debout: readonly Membre[]): void {
    if (this.occupee) return
    this.installee = debout.length === this.membres.length
    for (const { lui } of debout) {
      const { x, z } = lui.depart
      const loin = Math.hypot(x - lui.x, z - lui.z)
      lui.proie = this.centre
      // Il rentre à sa place en marchant.
      if (lui.etat !== 'garde' || loin > 0.4) this.installee = false
      if (loin > 0.4) this.envoyer(lui, 'marche', x - lui.x, z - lui.z, Math.min(MARCHE, loin * 2))
      else this.poser(lui, 'traine')
    }
    if (!jeu.pouvoirs.seBat || jeu.pouvoirs.enScene) return
    const guetteur = debout.find(({ lui }) => this.voit(jeu, lui))
    if (!guetteur) return
    this.passer('nargue')
    for (const membre of debout) {
      membre.lui.proie = null
      this.poser(membre.lui, membre === guetteur ? 'nargue' : 'combat')
    }
  }

  /** Il est là, à découvert. */
  voit({ corps, terrain }: Jeu, { x, y, z }: Mannequin, loin = VOIENT): boolean {
    const [ex, ey, ez] = [corps.x - x, corps.y - y, corps.z - z]
    const long = Math.hypot(ex, ez)
    if (long > loin || Math.abs(ey) > HAUTEUR) return false
    return long < 0.5 || terrain.rayon(x, y + 1.5, z, ex / long, ey / long, ez / long, long) === null
  }

  private combattre(jeu: Jeu, debout: readonly Membre[], dt: number): void {
    const { corps, adversaires: { menace } } = jeu
    if (this.membres.length >= 3 && debout.length / this.membres.length <= PEUR) return this.fuir()
    const ecarts = new Map(debout.map(({ lui }) => [lui, Math.hypot(lui.x - corps.x, lui.z - corps.z)]))
    const proche = Math.min(...ecarts.values())
    const atteignable = debout.some(({ lui }) => Math.abs(lui.y - corps.y) < HAUTEUR && ecarts.get(lui)! < TOUT_PRES)
    this.horsDAtteinte = atteignable ? 0 : this.horsDAtteinte + dt
    if (atteignable) menace.reveiller(jeu)
    if (proche > SEME || this.horsDAtteinte > HORS_D_ATTEINTE) return this.passer('calme')
    const rangs = [...debout].sort((un, autre) => ecarts.get(un.lui)! - ecarts.get(autre.lui)!)
    rangs.forEach((membre, rang) => this.encercler(jeu, membre, rang < 2 ? DEVANT : DERRIERE, ecarts.get(membre.lui)!, dt))
  }

  /** Il garde ses distances, tourne autour de lui par à-coups, et court s'il s'éloigne. */
  private encercler(jeu: Jeu, membre: Membre, distance: number, loin: number, dt: number): void {
    const { lui } = membre
    const { corps } = jeu
    if (lui.etat !== 'garde') return
    const [dx, dz] = loin > 0.01 ? [(corps.x - lui.x) / loin, (corps.z - lui.z) / loin] : [0, 1]
    if (loin > LOIN && !(lui.humeur === 'combat' && loin < LOIN + 1)) return this.envoyer(lui, 'court', dx, dz, this.tientDebout(jeu, lui, dx, dz) ? COURSE : 0)
    membre.reste -= dt
    if (membre.reste <= 0) {
      membre.bouge = !membre.bouge
      const [moins, plus] = membre.bouge ? BOUGE : POSE
      membre.reste = moins + this.tirage() * plus
      if (membre.bouge && this.tirage() < 0.4) membre.sens *= -1
    }
    const avance = borner((loin - distance) * 1.4, -1, 1)
    const tourne = membre.bouge ? membre.sens * 0.75 : 0
    if (Math.abs(avance) < 0.25 && !tourne) return this.poser(lui, 'combat')
    const [vx, vz] = [dx * avance + dz * tourne, dz * avance - dx * tourne]
    if (this.tientDebout(jeu, lui, vx, vz)) this.envoyer(lui, 'combat', vx, vz, EN_GARDE * Math.min(1, Math.hypot(vx, vz)))
    else {
      membre.sens *= -1
      this.poser(lui, 'combat')
    }
  }

  /** Il y a du sol par là : personne ne se jette d'un toit pour lui. */
  private tientDebout({ terrain }: Jeu, { x, y, z }: Mannequin, vx: number, vz: number): boolean {
    const long = Math.hypot(vx, vz) || 1
    const sol = terrain.sol(x + (vx / long) * 0.7, z + (vz / long) * 0.7, 0.2, y + 0.5)
    return sol !== null && y - sol.hauteur < 0.8
  }

  private detaler(jeu: Jeu, debout: readonly Membre[], dt: number): void {
    for (const { lui, fuite } of debout) {
      if (lui.etat !== 'garde' || lui.absent) continue
      lui.proie = null
      const sens = fuite.choisir(jeu, lui, dt)
      // Acculé, il se retourne et se bat.
      if (!sens) {
        this.poser(lui, 'combat')
        jeu.adversaires.menace.reveiller(jeu, 0.1)
      } else if (!this.suivis && fuite.loin(jeu, lui)) lui.disparaitre()
      else this.envoyer(lui, 'fuit', sens.x, sens.z, fuite.vitesse)
    }
  }

  /** Il va par là. */
  envoyer(lui: Mannequin, humeur: Mannequin['humeur'], x: number, z: number, vitesse: number): void {
    const long = Math.hypot(x, z) || 1
    lui.prendre(humeur)
    lui.allure = { x: (x / long) * vitesse, z: (z / long) * vitesse }
  }

  /** Il s'arrête. */
  poser(lui: Mannequin, humeur: Mannequin['humeur']): void {
    lui.prendre(humeur)
    lui.allure = null
  }

  private passer(etat: Etat): void {
    this.etat = etat
    this.depuis = 0
    this.installee = false
  }
}
