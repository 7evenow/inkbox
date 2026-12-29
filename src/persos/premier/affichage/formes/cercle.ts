import * as THREE from 'three'
import { attributVif, materiau } from '../../../../affichage/materiau'
import ENCRE from '../../../../affichage/nuanceurs/encre.glsl?raw'
import type { Loge } from '../../../../affichage/loge'
import { borner, melanger, palier } from '../../../../commun/maths'
import COULEURS from '../nuanceurs/nappe.frag.glsl?raw'
import VAGUE from '../nuanceurs/cocon.frag.glsl?raw'
import PEAU from '../nuanceurs/cocon.vert.glsl?raw'
import TRAIT from '../nuanceurs/flaque.glsl?raw'
import SOMMETS from '../nuanceurs/flaque.vert.glsl?raw'
import LIQUIDE from '../nuanceurs/liquide.glsl?raw'
import ENCRE_DE_VAGUE from '../nuanceurs/maree-encre.frag.glsl?raw'
import ENCRE_DE_NAPPE from '../nuanceurs/nappe-encre.frag.glsl?raw'

/**
 * Le sol du toit autour du milieu du cercle, en mètres, jusqu'aux parapets, et la trémie de la rampe où il n'y en a pas.
 * Les mêmes que la `dalle` de l'arène du combat.
 */
const DALLE = { x: [-20.25, 22.25], z: [-33.25, 22.75] } as const
const TREMIE = { x: [17.1, 22.5], z: [-2.25, 14.75] } as const
/** Les directions de l'encre, les quatre coins du toit compris : sans eux, ils resteraient secs. */
const ANGLES = [
  ...Array.from({ length: 320 }, (_, i) => (i / 320) * 2 * Math.PI),
  ...DALLE.x.flatMap((x) => DALLE.z.map((z) => (Math.atan2(x, z) + 2 * Math.PI) % (2 * Math.PI))),
].sort((a, b) => a - b)
/** De combien la vague doit avancer au-delà du rond pour atteindre le coin le plus loin, en mètres. */
const COURSE = Math.max(...DALLE.x.flatMap((x) => DALLE.z.map((z) => Math.hypot(x, z)))) - 12
/** Les points du tour, et de combien le trait se recouvre à la fin, en radians : un rond fait au pinceau. */
const [AU_TOUR, RECOUVRE] = [300, 0.35]
/** La largeur du trait, en mètres. */
const LARGE = 1.05
/** Comme l'encre du combat (`encre-du-toit.ts`), pour que la scène lui laisse la place sans saut. */
const [ONDULE, DEPASSE, LISERE] = [0.28, 0.12, 1.6]
/** La vague : sa hauteur, le temps qu'elle met à atteindre les bords, et ses rangées. */
const [HAUT_DE_VAGUE, DEFERLE, RANGEES] = [1.35, 1.8, 9]
/** La coulée d'encre qui file au sol de sa lame jusqu'au trait : ses points. */
const PAS_DE_COULEE = 60

/**
 * Le cercle de la dernière phase : la pointe de sa lame le trace d'un seul tour, une coulée d'encre file au sol jusqu'au trait, puis
 * une vague se lève du trait et noie tout le toit autour.
 */
export class Cercle {
  private readonly trait = new THREE.BufferGeometry()
  private readonly coulee = new THREE.BufferGeometry()
  private readonly lac = new THREE.BufferGeometry()
  private readonly vague = new THREE.BufferGeometry()
  private readonly points = {
    trait: new Float32Array((AU_TOUR + 1) * 5 * 3),
    coulee: new Float32Array((PAS_DE_COULEE + 1) * 5 * 3),
    lac: new Float32Array(ANGLES.length * 3 * 3),
    vague: new Float32Array(ANGLES.length * RANGEES * 3),
    peau: new Float32Array(ANGLES.length * RANGEES * 3),
  }
  private readonly uniformes = { uTemps: { value: 0 }, uImage: { value: 0 }, uMilieu: { value: new THREE.Vector3() }, uTrou: { value: new THREE.Vector4() } }
  private readonly liquide = { uTemps: { value: 0 }, uFissure: { value: 0 }, uBat: { value: 0 } }
  private readonly milieu = new THREE.Vector3()
  /** Le bout du trait, là où il s'écrit. Null : il ne s'écrit pas. */
  readonly tete = new THREE.Vector3()
  ecrit = false
  private rayon = 0
  private temps = 0
  private depart: number | null = null
  private avant = 0
  private tourne = 0
  private fait = 0
  private deferle = -1

