import * as THREE from 'three'
import type { Loge } from '../../affichage/loge'
import type { Mouvements } from '../../affichage/moule'
import { avecEmprunts, sansPreteur } from '../emprunts'
import { type Eclair, sansEclair } from '../../affichage/rendu'
import type { EffetsDeScene, OutilsDeScene, Signe } from '../../affichage/scene-effets'
import { angleCourt, borner } from '../../commun/maths'
import type { Terrain } from '../../simulation/terrain'
import type { Bruits } from '../../son/bruits'
import type { Son } from '../../son/son'
import { Acteur, type Role } from '../acteur'
import type { AncreDePrise, Lissage, Prise, Retouche } from '../film/format'
import { Camera } from '../film/prises'
import { retouchesA } from '../film/jouer'
import { Habillage } from '../habillage'
import type { Scene } from '../scene'
import type { DecorDuDuel } from './decor'
import { LISSAGE, placeDe } from './enchainement'
import { raccorder } from './enchainement'
import * as DUEL from './partition'
import type { Partition, Plan, Qui, Place, Lieu, Signal } from './partition'

/** Avant la première image de la scène, le jeu s'éteint. Après la dernière, il revient. En secondes. */
const [PART, REVIENT] = [0.5, 0.7]
/** Le plus long pas de l'action : au-delà, une image se découpe, pour que rien ne saute un instant de la partition. */
const PAS = 1 / 30
/** Avant un appui, la scène s'étire sur ce temps à elle. */
const PRES = 0.3
const QUI: readonly Qui[] = ['lui', 'elle']

/** Ce qu'une scène fait vivre en plus de ses deux acteurs. */
export interface Supplement {
  /** `os` : où est l'os de l'un d'eux, pour ce qui le saisit. */
  avancer(t: number, effets: Readonly<Record<Qui, EffetsDeScene | null>>, partition: Partition, os: (qui: Qui, nom: string) => THREE.Vector3): void
  /** Sa propre caméra, à la place des plans de la partition. `attend` : la scène est figée sur un appui. */
  filmer?(t: number, dt: number, attend: boolean, partition: Partition): Cadre | null
  /** Où est ce qu'une prise peut suivre chez elle. Null : la scène s'en charge. */
  ancre?(nom: AncreDePrise, t: number, sortie: THREE.Vector3): THREE.Vector3 | null
}

/** D'où l'on regarde, ce qu'on regarde, l'ouverture, et de combien l'horizon penche. */
export interface Cadre {
  oeil: THREE.Vector3
  vise: THREE.Vector3
  champ: number
  roulis: number
}

export interface Distribution {
  lui: Role
  elle: Role
}

/** Les mouvements de la scène, sans ceux que le rôle a déjà sous le même nom : les siens passent avant. */
function ajoutes(role: Role, gestes: Mouvements): Mouvements {
  return { animations: new Map([...gestes.animations].filter(([nom]) => !role.moule.animations.has(nom))), infos: Object.fromEntries(Object.entries(gestes.infos).filter(([nom]) => !role.moule.animations.has(nom))) }
}

/**
 * Joue la partition : les deux acteurs et leurs pouvoirs, le décor qui casse, la caméra, les sous-titres. La partie, elle, attend.
 * Elle se monte d'avance, sans rien montrer (`monter`) : à la touche, elle n'a plus rien à fabriquer.
 */
export class Duel implements Scene {
  acteurs!: Record<Qui, Acteur>
  private readonly effets: Record<Qui, EffetsDeScene | null> = { lui: null, elle: null }
  /** Les bandes et les sous-titres : seulement une fois la scène lancée. */
  private habillage: Habillage | null = null
  private readonly outils: OutilsDeScene
  private readonly montage: Generator<void>
  /** Ce qui se joue : le duel, ou une autre scène écrite de la même façon. */
  private P: Partition
  /** Le prochain appui attendu, et depuis combien de temps il l'est. */
  private porte = 0
  private attente = 0
  /** Un appui a été manqué. */
  rate = false
  /** Le temps de l'action : négatif pendant que le jeu s'éteint, au-delà de la fin pendant qu'il revient. */
  private temps = -PART
  private secousse = 0
  private plan = -1
  /** La durée de cette image à la montre : une caméra à elle continue de tourner pendant que la scène se fige. */
  private reel = 0
  /** Le nombre de pas faits : chaque nouveau s'entend. */
  private foulees = 0
  private readonly regards: Record<Qui, number> = { lui: 0, elle: 0 }
  readonly milieu: THREE.Vector3
  readonly eclair: Eclair = sansEclair()
  /** Ce que la caméra regarde. */
  readonly vise = new THREE.Vector3()
  /** Les poses retouchées : celles de la partition, ou celles que l'éditeur essaie. */
  retouches: readonly Retouche[]
  /** Et ses lissages : le temps de passage d'un geste au suivant, là où il l'a changé. */
  lissages: readonly Lissage[]
  /** Les caméras retouchées : à la place de celles de la scène. Null : celles de la scène. */
  prises: readonly Prise[] | null
  private camera!: Camera
  /** Où vont les bandes et les sous-titres ; par défaut, la page. */
  dans: HTMLElement | undefined

