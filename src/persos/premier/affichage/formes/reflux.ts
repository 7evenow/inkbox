import * as THREE from 'three'
import type { Loge } from '../../../../affichage/loge'
import { borner, hasard, melanger, palier } from '../../../../commun/maths'
import { Coulures } from './coulures'

/** Les coulées, les points le long de chacune à l'image, et ceux de son chemin. */
const [COULEES, ANNEAUX, PAS_DU_CHEMIN] = [18, 40, 90]
/** Au-dessus du sol, en mètres : le milieu d'une coulée, à moitié dans la dalle. */
const AU_SOL = 0.02
/** Avant de s'éparpiller, l'encre s'enroule autour de lui ce temps-là, en secondes. */
export const ENROULE = 0.75
/** En partant, la tête d'une coulée : sa vitesse au départ, ce qu'elle gagne par seconde, et son retard moyen. */
const [VITE_EN_PARTANT, GAGNE_EN_PARTANT, RETARD_EN_PARTANT] = [4.5, 1.5, 0.15]

/** Ce qu'une coulée a déjà parcouru quand elle s'arrache de lui, en mètres : elle se voit tout de suite, sans un trou après l'enroulement. */
const DEJA_PARTIE = 1.1

/** La distance que la tête de l'encre a couverte, `age` secondes après qu'elle a commencé à s'enrouler. La caméra la suit là. */
export function avancee(age: number): number {
  const depuis = Math.max(0, age - ENROULE - RETARD_EN_PARTANT)
  return VITE_EN_PARTANT * depuis + 0.5 * GAGNE_EN_PARTANT * depuis * depuis
}

/** Le chemin d'une coulée, mesuré : ses points, et la distance parcourue jusqu'à chacun. */
interface Chemin {
  readonly points: THREE.Vector3[]
  readonly loin: number[]
}

interface Coulee {
  chemin: Chemin
  /** Quand elle part, la distance qu'elle couvre par seconde, ce qu'elle gagne par seconde, sa longueur et son épaisseur. */
  retard: number
  vite: number
  gagne: number
  longue: number
  grosse: number
  /** Son angle autour de lui. */
  angle: number
}

/**
 * Son encre qui lui revient de tout le toit, en coulées liquides au ras du sol, et monte sur lui ; ou qui s'arrache de lui, se répand,
 * et file se jeter dans un trou. Tout se lit dans le temps écoulé depuis le départ.
 */
export class Reflux {
  private readonly coulures: Coulures
  private readonly coulees: Coulee[] = []
  private readonly points = Array.from({ length: ANNEAUX }, () => new THREE.Vector3())
  private readonly lui = new THREE.Vector3()
  private age = 0
  private sens: 'revient' | 'part' | null = null

  constructor(loge: Loge) {
    this.coulures = new Coulures(loge, COULEES, ANNEAUX)
  }

  effacer(): void {
    this.sens = null
    this.coulures.montrer(false)
  }

  /** De `rayon` mètres à la ronde jusqu'à lui, à ses pieds en `lui` : elles arrivent toutes en `duree` secondes. */
  revenir(lui: THREE.Vector3, rayon: number, duree: number): void {
    const tirage = this.commencer('revient', lui)
    for (let n = 0; n < COULEES; n++) {
      const angle = ((n + 0.7 * tirage()) / COULEES) * Math.PI * 2
      const loin = melanger(0.45, 1, tirage()) * rayon
      const cote = (tirage() - 0.5) * 0.9
      const sur = (ecart: number, distance: number, haut: number) =>
        new THREE.Vector3(lui.x + Math.sin(angle + ecart) * distance, lui.y + haut, lui.z + Math.cos(angle + ecart) * distance)
      const points = [sur(cote, loin, AU_SOL), sur(-0.45 * cote, 0.66 * loin, AU_SOL), sur(0.35 * cote, 0.34 * loin, AU_SOL), sur(0, 0.75, AU_SOL)]
      // Elle monte sur lui en tournant.
      for (let i = 1; i <= 5; i++) points.push(sur(i * 0.9, 0.42 - 0.06 * i, 0.2 * i * (0.6 + 0.4 * tirage())))
      const chemin = mesurer(points, lui.y + AU_SOL, points.length - 6)
      const long = chemin.loin[chemin.loin.length - 1]!
      const retard = 0.3 * duree * tirage()
      const longue = melanger(4, 7, tirage())
      // Elle accélère, et sa tête le touche avant la fin.
      const reste = 0.82 * duree - retard
      const vite = (0.55 * long) / reste
      this.coulees.push({ chemin, retard, vite, gagne: (2 * (long - vite * reste)) / reste ** 2, longue, grosse: melanger(0.05, 0.12, tirage()), angle })
    }
  }

