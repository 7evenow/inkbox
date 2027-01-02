import * as THREE from 'three'
import type { Perso } from '../../../affichage/perso'

/**
 * Le retour à son attente, quand elle s'arrête ou finit de s'occuper : le jeu ne l'y pose pas d'un bloc.
 * Chaque partie de son haut du corps rejoint la pose avec son propre retard : le dos d'abord, puis la tête, les bras, les mains en dernier.
 */

/** Le temps que met chaque os à rattraper la pose, en secondes. */
const RETARDS = { dos: 0.1, torse: 0.13, cou: 0.22, tete: 0.3, epauleG: 0.14, epauleD: 0.16, brasG: 0.22, brasD: 0.26, avantbrasG: 0.3, avantbrasD: 0.34, mainG: 0.38, mainD: 0.42 }

/** Combien de temps dure ce retour, et sur sa fin, en combien il s'efface, en secondes. */
const [DUREE, FIN] = [2.2, 0.9]
/** Ce qui traînait encore rejoint son geste en ce temps-là quand elle s'en va, en secondes. */
const QUITTE = 0.2

export class Reprise {
  private readonly os: { os: THREE.Object3D; retard: number; la: THREE.Quaternion }[]
  private reste = 0

  constructor(perso: Perso) {
    this.os = Object.entries(RETARDS).map(([nom, retard]) => ({ os: perso.os(nom), retard, la: perso.os(nom).quaternion.clone() }))
  }

  /** Elle vient de s'arrêter, ou de finir un geste. */
  commencer(): void {
    this.reste = DUREE
  }

  /** Vrai tant qu'elle n'a pas fini de revenir. */
  get enCours(): boolean {
    return this.reste > 0
  }

  /** Elle fait autre chose : ses gestes reprennent la main, sans que ce qui traînait encore saute à sa place. `dans` : en combien de temps, en secondes. */
  oublier(dans = QUITTE): void {
    this.reste = Math.min(this.reste, dans)
  }

  /** À appeler une fois la pose écrite. */
  avancer(dt: number): void {
    const force = Math.min(1, this.reste / FIN)
    this.reste = Math.max(0, this.reste - dt)
    for (const { os, retard, la } of this.os) {
      if (force > 0) os.quaternion.copy(la.slerp(os.quaternion, 1 - Math.exp(-dt / Math.max(1e-4, retard * force))))
      else la.copy(os.quaternion)
    }
  }
}
