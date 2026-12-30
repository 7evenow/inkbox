import * as THREE from 'three'
import { pleinEcran, type Uniformes } from '../materiau'
import type { Nuit } from '../nuit'
import { CarteOmbre } from '../ombres'
import PLEIN_ECRAN from '../nuanceurs/plein-ecran.vert.glsl?raw'
import { EFFETS } from './effets'
import APRES from './nuanceurs/apres.frag.glsl?raw'
import FLOU from './nuanceurs/flou.frag.glsl?raw'
import LOOK from './nuanceurs/heros.frag.glsl?raw'
import NET_FLOU from './nuanceurs/net-flou.frag.glsl?raw'
import NET_PRE from './nuanceurs/net-pre.frag.glsl?raw'

/** La carte d'ombre des persos, serrée sur celui qu'on suit : la moitié de sa largeur, en mètres. */
const AUTOUR = 3.2

/** Ce que le jeu a dessiné, et que le rendu reprend. */
export interface Images {
  /** L'image composée, sans son trait. */
  readonly composee: THREE.Texture
  readonly couleur: THREE.Texture
  readonly encre: THREE.Texture
  readonly profondeur: THREE.Texture
}

/** Ce qui change d'une image à l'autre. */
export interface Instant {
  oeil: THREE.PerspectiveCamera
  /** Les pieds de celui qu'on suit. */
  place: THREE.Vector3
  soleil: THREE.Vector3
  nuit: number
  dore: number
  temps: number
  pluie: number
  orage: number
  penombre: number
  /** Épaisseur du trait, 1 comme au départ. */
  trait: number
  textures: number
  /** Une scène se joue : la profondeur de champ peut agir. */
  scene: boolean
}

const cible = (): THREE.WebGLRenderTarget => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false })

// Sans les constantes que `materiau` donne au décor : SOL ou MUR y veulent dire autre chose.
const passe = (fragment: string, uniforms: Uniformes, defines: Record<string, number> = {}) =>
  new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: PLEIN_ECRAN, fragmentShader: fragment, uniforms, defines, depthTest: false, depthWrite: false })

/** Le rendu My Hero : il reprend l'image du jeu et la redessine, puis pose ses effets (voir effets.ts). */
export class Heros {
  private readonly feuille = new THREE.Mesh<THREE.BufferGeometry, THREE.Material>(pleinEcran())
  private readonly scene = new THREE.Scene()
  private readonly sansCamera = new THREE.Camera()
  private readonly image = cible()
  private readonly halos = Array.from({ length: 6 }, cible)
  private readonly debords = Array.from({ length: 4 }, cible)
  private readonly nets = Array.from({ length: 4 }, cible)
  private readonly persos = new CarteOmbre(2048, AUTOUR, 20)
  private readonly look: THREE.ShaderMaterial
  private readonly apres: THREE.ShaderMaterial
  private readonly flou: THREE.ShaderMaterial
  private readonly netPre: THREE.ShaderMaterial
  private readonly netFlou: THREE.ShaderMaterial
  private readonly U: Uniformes
  private readonly A: Uniformes
  private readonly milieu = new THREE.Vector3()
  /** La hauteur du sol sous la brume, suivie en douceur. */
  private sol = 0

