import * as THREE from 'three'
import { enRadians } from '../commun/maths'
import { averse, type Reglages } from '../reglages'
import type { Peinture, Ville } from '../ville/elements'
import { Ambiance } from './ambiance'
import { DEFINES_DES_ECLATS, Eclats } from './eclats'
import { brise, EFFETS, HEURES } from './heros/effets'
import { Heros } from './heros/heros'
import { type DeuxPasses, Loge, OPTIONS_OMBRE, ORDRE, RIEN } from './loge'
import { materiau, pleinEcran, type Uniformes } from './materiau'
import { morceauDe, Morceaux } from './morceaux'
import CIEL from './nuanceurs/ciel.frag.glsl?raw'
import COMPOSITION from './nuanceurs/composition.frag.glsl?raw'
import DECOR_ENCRE from './nuanceurs/decor-encre.frag.glsl?raw'
import DECOR from './nuanceurs/decor.frag.glsl?raw'
import DECOR_SOMMETS from './nuanceurs/decor.vert.glsl?raw'
import ECLAIR from './nuanceurs/eclair.glsl?raw'
import ECLATS from './nuanceurs/eclats.glsl?raw'
import ENCRE from './nuanceurs/encre.glsl?raw'
import GRILLAGE from './nuanceurs/grillage.frag.glsl?raw'
import HASARD from './nuanceurs/hasard.glsl?raw'
import LAMPES from './nuanceurs/lampes.glsl?raw'
import LISSAGE from './nuanceurs/lissage.frag.glsl?raw'
import LUMIERE from './nuanceurs/lumiere.glsl?raw'
import MOUILLE from './nuanceurs/mouille.glsl?raw'
import PEINTURE from './nuanceurs/peinture.frag.glsl?raw'
import PEINTURE_SOMMETS from './nuanceurs/peinture.vert.glsl?raw'
import PLEIN_ECRAN from './nuanceurs/plein-ecran.vert.glsl?raw'
import TEXTURES from './nuanceurs/textures.glsl?raw'
import { DEFINES_DE_NUIT, Nuit, type Phare } from './nuit'
import { CarteOmbre } from './ombres'
import { AIR, enUnites, MATIERES, TONS } from './palette'
import { construirePeintures, enNeon } from './peintures'
import { texturesDuDecor } from './textures'
import { type Planche, Planches } from './planche'

/** Hauteur d'écran pour laquelle les épaisseurs sont données. */
const HAUTEUR_DE_REFERENCE = 1080
/** Demi-épaisseur d'un trait, en pixels, à la hauteur de référence. */
const DEMI_TRAIT = 1.15
/** Les ombres nettes couvrent cette distance autour de lui. Elles se recentrent quand il s'est éloigné de tant de leur milieu. En mètres. */
const [OMBRES_NETTES, RECENTRER] = [72, 20]
/** Pareil pour les ombres du lointain. */
const [OMBRES_DE_LOIN, RECENTRER_LOIN] = [250, 90]
/** L'ombre du perso couvre cette distance autour de lui : seul, et quand il y a quelqu'un d'autre. */
const [SEUL, ENTOURE] = [2.6, 15]
/** Une fois commencée, la brume cache toute la rue sur cette hauteur. En mètres. */
const EPAISSEUR_DE_LA_BRUME = 32

/** Un grand coup : l'image claque en noir et blanc. Sa force, de 0 à 1, lequel de ses dessins, et d'où partent ses traits, de 0 à 1 depuis le coin en bas à gauche. `teinte` : la couleur d'un trait sur deux. Sans rien, violette. */
export interface Eclair {
  force: number
  dessin: number
  x: number
  y: number
  readonly teinte?: readonly [number, number, number]
  /** De 0 à 1 : la ville plonge dans un bleu de nuit. Le perso et ce qui brille gardent leurs couleurs. */
  ombre?: number
}
const VIOLETTE = [0.65, 0.53, 0.98] as const
export const sansEclair = (): Eclair => ({ force: 0, dessin: 0, x: 0.5, y: 0.5 })

/** Celui que l'image suit. */
export interface Sujet {
  readonly place: THREE.Vector3
  /** Quelqu'un d'autre est tout près de lui : son ombre se dessine aussi. */
  readonly entoure: boolean
  readonly eclair: Eclair
}

