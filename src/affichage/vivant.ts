import * as THREE from 'three'
import { hasard, lisser, palier, Ressort } from '../commun/maths'
import type { EtatDeMannequin } from '../simulation/adversaires/mannequin'
import type { Reglages } from '../reglages'
import { type Cote, type Mains, tourner } from './mains'
import type { Perso } from './perso'
import { devant, type Point, Regard, YEUX } from './regard'
import { allures, chocDUnSaut, parts } from './seuils'
import { Temoins } from './temoins'
import type { Vue } from './vue'

/**
 * Ce que la vitesse, l'élan et le poids font à un corps, par-dessus tous ses gestes : une seule fois pour tout le jeu.
 * C'est petit exprès : on doit le sentir, pas le remarquer. Ses gestes donnent la pose, ceci la fait vivre.
 */

/** De combien chaque chose joue chez un perso. À 1, comme écrit ici ; à 0, pas du tout. */
export interface Vivacite {
  readonly vitesse: number
  readonly amorti: number
  readonly souffle: number
  readonly tete: number
  readonly regard: number
}

/** À pleine vitesse son buste se couche d'autant, en degrés, entre ces deux moments de son élan : 0, sa croisière ; 1, sa vitesse lancée. */
const [COUCHE, LANCEE] = [8, [0.1, 1]] as const
/** Dans un virage, sa tête reste plus droite que son corps : de cette part. */
const DROITE = 0.45
/** Il encaisse une chute : ses genoux plient à partir de cette part du choc d'un saut ordinaire, de tant de mètres par saut en plus, et au plus de tant. Son buste suit, de tant de degrés par mètre. */
const [DOUX, PLIE, AU_PLUS_BAS, SUIT] = [0.6, 0.065, 0.13, 95] as const
/** Le ressort de ses jambes : il descend vite, remonte sans rebondir. En radians par seconde. */
const JAMBES = 13
/** Courir vite l'essouffle en ce temps-là, et il récupère en celui-ci, en secondes. */
const [S_ESSOUFFLE, RECUPERE] = [5, 6]
/** Sa respiration, au calme puis essoufflé : de combien elle ouvre son torse, en degrés, et combien de fois par seconde. */
const [OUVRE, RYTHME] = [[0.5, 3.6], [0.27, 0.85]] as const
/** À quelle distance il remarque un adversaire, puis un passant, en mètres. Un passant ne l'intéresse que ce temps-là, et il ne le regarde plus avant ce temps-ci, en secondes. */
const [VOIT, CROISE, CURIEUX, LASSE] = [12, 4.5, 1.8, 6] as const
/** Au calme depuis ce temps-là, en secondes, il laisse traîner ses yeux, au plus de tant de chaque côté, en radians. */
const [FLANE, COUP_D_OEIL] = [1.6, 0.5] as const
/** Au calme, son poids passe d'une jambe à l'autre : de tant de degrés, tant de fois par seconde. */
const [BALANCE, LENT] = [1.3, 0.11] as const
/** Il marche le long d'un mur : sa main le frôle quand il en est plus près que ça, en mètres, et de moins en moins entre ces deux parts de sa croisière. Devant lui de tant, et à cette hauteur, en mètres. Elle y va à cette vivacité. */
const [FROLE, TROP_VITE, MAIN_DEVANT, HAUTEUR, VA_TOUCHER] = [[0.66, 0.56], [1, 1.9], 0.16, 0.98, 6] as const

export class Vivant {
  private readonly creux = new Ressort()
  private readonly couche = new Ressort()
  private readonly regard: Regard
  /** Sa main sur un mur : à quel point, et de quel côté. */
  private readonly frole = new Ressort()
  private main: Cote = 'G'
  /** Depuis quand il est tranquille, son coup d'œil en cours, et quand vient le prochain. */
  private la: Point | null = null
  private temps = 0
  private calme = 0
  private coup = 0
  private prochain = 0
  private readonly sort = hasard(7)
  private effort = 0
  private souffle = 0
  private curieux = 0
  private libre = 0
  private buste = 0

  constructor(
    private readonly perso: Perso,
    private readonly vivacite: Vivacite,
    /** Ce que l'aide à l'écran montre. */
    private readonly temoins = new Temoins(),
  ) {
    this.regard = new Regard(perso)
  }

  oublier(): void {
    for (const ressort of [this.creux, this.couche, this.frole]) ressort.poser(0)
    this.regard.oublier()
    this.effort = this.curieux = this.calme = this.coup = this.prochain = 0
  }

  /** Il touche le sol. `choc` : à quelle vitesse, en m/s. Un saut ordinaire le fait à peine plier, une grande chute tout à fait. */
  recevoir(choc: number, { saut }: Reglages): void {
    this.plier(Math.max(0, choc / chocDUnSaut(saut) - DOUX) * PLIE)
  }

