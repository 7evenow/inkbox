import * as THREE from 'three'
import type { Element } from '../ville/elements'
import { dessinerGrillage, dessinerPiece, Ebauche, type Piece, seVoit } from './decor'
import { ORDRE } from './loge'
import { estUnNeon } from './palette'

/** Côté d'un morceau de ville, en mètres. Un élément plus grand que ça reste toujours là. */
export const COTE = 64
/** Un morceau montre tous ses détails à cette distance, et les perd un peu plus loin : aller et venir sur la limite ne refait rien. */
const [DETAIL, OUBLI] = [150, 175]
/** Plus près que ça, un morceau presse. */
const PRESSANT = 110
/** D'une image à la suivante, il n'a pas pu faire tant de chemin : il réapparaît ailleurs. Là, rien n'attend, ni trou ni silhouette sous ses yeux. En mètres. */
const AILLEURS = 40
/** Les distances ne sont revues que s'il a bougé de tant. */
const REVOIR = 4
/** Éléments dessinés à chaque image, pendant qu'un morceau se prépare : assez peu pour ne jamais faire d'à-coup. */
const PAR_IMAGE = 140
/** Et quand un morceau presse. */
const PAR_IMAGE_PRESSEE = 420
/** Pendant tant d'images, un endroit où il va bientôt se prépare comme s'il y était. */
const BIENTOT = 300
/** De loin, on ne garde que ce qui est au moins aussi large et aussi haut que ça. En mètres. */
const MASSE = 1.2
/** Plus loin encore, il ne reste que les immeubles : d'ici, le reste est plus petit qu'un trait. Même marge pour aller et venir. */
const [HORIZON, PROCHE] = [290, 265]
const IMMEUBLE = 5
/** Au-delà, les numéros recommencent : les suivants sont ceux des voitures et des passants. Deux pièces qui se touchent ne peuvent pas avoir le même. */
const NUMEROS = 29000
/** Aucun morceau n'est à plus de ça : ils passent tous avant le reste de l'image. En mètres. */
const PLUS_LOIN = 100_000

/** Les trois images où le décor se dessine, et ses matériaux. */
export interface Chantier {
  readonly image: THREE.Scene
  readonly encre: THREE.Scene
  readonly ombre: THREE.Scene
  readonly aplats: THREE.Material
  readonly trait: THREE.Material
  readonly noir: THREE.Material
  readonly grillage: THREE.Material
}

interface Morceau {
  readonly i: number
  readonly j: number
  readonly pieces: Piece[]
  /** Son rang dans l'image : le plus petit d'abord. */
  ordre: number
  silhouette: THREE.Object3D[]
  /** Ce qu'il en reste à l'horizon. */
  horizon: THREE.Object3D[]
  auLoin: boolean
  /** Vide tant qu'il n'est pas chargé. */
  detail: THREE.Object3D[] | null
}

/** Le morceau où se trouve un point. */
export const morceauDe = ({ x, z }: { x: number; z: number }): readonly [number, number] => [Math.floor(x / COTE), Math.floor(z / COTE)]

const etendue = (element: Element): number => {
  if (element.forme === 'cylindre') return 2 * element.rayon
  if (element.forme === 'barre') return element.longueur
  return Math.max(element.largeur, element.profondeur)
}

/** Ce qui compte encore de loin : les grosses masses, et les néons. */
const deLoin = ({ element }: Piece): boolean => {
  if (estUnNeon(element.matiere)) return true
  if (element.forme === 'barre') return false
  if (element.forme === 'cylindre') return 2 * element.rayon >= MASSE
  const tailles = [element.largeur, element.hauteur, element.profondeur].sort((a, b) => a - b)
  return tailles[1]! >= MASSE
}

/** Ce qui compte encore à l'horizon. */
const immense = ({ element }: Piece): boolean => {
  if (element.forme === 'barre') return false
  return etendue(element) >= IMMEUBLE && (element.hauteur >= IMMEUBLE || estUnNeon(element.matiere))
}

/**
 * Le décor, découpé en carrés.
 * La carte graphique ne dessine que les morceaux qui sont dans l'image. Ceux d'à côté restent prêts : on peut tourner la caméra d'un coup.
 * Autour de lui, chaque morceau a tous ses détails. Au loin, il n'en reste que la silhouette, puis que les immeubles : quelque chose est toujours là : jamais de trou.
 */
