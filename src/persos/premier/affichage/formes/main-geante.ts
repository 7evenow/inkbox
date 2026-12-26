import * as THREE from 'three'
import type { Rendu } from '../../../../affichage/rendu'
import { enRadians, melanger, palier } from '../../../../commun/maths'
import { Fibres } from './fibres'

/** Points le long de chaque fibre, et autour : elles sont grosses. */
const [ANNEAUX, COTES] = [30, 12]
/** Ses doigts, de l'index au petit doigt : leur place en travers de la paume et le long d'elle, leur longueur, et de combien ils s'écartent, en degrés. Tout est pour une main longue de 1. */
const DOIGTS = [
  { cote: 0.18, loin: 0.5, long: 0.44, ecarte: 19 },
  { cote: 0.06, loin: 0.53, long: 0.5, ecarte: 5 },
  { cote: -0.065, loin: 0.51, long: 0.46, ecarte: -10 },
  { cote: -0.18, loin: 0.45, long: 0.38, ecarte: -27 },
] as const
/** La part de chaque phalange, et de combien elle se plie quand la main est ouverte, puis fermée, en degrés. */
const PHALANGES = [
  { part: 0.44, ouvert: 2, ferme: 74 },
  { part: 0.3, ouvert: 14, ferme: 96 },
  { part: 0.26, ouvert: 20, ferme: 62 },
] as const
/** Une main vivante : ses doigts jouent un peu, de tant de degrés, à cette vitesse. */
const [JOUE, VITE] = [5, 3.1]
/** Des fils qui courent sur chaque doigt, des tendons sur le dos de la main, et des tours autour du poignet. */
const [TENDONS, BAGUES] = [4, 3]
const [PAUME, FILS] = [5, 5]
const [PREMIER_FIL, PREMIER_TENDON, PREMIERE_BAGUE] = [PAUME + 5, PAUME + 5 + FILS, PAUME + 5 + FILS + TENDONS]
const FIBRES = PREMIERE_BAGUE + BAGUES
/** Elle marque le sol à ces parts de chaque doigt, avec des taches de cette taille pour une main longue de 1. */
const [MARQUES, TACHE] = [[0.3, 0.5, 0.68, 0.83, 0.96], 0.052] as const

/** Où elle est : son poignet, vers où pointent ses doigts, et vers où est tournée sa paume. Les deux directions sont en équerre, de longueur 1. */
export interface PlaceDeMain {
  readonly poignet: THREE.Vector3
  readonly doigts: THREE.Vector3
  readonly paume: THREE.Vector3
  /** Sinon, c'est une main droite. */
  readonly gauche?: boolean
}

/** Une main d'encre aussi grande que lui, ou plus, tressée des mêmes fibres que ses tentacules. */
export class MainGeante {
  private readonly fibres: Fibres
  private readonly points = Array.from({ length: ANNEAUX }, () => new THREE.Vector3())
  /** Là où ses doigts et sa paume appuient. */
  private readonly marques = Array.from({ length: 5 * MARQUES.length }, () => new THREE.Vector3())
  private taille = 0
  /** Le milieu de chaque doigt, pour y enrouler son fil. */
  private readonly doigt = Array.from({ length: ANNEAUX }, () => new THREE.Vector3())
  private readonly noeuds = Array.from({ length: 7 }, () => new THREE.Vector3())
  private readonly courbe = new THREE.CatmullRomCurve3(this.noeuds, false, 'centripetal')
  private readonly pouce = new THREE.Vector3()
  private temps = 0

  constructor(rendu: Rendu) {
    this.fibres = new Fibres(rendu, FIBRES, ANNEAUX, (n) => n > 4 && n % 2 === 0, COTES)
  }

  effacer(): void {
    this.fibres.montrer(false)
  }

