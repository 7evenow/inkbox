import * as THREE from 'three'
import { enRadians } from '../commun/maths'
import { averse, type Reglages } from '../reglages'
import type { Peinture, Ville } from '../ville/elements'
import { Ambiance } from './ambiance'
import { Eclats } from './eclats'
import type { Reflechi, SolSous } from './heros/miroir'
import { brise, EFFETS, appliquer, HEURES } from './heros/effets'
import { Heros, TETES } from './heros/heros'
import { type DeuxPasses, FORME_SEULE, Loge, OPTIONS_OMBRE, ORDRE, SANS_COULEUR } from './loge'
import { materiau, type Uniformes } from './materiau'
import { morceauDe, Morceaux } from './morceaux'
import DECOR_ENCRE from './nuanceurs/decor-encre.frag.glsl?raw'
import DECOR from './nuanceurs/decor.frag.glsl?raw'
import DECOR_SOMMETS from './nuanceurs/decor.vert.glsl?raw'
import ENCRE from './nuanceurs/encre.glsl?raw'
import GRILLAGE from './nuanceurs/grillage.frag.glsl?raw'
import LUMIERE from './nuanceurs/lumiere.glsl?raw'
import PEINTURE from './nuanceurs/peinture.frag.glsl?raw'
import PEINTURE_SOMMETS from './nuanceurs/peinture.vert.glsl?raw'
import TEXTURES from './nuanceurs/textures.glsl?raw'
import { Nuit, type Phare } from './nuit'
import { CarteOmbre } from './ombres'
import { enUnites, familleDeMatiere, MATIERES, TONS } from './palette'
import { construirePeintures, enNeon } from './peintures'
import type { Perso } from './perso'
import { texturesDuDecor } from './textures'
import { type Planche, Planches } from './planche'

/**
 * Les ombres du décor, vues du soleil : tout près de lui, douces et fines comme sur la page des looks ; dans le quartier ; puis au bout de la ville.
 * Ce que chacune couvre autour de lui, et de combien il s'en éloigne avant qu'elle se recentre. En mètres.
 */
const PRES = { demi: 18, recul: 90, recentrer: 5 }
const AUTOUR = { demi: 72, recul: 130, recentrer: 20 }
const LOIN = { demi: 250, recul: 400, recentrer: 90 }
/** Les ombres de ceux qui bougent couvrent cette distance autour de lui. */
const VIVANTS = { demi: 15, recul: 20 }
/** Du haut de la tête au milieu du corps. */
const HANCHES = 0.85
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
  readonly eclair: Eclair
  /** Une scène suit plusieurs persos, et `place` est entre eux. */
  readonly scene?: boolean
  /** Le sol sous les pieds de ceux que le sol mouillé reflète. Sans lui, leur place en tient lieu. */
  readonly sol?: SolSous
}

/**
 * Dessine l'image en deux temps : la ville et les persos donnent leurs couleurs brutes, leurs formes et leurs numéros,
 * puis le rendu My Hero (heros/heros.ts) fait toute la lumière, les ombres, le trait et les effets. C'est le seul rendu du jeu.
 */
export class Rendu {
  private readonly webgl: THREE.WebGLRenderer
  private readonly scene = new THREE.Scene()
  private readonly sceneEncre = new THREE.Scene()
  private readonly sceneDecor = new THREE.Scene()
  private readonly scenePerso = new THREE.Scene()

  /** Les couleurs au soleil et à l'ombre, la lumière des effets, et ce qu'est chaque point (voir `materiau.ts`). */
  private readonly brut = new THREE.WebGLRenderTarget(1, 1, { count: 4, type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter })
  /** La normale et le numéro de chaque pièce, puis sa forme. */
  private readonly encre = new THREE.WebGLRenderTarget(1, 1, {
    count: 2,
    type: THREE.HalfFloatType,
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
    depthTexture: new THREE.DepthTexture(1, 1, THREE.UnsignedIntType),
  })
  private readonly ondes = [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()]
  private readonly ombresDuDecor: readonly { readonly carte: CarteOmbre; readonly recentrer: number; readonly milieu: THREE.Vector3 }[]
  private readonly ombrePersos: CarteOmbre
  private readonly soleil = new THREE.Vector3()

