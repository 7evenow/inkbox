import * as THREE from 'three'
import { attributVif, materiau } from '../../../../affichage/materiau'
import ENCRE from '../../../../affichage/nuanceurs/encre.glsl?raw'
import type { Loge } from '../../../../affichage/loge'
import { borner, hasard, melanger, palier } from '../../../../commun/maths'
import ENCRE_DE_COCON from '../nuanceurs/cocon-encre.frag.glsl?raw'
import COULEURS from '../nuanceurs/cocon.frag.glsl?raw'
import SOMMETS from '../nuanceurs/cocon.vert.glsl?raw'

/** Les pans de la coque, et les points de chacun : en travers, puis de bas en haut. */
const [PANS, COLONNES, LIGNES] = [9, 14, 44]
/** Le temps qu'ils mettent à s'ouvrir et à retomber, en secondes. */
const ECLATE = 0.6
/** Sa silhouette, du sol au sommet : la part de la coulée, son rayon et sa hauteur en mètres. Une goutte posée dans sa flaque. */
const PROFIL: readonly (readonly [number, number, number])[] = [
  [0, 1.1, 0.005],
  [0.09, 1.02, 0.09],
  [0.18, 0.98, 0.2],
  [0.34, 1.02, 0.5],
  [0.54, 0.94, 0.98],
  [0.72, 0.7, 1.38],
  [0.86, 0.38, 1.62],
  [0.95, 0.14, 1.76],
  [1, 0.004, 1.92],
]

/** Son rayon et sa hauteur à cette part de la coulée : une courbe douce par les points du profil. */
function profil(s: number): [number, number] {
  let i = 0
  while (i < PROFIL.length - 2 && s > PROFIL[i + 1]![0]) i++
  const [a, b, c, d] = [PROFIL[Math.max(0, i - 1)]!, PROFIL[i]!, PROFIL[i + 1]!, PROFIL[Math.min(PROFIL.length - 1, i + 2)]!]
  const t = borner((s - b[0]) / (c[0] - b[0]), 0, 1)
  const courbe = (k: 1 | 2) => {
    const [avant, apres] = [((c[k] - a[k]) / (c[0] - a[0])) * (c[0] - b[0]), ((d[k] - b[k]) / (d[0] - b[0])) * (c[0] - b[0])]
    const [t2, t3] = [t * t, t * t * t]
    return (2 * t3 - 3 * t2 + 1) * b[k] + (t3 - 2 * t2 + t) * avant + (-2 * t3 + 3 * t2) * c[k] + (t3 - t2) * apres
  }
  return [Math.max(0.003, courbe(1)), Math.max(0.01, courbe(2))]
}

/**
 * L'encre monte de sa flaque en une seule peau liquide, par grandes langues, se referme sur lui en goutte, bat comme un cœur,
 * se fend de lumière, puis s'ouvre d'un coup en pans qui se rabattent et retombent en encre.
 */
export class Cocon {
  private readonly forme = new THREE.BufferGeometry()
  private readonly positions: Float32Array
  private readonly normales: Float32Array
  private readonly peaux: Float32Array
  private readonly uniformes = { uTemps: { value: 0 }, uFissure: { value: 0 }, uBat: { value: 0 } }
  private readonly pans: { angle: number; tard: number; loin: number }[]
  private readonly ou = new THREE.Vector3()
  private temps = 0
  private monte = 0
  private dure = 1
  private battement = 0
  private fissure = 0
  private coups = 0
  private eclats = Infinity
  private la = false

