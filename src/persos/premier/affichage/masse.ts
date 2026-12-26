import * as THREE from 'three'
import { materiau } from '../../../affichage/materiau'
import ENCRE from '../../../affichage/nuanceurs/encre.glsl?raw'
import LIQUIDE from '../../../affichage/nuanceurs/liquide.glsl?raw'
import type { Perso } from '../../../affichage/perso'
import type { Rendu } from '../../../affichage/rendu'
import { borner, melanger, palier } from '../../../commun/maths'
import type { Chemin } from './chemin'
import ENCRE_DE_LA_MASSE from './nuanceurs/masse-encre.frag.glsl?raw'
import COULEURS from './nuanceurs/masse.frag.glsl?raw'
import SOMMETS from './nuanceurs/masse.vert.glsl?raw'
import { type Boule, Peau } from './peau'
import type { Rebond } from './rebond'

/**
 * Chaque goutte de cette encre tient à un os du perso, et a sa place dans la masse qui court.
 * `traine` : son retard sur l'os, en secondes, et son rayon en mètres.
 * `place` : sa distance derrière le nez de la masse, son écart à gauche et en hauteur, et son rayon.
 */
const GOUTTES: readonly { os: string; traine: number; rayon: number; place: readonly [number, number, number, number] }[] = [
  { os: 'tete', traine: 0.02, rayon: 0.07, place: [-0.3, 0, 0.02, 0.2] },
  { os: 'tete', traine: 0.03, rayon: 0.1, place: [0, 0, 0.04, 0.31] },
  { os: 'tete', traine: 0.04, rayon: 0.125, place: [0.2, 0, 0.24, 0.22] },
  { os: 'torse', traine: 0.05, rayon: 0.14, place: [0.36, 0, 0, 0.36] },
  { os: 'torse', traine: 0.06, rayon: 0.14, place: [0.72, 0, 0.05, 0.36] },
  { os: 'torse', traine: 0.075, rayon: 0.13, place: [1.1, 0, 0, 0.32] },
  { os: 'torse', traine: 0.09, rayon: 0.115, place: [0.6, 0, 0.3, 0.22] },
  { os: 'bassin', traine: 0.105, rayon: 0.1, place: [1.45, 0, 0, 0.28] },
  { os: 'bassin', traine: 0.12, rayon: 0.08, place: [1.85, 0, 0, 0.23] },
  { os: 'bassin', traine: 0.135, rayon: 0.055, place: [2.3, 0, 0, 0.18] },
  { os: 'mainG', traine: 0, rayon: 0.1, place: [0.15, 0.28, -0.06, 0.2] },
  { os: 'mainG', traine: 0.06, rayon: 0.085, place: [0.6, 0.34, 0, 0.22] },
  { os: 'mainG', traine: 0.12, rayon: 0.06, place: [1.15, 0.28, 0.04, 0.19] },
  { os: 'mainD', traine: 0, rayon: 0.1, place: [0.15, -0.28, -0.06, 0.2] },
  { os: 'mainD', traine: 0.06, rayon: 0.085, place: [0.6, -0.34, 0, 0.22] },
  { os: 'mainD', traine: 0.12, rayon: 0.06, place: [1.15, -0.28, 0.04, 0.19] },
  { os: 'piedG', traine: 0, rayon: 0.12, place: [1.65, 0.22, 0, 0.16] },
  { os: 'piedG', traine: 0.06, rayon: 0.09, place: [2.75, 0.08, 0, 0.14] },
  { os: 'piedG', traine: 0.12, rayon: 0.065, place: [3.7, 0, 0, 0.08] },
  { os: 'piedD', traine: 0, rayon: 0.12, place: [1.75, -0.22, 0, 0.16] },
  { os: 'piedD', traine: 0.06, rayon: 0.09, place: [3.2, -0.08, 0, 0.11] },
  { os: 'piedD', traine: 0.12, rayon: 0.065, place: [4.3, 0, 0, 0.055] },
]
/** Autant de gouttes font un ruban autour de son corps, à cette distance, en tournant à cette vitesse. */
const [RUBAN, AUTOUR, TOURNE] = [10, 0.5, 5]
/** Pendant une esquive, pas de ruban, et des gouttes de cette part de leur taille : son salto doit se lire. */
const FINES = 0.6
/** La goutte où l'on devine ses yeux. */
const TETE = 1
/** Le milieu de la masse, posée, au-dessus du sol. */
const POSEE = 0.36
/** Écrasée, elle s'étale et s'aplatit. Étirée, elle s'allonge et s'affine. */
const [ETALE, APLATIE, ALLONGE, AFFINE] = [1.1, 0.62, 0.35, 0.3]
/** Elle serpente de cette largeur, en mètres. */
const SERPENTE = 0.34
/** Dans les airs, ses traînées suivent sa vitesse, jusque-là. */
const VENT = 7
/** Chaque goutte est tenue par un ressort : sa vivacité, et ce qui l'amortit. Moins de 1 : elle ballotte. */
const [VIVE, AMORTI] = [23, 0.36]
/** Il fond en commençant par les pieds. */
const DECALAGE = 0.35
const PAS = 1 / 120

