import { angleCourt, borner, enRadians } from '../../commun/maths'
import type { Place } from '../../ville/elements'
import { MARCHE, MARCHE_EN_LAIR, RAYON, RAYON_PIEDS } from '../corps'
import type { Terrain } from '../terrain'
import type { Effet } from './coups'

export type EtatDeMannequin = 'garde' | 'encaisse' | 'attaque' | 'sonné' | 'tenu' | 'suspendu' | 'projeté' | 'écrasé' | 'défait' | 'revient'

/** Un coup le fait reculer, puis il se remet en garde. En secondes. */
export const ENCAISSE = 0.5
/** Écrasé, il reste au sol ce temps-là avant de se défaire en encre, et se reforme en ce temps. */
const AU_SOL = 0.75
export const REVIENT = 0.7
/** Son attaque : où elle touche dans son animation, comme `IMPACT` dans animations_combat.py, et le temps qu'il met ensuite à se reprendre. */
export const TOUCHE = 0.65
export const SE_REPREND = 0.5
/** Il s'élance à la fin de sa préparation, pendant ce temps, sur cette distance au plus, et vise à cette distance du perso. */
const [ELAN, BOND, ALLONGE] = [0.15, 3.4, 1.2]
/** Trompé par une esquive parfaite, il titube pendant ce temps. */
const TITUBE = 1.8
/** Il rejoint sa place en l'air avec cette vivacité, et sa poussée s'use à cette vitesse. */
const [MONTEE, USURE] = [9, 6]
const GRAVITE = 24
/** Plié en deux, il vole plus loin avant de retomber. */
const PLANE = 0.6
/** Il se tourne vers le perso, en radians par seconde : quand il attend, et quand un coup part. */
const [SUIT, PIVOT] = [3, 14]
/** Il ne s'occupe du perso que s'il est à cette distance. */
const ATTENTIF = 14
/** Le perso ne lui passe pas au travers : il le pousse. */
const LARGEUR = 0.55
const HAUTEUR = 1.6
/** Le tour complet que lui fait faire un coup de pied, en secondes. */
export const UN_TOUR = 0.42

/** Ce que voit un mannequin du perso. */
export interface Vis {
  readonly x: number
  readonly y: number
  readonly z: number
}

/** Un adversaire d'encre pour s'entraîner. Il encaisse, vole, éclate, puis se reforme à sa place. Provoqué, il se défend : `Menace` décide quand. */
export class Mannequin {
  x = 0
  y = 0
  z = 0
  vx = 0
  vy = 0
  vz = 0
  cap = 0
  etat: EtatDeMannequin = 'garde'
  /** Temps depuis le début de cet état. */
  depuis = 0
  /** Encaissé de l'autre côté. Plié en deux, plutôt que cambré. */
  miroir = false
  plie = false
  /** Temps depuis qu'un coup le fait tourner sur lui-même. */
  depuisTour = Infinity
  /** Ses pieds, ou son dos, touchent le sol. */
  auSol = true
  /** Tout s'arrête un instant quand un coup le touche. */
  arret = 0
  /** À quelle vitesse il vient de s'écraser, en m/s. */
  choc = 0
  /** Le temps que met son coup à partir, et s'il porte à ce pas. */
  prepare = 0
  tape = false
  /** Le perso a esquivé au dernier moment : son coup va l'emporter. */
  trompe = false
  /** Un coup part vers lui : il lui fait face. */
  vise = false
  /** Suspendu : à cette hauteur, et pendant ce temps. */
  private hauteur = 0
  private reste = 0
  /** Vers où il va s'élancer. */
  private elanX = 0
  private elanZ = 0

  constructor(private readonly depart: Place) {
    this.revenir()
  }

  /** Il peut être touché. */
  get debout(): boolean {
    return this.surSesPieds || this.enLAir
  }

  get surSesPieds(): boolean {
    return this.etat === 'garde' || this.etat === 'encaisse' || this.etat === 'attaque' || this.etat === 'sonné'
  }

  get enLAir(): boolean {
    return this.etat === 'suspendu' || this.etat === 'projeté'
  }

  /** Le temps avant que son coup porte. Infini s'il n'attaque pas, ou s'il a déjà frappé. */
  get avantLeCoup(): number {
    return this.etat === 'attaque' && this.depuis < this.prepare ? this.prepare - this.depuis : Infinity
  }

