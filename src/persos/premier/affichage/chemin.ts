import * as THREE from 'three'
import { borner } from '../../../commun/maths'

const IMAGES = 128

/** Par où il est passé, ces dernières images. */
export class Chemin {
  /** Ce que remplit `retrouver` : le point, la direction qui s'éloigne du sol ou du mur, et la gauche de sa route. */
  readonly ici = new THREE.Vector3()
  readonly haut = new THREE.Vector3(0, 1, 0)
  readonly cote = new THREE.Vector3(1, 0, 0)
  temps = 0
  private readonly passe = Array.from({ length: IMAGES }, () => ({ place: new THREE.Vector3(), dessus: new THREE.Vector3(0, 1, 0), chemin: 0, heure: 0 }))
  private tete = 0
  private retenues = 0

  effacer(): void {
    this.retenues = 0
  }

  get longueur(): number {
    return this.passe[this.tete]!.chemin
  }

  /** Sa vitesse, sur les dernières images. */
  get allure(): number {
    const ici = this.passe[this.tete]!
    const avant = this.passe[(this.tete - Math.min(3, Math.max(0, this.retenues - 1)) + IMAGES) % IMAGES]!
    return ici.heure > avant.heure ? (ici.chemin - avant.chemin) / (ici.heure - avant.heure) : 0
  }

  /** `pied` : sous lui, sur ce qu'il court. `dessus` : la direction qui s'en éloigne. */
  retenir(pied: THREE.Vector3, dessus: THREE.Vector3, dt: number): void {
    const avant = this.passe[this.tete]!
    this.temps += dt
    this.tete = (this.tete + 1) % IMAGES
    const ici = this.passe[this.tete]!
    ici.chemin = avant.chemin + (this.retenues > 0 ? avant.place.distanceTo(pied) : 0)
    ici.heure = this.temps
    ici.place.copy(pied)
    ici.dessus.copy(dessus)
    this.retenues = Math.min(IMAGES, this.retenues + 1)
  }

  /** Où il est passé il y a tant de secondes. Renvoie le chemin parcouru jusque-là, en mètres. */
  retrouver(depuis: number): number {
    const heure = this.temps - depuis
    let apres = this.passe[this.tete]!
    let avant = apres
    for (let recul = 1; recul < this.retenues && avant.heure > heure; recul++) {
      apres = avant
      avant = this.passe[(this.tete - recul + IMAGES) % IMAGES]!
    }
    const part = apres === avant ? 0 : borner((heure - avant.heure) / (apres.heure - avant.heure), 0, 1)
    this.ici.copy(avant.place).lerp(apres.place, part)
    this.haut.copy(avant.dessus).lerp(apres.dessus, part).normalize()
    SENS.subVectors(apres.place, avant.place)
    if (SENS.lengthSq() > 1e-8) this.cote.crossVectors(this.haut, SENS).normalize()
    return avant.chemin + (apres.chemin - avant.chemin) * part
  }
}

const SENS = new THREE.Vector3()
