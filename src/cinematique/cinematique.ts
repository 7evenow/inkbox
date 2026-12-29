import * as THREE from 'three'
import type { Bruits } from '../son/bruits'
import type { Loge } from '../affichage/loge'
import type { Mouvements } from '../affichage/moule'
import { Acteur, type Geste, type Regard, type Retouches, type Role } from './acteur'
import { BALADE } from './balade'
import { type Film, QUI, type Qui } from './film/format'
import { decorDe, type Etat, noirDe, partDe, placer, poseA, rangDuPlan, type Vue, vueDe } from './film/jouer'
import { Habillage } from './habillage'
import type { Scene } from './scene'

/** Avant la première image de la scène, le jeu s'éteint. Après la dernière, il revient. En secondes. */
const [PART, REVIENT] = [0.5, 0.7]
/** Le temps que met un geste à prendre ses bras, et à les rendre, en secondes. */
const [PREND, REND] = [0.3, 0.45]
/** Ses hanches sont à cette hauteur au-dessus du rebord, et à cette distance en arrière de lui. */
const [AU_DESSUS, EN_ARRIERE] = [0.1, 0.02]
/** Combien de temps son regard devance une réplique, et s'attarde après elle, en secondes. */
const [AVANT_DE_PARLER, APRES_AVOIR_PARLE] = [0.25, 0.8]
/** En allant à un instant, on rejoue ce temps d'avant : les poses et les regards y arrivent comme en la regardant. En secondes. */
const [ELAN, PAS_D_ELAN] = [2, 1 / 30]

/** Toutes les animations qu'un acteur peut jouer, en plus de celles que le film demande. Celles qu'il n'a pas sont passées. */
export const ANIMATIONS = ['Repos', 'Cine attend', 'Son attente', 'Cine balade lui', 'Cine balade elle', 'Cine assis lui', 'Cine assis pensif', 'Cine assis elle', 'Cine assis droite']

export interface Distribution {
  lui: Role
  elle: Role
}

export interface Options {
  film?: Film
  /** Là où vont ses sous-titres et ses noirs : la page, sinon. */
  dans?: HTMLElement
  /** Des animations de plus à charger, pour pouvoir les essayer. */
  animations?: (qui: Qui) => readonly string[]
}

