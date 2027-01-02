import * as THREE from 'three'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { appliquer, type Corrections } from './corrections'
import CORRECTIONS from './corrections.json'
import { type Couleur, enUnites, FAMILLES } from './palette'
import { Repos } from './repos'
import { pourLui, Transposition } from './transposition'

/** Un fichier `.glb`, rangé dans le code du jeu : `() => import('./lui.glb?inline')`. */
export type Fichier = () => Promise<{ default: string }>

/** Le trait d'une pièce. `cheveux` : le look les traite à part, avec leur anneau de lumière et un trait très discret. */
const TRAITS = { noir: 0, cheveux: 1, 'sur sombre': 2 } as const
type Trait = keyof typeof TRAITS

/** Une matière : son ton au soleil et à l'ombre, où commence l'ombre, et son trait si ce n'est pas celui des autres pièces. */
export interface Teinte {
  clair: Couleur
  ombre: Couleur
  debut?: number
  trait?: Trait
  /** Les pièces de la même masse n'ont pas de trait entre elles : son visage et son cou. */
  masse?: string
}

/** Tout ce qu'il faut pour dessiner quelqu'un. */
export interface Apparence {
  modele: Fichier
  /** Des gestes en plus, rangés à part : son modèle reste tel quel. */
  gestes?: readonly Fichier[]
  /** Ce qu'on a corrigé de ses animations dans l'éditeur, à lui et à ses gestes en plus. */
  corrections?: Corrections
  /** Ses couleurs : une par matière de son modèle, au même nom. */
  teintes: Readonly<Record<string, Teinte>>
  /** Le trait de ses pièces. Noir, si rien n'est dit. */
  trait?: Trait
  /** Son modèle a le squelette du corps commun : les gestes, faits pour celui d'avant, lui sont transposés. Ceux de son modèle, eux, sont déjà les siens. */
  corpsCommun?: boolean
  /** Ses gestes faits directement pour son squelette. */
  natifs?: Natifs
  /** Sur le corps commun, les cartes de ses habits peints : en chaque point le creux, la rugosité et le métal ; et le relief (normal map). Rangées comme leurs couleurs. */
  matieres?: Fichier
  relief?: Fichier
}

/**
 * Des gestes faits directement pour le squelette de ce perso : ils ne sont ni transposés ni retouchés.
 * Seuls les noms listés remplacent ceux d'avant. Sans ce champ dans la fiche, rien ne change.
 */
export interface Natifs {
  readonly fichier: Fichier
  readonly noms: readonly string[]
  /** D'autres gestes à part, tous pris, qui passent après ceux de `fichier`. */
  readonly enPlus?: Fichier
  readonly aussi?: Fichier
  readonly encore?: Fichier
  readonly enfin?: Fichier
  /** Des gestes d'avant qui se font debout sur place : ils gardent leur haut du corps, et prennent les appuis du geste `de`, pour que ses pieds ne bougent pas en passant de l'un à l'autre. */
  readonly appuis?: { readonly de: string; readonly gestes: readonly string[] }
  /** La vitesse du jeu à laquelle une allure se voit seule, quand ce n'est pas celle de tout le monde (`ALLURES`, `gestes.ts`). Deux nombres : de celle-ci à celle-là. */
  readonly seules?: Readonly<Record<string, number | readonly [des: number, a: number]>>
}

/** Les os qui la posent sur le sol, et le bas de son pantalon qui allait avec : ses anciens gestes le resserraient pour leurs appuis à eux. */
const APPUIS = /^(racine|bassin|cuisse|mollet|pied|pointe|toile|bas[GD])/

export interface InfosGeste {
  duree: number
  boucle: boolean
  /** Vitesse à laquelle ses pieds ne glissent pas, en m/s. */
  vitesse: number
  /** Une allure : la vitesse du jeu à laquelle elle se voit seule, si ce perso a la sienne. */
  seule?: number
  /** Et celle à partir de laquelle elle se voit déjà seule. */
  seuleDes?: number
}

