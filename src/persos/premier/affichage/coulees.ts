import * as THREE from 'three'
import type { Loge } from '../../../affichage/loge'
import { borner, hasard, palier } from '../../../commun/maths'
import { Fibres } from './formes/fibres'

/** Coulées visibles en même temps, les points le long de chacune, et autour. */
const [COULEES, ANNEAUX, COTES] = [56, 18, 6]
/** Une giclée : sa pesanteur, et le frein de l'air. Un filet qui coule des mains tombe plus mollement. */
const [PESANTEUR, FREIN, MOLLE] = [13, 2.6, 7]
/** Le temps que met l'encre à quitter le bout d'un filet, en secondes. */
const CHUTE = 0.34
/** Tout contre la caméra, une coulée boucherait l'image : elle s'amincit de là à là, en mètres. */
const DANS_L_OEIL = [0.4, 1.8] as const

/** Une paroi debout où les coulées s'écrasent au lieu de passer au travers : un point de sa face, vers où elle regarde, et sa demi-largeur. */
export interface Paroi {
  ou: THREE.Vector3
  vers: THREE.Vector3
  large: number
}

/** Jusqu'où elle monte, et ce que les coulées gardent entre elles et sa face. En mètres. */
const [HAUTEUR, ECART] = [2.4, 0.07]

interface Coulee {
  age: number
  duree: number
  /** Une giclée : d'où elle part, sa vitesse, et le temps qui sépare sa tête de sa queue. */
  readonly depart: THREE.Vector3
  readonly vitesse: THREE.Vector3
  queue: number
  /** Un filet : ce qu'il suit, et où c'était, image après image. */
  source: (() => THREE.Vector3) | null
  /** De combien le bas d'un filet s'écarte, en mètres par seconde : on le voit à côté de lui, pas devant. */
  readonly derive: THREE.Vector3
  readonly passe: { age: number; ou: THREE.Vector3 }[]
  epais: number
  sol: number
  phase: number
}

/**
 * Son encre liquide quand elle vole : des coulées d'un seul tenant, rondes et luisantes, à la tête renflée et à la queue qui
 * s'étire. Elles giclent d'un choc (`gicler`) ou coulent en continu d'un point qui bouge, sa main par exemple (`verser`).
 */
export class Coulees {
  private readonly fibres: Fibres
  private readonly coulees: Coulee[] = Array.from({ length: COULEES }, () => ({ age: 0, duree: 0, depart: new THREE.Vector3(), vitesse: new THREE.Vector3(), queue: 0, source: null, passe: [], derive: new THREE.Vector3(), epais: 0, sol: 0, phase: 0 }))
  private readonly points = Array.from({ length: ANNEAUX }, () => new THREE.Vector3())
  private readonly tirage = hasard(67)
  private suivante = 0
  paroi: Paroi | null = null

  constructor(loge: Loge) {
    this.fibres = new Fibres(loge, COULEES, ANNEAUX, (n) => n % 4 === 3, COTES)
  }

  effacer(): void {
    for (const coulee of this.coulees) coulee.duree = 0
    this.fibres.montrer(false)
  }

  /** `brins` coulées partent de `ou`, dans la direction `sens`, plus ou moins écartées. `sol` : là où elles s'écrasent. */
  gicler(ou: THREE.Vector3, sens: THREE.Vector3, force: number, brins: number, sol: number): void {
    const axe = sens.clone().normalize()
    const cote = new THREE.Vector3().crossVectors(axe, Math.abs(axe.y) > 0.9 ? X : Y).normalize()
    const dessus = new THREE.Vector3().crossVectors(cote, axe)
    const tour = this.tirage() * 6.3
    for (let i = 0; i < brins; i++) {
      const coulee = this.prendre()
      const angle = tour + ((i + this.entre(-0.3, 0.3)) / brins) * Math.PI * 2
      const ecart = this.entre(0.25, 1)
      const vite = this.entre(3, 6.5) * Math.sqrt(force)
      coulee.depart.copy(ou)
      coulee.vitesse.copy(axe).multiplyScalar(vite * (1.1 - 0.5 * ecart)).addScaledVector(cote, Math.sin(angle) * vite * ecart).addScaledVector(dessus, Math.cos(angle) * vite * ecart)
      coulee.vitesse.y += 1.2
      coulee.duree = this.entre(0.42, 0.7)
      coulee.queue = this.entre(0.1, 0.2)
      coulee.epais = this.entre(0.022, 0.05) * Math.min(1.5, Math.sqrt(force))
      coulee.sol = sol
      coulee.source = null
    }
  }

  /** Un filet coule de `source` pendant `duree` secondes, puis s'en détache et tombe. */
  verser(source: () => THREE.Vector3, duree: number, sol: number, epais: number, derive: THREE.Vector3): void {
    const coulee = this.prendre()
    coulee.derive.copy(derive)
    Object.assign(coulee, { source, duree, sol, epais })
    coulee.passe.length = 0
  }