  constructor(loge: Loge) {
    const parPan = (COLONNES + 1) * (LIGNES + 1)
    this.positions = new Float32Array(PANS * parPan * 3)
    this.normales = new Float32Array(PANS * parPan * 3)
    this.peaux = new Float32Array(PANS * parPan * 3)
    const triangles: number[] = []
    for (let p = 0; p < PANS; p++)
      for (let l = 0; l < LIGNES; l++)
        for (let c = 0; c < COLONNES; c++) {
          const i = p * parPan + l * (COLONNES + 1) + c
          const j = i + COLONNES + 1
          triangles.push(i, i + 1, j, i + 1, j + 1, j)
        }
    this.forme.setAttribute('position', attributVif(this.positions, 3))
    this.forme.setAttribute('normal', attributVif(this.normales, 3))
    this.forme.setAttribute('peau', attributVif(this.peaux, 3))
    this.forme.setIndex(triangles)
    this.forme.setDrawRange(0, 0)
    const options = { side: THREE.DoubleSide }
    loge.ajouter({ aplats: materiau(SOMMETS, COULEURS, this.uniformes, options), encre: materiau(SOMMETS, [ENCRE, ENCRE_DE_COCON], {}, options), ombre: true })(this.forme)
    const tirage = hasard(57)
    this.pans = Array.from({ length: PANS }, (_, n) => ({ angle: ((n + 0.5) / PANS) * Math.PI * 2, tard: 0.16 * tirage(), loin: 0.7 + 0.6 * tirage() }))
  }

  effacer(): void {
    this.la = false
    this.eclats = Infinity
    this.forme.setDrawRange(0, 0)
  }

  /** Autour de `ou`, au sol, il se ferme en `duree` secondes. */
  monter(ou: THREE.Vector3, duree: number): void {
    this.ou.copy(ou)
    this.dure = duree
    this.monte = this.temps = this.battement = this.fissure = this.coups = 0
    this.eclats = Infinity
    this.la = true
  }

  /** Un coup de cœur : il gonfle, retombe, et se fend un peu plus. */
  battre(): void {
    this.battement = 1
    this.coups++
    this.fissure = Math.min(1, this.fissure + 0.27)
  }

  eclater(): void {
    if (this.la) this.eclats = 0
  }

  avancer(dt: number): void {
    if (!this.la) return
    this.temps += dt
    this.monte = Math.min(1, this.monte + dt / this.dure)
    this.battement = Math.max(0, this.battement - dt * 3)
    if (this.eclats !== Infinity) {
      this.eclats += dt
      if (this.eclats >= ECLATE) return this.effacer()
    }
    this.uniformes.uTemps.value = this.temps
    this.uniformes.uBat.value = this.battement
    this.uniformes.uFissure.value = this.eclats === Infinity ? this.fissure : 1
    let i = 0
    for (let p = 0; p < PANS; p++)
      for (let l = 0; l <= LIGNES; l++)
        for (let c = 0; c <= COLONNES; c++, i += 3) {
          const [v, h] = [c / COLONNES, l / LIGNES]
          const s = this.point(p, v, h, ICI)
          this.point(p, v + 1e-3, h, TRAVERS)
          this.point(p, v, h + (h < 1 ? 1e-3 : -1e-3), LONG)
          TRAVERS.sub(ICI)
          LONG.sub(ICI).multiplyScalar(h < 1 ? 1 : -1)
          NORMALE.crossVectors(LONG, TRAVERS)
          if (NORMALE.lengthSq() < 1e-16) NORMALE.set(0, 1, 0)
          NORMALE.normalize()
          this.positions.set([ICI.x, ICI.y, ICI.z], i)
          this.normales.set([NORMALE.x, NORMALE.y, NORMALE.z], i)
          this.peaux.set([this.angle(p, v, s), s, 2 * Math.min(v, 1 - v)], i)
        }
    this.forme.setDrawRange(0, PANS * COLONNES * LIGNES * 6)
    for (const nom of ['position', 'normal', 'peau']) this.forme.getAttribute(nom).needsUpdate = true
  }

  /** La déchirure entre deux pans ondule : les deux voisins la partagent, la coque fermée n'a pas de couture. */
  private angle(p: number, v: number, s: number): number {
    const bord = (n: number) => {
      const k = ((n % PANS) + PANS) % PANS
      return (n / PANS) * Math.PI * 2 + (0.16 * Math.sin(s * 8 + k * 2.7) + 0.07 * Math.sin(s * 23 + k * 5.1)) * palier(0, 0.25, s)
    }
    return melanger(bord(p), bord(p + 1), v)
  }