  /** Valeurs partagées par tous les matériaux de la ville et des persos. */
  private readonly lumiere: Uniformes
  /** Les matériaux du décor, l'un pour les aplats, l'autre pour le trait. */
  private decor!: DeuxPasses
  private readonly noir = materiau(FORME_SEULE, SANS_COULEUR, {}, OPTIONS_OMBRE)
  /** Les textures du décor : lues par les aplats comme par le trait. */
  private readonly textures: Uniformes = { uMatieres: { value: texturesDuDecor() } }
  private morceaux!: Morceaux
  private readonly chargeAutour = (x: number, z: number, autour: number): boolean => this.morceaux.charge(x, z, autour)
  private readonly ambiance: Ambiance
  /** Sans lampe dans la ville, il fait toujours jour. */
  private readonly nuit: Nuit | null
  private readonly heros: Heros
  private readonly persos = new Set<Perso>()
  private readonly reflechis = new Set<Reflechi>()
  private readonly effets = new Set<THREE.Mesh>()
  private readonly tetes = Array.from({ length: TETES }, () => new THREE.Vector3())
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
    // Ceux qui bougent se dessinent une fois par ombre : ils ne prennent leur place qu'une fois par image, dans `dessiner`.
    this.scenePerso.matrixWorldAutoUpdate = false
    // Un téléphone peut vider la carte graphique : les ombres fixes sont alors à refaire.
    toile.addEventListener('webglcontextrestored', () => {
      this.soleil.set(0, 0, 0)
      this.nuit?.oublier()
      this.nuit?.installer(this.webgl)
    })
    const part = precision === 'legere' ? 2 : 1
    const cartes = ([[4096, PRES], [4096, AUTOUR], [2048, LOIN]] as const).map(([taille, { demi, recul, recentrer }]) => ({ carte: new CarteOmbre(taille / part, demi, recul), recentrer, milieu: new THREE.Vector3() }))
    this.ombresDuDecor = cartes
    this.ombrePersos = new CarteOmbre(4096 / part, VIVANTS.demi, VIVANTS.recul)

