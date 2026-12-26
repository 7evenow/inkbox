import * as THREE from 'three'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { type Greffe, greffer } from './greffe'
import { mesurerLesMembres } from './membres'
import { type Couleur, enUnites } from './palette'

/** Les deux tons de chaque matière du perso, où commence l'ombre, et un liseré clair pour les plus sombres. */
const TEINTES: Record<string, { clair: Couleur; ombre: Couleur; debut?: number; lisere?: number }> = {
  Hoodie: { clair: [150, 105, 210], ombre: [88, 52, 137] },
  HoodieOmbre: { clair: [88, 52, 137], ombre: [88, 52, 137] },
  Pantalon: { clair: [52, 49, 54], ombre: [20, 18, 23], lisere: 0.55 },
  PantalonOmbre: { clair: [20, 18, 23], ombre: [20, 18, 23] },
  Ceinture: { clair: [34, 32, 36], ombre: [16, 14, 18] },
  Metal: { clair: [228, 228, 232], ombre: [158, 154, 170] },
  Os: { clair: [250, 243, 232], ombre: [205, 195, 212] },
  Peau: { clair: [253, 226, 209], ombre: [238, 192, 174], debut: -0.05 },
  PeauOmbre: { clair: [228, 160, 140], ombre: [228, 160, 140] },
  Basket: { clair: [252, 247, 240], ombre: [208, 198, 214] },
  Semelle: { clair: [240, 232, 222], ombre: [196, 184, 202] },
  Cheveux: { clair: [250, 247, 242], ombre: [214, 205, 220], debut: -0.25 },
  Criniere: { clair: [252, 249, 244], ombre: [186, 170, 226], debut: -0.12 },
  TraitCheveux: { clair: [74, 60, 54], ombre: [74, 60, 54] },
  Trait: { clair: [8, 7, 11], ombre: [8, 7, 11] },
  Noir: { clair: [17, 14, 24], ombre: [5, 4, 8], lisere: 1 },
  Blanc: { clair: [255, 255, 255], ombre: [255, 255, 255] },
  Iris: { clair: [170, 140, 214], ombre: [170, 140, 214] },
  IrisFonce: { clair: [118, 86, 176], ombre: [118, 86, 176] },
  // Le deuxième perso.
  PeauBrune: { clair: [191, 124, 99], ombre: [160, 94, 74], debut: -0.12 },
  PeauBruneOmbre: { clair: [150, 84, 66], ombre: [150, 84, 66] },
  PeauBruneRose: { clair: [183, 105, 85], ombre: [153, 82, 66], debut: -0.12 },
  Sable: { clair: [229, 189, 153], ombre: [190, 143, 107], debut: -0.2 },
  TraitSable: { clair: [92, 62, 42], ombre: [92, 62, 42] },
  TraitBrun: { clair: [74, 36, 28], ombre: [74, 36, 28] },
  IrisRouge: { clair: [206, 30, 14], ombre: [206, 30, 14] },
  IrisRougeFonce: { clair: [140, 8, 4], ombre: [140, 8, 4] },
  IrisRougeClair: { clair: [252, 92, 34], ombre: [252, 92, 34] },
  Orange: { clair: [255, 116, 12], ombre: [214, 82, 6] },
  OrangeOmbre: { clair: [178, 64, 4], ombre: [150, 50, 4] },
  Menthe: { clair: [119, 249, 175], ombre: [66, 190, 138] },
  MentheOmbre: { clair: [40, 150, 104], ombre: [40, 150, 104] },
  Cuir: { clair: [76, 43, 14], ombre: [50, 27, 9] },
  Charbon: { clair: [56, 53, 57], ombre: [34, 32, 37], lisere: 0.32 },
  CharbonOmbre: { clair: [25, 23, 27], ombre: [18, 16, 21] },
  Nuit: { clair: [22, 20, 26], ombre: [10, 9, 13], lisere: 0.6 },
}
/** Les cheveux ont leur propre trait, brun. */
const CHEVEUX: readonly string[] = ['Cheveux', 'Sable']
const NOMS = Object.keys(TEINTES)
const DEBUT_OMBRE = 0.06

