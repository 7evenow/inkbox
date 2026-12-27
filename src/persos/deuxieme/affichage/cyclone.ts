import * as THREE from 'three'
import type { Loge } from '../../../affichage/loge'
import { melanger, palier } from '../../../commun/maths'
import { type Ruban, Trainee } from './trainee'
import type { VueDuDeuxieme } from './vue'

/** Autant de rubans, qui font autant de tours autour d'elle pendant sa vrille. */
const [RUBANS, TOURS] = [4, 2.6]
/** À quelle distance d'elle ils tournent, là-haut, puis sur sa paume. Et à quelle hauteur est le milieu de son corps. En mètres. */
const [LARGE, SERRE, MILIEU] = [1.75, 0.16, 0.75]
const RUBAN: Ruban = { large: 0.13, reste: 0.42 }
/** Un point tous les tant de tours : ils restent ronds, même à peu d'images par seconde. */
const FINESSE = 0.045
/** Ils s'ouvrent pendant cette part de sa vrille. */
const S_OUVRE = 0.14

/** Sa vrille, tête en bas : des rubans de lumière tournent autour d'elle, larges là-haut, serrés sur sa paume en bas. C'est la tornade. */
export class Cyclone {
  private readonly rubans: readonly Trainee[]
  /** Où elle en était à l'image d'avant : sa part de vrille, et sa place. */
  private part = 0
  private readonly etait = new THREE.Vector3()

  constructor(loge: Loge) {
    this.rubans = Array.from({ length: RUBANS }, () => new Trainee(loge, 90))
  }

  oublier(): void {
    this.part = 0
    for (const ruban of this.rubans) ruban.oublier()
  }

  avancer({ x, y, z, scene }: VueDuDeuxieme, dt: number): void {
    const part = scene?.vrille ?? 0
    ICI.set(x, y + MILIEU, z)
    if (part <= this.part) this.part = part
    const pas = Math.max(1, Math.ceil(((part - this.part) * TOURS) / FINESSE))
    for (let i = 1; i <= pas; i++) {
      const la = melanger(this.part, part, i / pas)
      this.rubans.forEach((ruban, n) => {
        const angle = (la * TOURS + n / RUBANS) * Math.PI * 2 * (scene?.miroir ? -1 : 1)
        const loin = melanger(LARGE, SERRE, la ** 0.7)
        OU.lerpVectors(this.etait, ICI, i / pas)
        OU.x += Math.sin(angle) * loin
        OU.z += Math.cos(angle) * loin
        ruban.avancer(OU, part > 0 ? palier(0, S_OUVRE, la) : 0, dt / pas, RUBAN)
      })
    }
    this.part = part
    this.etait.copy(ICI)
  }
}

const [ICI, OU] = [new THREE.Vector3(), new THREE.Vector3()]
