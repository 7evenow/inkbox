import * as THREE from 'three'
import type { Eclats } from '../eclats'
import { DEFINES_DES_ECLATS } from '../eclats'
import { pleinEcran, type Uniformes } from '../materiau'
import type { Nuit } from '../nuit'
import { CarteOmbre } from '../ombres'
import { type Air, EFFETS } from './effets'
import { LampesPartagees } from './lampes'
import { Miroir, PIEDS, type Reflechi, type SolSous } from './miroir'
import CARREAUX from './nuanceurs/carreaux.frag.glsl?raw'
import ETIRER from './nuanceurs/etirer.frag.glsl?raw'
import FLAQUES from './nuanceurs/flaques.glsl?raw'
import FORMES from './nuanceurs/formes.frag.glsl?raw'
import ONDES from './nuanceurs/ondes.frag.glsl?raw'
import REFLETS from './nuanceurs/reflets.frag.glsl?raw'
import SITUATION from './nuanceurs/situation.frag.glsl?raw'
import { APRES, COMMUN, DOUCEUR, FLOU, GRAINS, GRAINS_SOMMETS, HEROS, NET_FLOU, NET_PRE, semer } from './partage.js'

/** La carte d'ombre de celui qu'on suit, serrée sur lui : la moitié de sa largeur, en mètres. Un point y vaut un millimètre. */
const AUTOUR = 1.1
/** Autant de têtes : le look met en forme les cheveux et les visages autour d'elles. */
export const TETES = 8
/** L'image est découpée en carreaux de tant de points : chacun ne compte que les lampes qui le touchent. */
const CARREAU = 16
/** Autant de particules au plus. */
const GRAINS_MAX = 3000

/** Les cartes d'ombre du soleil, et ce que chacune couvre : sa largeur et sa profondeur, en mètres. */
export interface VuesDuSoleil {
  readonly decor: CarteOmbre
  readonly moyen: CarteOmbre
  readonly loin: CarteOmbre
  readonly persos: CarteOmbre
}

/** Ce que le jeu a dessiné, et que le look éclaire. */
export interface Images {
  /** Au soleil, à l'ombre, la lumière des effets, et ce qu'est chaque point (voir `materiau.ts`). */
  readonly brut: readonly THREE.Texture[]
  /** La normale et le numéro, puis la forme. */
  readonly encre: readonly THREE.Texture[]
  readonly profondeur: THREE.Texture
}

/** Ce qui change d'une image à l'autre. */
export interface Instant {
  oeil: THREE.PerspectiveCamera
  /** Les pieds de celui qu'on suit, et le milieu de son corps. */
  place: THREE.Vector3
  hanches: THREE.Vector3
  /** Autour de qui l'ombre du soleil est la plus fine : les hanches de celui qu'on suit, ou de celui qu'une scène montre de plus près. */
  vedette: THREE.Vector3
  /** Les têtes de ceux qu'on voit. */
  tetes: readonly THREE.Vector3[]
  nuit: number
  dore: number
  temps: number
  /** Épaisseur du trait, 1 comme sur la page. */
  trait: number
  /** Le brouillard et les particules d'ici. */
  air: Air
  /** Une scène se joue : le flou y garde le réglage de la page. */
  scene: boolean
  pluie: number
  /** De combien le sol mouillé renvoie la rue. 0 : il est sec. */
  reflets: number
  /** Ceux qui s'y reflètent, et le sol sous leurs pieds. */
  reflechis: Iterable<Reflechi>
  sol?: SolSous
  penombre: number
  /** Le ciel d'un boss : sa force, et l'éclair du moment. */
  orage: number
  foudre: number
  eclair: { force: number; dessin: number; x: number; y: number; teinte: readonly [number, number, number] }
  /** Les anneaux d'air tordu : où, leur rayon, leur force. */
  ondes: readonly THREE.Vector4[]
}

const cible = (): THREE.WebGLRenderTarget => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false })
const SOMMETS = 'out vec2 vUv; void main() { vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }'

type Defines = Record<string, number | string>
// Sans les constantes que `materiau` donne au décor : SOL ou MUR y veulent dire autre chose.
const passe = (fragment: string, uniforms: Uniformes, defines: Defines = {}) =>
  new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: SOMMETS, fragmentShader: fragment, uniforms, defines, depthTest: false, depthWrite: false })