  /** Elle s'arrache de lui, se répand, puis se jette dans `trou` (au ras de la dalle), de l'ouest. */
  partir(lui: THREE.Vector3, trou: THREE.Vector3): void {
    const tirage = this.commencer('part', lui)
    const versLeTrou = new THREE.Vector3().subVectors(trou, lui).setY(0)
    const travers = new THREE.Vector3(-versLeTrou.z, 0, versLeTrou.x).normalize()
    for (let n = 0; n < COULEES; n++) {
      const angle = ((n + 0.7 * tirage()) / COULEES) * Math.PI * 2
      const [sin, cos] = [Math.sin(angle), Math.cos(angle)]
      const haut = melanger(0.2, 1, tirage())
      const autour = (distance: number, y: number) => new THREE.Vector3(lui.x + sin * distance, lui.y + y, lui.z + cos * distance)
      const cote = (tirage() - 0.5) * 4.6
      const tombe = autour(melanger(1.9, 3.4, tirage()), AU_SOL)
      const mi = tombe.clone().lerp(trou, 0.5).addScaledVector(travers, cote).setY(lui.y + AU_SOL)
      const bord = new THREE.Vector3(trou.x - 1.1, lui.y + 0.06, trou.z + 0.22 * cote)
      const fond = new THREE.Vector3(trou.x + 0.25, lui.y - 1.3, trou.z + 0.1 * cote)
      const chemin = mesurer([autour(0.22, haut), autour(melanger(1, 1.9, tirage()), 0.6 * haut + melanger(0.2, 0.6, tirage())), tombe, mi, bord, fond], lui.y + AU_SOL, 2, 4)
      this.coulees.push({ chemin, retard: RETARD_EN_PARTANT * tirage(), vite: VITE_EN_PARTANT + tirage() - 0.5, gagne: GAGNE_EN_PARTANT + 0.6 * (tirage() - 0.5), longue: melanger(6, 10, tirage()), grosse: melanger(0.09, 0.18, tirage()), angle })
    }
  }

