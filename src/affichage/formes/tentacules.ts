import * as THREE from 'three'
import { borner, hasard, melanger, palier } from '../../commun/maths'
import type { Main } from '../bras'
import type { Perso } from '../perso'
import type { Rendu } from '../rendu'
import { Fibres } from './fibres'
import { Traine } from './traine'

/** Fibres par bras, dont les dernières sont fines et s'écartent des autres. Points le long de chacune. */
const [FIBRES, FOLLES, ANNEAUX] = [12, 3, 34]
/** Points du chemin que suivent toutes les fibres d'un bras, de l'épaule au bout. Les premiers sont sur son bras. */
const [CHEMIN, SUR_LE_BRAS] = [48, 9]
/** Au bout, elles suivent son bras avec ce retard par mètre, en secondes : c'est ce qui les fait claquer. */
const RETARD = 0.028
/** À plat, elles fauchent à cette hauteur, en mètres. */
const POITRINE = 1
/** Enroulées autour de quelqu'un : le rayon, en mètres, et les tours. */
const [AUTOUR, TOURS] = [0.3, 2.6]

/** Ce que font les tentacules d'un bras, à chaque image. */
export interface Tension {
  /** Leur longueur au-delà de sa main, en mètres. */
  long: number
  /** De 0 à 1 : elles pendent et traînent au sol, ou prolongent son bras. */
  molles: number
  /** De 0 à 1 : elles filent droit vers `vise`. Puis, de 0 à 1 encore, elles s'enroulent autour. */
  tendues: number
  enroule: number
  vise: THREE.Vector3
  /** De 0 à 1 : elles fauchent à plat, à hauteur de poitrine. */
  plat: number
  /** De 0 à 1 : tressées serré, comme une vrille. */
  vrille: number
}

export const auRepos = (): Tension => ({ long: 2.1, molles: 1, tendues: 0, enroule: 0, vise: new THREE.Vector3(), plat: 0, vrille: 0 })

/** Un de ses bras devenu tentacules : des fibres qui se tressent le long d'un même chemin, et se séparent en crochets au bout. */
export class Tentacules {
  readonly tension = auRepos()
  /** Leur bout, pour les traits et les éclairs. */
  readonly bout = new THREE.Vector3()
  private readonly fibres: Fibres
  private readonly brins: { angle: number; loin: number; fin: number; onde: number; gros: number; crochet: number }[]
  private readonly points = Array.from({ length: ANNEAUX }, () => new THREE.Vector3())
  /** Le chemin, et deux directions en travers en chacun de ses points. */
  private readonly chemin = Array.from({ length: CHEMIN }, () => ({ ici: new THREE.Vector3(), cote: new THREE.Vector3(), dessus: new THREE.Vector3(), loin: 0 }))
  private readonly traine = new Traine()
  private readonly os: THREE.Object3D[]
  private readonly sens: number
  private temps = 0

  constructor(rendu: Rendu, private readonly perso: Perso, cote: Main) {
    this.os = ['bras', 'avantbras', 'main', 'doigts'].map((nom) => perso.os(nom + cote))
    this.sens = cote === 'G' ? 1 : -1
    const tirage = hasard(cote === 'G' ? 21 : 58)
    const entre = (min: number, max: number) => min + (max - min) * tirage()
    this.brins = Array.from({ length: FIBRES }, (_, n) => {
      const folle = n >= FIBRES - FOLLES
      return {
        angle: ((n + entre(-0.3, 0.3)) / FIBRES) * Math.PI * 2 * (folle ? 3.7 : 1),
        loin: folle ? entre(1.7, 2.6) : n === 0 ? 0 : Math.sqrt(entre(0.35, 1)),
        fin: folle ? entre(0.5, 0.9) : n < 5 ? entre(0.96, 1) : entre(0.6, 0.9),
        onde: entre(0, 6.3),
        gros: folle ? entre(0.009, 0.014) : entre(0.036, 0.056),
        crochet: entre(0.5, 1.2),
      }
    })
    this.fibres = new Fibres(rendu, FIBRES, ANNEAUX, (n) => n % 4 === 2)
  }

  effacer(): void {
    this.traine.effacer()
    this.fibres.montrer(false)
  }

