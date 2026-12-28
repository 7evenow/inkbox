import * as THREE from 'three'
import { type Danger, estFigee, front } from '../../simulation/boss/dangers'
import { approcher, borner } from '../../commun/maths'
import { type Loge, ORDRE } from '../loge'
import { attributVif, materiau } from '../materiau'
import COULEURS from './nuanceurs/bande.frag.glsl?raw'
import SOMMETS from './nuanceurs/bande.vert.glsl?raw'

/** Autant de bandes à la fois, au plus. */
const BANDES = 10
/** Elle paraît en ce temps, et s'efface en celui-ci une fois passée, en secondes. */
const [PARAIT, S_EFFACE] = [0.16, 0.22]
/** Elle flotte à peine au-dessus du sol, en mètres. */
const AU_RAS = 0.035

/** Elle se fond dans l'image, sans trait autour, et ne cache rien. */
const LUEUR = { transparent: true, depthWrite: false, side: THREE.DoubleSide } as const

/** Une bande au sol : par où une grosse attaque va passer. */
class Bande {
  private readonly forme = new THREE.BufferGeometry()
  private readonly positions = new Float32Array(12)
  private readonly uniformes = {
    uTemps: { value: 0 },
    /** Sa longueur et sa largeur, en mètres. */
    uTaille: { value: new THREE.Vector2(1, 1) },
    /** De 0 à 1 : à quel point elle est là, et à quel point l'attaque est prête. */
    uLa: { value: 0 },
    uPrete: { value: 0 },
    /** Elle ne bougera plus. */
    uFigee: { value: 0 },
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
    const { uTemps, uTaille, uLa, uPrete, uFigee, uFront } = this.uniformes
    const { danger } = this
    if (!danger) return
    uLa.value = approcher(uLa.value, vivant ? 1 : 0, dt / (vivant ? PARAIT : S_EFFACE))
    if (!vivant && uLa.value === 0) return this.effacer()
    uTemps.value += dt
    if (vivant) {
      const { x, y, z, dx, dz, large, long } = danger
      const [cx, cz] = [(dz * large) / 2, (-dx * large) / 2]
      this.positions.set([
        x - cx, y + AU_RAS, z - cz,
        x + dx * long - cx, y + AU_RAS, z + dz * long - cz,
        x + dx * long + cx, y + AU_RAS, z + dz * long + cz,
        x + cx, y + AU_RAS, z + cz,
      ])
      this.forme.getAttribute('position').needsUpdate = true
      uTaille.value.set(long, large)
      uPrete.value = borner(danger.age / danger.annonce, 0, 1)
      uFigee.value = approcher(uFigee.value, estFigee(danger) ? 1 : 0, dt / 0.08)
      uFront.value = front(danger)
    }
    this.forme.setDrawRange(0, 6)
  }

  prendre(danger: Danger): void {
    this.danger = danger
    this.uniformes.uLa.value = this.uniformes.uFigee.value = this.uniformes.uTemps.value = 0
  }

  effacer(): void {
    this.danger = null
    this.uniformes.uLa.value = 0
    this.forme.setDrawRange(0, 0)
  }
}

/** Ce qui est dessiné au sol, c'est ce qui touche : une bande par grosse attaque, qui clignote doucement, se remplit, puis se fige. */
export class Indicateurs {
  private readonly bandes: readonly Bande[]

  constructor(loge: Loge) {
    this.bandes = Array.from({ length: BANDES }, () => new Bande(loge))
  }

  avancer(dangers: readonly Danger[], dt: number): void {
    for (const danger of dangers) {
      if (this.bandes.some((bande) => bande.danger === danger)) continue
      this.bandes.find((bande) => bande.danger === null)?.prendre(danger)
    }
    for (const bande of this.bandes) bande.avancer(bande.danger !== null && dangers.includes(bande.danger), dt)
  }

  effacer(): void {
    for (const bande of this.bandes) bande.effacer()
  }
}
