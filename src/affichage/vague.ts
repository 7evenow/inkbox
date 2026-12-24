import * as THREE from 'three'
import { borner, melanger, palier } from '../commun/maths'
import { materiau } from './materiau'
import ENCRE from './nuanceurs/encre.glsl?raw'
import ENCRE_DE_LA_VAGUE from './nuanceurs/vague-encre.frag.glsl?raw'
import COULEURS from './nuanceurs/vague.frag.glsl?raw'
import PINCEAU from './nuanceurs/vague.glsl?raw'
import SOMMETS from './nuanceurs/vague.vert.glsl?raw'
import type { Rendu } from './rendu'

/** Ses voiles : de quel côté chacun se lève, sa largeur et sa hauteur, en mètres. Le dernier reste à plat. */
const VOILES = [
  { cote: 1, ecart: 0.1, large: 1.5, haut: 1.5, phase: 0 },
  { cote: -1, ecart: 0.1, large: 1.5, haut: 1.5, phase: 2.2 },
  { cote: 1, ecart: 0, large: 0.6, haut: 0.02, phase: 0 },
  { cote: -1, ecart: 0, large: 0.6, haut: 0.02, phase: 0 },
] as const
/** Des crins déchirés le long de son corps : leur angle depuis l'échine, et leur longueur en mètres. */
const CRINS = [
  { angle: 0, long: 0.62 },
  { angle: 0.95, long: 0.42 },
  { angle: -0.95, long: 0.42 },
  { angle: 1.9, long: 0.34 },
] as const
/** Son corps, une masse d'encre : demi-largeur, demi-hauteur et hauteur de son milieu, en mètres. D'abord sa tête, tant de mètres devant lui. */
const TETE = [
  [0.8, 0.01, 0.01, 0.93],
  [0.55, 0.15, 0.12, 0.99],
  [0.25, 0.27, 0.25, 1.1],
  [0, 0.22, 0.24, 1.12],
  [-0.3, 0.3, 0.36, 1],
] as const
/** Puis son dos et sa queue, à cet âge de 0 à 1. */
const CORPS = [
  [0, 0.3, 0.36, 1],
  [0.14, 0.44, 0.5, 0.82],
  [0.3, 0.4, 0.38, 0.58],
  [0.55, 0.26, 0.23, 0.38],
  [0.8, 0.12, 0.11, 0.26],
  [1, 0, 0, 0.2],
] as const
/** Tranches qui servent à sa tête. */
const DE_TETE = 12
/** Il serpente vers la queue, de cette largeur. */
const SERPENTE = 0.6
const NAPPES = VOILES.length + CRINS.length + 1
/** Points le long du chemin, et du pied à la crête. */
const [LONG, TRAVERS] = [44, 13]
const PAR_VOILE = LONG * TRAVERS
/** Elle montre ce temps-là de son chemin, en secondes. */
const DUREE = 0.36
const IMAGES = 128
/** Dessins par seconde. */
const CADENCE = 12

/** La grande vague d'encre qui se lève derrière lui, peinte au pinceau. */
export class Vague {
  private readonly forme = new THREE.BufferGeometry()
  private readonly positions = new Float32Array(NAPPES * PAR_VOILE * 3)
  private readonly traits = new Float32Array(NAPPES * PAR_VOILE * 3)
  private readonly uniformes = { uImage: { value: 0 }, uForce: { value: 0 }, uNez: { value: 0 } }
  private readonly passe = Array.from({ length: IMAGES }, () => ({ place: new THREE.Vector3(), dessus: new THREE.Vector3(), chemin: 0, heure: 0 }))
  private tete = 0
  private retenues = 0
  private temps = 0