  /** Ses genoux plient de tant, en mètres, puis se relèvent. */
  plier(metres: number): void {
    const but = Math.min(AU_PLUS_BAS, metres) * this.vivacite.amorti
    // Un ressort lancé à `v` descend au plus de v / (e × sa vivacité).
    this.creux.vitesse += but * JAMBES * Math.E
  }

  /** De combien son corps descend encore, en mètres. Ses pieds, eux, restent au sol. */
  get plie(): number {
    return Math.max(0, this.creux.valeur)
  }

  /**
   * À appeler une fois la pose écrite. `libre` : de 0 (il frappe, il tient une prise, une scène le tient) à 1 (il est à lui).
   * `roulis` : de combien son corps penche déjà dans son virage, en radians. `buste` : de 0 à 1, la même chose pour son dos et son torse, qui portent ses bras :
   * quand l'un d'eux frappe, rien ne doit le déplacer.
   */
  avancer(vue: Vue, libre: number, reglages: Reglages, roulis: number, dt: number, buste = 1): void {
    if (dt <= 0) return
    const { vitesse, tete, souffle } = this.vivacite
    const { vivant = 100, regard = 100 } = reglages.perso
    const force = vivant / 100
    const allure = allures(reglages.course)
    this.libre = lisser(this.libre, libre, 10, dt)
    this.buste = lisser(this.buste, buste, buste < this.buste ? 18 : 10, dt)
    const part = this.libre * force
    this.creux.avancer(0, JAMBES, dt)
    this.perso.place.updateMatrixWorld(true)
    this.perso.place.getWorldQuaternion(SENS)

    const vite = vue.auSol ? palier(allure(LANCEE[0]), allure(LANCEE[1]), vue.vitesse) : 0
    const couche = this.couche.avancer(vite * COUCHE * vitesse, 5, dt) * part + this.plie * SUIT * force
    this.pencher('dos', TRAVERS, couche * 0.45 * this.buste)
    this.pencher('torse', TRAVERS, couche * 0.55 * this.buste)
    this.pencher('cou', TRAVERS, -couche * 0.4)
    this.pencher('tete', TRAVERS, -couche * 0.4)
    // `roulis` penche son corps vers sa gauche quand il est positif : sa tête en rend une part.
    const rendu = THREE.MathUtils.radToDeg(roulis) * DROITE * tete * part
    this.pencher('cou', DEVANT, rendu * 0.5)
    this.pencher('tete', DEVANT, rendu * 0.5)
    this.temoins.dire('Genoux', this.plie / AU_PLUS_BAS * force, `${(this.plie * force * 100).toFixed(1)} cm`)
    this.temoins.dire('Buste couché', couche / COUCHE, `${couche.toFixed(1)}°`)
    this.temoins.dire('Tête en virage', Math.abs(rendu) / 10, `${Math.abs(rendu).toFixed(1)}°`)

    this.respirer(vue, allure, souffle * part, dt)
    this.regarder(vue, allure, (this.vivacite.regard * this.libre * regard) / 100, dt)
  }

  /** Il souffle plus fort après avoir couru, et de plus en plus doucement. En courant, ses bras et ses jambes font déjà tout. */
  private respirer(vue: Vue, allure: (part: number) => number, part: number, dt: number): void {
    const force = vue.vitesse > allure(0.25) ? 1 : 0
    this.effort = lisser(this.effort, force, 1 / (force ? S_ESSOUFFLE : RECUPERE), dt)
    const e = this.effort
    this.souffle = (this.souffle + (RYTHME[0] + (RYTHME[1] - RYTHME[0]) * e) * dt) % 1
    const ouvre = Math.sin(this.souffle * Math.PI * 2) * (OUVRE[0] + (OUVRE[1] - OUVRE[0]) * e) * part * palier(4, 0.5, vue.vitesse) * (vue.auSol ? 1 : 0)
    this.temoins.dire('Souffle', (Math.abs(ouvre) > 0 ? e : 0) * part * palier(4, 0.5, vue.vitesse), `${Math.round(e * 100)} %`)
    this.pencher('torse', TRAVERS, -ouvre * this.buste)
    this.pencher('tete', TRAVERS, ouvre * 0.7)
    this.pencher('epauleG', DEVANT, ouvre * 0.6 * this.buste)
    this.pencher('epauleD', DEVANT, -ouvre * 0.6 * this.buste)
    // Son poids passe d'une jambe à l'autre, jamais au même rythme que son souffle.
    this.temps += dt
    const pese = Math.sin(this.temps * Math.PI * 2 * LENT) * BALANCE * part * palier(0.6, 0.1, vue.vitesse) * (vue.auSol ? 1 : 0)
    this.pencher('dos', DEVANT, pese * this.buste)
    this.pencher('torse', DEVANT, -pese * 0.6 * this.buste)
    this.pencher('tete', DEVANT, -pese * 0.3)
  }

