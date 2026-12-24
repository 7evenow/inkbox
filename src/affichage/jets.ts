import * as THREE from 'three'
import { palier } from '../commun/maths'
import type { Evenement } from '../simulation/jeu'
import type { Terrain } from '../simulation/terrain'
import { enrober, enTravers, trianglesDeFils } from './fils'
import type { Gouttes } from './gouttes'
import type { Manches } from './manches'
import { peindreEnLiquide, uniformesLiquides } from './masse'
import type { Perso } from './perso'
import type { Rendu } from './rendu'
import { Ruban } from './ruban'
import type { Vue } from './vue'

/** Chaque jet est fait de points lancés l'un après l'autre : leur nombre, et le temps entre deux, en secondes. */
const [POINTS, ECART] = [26, 0.024]
const DUREE = POINTS * ECART
/** L'encre quitte sa paume à cette vitesse, garde cette part de la sienne, puis retombe. */
const [JAILLIT, EMPORTE, PESANTEUR] = [7, 0.78, 7]
/** De combien le jet part vers le bas, et non dans l'axe de son bras. De 0 à 1. */
const VERS_LE_BAS = 0.62
/** Ils se balancent d'autant d'un côté à l'autre. */
const ONDULE = 0.2
/** La largeur du jet, à sa paume puis au bout, en largeurs de ruban. */
const [ETROIT, LARGE] = [0.22, 1.25]
/** Les fils qui s'enroulent autour : leur épaisseur, leur place, leur sens, et combien ils s'écartent. */
const FILS = [
  { epais: 0.03, tour: 0, sens: 1, loin: 1 },
  { epais: 0.019, tour: 2.6, sens: 1, loin: 1.35 },
  { epais: 0.014, tour: 4.4, sens: -1, loin: 0.8 },
] as const
const [ANNEAUX, COTES] = [64, 6]
/** Leur écart au bout du jet, en mètres, et leurs tours par seconde de vol. */
const [ECARTE, TOURS] = [0.42, 2.3]
/** L'encre couvre ses mains et ses avant-bras, en mètres depuis le poignet. */
const SUR_LES_MANCHES = 0.42
/** Le creux de sa main, depuis le poignet. */
const PAUME = 0.07
/** Temps entre deux gouttes, pour chaque main. */
const GOUTTE = 0.055

interface Point {
  readonly place: THREE.Vector3
  readonly vitesse: THREE.Vector3
  /** Quand il est parti. */
  heure: number
}

interface Jet {
  readonly main: 'G' | 'D'
  readonly poignet: THREE.Object3D
  readonly coude: THREE.Object3D
  readonly ruban: Ruban
  /** Du plus récent au plus ancien. */
  points: Point[]
  attente: number
}

/** Il plane : de chaque main part un jet d'encre peint au pinceau, qui se courbe derrière lui, avec des fils liquides enroulés autour. */
export class JetsDEncre {
  private readonly jets: Jet[]
  private readonly fils = new THREE.BufferGeometry()
  private readonly positions: Float32Array
  private readonly normales: Float32Array
  private readonly uniformesDuRuban = { uImage: { value: 0 } }
  private readonly uniformesDesFils = uniformesLiquides()
  private readonly ligne = Array.from({ length: ANNEAUX }, () => new THREE.Vector3())
  private temps = 0
  private readonly reste = { G: 0, D: GOUTTE / 2 }

  constructor(
    rendu: Rendu,
    perso: Perso,
    private readonly gouttes: Gouttes,
    private readonly manches: Manches,
    private readonly terrain: Terrain,
  ) {
    this.jets = (['G', 'D'] as const).map((main) => ({
      main,
      poignet: perso.os(`main${main}`),
      coude: perso.os(`avantbras${main}`),
      ruban: new Ruban(rendu, POINTS + 1, this.uniformesDuRuban, false),
      points: [],
      attente: 0,
    }))
    const sommets = 2 * FILS.length * ANNEAUX * COTES
    this.positions = new Float32Array(sommets * 3)
    this.normales = new Float32Array(sommets * 3)
    this.fils.setAttribute('position', new THREE.BufferAttribute(this.positions, 3).setUsage(THREE.DynamicDrawUsage))
    this.fils.setAttribute('normal', new THREE.BufferAttribute(this.normales, 3).setUsage(THREE.DynamicDrawUsage))
    this.fils.setIndex(trianglesDeFils(2 * FILS.length, ANNEAUX, COTES))
    this.fils.setDrawRange(0, 0)
    peindreEnLiquide(rendu, this.fils, this.uniformesDesFils)
  }

