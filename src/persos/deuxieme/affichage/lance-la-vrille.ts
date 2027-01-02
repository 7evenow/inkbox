import { borner } from '../../../commun/maths'
import type { Tour } from './tour'

/** Du bras qu'elle arme à l'explosion, puis le temps que sa main reste tendue, en secondes. Un vol court les presse : pas plus que cette part de son temps. */
const [BOUM, TENUE, PAS_PLUS] = [0.16, 0.06, 0.28]
/** Son bras est armé pendant cette part du temps avant l'explosion, puis il part. */
const ARME = 0.55

/**
 * Ce qui la fait vriller, c'est une paume : son bras se ramasse sous elle, part sur le côté, et l'explosion part vers le bas.
 * Ce côté-là monte, et tout son corps tourne. Elle ne se serre qu'ensuite.
 */
export class LanceLaVrille {
  private age = Infinity
  private boum = BOUM
  private tours = 0
  private reste = 0

  oublier(): void {
    this.age = Infinity
  }

  /** `tours` : positif vers sa gauche, c'est alors la main droite qui pousse. `temps` : ce qu'elle a pour tout faire, en secondes. */
  lancer(tours: number, temps: number): void {
    this.tours = tours
    this.boum = Math.min(BOUM, temps * PAS_PLUS)
    this.reste = temps - this.boum
    this.age = 0
  }

  /** Son bras est parti, ou va partir. */
  get prepare(): boolean {
    return this.age < this.boum
  }

  /** La main qui pousse : 1 la gauche, -1 la droite. */
  get main(): 1 | -1 {
    return this.tours > 0 ? -1 : 1
  }

  /** À quel point son bras est armé, puis tendu : l'un après l'autre, 0 ou 1. Ses poses ont leurs ressorts. */
  get arme(): number {
    return this.age < this.boum * ARME ? 1 : 0
  }

  get lance(): number {
    return this.age >= this.boum * ARME && this.age < this.boum + TENUE ? 1 : 0
  }

  /** À quelle vivacité son bras bouge : pressée, il va plus vite. */
  get vivacite(): number {
    return borner((55 * BOUM) / this.boum, 55, 90)
  }

  /** Vrai à l'image où sa paume explose : c'est là que son corps part. */
  avancer(vrille: Tour, dt: number): boolean {
    const avant = this.age
    this.age += dt
    if (avant >= this.boum || this.age < this.boum) return false
    vrille.lancer(this.tours, this.reste)
    return true
  }
}
