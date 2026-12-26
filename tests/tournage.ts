import { Camera } from '../src/affichage/camera'
import { Consignes } from '../src/affichage/consignes'
import { Vue } from '../src/affichage/vue'
import { PAS } from '../src/simulation/horloge'
import type { Solide } from '../src/simulation/terrain'
import type { RobotDe } from './robots'

export const IMAGE = 2 * PAS
const cacheLaVue = ({ element: { fin, role } }: Solide) => !fin && role !== 'invisible' && role !== 'limite'

/** Un robot filmé par la caméra du jeu, à 60 images par seconde. `vue` et `consignes` : celles du perso qu'il joue, s'il a les siennes. */
export class Tournage {
  readonly camera: Camera

  constructor(
    private readonly robot: RobotDe,
    readonly vue: Vue = new Vue(),
    private readonly consignes: Consignes = new Consignes(),
  ) {
    const { jeu, reglages } = robot
    this.camera = new Camera(jeu.terrain)
    this.camera.oeil.aspect = 16 / 9
    vue.retenir(jeu)
    vue.placer(jeu, 1)
    this.camera.poser(vue, reglages)
  }

  /** Une image qui dure `pas` pas de calcul : 2 pour 60 images par seconde. */
  image(pas = 2): void {
    for (let i = 0; i < pas; i++) {
      this.vue.retenir(this.robot.jeu)
      this.robot.pas()
    }
    this.filmer(pas)
  }

  /** Montre ce que le robot vient de faire. */
  filmer(pas = 2): void {
    this.vue.placer(this.robot.jeu, 1)
    this.camera.avancer(this.vue, this.robot.reglages, this.consignes, pas * PAS)
  }

  /** Vrai s'il y a un mur entre sa tête et la caméra. */
  get cache(): boolean {
    const { x, y, z } = this.camera.oeil.position
    const [dx, dy, dz] = [x - this.vue.x, y - this.vue.y - 1.2, z - this.vue.z]
    const loin = Math.hypot(dx, dy, dz)
    return this.robot.jeu.terrain.rayon(this.vue.x, this.vue.y + 1.2, this.vue.z, dx / loin, dy / loin, dz / loin, loin - 0.05, cacheLaVue) !== null
  }
}
