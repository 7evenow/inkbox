import * as THREE from 'three'
import { approcher, palier } from '../commun/maths'
import type { Evenement } from '../simulation/jeu'
import type { Gouttes } from './gouttes'
import { type Perso, uniformesFondu } from './perso'
import { Pinceau } from './pinceau'
import type { Rendu } from './rendu'
import { Coulee, DES_MAINS, DES_PIEDS, DU_CORPS } from './coulee'
import type { Vue } from './vue'

/** Il se change en encre en ce temps-là, puis ses couleurs reviennent. En secondes. */
const [NOIRCIT, REVIENT] = [0.07, 0.32]
/** Temps entre deux gouttes laissées en route. */
const RYTHME = 0.05
/** Le milieu de son corps, au-dessus de ses pieds, et son écart avec le mur, de là où le jeu le place. */
const [MILIEU, DU_MUR] = [0.9, 0.34]

/** La course d'encre à l'image : il prend sa forme d'ombre, s'étire derrière lui, et il laisse un trait de pinceau. */
export class EffetDeLaCourse {
  private readonly coulee: Coulee
  private readonly pieds: Coulee[]
  private readonly pinceau: Pinceau
  /** De 0 à 1 : à quel point il est en encre. */
  private force = 0
  private attente = 0
  /** Deux allures à l'essai : ses jambes fondent en une coulée, ou il court en entier. */
  allure: 'coulée' | 'coureur' = 'coulée'

  constructor(
    rendu: Rendu,
    private readonly perso: Perso,
    private readonly gouttes: Gouttes,
  ) {
    this.coulee = new Coulee(rendu, perso, 'bassin', DU_CORPS, 0.4, 0)
    this.pieds = ['piedG', 'piedD', 'mainG', 'mainD'].map((nom, i) => new Coulee(rendu, perso, nom, i < 2 ? DES_PIEDS : DES_MAINS, 0, i + 1))
    this.pinceau = new Pinceau(rendu)
  }

  reagir(evenement: Evenement, vue: Vue): void {
    if (evenement.nom === 'retour') this.effacer()
    const { x, y, z, vx, vy, vz, appui } = vue
    if (evenement.nom === 'reception' && vue.liquide) {
      const force = palier(4, 20, evenement.choc)
      this.gouttes.tacher([x, y + 0.01, z], [0, 1, 0], 8 + Math.round(6 * force), 0.7 + 0.4 * force)
      this.gouttes.eclater([x, y + 0.1, z], [0, 1, 0], 1 + 3 * force, 6 + Math.round(8 * force), y)
    }
    if (evenement.nom !== 'course d’encre') return
    const allure = Math.hypot(vx, vy, vz) || 1
    const sens = [vx / allure, vy / allure, vz / allure] as const
    const milieu = [x, y + MILIEU, z] as const
    if (evenement.genre === 'mur') this.gouttes.tacher([x - appui.nx * DU_MUR, y + 0.5, z - appui.nz * DU_MUR], [appui.nx, 0, appui.nz], 12, 1)
    else if (evenement.genre === 'fin') this.gouttes.eclater(milieu, sens, allure * 0.6, 9, y)
    else {
      if (vue.auSol) this.gouttes.tacher([x, y + 0.01, z], [0, 1, 0], 10, 0.9)
      this.gouttes.eclater(milieu, allure > 2 ? sens : [0, 1, 0], allure * 0.3, 10, evenement.genre === 'envol' ? -Infinity : y)
    }
  }

  /** À appeler une fois sa pose choisie : l'encre part de son corps. */
  avancer(vue: Vue, dt: number): void {
    this.force = approcher(this.force, vue.liquide ? 1 : 0, dt / (vue.liquide ? NOIRCIT : REVIENT))
    const { uCourant, uSens, uMilieu, uCoule, uEtire, uTemps } = uniformesFondu
    uCourant.value = palier(0, 1, this.force)
    uCoule.value = this.allure === 'coulée' ? uCourant.value : 0
    uTemps.value += dt
    this.perso.transformer(this.force > 0.5)
    const { vx, vy, vz } = vue
    const allure = Math.hypot(vx, vy, vz)
    if (this.force > 0) {
      uMilieu.value.setFromMatrixPosition(this.perso.os('dos').matrixWorld)
      if (vue.mouvement !== 'dash' && allure > 1) {
        SENS.set(vx / allure, vy / allure, vz / allure)
        if (uSens.value.dot(SENS) < 0) uSens.value.copy(SENS)
        else uSens.value.lerp(SENS, 1 - Math.exp(-25 * dt)).normalize()
      }
    }
    uEtire.value = (this.allure === 'coulée' ? 0.2 : 0.35) * uCourant.value * palier(4, 18, allure)
    DESSUS.set(0, 1, 0)
    if (vue.mouvement === 'mur d’encre') DESSUS.set(vue.appui.nx, 0, vue.appui.nz)
    for (const pied of this.pieds) pied.avancer(this.allure === 'coureur' ? this.force : 0, DESSUS, dt)
    this.coulee.avancer(this.allure === 'coulée' ? this.force : 0, DESSUS, dt)
    this.pinceau.avancer(vue, dt)
    this.goutter(vue, allure, dt)
  }

  /** Quelques gouttes se détachent de lui, et retombent derrière. */
  private goutter(vue: Vue, allure: number, dt: number): void {
    this.attente -= dt
    if (this.attente > 0 || !vue.liquide || allure < 6) return
    this.attente = RYTHME
    const { value: milieu } = uniformesFondu.uMilieu
    this.gouttes.semer([milieu.x, milieu.y, milieu.z], [vue.vx * 0.35, vue.vy * 0.35, vue.vz * 0.35], vue.auSol ? vue.y : -Infinity)
  }

  private effacer(): void {
    this.force = 0
    this.coulee.effacer()
    this.pinceau.effacer()
  }
}

const SENS = new THREE.Vector3()
const DESSUS = new THREE.Vector3()
