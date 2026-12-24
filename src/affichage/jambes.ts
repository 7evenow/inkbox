import { approcher, borner, hasard, lisser, melanger, palier } from '../commun/maths'
import type { Reglages } from '../reglages'
import type { Evenement } from '../simulation/jeu'
import { FormeVive } from './forme-vive'
import type { Gouttes } from './gouttes'
import { SANS_ENCRE, uniformesFondu } from './perso'
import type { Rendu } from './rendu'
import type { Vue } from './vue'

/** La flaque : ses rayons, ses anneaux du centre au bord, et sa largeur, en mètres. */
const [RAYONS, ANNEAUX] = [72, 9]
const LARGE = 0.66
/** Après les numéros des filets de sa main. */
const NUMERO = 49_430
/** Ses jambes entières, de la semelle au bassin. Sans elles, il s'enfonce d'autant. */
const [JAMBES, ENFONCE] = [1.15, 0.62]
/** Elles éclatent en ce temps, en secondes. Elles commencent à se refaire à cette part du mouvement. */
const [ECLATE, REPREND] = [0.06, 0.3]
/** Sauvé par un pouvoir, elles se refont d'un coup. Puis ses couleurs redescendent jusqu'à ses pieds. */
const [D_UN_COUP, SECHE] = [0.16, 0.4]
/** La couronne que le choc soulève : sa hauteur, en mètres, et sa durée. */
const [COURONNE, RETOMBE] = [0.75, 0.42]
/** Temps entre deux taches qu'il laisse derrière lui. */
const TRACE = 0.15

/** Tombé de trop haut, ses jambes éclatent : une couronne d'encre, une flaque qui le suit, puis l'encre remonte et les redessine. */
export class JambesDEncre {
  /** De combien il est enfoncé dans la flaque, en mètres, et de 0 à 1 ce qui manque de ses jambes. */
  enfonce = 0
  manque = 0
  private readonly forme: FormeVive
  private readonly pics: number[]
  /** Temps depuis le choc, et depuis qu'elles sont refaites. */
  private age = Infinity
  private depuisRefaites = Infinity
  private attente = 0
  private x = 0
  private y = 0
  private z = 0
  /** De 0 à 1 : ce qu'il reste de la flaque. */
  private flaque = 0

  constructor(
    rendu: Rendu,
    private readonly gouttes: Gouttes,
  ) {
    const triangles: number[] = []
    for (let a = 0; a < ANNEAUX - 1; a++) {
      for (let r = 0; r < RAYONS; r++) {
        const [i, j] = [a * RAYONS + r, a * RAYONS + ((r + 1) % RAYONS)]
        triangles.push(i, i + RAYONS, j, j, i + RAYONS, j + RAYONS)
      }
    }
    this.forme = new FormeVive(rendu, RAYONS * ANNEAUX, triangles, () => ({ matiere: 'encre', numero: NUMERO }))
    // Des pointes de tailles inégales, tous les quelques rayons.
    const tirage = hasard(23)
    this.pics = Array.from({ length: RAYONS }, () => 0)
    for (let r = 0; r < RAYONS; r += 3 + Math.floor(tirage() * 5)) {
      const haut = 0.35 + 0.65 * tirage()
      for (const [ecart, part] of [[-1, 0.3], [0, 1], [1, 0.3]] as const) {
        const place = (r + ecart + RAYONS) % RAYONS
        this.pics[place] = Math.max(this.pics[place]!, haut * part)
      }
    }
  }

  reagir(evenement: Evenement, { x, y, z, vx, vz }: Vue): void {
    if (evenement.nom === 'retour') {
      this.age = this.depuisRefaites = Infinity
      this.enfonce = this.manque = this.flaque = 0
    }
    if (evenement.nom !== 'jambes brisées') return
    this.age = this.attente = 0
    this.flaque = 1
    Object.assign(this, { x, y, z })
    this.gouttes.eclater([x + vx * 0.03, y + 0.25, z + vz * 0.03], [0, 1, 0], 4.5, 20, y)
  }

