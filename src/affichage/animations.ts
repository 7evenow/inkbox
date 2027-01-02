import * as THREE from 'three'
import { borner, melanger, Ressort } from '../commun/maths'
import { Elan, tourEntre, tourner } from './elan'
import type { Perso } from './perso'

/** Un fondu est presque fini au bout de la durée demandée. */
const FONDU = 4.7
const MIROIR = ' (miroir)'
/** Une même animation, une seconde fois : on peut en montrer deux moments à la fois. */
export const EN_DOUBLE = ' (bis)'
/** Le nom d'une animation, ou de la même avec la gauche et la droite échangées. */
export const cote = (nom: string, enMiroir: boolean): string => (enMiroir ? nom + MIROIR : nom)

/** Une valeur animée du squelette : la rotation d'un os, sa place ou sa taille. */
class Canal {
  /** Sa valeur à l'image d'avant. */
  readonly avant: number[]
  private readonly repos: number[]
  private readonly somme: number[]
  private total = 0
  private readonly elan: Elan
  /** La dernière moyenne, sans son élan : les gestes se mesurent depuis elle. */
  private readonly moyenne: number[]
  private readonly somme3 = [0, 0, 0]
  private readonly justes: boolean

  /** `justes` : ses rotations se mélangent le long de l'arc (voir `Animations`). `suit` : il rejoint un nouveau geste en tant de fois le temps demandé. */
  constructor(private readonly valeur: THREE.Quaternion | THREE.Vector3, justes = false, private readonly suit = 1) {
    this.repos = valeur.toArray()
    this.avant = [...this.repos]
    this.somme = this.repos.map(() => 0)
    this.elan = new Elan(this.repos.length === 4)
    this.moyenne = [...this.repos]
    this.justes = justes && this.repos.length === 4
  }

  /** `arc` : par où ce geste est venu à l'image d'avant. Presque à l'opposé, les deux chemins se valent : il garde le sien. */
  ajouter(valeurs: ArrayLike<number>, part: number, signe: number, arc?: number[]): void {
    this.total += part
    if (this.justes) {
      tourEntre(this.moyenne, valeurs, ARC)
      if (arc) garderLeChemin(ARC, arc)
      for (let i = 0; i < 3; i++) this.somme3[i]! += ARC[i]! * part
      return
    }
    for (let i = 0; i < this.somme.length; i++) this.somme[i]! += valeurs[i]! * part * signe
  }

  /** Écrit le mélange dans le squelette. Un os que personne n'anime garde sa place au repos. `coupe` et `fondu` : voir `Animations.couper`. */
  poser(coupe: boolean, fondu: number, dt: number): void {
    const { somme, avant, repos, elan, moyenne, somme3 } = this
    this.ajouter(repos, Math.max(0, 1 - this.total), accord(repos, avant))
    if (this.justes) {
      tourner(moyenne, somme3)
      for (let i = 0; i < 4; i++) somme[i] = moyenne[i]!
      somme3.fill(0)
    } else {
      const longueur = avant.length === 4 ? Math.hypot(...somme) || 1 : 1
      for (let i = 0; i < somme.length; i++) somme[i]! /= longueur
    }
    elan.suivre(somme, coupe, fondu * this.suit, dt)
    for (let i = 0; i < somme.length; i++) {
      avant[i] = somme[i]!
      somme[i] = 0
    }
    this.total = 0
    this.valeur.fromArray(avant)
  }
}

const ARC = [0, 0, 0]

/** Prend, de ces deux façons de faire le même tour, celle qui ressemble à l'image d'avant, et la retient. */
function garderLeChemin(arc: number[], avant: number[]): void {
  const angle = Math.hypot(arc[0]!, arc[1]!, arc[2]!)
  if (angle > 2 && arc[0]! * avant[0]! + arc[1]! * avant[1]! + arc[2]! * avant[2]! < 0) {
    const autre = (angle - Math.PI * 2) / angle
    for (let i = 0; i < 3; i++) arc[i]! *= autre
  }
  for (let i = 0; i < 3; i++) avant[i] = arc[i]!
}

/** Une rotation s'écrit de deux façons opposées, et chacune tourne par un côté différent. Renvoie le signe le plus proche d'une autre. */
function accord(rotation: ArrayLike<number>, autre: ArrayLike<number>): number {
  if (rotation.length !== 4) return 1
  let somme = 0
  for (let i = 0; i < 4; i++) somme += rotation[i]! * autre[i]!
  return somme < 0 ? -1 : 1
}

/** Ce qu'une animation fait d'une valeur du squelette. */
class Courbe {
  private signe = 1
  private readonly avant = [0, 0, 0, 1]
  private readonly arc = [0, 0, 0]