export const uniformesPerso = {
  uClair: { value: NOMS.map((nom) => new THREE.Vector3(...enUnites(TEINTES[nom]!.clair))) },
  uOmbre: { value: NOMS.map((nom) => new THREE.Vector3(...enUnites(TEINTES[nom]!.ombre))) },
  uReglage: { value: NOMS.map((nom) => new THREE.Vector2(TEINTES[nom]!.debut ?? DEBUT_OMBRE, TEINTES[nom]!.lisere ?? 0)) },
}
/** Plus bas que le bout de ses doigts : rien n'est couvert. */
export const SANS_ENCRE = -0.3
/** Il fond dans l'encre : de 0 (ses couleurs) à 1 (tout noir), de 0 (entier) à 1 (disparu), et dans quel sens il s'étire. */
const fondu = () => ({
  uNoirceur: { value: 0 },
  uVide: { value: 0 },
  /** 1 : l'encre qui le recouvre est celle de sa course, luisante et parcourue de filets. */
  uLiquide: { value: 0 },
  uSens: { value: new THREE.Vector3(0, 0, 1) },
  /** Le cœur de sa masse d'encre, à quel point il s'y est fondu, et la hauteur de ses pieds. */
  uMasse: { value: new THREE.Vector4(0, 0, 0, 0) },
  uPieds: { value: 0 },
  /** L'encre de son pouvoir : jusqu'où elle grimpe sur son bras gauche et sur le droit, en mètres depuis le poignet. */
  uManche: { value: new THREE.Vector2(SANS_ENCRE, SANS_ENCRE) },
  uCoule: { value: 0 },
  /** Jusqu'où ses bras ont laissé place à une lame ou à des tentacules : ce qui est plus près des doigts ne se voit plus. */
  uSansBras: { value: new THREE.Vector2(SANS_ENCRE, SANS_ENCRE) },
  /** La même, sur ses jambes : jusqu'à quelle hauteur, depuis la semelle. Et le sol sous lequel rien ne se voit, quand elles ont éclaté. */
  uJambes: { value: SANS_ENCRE },
  uSol: { value: -1e6 },
  /** Dans son territoire, 1 : son contour s'éclaire, pour qu'il ne se perde pas sur l'encre. */
  uPossede: { value: 0 },
  /** Un mannequin se prépare à frapper, de 0 à 1 : son encre rougit. */
  uMenace: { value: 0 },
  /** Coupé en deux : ce qui est derrière ce plan ne se voit pas. Tout à zéro, il est entier. */
  uCoupe: { value: new THREE.Vector4(0, 0, 0, 0) },
})
export const uniformesFondu = fondu()
export const NOMBRE_TEINTES = NOMS.length
/** Sur un mannequin d'encre, seuls ses yeux ne sont pas noirs. */
export const TEINTE_DES_YEUX = NOMS.indexOf('Blanc')

/** Le seul motif que garde un mannequin : deux yeux blancs dans l'ombre de sa capuche. */
const YEUX = 'Yeux_pointe_capuche'

/** Les persos à jouer. Leurs fichiers : `perso.glb`, qui porte le squelette et toutes les animations, et `deuxieme.glb`. */
export type Qui = 'premier' | 'deuxieme'

/** Ce qui change l'apparence du perso. Le deuxième n'a qu'une tenue. */
export interface Tenue {
  qui: Qui
  noir: boolean
  capuche: boolean
}

/** De loin, les détails plus petits que ça disparaissent, en mètres. */
const CASE = 0.035

export interface InfosGeste {
  duree: number
  boucle: boolean
  /** Vitesse à laquelle ses pieds ne glissent pas, en m/s. */
  vitesse: number
}

interface Piece {
  nom: string
  /** Les formes auxquelles elle appartient. Vide : toujours visible. */
  formes: string[]
  /** Un motif posé sur une autre pièce : il se dessine après elle. */
  motif: boolean
  couche: number
  triangles: Uint32Array
}

