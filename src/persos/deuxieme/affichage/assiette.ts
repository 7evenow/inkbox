import * as THREE from 'three'
import { borner, Ressort } from '../../../commun/maths'

/** Ce qui la pousse de côté la couche dans son virage : de tant de radians par seconde pour chaque m/s. Elle se redresse à cette vivacité, et ne se couche jamais plus que ça, en radians. */
const [PENCHE, SE_REDRESSE, COUCHEE] = [0.9, 9, 0.85]
/** Elle s'aligne sur la pente de sa route à cette vivacité. */
const SUIT = 13
/** Emportée, elle roule d'autant plus vite au début que ce nombre est grand. */
const FREINE = 1.7
/** Un mur l'arrête net : ce n'est pas un virage. En m/s, en une image. */
const CHOC = 18

/**
 * Dans les airs, rien ne la tourne pour faire joli : ce sont ses mains. Elle se couche dans le virage où sa poussée l'emmène,
 * et se dresse ou plonge avec la pente de sa route : son corps montre toujours où elle va.
 */
export class Assiette {
  private readonly roulis = new Ressort()
  private readonly tangage = new Ressort()
  /** Une main l'a fait rouler : de quel côté, depuis quand, et en combien de temps, en secondes. */
  private tour = { sens: 0, depuis: 0, duree: 1 }

  oublier(): void {
    this.roulis.poser(0)
    this.tangage.poser(0)
    this.tour.sens = 0
  }

  /** Une seule main l'a poussée : elle roule tout entière autour de sa route, vite d'abord, puis de moins en moins. `sens` : 1 vers sa gauche. */
  emporter(sens: 1 | -1, duree: number): void {
    this.tour = { sens, depuis: 0, duree }
  }

  /** `deCote` : ce que sa vitesse vient de gagner vers sa gauche, en m/s. `pente` : de combien sa route la penche en avant, en radians. */
  avancer(deCote: number, pente: number, dt: number): void {
    this.roulis.vitesse += borner(deCote, -CHOC, CHOC) * PENCHE
    this.roulis.avancer(0, SE_REDRESSE, dt)
    this.tangage.avancer(pente, SUIT, dt)
    this.tour.depuis += dt
    if (this.tour.depuis >= this.tour.duree) this.tour.sens = 0
  }

  /** Autour de sa route, par-dessus ce qui la tourne déjà. */
  coucher(tour: THREE.Quaternion): void {
    const { sens, depuis, duree } = this.tour
    const reste = Math.max(0, 1 - depuis / duree)
    const roulis = COUCHEE * Math.tanh(this.roulis.valeur / COUCHEE) + sens * Math.PI * 2 * (1 - reste ** FREINE)
    if (Math.abs(this.tangage.valeur) > 1e-3) tour.premultiply(TOUR.setFromAxisAngle(A_SA_GAUCHE, this.tangage.valeur))
    if (Math.abs(roulis) > 1e-3) tour.premultiply(TOUR.setFromAxisAngle(DEVANT, -roulis))
  }
}

const TOUR = new THREE.Quaternion()
const [A_SA_GAUCHE, DEVANT] = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 1)]
