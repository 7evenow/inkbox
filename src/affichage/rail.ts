import * as THREE from 'three'
import { borner, melanger, palier } from '../commun/maths'
import type { Evenement } from '../simulation/jeu'
import type { Terrain } from '../simulation/terrain'
import { FormeVive } from './forme-vive'
import type { Gouttes } from './gouttes'
import type { Rendu } from './rendu'
import type { Vue } from './vue'

/** Rails visibles en même temps : celui qu'il trace, et les précédents qui fondent. */
const RAILS = 3
/** Un point tous les tant de mètres, et le nombre gardé : au-delà, le début s'efface. */
const [ECART, POINTS] = [0.3, 160]
/** Devant lui, le rail se dessine déjà sur cette longueur, en tant d'anneaux. */
const [DEVANT, ANNEAUX_DEVANT] = [5.5, 18]
const ANNEAUX = POINTS + ANNEAUX_DEVANT
/** Un gros trait d'encre, et un filet violet qui s'enroule autour : points par anneau, et épaisseur en mètres. */
const [COTES, COTES_FILET] = [8, 4]
const PAR_ANNEAU = COTES + COTES_FILET
const [EPAIS, FIN] = [0.085, 0.034]
/** Le filet fait un tour tous les tant de mètres. */
const TORSADE = 1.7
/** L'encre jaillit devant lui en ce temps, en secondes. Une fois quitté, le rail fond du début à la fin. */
const [JAILLIT, FOND] = [0.12, 1.5]
/** En fondant, il s'affaisse d'autant, en mètres. */
const AFFAISSE = 0.7
/** Il passe au moins à cette hauteur du sol, là où il n'est encore que deviné. */
const AU_RAS = 0.2
/** Il passe par-dessus ce qui ne dépasse pas ses pieds de plus de ça, en montant au plus d'autant par mètre. */
const [ENJAMBE, MONTE] = [2, 0.6]
/** Temps entre deux gouttes, sous ses pieds, puis le long du rail qui fond. */
const [GICLE, GOUTTE] = [0.035, 0.05]
/** Après le numéro du fouet. */
const PREMIER_NUMERO = 49_410

interface Trace {
  readonly forme: FormeVive
  readonly points: THREE.Vector3[]
  /** Points déjà posés. Celui d'après suit ses pieds. */
  poses: number
  /** Combien de points se sont effacés au début : la torsade ne bouge pas. */
  effaces: number
  etat: 'caché' | 'tracé' | 'fond'
  age: number
}

/** Le rail d'encre à l'image : un trait de pinceau qui se dessine devant ses pieds, et fond derrière lui quand il le quitte. */
export class RailDEncre {
  private readonly traces: Trace[]
  private courant = 0
  private attente = 0
  /** Le milieu du trait, d'un bout à l'autre, et son épaisseur : de 0 à 1. */
  private readonly milieu = Array.from({ length: ANNEAUX + 1 }, () => new THREE.Vector3())
  private readonly force = new Float32Array(ANNEAUX + 1)

  constructor(
    rendu: Rendu,
    private readonly gouttes: Gouttes,
    private readonly terrain: Terrain,
  ) {
    const triangles: number[] = []
    for (let a = 0; a < ANNEAUX; a++) {
      for (const [debut, cotes] of [[0, COTES], [COTES, COTES_FILET]] as const) {
        for (let c = 0; c < cotes; c++) {
          const [i, j] = [a * PAR_ANNEAU + debut + c, a * PAR_ANNEAU + debut + ((c + 1) % cotes)]
          triangles.push(i, j + PAR_ANNEAU, j, i, i + PAR_ANNEAU, j + PAR_ANNEAU)
        }
      }
    }
    this.traces = Array.from({ length: RAILS }, (_, rang) => ({
      forme: new FormeVive(rendu, (ANNEAUX + 1) * PAR_ANNEAU, triangles, (sommet) => {
        const filet = sommet % PAR_ANNEAU >= COTES
        return { matiere: filet ? 'violet' : 'encre', numero: PREMIER_NUMERO + rang * 2 + (filet ? 1 : 0) }
      }),
      points: Array.from({ length: POINTS }, () => new THREE.Vector3()),
      poses: 0,
      effaces: 0,
      etat: 'caché',
      age: 0,
    }))
  }

