import * as THREE from 'three'
import { plier, tourner } from '../../../affichage/mains'
import type { Perso } from '../../../affichage/perso'
import { palier, Ressort } from '../../../commun/maths'
import { ATTENTE } from './attentes'

/**
 * Sa forme de base neutre : droite, les bras le long du corps. Rien n'est redessiné : elle est tirée de son attente, la main sur la hanche, dont
 * elle garde le bras qui pend, des deux côtés. Ses gestes qui partent de cette attente, ou y finissent, arrivent ici à la place. Ses pieds restent où son geste les pose.
 */

/** Où chaque geste est encore, ou déjà, dans la forme de base : de ce moment à celui-ci, de 0 à 1. */
const Y_FINIT: Readonly<Record<string, readonly [number, number]>> = { Freinage: [0.55, 1], 'Saut guide reception': [0.4, 0.95], 'Saut place reception': [0.3, 1] }
const EN_PART: Readonly<Record<string, readonly [number, number]>> = { 'Saut guide depart': [0.45, 0], 'Saut place depart': [0.35, 0], 'Charge place': [0.8, 0] }
/** Ce qui reste de son déhanché : tout à fait symétrique, elle aurait l'air d'un mannequin. */
const PENCHEE = 0.15
/** Ses jambes sont presque tendues : de cette part de leur longueur. */
const TENDUES = 0.985
/** Sa vivacité quand elle prend cette forme, et quand un autre geste l'emporte. */
const [PREND, LAISSE] = [20, 30]
/** Ses bras flottent à peine : de tant de degrés, tant de fois par seconde, jamais ensemble. */
const [FLOTTE, RYTHME] = [1.6, { G: 0.17, D: 0.13 }] as const

const MIROIR = [1, -1, -1, 1]
const DU_BRAS = /^(epaule|bras|deltoide|avantbras|main|doigts|bouts|pouce|index|majeur|annulaire|petit)/
const DE_LA_JAMBE = /^(cuisse|mollet|pied|pointe)/
const CHEVILLE = new THREE.Vector3()

export class Debout {
  private readonly os: { readonly os: THREE.Object3D; readonly neutre: THREE.Quaternion }[] = []
  private readonly jambes: { cuisse: THREE.Object3D; mollet: THREE.Object3D; pied: THREE.Object3D; ou: THREE.Vector3; sens: THREE.Quaternion }[]
  private readonly bassin: THREE.Object3D
  /** De combien son bassin revient au-dessus de ses pieds. */
  private readonly recentre = new THREE.Vector3()
  private readonly force = new Ressort()
  private temps = 0

  /** À créer tant qu'elle est au repos. */
  constructor(private readonly perso: Perso) {
    this.bassin = perso.os('bassin')
    this.jambes = ['G', 'D'].map((c) => ({ cuisse: perso.os(`cuisse${c}`), mollet: perso.os(`mollet${c}`), pied: perso.os(`pied${c}`), ou: new THREE.Vector3(), sens: new THREE.Quaternion() }))
    const rotations = new Map<string, THREE.Quaternion>()
    const places = new Map<string, THREE.Vector3>()
    for (const { name, values } of perso.moule.animations.get(ATTENTE)!.tracks) {
      const [nom = '', quoi] = name.split('.')
      if (!perso.a(nom)) continue
      if (quoi === 'quaternion') rotations.set(nom, new THREE.Quaternion().fromArray(values))
      else if (quoi === 'position') places.set(nom, new THREE.Vector3().fromArray(values))
    }
    const enMiroir = (nom: string): THREE.Quaternion => {
      const autre = nom.replace(/[GD]$/, (c) => (c === 'G' ? 'D' : 'G'))
      const q = (rotations.get(autre) ?? perso.os(autre).quaternion).toArray()
      return new THREE.Quaternion().fromArray(q.map((v, i) => v * MIROIR[i]!))
    }
    for (const [nom, q] of rotations) {
      if (/^(racine|pied|pointe)/.test(nom)) continue
      const neutre = DU_BRAS.test(nom) ? (nom.endsWith('G') ? enMiroir(nom) : q.clone()) : q.clone().slerp(enMiroir(nom), 0.5)
      if (!DU_BRAS.test(nom) && !DE_LA_JAMBE.test(nom)) neutre.slerp(q, PENCHEE)
      this.os.push({ os: perso.os(nom), neutre })
    }
    this.mesurer(rotations, places)
  }

