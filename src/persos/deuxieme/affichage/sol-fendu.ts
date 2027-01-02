import * as THREE from 'three'
import type { Loge } from '../../../affichage/loge'
import ENCRE from '../../../affichage/nuanceurs/encre.glsl?raw'
import { hasard, melanger } from '../../../commun/maths'
import type { Terrain } from '../../../simulation/terrain'
import ENCRE_DU_SOL from './nuanceurs/sol-fendu-encre.frag.glsl?raw'
import COULEURS from './nuanceurs/sol-fendu.frag.glsl?raw'
import SOMMETS from './nuanceurs/sol-fendu.vert.glsl?raw'
import { Volee } from './volee'

type Point = readonly [x: number, z: number]

/** Autant de morceaux restent à la fois. */
const PLACES = 640
const CHAMPS = { centre: 3, coinsA: 4, coinsB: 4, coinsC: 4, penche: 3, vie: 4 } as const
/** Le sol reste fendu ce temps-là, en secondes, puis tout se remet en place, un morceau après l'autre. */
const [DURE, SE_REFERME] = [6, 1.2] as const
/** Une fente reste chaude ce temps-là, en secondes. */
const CHAUDE = 0.55
/** Plus haut ou plus bas que ça, en mètres, ce n'est plus le même sol. */
const MEME_SOL = 0.3
const TOUR = Math.PI * 2

/** Ses pouvoirs de L1 fendent le sol pour de vrai : des plaques de bitume qui se dressent, cernées à l'encre comme toute la ville, et des fentes cassées net. */
export class SolFendu {
  private readonly volee: Volee
  private readonly tirage = hasard(211)
  private numero = 0

  constructor(
    loge: Loge,
    private readonly terrain: Terrain,
  ) {
    this.volee = new Volee(loge, plaque(), CHAMPS, PLACES, { sommets: [SOMMETS], aplats: [COULEURS], encre: [ENCRE, ENCRE_DU_SOL] }, {}, { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 })
  }

  vider(): void {
    this.volee.vider()
  }

  avancer(dt: number): void {
    this.volee.avancer(dt)
  }

  /** Un cratère : des plaques dressées vers le dehors, de plus en plus rares, et de longues fentes qui en partent. */
  cratere(ou: THREE.Vector3, rayon: number): void {
    for (const [de, a, nombre, angle, manque] of [[0.17, 0.33, 11, 0.36, 0.1], [0.35, 0.52, 17, 0.3, 0.3], [0.56, 0.7, 19, 0.2, 0.62]] as const) {
      const debut = this.tirage() * TOUR
      // Deux voisines partagent leur bord : elles viennent du même sol.
      const bords = Array.from({ length: nombre }, (_, i) => ({ a: debut + ((i + this.entre(-0.42, 0.42)) / nombre) * TOUR, de: de * this.entre(0.8, 1.18), vers: a * this.entre(0.82, 1.2) }))
      bords.forEach((un, i) => {
        if (this.tirage() < manque) return
        const autre = bords[(i + 1) % nombre]!
        const fin = autre.a + (i === nombre - 1 ? TOUR : 0)
        const milieu = (un.a + fin) / 2
        const en = (b: number, r: number): Point => [ou.x + Math.cos(b) * r * rayon, ou.z + Math.sin(b) * r * rayon]
        const coins = [en(un.a, un.de), en(fin, autre.de), en(fin, autre.vers), en(melanger(un.a, fin, this.entre(0.25, 0.75)), a * this.entre(1, 1.4)), en(un.a, un.vers)]
        // Son bord du dehors monte, un peu de travers. Les unes à peine, d'autres se dressent.
        const vers = milieu + this.entre(-0.7, 0.7)
        this.dresser(ou.y, coins, [Math.cos(vers), Math.sin(vers)], angle * (this.tirage() < 0.3 ? this.entre(1.3, 2) : this.entre(0.3, 1)), this.entre(0.07, 0.13), (de * rayon) / 40)
      })
    }
    const fentes = 11
    const debut = this.tirage() * TOUR
    for (let i = 0; i < fentes; i++) {
      const long = rayon * (i % 2 ? this.entre(0.5, 0.72) : this.entre(0.8, 1.05))
      this.fendre(ou, debut + ((i + this.entre(-0.25, 0.25)) / fentes) * TOUR, long, this.entre(0.1, 0.17), 2, 40)
    }
  }