export class Morceaux {
  private readonly morceaux = new Map<string, Morceau>()
  private readonly attente: Morceau[] = []
  private enCours: { morceau: Morceau; decor: Ebauche; grillage: Ebauche; suivante: number } | null = null
  /** Où il était quand les distances ont été revues, et à la dernière image. */
  private x = Infinity
  private z = Infinity
  private avant = { x: Infinity, z: Infinity }
  /** Où il va, et pendant combien d'images encore ça compte. */
  private bientot = { x: 0, z: 0, reste: 0 }

  constructor(
    private readonly chantier: Chantier,
    elements: readonly Element[],
  ) {
    const grands: Piece[] = []
    elements.forEach((element, rang) => {
      const piece = { element, numero: 1 + (rang % NUMEROS) }
      if (!seVoit(element) && element.matiere !== 'grillage') return
      if (etendue(element) > COTE) grands.push(piece)
      else this.ranger(piece)
    })
    this.montrer(this.batir(grands))
    for (const morceau of this.morceaux.values()) {
      morceau.silhouette = this.batir(morceau.pieces.filter((piece) => seVoit(piece.element) && deLoin(piece)))
      const immeubles = morceau.pieces.filter((piece) => seVoit(piece.element) && immense(piece))
      morceau.horizon = immeubles.length > 0 ? this.batir(immeubles) : morceau.silhouette
      this.montrer(morceau.silhouette)
    }
  }

  /** À appeler avant chaque image, avec la place de l'œil. */
  suivre(x: number, z: number): void {
    const ailleurs = Math.hypot(x - this.avant.x, z - this.avant.z) > AILLEURS
    this.avant = { x, z }
    if (this.bientot.reste > 0) this.bientot.reste--
    if (ailleurs || Math.max(Math.abs(x - this.x), Math.abs(z - this.z)) >= REVOIR) this.revoir(x, z, ailleurs)
    const suivant = this.enCours?.morceau ?? this.attente.at(-1)
    this.avancer(suivant && distance(suivant, x, z) < PRESSANT ? PAR_IMAGE_PRESSEE : PAR_IMAGE)
  }

  /** Il va partir d'un coup vers là : ce qui l'y attend se prépare déjà. */
  preparer(x: number, z: number): void {
    const { bientot } = this
    const change = bientot.reste === 0 || Math.hypot(x - bientot.x, z - bientot.z) >= REVOIR
    bientot.reste = BIENTOT
    if (!change) return
    Object.assign(bientot, { x, z })
    if (this.x !== Infinity) this.revoir(this.x, this.z, false)
  }

  /** La distance qui compte pour ses détails : d'ici, ou de là où il va. */
  private utile(morceau: Morceau, x: number, z: number): number {
    const { bientot } = this
    const loin = distance(morceau, x, z)
    return bientot.reste > 0 ? Math.min(loin, distance(morceau, bientot.x, bientot.z)) : loin
  }

  /** Vrai si tout ce qui est à cette distance d'un point a ses détails. */
  charge(x: number, z: number, autour: number): boolean {
    for (const morceau of this.morceaux.values()) if (!morceau.detail && distance(morceau, x, z) < autour) return false
    return true
  }

  /** Combien de morceaux ont leurs détails, sur combien. */
  get compte(): { charges: number; tous: number } {
    let charges = 0
    for (const { detail } of this.morceaux.values()) if (detail) charges++
    return { charges, tous: this.morceaux.size }
  }

  private ranger(piece: Piece): void {
    const [i, j] = morceauDe(piece.element)
    const cle = `${i} ${j}`
    const morceau = this.morceaux.get(cle) ?? { i, j, pieces: [], ordre: 0, silhouette: [], horizon: [], auLoin: false, detail: null }
    morceau.pieces.push(piece)
    this.morceaux.set(cle, morceau)
  }

  private revoir(x: number, z: number, ailleurs: boolean): void {
    // La toute première fois, le jeu se prépare encore : tout se charge. Ensuite, en chemin, la ville se construit petit à petit.
    const pressant = this.x === Infinity ? DETAIL : ailleurs ? PRESSANT : 0
    this.x = x
    this.z = z
    this.attente.length = 0
    for (const morceau of this.morceaux.values()) {
      const loin = distance(morceau, x, z)
      const utile = this.utile(morceau, x, z)
      morceau.ordre = loin - PLUS_LOIN
      if (morceau.detail) {
        if (utile > OUBLI) this.oublier(morceau)
      } else if (loin < pressant) {
        this.charger(morceau, this.batir(morceau.pieces))
      } else if (utile < DETAIL) this.attente.push(morceau)
      if (!morceau.detail && (morceau.auLoin ? loin < PROCHE : loin > HORIZON)) this.eloigner(morceau, !morceau.auLoin)
    }
    for (const morceau of this.morceaux.values()) this.ordonner(morceau)
    this.attente.sort((a, b) => this.utile(b, x, z) - this.utile(a, x, z))
    if (this.enCours && (this.enCours.morceau.detail || this.utile(this.enCours.morceau, x, z) > OUBLI)) this.enCours = null
  }

