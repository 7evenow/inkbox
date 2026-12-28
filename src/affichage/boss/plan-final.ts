import * as THREE from 'three'
import type { CombatDeBoss } from '../../simulation/boss/combat'

/**
 * Les plans de la fin d'un combat, filmée comme une scène : un plan par moment, qui coupe quand le moment change
 * et avance doucement ensuite.
 */

const [BUT, OEIL, DE_COTE, VERS] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]

export class PlanDuFinal {
  private vu = ''
  private depuis = 0
  private readonly oeil = new THREE.Vector3()
  private readonly but = new THREE.Vector3()

  /** Place la caméra si la scène se joue. Faux sinon. */
  filmer(camera: THREE.PerspectiveCamera, combat: CombatDeBoss | null, dt: number): boolean {
    const final = combat?.final
    if (!combat || !final) {
      this.vu = ''
      return false
    }
    const { elle, voiture, rang } = final
    const { boss } = combat
    const sol = combat.definition.arene.y
    // Frapper et renvoyer se filment d'un même plan.
    const temps = final.temps === 'retour' ? 'frappe' : final.temps === 'fenetre' ? 'fond' : final.temps
    const plan = `${temps} ${rang}`
    const coupe = plan !== this.vu
    this.vu = plan
    this.depuis = coupe ? 0 : this.depuis + dt
    // De elle à lui, et le travers.
    VERS.set(boss.x - elle.x, 0, boss.z - elle.z).normalize()
    DE_COTE.set(-VERS.z, 0, VERS.x).multiplyScalar(rang === 1 ? -1 : 1)
    const pousse = Math.min(1, this.depuis / 1.6)
    if (temps === 'leve') {
      // Bas, dans son dos : lui, et les trois voitures qui montent.
      OEIL.set(elle.x, sol + 0.9, elle.z).addScaledVector(VERS, -5.5 + pousse * 1.4).addScaledVector(DE_COTE, 1.8)
      BUT.set(boss.x, sol + 2.8, boss.z)
    } else if (temps === 'fond') {
      // De côté : elle et la voiture qui lui arrive dessus.
      BUT.set((elle.x + voiture.ou.x) / 2, (elle.y + voiture.ou.y) / 2 + 0.5, (elle.z + voiture.ou.z) / 2)
      OEIL.copy(BUT).addScaledVector(DE_COTE, 7.5 - pousse * 1.6).addScaledVector(VERS, -1.5)
      OEIL.y = Math.max(sol + 0.6, BUT.y - 0.9)
    } else if (temps === 'frappe') {
      // Par-dessus son épaule : la voiture file sur lui.
      OEIL.set(elle.x, elle.y + 1.4, elle.z).addScaledVector(VERS, -4).addScaledVector(DE_COTE, 2.4)
      BUT.set((voiture.ou.x + boss.x) / 2, (voiture.ou.y + boss.y) / 2 + 0.6, (voiture.ou.z + boss.z) / 2)
    } else {
      // Au ras du sol, de côté : la chute.
      BUT.set(elle.x, elle.y + 0.8, elle.z).lerp(VERS.set(boss.x, boss.y + 1, boss.z), temps === 'tombe' ? 0.4 : 0)
      OEIL.set(elle.x, sol + 0.7, elle.z).addScaledVector(DE_COTE, temps === 'tombe' ? 8 : 5.5)
    }
    const part = coupe ? 1 : Math.min(1, dt * 7)
    this.oeil.lerp(OEIL, part)
    this.but.lerp(BUT, part)
    camera.position.copy(this.oeil)
    camera.lookAt(this.but)
    camera.updateMatrixWorld()
    return true
  }
}
