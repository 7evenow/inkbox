/**
 * Retoucher une pose : écrire la bonne pose à l'instant montré, et tirer une main ou un pied, le bras ou la jambe suit.
 */
import * as THREE from 'three'
import type { Perso } from '../../src/affichage/perso'
import type { Film, Point, Retouche } from '../../src/cinematique/film/format'
import { CORPS, corpsA, DEPLACEMENT, partDe, poseA, posesDe, tourDe } from '../../src/cinematique/film/jouer'
import { arrondi } from './pistes'

/** Ce qu'on peut tirer, et les os qui suivent, du tronc vers le bout. */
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

/** Deux poses plus proches que ça dans le temps n'en font qu'une. En secondes. */
const MEME_POSE = 0.1

export function angles(tour: THREE.Quaternion): Point {
  const e = new THREE.Euler().setFromQuaternion(tour, 'YXZ')
  return [e.x, e.y, e.z].map((a) => Math.round(a * THREE.MathUtils.RAD2DEG * 10) / 10 + 0) as Point
}

/** Le rang de la pose qui est à cet instant, ou -1. */
export function poseIci(r: Retouche, t: number): number {
  const depuis = t - r.de
  // La première vaut aussi pendant que la retouche arrive : on la pose une fois qu'elle est là en entier.
  const ecarts = posesDe(r).map((p, i) => (i === 0 ? Math.max(-depuis, depuis - r.fondu, 0) : Math.abs(p.apres - depuis)))
  const mieux = ecarts.indexOf(Math.min(...ecarts))
  return ecarts[mieux]! < MEME_POSE ? mieux : -1
}

/** L'instant où montrer une de ses poses : là où la retouche est entière, si possible. */
export function quandPose(r: Retouche, rang: number): number {
  const poses = posesDe(r)
  if (rang > 0) return r.de + poses[rang]!.apres
  return r.de + Math.min(r.fondu, poses[1] ? Math.max(0, poses[1].apres - MEME_POSE) : (r.a - r.de) / 2)
}

/** La pose qu'on voit à cet instant devient une pose de la retouche. Rend ses os, à écrire. */
export function nouvellePose(r: Retouche, t: number): Record<string, Point> {
  const rang = poseIci(r, t)
  if (rang >= 0) return posesDe(r)[rang]!.os
  const os = Object.fromEntries([...poseA(r, t)].map(([nom, tour]) => [nom, angles(tour)]))
  const entier = corpsA(r, t)
  if (entier) Object.assign(os, { [CORPS]: entier.tour.map(arrondi), [DEPLACEMENT]: entier.place.map(arrondi) })
  ;(r.poses ??= []).push({ apres: arrondi(Math.max(MEME_POSE, t - r.de)), os })
  r.poses.sort((a, b) => a.apres - b.apres)
  return os
}

/** Où s'écrit un changement fait à cet instant : une retouche d'une seule pose la garde ; à plusieurs, chaque instant a la sienne. */
export const poseEcrite = (r: Retouche, t: number): Record<string, Point> => (r.poses?.length ? nouvellePose(r, t) : r.os)

export function effacerPose(r: Retouche, rang: number): void {
  const poses = posesDe(r)
  if (poses.length < 2) return
  poses.splice(rang, 1)
  const [premiere, ...suite] = poses
  r.os = premiere!.os
  if (suite.length) r.poses = suite
  else delete r.poses
}

/**
 * Un membre qu'on tient, par son bout ou par son pli. On prend la pose telle qu'on la voit, et chaque mouvement de la souris repart d'elle :
 * les écarts ne s'ajoutent pas.
 */
export class Prise {
  private readonly os: Record<string, Point>
  private readonly noms: readonly [string, string, string]
  /** Ce que chaque os avait à la prise, dans cette retouche. */
  private readonly depart = new Map<string, THREE.Quaternion>()
  /** Ce que les retouches posées après celle-ci ajoutent par-dessus. */
  private readonly dessus = new Map<string, THREE.Quaternion>()
  private readonly total = new Map<string, THREE.Quaternion>()
  private readonly cap: THREE.Quaternion
  private readonly epaule = new THREE.Vector3()
  private readonly coude = new THREE.Vector3()
  /** Où est le bout au moment de la prise. */
  readonly bout = new THREE.Vector3()