  constructor(rendu: Rendu) {
    const voile = new Float32Array(NAPPES * PAR_VOILE).map((_, i) => Math.floor(i / PAR_VOILE))
    const triangles: number[] = []
    for (let n = 0; n < NAPPES; n++) {
      for (let a = 0; a < LONG - 1; a++) {
        for (let u = 0; u < TRAVERS - 1; u++) {
          const i = n * PAR_VOILE + a * TRAVERS + u
          triangles.push(i, i + 1, i + TRAVERS, i + 1, i + TRAVERS + 1, i + TRAVERS)
        }
      }
    }
    this.forme.setAttribute('position', new THREE.BufferAttribute(this.positions, 3).setUsage(THREE.DynamicDrawUsage))
    this.forme.setAttribute('trait', new THREE.BufferAttribute(this.traits, 3).setUsage(THREE.DynamicDrawUsage))
    this.forme.setAttribute('voile', new THREE.BufferAttribute(voile, 1))
    this.forme.setIndex(triangles)
    this.forme.setDrawRange(0, 0)
    const options = { side: THREE.DoubleSide }
    rendu.ajouter({
      aplats: materiau(SOMMETS, [PINCEAU, COULEURS], this.uniformes, options),
      encre: materiau(SOMMETS, [ENCRE, PINCEAU, ENCRE_DE_LA_VAGUE], this.uniformes, options),
    })(this.forme)
  }

  effacer(): void {
    this.retenues = 0
    this.forme.setDrawRange(0, 0)
  }

  /** `pied` : sous lui, sur ce qu'il court. `dessus` : la direction qui s'en éloigne. `sens` : là où il va. */
  avancer(force: number, pied: THREE.Vector3, dessus: THREE.Vector3, sens: THREE.Vector3, dt: number): void {
    if (force === 0) return this.effacer()
    if (dt > 0) this.retenir(pied, dessus, dt)
    this.uniformes.uImage.value = Math.floor(this.temps * CADENCE)
    this.uniformes.uForce.value = force
    this.uniformes.uNez.value = this.passe[this.tete]!.chemin + TETE[0][0]
    VERS.copy(sens).addScaledVector(dessus, -sens.dot(dessus)).normalize()
    for (let a = 0; a < LONG; a++) {
      this.dresser(a)
      this.formerLeCorps(a)
    }
    this.forme.setDrawRange(0, Infinity)
    this.forme.attributes.position!.needsUpdate = true
    this.forme.attributes.trait!.needsUpdate = true
  }

  private retenir(pied: THREE.Vector3, dessus: THREE.Vector3, dt: number): void {
    const avant = this.passe[this.tete]!
    this.temps += dt
    this.tete = (this.tete + 1) % IMAGES
    const ici = this.passe[this.tete]!
    const pas = this.retenues > 0 ? avant.place.distanceTo(pied) : 0
    ici.chemin = avant.chemin + pas
    ici.heure = this.temps
    ici.place.copy(pied)
    ici.dessus.copy(dessus)
    this.retenues = Math.min(IMAGES, this.retenues + 1)
  }

  /** Où il est passé il y a tant de temps : remplit ICI, HAUT et COTE, et renvoie le chemin parcouru. */
  private retrouver(depuis: number): number {
    const heure = this.temps - depuis
    let apres = this.passe[this.tete]!
    let avant = apres
    for (let recul = 1; recul < this.retenues && avant.heure > heure; recul++) {
      apres = avant
      avant = this.passe[(this.tete - recul + IMAGES) % IMAGES]!
    }
    const part = apres === avant ? 0 : borner((heure - avant.heure) / (apres.heure - avant.heure), 0, 1)
    ICI.copy(avant.place).lerp(apres.place, part)
    HAUT.copy(avant.dessus).lerp(apres.dessus, part).normalize()
    SENS.subVectors(apres.place, avant.place)
    if (SENS.lengthSq() > 1e-8) COTE.crossVectors(HAUT, SENS).normalize()
    return avant.chemin + (apres.chemin - avant.chemin) * part
  }

  /** Une tranche de la vague, à cet âge. */
  private dresser(a: number): void {
    const age = a / (LONG - 1)
    const chemin = this.retrouver(age * DUREE)
    const allure = palier(4, 18, this.passe[this.tete]!.chemin - chemin + 14 * (1 - age))
    // Elle se lève vite, puis retombe.
    const leve = palier(0.02, 0.5, age) * (1 - 0.55 * palier(0.55, 1, age))
    VOILES.forEach(({ cote, ecart, large, haut, phase }, n) => {
      const houle = 1 + 0.3 * Math.sin(chemin * 1.25 + phase) + 0.12 * Math.sin(chemin * 3.1 + phase)
      let k = (n * PAR_VOILE + a * TRAVERS) * 3
      for (let i = 0; i < TRAVERS; i++) {
        const u = i / (TRAVERS - 1)
        const loin = cote * (ecart + age * 0.55 * (haut > 0.1 ? 1 : 0) + large * (0.15 + 0.85 * age ** 0.7) * (0.25 * u + 0.75 * u * u) * houle)
        const monte = 0.02 + haut * leve * houle * allure * Math.sin(u * Math.PI * 0.68)
        POINT.copy(ICI).addScaledVector(COTE, loin).addScaledVector(HAUT, monte).toArray(this.positions, k)
        this.traits[k] = chemin
        this.traits[k + 1] = u
        this.traits[k + 2] = age
        k += 3
      }
    })
  }

