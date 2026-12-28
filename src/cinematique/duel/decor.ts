import * as THREE from 'three'
import { construireDecor } from '../../affichage/decor'
import type { Loge } from '../../affichage/loge'
import { hasard } from '../../commun/maths'
import { boite } from '../../ville/formes'
import type { Element, Matiere } from '../../ville/elements'
import { batir, peindre } from '../../voitures/garage'
import { ARENE } from './partition'

/** Ce que la scène pose sur le toit, et qui se casse : une camionnette, une cage d'escalier en parpaings, et une petite voiture restée là. */
const CAMIONNETTE = { a: -11, b: 0, cap: 0 }
const VOITURE = { a: -4.5, b: -9.5, cap: 1.25 }
/** La cage : son milieu, et ce qu'elle mesure. Sa face regarde l'ouest, vers eux. */
const CAGE = { a: 11, b: 0, large: 2.4, haut: 2.64, long: 3.6 }
const PESANTEUR = 22

interface Morceau {
  readonly images: readonly THREE.Mesh[]
  readonly place: THREE.Vector3
  readonly tour: THREE.Euler
  readonly vitesse: THREE.Vector3
  readonly toupie: THREE.Vector3
  /** La moitié de sa hauteur : il repose là. */
  readonly assise: number
  libre: boolean
  age: number
}

export class DecorDuDuel {
  private readonly morceaux: Morceau[] = []
  /** Ses images, pour le cacher tant que la scène n'est pas lancée. */
  private readonly posees: THREE.Mesh[] = []
  private readonly camionnette: THREE.Mesh[]
  private readonly tole: THREE.BufferGeometry
  private readonly tirage = hasard(73)
  private numero = 26000

  constructor(private readonly loge: Loge) {
    this.tole = this.auRepere(peindre(batir('van').entiere, 'grisAuto', 25000))
    this.camionnette = this.porter(this.tole)
    for (const image of this.camionnette) this.poser(image, CAMIONNETTE)
    for (const image of this.porter(this.auRepere(peindre(batir('citadine').entiere, 'verreAuto', 25500)))) this.poser(image, VOITURE)
    this.batirLaCage()
  }

  montrer(visible: boolean): void {
    for (const image of this.posees) image.visible = visible
  }

  /** La tôle plie sous un choc : ses sommets s'enfoncent autour du point, dans le sens du coup, et des éclats de verre volent. */
  bosser(ou: THREE.Vector3, vers: THREE.Vector3, force: number): void {
    const image = this.camionnette[0]!
    image.updateMatrixWorld(true)
    const ici = image.worldToLocal(ou.clone())
    const sens = vers.clone().normalize().applyQuaternion(image.quaternion.clone().invert())
    const positions = this.tole.getAttribute('position') as THREE.BufferAttribute
    const SOMMET = new THREE.Vector3()
    for (let i = 0; i < positions.count; i++) {
      SOMMET.fromBufferAttribute(positions, i)
      const loin = SOMMET.distanceTo(ici)
      if (loin > 1.7) continue
      const part = (1 - loin / 1.7) ** 1.4
      // Froissée : chaque sommet cède un peu plus ou un peu moins que son voisin.
      SOMMET.addScaledVector(sens, force * part * (0.55 + 0.3 * Math.sin(SOMMET.y * 11) * Math.sin(SOMMET.z * 13)))
      SOMMET.y -= force * part * 0.12
      positions.setXYZ(i, SOMMET.x, SOMMET.y, SOMMET.z)
    }
    positions.needsUpdate = true
    for (let i = 0; i < 26; i++) {
      this.lancer(this.morceau([0.05 + 0.13 * this.tirage(), 0.02, 0.04 + 0.09 * this.tirage()], ou, 'verreAuto'), vers.clone().negate(), 3 + 4 * this.tirage(), 3)
    }
  }

  /** Les parpaings pris dans le souffle s'envolent. */
  eclater(ou: THREE.Vector3, vers: THREE.Vector3, force: number): void {
    for (const morceau of this.morceaux) {
      const loin = morceau.place.distanceTo(ou)
      if (loin > 1.5 + force * 0.9) continue
      this.lancer(morceau, vers, force * (3 + 6 * (1 - loin / (1.5 + force * 0.9))), 4)
    }
    for (let i = 0; i < 18 * force; i++) {
      this.lancer(this.morceau([0.08 + 0.14 * this.tirage(), 0.08, 0.1 + 0.12 * this.tirage()], ou, 'beton'), vers, 2 + 6 * this.tirage(), 4)
    }
  }