  /**
   * `rejouer` : redonne au perso sa pose de cet instant, retouches comprises. Un bras qu'on retouche pour la première fois
   * sort de sa poche : on le remet là où on le voyait avant de le tirer.
   */
  constructor(
    film: Film,
    r: Retouche,
    private readonly nomDuBout: string,
    corps: Perso,
    t: number,
    cap: number,
    rejouer: () => void,
  ) {
    this.noms = BOUTS[nomDuBout]!
    this.cap = repereDe(r, t, cap)
    this.os = poseEcrite(r, t)
    for (const nom of this.noms) {
      const dessus = new THREE.Quaternion()
      for (const autre of film.retouches.slice(film.retouches.indexOf(r) + 1)) {
        const tour = autre.qui === r.qui ? poseA(autre, t).get(nom) : undefined
        if (tour && partDe(autre, t) > 0) dessus.premultiply(new THREE.Quaternion().slerp(tour, partDe(autre, t)))
      }
      this.dessus.set(nom, dessus)
    }
    const monde = () => this.noms.map((nom) => corps.os(nom).getWorldQuaternion(new THREE.Quaternion()))
    const vu = monde()
    const manque = this.noms.filter((nom) => !this.os[nom])
    for (const nom of manque) this.os[nom] = [0, 0, 0]
    rejouer()
    this.lire(film, r, t)
    if (manque.length) {
      // Du tronc vers le bout : chaque os rattrape ce qu'on voyait, compte tenu de ce que ceux du dessus viennent de tourner.
      const la = monde()
      const deja = new THREE.Quaternion()
      this.noms.forEach((nom, i) => {
        const corrige = vu[i]!.clone().multiply(deja.clone().multiply(la[i]!).invert())
        this.tourner(nom, (w) => corrige.clone().multiply(deja).multiply(w).multiply(deja.clone().invert()))
        deja.premultiply(corrige)
      })
      rejouer()
      this.lire(film, r, t)
    }
    corps.os(this.noms[0]).getWorldPosition(this.epaule)
    corps.os(this.noms[1]).getWorldPosition(this.coude)
    corps.os(this.noms[2]).getWorldPosition(this.bout)
  }

  /** Retient la pose d'où repartent les mouvements. */
  private lire(film: Film, r: Retouche, t: number): void {
    for (const nom of this.noms) {
      this.depart.set(nom, tourDe(this.os[nom]!))
      const total = new THREE.Quaternion()
      for (const autre of film.retouches) {
        const tour = autre.qui === r.qui ? poseA(autre, t).get(nom) : undefined
        if (tour && partDe(autre, t) > 0) total.premultiply(new THREE.Quaternion().slerp(tour, partDe(autre, t)))
      }
      this.total.set(nom, total)
    }
  }

  /** Change la rotation d'un os, dite dans le monde, en repartant de la prise. */
  private tourner(nom: string, faire: (monde: THREE.Quaternion) => THREE.Quaternion): void {
    const total = this.total.get(nom)!
    const monde = this.cap.clone().multiply(total).multiply(this.cap.clone().invert())
    const neuf = this.cap.clone().invert().multiply(faire(monde)).multiply(this.cap)
    const dessus = this.dessus.get(nom)!
    const tour = dessus.clone().invert().multiply(neuf).multiply(total.clone().invert()).multiply(dessus).multiply(this.depart.get(nom)!)
    this.os[nom] = angles(tour)
  }

  /** Devant lui pour un coude, derrière pour un genou : le côté où le pli va de lui-même. */
  private sens(): THREE.Vector3 {
    return new THREE.Vector3(0, 0, this.nomDuBout.startsWith('pied') ? -1 : 1).applyQuaternion(this.cap)
  }