/** Joue un film : les deux acteurs, la caméra, les sous-titres. La partie, elle, attend. */
export class Cinematique implements Scene {
  readonly acteurs: Record<Qui, Acteur>
  private readonly habillage: Habillage
  /** Le film : l'éditeur le change en cours de route. */
  film: Film
  /** Le temps ne passe plus : on la regarde à l'arrêt. */
  arretee = false
  /** La caméra du film ne touche plus à l'image : quelqu'un d'autre la tient. */
  cameraLibre = false
  /** Sans bandes, ni sous-titres, ni noirs. */
  sansVoiles = false
  /** La vue du film à la dernière image, même quand la caméra est libre. */
  vue: Vue | null = null
  /** Où ils sont à la dernière image. */
  ou: Record<Qui, Etat> | null = null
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
    { film = BALADE, dans, animations }: Options = {},
  ) {
    bruits.mouille = true
    this.film = film
    this.habillage = new Habillage(dans)
    const acteur = (qui: Qui) => {
      const demandees = film.acteurs[qui].places.flatMap(({ anim }) => (anim ? [anim] : []))
      const noms = new Set([...ANIMATIONS, film.acteurs[qui].marche, ...demandees, ...(animations?.(qui) ?? [])])
      return new Acteur(loge, distribution[qui], gestes, [...noms], qui === 'lui')
    }
    this.acteurs = { lui: acteur('lui'), elle: acteur('elle') }
    for (const qui of QUI) this.acteurs[qui].visible = false
  }

  /** La scène est à l'image : le jeu peut cacher ce qu'il montre d'habitude. */
  get tourne(): boolean {
    return this.temps >= 0 && this.temps < this.film.duree
  }

  get commencee(): boolean {
    return this.temps >= 0
  }

  get finie(): boolean {
    return this.temps >= this.film.duree + REVIENT
  }

  get instant(): number {
    return this.temps
  }

  /** La vitesse de leur pas : celle de sa marche à lui. */
  get allure(): number {
    return this.acteurs.lui.allure(this.film.acteurs.lui.marche).vitesse || 1
  }

  /** Le joueur veut reprendre la main. */
  passer(): void {
    if (this.temps < this.film.duree) this.temps = this.film.duree
  }

  /** Va droit à cet instant de la scène : pour la regarder image par image. */
  sauter(temps: number): void {
    this.temps = temps
    this.plan = this.decor = -1
  }

  /** Va à cet instant comme si on y était arrivé en la regardant : les pieds posés, la tête tournée. */
  caler(temps: number): void {
    const t = Math.min(Math.max(0, temps), this.film.duree - 1e-3)
    const debut = Math.max(0, t - ELAN, ...this.film.decors.filter((de) => de <= t))
    this.plan = this.decor = -1
    for (const qui of QUI) this.acteurs[qui].visible = true
    for (let s = debut; s < t - 1e-6; s += PAS_D_ELAN) this.jouer(s, PAS_D_ELAN, null)
    this.jouer(t, PAS_D_ELAN, null)
    this.temps = t
  }

  avancer(dt: number, oeil: THREE.PerspectiveCamera): void {
    const passe = this.arretee ? 0 : dt
    this.temps += passe
    const t = this.temps
    const { duree, repliques } = this.film
    for (const qui of QUI) if (this.acteurs[qui].visible !== this.tourne) this.acteurs[qui].visible = this.tourne
    if (this.tourne) this.jouer(Math.max(0, t), passe, oeil)
    const replique = this.tourne && !this.sansVoiles ? (repliques.find(({ a, duree }) => t >= a && t < a + duree) ?? null) : null
    let noir = 0
    if (this.sansVoiles) noir = 0
    else if (t < 0) noir = 1 + t / PART
    else if (t >= duree) noir = 1 - (t - duree) / REVIENT
    else noir = noirDe(this.film, t)
    this.habillage.montrer({ replique, noir: Math.min(1, Math.max(0, noir)), bandes: this.tourne && !this.sansVoiles, invite: !this.sansVoiles && t > 0.8 && t < 5 })
  }

  fermer(): void {
    this.bruits.fermer()
    this.loge.fermer()
    this.habillage.fermer()
  }

  /** Sans `oeil`, on rejoue sans regarder : ni caméra, ni bruits. */
  private jouer(t: number, dt: number, oeil: THREE.PerspectiveCamera | null): void {
    const film = this.film
    const { lui, elle } = this.acteurs
    const ou = placer(film, t, this.allure)
    this.ou = ou
    // D'un décor à l'autre, rien ne se fond : ni les poses, ni les étoffes.
    const decor = decorDe(film, t)
    const neuf = decor !== this.decor
    this.decor = decor
    for (const qui of QUI) this.poser(qui, ou[qui])
    const rang = rangDuPlan(film, t)
    const coupe = rang !== this.plan
    this.plan = rang
    const vue = vueDe(film, t, ou, rang)
    this.vue = vue
    const replique = film.repliques.find(({ a, duree }) => t >= a - 0.25 && t < a + duree + 0.5)
    for (const qui of QUI) {
      const acteur = this.acteurs[qui]
      const autre = qui === 'lui' ? elle : lui
      const etat = ou[qui]
      if (neuf) acteur.oublier()
      if (etat.posture === 'marche') this.marcher(qui, etat.chemin, neuf || !oeil)
      const jeu = this.jeu(qui, etat, t, neuf)
      const regard = this.regard(qui, t, etat, autre, replique?.qui, vue)
      acteur.jouer(jeu, this.geste(qui, t, etat), regard, neuf ? 0 : dt, etat.posture === 'assis' ? null : etat.y, this.retouches(qui, t))
      if (etat.posture === 'assis') this.asseoir(qui, etat)
    }
    this.milieu.addVectors(lui.position, elle.position).multiplyScalar(0.5)
    if (!oeil) return

    for (const { de, a, en: [x, y, z], portee, couleur, force } of film.lampes) if (t >= de && t < a) this.loge.luire({ x, y, z, portee, couleur, force })

    if (this.cameraLibre) return
    const { oeil: place, vise, champ } = vue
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

  private marcher(qui: Qui, chemin: number, muet: boolean): void {
    const { vitesse, duree } = this.acteurs[qui].allure(this.film.acteurs[qui].marche)
    // Deux pas par cycle.
    const pas = Math.floor((chemin / (vitesse * duree || 1)) * 2)
    if (pas !== this.pas[qui] && !muet) this.bruits.poserUnPied(vitesse)
    this.pas[qui] = pas
  }

  /**
   * Il regarde l'autre quand quelqu'un parle, davantage quand c'est l'autre. Sinon, devant lui. Sauf si le film dit autre chose.
   * Il le suit franchement, sauf sous une tête que Théo avait posée à la main sur l'ancien regard.
   */
  private regard(qui: Qui, t: number, etat: Etat, autre: Acteur, parle: Qui | undefined, vue: Vue): Regard | null {
    autre.figurant.corps.os('tete').getWorldPosition(REGARD)
    const franc = 1 - Math.max(0, ...this.film.retouches.filter((r) => r.qui === qui && r.surAncienRegard).map((r) => partDe(r, t)))
    const impose = this.film.regards.find((r) => r.qui === qui && t >= r.de && t < r.a)
    if (impose) {
      const { vers, force } = impose
      if (vers === 'devant') return null
      if (vers === 'autre') return { point: REGARD, part: force, franc }
      return { point: VERS.set(...(vers === 'camera' ? vue.oeil : vers)), part: force, droit: true, franc }
    }
    // Il se tourne un peu avant la réplique et ne lâche pas tout de suite après : sinon sa tête revient entre deux phrases.
    const autour = franc < 0.5 ? parle : this.film.repliques.filter((r) => t >= r.a - AVANT_DE_PARLER && t < r.a + r.duree + APRES_AVOIR_PARLE).at(-1)?.qui
    const repos = etat.posture === 'attend' ? 0 : 0.15
    const ancien = !autour ? repos : autour === qui ? 0.6 : 0.85
    const neuf = !autour ? repos : autour === qui ? 0.85 : 1
    const part = ancien + (neuf - ancien) * franc
    return part > 0 ? { point: REGARD, part, franc } : null
  }

  private jeu(qui: Qui, etat: Etat, t: number, neuf: boolean): { anim: string; place: number; fondu: number } {
    const acteur = this.acteurs[qui]
    const { marche, decalage } = this.film.acteurs[qui]
    let anim = 'Repos'
    if (etat.anim && acteur.a(etat.anim)) anim = etat.anim
    else if (etat.posture === 'marche') anim = marche
    else if (etat.posture === 'assis') anim = qui === 'lui' ? 'Cine assis lui' : 'Cine assis elle'
    else if (etat.posture === 'attend') anim = 'Cine attend'
    else if (acteur.a('Son attente')) anim = 'Son attente'
    const { duree, vitesse } = acteur.allure(anim)
    // Une animation qui avance suit le chemin parcouru ; les autres suivent le temps.
    const place = etat.posture === 'marche' && vitesse ? etat.chemin / (vitesse * duree) : t / duree + decalage
    return { anim, place: place % 1, fondu: neuf ? 0 : etat.posture === 'assis' ? 0.9 : 0.4 }
  }

  private geste(qui: Qui, t: number, etat: Etat): Geste | null {
    const geste = this.film.gestes.find((g) => g.qui === qui && t >= g.a && t < g.a + g.duree)
    if (!geste || !this.acteurs[qui].a(geste.nom)) return null
    const depuis = t - geste.a
    const part = Math.min(1, depuis / PREND, (geste.duree - depuis) / REND)
    return { nom: geste.nom, place: depuis / geste.duree, part: part * part * (3 - 2 * part), buste: geste.buste === true && etat.posture !== 'assis', main: geste.main }
  }

  /** Les poses retouchées à cet instant, os par os. */
  private retouches(qui: Qui, t: number): Retouches | undefined {
    let tout: Retouches | undefined
    for (const retouche of this.film.retouches) {
      if (retouche.qui !== qui) continue
      const part = partDe(retouche, t)
      if (part <= 0) continue
      tout ??= new Map()
      for (const [os, tour] of poseA(retouche, t)) {
        const avant = tout.get(os)
        const dose = new THREE.Quaternion().slerp(tour, part)
        tout.set(os, { tour: avant ? avant.tour.premultiply(dose) : dose, part: Math.max(part, avant?.part ?? 0) })
      }
    }
    return tout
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
    this.acteurs[qui].figurant.corps.place.position.set(etat.x - hanches.x - s * EN_ARRIERE, etat.y + AU_DESSUS - hanches.y, etat.z - hanches.z - c * EN_ARRIERE)
  }

  /** Sa pose est faite : on mesure ses hanches, et on le remet d'aplomb. */
  private asseoir(qui: Qui, etat: Etat): void {
    const { corps } = this.acteurs[qui].figurant
    this.hanches[qui].copy(corps.os('cuisseG').getWorldPosition(HANCHES)).add(corps.os('cuisseD').getWorldPosition(HANCHE)).multiplyScalar(0.5).sub(corps.place.position)
    this.surLeRebord(qui, etat)
    corps.place.updateMatrixWorld(true)
  }
}

const REGARD = new THREE.Vector3()
const VERS = new THREE.Vector3()
const HANCHES = new THREE.Vector3()
const HANCHE = new THREE.Vector3()
