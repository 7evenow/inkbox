import * as THREE from 'three'
import type { Uniformes } from './materiau'
import type { Moule, Piece } from './moule'
import COULEUR from './nuanceurs/corps.frag.glsl?raw'
import SOMMETS from './nuanceurs/corps.vert.glsl?raw'

/** Comment un corps se dessine, après ce que tous ont en commun (`squelette.glsl`, `corps.glsl`, `corps-encre.glsl`) : la place de ses sommets, ses aplats de couleur, son trait, son ombre, et ce qui fait passer ses motifs devant ce qui les porte. */
export interface Nuanceurs {
  readonly sommets: readonly string[]
  readonly aplats: readonly string[]
  readonly trait: readonly string[]
  readonly ombre: readonly string[]
  readonly motifs: THREE.ShaderMaterialParameters
}

/** Deux tons nets, un trait, une ombre. Un perso qui en veut plus a les siens. */
const DE_BASE: Nuanceurs = {
  sommets: [SOMMETS],
  aplats: [COULEUR],
  trait: ['void main() { tracer(pieceDe(vNumero), familleDe(vNumero)); }'],
  ombre: ['void main() { noter(); }'],
  motifs: { defines: { MOTIF: 1 } },
}

/** Un corps à l'image, tiré d'un moule : toutes ses pièces réunies en un seul objet, avec un seul squelette. */
export class Perso {
  /** Sa place dans la ville. Les os sont dedans. */
  readonly place = new THREE.Group()
  readonly modele: THREE.Object3D
  readonly pleins: THREE.BufferGeometry
  readonly motifs: THREE.BufferGeometry
  /** Il se voit, à cette image. */
  visible = true
  /** Là où il est tout entier : hors de l'image, il ne se dessine pas. Sans limite, il se dessine toujours. */
  readonly etendue = new THREE.Sphere(new THREE.Vector3(), Infinity)
  readonly nuanceurs: Nuanceurs = DE_BASE
  /** Ce que ses nuanceurs lisent à chaque image, en plus de ses couleurs. */
  readonly uniformes: Uniformes = {}
  protected readonly squelette: THREE.Skeleton
  /** L'os de sa tête, s'il en a une. */
  readonly tete: THREE.Object3D | undefined

  constructor(readonly moule: Moule) {
    const { modele, squelette } = moule.tirer()
    this.modele = modele
    this.squelette = squelette
    this.tete = modele.getObjectByName('tete')
    this.place.add(modele)
    const pieces = (motif: boolean) => moule.pieces.filter((piece) => piece.motif === motif)
    this.pleins = avecTriangles(moule.sommets, pieces(false))
    this.motifs = avecTriangles(moule.sommets, pieces(true))
    this.montrer([])
  }

  /** Ne restent visibles que les pièces de ces formes, et celles qui n'en ont aucune. */
  protected montrer(formes: readonly string[]): void {
    const visibles = this.moule.pieces.filter((piece) => piece.formes.every((forme) => formes.includes(forme)))
    remplir(this.pleins, visibles.filter(({ motif }) => !motif))
    remplir(this.motifs, visibles.filter(({ motif }) => motif).sort((a, b) => a.couche - b.couche))
  }

  /** Un objet à dessiner, qui suit le squelette. Chaque passe de dessin a le sien. */
  objet(geometrie: THREE.BufferGeometry, materiau: THREE.Material): THREE.SkinnedMesh<THREE.BufferGeometry, THREE.Material> {
    const objet = new THREE.SkinnedMesh(geometrie, materiau)
    objet.bind(this.squelette, new THREE.Matrix4())
    objet.boundingSphere = this.etendue
    return objet
  }

  /** Certains os ne sont qu'à un seul perso : ses mèches, ses étoffes. */
  a(nom: string): boolean {
    return this.modele.getObjectByName(nom) !== undefined
  }

  os(nom: string): THREE.Object3D {
    const os = this.modele.getObjectByName(nom)
    if (!os) throw new Error(`Os introuvable : ${nom}`)
    return os
  }
}

type Triangles = Pick<Piece, 'triangles'>

/** Une forme qui a de la place pour tous ces triangles, et les mêmes sommets que toutes celles du même moule. */
export function avecTriangles(sommets: THREE.BufferGeometry, pieces: readonly Triangles[]): THREE.BufferGeometry {
  const geometrie = new THREE.BufferGeometry()
  for (const [nom, attribut] of Object.entries(sommets.attributes)) geometrie.setAttribute(nom, attribut)
  geometrie.setIndex(new THREE.BufferAttribute(new Uint32Array(pieces.reduce((somme, { triangles }) => somme + triangles.length, 0)), 1))
  return geometrie
}

export function remplir(geometrie: THREE.BufferGeometry, pieces: readonly Triangles[]): void {
  const index = geometrie.getIndex()!
  let place = 0
  for (const { triangles } of pieces) {
    ;(index.array as Uint32Array).set(triangles, place)
    place += triangles.length
  }
  index.needsUpdate = true
  geometrie.setDrawRange(0, place)
}
