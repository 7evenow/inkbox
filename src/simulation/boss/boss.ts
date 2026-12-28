import { angleCourt, borner, enRadians } from '../../commun/maths'
import type { Mannequin as SaPlace } from '../../ville/elements'
import { Mannequin, type Vis } from '../adversaires/mannequin'
import type { Effet } from '../adversaires/effets'
import { MARCHE, RAYON_PIEDS } from '../corps'
import { cout } from '../ennemis/vie'
import type { Terrain } from '../terrain'

/**
 * Un boss. Pour elle, c'est un adversaire comme un autre : elle le frappe, le contre, l'esquive, se jette sur lui.
 * Mais rien ne le saisit, ne le jette ni ne l'achève d'un coup : il a une barre de vie, et ce que raconte son combat est dans `combat.ts`.
 */

/** Ses coups au corps à corps portent jusque-là, et il s'élance d'autant au plus pour les donner, pendant ce temps. En mètres et en secondes. */
const [ALLONGE, BOND, ELAN] = [2.7, 3, 0.16]
/** Il s'arrête à cette distance de lui pour frapper. */
const DE_PRES = 1.9
/** Il se reprend après un coup en ce temps, en secondes. */
const SE_REPREND = 0.35
/** Trompé par une esquive parfaite, ou contré, il titube ce temps-là, en secondes. */
const [TROMPE, CONTRE] = [1.3, 1.6]
/** À découvert, il perd tant de fois plus. En garde, ou en train d'attaquer, seulement cette part. */
export const [A_DECOUVERT, EN_GARDE] = [1.5, 0.5]
/** Un coup ne lui fait jamais perdre plus, même celui qui couperait quelqu'un en deux. */
const AU_PLUS = 3
/** Un contre lui coûte autant. */
const UN_CONTRE = 3
/** Sans un coup pendant ce temps, il ne compte plus les précédents, en secondes. */
const OUBLIE = 3.5
/** Il recule à peine sous un coup, et son corps le montre ce temps-là. En m/s et en secondes. */
const [RECULE, SURSAUTE] = [0.7, 0.26]

export interface CoupDeBoss {
  /** Le temps avant qu'il parte, en secondes. */
  prepare: number
  degats: number
  /** Il ne se pare pas, et ne se contre pas : il faut l'esquiver. */
  imparable?: boolean
  /** Jusqu'où il porte, et de combien il s'élance au plus pour le donner, en mètres : sans rien, ceux de sa lame. */
  allonge?: number
  bond?: number
  /** Le temps qu'il met à se reprendre après, en secondes. */
  reprise?: number
}

export class Boss extends Mannequin {
  /** Ce qu'il lui reste, et ce qu'il avait au début. */
  pv: number
  /** De quoi reprendre au début de la phase. */
  pvDebut: number
  /** Les coups ne le font pas descendre plus bas : ce qui doit encore arriver arrive. */
  plancher = 0
  /** Il est à découvert : c'est le moment de le frapper. */
  ouvert = false
  /** Le temps qu'il lui reste à tituber. */
  desarconne = 0
  /** Le temps qu'il reste à montrer le dernier coup reçu. */
  sursaut = 0
  /** Le dernier coup reçu : ce qu'il a coûté, et s'il était à découvert. Le combat le lit, puis l'efface. */
  touche: { combien: number; ouvert: boolean } | null = null
  /** Entre deux phases, ou vaincu : plus rien ne l'atteint. */
  hors = false
  /** Fondu dans son encre, le temps d'aller ailleurs : on ne le voit pas, et rien ne l'atteint. */
  fondu = false
  /** Ce qu'il a pris en garde depuis sa dernière riposte, et le temps depuis le dernier coup. */
  encaisse = 0
  private depuisTouche = 0
  /** Le coup qu'il donne. */
  private coupEnCours: CoupDeBoss = { prepare: 0, degats: 0 }
  private versX = 0
  private versZ = 0

  constructor(
    public pvMax: number,
    place: SaPlace,
  ) {
    super(place)
    this.pv = this.pvDebut = pvMax
    this.revenir()
  }

  override get estUnBoss(): boolean {
    return true
  }

  /** Il est là, et on peut le frapper. */
  override get debout(): boolean {
    return !this.hors && !this.fondu
  }

  override get surSesPieds(): boolean {
    return this.debout
  }

  override get sansDefense(): boolean {
    return false
  }

  override get imparable(): boolean {
    return this.etat === 'attaque' && this.coupEnCours.imparable === true
  }

  override get prochainImparable(): boolean {
    return false
  }

  override get allonge(): number {
    return this.coupEnCours.allonge ?? ALLONGE
  }

  override get degats(): number {
    return this.coupEnCours.degats
  }

  override get repousse(): number {
    return this.coupEnCours.imparable ? 1.6 : 1.1
  }

  override get arrivee(): { x: number; z: number } {
    return this.etat === 'attaque' && this.depuis < this.prepare ? { x: this.versX, z: this.versZ } : { x: this.x, z: this.z }
  }

  /** Il commence un coup au corps à corps. */
  entailler(coup: CoupDeBoss): void {
    this.coupEnCours = coup
    this.versX = this.x
    this.versZ = this.z
    this.attaquer(coup.prepare)
  }

  /** Le geste qu'il montre, et où il en est, de 0 à 1. */
  montrer(geste: string, place: number): void {
    this.geste = geste
    this.placeDuGeste = borner(place, 0, 1)
  }

