import * as THREE from 'three'
import { approcher, melanger, palier } from '../commun/maths'
import type { Evenement } from '../simulation/jeu'
import type { Gouttes } from './gouttes'
import { uniformesFondu } from './perso'
import type { Rendu } from './rendu'
import { Vague } from './vague'
import type { Vue } from './vue'

/** Il se change en encre en ce temps-là, puis ses couleurs reviennent. En secondes. */
const [NOIRCIT, REVIENT] = [0.07, 0.32]
/** Temps entre deux gouttes laissées en route. */
const RYTHME = 0.05
/** Le milieu de son corps, au-dessus de ses pieds, et son écart avec le mur, de là où le jeu le place. */
const [MILIEU, DU_MUR] = [0.9, 0.34]

/** La course d'encre à l'image : son corps devient une grande vague d'encre peinte au pinceau, où l'on devine ses yeux. */
export class EffetDeLaCourse {
  private readonly vague: Vague
  /** De 0 à 1 : à quel point il est en encre. */
  private force = 0
  private attente = 0
  private readonly dessus = new THREE.Vector3(0, 1, 0)
  /** Du milieu de son corps à ce sur quoi il court. */
  private ecart = MILIEU

  constructor(
    rendu: Rendu,
    private readonly gouttes: Gouttes,
  ) {
    this.vague = new Vague(rendu)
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
    const { uSens, uPeint } = uniformesFondu
    uPeint.value = palier(0, 1, this.force)
    const { vx, vy, vz } = vue
    const allure = Math.hypot(vx, vy, vz)
    if (this.force > 0 && vue.mouvement !== 'dash' && allure > 1) {
      SENS.set(vx / allure, vy / allure, vz / allure)
      if (uSens.value.dot(SENS) < 0) uSens.value.copy(SENS)
      else uSens.value.lerp(SENS, 1 - Math.exp(-25 * dt)).normalize()
    }
    this.seTourner(vue, allure, dt)
    PIED.set(vue.x, vue.y + MILIEU, vue.z).addScaledVector(this.dessus, -this.ecart)
    this.vague.avancer(this.force, PIED, this.dessus, uSens.value, dt)
    this.goutter(vue, allure, dt)
  }

  /** Ce qui est au-dessus de lui : loin du sol ou du mur, et en travers de sa route quand il vole. */
  private seTourner(vue: Vue, allure: number, dt: number): void {
    const surLeMur = vue.mouvement === 'mur d’encre'
    if (surLeMur) DESSUS.set(vue.appui.nx, 0, vue.appui.nz)
    else {
      DESSUS.set(0, 1, 0)
      if (!vue.auSol && allure > 1) {
        const { value: sens } = uniformesFondu.uSens
        // Presque à la verticale, il garde le côté qu'il avait.
        if (Math.abs(sens.y) > 0.9) DESSUS.copy(this.dessus)
        DESSUS.addScaledVector(sens, -DESSUS.dot(sens)).normalize()
      }
    }
    const part = this.force === 0 ? 1 : 1 - Math.exp(-16 * dt)
    this.dessus.lerp(DESSUS, part)
    if (this.dessus.lengthSq() < 0.01) this.dessus.copy(DESSUS)
    this.dessus.normalize()
    this.ecart = melanger(this.ecart, surLeMur ? DU_MUR : MILIEU, part)
  }

  /** Quelques gouttes se détachent de lui, et retombent derrière. */
  private goutter(vue: Vue, allure: number, dt: number): void {
    this.attente -= dt
    if (this.attente > 0 || !vue.liquide || allure < 6) return
    this.attente = RYTHME
    this.gouttes.semer([vue.x, vue.y + MILIEU, vue.z], [vue.vx * 0.35, vue.vy * 0.35, vue.vz * 0.35], vue.auSol ? vue.y : -Infinity)
  }

  private effacer(): void {
    this.force = 0
    this.vague.effacer()
  }
}

const SENS = new THREE.Vector3()
const DESSUS = new THREE.Vector3()
const PIED = new THREE.Vector3()
