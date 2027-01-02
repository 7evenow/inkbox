import * as THREE from 'three'
import type { Loge } from '../../../affichage/loge'
import type { Perso } from '../../../affichage/perso'
import { hasard } from '../../../commun/maths'
import { DU_CHAPELET, type Gerbe, type Gerbes } from './gerbes'
import type { Paumes } from './paumes'
import { type Ruban, Trainee } from './trainee'
import type { VueDuDeuxieme } from './vue'

/** Tant qu'elle charge, le temps suspendu, des croix de lumière naissent autour d'elle, une tous les tant, et restent en l'air entre ces deux temps-là : elles y sont encore quand elle n'y est plus. En secondes de jeu. */
const [UNE_CROIX, RESTENT] = [0.0052, [0.55, 1.25]] as const
/** Jusqu'où elles flottent, de côté et vers le haut, et la taille de leurs branches : beaucoup de petites, quelques grandes. En mètres. */
const [AUTOUR, EN_HAUT, PETITES, GRANDES] = [[0.55, 2.1], [0, 2.3], [0.07, 0.3], [0.45, 0.95]] as const
/** Une sur tant est grande, une sur tant est rouge ou rose. */
const [UNE_GRANDE, UNE_ROUGE] = [0.2, 0.24]
/** De petites explosions partent de tout son corps, une tous les tant, en secondes, de cette taille, en mètres. */
const [SUR_ELLE, TAILLE] = [0.012, 0.09]
const DE_SON_CORPS = ['epauleG', 'epauleD', 'avantbrasG', 'avantbrasD', 'cuisseG', 'cuisseD', 'molletG', 'molletD', 'torse']
/** De grands arcs l'entourent : à quel moment chacun s'ouvre, de 0 à 1, son rayon, en mètres, et le temps qu'il met, en secondes. Les derniers s'ouvrent encore sur la place vide. */
const ARCS = [[0.08, 1.5, 0.09], [0.34, 1.1, 0.08], [0.55, 1.9, 0.1], [0.8, 1.7, 0.3], [0.94, 2.3, 0.6]] as const
/** Ses mains brûlent : une étoile dans chacune, une tous les tant, en secondes. */
const DANS_SES_MAINS = 0.02
/** Quand elle part : une étoile nette, puis des traînées fines, droit vers là où elle est déjà. Rien d'autre ne masque la place vide. */
const ELLE_PART: Gerbe = {
  anneaux: [2.6],
  lances: [
    { nombre: 3, ouvre: [0, 0.03], loin: [13, 20], branche: [0.05, 0.1], dure: [0.4, 0.6], retard: [0, 0.03] },
    { nombre: 7, ouvre: [0.03, 0.14], loin: [5, 13], branche: [0.03, 0.07], dure: [0.35, 0.65], retard: [0, 0.08] },
  ],
  couches: [
    { nombre: 1, ouvre: [0, 0], loin: [0, 0], branche: [1.15, 1.15], dure: [0.17, 0.17], retard: [0, 0], large: [0.8, 0.8], creux: [0.4, 0.4], penche: [0, 0] },
    { nombre: 22, ouvre: [0, 3.1], loin: [0.5, 2.4], branche: [0.05, 0.2], dure: [0.5, 1.2], retard: [0, 0.12], large: [0.7, 1], creux: [0.3, 0.42], penche: [-0.05, 0.05] },
  ],
}
/** Le trait qui dit où elle est partie. Et sur sa route, une croix tous les tant, en mètres. */
const TRAIT: Ruban = { large: 0.09, reste: 0.62 }
const [EN_ROUTE, A_COTE] = [3.2, 0.9]

/** La ville se prépare à cette distance devant elle, dès qu'elle s'arme : là où elle va reparaître si elle charge à fond. En mètres. */
const DEVANT = 80

/** Elle s'éclipse : le temps se suspend, tout s'allume autour d'elle, puis il ne reste que des croix de lumière, et un trait qui file à travers la ville. */
export class Disparition {
  private readonly traits: readonly { cote: number; trait: Trainee }[]
  private readonly tirage = hasard(71)
  private readonly membres: readonly THREE.Object3D[]
  private avantUneCroix = 0
  private avantUnEclat = 0
  private dansSesMains = 0
  private arcs = 0
  private route = 0
  private readonly avant = new THREE.Vector3()

  constructor(
    private readonly loge: Loge,
    corps: Perso,
    private readonly gerbes: Gerbes,
    private readonly paumes: Paumes,
  ) {
    this.traits = [1, -1].map((cote) => ({ cote, trait: new Trainee(loge, 60) }))
    this.membres = DE_SON_CORPS.map((nom) => corps.os(nom))
  }

  oublier(): void {
    for (const { trait } of this.traits) trait.oublier()
  }

