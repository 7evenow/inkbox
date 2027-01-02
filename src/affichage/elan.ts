import * as THREE from 'three'
import { Ressort } from '../commun/maths'

/** Un écart est presque effacé au bout de la durée demandée. */
const PRESQUE = 4.7

/**
 * L'élan d'un os. Quand il change de geste, l'écart entre son ancienne pose et la nouvelle s'efface comme un ressort
 * qui part avec la vitesse qu'il avait : rien ne saute, et le mouvement d'avant nourrit celui d'après.
 */
export class Elan {
  private readonly ecart = [new Ressort(), new Ressort(), new Ressort()] as const
  /** Où il était à l'image d'avant, et sa vitesse. */
  private readonly avant: number[]
  private readonly vitesse = [0, 0, 0]
  private neuf = true
  private actif = false

  constructor(private readonly tourne: boolean) {
    this.avant = tourne ? [0, 0, 0, 1] : [0, 0, 0]
  }

  /** Corrige cette pose. `coupe` : elle vient d'un nouveau geste. `duree` : le temps de s'y fondre, en secondes. Zéro : tout de suite. */
  suivre(pose: number[], coupe: boolean, duree: number, dt: number): void {
    const { ecart, avant, vitesse } = this
    if (coupe) {
      this.actif = duree > 0 && !this.neuf
      if (this.actif) {
        this.mesurer(avant, pose)
        ecart.forEach((ressort, i) => ressort.poser(ECART[i]!, vitesse[i]))
      }
    }
    if (this.actif) {
      let reste = 0
      ecart.forEach((ressort, i) => (reste += Math.abs((ECART[i] = ressort.avancer(0, PRESQUE / duree, dt)))))
      this.ajouter(pose)
      if (reste < 1e-4) this.actif = false
    }
    if (dt > 0) {
      this.mesurer(pose, avant)
      for (let i = 0; i < 3; i++) vitesse[i] = this.neuf ? 0 : ECART[i]! / dt
      this.neuf = false
    }
    for (let i = 0; i < pose.length; i++) avant[i] = pose[i]!
  }

  /** Ce qui sépare ces deux poses, dans `ECART` : un déplacement, ou un axe multiplié par un angle, par le plus court chemin. */
  private mesurer(de: readonly number[], a: readonly number[]): void {
    if (this.tourne) tourEntre(a, de, ECART)
    else for (let i = 0; i < 3; i++) ECART[i] = de[i]! - a[i]!
  }

  private ajouter(pose: number[]): void {
    if (this.tourne) tourner(pose, ECART)
    else for (let i = 0; i < 3; i++) pose[i]! += ECART[i]!
  }
}

/** La rotation qui mène de l'une à l'autre par le plus court chemin : un axe multiplié par un angle. */
export function tourEntre(de: ArrayLike<number>, a: ArrayLike<number>, dans: number[]): void {
  Q.fromArray(a as number[]).multiply(R.fromArray(de as number[]).conjugate())
  if (Q.w < 0) Q.set(-Q.x, -Q.y, -Q.z, -Q.w)
  const sinus = Math.hypot(Q.x, Q.y, Q.z)
  const facteur = sinus > 1e-6 ? (2 * Math.atan2(sinus, Q.w)) / sinus : 2
  dans[0] = Q.x * facteur
  dans[1] = Q.y * facteur
  dans[2] = Q.z * facteur
}

/** Ajoute ce tour-là à une rotation. */
export function tourner(pose: number[], tour: readonly number[]): void {
  const angle = Math.hypot(tour[0]!, tour[1]!, tour[2]!)
  const facteur = angle > 1e-6 ? Math.sin(angle / 2) / angle : 0.5
  Q.set(tour[0]! * facteur, tour[1]! * facteur, tour[2]! * facteur, Math.cos(angle / 2)).multiply(R.fromArray(pose)).normalize()
  Q.toArray(pose)
}

const ECART = [0, 0, 0]
const [Q, R] = [new THREE.Quaternion(), new THREE.Quaternion()]