  /** Le point d'un pan : `v` en travers, `h` de sa base au bout de la coulée. Renvoie la part du profil où il est. */
  private point(p: number, v: number, h: number, ici: THREE.Vector3): number {
    const t = this.temps
    const { angle: milieu, tard, loin } = this.pans[p]!
    // Jusqu'où l'encre est montée sous cet angle : de grandes langues inégales, qui se rejoignent au sommet.
    const a = this.angle(p, v, h)
    const langue = 0.3 * Math.max(0, Math.sin(3 * a + 0.7)) ** 2 + 0.2 * Math.max(0, Math.sin(7 * a - 1.3 + t * 1.2)) ** 3 - 0.12 + 0.09 * Math.sin(2 * a - t * 2)
    const front = borner(this.monte * 1.08 + langue * (1 - this.monte) * palier(0, 0.25, this.monte), 0, 1)
    const s = h * front
    let [rayon, haut] = profil(s)
    const ventre = Math.sin(Math.PI * borner(s, 0, 1))
    // Des plis qui coulent, un bourrelet au bord de la vague, et le cœur qui la gonfle.
    rayon *= 1 + (0.085 * Math.sin(5 * a + 2.1 * Math.sin(s * 5 + t * 1.7) + s * 4) + 0.035 * Math.sin(11 * a - s * 9 + t * 3)) * palier(0.05, 0.3, s) * (1 - palier(0.8, 1, s))
    // Des bosses inégales qui glissent, et de l'intérieur, à chaque coup, quelque chose qui la pousse.
    rayon *= 1 + (0.09 * Math.sin(2 * a + 1.3) * Math.sin(s * 7 + t * 0.9) + 0.06 * Math.sin(3 * a - 2 + t * 0.7) * Math.sin(s * 12 - t * 1.4)) * ventre
    const pousse = Math.max(0, Math.cos(a - this.coups * 2.4)) ** 12 * Math.exp(-(((s - 0.42 - 0.13 * (this.coups % 3)) / 0.11) ** 2))
    rayon += 0.3 * pousse * Math.sin(Math.PI * this.battement)
    rayon += 0.1 * Math.exp(-(((1 - h) / 0.07) ** 2)) * (1 - palier(0.82, 1, this.monte)) * palier(0, 0.1, this.monte)
    rayon *= 1 + 0.12 * Math.sin(Math.PI * this.battement) * ventre
    haut *= 1 + 0.05 * Math.sin(Math.PI * this.battement) * s
    // Elle tourne lentement sur elle-même, en se vrillant.
    let tour = a + 0.55 * s + 0.12 * t
    if (this.eclats === Infinity) {
      ici.set(this.ou.x + Math.sin(tour) * rayon, this.ou.y + haut, this.ou.z + Math.cos(tour) * rayon)
      return s
    }
    // Elle s'ouvre : chaque pan bascule vers le dehors autour de sa base, s'effile en langue, et retombe dans la flaque.
    const u = borner((this.eclats / ECLATE - tard) / (1 - tard), 0, 1)
    const ouvre = (1 - (1 - u) ** 2.4) * 2.1 * palier(0.05, 0.3, s)
    // En langue pointue, puis en filet, jusqu'à rien : à plat au sol, l'encre de la flaque prend le relais.
    const effile = (1 - 0.45 * u - 0.55 * s * palier(0, 0.35, u)) * (1 - palier(0.55, 1, u))
    const centre = milieu + 0.55 * s + 0.12 * t
    tour = centre + (tour - centre) * Math.max(0, effile)
    const [pivot, base] = [profil(0.18)[0], 0.14]
    const [dr, dh] = [rayon - pivot, haut - base]
    const [cos, sin] = [Math.cos(ouvre), Math.sin(ouvre)]
    let r = pivot + dr * cos + dh * sin + 2.4 * loin * u * palier(0, 0.5, s)
    let y = base + dh * cos - dr * sin - 1.6 * u * u * s
    r = melanger(rayon, r, palier(0.05, 0.25, s))
    y = Math.max(0.01 + 0.002 * p, melanger(haut, y, palier(0.05, 0.25, s)) * (1 - palier(0.65, 1, u)))
    ici.set(this.ou.x + Math.sin(tour) * r, this.ou.y + y, this.ou.z + Math.cos(tour) * r)
    return s
  }
}

const vecteur = () => new THREE.Vector3()
const [ICI, TRAVERS, LONG, NORMALE] = [vecteur(), vecteur(), vecteur(), vecteur()]
