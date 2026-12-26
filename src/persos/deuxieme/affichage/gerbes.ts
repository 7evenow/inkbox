import * as THREE from 'three'
import type { Loge } from '../../../affichage/loge'
import { hasard, melanger } from '../../../commun/maths'
import type { Terrain } from '../../../simulation/terrain'
import { Boules } from './boules'
import { Brulures } from './brulures'
import { Debris } from './debris'
import { Eclats } from './eclats'

type Entre = readonly [number, number]

/** Des boules qui partent ensemble. Les longueurs sont comptées en tailles de l'explosion, les temps en secondes. */
interface Couche {
  readonly nombre: number
  /** De combien elles s'ouvrent autour du souffle, en radians : 0 droit dedans, π/2 en couronne, π à l'opposé. */
  readonly ouvre: Entre
  readonly loin: Entre
  readonly rayon: Entre
  readonly dure: Entre
  readonly retard: Entre
}

/** De quoi une explosion est faite : une étoile derrière, un cercle et des rayons qui s'ouvrent, et ses boules. */
export interface Gerbe {
  /** Leur taille, comptée en tailles de l'explosion. À 0 : aucun. */
  readonly etoile: number
  readonly cercle: number
  readonly rayons: number
  readonly couches: readonly Couche[]
}

/** Dans son dos : le coeur claque, et la couronne s'ouvre autour. Au milieu, on la voit partir. */
export const GRANDE: Gerbe = {
  etoile: 1.9,
  cercle: 2.3,
  rayons: 7,
  couches: [
    { nombre: 3, ouvre: [0, 0.9], loin: [0.1, 0.4], rayon: [0.36, 0.46], dure: [0.17, 0.23], retard: [0.012, 0.03] },
    { nombre: 8, ouvre: [1, 1.7], loin: [0.55, 0.95], rayon: [0.3, 0.42], dure: [0.28, 0.4], retard: [0.015, 0.045] },
    { nombre: 20, ouvre: [0.4, 2], loin: [1.2, 2.5], rayon: [0.05, 0.13], dure: [0.22, 0.42], retard: [0.015, 0.04] },
  ],
}

/** Au ras d'un sol ou d'un mur : tout file le long de lui, de tous les côtés. */
export const AU_RAS: Gerbe = {
  etoile: 0,
  cercle: 2.1,
  rayons: 0,
  couches: [
    { nombre: 10, ouvre: [1.22, 1.45], loin: [0.75, 1.15], rayon: [0.2, 0.32], dure: [0.26, 0.4], retard: [0.02, 0.06] },
    { nombre: 14, ouvre: [0.7, 1.4], loin: [1.4, 2.2], rayon: [0.04, 0.1], dure: [0.25, 0.42], retard: [0.02, 0.05] },
  ],
}

/** D'une main : une grappe de boules jetée derrière, et des gouttes. */
export const D_UNE_MAIN: Gerbe = {
  etoile: 1.7,
  cercle: 0,
  rayons: 4,
  couches: [
    { nombre: 2, ouvre: [0, 0.8], loin: [0.1, 0.3], rayon: [0.36, 0.46], dure: [0.15, 0.2], retard: [0, 0.012] },
    { nombre: 6, ouvre: [0.5, 1.5], loin: [0.45, 0.95], rayon: [0.24, 0.38], dure: [0.2, 0.32], retard: [0.008, 0.04] },
    { nombre: 8, ouvre: [0.1, 1.3], loin: [1.3, 3], rayon: [0.07, 0.16], dure: [0.2, 0.34], retard: [0.01, 0.04] },
  ],
}

/** Un petit coup sec, pour la porter ou marquer sa route. */
export const PETITE: Gerbe = {
  etoile: 1.7,
  cercle: 0,
  rayons: 0,
  couches: [
    { nombre: 4, ouvre: [0.3, 1.5], loin: [0.3, 0.8], rayon: [0.3, 0.5], dure: [0.16, 0.28], retard: [0, 0.035] },
    { nombre: 5, ouvre: [0.1, 1.4], loin: [1.2, 3], rayon: [0.08, 0.18], dure: [0.18, 0.32], retard: [0, 0.03] },
  ],
}

/** Une main qui la porte : un coup net qui reste en l'air derrière elle, et se déchire. */
export const DU_CHAPELET: Gerbe = {
  etoile: 1.3,
  cercle: 0,
  rayons: 0,
  couches: [
    { nombre: 1, ouvre: [0, 0.3], loin: [0, 0.15], rayon: [0.42, 0.52], dure: [0.18, 0.25], retard: [0, 0.01] },
    { nombre: 4, ouvre: [0.5, 1.6], loin: [0.4, 0.85], rayon: [0.26, 0.42], dure: [0.22, 0.34], retard: [0.01, 0.04] },
    { nombre: 4, ouvre: [0.3, 1.6], loin: [1.1, 2.3], rayon: [0.07, 0.15], dure: [0.2, 0.34], retard: [0.01, 0.03] },
  ],
}

/** Le souffle arrache des morceaux à ce qu'il touche, à cette vitesse, en m/s, et de ce côté, en mètres, pour une explosion d'un mètre. */
const [ARRACHE, MORCEAU] = [[3, 6.5], [0.06, 0.17]] as const
/** Il marque ce qu'il touche jusqu'à cette distance, comptée en tailles de l'explosion. La marque reste entre ces deux temps, en secondes. */
const [PORTE, MARQUE] = [1.5, [2.6, 4]] as const