  avancer(dt: number): void {
    if (!this.sens) return
    this.age += dt
    const autour = this.sens === 'part' && this.age < ENROULE
    let reste = autour
    this.coulees.forEach((coulee, n) => {
      if (autour) return this.enrouler(coulee, n)
      const depuis = this.age - coulee.retard - (this.sens === 'part' ? ENROULE : 0)
      const { chemin, longue, grosse } = coulee
      const bout = chemin.loin[chemin.loin.length - 1]!
      const tete = depuis <= 0 ? 0 : (this.sens === 'part' ? DEJA_PARTIE : 0) + coulee.vite * depuis + 0.5 * coulee.gagne * depuis * depuis
      const queue = tete - longue
      // Une coulée pas encore partie compte aussi : sans ça, la première image après l’enroulement les arrêtait toutes.
      if (queue < bout) reste = true
      if (tete <= 0 || queue >= bout) return this.coulures.poser(n, this.points, () => 0)
      // Tous les points sur ce qu'on en voit : sa courbe reste ronde quand elle sort à peine.
      const [de, jusque] = [Math.max(0, queue), Math.min(bout, tete)]
      this.points.forEach((point, a) => lire(chemin, de + ((jusque - de) * a) / (ANNEAUX - 1), point))
      // Fine à la queue, lourde et arrondie à la tête, et qui ondule.
      this.coulures.poser(n, this.points, (part) => {
        const ou = de + (jusque - de) * part
        if (ou <= 0 || ou >= bout) return 0
        const s = (ou - queue) / longue
        const tete = Math.sqrt(1 - borner((s - 0.9) / 0.1, 0, 0.96) ** 2)
        // Ce qui serait plus fin qu’un doigt ne se dessine pas : on n’y verrait que son trait, comme un fil tendu.
        return Math.max(0, 1.6 * grosse * palier(0, 0.7, s) * tete * (1 + 0.3 * Math.sin(ou * 5.3 + n * 1.7 - this.age * 9)) - 0.028)
      })
    })
    this.coulures.montrer(reste)
    this.coulures.dater(this.age, this.lui)
    if (!reste) this.sens = null
  }

  /** Autour de lui, de ses pieds à sa tête, de plus en plus serrée : il disparaît dedans. */
  private enrouler({ angle, grosse }: Coulee, n: number): void {
    const u = this.age / ENROULE
    const haut = melanger(0.1, 1.75, ((n * 7) % COULEES) / COULEES)
    this.points.forEach((point, a) => {
      const s = a / (ANNEAUX - 1)
      // En biais, du sol vers le haut : des coulées qui grimpent, pas des anneaux empilés.
      const tour = angle + 5 * u * u + 2.2 * s
      const loin = melanger(0.75, 0.34, palier(0, 1, u)) * (1 + 0.15 * Math.sin(s * 9 + n))
      point.set(this.lui.x + Math.sin(tour) * loin, this.lui.y + AU_SOL + haut * palier(0, 0.6, u) * s * 1.15, this.lui.z + Math.cos(tour) * loin)
    })
    this.coulures.poser(n, this.points, (s) => (1.2 + 1.6 * u) * grosse * palier(0, 0.25, u) * Math.sin(Math.PI * s) ** 0.6)
  }

  private commencer(sens: 'revient' | 'part', lui: THREE.Vector3): () => number {
    this.sens = sens
    this.age = 0
    this.coulees.length = 0
    this.lui.copy(lui)
    return hasard(sens === 'revient' ? 17 : 53)
  }
}

/** Une courbe douce par ces points, mesurée. Sous `plancher`, elle ne passe qu'après le point `jusque`, et avant de finir de `marge` points. */
function mesurer(par: readonly THREE.Vector3[], plancher: number, jusque: number, marge = 0): Chemin {
  const courbe = new THREE.CatmullRomCurve3([...par], false, 'centripetal')
  const points = courbe.getPoints(PAS_DU_CHEMIN)
  const loin = [0]
  points.forEach((point, i) => {
    // La courbe ne creuse pas la dalle entre deux points posés dessus.
    const part = i / PAS_DU_CHEMIN
    if (part >= jusque / (par.length - 1) && (!marge || part <= marge / (par.length - 1))) point.y = Math.max(point.y, plancher)
    if (i > 0) loin.push(loin[i - 1]! + point.distanceTo(points[i - 1]!))
  })
  return { points, loin }
}

/** Le point à cette distance le long du chemin. */
function lire({ points, loin }: Chemin, ou: number, sortie: THREE.Vector3): void {
  let [bas, haut] = [0, loin.length - 1]
  while (haut - bas > 1) {
    const milieu = (bas + haut) >> 1
    if (loin[milieu]! <= ou) bas = milieu
    else haut = milieu
  }
  const long = loin[haut]! - loin[bas]!
  sortie.lerpVectors(points[bas]!, points[haut]!, long > 0 ? (ou - loin[bas]!) / long : 0)
}