/** Le modèle du perso : toutes ses pièces réunies en un seul objet, avec un seul squelette. */
export class Perso {
  /** Sa place dans la ville. Les os sont dedans. */
  readonly place = new THREE.Group()
  readonly pleins: THREE.BufferGeometry
  readonly motifs: THREE.BufferGeometry
  /** Le même corps en bien moins de triangles, pour ceux qu'on voit de loin. */
  readonly legers: THREE.BufferGeometry
  /** Là où il est tout entier : hors de l'image, il ne se dessine pas. Sans limite, il se dessine toujours. */
  readonly etendue = new THREE.Sphere(new THREE.Vector3(), Infinity)
  readonly tenue: Tenue = { qui: 'premier', noir: false, capuche: false }
  /** Ce qui le fait fondre dans l'encre. Le perso du joueur et ses effets partagent les mêmes valeurs. */
  readonly fondu: ReturnType<typeof fondu>
  private enEncre = false
  /** Son territoire le transforme. */
  private possede = false

  private constructor(
    readonly modele: THREE.Object3D,
    readonly animations: THREE.AnimationClip[],
    readonly infos: Record<string, InfosGeste>,
    private readonly squelette: THREE.Skeleton,
    private readonly pieces: Piece[],
    private readonly sommets: THREE.BufferGeometry,
    /** Un adversaire : le même corps sous sa capuche, tout en encre. */
    readonly mannequin: boolean,
  ) {
    this.fondu = mannequin ? fondu() : uniformesFondu
    this.place.add(modele)
    const total = (motif: boolean) => pieces.reduce((somme, piece) => somme + (piece.motif === motif ? piece.triangles.length : 0), 0)
    this.pleins = avecTriangles(sommets, total(false))
    this.motifs = avecTriangles(sommets, total(true))
    this.legers = avecTriangles(sommets, mannequin ? total(false) : 0)
    this.habiller(mannequin ? { noir: true, capuche: true } : {})
  }

  static async charger(): Promise<Perso> {
    const [premier, deuxieme] = await Promise.all([lire(import('./perso.glb?inline')), lire(import('./deuxieme.glb?inline'))])
    let infos: Record<string, InfosGeste> = {}
    premier.scene.traverse(({ userData }) => {
      if (typeof userData.animations === 'string') infos = JSON.parse(userData.animations)
    })
    const greffe = greffer(premier.maillages[0]!.skeleton, deuxieme.maillages[0]!.skeleton)
    const { sommets, pieces } = reunir([
      ...premier.maillages.map((maillage) => ({ maillage, qui: 'premier' as const })),
      ...deuxieme.maillages.map((maillage) => ({ maillage, qui: 'deuxieme' as const, greffe })),
    ])
    for (const maillage of [...premier.maillages, ...deuxieme.maillages]) {
      maillage.removeFromParent()
      maillage.geometry.dispose()
    }
    premier.scene.updateMatrixWorld(true)
    sommets.setAttribute('membre', new THREE.BufferAttribute(mesurerLesMembres(sommets, greffe.squelette), 4))
    return new Perso(premier.scene, premier.animations, infos, greffe.squelette, pieces, sommets, false)
  }

  /** Un mannequin d'encre : le même corps, avec son propre squelette. À appeler tant que le perso est au repos. */
  dedoubler(): Perso {
    const modele = clone(this.modele)
    const os = this.squelette.bones.map(({ name }) => modele.getObjectByName(name) as THREE.Bone)
    const pieces = this.pieces.filter(({ nom, motif }) => !motif || nom === YEUX)
    return new Perso(modele, this.animations, this.infos, new THREE.Skeleton(os, this.squelette.boneInverses), pieces, this.sommets, true)
  }

  /** Prend la pose d'un autre, os par os. */
  copier(autre: Perso): void {
    this.squelette.bones.forEach((os, n) => {
      const modele = autre.squelette.bones[n]!
      os.position.copy(modele.position)
      os.quaternion.copy(modele.quaternion)
      os.scale.copy(modele.scale)
    })
  }

  /** En encre, il prend sa forme transformée, sans changer de tenue. */
  transformer(enEncre: boolean): void {
    if (enEncre === this.enEncre) return
    this.enEncre = enEncre
    this.habiller({})
  }

