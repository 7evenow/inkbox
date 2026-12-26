import * as THREE from 'three'
import type { Loge } from '../../../affichage/loge'
import ENCRE from '../../../affichage/nuanceurs/encre.glsl?raw'
import { hasard } from '../../../commun/maths'
import ENCRE_DE_BOULE from './nuanceurs/boule-encre.frag.glsl?raw'
import COULEURS from './nuanceurs/boule.frag.glsl?raw'
import BOULE from './nuanceurs/boule.glsl?raw'
import SOMMETS from './nuanceurs/boule.vert.glsl?raw'
import BRULANT from './nuanceurs/brulant.glsl?raw'
import { type Suite, Volee } from './volee'

/** Les grosses font le volume, les gouttes giclent autour. Pour chaque taille : autant vivent à la fois, et leur finesse. */
const [GROSSES, GOUTTES] = [{ places: 80, finesse: 8 }, { places: 170, finesse: 4 }]
/** Plus petite que ça, c'est une goutte. En mètres. */
const GOUTTE = 0.24
/** Pour chacune : d'où elle part, jusqu'où elle va, de combien elle l'accompagne, sa vie, et jusqu'où va toute l'explosion. */
const CHAMPS = { depart: 3, jet: 3, elan: 3, vie: 4, portee: 1 } as const
const NUL = new THREE.Vector3()

/** La matière de ses explosions : des boules brûlantes qui jaillissent, gonflent, et se déchirent. */
export class Boules {
  private readonly grosses: Volee
  private readonly gouttes: Volee
  private readonly tirage = hasard(83)

  constructor(loge: Loge) {
    const nuanceurs = { sommets: [BRULANT, SOMMETS], aplats: [BRULANT, BOULE, COULEURS], encre: [BRULANT, BOULE, ENCRE, ENCRE_DE_BOULE] }
    const uNuage = { value: nuage() }
    const faire = ({ places, finesse }: typeof GROSSES) => new Volee(loge, boule(finesse), CHAMPS, places, nuanceurs, { uNuage })
    this.grosses = faire(GROSSES)
    this.gouttes = faire(GOUTTES)
  }

  vider(): void {
    this.grosses.vider()
    this.gouttes.vider()
  }

  avancer(dt: number): void {
    this.grosses.avancer(dt)
    this.gouttes.avancer(dt)
  }

  /** `jet` : jusqu'où elle est projetée. `rayon` : une fois gonflée, en mètres. `portee` : jusqu'où va l'explosion dont elle fait partie, plus rouge vers le bord. */
  naitre(ou: THREE.Vector3, jet: THREE.Vector3, rayon: number, duree: number, portee: number, { retard = 0, elan = NUL }: Suite = {}): void {
    const volee = rayon < GOUTTE ? this.gouttes : this.grosses
    const debut = volee.temps + retard
    volee.naitre(debut + duree, ou.toArray(), jet.toArray(), elan.toArray(), [debut, duree, rayon, this.tirage()], [portee])
  }
}

/** De quoi bosseler, colorier et déchirer leur matière : des nombres au hasard, lus par la carte graphique. */
function nuage(): THREE.Data3DTexture {
  const COTE = 32
  const tirage = hasard(19)
  const image = new THREE.Data3DTexture(Uint8Array.from({ length: COTE ** 3 }, () => tirage() * 256), COTE, COTE, COTE)
  image.format = THREE.RedFormat
  image.minFilter = image.magFilter = THREE.LinearFilter
  image.wrapS = image.wrapT = image.wrapR = THREE.RepeatWrapping
  image.unpackAlignment = 1
  image.needsUpdate = true
  return image
}

/** Une boule de rayon 1, faite de triangles tous presque pareils. `finesse` : en combien chaque arête d'un icosaèdre est coupée. */
function boule(finesse: number): THREE.BufferGeometry {
  const brute = new THREE.IcosahedronGeometry(1, finesse - 1).attributes.position!
  const rangs = new Map<string, number>()
  const places: number[] = []
  const index = Array.from({ length: brute.count }, (_, i) => {
    const point = [brute.getX(i), brute.getY(i), brute.getZ(i)]
    const cle = point.map((valeur) => valeur.toFixed(4)).join()
    if (!rangs.has(cle)) {
      rangs.set(cle, places.length / 3)
      places.push(...point)
    }
    return rangs.get(cle)!
  })
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(places, 3)).setIndex(index)
}
