import * as THREE from 'three'
import type { Camera } from '../../../affichage/camera'
import { attributVif, materiau } from '../../../affichage/materiau'
import ENCRE from '../../../affichage/nuanceurs/encre.glsl?raw'
import LIQUIDE from '../../../affichage/nuanceurs/liquide.glsl?raw'
import type { Rendu } from '../../../affichage/rendu'
import { hasard, lisser, melanger, palier } from '../../../commun/maths'
import type { Terrain } from '../../../simulation/terrain'
import type { Flaque } from '../simulation/combat/flaque'
import type { Evenement } from '../simulation/evenements'
import { Couronne } from './formes/couronne'
import { Jaillissement } from './formes/jaillissement'
import type { Gouttes } from './gouttes'
import ENCRE_DE_FLAQUE from './nuanceurs/flaque-encre.frag.glsl?raw'
import COULEURS from './nuanceurs/flaque.frag.glsl?raw'
import TRAIT from './nuanceurs/flaque.glsl?raw'
import SOMMETS from './nuanceurs/flaque.vert.glsl?raw'
import type { VueDuPremier } from './vue'

/** Les points de son contour, et les anneaux du milieu au bord. */
const [TOUR, ANNEAUX] = [144, 18]
/** Ceux qu'elle marque d'un cercle, au plus, et la vivacité à laquelle il apparaît. */
const [MARQUES, PARAIT] = [8, 9]
/** Il plonge : il s'enfonce d'autant, en mètres, et reparaît entre ces deux parts de son geste. */
const PROFOND = 2.1
const [S_ENFONCE, SURGIT] = [[0.06, 0.18], [0.36, 0.47]] as const
/** Au-dessus du sol, et de combien son bord se bombe, en mètres. */
const [AU_DESSUS, BOMBE] = [0.012, 0.035]
/** Son contour ondule, de tant de mètres. */
const ONDULE = 0.07
/** Il y court : une goutte jaillit de ses pieds à ce rythme, en secondes, au-dessus de cette vitesse. */
const [RYTHME, COURT] = [0.05, 5]

/** L'encre qu'il a répandue au sol, et ce qui en sort. */
export class EncreAuSol {
  private readonly forme = new THREE.BufferGeometry()
  private readonly positions = new Float32Array((TOUR * ANNEAUX + 1) * 3)
  /** La hauteur du sol sous chaque point, une fois la flaque étalée. */
  private readonly sols = new Float32Array(TOUR * ANNEAUX + 1)
  private readonly uniformes = { uTemps: { value: 0 }, uImage: { value: 0 }, uMilieu: { value: new THREE.Vector3() }, uPas: { value: new THREE.Vector4() }, uOndes: { value: [new THREE.Vector3(0, 0, 9), new THREE.Vector3(0, 0, 9)] }, uEux: { value: Array.from({ length: MARQUES }, () => new THREE.Vector4()) } }
  private readonly couronne = new Couronne()
  private readonly jaillissement: Jaillissement
  private readonly tirage = hasard(51)
  private attente = 0
  private neuve = false
  private marque = 0
  /** De combien l'encre l'avale, en mètres. */
  enfonce = 0

  constructor(rendu: Rendu, private readonly gouttes: Gouttes, private readonly terrain: Terrain) {
    const bords = new Float32Array(TOUR * ANNEAUX + 1)
    const triangles: number[] = []
    for (let n = 0; n < TOUR; n++) {
      const suivant = (n + 1) % TOUR
      triangles.push(TOUR * ANNEAUX, n, suivant)
      for (let a = 0; a < ANNEAUX; a++) {
        const [i, j] = [a * TOUR + n, a * TOUR + suivant]
        bords[i] = (a + 1) / ANNEAUX
        if (a < ANNEAUX - 1) triangles.push(i, i + TOUR, j, j, i + TOUR, j + TOUR)
      }
    }
    this.forme.setAttribute('position', attributVif(this.positions, 3))
    this.forme.setAttribute('bord', new THREE.BufferAttribute(bords, 1))
    this.forme.setIndex(triangles)
    this.forme.setDrawRange(0, 0)
    const options = { side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -8 }
    const encre = { aplats: materiau(SOMMETS, [`#define NOMBRE ${MARQUES}`, LIQUIDE, TRAIT, COULEURS], this.uniformes, options), encre: materiau(SOMMETS, [ENCRE, LIQUIDE, TRAIT, ENCRE_DE_FLAQUE], this.uniformes, options) }
    rendu.ajouter(encre)(this.forme)
    rendu.ajouter(encre)(this.couronne.forme)
    this.jaillissement = new Jaillissement(rendu)
  }

  reagir(evenement: Evenement, camera: Camera): void {
    if (evenement.nom === 'retour') this.effacer()
    else if (evenement.nom === 'flaque') {
      this.neuve = true
      camera.secouer(1)
      this.gerbe(evenement, 0.6, 8, 11)
    } else if (evenement.nom === 'jaillit') {
      camera.secouer(1)
      this.gerbe(evenement, 0.35, 5, 10)
    } else if (evenement.nom === 'plongeon') {
      if (evenement.sort) camera.secouer(0.6)
      this.uniformes.uOndes.value[evenement.sort ? 1 : 0]!.set(evenement.x, evenement.z, 0)
      this.gerbe(evenement, 0.3, evenement.sort ? 8 : 5, evenement.sort ? 9 : 5)
    }
  }