  constructor(
    private readonly loge: Loge,
    private readonly distribution: Distribution,
    private readonly gestes: Mouvements,
    terrain: Terrain,
    son: Son,
    private readonly bruits: Bruits,
    /** Ce qui est sur le toit : il est là avant la scène, et y reste après. Null : la scène n'y touche pas. */
    private readonly decor: DecorDuDuel | null,
    partition: Partition = DUEL,
    private readonly supplement: Supplement | null = null,
  ) {
    // Les raccords posés dans l'éditeur coupent ce que la partition fait jouer.
    const { RACCORDS = [] } = partition
    const coupe = (qui: Qui) => raccorder(partition.JEUX[qui], RACCORDS.filter((r) => r.qui === qui))
    this.P = RACCORDS.length ? { ...partition, JEUX: { lui: coupe('lui'), elle: coupe('elle') } } : partition
    this.retouches = partition.RETOUCHES ?? []
    this.lissages = partition.LISSAGES ?? []
    this.prises = partition.PRISES?.length ? partition.PRISES : null
    this.camera = new Camera([], partition.ARENE.y)
    this.milieu = new THREE.Vector3(partition.ARENE.x, partition.ARENE.y, partition.ARENE.z)
    bruits.mouille = true
    this.outils = { loge, terrain, son, secouer: (force) => (this.secousse = Math.max(this.secousse, force)) }
    this.montage = this.construire()
  }

  /** Fabrique un morceau de la scène. Vrai quand tout est là. Un par image : d'un seul coup, l'image s'arrêterait. */
  monter(): boolean {
    return this.montage.next().done === true
  }

  private *construire(): Generator<void> {
    const { loge, distribution, gestes } = this
    const animations = (qui: Qui): string[] => [...new Set([this.P, ...(this.P.PORTES ?? []).map(({ echec }) => echec)].flatMap(({ JEUX }) => JEUX[qui].map(({ anim }) => anim))), 'Repos', 'Cine hausse']
    const lui = new Acteur(loge, distribution.lui, avecEmprunts(ajoutes(distribution.lui, gestes), distribution.elle.moule, 'elle'), animations('lui'), true)
    lui.visible = false
    yield
    const elle = new Acteur(loge, distribution.elle, avecEmprunts(ajoutes(distribution.elle, gestes), distribution.lui.moule, 'lui'), animations('elle'))
    elle.visible = false
    this.acteurs = { lui, elle }
    for (const qui of QUI) {
      yield
      const { figurant } = this.acteurs[qui]
      this.effets[qui] = figurant.effets?.(this.outils, figurant.corps) ?? null
    }
    yield
    if (this.decor) yield* this.decor.monter()
  }

  /**
   * La partie la lance : ce qui n'est pas encore monté l'est tout de suite. `suite` : la scène qui vient de finir, et qu'elle
   * continue sans noir ; elle en garde les bandes.
   */
  commencer(suite?: Duel): void {
    while (!this.monter());
    if (suite) {
      this.habillage = suite.habillage
      suite.habillage = null
      this.temps = 0
    }
    this.habillage ??= new Habillage(this.dans)
    this.decor?.reparer()
  }

  get tourne(): boolean {
    return this.temps >= 0 && this.temps < this.P.FIN
  }

  /** Où en est la scène, en secondes de son temps à elle. */
  get instant(): number {
    return this.temps
  }

  /** Où quelqu'un finit la scène, dans la ville : le jeu l'y reprend. */
  fin(qui: Qui): THREE.Vector3 {
    const ou = new THREE.Vector3()
    placer(this.P.ARENE, this.P.CHEMINS[qui], this.P.FIN, ou)
    return ou
  }

