import * as THREE from 'three'
import type { Perso } from '../../src/affichage/perso'

/**
 * Les pans orange, en vraie toile. Chacun est un filet de points reliés par des fils qui ne s'étirent pas : il plie en long, en travers et en biais, et ses deux pointes vivent chacune leur vie.
 * Il est cousu à la ceinture et nulle part ailleurs. Il se pose sur le vrai pantalon, dont habiller.py a relevé la surface : quelques centaines de points, avec leurs os, qu'on déplace à chaque image.
 */

/** Combien de petits pas par seconde. Toujours la même durée : le tissu tombe pareil à 30 et à 144 images par seconde. */
const CADENCE = 480
/** La pesanteur ; l'air qui prend la toile de face ; ce qui calme son élan par rapport au corps ; de combien le bas est plus large que ce que la coupe demande, pour qu'il ondule. */
const [CHUTE, AIR, GLISSE, AISANCE] = [9.81, 0.3, 2, 0.04]
/** À quelle distance du pantalon il se tient, en pixels ; ce que le frottement lui prend ; et jusqu'où un point enfoncé est encore ramené dehors, en pixels. */
const [ECART, FROTTE, PROFOND] = [5, 0.12, 110]
/** En tombant, il se soulève, mais jamais plus haut que ça au-dessus de sa couture (une part de sa longueur) : il n'entre ni dans le pull ni dans le buste. */
const PLAFOND = 0.35
/** Avant d'en arriver là, il pèse de plus en plus : il reste bombé au lieu de s'aplatir contre une limite. En mètres par seconde, par seconde. */
const PESE = 26
/** À quelle vitesse un point enfoncé ressort, en mètres par seconde. */
const SORTIE = 6
/** Ce qui le défroisse, du plus raide au plus souple (en battements par seconde), et ce qui calme ses plis. */
const [RAIDE, SOUPLE, CALME] = [90, 16, 9]
/** La souplesse conseillée, de 0 (raide) à 1 (un foulard). */
export const EN_TOILE = 0.7
/** Deux points d'un même pli, puis d'un bord à l'autre, ne se rapprochent pas plus que ça de leur distance à plat : le tissu ondule, mais ne se replie pas sur lui-même et ne se met pas en boule. */
const [PLI, LARGEUR] = [0.86, 0.72]

/** Ce que habiller.py a relevé : la grille du pan de gauche (fils, puis points le long du fil), la surface qu'il touche, et les os qui la portent. En pixels du dessin. */
interface Releve { fils: number; long: number; fente: [number, number]; grille: number[]; rangs: number; tours: number; surface: number[]; os: string[]; qui: number[]; poids: number[] }

/** Entre quels nœuds d'une liste passe une valeur, et la part de chacun : une courbe douce qui passe par tous les nœuds. */
function parts(noeuds: readonly number[], x: number): [number, number][] {
  const n = noeuds.length
  let k = 0
  while (k < n - 2 && x > noeuds[k + 1]!) k++
  const a = noeuds[k]!, b = noeuds[k + 1]!, long = b - a, t = (x - a) / long
  const [h0, h1, h2, h3] = [2 * t ** 3 - 3 * t ** 2 + 1, t ** 3 - 2 * t ** 2 + t, -2 * t ** 3 + 3 * t ** 2, t ** 3 - t ** 2]
  const r = new Map<number, number>([[k, h0], [k + 1, h2]])
  const pente = (i: number, part: number): void => {
    const [de, vers] = [Math.max(0, i - 1), Math.min(n - 1, i + 1)], p = part * long / (noeuds[vers]! - noeuds[de]!)
    r.set(vers, (r.get(vers) ?? 0) + p)
    r.set(de, (r.get(de) ?? 0) - p)
  }
  pente(k, h1)
  pente(k + 1, h3)
  return [...r]
}

class Toile {
  /** Où sont ses points, où ils étaient, et leur vitesse. */
  private readonly x: Float64Array
  private readonly avant: Float64Array
  private readonly v: Float64Array
  /** 0 : cousu à la ceinture. */
  private readonly libre: Uint8Array
  private readonly appui: Float64Array
  /** Le haut du corps, vu du bassin. */
  private readonly monte: THREE.Vector3
  private readonly liens: { a: Int32Array; b: Int32Array; long: Float64Array; genre: Uint8Array }
  private readonly attache: Float64Array
  private readonly laisse: Float64Array
  private readonly triangles: Int32Array
  private readonly souffle: Float64Array
  private readonly nombre: number
  // la surface qu'il touche
  private readonly s0: Float64Array
  private readonly s1: Float64Array
  private readonly n0: Float64Array
  private readonly n1: Float64Array
  private readonly pres: Int32Array
  private readonly porte: { os: number; local: Float64Array; points: Int32Array }[]
  // le tissu fin, tel qu'il se dessine
  readonly fin: Float64Array
  readonly normales: Float64Array
  private readonly finDe: { ou: Int32Array; part: Float64Array }
  private temps = 0