  /** `taille` : sa longueur, du poignet au bout des doigts, en mètres. `ferme` : de 0, grande ouverte, à 1, le poing serré. `ecarte` : ses doigts, serrés à 0, grands écartés à 1. */
  poser(place: PlaceDeMain, taille: number, ferme: number, ecarte: number, dt: number): void {
    if (taille < 0.02) return this.effacer()
    this.temps += dt
    this.taille = taille
    this.pouce.crossVectors(place.doigts, place.paume)
    if (place.gauche) this.pouce.negate()
    DOIGTS.forEach((doigt, n) => {
      this.plier(n, doigt, ferme, ecarte)
      this.tendre(n, place, taille, (s) => epaisseur(s, 0.076, 0.056, 0.034))
      this.enrouler(PREMIER_FIL + n, taille, 5, 0.35)
    })
    this.leverLePouce(ferme, ecarte)
    this.tendre(4, place, taille, (s) => epaisseur(s, 0.086, 0.07, 0.042))
    this.enrouler(PREMIER_FIL + 4, taille, 3.5, 0.3)
    this.remplir(place, taille)
    this.fibres.montrer(true)
  }

  /** Chaque point où elle appuie, et la taille de la tache qu'elle y laisse. */
  marquer(marque: (ou: THREE.Vector3, taille: number) => void): void {
    for (const ou of this.marques) marque(ou, TACHE * this.taille)
  }

  /** Du poignet au bout du doigt, en passant par ses trois articulations. En place dans la main : vers le pouce, vers la paume, vers les doigts. */
  private plier(n: number, { cote, loin, long, ecarte: angle }: (typeof DOIGTS)[number], ferme: number, ecarte: number): void {
    const { noeuds } = this
    noeuds[0]!.set(cote * 0.5, 0, -0.06)
    noeuds[1]!.set(cote * 0.66, -0.012, loin * 0.34)
    noeuds[2]!.set(cote * 0.9, -0.028, loin * 0.76)
    noeuds[3]!.set(cote, -0.02, loin)
    const vers = enRadians(angle * ecarte)
    let pli = 0
    PHALANGES.forEach(({ part, ouvert, ferme: serre }, i) => {
      pli += enRadians(melanger(ouvert, serre, ferme) + (1 - ferme) * JOUE * Math.sin(this.temps * VITE + n * 0.9 + i * 0.5))
      const pas = long * part
      noeuds[4 + i]!.set(Math.sin(vers) * Math.cos(pli) * pas, Math.sin(pli) * pas, Math.cos(vers) * Math.cos(pli) * pas).add(noeuds[3 + i]!)
    })
  }

  /** Fermé, il passe devant les autres. */
  private leverLePouce(ferme: number, ecarte: number): void {
    const { noeuds } = this
    const ouvert = melanger(0.5, 1, ecarte)
    noeuds[0]!.set(0.09, 0.01, -0.04)
    noeuds[1]!.set(0.15, 0.015, 0.08)
    noeuds[2]!.set(melanger(0.21, 0.2, ferme), melanger(0.02, 0.06, ferme), 0.19)
    noeuds[3]!.set(0.2 + 0.09 * ouvert * (1 - ferme), melanger(0.03, 0.13, ferme), 0.29)
    noeuds[4]!.set(melanger(0.24 + 0.11 * ouvert, 0.13, ferme), melanger(0.04, 0.2, ferme), melanger(0.37, 0.41, ferme))
    noeuds[5]!.set(melanger(0.265 + 0.13 * ouvert, 0.05, ferme), melanger(0.055, 0.215, ferme), melanger(0.44, 0.45, ferme))
    noeuds[6]!.set(melanger(0.28 + 0.145 * ouvert, -0.02, ferme), melanger(0.075, 0.2, ferme), melanger(0.5, 0.46, ferme))
  }

  /** Fait passer une fibre par les noeuds, à sa place dans la ville. */
  private tendre(fibre: number, place: PlaceDeMain, taille: number, rayon: (part: number) => number): void {
    this.points.forEach((point, a) => {
      this.courbe.getPoint(a / (ANNEAUX - 1), point)
      this.sortir(point, place, taille)
      this.doigt[a]!.copy(point)
    })
    MARQUES.forEach((s, n) => this.marques[fibre * MARQUES.length + n]!.copy(this.points[Math.round(s * (ANNEAUX - 1))]!))
    this.fibres.poser(fibre, this.points, (s) => rayon(s) * taille)
  }

