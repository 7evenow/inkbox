import * as THREE from 'three'
import { enRadians } from '../commun/maths'
import { averse, type Reglages } from '../reglages'
import type { Lampe } from '../ville/elements'
import { materiau, pleinEcran, type Uniformes } from './materiau'
import { DEFINES_DES_ECLATS } from './eclats'
import { EFFETS } from './heros/effets'
import ECLATS from './nuanceurs/eclats.glsl?raw'
import HALOS from './nuanceurs/halos.frag.glsl?raw'
import HASARD from './nuanceurs/hasard.glsl?raw'
import LAMPES from './nuanceurs/lampes.glsl?raw'
import LUEUR from './nuanceurs/lueur.frag.glsl?raw'
import NUIT from './nuanceurs/nuit.frag.glsl?raw'
import PLEIN_ECRAN from './nuanceurs/plein-ecran.vert.glsl?raw'
import REFLETS from './nuanceurs/reflets.frag.glsl?raw'
import { VERS_IMAGE } from './ombres'
import { Places } from './places'
import { enUnites, TONS } from './palette'

/** Finesse de l'ombre de chaque lampe, en pixels, et ouverture de ce qu'elle voit, en degrés. */
const [FINESSE, FINESSE_VIVE, OUVERTURE] = [512, 512, 142]
/** Autant de lampes autour du perso projettent son ombre. */
const VIVES = 3
/** Combien de lumière donne une image pleinement éclairée. */
const EXPOSITION = '1.35'
/** La brume de la nuit, en lumière. */
const AIR_NUIT = new THREE.Vector3(0.04, 0.026, 0.088)

const A_PLAT: THREE.ShaderMaterialParameters = { depthTest: false, depthWrite: false }

/** Pas plus de lampes allumées à la fois : celles qui comptent le plus, là où est l'œil. */
const ALLUMEES = 32

/** Autant de voitures éclairent devant elles. */
const PHARES = 5
/** De combien un phare est penché, sa portée en mètres, et sa force. */
const [PLONGE, PORTEE, FORCE] = [7, 26, 1.1]

/** Un phare allumé, et vers où il éclaire, en radians. */
export interface Phare {
  x: number
  y: number
  z: number
  cap: number
  allume: boolean
}

/** Ce que la composition a besoin de savoir de la nuit. */
export const DEFINES_DE_NUIT = { NUIT: '', EXPOSITION } as const

const planche = (largeur: number, hauteur: number): THREE.WebGLRenderTarget => {
  const profondeur = new THREE.DepthTexture(largeur, hauteur, THREE.UnsignedIntType)
  profondeur.compareFunction = THREE.LessEqualCompare
  profondeur.minFilter = profondeur.magFilter = THREE.LinearFilter
  return new THREE.WebGLRenderTarget(largeur, hauteur, { format: THREE.RedFormat, depthTexture: profondeur, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter })
}

const lumineuse = (options: THREE.RenderTargetOptions = {}): THREE.WebGLRenderTarget => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false, ...options })
/** Une petite image dont chaque point garde sa distance : elle se lit point par point. */
const petite = (): THREE.WebGLRenderTarget => lumineuse({ minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter })
/** De combien les halos et les reflets sont plus petits que l'image. */
const [PART_DES_HALOS, PART_DES_REFLETS] = [4, 2]

/**
 * La nuit : chaque lampe éclaire la rue, y projette des ombres, et brille dans la brume.
 * De jour, rien ici ne se calcule.
 */
export class Nuit {
  readonly eclairee = lumineuse()
  private readonly halos = petite()
  private readonly reflets = petite()
  private readonly lueurs = [lumineuse(), lumineuse(), lumineuse(), lumineuse()] as const
  private readonly cote: number
  private readonly ombres: THREE.WebGLRenderTarget
  private readonly vives = planche(FINESSE_VIVE * VIVES, FINESSE_VIVE)
  private readonly cameras: THREE.PerspectiveCamera[]
  private readonly choisies: number[] = Array.from({ length: VIVES }, () => -1)

  /** Ce que ses nuanceurs et la composition partagent. */
  readonly partages: Uniformes
  readonly defines: Record<string, string | number>
  private readonly eclairage: THREE.ShaderMaterial
  private readonly lueur: THREE.ShaderMaterial
  private readonly halo: THREE.ShaderMaterial
  private readonly reflet: THREE.ShaderMaterial
  private readonly scene = new THREE.Scene()
  private readonly feuille: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>
  private readonly sansCamera = new THREE.Camera()

