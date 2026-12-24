import { borner, lisser, palier } from '../commun/maths'

/** Un rebond dure ce temps-là, en secondes, dont cette part écrasé au sol. */
const [PERIODE, CONTACT] = [0.46, 0.3]
/** Il monte jusque-là à pleine vitesse, en mètres. */
const HAUTEUR = 0.95

/** La masse d'encre rebondit sur ce qu'elle court : elle s'écrase, gicle, s'étire et retombe. */
export class Rebond {
  /** Vrai à l'image où elle touche. */
  touche = false
  private phase = 0
  private ampleur = 0

  /** Elle s'écrase maintenant. */
  tomber(): void {
    this.phase = 0
  }

  avancer(actif: boolean, allure: number, dt: number): void {
    const avant = this.phase
    this.phase += dt / PERIODE
    this.ampleur = lisser(this.ampleur, actif ? palier(3, 18, allure) : 0, 10, dt)
    this.touche = actif && Math.floor(this.phase) !== Math.floor(avant)
  }

  /** Où elle en était il y a tant de secondes : sa hauteur, et de -1 (étirée) à 1 (écrasée). */
  retrouver(depuis: number): { haut: number; ecrase: number } {
    const phase = this.phase - depuis / PERIODE
    if (phase < 0) return { haut: 0, ecrase: 0 }
    const part = phase % 1
    if (part < CONTACT) return { haut: 0, ecrase: Math.sin((part / CONTACT) * Math.PI) * borner(this.ampleur + 0.25, 0, 1) }
    const vol = (part - CONTACT) / (1 - CONTACT)
    return { haut: 4 * vol * (1 - vol) * HAUTEUR * this.ampleur, ecrase: -Math.abs(1 - 2 * vol) * this.ampleur }
  }
}