  constructor(
    private readonly canal: Canal,
    private readonly lecture: { evaluate(temps: number): ArrayLike<number> },
  ) {}

  /** `entre` : elle vient de rejoindre le mélange. Elle choisit alors son côté, et n'en change plus. */
  ajouter(temps: number, part: number, entre: boolean): void {
    const valeurs = this.lecture.evaluate(temps)
    this.signe = entre ? accord(valeurs, this.canal.avant) : this.signe * accord(valeurs, this.avant)
    for (let i = 0; i < valeurs.length; i++) this.avant[i] = valeurs[i]!
    if (entre) this.arc.fill(0)
    this.canal.ajouter(valeurs, part, this.signe, this.arc)
  }
}

/** Une animation du modèle : sa part dans la pose, et où elle en est. */
export class Piste {
  /** Sa part dans la pose : elle démarre et s'arrête en douceur. */
  readonly part = new Ressort()
  but = 0
  /** Position dans l'animation, de 0 à 1. */
  place = 0
  private visible = false

  constructor(
    private readonly courbes: Courbe[],
    readonly duree: number,
  ) {}

  boucler(dt: number): void {
    this.place = (this.place + dt / this.duree) % 1
  }

  ajouter(total: number): void {
    const part = this.part.valeur / total
    const entre = !this.visible
    this.visible = part > 0
    if (!this.visible) return
    for (const courbe of this.courbes) courbe.ajouter(this.place * this.duree, part, entre)
  }
}

/** Comment ses gestes se mélangent : voir `Animations`. */
export interface Melange {
  readonly justes?: boolean
  readonly suit?: (os: string) => number
}

/** Toutes les animations du perso. Mélangées, elles donnent sa pose. */
export class Animations {
  private readonly pistes = new Map<string, Piste>()
  private readonly canaux = new Map<string, Canal>()
  /** Le temps que met son élan à se fondre dans le nouveau geste, en secondes, et s'il vient d'en changer. */
  private fondu = 0
  private coupe = false

  /**
   * `justes` : deux gestes très différents se mélangent le long de l'arc qui les sépare. Sans lui, un bras à mi-chemin entre deux poses
   * presque opposées bascule d'un coup de l'une à l'autre.
   * `suit` : de combien de fois le temps demandé un os a besoin pour rejoindre un nouveau geste.
   * `sauts` : les animations où le corps monte tout seul, et les moments où il quitte le sol et le retrouve. Un os que ce perso n'a pas ne bouge pas. */
  constructor(
    private readonly perso: Perso,
    noms: Iterable<string>,
    sauts: Record<string, { envol: number; touche: number }>,
    private readonly melange: Melange = {},
  ) {
    // Le modèle garde les siennes intactes : d'autres corps s'en servent.
    const pretes = new Map<string, THREE.AnimationClip>()
    for (const nom of noms) {
      const [original, moments] = [nom.replace(MIROIR, '').replace(EN_DOUBLE, ''), sauts[nom]]
      const modele = pretes.get(original) ?? perso.moule.animations.get(original)
      if (!modele) throw new Error(`Animation introuvable : ${nom}`)
      const animation = nom.endsWith(MIROIR) ? enMiroir(modele, nom) : moments ? modele.clone() : modele
      if (moments) garderAuSol(animation, moments.envol, moments.touche)
      pretes.set(nom, animation)
      const siennes = animation.tracks.filter(({ name }) => perso.a(name.split('.')[0]!))
      this.pistes.set(nom, new Piste(siennes.map((trace) => new Courbe(this.canal(trace.name), lecteur(trace))), animation.duration))
    }
  }

  piste(nom: string): Piste {
    return this.pistes.get(nom)!
  }

  /** À chaque image, on repart de zéro : chaque animation doit redemander sa part. */
  vider(): void {
    for (const piste of this.pistes.values()) piste.but = 0
  }

  /** Donne une part de la pose à une animation, et réduit les autres d'autant. */
  remplacer(nom: string, part: number): void {
    if (part <= 0) return
    for (const piste of this.pistes.values()) piste.but *= 1 - part
    this.piste(nom).but += part
  }

  /**
   * Le geste change d'un coup : à cette image, le nouveau prend toute la place. Mais chaque os garde son élan,
   * et rejoint la nouvelle pose en `duree` secondes. Un vrai fondu l'arrêterait en chemin.
   */
  couper(duree: number): void {
    this.coupe = true
    this.fondu = duree
  }