  /** Il se tourne vers ce point, à cette vitesse, en radians par seconde. */
  viser({ x, z }: Readonly<Record<'x' | 'z', number>>, vivacite: number, dt: number): void {
    const [ex, ez] = [x - this.x, z - this.z]
    if (Math.hypot(ex, ez) < 0.05) return
    const vif = vivacite * dt
    this.cap += borner(angleCourt(Math.atan2(ex, ez) - this.cap), -vif, vif)
  }

  override recevoir(coup: Effet, dx: number, dz: number, arret: number): void {
    if (!this.debout) return
    const brut = Math.min(AU_PLUS, cout(coup))
    if (!this.ouvert) this.encaisse += brut
    this.depuisTouche = 0
    this.blesser(brut * (this.ouvert ? A_DECOUVERT : EN_GARDE))
    this.arret = Math.min(arret, 0.05)
    if (!this.ouvert && this.etat === 'attaque') return
    this.sursaut = SURSAUTE
    this.vx += dx * RECULE
    this.vz += dz * RECULE
  }

  /** Contré : il perd de la vie, son coup s'arrête, et il titube. */
  override parer(dx: number, dz: number, arret: number): void {
    this.blesser(UN_CONTRE)
    this.arret = arret
    this.vx = dx * 2
    this.vz = dz * 2
    this.sursaut = SURSAUTE
    this.desarconne = CONTRE
    this.passer('garde')
  }

  /** Un coup qu'il ne peut ni parer ni éviter : il perd de la vie, et titube ce temps-là. */
  foudroyer(combien: number, duree: number, dx: number, dz: number): void {
    this.blesser(combien)
    this.sursaut = SURSAUTE
    this.vx = dx * 3
    this.vz = dz * 3
    this.desarconne = duree
    this.passer('garde')
  }

  private blesser(combien: number): void {
    this.pv = Math.max(Math.min(this.plancher, this.pv), 0, this.pv - combien)
    this.touche = { combien: combien + (this.touche?.combien ?? 0), ouvert: this.ouvert }
  }

  // Rien de ce qu'on fait aux autres ne prend sur lui.
  override bousculer(): void {}
  override seCouvrir(): void {}
  override saisir(): void {}
  override ligoter(): void {}
  override offrir(): void {}
  override lancer(): void {}
  override suspendre(): void {}
  override porter(): void {}
  override poser(): void {}
  override condamner(): void {}
  override rentrer(): void {}

  /** Neuf, à sa place, avec la vie du début de la phase. */
  override revenir(): void {
    super.revenir()
    // Appelé une première fois avant que ses champs n'existent.
    if (this.pvDebut === undefined) return
    this.pv = this.pvDebut
    this.ouvert = this.hors = this.fondu = false
    this.desarconne = this.sursaut = this.encaisse = this.plancher = 0
    this.touche = null
    this.humeur = 'traine'
    this.montrer('Repos', 0)
  }

  /** Son corps, pas sa volonté : ce qu'il fait lui vient de son combat. */
  override avancer(terrain: Terrain, perso: Vis, _fond: number, _retour: number, dt: number): boolean {
    this.tape = this.ouvre = false
    // Aucun autre ne le désigne pour attaquer.
    this.humeur = 'traine'
    if (this.arret > 0) {
      this.arret -= dt
      return false
    }
    this.depuis += dt
    this.depuisPare += dt
    this.sursaut -= dt
    this.desarconne -= dt
    // Laissé tranquille, il oublie.
    if ((this.depuisTouche += dt) > OUBLIE) this.encaisse = 0
    if (this.etat === 'attaque') this.porterSonCoup(perso, dt)
    // Hors d'atteinte, il est à son combat. Enfoncé sous le toit, la dalle serait un mur pour lui et le chasserait vers le bord.
    if (this.hors) return false
    this.glisser(terrain, dt)
    const sol = terrain.sol(this.x, this.z, RAYON_PIEDS, this.y + MARCHE)
    if (sol && Math.abs(sol.hauteur - this.y) <= MARCHE) this.y = sol.hauteur
    return false
  }

  /** Il suit le perso des yeux, s'élance au dernier moment là où il était, frappe, puis se reprend. */
  private porterSonCoup(perso: Vis, dt: number): void {
    const { depuis, prepare } = this
    if (depuis < prepare - ELAN) {
      this.vx = this.vz = 0
      if (this.perdu) return
      this.viser(perso, 10, dt)
      const loin = Math.hypot(perso.x - this.x, perso.z - this.z)
      const avance = borner(loin - DE_PRES, 0, this.coupEnCours.bond ?? BOND)
      this.versX = this.x + Math.sin(this.cap) * avance
      this.versZ = this.z + Math.cos(this.cap) * avance
    } else if (depuis < prepare) {
      const reste = Math.max(dt, prepare - depuis + dt)
      this.vx = (this.versX - this.x) / reste
      this.vz = (this.versZ - this.z) / reste
    } else {
      this.tape = depuis - dt < prepare
      this.vx *= 0.8
      this.vz *= 0.8
      // Trompé, son coup l'emporte : il titube.
      if (this.trompe && depuis >= prepare + 0.12) {
        this.desarconne = TROMPE
        this.passer('garde')
      } else if (depuis >= prepare + (this.coupEnCours.reprise ?? SE_REPREND)) this.passer('garde')
    }
  }

  /** Il s'est arrêté, tourné vers ce cap en degrés : pour le placer au début d'un combat. */
  poserLa(x: number, y: number, z: number, cap: number): void {
    Object.assign(this, { x, y, z, cap: enRadians(cap), vx: 0, vz: 0 })
  }
}
