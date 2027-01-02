import * as THREE from 'three'
import { borner, lisser, melanger, retenir } from '../commun/maths'
import { plier, tourner } from './mains'
import type { Moule } from './moule'
import type { Perso } from './perso'

/** En combien de moments on relève une allure. */
const MOMENTS = 48
/** Un pied plus bas que ça est posé, en mètres. */
const POSE = 0.02
/**
 * Un pied posé va plus vite que le reste de la foulée, de tant de fois au plus : on reste moins longtemps au sol qu'en l'air quand on court vite.
 * La foulée entière, elle, garde sa durée. Et le pas s'allonge de tant de fois au plus.
 */
const [PRESSE, ALLONGE] = [1.4, 1.32]
/** Le pas s'allonge, et sa cadence change, à cette vivacité. */
const VIF = 8
/** Une jambe ne se tend jamais tout à fait. */
const TENDUE = 0.985
/** Pour reprendre sa course là où sont ses jambes : ce que pèse leur élan à côté de leur place, en secondes. */
const ELAN = 0.07

/** Ce qu'on a relevé d'une allure, à chaque moment de sa foulée. Les pieds sont vus du bassin. */
interface Releve {
  /** Chaque pied : devant, haut. */
  readonly pieds: readonly (readonly [THREE.Vector2, THREE.Vector2])[]
  /** De 0 à 1 : un pied est posé. */
  readonly pose: readonly number[]
  /** Quelle part de la foulée ses pieds sont posés, et à quelle vitesse ils reculent alors, en m/s, si elle se joue à sa vitesse. */
  readonly auSol: number
  readonly recule: number
  readonly duree: number
  /** Le moment où le pied gauche touche le sol. */
  readonly touche: number
}

const relever = retenir((moule: Moule) => retenirParNom((nom) => mesurer(moule, nom)))

function retenirParNom<R>(calculer: (nom: string) => R): (nom: string) => R {
  const faits = new Map<string, R>()
  return (nom) => {
    if (!faits.has(nom)) faits.set(nom, calculer(nom))
    return faits.get(nom)!
  }
}

function mesurer(moule: Moule, nom: string): Releve {
  const geste = moule.animations.get(nom)!
  const { modele } = moule.tirer()
  const os = (quoi: string) => modele.getObjectByName(quoi)!
  const mixeur = new THREE.AnimationMixer(modele)
  modele.updateMatrixWorld(true)
  const auRepos = Math.min(...['pointeG', 'pointeD'].map((quoi) => os(quoi).getWorldPosition(V).y))
  mixeur.clipAction(geste).play()
  const pieds: [THREE.Vector2, THREE.Vector2][] = []
  const places: [number, number][] = []
  const bas: [number, number][] = []
  for (let i = 0; i < MOMENTS; i++) {
    mixeur.setTime((geste.duration * i) / MOMENTS)
    modele.updateMatrixWorld(true)
    const bassin = os('bassin').getWorldPosition(new THREE.Vector3())
    const deux = ['G', 'D'].map((c) => os(`pointe${c}`).getWorldPosition(new THREE.Vector3()))
    pieds.push(deux.map((p) => new THREE.Vector2(p.z - bassin.z, p.y - bassin.y)) as [THREE.Vector2, THREE.Vector2])
    places.push(deux.map((p) => p.z) as [number, number])
    bas.push(deux.map((p) => p.y - auRepos) as [number, number])
  }
  mixeur.stopAllAction()
  // Posé : au plus bas, et qui recule.
  const recul = (i: number, c: 0 | 1) => ((places[i]![c] - places[(i + 1) % MOMENTS]![c]) * MOMENTS) / geste.duration
  const pose = (i: number, c: 0 | 1) => bas[i]![c] < POSE && recul(i, c) > 0
  const recules = bas.flatMap((_, i) => ([0, 1] as const).filter((c) => pose(i, c)).map((c) => recul(i, c)))
  const franc = bas.map((_, i): number => (pose(i, 0) || pose(i, 1) ? 1 : 0))
  // Sans marche : la foulée accélère et ralentit en douceur.
  const doux = franc.map((_, i) => [-2, -1, 0, 1, 2].reduce((somme, d) => somme + franc[(i + d + MOMENTS) % MOMENTS]!, 0) / 5)
  const touche = bas.findIndex((_, i) => pose(i, 0) && !pose((i + MOMENTS - 1) % MOMENTS, 0)) / MOMENTS
  return { pieds, pose: doux, auSol: doux.reduce((a, b) => a + b, 0) / MOMENTS, recule: recules.reduce((a, b) => a + b, 0) / Math.max(1, recules.length), duree: geste.duration, touche }
}