  /**
   * Il longe un mur : sa main glisse dessus. À appeler avant que ses mains ne soient posées (`Mains.avancer`).
   * `dose` : de 0 à 1, le réglage. Ses mains ne doivent rien tenir d'autre.
   */
  froler({ murProche: mur, x, y, z, cap, vitesse, auSol, porte }: Vue, mains: Mains, dose: number, { course }: Reglages, dt: number): void {
    const [pleine, trop] = parts(TROP_VITE, course.croisiere)
    let but = 0
    if (mur && auSol && !porte && vitesse > 0.3) {
      const loin = (x - mur.x) * mur.nx + (z - mur.z) * mur.nz
      const aGauche = -(mur.nx * Math.cos(cap) - mur.nz * Math.sin(cap))
      but = palier(...FROLE, loin) * palier(0.75, 0.92, Math.abs(aGauche)) * palier(trop, pleine, vitesse)
      const cote = aGauche > 0 ? 'G' : 'D'
      // D'un mur à l'autre, la première main revient avant que la seconde ne parte.
      if (cote !== this.main && this.frole.valeur > 0.05) but = 0
      else this.main = cote
      if (but > 0) {
        const long = MAIN_DEVANT + Math.sin(this.temps * 5.2) * 0.04
        this.la = { x: x - mur.nx * loin + Math.sin(cap) * long, y: y + HAUTEUR + Math.sin(this.temps * 2.3) * 0.03, z: z - mur.nz * loin + Math.cos(cap) * long }
      }
    }
    const force = this.frole.avancer(but * this.libre, VA_TOUCHER, dt) * dose
    this.temoins.dire('Main sur le mur', force, `${Math.round(force * 100)} %`)
    if (force > 0.02 && this.la) mains.tenir(this.main, this.la.x, this.la.y, this.la.z, Math.min(0.97, force))
  }

  private regarder(vue: Vue, allure: (part: number) => number, part: number, dt: number): void {
    const cible = part > 0 ? this.chercher(vue, dt) : null
    // En pleine course, il regarde surtout où il va.
    const tourne = this.regard.avancer(vue, cible ?? (part > 0 ? this.flaner(vue, dt) : 0), part * (1 - 0.6 * palier(allure(-0.5), allure(1), vue.vitesse)), dt, this.buste)
    this.temoins.dire('Regard', tourne, `${THREE.MathUtils.radToDeg(tourne).toFixed(0)}°`)
  }

  /** Tranquille, il laisse traîner ses yeux : un coup d'œil d'un côté, un de l'autre, sans rythme. En radians. */
  private flaner({ vitesse }: Vue, dt: number): number {
    this.calme = vitesse < 0.3 ? this.calme + dt : 0
    if (this.calme < FLANE) return 0
    if (this.calme > this.prochain) {
      // Un coup d'œil sur deux le ramène devant lui.
      this.coup = this.coup === 0 ? (this.sort() - 0.5) * 2 * COUP_D_OEIL : 0
      this.prochain = this.calme + 1.4 + this.sort() * 3
    }
    return this.coup
  }

  /** L'adversaire le plus proche, sinon quelqu'un qu'il croise, un instant. */
  private chercher(vue: Vue, dt: number): Point | null {
    let [qui, proche]: [Point | null, number] = [null, VOIT]
    for (const un of vue.mannequins) {
      const loin = Math.hypot(un.x - vue.x, un.z - vue.z)
      if (loin < proche && loin > 0.6 && !HORS_JEU.includes(un.etat) && devant(vue, un)) [qui, proche] = [{ x: un.x, y: un.y + YEUX, z: un.z }, loin]
    }
    if (qui) return qui
    const passant = vue.croise
    if (!passant || Math.hypot(passant.x - vue.x, passant.z - vue.z) > CROISE || !devant(vue, passant)) {
      this.curieux = Math.max(0, this.curieux - dt)
      return null
    }
    this.curieux += dt
    if (this.curieux > CURIEUX) {
      if (this.curieux > CURIEUX + LASSE) this.curieux = 0
      return null
    }
    return { x: passant.x, y: passant.y + YEUX, z: passant.z }
  }

  /** Tourne l'os autour d'un de ses axes à lui, en degrés. */
  private pencher(nom: string, axe: THREE.Vector3, degres: number): void {
    if (Math.abs(degres) > 0.01) tourner(this.perso.os(nom), TOUR.setFromAxisAngle(AXE.copy(axe).applyQuaternion(SENS), THREE.MathUtils.degToRad(degres)))
  }
}

/** Ceux-là ne lui feront plus rien. */
const HORS_JEU: readonly EtatDeMannequin[] = ['défait', 'fendu', 'tranché']
const [TRAVERS, DEVANT] = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 1)]
const [SENS, TOUR, AXE] = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Vector3()]
