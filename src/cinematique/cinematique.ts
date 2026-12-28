import * as THREE from 'three'
import type { Bruits } from '../son/bruits'
import type { Loge } from '../affichage/loge'
import type { Mouvements } from '../affichage/moule'
import { Acteur, type Geste, type Role } from './acteur'
import { ASSIS_EN, type Etat, FIN, FONDUS, GESTES, LA_RUE, LAMPES, LE_TOIT, PLANS, placer, type Qui, REBORD, REPLIQUES } from './balade'
import { Habillage } from './habillage'
import type { Scene } from './scene'

/** Avant la première image de la scène, le jeu s'éteint. Après la dernière, il revient. En secondes. */
const [PART, REVIENT] = [0.5, 0.7]
/** Le temps que met un geste à prendre ses bras, et à les rendre, en secondes. */
const [PREND, REND] = [0.3, 0.45]
/** Ses hanches sont à cette hauteur au-dessus du rebord, et à cette distance en arrière de lui. */
const [AU_DESSUS, EN_ARRIERE] = [0.1, 0.02]

const QUI: readonly Qui[] = ['lui', 'elle']
const MARCHE: Readonly<Record<Qui, string>> = { lui: 'Cine balade lui', elle: 'Cine balade elle' }
/** Toutes les animations qu'un acteur peut jouer. Celles qu'il n'a pas sont passées. */
export const ANIMATIONS = ['Repos', 'Cine attend', 'Son attente', ...Object.values(MARCHE), 'Cine assis lui', 'Cine assis pensif', 'Cine assis elle', 'Cine assis droite']

export interface Distribution {
  lui: Role
  elle: Role
}

/** Joue la scène : les deux acteurs, la caméra, les sous-titres. La partie, elle, attend. */
export class Cinematique implements Scene {
  private readonly acteurs: Record<Qui, Acteur>
  private readonly habillage = new Habillage()
  /** Le temps de la scène : négatif pendant que le jeu s'éteint, au-delà de la fin pendant qu'il revient. */
  private temps = -PART
  private plan = -1
  private decor = -1
  /** Où sont les hanches de chacun, vues de sa place : mesuré sur sa pose à l'image d'avant. */
  private readonly hanches: Record<Qui, THREE.Vector3> = { lui: new THREE.Vector3(), elle: new THREE.Vector3() }
  /** Le milieu d'eux deux, pour l'éclairage et les ombres. */
  readonly milieu = new THREE.Vector3()

  /** Le nombre de pas que chacun a faits : chaque nouveau s'entend. */
  private readonly pas: Record<Qui, number> = { lui: 0, elle: 0 }

  constructor(
    private readonly loge: Loge,
    distribution: Distribution,
    gestes: Mouvements,
    private readonly bruits: Bruits,
  ) {
    bruits.mouille = true
    this.acteurs = { lui: new Acteur(loge, distribution.lui, gestes, ANIMATIONS, true), elle: new Acteur(loge, distribution.elle, gestes, ANIMATIONS) }
    for (const qui of QUI) this.acteurs[qui].visible = false
  }

  /** La scène est à l'image : le jeu peut cacher ce qu'il montre d'habitude. */
  get tourne(): boolean {
    return this.temps >= 0 && this.temps < FIN
  }

  get commencee(): boolean {
    return this.temps >= 0
  }

  get finie(): boolean {
    return this.temps >= FIN + REVIENT
  }

  /** Le joueur veut reprendre la main. */
  passer(): void {
    if (this.temps < FIN) this.temps = FIN
  }

  /** Va droit à cet instant de la scène : pour la regarder image par image. */
  sauter(temps: number): void {
    this.temps = temps
    this.plan = this.decor = -1
  }

  avancer(dt: number, oeil: THREE.PerspectiveCamera): void {
    this.temps += dt
    const t = this.temps
    for (const qui of QUI) if (this.acteurs[qui].visible !== this.tourne) this.acteurs[qui].visible = this.tourne
    if (this.tourne) this.jouer(Math.max(0, t), dt, oeil)
    const replique = this.tourne ? (REPLIQUES.find(({ a, duree }) => t >= a && t < a + duree) ?? null) : null
    let noir = 0
    if (t < 0) noir = 1 + t / PART
    else if (t >= FIN) noir = 1 - (t - FIN) / REVIENT
    else for (const [de, a, noirDe, noirA] of FONDUS) if (t >= de && t <= a) noir = noirDe + ((noirA - noirDe) * (t - de)) / (a - de)
    this.habillage.montrer({ replique, noir: Math.min(1, Math.max(0, noir)), bandes: this.tourne, invite: t > 0.8 && t < 5 })
  }

  fermer(): void {
    this.bruits.fermer()
    this.loge.fermer()
    this.habillage.fermer()
  }

