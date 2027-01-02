import * as THREE from 'three'
import { borner, Ressort } from '../../../commun/maths'
import { Tour } from './tour'

/** Ce qui la pousse de côté la couche dans son virage : de tant de radians par seconde pour chaque m/s. Elle se redresse à cette vivacité, et ne se couche jamais plus que ça, en radians. */
const [PENCHE, SE_REDRESSE, COUCHEE] = [0.9, 9, 0.85]
/** Elle s'aligne sur la pente de sa route à cette vivacité. */
const SUIT = 13
/** Un mur l'arrête net : ce n'est pas un virage. En m/s, en une image. */
const CHOC = 18

/**
 * Dans les airs, rien ne la tourne pour faire joli : ce sont ses mains. Elle se couche dans le virage où sa poussée l'emmène,
 * et se dresse ou plonge avec la pente de sa route : son corps montre toujours où elle va.
 */
export class Assiette {
  private readonly roulis = new Ressort()
  private readonly tangage = new Ressort()
  /** Ses explosions l'emportent : par-dessus elle-même, et autour de sa route. */
  readonly salto = new Tour()
  readonly vrille = new Tour()

  oublier(): void {
    this.roulis.poser(0)
    this.tangage.poser(0)
    this.salto.oublier()
    this.vrille.oublier()
  }

  /** Son cap saute de tant, en radians : ce qui la penche reste penché vers le même endroit de la ville. */
  tourner(de: number): void {
    const [cos, sin] = [Math.cos(de), Math.sin(de)]
    const { roulis, tangage } = this
    for (const quoi of ['valeur', 'vitesse'] as const) {
      const [r, t] = [roulis[quoi], tangage[quoi]]
      roulis[quoi] = r * cos - t * sin
      tangage[quoi] = t * cos + r * sin
    }
  }

  /** `deCote` : ce que sa vitesse vient de gagner vers sa gauche, en m/s. `pente` : de combien sa route la penche en avant, en radians. */
  avancer(deCote: number, pente: number, dt: number): void {
    this.roulis.vitesse += borner(deCote, -CHOC, CHOC) * PENCHE
    this.roulis.avancer(0, SE_REDRESSE, dt)
    this.tangage.avancer(pente, SUIT, dt)
    this.salto.avancer(dt)
    this.vrille.avancer(dt)
  }

  /** Autour de sa route, par-dessus ce qui la tourne déjà. */
  coucher(tour: THREE.Quaternion): void {
    const roulis = COUCHEE * Math.tanh(this.roulis.valeur / COUCHEE) + this.vrille.angle
    const tangage = this.tangage.valeur + this.salto.angle
    if (Math.abs(tangage) > 1e-3) tour.premultiply(TOUR.setFromAxisAngle(A_SA_GAUCHE, tangage))
    if (Math.abs(roulis) > 1e-3) tour.premultiply(TOUR.setFromAxisAngle(DEVANT, -roulis))
  }
}

const TOUR = new THREE.Quaternion()
const [A_SA_GAUCHE, DEVANT] = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 1)]