const entre = (valeurs: readonly number[], phase: number): number => {
  const ou = phase * MOMENTS
  const [i, reste] = [Math.floor(ou) % MOMENTS, ou % 1]
  return valeurs[i]! * (1 - reste) + valeurs[(i + 1) % MOMENTS]! * reste
}

/** Une allure qui se montre : son nom, sa part, et de combien elle est en avance sur la foulée. */
export type Montree = readonly [nom: string, part: number, decalage?: number]

/**
 * Ses pieds tiennent le sol à toutes les vitesses, sans une animation de plus. Ses allures sont relevées une fois ; ensuite le pied posé recule
 * à la vitesse où le sol défile : un peu en passant plus vite sur ses appuis, un peu en allongeant le pas.
 */
export class Foulee {
  private readonly lire: (nom: string) => Releve
  private readonly jambes: readonly { cuisse: THREE.Object3D; mollet: THREE.Object3D; pied: THREE.Object3D }[]
  private readonly bassin: THREE.Object3D
  private readonly pointes: readonly THREE.Object3D[]
  /** De combien ses appuis se pressent, et de combien son pas s'allonge. */
  private presse = 1
  private allonge = 1
  private force = 0
  private readonly avant = [new THREE.Vector2(), new THREE.Vector2()] as const
  private readonly ici = [new THREE.Vector2(), new THREE.Vector2()] as const
  private readonly elan = [new THREE.Vector2(), new THREE.Vector2()] as const

  constructor(private readonly perso: Perso) {
    this.lire = relever(perso.moule)
    this.jambes = ['G', 'D'].map((c) => ({ cuisse: perso.os(`cuisse${c}`), mollet: perso.os(`mollet${c}`), pied: perso.os(`pied${c}`) }))
    this.pointes = ['G', 'D'].map((c) => perso.os(`pointe${c}`))
    this.bassin = perso.os('bassin')
  }

  /** Deux allures ne se mélangent bien que si le même pied touche le sol au même moment : de combien avancer celle-ci pour suivre l'autre, de 0 à 1. */
  decaler(nom: string, sur: string): number {
    return (this.lire(nom).touche - this.lire(sur).touche + 1) % 1
  }

  /** De combien presser sa foulée à ce moment-là. `cadence` : combien de foulées par seconde. `dose` : de 0 (rien ne change) à 1. */
  rythmer(montrees: readonly Montree[], phase: number, cadence: number, vitesse: number, dose: number, dt: number): number {
    let [total, recule, auSol, pose] = [0, 0, 0, 0]
    for (const [nom, part, decalage = 0] of montrees) {
      if (part <= 0) continue
      const releve = this.lire(nom)
      total += part
      recule += part * releve.recule * releve.duree
      auSol += part * releve.auSol
      pose += part * entre(releve.pose, (phase + decalage) % 1)
    }
    if (total < 0.01 || cadence <= 0) return 1
    // Ce dont ses appuis manquent pour suivre le sol : d'abord ils se pressent, puis le pas s'allonge.
    const manque = vitesse / Math.max(0.1, (recule / total) * cadence)
    const presse = borner(manque, 1, PRESSE)
    this.presse = lisser(this.presse, 1 + (presse - 1) * dose, VIF, dt)
    this.allonge = lisser(this.allonge, 1 + (borner(manque / presse, 1, ALLONGE) - 1) * dose, VIF, dt)
    // Au sol, chaque moment dure `presse` fois moins ; en l'air, un peu plus : la foulée entière garde sa durée.
    const part = borner(auSol / total, 0, 0.8)
    return 1 / melanger((1 - part / this.presse) / (1 - part), 1 / this.presse, pose / total)
  }