export interface Mouvements {
  readonly animations: ReadonlyMap<string, THREE.AnimationClip>
  readonly infos: Readonly<Record<string, InfosGeste>>
  /** Le squelette pour lequel ils ont été faits, au repos. */
  readonly origine?: THREE.Object3D
}

export interface Piece {
  readonly nom: string
  /** Les formes auxquelles elle appartient. Vide : toujours visible. */
  readonly formes: readonly string[]
  /** Un motif posé sur une autre pièce : il se dessine après elle. */
  readonly motif: boolean
  readonly couche: number
  readonly triangles: Uint32Array
  /** Le nom de sa matière dans le modèle, et tout ce qui y est noté sur elle. */
  readonly matiere: string
  readonly notes: Readonly<Record<string, unknown>>
}

/** Ses habits peints : leurs couleurs au soleil, puis à l'ombre. */
export type Cartes = readonly [soleil: THREE.Texture, ombre: THREE.Texture]
/** Les cartes de leurs matières, si ce perso en a : voir `Apparence`. */
export interface Surfaces {
  readonly matieres: THREE.Texture
  readonly relief: THREE.Texture
}

const DEBUT_OMBRE = 0

/** Les mouvements d'un fichier qui n'a qu'un squelette. */
export async function lireLesMouvements(fichier: Fichier, corrections?: Corrections): Promise<Mouvements> {
  const { animations, infos, scene } = await lire(fichier, corrections)
  return { animations, infos, origine: scene }
}

let deBase: Promise<Mouvements> | null = null
/** Les mouvements de base, que tous partagent : courir, sauter, s'agripper, et ce qu'on fait de ses mains dans la rue. Ils ne sont lus qu'une fois. */
export const mouvementsDeBase = (): Promise<Mouvements> => (deBase ??= Promise.all([lire(() => import('./mouvements.glb?inline'), CORRECTIONS), lire(() => import('./rue/gestes.glb?inline'), CORRECTIONS)]).then(([bouger, dansLaRue]) => ({ ...marier(bouger, dansLaRue), origine: bouger.scene })))

/** Ce qu'il y a dans le modèle de quelqu'un. Il n'est lu qu'une fois, ne change jamais, et on en tire autant de corps qu'on veut : voir `Perso`. */
export class Moule implements Mouvements {
  /** Ses couleurs, comme les nuanceurs les lisent : une par matière. */
  readonly couleurs: { uClair: THREE.IUniform<THREE.Vector3[]>; uOmbre: THREE.IUniform<THREE.Vector3[]>; uReglage: THREE.IUniform<THREE.Vector2[]> }

  private constructor(
    readonly animations: ReadonlyMap<string, THREE.AnimationClip>,
    readonly infos: Readonly<Record<string, InfosGeste>>,
    /** Tous ses sommets, réunis. */
    readonly sommets: THREE.BufferGeometry,
    readonly pieces: readonly Piece[],
    private readonly teintes: Readonly<Record<string, Teinte>>,
    private readonly modele: THREE.Object3D,
    readonly squelette: THREE.Skeleton,
    private readonly transposition: Transposition | null = null,
    readonly cartes: Cartes | null = null,
    readonly surfaces: Surfaces | null = null,
  ) {
    const tons = Object.entries(teintes).map(([nom, teinte]) => ({ ...teinte, famille: teinte.trait === 'cheveux' ? FAMILLES.cheveux : nom.startsWith('Peau') ? FAMILLES.peau : FAMILLES.tissu }))
    this.couleurs = {
      uClair: { value: tons.map(({ clair }) => new THREE.Vector3(...enUnites(clair))) },
      uOmbre: { value: tons.map(({ ombre }) => new THREE.Vector3(...enUnites(ombre))) },
      uReglage: { value: tons.map(({ debut = DEBUT_OMBRE, famille }) => new THREE.Vector2(debut, famille)) },
    }
  }