  reagir(evenement: Evenement): void {
    if (evenement.nom === 'retour') for (const jet of this.jets) jet.points = []
    if (evenement.nom !== 'planer' || evenement.genre === 'fin') return
    for (const { poignet } of this.jets) {
      ICI.setFromMatrixPosition(poignet.matrixWorld)
      this.gouttes.eclater([ICI.x, ICI.y, ICI.z], [0, -1, 0], 3, 6, -Infinity)
    }
  }

  /** À appeler une fois sa pose choisie : l'encre part de ses mains. `oeil` : d'où on le regarde. */
  avancer(vue: Vue, oeil: THREE.Vector3, dt: number): void {
    const plane = vue.mouvement === 'planer'
    this.temps += dt
    this.uniformesDuRuban.uImage.value = Math.floor(this.temps * 12)
    const sol = plane || this.jets.some(({ points }) => points.length > 0) ? (this.terrain.sol(vue.x, vue.z, 0.3, vue.y + 0.3)?.hauteur ?? -Infinity) : -Infinity
    let place = 0
    for (const jet of this.jets) {
      if (plane) this.manches.couvrir(jet.main, SUR_LES_MANCHES)
      this.lancer(jet, vue, plane, dt)
      this.voler(jet, sol, dt)
      this.peindre(jet, oeil)
      place = this.enrouler(jet, place)
      this.goutter(jet, sol, dt)
    }
    this.fils.setDrawRange(0, (place / 3 / COTES / ANNEAUX) * (ANNEAUX - 1) * COTES * 6)
    if (place === 0) return
    this.fils.attributes.position!.needsUpdate = true
    this.fils.attributes.normal!.needsUpdate = true
    this.uniformesDesFils.uTete.value.set(vue.x, vue.y, vue.z)
    this.uniformesDesFils.uCoule.value = this.temps * 3
    this.uniformesDesFils.uImage.value = Math.floor(this.temps * 12)
  }

  /** Le premier point reste dans sa paume. Les suivants s'en détachent à intervalle régulier. */
  private lancer(jet: Jet, vue: Vue, plane: boolean, dt: number): void {
    if (!plane) return
    ICI.setFromMatrixPosition(jet.coude.matrixWorld)
    PAUME_ICI.setFromMatrixPosition(jet.poignet.matrixWorld)
    SENS.subVectors(PAUME_ICI, ICI).normalize()
    PAUME_ICI.addScaledVector(SENS, PAUME)
    SENS.multiplyScalar(1 - VERS_LE_BAS)
    SENS.y -= VERS_LE_BAS
    SENS.normalize()
    // Les jets ondulent, comme une lance à eau.
    const cote = jet.main === 'G' ? 1 : -1
    SENS.x += ONDULE * Math.sin(this.temps * 12 + cote)
    SENS.z += ONDULE * Math.cos(this.temps * 9.5 + cote * 2)
    jet.attente -= dt
    const neuf = jet.points.length === 0 || jet.attente <= 0
    if (neuf) {
      jet.attente = Math.max(0, jet.attente + ECART)
      const recycle = jet.points.length >= POINTS ? jet.points.pop()! : { place: new THREE.Vector3(), vitesse: new THREE.Vector3(), heure: 0 }
      jet.points.unshift(recycle)
    }
    const tete = jet.points[0]!
    tete.place.copy(PAUME_ICI)
    tete.vitesse.set(vue.vx, vue.vy, vue.vz).multiplyScalar(EMPORTE).addScaledVector(SENS, JAILLIT)
    tete.heure = this.temps
  }

