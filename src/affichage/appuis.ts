import * as THREE from 'three'
import { borner } from '../commun/maths'
import { plier, tourner } from './mains'
import type { Perso } from './perso'

/** Les points de la semelle sont ceux à moins de cette hauteur au repos, en mètres. */
const SEMELLE = 0.02
/** Au-delà, ce n'est plus un appui à rattraper : on ne corrige pas plus. */
const AU_PLUS = 0.15

/** Une jambe, de la hanche à la cheville, et le dessous de son pied. */
interface Jambe {
  readonly cuisse: THREE.Object3D
  readonly mollet: THREE.Object3D
  readonly pied: THREE.Object3D
  /** Les points de sa semelle, chacun dans le repère de l'os qui le porte. */
  readonly points: readonly { os: THREE.Object3D; ou: THREE.Vector3 }[]
}

/**
 * Pose ses pieds sur le sol, après que ses gestes sont mélangés : entre deux gestes, des jambes à mi-chemin les feraient
 * flotter ou s'enfoncer. Le sol est celui sur lequel elle se tient, plat.
 */
export class Appuis {
  private readonly jambes: readonly Jambe[]

  constructor(private readonly perso: Perso) {
    const { sommets, squelette } = perso.moule
    const [places, os, poids] = [sommets.getAttribute('position'), sommets.getAttribute('skinIndex'), sommets.getAttribute('skinWeight')]
    this.jambes = ['G', 'D'].map((c) => {
      const siens = new Set([`pied${c}`, `pointe${c}`])
      const dessous: { os: THREE.Object3D; ou: THREE.Vector3 }[] = []
      for (let i = 0; i < places.count; i++) {
        if (places.getY(i) > SEMELLE) continue
        for (let k = 0; k < 4; k++) {
          const j = os.getComponent(i, k)
          const nom = squelette.bones[j]!.name
          if (poids.getComponent(i, k) > 0.5 && siens.has(nom)) dessous.push({ os: perso.os(nom), ou: new THREE.Vector3().fromBufferAttribute(places, i).applyMatrix4(squelette.boneInverses[j]!) })
        }
      }
      // Une soixantaine de points suffisent à trouver le plus bas.
      const pas = Math.max(1, Math.floor(dessous.length / 60))
      return { cuisse: perso.os(`cuisse${c}`), mollet: perso.os(`mollet${c}`), pied: perso.os(`pied${c}`), points: dessous.filter((_, i) => i % pas === 0) }
    })
  }

  /**
   * À appeler une fois la pose écrite et le corps à sa place. `corps` : ce qui la porte tout entière, qu'on peut descendre.
   * `appui` : de 0 (les deux pieds peuvent être en l'air, comme à la course) à 1 (un pied au moins touche le sol).
   */
  poser(corps: THREE.Object3D, appui: number): void {
    const sol = this.perso.place.position.y
    const hauteurs = this.jambes.map((jambe) => hauteur(jambe) - sol)
    const descente = borner(Math.min(...hauteurs), 0, AU_PLUS) * appui
    if (descente > 0) {
      corps.position.y -= descente
      corps.updateMatrixWorld(true)
    }
    this.jambes.forEach((jambe, i) => {
      const enfonce = borner(descente - hauteurs[i]!, 0, AU_PLUS)
      if (enfonce > 0.001) lever(jambe, enfonce)
    })
  }
}

const point = new THREE.Vector3()
const hauteur = ({ points }: Jambe): number => points.reduce((min, { os, ou }) => Math.min(min, point.copy(ou).applyMatrix4(os.matrixWorld).y), Infinity)

const [avant, apres] = [new THREE.Quaternion(), new THREE.Quaternion()]
const but = new THREE.Vector3()
const CHEVILLE = new THREE.Vector3()

/** Remonte le pied de `de` mètres en pliant le genou ; il garde son orientation. */
function lever({ cuisse, mollet, pied }: Jambe, de: number): void {
  pied.getWorldQuaternion(avant)
  but.setFromMatrixPosition(pied.matrixWorld).y += de
  plier({ epaule: cuisse, coude: mollet, poignet: pied, creux: CHEVILLE }, but)
  pied.getWorldQuaternion(apres)
  tourner(pied, avant.multiply(apres.invert()))
}