  constructor(loge: Loge) {
    const options = { side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -8 }
    const sol = () => ({ aplats: materiau(SOMMETS, [LIQUIDE, TRAIT, COULEURS], this.uniformes, options), encre: materiau(SOMMETS, [ENCRE, LIQUIDE, TRAIT, ENCRE_DE_NAPPE], this.uniformes, options) })
    const nappe = (forme: THREE.BufferGeometry, positions: Float32Array, long: number, travers: number, bords: readonly number[], boucle: boolean) => {
      const triangles: number[] = []
      for (let n = 0; n < (boucle ? long : long - 1); n++)
        for (let k = 0; k < travers - 1; k++) {
          const [i, j] = [n * travers + k, ((n + 1) % long) * travers + k]
          triangles.push(i, i + 1, j, j, i + 1, j + 1)
        }
      forme.setAttribute('position', attributVif(positions, 3))
      forme.setAttribute('bord', new THREE.BufferAttribute(new Float32Array(long * travers).map((_, i) => bords[i % travers]!), 1))
      forme.setIndex(triangles)
      forme.setDrawRange(0, 0)
      loge.ajouter(sol())(forme)
    }
    nappe(this.trait, this.points.trait, AU_TOUR + 1, 5, [1.08, 0.55, 0, 0.55, 1.08], false)
    nappe(this.coulee, this.points.coulee, PAS_DE_COULEE + 1, 5, [1.08, 0.55, 0, 0.55, 1.08], false)
    nappe(this.lac, this.points.lac, ANGLES.length, 3, [0, 0.55, 1.08], true)
    const triangles: number[] = []
    for (let n = 0; n < ANGLES.length; n++)
      for (let k = 0; k < RANGEES - 1; k++) {
        const [i, j] = [n * RANGEES + k, ((n + 1) % ANGLES.length) * RANGEES + k]
        triangles.push(i, i + 1, j, j, i + 1, j + 1)
      }
    this.vague.setAttribute('position', attributVif(this.points.vague, 3))
    this.vague.setAttribute('peau', attributVif(this.points.peau, 3))
    this.vague.setIndex(triangles)
    this.vague.computeVertexNormals()
    this.vague.setDrawRange(0, 0)
    loge.ajouter({ aplats: materiau(PEAU, VAGUE, this.liquide, { side: THREE.DoubleSide }), encre: materiau(PEAU, [ENCRE, ENCRE_DE_VAGUE], {}, { side: THREE.DoubleSide }), ombre: true })(this.vague)
  }

  effacer(): void {
    this.rayon = 0
    this.ecrit = false
    this.deferle = -1
    for (const forme of [this.trait, this.coulee, this.lac, this.vague]) forme.setDrawRange(0, 0)
  }

  /** Autour de `centre`, au sol : le trait commence là où pointe sa lame. */
  tracer(centre: THREE.Vector3, rayon: number): void {
    this.effacer()
    this.milieu.copy(centre)
    this.uniformes.uMilieu.value.copy(centre)
    this.uniformes.uTrou.value.set(centre.x + TREMIE.x[0], centre.z + TREMIE.z[0], centre.x + TREMIE.x[1], centre.z + TREMIE.z[1])
    this.rayon = rayon
    this.depart = null
    this.avant = this.tourne = this.fait = this.temps = 0
    this.ecrit = true
  }

  deborder(): void {
    if (!this.rayon) return
    this.deferle = 0
    this.ecrit = false
    this.fait = 2 * Math.PI + RECOUVRE
  }

