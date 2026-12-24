import * as THREE from 'three'

/** Une boule de liquide. Près d'une autre, elles se fondent en une seule. */
export interface Boule {
  x: number
  y: number
  z: number
  rayon: number
  /** Elle reste reliée à la suivante par un filet, qui s'amincit en s'étirant. */
  liee: boolean
}

/** Écart entre deux points de la peau, en mètres. Il grandit si le liquide s'étale trop. */
const MAILLE = 0.05
const [CASES, SOMMETS] = [150_000, 16_000]
type Taille = readonly [number, number, number]
/** Une boule plus petite ne se voit pas. */
const TROP_FINE = 0.01
/** Une boule attire ses voisines jusqu'à tant de fois son rayon. */
const PORTEE = 1.8
/** Seule, une boule a exactement le rayon demandé. */
const SEUIL = (1 - 1 / PORTEE ** 2) ** 2
/** Un filet rompt quand il est long comme tant de fois l'épaisseur des boules qu'il relie. */
const ROMPT = 7

/** La peau d'un liquide fait de boules : une seule surface lisse, refaite à chaque image. */
export class Peau {
  readonly forme = new THREE.BufferGeometry()
  private readonly positions = new Float32Array(SOMMETS * 3)
  private readonly normales = new Float32Array(SOMMETS * 3)
  private readonly triangles = new Uint16Array(SOMMETS * 6)
  /** La quantité de liquide à chaque point de la grille, et le sommet posé dans chaque case. */
  private readonly champ = new Float32Array(CASES)
  private readonly pose = new Int32Array(CASES)
  /** Sur chaque ligne de la grille, la première et la dernière case touchées. */
  private readonly premier = new Float32Array(CASES)
  private readonly dernier = new Float32Array(CASES)

  constructor() {
    this.forme.setAttribute('position', new THREE.BufferAttribute(this.positions, 3).setUsage(THREE.DynamicDrawUsage))
    this.forme.setAttribute('normal', new THREE.BufferAttribute(this.normales, 3).setUsage(THREE.DynamicDrawUsage))
    this.forme.setIndex(new THREE.BufferAttribute(this.triangles, 1).setUsage(THREE.DynamicDrawUsage))
    this.effacer()
  }

  effacer(): void {
    this.forme.setDrawRange(0, 0)
  }

  envelopper(boules: readonly Boule[]): void {
    const min = [Infinity, Infinity, Infinity]
    const max = [-Infinity, -Infinity, -Infinity]
    for (const { x, y, z, rayon } of boules) {
      if (rayon < TROP_FINE) continue
      const loin = rayon * PORTEE
      ;[x, y, z].forEach((v, axe) => {
        min[axe] = Math.min(min[axe]!, v - loin)
        max[axe] = Math.max(max[axe]!, v + loin)
      })
    }
    if (min[0] === Infinity) return this.effacer()
    let maille = MAILLE
    let debut: number[]
    let taille: Taille
    for (;;) {
      // La grille reste accrochée à la ville : la peau ne tremble pas quand il avance.
      debut = min.map((v) => Math.floor(v / maille) - 1)
      taille = max.map((v, axe) => Math.ceil(v / maille) + 2 - debut[axe]!) as unknown as Taille
      if (taille[0] * taille[1] * taille[2] <= CASES) break
      maille *= 1.15
    }
    this.champ.fill(0, 0, taille[0] * taille[1] * taille[2])
    this.premier.fill(Infinity, 0, taille[1] * taille[2])
    this.dernier.fill(-1, 0, taille[1] * taille[2])
    boules.forEach((boule, n) => {
      if (boule.rayon < TROP_FINE) return
      const suivante = boules[n + 1]
      this.verser(boule, boule.liee && suivante && suivante.rayon > TROP_FINE ? suivante : boule, debut, maille, taille)
    })
    this.tendre(debut, maille, taille)
  }

  /** Verse le liquide d'une boule, et du filet qui va jusqu'à l'autre. */
  private verser(de: Boule, vers: Boule, debut: number[], maille: number, [nx, ny, nz]: Taille): void {
    const { champ, premier, dernier } = this
    const [ax, ay, az] = [de.x / maille - debut[0]!, de.y / maille - debut[1]!, de.z / maille - debut[2]!]
    let [lx, ly, lz] = [(vers.x - de.x) / maille, (vers.y - de.y) / maille, (vers.z - de.z) / maille]
    const long = Math.hypot(lx, ly, lz)
    const [ra, rb] = [(de.rayon * PORTEE) / maille, (vers.rayon * PORTEE) / maille]
    const tire = (long * PORTEE) / ((ra + rb) * ROMPT)
    if (tire > 1) lx = ly = lz = 0
    const relie = tire <= 1 && long > 0.01
    const creux = relie ? 3.4 * tire * (2 - tire) : 0
    const carre = relie ? 1 / (long * long) : 0
    const r = Math.max(ra, relie ? rb : 0)
    const bas = (a: number, l: number) => Math.max(0, Math.ceil(a + Math.min(0, l) - r))
    const haut = (a: number, l: number, n: number) => Math.min(n - 1, Math.floor(a + Math.max(0, l) + r))
    const [i0, i1, j0, j1, k0, k1] = [bas(ax, lx), haut(ax, lx, nx), bas(ay, ly), haut(ay, ly, ny), bas(az, lz), haut(az, lz, nz)]
    for (let k = k0; k <= k1; k++) {
      const dz = k - az
      for (let j = j0; j <= j1; j++) {
        const dy = j - ay
        const rang = k * ny + j
        for (let i = i0; i <= i1; i++) {
          const dx = i - ax
          let t = (dx * lx + dy * ly + dz * lz) * carre
          t = t < 0 ? 0 : t > 1 ? 1 : t
          const ex = dx - lx * t
          const ey = dy - ly * t
          const ez = dz - lz * t
          const large = (ra + (rb - ra) * t) * (1 - creux * t * (1 - t))
          const loin = (ex * ex + ey * ey + ez * ez) / (large * large)
          if (loin >= 1) continue
          champ[rang * nx + i]! += (1 - loin) * (1 - loin)
          if (i < premier[rang]!) premier[rang] = i
          if (i > dernier[rang]!) dernier[rang] = i
        }
      }
    }
  }

