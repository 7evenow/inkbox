import * as THREE from 'three'
import { brise } from './heros/effets'
import type { Perso } from './perso'

/** L'os qui la porte, puis à droite, au-dessus du sol, devant, et son rayon. Au repos, en mètres. */
export type Boule = readonly [os: string, x: number, y: number, z: number, rayon: number]

/** Des os qui se suivent, de la racine à la pointe, et traînent derrière celui qui les porte : une mèche, un pan de tissu. */
export interface Brin {
  /** Ses os, et de combien chacun peut plier, en radians. */
  readonly os: readonly (readonly [nom: string, plie: number])[]
  /** Le dernier n'a pas de suivant pour donner sa longueur. En mètres. */
  readonly dernier: number
  /** Ce qui ramène chaque os à sa place, un peu moins à chaque os vers le bout ; ce qui calme ses balancements ; la prise de l'air. */
  readonly ressort: number
  readonly mollit: number
  readonly calme: number
  readonly air: number
  /** Au repos, sa pesanteur est déjà dans sa forme. Penché, ou la tête en bas, il retombe vers le sol. */
  readonly pese: number
  /** Immobile, il flotte. */
  readonly flotte: number
  /** La prise du vent qui souffle sur la ville (voir `brise`). Sans elle, il n'y est pas sensible. */
  readonly brise?: number
  /** Il glisse sur ces boules au lieu d'y entrer. */
  readonly boules?: readonly Boule[]
  /** Posé contre son corps, il ne peut s'en écarter que de ce côté : à droite, en haut, devant. */
  readonly dehors?: readonly [number, number, number]
  /** Et il ne glisse pas plus que ça à gauche ou à droite de ce côté-là, en radians. */
  readonly glisse?: number
}

/** La vitesse où la prise de l'air ne grandit plus, en m/s, et le rythme de ce qui flotte. */
const [PLEIN_VENT, VAGUE] = [16, 2.1]
/** Un pas de calcul, et ce qu'on rattrape au plus en une image. En secondes. */
const [PAS, AU_PLUS] = [1 / 240, 0.05]
/** Il a sauté d'un endroit à un autre : ils le suivent d'un coup. En mètres. */
const AILLEURS = 2

interface Os {
  readonly os: THREE.Object3D
  readonly repos: THREE.Quaternion
  readonly long: number
  readonly plie: number
  /** Le côté où il peut s'écarter, vu de l'os d'avant. */
  readonly dehors: THREE.Vector3 | null
  readonly glisse: number
  /** Son bout : où il est, à quelle vitesse, et où il aurait dû être à l'image d'avant. */
  readonly bout: THREE.Vector3
  readonly elan: THREE.Vector3
  readonly but: THREE.Vector3
}

interface Pret {
  readonly brin: Brin
  readonly porteur: THREE.Object3D
  /** Le haut, au repos, vu de l'os qui le porte. */
  readonly haut: THREE.Vector3
  readonly os: readonly Os[]
  readonly boules: readonly { os: THREE.Object3D; ici: THREE.Vector3; ou: THREE.Vector3; rayon: number }[]
}

/** Fait vivre tout ce qui est souple sur lui : ça traîne derrière lui, passe devant quand il s'arrête, et flotte quand il ne bouge plus. */
export class Brins {
  private readonly brins: readonly Pret[]
  private temps = 0
  private poses = false

  /** À créer tant qu'il est au repos. */
  constructor(perso: Perso, brins: readonly Brin[]) {
    perso.modele.updateMatrixWorld(true)
    /** Une direction de son corps au repos, vue de cet os. */
    const vuDe = (os: THREE.Object3D, direction: THREE.Vector3) => direction.applyQuaternion(os.getWorldQuaternion(new THREE.Quaternion()).invert())
    this.brins = brins.map((brin) => {
      const chaine = brin.os.map(([nom]) => perso.os(nom))
      const os = chaine.map((un, n) => ({
        os: un,
        repos: un.quaternion.clone(),
        long: chaine[n + 1]?.position.length() ?? brin.dernier,
        plie: brin.os[n]![1],
        dehors: brin.dehors ? vuDe(un.parent!, new THREE.Vector3(...brin.dehors)) : null,
        glisse: brin.glisse ?? Infinity,
        bout: new THREE.Vector3(),
        elan: new THREE.Vector3(),
        but: new THREE.Vector3(),
      }))
      const boules = (brin.boules ?? []).map(([nom, x, y, z, rayon]) => {
        const corps = perso.os(nom)
        return { os: corps, ici: corps.worldToLocal(perso.modele.localToWorld(new THREE.Vector3(x, y, z))), ou: new THREE.Vector3(), rayon }
      })
      const porteur = chaine[0]!.parent!
      return { brin, porteur, haut: vuDe(porteur, HAUT.clone()), os, boules }
    })
  }

  /** Ils ne vivent plus : ils reprennent leur place, et en repartiront la prochaine fois. */
  oublier(): void {
    if (!this.poses) return
    this.poses = false
    for (const { os } of this.brins) for (const un of os) un.os.quaternion.copy(un.repos)
  }