/** Ce qui fait vivre son encre liquide : où sont ses yeux, s'ils se voient, sa gauche, son dessus et sa route, le chemin parcouru, l'image. */
export const uniformesLiquides = () => ({
  uTete: { value: new THREE.Vector3() },
  uRepere: { value: new THREE.Matrix3() },
  uYeux: { value: 0 },
  uCoule: { value: 0 },
  uImage: { value: 0 },
})

/** Peint une forme comme son encre : noire, luisante, parcourue de coups de pinceau. */
export function peindreEnLiquide(rendu: Rendu, forme: THREE.BufferGeometry, uniformes: ReturnType<typeof uniformesLiquides>): void {
  const options = { side: THREE.DoubleSide }
  rendu.ajouter({
    aplats: materiau(SOMMETS, [LIQUIDE, COULEURS], uniformes, options),
    encre: materiau(SOMMETS, [ENCRE, ENCRE_DE_LA_MASSE], uniformes, options),
    ombre: true,
  })(forme)
}

/** Son corps en encre : des gouttes qui collent à lui, ou se rassemblent en une masse qui court à sa place. */
export class Masse {
  /** Le milieu de la masse, où son corps vient se fondre. */
  readonly coeur = new THREE.Vector3()
  private readonly peau = new Peau()
  private readonly os: THREE.Object3D[]
  private readonly boules: Boule[] = GOUTTES.map(({ os }, n) => ({ x: 0, y: 0, z: 0, rayon: 0, liee: n < RUBAN - 1 || os === GOUTTES[n + 1]?.os }))
  /** Où elles sont par rapport à lui, et leur vitesse. */
  private readonly ecarts = GOUTTES.map(() => ({ place: new THREE.Vector3(), vitesse: new THREE.Vector3() }))
  private readonly uniformes = uniformesLiquides()
  private vide = true

  constructor(rendu: Rendu, perso: Perso) {
    this.os = GOUTTES.map(({ os }) => perso.os(os))
    peindreEnLiquide(rendu, this.peau.forme, this.uniformes)
  }

  effacer(): void {
    this.vide = true
    this.peau.effacer()
  }