  get commencee(): boolean {
    return this.temps >= 0
  }

  get finie(): boolean {
    return this.temps >= this.P.FIN + REVIENT
  }

  passer(): void {
    if (this.temps < this.P.FIN) this.temps = this.P.FIN
  }

  /** La scène se rejoue depuis son début jusque-là, sans rien dessiner : les effets et la casse y sont tels qu'on les aurait vus. */
  sauter(temps: number): void {
    const oeil = new THREE.PerspectiveCamera()
    while (this.temps < temps - 1e-6) {
      // Une caméra à elle avance du même pas : sinon elle resterait où la scène l'avait laissée.
      this.reel = Math.min(PAS, temps - this.temps)
      this.pas(this.reel, oeil)
    }
  }

  /** L'appui attendu maintenant : où le montrer, et ce qu'il reste du temps pour le faire, de 1 à 0. */
  get attend(): { ou: THREE.Vector3; reste: number } | null {
    const porte = this.P.PORTES?.[this.porte]
    return porte && this.temps >= porte.t - PRES ? { ou: this.monde(porte.ou), reste: Math.max(0, 1 - this.attente / porte.duree) } : null
  }

  /** Vrai si l'appui comptait. */
  presser(): boolean {
    if (!this.attend) return false
    this.porte++
    this.attente = 0
    return true
  }

  avancer(dt: number, oeil: THREE.PerspectiveCamera): void {
    // Au ralenti, l'action avance moins vite que la montre : on compte ce qu'elle parcourt pendant cette image.
    let action = 0
    this.reel = dt
    for (let reste = dt; reste > 1e-6; reste -= PAS / 4) {
      const t = this.temps + action
      const pas = Math.min(reste, PAS / 4)
      const porte = this.P.PORTES?.[this.porte]
      if (porte && t >= porte.t - PRES) {
        this.attente += pas
        if (this.attente >= porte.duree) return this.manquer(porte.echec, oeil)
        action += (pas * PRES) / porte.duree
      } else action += pas * (this.P.RALENTIS.find(([de, a]) => t >= de && t < a)?.[2] ?? 1)
    }
    this.pas(action, oeil)
  }

  /** Manqué : la suite est une autre. */
  private manquer(echec: Partition, oeil: THREE.PerspectiveCamera): void {
    this.rate = true
    this.P = echec
    this.porte = this.attente = 0
    this.temps = 0
    this.plan = -1
    this.pas(0, oeil)
  }

  /** Possible même à moitié montée. */
  fermer(): void {
    for (const qui of QUI) this.effets[qui]?.fermer()
    this.bruits.fermer()
    this.loge.fermer()
    this.habillage?.fermer()
  }

  private pas(dt: number, oeil: THREE.PerspectiveCamera): void {
    const avant = this.temps
    this.temps += dt
    const t = this.temps
    const tourne = this.tourne
    for (const qui of QUI) {
      const la = tourne && t >= this.P.ENTREES[qui]
      if (this.acteurs[qui].visible !== la) this.acteurs[qui].visible = la
    }
    if (tourne) this.jouer(Math.max(0, t), Math.max(0, avant), dt, oeil)
    // La scène finie, l'image est noire : ce qui a cassé se pose à sa place sans qu'on le voie, et y reste.
    if (t >= this.P.FIN) this.decor?.ruiner()
    this.montrer(t, tourne)
  }