  private readonly lampes: Lampe[]
  readonly fixes: number
  private readonly places: Places
  /** L'ombre de chaque place : à dessiner, dessinée avant que tout ce qui l'entoure soit chargé, ou finie. */
  private readonly etats: ('vide' | 'provisoire' | 'finie')[]

  constructor(fixes: readonly Lampe[], image: Uniformes) {
    this.places = new Places(fixes, ALLUMEES)
    this.fixes = this.places.lampes.length
    this.etats = this.places.lampes.map(() => 'vide')
    const eteint: Lampe = { x: 0, y: -100, z: 0, matiere: 'neonBlanc', force: FORCE, portee: 0, cap: 0, penche: PLONGE }
    const lampes = (this.lampes = [...this.places.lampes.map((n) => ({ ...fixes[n]! })), ...Array.from({ length: PHARES }, () => ({ ...eteint }))])
    this.cote = Math.ceil(Math.sqrt(this.fixes))
    this.ombres = planche(this.cote * FINESSE, this.cote * FINESSE)
    // Chaque ombre s'efface et se refait seule, sans toucher aux autres.
    this.ombres.scissorTest = true
    this.defines = { ...DEFINES_DE_NUIT, LAMPES: lampes.length, FIXES: this.fixes, COTE: this.cote, VIVES }
    const vers = lampes.map(({ cap, penche }) => {
      const [a, p] = [enRadians(cap), enRadians(penche)]
      return new THREE.Vector3(Math.sin(a) * Math.cos(p), -Math.sin(p), Math.cos(a) * Math.cos(p))
    })
    this.cameras = lampes.map(({ x, y, z, portee }, i) => {
      const camera = new THREE.PerspectiveCamera(i < this.fixes ? OUVERTURE : 100, 1, 0.12, portee || PORTEE)
      camera.position.set(x, y, z)
      camera.lookAt(camera.position.clone().add(vers[i]!))
      camera.updateMatrixWorld()
      return camera
    })
    this.partages = {
      uLampes: { value: lampes.map(({ x, y, z, portee }) => new THREE.Vector4(x, y, z, portee)) },
      uCouleurs: { value: lampes.map(({ matiere, force }) => new THREE.Vector3(...lineaire(matiere)).multiplyScalar(force)) },
      uVers: { value: vers },
      uBrumeNuit: { value: 1 },
      uAirNuit: { value: AIR_NUIT },
      uOeil: { value: new THREE.Vector3() },
      uNuit: { value: 0 },
      uVersEcran: { value: new THREE.Matrix4() },
      uTemps: { value: 0 },
      uPluie: { value: 1 },
      uSec: { value: 0 },
      uRefletsDuSol: { value: this.reflets.texture },
    }
    this.eclairage = materiau(
      PLEIN_ECRAN,
      [HASARD, LAMPES, ECLATS, NUIT],
      {
        ...image,
        ...this.partages,
        uNeons: { value: 1 },
        uPaliers: { value: 0.65 },
        uDouces: { value: 0 },
        uHalos: { value: this.halos.texture },
        uVersLampe: { value: this.cameras.map((camera) => VERS_IMAGE.clone().multiply(camera.projectionMatrix).multiply(camera.matrixWorldInverse)) },
        uOmbres: { value: this.ombres.depthTexture },
        uOmbresVives: { value: this.vives.depthTexture },
        uVives: { value: this.choisies },
        uProches: { value: this.lampes.map(() => 0) },
        uNombre: { value: 0 },
      },
      A_PLAT,
    )
    Object.assign(this.eclairage.defines, this.defines, DEFINES_DES_ECLATS)
    const { uProfondeur, uPlans, uVersMonde } = image as Record<'uProfondeur' | 'uPlans' | 'uVersMonde', THREE.IUniform>
    this.halo = materiau(PLEIN_ECRAN, [HASARD, LAMPES, HALOS], { ...this.partages, uProfondeur, uPlans, uVersMonde }, A_PLAT)
    this.reflet = materiau(PLEIN_ECRAN, [HASARD, LAMPES, REFLETS], { ...image, ...this.partages, uCouleur: { value: this.eclairee.texture } }, A_PLAT)
    for (const { defines } of [this.halo, this.reflet]) Object.assign(defines, this.defines)
    this.lueur = materiau(PLEIN_ECRAN, LUEUR, { uImage: { value: null }, uPas: { value: new THREE.Vector2() }, uSeuil: { value: 0 } }, A_PLAT)
    this.feuille = new THREE.Mesh(pleinEcran(), this.eclairage)
    this.feuille.frustumCulled = false
    this.scene.add(this.feuille)
  }

