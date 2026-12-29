/**
 * Tirer un membre : une main ou un pied, le bras ou la jambe suit ; un coude ou un genou, la main reste au plus près.
 * Tout se calcule depuis la pose qu'on voyait à la prise : les écarts ne s'ajoutent pas d'un mouvement de souris à l'autre.
 * (Le calcul du coude et du genou est celui de l'éditeur de cinématiques.)
 */
import * as THREE from 'three'
import type { Perso } from '../../src/affichage/perso'

/** Ce qu'on tire par le bout, et les os qui suivent, du tronc vers le bout. */
export const BOUTS: Readonly<Record<string, readonly [string, string, string]>> = {
  mainG: ['brasG', 'avantbrasG', 'mainG'],
  mainD: ['brasD', 'avantbrasD', 'mainD'],
  piedG: ['cuisseG', 'molletG', 'piedG'],
  piedD: ['cuisseD', 'molletD', 'piedD'],
}

/** Le coude ou le genou, et le bout du membre auquel il appartient. */
export const PLIS: Readonly<Record<string, string>> = { avantbrasG: 'mainG', avantbrasD: 'mainD', molletG: 'piedG', molletD: 'piedD' }

/** En deçà de cet angle, un membre est presque tendu : son pli ne dit plus de quel côté il va. En radians. */
const TENDU = 0.35
const HAUT = new THREE.Vector3(0, 1, 0)

const tourDe = (os: THREE.Object3D) => os.getWorldQuaternion(new THREE.Quaternion())
const placeDe = (os: THREE.Object3D) => os.getWorldPosition(new THREE.Vector3())

/** Donne à un os une rotation dite dans le monde. */
export function orienterOs(os: THREE.Object3D, monde: THREE.Quaternion): void {
  os.parent!.updateWorldMatrix(true, false)
  os.quaternion.copy(tourDe(os.parent!).invert().multiply(monde)).normalize()
  os.updateWorldMatrix(false, true)
}

export class Prise {
  readonly noms: readonly [string, string, string]
  private readonly os: [THREE.Object3D, THREE.Object3D, THREE.Object3D]
  private readonly tours: readonly THREE.Quaternion[]
  private readonly epaule: THREE.Vector3
  private readonly coude: THREE.Vector3
  /** Où est le bout au moment de la prise. */
  readonly bout: THREE.Vector3
  private readonly pied: boolean
  /** Devant lui pour un coude, derrière pour un genou : le côté où le pli va de lui-même. */
  private readonly sens: THREE.Vector3

  /** `nom` : une main, un pied, un coude ou un genou. `cap` : vers où le perso est tourné, en radians. */
  constructor(corps: Perso, nom: string, cap = 0) {
    const bout = PLIS[nom] ?? nom
    this.noms = BOUTS[bout]!
    this.os = this.noms.map((n) => corps.os(n)) as [THREE.Object3D, THREE.Object3D, THREE.Object3D]
    this.pied = bout.startsWith('pied')
    corps.place.updateMatrixWorld(true)
    this.tours = this.os.map(tourDe)
    this.epaule = placeDe(this.os[0])
    this.coude = placeDe(this.os[1])
    this.bout = placeDe(this.os[2])
    this.sens = new THREE.Vector3(0, 0, this.pied ? -1 : 1).applyAxisAngle(HAUT, cap)
  }

  /**
   * Comment le membre est plié à la prise : la rotation à faire d'abord s'il est presque tendu (on le redresse tout à fait),
   * l'axe autour duquel il plie, et son angle au pli.
   */
  private pli(): { redresse: THREE.Quaternion; axe: THREE.Vector3; angle: number } {
    const u = this.epaule.clone().sub(this.coude).normalize()
    const v = this.bout.clone().sub(this.coude).normalize()
    const angle = u.angleTo(v)
    if (angle < Math.PI - TENDU) return { redresse: new THREE.Quaternion(), axe: u.clone().cross(v).normalize(), angle }
    const axe = u.clone().cross(this.sens)
    // Le membre pointe droit devant : il plie vers le haut.
    if (axe.lengthSq() < 1e-4) axe.crossVectors(u, HAUT)
    return { redresse: new THREE.Quaternion().setFromUnitVectors(v, u.clone().negate()), axe: axe.normalize(), angle: Math.PI }
  }

