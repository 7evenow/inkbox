import * as THREE from 'three'
import type { Loge } from '../../../../affichage/loge'
import { palier } from '../../../../commun/maths'
import { Fibres } from './fibres'

/** Les fibres de chaque tentacule, et les points le long de chacune. */
const [BRINS, ANNEAUX] = [5, 44]
/** Il monte et s'enroule en ce temps, et se retire en celui-ci, en secondes. */
const [SORT, RENTRE] = [0.28, 0.2]
/** Cette part de sa longueur va du sol au membre : le reste s'enroule autour. */
const JUSQU_AU_MEMBRE = 0.56
/** Les tours qu'il fait autour du membre. */
const TOURS = 2.6

/** Ce qu'il saisit : d'un os à l'autre, à quel rayon, et de quel côté d'elle il sort du sol, en radians depuis son cap. */
const PRISES = [
  { de: 'avantbrasG', a: 'mainG', rayon: 0.075, cote: 1.25, loin: 1.5, gros: 0.075 },
  { de: 'avantbrasD', a: 'mainD', rayon: 0.075, cote: -1.25, loin: 1.5, gros: 0.075 },
  { de: 'molletG', a: 'piedG', rayon: 0.11, cote: 2.4, loin: 1.1, gros: 0.095 },
  { de: 'molletD', a: 'piedD', rayon: 0.11, cote: -2.4, loin: 1.1, gros: 0.095 },
  { de: 'bassin', a: 'torse', rayon: 0.22, cote: 3.14, loin: 1.7, gros: 0.11 },
] as const

const vecteur = () => new THREE.Vector3()

/** L'encre l'agrippe : des tentacules sortent du sol et s'enroulent à ses poignets, à ses jambes et à sa taille. Ils suivent ses membres. */
export class Etreinte {
  private readonly fibres = new Array<Fibres>()
  private readonly points = Array.from({ length: ANNEAUX }, vecteur)
  private readonly ancres = PRISES.map(vecteur)
  private tient = false
  private age = 0
  private lache = Infinity

  constructor(loge: Loge) {
    this.fibres = PRISES.map(() => new Fibres(loge, BRINS, ANNEAUX, (n) => n % 2 === 0))
  }

  /** `elle` : où est chacun de ses os. Null : elle est libre. */
  avancer(elle: ((os: string) => THREE.Vector3) | null, sol: number, cap: number, dt: number): void {
    if (elle && !this.tient) {
      this.age = 0
      this.lache = Infinity
      const bassin = elle('bassin')
      for (const [i, { cote, loin }] of PRISES.entries()) this.ancres[i]!.set(bassin.x + Math.sin(cap + cote) * loin, sol - 0.1, bassin.z + Math.cos(cap + cote) * loin)
    }
    if (!elle && this.tient) this.lache = 0
    this.tient = elle !== null
    this.age += dt
    this.lache += dt
    if (elle) this.poser(elle)
    else if (this.lache < RENTRE) this.retirer()
    else for (const fibres of this.fibres) fibres.montrer(false)
  }

  private poser(elle: (os: string) => THREE.Vector3): void {
    for (const [i, { de, a, rayon, gros }] of PRISES.entries()) {
      const sorti = palier(0, SORT, this.age - i * 0.035)
      const serre = 1 + 0.35 * (1 - palier(SORT, SORT + 0.2, this.age)) + 0.08 * Math.sin(this.age * 14 + i)
      const debut = elle(de).clone()
      const bout = elle(a).clone()
      const axe = bout.clone().sub(debut).normalize()
      const travers = vecteur().set(axe.y, -axe.x, 0)
      if (travers.lengthSq() < 0.01) travers.set(0, axe.z, -axe.y)
      travers.normalize()
      const autre = vecteur().crossVectors(axe, travers)
      const ancre = this.ancres[i]!
      // Il arrive sur le membre près de son bout, et remonte le long en s'enroulant.
      const entree = bout.clone().lerp(debut, 0.15)
      const premier = entree.clone().addScaledVector(travers, rayon * serre)
      const coude = ancre.clone().lerp(premier, 0.45).setY(Math.max(ancre.y, premier.y) + 0.55)
      for (let brin = 0; brin < BRINS; brin++) {
        const decale = (brin / BRINS) * Math.PI * 2
        this.points.forEach((point, n) => {
          const s = (n / (ANNEAUX - 1)) * sorti
          if (s <= JUSQU_AU_MEMBRE) {
            const u = s / JUSQU_AU_MEMBRE
            const v = 1 - u
            point.set(0, 0, 0).addScaledVector(ancre, v * v).addScaledVector(coude, 2 * v * u).addScaledVector(premier, u * u)
            const tresse = gros * 1.1 * (1 - 0.6 * u)
            point.x += Math.cos(decale + u * 9 - this.age * 8) * tresse
            point.z += Math.sin(decale + u * 9 - this.age * 8) * tresse
          } else {
            const u = (s - JUSQU_AU_MEMBRE) / (1 - JUSQU_AU_MEMBRE)
            const angle = u * TOURS * Math.PI * 2 + brin * 0.25
            point
              .copy(entree)
              .lerp(debut, u * 0.75)
              .addScaledVector(travers, Math.cos(angle) * (rayon * serre + brin * 0.006))
              .addScaledVector(autre, Math.sin(angle) * (rayon * serre + brin * 0.006))
          }
        })
        this.fibres[i]!.poser(brin, this.points, (part) => gros * 0.62 * (1 - 0.7 * part) * (0.85 + 0.15 * Math.sin(part * 20 - this.age * 18)))
      }
      this.fibres[i]!.montrer(true)
    }
  }

  /** Lâchée, ils rentrent d'un trait dans le sol. */
  private retirer(): void {
    const reste = 1 - this.lache / RENTRE
    for (const [i, { gros }] of PRISES.entries()) {
      const ancre = this.ancres[i]!
      for (let brin = 0; brin < BRINS; brin++) {
        this.points.forEach((point, n) => {
          const s = n / (ANNEAUX - 1)
          point.set(ancre.x + Math.sin(s * 5 + brin) * 0.12 * s, ancre.y + s * 1.2 * reste, ancre.z + Math.cos(s * 5 + brin) * 0.12 * s)
        })
        this.fibres[i]!.poser(brin, this.points, (part) => gros * 0.62 * (1 - 0.8 * part) * reste)
      }
      this.fibres[i]!.montrer(true)
    }
  }
}
