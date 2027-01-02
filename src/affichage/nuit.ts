import * as THREE from 'three'
import { enRadians } from '../commun/maths'
import type { Lampe } from '../ville/elements'
import type { Uniformes } from './materiau'
import { VERS_IMAGE } from './ombres'
import { Places } from './places'
import { enUnites, TONS } from './palette'

/** Finesse de l'ombre de chaque lampe, en pixels, et ouverture de ce qu'elle voit, en degrés. */
const [FINESSE, FINESSE_VIVE, OUVERTURE] = [768, 1024, 142]
/** Autant de lampes autour du perso projettent son ombre. */
const VIVES = 3
/** La lumière d'une lampe suit la loi du réverbère de la page des looks. Sa portée y compte pour cette part : au-delà, elle ne se voit plus. */
const ECHELLE = 0.7
/** La force d'un lampadaire de la rue : celle du réverbère de la page. */
const PLEINE = 1.15
/** Autant de lampes se voient dans l'air, dans le brouillard : les plus proches qui éclairent vers le bas. */
export const CONES = 6
/** La portée du réverbère de la page, en mètres. */
const REVERBERE = 6.8
/** Penchée d'au moins tant, en degrés, une lampe fait un cône de lumière. */
const VERS_LE_BAS = 80

/** Autant d'enseignes autour du perso gardent une vraie lumière, aux ombres douces et fines. Celle des autres a des ombres simples. */
const VRAIES = 3
/** Une enseigne plus loin ne passe devant qu'en étant nettement plus près, et sa lumière change en tant de secondes. */
const [PLUS_PRES, CHANGER] = [0.8, 0.8]
/** Une enseigne éclaire devant elle, à sa couleur. Un lampadaire éclaire vers le bas. */
const estUneEnseigne = ({ matiere, penche }: Lampe): boolean => penche < VERS_LE_BAS && matiere !== 'neonBlanc'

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

const planche = (largeur: number, hauteur: number): THREE.WebGLRenderTarget => {
  const profondeur = new THREE.DepthTexture(largeur, hauteur, THREE.UnsignedIntType)
  profondeur.compareFunction = THREE.LessEqualCompare
  profondeur.minFilter = profondeur.magFilter = THREE.LinearFilter
  return new THREE.WebGLRenderTarget(largeur, hauteur, { format: THREE.RedFormat, type: THREE.HalfFloatType, depthTexture: profondeur, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter })
}

/**
 * Les lampes de la nuit : lesquelles éclairent, de quelle couleur, et ce que chacune voit, pour ses ombres.
 * Le look (heros/partage.js) en fait la lumière. De jour, rien ici ne se calcule.
 */
export class Nuit {
  private readonly cote: number
  private readonly ombres: THREE.WebGLRenderTarget
  private readonly vives = planche(FINESSE_VIVE * VIVES, FINESSE_VIVE)
  private readonly cameras: THREE.PerspectiveCamera[]
  private readonly choisies: number[] = Array.from({ length: VIVES }, () => -1)

  /** Ce que le look lit. */
  readonly partages: Uniformes
  readonly defines: Record<string, number>
  /** D'où vient la lumière la plus forte sur le perso, et de combien elle l'emporte sur la lune, de 0 à 1. */
  readonly dominante = new THREE.Vector3(0, 1, 0)
  poids = 0

  private readonly lampes: Lampe[]
  readonly fixes: number
  private readonly places: Places
  /** L'ombre de chaque place : à dessiner, dessinée avant que tout ce qui l'entoure soit chargé, ou finie. */
  private readonly etats: ('vide' | 'provisoire' | 'finie')[]

