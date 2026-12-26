import * as THREE from 'three'
import { type Perso, uniformesFondu } from '../../../affichage/perso'
import type { Rendu } from '../../../affichage/rendu'
import { approcher, melanger, palier } from '../../../commun/maths'
import type { Evenement } from '../simulation/evenements'
import { Chemin } from './chemin'
import type { Gouttes } from './gouttes'
import { Masse } from './masse'
import { Rebond } from './rebond'
import { Vague } from './vague'
import type { VueDuPremier } from './vue'

/** Il noircit et se couvre d'encre en ce temps-là, puis ses couleurs reviennent. En secondes. */
const [NOIRCIT, REVIENT] = [0.09, 0.4]
/** Son corps fond dans la masse, puis en ressort. */
const [FOND, RESSORT] = [0.22, 0.26]
/** Tant qu'il court en encre, il est cette masse : elle coule aussi par-dessus les obstacles. */
const EN_MASSE = ['course d’encre', 'mur d’encre', 'franchir', 'monter', 'saut de chat']
/** Un petit saut ou une marche ne suffit pas à lui rendre son corps. */
const EN_LAIR = 0.07
/** Ses gerbes d'encre, quand il vole ou qu'il s'accroche : cette part de ce qu'elles sont en course. */
const GERBES_EN_LAIR = 0.5
/** L'esquive parfaite le change en la même encre, entre ces deux moments du geste. */
const [PLONGE, EMERGE] = [0.06, 0.6]
/** Temps entre deux gouttes laissées en route. */
const RYTHME = 0.045
/** Le milieu de son corps, au-dessus de ses pieds, et son écart avec le mur, de là où le jeu le place. */
const [MILIEU, DU_MUR] = [0.9, 0.34]

/** La course d'encre à l'image : il fond en une masse liquide qui rebondit, et reprend sa forme, couvert d'encre, dès qu'il vole ou s'accroche. */
export class EffetDeLaCourse {
  private readonly chemin = new Chemin()
  private readonly rebond = new Rebond()
  private readonly masse: Masse
  private readonly vague: Vague
  /** De 0 à 1 : à quel point il est en encre, et à quel point son corps a fondu dans la masse. */
  private force = 0
  private fondu = 0
  /** L'encre lui vient d'une esquive, et non de sa course. */
  private esquive = false
  private horsSol = Infinity
  private attente = 0
  private readonly dessus = new THREE.Vector3(0, 1, 0)
  /** Du milieu de son corps à ce sur quoi il court. */
  private ecart = MILIEU

  constructor(
    rendu: Rendu,
    private readonly perso: Perso,
    private readonly gouttes: Gouttes,
  ) {
    this.masse = new Masse(rendu, perso)
    this.vague = new Vague(rendu)
  }

  /** Vrai à l'image où la masse touche ce qu'elle court. */
  get rebondit(): boolean {
    return this.rebond.touche && this.fondu > 0.5
  }

  reagir(evenement: Evenement, vue: VueDuPremier): void {
    if (evenement.nom === 'retour') this.effacer()
    const { x, y, z, vx, vy, vz, appui } = vue
    if (evenement.nom === 'reception' && vue.liquide) {
      const force = palier(4, 20, evenement.choc)
      this.rebond.tomber()
      this.gouttes.tacher([x, y + 0.01, z], [0, 1, 0], 8 + Math.round(6 * force), 0.7 + 0.4 * force)
      this.gouttes.eclater([x, y + 0.1, z], [0, 1, 0], 1 + 3 * force, 6 + Math.round(8 * force), y)
    }
    if (evenement.nom !== 'course d’encre') return
    const allure = Math.hypot(vx, vy, vz) || 1
    const sens = [vx / allure, vy / allure, vz / allure] as const
    const milieu = [x, y + MILIEU, z] as const
    if (evenement.genre === 'mur') {
      this.rebond.tomber()
      this.gouttes.tacher([x - appui.nx * DU_MUR, y + 0.5, z - appui.nz * DU_MUR], [appui.nx, 0, appui.nz], 12, 1)
    } else if (evenement.genre === 'fin') this.gouttes.eclater(milieu, sens, allure * 0.6, 9, y)
    else {
      if (evenement.genre === 'départ') this.rebond.tomber()
      if (vue.auSol) this.gouttes.tacher([x, y + 0.01, z], [0, 1, 0], 10, 0.9)
      this.gouttes.eclater(milieu, allure > 2 ? sens : [0, 1, 0], allure * 0.3, 10, evenement.genre === 'envol' ? -Infinity : y)
    }
  }