  avancer(vue: VueDuPremier, dt: number): void {
    const { flaque, jets, retenus, x, y, z, vitesse, auSol } = vue
    const etendue = flaque?.etendue ?? 0
    this.uniformes.uTemps.value += dt
    this.uniformes.uImage.value = Math.floor(this.uniformes.uTemps.value * 12)
    for (const onde of this.uniformes.uOndes.value) onde.z += dt
    if (flaque && etendue > 0) {
      if (this.neuve) this.arpenter(flaque)
      this.uniformes.uMilieu.value.set(flaque.x, flaque.y, flaque.z)
      const dedans = auSol && flaque.contient({ x, y, z })
      this.uniformes.uPas.value.set(x, z, 0, dedans ? palier(1, 8, vitesse) : 0)
      this.marquer(vue, dedans, dt)
      this.etaler(flaque, etendue)
      this.attente -= dt
      if (dedans && vitesse > COURT && this.attente <= 0) this.gicler(x, y, z)
    }
    if (flaque) this.couronne.avancer(flaque, (vers) => this.sols[(ANNEAUX - 1) * TOUR + (Math.round((vers / (Math.PI * 2)) * TOUR) % TOUR)]!)
    this.neuve = false
    this.forme.setDrawRange(0, etendue > 0 ? Infinity : 0)
    this.jaillissement.avancer(jets, retenus, flaque?.y ?? 0, dt)
  }

  /** À appeler avant de choisir sa pose. */
  avaler({ mouvement, frappe: { nom, place } }: VueDuPremier): void {
    const plonge = mouvement === 'coup' && nom === 'Flaque surgit'
    this.enfonce = plonge ? PROFOND * palier(...S_ENFONCE, place) * (1 - palier(...SURGIT, place)) : 0
  }

  /** Il est dans son territoire : un cercle sous chacun de ceux qui y sont, plus clair sous celui qu'il prendrait. */
  private marquer({ englues, aPortee }: VueDuPremier, dedans: boolean, dt: number): void {
    this.marque = lisser(this.marque, dedans ? 1 : 0, PARAIT, dt)
    this.uniformes.uEux.value.forEach((place, n) => {
      const lui = englues[n]
      place.set(lui?.x ?? 0, lui?.z ?? 0, lui && this.marque > 0.02 ? this.marque : 0, lui && lui === aPortee ? 1 : 0)
    })
  }

  private effacer(): void {
    this.forme.setDrawRange(0, 0)
    this.couronne.effacer()
    this.jaillissement.effacer()
  }

  /** Le sol sous chacun de ses points : elle suit les pentes douces. */
  private arpenter(flaque: Flaque): void {
    this.sols.fill(flaque.y)
    for (let n = 0; n < TOUR; n++) {
      const vers = (n / TOUR) * Math.PI * 2
      const loin = flaque.bord(vers)
      for (let a = 0; a < ANNEAUX; a++) {
        const avant = a > 0 ? this.sols[(a - 1) * TOUR + n]! : flaque.y
        const d = (loin * (a + 1)) / ANNEAUX
        this.sols[a * TOUR + n] = this.terrain.sol(flaque.x + Math.sin(vers) * d, flaque.z + Math.cos(vers) * d, 0.05, avant + 0.3)?.hauteur ?? avant
      }
    }
  }

  private etaler(flaque: Flaque, etendue: number): void {
    const { positions, sols } = this
    const temps = this.uniformes.uTemps.value
    for (let n = 0; n < TOUR; n++) {
      const vers = (n / TOUR) * Math.PI * 2
      const [sin, cos] = [Math.sin(vers), Math.cos(vers)]
      const libre = flaque.bord(vers)
      // En s'étalant, elle lance des langues devant elle. Contre un mur, elle ne bouge plus.
      const langue = (1 - etendue) * 0.5 * Math.max(0, Math.sin(vers * 9 + flaque.x)) * libre
      const ondule = ONDULE * Math.sin(vers * 5 + temps * 1.7) * Math.sin(vers * 3 - temps)
      const loin = Math.max(0, Math.min(libre, libre * etendue + langue) - ONDULE + ondule) * palier(0, 0.05, etendue)
      for (let a = 0; a < ANNEAUX; a++) {
        const part = (a + 1) / ANNEAUX
        const i = a * TOUR + n
        const ou = (part * loin * ANNEAUX) / Math.max(libre, 0.01) - 1
        const [bas, reste] = [Math.max(0, Math.min(ANNEAUX - 2, Math.floor(ou))), Math.min(1, Math.max(0, ou - Math.floor(ou)))]
        const sol = melanger(sols[bas * TOUR + n]!, sols[(bas + 1) * TOUR + n]!, reste)
        positions[i * 3] = flaque.x + sin * part * loin
        positions[i * 3 + 1] = sol + AU_DESSUS + BOMBE * Math.sin(Math.PI * palier(0.7, 1, part))
        positions[i * 3 + 2] = flaque.z + cos * part * loin
      }
    }
    positions.set([flaque.x, flaque.y + AU_DESSUS, flaque.z], TOUR * ANNEAUX * 3)
    this.forme.attributes.position!.needsUpdate = true
  }

  private gerbe({ x, y, z }: { x: number; y: number; z: number }, loin: number, gerbes: number, vite: number): void {
    for (let n = 0; n < gerbes; n++) {
      const angle = ((n + this.tirage() * 0.6) / gerbes) * Math.PI * 2
      const [sin, cos] = [Math.sin(angle), Math.cos(angle)]
      this.gouttes.eclater([x + sin * loin, y + 0.1, z + cos * loin], [sin, 0.8, cos], 3, vite, y)
    }
  }

  private gicler(x: number, y: number, z: number): void {
    this.attente = RYTHME
    const angle = this.tirage() * Math.PI * 2
    this.gouttes.semer([x, y + 0.05, z], [Math.sin(angle) * 1.6, 2.4, Math.cos(angle) * 1.6], y)
  }
}