  /** Une onde est passée par là : le sol s'ouvre sous elle, et ses plaques s'écartent des deux côtés, de moins en moins. */
  couloir(ou: THREE.Vector3, { x, z }: { readonly x: number; readonly z: number }, long: number, vite: number): void {
    const angle = Math.atan2(z, x)
    this.fendre(ou, angle, long, 0.2, 4, vite, 0.22)
    for (const cote of [1, -1]) {
      for (let la = this.entre(0.3, 0.7); la < long * 0.85; ) {
        const part = la / long
        const [grand, large] = [this.entre(0.55, 1) * (1 - 0.5 * part), this.entre(0.4, 0.7) * (1 - 0.55 * part)]
        const en = (s: number, t: number): Point => [ou.x + x * s - z * t * cote, ou.z + z * s + x * t * cote]
        const pres = this.entre(0.1, 0.2)
        if (this.tirage() < 0.85 - 0.35 * part) {
          const coins = [en(la, pres), en(la + grand * 0.55, pres * this.entre(0.6, 1)), en(la + grand, pres + large * 0.3), en(la + grand * this.entre(0.55, 0.8), pres + large), en(la + grand * 0.1, pres + large * this.entre(0.6, 0.9))]
          // Le bord qui touche la fente se dresse.
          this.dresser(ou.y, coins, [z * cote, -x * cote], this.entre(0.25, 0.5) * (1 - 0.45 * part), this.entre(0.08, 0.14), la / vite)
        }
        la += grand * this.entre(0.95, 1.35)
      }
    }
  }

  /** Une semelle racle le sol : un sillon net, et des miettes de bitume repoussées sur ses bords. */
  sillon(ou: THREE.Vector3, { x, z }: { readonly x: number; readonly z: number }, long: number, duree: number): void {
    const [nombre, points, larges] = [9, [] as Point[], [] as number[]]
    for (let i = 0; i <= nombre; i++) {
      points.push([ou.x + (x * long * i) / nombre, ou.z + (z * long * i) / nombre])
      larges.push(i === 0 || i === nombre ? 0.015 : this.entre(0.05, 0.085))
    }
    this.tracer(ou.y, points, larges, (part) => part * duree)
    for (let i = 0; i < 13; i++) {
      const [s, cote, grand] = [(i + this.entre(0, 0.8)) / 13, i % 2 ? 1 : -1, this.entre(0.07, 0.16)]
      const [cx, cz] = [ou.x + x * long * s - z * cote * this.entre(0.1, 0.15), ou.z + z * long * s + x * cote * this.entre(0.1, 0.15)]
      const tourne = this.tirage() * TOUR
      const coins = Array.from({ length: 5 }, (_, k): Point => [cx + Math.cos(tourne + (k / 5) * TOUR) * grand * this.entre(0.6, 1.1), cz + Math.sin(tourne + (k / 5) * TOUR) * grand * this.entre(0.6, 1.1)])
      this.dresser(ou.y, coins, [z * cote, -x * cote], this.entre(0.3, 0.7), this.entre(0.04, 0.07), s * duree)
    }
  }

  /** Une fente, droite puis cassée, de plus en plus fine, et ses branches. `vite` : elle court à cette vitesse, en m/s. */
  private fendre(ou: THREE.Vector3, angle: number, long: number, large: number, branches: number, vite: number, devie = 0.42, retard = 0): void {
    const nombre = Math.max(3, Math.round(long / 0.62))
    const [points, larges] = [[[ou.x, ou.z]] as Point[], [large * 0.5]]
    let [x, z, penche] = [ou.x, ou.z, this.tirage() < 0.5 ? 1 : -1]
    for (let i = 1; i <= nombre; i++) {
      // Elle se casse d'un côté puis de l'autre, jamais en courbe.
      const sens = angle + penche * this.entre(0.25, 1) * devie
      if (this.tirage() < 0.8) penche = -penche
      const pas = (long / nombre) * this.entre(0.7, 1.3)
      x += Math.cos(sens) * pas
      z += Math.sin(sens) * pas
      points.push([x, z])
      larges.push(i === nombre ? 0 : large * 0.5 * (1 - i / nombre) * this.entre(0.65, 1.25))
      if (i < nombre && branches > 0 && this.tirage() < (branches * 1.3) / nombre) {
        this.fendre(AUTRE.set(x, ou.y, z), sens + (this.tirage() < 0.5 ? 1 : -1) * this.entre(0.5, 0.95), long * this.entre(0.16, 0.3), large * (1 - i / nombre) * 0.75, 0, vite, devie, retard + (long * i) / nombre / vite)
      }
    }
    this.tracer(ou.y, points, larges, (part) => retard + (part * long) / vite)
  }