  /** Dans son territoire, il a une forme à elle seule, quelle que soit sa tenue. */
  posseder(possede: boolean): void {
    if (possede === this.possede) return
    this.possede = possede
    this.habiller({})
  }

  /** Change de forme : seules les pièces de la tenue demandée restent visibles. */
  habiller(tenue: Partial<Tenue>): void {
    Object.assign(this.tenue, tenue)
    const { qui, noir, capuche } = this.tenue
    const actives = new Set<string>([qui, ...(this.possede ? ['territoire', 'sans_capuche'] : [noir || this.enEncre ? 'ombre' : 'humain', capuche ? 'capuche' : 'sans_capuche', 'ailleurs'])])
    const visibles = this.pieces.filter((piece) => piece.formes.every((forme) => actives.has(forme)))
    const pleins = visibles.filter((piece) => !piece.motif)
    remplir(this.pleins, pleins)
    if (this.mannequin) remplir(this.legers, pleins.map((piece) => ({ triangles: alleger(piece, this.sommets) })))
    remplir(
      this.motifs,
      visibles.filter((piece) => piece.motif).sort((a, b) => a.couche - b.couche),
    )
  }

  /** Un objet à dessiner, qui suit le squelette. Chaque passe de dessin a le sien. */
  objet(geometrie: THREE.BufferGeometry, materiau: THREE.Material): THREE.SkinnedMesh {
    const objet = new THREE.SkinnedMesh(geometrie, materiau)
    objet.bind(this.squelette, new THREE.Matrix4())
    objet.boundingSphere = this.etendue
    return objet
  }

  os(nom: string): THREE.Object3D {
    const os = this.modele.getObjectByName(nom)
    if (!os) throw new Error(`Os introuvable : ${nom}`)
    return os
  }
}

/**
 * Le modèle voyage en texte, rangé dans le code du jeu : certains hébergeurs refusent de servir
 * un fichier .glb, et un texte est compressé en route. Il arrive deux fois plus vite.
 */
async function lire(fichier: Promise<{ default: string }>): Promise<{ scene: THREE.Group; animations: THREE.AnimationClip[]; maillages: THREE.SkinnedMesh[] }> {
  const { default: adresse } = await fichier
  const octets = atob(adresse.slice(adresse.indexOf(',') + 1))
  const { scene, animations } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(Uint8Array.from(octets, (octet) => octet.charCodeAt(0)).buffer, '')
  const maillages: THREE.SkinnedMesh[] = []
  scene.traverse((objet) => {
    if ((objet as THREE.SkinnedMesh).isSkinnedMesh) maillages.push(objet as THREE.SkinnedMesh)
  })
  if (maillages.length === 0) throw new Error('Le fichier du perso est vide')
  return { scene, animations, maillages }
}

