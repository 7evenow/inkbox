import * as THREE from 'three'
import { Alertes } from '../../../affichage/alertes'
import type { ImagesDeBoss } from '../../../affichage/boss/images'
import type { Moule } from '../../../affichage/moule'
import type { OutilsDeScene } from '../../../affichage/scene-effets'
import type { VueDeMannequin } from '../../../affichage/vue'
import { Acteur } from '../../../cinematique/acteur'
import { borner } from '../../../commun/maths'
import type { CombatDeBoss } from '../../../simulation/boss/combat'
import { type Danger, front } from '../../../simulation/boss/dangers'
import type { Onde } from '../simulation/combat/ondes'
import { EffetsDeSceneDuPremier } from './cinema'
import { CorpsDuPremier } from './corps'
import { Croissant } from './formes/croissant'
import { Geyser } from './formes/geyser'
import { Pieux } from './formes/pieux'

/** Ses gestes en boss : tous sont dans son modèle. */
const GESTES = ['Repos', 'Marche', 'Lame en course', 'Garde lame', 'Encaisse', 'Lame taille', 'Lame revers', 'Lame fendoir', 'Charge croissant', 'Lame croissant', 'Charge geyser', 'Lame geyser', 'Charge guillotine', 'Lame ruee']
/** Ceux-là tournent en boucle : leur moment est le sien, à l'image. */
const EN_BOUCLE = ['Repos', 'Marche', 'Lame en course', 'Garde lame']
/** Il passe d'un geste au suivant en ce temps, en secondes. Un coup reçu le secoue pendant celui-ci. */
const [FONDU, SURSAUT] = [0.11, 0.26]
/** La longueur d'une rangée de pieux d'un seul tenant, en mètres : au-delà, une autre la prolonge. */
const RANGEE = 11
/** Parti, son encre se referme sur lui à ce moment, puis on ne le voit plus, en secondes. */
const [AVALE, DISPARU] = [1.1, 1.3]
const HAUT = new THREE.Vector3(0, 1, 0)

/** Une grosse attaque à l'image : son croissant, ou ses rangées de pieux. */
interface Suivie {
  readonly danger: Danger
  readonly croissant: Croissant | null
  readonly rangees: Geyser[]
  partie: boolean
}

/** Lui, en boss : son corps d'encre et sa lame, comme dans la scène du toit, et ses grandes attaques qui traversent tout. */
export class ImagesDuTraitre implements ImagesDeBoss {
  private readonly acteur: Acteur
  private readonly effets: EffetsDeSceneDuPremier
  private readonly croissants: Croissant[]
  private readonly rangees: Geyser[]
  private readonly pieux: Pieux
  private readonly alertes: Alertes
  private suivies: Suivie[] = []
  private geste = ''
  private phase = 0
  private avalee = false
  private readonly cacher: () => void

  constructor(
    private readonly outils: OutilsDeScene,
    moule: Moule,
  ) {
    const { loge } = outils
    this.acteur = new Acteur(loge, { moule, figurant: (prepare) => ({ corps: new CorpsDuPremier(prepare) }) }, { animations: new Map(), infos: {} }, GESTES)
    this.effets = new EffetsDeSceneDuPremier(outils, this.acteur.figurant.corps as CorpsDuPremier)
    this.effets.enForme('lame')
    this.croissants = [0, 1, 2].map(() => new Croissant(loge))
    this.rangees = Array.from({ length: 12 }, () => new Geyser(loge))
    this.pieux = new Pieux(loge)
    this.alertes = new Alertes(loge)
    this.cacher = () => (this.acteur.visible = false)
    this.acteur.visible = true
  }

  avancer(combat: CombatDeBoss, lui: VueDeMannequin, oeil: THREE.PerspectiveCamera, dt: number): void {
    const { definition: { arene }, boss, depuisLaFin } = combat
    if (depuisLaFin !== null) this.partir(depuisLaFin, lui)
    else if (this.avalee) {
      this.avalee = false
      this.acteur.visible = true
    }
    this.jouer(combat, lui, dt)
    const { anim, place } = this.moment(boss.sursaut, lui, dt)
    const charge = anim.startsWith('Charge') ? place : 0
    this.effets.gorger(charge, anim.startsWith('Charge') ? 0.7 * place : anim === 'Lame croissant' || anim === 'Lame geyser' ? 0.7 * borner(1 - 2 * place, 0, 1) : 0)
    if (this.acteur.visible) this.effets.avancer({ anim, place, bras: null, cible: null, sol: arene.y, oeil, dt })
    this.pieux.avancer(dt)
    this.alertes.avancer([lui], () => this.acteur.figurant.corps.os('tete'), dt)
  }