  /** `communs` : les mouvements qu'il partage avec d'autres. */
  static async lire(apparence: Apparence, communs?: Mouvements): Promise<Moule> {
    const { scene, maillages, ...siens } = await lire(apparence.modele, apparence.corrections)
    if (maillages.length === 0) throw new Error('Ce modèle est vide')
    const { sommets, pieces } = reunir(maillages, apparence)
    const { skeleton } = maillages[0]!
    for (const maillage of maillages) {
      maillage.removeFromParent()
      maillage.geometry.dispose()
    }
    scene.updateMatrixWorld(true)
    // Ceux qui partagent déjà ce squelette partagent aussi leurs gestes : ils ne sont pas transposés deux fois.
    const transposition = !apparence.corpsCommun ? null : communs instanceof Moule && communs.transposition ? communs.transposition : communs?.origine ? new Transposition(communs.origine, scene) : null
    transposition?.garder(siens)
    const { animations, infos } = communs ? marier(pourLui(communs, transposition), siens) : siens
    return new Moule(animations, infos, sommets, pieces, apparence.teintes, scene, skeleton, transposition, cartesDe(maillages), await surfacesDe(apparence))
  }

  /** Son modèle, avec ses gestes rangés à part. */
  static async entier(apparence: Apparence, communs: Mouvements): Promise<Moule> {
    const [moule, enPlus] = await Promise.all([Moule.lire(apparence, communs), Promise.all((apparence.gestes ?? []).map((geste) => lireLesMouvements(geste, apparence.corrections)))])
    const complet = enPlus.reduce<Moule>((avec, plus) => avec.avecMouvements(plus), moule)
    const { natifs } = apparence
    if (!natifs) return complet
    const refait = complet.avecNatifs(await lireLesMouvements(natifs.fichier), natifs)
    let tout = refait
    for (const fichier of [natifs.enPlus, natifs.aussi, natifs.encore, natifs.enfin]) {
      if (!fichier) continue
      const aPart = await lireLesMouvements(fichier)
      tout = tout.avecNatifs(aPart, { noms: [...aPart.animations.keys()], seules: natifs.seules })
    }
    return tout
  }

  /**
   * Le même, avec ces gestes-là remplacés par des gestes faits pour son squelette. Ils se posent en dernier, tels quels.
   * Un geste absent, ou sans sa durée et sa vitesse, arrête le chargement : une vitesse d'avant ferait glisser ses pieds.
   */
  avecNatifs({ animations, infos }: Mouvements, { noms, appuis, seules }: Pick<Natifs, 'noms' | 'appuis' | 'seules'>): Moule {
    const [gestes, notes] = [new Map(this.animations), { ...this.infos }]
    for (const nom of noms) {
      const [geste, info] = [animations.get(nom), infos[nom]]
      if (!geste) throw new Error(`Geste natif introuvable : ${nom}`)
      if (!info || !(info.duree > 0) || typeof info.boucle !== 'boolean' || !(info.vitesse >= 0)) throw new Error(`Geste natif sans durée, boucle ou vitesse : ${nom}`)
      if ((this.infos[nom]?.vitesse ?? 0) > 0 && info.vitesse === 0) throw new Error(`Geste natif sans vitesse de foulée : ${nom}`)
      this.transposition?.garder({ animations: new Map([[nom, geste]]), infos: {} })
      gestes.set(nom, geste)
      const seule = seules?.[nom]
      notes[nom] = seule === undefined ? info : typeof seule === 'number' ? { ...info, seule } : { ...info, seuleDes: seule[0], seule: seule[1] }
    }
    if (appuis) {
      const modele = gestes.get(appuis.de)
      if (!modele) throw new Error(`Geste d'appui introuvable : ${appuis.de}`)
      // Sa première pose, tenue tout le long.
      const tenus = modele.tracks.filter(({ name }) => APPUIS.test(name)).map((piste) => {
        const fixe = piste.clone()
        fixe.times = piste.times.slice(0, 1)
        fixe.values = piste.values.slice(0, piste.getValueSize())
        return fixe
      })
      for (const nom of appuis.gestes) {
        const geste = gestes.get(nom)
        if (!geste) throw new Error(`Geste introuvable : ${nom}`)
        gestes.set(nom, new THREE.AnimationClip(nom, geste.duration, [...geste.tracks.filter(({ name }) => !APPUIS.test(name)), ...tenus]))
      }
    }
    return new Moule(gestes, notes, this.sommets, this.pieces, this.teintes, this.modele, this.squelette, this.transposition, this.cartes, this.surfaces)
  }