  avancer(vue: VueDuDeuxieme, dt: number): void {
    const { eclipse } = vue
    ICI.set(vue.x, vue.y + 0.85, vue.z)
    if (eclipse?.phase === 'arme') {
      this.sAllumer(vue, eclipse.place, eclipse.charge, dt)
      this.loge.preparer(vue.x + Math.sin(vue.cap) * DEVANT, vue.z + Math.cos(vue.cap) * DEVANT)
    } else this.arcs = this.avantUneCroix = this.avantUnEclat = 0
    const file = eclipse?.phase === 'file'
    if (file) this.semer()
    this.avant.copy(ICI)
    for (const { cote, trait } of this.traits) trait.avancer(this.paumes.trouver(cote, OU), file ? 1 : 0, dt, TRAIT)
  }

  /** Elle n'est plus là. `vers` : de longueur 1. `force` : ce qu'elle avait chargé, de 0 à 1. */
  partir(vers: THREE.Vector3, force: number): void {
    OU.copy(this.avant)
    this.gerbes.jaillir(ELLE_PART, OU, vers, 0.75 + 0.35 * force)
    this.route = EN_ROUTE * 2
  }

  /** La revoilà : quelques croix se referment sur elle. */
  revenir(vue: VueDuDeuxieme): void {
    ICI.set(vue.x, vue.y + 0.85, vue.z)
    for (let i = 0; i < 9; i++) this.poser(ICI, this.entre(0.3, 1.1), this.entre(-0.7, 0.8), this.entre(0.08, 0.3), this.entre(0.25, 0.55))
    this.gerbes.jaillir(DU_CHAPELET, ICI, HAUT, 0.5)
  }

  private sAllumer({ x, y, z }: VueDuDeuxieme, place: number, charge: number, dt: number): void {
    PIED.set(x, y, z)
    for (this.avantUneCroix -= dt; this.avantUneCroix <= 0; this.avantUneCroix += UNE_CROIX) {
      const grande = this.tirage() < UNE_GRANDE
      this.poser(PIED, grande ? this.entre(1.1, AUTOUR[1]) : this.entre(...AUTOUR), this.entre(...EN_HAUT), grande ? this.entre(...GRANDES) : this.entre(...PETITES), this.entre(...RESTENT))
    }
    while (this.arcs < ARCS.length && place >= ARCS[this.arcs]![0]) {
      VERS.set(this.entre(-0.5, 0.5), this.entre(0.4, 1), this.entre(-0.5, 0.5)).normalize()
      this.gerbes.etoiles.cercler(ICI, VERS.multiplyScalar(0.02), ARCS[this.arcs]![1], ARCS[this.arcs]![2])
      this.arcs++
    }
    this.dansSesMains -= dt
    if (place > 0.2 && this.dansSesMains <= 0) {
      this.dansSesMains = DANS_SES_MAINS
      for (const { cote } of this.traits) this.gerbes.etoiles.naitre(this.paumes.trouver(cote, OU), SUR_PLACE, (0.12 + 0.24 * place + 0.16 * charge) * this.entre(0.8, 1.2), 0.05, { penche: this.entre(-0.12, 0.12), large: 0.85, creux: 0.42 })
    }
    if (place < 0.35) return
    for (this.avantUnEclat -= dt; this.avantUnEclat <= 0; this.avantUnEclat += SUR_ELLE) {
      this.membres[Math.floor(this.tirage() * this.membres.length)]!.getWorldPosition(OU)
      VERS.copy(OU).sub(ICI).normalize()
      this.gerbes.jaillir(DU_CHAPELET, OU.addScaledVector(VERS, 0.1), VERS, TAILLE * (1 + charge) * this.entre(0.7, 1.4))
    }
  }

  /** Des croix marquent sa route, de chaque côté du trait. */
  private semer(): void {
    VERS.copy(ICI).sub(this.avant)
    const loin = VERS.length()
    if (loin < 0.01) return
    VERS.divideScalar(loin)
    for (this.route -= loin; this.route <= 0; this.route += EN_ROUTE) this.poser(OU.copy(ICI).addScaledVector(VERS, this.route), this.entre(0.1, A_COTE), this.entre(-0.6, 0.7), this.entre(0.12, 0.5), this.entre(0.6, 1.1))
  }

  /** Une croix fine, bien droite, qui flotte à peine. */
  private poser(ou: THREE.Vector3, loin: number, haut: number, branche: number, duree: number): void {
    const angle = this.entre(0, Math.PI * 2)
    LA.set(ou.x + Math.sin(angle) * loin, ou.y + haut, ou.z + Math.cos(angle) * loin)
    FLOTTE.set(Math.sin(angle), this.entre(0.2, 1), Math.cos(angle)).multiplyScalar(0.12)
    this.gerbes.etoiles.naitre(LA, FLOTTE, branche, duree, { penche: this.entre(-0.05, 0.05), large: this.entre(0.6, 0.9), creux: 0.3 }, {}, this.tirage() < UNE_ROUGE)
  }

  private entre(a: number, b: number): number {
    return a + (b - a) * this.tirage()
  }
}

const vecteur = () => new THREE.Vector3()
const [ICI, PIED, OU, LA, VERS, FLOTTE] = [vecteur(), vecteur(), vecteur(), vecteur(), vecteur(), vecteur()]
const SUR_PLACE = new THREE.Vector3()
const HAUT = new THREE.Vector3(0, 1, 0)