  /** Il se prépare à frapper, pendant ce temps. */
  attaquer(prepare: number): void {
    this.prepare = prepare
    this.trompe = false
    this.passer('attaque')
  }

  /** Neuf, à sa place. */
  revenir(): void {
    const { x, y, z, cap } = this.depart
    Object.assign(this, { x, y, z, cap: enRadians(cap), vx: 0, vy: 0, vz: 0, arret: 0, vise: false, tape: false, trompe: false, depuisTour: Infinity })
    this.passer('garde')
  }

  /** Un coup le touche. `dx`, `dz` : sa direction. `suspension` : combien de temps il peut rester en l'air. */
  recevoir(effet: Effet, dx: number, dz: number, arret: number, suspension: number): void {
    this.arret = arret
    this.vx = dx * effet.pousse
    this.vz = dz * effet.pousse
    this.vy = 0
    this.cap = Math.atan2(-dx, -dz)
    this.depuisTour = Infinity
    if (effet.genre === 'encaisse') {
      this.miroir = effet.miroir
      return this.passer('encaisse')
    }
    this.plie = effet.plie
    if (effet.genre === 'projette') {
      this.vy = effet.monte
      return this.passer('projeté')
    }
    if (effet.tourne) this.depuisTour = 0
    this.suspendre(this.y + effet.monte, suspension)
  }

  /** Il reste en l'air à cette hauteur, pendant ce temps. */
  suspendre(hauteur: number, duree: number): void {
    this.hauteur = hauteur
    this.reste = duree
    this.passer('suspendu')
  }

  /** Le fouet le tire jusque-là. */
  porter(x: number, y: number, z: number, dt: number): void {
    this.vx = (x - this.x) / dt
    this.vz = (z - this.z) / dt
    Object.assign(this, { x, y, z, plie: true })
    if (this.etat !== 'tenu') this.passer('tenu')
  }

  /** Lâché devant lui, encore sonné. */
  poser(terrain: Terrain, suspension: number): void {
    this.vx = this.vy = this.vz = 0
    const sol = terrain.sol(this.x, this.z, RAYON_PIEDS, this.y + MARCHE)
    if (sol && this.y - sol.hauteur < 0.6) {
      this.y = sol.hauteur
      this.miroir = false
      this.passer('encaisse')
    } else this.suspendre(this.y, suspension)
  }

  /** Avance d'un pas. Renvoie vrai s'il vient de s'écraser. `retour` : au bout de combien de temps il se reforme. */
  avancer(terrain: Terrain, perso: Vis, fond: number, retour: number, dt: number): boolean {
    this.tape = false
    if (this.arret > 0) {
      this.arret -= dt
      return false
    }
    this.depuis += dt
    this.depuisTour += dt
    switch (this.etat) {
      case 'garde':
      case 'encaisse':
        this.regarder(perso, dt)
        if (this.etat === 'encaisse' && this.depuis >= ENCAISSE) this.passer('garde')
        this.laisserPasser(perso)
        this.freiner(dt)
        this.glisser(terrain, dt)
        this.suivreLeSol(terrain)
        return false
      case 'attaque':
        this.frapper(perso, dt)
        this.glisser(terrain, dt)
        this.suivreLeSol(terrain)
        return false
      case 'sonné':
        if (this.depuis >= TITUBE) this.passer('garde')
        this.laisserPasser(perso)
        this.freiner(dt)
        this.glisser(terrain, dt)
        this.suivreLeSol(terrain)
        return false
      case 'suspendu':
        this.reste -= dt
        this.y += (this.hauteur - this.y) * (1 - Math.exp(-MONTEE * dt))
        this.freiner(dt)
        this.glisser(terrain, dt)
        if (this.reste <= 0) this.passer('projeté')
        return false
      // Le fouet le porte.
      case 'tenu':
        return false
      case 'projeté':
        return this.voler(terrain, fond, dt)
      case 'écrasé':
        this.freiner(dt)
        this.glisser(terrain, dt)
        if (this.depuis >= AU_SOL) this.passer('défait')
        return false
      case 'défait':
        if (this.depuis >= retour) {
          this.revenir()
          this.passer('revient')
        }
        return false
      case 'revient':
        if (this.depuis >= REVIENT) this.passer('garde')
        return false
    }
  }