  private jouer(t: number, avant: number, dt: number, oeil: THREE.PerspectiveCamera): void {
    const places: Record<Qui, THREE.Vector3> = { lui: this.acteurs.lui.position, elle: this.acteurs.elle.position }
    for (const qui of QUI) {
      const { cap, tangage, roulis } = placer(this.P.ARENE, this.P.CHEMINS[qui], t, places[qui])
      const { rotation } = this.acteurs[qui].figurant.corps.place
      if (!this.P.CHEMINS[qui].some((pas) => pas.tangage || pas.roulis)) {
        if (rotation.order === 'YXZ') rotation.set(0, cap, 0, 'XYZ')
        else rotation.y = cap
      } else {
        rotation.set(tangage, cap, roulis, 'YXZ')
        // Elle tourne autour de ses hanches, pas de ses pieds.
        places[qui].add(PIVOT.set(0, -HANCHES, 0).applyEuler(rotation)).y += HANCHES
      }
    }
    this.acteurs.lui.poche = suivre(this.P.POCHES, t)
    for (const qui of QUI) this.animer(qui, t, avant, dt)
    this.milieu.addVectors(places.lui, places.elle).multiplyScalar(0.5)
    this.milieu.y = this.P.ARENE.y

    this.filmer(t, dt, oeil)
    // Ses armes d'abord, puis ce que la partition déclenche : un effet naît sur la pose de cette image.
    for (const signal of this.P.SIGNAUX) if (signal.t > avant && signal.t <= t) this.effets[signal.qui]?.signal(signal.nom, this.signe(signal))
    for (const qui of QUI) this.donnerLeurs(qui, t, dt, oeil)

    for (const { t: quand, nom, ou, vers, force } of this.P.CASSE) {
      if (quand <= avant || quand > t) continue
      if (nom === 'cage') this.decor?.eclater(this.monde(ou), direction(vers), force)
      else this.decor?.bosser(this.monde(ou), direction(vers), 0.55 * force)
    }
    this.decor?.avancer(dt)
    for (const [quand, force] of this.P.SECOUSSES) if (quand > avant && quand <= t) this.outils.secouer(force)
    for (const quand of this.P.HEURTS) if (quand > avant && quand <= t) this.bruits.reagir({ nom: 'mannequin heurté', net: false } as never)
    this.supplement?.avancer(t, this.effets, this.P, this.os)
    this.eclairer(t, oeil)
  }

  private animer(qui: Qui, t: number, avant: number, dt: number): void {
    const acteur = this.acteurs[qui]
    const jeux = this.P.JEUX[qui]
    const jeu = jeux[dernier(jeux, (j) => j.t <= t)]!
    const { duree, vitesse } = acteur.allure(jeu.anim)
    let place = placeDe(jeu, t - jeu.t, duree)
    // La marche avance avec le chemin parcouru, pas avec le temps.
    if (sansPreteur(jeu.anim) === 'Marche') place = (((acteur.position.x / (vitesse * duree || 1.4)) % 1) + 1) % 1
    // Dans un enchaînement, le nouveau geste prend le corps avec son élan : voir `enchainement.ts`.
    const suivant = jeu.enchaine === true && avant > 0 && avant < jeu.t
    const lissage = this.lissages.find((l) => l.qui === qui && l.t === jeu.t)?.fondu ?? jeu.fondu ?? LISSAGE
    // Il regarde l'autre tant qu'ils se parlent.
    const vise = this.P.REGARDS.some(([de, a]) => t >= de && t < a) ? 0.9 : 0
    this.regards[qui] = vise
    const autre = this.acteurs[qui === 'lui' ? 'elle' : 'lui']
    autre.figurant.corps.os('tete').getWorldPosition(REGARD)
    const geste = this.P.GESTES.find((g) => g.qui === qui && t >= g.a && t < g.a + g.duree)
    const part = geste ? Math.min(1, (t - geste.a) / 0.3, (geste.a + geste.duree - t) / 0.45) : 0
    if (sansPreteur(jeu.anim) === 'Marche' && Math.floor(place * 2) !== this.foulees) {
      this.foulees = Math.floor(place * 2)
      this.bruits.poserUnPied(vitesse)
    }
    const pieds = jeu.pieds && acteur.position.y - this.P.ARENE.y < 0.05
    acteur.jouer(
      { anim: jeu.anim, place, fondu: avant <= 0 || acteur.figurant.corps.visible === false ? 0 : lissage, elan: suivant, colle: jeu.colle ? this.P.ARENE.y : undefined },
      geste && part > 0 ? { nom: geste.nom, place: (t - geste.a) / geste.duree, part, buste: false } : null,
      vise > 0 ? { point: REGARD, part: vise, droit: true } : null,
      dt,
      pieds ? this.P.ARENE.y : null,
      retouchesA(this.retouches, qui, t),
    )
  }