/** Compose ses explosions : tout ce qui jaillit d'un coup, et ce que la ville en garde. */
export class Gerbes {
  readonly eclats: Eclats
  readonly boules: Boules
  readonly debris: Debris
  readonly brulures: Brulures
  private readonly tirage = hasard(47)

  constructor(
    loge: Loge,
    private readonly terrain: Terrain,
  ) {
    this.brulures = new Brulures(loge, terrain)
    this.eclats = new Eclats(loge)
    this.boules = new Boules(loge)
    this.debris = new Debris(loge, terrain)
  }

  vider(): void {
    for (const matiere of [this.eclats, this.boules, this.debris, this.brulures]) matiere.vider()
  }

  avancer(dt: number): void {
    for (const matiere of [this.eclats, this.boules, this.debris, this.brulures]) matiere.avancer(dt)
  }

  /** `souffle` : là où tout part, de longueur 1. `taille` : en mètres. `elan` : tout l'accompagne à cette vitesse. */
  jaillir({ etoile, cercle, rayons, couches }: Gerbe, ou: THREE.Vector3, souffle: THREE.Vector3, taille: number, elan?: THREE.Vector3): void {
    const suivi = elan ? { elan } : {}
    if (etoile > 0) this.eclats.naitre('éclat', ou, souffle, 0.13, etoile * taille, suivi)
    if (cercle > 0) this.eclats.naitre('cercle', ou, souffle, 0.28, cercle * taille, suivi)
    this.orienter(souffle)
    for (let i = 0; i < rayons; i++) {
      this.ecarter(souffle, this.entre([1.1, 1.9]), ((i + this.tirage()) / rayons) * TOUR)
      this.eclats.naitre('rayon', ou, VERS.multiplyScalar(this.entre([1.3, 2.3]) * taille), this.entre([0.16, 0.26]), this.entre([0.014, 0.03]) * taille, suivi)
    }
    for (const { nombre, ouvre, loin, rayon, dure, retard } of couches) {
      const debut = this.tirage() * TOUR
      for (let i = 0; i < nombre; i++) {
        this.ecarter(souffle, this.entre(ouvre), debut + ((i + this.entre([-0.3, 0.3])) / nombre) * TOUR)
        this.boules.naitre(ou, VERS.multiplyScalar(this.entre(loin) * taille), this.entre(rayon) * taille, this.entre(dure), PORTEE * taille, { retard: this.entre(retard), ...suivi })
      }
    }
  }

  /** Le souffle va-t-il toucher la ville de ce côté ? Alors il court le long d'elle, en arrache des morceaux, et la marque. */
  frapper(ou: THREE.Vector3, vers: THREE.Vector3, taille: number, morceaux: number): void {
    const portee = taille * PORTE
    const impact = this.terrain.rayon(ou.x, ou.y, ou.z, vers.x, vers.y, vers.z, portee)
    if (!impact) return
    const force = 1 - 0.6 * (impact.distance / portee)
    LA.copy(ou).addScaledVector(vers, impact.distance)
    FACE.set(impact.nx, impact.ny, impact.nz)
    this.brulures.marquer(LA, impact, taille * force * 1.25, this.entre(MARQUE))
    LA.addScaledVector(FACE, 0.06)
    this.jaillir(AU_RAS, LA, FACE, taille * force)
    this.arracher(LA, FACE, taille * force, Math.round(morceaux * force))
  }

  private arracher(ou: THREE.Vector3, face: THREE.Vector3, taille: number, nombre: number): void {
    this.orienter(face)
    for (let i = 0; i < nombre; i++) {
      this.ecarter(face, this.entre([0.25, 1.15]), ((i + this.tirage()) / nombre) * TOUR)
      DEPART.copy(ou).addScaledVector(VERS, this.entre([0.1, 0.5]) * taille)
      const vite = this.entre(ARRACHE) * (0.6 + 0.4 * taille)
      this.debris.naitre(DEPART, VERS.multiplyScalar(vite).setY(VERS.y + 1.5), this.entre(MORCEAU) * (0.5 + 0.5 * taille), this.entre([0.7, 1.3]), { retard: 0.02 })
    }
  }

  /** Deux axes en travers du souffle. */
  private orienter(souffle: THREE.Vector3): void {
    COTE.set(souffle.z, 0, -souffle.x)
    if (COTE.lengthSq() < 0.01) COTE.set(1, 0, 0)
    COTE.normalize()
    TRAVERS.crossVectors(souffle, COTE)
  }

  /** Une direction à cet angle du souffle, et à celui-ci autour de lui. */
  private ecarter(souffle: THREE.Vector3, ouvre: number, autour: number): void {
    VERS.copy(souffle).multiplyScalar(Math.cos(ouvre))
    VERS.addScaledVector(COTE, Math.sin(ouvre) * Math.cos(autour)).addScaledVector(TRAVERS, Math.sin(ouvre) * Math.sin(autour))
  }

  private entre([a, b]: Entre): number {
    return melanger(a, b, this.tirage())
  }
}

const TOUR = Math.PI * 2
/** Jusqu'où vont ses boules, comptée en tailles de l'explosion : plus loin, elles sont plus rouges. */
const PORTEE = 1.4
const vecteur = () => new THREE.Vector3()
const [COTE, TRAVERS, VERS, LA, FACE, DEPART] = [vecteur(), vecteur(), vecteur(), vecteur(), vecteur(), vecteur()]