  /** Un fil fin tourne autour du doigt qu'il vient de poser. */
  private enrouler(fibre: number, taille: number, tours: number, depart: number): void {
    const { doigt, points } = this
    points.forEach((point, a) => {
      const s = melanger(depart, 0.97, a / (ANNEAUX - 1))
      const ou = s * (ANNEAUX - 1)
      const i = Math.min(ANNEAUX - 2, Math.floor(ou))
      SENS.subVectors(doigt[i + 1]!, doigt[i]!).normalize()
      COTE.crossVectors(SENS, this.pouce).normalize()
      DESSUS.crossVectors(SENS, COTE)
      const [tour, loin] = [s * tours * Math.PI * 2, epaisseur(s, 0.072, 0.054, 0.03) * taille]
      point.lerpVectors(doigt[i]!, doigt[i + 1]!, ou - i).addScaledVector(COTE, Math.cos(tour) * loin).addScaledVector(DESSUS, Math.sin(tour) * loin)
    })
    this.fibres.poser(fibre, points, (s) => 0.017 * taille * Math.sin(Math.PI * Math.min(1, 0.12 + s * 0.88)) ** 0.6)
  }

  /** La paume, les tendons sur le dos de la main, et ce qui la lie à ses bras : des tours serrés autour du poignet. */
  private remplir(place: PlaceDeMain, taille: number): void {
    const { points } = this
    for (let n = 0; n < PAUME; n++) {
      const cote = ((n - (PAUME - 1) / 2) / (PAUME - 1)) * 0.27
      points.forEach((point, a) => {
        const s = a / (ANNEAUX - 1)
        this.sortir(point.set(cote * melanger(0.55, 1, palier(0, 0.8, s)), 0.045 + 0.022 * Math.sin(Math.PI * s), melanger(-0.05, 0.47, s)), place, taille)
      })
      this.fibres.poser(5 + n, points, (s) => 0.066 * taille * Math.sin(Math.PI * Math.min(1, 0.1 + 0.86 * s)) ** 0.4)
    }
    for (let n = 0; n < TENDONS; n++) {
      const { cote, loin } = DOIGTS[n]!
      points.forEach((point, a) => {
        const s = a / (ANNEAUX - 1)
        this.sortir(point.set(cote * melanger(0.42, 1, s) + 0.012 * Math.sin(s * 9 + n), -0.086 - 0.012 * Math.sin(Math.PI * s), melanger(-0.05, loin + 0.03, s)), place, taille)
      })
      this.fibres.poser(PREMIER_TENDON + n, points, (s) => 0.021 * taille * Math.sin(Math.PI * Math.min(1, 0.1 + 0.86 * s)) ** 0.5)
    }
    for (let n = 0; n < BAGUES; n++) {
      points.forEach((point, a) => {
        const tour = (a / (ANNEAUX - 1)) * Math.PI * 2 + n * 2
        this.sortir(point.set(Math.cos(tour) * 0.145, 0.012 + Math.sin(tour) * 0.1, -0.05 + n * 0.035 + 0.02 * Math.sin(tour + n)), place, taille)
      })
      this.fibres.poser(PREMIERE_BAGUE + n, points, () => 0.03 * taille)
    }
  }

  /** De la main à la ville. */
  private sortir(point: THREE.Vector3, { poignet, doigts, paume }: PlaceDeMain, taille: number): void {
    const { x, y, z } = point
    point.copy(poignet).addScaledVector(this.pouce, x * taille).addScaledVector(paume, y * taille).addScaledVector(doigts, z * taille)
  }
}

/** Grosse à la paume, plus fine à chaque phalange, un noeud à chaque articulation, et une griffe au bout. */
function epaisseur(s: number, paume: number, doigt: number, bout: number): number {
  const noeud = [0.5, 0.67, 0.84].reduce((somme, ou) => somme + Math.exp(-(((s - ou) / 0.035) ** 2)), 0)
  const large = s < 0.5 ? melanger(paume, doigt * 1.12, palier(0.3, 0.5, s)) : melanger(doigt * 1.12, bout, (s - 0.5) / 0.5)
  return (large + 0.008 * noeud) * Math.min(1, ((1 - s) / 0.16) ** 0.7) + 0.0015
}

const vecteur = () => new THREE.Vector3()
const [SENS, COTE, DESSUS] = [vecteur(), vecteur(), vecteur()]
