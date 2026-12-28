import { borner } from '../../commun/maths'

/**
 * L'encre qui couvre le toit. Il ne reste au sec qu'un rond, au milieu, qui se resserre : on s'y bat. Dedans, on est ralenti,
 * puis des mains agrippent les chevilles, et un tentacule arrive. Il faut s'en arracher à temps.
 */

/** Elle avance à cette vitesse, en m/s. */
const AVANCE = 2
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
  readonly y: number
}

export interface Point2 {
  readonly x: number
  readonly z: number
}

export class Encre {
  /** Le rayon du rond resté sec, et celui où il va, en mètres. */
  rayon: number
  voulu: number
  /** Là où elle le tient, et depuis quand, en secondes. Null : il est libre. */
  prise: { x: number; z: number; depuis: number } | null = null
  private dedans = 0
  private repit = 0
  private avant: { x: number; z: number } | null = null

  constructor(
    private readonly arene: Bords,
    readonly centre: Point2,
    dalle: Pick<Bords, 'x' | 'z'> = arene,
  ) {
    const { x, z } = dalle
    // Elle part des coins les plus loin : rien n'est encore pris.
    this.rayon = this.voulu = Math.max(...x.flatMap((bx) => z.map((bz) => Math.hypot(bx - centre.x, bz - centre.z))))
  }

  contient(x: number, z: number): boolean {
    return Math.hypot(x - this.centre.x, z - this.centre.z) > this.rayon
  }

  /** Le point au sec le plus proche, à `loin` mètres de l'encre, sans sortir du toit. */
  auSec(x: number, z: number, loin = 1): { x: number; z: number } {
    const { x: cx, z: cz } = this.centre
    const d = Math.hypot(x - cx, z - cz)
    const part = d > 0 ? Math.min(1, Math.max(0, this.rayon - loin) / d) : 0
    const { x: [x0, x1], z: [z0, z1] } = this.arene
    return { x: borner(cx + (x - cx) * part, x0 + 0.5, x1 - 0.5), z: borner(cz + (z - cz) * part, z0 + 0.5, z1 - 0.5) }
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
    this.rayon = this.rayon > this.voulu ? Math.max(this.voulu, this.rayon - AVANCE * dt) : Math.min(this.voulu, this.rayon + AVANCE * 3 * dt)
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
