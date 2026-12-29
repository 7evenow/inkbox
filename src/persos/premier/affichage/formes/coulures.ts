import * as THREE from 'three'
import { attributVif, materiau } from '../../../../affichage/materiau'
import ENCRE from '../../../../affichage/nuanceurs/encre.glsl?raw'
import type { Loge } from '../../../../affichage/loge'
import TRAIT from '../nuanceurs/flaque.glsl?raw'
import LIQUIDE from '../nuanceurs/liquide.glsl?raw'
import ENCRE_DE_NAPPE from '../nuanceurs/nappe-encre.frag.glsl?raw'
import COULEURS from '../nuanceurs/nappe.frag.glsl?raw'

/** Points en travers d'une coulure. */
const TRAVERS = 5

/** À plat sur le sol ; en l'air, elle se présente de face à l'œil. */
const SOMMETS = `
in vec3 sens;      // la direction de la coulure
in float ecart;    // l'écart à son milieu, signé, en mètres
in float bord;     // 0 au milieu, 1 au bord

uniform vec3 uMilieu;

out vec3 vPosition;
out float vBord;

void main() {
  vec3 face = normalize(cross(sens, cameraPosition - position) + vec3(1e-5, 0., 0.));
  vec3 plat = cross(vec3(0., 1., 0.), sens);
  vec3 travers = face;
  if (length(plat) > .2) {
    plat = normalize(plat);
    if (dot(face, plat) < 0.) face = -face;
    travers = normalize(mix(plat, face, smoothstep(.08, .45, position.y - uMilieu.y)));
  }
  vPosition = position + travers * ecart;
  vBord = bord;
  gl_Position = projectionMatrix * viewMatrix * vec4(vPosition, 1.);
}
`

/**
 * De l'encre qui court : des rubans noirs et liquides, peints comme ses flaques et ses traînées (le même bord de pinceau, le
 * même liseré). Des tubes ronds prenaient la lumière des lampes et viraient au gris, au mauve ou au doré.
 */
export class Coulures {
  private readonly forme = new THREE.BufferGeometry()
  private readonly positions: Float32Array
  private readonly sens: Float32Array
  private readonly ecarts: Float32Array
  private readonly uniformes = { uTemps: { value: 0 }, uImage: { value: 0 }, uMilieu: { value: new THREE.Vector3() } }

  constructor(loge: Loge, private readonly nombre: number, private readonly anneaux: number) {
    const sommets = nombre * anneaux * TRAVERS
    this.positions = new Float32Array(sommets * 3)
    this.sens = new Float32Array(sommets * 3)
    this.ecarts = new Float32Array(sommets)
    const bords = new Float32Array(sommets).map((_, i) => Math.abs((i % TRAVERS) / (TRAVERS - 1) - 0.5) * 2)
    this.forme.setAttribute('position', attributVif(this.positions, 3))
    this.forme.setAttribute('sens', attributVif(this.sens, 3))
    this.forme.setAttribute('ecart', attributVif(this.ecarts, 1))
    this.forme.setAttribute('bord', new THREE.BufferAttribute(bords, 1))
    const triangles: number[] = []
    for (let n = 0; n < nombre; n++) {
      for (let a = 0; a < anneaux - 1; a++) {
        for (let c = 0; c < TRAVERS - 1; c++) {
          const i = (n * anneaux + a) * TRAVERS + c
          triangles.push(i, i + TRAVERS, i + 1, i + 1, i + TRAVERS, i + TRAVERS + 1)
        }
      }
    }
    this.forme.setIndex(triangles)
    this.montrer(false)
    const options = { side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -8 }
    loge.ajouter({
      aplats: materiau(SOMMETS, [LIQUIDE, TRAIT, COULEURS], this.uniformes, options),
      encre: materiau(SOMMETS, [ENCRE, LIQUIDE, TRAIT, ENCRE_DE_NAPPE], this.uniformes, options),
    })(this.forme)
  }

  /** Pose une coulure le long de ces points. `large` : sa demi-largeur à cette part de sa longueur, en mètres. */
  poser(coulure: number, points: readonly THREE.Vector3[], large: (part: number) => number): void {
    const { positions, sens, ecarts, anneaux } = this
    let sommet = coulure * anneaux * TRAVERS
    for (let a = 0; a < anneaux; a++) {
      const point = points[a]!
      SENS.subVectors(points[Math.min(anneaux - 1, a + 1)]!, points[Math.max(0, a - 1)]!)
      if (SENS.lengthSq() < 1e-12) SENS.set(0, -1, 0)
      SENS.normalize()
      const demi = large(a / (anneaux - 1))
      for (let c = 0; c < TRAVERS; c++, sommet++) {
        // Chacune à sa hauteur : là où elles se croisent, elles ne scintillent pas.
        positions.set([point.x, point.y + 0.0009 * coulure, point.z], sommet * 3)
        sens.set([SENS.x, SENS.y, SENS.z], sommet * 3)
        ecarts[sommet] = (c / (TRAVERS - 1) - 0.5) * 2 * demi
      }
    }
  }

  /** L'âge de la coulée, en secondes, et le point autour duquel tournent ses reflets. */
  dater(age: number, milieu: THREE.Vector3): void {
    this.uniformes.uTemps.value = age
    this.uniformes.uImage.value = Math.floor(age * 12)
    this.uniformes.uMilieu.value.copy(milieu)
  }

  /** À appeler une fois toutes les coulures posées. */
  montrer(visible: boolean): void {
    this.forme.setDrawRange(0, visible ? this.nombre * (this.anneaux - 1) * (TRAVERS - 1) * 6 : 0)
    if (visible) for (const nom of ['position', 'sens', 'ecart']) this.forme.getAttribute(nom).needsUpdate = true
  }
}

const SENS = new THREE.Vector3()