  constructor(private readonly lu: Releve, cote: 1 | -1, private readonly os: THREE.Object3D[], private readonly bassin: THREE.Object3D, repos: (p: readonly number[]) => THREE.Vector3, private readonly pixel: number) {
    const { fils, long, fente: [apres, des], grille } = lu
    const ici = (i: number, j: number): THREE.Vector3 => repos([grille[(i * long + j) * 3]! * cote, grille[(i * long + j) * 3 + 1]!, grille[(i * long + j) * 3 + 2]!])
    const demi = [0, 0.32, 0.68, 1].map((t) => Math.round(t * apres)), colonnes = [...demi, ...demi.map((i) => fils - 1 - i).reverse()]
    const rangees = [0, 1, 3, 5, 7, 9, des, des + 2, des + 4, des + 6, long - 1]
    const numero = new Map<string, number>(), lieux: THREE.Vector3[] = [], rang: number[] = []
    const point = (c: number, r: number): number => {
      const i = colonnes[c]!, j = rangees[r]!, cousu = j < des && c === 4 ? 3 : c, cle = `${cousu},${r}`      // au-dessus de l'entaille, les deux moitiés n'en font qu'une
      let n = numero.get(cle)
      if (n === undefined) {
        n = lieux.length
        numero.set(cle, n)
        lieux.push(j < des && c === 3 ? ici(i, j).add(ici(i + 1, j)).multiplyScalar(0.5) : ici(colonnes[cousu]!, j))
        rang.push(r)
      }
      return n
    }
    const R = rangees.length, C = colonnes.length
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) point(c, r)
    const n = this.nombre = lieux.length
    this.x = new Float64Array(n * 3)
    this.avant = new Float64Array(n * 3)
    this.v = new Float64Array(n * 3)
    this.souffle = new Float64Array(n * 3)
    this.appui = Float64Array.from(rang, (r) => Math.min(1, 0.12 * Math.max(1, r - 1) ** 1.6))      // près de la couture, la hanche pliée le pousse doucement : là, c'est la ceinture qui le tient
    this.libre = Uint8Array.from(rang, (r) => (r > 1 ? 1 : 0))
    lieux.forEach((p, k) => p.toArray(this.x, k * 3))
    // Les fils : 0 le long et en travers, 1 en biais, 2 un point sur deux (le pli), 3 de loin en loin (la largeur).
    const liens = new Map<string, [number, number, number, number]>()
    const lier = (a: number, b: number, genre: number, plus = 1): void => {
      const cle = a < b ? `${a},${b}` : `${b},${a}`
      if (a !== b && !liens.has(cle)) liens.set(cle, [a, b, lieux[a]!.distanceTo(lieux[b]!) * plus, genre])
    }
    const separe = (c: number, d: number, r: number): boolean => rangees[r]! >= des && (c < 4) !== (d < 4)
    const voisin = (c: number, pas: number, r: number): number => { let d = c + pas; if (rangees[r]! < des && c < 4 && d >= 4) d++; return d }
    const tri: number[] = []
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
      if (rangees[r]! < des && c === 4) continue
      const p = point(c, r), large = 1 + AISANCE * Math.max(0, r - 1) / (R - 2)
      const d = voisin(c, 1, r)
      if (d < C && !separe(c, d, r)) lier(p, point(d, r), 0, large)
      const e = voisin(c, 2, r)
      if (e < C && !separe(c, e, r)) lier(p, point(e, r), 2, large)
      if (r + 2 < R) lier(p, point(c, r + 2), 2)
      if (r + 1 < R) lier(p, point(c, r + 1), 0)
      for (const pas of [3, 4, 6]) { const q = voisin(c, pas, r); if (q < C && !separe(c, q, r)) lier(p, point(q, r), 3) }
      for (const pas of [4, 6]) if (r + pas < R) lier(p, point(c, r + pas), 3)
      for (const [dc, dr] of [[3, 3], [-3, 3]] as const) if (r + dr < R && c + dc >= 0 && c + dc < C && !separe(c, c + dc, r + dr)) lier(p, point(c + dc, r + dr), 3)
    }
    for (let r = 0; r + 1 < R; r++) for (let c = 0; c + 1 < C; c++) {
      if (c === 3) continue                                                   // entre les deux moitiés : rien, ou le même point
      const [a, b, e, d] = [point(c, r), point(c + 1, r), point(c + 1, r + 1), point(c, r + 1)]
      lier(a, e, 1, 1 + AISANCE * r / (2 * R))
      lier(b, d, 1, 1 + AISANCE * r / (2 * R))
      tri.push(a, b, e, a, e, d)
    }
    const tous = [...liens.values()].filter(([a, b]) => this.libre[a] || this.libre[b])
    this.liens = { a: Int32Array.from(tous, (l) => l[0]), b: Int32Array.from(tous, (l) => l[1]), long: Float64Array.from(tous, (l) => l[2]), genre: Uint8Array.from(tous, (l) => l[3]) }
    this.triangles = Int32Array.from(tri)
    // Le bord cousu suit le bassin ; et aucun point ne s'éloigne de lui plus que la longueur de son fil.
    const inverse = bassin.matrixWorld.clone().invert()
    this.monte = repos([0, 0, 1]).sub(repos([0, 0, 0])).normalize().transformDirection(inverse)
    this.attache = new Float64Array(n * 3)
    lieux.forEach((p, k) => p.clone().applyMatrix4(inverse).toArray(this.attache, k * 3))
    this.laisse = new Float64Array(n)
    for (let c = 0; c < C; c++) for (let r = 2, l = 0; r < R; r++) { l += lieux[point(c, r)]!.distanceTo(lieux[point(c, r - 1)]!); this.laisse[point(c, r)] = l * 1.01 }
    this.cousu = new Int32Array(n)
    for (let c = 0; c < C; c++) for (let r = 0; r < R; r++) this.cousu[point(c, r)] = point(c, 1)

    // La surface du pantalon, du short et de la cuisse : chaque point, dit dans le repère de chacun des os qui le portent.
    const m = lu.rangs * lu.tours, par = lu.qui.length / m
    ;[this.s0, this.s1, this.n0, this.n1] = [0, 1, 2, 3].map(() => new Float64Array(m * 3)) as [Float64Array, Float64Array, Float64Array, Float64Array]
    const ranges = new Map<number, { local: number[]; points: number[] }>()
    for (let k = 0; k < m; k++) {
      const p = repos([lu.surface[k * 3]! * cote, lu.surface[k * 3 + 1]!, lu.surface[k * 3 + 2]!])
      for (let q = 0; q < par; q++) {
        const w = lu.poids[k * par + q]!, o = lu.qui[k * par + q]!
        if (!w) continue
        const d = ranges.get(o) ?? { local: [], points: [] }
        ranges.set(o, d)
        const l = p.clone().applyMatrix4(os[o]!.matrixWorld.clone().invert())
        d.local.push(l.x * w, l.y * w, l.z * w, w)
        d.points.push(k)
      }
    }
    this.porte = [...ranges].map(([o, { local, points }]) => ({ os: o, local: Float64Array.from(local), points: Int32Array.from(points) }))
    this.sens = cote
    this.pres = new Int32Array(n)

    // Du filet au tissu fin.
    const ou: number[] = [], part: number[] = []
    const entier = [colonnes[0]!, colonnes[1]!, colonnes[2]!, apres + 0.5, colonnes[5]!, colonnes[6]!, colonnes[7]!], versEntier = [0, 1, 2, 3, 5, 6, 7]
    for (let i = 0; i < fils; i++) for (let j = 0; j < long; j++) {
      const w = new Map<number, number>()
      for (const [r, pr] of parts(rangees, j)) {
        const uni = rangees[r]! < des, gauche = i <= apres
        const col = uni ? parts(entier, i).map(([c, q]) => [versEntier[c]!, q] as const) : parts(gauche ? colonnes.slice(0, 4) : colonnes.slice(4), i).map(([c, q]) => [c + (gauche ? 0 : 4), q] as const)
        for (const [c, q] of col) { const k = point(c, r); w.set(k, (w.get(k) ?? 0) + pr * q) }
      }
      const liste = [...w].sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 16)
      const total = liste.reduce((s, [, q]) => s + q, 0)
      for (let q = 0; q < 16; q++) { ou.push(liste[q]?.[0] ?? 0); part.push((liste[q]?.[1] ?? 0) / total) }
    }
    this.finDe = { ou: Int32Array.from(ou), part: Float64Array.from(part) }
    this.fin = new Float64Array(fils * long * 3)
    this.normales = new Float64Array(fils * long * 3)
  }
  private readonly cousu: Int32Array
  private readonly sens: 1 | -1

  /** Où est le pantalon maintenant, et vers où il regarde. */
  private relever(s: Float64Array, nor: Float64Array): void {
    s.fill(0)
    for (const { os, local, points } of this.porte) {
      const e = this.os[os]!.matrixWorld.elements
      for (let k = 0; k < points.length; k++) {
        const x = local[k * 4]!, y = local[k * 4 + 1]!, z = local[k * 4 + 2]!, w = local[k * 4 + 3]!, p = points[k]! * 3
        s[p] = s[p]! + e[0]! * x + e[4]! * y + e[8]! * z + e[12]! * w
        s[p + 1] = s[p + 1]! + e[1]! * x + e[5]! * y + e[9]! * z + e[13]! * w
        s[p + 2] = s[p + 2]! + e[2]! * x + e[6]! * y + e[10]! * z + e[14]! * w
      }
    }
    const { rangs, tours } = this.lu
    for (let i = 0; i < rangs; i++) for (let j = 0; j < tours; j++) {
      const a = (Math.max(0, i - 1) * tours + j) * 3, b = (Math.min(rangs - 1, i + 1) * tours + j) * 3, c = (i * tours + Math.max(0, j - 1)) * 3, d = (i * tours + Math.min(tours - 1, j + 1)) * 3
      const [ax, ay, az, bx, by, bz] = [s[b]! - s[a]!, s[b + 1]! - s[a + 1]!, s[b + 2]! - s[a + 2]!, s[d]! - s[c]!, s[d + 1]! - s[c + 1]!, s[d + 2]! - s[c + 2]!]
      const x = (ay * bz - az * by) * this.sens, y = (az * bx - ax * bz) * this.sens, z = (ax * by - ay * bx) * this.sens, l = Math.hypot(x, y, z) || 1, p = (i * tours + j) * 3
      nor[p] = x / l
      nor[p + 1] = y / l
      nor[p + 2] = z / l
    }
  }

  /** Le remettre en place, à plat le long de la cuisse. */
  poser(): void {
    const m = this.bassin.matrixWorld
    for (let k = 0; k < this.nombre; k++) ici.fromArray(this.attache, k * 3).applyMatrix4(m).toArray(this.x, k * 3)
    this.v.fill(0)
    this.avant.set(this.x)
    this.relever(this.s1, this.n1)
    this.s0.set(this.s1)
    this.n0.set(this.n1)
    this.cousus.set(this.x)
    for (let k = 0; k < this.nombre; k++) this.pres[k] = this.chercher(k)
  }
  private readonly cousus = new Float64Array(600)

  private chercher(k: number): number {
    const { x, s0 } = this, m = s0.length / 3
    const la = this.pres[k]!, celui = (x[k * 3]! - s0[la * 3]!) ** 2 + (x[k * 3 + 1]! - s0[la * 3 + 1]!) ** 2 + (x[k * 3 + 2]! - s0[la * 3 + 2]!) ** 2
    let mieux = la, d = celui * 0.6                                         // il garde le même appui tant qu'un autre n'est pas nettement plus près : sinon, dans le pli de la hanche, il hésite entre les deux
    for (let q = 0; q < m; q++) {
      const e = (x[k * 3]! - s0[q * 3]!) ** 2 + (x[k * 3 + 1]! - s0[q * 3 + 1]!) ** 2 + (x[k * 3 + 2]! - s0[q * 3 + 2]!) ** 2
      if (e < d) { d = e; mieux = q }
    }
    return mieux
  }

  /** `vent` : à quelle vitesse l'air arrive sur lui, en mètres par seconde. */
  avancer(dt: number, souplesse: number, vent: THREE.Vector3): void {
    const { x, v, avant, libre, liens, s0, s1, n0, n1, pres, nombre, cousus, souffle, triangles } = this, { rangs, tours } = this.lu
    s0.set(s1)
    n0.set(n1)
    this.relever(s1, n1)
    for (let k = 0; k < nombre; k++) pres[k] = this.chercher(k)
    const pas = Math.max(1, Math.ceil(dt * CADENCE - 0.01)), h = dt / pas, m = this.bassin.matrixWorld
    ici.fromArray(this.attache).applyMatrix4(m)
    const allure = [(ici.x - cousus[0]!) / dt, (ici.y - cousus[1]!) / dt, (ici.z - cousus[2]!) / dt] as const      // à quelle vitesse sa couture avance
    const { x: hx, y: hy, z: hz } = ici.copy(this.monte).transformDirection(m)
    const battement = RAIDE * (SOUPLE / RAIDE) ** souplesse, mou = 1 / (battement * h) ** 2, biais = 1 / (110 * h) ** 2
    const ecart = ECART * this.pixel, profond = PROFOND * this.pixel, maille = 24 * this.pixel
    for (let e = 1; e <= pas; e++) {
      const part = e / pas
      this.temps += h
      // L'air : chaque petit triangle de toile le prend de face, et presque pas sur la tranche. Il ne souffle jamais tout à fait droit.
      souffle.fill(0)
      const rafale = 1 + 0.35 * Math.sin(this.temps * 7.3 + this.sens) + 0.22 * Math.sin(this.temps * 17.9 + 2 * this.sens)
      for (let t = 0; t < triangles.length; t += 3) {
        const a = triangles[t]! * 3, b = triangles[t + 1]! * 3, c = triangles[t + 2]! * 3
        const [ux, uy, uz, wx, wy, wz] = [x[b]! - x[a]!, x[b + 1]! - x[a + 1]!, x[b + 2]! - x[a + 2]!, x[c]! - x[a]!, x[c + 1]! - x[a + 1]!, x[c + 2]! - x[a + 2]!]
        let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx
        const l = Math.hypot(nx, ny, nz) || 1
        nx /= l; ny /= l; nz /= l
        const rx = vent.x * rafale - (v[a]! + v[b]! + v[c]!) / 3, ry = vent.y * rafale - (v[a + 1]! + v[b + 1]! + v[c + 1]!) / 3, rz = vent.z * rafale - (v[a + 2]! + v[b + 2]! + v[c + 2]!) / 3
        const vite = Math.min(9, Math.hypot(rx, ry, rz)), face = (rx * nx + ry * ny + rz * nz) * AIR * vite / 2
        for (const p of [a, b, c]) { souffle[p] = souffle[p]! + nx * face; souffle[p + 1] = souffle[p + 1]! + ny * face; souffle[p + 2] = souffle[p + 2]! + nz * face }
      }
      for (let k = 0; k < nombre; k++) {
        const p = k * 3
        avant[p] = x[p]!; avant[p + 1] = x[p + 1]!; avant[p + 2] = x[p + 2]!
        if (libre[k]) {
          const freine = Math.exp(-GLISSE * h)
          for (let q = 0; q < 3; q++) v[p + q] = allure[q]! + (v[p + q]! - allure[q]!) * freine + THREE.MathUtils.clamp(souffle[p + q]!, -45, 45) * h
          v[p + 1] = v[p + 1]! - CHUTE * h
          const c = this.cousu[k]! * 3, dx = x[p]! - x[c]!, dy = x[p + 1]! - x[c + 1]!, dz = x[p + 2]! - x[c + 2]!
          const pese = PESE * h * Math.max(0, (dx * hx + dy * hy + dz * hz) / (Math.hypot(dx, dy, dz) || 1) + 0.3)
          v[p] = v[p]! - hx * pese; v[p + 1] = v[p + 1]! - hy * pese; v[p + 2] = v[p + 2]! - hz * pese
          x[p] = x[p]! + v[p]! * h; x[p + 1] = x[p + 1]! + v[p + 1]! * h; x[p + 2] = x[p + 2]! + v[p + 2]! * h
        } else {
          ici.fromArray(this.attache, p).applyMatrix4(m)
          x[p] = cousus[p]! + (ici.x - cousus[p]!) * part; x[p + 1] = cousus[p + 1]! + (ici.y - cousus[p + 1]!) * part; x[p + 2] = cousus[p + 2]! + (ici.z - cousus[p + 2]!) * part
        }
      }
      // Les fils tiennent leur longueur ; le tissu résiste un peu au biais, et à peine au pli.
      for (let n = 0; n < 2 * liens.a.length; n++) {                          // deux passages : du haut vers le bas, puis en remontant pour les fils qui ne s'étirent pas
        const retour = n >= liens.a.length, l = retour ? 2 * liens.a.length - 1 - n : n
        if (retour && liens.genre[l]) continue
        const ka = liens.a[l]!, kb = liens.b[l]!, a = ka * 3, b = kb * 3, long = liens.long[l]!, genre = liens.genre[l]!
        const dx = x[b]! - x[a]!, dy = x[b + 1]! - x[a + 1]!, dz = x[b + 2]! - x[a + 2]!, d = Math.hypot(dx, dy, dz) || 1e-9, w = libre[ka]! + libre[kb]!
        const mini = genre === 2 ? PLI * long : genre === 3 ? LARGEUR * long : 0
        if (genre === 3 && d >= mini) continue
        const lache = genre === 0 || d < mini ? 0 : genre === 1 ? biais : mou
        const vise = d < mini ? mini : long
        const f = (d - vise) / (w + lache) / d
        if (libre[ka]) { x[a] = x[a]! + dx * f; x[a + 1] = x[a + 1]! + dy * f; x[a + 2] = x[a + 2]! + dz * f }
        if (libre[kb]) { x[b] = x[b]! - dx * f; x[b + 1] = x[b + 1]! - dy * f; x[b + 2] = x[b + 2]! - dz * f }
      }
      for (let k = 0; k < nombre; k++) {
        if (!libre[k]) continue
        const p = k * 3, c = this.cousu[k]! * 3, dx = x[p]! - x[c]!, dy = x[p + 1]! - x[c + 1]!, dz = x[p + 2]! - x[c + 2]!, d = Math.hypot(dx, dy, dz), l = this.laisse[k]!
        const monte = dx * hx + dy * hy + dz * hz - PLAFOND * Math.min(d, l)
        if (monte > 0) {                                                     // il s'arrête là, sans rebondir
          const va = (x[p]! - avant[p]! - allure[0] * h) * hx + (x[p + 1]! - avant[p + 1]! - allure[1] * h) * hy + (x[p + 2]! - avant[p + 2]! - allure[2] * h) * hz, de = Math.max(0, va) - monte
          x[p] = x[p]! - hx * monte; x[p + 1] = x[p + 1]! - hy * monte; x[p + 2] = x[p + 2]! - hz * monte
          avant[p] = avant[p]! + hx * de; avant[p + 1] = avant[p + 1]! + hy * de; avant[p + 2] = avant[p + 2]! + hz * de
        }
        if (d > l) { const f = l / d; x[p] = x[c]! + dx * f; x[p + 1] = x[c + 1]! + dy * f; x[p + 2] = x[c + 2]! + dz * f }
      }
      // Il se pose sur le pantalon.
      for (let k = 0; k < nombre; k++) {
        if (!libre[k]) continue
        const p = k * 3
        const loin2 = (q: number): number => (x[p]! - s0[q]! - (s1[q]! - s0[q]!) * part) ** 2 + (x[p + 1]! - s0[q + 1]! - (s1[q + 1]! - s0[q + 1]!) * part) ** 2 + (x[p + 2]! - s0[q + 2]! - (s1[q + 2]! - s0[q + 2]!) * part) ** 2
        let q = pres[k]!, i = Math.floor(q / tours), j = q % tours, d2 = loin2(q * 3)
        for (let tour = 0; tour < 3; tour++) {                               // le point du pantalon le plus proche n'est jamais loin de celui d'avant
          let [bi, bj] = [i, j]
          for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
            const ii = i + di, jj = j + dj
            if (ii < 0 || jj < 0 || ii >= rangs || jj >= tours) continue
            const e2 = loin2((ii * tours + jj) * 3)
            if (e2 < d2 * (ii === i && jj === j ? 1 : 0.92)) { d2 = e2; bi = ii; bj = jj }
          }
          if (bi === i && bj === j) break
          i = bi; j = bj
        }
        q = pres[k] = i * tours + j
        let [haut, nx, ny, nz, mx, my, mz, total] = [0, 0, 0, 0, 0, 0, 0, 0]
        for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
          const ii = i + di, jj = j + dj
          if (ii < 0 || jj < 0 || ii >= rangs || jj >= tours) continue
          const r = (ii * tours + jj) * 3, w = 1 / (loin2(r) + (maille / 3) ** 2) ** 2
          const ax = n0[r]! + (n1[r]! - n0[r]!) * part, ay = n0[r + 1]! + (n1[r + 1]! - n0[r + 1]!) * part, az = n0[r + 2]! + (n1[r + 2]! - n0[r + 2]!) * part
          haut += w * ((x[p]! - s0[r]! - (s1[r]! - s0[r]!) * part) * ax + (x[p + 1]! - s0[r + 1]! - (s1[r + 1]! - s0[r + 1]!) * part) * ay + (x[p + 2]! - s0[r + 2]! - (s1[r + 2]! - s0[r + 2]!) * part) * az)
          nx += w * ax; ny += w * ay; nz += w * az; total += w
          mx += w * (s1[r]! - s0[r]!); my += w * (s1[r + 1]! - s0[r + 1]!); mz += w * (s1[r + 2]! - s0[r + 2]!)
        }
        haut /= total
        const l = Math.hypot(nx, ny, nz) || 1
        nx /= l; ny /= l; nz /= l
        if (haut >= ecart || haut < -profond || d2 - haut * haut > maille * maille) continue
        // Le contact l'arrête, il ne le lance pas : on corrige aussi d'où il vient, pour qu'il reparte à l'allure du pantalon et pas plus vite.
        const f = Math.min(ecart - haut, SORTIE * h) * this.appui[k]!
        x[p] = x[p]! + nx * f; x[p + 1] = x[p + 1]! + ny * f; x[p + 2] = x[p + 2]! + nz * f
        const vn = ((x[p]! - avant[p]! - mx / total / pas) * nx + (x[p + 1]! - avant[p + 1]! - my / total / pas) * ny + (x[p + 2]! - avant[p + 2]! - mz / total / pas) * nz)
        if (vn > 0) { avant[p] = avant[p]! + nx * vn; avant[p + 1] = avant[p + 1]! + ny * vn; avant[p + 2] = avant[p + 2]! + nz * vn }
        // Ce qui glisse sur la cuisse frotte un peu.
        const sx = x[p]! - avant[p]! - mx / total / pas, sy = x[p + 1]! - avant[p + 1]! - my / total / pas, sz = x[p + 2]! - avant[p + 2]! - mz / total / pas, sn = sx * nx + sy * ny + sz * nz
        x[p] = x[p]! - (sx - sn * nx) * FROTTE; x[p + 1] = x[p + 1]! - (sy - sn * ny) * FROTTE; x[p + 2] = x[p + 2]! - (sz - sn * nz) * FROTTE
      }
      for (let l = 0; l < liens.a.length; l++) {                               // ce que le pantalon vient de trop tirer revient
        if (liens.genre[l]) continue
        const ka = liens.a[l]!, kb = liens.b[l]!, a = ka * 3, b = kb * 3, dx = x[b]! - x[a]!, dy = x[b + 1]! - x[a + 1]!, dz = x[b + 2]! - x[a + 2]!, d = Math.hypot(dx, dy, dz), trop = d - 1.08 * liens.long[l]!
        if (trop <= 0) continue
        const f = trop / d / (libre[ka]! + libre[kb]!)
        if (libre[ka]) { x[a] = x[a]! + dx * f; x[a + 1] = x[a + 1]! + dy * f; x[a + 2] = x[a + 2]! + dz * f }
        if (libre[kb]) { x[b] = x[b]! - dx * f; x[b + 1] = x[b + 1]! - dy * f; x[b + 2] = x[b + 2]! - dz * f }
      }
      for (let k = 0; k < nombre * 3; k++) v[k] = (x[k]! - avant[k]!) / h
      for (let k = 0; k < nombre; k++) {
        const p = k * 3, l = Math.hypot(v[p]! - allure[0], v[p + 1]! - allure[1], v[p + 2]! - allure[2])
        if (l > 9) for (let q = 0; q < 3; q++) v[p + q] = allure[q]! + (v[p + q]! - allure[q]!) * 9 / l
      }
      // Deux points reliés finissent par aller du même pas : les plis se calment, le balancement reste.
      const calme = Math.min(0.5, CALME * h)
      for (let l = 0; l < liens.a.length; l++) {
        const ka = liens.a[l]!, kb = liens.b[l]!
        if (liens.genre[l]! % 2 || !libre[ka] || !libre[kb]) continue
        for (let q = 0; q < 3; q++) { const d = (v[kb * 3 + q]! - v[ka * 3 + q]!) * calme / 2; v[ka * 3 + q] = v[ka * 3 + q]! + d; v[kb * 3 + q] = v[kb * 3 + q]! - d }
      }
    }
    for (let k = 0; k < nombre; k++) if (!libre[k]) for (let q = 0; q < 3; q++) cousus[k * 3 + q] = x[k * 3 + q]!
  }

  /** Le tissu fin, et de quel côté chaque point regarde. */
  tisser(): void {
    const { fin, normales, x, finDe: { ou, part } } = this, { fils, long, fente: [apres, des] } = this.lu
    for (let k = 0; k < fils * long; k++) {
      let [a, b, c] = [0, 0, 0]
      for (let q = k * 16; q < k * 16 + 16; q++) { const w = part[q]!, p = ou[q]! * 3; a += w * x[p]!; b += w * x[p + 1]!; c += w * x[p + 2]! }
      fin[k * 3] = a; fin[k * 3 + 1] = b; fin[k * 3 + 2] = c
    }
    for (let i = 0; i < fils; i++) for (let j = 0; j < long; j++) {
      const coupe = j >= des, g = i === 0 || (coupe && i === apres + 1) ? i : i - 1, d = i === fils - 1 || (coupe && i === apres) ? i : i + 1
      const a = (g * long + j) * 3, b = (d * long + j) * 3, c = (i * long + Math.max(0, j - 1)) * 3, e = (i * long + Math.min(long - 1, j + 1)) * 3
      const [ux, uy, uz, wx, wy, wz] = [fin[b]! - fin[a]!, fin[b + 1]! - fin[a + 1]!, fin[b + 2]! - fin[a + 2]!, fin[e]! - fin[c]!, fin[e + 1]! - fin[c + 1]!, fin[e + 2]! - fin[c + 2]!]
      const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx, l = Math.hypot(nx, ny, nz) || 1, p = (i * long + j) * 3
      normales[p] = nx / l; normales[p + 1] = ny / l; normales[p + 2] = nz / l
    }
  }
}