  /** L'éclat des néons : serré, puis large. */
  get eclats(): readonly [THREE.Texture, THREE.Texture] {
    return [this.lueurs[1].texture, this.lueurs[3].texture]
  }

  redimensionner(largeur: number, hauteur: number): void {
    this.eclairee.setSize(largeur, hauteur)
    const reduire = (cible: THREE.WebGLRenderTarget, part: number) => cible.setSize(Math.max(1, Math.round(largeur / part)), Math.max(1, Math.round(hauteur / part)))
    reduire(this.halos, PART_DES_HALOS)
    reduire(this.reflets, PART_DES_REFLETS)
    this.lueurs.forEach((cible, i) => reduire(cible, i < 2 ? 4 : 16))
  }

  /** La carte graphique a tout oublié : les ombres fixes sont à refaire. */
  oublier(): void {
    this.etats.fill('vide')
  }

  /** Les phares ont bougé avec leurs voitures. Les plus proches de l'œil éclairent. */
  suivre(tous: readonly Phare[], oeil: THREE.Vector3): void {
    const { uLampes } = this.partages
    const loin = ({ x, y, z }: Phare) => (x - oeil.x) ** 2 + (y - oeil.y) ** 2 + (z - oeil.z) ** 2
    const phares = tous.filter(({ allume }) => allume).sort((un, autre) => loin(un) - loin(autre))
    for (let k = 0; k < PHARES; k++) {
      const i = this.fixes + k
      const [phare, lampe] = [phares[k], this.lampes[i]!]
      lampe.portee = phare?.allume ? PORTEE : 0
      if (!phare?.allume) {
        uLampes!.value[i].w = 0
        continue
      }
      const { x, y, z } = phare
      Object.assign(lampe, { x, y, z })
      this.tourner(i, phare.cap, enRadians(PLONGE))
    }
  }

  /** La lampe d'une place a changé, ou bougé : elle éclaire par là. En radians. */
  private tourner(i: number, cap: number, penche: number): void {
    const { uLampes, uVers } = this.partages
    const [{ x, y, z, portee }, camera] = [this.lampes[i]!, this.cameras[i]!]
    uVers!.value[i].set(Math.sin(cap) * Math.cos(penche), -Math.sin(penche), Math.cos(cap) * Math.cos(penche))
    uLampes!.value[i].set(x, y, z, portee)
    camera.position.set(x, y, z)
    camera.lookAt(camera.position.clone().add(uVers!.value[i]))
    camera.updateMatrixWorld()
    this.eclairage.uniforms.uVersLampe!.value[i].copy(VERS_IMAGE).multiply(camera.projectionMatrix).multiply(camera.matrixWorldInverse)
  }

  /**
   * Donne les places aux lampes les plus utiles, là où est l'œil. Une lampe s'éteint et s'allume en douceur.
   * `charge` : tout ce qui est autour d'un point est-il déjà dans le décor ?
   */
  repartir(webgl: THREE.WebGLRenderer, decor: THREE.Scene, oeil: THREE.Vector3, duree: number, charge: (x: number, z: number, autour: number) => boolean): void {
    for (const i of this.places.avancer(oeil, duree, (i) => this.etats[i] !== 'vide')) {
      const lampe = this.places.fixes[this.places.lampes[i]!]!
      Object.assign(this.lampes[i]!, lampe)
      this.cameras[i]!.far = lampe.portee
      this.cameras[i]!.updateProjectionMatrix()
      this.tourner(i, enRadians(lampe.cap), enRadians(lampe.penche))
      this.etats[i] = 'vide'
    }
    this.places.allumage.forEach((allumage, i) => {
      const { matiere, force } = this.lampes[i]!
      this.partages.uCouleurs!.value[i].set(...lineaire(matiere)).multiplyScalar(force * allumage)
    })
    // Une seule ombre par image, sauf quand il arrive : elles se font alors toutes d'un coup.
    const presse = this.places.dUnCoup || this.etats.every((etat) => etat === 'vide')
    for (const [i, etat] of this.etats.entries()) {
      const { x, z, portee } = this.lampes[i]!
      if (etat === 'finie') continue
      const complet = charge(x, z, portee)
      if (etat === 'provisoire' && !complet) continue
      this.voir(webgl, this.ombres, decor, this.cameras[i]!, [i % this.cote, Math.floor(i / this.cote)], FINESSE)
      this.etats[i] = complet ? 'finie' : 'provisoire'
      if (!presse) return
    }
  }

