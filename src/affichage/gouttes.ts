import * as THREE from 'three'
import { hasard, palier } from '../commun/maths'
import type { Evenement } from '../simulation/jeu'
import type { Matiere } from '../ville/elements'
import { FormeVive } from './forme-vive'
import type { Rendu } from './rendu'
import type { Vue } from './vue'

/** Gouttes visibles en même temps. */
const PLACES = 96
/** Après les numéros des filets. */
const PREMIER_NUMERO = 49_200
const PESANTEUR = 16
const FREIN = 2.2
/** Une goutte s'étire avec sa vitesse. Écrasée, elle fait une tache plate. */
const ETIREMENT = 0.13
const [TACHE_PLATE, TACHE_LARGE] = [0.14, 1.9]
/** Tout contre la caméra, une goutte boucherait l'image : elle rapetisse de là à là, en mètres. */
const DANS_L_OEIL = [0.5, 2.2] as const
/** Une tache sèche en ce temps, en secondes. */
const SECHAGE = 0.9
const MATIERES: readonly Matiere[] = ['encre', 'encre', 'encre', 'violet']

type Point = readonly [number, number, number]

/** Deux directions en travers d'une autre : la première à plat, vers sa gauche. */
function enTravers([x, y, z]: Point): [Point, Point] {
  const plat = Math.hypot(x, z)
  if (plat < 0.01) return [[1, 0, 0], [0, 0, 1]]
  return [[z / plat, 0, -x / plat], [(-x * y) / plat, plat, (-z * y) / plat]]
}

/** `taille` à 0 : sa place est libre. */
interface Goutte {
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
  taille: number
  age: number
  duree: number
  /** Le sol sous elle : elle s'y écrase. */
  sol: number
  /** Écrasée : la direction vers laquelle sa tache est tournée. */
  tache: Point | null
}

