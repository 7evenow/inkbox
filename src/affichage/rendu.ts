import * as THREE from 'three'
import { enRadians } from '../commun/maths'
import type { Reglages } from '../reglages'
import type { Ville } from '../ville/elements'
import { construireDecor, construireGrillage } from './decor'
import { materiau, pleinEcran, type Uniformes } from './materiau'
import CIEL from './nuanceurs/ciel.frag.glsl?raw'
import COMPOSITION from './nuanceurs/composition.frag.glsl?raw'
import DECOR_ENCRE from './nuanceurs/decor-encre.frag.glsl?raw'
import DECOR from './nuanceurs/decor.frag.glsl?raw'
import DECOR_SOMMETS from './nuanceurs/decor.vert.glsl?raw'
import ECLAIR from './nuanceurs/eclair.glsl?raw'
import ENCRE from './nuanceurs/encre.glsl?raw'
import FONDU from './nuanceurs/fondu.glsl?raw'
import GRILLAGE from './nuanceurs/grillage.frag.glsl?raw'
import LIQUIDE from './nuanceurs/liquide.glsl?raw'
import LISSAGE from './nuanceurs/lissage.frag.glsl?raw'
import LUMIERE from './nuanceurs/lumiere.glsl?raw'
import PEINTURE from './nuanceurs/peinture.frag.glsl?raw'
import PEINTURE_SOMMETS from './nuanceurs/peinture.vert.glsl?raw'
import PERSO_ENCRE from './nuanceurs/perso-encre.frag.glsl?raw'
import PERSO from './nuanceurs/perso.frag.glsl?raw'
import PERSO_SOMMETS from './nuanceurs/perso.vert.glsl?raw'
import PLEIN_ECRAN from './nuanceurs/plein-ecran.vert.glsl?raw'
import { CarteOmbre } from './ombres'
import { AIR, enUnites, MATIERES, TONS } from './palette'
import { construirePeintures } from './peintures'
import { NOMBRE_TEINTES, type Perso, TEINTE_DES_YEUX, uniformesPerso } from './perso'

/** Hauteur d'écran pour laquelle les épaisseurs sont données. */
const HAUTEUR_DE_REFERENCE = 1080
/** Demi-épaisseur d'un trait, en pixels, à la hauteur de référence. */
const DEMI_TRAIT = 1.15
/** Les ombres nettes couvrent cette distance autour de lui. Elles se recentrent quand il s'est éloigné de tant de leur milieu. En mètres. */
const [OMBRES_NETTES, RECENTRER] = [72, 20]
/** L'ombre du perso couvre cette distance autour de lui : seul, et quand il y a quelqu'un d'autre. */
const [SEUL, ENTOURE] = [2.6, 15]
/** Une fois commencée, la brume cache toute la rue sur cette hauteur. En mètres. */
const EPAISSEUR_DE_LA_BRUME = 32
/** Ordre de dessin : les peintures se posent sur les murs, les motifs sur le perso, puis le ciel remplit ce qui reste. */
const ORDRE = { peinture: 1, motif: 2, ciel: 3, grillage: 4 }

/** Un objet se dessine deux fois : ses aplats de couleur, et les données de son trait. */
export interface DeuxPasses {
  aplats: THREE.Material
  encre: THREE.Material
}

/**
 * Dessine l'image en quatre temps : les données du trait (direction et numéro de chaque pièce),
 * les aplats de couleur, l'encre posée par-dessus, et un dernier lissage des bords.
 */
export class Rendu {
  private readonly webgl: THREE.WebGLRenderer
  private readonly scene = new THREE.Scene()
  private readonly sceneEncre = new THREE.Scene()
  private readonly sceneDecor = new THREE.Scene()
  private readonly scenePerso = new THREE.Scene()
  private readonly sceneTrait = new THREE.Scene()
  private readonly sceneFinale = new THREE.Scene()
  private readonly sansCamera = new THREE.Camera()