  private passer(etat: EtatDeMannequin): void {
    this.etat = etat
    // Défait, il garde ce qu'il avait : écrasé au sol, ou éclaté contre un mur.
    if (etat !== 'défait') this.auSol = !this.enLAir
    this.depuis = 0
  }

  /** Il suit le perso des yeux, puis s'élance là où il était à cet instant : après, bouger suffit pour l'éviter. */
  private frapper(perso: Vis, dt: number): void {
    const { depuis, prepare } = this
    if (depuis < prepare - ELAN) {
      this.regarder(perso, dt, PIVOT)
      const loin = Math.hypot(perso.x - this.x, perso.z - this.z)
      const vite = borner(loin - ALLONGE, 0, BOND) / ELAN
      this.elanX = Math.sin(this.cap) * vite
      this.elanZ = Math.cos(this.cap) * vite
      this.vx = this.vz = 0
    } else if (depuis < prepare) {
      this.vx = this.elanX
      this.vz = this.elanZ
    } else {
      this.tape = depuis - dt < prepare
      if (this.tape) this.vx = this.vz = 0
      if (this.trompe && depuis >= prepare + 0.12) this.passer('sonné')
      else if (depuis >= prepare + SE_REPREND) this.passer('garde')
    }
  }

  private regarder({ x, z }: Vis, dt: number, vivacite = this.vise ? PIVOT : SUIT): void {
    const [ex, ez] = [x - this.x, z - this.z]
    const loin = Math.hypot(ex, ez)
    if (loin > ATTENTIF || loin < 0.05) return
    const vif = vivacite * dt
    this.cap += borner(angleCourt(Math.atan2(ex, ez) - this.cap), -vif, vif)
  }

  /** Le perso arrive sur lui : il s'écarte, sans jamais le ralentir. */
  private laisserPasser({ x, y, z }: Vis): void {
    const [ex, ez] = [this.x - x, this.z - z]
    const loin = Math.hypot(ex, ez)
    if (this.vise || loin >= LARGEUR || Math.abs(y - this.y) > HAUTEUR) return
    const [dx, dz] = loin > 0.01 ? [ex / loin, ez / loin] : [1, 0]
    this.x = x + dx * LARGEUR
    this.z = z + dz * LARGEUR
  }

  private voler(terrain: Terrain, fond: number, dt: number): boolean {
    this.vy -= GRAVITE * (this.plie ? PLANE : 1) * dt
    const vite = Math.hypot(this.vx, this.vz)
    const mur = this.glisser(terrain, dt)
    this.y += this.vy * dt
    if (this.y < fond) {
      this.passer('défait')
      return false
    }
    const sol = this.vy <= 0 ? terrain.sol(this.x, this.z, RAYON_PIEDS, this.y - this.vy * dt + MARCHE_EN_LAIR) : null
    const pose = sol !== null && sol.hauteur >= this.y
    if (pose) this.y = sol.hauteur
    // Projeté contre un mur, il y éclate.
    if (!pose && !(mur && vite > 5)) return false
    this.choc = Math.hypot(vite, this.vy)
    this.vx *= 0.8
    this.vz *= 0.8
    this.passer(pose ? 'écrasé' : 'défait')
    return true
  }

  private freiner(dt: number): void {
    const reste = Math.exp(-USURE * dt)
    this.vx *= reste
    this.vz *= reste
  }

  /** Avance à plat, et sort des murs. Renvoie vrai s'il en a touché un. */
  private glisser(terrain: Terrain, dt: number): boolean {
    this.x += this.vx * dt
    this.z += this.vz * dt
    const mur = terrain.mur(this.x, this.z, RAYON, this.y + MARCHE, this.y + HAUTEUR)
    if (!mur) return false
    this.x += mur.x * mur.profondeur
    this.z += mur.z * mur.profondeur
    return true
  }

  private suivreLeSol(terrain: Terrain): void {
    const sol = terrain.sol(this.x, this.z, RAYON_PIEDS, this.y + MARCHE)
    if (sol && sol.hauteur > this.y - MARCHE) this.y = sol.hauteur
    else {
      this.plie = false
      this.vy = 0
      this.passer('projeté')
    }
  }
}
