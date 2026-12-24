import { melanger, palier } from '../commun/maths'
import type { Sol, Terrain } from './terrain'

/** Largeur du perso face aux murs. */
export const RAYON = 0.32
/** Sa hauteur debout, et quand il se fait petit pour passer sous un obstacle. */
const DEBOUT = 1.7
export const BAISSE = 1.15
/** Hauteur de ses mains au-dessus de ses pieds, les bras levés. */
export const MAINS_LEVEES = 1.82
/** Largeur de ses appuis : il tient encore au bord d'une plateforme. */
export const RAYON_PIEDS = 0.2
/** Un obstacle plus bas se monte en courant, sans y penser. */
export const MARCHE = 0.45
/** En l'air, il attrape encore le haut d'un obstacle raté de peu. */
export const MARCHE_EN_LAIR = 0.25
/** De combien le sol peut descendre d'un coup sans qu'il décolle. */
const RECOLLEMENT = 0.25
/** À cette distance d'un mur, il le touche. */
const PEAU = 0.03
/** Avance maximale entre deux contrôles des murs : il ne peut pas en traverser un. */
const AVANCE_MAX = RAYON / 2
/** Vitesse à laquelle il rejoint la prise qu'il vient d'attraper, par seconde. */
const CALAGE = 14
/** Vitesse à laquelle l'image rattrape une marche montée d'un coup. */
const RATTRAPAGE = 20

/** Le corps du perso : où il est, où il va, et comment il se cogne au décor. */
export class Corps {
  x = 0
  y = 0
  z = 0
  vx = 0
  vy = 0
  vz = 0
  /** Direction du regard, en radians : 0 regarde vers +z. */
  cap = 0
  auSol = true
  readonly debout = DEBOUT
  hauteur = DEBOUT
  /** Mètres gagnés par mètre parcouru, vers +x et vers +z. */
  penteX = 0
  penteZ = 0
  auMur = false
  /** Direction vers laquelle le mur touché est tourné. */
  murX = 0
  murZ = 0
  /** Une marche se monte d'un coup, mais l'image la monte en douceur : ce qu'il lui reste à rattraper. */
  retard = 0

  /** Vitesse le long du sol. */
  get vitesse(): number {
    return Math.hypot(this.vx, this.vz)
  }

  /** Direction de sa course, en radians. À l'arrêt, celle de son regard. */
  get direction(): number {
    return this.vitesse > 1e-3 ? Math.atan2(this.vx, this.vz) : this.cap
  }

  /** Va dans cette direction, à cette vitesse. */
  filer(direction: number, vitesse: number): void {
    this.vx = Math.sin(direction) * vitesse
    this.vz = Math.cos(direction) * vitesse
  }

  /** Il se fait petit, ou n'a pas encore la place de se relever. */
  get bas(): boolean {
    return this.hauteur < DEBOUT
  }

  seBaisser(): void {
    this.hauteur = BAISSE
  }

  /** Faux quand quelque chose au-dessus de lui l'empêche de se tenir debout. Un mur qu'il touche ne compte pas. */
  peutSeRelever(terrain: Terrain): boolean {
    return !this.bas || terrain.mur(this.x, this.z, RAYON - PEAU, this.y + MARCHE, this.y + DEBOUT) === null
  }

  seRelever(terrain: Terrain): void {
    if (this.peutSeRelever(terrain)) this.hauteur = DEBOUT
  }

  /**
   * Un pas au sol : il suit le relief et longe les murs.
   * Renvoie faux quand il n'y a plus rien sous ses pieds.
   */
  suivreLeSol(terrain: Terrain, dt: number): boolean {
    const vitesse = this.vitesse
    const montee = vitesse > 0 ? (this.penteX * this.vx + this.penteZ * this.vz) / vitesse : 0
    const plat = 1 / Math.hypot(1, montee)
    this.vy = vitesse * plat * montee
    this.glisser(terrain, this.vx * plat * dt, this.vz * plat * dt, MARCHE)
    this.rattraper(dt)

    const sol = terrain.sol(this.x, this.z, RAYON_PIEDS, this.y + MARCHE)
    if (sol && sol.hauteur >= this.y - RECOLLEMENT) {
      this.retard -= sol.hauteur - this.y - this.vy * dt
      this.y = sol.hauteur
      this.penteX = sol.penteX
      this.penteZ = sol.penteZ
      return true
    }
    // Il décolle dans le prolongement du sol : une rampe le lance.
    this.vx *= plat
    this.vz *= plat
    this.y += this.vy * dt
    this.quitterLeSol()
    return false
  }

