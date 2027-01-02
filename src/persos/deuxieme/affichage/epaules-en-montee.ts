import * as THREE from 'three'
import { tourner } from '../../../affichage/mains'
import type { Perso } from '../../../affichage/perso'
import { palier, Ressort } from '../../../commun/maths'

/**
 * Ses épaules pendant la montée d'un saut. Les gestes du saut lui tournent le haut des bras vers l'extérieur : le pli du coude n'est plus du même côté qu'à la course,
 * et l'avant-bras du bras resté derrière part sur le côté. Ici, tout le bras pivote sur lui-même jusqu'à ce que l'avant-bras revienne devant ou dessous,
 * puis l'épaule seule se remet du bon côté, sans déplacer la main. Là où pointe le haut du bras ne change pas.
 * Enfin l'avant-bras se tord jusqu'à ce que le pouce soit devant et la paume contre elle, que le bras soit plié ou tendu.
 */

/** Elle monte à ces vitesses, en m/s : rien en dessous de la première, tout à partir de la seconde. Le sommet et la chute gardent leurs bras ouverts. */
const MONTE = [-4, 2.5] as const
/** À quel point le coude ouvre l’avant-bras vers l’extérieur, de rien à tout. Il revient vers là : dedans, dessous, devant. */
const [DEHORS, REVIENT] = [[-0.6, 0.15], new THREE.Vector3(0.3, -0.6, 1)] as const
/** À la course, le coude plie de ce côté de l'os, en degrés. Et l'épaule ne tourne jamais de plus. */
const [NATUREL, AU_PLUS] = [20, 50]
/** En dessous du premier pli, en degrés, le bras est tendu et n'a pas de sens. */
const PLIE = [12, 28] as const
const VIF = 26
/** Et celle de la torsion : un bras qui passe d'un côté à l'autre ne la fait pas claquer. */
const TORD = 24
/** Son pouce pointe vers là : un peu dedans, devant. Son avant-bras fait cette part de la torsion, son poignet le reste. */
const [POUCE, PAR_L_AVANT_BRAS] = [new THREE.Vector3(0.35, 0.1, 1), 0.85] as const

