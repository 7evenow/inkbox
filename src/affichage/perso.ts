import * as THREE from 'three'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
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
  TraitCheveux: { clair: [74, 60, 54], ombre: [74, 60, 54] },
  Trait: { clair: [8, 7, 11], ombre: [8, 7, 11] },
  Noir: { clair: [17, 14, 24], ombre: [5, 4, 8], lisere: 1 },
  Blanc: { clair: [255, 255, 255], ombre: [255, 255, 255] },
  Iris: { clair: [170, 140, 214], ombre: [170, 140, 214] },
  IrisFonce: { clair: [118, 86, 176], ombre: [118, 86, 176] },
}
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
export const uniformesFondu = {
  uNoirceur: { value: 0 },
  uVide: { value: 0 },
  uSens: { value: new THREE.Vector3(0, 0, 1) },
  /** Le cœur de sa masse d'encre, à quel point il s'y est fondu, et la hauteur de ses pieds. */
  uMasse: { value: new THREE.Vector4() },
  uPieds: { value: 0 },
  /** L'encre de son pouvoir : jusqu'où elle grimpe sur son bras gauche et sur le droit, en mètres depuis le poignet. */
  uManche: { value: new THREE.Vector2(SANS_ENCRE, SANS_ENCRE) },
  uCoule: { value: 0 },
  /** La même, sur ses jambes : jusqu'à quelle hauteur, depuis la semelle. Et le sol sous lequel rien ne se voit, quand elles ont éclaté. */
  uJambes: { value: SANS_ENCRE },
  uSol: { value: -1e6 },
}
export const NOMBRE_TEINTES = NOMS.length

/** Ce qui change l'apparence du perso. */
export interface Tenue {
  noir: boolean
  capuche: boolean
}

export interface InfosGeste {
  duree: number
  boucle: boolean
  /** Vitesse à laquelle ses pieds ne glissent pas, en m/s. */
  vitesse: number
}

interface Piece {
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
  readonly tenue: Tenue = { noir: false, capuche: false }
  private enEncre = false

  private constructor(
    readonly modele: THREE.Object3D,
    readonly animations: THREE.AnimationClip[],
    readonly infos: Record<string, InfosGeste>,
    private readonly squelette: THREE.Skeleton,
    private readonly pieces: Piece[],
    sommets: THREE.BufferGeometry,
  ) {
    this.place.add(modele)
    const total = (motif: boolean) => pieces.reduce((somme, piece) => somme + (piece.motif === motif ? piece.triangles.length : 0), 0)
    this.pleins = avecTriangles(sommets, total(false))
    this.motifs = avecTriangles(sommets, total(true))
    this.habiller({})
  }

  static async charger(): Promise<Perso> {
    const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(await rapporter(), '')
    const maillages: THREE.SkinnedMesh[] = []
    let infos: Record<string, InfosGeste> = {}
    gltf.scene.traverse((objet) => {
      if ((objet as THREE.SkinnedMesh).isSkinnedMesh) maillages.push(objet as THREE.SkinnedMesh)
      if (typeof objet.userData.animations === 'string') infos = JSON.parse(objet.userData.animations)
    })
    const premier = maillages[0]
    if (!premier) throw new Error('Le fichier du perso est vide')
    const { sommets, pieces } = reunir(maillages)
    for (const maillage of maillages) {
      maillage.removeFromParent()
      maillage.geometry.dispose()
    }
    gltf.scene.updateMatrixWorld(true)
    sommets.setAttribute('membre', new THREE.BufferAttribute(mesurerLesMembres(sommets, premier.skeleton), 4))
    return new Perso(gltf.scene, gltf.animations, infos, premier.skeleton, pieces, sommets)
  }

  /** En encre, il prend sa forme transformée, sans changer de tenue. */
  transformer(enEncre: boolean): void {
    if (enEncre === this.enEncre) return
    this.enEncre = enEncre
    this.habiller({})
  }

  /** Change de forme : seules les pièces de la tenue demandée restent visibles. */
  habiller(tenue: Partial<Tenue>): void {
    Object.assign(this.tenue, tenue)
    const { noir, capuche } = this.tenue
    const actives = new Set([noir || this.enEncre ? 'ombre' : 'humain', capuche ? 'capuche' : 'sans_capuche'])
    const visibles = this.pieces.filter((piece) => piece.formes.every((forme) => actives.has(forme)))
    remplir(this.pleins, visibles.filter((piece) => !piece.motif))
    remplir(
      this.motifs,
      visibles.filter((piece) => piece.motif).sort((a, b) => a.couche - b.couche),
    )
  }