  reagir(evenement: Evenement, vue: Vue): void {
    if (evenement.nom === 'retour') {
      for (const trace of this.traces) trace.etat = 'caché'
    }
    if (evenement.nom !== 'rail') return
    const { x, y, z, vx, vy, vz } = vue
    const allure = Math.hypot(vx, vy, vz) || 1
    const sens = [vx / allure, vy / allure, vz / allure] as const
    if (evenement.genre === 'départ') {
      this.courant = (this.courant + 1) % RAILS
      Object.assign(this.traces[this.courant]!, { etat: 'tracé', poses: 0, effaces: 0, age: 0 })
      const sol = this.terrain.sol(x, z, 0.2, y + 0.3)
      if (sol && sol.hauteur > y - 0.6) this.gouttes.tacher([x, sol.hauteur + 0.01, z], [0, 1, 0], 11, 0.9)
      this.gouttes.eclater([x, y, z], sens, allure * 0.5, 10, sol?.hauteur ?? -Infinity)
    } else this.gouttes.eclater([x, y, z], sens, allure * 0.5, 8, -Infinity)
  }

  avancer(vue: Vue, dt: number): void {
    this.traces.forEach((trace, rang) => {
      if (trace.etat === 'caché') return trace.forme.montrer(0)
      trace.age += dt
      const actif = rang === this.courant
      if (trace.etat === 'tracé' && (!actif || vue.mouvement !== 'rail')) {
        trace.etat = 'fond'
        trace.age = 0
      }
      if (trace.etat === 'fond' && trace.age > FOND) trace.etat = 'caché'
      if (trace.etat === 'tracé') this.poser(trace, vue)
      const anneaux = trace.etat === 'tracé' ? this.tracer(trace, vue) : this.fondre(trace)
      if (anneaux < 2) return trace.forme.montrer(0)
      this.epaissir(trace, anneaux)
      trace.forme.montrer((anneaux - 1) * PAR_ANNEAU * 2, true)
    })
    this.goutter(vue, dt)
  }

  /** Retient par où il passe, un point à la fois. */
  private poser(trace: Trace, { x, y, z }: Vue): void {
    ICI.set(x, y - EPAIS, z)
    const dernier = trace.points[trace.poses - 1]
    if (dernier && dernier.distanceTo(ICI) < ECART) return
    if (trace.poses === POINTS) {
      trace.points.push(trace.points.shift()!)
      trace.poses--
      trace.effaces++
    }
    trace.points[trace.poses++]!.copy(ICI)
  }

  /** Le rail déjà fait, puis ce qui se dessine devant lui. Renvoie le nombre d'anneaux. */
  private tracer(trace: Trace, vue: Vue): number {
    const { milieu, force } = this
    const { poses, points, age } = trace
    for (let a = 0; a < poses; a++) {
      milieu[a]!.copy(points[a]!)
      force[a] = Math.min(1, (a + trace.effaces) / 4 + 0.25)
    }
    // Il continue là où il tourne déjà, et finit en pointe de pinceau.
    const { rail } = vue
    const longueur = Math.min(DEVANT, Math.max(0, rail.reste)) * palier(0, JAILLIT, age)
    const pas = longueur / (ANNEAUX_DEVANT - 1)
    let { cap, pente } = rail
    ICI.set(vue.x, vue.y - EPAIS, vue.z)
    for (let i = 0; i < ANNEAUX_DEVANT; i++) {
      const s = i / (ANNEAUX_DEVANT - 1)
      const point = milieu[poses + i]!.copy(ICI)
      const onde = s * s * 0.09
      point.x += Math.cos(cap) * Math.sin(age * 23 - s * 7) * onde
      point.z -= Math.sin(cap) * Math.sin(age * 23 - s * 7) * onde
      point.y += Math.cos(age * 19 - s * 6) * onde
      force[poses + i] = Math.sqrt(1 - s) * melanger(1, 1.35, palier(0, 0.25, s) * palier(0.6, 0.25, s))
      const temps = (pas / Math.max(1, rail.allure)) * (1 - s)
      cap += rail.virage * temps
      pente += rail.cambre * temps
      ICI.x += Math.sin(cap) * Math.cos(pente) * pas
      ICI.y += Math.sin(pente) * pas
      ICI.z += Math.cos(cap) * Math.cos(pente) * pas
      const sol = this.terrain.sol(ICI.x, ICI.z, 0.05, vue.y + ENJAMBE)
      if (sol && ICI.y < sol.hauteur + AU_RAS) {
        ICI.y = sol.hauteur + AU_RAS
        pente = Math.max(0, pente)
      }
    }
    // Devant un obstacle, il s'élève peu à peu, comme il va le faire.
    for (let i = ANNEAUX_DEVANT - 2; i > 0; i--) {
      const [point, suivant] = [milieu[poses + i]!, milieu[poses + i + 1]!]
      const manque = suivant.y - point.y - pas * MONTE
      if (manque > 0) point.y += manque * palier(0, 0.4, i / (ANNEAUX_DEVANT - 1))
    }
    return poses + ANNEAUX_DEVANT
  }

