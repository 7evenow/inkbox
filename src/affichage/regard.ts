import * as THREE from 'three'
import { angleCourt, borner, Ressort } from '../commun/maths'
import { tourner } from './mains'
import type { Perso } from './perso'

/** Au plus de tant de chaque côté, et de haut en bas, en radians. Derrière lui, il ne se retourne pas. */
const [DE_COTE, DE_HAUT, DERRIERE] = [0.95, 0.4, 1.9]
/** La part de chaque os quand il tourne la tête. */
const PARTS = [['torse', 0.18], ['cou', 0.32], ['tete', 0.5]] as const
/** Ses yeux sont à cette hauteur, en mètres. */
export const YEUX = 1.5

/** Ce qu'on regarde, dans la ville. */
export type Point = Readonly<Record<'x' | 'y' | 'z', number>>
/** Qui regarde : où il est, et vers où il est tourné. */
export type Place = Point & { readonly cap: number }

/** Ce point est devant lui, ou à peine derrière son épaule. */
export const devant = (lui: Place, { x, z }: Point): boolean => Math.abs(angleCourt(Math.atan2(x - lui.x, z - lui.z) - lui.cap)) < DERRIERE

/** Une tête qui se tourne vers quelqu'un. Elle n'accroche personne d'un coup : elle y va, et s'y pose. */
export class Regard {
  private readonly lacet = new Ressort()
  private readonly tangage = new Ressort()
  private readonly os: readonly (readonly [THREE.Object3D, number])[]

  constructor(private readonly perso: Perso) {
    this.os = PARTS.filter(([nom]) => perso.a(nom)).map(([nom, part]) => [perso.os(nom), part] as const)
  }

  oublier(): void {
    this.lacet.poser(0)
    this.tangage.poser(0)
  }

  /** À appeler la pose écrite et le corps à sa place. `cible` : un point, un angle de côté en radians, ou rien. `dose` : de 0 à 1. `buste` : la part de son torse, qui porte ses bras. Renvoie de combien sa tête a tourné, en radians. */
  avancer(lui: Place, cible: Point | number | null, dose: number, dt: number, buste = 1): number {
    let [lacet, tangage] = [0, 0]
    if (typeof cible === 'number') lacet = cible
    else if (cible) {
      const loin = Math.max(0.5, Math.hypot(cible.x - lui.x, cible.z - lui.z))
      lacet = borner(angleCourt(Math.atan2(cible.x - lui.x, cible.z - lui.z) - lui.cap), -DE_COTE, DE_COTE)
      tangage = borner(-Math.atan2(cible.y - lui.y - YEUX, loin), -DE_HAUT, DE_HAUT)
    }
    const [l, t] = [this.lacet.avancer(lacet, 7, dt) * dose, this.tangage.avancer(tangage, 7, dt) * dose]
    if (Math.abs(l) + Math.abs(t) < 0.003) return 0
    this.perso.place.getWorldQuaternion(SENS)
    for (const [os, sienne] of this.os) {
      const part = os.name === 'torse' ? sienne * buste : sienne
      tourner(os, TOUR.setFromAxisAngle(AXE.set(0, 1, 0).applyQuaternion(SENS), l * part))
      tourner(os, TOUR.setFromAxisAngle(AXE.set(1, 0, 0).applyQuaternion(SENS), t * part))
    }
    return Math.hypot(l, t)
  }
}

const [SENS, TOUR, AXE] = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Vector3()]
