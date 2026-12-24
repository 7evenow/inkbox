import * as THREE from 'three'
import { borner, lisser } from '../commun/maths'
import { CENTRE } from '../simulation/mouvements/barre'
import type { Vue } from './vue'

/** Vitesse à laquelle son corps bascule : sur un mur, au sol, et en l'air. */
const [SUR_LE_MUR, AU_SOL, EN_L_AIR] = [22, 18, 9]
/** En l'air, il se couche sur sa trajectoire, de cette part de sa pente. Il plonge moins qu'il ne monte. */
const [SUIT_SA_PENTE, MONTE, PLONGE] = [0.8, 1.35, 0.55]
/** Droit vers le haut, il se redresse un peu : vu d'en dessous, on voit ses jambes courir. En radians. */
const REDRESSE = 0.5
/** Entre le mur et lui, dans le jeu. */
const DISTANCE = 0.35

const HAUT = new THREE.Vector3(0, 1, 0)
const A_GAUCHE = new THREE.Vector3(1, 0, 0)

/**
 * La posture de tout son corps quand il court en encre : debout sur le mur comme sur un sol, puis couché sur son vol.
 * `tour` et `place` s'ajoutent à sa place dans la ville, et à la direction de son regard.
 */
export class Posture {
  readonly tour = new THREE.Quaternion()
  readonly place = new THREE.Vector3()
  /** Il s'écarte du mur d'autant : ses pieds sont dessus, son corps devant. */
  private ecart = 0
  private readonly mur = new THREE.Vector3(0, 0, 1)

  avancer(vue: Vue, dt: number): void {
    const { appui, cap, vitesse, vy } = vue
    const surLeMur = vue.mouvement === 'mur d’encre'
    BUT.identity()
    if (surLeMur) {
      const { nx, nz, angle } = appui
      this.mur.set(nx, 0, nz)
      DEVANT.set(nz * Math.sin(angle), Math.cos(angle), -nx * Math.sin(angle))
      GAUCHE.crossVectors(this.mur, DEVANT)
      BUT.setFromRotationMatrix(BASE.makeBasis(GAUCHE, this.mur, DEVANT))
      BUT.multiply(TOUR.setFromAxisAngle(A_GAUCHE, -REDRESSE * Math.max(0, Math.cos(angle))))
      BUT.premultiply(TOUR.setFromAxisAngle(HAUT, -cap))
    } else if (vue.liquide && !vue.auSol) {
      const pente = borner(Math.atan2(vy, Math.max(vitesse, 1)) * SUIT_SA_PENTE, -PLONGE, MONTE)
      BUT.setFromAxisAngle(A_GAUCHE, -pente)
    }
    const vivacite = surLeMur ? SUR_LE_MUR : vue.auSol ? AU_SOL : EN_L_AIR
    this.tour.slerp(BUT, 1 - Math.exp(-vivacite * dt))
    this.ecart = lisser(this.ecart, surLeMur ? CENTRE * Math.cos(REDRESSE * Math.max(0, Math.cos(appui.angle))) - DISTANCE : 0, vivacite, dt)
    this.place.copy(this.mur).multiplyScalar(this.ecart).applyAxisAngle(HAUT, -cap)
  }
}

const [DEVANT, GAUCHE] = [new THREE.Vector3(), new THREE.Vector3()]
const [BUT, TOUR] = [new THREE.Quaternion(), new THREE.Quaternion()]
const BASE = new THREE.Matrix4()