/** Les deux pans et leur maille à l'écran. `maille` remplace celle du modèle, qui suivait des os. */
export class Toiles {
  readonly maille: THREE.Mesh
  /** À quelle vitesse l'air arrive, en plus de ce que le corps fait lui-même : pour un perso qui court sur place. */
  readonly vent = new THREE.Vector3()
  souplesse = EN_TOILE
  private readonly deux: Toile[]
  private readonly lien: Int32Array
  private readonly retour: Float32Array
  private readonly modele: THREE.Object3D
  private readonly bassin: THREE.Object3D
  private pose = false
  private readonly ou = new THREE.Vector3()

  constructor(perso: Perso, pixel: number) {
    let trouve: THREE.Mesh | undefined, texte = ''
    perso.modele.traverse((o) => {
      if (o.userData['toile']) texte = o.userData['toile'] as string
      if ((o as THREE.Mesh).isMesh && (o.userData['toile'] || o.parent?.userData['toile'])) trouve = o as THREE.Mesh
    })
    const lu = JSON.parse(texte) as Releve, modele = this.modele = perso.modele, bassin = this.bassin = perso.os('bassin')
    const repos = ([a, d, h]: readonly number[]): THREE.Vector3 => new THREE.Vector3(a, h, d).multiplyScalar(pixel).applyMatrix4(modele.matrixWorld)
    this.deux = ([1, -1] as const).map((cote) => {
      const os = lu.os.map((n) => perso.os(cote === 1 ? n : n.replace(/G$/, '_').replace(/D$/, 'G').replace(/_$/, 'D')))
      return new Toile(lu, cote, os, bassin, repos, pixel)
    })
    // Chaque point de la maille retrouve le sien dans le tissu fin.
    const vieille = trouve!, geo = vieille.geometry, pos = geo.attributes['position']!, total = lu.fils * lu.long
    this.lien = new Int32Array(pos.count)
    this.retour = new Float32Array(pos.count)
    const nor = geo.attributes['normal']!
    for (const t of this.deux) { t.poser(); }
    const fins = [1, -1].map((cote) => Array.from({ length: total }, (_, k) => [lu.grille[k * 3]! * cote * pixel, lu.grille[k * 3 + 2]! * pixel, lu.grille[k * 3 + 1]! * pixel]))
    const normale = (cote: number, k: number): THREE.Vector3 => {
      const f = fins[cote]!, i = Math.floor(k / lu.long), j = k % lu.long, a = Math.max(0, i - 1), b = Math.min(lu.fils - 1, i + 1), c = Math.max(0, j - 1), d = Math.min(lu.long - 1, j + 1)
      const u = new THREE.Vector3().fromArray(f[b * lu.long + j]!).sub(new THREE.Vector3().fromArray(f[a * lu.long + j]!)), w = new THREE.Vector3().fromArray(f[i * lu.long + d]!).sub(new THREE.Vector3().fromArray(f[i * lu.long + c]!))
      return u.cross(w)
    }
    for (let k = 0; k < pos.count; k++) {
      const cote = pos.getX(k) > 0 ? 0 : 1, f = fins[cote]!
      let mieux = 0, d = Infinity
      for (let q = 0; q < total; q++) { const e = (f[q]![0]! - pos.getX(k)) ** 2 + (f[q]![1]! - pos.getY(k)) ** 2 + (f[q]![2]! - pos.getZ(k)) ** 2; if (e < d) { d = e; mieux = q } }
      this.lien[k] = cote * total + mieux
      this.retour[k] = Math.sign(normale(cote, mieux).dot(ici.fromBufferAttribute(nor, k))) || 1
    }
    const neuve = new THREE.BufferGeometry()
    neuve.setIndex(geo.index)
    for (const n of ['uv', 'uv1']) if (geo.attributes[n]) neuve.setAttribute(n, geo.attributes[n])
    neuve.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos.count * 3), 3).setUsage(THREE.DynamicDrawUsage))
    neuve.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(pos.count * 3), 3).setUsage(THREE.DynamicDrawUsage))
    neuve.setAttribute('aHaut', new THREE.BufferAttribute(Float32Array.from({ length: pos.count }, (_, k) => pos.getY(k)), 1))      // sa hauteur au repos, pour la matière (`devant`)
    this.maille = new THREE.Mesh(neuve, vieille.material)
    this.maille.name = 'Pans2_toile'
    this.maille.frustumCulled = false
    modele.add(this.maille)
  }

  oublier(): void { this.pose = false }

  avancer(dt: number): void {
    const la = this.bassin.getWorldPosition(ici)
    if (!this.pose || la.distanceTo(this.ou) > 2) {
      for (const t of this.deux) { t.poser(); for (let i = 0; i < 40; i++) t.avancer(1 / 60, this.souplesse, this.vent) }
      this.pose = true
    }
    this.ou.copy(this.bassin.getWorldPosition(ici))
    if (dt > 0) for (const t of this.deux) t.avancer(Math.min(dt, 0.05), this.souplesse, this.vent)
    const [p, n] = ['position', 'normal'].map((q) => this.maille.geometry.attributes[q] as THREE.BufferAttribute) as [THREE.BufferAttribute, THREE.BufferAttribute]
    for (const t of this.deux) t.tisser()
    retourne.copy(this.modele.matrixWorld).invert()
    const total = this.deux[0]!.fin.length / 3
    for (let k = 0; k < this.lien.length; k++) {
      const l = this.lien[k]!, t = this.deux[l < total ? 0 : 1]!, q = (l % total) * 3
      ici.fromArray(t.fin, q).applyMatrix4(retourne).toArray(p.array, k * 3)
      ici.fromArray(t.normales, q).multiplyScalar(this.retour[k]!).transformDirection(retourne).toArray(n.array, k * 3)
    }
    p.needsUpdate = n.needsUpdate = true
  }
}

const ici = new THREE.Vector3()
const retourne = new THREE.Matrix4()
