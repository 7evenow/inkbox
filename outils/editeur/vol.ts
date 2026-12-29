/**
 * Se promener dans la scène au clavier, en vue libre : ZQSD (les touches de ces places, quel que soit le clavier), Espace
 * pour monter, Ctrl pour descendre, Maj pour aller vite.
 */
import * as THREE from 'three'

const PAS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ControlLeft', 'ControlRight'])
/** En mètres par seconde, et avec Maj. */
const [VITESSE, VITE] = [4, 13]
/** Ctrl ne fait descendre qu'après ça : le temps de faire Ctrl+Z sans bouger, en secondes. */
const HESITE = 0.18

export class Vol {
  private readonly tenues = new Set<string>()
  private vite = false
  private ctrl = 0

  static touche(code: string): boolean {
    return PAS.has(code)
  }

  tient(code: string): boolean {
    return this.tenues.has(code)
  }

  appuyer(code: string, maj: boolean): void {
    this.tenues.add(code)
    this.vite = maj
  }

  relacher(code: string, maj: boolean): void {
    this.tenues.delete(code)
    this.vite = maj
  }

  /** Ctrl servait à un raccourci : on ne descend pas. */
  raccourci(): void {
    this.tenues.delete('ControlLeft')
    this.tenues.delete('ControlRight')
  }

  lacher(): void {
    this.tenues.clear()
    this.vite = false
  }

  /** De combien bouger pendant `dt` secondes, vu de cette caméra. Rien si aucune touche n'est tenue. */
  pas(dt: number, camera: THREE.Camera): THREE.Vector3 | null {
    const t = this.tenues
    const bas = t.has('ControlLeft') || t.has('ControlRight')
    this.ctrl = bas ? this.ctrl + dt : 0
    // Devant : là où la caméra regarde, à plat. La hauteur ne se change qu'avec Espace et Ctrl.
    const devant = camera.getWorldDirection(new THREE.Vector3()).setY(0).normalize()
    const droite = new THREE.Vector3(-devant.z, 0, devant.x)
    const pas = devant.multiplyScalar(Number(t.has('KeyW')) - Number(t.has('KeyS'))).addScaledVector(droite, Number(t.has('KeyD')) - Number(t.has('KeyA')))
    pas.y = Number(t.has('Space')) - Number(this.ctrl > HESITE)
    return pas.lengthSq() > 0 ? pas.normalize().multiplyScalar((this.vite ? VITE : VITESSE) * dt) : null
  }
}