  /** À appeler la pose écrite et le corps à sa place, avant ses appuis. `force` : de 0 à 1, à quel point elle court. */
  allonger(force: number, dt: number): void {
    this.force = lisser(this.force, force, 14, dt)
    const de = (this.allonge - 1) * this.force
    if (de < 0.005) return
    DEVANT.set(0, 0, 1).applyQuaternion(this.perso.place.getWorldQuaternion(Q))
    for (const jambe of this.jambes) {
      const { cuisse, mollet, pied } = jambe
      const [hanche, genou, cheville] = [H.setFromMatrixPosition(cuisse.matrixWorld), G.setFromMatrixPosition(mollet.matrixWorld), C.setFromMatrixPosition(pied.matrixWorld)]
      const longueur = (hanche.distanceTo(genou) + genou.distanceTo(cheville)) * TENDUE
      const place = V.copy(cheville).sub(hanche)
      const devant = place.dot(DEVANT)
      const reste = Math.sqrt(Math.max(0, longueur ** 2 - (place.lengthSq() - devant ** 2)))
      // Plus sa jambe est déjà tendue, moins elle s'allonge : le genou n'arrive jamais en butée.
      const marge = reste - Math.abs(devant)
      if (marge < 0.001) continue
      const vise = devant + Math.sign(devant) * marge * (1 - Math.exp(-(Math.abs(devant) * de) / marge))
      if (Math.abs(vise - devant) < 0.001) continue
      pied.getWorldQuaternion(AVANT)
      BUT.copy(cheville).addScaledVector(DEVANT, vise - devant)
      plier({ epaule: cuisse, coude: mollet, poignet: pied, creux: CHEVILLE }, BUT)
      pied.getWorldQuaternion(APRES)
      tourner(pied, AVANT.multiply(APRES.invert()))
    }
  }

  /** À chaque image, la pose finie : où sont ses pieds, et où ils vont. */
  retenir(dt: number): void {
    if (dt <= 0) return
    this.perso.place.worldToLocal(H.setFromMatrixPosition(this.bassin.matrixWorld))
    this.pointes.forEach((pointe, i) => {
      this.perso.place.worldToLocal(V.setFromMatrixPosition(pointe.matrixWorld))
      this.avant[i]!.copy(this.ici[i]!)
      this.ici[i]!.set(V.z - H.z, V.y - H.y)
      this.elan[i]!.copy(this.ici[i]!).sub(this.avant[i]!).divideScalar(dt)
      if (this.elan[i]!.length() > 12) this.elan[i]!.setLength(12)
    })
  }

  /** Le moment de cette allure qui ressemble le plus à ce que font déjà ses jambes, de 0 à 1 : elle y reprend sa course. */
  reprendre(nom: string): number {
    const { pieds, duree } = this.lire(nom)
    let [mieux, ou] = [Infinity, 0]
    for (let i = 0; i < MOMENTS; i++) {
      let ecart = 0
      for (const c of [0, 1] as const) {
        const [p, q] = [pieds[i]![c], pieds[(i + 1) % MOMENTS]![c]]
        const pas = MOMENTS / duree
        ecart += (p.x - this.ici[c].x) ** 2 + (p.y - this.ici[c].y) ** 2
        ecart += ELAN ** 2 * (((q.x - p.x) * pas - this.elan[c].x) ** 2 + ((q.y - p.y) * pas - this.elan[c].y) ** 2)
      }
      if (ecart < mieux) [mieux, ou] = [ecart, i]
    }
    return ou / MOMENTS
  }
}

const vecteur = () => new THREE.Vector3()
const [V, H, G, C, BUT, DEVANT, CHEVILLE] = [vecteur(), vecteur(), vecteur(), vecteur(), vecteur(), vecteur(), vecteur()]
const [Q, AVANT, APRES] = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion()]