/** Des gouttes d'encre qui volent, retombent et laissent des taches. */
export class Gouttes {
  private readonly gouttes: Goutte[] = Array.from({ length: PLACES }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, taille: 0, age: 0, duree: 0, sol: 0, tache: null }))
  private readonly tirage = hasard(67)
  private readonly boule: Float32Array
  private readonly forme: FormeVive
  private readonly triangles: number
  private suivante = 0

  constructor(rendu: Rendu) {
    const boule = new THREE.SphereGeometry(1, 8, 6)
    const [place, index] = [boule.attributes.position!, boule.index!]
    this.boule = Float32Array.from(place.array)
    this.triangles = index.count / 3
    const triangles: number[] = []
    for (let n = 0; n < PLACES; n++) for (const sommet of index.array) triangles.push(n * place.count + sommet)
    this.forme = new FormeVive(rendu, PLACES * place.count, triangles, (sommet) => {
      const n = Math.floor(sommet / place.count)
      return { matiere: MATIERES[n % MATIERES.length]!, numero: PREMIER_NUMERO + n }
    })
    boule.dispose()
  }

  /** Second saut : il prend appui sur une flaque d'encre, qui s'écrase sous ses pieds. */
  reagir(evenement: Evenement, { x, y, z }: Vue): void {
    if (evenement.nom === 'retour') this.effacer()
    if (evenement.nom === 'propulsion') {
      this.tacher([x, y - 0.1, z], [0, 1, 0], 14, 0.6)
      this.eclater([x, y, z], [0, 1, 0], 3, 14, -Infinity)
    }
    if (evenement.nom !== 'second saut') return
    this.tacher([x, y, z], [0, 1, 0], 11, 0.34)
    this.eclater([x, y, z], [0, -1, 0], 2, 9, -Infinity)
  }

  /** Un anneau de gouttes autour d'un point, en travers d'une direction. `avant` : leur vitesse dans cette direction. */
  eclater([x, y, z]: Point, sens: Point, avant: number, nombre: number, sol: number): void {
    const [cote, haut] = enTravers(sens)
    const depart = this.tirage() * 6.3
    for (let i = 0; i < nombre; i++) {
      const angle = depart + ((i + this.entre(-0.3, 0.3)) / nombre) * Math.PI * 2
      const autour = (axe: 0 | 1 | 2, large: number, long: number) => cote[axe] * Math.sin(angle) * large + haut[axe] * Math.cos(angle) * long
      const elan = this.entre(1.6, 4.6)
      const devant = avant * this.entre(0.4, 1.1)
      this.lancer({
        x: x + autour(0, 0.2, 0.4),
        y: y + autour(1, 0.2, 0.4),
        z: z + autour(2, 0.2, 0.4),
        vx: sens[0] * devant + autour(0, elan, elan),
        vy: sens[1] * devant + autour(1, elan, elan) + 1.4,
        vz: sens[2] * devant + autour(2, elan, elan),
        taille: this.entre(0.025, 0.075),
        duree: this.entre(0.35, 0.6),
        sol,
        tache: null,
      })
    }
  }

  /** Une goutte se détache de ce point, avec cette vitesse. */
  semer([x, y, z]: Point, [vx, vy, vz]: Point, sol: number): void {
    const [ex, ey, ez] = [this.entre(-1, 1), this.entre(-1, 1), this.entre(-1, 1)]
    this.lancer({
      ...{ x: x + ex * 0.2, y: y + ey * 0.35, z: z + ez * 0.2, vx: vx + ex * 1.8, vy: vy + ey * 1.4 + 1, vz: vz + ez * 1.8 },
      ...{ taille: this.entre(0.02, 0.065), duree: this.entre(0.3, 0.55), sol, tache: null },
    })
  }

  /** L'encre éclabousse une surface autour d'un point. `normale` : la direction vers laquelle cette surface est tournée. */
  tacher([x, y, z]: Point, normale: Point, nombre: number, duree = SECHAGE): void {
    const [cote, haut] = enTravers(normale)
    for (let i = 0; i < nombre; i++) {
      const angle = ((i + this.entre(-0.35, 0.35)) / nombre) * Math.PI * 2
      const loin = i % 3 === 0 ? this.entre(0.05, 0.25) : this.entre(0.35, 0.95)
      const [a, b] = [Math.sin(angle) * loin, Math.cos(angle) * loin]
      this.lancer({
        x: x + cote[0] * a + haut[0] * b,
        y: y + cote[1] * a + haut[1] * b,
        z: z + cote[2] * a + haut[2] * b,
        vx: 0,
        vy: 0,
        vz: 0,
        taille: this.entre(0.05, 0.13) * (loin < 0.3 ? 1.9 : 1),
        duree: duree * this.entre(0.8, 1.2),
        sol: -Infinity,
        tache: normale,
      })
    }
  }

  /** Une seule tache, exactement là, de cette taille : pour y laisser une empreinte. */
  marquer([x, y, z]: Point, normale: Point, taille: number, duree = 2 * SECHAGE): void {
    this.lancer({ ...{ x, y, z, vx: 0, vy: 0, vz: 0 }, ...{ taille, duree: duree * this.entre(0.85, 1.15), sol: -Infinity, tache: normale } })
  }

  effacer(): void {
    for (const goutte of this.gouttes) goutte.taille = 0
    this.forme.montrer(0)
  }

  avancer(dt: number, oeil: THREE.Vector3): void {
    let derniere = 0
    const reste = Math.exp(-FREIN * dt)
    this.gouttes.forEach((goutte, place) => {
      if (goutte.taille === 0) return
      goutte.age += dt
      if (goutte.age >= goutte.duree) goutte.taille = 0
      else {
        derniere = place + 1
        if (!goutte.tache) this.voler(goutte, reste, dt)
      }
      this.poser(goutte, place, oeil)
    })
    this.forme.montrer(derniere * this.triangles, true)
  }

  private voler(goutte: Goutte, reste: number, dt: number): void {
    goutte.vy -= PESANTEUR * dt
    goutte.x += goutte.vx * dt
    goutte.y += goutte.vy * dt
    goutte.z += goutte.vz * dt
    goutte.vx *= reste
    goutte.vz *= reste
    if (goutte.y > goutte.sol) return
    Object.assign(goutte, { y: goutte.sol + 0.004, tache: [0, 1, 0], age: 0, duree: SECHAGE * this.entre(0.6, 1) })
  }

  private lancer(goutte: Omit<Goutte, 'age'>): void {
    Object.assign(this.gouttes[this.suivante]!, goutte, { age: 0 })
    this.suivante = (this.suivante + 1) % PLACES
  }

  /** Une boule étirée le long d'un axe : sa vitesse quand elle vole, la direction de la surface quand elle est écrasée. */
  private poser({ x, y, z, vx, vy, vz, taille, age, duree, tache }: Goutte, place: number, oeil: THREE.Vector3): void {
    const { positions, normales } = this.forme
    const { boule } = this
    const part = age / duree
    const allure = Math.hypot(vx, vy, vz)
    const [ax, ay, az] = tache ?? (allure > 0.01 ? [vx / allure, vy / allure, vz / allure] : [0, 1, 0])
    // Une tache s'étale d'un coup, puis sèche par les bords. Une goutte ne rétrécit qu'à la fin.
    const rayon = taille * (tache ? palier(0, 0.06, part + 0.02) * Math.sqrt(Math.max(0, 1 - part)) : (1 - palier(0.6, 1, part)) * palier(...DANS_L_OEIL, Math.hypot(x - oeil.x, y - oeil.y, z - oeil.z)))
    const long = tache ? TACHE_PLATE : 1 + ETIREMENT * allure
    const large = tache ? TACHE_LARGE : 1 / Math.sqrt(long)
    const debut = place * boule.length
    for (let i = 0; i < boule.length; i += 3) {
      const [bx, by, bz] = [boule[i]!, boule[i + 1]!, boule[i + 2]!]
      const leLong = bx * ax + by * ay + bz * az
      const [ex, ey, ez] = [ax * leLong, ay * leLong, az * leLong]
      positions[debut + i] = x + (ex * long + (bx - ex) * large) * rayon
      positions[debut + i + 1] = y + (ey * long + (by - ey) * large) * rayon
      positions[debut + i + 2] = z + (ez * long + (bz - ez) * large) * rayon
      normales[debut + i] = tache ? ax : bx
      normales[debut + i + 1] = tache ? ay : by
      normales[debut + i + 2] = tache ? az : bz
    }
  }

  private entre(min: number, max: number): number {
    return min + (max - min) * this.tirage()
  }
}