  /** Un sommet par case que la surface traverse, à la moyenne de ses points de passage, puis les faces entre cases voisines. */
  private tendre(debut: number[], maille: number, [nx, ny, nz]: Taille): void {
    const { champ, premier, dernier, pose, positions, normales, triangles } = this
    const pas = [1, nx, nx * ny] as const
    let [sommets, indices] = [0, 0]
    for (let k = 0; k < nz - 1; k++) {
      for (let j = 0; j < ny - 1; j++) {
        // Rien à voir là où aucune goutte n'a coulé.
        const rang = k * ny + j
        const debutLigne = Math.max(0, Math.min(premier[rang]!, premier[rang + 1]!, premier[rang + ny]!, premier[rang + ny + 1]!) - 1)
        const finLigne = Math.min(nx - 2, Math.max(dernier[rang]!, dernier[rang + 1]!, dernier[rang + ny]!, dernier[rang + ny + 1]!))
        for (let i = debutLigne; i <= finLigne; i++) {
          const ici = rang * nx + i
          let dedans = 0
          for (let c = 0; c < 8; c++) {
            const valeur = champ[ici + (c & 1) + (c & 2 ? pas[1] : 0) + (c & 4 ? pas[2] : 0)]!
            COIN[c] = valeur
            if (valeur > SEUIL) dedans |= 1 << c
          }
          if (dedans === 0 || dedans === 255 || sommets >= SOMMETS) continue
          let [px, py, pz, passages] = [0, 0, 0, 0]
          for (const [a, b] of ARETES) {
            if (((dedans >> a) & 1) === ((dedans >> b) & 1)) continue
            const part = (SEUIL - COIN[a]!) / (COIN[b]! - COIN[a]!)
            const [de, vers] = [COINS[a]!, COINS[b]!]
            px += de[0]! + (vers[0]! - de[0]!) * part
            py += de[1]! + (vers[1]! - de[1]!) * part
            pz += de[2]! + (vers[2]! - de[2]!) * part
            passages++
          }
          positions[sommets * 3] = (debut[0]! + i + px / passages) * maille
          positions[sommets * 3 + 1] = (debut[1]! + j + py / passages) * maille
          positions[sommets * 3 + 2] = (debut[2]! + k + pz / passages) * maille
          // La surface est tournée là où il y a de moins en moins de liquide.
          for (let axe = 0; axe < 3; axe++) {
            let pente = 0
            for (let c = 0; c < 8; c++) pente += COINS[c]![axe] ? -COIN[c]! : COIN[c]!
            normales[sommets * 3 + axe] = pente
          }
          pose[ici] = sommets++
          for (let axe = 0; axe < 3; axe++) {
            const bout = 1 << axe
            if ((dedans & 1) === ((dedans >> bout) & 1) || indices + 6 > triangles.length) continue
            const [u, v] = [(axe + 1) % 3, (axe + 2) % 3]
            const place = [i, j, k]
            if (place[u] === 0 || place[v] === 0) continue
            const [du, dv] = [pas[u]!, pas[v]!]
            const quatre = [pose[ici]!, pose[ici - du]!, pose[ici - du - dv]!, pose[ici - dv]!] as const
            const ordre = dedans & 1 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]
            for (const n of ordre) triangles[indices++] = quatre[n]!
          }
        }
      }
    }
    this.forme.setDrawRange(0, indices)
    envoyer(this.forme.getAttribute('position'), sommets * 3)
    envoyer(this.forme.getAttribute('normal'), sommets * 3)
    envoyer(this.forme.index!, indices)
  }
}

/** Seul le début du tableau sert : le reste n'a pas à partir vers la carte graphique. */
function envoyer(attribut: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, nombre: number): void {
  if (!(attribut instanceof THREE.BufferAttribute)) return
  attribut.clearUpdateRanges()
  attribut.addUpdateRange(0, nombre)
  attribut.needsUpdate = true
}

/** Les huit coins d'une case, et ses douze arêtes. */
const COINS = Array.from({ length: 8 }, (_, c) => [c & 1, (c >> 1) & 1, c >> 2] as const)
const ARETES = COINS.flatMap((_, a) => [1, 2, 4].filter((bout) => !(a & bout)).map((bout) => [a, a | bout] as const))
const COIN = new Float32Array(8)