  /** Une tranche de son corps, de son nez au bout de sa queue. */
  private formerLeCorps(a: number): void {
    const enTete = a < DE_TETE
    const place = enTete ? melanger(TETE[0][0], TETE[TETE.length - 1]![0], a / (DE_TETE - 1)) : (a - DE_TETE + 1) / (LONG - DE_TETE)
    const recul = -TETE[TETE.length - 1]![0]
    const allure = Math.max(4, this.allure)
    let chemin = this.retrouver(enTete ? 0 : recul / allure + place * DUREE)
    if (enTete) {
      ICI.addScaledVector(VERS, place)
      COTE.crossVectors(HAUT, VERS).normalize()
      chemin += place
    }
    const [large, haut, milieu] = entre(enTete ? TETE : CORPS, place, enTete)
    const age = enTete ? 0 : place
    const serpente = Math.sin(chemin * 1.15) * SERPENTE * palier(0.05, 0.7, age)
    const gonfle = 1 + 0.16 * Math.sin(chemin * 3.4) * palier(0, 0.1, age)
    ICI.addScaledVector(COTE, serpente)
    const poser = (nappe: number, i: number, x: number, y: number, u: number) => {
      const k = ((VOILES.length + nappe) * PAR_VOILE + a * TRAVERS + i) * 3
      POINT.copy(ICI).addScaledVector(COTE, x).addScaledVector(HAUT, Math.max(0.02, milieu + y)).toArray(this.positions, k)
      this.traits[k] = chemin
      this.traits[k + 1] = u
      this.traits[k + 2] = age
    }
    for (let i = 0; i < TRAVERS; i++) {
      const tour = i / (TRAVERS - 1)
      const [cx, cy] = [Math.sin(tour * Math.PI * 2), -Math.cos(tour * Math.PI * 2)]
      poser(CRINS.length, i, cx * large * gonfle, cy * haut * gonfle, 0.5 * Math.abs(1 - 2 * tour) + (tour > 0.5 ? 2 : 0))
      CRINS.forEach(({ angle, long }, n) => {
        // Ils sortent de sa nuque, et se couchent vers l'arrière.
        const sort = long * (enTete ? palier(0.35, -0.25, place) : 1 - 0.7 * age) * (0.8 + 0.4 * Math.sin(chemin * 2.3 + n * 1.9))
        const [x, y] = [Math.sin(angle), Math.cos(angle)]
        poser(n, i, x * (large * gonfle * 0.85 + sort * tour), y * (haut * gonfle * 0.85 + sort * tour), tour)
      })
    }
  }

  /** Sa vitesse, sur les dernières images. */
  private get allure(): number {
    const ici = this.passe[this.tete]!
    const avant = this.passe[(this.tete - Math.min(3, this.retenues - 1) + IMAGES) % IMAGES]!
    return ici.heure > avant.heure ? (ici.chemin - avant.chemin) / (ici.heure - avant.heure) : 0
  }
}

/** Les mesures de son corps à cette place, entre les deux tranches données les plus proches. */
function entre(tranches: readonly (readonly [number, number, number, number])[], place: number, versLArriere: boolean): [number, number, number] {
  let rang = 1
  while (rang < tranches.length - 1 && (versLArriere ? tranches[rang]![0] > place : tranches[rang]![0] < place)) rang++
  const [de, vers] = [tranches[rang - 1]!, tranches[rang]!]
  const part = borner((place - de[0]) / (vers[0] - de[0]), 0, 1)
  return [melanger(de[1], vers[1], part), melanger(de[2], vers[2], part), melanger(de[3], vers[3], part)]
}

const vecteur = () => new THREE.Vector3()
const [ICI, HAUT, SENS, VERS, POINT] = [vecteur(), vecteur(), vecteur(), vecteur(), vecteur()]
const COTE = new THREE.Vector3(1, 0, 0)