  avancer(dt: number, oeil: THREE.Vector3): void {
    let vivantes = false
    this.coulees.forEach((coulee, n) => {
      if (coulee.duree > 0) {
        coulee.age += dt
        const fin = coulee.source ? coulee.duree + CHUTE : coulee.duree
        if (coulee.age >= fin) coulee.duree = 0
      }
      if (coulee.duree === 0) return this.fibres.poser(n, this.points.map((point) => point.set(0, -100, 0)), () => 0)
      vivantes = true
      const loin = palier(...DANS_L_OEIL, this.points[0]!.copy(coulee.source ? coulee.source() : coulee.depart).distanceTo(oeil))
      if (coulee.source) this.filer(n, coulee, loin)
      else this.voler(n, coulee, loin)
    })
    this.fibres.montrer(vivantes)
  }

  /** Une giclée : chaque point est parti un peu après le précédent, sur la même courbe. */
  private voler(n: number, { age, duree, depart, vitesse, queue, epais, sol, phase }: Coulee, loin: number): void {
    const seche = 1 - palier(0.55, 1, age / duree)
    this.points.forEach((point, a) => {
      const s = a / (ANNEAUX - 1)
      const temps = Math.max(0, age - s * queue)
      const porte = (1 - Math.exp(-FREIN * temps)) / FREIN
      point.copy(depart).addScaledVector(vitesse, porte)
      point.y -= (PESANTEUR / 2) * temps * temps
      // Elle serpente un peu : un liquide ne file jamais droit.
      const onde = 0.05 * temps * Math.sin(s * 9 + phase - age * 14)
      point.x += onde
      point.z -= onde
      point.y = Math.max(sol + 0.012, point.y)
      this.retenir(point, sol)
    })
    this.fibres.poser(n, this.points, (s) => epais * seche * loin * (s < 0.16 ? 0.15 + 1.2 * Math.sqrt(s / 0.16) : 1.35 * (1 - (s - 0.16) / 0.84) ** 1.1 + 0.05))
  }

  /** Un filet : le point du bas a quitté la source il y a le plus longtemps, et il est tombé d'autant. */
  private filer(n: number, coulee: Coulee, loin: number): void {
    const { age, duree, source, passe, derive, epais, sol, phase } = coulee
    if (age <= duree || passe.length === 0) passe.push({ age: Math.min(age, duree), ou: source!().clone() })
    while (passe.length > 1 && passe[1]!.age < age - CHUTE) passe.shift()
    const detache = Math.max(0, age - duree)
    const plus = Math.min(age, CHUTE + detache * 0.2)
    this.points.forEach((point, a) => {
      // Du bas (le plus ancien) jusqu'à la source.
      const s = a / (ANNEAUX - 1)
      const depuis = detache + (plus - detache) * (1 - s)
      const quand = age - depuis
      const apres = passe.findIndex((p) => p.age >= quand)
      const fin = passe[apres < 0 ? passe.length - 1 : apres]!
      const debut = passe[Math.max(0, apres - 1)]!
      const part = fin.age > debut.age ? borner((quand - debut.age) / (fin.age - debut.age), 0, 1) : 1
      point.lerpVectors(debut.ou, fin.ou, part)
      point.y -= (MOLLE / 2) * depuis * depuis + 0.35 * depuis
      point.addScaledVector(derive, depuis)
      const onde = 0.24 * depuis * Math.sin(depuis * 19 + phase - age * 6)
      point.x += onde
      point.z += onde * 0.6
      point.y = Math.max(sol + 0.012, point.y)
      this.retenir(point, sol)
    })
    const seche = 1 - palier(0.6, 1, detache / CHUTE)
    // Large à la source, il s'effile jusqu'à une pointe, parcouru de renflements qui descendent.
    this.fibres.poser(n, this.points, (s) => epais * seche * loin * (0.12 + 0.95 * s ** 0.8) * (1 + 0.3 * Math.sin(s * 15 + age * 19 + phase)))
  }

  private retenir(point: THREE.Vector3, sol: number): void {
    const { paroi } = this
    if (!paroi || point.y > sol + HAUTEUR) return
    const [dx, dz] = [point.x - paroi.ou.x, point.z - paroi.ou.z]
    const devant = dx * paroi.vers.x + dz * paroi.vers.z
    if (devant >= ECART || Math.abs(dx * paroi.vers.z - dz * paroi.vers.x) > paroi.large) return
    point.x += paroi.vers.x * (ECART - devant)
    point.z += paroi.vers.z * (ECART - devant)
  }

  private prendre(): Coulee {
    const coulee = this.coulees[this.suivante]!
    this.suivante = (this.suivante + 1) % COULEES
    coulee.age = 0
    coulee.phase = this.tirage() * 6.3
    return coulee
  }

  private entre(min: number, max: number): number {
    return min + (max - min) * this.tirage()
  }
}

const [X, Y] = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0)]
