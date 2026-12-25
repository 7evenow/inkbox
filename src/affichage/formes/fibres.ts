import * as THREE from 'three'
import { attributVif, materiau } from '../materiau'
import { trianglesDeFils } from '../fils'
import ENCRE from '../nuanceurs/encre.glsl?raw'
import ENCRE_DE_FIBRE from '../nuanceurs/fibre-encre.frag.glsl?raw'
import COULEURS from '../nuanceurs/fibre.frag.glsl?raw'
import SOMMETS from '../nuanceurs/fibre.vert.glsl?raw'
import type { Rendu } from '../rendu'

/** Points autour d'une fibre, si rien n'est précisé. */
const COTES = 7

/** Un muscle d'encre : des fibres rondes qui se tressent, chacune cernée à l'encre. Une fibre sur quelques-unes est violette, au cœur. */
export class Fibres {
  private readonly forme = new THREE.BufferGeometry()
  private readonly positions: Float32Array
  private readonly normales: Float32Array
  /** Par sommet : la distance parcourue le long de la fibre, en mètres. */
  private readonly chemins: Float32Array
  private readonly parFibre: number
  private readonly autour: readonly (readonly [number, number])[]

  /** `anneaux` : points le long de chaque fibre. `coeur` : les violettes, ou les claires, presque blanches. `cotes` : points autour, plus nombreux si elles sont grosses. */
  constructor(rendu: Rendu, private readonly nombre: number, private readonly anneaux: number, coeur: (fibre: number) => boolean | 'claire', private readonly cotes = COTES) {
    this.parFibre = anneaux * cotes
    this.autour = Array.from({ length: cotes }, (_, c) => [Math.cos((c / cotes) * Math.PI * 2), Math.sin((c / cotes) * Math.PI * 2)] as const)
    const sommets = nombre * this.parFibre
    this.positions = new Float32Array(sommets * 3)
    this.normales = new Float32Array(sommets * 3)
    this.chemins = new Float32Array(sommets)
    const brins = new Float32Array(sommets * 3)
    for (let i = 0; i < sommets; i++) {
      const fibre = Math.floor(i / this.parFibre)
      brins.set([fibre, (i % cotes) / cotes, { true: 1, false: 0, claire: 2 }[`${coeur(fibre)}`]], i * 3)
    }
    this.forme.setAttribute('position', attributVif(this.positions, 3))
    this.forme.setAttribute('normal', attributVif(this.normales, 3))
    this.forme.setAttribute('chemin', attributVif(this.chemins, 1))
    this.forme.setAttribute('brin', new THREE.BufferAttribute(brins, 3))
    this.forme.setIndex(trianglesDeFils(nombre, anneaux, cotes))
    this.montrer(false)
    const options = { side: THREE.DoubleSide }
    rendu.ajouter({ aplats: materiau(SOMMETS, COULEURS, {}, options), encre: materiau(SOMMETS, [ENCRE, ENCRE_DE_FIBRE], {}, options), ombre: true })(this.forme)
  }

  /** Pose une fibre le long de ces points. `rayon` : son épaisseur à cette part de sa longueur, en mètres. */
  poser(fibre: number, points: readonly THREE.Vector3[], rayon: (part: number) => number): void {
    const { positions, normales, chemins, anneaux, autour } = this
    let sommet = fibre * this.parFibre
    let chemin = 0
    for (let a = 0; a < anneaux; a++) {
      const point = points[a]!
      const avant = points[Math.max(0, a - 1)]!
      if (a > 0) chemin += avant.distanceTo(point)
      SENS.subVectors(points[Math.min(anneaux - 1, a + 1)]!, avant)
      if (SENS.lengthSq() < 1e-12) SENS.set(0, -1, 0)
      SENS.normalize()
      // La direction en travers se transporte d'un anneau à l'autre : la fibre ne se vrille jamais.
      if (a === 0) COTE.set(Math.abs(SENS.y) > 0.9 ? 1 : 0, Math.abs(SENS.y) > 0.9 ? 0 : 1, 0)
      COTE.addScaledVector(SENS, -COTE.dot(SENS))
      if (COTE.lengthSq() < 1e-8) COTE.set(SENS.y, SENS.z, SENS.x).addScaledVector(SENS, -(SENS.x * SENS.y + SENS.y * SENS.z + SENS.z * SENS.x))
      COTE.normalize()
      DESSUS.crossVectors(SENS, COTE)
      const large = rayon(a / (anneaux - 1))
      // Le cœur de la boucle, des milliers de fois par image : tout est écrit à plat.
      for (const [x, y] of autour) {
        const [nx, ny, nz] = [COTE.x * x + DESSUS.x * y, COTE.y * x + DESSUS.y * y, COTE.z * x + DESSUS.z * y]
        const i = sommet * 3
        normales[i] = nx
        normales[i + 1] = ny
        normales[i + 2] = nz
        positions[i] = point.x + nx * large
        positions[i + 1] = point.y + ny * large
        positions[i + 2] = point.z + nz * large
        chemins[sommet++] = chemin
      }
    }
  }

  /** À appeler une fois toutes les fibres posées. */
  montrer(visible: boolean): void {
    this.forme.setDrawRange(0, visible ? this.nombre * (this.anneaux - 1) * this.cotes * 6 : 0)
    if (visible) for (const nom of ['position', 'normal', 'chemin']) this.forme.getAttribute(nom).needsUpdate = true
  }
}

const vecteur = () => new THREE.Vector3()
const [SENS, COTE, DESSUS] = [vecteur(), vecteur(), vecteur()]