  avancer(dt: number): void {
    for (const morceau of this.morceaux) {
      if (!morceau.libre) continue
      const { place, vitesse, toupie, tour, assise } = morceau
      vitesse.y -= PESANTEUR * dt
      place.addScaledVector(vitesse, dt)
      tour.set(tour.x + toupie.x * dt, tour.y + toupie.y * dt, tour.z + toupie.z * dt)
      const sol = ARENE.y + assise
      if (place.y < sol) {
        place.y = sol
        vitesse.y = Math.abs(vitesse.y) * 0.3
        vitesse.x *= 0.62
        vitesse.z *= 0.62
        toupie.multiplyScalar(0.55)
        if (vitesse.length() < 0.7) {
          // Au repos, il est à plat.
          vitesse.set(0, 0, 0)
          toupie.set(0, 0, 0)
          tour.x = Math.round(tour.x / (Math.PI / 2)) * (Math.PI / 2)
          tour.z = Math.round(tour.z / (Math.PI / 2)) * (Math.PI / 2)
          morceau.libre = false
        }
      }
      for (const image of morceau.images) {
        image.position.copy(place)
        image.rotation.copy(tour)
      }
    }
  }

  /** La place d'un point de la camionnette, pour y allumer ses feux. */
  get feux(): THREE.Vector3 {
    return new THREE.Vector3(ARENE.x + CAMIONNETTE.a, ARENE.y + 1.6, ARENE.z + CAMIONNETTE.b)
  }

  private porter(forme: THREE.BufferGeometry): THREE.Mesh[] {
    const images = this.loge.porter(forme)
    this.posees.push(...images)
    return images
  }

  private batirLaCage(): void {
    const { a, b, large, haut, long } = CAGE
    const [rangs, colonnes] = [4, 4]
    const [h, l] = [haut / rangs, long / colonnes]
    const piece = (x: number, y: number, z: number, taille: [number, number, number], matiere: Matiere = 'beton'): void => {
      const ou = new THREE.Vector3(ARENE.x + x, ARENE.y + y, ARENE.z + z)
      this.morceau(taille, ou, matiere)
    }
    // Sa face : des parpaings posés en quinconce.
    for (let rang = 0; rang < rangs; rang++) {
      for (let i = 0; i < colonnes; i++) piece(a - large / 2 + 0.14, h * (rang + 0.5), b - long / 2 + l * (i + 0.5), [0.28, h - 0.02, l - 0.02], (rang + i) % 5 === 0 ? 'crepi' : 'beton')
    }
    // Le dos, les côtés et le toit.
    piece(a + large / 2 - 0.14, haut / 2, b, [0.28, haut, long])
    for (const cote of [-1, 1]) piece(a, haut / 2, b + cote * (long / 2 - 0.14), [large - 0.56, haut, 0.28])
    for (const cote of [-1, 1]) piece(a, haut + 0.09, b + (cote * long) / 4, [large + 0.3, 0.18, long / 2 + 0.1], 'briqueSombre')
  }

  /** Une boîte qui peut voler, à sa place. */
  private morceau([large, haut, long]: readonly [number, number, number], ou: THREE.Vector3, matiere: Matiere): Morceau {
    const element: Element = boite([ou.x, ou.y - haut / 2, ou.z], [large, haut, long], matiere)
    const forme = construireDecor([element], this.numero++)
    forme.translate(-ou.x, -ou.y, -ou.z)
    const images = this.porter(forme)
    for (const image of images) image.position.copy(ou)
    const morceau: Morceau = { images, place: ou.clone(), tour: new THREE.Euler(), vitesse: new THREE.Vector3(), toupie: new THREE.Vector3(), assise: Math.min(large, haut, long) / 2, libre: false, age: 0 }
    this.morceaux.push(morceau)
    return morceau
  }

  private lancer(morceau: Morceau, vers: THREE.Vector3, vite: number, gerbe: number): void {
    const t = this.tirage
    morceau.libre = true
    morceau.vitesse
      .copy(vers)
      .normalize()
      .multiplyScalar(vite)
      .add(new THREE.Vector3((t() - 0.5) * gerbe, t() * gerbe, (t() - 0.5) * gerbe * 1.6))
    morceau.toupie.set((t() - 0.5) * 12, (t() - 0.5) * 6, (t() - 0.5) * 12)
  }

  /**
   * Une copie à elle : sa tôle plie, et elle se détruit avec la scène, sans toucher aux voitures de la rue.
   * Elles sont bâties autour de zéro : elles n'ont pas à se fondre dans l'air comme si elles étaient loin.
   */
  private auRepere(forme: THREE.BufferGeometry): THREE.BufferGeometry {
    const copie = forme.clone()
    const loin = copie.getAttribute('loin') as THREE.InterleavedBufferAttribute
    for (let i = 0; i < loin.count; i++) loin.setZ(i, 0)
    return copie
  }

  private poser(image: THREE.Mesh, { a, b, cap }: { a: number; b: number; cap: number }): void {
    image.position.set(ARENE.x + a, ARENE.y, ARENE.z + b)
    image.rotation.y = cap
  }
}
