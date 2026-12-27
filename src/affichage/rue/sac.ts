import * as THREE from 'three'
import { borner, palier } from '../../commun/maths'
import type { Matiere } from '../../ville/elements'
import type { Loge } from '../loge'
import type { Perso } from '../perso'
import { Sangle } from './sangle'
import { type Attache, suivre, Tenue } from './tenue'

/** Où est un sac : par terre, dans une main, entre les deux, contre une poitrine, sous un bras, ou en bandoulière. */
export type Lieu = 'sol' | 'debout' | 'main' | 'mains' | 'poitrine' | 'bras' | 'bandoulière'

/** Là où il est, et chez qui. Par terre, `x`, `y`, `z` et `cap` le disent. */
export interface Place {
  readonly lieu: Lieu
  readonly qui: Perso | null
  readonly x: number
  readonly y: number
  readonly z: number
  readonly cap: number
}

/** Ce qui change d'un sac à l'autre. */
export interface Coupe {
  readonly forme: THREE.BufferGeometry
  readonly tailles: readonly [number, number, number]
  readonly anneaux: readonly [number, number]
  readonly sangle: { readonly matiere: Matiere; readonly numero: number; readonly large: number }
  /** En bandoulière : l'os qui le porte, à quelle hauteur, vers où depuis le milieu du corps, et de combien il penche. En mètres et en radians. */
  readonly porte: { readonly os: string; readonly haut: number; readonly vers: number; readonly roulis: number }
  /** Tombé, il se couche sur le dos : de cet angle, en radians. */
  readonly couche: number
}

/** D'un endroit à l'autre, il met ce temps-là. Lâché, il tombe en celui-ci. En secondes. */
const [PASSE, TOMBE] = [0.17, 0.62]
/** En tombant, il monte d'abord d'autant, et rebondit de cette part. En mètres. */
const [SAUTE, REBOND] = [0.32, 0.16]
/** Au bout de sa sangle, il pend à cette distance de la main. */
const PEND = 0.46
/** Il se balance comme un ressort : sa raideur, ce qui l'arrête, et ce que les pas lui donnent. Jamais plus que ça, en radians. */
const [RAIDEUR, FREIN, ELAN, AU_PLUS] = [170, 12, 0.04, 0.4]

interface Pose {
  readonly ou: THREE.Vector3
  readonly tourne: THREE.Quaternion
  readonly sangle: THREE.Vector3[]
}
const nouvellePose = (): Pose => ({ ou: new THREE.Vector3(), tourne: new THREE.Quaternion(), sangle: [] })

const vecteur = () => new THREE.Vector3()
const [G, D, MILIEU, DEVANT, AXE, AVANT] = [vecteur(), vecteur(), vecteur(), vecteur(), vecteur(), vecteur()]
const [EULER, TOUR] = [new THREE.Euler(0, 0, 0, 'YXZ'), new THREE.Quaternion()]

/** Un sac et sa bandoulière. Il passe d'une main à l'autre sans jamais flotter : il est toujours tenu, porté, ou par terre. */
export class Sac {
  private readonly objets: readonly THREE.Object3D[]
  private readonly sangle: Sangle
  private readonly tenues = new WeakMap<Perso, Tenue>()
  private readonly attaches = new WeakMap<Perso, Partial<Record<Lieu, Attache>>>()
  private place: Place | null = null
  private avant: Place | null = null
  /** Depuis quand il a changé d'endroit, et le temps qu'il y met. En secondes. */
  private depuis = Infinity
  private dure = PASSE
  /** Là où on l'a lâché. */
  private readonly lache = nouvellePose()
  private readonly pose = nouvellePose()
  private readonly autre = nouvellePose()
  /** De combien il se balance, d'avant en arrière, et où était ce qui le porte. */
  private balance = 0
  private vitesse = 0
  private readonly hier = vecteur()
  private allure = 0