  /** Passe d'une pose à l'autre sans coupure, en `duree` secondes, et l'écrit dans le squelette. */
  poser(duree: number, dt: number): void {
    const { coupe, fondu } = this
    this.coupe = false
    let total = 0
    for (const { part, but } of this.pistes.values()) {
      if (coupe) part.poser(but)
      else part.avancer(but, FONDU / Math.max(0.005, duree), dt)
      if (part.valeur < 0.002 && but === 0) part.poser(0)
      total += Math.max(0, part.valeur)
    }
    if (total > 0) for (const piste of this.pistes.values()) piste.ajouter(total)
    for (const canal of this.canaux.values()) canal.poser(coupe, fondu, dt)
  }

  /** `nom` : l'os et ce qui change, comme « tete.quaternion ». */
  private canal(nom: string): Canal {
    let canal = this.canaux.get(nom)
    if (!canal) {
      const [os = '', propriete] = nom.split('.')
      canal = new Canal(this.perso.os(os)[propriete as 'quaternion' | 'position' | 'scale'], this.melange.justes, this.melange.suit?.(os))
      this.canaux.set(nom, canal)
    }
    return canal
  }
}

/** Une animation posée par-dessus les autres, mais seulement sur quelques os. */
export class Calque {
  readonly duree: number
  private readonly courbes: { os: THREE.Object3D; lecture: ReturnType<typeof lecteur>; poids: number }[]

  /** `choisir` : les os qu'il prend. Un nombre de 0 à 1 dose l'os : à 0,4, il garde plus de la moitié de la pose du dessous. */
  constructor(perso: Perso, nom: string, choisir: (os: string) => boolean | number) {
    const modele = perso.moule.animations.get(nom.replace(MIROIR, ''))
    if (!modele) throw new Error(`Animation introuvable : ${nom}`)
    const animation = nom.endsWith(MIROIR) ? enMiroir(modele, nom) : modele
    this.duree = animation.duration
    this.courbes = animation.tracks.flatMap((trace) => {
      const [os = '', propriete] = trace.name.split('.')
      const poids = Number(choisir(os))
      return propriete === 'quaternion' && poids > 0 ? [{ os: perso.os(os), lecture: lecteur(trace), poids }] : []
    })
  }

  /** À appeler une fois la pose écrite. `place` et `part` : de 0 à 1. */
  poser(place: number, part: number): void {
    for (const { os, lecture, poids } of this.courbes) os.quaternion.slerp(TOUR.fromArray(lecture.evaluate(place * this.duree) as number[]), part * poids)
  }
}

const TOUR = new THREE.Quaternion()

/** Lit les valeurs entre deux clés. Three.js sait le faire, mais ses types ne le disent pas. */
const lecteur = (piste: THREE.KeyframeTrack) =>
  (piste as unknown as { createInterpolant(): { evaluate(temps: number): ArrayLike<number> } }).createInterpolant()

/**
 * Dans ces animations, le corps monte tout seul pendant le vol. Ici c'est le jeu qui le porte :
 * on garde la pose, sans la montée.
 */
function garderAuSol(animation: THREE.AnimationClip, envol: number, touche: number): void {
  const piste = animation.tracks.find((candidate) => candidate.name === 'racine.position')
  if (!piste) return
  const [debut, fin] = [envol * animation.duration, touche * animation.duration]
  const hauteurs = Array.from(piste.times, (_, i) => piste.values[i * 3 + 1]!)
  const hauteurA = (temps: number): number => {
    const apres = Math.max(1, piste.times.findIndex((t) => t >= temps))
    const [t0, t1] = [piste.times[apres - 1]!, piste.times[apres]!]
    return melanger(hauteurs[apres - 1]!, hauteurs[apres]!, borner((temps - t0) / (t1 - t0), 0, 1))
  }
  const [depart, arrivee] = [hauteurA(debut), hauteurA(fin)]
  piste.times.forEach((temps, i) => {
    if (temps > debut && temps < fin) piste.values[i * 3 + 1] = melanger(depart, arrivee, (temps - debut) / (fin - debut))
  })
}

/** La même animation, la gauche et la droite échangées : il peut partir de l'autre pied, ou longer un mur de l'autre côté. */
function enMiroir(animation: THREE.AnimationClip, nom: string): THREE.AnimationClip {
  const pistes = animation.tracks.map((piste) => {
    const [os = '', propriete = ''] = piste.name.split('.')
    const copie = piste.clone()
    copie.name = `${os.replace(/[GD]$/, (lettre) => (lettre === 'G' ? 'D' : 'G'))}.${propriete}`
    const signes = propriete === 'quaternion' ? [1, -1, -1, 1] : propriete === 'position' ? [-1, 1, 1] : [1, 1, 1]
    copie.values = copie.values.map((valeur, i) => valeur * signes[i % signes.length]!)
    return copie
  })
  return new THREE.AnimationClip(nom, animation.duration, pistes)
}