  /**
   * `force` : à quel point il est en encre. `fondu` : 0, elle colle à son corps ; 1, elle est toute la masse.
   * `esquive` : l'encre ne fait que mouiller son corps. `sens` : là où il va. `elan` : sa vitesse. `centre` : le milieu de son corps. `dos` : la direction derrière lui.
   */
  avancer(force: number, fondu: number, esquive: boolean, chemin: Chemin, rebond: Rebond, centre: THREE.Vector3, sens: THREE.Vector3, elan: THREE.Vector3, dos: THREE.Vector3, dt: number): void {
    if (force === 0) return this.effacer()
    const { temps } = chemin
    const allure = Math.max(6, chemin.allure)
    const { ecrase } = rebond.retrouver(0, 0)
    const long = ecrase > 0 ? 1 - 0.3 * ecrase : 1 - ALLONGE * ecrase
    VENT_ICI.copy(elan).clampLength(0, VENT)

    GOUTTES.forEach(({ traine, rayon, place }, n) => {
      const boule = this.boules[n]!
      const part = palier(0, 1 - DECALAGE, fondu - DECALAGE * (n / GOUTTES.length) * (1 - fondu))
      // Collée à lui : sur son os, un peu en arrière, et sans cesse en mouvement.
      this.os[n]!.getWorldPosition(BUT).sub(centre)
      const flotte = 0.03 + traine * 0.7
      BUT.addScaledVector(VENT_ICI, -traine)
      if (n < RUBAN) {
        // Les premières forment un ruban qui tourne autour de lui.
        const tour = temps * TOURNE - n * 0.46
        BUT.set(Math.cos(tour) * AUTOUR, 0.4 - n * 0.09 + 0.12 * Math.sin(tour * 0.7), Math.sin(tour) * AUTOUR).addScaledVector(VENT_ICI, -traine)
      } else BUT.addScaledVector(dos, traine * 0.6)
      BUT.x += Math.sin(temps * 5.1 + n * 2.4) * flotte
      BUT.y += Math.sin(temps * 6.3 + n * 1.7) * flotte - traine * 0.5
      BUT.z += Math.cos(temps * 4.7 + n * 3.1) * flotte
      if (part > 0) BUT.lerp(this.dansLaMasse(place, chemin, rebond, sens, allure, long, n).sub(centre), part)
      boule.rayon = force * (!esquive ? 1 : n < RUBAN ? 0 : FINES) * melanger(rayon * (1 + 0.9 * Math.sin(Math.PI * fondu)), place[3] * (1 + 0.08 * Math.sin(temps * 9 + n * 2)), part)

      const { place: ou, vitesse } = this.ecarts[n]!
      if (this.vide) {
        ou.copy(BUT)
        vitesse.set(0, 0, 0)
      }
      // Les plus loin derrière ballottent davantage.
      const vive = VIVE * (1 - 0.45 * borner(melanger(traine * 6, place[0] / 4, part), 0, 1))
      for (let reste = dt; reste > 1e-6; reste -= PAS) {
        const pas = Math.min(PAS, reste)
        vitesse.addScaledVector(ECART.subVectors(BUT, ou), vive * vive * pas).multiplyScalar(Math.max(0, 1 - 2 * AMORTI * vive * pas))
        ou.addScaledVector(vitesse, pas)
      }
      boule.x = centre.x + ou.x
      boule.y = centre.y + ou.y
      boule.z = centre.z + ou.z
    })
    this.vide = false

    this.peau.envelopper(this.boules)
    const coeur = this.boules[3]!
    this.coeur.set(coeur.x, coeur.y, coeur.z)
    const { uTete, uRepere, uYeux, uCoule, uImage } = this.uniformes
    const tete = this.boules[TETE]!
    uTete.value.set(tete.x, tete.y, tete.z)
    chemin.retrouver(0)
    HAUT.copy(chemin.haut).addScaledVector(sens, -chemin.haut.dot(sens)).normalize()
    COTE.crossVectors(HAUT, sens)
    uRepere.value.set(COTE.x, COTE.y, COTE.z, HAUT.x, HAUT.y, HAUT.z, sens.x, sens.y, sens.z)
    uYeux.value = palier(0.6, 1, fondu)
    uCoule.value = chemin.longueur * 0.3
    uImage.value = Math.floor(temps * 12)
  }

  /** La place d'une goutte dans la masse, dans la ville. */
  private dansLaMasse([recul, cote, haut]: readonly [number, number, number, number], chemin: Chemin, rebond: Rebond, sens: THREE.Vector3, allure: number, long: number, n: number): THREE.Vector3 {
    const depuis = Math.max(0, recul * long) / allure
    chemin.retrouver(depuis)
    const { haut: monte, ecrase } = rebond.retrouver(depuis, Math.max(0, recul))
    const [large, plat] = ecrase > 0 ? [1 + ETALE * ecrase, 1 - APLATIE * ecrase] : [1 + AFFINE * ecrase, 1 + AFFINE * ecrase]
    // Elle tourne et ondule sur elle-même en avançant.
    const vague = SERPENTE * palier(-0.2, 1.6, recul) * Math.sin(chemin.temps * 13 - recul * 2.1)
    const tour = 0.45 * Math.sin(chemin.temps * 7 - recul * 2 + n)
    const [x, y] = [cote * Math.cos(tour) - haut * Math.sin(tour), haut * Math.cos(tour) + cote * Math.sin(tour)]
    return PLACE.copy(chemin.ici)
      .addScaledVector(chemin.cote, x * large + vague)
      .addScaledVector(chemin.haut, monte * (1 - 0.35 * palier(1.5, 4, recul)) + (POSEE + y) * plat)
      .addScaledVector(sens, Math.max(0, -recul) * long)
  }
}

const vecteur = () => new THREE.Vector3()
const [BUT, PLACE, ECART, VENT_ICI, HAUT, COTE] = [vecteur(), vecteur(), vecteur(), vecteur(), vecteur(), vecteur()]