  constructor(loge: Loge, private readonly coupe: Coupe) {
    this.objets = loge.porter(coupe.forme)
    this.sangle = new Sangle(loge, coupe.sangle.matiere, coupe.sangle.numero, coupe.sangle.large, 0.009)
    this.cacher()
  }

  cacher(): void {
    this.place = this.avant = null
    for (const objet of this.objets) objet.visible = false
    this.sangle.cacher()
  }

  poser(place: Place, dt: number): void {
    const { pose, coupe } = this
    if (this.place && (this.place.lieu !== place.lieu || this.place.qui !== place.qui)) {
      this.avant = this.place
      this.depuis = 0
      const tombe = place.lieu === 'sol'
      this.dure = tombe ? TOMBE : PASSE
      if (tombe) copier(this.lache, pose)
    } else if (!this.place) this.depuis = Infinity
    this.place = place
    this.depuis += dt
    this.calculer(place, pose, dt)
    if (this.avant && this.depuis < this.dure) this.passer(place)
    for (const objet of this.objets) {
      objet.visible = true
      objet.position.copy(pose.ou)
      objet.quaternion.copy(pose.tourne)
      objet.updateMatrixWorld()
    }
    Sangle.courber(pose.sangle, this.sangle.points)
    if (this.avant && this.depuis < this.dure) {
      // Elle rejoint sa nouvelle forme point par point.
      const part = this.part
      Sangle.courber(this.autre.sangle, FONDUE)
      this.sangle.points.forEach((p, n) => p.lerp(FONDUE[n]!, 1 - part))
      const [a, b] = [this.sangle.points[0]!, this.sangle.points.at(-1)!]
      this.anneau(pose, -1, G)
      this.anneau(pose, 1, D)
      a.copy(G)
      b.copy(D)
    }
    if (place.lieu === 'bandoulière' && place.qui) MILIEU.setFromMatrixPosition(place.qui.os('dos').matrixWorld)
    else MILIEU.copy(pose.ou).addScaledVector(HAUTEUR, -coupe.tailles[1] * 2)
    this.sangle.dessiner(MILIEU)
  }

  private get part(): number {
    return palier(0, 1, this.depuis / this.dure)
  }

  /** Entre deux endroits, il va de l'un à l'autre, qui bougent encore. Lâché, il tombe pour de bon. */
  private passer(place: Place): void {
    const { pose, autre, avant, part } = this
    if (place.lieu !== 'sol') {
      this.calculer(avant!, autre, 0)
      pose.ou.lerpVectors(autre.ou, pose.ou, part)
      pose.tourne.slerpQuaternions(autre.tourne, pose.tourne, part)
      return
    }
    copier(autre, this.lache)
    const t = this.depuis / this.dure
    const [fin, depart] = [pose.ou.y, autre.ou.y]
    // Il touche le sol aux trois quarts, et rebondit un peu.
    const vol = borner(t / 0.72, 0, 1)
    pose.ou.lerpVectors(autre.ou, pose.ou, Math.min(1, t * 1.15))
    pose.ou.y = t < 0.72 ? depart + (fin - depart) * vol * vol + SAUTE * 4 * vol * (1 - vol) * 0.5 : fin + REBOND * Math.sin(((t - 0.72) / 0.28) * Math.PI) * 0.5
    pose.tourne.slerpQuaternions(autre.tourne, pose.tourne, vol)
    this.pendreLibre(pose, place.y)
  }