  private donnerLeurs(qui: Qui, t: number, dt: number, oeil: THREE.PerspectiveCamera): void {
    const effets = this.effets[qui]
    if (!effets) return
    const acteur = this.acteurs[qui]
    const jeu = this.P.JEUX[qui][dernier(this.P.JEUX[qui], (j) => j.t <= t)]!
    const place = jeu.cles ? placeDe(jeu, t - jeu.t, 1) : Math.min(0.999, (t - jeu.t) / (jeu.duree ?? acteur.allure(jeu.anim).duree))
    let bras: { anim: string; place: number } | null = null
    let cible: { vise: THREE.Vector3; debout: THREE.Vector3 } | null = null
    if (qui === 'lui') {
      const tenu = this.P.BRAS.find((b) => t >= b.t && t < b.fin)
      if (tenu) bras = { anim: tenu.anim, place: Math.min(tenu.a, tenu.de + ((tenu.a - tenu.de) * (t - tenu.t)) / tenu.duree) }
      const visee = this.P.VISEES.find(({ de, a }) => t >= de && t < a)
      if (visee) {
        const vise = this.lieu(visee.ou)
        const debout = Array.isArray(visee.ou) ? HAUT : this.lieu({ qui: (visee.ou as { qui: Qui }).qui, os: 'tete' }).sub(vise).normalize()
        cible = { vise, debout }
      }
    }
    effets.avancer({ anim: jeu.anim, place, bras, cible, sol: this.P.ARENE.y, oeil, dt })
  }

  private readonly os = (qui: Qui, nom: string): THREE.Vector3 => this.lieu({ qui, os: nom })

  /** Ce que dit un signal, avec ses places dans la ville. */
  private signe({ genre, force, nombre, ou, vers, son }: Signal): Signe {
    return {
      ...(genre !== undefined && { genre }),
      ...(force !== undefined && { force }),
      ...(nombre !== undefined && { nombre }),
      ...(son !== undefined && { son }),
      ...(ou !== undefined && { ou: this.lieu(ou) }),
      ...(vers !== undefined && { vers: direction(vers).normalize() }),
    }
  }

  /** Une place de la partition, dans la ville, et l'inverse. */
  private monde([a, h, b]: Place): THREE.Vector3 {
    const { x, y, z } = this.P.ARENE
    return new THREE.Vector3(x + a, y + h, z + b)
  }

  private dansLeToit({ x, y, z }: THREE.Vector3): Place {
    const { ARENE } = this.P
    return [x - ARENE.x, y - ARENE.y, z - ARENE.z]
  }

  private lieu(ou: Lieu): THREE.Vector3 {
    if (Array.isArray(ou)) return this.monde(ou as Place)
    const { qui, os, plus = [0, 0, 0] } = ou as Exclude<Lieu, Place>
    const corps = this.acteurs[qui].figurant.corps
    corps.place.updateMatrixWorld(true)
    const ici = os ? corps.os(os).getWorldPosition(new THREE.Vector3()) : corps.place.position.clone()
    return ici.add(direction(plus))
  }

  private eclairer(t: number, oeil: THREE.PerspectiveCamera): void {
    // Une lumière entre la caméra et ce qu'elle regarde : sous la pluie et la nuit, on les voit toujours.
    const face = FACE.copy(oeil.position).sub(this.vise)
    face.setY(0).clampLength(0, 3.5).add(this.vise)
    this.loge.luire({ x: face.x, y: this.P.ARENE.y + 3, z: face.z, portee: 12, couleur: [1, 0.87, 0.72], force: 0.6 })
    for (const { en, portee, couleur, force } of this.P.LAMPES) {
      const { x, y, z } = this.monde(en)
      this.loge.luire({ x, y, z, portee, couleur, force })
    }
    const [de, a] = this.P.ALARME
    if (this.decor && t >= de && t < a && Math.floor((t - de) * 3) % 2 === 0) {
      const { x, y, z } = this.decor.feux
      this.loge.luire({ x: x + 1.4, y, z, portee: 6, couleur: [1, 0.6, 0.15], force: 0.55 })
    }
  }

  /** Où est ce qu'une prise suit, à cet instant de la scène. */
  ancre(nom: AncreDePrise, t: number, sortie = new THREE.Vector3()): THREE.Vector3 {
    const propre = this.supplement?.ancre?.(nom, t, sortie)
    if (propre) return propre
    const { ARENE, CHEMINS } = this.P
    if (nom === 'lui' || nom === 'elle') {
      placer(ARENE, CHEMINS[nom], t, sortie)
      return sortie
    }
    if (nom === 'deux') return sortie.copy(this.ancre('lui', t)).add(this.ancre('elle', t)).multiplyScalar(0.5)
    return sortie.set(ARENE.x, ARENE.y, ARENE.z)
  }