  /** Le même, avec ces mouvements en plus : ceux d'une scène, qu'il ne fait nulle part ailleurs. */
  avecMouvements(enPlus: Mouvements): Moule {
    const { animations, infos } = pourLui(enPlus, this.transposition)
    return new Moule(new Map([...this.animations, ...animations]), { ...this.infos, ...infos }, this.sommets, this.pieces, this.teintes, this.modele, this.squelette, this.transposition, this.cartes, this.surfaces)
  }

  /** Le rang d'une matière dans ses couleurs. -1 : elle n'y est pas. */
  rang(matiere: string): number {
    return Object.keys(this.teintes).indexOf(matiere)
  }

  /** Passe d'un sommet du fichier à sa vraie place au repos, en mètres : le grain et les matières du look se mesurent là. */
  get auRepos(): THREE.Matrix4 {
    const { modele, squelette } = this.tirer()
    modele.updateMatrixWorld(true)
    return squelette.bones[0]!.matrixWorld.clone().multiply(squelette.boneInverses[0]!)
  }

  /** Un squelette tout neuf, au repos. */
  tirer(): { modele: THREE.Object3D; squelette: THREE.Skeleton } {
    const modele = clone(this.modele)
    const os = this.squelette.bones.map(({ name }) => modele.getObjectByName(name) as THREE.Bone)
    return { modele, squelette: new THREE.Skeleton(os, this.squelette.boneInverses) }
  }

  /** Le même modèle, mais seulement quelques-unes de ses pièces, et d'autres couleurs. Les sommets et les mouvements restent partagés. */
  composer(formes: readonly string[], teintes: Readonly<Record<string, Teinte>>): Moule {
    const pieces = this.pieces.filter((piece) => piece.formes.every((forme) => formes.includes(forme))).map((piece) => ({ ...piece, formes: [] }))
    const noms = Object.keys(this.teintes)
    return new Moule(this.animations, this.infos, this.sommets, pieces, Object.fromEntries(noms.map((nom) => [nom, teintes[nom] ?? this.teintes[nom]!])), this.modele, this.squelette, this.transposition, this.cartes)
  }

  /** Ce modèle au repos, pour y mesurer quelque chose. */
  repos(): Repos {
    return new Repos(this.sommets, this.squelette)
  }

  /** Ce qui va de la ville, au repos, à cet os : ses sommets y sont rangés. */
  inverse(os: string): THREE.Matrix4 {
    return this.squelette.boneInverses[this.squelette.bones.findIndex(({ name }) => name === os)]!.clone()
  }

  /** Mesure une chose de plus sur chaque sommet, au repos et une fois pour toutes. Ses nuanceurs la lisent sous ce nom. */
  avec(nom: string, taille: number, preparer: (repos: Repos) => (sommet: number) => ArrayLike<number>): this {
    if (this.sommets.hasAttribute(nom)) return this
    const mesurer = preparer(this.repos())
    const { count } = this.sommets.getAttribute('position')
    const mesures = new Float32Array(count * taille)
    for (let i = 0; i < count; i++) mesures.set(mesurer(i), i * taille)
    this.sommets.setAttribute(nom, new THREE.BufferAttribute(mesures, taille))
    return this
  }
}

/**
 * Un modèle voyage en texte, rangé dans le code du jeu : certains hébergeurs refusent de servir
 * un fichier .glb, et un texte est compressé en route. Il arrive deux fois plus vite.
 */