  /** Il coule du début à la fin : il s'amincit, s'affaisse et se perd en gouttes. */
  private fondre({ points, poses, age }: Trace): number {
    for (let a = 0; a < poses; a++) {
      const s = poses > 1 ? a / (poses - 1) : 1
      const fondu = palier(0, 1, borner((age / FOND) * 1.9 - 0.9 * s, 0, 1))
      const point = this.milieu[a]!.copy(points[a]!)
      point.y -= AFFAISSE * fondu * fondu * (1 + 0.5 * Math.sin(a * 1.9))
      // Des paquets d'encre tiennent un peu plus longtemps que le reste.
      this.force[a] = Math.max(0, 1 - fondu * (1.15 + 0.35 * Math.sin(a * 2.3))) * Math.min(1, a / 4 + 0.25, (poses - 1 - a) / 4)
    }
    return poses
  }

  private epaissir({ forme: { positions, normales }, effaces, age }: Trace, anneaux: number): void {
    const { milieu, force } = this
    for (let a = 0; a < anneaux; a++) {
      const point = milieu[a]!
      SENS.subVectors(milieu[Math.min(anneaux - 1, a + 1)]!, milieu[Math.max(0, a - 1)]!)
      if (SENS.lengthSq() < 1e-8) SENS.set(0, 0, 1)
      SENS.normalize()
      COTE.set(SENS.z, 0, -SENS.x)
      if (COTE.lengthSq() < 1e-6) COTE.set(1, 0, 0)
      COTE.normalize()
      DESSUS.crossVectors(SENS, COTE)
      const rang = a + effaces
      // Le trait vit : des renflements y glissent vers l'arrière.
      const epais = EPAIS * force[a]! * (1 + 0.13 * Math.sin(rang * 0.9 + age * 9) + 0.08 * Math.sin(rang * 2.1 + age * 5))
      const tour = ((rang * ECART) / TORSADE) * Math.PI * 2 + age * 3
      // Le filet reste sur les côtés et dessous : ses pieds se posent sur le trait.
      AXE.copy(point).addScaledVector(COTE, Math.sin(tour) * (epais + FIN * 0.4)).addScaledVector(DESSUS, -Math.abs(Math.cos(tour)) * epais)
      const place = a * PAR_ANNEAU
      anneau(positions, normales, place, COTES, point, epais)
      anneau(positions, normales, place + COTES, COTES_FILET, AXE, FIN * Math.min(1, force[a]!))
    }
  }

  private goutter(vue: Vue, dt: number): void {
    this.attente -= dt
    if (this.attente > 0) return
    if (vue.mouvement === 'rail') {
      this.attente = GICLE
      this.gouttes.semer([vue.x, vue.y - 0.25, vue.z], [vue.vx * 0.3, vue.vy * 0.3 + 1.2, vue.vz * 0.3], -Infinity)
      return
    }
    const trace = this.traces.find(({ etat }) => etat === 'fond')
    if (!trace || trace.poses < 3) return
    this.attente = GOUTTE
    const place = Math.floor(trace.poses * borner((trace.age / FOND) * 1.3 - 0.1, 0, 0.99))
    const { x, y, z } = trace.points[place]!
    this.gouttes.semer([x, y - 0.35, z], [0, -1, 0], this.terrain.sol(x, z, 0.05, y)?.hauteur ?? -Infinity)
  }
}

/** Un tour de points autour de `centre`, en travers de `SENS`. */
function anneau(positions: Float32Array, normales: Float32Array, debut: number, cotes: number, centre: THREE.Vector3, rayon: number): void {
  for (let c = 0; c < cotes; c++) {
    const angle = (c / cotes) * Math.PI * 2
    N.copy(COTE).multiplyScalar(Math.sin(angle)).addScaledVector(DESSUS, Math.cos(angle))
    N.toArray(normales, (debut + c) * 3)
    N.multiplyScalar(rayon).add(centre).toArray(positions, (debut + c) * 3)
  }
}

const vecteur = () => new THREE.Vector3()
const [ICI, SENS, COTE, DESSUS, AXE, N] = [vecteur(), vecteur(), vecteur(), vecteur(), vecteur(), vecteur()]