  /** À appeler une fois sa pose choisie. */
  avancer(dt: number): void {
    this.temps += dt
    this.brins.forEach(({ brin, porteur, haut, os, boules }, k) => {
      const racine = os[0]!.os
      porteur.matrixWorld.decompose(place, tour, taille)
      debut.copy(racine.position).applyMatrix4(porteur.matrixWorld)
      pesanteur.copy(haut).applyQuaternion(tour).sub(HAUT).multiplyScalar(brin.pese)
      for (const { os: corps, ici, ou } of boules) ou.copy(ici).applyMatrix4(corps.matrixWorld)
      os.forEach((un, n) => {
        libre.copy(tour).multiply(un.repos)
        droit.set(0, 1, 0).applyQuaternion(libre)
        vise.copy(debut).addScaledVector(droit, un.long)
        const onde = this.temps * VAGUE - n * 0.9 + k * 1.9
        vent.set(Math.sin(onde), 0.5 + 0.8 * Math.sin(onde * 0.83 + 2), Math.sin(onde * 0.71 + 4)).multiplyScalar(brin.flotte * (0.6 + 0.4 * n)).add(pesanteur)
        if (brin.brise && brise.force > 0) {
          // Des rafales qui montent et retombent, et chaque mèche qui frémit à son rythme.
          const rafale = 0.65 + 0.35 * Math.sin(this.temps * 1.3) * Math.sin(this.temps * 0.57 + 1)
          const frisson = 0.3 * Math.sin(this.temps * 7.3 + k * 1.7 - n * 0.8)
          vent.addScaledVector(SOUFFLE, brin.brise * brise.force * (rafale + frisson))
        }
        this.balancer(un, brin, brin.ressort * brin.mollit ** n, dt)
        tenir(un, boules)
      })
      racine.updateMatrixWorld(true)
    })
    this.poses = true
  }

  /** Son bout court après `vise`, freiné par l'air. */
  private balancer({ bout, elan, but }: Os, { calme, air }: Brin, ressort: number, dt: number): void {
    if (!this.poses || but.distanceTo(vise) > AILLEURS) {
      bout.copy(vise)
      but.copy(vise)
      elan.set(0, 0, 0)
    }
    const temps = Math.min(dt, AU_PLUS), pas = Math.max(1, Math.ceil(temps / PAS)), h = temps / pas
    allure.subVectors(vise, but).divideScalar(Math.max(temps, 1e-4))
    for (let i = 1; i <= pas; i++) {
      force.lerpVectors(but, vise, i / pas).sub(bout).multiplyScalar(ressort).add(vent)
      force.addScaledVector(allure, calme).addScaledVector(elan, -calme - air * Math.min(1, PLEIN_VENT / Math.max(elan.length(), 1e-6)))
      elan.addScaledVector(force, h)
      bout.addScaledVector(elan, h)
    }
    but.copy(vise)
  }
}

/** Un os ne s'allonge pas, ne plie pas trop et n'entre pas dans son corps. Il se tourne vers son bout, et le suivant part de là. */
function tenir({ os, long, plie, dehors, glisse, bout }: Os, boules: Pret['boules']): void {
  for (const { ou, rayon } of boules) {
    sens.subVectors(bout, ou)
    const loin = sens.length()
    if (loin < rayon) bout.copy(ou).addScaledVector(sens, rayon / Math.max(loin, 1e-6))
  }
  sens.subVectors(bout, debut).normalize()
  if (dehors) {
    cote.copy(dehors).applyQuaternion(tour)
    const rentre = droit.dot(cote) - sens.dot(cote)
    if (rentre > 0) sens.addScaledVector(cote, rentre).normalize()
    cote.cross(droit).normalize()
    const place = sens.dot(cote)
    if (Math.abs(place) > glisse) sens.addScaledVector(cote, Math.sign(place) * glisse - place).normalize()
  }
  pli.setFromUnitVectors(droit, sens)
  const angle = 2 * Math.acos(Math.min(1, Math.abs(pli.w)))
  if (angle > plie) pli.slerp(DROIT, 1 - plie / angle)
  bout.copy(debut).addScaledVector(sens.copy(droit).applyQuaternion(pli), long)
  pli.multiply(libre)
  os.quaternion.copy(tour.invert()).multiply(pli)
  tour.copy(pli)
  debut.copy(bout)
}

const HAUT = new THREE.Vector3(0, 1, 0)
/** D'où souffle le vent : le même partout. */
const SOUFFLE = new THREE.Vector3(1, 0.15, 0.3).normalize()
const DROIT = new THREE.Quaternion()
// Rien n'est créé d'une image à l'autre. Pour l'os en cours : d'où il part, son sens au repos, où son bout devrait être.
const debut = new THREE.Vector3(), droit = new THREE.Vector3(), vise = new THREE.Vector3()
// Ce qui agit sur lui, et l'allure de sa place.
const vent = new THREE.Vector3(), pesanteur = new THREE.Vector3(), force = new THREE.Vector3(), allure = new THREE.Vector3()
// Son orientation si rien ne le pliait, celle de l'os qui le porte, et son pli.
const libre = new THREE.Quaternion(), tour = new THREE.Quaternion(), pli = new THREE.Quaternion(), sens = new THREE.Vector3(), cote = new THREE.Vector3()
const place = new THREE.Vector3(), taille = new THREE.Vector3()