async function lire(fichier: Fichier, corrections: Corrections = {}): Promise<Mouvements & { scene: THREE.Group; maillages: THREE.SkinnedMesh[] }> {
  const { default: adresse } = await fichier()
  const octets = atob(adresse.slice(adresse.indexOf(',') + 1))
  const { scene, animations } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(Uint8Array.from(octets, (octet) => octet.charCodeAt(0)).buffer, '')
  const maillages: THREE.SkinnedMesh[] = []
  let infos: Record<string, InfosGeste> = {}
  scene.traverse((objet) => {
    if ((objet as THREE.SkinnedMesh).isSkinnedMesh) maillages.push(objet as THREE.SkinnedMesh)
    if (typeof objet.userData.animations === 'string') infos = JSON.parse(objet.userData.animations)
  })
  const parNom = new Map(animations.map((animation) => [animation.name, animation]))
  appliquer(parNom, (nom) => infos[nom]?.boucle ?? false, scene, corrections)
  return { scene, maillages, infos, animations: parNom }
}

/**
 * Les mouvements de quelqu'un, avec ceux qu'il partage. À nom égal, le sien remplace le commun.
 * Sauf s'il ne bouge que des os que la base n'a pas, ses mèches ou sa cape : alors les deux se jouent ensemble.
 */
function marier(communs: Mouvements, siens: Mouvements): Mouvements {
  const osDe = ({ name }: THREE.KeyframeTrack) => name.split('.')[0]!
  const partages = new Set([...communs.animations.values()].flatMap(({ tracks }) => tracks.map(osDe)))
  const animations = new Map([...communs.animations, ...siens.animations])
  const infos = { ...communs.infos, ...siens.infos }
  for (const [nom, commun] of communs.animations) {
    const sien = siens.animations.get(nom)
    if (!sien || sien.tracks.some((piste) => partages.has(osDe(piste)))) continue
    animations.set(nom, new THREE.AnimationClip(nom, commun.duration, [...commun.tracks, ...sien.tracks]))
    infos[nom] = communs.infos[nom]!
  }
  return { animations, infos }
}

/** Les habits peints ont tous la même paire d'images. */
function cartesDe(maillages: readonly THREE.SkinnedMesh[]): Cartes | null {
  for (const { material } of maillages) {
    const { map, emissiveMap } = material as THREE.MeshStandardMaterial
    if (!map || !emissiveMap) continue
    for (const carte of [map, emissiveMap]) {
      carte.colorSpace = THREE.NoColorSpace
      carte.anisotropy = 8
      // Plusieurs corps s'en servent : aucun ne la jette en partant.
      carte.userData.aTous = true
    }
    return [map, emissiveMap]
  }
  return null
}

async function surfacesDe({ matieres, relief }: Apparence): Promise<Surfaces | null> {
  // Sans navigateur (les tests), pas d'images à ouvrir.
  if (!matieres || !relief || typeof Image === 'undefined') return null
  const ouvrir = async (fichier: Fichier): Promise<THREE.Texture> => {
    const carte = await new THREE.TextureLoader().loadAsync((await fichier()).default)
    // Rangées comme dans le modèle : la première ligne en haut. Ce sont des nombres, pas des couleurs.
    carte.flipY = false
    carte.colorSpace = THREE.NoColorSpace
    carte.anisotropy = 8
    carte.userData.aTous = true
    return carte
  }
  const [lues, pentes] = await Promise.all([ouvrir(matieres), ouvrir(relief)])
  return { matieres: lues, relief: pentes }
}