  /** À appeler une fois sa pose choisie : l'encre part de son corps. */
  avancer(vue: VueDuPremier, dt: number): void {
    const { chemin, rebond } = this
    const court = vue.liquide && EN_MASSE.includes(vue.mouvement)
    this.horsSol = court ? 0 : this.horsSol + dt
    const esquive = vue.mouvement === 'esquive' && vue.esquive.parfaite && vue.placeDEsquive > PLONGE && vue.placeDEsquive < EMERGE
    if (esquive !== this.esquive && (esquive || vue.liquide || this.force === 0)) this.esquive = esquive
    const enEncre = vue.liquide || esquive
    this.force = approcher(this.force, enEncre ? 1 : 0, dt / (enEncre ? NOIRCIT : REVIENT))
    const coule = court || (vue.liquide && this.horsSol < EN_LAIR && !vue.auSol)
    this.fondu = approcher(this.fondu, coule ? 1 : 0, dt / (coule ? FOND : RESSORT))

    const { uSens, uNoirceur, uLiquide, uMasse, uPieds } = uniformesFondu
    const { vx, vy, vz } = vue
    const allure = Math.hypot(vx, vy, vz)
    if (this.force > 0 && vue.mouvement !== 'dash' && allure > 1) {
      SENS.set(vx / allure, vy / allure, vz / allure)
      if (uSens.value.dot(SENS) < 0) uSens.value.copy(SENS)
      else uSens.value.lerp(SENS, 1 - Math.exp(-25 * dt)).normalize()
    }
    this.seTourner(vue, allure, dt)

    // L'encre le recouvre, puis il a sa forme transformée. Au retour, ses couleurs percent peu à peu.
    const transforme = this.force >= 1 && !this.esquive
    uLiquide.value = this.esquive ? 1 : 0
    this.perso.transformer(transforme)
    if (!transforme) uNoirceur.value = Math.max(uNoirceur.value, this.force)

    if (this.force === 0) chemin.effacer()
    else if (dt > 0) {
      const { x, y, z } = this.dessus
      CENTRE.set(vue.x, vue.y + MILIEU, vue.z)
      chemin.retenir(PIED.set(x, y, z).multiplyScalar(-this.ecart).add(CENTRE), this.dessus, dt)
    }
    rebond.avancer(court, allure, dt)
    CENTRE.set(vue.x, vue.y + MILIEU, vue.z)
    DOS.set(-Math.sin(vue.cap), 0, -Math.cos(vue.cap))
    this.masse.avancer(this.force, palier(0, 1, this.fondu), this.esquive, chemin, rebond, CENTRE, uSens.value, ELAN.set(vx, vy, vz), DOS, dt)
    const { coeur } = this.masse
    uMasse.value.set(coeur.x, coeur.y, coeur.z, this.force > 0 ? this.fondu : 0)
    uPieds.value = vue.y
    this.vague.avancer(this.esquive ? 0 : this.force * melanger(GERBES_EN_LAIR, 1, this.fondu) * palier(2, 9, allure), chemin, rebond)

    if (this.rebondit) this.gicler(allure)
    this.goutter(vue, allure, dt)
  }

  /** La masse vient de toucher : une tache, et des gouttes tout autour. */
  private gicler(allure: number): void {
    const { ici, haut } = this.chemin
    this.chemin.retrouver(0)
    const force = palier(3, 20, allure)
    const normale = [haut.x, haut.y, haut.z] as const
    this.gouttes.tacher([ici.x + haut.x * 0.01, ici.y + haut.y * 0.01, ici.z + haut.z * 0.01], normale, 7, 0.8)
    this.gouttes.eclater([ici.x + haut.x * 0.2, ici.y + haut.y * 0.2, ici.z + haut.z * 0.2], normale, 1 + 2 * force, 7, haut.y > 0.7 ? ici.y : -Infinity)
  }

  /** Ce qui est au-dessus de lui : loin du sol ou du mur, et en travers de sa route quand il vole. */
  private seTourner(vue: VueDuPremier, allure: number, dt: number): void {
    const surLeMur = vue.mouvement === 'mur d’encre'
    if (surLeMur) DESSUS.set(vue.appui.nx, 0, vue.appui.nz)
    else {
      DESSUS.set(0, 1, 0)
      if (!vue.auSol && allure > 1) {
        const { value: sens } = uniformesFondu.uSens
        // Presque à la verticale, il garde le côté qu'il avait.
        if (Math.abs(sens.y) > 0.9) DESSUS.copy(this.dessus)
        DESSUS.addScaledVector(sens, -DESSUS.dot(sens)).normalize()
      }
    }
    const part = this.force === 0 ? 1 : 1 - Math.exp(-16 * dt)
    this.dessus.lerp(DESSUS, part)
    if (this.dessus.lengthSq() < 0.01) this.dessus.copy(DESSUS)
    this.dessus.normalize()
    this.ecart = melanger(this.ecart, surLeMur ? DU_MUR : MILIEU, part)
  }

  /** Des gouttes se détachent de lui, et retombent derrière. Même accroché, il goutte. */
  private goutter(vue: VueDuPremier, allure: number, dt: number): void {
    this.attente -= dt
    if (this.attente > 0 || !vue.liquide) return
    this.attente = allure > 6 ? RYTHME : RYTHME * 2.5
    this.gouttes.semer([vue.x, vue.y + MILIEU, vue.z], [vue.vx * 0.35, vue.vy * 0.35, vue.vz * 0.35], vue.auSol ? vue.y : -Infinity)
  }

  private effacer(): void {
    this.force = this.fondu = 0
    this.horsSol = Infinity
    this.masse.effacer()
    this.vague.effacer()
    this.chemin.effacer()
  }
}

const vecteur = () => new THREE.Vector3()
const [SENS, DESSUS, PIED, CENTRE, ELAN, DOS] = [vecteur(), vecteur(), vecteur(), vecteur(), vecteur(), vecteur()]