/** Réunit les pièces des deux modèles : une seule liste de sommets, et les triangles de chacune. */
function reunir(lots: { maillage: THREE.SkinnedMesh; qui: Qui; greffe?: Greffe }[]): { sommets: THREE.BufferGeometry; pieces: Piece[] } {
  const total = lots.reduce((somme, { maillage }) => somme + maillage.geometry.getAttribute('position').count, 0)
  const position = new Float32Array(total * 3)
  const normale = new Float32Array(total * 3)
  const os = new Uint8Array(total * 4)
  const poids = new Float32Array(total * 4)
  const matiere = new Uint8Array(total)
  const numero = new Uint16Array(total)
  const meche = new Float32Array(total * 2)
  const pieces: Piece[] = []
  let debut = 0

  const place = new THREE.Vector3()
  const numeros = numeroter(lots)
  lots.forEach(({ maillage, qui, greffe }, rang) => {
    const { geometry, userData } = maillage
    const nomMatiere = (maillage.material as THREE.Material).name
    const p = geometry.getAttribute('position')
    const n = geometry.getAttribute('normal')
    const j = geometry.getAttribute('skinIndex')
    const w = geometry.getAttribute('skinWeight')
    const uv = geometry.getAttribute('uv')
    const matiereIci = NOMS.indexOf(nomMatiere)
    if (matiereIci < 0) throw new Error(`Matière inconnue : ${nomMatiere}`)
    const numeroIci = numeros[rang]!
    for (let i = 0; i < p.count; i++) {
      const k = debut + i
      place.fromBufferAttribute(p, i)
      if (greffe) place.applyMatrix4(greffe.passage)
      place.toArray(position, k * 3)
      normale.set([n.getX(i), n.getY(i), n.getZ(i)], k * 3)
      if (uv) meche.set([uv.getX(i), uv.getY(i)], k * 2)
      for (let c = 0; c < 4; c++) os[k * 4 + c] = greffe ? greffe.os[j.getComponent(i, c)]! : j.getComponent(i, c)
      const somme = w.getX(i) + w.getY(i) + w.getZ(i) + w.getW(i) || 1
      poids.set([w.getX(i) / somme, w.getY(i) / somme, w.getZ(i) / somme, w.getW(i) / somme], k * 4)
    }
    matiere.fill(matiereIci, debut, debut + p.count)
    numero.fill(numeroIci, debut, debut + p.count)
    pieces.push({
      nom: maillage.name,
      formes: [qui, ...String(userData.formes ?? '').split('+').filter(Boolean)],
      motif: userData.dessin === 1,
      couche: Number(userData.couche ?? 0),
      triangles: Uint32Array.from(geometry.getIndex()!.array, (indice) => indice + debut),
    })
    debut += p.count
  })

  const sommets = new THREE.BufferGeometry()
  sommets.setAttribute('position', new THREE.BufferAttribute(position, 3))
  sommets.setAttribute('normal', new THREE.BufferAttribute(normale, 3))
  sommets.setAttribute('skinIndex', new THREE.BufferAttribute(os, 4))
  sommets.setAttribute('skinWeight', new THREE.BufferAttribute(poids, 4))
  sommets.setAttribute('matiere', new THREE.BufferAttribute(matiere, 1))
  sommets.setAttribute('numero', new THREE.BufferAttribute(numero, 1))
  sommets.setAttribute('meche', new THREE.BufferAttribute(meche, 2))
  return { sommets, pieces }
}

/**
 * Le numéro de chaque pièce sert à tracer un trait là où elle en touche une autre. Il dit aussi quel trait : de 1 à 255, le
 * premier perso ; à partir de 256, les cheveux, au trait brun ; à partir de 512, le deuxième perso.
 * Les mèches partagent le même numéro : elles forment une seule masse. Les pièces marquées `meme` aussi : un vêtement, ses manches.
 */
function numeroter(lots: { maillage: THREE.SkinnedMesh; qui: Qui }[]): number[] {
  const vus: Record<Qui, string[]> = { premier: [], deuxieme: [] }
  return lots.map(({ maillage: { name, material, userData }, qui }) => {
    const nom = String(userData.meme ?? name)
    if (!vus[qui].includes(nom)) vus[qui].push(nom)
    if (CHEVEUX.includes((material as THREE.Material).name)) return name.startsWith('Sourcil') ? 256 + 3 : 256 + 1
    const rang = vus[qui].indexOf(nom) + 1
    if (rang > 255) throw new Error('Trop de pièces pour un seul perso')
    return qui === 'premier' ? rang : 512 + rang
  })
}

function avecTriangles(sommets: THREE.BufferGeometry, nombre: number): THREE.BufferGeometry {
  const geometrie = new THREE.BufferGeometry()
  for (const [nom, attribut] of Object.entries(sommets.attributes)) geometrie.setAttribute(nom, attribut)
  geometrie.setIndex(new THREE.BufferAttribute(new Uint32Array(nombre), 1))
  return geometrie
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

function remplir(geometrie: THREE.BufferGeometry, pieces: Pick<Piece, 'triangles'>[]): void {
  const index = geometrie.getIndex()!
  let place = 0
  for (const { triangles } of pieces) {
    ;(index.array as Uint32Array).set(triangles, place)
    place += triangles.length
  }
  index.needsUpdate = true
  geometrie.setDrawRange(0, place)
}
