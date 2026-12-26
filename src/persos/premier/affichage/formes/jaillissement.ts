import * as THREE from 'three'
import type { Rendu } from '../../../../affichage/rendu'
import { borner, hasard, melanger, palier } from '../../../../commun/maths'
import type { Jet } from '../../simulation/combat/flaque'
import { Fibres } from './fibres'
import { Tranchants } from './tranchants'

/** Il peut en faire sortir une autre avant que la première soit rentrée. */
const A_LA_FOIS = 2
/** Une grande lame au milieu, et des petites autour. */
const LAMES = 6
/** Elles crèvent l'encre en ce temps, y restent, puis y rentrent. En secondes. */
const [SORT, RESTE, RENTRE] = [0.06, 0.5, 0.24]
const [TREMBLE, FREMIT] = [58, 0.06]
/** La grande, en mètres. Pour un mètre de haut : la largeur, l'épaisseur, et de combien la pointe part en avant. */
const GRANDE = 3.4
const [LARGE, EPAIS, COURBE] = [0.24, 0.045, 0.24]
/** Des tentacules, les brins tressés de chacun, et les points le long d'un brin. */
const [TENTACULES, BRINS, ANNEAUX] = [3, 4, 26]
/** Ils sortent autour de lui, à cette distance, montent jusqu'à cette part de leur longueur, puis s'enroulent. En mètres. */
const [AUTOUR, MONTE, SERRE] = [0.6, 0.46, 0.25]
/** Ils l'attrapent en ce temps, et rentrent en celui-ci. */
const [ATTRAPE, LACHE] = [0.09, 0.22]
/** Ceux qu'elle retient par les pieds, au plus, et les fils de chacun. */
const [RETENUS, FILS, LE_LONG] = [6, 3, 8]

interface Lui {
  readonly x: number
  readonly y: number
  readonly z: number
}

/** Ce qui sort de son encre au sol : une grande lame, des tentacules qui tiennent quelqu'un, et les fils qui retiennent les autres par les pieds. */
export class Jaillissement {
  private readonly tranchants: Tranchants
  private readonly fibres: Fibres
  private readonly fils: Fibres
  private readonly tirage = hasard(19)
  private readonly points = Array.from({ length: ANNEAUX }, vecteur)
  private readonly file = Array.from({ length: LE_LONG }, vecteur)
  /** Depuis quand chacun a lâché, en secondes. */
  private readonly laches = new Map<Jet, { depuis: number; x: number; y: number; z: number }>()
  private readonly hasards = Array.from({ length: LAMES }, () => [this.tirage(), this.tirage()] as const)
  private temps = 0

  constructor(rendu: Rendu) {
    this.tranchants = new Tranchants(rendu, LAMES * A_LA_FOIS, 13)
    this.fibres = new Fibres(rendu, TENTACULES * BRINS * A_LA_FOIS, ANNEAUX, (n) => n % BRINS < 2)
    this.fils = new Fibres(rendu, RETENUS * FILS, LE_LONG, (n) => n % FILS === 0)
  }

  effacer(): void {
    this.tranchants.effacer()
    this.fibres.montrer(false)
    this.fils.montrer(false)
    this.laches.clear()
  }

  /** `sol` : la hauteur de la flaque. */
  avancer(jets: readonly { jet: Jet; lui: Lui }[], retenus: readonly Lui[], sol: number, dt: number): void {
    this.temps += dt
    this.trancher(jets.filter(({ jet }) => jet.genre === 'lame' && jet.depuis < SORT + RESTE + RENTRE).slice(-A_LA_FOIS), dt)
    this.enrouler(jets.filter(({ jet }) => jet.genre === 'tentacules').slice(-A_LA_FOIS), dt)
    this.retenir(retenus.slice(0, RETENUS), sol)
  }

  private trancher(jets: readonly { jet: Jet }[], dt: number): void {
    if (jets.length === 0) return this.tranchants.effacer()
    for (let k = 0; k < A_LA_FOIS; k++) {
      for (let n = 0; n < LAMES; n++) {
        const jet = jets[k]?.jet
        if (jet) this.dresser(k * LAMES + n, n, jet)
        else this.tranchants.cacher(k * LAMES + n)
      }
    }
    this.tranchants.montrer(0.6, (this.temps * 2.4) % 1.5, dt)
  }

  private dresser(place: number, n: number, { x, y, z, dx, dz, depuis }: Jet): void {
    const age = depuis - (n === 0 ? 0 : 0.025)
    const [un, deux] = this.hasards[n]!
    const angle = (n / (LAMES - 1)) * Math.PI * 2 + un * 0.5
    const [ex, ez] = n === 0 ? [0, 0] : [Math.sin(angle) * melanger(0.5, 0.8, deux), Math.cos(angle) * melanger(0.5, 0.8, deux)]
    const haut = n === 0 ? GRANDE : melanger(0.9, 1.7, un)
    const sorti = palier(0, SORT, age) * (1 + FREMIT * Math.sin(age * TREMBLE) * Math.exp(-age * 12))
    const rentre = palier(SORT + RESTE, SORT + RESTE + RENTRE, age) ** 1.6
    // La grande montre son plat au joueur. Les petites s'écartent d'elle.
    if (n === 0) DEVANT.set(dz, 0, -dx)
    else DEVANT.set(Math.sin(angle), 0, Math.cos(angle))
    const penche = n === 0 ? 0.05 : 0
    COTE.set(DEVANT.z * Math.cos(penche), Math.sin(penche), -DEVANT.x * Math.cos(penche))
    DROIT.crossVectors(DEVANT, COTE)
    if (n > 0) DROIT.addScaledVector(DEVANT, 0.42).normalize()
    const long = haut * sorti
    this.tranchants.poser(place, (part, { dos, fil, travers }) => {
      const large = LARGE * haut * (1 - part) ** 0.6 * (1 + 0.3 * Math.sin(Math.PI * part)) * palier(0, 0.3, sorti)
      MILIEU.set(x + ex, y - 0.08 - haut * 1.1 * rentre, z + ez).addScaledVector(DROIT, long * part).addScaledVector(DEVANT, COURBE * haut * part * part * sorti)
      dos.copy(MILIEU).addScaledVector(DEVANT, -large * 0.55)
      fil.copy(MILIEU).addScaledVector(DEVANT, large * 0.45)
      travers.copy(COTE).multiplyScalar(EPAIS * haut * (1 - part) ** 0.6)
    })
  }

