import { borner } from '../../commun/maths'

/**
 * L'encre qui gagne le toit par les bords. Au sec, au milieu, on se bat ; dedans, on est ralenti, puis des mains agrippent les chevilles,
 * et un tentacule arrive. Il faut s'en arracher à temps.
 */

/** Elle avance à cette vitesse, en m/s. */
const AVANCE = 0.7
/** Dedans, on ne va pas plus vite que ça, en m/s. */
export const PATAUGE = 3
/** Elle agrippe après ce temps-là, et le tentacule frappe ce temps-là après la prise, en secondes. */
export const [AGRIPPE_APRES, FRAPPE_APRES] = [0.45, 1.1]
/** Arraché, ou frappé, on a ce temps-là pour en sortir avant qu'elle reprenne, en secondes. */
const REPIT = 1.2
/** Au-dessus de ça, en mètres, on ne la touche pas. */
const AU_RAS = 0.35

export interface Bords {
  readonly x: readonly [number, number]
  readonly z: readonly [number, number]
}

export class Encre {
  /** De combien elle a mordu sur chaque bord, et jusqu'où elle va, en mètres. */
  marge = 0
  voulue = 0
  /** Là où elle le tient, et depuis quand, en secondes. Null : il est libre. */
  prise: { x: number; z: number; depuis: number } | null = null
  private dedans = 0
  private repit = 0
  private avant: { x: number; z: number } | null = null

  constructor(private readonly arene: Bords & { readonly y: number }) {}

  /** Le sol resté sec. */
  get sec(): Bords {
    const { x: [x0, x1], z: [z0, z1] } = this.arene
    return { x: [x0 + this.marge, x1 - this.marge], z: [z0 + this.marge, z1 - this.marge] }
  }

  contient(x: number, z: number): boolean {
    const { x: [x0, x1], z: [z0, z1] } = this.sec
    return x < x0 || x > x1 || z < z0 || z > z1
  }

  /** Le point au sec le plus proche, à `loin` mètres de l'encre. */
  auSec(x: number, z: number, loin = 1): { x: number; z: number } {
    const { x: [x0, x1], z: [z0, z1] } = this.sec
    return { x: borner(x, x0 + loin, x1 - loin), z: borner(z, z0 + loin, z1 - loin) }
  }

  /** Il s'en arrache. */
  lacher(): void {
    this.prise = null
    this.dedans = 0
    this.repit = REPIT
  }

  /**
   * À appeler une fois qu'il a bougé. `libre` : rien ne le met hors de sa portée.
   * Rend `agrippe` quand elle le prend, `frappe` quand le tentacule arrive.
   */
  avancer(corps: { x: number; y: number; z: number; vx: number; vz: number }, libre: boolean, dt: number): 'agrippe' | 'frappe' | null {
    this.marge = Math.min(this.voulue, this.marge + AVANCE * dt)
    const avant = this.avant ?? { x: corps.x, z: corps.z }
    this.repit -= dt
    let dit: 'agrippe' | 'frappe' | null = null
    if (this.prise) {
      const { x, z } = this.prise
      Object.assign(corps, { x, z, vx: 0, vz: 0 })
      if ((this.prise.depuis += dt) >= FRAPPE_APRES) {
        this.lacher()
        dit = 'frappe'
      }
    } else if (corps.y < this.arene.y + AU_RAS && this.contient(corps.x, corps.z)) {
      const [ex, ez] = [corps.x - avant.x, corps.z - avant.z]
      const fait = Math.hypot(ex, ez)
      // Au-delà, ce n’est pas un pas : il a été posé là.
      if (fait > PATAUGE * dt && fait < 0.5) {
        corps.x = avant.x + (ex / fait) * PATAUGE * dt
        corps.z = avant.z + (ez / fait) * PATAUGE * dt
      }
      if (libre && this.repit <= 0 && (this.dedans += dt) >= AGRIPPE_APRES) {
        this.prise = { x: corps.x, z: corps.z, depuis: 0 }
        dit = 'agrippe'
      }
    } else this.dedans = 0
    this.avant = { x: corps.x, z: corps.z }
    return dit
  }
}
