import * as THREE from 'three'
import type { Loge } from '../../../../affichage/loge'
import { borner, palier } from '../../../../commun/maths'
import { Fibres } from './fibres'

/** Les fibres du tentacule, les points le long de chacune, et la part de sa longueur qui va du sol à la voiture : le reste s'enroule autour. */
const [BRINS, ANNEAUX, COTES, JUSQU_A_ELLE] = [9, 70, 8, 0.45]
/** Enroulé autour d'une voiture : le rayon en travers et en hauteur, les tours, et la longueur prise, en mètres. */
const [LARGE, HAUT, TOURS, PRIS] = [0.98, 0.78, 2.3, 1.8]
/** Son épaisseur au sol et au bout, en mètres. */
const [PIED, BOUT] = [0.36, 0.11]
/** De combien une voiture s'éloigne au plus de la mare qui la porte, en mètres. */
const SUIT = 1.6

const vecteur = () => new THREE.Vector3()

/** Un grand tentacule qui sort du sol, saisit une voiture par le milieu et la porte. */
export class Porteur {
  private readonly fibres: Fibres
  private readonly points = Array.from({ length: ANNEAUX }, vecteur)
  private temps = 0
  private racine: THREE.Vector3 | null = null

  /** `taille` : 1 pour une voiture ; une cheville est bien plus petite. */
  constructor(
    loge: Loge,
    private readonly taille = 1,
  ) {
    this.fibres = new Fibres(loge, BRINS, ANNEAUX, (n) => n % 3 === 0, COTES)
  }

  /** `elle` : le milieu de la voiture, `axe` : sa longueur. `sorti` : de 0, dans le sol, à 1, jusqu'à elle. `serre` : de 0 à 1, enroulé. */
  poser(elle: THREE.Vector3, axe: THREE.Vector3, sol: number, sorti: number, serre: number, dt: number, depuis?: THREE.Vector3): void {
    if (sorti <= 0.001) {
      this.racine = null
      return this.fibres.montrer(false)
    }
    const { taille } = this
    this.racine ??= new THREE.Vector3(depuis?.x ?? elle.x, sol - 0.2, depuis?.z ?? elle.z)
    // Pour une voiture, sa mare glisse sous elle : le tentacule reste une colonne, jamais un long tuyau à travers le toit.
    if (!depuis) {
      const loin = Math.hypot(elle.x - this.racine.x, elle.z - this.racine.z)
      const part = loin > SUIT ? 1 - SUIT / loin : 0
      this.racine.x += (elle.x - this.racine.x) * part
      this.racine.z += (elle.z - this.racine.z) * part
    }
    this.temps += dt
    const t = this.temps
    const racine = this.racine
    const sous = ELLE.copy(elle).addScaledVector(Y, -HAUT * taille)
    // Il monte droit du sol, puis se cambre jusque sous elle.
    const haut = Math.max(1.2, sous.y - racine.y)
    A.copy(racine).addScaledVector(Y, haut * 0.75)
    B.copy(sous).lerp(racine, 0.25).addScaledVector(Y, -haut * 0.12)
    TRAVERS.crossVectors(Y, axe).normalize()
    this.points.forEach((point, n) => {
      const s = n / (ANNEAUX - 1)
      if (s <= JUSQU_A_ELLE) {
        const u = s / JUSQU_A_ELLE
        const v = 1 - u
        point.set(0, 0, 0).addScaledVector(racine, v * v * v).addScaledVector(A, 3 * v * v * u).addScaledVector(B, 3 * v * u * u).addScaledVector(sous, u * u * u)
        // Une houle qui le parcourt.
        point.addScaledVector(TRAVERS, Math.sin(u * 5 - t * 6) * 0.22 * Math.sin(Math.PI * u))
      } else {
        const u = (s - JUSQU_A_ELLE) / (1 - JUSQU_A_ELLE)
        const angle = u * TOURS * Math.PI * 2 * (0.35 + 0.65 * serre)
        const large = 1 + 0.55 * (1 - serre)
        point
          .copy(elle)
          .addScaledVector(axe, (u - 0.15) * PRIS * taille * palier(0, 0.15, u))
          .addScaledVector(Y, -Math.cos(angle) * HAUT * taille * large)
          .addScaledVector(TRAVERS, Math.sin(angle) * LARGE * taille * large)
      }
    })
    const pousse = borner(sorti, 0, 1)
    for (let brin = 0; brin < BRINS; brin++) {
      const decale = (brin / BRINS) * Math.PI * 2
      const loin = brin % 3 === 0 ? 0.35 : 1
      const fibre = this.points.map((_, n) => {
        const s = (n / (ANNEAUX - 1)) * pousse
        const i = Math.min(ANNEAUX - 2, Math.floor(s * (ANNEAUX - 1)))
        const epais = (PIED + (BOUT - PIED) * palier(0, 0.7, s)) * (0.4 + 0.6 * taille)
        const tresse = decale + s * 14 - t * 3
        return (this.fils[n] ??= vecteur()).lerpVectors(this.points[i]!, this.points[i + 1]!, s * (ANNEAUX - 1) - i).addScaledVector(TRAVERS, Math.cos(tresse) * epais * 0.7 * loin).addScaledVector(Y, Math.sin(tresse) * epais * 0.7 * loin)
      })
      this.fibres.poser(brin, fibre, (part) => (PIED * (1 - part) * 0.42 + BOUT * 0.5) * (0.4 + 0.6 * taille) * (0.85 + 0.15 * Math.sin(part * 26 - t * 9 + brin)) * (1 - 0.8 * palier(0.85, 1, part)))
    }
    this.fibres.montrer(true)
  }

  private readonly fils: THREE.Vector3[] = []
}

const Y = new THREE.Vector3(0, 1, 0)
const [ELLE, A, B, TRAVERS] = [vecteur(), vecteur(), vecteur(), vecteur()]
