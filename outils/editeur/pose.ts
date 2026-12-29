/**
 * Retoucher une pose : écrire la bonne pose à l'instant montré, et tirer une main ou un pied, le bras ou la jambe suit.
 */
import * as THREE from 'three'
import type { Perso } from '../../src/affichage/perso'
import type { Film, Point, Retouche } from '../../src/cinematique/film/format'
import { partDe, poseA, posesDe, tourDe } from '../../src/cinematique/film/jouer'
import { arrondi } from './pistes'

/** Ce qu'on peut tirer, et les os qui suivent, du tronc vers le bout. */
export const BOUTS: Readonly<Record<string, readonly [string, string, string]>> = {
  mainG: ['brasG', 'avantbrasG', 'mainG'],
  mainD: ['brasD', 'avantbrasD', 'mainD'],
  piedG: ['cuisseG', 'molletG', 'piedG'],
  piedD: ['cuisseD', 'molletD', 'piedD'],
}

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
 * Une main ou un pied qu'on tient. On prend la pose telle qu'on la voit, et chaque mouvement de la souris repart d'elle :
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
    this.cap = new THREE.Quaternion().setFromAxisAngle(HAUT, cap)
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

  /** Amène le bout sur ce point : le coude ou le genou se plie juste ce qu'il faut, puis tout le membre vise. */
  amener(vise: THREE.Vector3): void {
    const u = this.epaule.clone().sub(this.coude)
    const v = this.bout.clone().sub(this.coude)
    const [l1, l2] = [u.length(), v.length()]
    const d = Math.min(l1 + l2 - 1e-3, Math.max(Math.abs(l1 - l2) + 1e-3, this.epaule.distanceTo(vise)))
    const pied = this.nomDuBout.startsWith('pied')
    const axe = new THREE.Vector3().crossVectors(u, v)
    // Tout droit, il n'a pas de pli : le coude se plie vers l'avant, le genou vers l'arrière.
    if (axe.lengthSq() < 1e-6) axe.crossVectors(u, new THREE.Vector3(0, 0, pied ? -1 : 1).applyQuaternion(this.cap))
    const plie = Math.acos(Math.min(1, Math.max(-1, (l1 * l1 + l2 * l2 - d * d) / (2 * l1 * l2))))
    const coude = new THREE.Quaternion().setFromAxisAngle(axe.normalize(), plie - u.angleTo(v))
    const bout = v.clone().applyQuaternion(coude).add(this.coude)
    const membre = new THREE.Quaternion().setFromUnitVectors(bout.sub(this.epaule).normalize(), vise.clone().sub(this.epaule).normalize())
    const tout = membre.clone().multiply(coude)
    const [haut, bas, extremite] = this.noms
    this.tourner(haut, (w) => membre.clone().multiply(w))
    this.tourner(bas, (w) => tout.clone().multiply(w).multiply(membre.clone().invert()))
    // La main suit l'avant-bras ; le pied, lui, reste à plat.
    this.tourner(extremite, (w) => (pied ? w.clone().multiply(tout.clone().invert()) : tout.clone().multiply(w).multiply(tout.clone().invert())))
  }
}

const HAUT = new THREE.Vector3(0, 1, 0)