    this.ambiance = new Ambiance(ville.nuit)
    this.lumiere = { uNuit: { value: 0 }, uSoleil: { value: this.soleil }, uFenetres: { value: 0 }, uPortee: { value: 2.2 } }
    this.ajouterLeDecor(ville)
    this.nuit = ville.lampes?.length ? new Nuit(ville.lampes) : null
    this.nuit?.installer(this.webgl)
    const [decor, moyen, loin] = cartes.map(({ carte }) => carte) as [CarteOmbre, CarteOmbre, CarteOmbre]
    this.heros = new Heros({ brut: this.brut.textures, encre: this.encre.textures, profondeur: this.encre.depthTexture! }, this.soleil, { decor, moyen, loin, persos: this.ombrePersos }, this.nuit, this.eclats)
    this.heros.seBrouiller(ville.brume, ville.brume - EPAISSEUR_DE_LA_BRUME)
  }

  /** `nettete` : pixels calculés par pixel de la page. */
  redimensionner(largeur: number, hauteur: number, nettete: number): void {
    this.webgl.setPixelRatio(nettete)
    this.webgl.setSize(largeur, hauteur, false)
    const { x, y } = this.webgl.getDrawingBufferSize(new THREE.Vector2())
    for (const cible of [this.brut, this.encre]) cible.setSize(x, y)
    this.heros.redimensionner(x, y)
  }

  /** Une place dans l'image, pour quelqu'un ou pour ses effets. */
  ouvrir(): Loge {
    const { scene: image, sceneEncre: encre, scenePerso: ombre, lumiere, decor, eclats, persos, reflechis } = this
    return new Loge({ image, encre, ombre, lumiere, decor, noir: this.noir, effets: this.effets, eclats, persos, reflechis, preparer: (x, z) => this.morceaux.preparer(x, z), rendre: (materiau) => this.rendre(materiau) })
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
    // La carte graphique ne finit un nuanceur qu'à son premier triangle : un effet encore vide en dessine un, sans surface.
    const vides: [forme: THREE.BufferGeometry, combien: number, copies: number | null][] = []
    for (const { geometry: forme } of this.effets) {
      const copies = forme instanceof THREE.InstancedBufferGeometry ? forme.instanceCount : null
      if (forme.drawRange.count > 0 && copies !== 0) continue
      vides.push([forme, forme.drawRange.count, copies])
      if (forme.drawRange.count === 0) forme.setDrawRange(forme.drawRange.start, 3)
      if (copies === 0) (forme as THREE.InstancedBufferGeometry).instanceCount = 1
    }
    const revenir = this.ambiance.sauter(true)
    this.dessiner(oeil, sujet, reglages, this.tempsVu, true)
    for (const [forme, combien, copies] of vides.reverse()) {
      forme.setDrawRange(forme.drawRange.start, combien)
      if (copies !== null) (forme as THREE.InstancedBufferGeometry).instanceCount = copies
    }
    revenir()
    this.heros.chauffer(this.webgl)
    for (const { objet, visible, frustumCulled } of caches) Object.assign(objet, { visible, frustumCulled })
  }

  /**
   * Compile ce qui vient d'entrer dans l'image, sans l'arrêter. Résolu quand la carte graphique a fini.
   * Les nuanceurs dépendent de l'endroit où l'on dessine : on compile pour les mêmes que `dessiner`.
   */
  preparer(oeil: THREE.PerspectiveCamera): Promise<unknown> {
    this.webgl.setRenderTarget(this.brut)
    const attentes = [this.scene, this.sceneEncre, this.scenePerso].map((scene) => this.webgl.compileAsync(scene, oeil))
    this.webgl.setRenderTarget(null)
    return Promise.all(attentes)
  }

  dessiner(oeil: THREE.PerspectiveCamera, { place, eclair, scene = false, sol }: Sujet, reglages: Reglages, temps: number, tout = false): void {
    const { webgl, lumiere, ambiance } = this
    // Un effet vide ne se dessine pas, sauf au chargement, qui les prépare tous.
    for (const { geometry, layers } of this.effets) layers.mask = tout || (geometry.drawRange.count > 0 && geometry.attributes.position?.count !== 0) ? 1 : 0
    const { dessin } = reglages
    const duree = Math.max(0, temps - this.tempsVu)
    this.tempsVu = temps
    appliquer(reglages.ambiance)
    ambiance.avancer(place, reglages, duree)
    const nuit = this.nuit ? ambiance.nuit : 0
    this.eclats.placer(OEIL.setFromMatrixPosition(oeil.matrixWorld))
    this.morceaux.suivre(OEIL.x, OEIL.z)
    const choisie = HEURES[reglages.ambiance.heure]
    this.eclairer(choisie?.soleil ?? dessin.soleil, choisie?.hauteur ?? dessin.hauteurSoleil, place)
    lumiere.uNuit!.value = nuit
    lumiere.uFenetres!.value = EFFETS.fenetres.oui ? EFFETS.fenetres.force : 0
    lumiere.uPortee!.value = EFFETS.fenetres.portee
    brise.force = EFFETS.vent.oui ? EFFETS.vent.force : 0
    const hanches = HANCHES_ICI.copy(place).setY(place.y + HANCHES)
    this.scenePerso.updateMatrixWorld()
    this.ombrePersos.rendre(webgl, this.scenePerso, hanches, this.soleil)
    if (nuit > 0) {
      const lampes = this.nuit!
      lampes.repartir(webgl, this.sceneDecor, OEIL, duree, this.chargeAutour)
      lampes.suivre(this.phares, OEIL)
      lampes.trier(oeil)
      lampes.alleger(place, duree, dessin.enseignes === 0)
      lampes.projeter(webgl, this.scenePerso, place, duree)
    } else this.nuit?.eteindre()

    webgl.setRenderTarget(this.encre)
    webgl.clear()
    webgl.render(this.sceneEncre, oeil)
    webgl.setRenderTarget(this.brut)
    webgl.clear()
    // Là où rien ne se dessine, le ciel passe tout entier, et aucune lumière ne le cache.
    const gl = webgl.getContext() as WebGL2RenderingContext
    gl.clearBufferfv(gl.COLOR, 1, BLANC)
    gl.clearBufferfv(gl.COLOR, 2, SANS_LUEUR)
    webgl.render(this.scene, oeil)

    this.heros.affiner(dessin.douce === 0 ? 0 : 1)
    const pluie = averse(reglages.ambiance) * (1 - this.abri)
    this.heros.dessiner(webgl, {
      oeil, place, hanches, nuit, temps, pluie,
      vedette: scene ? this.vedette(oeil, hanches) : hanches,
      tetes: this.visages(),
      dore: (choisie?.dore ?? 0) * (1 - nuit),
      trait: dessin.contour,
      air: ambiance.air,
      scene,
      reflets: reglages.ambiance.meteo ? 0 : reglages.ambiance.reflets,
      reflechis: this.reflechis,
      sol,
      penombre: Math.max(eclair.ombre ?? 0, this.eclats.penombre),
      orage: this.orage,
      foudre: this.eclair,
      eclair: { ...eclair, teinte: eclair.teinte ?? VIOLETTE },
      ondes: this.tordre(oeil),
    }, this.scenePerso, this.ombrePersos)
  }

  /** Dans une scène, celui qu'on voit de plus près a l'ombre la plus fine. On n'en change que si un autre est nettement plus près. */
  private vedette(oeil: THREE.PerspectiveCamera, milieu: THREE.Vector3): THREE.Vector3 {
    CHAMP.setFromProjectionMatrix(VERS_L_ECRAN.multiplyMatrices(oeil.projectionMatrix, oeil.matrixWorldInverse))
    let [meilleur, proche] = [null as Perso | null, Infinity]
    for (const perso of this.persos) {
      if (!perso.visible || !perso.place.visible || !perso.tete) continue
      CORPS.center.setFromMatrixPosition(perso.tete.matrixWorld).y -= TETE_AUX_HANCHES
      if (!CHAMP.intersectsSphere(CORPS)) continue
      const loin = CORPS.center.distanceTo(OEIL) * (perso === this.suivi ? 0.7 : 1)
      if (loin < proche) [meilleur, proche] = [perso, loin]
    }
    this.suivi = meilleur
    if (!meilleur?.tete) return milieu
    VEDETTE.setFromMatrixPosition(meilleur.tete.matrixWorld).y -= TETE_AUX_HANCHES
    return VEDETTE
  }
  private suivi: Perso | null = null

  /** Les têtes les plus proches de l'œil, parmi ceux qu'on voit. */
  private visages(): readonly THREE.Vector3[] {
    const proches: { tete: THREE.Object3D; loin: number }[] = []
    for (const perso of this.persos) {
      if (!perso.visible || !perso.place.visible) continue
      const { tete } = perso
      if (!tete) continue
      const loin = TETE.setFromMatrixPosition(tete.matrixWorld).distanceToSquared(OEIL)
      if (loin < VISAGE_DE_LOIN ** 2) proches.push({ tete, loin })
    }
    proches.sort((un, autre) => un.loin - autre.loin).length = Math.min(proches.length, TETES)
    // L'os est à la base du crâne : le milieu de la tête est un peu plus haut.
    return proches.map(({ tete }, n) => this.tetes[n]!.setFromMatrixPosition(tete.matrixWorld).add(HAUT_DU_CRANE))
  }

  /** Place à l'écran les anneaux d'air tordu. */
  private tordre(oeil: THREE.PerspectiveCamera): readonly THREE.Vector4[] {
    let n = 0
    const demi = Math.tan(enRadians(oeil.fov / 2))
    for (const { x, y, z, rayon, force } of this.eclats.ondes) {
      const loin = -ONDE.set(x, y, z).applyMatrix4(oeil.matrixWorldInverse).z
      if (loin < 0.5 || n === this.ondes.length) continue
      ONDE.applyMatrix4(oeil.projectionMatrix)
      this.ondes[n++]!.set(ONDE.x * 0.5 + 0.5, ONDE.y * 0.5 + 0.5, rayon / (2 * demi * loin), force)
    }
    return this.ondes.slice(0, n)
  }

  /** Le décor ne bouge pas : son ombre n'est recalculée que si le soleil change de place, ou s'il s'en va plus loin. */
  private eclairer(direction: number, hauteur: number, { x, y, z }: THREE.Vector3): void {
    const a = enRadians(direction)
    const h = enRadians(hauteur)
    const avant = SOLEIL_AVANT.copy(this.soleil)
    this.soleil.set(Math.sin(a) * Math.cos(h), Math.sin(h), Math.cos(a) * Math.cos(h))
    const change = avant.distanceToSquared(this.soleil) > 1e-10
    for (const { carte, recentrer, milieu } of this.ombresDuDecor) {
      if (!change && Math.max(Math.abs(x - milieu.x), Math.abs(y - milieu.y), Math.abs(z - milieu.z)) < recentrer) continue
      milieu.set(Math.round(x), Math.round(y), Math.round(z))
      carte.rendre(this.webgl, this.sceneDecor, milieu, this.soleil)
      // Une seule par image, sauf si le soleil change : les autres peuvent attendre la suivante.
      if (!change) return
    }
  }

  private ajouterLeDecor(ville: Ville): void {
    const tons = {
      uClair: { value: MATIERES.map((matiere) => new THREE.Vector3(...enUnites(TONS[matiere].clair))) },
      uOmbre: { value: MATIERES.map((matiere) => new THREE.Vector3(...enUnites(TONS[matiere].ombre))) },
    }
    this.decor = {
      aplats: materiau(DECOR_SOMMETS, [LUMIERE, TEXTURES, DECOR], { ...this.lumiere, ...tons, ...this.textures, uFamille: { value: MATIERES.map(familleDeMatiere) } }),
      encre: materiau(DECOR_SOMMETS, [TEXTURES, ENCRE, DECOR_ENCRE], this.textures),
    }
    this.morceaux = new Morceaux(
      {
        image: this.scene,
        encre: this.sceneEncre,
        ombre: this.sceneDecor,
        aplats: this.decor.aplats,
        trait: this.decor.encre,
        noir: materiau(DECOR_SOMMETS, SANS_COULEUR, {}, OPTIONS_OMBRE),
        grillage: materiau(DECOR_SOMMETS, GRILLAGE, tons, { ...TRANSPARENT, side: THREE.DoubleSide }),
      },
      ville.elements,
    )

    const peindre = (peintures: Ville['peintures'], defines: Record<string, number> = {}) => {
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
        const matiere = materiau(PEINTURE_SOMMETS, [LUMIERE, PEINTURE], { ...this.lumiere, ...tons, uPlanche: { value: image } }, { ...TRANSPARENT, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 })
        Object.assign(matiere.defines, defines)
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
    // Un mot en néon s'allume la nuit.
    peindre(ville.peintures.filter(enNeon), { NEON: 1 })
  }
}

const HANCHES_ICI = new THREE.Vector3()
const OEIL = new THREE.Vector3()
const SOLEIL_AVANT = new THREE.Vector3()
const TETE = new THREE.Vector3()
const VEDETTE = new THREE.Vector3()
const CHAMP = new THREE.Frustum()
const VERS_L_ECRAN = new THREE.Matrix4()
const TETE_AUX_HANCHES = 0.55
/** Assez grand pour un corps entier. */
const CORPS = new THREE.Sphere(new THREE.Vector3(), 0.8)
const ONDE = new THREE.Vector3()
/** De l'os de la tête au milieu du crâne. En mètres. */
const HAUT_DU_CRANE = new THREE.Vector3(0, 0.1, 0)
/** Plus loin que ça, un visage n'est plus qu'un point. */
const VISAGE_DE_LOIN = 40
const [BLANC, SANS_LUEUR] = [new Float32Array([1, 1, 1, 1]), new Float32Array([0, 0, 0, 1])]
const TRANSPARENT: THREE.ShaderMaterialParameters = { transparent: true, depthWrite: false }