const v = (valeur: unknown = 0): THREE.IUniform => ({ value: valeur })
const mesures = ({ demi, recul }: CarteOmbre): THREE.IUniform => v(new THREE.Vector2(2 * demi, 2 * recul))

/** Sans lampe dans la ville : le look en attend au moins une, éteinte. */
const SANS_LAMPE = { LAMPES: 1, FIXES: 1, COTE: 1, VIVES: 1, CONES: 1 }
const lampesEteintes = (): Uniformes => ({
  uLampes: v([new THREE.Vector4()]), uTeintes: v([new THREE.Vector3()]), uVers: v([new THREE.Vector3(0, -1, 0)]), uVersLampe: v([new THREE.Matrix4()]),
  uOmbres: v(null), uOmbresVives: v(null), uDistO: v(null), uDistV: v(null), uVives: v([-1]), uProches: v([0]), uNombre: v(), uSimples: v([0]),
  uCones: v([new THREE.Vector4(0, 0, 0, 1)]), uConesTeinte: v([new THREE.Vector3()]), uConesVers: v([new THREE.Vector3(0, -1, 0)]), uNbCones: v(),
})

/**
 * Le rendu du jeu. Il reçoit les couleurs brutes de la ville et des persos, et fait toute la lumière, toutes les ombres et tous les effets,
 * avec le code et les valeurs de la page des looks (partage.js, effets.ts).
 */