  private jouer(t: number, dt: number, oeil: THREE.PerspectiveCamera): void {
    const { lui, elle } = this.acteurs
    const ou = placer(t, lui.allure(MARCHE.lui).vitesse || 1)
    // D'un décor à l'autre, rien ne se fond : ni les poses, ni les étoffes.
    const decor = t >= LE_TOIT ? 2 : t >= LA_RUE ? 1 : 0
    const neuf = decor !== this.decor
    this.decor = decor
    for (const qui of QUI) this.poser(qui, ou[qui])
    const rang = PLANS.filter((plan) => t >= plan.de).length - 1
    const coupe = rang !== this.plan
    this.plan = rang
    const replique = REPLIQUES.find(({ a, duree }) => t >= a - 0.25 && t < a + duree + 0.5)
    for (const qui of QUI) {
      const acteur = this.acteurs[qui]
      const autre = qui === 'lui' ? elle : lui
      const etat = ou[qui]
      if (neuf) acteur.oublier()
      // Il regarde l'autre quand quelqu'un parle, davantage quand c'est l'autre. Sinon, devant lui.
      const part = !replique ? (etat.posture === 'attend' ? 0 : 0.15) : replique.qui === qui ? 0.6 : 0.85
      autre.figurant.corps.os('tete').getWorldPosition(REGARD)
      if (etat.posture === 'marche') this.marcher(qui, etat.chemin, neuf)
      acteur.jouer(this.jeu(qui, etat, t, neuf), this.geste(qui, t, etat), part > 0 ? { point: REGARD, part } : null, neuf ? 0 : dt, etat.posture === 'assis' ? null : etat.y)
      if (etat.posture === 'assis') this.asseoir(qui, etat)
    }
    this.milieu.addVectors(lui.position, elle.position).multiplyScalar(0.5)

    for (const { de, a, en: [x, y, z], portee, couleur, force } of LAMPES) if (t >= de && t < a) this.loge.luire({ x, y, z, portee, couleur, force })

    const plan = PLANS[rang]!
    const fin = PLANS[rang + 1]?.de ?? FIN
    const { oeil: place, vise, champ } = plan.vue((t - plan.de) / (fin - plan.de), ou)
    // Un souffle de caméra à l'épaule : assez pour qu'un plan fixe ne soit jamais mort.
    oeil.position.set(place[0] + Math.sin(t * 0.83) * 0.012, place[1] + Math.sin(t * 1.31 + 1) * 0.008, place[2] + Math.sin(t * 0.67 + 2) * 0.012)
    oeil.lookAt(vise[0], vise[1], vise[2])
    // La caméra du jeu décale son image pour garder le perso hors du panneau : pas celle d'une scène.
    if (oeil.view?.enabled) oeil.clearViewOffset()
    if (oeil.fov !== champ || coupe) {
      oeil.fov = champ
      oeil.updateProjectionMatrix()
    }
    oeil.updateMatrixWorld(true)
  }

  private marcher(qui: Qui, chemin: number, neuf: boolean): void {
    const { vitesse, duree } = this.acteurs[qui].allure(MARCHE[qui])
    // Deux pas par cycle.
    const pas = Math.floor((chemin / (vitesse * duree || 1)) * 2)
    if (pas !== this.pas[qui] && !neuf) this.bruits.poserUnPied(vitesse)
    this.pas[qui] = pas
  }

  private jeu(qui: Qui, etat: Etat, t: number, neuf: boolean): { anim: string; place: number; fondu: number } {
    const acteur = this.acteurs[qui]
    let anim = 'Repos'
    if (etat.posture === 'marche') anim = MARCHE[qui]
    else if (etat.posture === 'assis') anim = etat.assise!
    else if (etat.posture === 'attend') anim = 'Cine attend'
    else if (acteur.a('Son attente')) anim = 'Son attente'
    const { duree, vitesse } = acteur.allure(anim)
    const place = etat.posture === 'marche' ? etat.chemin / (vitesse * duree || 1) : t / duree + (qui === 'elle' ? 0.37 : 0)
    return { anim, place: place % 1, fondu: neuf ? 0 : etat.posture === 'assis' ? 0.9 : 0.4 }
  }

  private geste(qui: Qui, t: number, etat: Etat): Geste | null {
    const geste = GESTES.find((g) => g.qui === qui && t >= g.a && t < g.a + g.duree)
    if (!geste || !this.acteurs[qui].a(geste.nom)) return null
    const depuis = t - geste.a
    const part = Math.min(1, depuis / PREND, (geste.duree - depuis) / REND)
    return { nom: geste.nom, place: depuis / geste.duree, part: part * part * (3 - 2 * part), buste: geste.buste === true && etat.posture !== 'assis', main: geste.main }
  }

  private poser(qui: Qui, etat: Etat): void {
    const { place } = this.acteurs[qui].figurant.corps
    place.rotation.y = etat.cap
    if (etat.posture === 'assis') this.surLeRebord(qui, etat)
    else place.position.set(etat.x, etat.y, etat.z)
  }

  /** Assis, ce sont ses hanches qu'on pose sur le rebord, pas ses pieds : d'une assise à l'autre, elles n'en bougent pas. */
  private surLeRebord(qui: Qui, etat: Etat): void {
    const hanches = this.hanches[qui]
    const [s, c] = [Math.sin(etat.cap), Math.cos(etat.cap)]
    this.acteurs[qui].figurant.corps.place.position.set(ASSIS_EN[qui] - hanches.x - s * EN_ARRIERE, REBORD.y + AU_DESSUS - hanches.y, REBORD.z - hanches.z - c * EN_ARRIERE)
  }

  /** Sa pose est faite : on mesure ses hanches, et on le remet d'aplomb. */
  private asseoir(qui: Qui, etat: Etat): void {
    const { corps } = this.acteurs[qui].figurant
    this.hanches[qui].copy(corps.os('cuisseG').getWorldPosition(REGARD)).add(corps.os('cuisseD').getWorldPosition(HANCHE)).multiplyScalar(0.5).sub(corps.place.position)
    this.surLeRebord(qui, etat)
    corps.place.updateMatrixWorld(true)
  }
}

const REGARD = new THREE.Vector3()
const HANCHE = new THREE.Vector3()