  constructor(images: Images, soleil: THREE.Vector3, nuit: Nuit | null) {
    this.feuille.frustumCulled = false
    this.scene.add(this.feuille)
    const v = (valeur: unknown = 0): THREE.IUniform => ({ value: valeur })
    this.U = {
      uImage: v(images.composee), uCouleur: v(images.couleur), uEncre: v(images.encre), uProf: v(images.profondeur),
      uVP: v(new THREE.Matrix4()), uInvVP: v(new THREE.Matrix4()), uOeil: v(new THREE.Vector3()), uSoleil: v(soleil),
      uDroite: v(new THREE.Vector3()), uAvant: v(new THREE.Vector3()), uRes: v(new THREE.Vector2()), uPlans: v(new THREE.Vector2()),
      uCentre: v(new THREE.Vector3()), uTete: v(new THREE.Vector3()), uVersOmbreP: v(this.persos.versCarte), uOmbreP: v(this.persos.texture),
      uOmbreFlou: v(0.005 / (2 * AUTOUR)), uTemps: v(), uTrait: v(1), uEch: v(1), uMaille: v(0.001), uNuit: v(), uTextures: v(1),
      uPenombre: v(), uPluie: v(), uOrage: v(), uAO: v(), uAOForce: v(), uAOLarge: v(), uPBR: v(), uPBRForce: v(), uBruit: v(),
      uBruitForce: v(), uBruitTaille: v(1), uGI: v(), uGIForce: v(), uLeger: v(),
      ...(nuit && { uLampesJeu: v(nuit.partages.uLampes!.value), uCouleursJeu: v(nuit.partages.uCouleurs!.value), uVersJeu: v(nuit.partages.uVers!.value) }),
    }
    const { U } = this
    this.look = passe(LOOK, U, nuit ? { LAMPES_JEU: nuit.partages.uLampes!.value.length, LAMPES_FIXES: nuit.fixes } : {})
    this.A = {
      uImage: v(this.image.texture), uHalo1: v(this.halos[1]!.texture), uHalo2: v(this.halos[3]!.texture), uHalo3: v(this.halos[5]!.texture),
      uDebord1: v(this.debords[1]!.texture), uDebord2: v(this.debords[3]!.texture), uNet1: v(this.nets[0]!.texture), uNet2: v(this.nets[2]!.texture),
      uProf: U.uProf!, uInvVP: U.uInvVP!, uOeil: U.uOeil!, uPlans: U.uPlans!, uNuitApres: U.uNuit!, uTemps: U.uTemps!, uLeger: U.uLeger!,
      uDore: v(), uSol: v(), uFoyer: v(4), uTone: v(), uToneForce: v(), uToneSeuil: v(), uToneExpo: v(), uEtalonne: v(), uEtChaud: v(),
      uEtSatu: v(), uEtContr: v(), uDebord: v(), uDebordForce: v(), uBrume: v(), uBrumeDens: v(), uBrumeHaut: v(), uBrumeDe: v(),
      uNet: v(), uNetZone: v(),
    }
    this.apres = passe(APRES, this.A)
    this.flou = passe(FLOU, { uImage: v(null), uPas: v(new THREE.Vector2()), uTri: v() })
    this.netPre = passe(NET_PRE, { uImage: v(this.image.texture), uProf: U.uProf!, uPlans: U.uPlans!, uPas: v(new THREE.Vector2()), uFoyer: this.A.uFoyer!, uNetZone: this.A.uNetZone! })
    this.netFlou = passe(NET_FLOU, { uImage: v(null), uPas: v(new THREE.Vector2()) })
  }

  redimensionner(x: number, y: number): void {
    this.image.setSize(x, y)
    const reduire = (c: THREE.WebGLRenderTarget, part: number) => c.setSize(Math.ceil(x / part), Math.ceil(y / part))
    this.halos.forEach((c, i) => reduire(c, [4, 4, 12, 12, 32, 32][i]!))
    this.debords.forEach((c, i) => reduire(c, i < 2 ? 4 : 9))
    this.nets.forEach((c, i) => reduire(c, i < 2 ? 2 : 4))
    this.U.uRes!.value.set(x, y)
    this.U.uEch!.value = Math.max(1, y / 1000)
  }

  /** Les effets, tels que réglés dans effets.ts. */
  private regler(): void {
    const { U, A } = this
    const { occlusion, tone, etalonnage, bloom, brume, champ, pbr, bruit, rebond, leger } = EFFETS
    const mettre = (ou: Uniformes, valeurs: Record<string, number | boolean>) => {
      for (const [nom, valeur] of Object.entries(valeurs)) ou[nom]!.value = Number(valeur)
    }
    mettre(U, { uAO: occlusion.oui, uAOForce: occlusion.force, uAOLarge: occlusion.largeur, uPBR: pbr.oui, uPBRForce: pbr.force, uBruit: bruit.oui, uBruitForce: bruit.force, uBruitTaille: bruit.taille, uGI: rebond.oui, uGIForce: rebond.force, uLeger: leger })
    mettre(A, {
      uTone: tone.oui, uToneForce: tone.force, uToneSeuil: tone.seuil, uToneExpo: tone.exposition,
      uEtalonne: etalonnage.oui, uEtChaud: etalonnage.chaud, uEtSatu: etalonnage.couleur, uEtContr: etalonnage.contraste,
      uDebord: bloom.oui, uDebordForce: bloom.force, uBrume: brume.oui, uBrumeDens: brume.densite, uBrumeHaut: brume.hauteur, uBrumeDe: brume.depuis,
      uNetZone: champ.zone,
    })
  }