  fermer(): void {
    this.effets.fermer()
    this.outils.loge.fermer()
  }

  /** Sa pose à cette image. */
  private moment(sursaut: number, lui: VueDeMannequin, dt: number): { anim: string; place: number } {
    let anim = lui.geste || 'Repos'
    let place = lui.placeDuGeste
    if (sursaut > 0 && lui.etat !== 'attaque') {
      anim = 'Encaisse'
      place = borner(1 - sursaut / SURSAUT, 0, 0.7)
    } else if (EN_BOUCLE.includes(anim)) {
      const { duree, vitesse } = this.acteur.allure(anim)
      // Ses pieds vont à l'allure de ses pas.
      const allure = vitesse > 0 ? Math.hypot(lui.avance, lui.cote) / vitesse : 1
      this.phase = (this.phase + (dt * allure) / duree) % 1
      place = this.phase
    }
    const corps = this.acteur.figurant.corps
    corps.place.position.set(lui.x, lui.y, lui.z)
    corps.place.rotation.y = lui.cap
    const fondu = this.geste === '' ? 0 : FONDU
    this.geste = anim
    this.acteur.jouer({ anim, place, fondu }, null, null, dt, anim === 'Lame ruee' ? null : lui.y)
    return { anim, place }
  }

  /** Il s'en va : son encre jaillit en pieux autour de lui, et se referme. */
  private partir(depuis: number, lui: VueDeMannequin): void {
    if (depuis >= AVALE && !this.avalee) {
      this.avalee = true
      this.pieux.enBouquet(new THREE.Vector3(lui.x, lui.y, lui.z))
      this.effets.signal('eclair', { ou: new THREE.Vector3(lui.x, lui.y + 1, lui.z), vers: HAUT, force: 2.4 })
      this.outils.secouer(0.6)
    }
    if (depuis >= DISPARU) this.cacher()
  }

  private jouer(combat: CombatDeBoss, lui: VueDeMannequin, dt: number): void {
    for (const danger of combat.dangers) {
      if (this.suivies.some((suivie) => suivie.danger === danger)) continue
      const pieux = danger.genre === 'pieux'
      const libre = this.croissants.find((croissant) => !this.suivies.some((suivie) => suivie.croissant === croissant))
      this.suivies.push({ danger, croissant: pieux ? null : (libre ?? this.croissants[0]!), rangees: [], partie: false })
    }
    this.suivies = this.suivies.filter((suivie) => {
      const { danger } = suivie
      const vivante = combat.dangers.includes(danger)
      const fait = front(danger)
      if (!suivie.partie && vivante && fait >= 0) this.lancer(suivie, lui)
      if (!suivie.partie) return vivante
      const { croissant, rangees } = suivie
      if (croissant) {
        if (vivante && fait <= danger.long) croissant.avancer(fait, dt)
        else croissant.effacer()
        return vivante
      }
      for (const rangee of rangees) rangee.avancer(vivante ? fait : null, () => danger.y, dt)
      return vivante || rangees.some((rangee) => rangee.onde !== null)
    })
  }

  /** Sa grosse attaque part. */
  private lancer(suivie: Suivie, lui: VueDeMannequin): void {
    suivie.partie = true
    const { genre, x, y, z, dx, dz, long, large } = suivie.danger
    if (genre === 'pieux') {
      for (let de = 0; de < long; de += RANGEE) {
        const rangee = this.rangees.find((libre) => libre.onde === null && !this.suivies.some((autre) => autre.rangees.includes(libre)))
        if (!rangee) break
        rangee.partir({ x, y, z, dx, dz, large, fait: Math.max(0.6, de), loin: Math.min(long, de + RANGEE), pleine: false })
        suivie.rangees.push(rangee)
      }
      this.outils.secouer(0.5)
    } else {
      // La ruée n'a pas de croissant qui part : c'est lui, sa lame devant.
      suivie.croissant!.partir({ x, y: genre === 'ruee' ? y - 0.25 : y, z, dx, dz, large: large * 0.56, loin: long, pleine: true } as Onde)
      this.outils.secouer(genre === 'ruee' ? 0.65 : 0.4)
    }
    const coup = genre === 'pieux' ? 'Lame geyser' : 'Lame croissant'
    this.effets.signal('bruit', { son: { nom: 'lâché', plein: true, coup } })
    this.effets.signal('eclair', { ou: new THREE.Vector3(lui.x + dx, lui.y + 0.9, lui.z + dz), vers: HAUT, force: 1.2 })
  }
}