  /** `pointe` : le bout de sa lame, et `lui` : où il est. Le trait suit le tour qu'elle fait autour de lui. */
  avancer(pointe: THREE.Vector3 | null, lui: THREE.Vector3, dt: number): void {
    if (!this.rayon) return
    this.temps += dt
    this.uniformes.uTemps.value = this.liquide.uTemps.value = this.temps
    this.uniformes.uImage.value = Math.floor(this.temps * 12)
    if (this.ecrit && pointe) this.ecrire(pointe, lui)
    else this.coulee.setDrawRange(0, 0)
    this.peindre()
    if (this.deferle >= 0) this.noyer(dt)
  }

  private ecrire(pointe: THREE.Vector3, lui: THREE.Vector3): void {
    // Là où la droite qui part de lui par la pointe coupe le rond.
    const [dx, dz] = [pointe.x - lui.x, pointe.z - lui.z]
    const long = Math.hypot(dx, dz)
    if (long < 1e-3) return
    const [ux, uz, ox, oz] = [dx / long, dz / long, lui.x - this.milieu.x, lui.z - this.milieu.z]
    const b = ox * ux + oz * uz
    const loin = -b + Math.sqrt(Math.max(0, b * b - (ox * ox + oz * oz - this.rayon ** 2)))
    const angle = Math.atan2(ox + ux * loin, oz + uz * loin)
    if (this.depart === null) this.depart = this.avant = angle
    this.tourne += Math.atan2(Math.sin(angle - this.avant), Math.cos(angle - this.avant))
    this.avant = angle
    this.fait = Math.min(2 * Math.PI + RECOUVRE, Math.max(this.fait, this.tourne))
    // Le tour presque bouclé, le trait se ferme de lui-même.
    if (this.fait > 2 * Math.PI - 0.5) this.tourne += 0.03
    const bout = this.depart + this.fait
    this.tete.set(this.milieu.x + Math.sin(bout) * this.rayon, this.milieu.y + 0.1, this.milieu.z + Math.cos(bout) * this.rayon)
    if (this.fait >= 2 * Math.PI + RECOUVRE) {
      this.ecrit = false
      return void this.coulee.setDrawRange(0, 0)
    }
    this.couler(pointe, bout)
  }

  /** La coulée part sous la pointe, traîne en arrière comme un coup de pinceau, et s'épaissit jusqu'au bout du trait. */
  private couler(pointe: THREE.Vector3, bout: number): void {
    const { coulee } = this.points
    const [tx, tz] = [Math.cos(bout), -Math.sin(bout)]
    const recul = Math.min(5, 0.35 * this.rayon)
    const [de, a] = [new THREE.Vector2(pointe.x, pointe.z), new THREE.Vector2(this.tete.x, this.tete.z)]
    const place = (s: number) => {
      const ventre = Math.sin(Math.PI * s)
      const ecart = Math.sin(s * 14 - this.temps * 17) * 0.14 * ventre - recul * ventre * s
      return new THREE.Vector2().lerpVectors(de, a, s).add(new THREE.Vector2(tx, tz).multiplyScalar(ecart))
    }
    for (let n = 0; n <= PAS_DE_COULEE; n++) {
      const s = n / PAS_DE_COULEE
      const ici = place(s)
      const sens = place(Math.min(1, s + 0.01)).sub(place(Math.max(0, s - 0.01))).normalize()
      const large = melanger(0.14, LARGE * 0.8, s ** 1.6) * (1 + 0.22 * Math.sin(s * 23 - this.temps * 11)) * (0.4 + 0.6 * palier(0, 0.06, s))
      for (let k = 0; k < 5; k++) {
        const r = (k / 4 - 0.5) * large
        coulee.set([ici.x - sens.y * r, this.milieu.y + 0.032, ici.y + sens.x * r], (n * 5 + k) * 3)
      }
    }
    this.coulee.getAttribute('position').needsUpdate = true
    this.coulee.setDrawRange(0, Infinity)
  }