  private calculer(place: Place, pose: Pose, dt: number): void {
    const { lieu, qui, x, y, z, cap } = place
    const [, haut, profond] = this.coupe.tailles
    if (lieu === 'sol' || lieu === 'debout' || !qui) {
      const debout = lieu === 'debout'
      pose.ou.set(x, y + (debout ? haut : haut + (profond - haut) * Math.min(1, -this.coupe.couche / 1.2)), z)
      pose.tourne.setFromEuler(EULER.set(debout ? 0 : this.coupe.couche, cap, 0))
      this.etaler(pose, y)
      return
    }
    const tenue = this.tenueDe(qui)
    if (lieu === 'main') {
      tenue.main('D', D)
      pose.ou.set(D.x, Math.max(y + haut + 0.01, D.y - PEND), D.z)
      this.balancer(pose.ou, cap, dt)
      pose.tourne.setFromEuler(EULER.set(-this.balance, cap, 0))
      // Il se balance autour de la main, pas de lui-même.
      pose.ou.x -= Math.sin(cap) * Math.sin(this.balance) * PEND
      pose.ou.z -= Math.cos(cap) * Math.sin(this.balance) * PEND
      this.pendreA(pose, D)
    } else if (lieu === 'mains') {
      tenue.main('G', G)
      tenue.main('D', D)
      pose.ou.addVectors(G, D).multiplyScalar(0.5)
      pose.ou.y += haut * 0.35
      pose.tourne.setFromEuler(EULER.set(-0.12, cap, 0))
      this.pendreLibre(pose, y)
    } else {
      suivre(this.attache(qui, lieu, tenue), pose.ou, pose.tourne)
      if (lieu === 'bandoulière') {
        this.balancer(pose.ou, cap, dt)
        // Son bas s'écarte de la hanche, puis y retombe.
        pose.tourne.multiply(TOUR.setFromAxisAngle(AXE.set(1, 0, 0), -Math.abs(this.balance) * 0.45 - 0.03)).multiply(TOUR.setFromAxisAngle(AXE.set(0, 0, 1), this.balance * 0.35))
        this.passerSurLEpaule(pose, tenue)
      } else this.pendreLibre(pose, y)
    }
  }

  /** Ce que les pas lui donnent, il le rend en se balançant. */
  private balancer(ou: THREE.Vector3, cap: number, dt: number): void {
    if (dt <= 0) return
    const [vx, vy, vz] = [(ou.x - this.hier.x) / dt, (ou.y - this.hier.y) / dt, (ou.z - this.hier.z) / dt]
    this.hier.copy(ou)
    const allure = vx * Math.sin(cap) + vz * Math.cos(cap) + vy * 1.4
    const donne = borner(allure - this.allure, -6, 6)
    this.allure = allure
    this.vitesse += -donne * ELAN * 60 * 0.12 - (this.balance * RAIDEUR + this.vitesse * FREIN) * Math.min(dt, 0.03)
    this.balance = borner(this.balance + this.vitesse * Math.min(dt, 0.03), -AU_PLUS, AU_PLUS)
  }

  private tenueDe(qui: Perso): Tenue {
    let tenue = this.tenues.get(qui)
    if (!tenue) this.tenues.set(qui, (tenue = new Tenue(qui)))
    return tenue
  }

  private attache(qui: Perso, lieu: 'poitrine' | 'bras' | 'bandoulière', tenue: Tenue): Attache {
    let siennes = this.attaches.get(qui)
    if (!siennes) this.attaches.set(qui, (siennes = {}))
    const { tailles: [, , profond], porte } = this.coupe
    return (siennes[lieu] ??=
      lieu === 'poitrine' ? tenue.contre('torse', 1.14, 0, profond + 0.012, 0.12)
      : lieu === 'bras' ? tenue.contre('torse', 1.07, Math.PI / 2, profond + 0.004, 0.1)
      : tenue.contre(porte.os, porte.haut, porte.vers, profond + 0.012, porte.roulis))
  }

  /** L'anneau où s'accroche la sangle, à sa gauche (1) ou à sa droite (-1). */
  private anneau({ ou, tourne }: Pose, cote: 1 | -1, sortie: THREE.Vector3): THREE.Vector3 {
    const [x, y] = this.coupe.anneaux
    return sortie.set(cote * x, y, 0).applyQuaternion(tourne).add(ou)
  }

  private sangleDe(pose: Pose, nombre: number): THREE.Vector3[] {
    while (pose.sangle.length < nombre) pose.sangle.push(vecteur())
    pose.sangle.length = nombre
    this.anneau(pose, -1, pose.sangle[0]!)
    this.anneau(pose, 1, pose.sangle[nombre - 1]!)
    return pose.sangle
  }

