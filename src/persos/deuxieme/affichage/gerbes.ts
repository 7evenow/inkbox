import * as THREE from 'three'
import type { Loge } from '../../../affichage/loge'
import { hasard, melanger } from '../../../commun/maths'
import type { Terrain } from '../../../simulation/terrain'
import { Brulures } from './brulures'
import { Debris } from './debris'
import { Etoiles } from './etoiles'
import { Rayons } from './rayons'

type Entre = readonly [number, number]

/** Des étoiles qui partent ensemble. Les longueurs sont comptées en tailles de l'explosion, les temps en secondes. */
interface Couche {
  readonly nombre: number
  /** De combien elles s'ouvrent autour du souffle, en radians : 0 droit dedans, π/2 en couronne, π à l'opposé. */
  readonly ouvre: Entre
  readonly loin: Entre
  /** La longueur d'une branche. */
  readonly branche: Entre
  readonly dure: Entre
  readonly retard: Entre
  /** Leur largeur pour une hauteur de 1, le creux entre leurs branches, et de combien elles penchent : voir `Allure`. */
  readonly large: Entre
  readonly creux: Entre
  readonly penche: Entre
}

/** De quoi une explosion est faite : des anneaux qui s'ouvrent, et des étoiles de toutes les tailles. */
export interface Gerbe {
  /** Leur rayon, compté en tailles de l'explosion. */
  readonly anneaux: readonly number[]
  readonly couches: readonly Couche[]
}

/** Toutes droites ou presque, comme dessinées d'un coup : c'est ce qui les fait briller. */
const DROITES: Entre = [-0.22, 0.22]
/** La grande étoile, au coeur : elle claque la première. Une seconde, de travers, s'ouvre dedans. */
const COEUR: Couche = { nombre: 1, ouvre: [0, 0], loin: [0, 0], branche: [1.9, 2.1], dure: [0.2, 0.23], retard: [0, 0], large: [0.8, 0.95], creux: [0.46, 0.5], penche: DROITES }
const DE_TRAVERS: Couche = { ...COEUR, branche: [1.05, 1.25], dure: [0.14, 0.16], retard: [0.02, 0.02], creux: [0.5, 0.54], penche: [0.65, 0.95] }
/** Les étoiles qu'elle jette. */
const JETEES: Couche = { nombre: 5, ouvre: [0.3, 1.6], loin: [0.8, 1.9], branche: [0.5, 1.05], dure: [0.24, 0.42], retard: [0.03, 0.13], large: [0.55, 0.9], creux: [0.4, 0.5], penche: DROITES }
/** Les plus petites restent en l'air un moment, et scintillent. */
const POUSSIERE: Couche = { nombre: 14, ouvre: [0, 2.1], loin: [1.1, 3.2], branche: [0.09, 0.26], dure: [0.35, 0.75], retard: [0.03, 0.2], large: [0.6, 1], creux: [0.38, 0.5], penche: DROITES }
/** Des éclats pleins, taillés en losange. */
const LOSANGES: Couche = { nombre: 7, ouvre: [0.3, 1.5], loin: [1.2, 2.6], branche: [0.1, 0.24], dure: [0.2, 0.36], retard: [0, 0.04], large: [0.35, 0.6], creux: [0.85, 1], penche: [-1.5, 1.5] }
/** De longs traits de lumière, tout droits. */
const TRAITS: Couche = { nombre: 5, ouvre: [0.2, 1.6], loin: [0.5, 1.8], branche: [0.9, 1.9], dure: [0.16, 0.3], retard: [0.02, 0.1], large: [0.03, 0.05], creux: [0.6, 0.7], penche: [-0.1, 0.1] }

/** Celle qui la jette. */
export const GRANDE: Gerbe = { anneaux: [2.2, 1.3], couches: [COEUR, DE_TRAVERS, JETEES, POUSSIERE, LOSANGES, TRAITS] }

/** Au ras d'un sol ou d'un mur : tout file le long de lui, de tous les côtés. */
export const AU_RAS: Gerbe = {
  anneaux: [2.3],
  couches: [
    { ...JETEES, nombre: 7, ouvre: [1.2, 1.45], loin: [0.9, 1.9], branche: [0.35, 0.75] },
    { ...LOSANGES, nombre: 12, ouvre: [0.8, 1.4], loin: [1.2, 2.4] },
    { ...POUSSIERE, nombre: 8, ouvre: [0.5, 1.4] },
  ],
}