/** Réunit toutes les pièces : une seule liste de sommets, et les triangles de chacune. */
function reunir(maillages: readonly THREE.SkinnedMesh[], { teintes, trait = 'noir' }: Apparence): { sommets: THREE.BufferGeometry; pieces: Piece[] } {
  const total = maillages.reduce((somme, { geometry }) => somme + geometry.getAttribute('position').count, 0)
  const position = new Float32Array(total * 3)
  const normale = new Float32Array(total * 3)
  const os = new Uint8Array(total * 4)
  const poids = new Float32Array(total * 4)
  const uv = new Float32Array(total * 2)
  const cuit = new Float32Array(total * 3)
  const matiere = new Uint8Array(total)
  const numero = new Uint16Array(total)
  const matieres = Object.keys(teintes)
  const vues: string[] = []
  let debut = 0

  const pieces = maillages.map(({ name, geometry, material, userData: siennes, parent }): Piece => {
    // Une pièce à plusieurs matières arrive en plusieurs morceaux, et ce qui est noté sur elle reste sur le groupe qui les tient.
    const userData: Record<string, unknown> = { ...(parent?.type === 'Group' && !parent.userData.animations ? parent.userData : {}), ...siennes }
    const p = geometry.getAttribute('position')
    const n = geometry.getAttribute('normal')
    const j = geometry.getAttribute('skinIndex')
    const w = geometry.getAttribute('skinWeight')
    const t = geometry.getAttribute('uv')
    const c3 = geometry.getAttribute('_cuit')
    // « Charbon__Orange__peint » : un tissu charbon à l'endroit, orange à l'envers, et peint.
    const nomEntier = (material as THREE.Material).name
    const nomMatiere = nomEntier.split('__')[0]!
    const teinte = teintes[nomMatiere]
    if (!teinte) throw new Error(`Matière inconnue : ${nomMatiere}`)
    for (let i = 0; i < p.count; i++) {
      const k = debut + i
      position.set([p.getX(i), p.getY(i), p.getZ(i)], k * 3)
      normale.set([n.getX(i), n.getY(i), n.getZ(i)], k * 3)
      if (t) uv.set([t.getX(i), t.getY(i)], k * 2)
      // Sans rien de mesuré : à l'air, et comme le look l'entend.
      cuit.set(c3 ? [c3.getX(i), c3.getY(i), c3.getZ(i)] : [1, -1, 0], k * 3)
      for (let c = 0; c < 4; c++) os[k * 4 + c] = j.getComponent(i, c)
      const somme = w.getX(i) + w.getY(i) + w.getZ(i) + w.getW(i) || 1
      poids.set([w.getX(i) / somme, w.getY(i) / somme, w.getZ(i) / somme, w.getW(i) / somme], k * 4)
    }
    // Le numéro d'une pièce sert à tracer un trait là où elle en touche une autre. Les pièces marquées `meme` partagent le leur : un vêtement, ses manches.
    const nom = String(teinte.masse ?? userData.meme ?? name)
    if (!vues.includes(nom)) vues.push(nom)
    const rang = vues.indexOf(nom) + 1
    if (rang > 127) throw new Error('Trop de pièces')
    // Les cheveux forment une seule masse, à part des sourcils.
    const cheveux = teinte.trait === 'cheveux'
    matiere.fill(matieres.indexOf(nomMatiere), debut, debut + p.count)
    numero.fill((cheveux ? (name.startsWith('Sourcil') ? 3 : 1) : rang) + 256 * TRAITS[teinte.trait ?? trait], debut, debut + p.count)
    const triangles = Uint32Array.from(geometry.getIndex()!.array, (indice) => indice + debut)
    debut += p.count
    return { nom: name, formes: String(userData.formes ?? '').split('+').filter(Boolean), motif: userData.dessin === 1, couche: Number(userData.couche ?? 0), triangles, matiere: nomEntier, notes: userData }
  })

  const sommets = new THREE.BufferGeometry()
  sommets.setAttribute('position', new THREE.BufferAttribute(position, 3))
  sommets.setAttribute('normal', new THREE.BufferAttribute(normale, 3))
  sommets.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  sommets.setAttribute('cuit', new THREE.BufferAttribute(cuit, 3))
  sommets.setAttribute('skinIndex', new THREE.BufferAttribute(os, 4))
  sommets.setAttribute('skinWeight', new THREE.BufferAttribute(poids, 4))
  sommets.setAttribute('matiere', new THREE.BufferAttribute(matiere, 1))
  sommets.setAttribute('numero', new THREE.BufferAttribute(numero, 1))
  return { sommets, pieces }
}
