import { palier } from '../../../commun/maths'
import { tracerLePlongeon } from '../../../simulation/mouvements/obstacles'
import { composer } from '../../../simulation/mouvements/table'
import { Pouvoirs } from '../../../simulation/pouvoirs'
import type { ReglagesDuDeuxieme } from '../reglages'
import { charge, chargeMurale } from './charge'
import type { Detour } from './detour'
import type { Jeu } from './jeu'
import { propulsion } from './propulsion'
import { sautLache, superSaut } from './super-saut'
import type { Cible } from './viser'
import { appuiPourVoler, veutVoler, vol } from './vol'

/** Un appui un peu trop tôt compte quand même, ce temps-là, en secondes. */
const PATIENCE = 0.2

/** Passer un obstacle en courant ne lui fait pas perdre la force de son saut : elle reprend de l'autre côté. */
const OBSTACLES = ['franchir', 'saut de chat', 'monter']

/** Tout ce qu'elle a de plus que la base : ses explosions, et ce qu'elles lui font faire. */
export class Deuxieme extends Pouvoirs {
  override readonly mouvements = composer({
    'saut de chat': [propulsion],
    hisser: [chargeMurale],
    'saut chargé': [superSaut, sautLache],
    chute: [vol],
    'demi-tour': [charge],
  })
  /** Ses touches encore enfoncées. */
  readonly gardes = { charge: false }
  /** Les propulsions tirées depuis la dernière fois qu'elle a touché quelque chose : chacune la monte moins. */
  tirs = 0
  /** Le toit où l'emporte sa propulsion. Null : elle file droit devant. */
  atterrissage: Cible | null = null
  /** Sa vitesse juste avant, qu'elle retrouve en se posant. */
  elanAvant = 0
  /** Temps pendant lequel un appui sur la propulsion compte encore, et celui passé depuis la dernière. */
  propulsionDemandee = 0
  depuisPropulsion = Infinity
  /** Temps de vol qui lui reste, en secondes. */
  resteDeVol = 0
  /** Temps depuis qu'Espace est gardé au sol. Null : il ne l'est pas. */
  private ramassee: number | null = null
  /** Temps depuis la dernière petite explosion de sa charge ou de son vol, et la main d'où elle est partie : 1 la gauche, -1 la droite. */
  depuisBouffee = Infinity
  main: -1 | 1 = 1
  /** Le temps que son pied reste posé sur le mur, avant qu'elle reparte vers le haut. */
  appui = 0
  /** Sa route autour d'un store ou d'une corniche. Null : rien ne la gêne. */
  detour: Detour | null = null
  /** Temps passé sur un mur, en charge, sans rien demander. */
  sansDirection = 0

  constructor(readonly reglages: ReglagesDuDeuxieme) {
    super()
  }

  /** Espace est gardé au sol, ou vient d'être lâché. */
  get seCharge(): boolean {
    return this.ramassee !== null
  }

  /** De 0 à 1 : la force de son super saut. */
  get charge(): number {
    return this.ramassee === null ? 0 : palier(0, this.reglages.superSaut.temps, this.ramassee)
  }

  neRienCharger(): void {
    this.ramassee = null
  }

  /** Vrai quand c'est le moment d'une nouvelle petite explosion, de l'autre main. */
  bouffee(cadence: number): boolean {
    if (this.depuisBouffee < cadence) return false
    this.depuisBouffee = 0
    this.main = this.main === 1 ? -1 : 1
    return true
  }

  // Ses touches.

  override presser(jeu: Jeu, action: string): boolean {
    switch (action) {
      case 'propulsion':
        this.propulsionDemandee = PATIENCE
        return true
      // Seul la garder compte.
      case 'charge':
        return true
      case 'saut':
        return this.seRamasser(jeu)
    }
    return false
  }

  override garder(action: string, oui: boolean): void {
    if (action === 'charge') this.gardes.charge = oui
  }

  /** Au sol, Espace la fait se ramasser, et c'est en le lâchant qu'elle saute. Devant un obstacle, elle plonge par-dessus tout de suite, comme tout le monde. */
  private seRamasser(jeu: Jeu): boolean {
    const { corps, tempsDepuisLeBord, reglages } = jeu
    const auBord = !corps.auSol && tempsDepuisLeBord <= reglages.saut.tolApres
    if (this.reglages.superSaut.temps <= 0 || jeu.tient || (!corps.auSol && !auBord) || tracerLePlongeon(jeu)) return false
    this.ramassee = 0
    jeu.appuiNeuf = true
    return true
  }

  // Ce qui lui arrive.

  override poser(): void {
    this.tirs = 0
    this.atterrissage = null
    this.resteDeVol = this.reglages.vol.duree
    this.propulsionDemandee = 0
    this.depuisPropulsion = this.depuisBouffee = Infinity
    this.sansDirection = this.appui = 0
    this.detour = null
    this.neRienCharger()
  }

  override avancer(jeu: Jeu, dt: number): void {
    const { corps, ordres, reglages: { saut } } = jeu
    this.propulsionDemandee -= dt
    this.depuisPropulsion += dt
    this.depuisBouffee += dt
    if (this.ramassee === null || OBSTACLES.includes(jeu.mouvement)) return
    if (jeu.tient || (!corps.auSol && jeu.tempsDepuisLeBord > saut.tolApres)) this.neRienCharger()
    else if (ordres.sautGarde) this.ramassee += dt
  }

  override toucherLeSol(jeu: Jeu): void {
    this.resteDeVol = this.reglages.vol.duree
    this.tirs = 0
    // Pressé juste avant de toucher le sol : elle se ramasse en l'atteignant.
    if (jeu.sautDemande > 0 && this.reglages.superSaut.temps > 0 && !jeu.tient) {
      jeu.sautDemande = 0
      this.ramassee = 0
    }
  }

  /** Une prise lui rend toute la force de ses propulsions, et tout son vol. */
  override rendreLesSauts({ corps }: Jeu): void {
    if (corps.auSol) return
    this.tirs = 0
    this.resteDeVol = this.reglages.vol.duree
  }

  /** En charge, son élan l'emporte au-dessus des bords. */
  override passeLesBords(jeu: Jeu): boolean {
    return this.gardes.charge && !jeu.lache
  }

  override suiteDuSaut(jeu: Jeu): string | null {
    return veutVoler(jeu) ? vol.nom : null
  }

  override retientLeSecondSaut(jeu: Jeu): boolean {
    return appuiPourVoler(jeu)
  }
}