  /** `pousse` : de 0, son bras, à 1, les tentacules entières. `sol` : la hauteur du sol sous lui. */
  avancer(pousse: number, sol: number, dt: number): void {
    if (pousse <= 0) return this.effacer()
    this.temps += dt
    this.suivreSonBras(dt)
    this.prolonger(pousse, sol)
    this.reperer()
    this.brins.forEach((_, n) => this.tresser(n, pousse))
    this.fibres.montrer(true)
    this.bout.copy(this.chemin[CHEMIN - 1]!.ici)
  }

  private suivreSonBras(dt: number): void {
    const [epaule, coude, main, doigts] = this.os.map((os, i) => PLACES[i]!.setFromMatrixPosition(os.matrixWorld)) as [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3]
    // Une courbe douce passe par son épaule, son coude et sa main.
    COURBE.points = [epaule, coude, main, doigts]
    for (let i = 0; i < SUR_LE_BRAS; i++) COURBE.getPoint(i / (SUR_LE_BRAS - 1), this.chemin[i]!.ici)
    SENS.subVectors(doigts, coude).normalize()
    this.traine.retenir(TOUR.setFromUnitVectors(DEVANT, SENS), dt)
  }

  private prolonger(pousse: number, sol: number): void {
    const { long, molles, plat, tendues, enroule, vise } = this.tension
    const total = long * borner(pousse, 0, 1.2)
    const depart = this.chemin[SUR_LE_BRAS - 1]!.ici
    const reste = CHEMIN - SUR_LE_BRAS
    const pas = total / reste
    // Vers où elles traînent au sol : à côté de lui, et derrière.
    const { y: cap } = this.perso.place.rotation
    const gauche = this.sens
    TRAINE.set(gauche * Math.cos(cap) * 0.8 - Math.sin(cap) * 0.6, 0, -gauche * Math.sin(cap) * 0.8 - Math.cos(cap) * 0.6)
    LIBRE.copy(depart)
    const droit = depart.distanceTo(vise)
    AXE.subVectors(vise, depart).normalize()
    COTE.set(AXE.z, 0, -AXE.x).normalize()
    DESSUS.crossVectors(AXE, COTE)
    for (let i = 0; i < reste; i++) {
      const s = (i + 1) / reste
      const loin = s * total
      this.traine.retrouver(RETARD * loin, TOUR)
      SENS.copy(DEVANT).applyQuaternion(TOUR)
      if (plat > 0) SENS.y = melanger(SENS.y, borner((sol + POITRINE - LIBRE.y) * 1.6, -0.5, 0.5), plat)
      if (molles > 0) {
        MOU.set(TRAINE.x * 0.35, -1, TRAINE.z * 0.35).normalize()
        // Près du sol, elles s'y couchent et serpentent ; leur bout se redresse et se recourbe.
        const pose = palier(0.34, 0.05, LIBRE.y - sol)
        const onde = Math.sin(loin * 6.5 - this.temps * 2.2 + gauche) * 0.95
        COUCHE.set(TRAINE.x + TRAINE.z * onde, 0.05, TRAINE.z - TRAINE.x * onde).normalize()
        MOU.lerp(COUCHE, pose)
        const leve = palier(0.74, 1, s)
        MOU.y += leve * (1.5 + 0.3 * Math.sin(this.temps * 1.7 + gauche))
        SENS.lerp(MOU.normalize(), molles * palier(0, 0.3, loin))
      }
      LIBRE.addScaledVector(SENS.normalize(), pas)
      LIBRE.y = Math.max(LIBRE.y, sol + 0.045)
      const { ici } = this.chemin[SUR_LE_BRAS + i]!
      ici.copy(LIBRE)
      if (tendues <= 0) continue
      // Tendues : droit vers ce qu'elles visent, avec une onde qui s'éteint au bout, puis en spirale autour.
      const tenu = 0.36 * enroule
      const file = Math.min(1, s / (1 - tenu))
      const onde = Math.sin(Math.PI * file) * 0.16 * Math.min(1, droit / 3)
      DROIT.lerpVectors(depart, vise, Math.min(1, file * Math.min(1, total / Math.max(droit, 0.01))))
      DROIT.addScaledVector(COTE, Math.sin(file * 9 - this.temps * 26) * onde).addScaledVector(DESSUS, Math.cos(file * 8 - this.temps * 23) * onde + 0.2 * Math.sin(Math.PI * file) * enroule)
      if (enroule > 0 && file >= 1) {
        const tour = (s - 1 + tenu) / tenu
        const angle = Math.atan2(-AXE.x, -AXE.z) + gauche * tour * TOURS * Math.PI * 2
        const large = AUTOUR * palier(0, 0.12, tour)
        DROIT.set(vise.x + Math.sin(angle) * large, vise.y + gauche * (tour - 0.45) * 0.5, vise.z + Math.cos(angle) * large)
      }
      ici.lerp(DROIT, tendues)
    }
  }

