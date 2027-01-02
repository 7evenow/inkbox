import * as THREE from 'three'
import { borner, lisser } from '../commun/maths'
import { plier, tourner } from './mains'
import type { Perso } from './perso'

/** Les points de la semelle sont ceux à moins de cette hauteur au repos, en mètres. */
const SEMELLE = 0.02
/** Au-delà, ce n'est plus un appui à rattraper : on ne corrige pas plus. */
const AU_PLUS = 0.15
/** Un pied va chercher un sol plus haut ou plus bas de tant au plus, en mètres : au-delà, c'est un mur ou un vide. Il y va, et s'y incline, à ces vivacités. */
const [RELIEF, SUIT_LE_SOL, S_INCLINE] = [0.34, 22, 14]
/** L'écart entre son talon et sa pointe, en mètres. Plus raide que ça de l'un à l'autre, c'est le nez d'une marche, pas une pente. Un pied s'incline au plus de tant, en radians, et seulement près du sol. */
const [PIED, NEZ, INCLINE, PRES_DU_SOL] = [0.12, 0.13, 0.45, 0.12]

/** Une jambe, de la hanche à la cheville, et le dessous de son pied. */
interface Jambe {
  readonly cuisse: THREE.Object3D
  readonly mollet: THREE.Object3D
  readonly pied: THREE.Object3D
  /** Les points de sa semelle, chacun dans le repère de l'os qui le porte. */
  readonly points: readonly { os: THREE.Object3D; ou: THREE.Vector3 }[]
  /** Le sol sous ce pied, par rapport à celui qui la porte, et sa pente d'avant en arrière. */
  relief: number
  pente: number
}

/** Le sol sous chaque pied. `hauteur` : en un point, ou null. `dose` : de 0 à 1. */
export interface Terrain {
  hauteur(x: number, z: number): number | null
  readonly dose: number
  readonly dt: number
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
      return { cuisse: perso.os(`cuisse${c}`), mollet: perso.os(`mollet${c}`), pied: perso.os(`pied${c}`), points: dessous.filter((_, i) => i % pas === 0), relief: 0, pente: 0 }
    })
  }

  /** De combien le terrain écarte un pied de l'autre, ou du sol plat, en mètres. */
  get relief(): number {
    return Math.max(...this.jambes.map(({ relief }) => Math.abs(relief)))
  }

  /**
   * À appeler une fois la pose écrite et le corps à sa place. `corps` : ce qui la porte tout entière, qu'on peut descendre.
   * `appui` : de 0 (les deux pieds peuvent être en l'air, comme à la course) à 1 (un pied au moins touche le sol).
   */
  poser(corps: THREE.Object3D, appui: number, terrain?: Terrain): void {
    const sol = this.perso.place.position.y
    if (terrain) this.epouser(corps, sol, terrain)
    const hauteurs = this.jambes.map((jambe) => hauteur(jambe) - sol - jambe.relief)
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

  /** Une marche, une pente : chaque pied se pose à sa hauteur. Son corps descend avec le pied le plus bas, l'autre jambe plie. */
  private epouser(corps: THREE.Object3D, sol: number, { hauteur: lire, dose, dt }: Terrain): void {
    this.perso.place.getWorldDirection(devant)
    const relatif = (x: number, z: number): number | null => {
      const ici = lire(x, z)
      return ici === null || Math.abs(ici - sol) > RELIEF ? null : ici - sol
    }
    for (const jambe of this.jambes) {
      const { x, y, z } = but.setFromMatrixPosition(jambe.pied.matrixWorld)
      const [pointe, talon] = [relatif(x + devant.x * PIED, z + devant.z * PIED), relatif(x - devant.x * PIED, z - devant.z * PIED)]
      const monte = pointe === null || talon === null || Math.abs(pointe - talon) > NEZ ? 0 : Math.atan2(pointe - talon, PIED * 2)
      // Le nez d'une marche : sa pointe y est déjà, tout son pied doit passer au-dessus.
      const marche = pointe !== null && talon !== null && Math.abs(pointe - talon) > NEZ
      const ici = relatif(x, z) ?? 0
      jambe.relief = lisser(jambe.relief, (marche ? Math.max(ici, pointe) : ici) * dose, SUIT_LE_SOL, dt)
      const pres = 1 - borner((y - sol - jambe.relief - CHEVILLE_AU_SOL) / PRES_DU_SOL, 0, 1)
      jambe.pente = lisser(jambe.pente, borner(monte, -INCLINE, INCLINE) * pres * dose, S_INCLINE, dt)
    }
    const plusBas = Math.min(...this.jambes.map(({ relief }) => relief))
    if (Math.abs(plusBas) > 0.001) {
      corps.position.y += plusBas
      corps.updateMatrixWorld(true)
    }
    for (const jambe of this.jambes) {
      const de = jambe.relief - plusBas
      if (de > 0.001) lever(jambe, de)
      if (Math.abs(jambe.pente) > 0.005) tourner(jambe.pied, avant.setFromAxisAngle(but.set(devant.z, 0, -devant.x), -jambe.pente))
    }
  }

  /** Elle n'est plus sur ses pieds : le prochain sol sera un autre. */
  oublier(): void {
    for (const jambe of this.jambes) jambe.relief = jambe.pente = 0
  }
}

const point = new THREE.Vector3()
const hauteur = ({ points }: Jambe): number => points.reduce((min, { os, ou }) => Math.min(min, point.copy(ou).applyMatrix4(os.matrixWorld).y), Infinity)

const [avant, apres] = [new THREE.Quaternion(), new THREE.Quaternion()]
const but = new THREE.Vector3()
const CHEVILLE = new THREE.Vector3()
const devant = new THREE.Vector3()
/** Sa cheville, pied à plat, est à cette hauteur, en mètres. */
const CHEVILLE_AU_SOL = 0.1

/** Remonte le pied de `de` mètres en pliant le genou ; il garde son orientation. */
function lever({ cuisse, mollet, pied }: Jambe, de: number): void {
  pied.getWorldQuaternion(avant)
  but.setFromMatrixPosition(pied.matrixWorld).y += de
  plier({ epaule: cuisse, coude: mollet, poignet: pied, creux: CHEVILLE }, but)
  pied.getWorldQuaternion(apres)
  tourner(pied, avant.multiply(apres.invert()))
}