  /** Prend un instant la pose de son attente, pour savoir où sont ses pieds, puis la rend. */
  private mesurer(rotations: ReadonlyMap<string, THREE.Quaternion>, places: ReadonlyMap<string, THREE.Vector3>): void {
    const { perso, bassin } = this
    const avant = [...new Set([...rotations.keys(), ...places.keys()])].map((nom) => ({ os: perso.os(nom), q: perso.os(nom).quaternion.clone(), p: perso.os(nom).position.clone() }))
    for (const [nom, q] of rotations) perso.os(nom).quaternion.copy(q)
    for (const [nom, p] of places) perso.os(nom).position.copy(p)
    perso.place.updateMatrixWorld(true)
    const ou = (os: THREE.Object3D) => bassin.parent!.worldToLocal(os.getWorldPosition(new THREE.Vector3()))
    const [pieds, hanches] = [this.jambes.map(({ pied }) => ou(pied)), this.jambes.map(({ cuisse }) => ou(cuisse))]
    const milieu = (deux: THREE.Vector3[]) => deux[0]!.clone().add(deux[1]!).multiplyScalar(0.5)
    this.recentre.copy(milieu(pieds)).sub(milieu(hanches))
    const { cuisse, mollet, pied } = this.jambes[0]!
    const long = (ou(cuisse).distanceTo(ou(mollet)) + ou(mollet).distanceTo(ou(pied))) * TENDUES
    const ecart = (pieds[0]!.distanceTo(pieds[1]!) - hanches[0]!.distanceTo(hanches[1]!)) / 2
    this.recentre.y += Math.sqrt(Math.max(0, long * long - ecart * ecart))
    for (const { os, q, p } of avant) {
      os.quaternion.copy(q)
      os.position.copy(p)
    }
    perso.place.updateMatrixWorld(true)
  }

  /** De 0 à 1 : à quel point ce geste, à ce moment, est dans sa forme de base. */
  static dans(nom: string, place: number): number {
    const moment = Y_FINIT[nom] ?? EN_PART[nom]
    return moment ? (moment[0] < moment[1] ? palier(...moment, place) : 1 - palier(moment[1], moment[0], place)) : 0
  }
  static readonly GESTES: readonly string[] = [...Object.keys(Y_FINIT), ...Object.keys(EN_PART)]

  /** À quel point elle y est. */
  get poids(): number {
    return Math.max(0, Math.min(1, this.force.valeur))
  }

  oublier(): void {
    this.force.poser(0)
  }

  /** À appeler une fois sa pose écrite. `but` : à quel point elle doit y être. `vif` : à quel point ses bras vivent. */
  avancer(but: number, vif: number, dt: number): void {
    this.force.avancer(but, but > this.force.valeur ? PREND : LAISSE, dt)
    this.temps += dt
    const { poids, perso, bassin } = this
    if (poids < 0.002) return
    perso.place.updateMatrixWorld(true)
    for (const { pied, ou, sens } of this.jambes) {
      ou.setFromMatrixPosition(pied.matrixWorld)
      pied.getWorldQuaternion(sens)
    }
    for (const { os, neutre } of this.os) os.quaternion.slerp(neutre, poids)
    bassin.position.addScaledVector(this.recentre, poids)
    perso.place.updateMatrixWorld(true)
    for (const { cuisse, mollet, pied, ou, sens } of this.jambes) {
      plier({ epaule: cuisse, coude: mollet, poignet: pied, creux: CHEVILLE }, ou)
      pied.getWorldQuaternion(ICI)
      tourner(pied, ICI.invert().premultiply(sens))
    }
    perso.place.getWorldQuaternion(SENS)
    for (const c of ['G', 'D'] as const) {
      const angle = Math.sin(this.temps * Math.PI * 2 * RYTHME[c]) * FLOTTE * poids * vif
      tourner(perso.os(`bras${c}`), TOUR.setFromAxisAngle(AXE.set(1, 0, 0).applyQuaternion(SENS), THREE.MathUtils.degToRad(angle)))
    }
  }
}
const [ICI, SENS, TOUR, AXE] = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Vector3()]
