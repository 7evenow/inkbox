import { borner, lisser, palier } from '../../../commun/maths'

/** Elle vire entre ces deux vitesses de rotation, de pas du tout à tout à fait, en radians par seconde. Et la vivacité avec laquelle ça se voit. */
const [VIRE, SUIT] = [[0.5, 4], 13] as const
/** Elle se couche dans un virage : de tant par radian par seconde, et au plus de tant, en radians. */
const [SE_COUCHE, COUCHEE] = [0.13, 0.6]
/** Un ressort la couche et la redresse. Il dépasse un peu son but, puis y revient : elle a du poids. */
const [RESSORT, CALME, PAS] = [150, 16, 1 / 240]
/** Une explosion la lance : elle s'allonge, puis se ramasse à cette vivacité. En vol, plus vite : chaque coup de ses paumes l'allonge à nouveau. */
const [RETOMBE, RETOMBE_EN_VOL] = [2.4, 4.5]
/** Tout droit depuis un moment, entre ces deux temps, en secondes, elle s'allonge aussi, de cette part. */
const [TOUT_DROIT, ALLONGEE] = [[0.9, 2.6], 0.75] as const

/** Comment elle file, au ras du sol ou le long d'un mur : ce que sa route change à sa pose. */
export class Filee {
  /** De -1, à fond vers sa droite, à 1, vers sa gauche. */
  vire = 0
  /** De 0 à 1 : à quel point tout son corps s'allonge. */
  fond = 0
  /** De combien elle se couche sur le côté, en radians. Négatif : vers sa gauche. */
  couche = 0
  private elan = 0
  private poussee = 0
  private droit = 0

  oublier(): void {
    this.vire = this.fond = this.couche = this.elan = this.poussee = this.droit = 0
  }

  /** Une explosion vient de la lancer, avec cette force, de 0 à 1. */
  lancer(force = 1): void {
    this.poussee = Math.max(this.poussee, force)
  }

  /** `tourne` : à quelle vitesse sa route tourne, en radians par seconde. `penche` : de combien autre chose la couche déjà. `enVol` : rien ne la porte que ses mains. */
  avancer(tourne: number, penche: number, enVol: boolean, dt: number): void {
    this.vire = lisser(this.vire, Math.sign(tourne) * palier(...VIRE, Math.abs(tourne)), SUIT, dt)
    this.droit = !enVol && Math.abs(this.vire) < 0.2 ? this.droit + dt : 0
    this.poussee = lisser(this.poussee, 0, enVol ? RETOMBE_EN_VOL : RETOMBE, dt)
    this.fond = lisser(this.fond, Math.max(this.poussee, ALLONGEE * palier(...TOUT_DROIT, this.droit)), 16, dt)
    const but = penche - borner(tourne * SE_COUCHE, -COUCHEE, COUCHEE)
    const etapes = Math.ceil(dt / PAS)
    for (let i = 0; i < etapes; i++) {
      const h = dt / etapes
      this.elan = (this.elan + (but - this.couche) * RESSORT * h) * Math.exp(-CALME * h)
      this.couche += this.elan * h
    }
  }
}