/** D'une main qui la porte : une étoile au creux de la paume, et des éclats derrière. */
export const D_UNE_MAIN: Gerbe = {
  anneaux: [],
  couches: [
    { ...COEUR, branche: [1.9, 2.3], dure: [0.16, 0.2] },
    { ...JETEES, nombre: 2, loin: [0.8, 2], retard: [0.01, 0.06] },
    { ...LOSANGES, nombre: 4, ouvre: [0.1, 1.2] },
    { ...POUSSIERE, nombre: 4 },
  ],
}

/** Un petit coup sec, qui marque sa route. */
export const PETITE: Gerbe = {
  anneaux: [],
  couches: [
    { ...COEUR, branche: [1.5, 2.1], dure: [0.18, 0.28], creux: [0.42, 0.5] },
    { ...POUSSIERE, nombre: 5, branche: [0.15, 0.4] },
    { ...LOSANGES, nombre: 3 },
  ],
}

/** Une main qui la porte sans arrêt : une étoile nette qui reste en l'air derrière elle. */
export const DU_CHAPELET: Gerbe = {
  anneaux: [],
  couches: [
    { ...COEUR, branche: [1.4, 2.1], dure: [0.15, 0.24], creux: [0.42, 0.52] },
    { ...POUSSIERE, nombre: 3, branche: [0.18, 0.45] },
    { ...LOSANGES, nombre: 2 },
  ],
}

/** Le souffle arrache des morceaux à ce qu'il touche, à cette vitesse, en m/s, et de ce côté, en mètres, pour une explosion d'un mètre. */
const [ARRACHE, MORCEAU] = [[3, 6.5], [0.06, 0.17]] as const
/** Il marque ce qu'il touche jusqu'à cette distance, comptée en tailles de l'explosion. La marque reste entre ces deux temps, en secondes. */
const [PORTE, MARQUE] = [1.5, [2.6, 4]] as const

/** Compose ses explosions : tout ce qui jaillit d'un coup, et ce que la ville en garde. */
export class Gerbes {
  readonly rayons: Rayons
  readonly etoiles: Etoiles
  readonly debris: Debris
  readonly brulures: Brulures
  private readonly tirage = hasard(47)

  constructor(
    loge: Loge,
    private readonly terrain: Terrain,
  ) {
    this.brulures = new Brulures(loge, terrain)
    this.rayons = new Rayons(loge)
    this.etoiles = new Etoiles(loge)
    this.debris = new Debris(loge, terrain)
  }

  vider(): void {
    for (const matiere of [this.rayons, this.etoiles, this.debris, this.brulures]) matiere.vider()
  }

  avancer(dt: number): void {
    for (const matiere of [this.rayons, this.etoiles, this.debris, this.brulures]) matiere.avancer(dt)
  }

  /** `souffle` : là où tout part, de longueur 1. `taille` : en mètres. `elan` : tout l'accompagne à cette vitesse. */
  jaillir({ anneaux, couches }: Gerbe, ou: THREE.Vector3, souffle: THREE.Vector3, taille: number, elan?: THREE.Vector3): void {
    const suivi = elan ? { elan } : {}
    anneaux.forEach((rayon, i) => this.etoiles.cercler(ou, souffle, rayon * taille, 0.26, { retard: i * 0.05, ...suivi }))
    this.orienter(souffle)
    for (const { nombre, ouvre, loin, branche, dure, retard, large, creux, penche } of couches) {
      const debut = this.tirage() * TOUR
      for (let i = 0; i < nombre; i++) {
        this.ecarter(souffle, this.entre(ouvre), debut + ((i + this.entre([-0.3, 0.3])) / nombre) * TOUR)
        const allure = { penche: this.entre(penche), large: this.entre(large), creux: this.entre(creux) }
        this.etoiles.naitre(ou, VERS.multiplyScalar(this.entre(loin) * taille), this.entre(branche) * taille, this.entre(dure), allure, { retard: this.entre(retard), ...suivi })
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
const vecteur = () => new THREE.Vector3()
const [COTE, TRAVERS, VERS, LA, FACE, DEPART] = [vecteur(), vecteur(), vecteur(), vecteur(), vecteur(), vecteur()]