  /** De l'anneau de devant, sur la poitrine et l'épaule, jusqu'à l'anneau de derrière. */
  private passerSurLEpaule(pose: Pose, tenue: Tenue): void {
    tenue.suivreLeTour(TOURS)
    this.anneau(pose, -1, G)
    this.anneau(pose, 1, D)
    // Elle quitte son corps là où elle est le plus près de chaque anneau.
    const { devant } = tenue.tour
    const [debut, fin] = [plusPres(TOURS, G, 0, devant - 2) + 2, plusPres(TOURS, D, devant + 2, TOURS.length - 1) - 2]
    const [a, b] = [Math.min(debut, devant - 1), Math.max(fin, devant + 1)]
    const sangle = this.sangleDe(pose, b - a + 3)
    for (let n = a; n <= b; n++) sangle[n - a + 1]!.copy(TOURS[n]!)
  }

  private pendreA(pose: Pose, main: THREE.Vector3): void {
    const sangle = this.sangleDe(pose, 5)
    sangle[2]!.copy(main)
    sangle[1]!.lerpVectors(sangle[0]!, main, 0.82)
    sangle[3]!.lerpVectors(sangle[4]!, main, 0.82)
  }

  /** Personne ne la tient : elle retombe devant le sac. */
  private pendreLibre(pose: Pose, sol: number): void {
    const sangle = this.sangleDe(pose, 7)
    DEVANT.set(0, 0, 1).applyQuaternion(pose.tourne).setY(0).normalize()
    const [, haut, profond] = this.coupe.tailles
    const [a, b] = [sangle[0]!, sangle[6]!]
    for (const [n, part, bas, loin] of [[1, 0.02, 0.5, 0.7], [2, 0.14, 1.7, 1], [3, 0.5, 2.25, 1.05], [4, 0.86, 1.7, 1], [5, 0.98, 0.5, 0.7]] as const) {
      sangle[n]!.lerpVectors(a, b, part).addScaledVector(DEVANT, (profond + 0.02) * loin)
      sangle[n]!.y = Math.max(sol + 0.012, sangle[n]!.y - bas * haut)
    }
  }

  /** Par terre, elle fait une boucle à côté de lui. */
  private etaler(pose: Pose, sol: number): void {
    const sangle = this.sangleDe(pose, 8)
    const [a, b] = [sangle[0]!, sangle[7]!]
    AVANT.set(0, 0, 1).applyQuaternion(pose.tourne)
    const debout = Math.abs(AVANT.y) < 0.6
    DEVANT.set(0, debout ? 0 : 1, debout ? 1 : 0).applyQuaternion(pose.tourne).setY(0).normalize()
    const { tailles: [, haut, profond] } = this.coupe
    const bord = debout ? profond : 0
    for (const [n, part, loin] of [[1, -0.1, bord + 0.03], [2, -0.02, bord + haut * 1.1], [3, 0.3, bord + haut * 1.9], [4, 0.66, bord + haut * 1.5], [5, 0.92, bord + haut * 1.75], [6, 1.12, bord + haut * 0.7]] as const) {
      sangle[n]!.lerpVectors(a, b, part).addScaledVector(DEVANT, loin).setY(sol + 0.012)
    }
  }
}

const HAUTEUR = new THREE.Vector3(0, 1, 0)
const TOURS: THREE.Vector3[] = []
const FONDUE = Array.from({ length: 44 }, vecteur)

function copier(vers: Pose, de: Pose): void {
  vers.ou.copy(de.ou)
  vers.tourne.copy(de.tourne)
  vers.sangle.length = 0
  for (const p of de.sangle) vers.sangle.push(p.clone())
}

function plusPres(points: readonly THREE.Vector3[], de: THREE.Vector3, debut: number, fin: number): number {
  let choix = debut
  for (let n = debut; n <= fin; n++) if (points[n]!.distanceToSquared(de) < points[choix]!.distanceToSquared(de)) choix = n
  return choix
}