  /** Deux directions en travers du chemin, qui se transportent d'un point à l'autre sans jamais se vriller. */
  private reperer(): void {
    COTE.set(0, 0, 1)
    this.chemin.forEach((point, i) => {
      const avant = this.chemin[Math.max(0, i - 1)]!
      SENS.subVectors(this.chemin[Math.min(CHEMIN - 1, i + 1)]!.ici, avant.ici).normalize()
      point.loin = i === 0 ? 0 : avant.loin + avant.ici.distanceTo(point.ici)
      COTE.addScaledVector(SENS, -COTE.dot(SENS))
      if (COTE.lengthSq() < 1e-6) COTE.set(SENS.y, SENS.z, SENS.x)
      point.cote.copy(COTE.normalize())
      point.dessus.crossVectors(SENS, COTE)
    })
  }

  private tresser(n: number, pousse: number): void {
    const { angle, loin, fin, onde, gros, crochet } = this.brins[n]!
    const { vrille, enroule } = this.tension
    const { temps, chemin } = this
    const folle = n >= FIBRES - FOLLES
    this.points.forEach((point, a) => {
      const s = a / (ANNEAUX - 1)
      const ou = s * fin * (CHEMIN - 1)
      const i = Math.min(CHEMIN - 2, Math.floor(ou))
      const [ici, apres] = [chemin[i]!, chemin[i + 1]!]
      const metres = melanger(ici.loin, apres.loin, ou - i)
      // Épais sur l'épaule, serré au poignet, plus large au milieu, réuni en pointe au bout.
      const part = ou / (CHEMIN - 1)
      const faisceau = (0.08 - 0.02 * palier(0.05, 0.2, part) + 0.03 * Math.sin(Math.PI * part)) * (1 - 0.72 * palier(0.4, 1, part)) * (1 - 0.35 * vrille)
      const tourne = angle + metres * melanger(2.6, 9, vrille) - temps * melanger(0.5, 16, vrille) + 0.5 * Math.sin(metres * 4 + onde + temps * 1.3)
      // Le bout de chacune s'écarte et se recourbe en crochet.
      const griffe = palier(0.86, 1, s) * 0.09 * crochet * (1 - vrille) * (1 - 0.7 * enroule)
      const ecart = faisceau * loin * (folle ? Math.sin(Math.PI * s) ** 0.7 * (1 + 0.5 * Math.sin(metres * 5 + onde)) * (1 - 0.6 * vrille) : 1) + griffe
      point.lerpVectors(ici.ici, apres.ici, ou - i)
      point.addScaledVector(ici.cote, Math.cos(tourne) * ecart).addScaledVector(ici.dessus, Math.sin(tourne) * ecart)
    })
    const plein = Math.min(1, pousse * 2)
    this.fibres.poser(n, this.points, (s) => gros * plein * (0.86 + 0.2 * Math.sin(s * 11 + onde)) * (1 - 0.94 * s ** 1.6) + 0.001)
  }
}

const vecteur = () => new THREE.Vector3()
const [SENS, TRAINE, LIBRE, AXE, COTE, DESSUS, MOU, COUCHE, DROIT] = [vecteur(), vecteur(), vecteur(), vecteur(), vecteur(), vecteur(), vecteur(), vecteur(), vecteur()]
const PLACES = [vecteur(), vecteur(), vecteur(), vecteur()]
const COURBE = new THREE.CatmullRomCurve3()
const DEVANT = new THREE.Vector3(0, 0, 1)
const TOUR = new THREE.Quaternion()