  private filmer(t: number, dt: number, oeil: THREE.PerspectiveCamera): void {
    // Manquée, la suite a ses propres plans.
    if (this.prises && !this.rate) {
      this.camera.cles = this.prises
      return this.cadrer(t, dt, this.camera.cadrer(t, this.reel, this.attente > 0, (nom, quand, sortie) => this.ancre(nom, quand, sortie)), oeil)
    }
    const cadre = this.supplement?.filmer?.(t, this.reel, this.attente > 0, this.P)
    if (cadre) return this.cadrer(t, dt, cadre, oeil)
    const rang = dernier(this.P.PLANS, (p) => p.de <= t)
    const plan = this.P.PLANS[rang]!
    const fin = this.P.PLANS[rang + 1]?.de ?? this.P.FIN
    const u = borner((t - plan.de) / (fin - plan.de), 0, 1)
    const doux = u * u * (3 - 2 * u)
    const ou = { lui: this.dansLeToit(this.acteurs.lui.position), elle: this.dansLeToit(this.acteurs.elle.position) }
    const lire = (vise: Plan['vise']): Place => (typeof vise === 'function' ? vise(ou) : vise)
    const depuis = this.monde(lire(plan.oeil))
    if (plan.puis) depuis.lerp(this.monde(lire(plan.puis)), doux)
    const vise = this.vise.copy(this.monde(lire(plan.vise)))
    // Un souffle de caméra à l'épaule, et les coups qui la secouent.
    this.secousse = Math.max(0, this.secousse - dt * 2.2)
    const choc = this.secousse ** 2 * 0.22
    depuis.x += Math.sin(t * 0.83) * 0.012 + Math.sin(t * 61) * choc
    depuis.y += Math.sin(t * 1.31 + 1) * 0.008 + Math.sin(t * 47 + 1) * choc
    depuis.z += Math.sin(t * 0.67 + 2) * 0.012
    oeil.position.copy(depuis)
    oeil.lookAt(vise)
    if (oeil.view?.enabled) oeil.clearViewOffset()
    if (oeil.fov !== plan.champ || rang !== this.plan) {
      oeil.fov = plan.champ
      oeil.updateProjectionMatrix()
    }
    this.plan = rang
    oeil.updateMatrixWorld(true)
    this.frapper(t, oeil)
  }

  private cadrer(t: number, dt: number, { oeil: depuis, vise, champ, roulis }: Cadre, oeil: THREE.PerspectiveCamera): void {
    this.secousse = Math.max(0, this.secousse - dt * 2.2)
    const choc = this.secousse ** 2 * 0.22
    this.vise.copy(vise)
    oeil.position.copy(depuis)
    oeil.position.x += Math.sin(t * 0.83) * 0.012 + Math.sin(t * 61) * choc
    oeil.position.y += Math.sin(t * 1.31 + 1) * 0.008 + Math.sin(t * 47 + 1) * choc
    oeil.lookAt(vise)
    oeil.rotateZ(roulis)
    if (oeil.view?.enabled) oeil.clearViewOffset()
    if (oeil.fov !== champ) {
      oeil.fov = champ
      oeil.updateProjectionMatrix()
    }
    this.plan = -1
    oeil.updateMatrixWorld(true)
    this.frapper(t, oeil)
  }

  /** L'image de choc, à l'instant où un coup porte. */
  private frapper(t: number, oeil: THREE.PerspectiveCamera): void {
    const image = this.P.IMAGES_DE_CHOC.find(({ de, a }) => t >= de && t < a)
    this.eclair.force = image ? 1 : 0
    this.eclair.ombre = suivre(this.P.OMBRES, t)
    if (image) {
      const ecran = this.monde(image.ou).project(oeil)
      this.eclair.x = 0.5 + ecran.x / 2
      this.eclair.y = 0.5 + ecran.y / 2
      this.eclair.dessin = Math.floor(((t - image.de) / (image.a - image.de)) * 3)
    }
  }