  /** `vivants` : ceux qui bougent. */
  dessiner(webgl: THREE.WebGLRenderer, vivants: THREE.Scene, perso: THREE.Vector3, { ambiance }: Reglages, nuit: number, abri: number, heros: boolean): void {
    this.choisir(perso)
    webgl.setRenderTarget(this.vives)
    webgl.clear()
    this.choisies.forEach((n, k) => {
      if (n >= 0) this.voir(webgl, this.vives, vivants, this.cameras[n]!, [k, 0], FINESSE_VIVE)
    })

    this.partages.uNuit!.value = nuit
    this.partages.uBrumeNuit!.value = ambiance.brume
    this.eclairage.uniforms.uNeons!.value = ambiance.neons
    this.partages.uPluie!.value = averse(ambiance) * (1 - abri)
    this.partages.uSec!.value = ambiance.meteo
    this.passer(webgl, this.halo, this.halos)
    this.passer(webgl, this.eclairage, this.eclairee)
    this.eclairage.uniforms.uPaliers!.value = heros && EFFETS.paliers.oui ? EFFETS.paliers.force : 0.65
    this.eclairage.uniforms.uDouces!.value = Number(heros && EFFETS.douces.oui)
    if (ambiance.reflets > 0 && !ambiance.meteo) this.passer(webgl, this.reflet, this.reflets)

    let source = this.eclairee
    this.lueurs.forEach((cible, i) => {
      const { uImage, uPas, uSeuil } = this.lueur.uniforms
      uImage!.value = source.texture
      uSeuil!.value = i === 0 ? 0.75 : 0
      if (i % 2) uPas!.value.set(0, 1.6 / cible.height)
      else uPas!.value.set(1.6 / cible.width, 0)
      this.passer(webgl, this.lueur, cible)
      source = cible
    })
  }

  private passer(webgl: THREE.WebGLRenderer, matiere: THREE.ShaderMaterial, cible: THREE.WebGLRenderTarget): void {
    this.feuille.material = matiere
    webgl.setRenderTarget(cible)
    webgl.render(this.scene, this.sansCamera)
  }

  /** Dessine ce que voit une lampe dans sa case de la planche. */
  private voir(webgl: THREE.WebGLRenderer, cible: THREE.WebGLRenderTarget, scene: THREE.Scene, camera: THREE.PerspectiveCamera, [i, j]: readonly [number, number], taille: number): void {
    cible.viewport.set(i * taille, j * taille, taille, taille)
    cible.scissor.copy(cible.viewport)
    webgl.setRenderTarget(cible)
    if (cible.scissorTest) webgl.clear()
    webgl.render(scene, camera)
  }

  /** Seules comptent les lampes dont la lumière touche ce que voit la caméra. */
  trier(oeil: THREE.PerspectiveCamera): void {
    const { uProches, uNombre } = this.eclairage.uniforms
    CHAMP.setFromProjectionMatrix(VERS_L_ECRAN.multiplyMatrices(oeil.projectionMatrix, oeil.matrixWorldInverse))
    let nombre = 0
    this.lampes.forEach(({ x, y, z, portee }, i) => {
      if (portee <= 0 || (i < this.fixes && this.places.allumage[i] === 0)) return
      PORTEE_VUE.center.set(x, y, z)
      PORTEE_VUE.radius = portee
      if (CHAMP.intersectsSphere(PORTEE_VUE)) uProches!.value[nombre++] = i
    })
    uNombre!.value = nombre
  }

  /** Les lampes qui éclairent le plus le perso. */
  private choisir({ x, y, z }: THREE.Vector3): void {
    const notes = this.lampes.map((lampe, i) => {
      const loin = Math.hypot(lampe.x - x, lampe.y - y - 1, lampe.z - z)
      return { i, note: loin < lampe.portee ? (lampe.force * (this.places.allumage[i] ?? 1) * (1 - loin / lampe.portee) ** 2) / (4 + loin * loin) : 0 }
    })
    notes.sort((a, b) => b.note - a.note)
    for (let k = 0; k < VIVES; k++) this.choisies[k] = notes[k]?.note ? notes[k]!.i : -1
  }
}

const CHAMP = new THREE.Frustum()
const VERS_L_ECRAN = new THREE.Matrix4()
const PORTEE_VUE = new THREE.Sphere()

/** Une couleur de l'écran, en lumière. */
function lineaire(matiere: Lampe['matiere']): [number, number, number] {
  const [r, v, b] = enUnites(TONS[matiere].clair)
  return [r * r, v * v, b * b]
}
