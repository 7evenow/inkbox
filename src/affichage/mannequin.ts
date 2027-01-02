import CORRECTIONS from './mannequin.corrections.json'
import * as THREE from 'three'
import { Articulations } from './articulations'
import type { Apparence, Moule, Piece } from './moule'
import DEFAIT from './nuanceurs/defait.glsl?raw'
import COULEUR_D_ENNEMI from './nuanceurs/ennemi.frag.glsl?raw'
import FILETS from './nuanceurs/filets.glsl?raw'
import COULEUR from './nuanceurs/mannequin.frag.glsl?raw'
import SOMMETS from './nuanceurs/mannequin.vert.glsl?raw'
import { avecTriangles, type Nuanceurs, Perso, remplir } from './perso'

/** Tout en encre, sauf ses yeux. */
export const MANNEQUIN: Apparence = {
  corrections: CORRECTIONS,
  modele: () => import('./mannequin.glb?inline'),
  gestes: [() => import('./mannequin-gestes.glb?inline')],
  corpsCommun: true,
  // Touché de face, de dos ou de côté, et ses deux façons de se relever : dessinés dans Blender pour ce squelette, et partagés avec ceux de la bande.
  natifs: { fichier: () => import('../ennemis/reactions.glb?inline'), noms: ['Touche devant', 'Touche derriere', 'Touche cote', 'Se releve du dos', 'Se releve du ventre'] },
  teintes: { Noir: { clair: [22, 18, 29], ombre: [5, 4, 8] }, Blanc: { clair: [255, 255, 255], ombre: [255, 255, 255] } },
}

/** Un mannequin d'encre, ou quelqu'un qui se défait et se coupe comme lui. */
const LES_SIENS: Nuanceurs = {
  sommets: [SOMMETS],
  aplats: [FILETS, DEFAIT, COULEUR],
  // Ses pièces se comptent à partir de 128, celles d'un perso avant : quand ils se touchent, un trait les sépare toujours.
  trait: [FILETS, DEFAIT, 'void main() { defaire(vPosition); tracer(128. + pieceDe(vNumero), familleDe(vNumero)); }'],
  ombre: [FILETS, DEFAIT, 'void main() { defaire(vPosition); noter(); }'],
  motifs: { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -3000 },
}

const encre = () => ({
  /** De 0 (entier) à 1 (disparu). */
  uVide: { value: 0 },
  uCoule: { value: 0 },
  /** Il se prépare à frapper, de 0 à 1 : son aura le borde, de cette couleur. */
  uMenace: { value: 0 },
  uAura: { value: new THREE.Color() },
  /** Coupé en deux : ce qui est derrière ce plan ne se voit pas. Tout à zéro, il est entier. */
  uCoupe: { value: new THREE.Vector4(0, 0, 0, 0) },
})

/** De loin, les détails plus petits que ça disparaissent, en mètres. */
const CASE = 0.035

/** Le corps d'un mannequin d'encre. */
export class CorpsDeMannequin extends Perso {
  override readonly nuanceurs: Nuanceurs = LES_SIENS
  override readonly uniformes = encre()
  /** Le même corps en bien moins de triangles, pour ceux qu'on voit de loin. */
  readonly legers: THREE.BufferGeometry
  /** À faire suivre une fois sa pose finie. */
  readonly articulations: Articulations

  constructor(moule: Moule) {
    super(moule.avec('repos', 3, (repos) => {
      const place = new THREE.Vector3()
      return (sommet) => repos.sommet(sommet, place).toArray()
    }))
    this.modele.updateMatrixWorld(true)
    this.articulations = new Articulations(this, true)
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

const [LONG, PLAT] = [new THREE.Vector3(), new THREE.Vector3()]
const [VERS, BRAS, BRAS_INVERSE] = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion()]

/** Quelqu'un de la bande : le même corps, avec ses vraies couleurs. Seul ce qu'il a dans le ventre est en encre. */
export class CorpsDEnnemi extends CorpsDeMannequin {
  override readonly nuanceurs: Nuanceurs = { ...LES_SIENS, aplats: [FILETS, DEFAIT, COULEUR_D_ENNEMI], motifs: { defines: { MOTIF: 1 } } }

  /** Par terre, sa main lâche prise : ce qu'elle tient, dans la direction `long`, retombe à plat. `part` : de 0, comme son geste la place, à 1. */
  coucherLaMain(long: THREE.Vector3, part: number): void {
    const main = this.os('mainD')
    const n = this.squelette.bones.indexOf(main as THREE.Bone)
    LONG.copy(long).transformDirection(this.squelette.boneInverses[n]!).transformDirection(main.matrixWorld)
    PLAT.set(LONG.x, 0, LONG.z)
    if (PLAT.lengthSq() < 1e-4) PLAT.set(1, 0, 0)
    VERS.setFromUnitVectors(LONG, PLAT.normalize())
    main.parent!.getWorldQuaternion(BRAS)
    // Le même tour, vu depuis son bras.
    VERS.premultiply(BRAS_INVERSE.copy(BRAS).invert()).multiply(BRAS).multiply(main.quaternion)
    main.quaternion.slerp(VERS, part)
    main.updateMatrixWorld(true)
  }

  /** Où est dans la ville un point tenu dans sa main droite : `la` est sa place quand son bras pend, au repos. */
  tenuEn(la: THREE.Vector3, sortie: THREE.Vector3): THREE.Vector3 {
    const n = this.squelette.bones.findIndex(({ name }) => name === 'mainD')
    return sortie.copy(la).applyMatrix4(this.squelette.boneInverses[n]!).applyMatrix4(this.squelette.bones[n]!.matrixWorld)
  }
}

/** Les triangles déjà allégés de chaque pièce : ceux qui portent la même se la partagent. */
const ALLEGES = new WeakMap<Uint32Array, Uint32Array>()

/** Réunit les sommets d'une pièce qui sont dans la même case, et oublie les triangles qui n'ont plus de surface. */
function alleger(piece: Piece, sommets: THREE.BufferGeometry): Uint32Array {
  const deja = ALLEGES.get(piece.triangles)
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
  ALLEGES.set(piece.triangles, allege)
  return allege
}