  /** Redessine l'image dans `sortie`. */
  dessiner(webgl: THREE.WebGLRenderer, instant: Instant, persos: THREE.Scene, sortie: THREE.WebGLRenderTarget): void {
    const { U, A } = this
    const { oeil, place } = instant
    this.regler()
    this.milieu.copy(place).setY(place.y + 0.85)
    this.persos.rendre(webgl, persos, this.milieu, instant.soleil)
    U.uVP!.value.multiplyMatrices(oeil.projectionMatrix, oeil.matrixWorldInverse)
    U.uInvVP!.value.copy(U.uVP!.value).invert()
    U.uOeil!.value.setFromMatrixPosition(oeil.matrixWorld)
    U.uDroite!.value.setFromMatrixColumn(oeil.matrixWorld, 0)
    oeil.getWorldDirection(U.uAvant!.value)
    U.uPlans!.value.set(oeil.near, oeil.far)
    U.uMaille!.value = (2 * Math.tan((oeil.fov * Math.PI) / 360)) / U.uRes!.value.y
    U.uCentre!.value.copy(place)
    U.uTete!.value.copy(place).y += 1.45
    for (const [nom, valeur] of Object.entries({ uTemps: instant.temps, uNuit: instant.nuit, uTrait: instant.trait, uTextures: instant.textures, uPenombre: instant.penombre, uPluie: instant.pluie, uOrage: instant.orage })) U[nom]!.value = valeur
    A.uDore!.value = instant.dore
    // La brume colle au sol où il se tient : d'un toit à la rue, elle glisse au lieu de sauter.
    this.sol = Math.abs(place.y - this.sol) > 12 ? place.y : this.sol + (place.y - this.sol) * 0.04
    A.uSol!.value = this.sol

    this.passer(webgl, this.look, this.image)
    this.halo(webgl)
    if (EFFETS.bloom.oui) this.deborder(webgl, EFFETS.bloom.etendue)
    const net = EFFETS.champ.oui && instant.scene
    A.uNet!.value = Number(net)
    if (net) {
      A.uFoyer!.value = U.uOeil!.value.distanceTo(this.milieu)
      this.flouter(webgl, EFFETS.champ.flou)
    }
    this.passer(webgl, this.apres, sortie)
  }

  private passer(webgl: THREE.WebGLRenderer, matiere: THREE.Material, vers: THREE.WebGLRenderTarget): void {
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
  private halo(webgl: THREE.WebGLRenderer): void {
    let de = this.image
    this.halos.forEach((vers, k) => {
      this.passeDeFlou(webgl, de, vers, 1.3, k === 0 ? 1 : 0, k % 2 === 1)
      de = vers
    })
  }

  /** Le débordement des vraies sources. Au-delà d'une étendue d'un tiers en plus, le halo large est flouté deux fois. */
  private deborder(webgl: THREE.WebGLRenderer, etendue: number): void {
    const ecart = 1.3 * Math.min(1.35, etendue)
    const passes: [number, number][] = [[-1, 0], [0, 1], [1, 2], [2, 3]]
    if (etendue > 1.35) passes.push([3, 2], [2, 3])
    passes.forEach(([de, vers], k) => this.passeDeFlou(webgl, de < 0 ? this.image : this.debords[de]!, this.debords[vers]!, ecart, k === 0 ? 2 : 0, k % 2 === 1))
  }

  /** Les deux images floues de la profondeur de champ : un peu, puis beaucoup. */
  private flouter(webgl: THREE.WebGLRenderer, force: number): void {
    const { nets, image } = this
    this.netPre.uniforms.uPas!.value.set(0.5 / image.width, 0.5 / image.height)
    this.passer(webgl, this.netPre, nets[0]!)
    const ecart = Math.min(2.2, 0.6 * this.U.uEch!.value * force)
    for (const [de, vers, x, y, mesure] of [[0, 1, 1, 0, 0], [1, 0, 0, 1, 0], [0, 2, 0, 0, 2], [2, 3, 1, 0, 2], [3, 2, 0, 1, 2]] as const) {
      this.netFlou.uniforms.uImage!.value = nets[de]!.texture
      this.netFlou.uniforms.uPas!.value.set((x * ecart) / nets[mesure]!.width, (y * ecart) / nets[mesure]!.height)
      this.passer(webgl, this.netFlou, nets[vers]!)
    }
  }
}