  private readonly couleur = new THREE.WebGLRenderTarget(1, 1, { samples: 4 })
  private readonly encre = new THREE.WebGLRenderTarget(1, 1, {
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
    depthTexture: new THREE.DepthTexture(1, 1, THREE.UnsignedIntType),
  })
  private readonly dessin = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false })
  /** Quelqu'un d'autre est tout près de lui : son ombre se dessine aussi. */
  entoure = false
  /** L'image d'un coup de grâce : sa force, de 0 à 1, lequel de ses dessins, et d'où partent ses traits, de 0 à 1 depuis le coin en bas à gauche. */
  readonly eclair = { force: 0, dessin: 0, x: 0.5, y: 0.5 }
  private readonly ombreDecor: CarteOmbre
  private readonly ombreLoin: CarteOmbre
  private readonly ombrePerso = new CarteOmbre(2048, SEUL, 20)
  /** Le milieu des ombres nettes, et celui de la ville. */
  private readonly centre = new THREE.Vector3()
  private readonly milieu = new THREE.Vector3()
  private readonly soleil = new THREE.Vector3()
  private readonly versMonde = new THREE.Matrix4()
  /** Taille d'un pixel, en part de l'image. */
  private readonly pixel = new THREE.Vector2()

  /** Valeurs partagées par tous les matériaux éclairés. */
  private readonly lumiere: Uniformes
  /** Les matériaux du décor, l'un pour les aplats, l'autre pour le trait. */
  private decor!: DeuxPasses
  private readonly trait: THREE.ShaderMaterial
  private readonly lissage: THREE.ShaderMaterial
  private readonly ciel: THREE.ShaderMaterial

  constructor(
    toile: HTMLCanvasElement,
    ville: Ville,
    private readonly perso: Perso,
    precision: 'haute' | 'legere' = 'haute',
  ) {
    this.webgl = new THREE.WebGLRenderer({ canvas: toile, antialias: false, stencil: false, powerPreference: 'high-performance' })
    this.webgl.autoClear = false
    this.webgl.setClearColor(0, 0)
    // Un téléphone peut vider la carte graphique : les ombres fixes sont alors à refaire.
    toile.addEventListener('webglcontextrestored', () => this.soleil.set(0, 0, 0))
    this.milieu.set(ville.depart.x, 0, ville.depart.z)

    const legere = precision === 'legere'
    this.ombreDecor = new CarteOmbre(legere ? 2048 : 4096, OMBRES_NETTES, 130)
    this.ombreLoin = new CarteOmbre(legere ? 1024 : 2048, 250, 400)

    this.lumiere = {
      uSoleil: { value: this.soleil },
      uTrame: { value: 1 },
      uPoints: { value: 8 },
      uVersDecor: { value: this.ombreDecor.versCarte },
      uVersLoin: { value: this.ombreLoin.versCarte },
      uVersPerso: { value: this.ombrePerso.versCarte },
      uOmbreDecor: { value: this.ombreDecor.texture },
      uOmbreLoin: { value: this.ombreLoin.texture },
      uOmbrePerso: { value: this.ombrePerso.texture },
    }
    const air = { uAir: { value: new THREE.Vector3(...enUnites(AIR)) } }

    this.ajouterLeDecor(ville, air)
    this.habiter(perso)

    this.ciel = materiau(PLEIN_ECRAN, [LUMIERE, CIEL], { ...this.lumiere, ...air, uVersMonde: { value: this.versMonde }, uTemps: { value: 0 } }, { depthWrite: false })
    const ciel = new THREE.Mesh(pleinEcran(), this.ciel)
    ciel.frustumCulled = false
    ciel.renderOrder = ORDRE.ciel
    this.scene.add(ciel)

    const pixel = { uPixel: { value: this.pixel } }
    this.trait = materiau(
      PLEIN_ECRAN,
      [ECLAIR, COMPOSITION],
      {
        ...pixel,
        ...air,
        uCouleur: { value: this.couleur.texture },
        uEncre: { value: this.encre.texture },
        uProfondeur: { value: this.encre.depthTexture },
        uPlans: { value: new THREE.Vector2() },
        uMaille: { value: 0.001 },
        uTrait: { value: 1 },
        uTraitPerso: { value: 1 },
        uGrain: { value: 1 },
        uVersMonde: { value: this.versMonde },
        uBrume: { value: new THREE.Vector2(ville.brume, ville.brume - EPAISSEUR_DE_LA_BRUME) },
        uHauteur: { value: 0 },
        uEclair: { value: new THREE.Vector4() },
      },
      A_PLAT,
    )
    this.lissage = materiau(PLEIN_ECRAN, LISSAGE, { ...pixel, uImage: { value: this.dessin.texture } }, A_PLAT)
    for (const [scene, matiere] of [[this.sceneTrait, this.trait], [this.sceneFinale, this.lissage]] as const) {
      const feuille = new THREE.Mesh(pleinEcran(), matiere)
      feuille.frustumCulled = false
      scene.add(feuille)
    }
  }

  /** `nettete` : pixels calculés par pixel de la page. */
  redimensionner(largeur: number, hauteur: number, nettete: number): void {
    this.webgl.setPixelRatio(nettete)
    this.webgl.setSize(largeur, hauteur, false)
    const { x, y } = this.webgl.getDrawingBufferSize(new THREE.Vector2())
    for (const cible of [this.couleur, this.encre, this.dessin]) cible.setSize(x, y)
    this.pixel.set(1 / x, 1 / y)
  }

  dessiner(oeil: THREE.PerspectiveCamera, reglages: Reglages, temps: number): void {
    const { webgl, lumiere } = this
    const trait = this.trait.uniforms
    const echelle = this.encre.height / HAUTEUR_DE_REFERENCE
    const { dessin } = reglages
    lumiere.uTrame!.value = dessin.trame
    lumiere.uPoints!.value = Math.max(4, dessin.points * echelle)
    trait.uTrait!.value = dessin.trait * DEMI_TRAIT * echelle
    trait.uTraitPerso!.value = dessin.traitPerso * DEMI_TRAIT * echelle
    trait.uGrain!.value = dessin.grain
    trait.uPlans!.value.set(oeil.near, oeil.far)
    trait.uMaille!.value = (2 * Math.tan(enRadians(oeil.fov / 2))) / this.encre.height
    this.ciel.uniforms.uTemps!.value = temps
    trait.uHauteur!.value = oeil.matrixWorld.elements[13]
    const { force, dessin: lequel, x, y } = this.eclair
    trait.uEclair!.value.set(x, y, force, lequel)
    // Pour le ciel et la brume : la direction de chaque pixel, sans la position de la caméra.
    this.versMonde.extractRotation(oeil.matrixWorld).multiply(oeil.projectionMatrixInverse)

    this.eclairer(dessin.soleil, dessin.hauteurSoleil)
    const { place } = this.perso
    this.ombrePerso.couvrir(this.entoure ? ENTOURE : SEUL)
    this.ombrePerso.rendre(webgl, this.scenePerso, CENTRE_PERSO.copy(place.position).setY(place.position.y + 0.85), this.soleil)

    webgl.setRenderTarget(this.encre)
    webgl.clear()
    webgl.render(this.sceneEncre, oeil)

    webgl.setRenderTarget(this.couleur)
    webgl.clear()
    webgl.render(this.scene, oeil)

    webgl.setRenderTarget(this.dessin)
    webgl.render(this.sceneTrait, this.sansCamera)

    webgl.setRenderTarget(null)
    webgl.render(this.sceneFinale, this.sansCamera)
  }

  /** Ajoute un objet, dessiné comme le décor si rien n'est précisé, avec une `ombre` s'il le demande. Renvoie de quoi changer sa forme, ou le cacher avec `null`. */
  ajouter({ aplats, encre, ombre = false }: DeuxPasses & { ombre?: boolean } = this.decor): (forme: THREE.BufferGeometry | null) => void {
    const objets = [
      { scene: this.scene, matiere: aplats },
      { scene: this.sceneEncre, matiere: encre },
      ...(ombre ? [{ scene: this.scenePerso, matiere: materiau(FORME_SEULE, RIEN, {}, OPTIONS_OMBRE) }] : []),
    ].map(({ scene, matiere }) => {
      const objet = new THREE.Mesh(new THREE.BufferGeometry(), matiere)
      objet.frustumCulled = false
      objet.visible = false
      scene.add(objet)
      return objet
    })
    return (forme) => {
      objets[0]!.geometry.dispose()
      for (const objet of objets) {
        objet.visible = forme !== null
        if (forme) objet.geometry = forme
      }
    }
  }

  /** Le décor ne bouge pas : son ombre n'est recalculée que si le soleil change de place, ou s'il s'en va plus loin. */
  private eclairer(direction: number, hauteur: number): void {
    const a = enRadians(direction)
    const h = enRadians(hauteur)
    const avant = SOLEIL_AVANT.copy(this.soleil)
    this.soleil.set(Math.sin(a) * Math.cos(h), Math.sin(h), Math.cos(a) * Math.cos(h))
    const change = avant.distanceToSquared(this.soleil) > 1e-10
    const { x, z } = this.perso.place.position
    if (!change && Math.max(Math.abs(x - this.centre.x), Math.abs(z - this.centre.z)) < RECENTRER) return
    this.centre.set(Math.round(x), 0, Math.round(z))
    this.ombreDecor.rendre(this.webgl, this.sceneDecor, this.centre, this.soleil)
    if (change) this.ombreLoin.rendre(this.webgl, this.sceneDecor, this.milieu, this.soleil)
  }

  private ajouterLeDecor(ville: Ville, air: Uniformes): void {
    const forme = construireDecor(ville.elements)
    const tons = {
      uClair: { value: MATIERES.map((matiere) => new THREE.Vector3(...enUnites(TONS[matiere].clair))) },
      uOmbre: { value: MATIERES.map((matiere) => new THREE.Vector3(...enUnites(TONS[matiere].ombre))) },
    }
    const poser = (scene: THREE.Scene, matiere: THREE.Material) => {
      const objet = new THREE.Mesh(forme, matiere)
      objet.frustumCulled = false
      scene.add(objet)
    }
    this.decor = {
      aplats: materiau(DECOR_SOMMETS, [LUMIERE, DECOR], { ...this.lumiere, ...tons, ...air }),
      encre: materiau(DECOR_SOMMETS, [ENCRE, DECOR_ENCRE]),
    }
    poser(this.scene, this.decor.aplats)
    poser(this.sceneEncre, this.decor.encre)
    poser(this.sceneDecor, materiau(DECOR_SOMMETS, RIEN, {}, OPTIONS_OMBRE))

    const { forme: formePeintures, image } = construirePeintures(ville.peintures)
    const peintures = new THREE.Mesh(
      formePeintures,
      materiau(PEINTURE_SOMMETS, [LUMIERE, PEINTURE], { ...this.lumiere, ...tons, uPlanche: { value: image } }, { ...TRANSPARENT, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 }),
    )
    peintures.renderOrder = ORDRE.peinture
    const grillage = new THREE.Mesh(construireGrillage(ville), materiau(DECOR_SOMMETS, GRILLAGE, tons, { ...TRANSPARENT, side: THREE.DoubleSide }))
    grillage.renderOrder = ORDRE.grillage
    for (const objet of [peintures, grillage]) {
      objet.frustumCulled = false
      this.scene.add(objet)
    }
  }

  /** Fait entrer quelqu'un dans la ville. Renvoie de quoi le cacher, ou l'alléger quand il est loin. */
  habiter(perso: Perso): (visible: boolean, leger?: boolean) => void {
    const { fondu } = perso
    const defines = { MATIERES: NOMBRE_TEINTES, ...(perso.mannequin && { MANNEQUIN: TEINTE_DES_YEUX }) }
    const uniformes = { ...this.lumiere, ...uniformesPerso, ...fondu }
    const aplats = materiau(PERSO_SOMMETS, [LUMIERE, FONDU, LIQUIDE, PERSO], uniformes, { defines, side: THREE.DoubleSide })
    // Un motif est posé sur une pièce : tiré vers la caméra pour ne pas s'y enfoncer.
    const uDecolle = { value: 0 }
    const aplatsMotifs = materiau(PERSO_SOMMETS, [LUMIERE, FONDU, LIQUIDE, PERSO], { ...uniformes, uDecolle }, {
      defines,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -3000,
    })
    const traits = materiau(PERSO_SOMMETS, [ENCRE, FONDU, PERSO_ENCRE], fondu, { defines, side: THREE.DoubleSide })
    const ombre = materiau(PERSO_SOMMETS, [FONDU, OMBRE_PERSO], fondu, { ...OPTIONS_OMBRE, defines, side: THREE.DoubleSide })

    const pleins = perso.objet(perso.pleins, aplats)
    const motifs = perso.objet(perso.motifs, aplatsMotifs)
    motifs.renderOrder = ORDRE.motif
    // Le deuxième porte plusieurs couches : tirés trop loin, ses motifs passeraient à travers celle du dessus.
    motifs.onBeforeRender = () => {
      const couches = perso.tenue.qui === 'deuxieme'
      aplatsMotifs.polygonOffset = !couches
      uDecolle.value = couches ? 0.006 : 0
    }
    const [trace, projete] = [perso.objet(perso.pleins, traits), perso.objet(perso.pleins, ombre)]
    this.scene.add(pleins, motifs)
    this.sceneEncre.add(trace)
    this.scenePerso.add(projete)
    return (visible, leger = false) => {
      for (const objet of [pleins, motifs, trace, projete]) objet.visible = visible
      for (const objet of [pleins, trace, projete]) objet.geometry = leger ? perso.legers : perso.pleins
    }
  }
}

const CENTRE_PERSO = new THREE.Vector3()
const SOLEIL_AVANT = new THREE.Vector3()

/** Pour les ombres, seule la distance compte : rien à colorier. */
const RIEN = 'out vec4 couleur; void main() { couleur = vec4(1.); }'
const FORME_SEULE = 'void main() { gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }'
const OMBRE_PERSO = 'in vec3 vPosition; out vec4 couleur; void main() { fondre(vPosition); couleur = vec4(1.); }'
const A_PLAT: THREE.ShaderMaterialParameters = { depthTest: false, depthWrite: false }
const TRANSPARENT: THREE.ShaderMaterialParameters = { transparent: true, depthWrite: false }
const OPTIONS_OMBRE: THREE.ShaderMaterialParameters = { polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 4 }