  private montrer(t: number, tourne: boolean): void {
    const replique = tourne ? (this.P.REPLIQUES.find(({ a, duree }) => t >= a && t < a + duree) ?? null) : null
    let noir = 0
    if (t < 0) noir = 1 + t / PART
    else if (t >= this.P.FIN) noir = 1 - (t - this.P.FIN) / REVIENT
    else for (const [de, a, noirDe, noirA] of this.P.FONDUS) if (t >= de && t <= a) noir = noirDe + ((noirA - noirDe) * (t - de)) / (a - de)
    const carton = tourne && t >= this.P.CARTON.de && t < this.P.CARTON.a ? this.P.CARTON.titre : ''
    this.habillage?.montrer({ replique, noir: borner(noir, 0, 1), bandes: tourne, invite: t > 0.8 && t < 5, carton })
  }
}

const direction = ([a, h, b]: Place): THREE.Vector3 => new THREE.Vector3(a, h, b)

/** La valeur d'une suite d'instants à `t`, d'un pas égal de l'un à l'autre. */
function suivre(points: readonly (readonly [number, number])[], t: number): number {
  const apres = points.findIndex(([quand]) => quand > t)
  if (apres === 0) return points[0]![1]
  if (apres < 0) return points[points.length - 1]![1]
  const [[de, a], [puis, b]] = [points[apres - 1]!, points[apres]!]
  return a + ((b - a) * (t - de)) / (puis - de)
}

/** Met quelqu'un à sa place à cet instant, et dit vers où il est tourné et comment il penche. */
export function placer(arene: Partition['ARENE'], chemin: Partition['CHEMINS'][Qui], t: number, ou: THREE.Vector3): { cap: number; tangage: number; roulis: number } {
  // Chaque valeur dite à un pas tient jusqu'à ce qu'un autre la change ; la hauteur, non.
  const points: number[][] = []
  for (const [i, pas] of chemin.entries()) {
    const d = points[i - 1] ?? [0, 0, 0, 0, 0, 0]
    points.push([pas.a, pas.h ?? 0, pas.b ?? d[2]!, pas.cap === undefined ? d[3]! : d[3]! + angleCourt(pas.cap - d[3]!), pas.tangage ?? 0, pas.roulis ?? 0])
  }
  let i = chemin.findIndex((pas) => pas.t > t)
  const v = i === 0 ? points[0]! : points[points.length - 1]!
  const sortie = [...v]
  if (i > 0) {
    const pas = chemin[i]!
    const [p, q] = [points[i - 1]!, points[i]!]
    const duree = pas.t - chemin[i - 1]!.t
    let u = borner((t - chemin[i - 1]!.t) / duree, 0, 1)
    const courbe = pas.courbe ?? 'doux'
    if (courbe === 'lisse') {
      const [u2, u3] = [u * u, u * u * u]
      for (let k = 0; k < 6; k++) {
        // Une courbe par ses points (Hermite) : la pente à chacun vient de ses voisins.
        const pente = (j: number): number => (j <= 0 || j >= chemin.length - 1 ? 0 : (points[j + 1]![k]! - points[j - 1]![k]!) / (chemin[j + 1]!.t - chemin[j - 1]!.t))
        sortie[k] = (2 * u3 - 3 * u2 + 1) * p[k]! + (u3 - 2 * u2 + u) * duree * pente(i - 1) + (3 * u2 - 2 * u3) * q[k]! + (u3 - u2) * duree * pente(i)
      }
    } else {
      const bosse = 4 * u * (1 - u) * (pas.bosse ?? 0)
      if (courbe === 'doux') u = u * u * (3 - 2 * u)
      else if (courbe === 'file') u = 1 - (1 - u) ** 2.6
      else if (courbe === 'tombe') u = u ** 2.2
      for (let k = 0; k < 6; k++) sortie[k] = p[k]! + (q[k]! - p[k]!) * u
      sortie[1]! += bosse
    }
  }
  const [a, h, b, cap, tangage, roulis] = sortie as [number, number, number, number, number, number]
  ou.set(arene.x + a, arene.y + h, arene.z + b)
  return { cap, tangage, roulis }
}

/** La hauteur de ses hanches, sur quoi son corps bascule. */
const HANCHES = 0.75
const PIVOT = new THREE.Vector3()
const REGARD = new THREE.Vector3()
const FACE = new THREE.Vector3()
const HAUT = new THREE.Vector3(0, 1, 0)

/** Le rang du dernier qui convient, ou le premier si aucun ne convient encore. */
function dernier<T>(liste: readonly T[], convient: (element: T) => boolean): number {
  let rang = 0
  liste.forEach((element, i) => convient(element) && (rang = i))
  return rang
}