  /** Le trait au sol : épais à l'attaque, plus sec à la fin. */
  private peindre(): void {
    const { trait } = this.points
    const tour = 2 * Math.PI + RECOUVRE
    const depart = this.depart ?? 0
    let segments = 0
    for (let n = 0; n <= AU_TOUR; n++) {
      const a = Math.min(this.fait, (n / AU_TOUR) * tour)
      if ((n / AU_TOUR) * tour < this.fait) segments = n + 1
      const angle = depart + a
      const bout = this.ecrit ? palier(0, 0.22, this.fait - a) : 1
      const large = LARGE * (1 + 0.55 * Math.exp(-a / 0.3)) * (1 - 0.4 * palier(tour - 1.1, tour, a)) * (1 + 0.16 * Math.sin(a * 11) + 0.1 * Math.sin(a * 27)) * (0.25 + 0.75 * bout)
      for (let k = 0; k < 5; k++) {
        const r = this.rayon + (k / 4 - 0.5) * large
        trait.set([this.milieu.x + Math.sin(angle) * r, this.milieu.y + 0.024 + (a > 2 * Math.PI ? 0.004 : 0), this.milieu.z + Math.cos(angle) * r], (n * 5 + k) * 3)
      }
    }
    this.trait.getAttribute('position').needsUpdate = true
    this.trait.setDrawRange(0, Math.min(AU_TOUR, segments) * 4 * 6)
  }

  private noyer(dt: number): void {
    this.deferle += dt
    const u = borner(this.deferle / DEFERLE, 0, 1)
    // Elle se lève sur le trait, puis file vers les bords.
    const parti = borner((this.deferle - 0.22) / (DEFERLE - 0.22), 0, 1)
    const front = this.rayon + COURSE * (1 - (1 - parti) ** 2)
    // La vague partie, il n'y a plus de trait : rien que le lac, comme dans le combat.
    if (parti > 0.15) this.trait.setDrawRange(0, 0)
    const { lac, vague, peau } = this.points
    for (const [n, angle] of ANGLES.entries()) {
      const [dx, dz] = [Math.sin(angle), Math.cos(angle)]
      const loin = Math.min(dx > 0 ? DALLE.x[1] / dx : dx < 0 ? DALLE.x[0] / dx : Infinity, dz > 0 ? DALLE.z[1] / dz : dz < 0 ? DALLE.z[0] / dz : Infinity)
      const ondule = ONDULE * (Math.sin(angle * 17 + this.temps * 0.9) + 0.6 * Math.sin(angle * 41 - this.temps * 1.3)) * 0.6
      const bord = Math.min(loin, this.rayon - DEPASSE - ondule)
      const jusque = Math.min(loin, Math.max(bord, front))
      const places = [jusque, Math.min(jusque, bord + LISERE), bord]
      places.forEach((r, k) => lac.set([this.milieu.x + dx * r, this.milieu.y + 0.02 + 0.001 * k, this.milieu.z + dz * r], (n * 3 + k) * 3))
      // La crête : des langues inégales, qui retombent en arrivant au bord.
      const langue = 0.55 + 0.45 * Math.abs(Math.sin(angle * 23 + 1.7 * Math.sin(angle * 7))) ** 3 + 0.35 * Math.max(0, Math.sin(angle * 9 - this.temps * 4)) ** 2
      const haut = HAUT_DE_VAGUE * langue * palier(0, 0.2, this.deferle) * (1 - palier(0.55, 1, u)) * (1 - 0.75 * palier(loin - 1.5, loin, front))
      for (let k = 0; k < RANGEES; k++) {
        const s = k / (RANGEES - 1)
        // Elle monte, puis sa crête se penche et se retourne vers le dehors.
        const r = Math.min(loin, Math.max(this.rayon, front) - 0.55 + 0.55 * s + 0.9 * haut * s ** 3)
        const y = haut * (Math.sin((Math.PI / 2) * Math.min(1, s * 1.15)) - 0.45 * palier(0.75, 1, s))
        const i = (n * RANGEES + k) * 3
        vague.set([this.milieu.x + dx * r, this.milieu.y + 0.01 + y, this.milieu.z + dz * r], i)
        peau.set([angle, melanger(0.2, 0.8, s), 1], i)
      }
    }
    this.lac.getAttribute('position').needsUpdate = true
    this.lac.setDrawRange(0, Infinity)
    if (u >= 1) return void this.vague.setDrawRange(0, 0)
    this.vague.getAttribute('position').needsUpdate = true
    this.vague.getAttribute('peau').needsUpdate = true
    this.vague.computeVertexNormals()
    this.vague.setDrawRange(0, Infinity)
  }
}
