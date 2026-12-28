import * as THREE from 'three'
import type { CombatDeBoss } from '../../simulation/boss/combat'

/**
 * Les plans de la fin d'un combat, filmée comme une scène : un plan par moment, qui coupe quand le moment change
 * et avance doucement ensuite.
 */

const [BUT, OEIL, VERS] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]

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
    const { elle, voiture, rang, face, poste } = final
    const { boss } = combat
    const sol = combat.definition.arene.y
    const { contact, devant } = poste
    // Chaque moment a son plan ; l'envol jusqu'à une voiture, le coup, puis ce qu'il en fait.
    const temps = final.temps === 'propulse' ? 'bond' : final.temps === 'impact' ? 'frappe' : final.temps
    const plan = `${temps} ${rang}`
    const coupe = plan !== this.vu
    this.vu = plan
    this.depuis = coupe ? 0 : this.depuis + dt
    const pousse = 1 - (1 - Math.min(1, this.depuis / 1.4)) ** 2
    const bord = rang === 1 ? -1 : 1
    /** Vise un point vu du coup : de côté, en hauteur, et vers lui. */
    const poser = (ou: THREE.Vector3, de: { x: number; y: number; z: number }, axe: { x: number; z: number }, cote: number, haut: number, avant: number): THREE.Vector3 =>
      ou.set(de.x + axe.x * avant - axe.z * cote * bord, de.y + haut, de.z + axe.z * avant + axe.x * cote * bord)
    if (temps === 'leve') {
      // Bas, dans son dos : lui, et les trois voitures qui montent.
      poser(OEIL, elle, face, 1.1, 0.55, -3.6 + pousse * 0.9)
      BUT.set(boss.x, sol + 2.2 + pousse * 1.6, boss.z)
    } else if (temps === 'bond') {
      // De côté : elle file, la voiture vient à sa rencontre.
      BUT.set((elle.x + voiture.ou.x) / 2, (elle.y + voiture.ou.y) / 2 + 0.6, (elle.z + voiture.ou.z) / 2)
      poser(OEIL, BUT, devant, 6.6, -0.6, -1.5)
    } else if (temps === 'fenetre') {
      // Presque arrêtée : près d'elle, la voiture plein cadre, et la caméra qui glisse autour.
      if (rang === 0) {
        poser(OEIL, contact, devant, 3.4 - pousse * 0.3, 0.5, -0.9 + pousse * 0.9)
        poser(BUT, contact, devant, 0, 0.15, 0.3)
      } else if (rang === 1) {
        // De l'autre côté, un peu dans son dos et au-dessus : le bras armé, et la voiture qui arrive en face.
        poser(OEIL, contact, devant, 3.3 - pousse * 0.3, 0.8, -2 + pousse * 0.6)
        poser(BUT, contact, devant, 0, -0.1, 0.7)
      } else {
        poser(OEIL, contact, devant, 3 + pousse * 0.6, -1.5, -0.2)
        poser(BUT, contact, devant, 0, 0.1, 0.4)
      }
    } else if (temps === 'frappe') {
      // Le contact, de profil.
      poser(OEIL, contact, devant, 4.3 - pousse * 0.6, 0.1, 0.3)
      poser(BUT, contact, devant, 0, -0.1, 0.2)
    } else if (temps === 'retour') {
      if (rang < final.voitures.length - 1) {
        // Par-dessus son épaule : la voiture s'écrase sur lui.
        poser(OEIL, poste.elle, devant, 2.2, 1.9, -3.4)
        BUT.set((voiture.ou.x + boss.x) / 2, (voiture.ou.y + boss.y) / 2 + 0.6, (voiture.ou.z + boss.z) / 2)
      } else {
        // La dernière : large, au ralenti, les trois sur lui.
        poser(OEIL, boss, face, 9 - pousse, 1.2, -2)
        BUT.set(boss.x, boss.y + 2, boss.z)
      }
    } else if (temps === 'tombe') {
      // Elle tombe devant le tas qui saute, puis se relève face à lui.
      // De trois quarts dos : sa réception au premier plan, et lui, en face.
      poser(OEIL, elle, face, 3.4 - pousse * 0.5, 0, -2.2)
      OEIL.y = sol + 0.9
      BUT.set(boss.x, boss.y + 0.9, boss.z).lerp(VERS.set(elle.x, elle.y + 0.7, elle.z), 0.6)
    } else {
      BUT.set(elle.x, elle.y + 0.8, elle.z)
      poser(OEIL, elle, face, 5.5, 0, 0)
      OEIL.y = sol + 0.7
    }
    OEIL.y = Math.max(sol + 0.45, OEIL.y)
    const part = coupe ? 1 : Math.min(1, dt * 7)
    this.oeil.lerp(OEIL, part)
    this.but.lerp(BUT, part)
    camera.position.copy(this.oeil)
    camera.lookAt(this.but)
    camera.updateMatrixWorld()
    return true
  }
}