export class EpaulesEnMontee {
  private readonly part = new Ressort()
  /** Ses épaules : le saut chargé les a déjà du bon côté. */
  private readonly epaules = new Ressort()
  /** De combien chaque avant-bras est tordu, en radians. Près d'un demi-tour, il continue du même côté au lieu de repasser par l'autre. */
  private readonly tordu = { G: new Ressort(), D: new Ressort() }
  private readonly voulu = { G: 0, D: 0 }
  private neuf = true
  /** L'avant de chaque bras, vu de l'os. */
  private readonly avant: Readonly<Record<string, THREE.Vector3>>
  private readonly sens = new THREE.Quaternion()
  private readonly q = new THREE.Quaternion()
  private readonly haut = new THREE.Vector3()
  private readonly pli = new THREE.Vector3()
  private readonly vers = new THREE.Vector3()
  private readonly croix = new THREE.Vector3()
  private readonly ou = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] as const

  /** À créer tant qu'elle est dans sa pose de départ. */
  constructor(private readonly perso: Perso) {
    perso.place.updateMatrixWorld(true)
    perso.modele.getWorldQuaternion(this.sens)
    this.avant = Object.fromEntries(['brasG', 'brasD'].map((nom) => [nom, new THREE.Vector3(0, 0, 1).applyQuaternion(this.sens).applyQuaternion(perso.os(nom).getWorldQuaternion(this.q).invert())]))
  }

  oublier(): void {
    this.part.poser(0)
    this.epaules.poser(0)
  }

  /** `saute` : elle est en l'air sur un saut. `epaules` : il faut aussi lui remettre les épaules. */
  avancer(saute: boolean, epaules: boolean, vy: number, dt: number): void {
    const part = this.part.avancer(saute ? palier(...MONTE, vy) : 0, VIF, dt)
    const remises = this.epaules.avancer(saute && epaules ? palier(...MONTE, vy) : 0, VIF, dt)
    if (part < 0.01) return
    this.perso.place.updateMatrixWorld(true)
    this.perso.modele.getWorldQuaternion(this.sens)
    for (const [c, signe] of [['G', 1], ['D', -1]] as const) {
      const [bras, avantbras] = [this.perso.os(`bras${c}`), this.perso.os(`avantbras${c}`)]
      const plie = this.lire(c) * remises
      if (plie > 0.01) this.remettre(c, signe, bras, avantbras, plie)
    }
  }

  /** À appeler quand ses membres ont fini de traîner derrière elle : une torsion n'est pas un élan, rien ne doit balancer avec. */
  tordre(dt: number): void {
    const part = Math.min(1, this.part.valeur)
    if (part < 0.01) {
      this.neuf = true
      return
    }
    this.perso.place.updateMatrixWorld(true)
    this.perso.modele.getWorldQuaternion(this.sens)
    for (const [c, signe] of [['G', 1], ['D', -1]] as const) this.tordreUn(c, signe, this.perso.os(`avantbras${c}`), part, dt)
    this.neuf = false
  }

  /** L'épaule et le coude. */
  private remettre(c: string, signe: number, bras: THREE.Object3D, avantbras: THREE.Object3D, plie: number): void {
    // Tout le bras pivote : l'avant-bras ne part plus sur le côté.
    const dehors = this.vers.set(signe, 0, 0).applyQuaternion(this.sens).dot(this.pli)
    const angle = this.angle(this.vers.set(-signe * REVIENT.x, REVIENT.y, REVIENT.z).applyQuaternion(this.sens))
    tourner(bras, this.q.setFromAxisAngle(this.haut, angle * palier(...DEHORS, dehors) * plie))
    // L'épaule seule : l'avant-bras garde sa place et son sens.
    this.lire(c)
    const avant = this.vers.copy(this.avant[`bras${c}`]!).applyQuaternion(bras.getWorldQuaternion(this.q))
    const ecart = -this.angle(avant) - signe * THREE.MathUtils.degToRad(NATUREL)
    const borne = THREE.MathUtils.degToRad(AU_PLUS)
    const roule = THREE.MathUtils.clamp(ecart, -borne, borne) * plie
    tourner(bras, this.q.setFromAxisAngle(this.haut, roule))
    tourner(avantbras, this.q.setFromAxisAngle(this.haut, -roule))
  }

  /** L'avant-bras et le poignet tournent sur eux-mêmes : la main garde sa place, la paume revient contre elle. */
  private tordreUn(c: 'G' | 'D', signe: number, avantbras: THREE.Object3D, part: number, dt: number): void {
    const main = this.perso.os(`main${c}`)
    const la = this.ou[0].setFromMatrixPosition(main.matrixWorld)
    const axe = this.haut.copy(la).sub(this.ou[1].setFromMatrixPosition(avantbras.matrixWorld)).normalize()
    this.pli.setFromMatrixPosition(this.perso.os(`pouce2${c}`).matrixWorld).sub(la).projectOnPlane(axe)
    const but = this.vers.set(-signe * POUCE.x, POUCE.y, POUCE.z).applyQuaternion(this.sens)
    // L'avant-bras droit devant elle : son pouce n'a pas de sens à prendre.
    const net = palier(0.15, 0.4, this.croix.copy(but).projectOnPlane(axe).length())
    if (this.pli.lengthSq() < 1e-8 || net === 0) return
    const tordu = this.tordu[c]
    let torsion = this.angle(but)
    if (this.neuf) tordu.poser(torsion * net)
    else torsion += Math.round((this.voulu[c] - torsion) / (2 * Math.PI)) * 2 * Math.PI
    this.voulu[c] = torsion
    const angle = tordu.avancer(torsion * net, TORD, dt) * part
    tourner(avantbras, this.q.setFromAxisAngle(axe, angle * PAR_L_AVANT_BRAS))
    tourner(main, this.q.setFromAxisAngle(axe, angle * (1 - PAR_L_AVANT_BRAS)))
  }

  /** Lit le haut du bras et de quel côté plie le coude. Rend à quel point il est plié, de 0 à 1. */
  private lire(c: string): number {
    const [epaule, coude, main] = [`bras${c}`, `avantbras${c}`, `main${c}`].map((nom, i) => this.ou[i]!.setFromMatrixPosition(this.perso.os(nom).matrixWorld)) as [THREE.Vector3, THREE.Vector3, THREE.Vector3]
    this.pli.copy(main).sub(coude).normalize()
    this.haut.copy(coude).sub(epaule).normalize()
    const degres = THREE.MathUtils.radToDeg(this.pli.angleTo(this.haut))
    this.pli.projectOnPlane(this.haut).normalize()
    return palier(...PLIE, degres)
  }

  /** De combien tourner autour du bras pour aller du pli du coude à cette direction. */
  private angle(vers: THREE.Vector3): number {
    vers.projectOnPlane(this.haut).normalize()
    return Math.atan2(this.croix.crossVectors(this.pli, vers).dot(this.haut), this.pli.dot(vers))
  }
}