  /** À appeler avant de choisir sa pose. */
  avancer(vue: Vue, { chute }: Reglages, dt: number): void {
    const { uJambes, uSol, uCoule } = uniformesFondu
    const brisees = vue.mouvement === 'jambes brisées'
    this.age += dt
    if (brisees) this.manque = Math.min(palier(0, ECLATE, this.age), 1 - palier(REPREND, 1, vue.depuisDebut / chute.duree))
    else this.manque = approcher(this.manque, 0, dt / D_UN_COUP)
    this.depuisRefaites = brisees || this.manque > 0 ? 0 : this.depuisRefaites + dt
    this.enfonce = ENFONCE * this.manque
    uSol.value = this.manque > 0 && vue.auSol ? vue.y : -1e6
    uCoule.value += this.age < 5 ? dt : 0
    uJambes.value = this.depuisRefaites < SECHE ? melanger(JAMBES, SANS_ENCRE, this.depuisRefaites / SECHE) : SANS_ENCRE
    this.couler(vue, brisees, dt)
  }

  /** La flaque le suit, laisse des taches, et rentre dans ses jambes à mesure qu'elles se refont. */
  private couler(vue: Vue, brisees: boolean, dt: number): void {
    if (brisees && vue.auSol) {
      this.x = lisser(this.x, vue.x, 26, dt)
      this.y = vue.y
      this.z = lisser(this.z, vue.z, 26, dt)
      this.attente -= dt
      if (this.attente <= 0 && vue.vitesse > 1) {
        this.attente = TRACE
        this.gouttes.tacher([this.x - vue.vx * 0.05, this.y + 0.01, this.z - vue.vz * 0.05], [0, 1, 0], 3, 0.6)
      }
      this.flaque = Math.sqrt(this.manque)
    } else this.flaque = approcher(this.flaque, 0, dt / 0.25)
    if (this.flaque <= 0.02) return this.forme.montrer(0)
    this.dessiner(vue)
  }

  private dessiner(vue: Vue): void {
    const { positions, normales } = this.forme
    const { age, flaque } = this
    const large = LARGE * flaque * (0.35 + 0.65 * palier(0, 0.12, age))
    const monte = borner(age / RETOMBE, 0, 1)
    // Elle jaillit d'un coup, puis retombe.
    const couronne = COURONNE * Math.sin(Math.PI * monte ** 0.55)
    const pente = vue.vitesse > 0.1 ? vue.montee / vue.vitesse : 0
    for (let a = 0; a < ANNEAUX; a++) {
      const s = a / (ANNEAUX - 1)
      for (let r = 0; r < RAYONS; r++) {
        const angle = (r / RAYONS) * Math.PI * 2
        const bord = 1 + 0.13 * Math.sin(angle * 3 + age * 5) + 0.09 * Math.sin(angle * 5 - age * 7 + 1) + 0.25 * this.pics[r]! * (0.4 + monte)
        // Elle s'accroche à sa taille, s'étale, et se dresse au bord tant que la couronne tient.
        const leve = palier(0.45, 1, s) ** 2 * couronne * (0.12 + this.pics[r]!)
        const loin = large * bord * s + 0.22 * leve
        const x = Math.sin(angle) * loin
        const z = Math.cos(angle) * loin
        const collier = 0.17 * flaque * Math.max(0, 1 - loin / 0.42) ** 1.5
        const i = (a * RAYONS + r) * 3
        positions[i] = this.x + x
        positions[i + 1] = this.y + 0.012 + collier + 0.03 * (1 - s * s) + leve + (x * vue.vx + z * vue.vz) * pente
        positions[i + 2] = this.z + z
      }
    }
    for (let a = 0; a < ANNEAUX; a++) {
      for (let r = 0; r < RAYONS; r++) {
        const point = (anneau: number, rayon: number, axe: number) => positions[(borner(anneau, 0, ANNEAUX - 1) * RAYONS + ((rayon + RAYONS) % RAYONS)) * 3 + axe]!
        const [ux, uy, uz] = [0, 1, 2].map((axe) => point(a + 1, r, axe) - point(a - 1, r, axe)) as [number, number, number]
        const [vx, vy, vz] = [0, 1, 2].map((axe) => point(a, r + 1, axe) - point(a, r - 1, axe)) as [number, number, number]
        const [nx, ny, nz] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]
        const long = Math.hypot(nx, ny, nz)
        const i = (a * RAYONS + r) * 3
        normales[i] = long > 1e-9 ? nx / long : 0
        normales[i + 1] = long > 1e-9 ? ny / long : 1
        normales[i + 2] = long > 1e-9 ? nz / long : 0
      }
    }
    this.forme.montrer((ANNEAUX - 1) * RAYONS * 2, true)
  }
}