  /** Avance la préparation du morceau le plus proche. */
  private avancer(pieces: number): void {
    if (!this.enCours) {
      const morceau = this.attente.pop()
      if (!morceau || morceau.detail) return
      this.enCours = { morceau, decor: new Ebauche(), grillage: new Ebauche(), suivante: 0 }
    }
    const { morceau, decor, grillage, suivante } = this.enCours
    const fin = Math.min(suivante + pieces, morceau.pieces.length)
    for (let i = suivante; i < fin; i++) {
      dessinerPiece(decor, morceau.pieces[i]!)
      dessinerGrillage(grillage, morceau.pieces[i]!)
    }
    this.enCours.suivante = fin
    // Une fois tout dessiné, l'assembler se fait à l'image d'après : les deux ensemble se sentiraient.
    if (suivante < morceau.pieces.length) return
    this.enCours = null
    this.charger(morceau, this.assembler(decor, grillage))
  }

  private charger(morceau: Morceau, detail: THREE.Object3D[]): void {
    morceau.detail = detail
    this.ordonner(morceau)
    this.montrer(detail)
    for (const objet of [...morceau.silhouette, ...morceau.horizon]) objet.removeFromParent()
    morceau.auLoin = false
  }

  private eloigner(morceau: Morceau, auLoin: boolean): void {
    morceau.auLoin = auLoin
    for (const objet of auLoin ? morceau.silhouette : morceau.horizon) objet.removeFromParent()
    this.montrer(auLoin ? morceau.horizon : morceau.silhouette)
  }

  /** Du plus proche au plus loin : ce qui est caché derrière un immeuble ne se colorie pas pour rien. */
  private ordonner({ ordre, detail, silhouette, horizon, auLoin }: Morceau): void {
    for (const objet of detail ?? (auLoin ? horizon : silhouette)) if (objet.renderOrder !== ORDRE.grillage) objet.renderOrder = ordre
  }

  private oublier(morceau: Morceau): void {
    this.montrer(morceau.silhouette)
    for (const objet of morceau.detail!) {
      objet.removeFromParent()
      ;(objet as THREE.Mesh).geometry.dispose()
    }
    morceau.detail = null
  }

  private batir(pieces: readonly Piece[]): THREE.Object3D[] {
    const [decor, grillage] = [new Ebauche(), new Ebauche()]
    for (const piece of pieces) {
      dessinerPiece(decor, piece)
      dessinerGrillage(grillage, piece)
    }
    return this.assembler(decor, grillage)
  }

  /** Un objet par image où il se dessine. Chacun sait déjà dans laquelle il va. */
  private assembler(decor: Ebauche, grillage: Ebauche): THREE.Object3D[] {
    const { image, encre, ombre, aplats, trait, noir, grillage: maille } = this.chantier
    const objets: THREE.Object3D[] = []
    const poser = (forme: THREE.BufferGeometry, scene: THREE.Scene, matiere: THREE.Material, ordre = 0) => {
      const objet = new THREE.Mesh(forme, matiere)
      objet.renderOrder = ordre
      // Il ne bougera jamais : sa place n'est plus à recalculer.
      objet.matrixAutoUpdate = false
      objet.userData.scene = scene
      objets.push(objet)
    }
    if (!decor.vide) {
      const forme = decor.terminer()
      poser(forme, image, aplats)
      poser(forme, encre, trait)
      poser(forme, ombre, noir)
    }
    if (!grillage.vide) poser(grillage.terminer(), image, maille, ORDRE.grillage)
    return objets
  }

  private montrer(objets: readonly THREE.Object3D[]): void {
    for (const objet of objets) (objet.userData.scene as THREE.Scene).add(objet)
  }
}

/** D'un point au bord d'un morceau : 0 s'il est dedans. */
function distance({ i, j }: Morceau, x: number, z: number): number {
  const ecart = (rang: number, ou: number) => Math.max(rang * COTE - ou, ou - (rang + 1) * COTE, 0)
  return Math.hypot(ecart(i, x), ecart(j, z))
}
