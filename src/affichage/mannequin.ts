import * as THREE from 'three'
import type { Apparence, Moule, Piece } from './moule'
import DEFAIT from './nuanceurs/defait.glsl?raw'
import FILETS from './nuanceurs/filets.glsl?raw'
import COULEUR from './nuanceurs/mannequin.frag.glsl?raw'
import SOMMETS from './nuanceurs/mannequin.vert.glsl?raw'
import { avecTriangles, type Nuanceurs, Perso, remplir } from './perso'

/** Tout en encre, sauf ses yeux. */
export const MANNEQUIN: Apparence = {
  modele: () => import('./mannequin.glb?inline'),
  teintes: { Noir: { clair: [22, 18, 29], ombre: [5, 4, 8] }, Blanc: { clair: [255, 255, 255], ombre: [255, 255, 255] } },
}

const LES_SIENS: Nuanceurs = {
  sommets: [SOMMETS],
  aplats: [FILETS, DEFAIT, COULEUR],
  // Ses pièces se comptent à partir de 128, celles d'un perso avant : quand ils se touchent, un trait les sépare toujours.
  trait: [FILETS, DEFAIT, 'void main() { defaire(vPosition); tracer(128. + pieceDe(vNumero), familleDe(vNumero)); }'],
  ombre: [FILETS, DEFAIT, 'void main() { defaire(vPosition); couleur = vec4(1.); }'],
  motifs: { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -3000 },
}

const encre = () => ({
  /** De 0 (entier) à 1 (disparu). */
  uVide: { value: 0 },
  uCoule: { value: 0 },
  /** Il se prépare à frapper, de 0 à 1 : son encre rougit. */
  uMenace: { value: 0 },
  /** Coupé en deux : ce qui est derrière ce plan ne se voit pas. Tout à zéro, il est entier. */
  uCoupe: { value: new THREE.Vector4(0, 0, 0, 0) },
})

/** De loin, les détails plus petits que ça disparaissent, en mètres. */
const CASE = 0.035

/** Le corps d'un mannequin d'encre. */
export class CorpsDeMannequin extends Perso {
  override readonly nuanceurs = LES_SIENS
  override readonly uniformes = encre()
  /** Le même corps en bien moins de triangles, pour ceux qu'on voit de loin. */
  readonly legers: THREE.BufferGeometry

  constructor(moule: Moule) {
    super(moule.avec('repos', 3, (repos) => {
      const place = new THREE.Vector3()
      return (sommet) => repos.sommet(sommet, place).toArray()
    }))
    const simples = moule.pieces.filter(({ motif }) => !motif).map((piece) => ({ triangles: alleger(piece, moule.sommets) }))
    this.legers = avecTriangles(moule.sommets, simples)
    remplir(this.legers, simples)
  }

  /** Prend la pose d'un autre. */
  copier(autre: CorpsDeMannequin): void {
    this.squelette.bones.forEach((os, n) => {
      const modele = autre.squelette.bones[n]!
      os.position.copy(modele.position)
      os.quaternion.copy(modele.quaternion)
      os.scale.copy(modele.scale)
    })
  }
}

/** Les triangles déjà allégés de chaque pièce : tous les mannequins ont les mêmes. */
const ALLEGES = new WeakMap<Piece, Uint32Array>()

/** Réunit les sommets d'une pièce qui sont dans la même case, et oublie les triangles qui n'ont plus de surface. */
function alleger(piece: Piece, sommets: THREE.BufferGeometry): Uint32Array {
  const deja = ALLEGES.get(piece)
  if (deja) return deja
  const position = sommets.getAttribute('position')
  const cases = new Map<string, number>()
  const premier = (sommet: number): number => {
    const ici = [position.getX(sommet), position.getY(sommet), position.getZ(sommet)].map((v) => Math.round(v / CASE)).join()
    if (!cases.has(ici)) cases.set(ici, sommet)
    return cases.get(ici)!
  }
  const triangles: number[] = []
  for (let i = 0; i < piece.triangles.length; i += 3) {
    const [a, b, c] = [premier(piece.triangles[i]!), premier(piece.triangles[i + 1]!), premier(piece.triangles[i + 2]!)]
    if (a !== b && b !== c && c !== a) triangles.push(a, b, c)
  }
  const allege = Uint32Array.from(triangles)
  ALLEGES.set(piece, allege)
  return allege
}