  /** Un objet à dessiner, qui suit le squelette. Chaque passe de dessin a le sien. */
  objet(geometrie: THREE.BufferGeometry, materiau: THREE.Material): THREE.SkinnedMesh {
    const objet = new THREE.SkinnedMesh(geometrie, materiau)
    objet.bind(this.squelette, new THREE.Matrix4())
    objet.frustumCulled = false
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
async function rapporter(): Promise<ArrayBuffer> {
  const { default: adresse } = await import('./perso.glb?inline')
  const octets = atob(adresse.slice(adresse.indexOf(',') + 1))
  return Uint8Array.from(octets, (octet) => octet.charCodeAt(0)).buffer
}

/** Réunit les 72 pièces du modèle : une seule liste de sommets, et les triangles de chacune. */
function reunir(maillages: THREE.SkinnedMesh[]): { sommets: THREE.BufferGeometry; pieces: Piece[] } {
  const total = maillages.reduce((somme, { geometry }) => somme + geometry.getAttribute('position').count, 0)
  const position = new Float32Array(total * 3)
  const normale = new Float32Array(total * 3)
  const os = new Uint8Array(total * 4)
  const poids = new Float32Array(total * 4)
  const matiere = new Uint8Array(total)
  const numero = new Uint16Array(total)
  const pieces: Piece[] = []
  let debut = 0

  maillages.forEach((maillage, rang) => {
    const { geometry, userData } = maillage
    const nomMatiere = (maillage.material as THREE.Material).name
    const p = geometry.getAttribute('position')
    const n = geometry.getAttribute('normal')
    const j = geometry.getAttribute('skinIndex')
    const w = geometry.getAttribute('skinWeight')
    const matiereIci = NOMS.indexOf(nomMatiere)
    if (matiereIci < 0) throw new Error(`Matière inconnue : ${nomMatiere}`)
    const numeroIci = numeroDePiece(maillage.name, nomMatiere, rang)
    for (let i = 0; i < p.count; i++) {
      const k = debut + i
      position.set([p.getX(i), p.getY(i), p.getZ(i)], k * 3)
      normale.set([n.getX(i), n.getY(i), n.getZ(i)], k * 3)
      os.set([j.getX(i), j.getY(i), j.getZ(i), j.getW(i)], k * 4)
      const somme = w.getX(i) + w.getY(i) + w.getZ(i) + w.getW(i) || 1
      poids.set([w.getX(i) / somme, w.getY(i) / somme, w.getZ(i) / somme, w.getW(i) / somme], k * 4)
    }
    matiere.fill(matiereIci, debut, debut + p.count)
    numero.fill(numeroIci, debut, debut + p.count)
    pieces.push({
      formes: String(userData.formes ?? '').split('+').filter(Boolean),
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
  return { sommets, pieces }
}

/** Les os d'un bras, de la manche au bout des doigts. */
const OS_DU_BRAS = ['bras', 'manche', 'avantbras', 'main', 'doigts', 'bouts', 'pouce']
const OS_DE_LA_JAMBE = ['cuisse', 'toile1', 'mollet', 'toile2', 'pied', 'pointe', 'bas']
/** Pour les reconnaître, le bras droit est compté 10 m plus loin, les jambes 20 m, et le reste du corps bien au-delà. */
const [BRAS_DROIT, JAMBES, AILLEURS] = [10, 20, 100]

/** Pour chaque sommet, au repos : sa place, et sa distance au poignet, positive vers le coude. Pour une jambe : sa hauteur. */
function mesurerLesMembres(sommets: THREE.BufferGeometry, squelette: THREE.Skeleton): Float32Array {
  const [position, os, poids] = [sommets.getAttribute('position'), sommets.getAttribute('skinIndex'), sommets.getAttribute('skinWeight')]
  const mesures = new Float32Array(position.count * 4)
  const passages = squelette.bones.map((un, i) => new THREE.Matrix4().multiplyMatrices(un.matrixWorld, squelette.boneInverses[i]!))
  const cotes = (['G', 'D'] as const).map((cote) => {
    const placeDe = (nom: string) => new THREE.Vector3().setFromMatrixPosition(squelette.bones.find(({ name }) => name === nom + cote)!.matrixWorld)
    const poignet = placeDe('main')
    return {
      siens: new Set(squelette.bones.flatMap(({ name }, i) => (OS_DU_BRAS.some((nom) => name === nom + cote) ? [i] : []))),
      poignet,
      versLeCoude: placeDe('avantbras').sub(poignet).normalize(),
      debut: cote === 'G' ? 0 : BRAS_DROIT,
    }
  })
  const jambes = new Set(squelette.bones.flatMap(({ name }, i) => (OS_DE_LA_JAMBE.some((nom) => name === nom + 'G' || name === nom + 'D') ? [i] : [])))
  const [point, place, part] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
  for (let i = 0; i < position.count; i++) {
    point.fromBufferAttribute(position, i)
    place.set(0, 0, 0)
    for (let k = 0; k < 4; k++) {
      const force = poids.getComponent(i, k)
      if (force > 0) place.addScaledVector(part.copy(point).applyMatrix4(passages[os.getComponent(i, k)]!), force)
    }
    const tient = (siens: ReadonlySet<number>) => [0, 1, 2, 3].reduce((somme, k) => somme + (siens.has(os.getComponent(i, k)) ? poids.getComponent(i, k) : 0), 0) > 0.5
    const bras = cotes.find(({ siens }) => tient(siens))
    let loin = AILLEURS
    if (bras) loin = bras.debut + part.copy(place).sub(bras.poignet).dot(bras.versLeCoude)
    else if (tient(jambes)) loin = JAMBES + place.y
    mesures.set([place.x, place.y, place.z, loin], i * 4)
  }
  return mesures
}

/**
 * Le numéro sert à tracer un trait entre deux pièces. Au-delà de 256, le trait est celui des cheveux.
 * Les mèches partagent le même numéro : elles forment une seule masse.
 */
function numeroDePiece(nom: string, matiere: string, rang: number): number {
  if (matiere !== 'Cheveux') return rang + 1
  return nom.startsWith('Sourcil') ? 256 + 3 : 256 + 1
}

function avecTriangles(sommets: THREE.BufferGeometry, nombre: number): THREE.BufferGeometry {
  const geometrie = new THREE.BufferGeometry()
  for (const [nom, attribut] of Object.entries(sommets.attributes)) geometrie.setAttribute(nom, attribut)
  geometrie.setIndex(new THREE.BufferAttribute(new Uint32Array(nombre), 1))
  return geometrie
}

function remplir(geometrie: THREE.BufferGeometry, pieces: Piece[]): void {
  const index = geometrie.getIndex()!
  let place = 0
  for (const { triangles } of pieces) {
    ;(index.array as Uint32Array).set(triangles, place)
    place += triangles.length
  }
  index.needsUpdate = true
  geometrie.setDrawRange(0, place)
}