/**
 * Dessine l'image en quatre temps : les données du trait (direction et numéro de chaque pièce),
 * les aplats de couleur, l'encre posée par-dessus, et un dernier lissage des bords.
 * La nuit, les lampes éclairent les aplats avant que l'encre s'y pose.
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
  /** Le rendu My Hero : sa sortie, lissée à la place de `dessin`. */
  private readonly peint = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false })
  private readonly ondes = [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()]
  private readonly ombreDecor: CarteOmbre
  private readonly ombreLoin: CarteOmbre
  private readonly ombrePerso = new CarteOmbre(2048, SEUL, 20)
  /** Le milieu des ombres nettes, et celui des ombres du lointain. */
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
  /** Les textures du décor, et si elles se voient : lues par les aplats comme par le trait. */
  private readonly textures: Uniformes = { uMatieres: { value: texturesDuDecor() }, uTextures: { value: 1 } }
  private morceaux!: Morceaux
  private readonly chargeAutour = (x: number, z: number, autour: number): boolean => this.morceaux.charge(x, z, autour)
  private readonly trait: THREE.ShaderMaterial
  private readonly lissage: THREE.ShaderMaterial
  private readonly ciel: THREE.ShaderMaterial
  private readonly ambiance: Ambiance
  /** Sans lampe dans la ville, il fait toujours jour. */
  private readonly nuit: Nuit | null
  private readonly traitDeNuit: THREE.ShaderMaterial | null
  private readonly feuilleDuTrait: THREE.Mesh<THREE.BufferGeometry, THREE.Material>
  private readonly heros: Heros
  /** Une scène se joue. */
  cinema = false
  private tempsVu = 0
  /** Les lumières brèves des effets, à l'instant de l'image. */
  readonly eclats = new Eclats()

  constructor(
    toile: HTMLCanvasElement,
    ville: Ville,
    precision: 'haute' | 'legere' = 'haute',
  ) {
    this.webgl = new THREE.WebGLRenderer({ canvas: toile, antialias: false, stencil: false, powerPreference: 'high-performance' })
    this.webgl.autoClear = false
    this.webgl.setClearColor(0, 0)
    // Un téléphone peut vider la carte graphique : les ombres fixes sont alors à refaire.
    toile.addEventListener('webglcontextrestored', () => {
      this.soleil.set(0, 0, 0)
      this.nuit?.oublier()
    })
    const legere = precision === 'legere'
    this.ombreDecor = new CarteOmbre(legere ? 2048 : 4096, OMBRES_NETTES, 130)
    this.ombreLoin = new CarteOmbre(legere ? 1024 : 2048, OMBRES_DE_LOIN, 400)

    this.ambiance = new Ambiance(ville.nuit)
    this.lumiere = {
      uNuit: { value: 0 },
      uSoleil: { value: this.soleil },
      uTrame: { value: 1 },
      uPoints: { value: 8 },
      uVersDecor: { value: this.ombreDecor.versCarte },
      uVersLoin: { value: this.ombreLoin.versCarte },
      uVersPerso: { value: this.ombrePerso.versCarte },
      uOmbreDecor: { value: this.ombreDecor.texture },
      uOmbreLoin: { value: this.ombreLoin.texture },
      uOmbrePerso: { value: this.ombrePerso.texture },
      uDouceur: { value: 0 },
      uFenetres: { value: 0 },
      uPortee: { value: 2.2 },
    }
    const air = { uAir: { value: new THREE.Vector3(...enUnites(AIR)) } }

    this.ajouterLeDecor(ville, air)

    this.ciel = materiau(PLEIN_ECRAN, [LUMIERE, CIEL], { ...this.lumiere, ...air, uVersMonde: { value: this.versMonde }, uTemps: { value: 0 } }, { depthWrite: false })
    Object.assign(this.ciel.defines, DEFINES_DE_NUIT)
    const ciel = new THREE.Mesh(pleinEcran(), this.ciel)
    ciel.frustumCulled = false
    ciel.renderOrder = ORDRE.ciel
    this.scene.add(ciel)

    const pixel = { uPixel: { value: this.pixel } }
    this.trait = materiau(
      PLEIN_ECRAN,
      [HASARD, ECLAIR, ECLATS, COMPOSITION],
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
        uTeinteEclair: { value: new THREE.Vector3() },
        uOmbre: { value: 0 },
        uOrage: { value: new THREE.Vector3() },
        ...this.eclats.uniformes,
      },
      A_PLAT,
    )
    Object.assign(this.trait.defines, DEFINES_DES_ECLATS)
    const { uEncre, uProfondeur, uPlans, uVersMonde } = this.trait.uniforms as Record<'uEncre' | 'uProfondeur' | 'uPlans' | 'uVersMonde', THREE.IUniform>
    this.nuit = ville.lampes?.length ? new Nuit(ville.lampes, { uCouleur: { value: this.couleur.texture }, uEncre, uProfondeur, uPlans, uVersMonde, ...this.eclats.uniformes }) : null
    this.traitDeNuit = this.nuit && materiau(
      PLEIN_ECRAN,
      [HASARD, LAMPES, ECLAIR, COMPOSITION.replace('//MOUILLE', MOUILLE)],
      {
        ...this.trait.uniforms,
        ...this.nuit.partages,
        uCouleur: { value: this.nuit.eclairee.texture },
        uLueur: { value: this.nuit.eclats[0] },
        uLueurLarge: { value: this.nuit.eclats[1] },
        uReflets: { value: 1 },
      },
      A_PLAT,
    )
    if (this.nuit && this.traitDeNuit) Object.assign(this.traitDeNuit.defines, this.nuit.defines)
    this.lissage = materiau(PLEIN_ECRAN, LISSAGE, { ...pixel, uImage: { value: this.dessin.texture }, uOndes: { value: this.ondes }, uNbOndes: { value: 0 } }, A_PLAT)
    const feuille = (scene: THREE.Scene, matiere: THREE.Material) => {
      const objet = new THREE.Mesh<THREE.BufferGeometry, THREE.Material>(pleinEcran(), matiere)
      objet.frustumCulled = false
      scene.add(objet)
      return objet
    }
    this.feuilleDuTrait = feuille(this.sceneTrait, this.trait)
    this.heros = new Heros({ composee: this.dessin.texture, couleur: this.couleur.texture, encre: this.encre.texture, profondeur: this.encre.depthTexture! }, this.soleil, this.nuit)
    feuille(this.sceneFinale, this.lissage)
  }

  /** `nettete` : pixels calculés par pixel de la page. */
  redimensionner(largeur: number, hauteur: number, nettete: number): void {
    this.webgl.setPixelRatio(nettete)
    this.webgl.setSize(largeur, hauteur, false)
    const { x, y } = this.webgl.getDrawingBufferSize(new THREE.Vector2())
    for (const cible of [this.couleur, this.encre, this.dessin, this.peint]) cible.setSize(x, y)
    this.nuit?.redimensionner(x, y)
    this.heros.redimensionner(x, y)
    this.pixel.set(1 / x, 1 / y)
  }

  /** Une place dans l'image, pour quelqu'un ou pour ses effets. */
  ouvrir(): Loge {
    const { scene: image, sceneEncre: encre, scenePerso: ombre, lumiere, decor, eclats } = this
    return new Loge({ image, encre, ombre, lumiere, decor, eclats, rendre: (materiau) => this.rendre(materiau) })
  }

  /**
   * Un matériau ne sert plus : il rend sa mémoire, sauf s'il est le dernier à garder un nuanceur compilé.
   * Sans lui, l'image s'arrêterait le temps de le refaire, quand ce perso revient.
   */
  private rendre(materiau: THREE.Material): void {
    const { programs } = this.webgl.properties.get(materiau) as { programs?: ReadonlyMap<string, { readonly usedTimes: number }> }
    const dernier = [...(programs?.values() ?? [])].some(({ usedTimes }) => usedTimes === 1)
    if (!dernier) materiau.dispose()
  }

  /** De 0, le jour, à 1, la nuit. */
  get nuitTombee(): number {
    return this.ambiance.nuit
  }

  /** Les phares des voitures, à l'instant de l'image. */
  phares: readonly Phare[] = []

  /** Ce qui abrite l'œil de la pluie : 0 à ciel ouvert, 1 sous un toit. */
  abri = 0
  /** Le ciel d'un combat de boss : sa force, et l'éclair du moment, de 0 à 1. */
  orage = 0
  eclair = 0

  /**
   * Dessine une fois tout ce qui existe, de nuit, avant que la partie commence : la carte graphique a alors tout reçu et tout compilé.
   * En cours de partie, après avoir ajouté quelque chose, l'heure ne change pas.
   * Sans ça, elle le ferait en entrant dans le quartier de nuit, et l'image s'arrêterait. L'image suivante efface celle-ci.
   */
  chauffer(oeil: THREE.PerspectiveCamera, sujet: Sujet, reglages: Reglages): void {
    OEIL.setFromMatrixPosition(oeil.matrixWorld)
    this.morceaux.suivre(OEIL.x, OEIL.z)
    if (!this.nuit) return
    const caches: { objet: THREE.Object3D; visible: boolean; frustumCulled: boolean }[] = []
    for (const scene of [this.scene, this.sceneEncre, this.scenePerso]) {
      scene.traverse((objet) => {
        const { visible, frustumCulled } = objet
        caches.push({ objet, visible, frustumCulled })
        Object.assign(objet, { visible: true, frustumCulled: false })
      })
    }
    const revenir = this.ambiance.sauter(true)
    this.dessiner(oeil, sujet, reglages, this.tempsVu)
    revenir()
    for (const { objet, visible, frustumCulled } of caches) Object.assign(objet, { visible, frustumCulled })
  }

  /**
   * Compile ce qui vient d'entrer dans l'image, sans l'arrêter. Résolu quand la carte graphique a fini.
   * Les nuanceurs dépendent de l'endroit où l'on dessine : on compile pour les mêmes que `dessiner`.
   */
  preparer(oeil: THREE.PerspectiveCamera): Promise<unknown> {
    this.webgl.setRenderTarget(this.couleur)
    const attentes = [this.scene, this.sceneEncre, this.scenePerso].map((scene) => this.webgl.compileAsync(scene, oeil))
    this.webgl.setRenderTarget(null)
    return Promise.all(attentes)
  }

  dessiner(oeil: THREE.PerspectiveCamera, { place, entoure, eclair }: Sujet, reglages: Reglages, temps: number): void {
    const { webgl, lumiere } = this
    const trait = this.trait.uniforms
    const echelle = this.encre.height / HAUTEUR_DE_REFERENCE
    const { dessin } = reglages
    lumiere.uTrame!.value = dessin.trame
    this.textures.uTextures!.value = dessin.textures
    lumiere.uPoints!.value = Math.max(4, dessin.points * echelle)
    trait.uTrait!.value = dessin.trait * DEMI_TRAIT * echelle
    trait.uTraitPerso!.value = dessin.traitPerso * DEMI_TRAIT * echelle
    trait.uGrain!.value = dessin.grain
    trait.uPlans!.value.set(oeil.near, oeil.far)
    trait.uMaille!.value = (2 * Math.tan(enRadians(oeil.fov / 2))) / this.encre.height
    this.ciel.uniforms.uTemps!.value = temps
    trait.uHauteur!.value = oeil.matrixWorld.elements[13]
    trait.uEclair!.value.set(eclair.x, eclair.y, eclair.force, eclair.dessin)
    trait.uTeinteEclair!.value.set(...(eclair.teinte ?? VIOLETTE))
    trait.uOmbre!.value = Math.max(eclair.ombre ?? 0, this.eclats.penombre)
    trait.uOrage!.value.set(this.orage, temps % 600, this.eclair)
    // Pour le ciel et la brume : la direction de chaque pixel, sans la position de la caméra.
    this.versMonde.extractRotation(oeil.matrixWorld).multiply(oeil.projectionMatrixInverse)

    const duree = Math.max(0, temps - this.tempsVu)
    this.ambiance.avancer(place, reglages, duree)
    this.tempsVu = temps
    const nuit = this.nuit ? this.ambiance.nuit : 0
    this.eclats.placer(OEIL.setFromMatrixPosition(oeil.matrixWorld))
    this.morceaux.suivre(OEIL.x, OEIL.z)
    lumiere.uNuit!.value = nuit

    const choisie = HEURES[reglages.ambiance.heure]
    this.eclairer(choisie?.soleil ?? dessin.soleil, choisie?.hauteur ?? dessin.hauteurSoleil, place)
    // Un grand coup claque dans ses propres dessins : ils passent tels quels.
    const heros = reglages.ambiance.rendu === 0 && eclair.force < 0.01
    brise.force = reglages.ambiance.rendu === 0 && EFFETS.vent.oui ? EFFETS.vent.force : 0
    this.lumiere.uDouceur!.value = reglages.ambiance.rendu === 0 && EFFETS.douces.oui ? EFFETS.douces.douceur : 0
    this.lumiere.uFenetres!.value = reglages.ambiance.rendu === 0 && EFFETS.fenetres.oui ? EFFETS.fenetres.force : 0
    this.lumiere.uPortee!.value = EFFETS.fenetres.portee
    this.ombrePerso.couvrir(entoure ? ENTOURE : SEUL)
    this.ombrePerso.rendre(webgl, this.scenePerso, CENTRE_PERSO.copy(place).setY(place.y + 0.85), this.soleil)

    webgl.setRenderTarget(this.encre)
    webgl.clear()
    webgl.render(this.sceneEncre, oeil)

    webgl.setRenderTarget(this.couleur)
    webgl.clear()
    webgl.render(this.scene, oeil)

    this.feuilleDuTrait.material = this.trait
    if (nuit > 0) this.tomber(nuit, oeil, place, reglages, temps, duree, heros)

    // Le rendu My Hero pose son propre trait sur l'image du jeu, prise sans le sien.
    if (heros) trait.uTrait!.value = trait.uTraitPerso!.value = 0
    webgl.setRenderTarget(this.dessin)
    webgl.render(this.sceneTrait, this.sansCamera)
    if (heros) {
      const pluie = nuit > 0 ? averse(reglages.ambiance) * (1 - this.abri) : 0
      this.heros.dessiner(webgl, {
        oeil, place, soleil: this.soleil, nuit, temps, pluie, orage: this.orage, scene: this.cinema,
        dore: (choisie?.dore ?? 0) * (1 - nuit), penombre: trait.uOmbre!.value, trait: dessin.traitPerso / 1.15, textures: dessin.textures,
      }, this.scenePerso, this.peint)
    }
    this.lissage.uniforms.uImage!.value = (heros ? this.peint : this.dessin).texture

    this.tordre(oeil)
    webgl.setRenderTarget(null)
    webgl.render(this.sceneFinale, this.sansCamera)
  }

  /** Place à l'écran les anneaux d'air tordu. */
  private tordre(oeil: THREE.PerspectiveCamera): void {
    let n = 0
    const demi = Math.tan(enRadians(oeil.fov / 2))
    for (const { x, y, z, rayon, force } of this.eclats.ondes) {
      const loin = -ONDE.set(x, y, z).applyMatrix4(oeil.matrixWorldInverse).z
      if (loin < 0.5 || n === this.ondes.length) continue
      ONDE.applyMatrix4(oeil.projectionMatrix)
      this.ondes[n++]!.set(ONDE.x * 0.5 + 0.5, ONDE.y * 0.5 + 0.5, rayon / (2 * demi * loin), force)
    }
    this.lissage.uniforms.uNbOndes!.value = n
  }

  /** La nuit : les lampes éclairent l'image, et la composition y ajoute la pluie et les reflets. */
  private tomber(nuit: number, oeil: THREE.PerspectiveCamera, place: THREE.Vector3, reglages: Reglages, temps: number, duree: number, heros: boolean): void {
    const [lampes, trait] = [this.nuit!, this.traitDeNuit!]
    lampes.repartir(this.webgl, this.sceneDecor, OEIL, duree, this.chargeAutour)
    lampes.suivre(this.phares, OEIL)
    lampes.trier(oeil)
    lampes.partages.uOeil!.value.setFromMatrixPosition(oeil.matrixWorld)
    lampes.partages.uVersEcran!.value.multiplyMatrices(oeil.projectionMatrix, oeil.matrixWorldInverse)
    lampes.partages.uTemps!.value = temps
    lampes.dessiner(this.webgl, this.scenePerso, place, reglages, nuit, this.abri, heros)
    trait.uniforms.uReflets!.value = reglages.ambiance.reflets
    this.feuilleDuTrait.material = trait
  }

  /** Le décor ne bouge pas : son ombre n'est recalculée que si le soleil change de place, ou s'il s'en va plus loin. */
  private eclairer(direction: number, hauteur: number, { x, z }: THREE.Vector3): void {
    const a = enRadians(direction)
    const h = enRadians(hauteur)
    const avant = SOLEIL_AVANT.copy(this.soleil)
    this.soleil.set(Math.sin(a) * Math.cos(h), Math.sin(h), Math.cos(a) * Math.cos(h))
    const change = avant.distanceToSquared(this.soleil) > 1e-10
    const refaire = (carte: CarteOmbre, milieu: THREE.Vector3, loin: number): boolean => {
      if (!change && Math.max(Math.abs(x - milieu.x), Math.abs(z - milieu.z)) < loin) return false
      milieu.set(Math.round(x), 0, Math.round(z))
      carte.rendre(this.webgl, this.sceneDecor, milieu, this.soleil)
      return true
    }
    // Jamais les deux dans la même image, sauf si le soleil change : le lointain peut attendre la suivante.
    if (refaire(this.ombreDecor, this.centre, RECENTRER) && !change) return
    refaire(this.ombreLoin, this.milieu, RECENTRER_LOIN)
  }

  private ajouterLeDecor(ville: Ville, air: Uniformes): void {
    const tons = {
      uClair: { value: MATIERES.map((matiere) => new THREE.Vector3(...enUnites(TONS[matiere].clair))) },
      uOmbre: { value: MATIERES.map((matiere) => new THREE.Vector3(...enUnites(TONS[matiere].ombre))) },
    }
    this.decor = {
      aplats: materiau(DECOR_SOMMETS, [LUMIERE, TEXTURES, DECOR], { ...this.lumiere, ...tons, ...air, ...this.textures }),
      encre: materiau(DECOR_SOMMETS, [TEXTURES, ENCRE, DECOR_ENCRE], this.textures),
    }
    this.morceaux = new Morceaux(
      {
        image: this.scene,
        encre: this.sceneEncre,
        ombre: this.sceneDecor,
        aplats: this.decor.aplats,
        trait: this.decor.encre,
        noir: materiau(DECOR_SOMMETS, RIEN, {}, OPTIONS_OMBRE),
        grillage: materiau(DECOR_SOMMETS, GRILLAGE, tons, { ...TRANSPARENT, side: THREE.DoubleSide }),
      },
      ville.elements,
    )

    const peindre = (peintures: Ville['peintures'], options: THREE.ShaderMaterialParameters = {}) => {
      const parMorceau = new Map<string, Peinture[]>()
      for (const peinture of peintures) {
        const cle = morceauDe(peinture).join(' ')
        parMorceau.set(cle, [...(parMorceau.get(cle) ?? []), peinture])
      }
      const planches = new Planches()
      const matieres = new Map<Planche, THREE.Material>()
      const matiereDe = (planche: Planche): THREE.Material => {
        const deja = matieres.get(planche)
        if (deja) return deja
        const image = new THREE.CanvasTexture(planche.toile)
        image.anisotropy = 8
        const matiere = materiau(PEINTURE_SOMMETS, [LUMIERE, PEINTURE], { ...this.lumiere, ...tons, uPlanche: { value: image } }, { ...TRANSPARENT, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4, ...options })
        matieres.set(planche, matiere)
        return matiere
      }
      for (const voisines of parMorceau.values()) {
        for (const [planche, forme] of construirePeintures(voisines, planches)) {
          const objet = new THREE.Mesh(forme, matiereDe(planche))
          objet.renderOrder = ORDRE.peinture
          this.scene.add(objet)
        }
      }
    }
    peindre(ville.peintures.filter((peinture) => !enNeon(peinture)))
    // Un mot en néon garde l'alpha au plus bas : c'est ce qui le fait briller la nuit.
    peindre(ville.peintures.filter(enNeon), { blending: THREE.CustomBlending, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor })
  }
}

const CENTRE_PERSO = new THREE.Vector3()
const OEIL = new THREE.Vector3()
const SOLEIL_AVANT = new THREE.Vector3()

const A_PLAT: THREE.ShaderMaterialParameters = { depthTest: false, depthWrite: false }
const TRANSPARENT: THREE.ShaderMaterialParameters = { transparent: true, depthWrite: false }
const ONDE = new THREE.Vector3()