  private voler(jet: Jet, sol: number, dt: number): void {
    jet.points = jet.points.filter(({ heure }) => this.temps - heure < DUREE)
    for (const { place, vitesse, heure } of jet.points) {
      if (heure === this.temps) continue
      vitesse.y -= PESANTEUR * dt
      place.addScaledVector(vitesse, dt)
      // Au sol, l'encre s'étale au lieu de passer au travers.
      if (place.y < sol + 0.03) {
        place.y = sol + 0.03
        vitesse.y = 0
      }
    }
  }

  private peindre({ ruban, points }: Jet, oeil: THREE.Vector3): void {
    points.forEach(({ place, heure }, a) => {
      const age = (this.temps - heure) / DUREE
      const [avant, apres] = [points[Math.max(0, a - 1)]!, points[Math.min(points.length - 1, a + 1)]!]
      // Le ruban fait toujours face à la caméra : le jet a l'air rond.
      SENS.subVectors(apres.place, avant.place)
      COTE.crossVectors(SENS, ICI.subVectors(oeil, place))
      if (COTE.lengthSq() < 1e-8) COTE.set(1, 0, 0)
      COTE.normalize()
      const bout = Math.min(1, (points.length - 1 - a) / 3)
      const depart = points[0]!.heure === this.temps ? 1 : Math.min(1, (a + 0.3) / 4)
      const force = (ETROIT + (LARGE - ETROIT) * age ** 0.8) * bout * depart
      ruban.poser(a, place, COTE, heure * JAILLIT, force, palier(0.45, 1, age) * 0.85)
    })
    ruban.montrer(points.length)
  }

  /** Des fils liquides s'enroulent autour du jet, de plus en plus loin de lui. */
  private enrouler({ points }: Jet, place: number): number {
    if (points.length < 4) return place
    FILS.forEach(({ epais, tour, sens, loin }) => {
      this.ligne.forEach((point, i) => {
        const ici = (i / (ANNEAUX - 1)) * (points.length - 1)
        const a = Math.min(points.length - 2, Math.floor(ici))
        const [avant, apres] = [points[a]!, points[a + 1]!]
        point.lerpVectors(avant.place, apres.place, ici - a)
        SENS.subVectors(apres.place, avant.place)
        enTravers(SENS, COTE, DESSUS)
        const heure = avant.heure + (apres.heure - avant.heure) * (ici - a)
        const age = (this.temps - heure) / DUREE
        const angle = tour + sens * heure * TOURS * Math.PI * 2
        const ecart = (0.02 + ECARTE * loin * age ** 0.45) * (0.8 + 0.25 * Math.sin(heure * 23 + tour))
        point.addScaledVector(COTE, Math.sin(angle) * ecart).addScaledVector(DESSUS, Math.cos(angle) * ecart)
      })
      place = enrober(this.ligne, COTES, (part) => epais * Math.min(1, part * 6 + 0.4) * palier(1, 0.55, part) * (1 + 0.5 * Math.sin(part * 21 - this.temps * 18 + tour)), this.positions, this.normales, place)
    })
    return place
  }

  private goutter(jet: Jet, sol: number, dt: number): void {
    if (jet.points.length < 6) return
    this.reste[jet.main] -= dt
    if (this.reste[jet.main] > 0) return
    this.reste[jet.main] = GOUTTE
    const { place, vitesse } = jet.points[Math.floor(jet.points.length * (0.35 + 0.6 * Math.abs(Math.sin(this.temps * 37))))]!
    this.gouttes.semer([place.x, place.y, place.z], [vitesse.x * 0.8, vitesse.y * 0.6, vitesse.z * 0.8], sol)
  }
}

const vecteur = () => new THREE.Vector3()
const [ICI, PAUME_ICI, SENS, COTE, DESSUS] = [vecteur(), vecteur(), vecteur(), vecteur(), vecteur()]