  /** Amène le bout sur ce point : le coude ou le genou se plie juste ce qu'il faut, puis tout le membre vise. */
  amener(vise: THREE.Vector3): void {
    const l1 = this.epaule.distanceTo(this.coude)
    const l2 = this.bout.distanceTo(this.coude)
    const d = Math.min(l1 + l2 - 1e-4, Math.max(Math.abs(l1 - l2) + 1e-4, this.epaule.distanceTo(vise)))
    const { redresse, axe, angle } = this.pli()
    const plie = Math.acos(Math.min(1, Math.max(-1, (l1 * l1 + l2 * l2 - d * d) / (2 * l1 * l2))))
    const coude = new THREE.Quaternion().setFromAxisAngle(axe, plie - angle).multiply(redresse)
    const bout = this.bout.clone().sub(this.coude).applyQuaternion(coude).add(this.coude)
    const membre = new THREE.Quaternion().setFromUnitVectors(bout.sub(this.epaule).normalize(), vise.clone().sub(this.epaule).normalize())
    this.plier(membre, membre.clone().multiply(coude))
  }

  /**
   * Amène le coude ou le genou vers ce point. La main reste au plus près de là où elle était : l'avant-bras continue de
   * la viser. Le bras tourne sur lui-même pour que le coude plie toujours du bon côté.
   */
  orienter(vise: THREE.Vector3): void {
    const haut = vise.clone().sub(this.epaule).normalize()
    const coude = haut.clone().multiplyScalar(this.epaule.distanceTo(this.coude)).add(this.epaule)
    let bas = this.bout.clone().sub(coude).normalize()
    const u = this.coude.clone().sub(this.epaule).normalize()
    const v = this.bout.clone().sub(this.coude).normalize()
    const { redresse, axe } = this.pli()
    // Le même axe, compté du haut du membre vers le bas.
    const avant = axe.clone().negate()
    const apres = haut.clone().cross(bas)
    const garde = avant.clone().applyQuaternion(new THREE.Quaternion().setFromUnitVectors(u, haut))
    if (apres.lengthSq() < 1e-3) apres.copy(garde)
    // Un genou ne plie que d'un côté : tiré plus loin en arrière, la jambe reste tendue, sans retourner la cuisse.
    if (this.pied && apres.dot(garde) <= 0) {
      bas = haut.clone()
      apres.copy(garde)
    }
    const membre = repere(haut, apres).multiply(repere(u, avant).invert())
    const tendu = v.clone().applyQuaternion(redresse).applyQuaternion(membre)
    const tout = new THREE.Quaternion().setFromUnitVectors(tendu, bas).multiply(membre).multiply(redresse)
    this.plier(membre, tout)
  }

  /** `membre` : la rotation du haut du membre ; `tout` : celle de sa moitié basse, coude compris. Dans le monde. */
  private plier(membre: THREE.Quaternion, tout: THREE.Quaternion): void {
    const [haut, bas, extremite] = this.os
    orienterOs(haut, membre.clone().multiply(this.tours[0]!))
    orienterOs(bas, tout.clone().multiply(this.tours[1]!))
    // La main suit l'avant-bras ; le pied, lui, reste à plat.
    orienterOs(extremite, this.pied ? this.tours[2]!.clone() : tout.clone().multiply(this.tours[2]!))
  }
}

/** Le repère dont le premier axe suit `long` et le deuxième `travers`, redressé d'équerre. */
function repere(long: THREE.Vector3, travers: THREE.Vector3): THREE.Quaternion {
  const x = long.clone().normalize()
  const y = travers.clone().addScaledVector(x, -travers.dot(x)).normalize()
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y)))
}