  /** Un pas en l'air. Renvoie la vitesse du choc s'il touche le sol, sinon null. */
  voler(terrain: Terrain, gravite: number, chuteMax: number, dt: number): number | null {
    const depart = this.y
    this.glisser(terrain, this.vx * dt, this.vz * dt, MARCHE_EN_LAIR)
    this.rattraper(dt)
    this.y += this.vy * dt - (gravite * dt * dt) / 2
    this.vy = Math.max(this.vy - gravite * dt, -chuteMax)

    if (this.vy > 0) {
      const plafond = terrain.plafond(this.x, this.z, RAYON * 0.9, depart + this.hauteur - 0.02)
      if (this.y + this.hauteur > plafond) {
        this.y = plafond - this.hauteur
        this.vy = 0
      }
    }

    const sol = terrain.sol(this.x, this.z, RAYON_PIEDS, depart + MARCHE_EN_LAIR)
    // Sur une rampe, le sol peut le rattraper pendant qu'il monte encore.
    const montee = sol ? Math.max(0, sol.penteX * this.vx + sol.penteZ * this.vz) : 0
    if (!sol || sol.hauteur < this.y || this.vy > montee) return null
    const choc = Math.max(0, -this.vy)
    this.retard -= Math.max(0, sol.hauteur - depart)
    this.prendrePied(sol)
    return choc
  }

  /** Un mouvement le porte jusqu'à ce point, sans contrôle des murs. Sa vitesse est celle de ce déplacement. */
  porter(x: number, y: number, z: number, dt: number): void {
    this.vx = (x - this.x) / dt
    this.vy = (y - this.y) / dt
    this.vz = (z - this.z) / dt
    this.x = x
    this.y = y
    this.z = z
    this.auMur = false
    this.rattraper(dt)
  }

  /**
   * Il tient une prise : sa place est là, et vient de bouger de `dx, dy, dz` pendant ce pas.
   * S'il n'y est pas encore tout à fait, l'écart s'efface en douceur.
   */
  tenir(x: number, y: number, z: number, dx: number, dy: number, dz: number, dt: number): void {
    const reste = Math.exp(-CALAGE * dt)
    this.porter(x + (this.x + dx - x) * reste, y + (this.y + dy - y) * reste, z + (this.z + dz - z) * reste, dt)
  }

  /** Trop près d'un mur, il s'en écarte d'un coup. */
  sortirDesMurs(terrain: Terrain): void {
    this.glisser(terrain, 0, 0, MARCHE_EN_LAIR)
  }

  prendrePied({ hauteur, penteX, penteZ }: Sol): void {
    this.y = hauteur
    this.penteX = penteX
    this.penteZ = penteZ
    this.vy = 0
    this.auSol = true
  }

  quitterLeSol(): void {
    this.auSol = false
    this.penteX = 0
    this.penteZ = 0
  }

  placer(x: number, y: number, z: number, cap: number): void {
    this.x = x
    this.y = y
    this.z = z
    this.cap = cap
    this.vx = this.vy = this.vz = 0
    this.penteX = this.penteZ = 0
    this.retard = 0
    this.hauteur = DEBOUT
    this.auSol = true
    this.auMur = false
  }

  /** Avance à plat, sort des murs, et garde la vitesse qui les longe. */
  private glisser(terrain: Terrain, dx: number, dz: number, marche: number): void {
    this.auMur = false
    const etapes = Math.max(1, Math.ceil(Math.hypot(dx, dz) / AVANCE_MAX))
    for (let i = 0; i < etapes; i++) {
      this.x += dx / etapes
      this.z += dz / etapes
      // Plusieurs essais : sortir d'un mur peut le pousser dans un autre.
      for (let essai = 0; essai < 3; essai++) {
        const mur = terrain.mur(this.x, this.z, RAYON + PEAU, this.y + marche, this.y + this.hauteur)
        if (!mur) break
        this.auMur = true
        this.murX = mur.x
        this.murZ = mur.z
        this.longer(mur.x, mur.z)
        const reste = dx * mur.x + dz * mur.z
        if (reste < 0) {
          dx -= mur.x * reste
          dz -= mur.z * reste
        }
        const dedans = mur.profondeur - PEAU
        if (dedans <= 0) break
        this.x += mur.x * dedans
        this.z += mur.z * dedans
      }
    }
  }

  /** Le mur mange la vitesse qui va vers lui. S'il est juste frôlé, rien n'est perdu. */
  private longer(murX: number, murZ: number): void {
    const versLeMur = this.vx * murX + this.vz * murZ
    if (versLeMur >= 0) return
    const avant = this.vitesse
    const apresX = this.vx - murX * versLeMur
    const apresZ = this.vz - murZ * versLeMur
    const apres = Math.hypot(apresX, apresZ)
    if (apres < 1e-6) {
      this.vx = this.vz = 0
      return
    }
    const garde = melanger(1, avant / apres, palier(0.75, 0.95, apres / avant))
    this.vx = apresX * garde
    this.vz = apresZ * garde
  }

  private rattraper(dt: number): void {
    this.retard *= Math.exp(-RATTRAPAGE * dt)
  }
}
