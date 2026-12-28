import * as THREE from 'three'
import { type Danger, front } from '../../simulation/boss/dangers'
import { approcher, borner } from '../../commun/maths'
import { type Loge, ORDRE } from '../loge'
import { attributVif, materiau } from '../materiau'
import COULEURS from './nuanceurs/bande.frag.glsl?raw'
import SOMMETS from './nuanceurs/bande.vert.glsl?raw'

/** Le rayon de l'anneau d'un boss à découvert, en mètres. */
const RAYON_DE_L_ANNEAU = 1.7
/** Autant de bandes à la fois, au plus. */
const BANDES = 10
/** Elle paraît en ce temps, et s'efface en celui-ci une fois passée, en secondes. */
const [PARAIT, S_EFFACE] = [0.16, 0.22]
/** Elle flotte à peine au-dessus du sol, en mètres. */
const AU_RAS = 0.035

/** La nuit, ce qui est au sol brille en partie : ni la pluie ni les lampadaires ne l'effacent. */
const ADOUCIE = 0.4
/** Elle se fond dans l'image, sans trait autour, et ne cache rien. */
const LUEUR = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrcAlpha: THREE.ConstantAlphaFactor, blendAlpha: ADOUCIE, blendDstAlpha: THREE.OneMinusSrcAlphaFactor } as const

/** D'un bord à l'autre du toit, en x et en z. */
interface Bords {
  readonly x: readonly [number, number]
  readonly z: readonly [number, number]
}

/** Une bande au sol : par où une grosse attaque va passer. */
class Bande {
  private readonly forme = new THREE.BufferGeometry()
  private readonly positions = new Float32Array(12)
  private readonly uniformes = {
    /** 0 : une bande ; 1 : un disque ; 2 : l'anneau d'un boss à découvert ; 3 : un arc. */
    uForme: { value: 0 },
    /** D'un arc : d'où il part, en radians, de combien il tourne, et de quel côté. */
    uArc: { value: new THREE.Vector3(0, 0, 1) },
    /** D'un rond ou d'un arc : son milieu, et les bords du toit, d'où il ne déborde pas. */
    uCentre: { value: new THREE.Vector2() },
    uBords: { value: new THREE.Vector4(-1e5, 1e5, -1e5, 1e5) },
    uTemps: { value: 0 },
    /** Sa longueur et sa largeur, en mètres. */
    uTaille: { value: new THREE.Vector2(1, 1) },
    /** De 0 à 1 : à quel point elle est là, et à quel point l'attaque est prête. */
    uLa: { value: 0 },
    uPrete: { value: 0 },
    /** Ce que l'attaque a déjà parcouru, en mètres. */
    uFront: { value: -1 },
  }
  danger: Danger | null = null

  constructor(loge: Loge) {
    this.forme.setAttribute('position', attributVif(this.positions, 3))
    this.forme.setAttribute('coin', new THREE.Float32BufferAttribute([0, -1, 1, -1, 1, 1, 0, 1], 2))
    this.forme.setIndex([0, 1, 2, 0, 2, 3])
    loge.ajouter({
      aplats: materiau(SOMMETS, COULEURS, this.uniformes, LUEUR),
      encre: materiau(SOMMETS, COULEURS, this.uniformes, { visible: false }),
      ordre: ORDRE.peinture + 0.5,
    })(this.forme)
    this.forme.setDrawRange(0, 0)
  }