  /** Une ligne brisée, pleine et pointue, posée sur le sol. `larges` : sa demi-largeur à chaque point. */
  private tracer(haut: number, points: readonly Point[], larges: readonly number[], quand: (part: number) => number): void {
    const bords = points.map(([x, z], i) => {
      const [[ax, az], [bx, bz]] = [points[Math.max(0, i - 1)]!, points[Math.min(points.length - 1, i + 1)]!]
      const long = Math.hypot(bx - ax, bz - az) || 1
      const [nx, nz] = [(-(bz - az) / long) * larges[i]!, ((bx - ax) / long) * larges[i]!]
      return [[x + nx, z + nz], [x - nx, z - nz]] as const
    })
    for (let i = 0; i + 1 < points.length; i++) {
      const [[a, b], [d, c]] = [bords[i]!, bords[i + 1]!]
      this.poser(haut, [a, b, c, d, d], [0, 0, 0], 0, 0, quand(i / (points.length - 1)))
    }
  }

  /** Une plaque se dresse du côté de `vers`, et bascule d'autant, en radians. */
  private dresser(haut: number, coins: readonly Point[], [vx, vz]: Point, angle: number, epais: number, retard: number): void {
    // Elles ont joué : un peu de vide entre deux voisines.
    const [cx, cz] = milieu(coins)
    const serres = coins.map(([x, z]): Point => [cx + (x - cx) * 0.93, cz + (z - cz) * 0.93])
    this.poser(haut, serres, [-vz * angle, this.entre(-0.06, 0.06), vx * angle], epais, 0.02 + epais * 0.35, retard)
  }

  private poser(haut: number, coins: readonly Point[], penche: readonly [number, number, number], epais: number, monte: number, retard: number): void {
    const [x, z] = milieu(coins)
    const sol = this.terrain.sol(x, z, 0, haut + MEME_SOL)
    if (!sol || sol.hauteur < haut - MEME_SOL) return
    const [a, b, c, d, e] = coins.map(([cx, cz]) => [cx - x, cz - z] as const) as [Point, Point, Point, Point, Point]
    const [debut, duree] = [this.volee.temps + retard, DURE + this.tirage() * SE_REFERME]
    this.numero = (this.numero + 1) % 997
    this.volee.naitre(debut + duree, [x, sol.hauteur, z], [...a, ...b], [...c, ...d], [...e, epais, monte], penche, [debut, duree, this.numero, CHAUDE])
  }

  private entre(a: number, b: number): number {
    return melanger(a, b, this.tirage())
  }
}

function milieu(coins: readonly Point[]): Point {
  return [coins.reduce((somme, [x]) => somme + x, 0) / coins.length, coins.reduce((somme, [, z]) => somme + z, 0) / coins.length]
}

/** Une plaque à cinq coins : son dessus, et ses cinq tranches. Une fente n'en garde que le dessus. */
function plaque(): THREE.BufferGeometry {
  const sommets: number[] = []
  const coin = (i: number, haut: number) => sommets.push(i % 5, haut, i === 0 || i === 3 || i === 4 ? -1 : 1)
  for (const i of [1, 2, 3]) [0, i, i + 1].forEach((un) => coin(un, 1))
  for (let i = 0; i < 5; i++) {
    for (const [un, haut] of [[i, 1], [i + 1, 1], [i, 0], [i, 0], [i + 1, 1], [i + 1, 0]] as const) coin(un, haut)
  }
  const forme = new THREE.BufferGeometry().setAttribute('coin', new THREE.Float32BufferAttribute(sommets, 3))
  return forme.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(sommets.length), 3))
}

const AUTRE = new THREE.Vector3()