  private enrouler(jets: readonly { jet: Jet; lui: Lui }[], dt: number): void {
    for (const jet of [...this.laches.keys()]) if (!jets.some((autre) => autre.jet === jet)) this.laches.delete(jet)
    let visibles = 0
    for (let k = 0; k < A_LA_FOIS; k++) {
      const ici = jets[k]
      let part = 0
      let [lx, ly, lz] = [0, 0, 0]
      if (ici) {
        const { jet, lui } = ici
        const lache = this.laches.get(jet)
        if (jet.tient) this.laches.set(jet, { depuis: 0, x: lui.x, y: lui.y, z: lui.z })
        else if (lache) lache.depuis += dt
        const ou = this.laches.get(jet) ?? { depuis: Infinity, x: jet.x, y: jet.y, z: jet.z }
        ;[lx, ly, lz] = [ou.x, ou.y, ou.z]
        part = palier(0, ATTRAPE, jet.depuis) * (1 - palier(0, LACHE, ou.depuis))
      }
      if (part > 0) visibles++
      for (let t = 0; t < TENTACULES; t++) this.tresser(k * TENTACULES + t, t, ici?.jet ?? null, part, lx, ly, lz)
    }
    this.fibres.montrer(visibles > 0)
  }

  /** Un tentacule : il monte de l'encre, puis fait le tour de lui, de la taille aux épaules. */
  private tresser(place: number, t: number, jet: Jet | null, part: number, x: number, y: number, z: number): void {
    const depart = (t / TENTACULES) * Math.PI * 2 + 0.4
    for (let brin = 0; brin < BRINS; brin++) {
      const tresse = (brin / BRINS) * Math.PI * 2
      this.points.forEach((point, a) => {
        const s = (a / (ANNEAUX - 1)) * part
        const libre = borner(s / MONTE, 0, 1)
        const tourne = borner((s - MONTE) / (1 - MONTE), 0, 1)
        const angle = depart + libre * 1.1 + tourne * 5.4
        const loin = melanger(AUTOUR + 0.16 * Math.sin(libre * Math.PI), SERRE, palier(0.35, 1, libre)) - 0.05 * tourne
        const ondule = 0.05 * Math.sin(this.temps * 7 + t * 2 + s * 6) * (1 - libre)
        const sol = jet?.y ?? 0
        const monte = melanger(sol - 0.1, y + 0.72 + 0.16 * t, libre ** 0.8) + tourne * 0.42
        const gros = 0.055 * (1 - 0.7 * s)
        const tour = tresse + s * 14
        point.set(
          melanger(jet?.x ?? 0, x, libre) + Math.sin(angle) * (loin + Math.cos(tour) * gros) + ondule,
          monte + Math.sin(tour) * gros,
          melanger(jet?.z ?? 0, z, libre) + Math.cos(angle) * (loin + Math.cos(tour) * gros),
        )
      })
      this.fibres.poser(place * BRINS + brin, this.points, (s) => 0.062 * (1 - 0.72 * s) * borner(part * 4, 0, 1))
    }
  }

  /** Il s'envole : l'encre s'étire derrière ses pieds, et finit par le ramener. */
  private retenir(retenus: readonly Lui[], sol: number): void {
    const montre = retenus.filter(({ y }) => y > sol + 0.15)
    for (let n = 0; n < RETENUS; n++) {
      const lui = montre[n]
      for (let f = 0; f < FILS; f++) {
        const angle = (f / FILS) * Math.PI * 2 + n
        this.file.forEach((point, a) => {
          if (!lui) return void point.set(0, -50, 0)
          const s = a / (LE_LONG - 1)
          const loin = melanger(0.3, 0.07, s)
          point.set(lui.x + Math.sin(angle) * loin, melanger(sol - 0.04, lui.y + 0.12, s), lui.z + Math.cos(angle) * loin)
        })
        const haut = lui ? lui.y - sol : 0
        // Plus il monte, plus elles s'amincissent, sauf à chaque bout.
        this.fils.poser(n * FILS + f, this.file, (s) => (lui ? melanger(0.05, 0.018, borner(haut / 2.5, 0, 1)) + 0.05 * (2 * s - 1) ** 4 : 0))
      }
    }
    this.fils.montrer(montre.length > 0)
  }
}

const vecteur = () => new THREE.Vector3()
const [DEVANT, COTE, DROIT, MILIEU] = [vecteur(), vecteur(), vecteur(), vecteur()]