  constructor(fixes: readonly Lampe[]) {
    this.places = new Places(fixes, ALLUMEES)
    this.fixes = this.places.lampes.length
    this.etats = this.places.lampes.map(() => 'vide')
    const eteint: Lampe = { x: 0, y: -100, z: 0, matiere: 'neonBlanc', force: FORCE, portee: 0, cap: 0, penche: PLONGE }
    const lampes = (this.lampes = [...this.places.lampes.map((n) => ({ ...fixes[n]! })), ...Array.from({ length: PHARES }, () => ({ ...eteint }))])
    this.cote = Math.ceil(Math.sqrt(this.fixes))
    this.ombres = planche(this.cote * FINESSE, this.cote * FINESSE)
    // Chaque ombre s'efface et se refait seule, sans toucher aux autres.
    this.ombres.scissorTest = true
    this.defines = { LAMPES: lampes.length, FIXES: this.fixes, COTE: this.cote, VIVES, CONES }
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
      uLampes: { value: lampes.map(({ x, y, z, portee }) => new THREE.Vector4(x, y, z, portee * ECHELLE)) },
      uSimples: { value: lampes.map(() => 0) },
      uTeintes: { value: lampes.map((lampe) => new THREE.Vector3(...teinteDe(lampe))) },
      uVers: { value: vers },
      uVersLampe: { value: this.cameras.map((camera) => VERS_IMAGE.clone().multiply(camera.projectionMatrix).multiply(camera.matrixWorldInverse)) },
      uOmbres: { value: this.ombres.depthTexture },
      uOmbresVives: { value: this.vives.depthTexture },
      uDistO: { value: this.ombres.texture },
      uDistV: { value: this.vives.texture },
      uVives: { value: this.choisies },
      uProches: { value: this.lampes.map(() => 0) },
      uNombre: { value: 0 },
      uCones: { value: Array.from({ length: CONES }, () => new THREE.Vector4(0, 0, 0, 1)) },
      uConesTeinte: { value: Array.from({ length: CONES }, () => new THREE.Vector3()) },
      uConesVers: { value: Array.from({ length: CONES }, () => new THREE.Vector3(0, -1, 0)) },
      uNbCones: { value: 0 },
    }
  }

  /** Donne ses images à la carte graphique : le look les lit même de jour, avant que rien n'y soit dessiné. */
  installer(webgl: THREE.WebGLRenderer): void {
    for (const cible of [this.ombres, this.vives]) webgl.initRenderTarget(cible)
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
    uLampes!.value[i].set(x, y, z, portee * ECHELLE)
    camera.position.set(x, y, z)
    camera.lookAt(camera.position.clone().add(uVers!.value[i]))
    camera.updateMatrixWorld()
    this.partages.uVersLampe!.value[i].copy(VERS_IMAGE).multiply(camera.projectionMatrix).multiply(camera.matrixWorldInverse)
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
      this.partages.uTeintes!.value[i].set(...teinteDe(this.lampes[i]!)).multiplyScalar(allumage)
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

  /** L'ombre de ceux qui bougent, pour les lampes les plus proches de lui. */
  projeter(webgl: THREE.WebGLRenderer, vivants: THREE.Scene, perso: THREE.Vector3, duree: number): void {
    this.choisir(perso, duree)
    webgl.setRenderTarget(this.vives)
    webgl.clear()
    this.choisies.forEach((n, k) => {
      if (n >= 0) this.voir(webgl, this.vives, vivants, this.cameras[n]!, [k, 0], FINESSE_VIVE)
    })
  }

  /** Dessine ce que voit une lampe dans sa case de la planche. */
  private voir(webgl: THREE.WebGLRenderer, cible: THREE.WebGLRenderTarget, scene: THREE.Scene, camera: THREE.PerspectiveCamera, [i, j]: readonly [number, number], taille: number): void {
    cible.viewport.set(i * taille, j * taille, taille, taille)
    cible.scissor.copy(cible.viewport)
    webgl.setRenderTarget(cible)
    if (cible.scissorTest) webgl.clear()
    webgl.render(scene, camera)
  }

  /** Les enseignes les plus proches du perso gardent une vraie lumière. Elles en changent en douceur. `oui` : sinon, toutes l'ont. */
  alleger({ x, y, z }: THREE.Vector3, duree: number, oui: boolean): void {
    const simples = this.partages.uSimples!.value as number[]
    const notes: { i: number; loin: number }[] = []
    for (let i = 0; i < this.fixes; i++) {
      const lampe = this.lampes[i]!
      if (estUneEnseigne(lampe)) notes.push({ i, loin: Math.hypot(lampe.x - x, lampe.y - y, lampe.z - z) * (simples[i]! < 0.5 ? PLUS_PRES : 1) })
    }
    notes.sort((a, b) => a.loin - b.loin)
    const vraies = new Set(notes.slice(0, VRAIES).map(({ i }) => i))
    for (let i = 0; i < this.fixes; i++) {
      const vers = oui && estUneEnseigne(this.lampes[i]!) && !vraies.has(i) ? 1 : 0
      // Une place qui vient de changer de lampe est encore éteinte : elle prend tout de suite sa lumière.
      const pas = this.places.dUnCoup || this.places.allumage[i] === 0 ? 1 : duree / CHANGER
      simples[i] = vers > simples[i]! ? Math.min(vers, simples[i]! + pas) : Math.max(vers, simples[i]! - pas)
    }
  }

  /** Il fait jour : plus aucune lampe ne compte. */
  eteindre(): void {
    this.partages.uNombre!.value = this.partages.uNbCones!.value = 0
  }

  /** Seules comptent les lampes dont la lumière touche ce que voit la caméra. */
  trier(oeil: THREE.PerspectiveCamera): void {
    const { uProches, uNombre, uTeintes, uVers, uCones, uConesTeinte, uConesVers, uNbCones } = this.partages
    CHAMP.setFromProjectionMatrix(VERS_L_ECRAN.multiplyMatrices(oeil.projectionMatrix, oeil.matrixWorldInverse))
    let nombre = 0
    this.lampes.forEach(({ x, y, z, portee }, i) => {
      if (portee <= 0 || (i < this.fixes && this.places.allumage[i] === 0)) return
      PORTEE_VUE.center.set(x, y, z)
      PORTEE_VUE.radius = portee
      if (CHAMP.intersectsSphere(PORTEE_VUE)) uProches!.value[nombre++] = i
    })
    uNombre!.value = nombre
    // Dans le brouillard, seules les plus proches de l'œil se voient.
    OEIL.setFromMatrixPosition(oeil.matrixWorld)
    const loin = (i: number): number => OEIL.distanceToSquared(ICI.copy(this.lampes[i]! as unknown as THREE.Vector3))
    const cones = (uProches!.value as number[]).slice(0, nombre).filter((i) => i < this.fixes && this.lampes[i]!.penche >= VERS_LE_BAS)
    cones.sort((a, b) => loin(a) - loin(b)).length = Math.min(cones.length, CONES)
    cones.forEach((i, k) => {
      const { x, y, z, portee } = this.lampes[i]!
      uCones!.value[k].set(x, y, z, (portee * ECHELLE) / REVERBERE)
      uConesTeinte!.value[k].copy(uTeintes!.value[i])
      uConesVers!.value[k].copy(uVers!.value[i])
    })
    uNbCones!.value = cones.length
  }

  /** Les lampes qui éclairent le plus le perso. La plus forte donne le sens de la grande ombre sur son visage et ses habits : elle glisse de l'une à l'autre. */
  private choisir({ x, y, z }: THREE.Vector3, duree: number): void {
    const { uVers } = this.partages
    const notes = this.lampes.map((lampe, i) => {
      const portee = lampe.portee * ECHELLE
      ICI.set(lampe.x - x, lampe.y - y - 1, lampe.z - z)
      const loin = ICI.length()
      if (loin >= portee) return { i, note: 0 }
      const sens = -ICI.dot(uVers!.value[i]) / loin
      const devant = i < this.fixes ? doux(-0.25, 0.45, sens) : doux(0.8, 0.94, sens)
      return { i, note: Math.min(1, lampe.force / PLEINE) * (this.places.allumage[i] ?? 1) * doux(-0.02, 0.62, 1 - loin / portee) * devant + 1e-4 * (1 - loin / portee) }
    })
    notes.sort((a, b) => b.note - a.note)
    for (let k = 0; k < VIVES; k++) this.choisies[k] = notes[k]?.note ? notes[k]!.i : -1
    const forte = notes[0]
    const suit = 1 - Math.exp(-duree * 6)
    if (forte && forte.note > 0.02) {
      const lampe = this.lampes[forte.i]!
      ICI.set(lampe.x - x, lampe.y - y - 1, lampe.z - z).normalize()
      this.dominante.lerp(ICI, this.poids < 0.02 ? 1 : suit).normalize()
    }
    this.poids += (doux(0.02, 0.35, forte?.note ?? 0) - this.poids) * (this.neuve ? 1 : suit)
    this.neuve = false
  }

  private neuve = true
}

const doux = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
const OEIL = new THREE.Vector3()
const ICI = new THREE.Vector3()
const CHAMP = new THREE.Frustum()
const VERS_L_ECRAN = new THREE.Matrix4()
const PORTEE_VUE = new THREE.Sphere()

/** L'orangé du réverbère de la page des looks : la couleur de tous les lampadaires. */
const LAMPADAIRE = [1, 0.72, 0.42] as const

/** La couleur d'une lampe à l'écran, et sa force dedans. */
function teinteDe({ matiere, force }: Lampe): [number, number, number] {
  const [r, v, b] = matiere === 'neonBlanc' ? LAMPADAIRE : enUnites(TONS[matiere].clair)
  const f = Math.min(1.05, force / PLEINE)
  return [r * f, v * f, b * f]
}