  /** `vivant` : son attaque est toujours en route. */
  avancer(vivant: boolean, dt: number): void {
    const { uForme, uTemps, uTaille, uLa, uPrete, uFront, uArc, uCentre } = this.uniformes
    const { danger } = this
    if (!danger) return
    uLa.value = approcher(uLa.value, vivant ? 1 : 0, dt / (vivant ? PARAIT : S_EFFACE))
    if (!vivant && uLa.value === 0) return this.effacer()
    uTemps.value += dt
    if (vivant) {
      const { genre, x, y, z, dx, dz, large, long, sens = 1 } = danger
      // Un arc et un cercle se lisent dans le carré qui les contient.
      const rayon = genre === 'cercle' ? long : genre === 'arc' ? large : null
      if (rayon === null) this.poser(x, y, z, dx, dz, large, long)
      else this.poser(x - rayon, y, z, 1, 0, rayon * 2, rayon * 2)
      uCentre.value.set(x, z)
      uForme.value = genre === 'arc' ? 3 : rayon === null ? 0 : 1
      uTaille.value.set(rayon === null ? long : rayon * 2, large)
      uArc.value.set(Math.atan2(dx, dz), long, sens)
      uPrete.value = borner(danger.age / danger.annonce, 0, 1)
      uFront.value = front(danger)
    }
    this.forme.setDrawRange(0, 6)
  }

  /** L'anneau d'un boss à découvert, autour de ce point. `la` : de 0 à 1. */
  entourer({ x, y, z }: Readonly<Record<'x' | 'y' | 'z', number>>, rayon: number, la: boolean, dt: number): void {
    const { uForme, uTemps, uTaille, uLa } = this.uniformes
    uLa.value = approcher(uLa.value, la ? 1 : 0, dt / (la ? PARAIT : S_EFFACE))
    if (uLa.value === 0) return void this.forme.setDrawRange(0, 0)
    uTemps.value += dt
    uForme.value = 2
    uTaille.value.set(rayon * 2, rayon * 2)
    this.poser(x - rayon, y, z, 1, 0, rayon * 2, rayon * 2)
    this.forme.setDrawRange(0, 6)
  }

  private poser(x: number, y: number, z: number, dx: number, dz: number, large: number, long: number): void {
    const [cx, cz] = [(dz * large) / 2, (-dx * large) / 2]
    this.positions.set([
      x - cx, y + AU_RAS, z - cz,
      x + dx * long - cx, y + AU_RAS, z + dz * long - cz,
      x + dx * long + cx, y + AU_RAS, z + dz * long + cz,
      x + cx, y + AU_RAS, z + cz,
    ])
    this.forme.getAttribute('position').needsUpdate = true
  }

  border({ x: [x0, x1], z: [z0, z1] }: Bords): void {
    this.uniformes.uBords.value.set(x0, x1, z0, z1)
  }

  prendre(danger: Danger): void {
    this.danger = danger
    this.uniformes.uLa.value = this.uniformes.uTemps.value = 0
  }

  effacer(): void {
    this.danger = null
    this.uniformes.uLa.value = 0
    this.forme.setDrawRange(0, 0)
  }
}

/** Ce qui est dessiné au sol, c'est ce qui touche : une bande par grosse attaque, qui clignote doucement et se remplit. */
export class Indicateurs {
  private readonly bandes: readonly Bande[]
  private readonly anneau: Bande
  private readonly ou = { x: 0, y: 0, z: 0 }

  constructor(loge: Loge) {
    this.bandes = Array.from({ length: BANDES }, () => new Bande(loge))
    this.anneau = new Bande(loge)
  }

  /** `ouvert` : où il se tient, à découvert. Null : il ne l'est pas. */
  avancer(dangers: readonly Danger[], ouvert: Readonly<Record<'x' | 'y' | 'z', number>> | null, dt: number): void {
    if (ouvert) Object.assign(this.ou, { x: ouvert.x, y: ouvert.y, z: ouvert.z })
    this.anneau.entourer(this.ou, RAYON_DE_L_ANNEAU, ouvert !== null, dt)
    for (const danger of dangers) {
      if (this.bandes.some((bande) => bande.danger === danger)) continue
      this.bandes.find((bande) => bande.danger === null)?.prendre(danger)
    }
    for (const bande of this.bandes) bande.avancer(bande.danger !== null && dangers.includes(bande.danger), dt)
  }

  /** Là où l'on se bat : un grand rond ne se dessine pas dans le vide. */
  border(bords: Bords): void {
    for (const bande of this.bandes) bande.border(bords)
  }

  effacer(): void {
    for (const bande of this.bandes) bande.effacer()
    this.anneau.effacer()
  }
}
