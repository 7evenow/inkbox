import * as THREE from 'three'
import { tourner } from '../../../affichage/mains'
import type { Perso } from '../../../affichage/perso'
import { essai, montrerCurseurs } from './curseurs'

/**
 * Le buste vivant pendant qu'elle se déplace à pied : ce que les gestes ne disent pas, le jeu l'ajoute.
 * Les épaules suivent les bras avec un temps de retard, et le buste se tord avec elles. Elle se penche quand elle accélère et se retient quand elle freine.
 * Rien ne la fait monter et descendre : Théo l'a refusé (un buste qui rebondit).
 */

/** La torsion : les degrés par mètre d'écart entre les deux mains (l'une devant, l'autre derrière), sa limite, et la vivacité avec laquelle elle suit. */
const [TORSION, TORDU, VIF] = [22, 7, 16]
/** La part de chaque os dans la torsion : le cou et la tête la rendent, elle regarde où elle va. */
const TOURS: Record<string, number> = { dos: 0.35, torse: 0.65, cou: -0.5, tete: -0.5, epauleG: 0.45, epauleD: 0.45 }
/** La part de chaque os quand elle se penche (élan et frein) : le cou et la tête en rendent, le regard reste devant. */
const PARTS: [string, number][] = [['dos', 0.45], ['torse', 0.65], ['cou', -0.5], ['tete', -0.55]]

const borner = (v: number, a: number) => Math.max(-a, Math.min(a, v))

export class Buste {
  private readonly mains: THREE.Object3D[]
  private tour = 0
  private readonly os: { nom: string; os: THREE.Object3D; part: number; avant: THREE.Quaternion; ecrit: THREE.Quaternion }[]
  private vitesse = 0
  /** Le balancement des bras : chaque os, sa position moyenne, et ce qu'on a écrit par-dessus. */
  private readonly bras: { os: THREE.Object3D; moyen: THREE.Quaternion; avant: THREE.Quaternion; ecrit: THREE.Quaternion }[]
  private readonly bassin: { os: THREE.Object3D; moyen: number | null; avant: THREE.Vector3; ecrit: THREE.Vector3 }
  private allure = 0
  private force = 0
  /** De 0 à 1 : elle est sur ses pieds. Elle y passe en douceur, sinon son buste sauterait d'un penché à l'autre. */
  private aPied = 0
  private readonly place = new THREE.Vector3()
  private readonly sens = new THREE.Quaternion()
  private readonly axe = new THREE.Vector3()
  private readonly rotation = new THREE.Quaternion()

  constructor(private readonly perso: Perso) {
    const un = (nom: string, part: number) => ({ nom, os: perso.os(nom), part, avant: perso.os(nom).quaternion.clone(), ecrit: perso.os(nom).quaternion.clone() })
    this.os = [...PARTS.map(([nom, part]) => un(nom, part)), un('epauleG', 0), un('epauleD', 0)]
    this.mains = [perso.os('mainG'), perso.os('mainD')]
    this.bras = ['brasG', 'brasD', 'avantbrasG', 'avantbrasD'].map((nom) => {
      const q = perso.os(nom).quaternion
      return { os: perso.os(nom), moyen: q.clone(), avant: q.clone(), ecrit: q.clone() }
    })
    const bassin = perso.os('bassin')
    this.bassin = { os: bassin, moyen: null, avant: bassin.position.clone(), ecrit: bassin.position.clone() }
  }

  /** Avant d'écrire les gestes : on retire ce qu'on avait ajouté, pour que rien ne s'accumule. */
  retirer(): void {
    for (const { os, avant, ecrit } of [...this.os, ...this.bras]) if (os.quaternion.equals(ecrit)) os.quaternion.copy(avant)
    const { os, avant, ecrit } = this.bassin
    if (os.position.equals(ecrit)) os.position.copy(avant)
  }

  /** Avant que les pieds ne soient posés : le curseur du rebond monte et descend le bassin plus ou moins. */
  rebondir(dt: number): void {
    const b = this.bassin
    b.ecrit.copy(b.avant.copy(b.os.position))
    const la = b.os.getWorldPosition(this.place)
    const y = la.y - this.perso.place.position.y
    b.moyen = b.moyen === null ? y : b.moyen + (y - b.moyen) * (1 - Math.exp(-2.5 * dt))
    const plus = (y - b.moyen) * (essai.rebond - 1) * this.force
    if (Math.abs(plus) < 1e-4) return
    la.y += plus
    b.ecrit.copy(b.os.position.copy(b.os.parent!.worldToLocal(la)))
    b.os.updateMatrixWorld(true)
  }

  /** La pose écrite et le corps à sa place. `aPied` : elle se tient, marche ou court, au sol. */
  ajouter(aPied: boolean, vitesse: number, dt: number): void {
    for (const o of this.os) o.ecrit.copy(o.avant.copy(o.os.quaternion))
    if (dt <= 0) return
    const suivre = (de: number, vers: number, vif: number) => de + (vers - de) * (1 - Math.exp(-vif * dt))
    this.allure = suivre(this.allure, borner((vitesse - this.vitesse) / dt, 20), 5)
    this.vitesse = vitesse
    this.force = suivre(this.force, aPied ? Math.min(1, vitesse / 5) : 0, 7)
    // De combien la main gauche est devant la droite, dans son repère à elle.
    const [g, d] = this.mains.map((m) => this.perso.place.worldToLocal(m.getWorldPosition(this.place)).z) as [number, number]
    this.tour = suivre(this.tour, borner((g - d) * TORSION, TORDU) * this.force, VIF)
    this.aPied = suivre(this.aPied, aPied ? 1 : 0, 12)
    const elan = borner(this.allure * 0.7, 9) * this.aPied
    this.perso.place.getWorldQuaternion(this.sens)
    if (this.force > 0.5) montrerCurseurs()
    const ample = 1 + (essai.bras - 1) * this.force
    for (const b of this.bras) {
      b.ecrit.copy(b.avant.copy(b.os.quaternion))
      b.moyen.slerp(b.os.quaternion, 1 - Math.exp(-2 * dt))
      if (Math.abs(ample - 1) > 1e-3) b.ecrit.copy(b.os.quaternion.copy(this.rotation.copy(b.moyen).slerp(b.avant, ample)))
    }
    for (const o of this.os) {
      // Autour de son travers, pour se pencher : + vers l'avant.
      this.pivoter(o.os, this.axe.set(1, 0, 0), (o.part > 0 ? o.part * elan : 0) + o.part * essai.penche * this.force)
      // Debout, pour se tordre : la main gauche devant, l'épaule gauche avance (elle est du côté +x).
      this.pivoter(o.os, this.axe.set(0, 1, 0), -this.tour * TOURS[o.nom]! * (essai.torsion - 1))
      o.ecrit.copy(o.os.quaternion)
    }
  }

  /** Tourne l'os autour d'un de ses axes à elle. */
  private pivoter(os: THREE.Object3D, axe: THREE.Vector3, degres: number): void {
    if (Math.abs(degres) < 0.01) return
    tourner(os, this.rotation.setFromAxisAngle(axe.applyQuaternion(this.sens), THREE.MathUtils.degToRad(degres)))
  }
}