  /**
   * Comment le membre est plié à la prise : la rotation à faire d'abord s'il est presque tendu (on le redresse tout à fait),
   * l'axe autour duquel il plie, et son angle au pli. L'axe d'un membre tendu est celui où il plierait de lui-même.
   */
  private pli(): { redresse: THREE.Quaternion; axe: THREE.Vector3; angle: number } {
    const u = this.epaule.clone().sub(this.coude).normalize()
    const v = this.bout.clone().sub(this.coude).normalize()
    const angle = u.angleTo(v)
    if (angle < Math.PI - TENDU) return { redresse: new THREE.Quaternion(), axe: u.clone().cross(v).normalize(), angle }
    const axe = u.clone().cross(this.sens())
    // Le membre pointe droit devant : il plie vers le haut.
    if (axe.lengthSq() < 1e-4) axe.crossVectors(u, HAUT)
    return { redresse: new THREE.Quaternion().setFromUnitVectors(v, u.clone().negate()), axe: axe.normalize(), angle: Math.PI }
  }

  /** Amène le bout sur ce point : le coude ou le genou se plie juste ce qu'il faut, puis tout le membre vise. */
  amener(vise: THREE.Vector3): void {
    const l1 = this.epaule.distanceTo(this.coude)
    const l2 = this.bout.distanceTo(this.coude)
    const d = Math.min(l1 + l2 - 1e-3, Math.max(Math.abs(l1 - l2) + 1e-3, this.epaule.distanceTo(vise)))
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
    if (this.nomDuBout.startsWith('pied') && apres.dot(garde) <= 0) {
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
    const [haut, bas, extremite] = this.noms
    const pied = this.nomDuBout.startsWith('pied')
    this.tourner(haut, (w) => membre.clone().multiply(w))
    this.tourner(bas, (w) => tout.clone().multiply(w).multiply(membre.clone().invert()))
    // La main suit l'avant-bras ; le pied, lui, reste à plat.
    this.tourner(extremite, (w) => (pied ? w.clone().multiply(tout.clone().invert()) : tout.clone().multiply(w).multiply(tout.clone().invert())))
  }
}

/** Le repère dont le premier axe suit `long` et le deuxième `travers`, redressé d'équerre. */
function repere(long: THREE.Vector3, travers: THREE.Vector3): THREE.Quaternion {
  const x = long.clone().normalize()
  const y = travers.clone().addScaledVector(x, -travers.dot(x)).normalize()
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y)))
}

const HAUT = new THREE.Vector3(0, 1, 0)

const VERTICALE = new THREE.Vector3(0, 1, 0)

/** La place et l'angle du corps entier à cet instant, là où ils s'écrivent. */
export const corpsIci = (r: Retouche, t: number): { tour: Point; place: Point } => {
  const lu = corpsA(r, t)
  return lu ? { tour: lu.tour.map(arrondi) as Point, place: lu.place.map(arrondi) as Point } : { tour: [0, 0, 0], place: [0, 0, 0] }
}

/** Le repère dans lequel se lisent les os d'un perso à cet instant : son cap, et le tour qu'on a donné à tout son corps. */
export function repereDe(r: Retouche | null, t: number, cap: number): THREE.Quaternion {
  const repere = new THREE.Quaternion().setFromAxisAngle(VERTICALE, cap)
  const lu = r && corpsA(r, t)
  return lu ? repere.multiply(tourDe(lu.tour)) : repere
}

/** Le perso entier qu'on déplace à la souris : on écrit de combien il est parti de là où la scène le met. */
export class PriseDuCorps {
  private readonly depart: Point

  constructor(
    private readonly r: Retouche,
    private readonly t: number,
    private readonly cap: number,
    /** Où était la poignée qu'on a attrapée. */
    private readonly poignee: THREE.Vector3,
  ) {
    this.depart = corpsIci(r, t).place
  }

  amener(vise: THREE.Vector3): void {
    const ecart = vise.clone().sub(this.poignee).applyAxisAngle(VERTICALE, -this.cap)
    poseEcrite(this.r, this.t)[DEPLACEMENT] = [ecart.x, ecart.y, ecart.z].map((v, axe) => arrondi(this.depart[axe]! + v)) as Point
  }
}