export class Heros {
  private readonly feuille = new THREE.Mesh<THREE.BufferGeometry, THREE.Material>(pleinEcran())
  private readonly scene = new THREE.Scene()
  private readonly sansCamera = new THREE.Camera()
  /** Ce que le look lit : quatre images, comme sur la page. */
  private readonly rangees = new THREE.WebGLRenderTarget(1, 1, { count: 4, type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false })
  private readonly carreaux = new THREE.WebGLRenderTarget(1, 1, { format: THREE.RGIntegerFormat, type: THREE.UnsignedIntType, internalFormat: 'RG32UI', minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false })
  /** La lumière rebondie et les creux du décor, puis la brume : un point sur deux dans chaque sens. */
  private readonly douce = new THREE.WebGLRenderTarget(1, 1, { count: 2, type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false })
  private readonly voilee = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false })
  private readonly peinte = cible()
  private readonly situee = cible()
  /** La dernière image, quand l'air tordu doit encore passer dessus. */
  private readonly finie = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false })
  private readonly petite = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter })
  private readonly etiree = this.petite.clone()
  private readonly miroir = new Miroir()
  private readonly halos = Array.from({ length: 6 }, cible)
  private readonly debords = Array.from({ length: 4 }, cible)
  private readonly nets = Array.from({ length: 4 }, cible)
  private readonly serree = new CarteOmbre(2048, AUTOUR, 3)
  private readonly formes: THREE.ShaderMaterial
  /** Le look, en trois fois : le décor, les corps et les effets, puis le ciel. Ensemble, chaque point paierait pour les trois. */
  private looks: THREE.ShaderMaterial[]
  private readonly partage: THREE.ShaderMaterial
  private readonly douceur: THREE.ShaderMaterial
  private readonly voile: THREE.ShaderMaterial
  /** Le décor et la fin de l'image, quand cette lumière se calcule en petit, et quand elle se calcule en chaque point. */
  private readonly decors: readonly [petit: THREE.ShaderMaterial, plein: THREE.ShaderMaterial]
  private readonly fins: readonly [petit: THREE.ShaderMaterial, plein: THREE.ShaderMaterial]
  /** 0 : cette lumière se calcule en petit. 1 : en chaque point. */
  private finesse: 0 | 1 = 0
  private readonly situation: THREE.ShaderMaterial
  private readonly reflet: THREE.ShaderMaterial
  private readonly etirer: THREE.ShaderMaterial
  private apres: THREE.ShaderMaterial
  private readonly flou: THREE.ShaderMaterial
  private readonly netPre: THREE.ShaderMaterial
  private readonly netFlou: THREE.ShaderMaterial
  private readonly onde: THREE.ShaderMaterial
  private readonly grains: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>
  private readonly U: Uniformes
  private readonly S: Uniformes
  private readonly A: Uniformes
  private readonly G: Uniformes
  private readonly melee = new THREE.Vector3()
  /** La hauteur du sol sous la brume, suivie en douceur. */
  private sol = 0

  constructor(images: Images, private readonly soleil: THREE.Vector3, { decor, moyen, loin, persos }: VuesDuSoleil, private readonly nuit: Nuit | null, private readonly eclats: Eclats) {
    this.feuille.frustumCulled = false
    this.scene.add(this.feuille)
    const lampes = new LampesPartagees(nuit?.partages ?? lampesEteintes())
    const avecLampes = (fragment: string, uniformes: Uniformes, defines?: Defines) => lampes.brancher(passe(fragment, uniformes, defines))
    const [clair, ombre, lueur, nature] = images.brut.map((image) => v(image)) as [THREE.IUniform, THREE.IUniform, THREE.IUniform, THREE.IUniform]
    const [t0, t1, t2, t3] = this.rangees.textures
    const forme = v(images.encre[1])
    this.U = {
      uT0: v(t0), uT1: v(t1), uT2: v(t2), uT3: v(t3), uProf: v(images.profondeur), uLueur: lueur, uNature: nature, uForme: forme,
      uVP: v(new THREE.Matrix4()), uInvVP: v(new THREE.Matrix4()), uOeil: v(new THREE.Vector3()), uSoleil: v(soleil),
      uDroite: v(new THREE.Vector3()), uAvant: v(new THREE.Vector3()), uRes: v(new THREE.Vector2()), uPlans: v(new THREE.Vector2()),
      uCentre: v(new THREE.Vector3()), uTetes: v(Array.from({ length: TETES }, () => new THREE.Vector3())), uNbTetes: v(), uVersMelee: v(this.melee),
      uVersOmbreP: v(this.serree.versCarte), uOmbreP: v(this.serree.texture), uOmbreFlou: v(0.005 / (2 * AUTOUR)),
      uTemps: v(), uTrait: v(1), uEch: v(1), uMaille: v(0.001), uNuit: v(), uPenombre: v(), uSol: v(),
      uAO: v(), uAOForce: v(), uAOLarge: v(), uPBR: v(), uPBRForce: v(), uBruit: v(), uBruitForce: v(), uBruitTaille: v(1), uGI: v(), uGIForce: v(), uHabits: v(1),
      uOmbresLampe: v(), uFlaque: v(1), uDouces: v(), uDouceur: v(), uLeger: v(), uFenetres: v(),
      ...lampes.reste, uCarreaux: v(this.carreaux.texture),
    }
    const { U } = this
    const communs: Defines = { JEU: '', CARREAU, OMBRES_PAGE: '', TETES, ...(nuit?.defines ?? SANS_LAMPE) }
    const vues = { uVersDecor: v(decor.versCarte), uVersMoyen: v(moyen.versCarte), uVersLoin: v(loin.versCarte), uVersPersos: v(persos.versCarte), uOmbreDecor: v(decor.texture), uOmbreMoyen: v(moyen.texture), uOmbreLoin: v(loin.texture), uOmbrePersos: v(persos.texture), uDistDecor: v(decor.distances), uDistMoyen: v(moyen.distances), uDistPersos: v(persos.distances), uMesDecor: mesures(decor), uMesMoyen: mesures(moyen), uMesLoin: mesures(loin), uMesPersos: v(new THREE.Vector2()) }
    this.formes = avecLampes(FORMES, { ...U, ...vues, uClairs: clair, uOmbres_: ombre, uEncre: v(images.encre[0]) }, { CARREAU, ...nuit?.defines })
    this.partage = avecLampes(CARREAUX, U, communs)
    const look = (defines: Defines) => avecLampes(`${COMMUN}${HEROS}\nvoid main() { sortie = look(vUv); }`, { ...U, uDoux: v(this.douce.textures[0]), uDoux2: v(this.douce.textures[1]) }, { ...communs, ...defines })
    this.decors = [look({ PARTIE: 0, DOUX: '' }), look({ PARTIE: 0 })]
    this.looks = [this.decors[0], look({ PARTIE: 1 }), look({ PARTIE: 2 })]
    this.douceur = avecLampes(`${COMMUN}${HEROS}${DOUCEUR}`.replace('out vec4 sortie;', 'layout(location = 0) out highp vec4 sortie;'), U, communs)
    this.S = { ...U, uImage: v(this.peinte.texture), uBrume: v(new THREE.Vector2(-1e4, -1e5)), uOrage: v(new THREE.Vector3()), uEclair: v(new THREE.Vector4()), uTeinteEclair: v(new THREE.Vector3()), uPluie: v(), uReflets: v(), uRefletsDuSol: v(this.etiree.texture), ...eclats.uniformes }
    this.situation = avecLampes(`${COMMUN}${FLAQUES}${SITUATION}`, this.S, { ...communs, ...DEFINES_DES_ECLATS })
    const { cible: miroir, pieds } = this.miroir
    Object.assign(this.S, { uMiroir: v(miroir.texture), uMiroirProf: v(miroir.depthTexture), uPieds: v(pieds), uNbPieds: v() })
    this.reflet = avecLampes(`${COMMUN}${FLAQUES}${REFLETS}`, this.S, { ...communs, PIEDS })
    this.etirer = passe(ETIRER, { uImage: v(this.petite.texture), uPas: v() })

    this.A = {
      uImage: v(this.peinte.texture), uHalo1: v(this.halos[1]!.texture), uHalo2: v(this.halos[3]!.texture), uHalo3: v(this.halos[5]!.texture),
      uDebord1: v(this.debords[1]!.texture), uDebord2: v(this.debords[3]!.texture), uNet1: v(this.nets[0]!.texture), uNet2: v(this.nets[2]!.texture),
      uT0: U.uT0!, uProf: U.uProf!, uInvVP: U.uInvVP!, uOeil: U.uOeil!, uPlans: U.uPlans!, uRes: U.uRes!, uEch: U.uEch!, uNuitApres: U.uNuit!, uTemps: U.uTemps!, uLeger: U.uLeger!, uSol: U.uSol!,
      uCones: U.uCones!, uConesTeinte: U.uConesTeinte!, uConesVers: U.uConesVers!, uNbCones: U.uNbCones!,
      uMode: v(1), uRayonne: v(1), uDore: v(), uSombre: v(), uCielSombre: v(), uFoyer: v(4),
      uTone: v(), uToneForce: v(), uToneSeuil: v(), uToneExpo: v(), uEtalonne: v(), uEtChaud: v(), uEtSatu: v(), uEtContr: v(), uDebord: v(), uDebordForce: v(),
      uBrume: v(), uBrumeDens: v(), uBrumeBas: v(), uBrumeSommet: v(), uBrumePlafond: v(), uBrumeDe: v(), uBrumeLampe: v(), uNet: v(), uNetZone: v(), uNetDe: v(),
    }
    Object.assign(this.A, { uVoile: v(this.voilee.texture) })
    this.fins = [avecLampes(APRES, this.A, { ...communs, DOUX: '' }), avecLampes(APRES, this.A, communs)]
    this.apres = this.fins[0]
    this.voile = avecLampes(APRES, this.A, { ...communs, VOILE: '' })
    this.flou = passe(FLOU, { uImage: v(null), uPas: v(new THREE.Vector2()), uTri: v() })
    this.netPre = avecLampes(NET_PRE, { uImage: this.A.uImage!, uT0: U.uT0!, uProf: U.uProf!, uPlans: U.uPlans!, uPas: v(new THREE.Vector2()), uFoyer: this.A.uFoyer!, uNetZone: this.A.uNetZone!, uNetDe: this.A.uNetDe! }, communs)
    this.netFlou = passe(NET_FLOU, { uImage: v(null), uPas: v(new THREE.Vector2()) })
    this.onde = passe(ONDES, { uImage: v(this.finie.texture), uRes: U.uRes!, uOndes: v([new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()]), uNbOndes: v() })

    this.G = { uTemps: U.uTemps!, uNuit: U.uNuit!, uEch: U.uEch!, uRes: U.uRes!, uProf: U.uProf!, uCentre: U.uCentre!, uSol: U.uSol!, uCones: U.uCones!, uConesVers: U.uConesVers!, uNbCones: U.uNbCones!, uTaille: v(1), uPetales: v() }
    const semis = new THREE.BufferGeometry()
    semis.setAttribute('position', new THREE.BufferAttribute(new Float32Array(GRAINS_MAX * 3), 3))
    semis.setAttribute('graine', new THREE.BufferAttribute(semer(GRAINS_MAX), 4))
    this.grains = new THREE.Points(semis, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: GRAINS_SOMMETS, fragmentShader: GRAINS, uniforms: this.G, defines: communs, transparent: true, depthTest: false, depthWrite: false }))
    this.grains.frustumCulled = false
  }

  redimensionner(x: number, y: number): void {
    for (const c of [this.rangees, this.peinte, this.situee, this.finie]) c.setSize(x, y)
    this.carreaux.setSize(Math.ceil(x / CARREAU), Math.ceil(y / CARREAU))
    const reduire = (c: THREE.WebGLRenderTarget, part: number) => c.setSize(Math.ceil(x / part), Math.ceil(y / part))
    this.halos.forEach((c, i) => reduire(c, [4, 4, 12, 12, 32, 32][i]!))
    this.debords.forEach((c, i) => reduire(c, i < 2 ? 4 : 9))
    this.nets.forEach((c, i) => reduire(c, i < 2 ? 2 : 4))
    for (const cible of [this.petite, this.etiree, this.miroir.cible, this.douce, this.voilee]) reduire(cible, 2)
    // Le reflet s'allonge d'autant de points que l'image est grande.
    this.etirer.uniforms.uPas!.value = Math.max(1, this.etiree.height / 360) / this.etiree.height
    this.U.uRes!.value.set(x, y)
    this.U.uEch!.value = Math.max(1, y / 1000)
  }

  /** La lumière douce en petit, ou en chaque point. */
  affiner(finesse: 0 | 1): void {
    if (finesse === this.finesse) return
    this.finesse = finesse
    this.looks[0] = this.decors[finesse]
    this.apres = this.fins[finesse]
  }

  /** Les hauteurs où la rue se perd dans la brume, vue des toits. */
  seBrouiller(debut: number, fin: number): void {
    this.S.uBrume!.value.set(debut, fin)
  }

  /** Les effets, tels que réglés dans effets.ts, et le brouillard et les particules de ce moment. */
  private regler({ air, scene }: Instant): void {
    const { U, A, G } = this
    const { lampe, douces, occlusion, tone, etalonnage, bloom, brume, champ, grains, pbr, bruit, rebond, leger, habits } = EFFETS
    const mettre = (ou: Uniformes, valeurs: Record<string, number | boolean>) => {
      for (const [nom, valeur] of Object.entries(valeurs)) ou[nom]!.value = Number(valeur)
    }
    mettre(U, {
      uOmbresLampe: lampe.oui, uFlaque: lampe.flaque, uDouces: douces.oui, uDouceur: douces.douceur, uAO: occlusion.oui, uAOForce: occlusion.force, uAOLarge: occlusion.largeur,
      uPBR: pbr.oui, uPBRForce: pbr.force, uBruit: bruit.oui, uBruitForce: bruit.force, uBruitTaille: bruit.taille, uGI: rebond.oui, uGIForce: rebond.force, uLeger: leger, uHabits: habits.oui ? habits.force : 0,
    })
    mettre(A, {
      uTone: tone.oui, uToneForce: tone.force, uToneSeuil: tone.seuil, uToneExpo: tone.exposition, uEtalonne: etalonnage.oui, uEtChaud: etalonnage.chaud, uEtSatu: etalonnage.couleur, uEtContr: etalonnage.contraste,
      uDebord: bloom.oui, uDebordForce: bloom.force, uBrume: brume.oui && air.brume * brume.densite > 0.01, uBrumeDens: brume.densite * air.brume, uBrumeBas: brume.bas, uBrumeSommet: brume.sommet, uBrumePlafond: brume.plafond, uBrumeDe: brume.depuis, uBrumeLampe: brume.lampe * Math.min(1, air.brume * brume.densite),
      uNet: champ.oui, uNetZone: champ.zone, uNetDe: scene ? -1 : champ.loin,
    })
    mettre(G, { uTaille: grains.taille, uPetales: grains.petales * air.petales })
    this.grains.geometry.setDrawRange(0, grains.oui ? Math.min(GRAINS_MAX, Math.round(grains.nombre * air.grains)) : 0)
  }

  /** Compile ce qui ne sert qu'au premier gros coup : l'image s'arrêterait à ce moment-là. */
  chauffer(webgl: THREE.WebGLRenderer): void {
    this.passer(webgl, this.apres, this.finie)
    if (this.grains.geometry.drawRange.count > 0) webgl.render(this.grains, this.sansCamera)
    this.onde.uniforms.uNbOndes!.value = 0
    this.passer(webgl, this.onde, null)
  }

  /** Éclaire l'image et la pose à l'écran. `vivants` : ceux qui ont une ombre et qui bougent. */
  dessiner(webgl: THREE.WebGLRenderer, instant: Instant, vivants: THREE.Scene, persos: CarteOmbre): void {
    const { U, S, A } = this
    const { oeil, place, hanches, vedette, tetes, nuit, eclair, ondes } = instant
    this.regler(instant)
    // Sur celui qu'on suit, la grande ombre du visage et des habits vient de la lampe la plus forte, la nuit.
    this.melee.copy(this.soleil)
    if (this.nuit && nuit > 0) {
      const t = Math.min(1, Math.max(0, (nuit - 0.3) / 0.5)) * this.nuit.poids
      this.melee.lerp(this.nuit.dominante, t * t * (3 - 2 * t)).normalize()
    }
    this.serree.rendre(webgl, vivants, vedette, this.melee)
    this.formes.uniforms.uMesPersos!.value.set(2 * persos.demi, 2 * persos.recul)

    U.uVP!.value.multiplyMatrices(oeil.projectionMatrix, oeil.matrixWorldInverse)
    U.uInvVP!.value.copy(U.uVP!.value).invert()
    U.uOeil!.value.setFromMatrixPosition(oeil.matrixWorld)
    U.uDroite!.value.setFromMatrixColumn(oeil.matrixWorld, 0)
    oeil.getWorldDirection(U.uAvant!.value)
    U.uPlans!.value.set(oeil.near, oeil.far)
    U.uMaille!.value = (2 * Math.tan((oeil.fov * Math.PI) / 360)) / U.uRes!.value.y
    U.uCentre!.value.copy(place)
    U.uNbTetes!.value = Math.min(TETES, tetes.length)
    for (let i = 0; i < U.uNbTetes!.value; i++) U.uTetes!.value[i].copy(tetes[i])
    // La brume colle au sol où il se tient : d'un toit à la rue, elle glisse au lieu de sauter.
    this.sol = Math.abs(place.y - this.sol) > 12 ? place.y : this.sol + (place.y - this.sol) * 0.04
    if (Math.abs(place.y - this.sol) < 0.002) this.sol = place.y
    for (const [nom, valeur] of Object.entries({ uTemps: instant.temps, uNuit: nuit, uTrait: instant.trait, uPenombre: instant.penombre, uSol: this.sol })) U[nom]!.value = valeur
    A.uDore!.value = instant.dore

    if (U.uNombre!.value > 0) this.passer(webgl, this.partage, this.carreaux)
    // De jour, personne ne la remplit. Mais sans elle, après un changement de taille, le look ne se dessinerait plus : l'écran serait noir.
    else webgl.initRenderTarget(this.carreaux)
    this.passer(webgl, this.formes, this.rangees)
    if (this.finesse === 0) this.passer(webgl, this.douceur, this.douce)
    for (const look of this.looks) this.passer(webgl, look, this.peinte)

    // Ce qui dépend du moment et du lieu.
    const [debut] = S.uBrume!.value
    const agitee = instant.penombre > 0 || instant.orage > 0 || eclair.force > 0 || this.eclats.uniformes.uAllumes.value > 0 || (nuit > 0 && instant.pluie + instant.reflets > 0) || debut > -100
    let image = this.peinte
    if (agitee) {
      S.uImage!.value = image.texture
      S.uReflets!.value = instant.reflets
      S.uPluie!.value = instant.pluie
      S.uOrage!.value.set(instant.orage, instant.temps % 600, instant.foudre)
      S.uEclair!.value.set(eclair.x, eclair.y, eclair.force, eclair.dessin)
      S.uTeinteEclair!.value.set(...eclair.teinte)
      if (nuit > 0 && instant.reflets > 0) {
        this.miroir.rendre(webgl, instant.reflechis, oeil, instant.sol)
        S.uNbPieds!.value = this.miroir.nombre
        this.passer(webgl, this.reflet, this.petite)
        this.passer(webgl, this.etirer, this.etiree)
      }
      this.passer(webgl, this.situation, this.situee)
      image = this.situee
    }
    A.uImage!.value = image.texture
    this.halo(webgl, image)
    if (EFFETS.bloom.oui) this.deborder(webgl, image, EFFETS.bloom.etendue)
    if (EFFETS.champ.oui) {
      A.uFoyer!.value = U.uOeil!.value.distanceTo(hanches)
      this.flouter(webgl, EFFETS.champ.flou)
    }
    const sortie = ondes.length ? this.finie : null
    if (this.finesse === 0 && A.uBrume!.value) this.passer(webgl, this.voile, this.voilee)
    this.passer(webgl, this.apres, sortie)
    if (this.grains.geometry.drawRange.count > 0) webgl.render(this.grains, oeil)
    if (ondes.length) {
      const { uOndes, uNbOndes } = this.onde.uniforms
      ondes.forEach((onde, i) => uOndes!.value[i].copy(onde))
      uNbOndes!.value = ondes.length
      this.passer(webgl, this.onde, null)
    }
  }

  private passer(webgl: THREE.WebGLRenderer, matiere: THREE.Material, vers: THREE.WebGLRenderTarget | null): void {
    this.feuille.material = matiere
    webgl.setRenderTarget(vers)
    webgl.render(this.scene, this.sansCamera)
  }

  /** Un flou dans un sens d'une image vers une autre. `tri` : ce qu'on garde au passage. */
  private passeDeFlou(webgl: THREE.WebGLRenderer, de: THREE.WebGLRenderTarget, vers: THREE.WebGLRenderTarget, ecart: number, tri: number, enHauteur: boolean): void {
    const { uImage, uTri, uPas } = this.flou.uniforms
    uImage!.value = de.texture
    uTri!.value = tri
    uPas!.value.set(enHauteur ? 0 : ecart / vers.width, enHauteur ? ecart / vers.height : 0)
    this.passer(webgl, this.flou, vers)
  }

  /** Le halo autour de ce qui brille. */
  private halo(webgl: THREE.WebGLRenderer, image: THREE.WebGLRenderTarget): void {
    let de = image
    this.halos.forEach((vers, k) => {
      this.passeDeFlou(webgl, de, vers, 1.3, k === 0 ? 1 : 0, k % 2 === 1)
      de = vers
    })
  }

  /** Le débordement des vraies sources. Au-delà d'une étendue d'un tiers en plus, le halo large est flouté deux fois. */
  private deborder(webgl: THREE.WebGLRenderer, image: THREE.WebGLRenderTarget, etendue: number): void {
    const ecart = 1.3 * Math.min(1.35, etendue)
    const passes: [number, number][] = [[-1, 0], [0, 1], [1, 2], [2, 3]]
    if (etendue > 1.35) passes.push([3, 2], [2, 3])
    passes.forEach(([de, vers], k) => this.passeDeFlou(webgl, de < 0 ? image : this.debords[de]!, this.debords[vers]!, ecart, k === 0 ? 2 : 0, k % 2 === 1))
  }

  /** Les deux images floues de la profondeur de champ : un peu, puis beaucoup. */
  private flouter(webgl: THREE.WebGLRenderer, force: number): void {
    const { nets, peinte } = this
    this.netPre.uniforms.uPas!.value.set(0.5 / peinte.width, 0.5 / peinte.height)
    this.passer(webgl, this.netPre, nets[0]!)
    const ecart = Math.min(2.2, 0.6 * this.U.uEch!.value * force)
    for (const [de, vers, x, y, mesure] of [[0, 1, 1, 0, 0], [1, 0, 0, 1, 0], [0, 2, 0, 0, 2], [2, 3, 1, 0, 2], [3, 2, 0, 1, 2]] as const) {
      this.netFlou.uniforms.uImage!.value = nets[de]!.texture
      this.netFlou.uniforms.uPas!.value.set((x * ecart) / nets[mesure]!.width, (y * ecart) / nets[mesure]!.height)
      this.passer(webgl, this.netFlou, nets[vers]!)
    }
  }
}
