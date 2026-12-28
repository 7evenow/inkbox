import * as THREE from 'three'
import { Recul } from '../../../affichage/camera'
import { angleCourt, borner, enRadians, lisser, melanger, palier, Ressort } from '../../../commun/maths'
import type { Solide, Terrain } from '../../../simulation/terrain'
import type { Attaque } from '../simulation/combat/coups'
import { SCENES } from '../simulation/combat/jauge'
import { lire, type Partition } from '../simulation/combat/partition'
import type { Evenement } from '../simulation/evenements'
import { REPART } from './pesee'
import type { VueDuDeuxieme } from './vue'

/** Une place de la caméra, tout près d'eux. */
interface Plan {
  /** Autour d'eux, en degrés : 0 dans son dos à elle, 90 de profil, 180 dans le dos de l'autre. */
  readonly tour: number
  /** À quelle distance, et à quelle hauteur au-dessus du sol, en mètres. */
  readonly loin: number
  readonly haut: number
  /** Ce qu'elle regarde : 0 elle, 1 l'autre. À quelle hauteur au-dessus de leurs pieds, en mètres. Et son champ, en degrés. */
  readonly vers: number
  readonly vise: number
  readonly champ: number
  /** Elle penche de tant de degrés, et tourne autour d'eux de tant par seconde. */
  readonly penche?: number
  readonly glisse?: number
  /** Ils s'envolent : elle monte avec eux, de cette part de leur hauteur. Sinon, elle reste en bas et lève les yeux. */
  readonly monte?: number
  /** Il a éclaté là-haut : elle garde encore les yeux au ciel, ce temps-là, en secondes. */
  readonly auCiel?: number
  /** À quelle vivacité elle y va. */
  readonly vif?: number
}
/** À partir de quel moment de la scène, en secondes, et d'où elle la regarde. */
export type Suite = readonly (readonly [quand: number, plan: Plan])[]

/** Dans l'ordre de `SCENES`, dans `jauge.ts`. */
const PLANS: Readonly<Record<Attaque, readonly Suite[]>> = {
  poings: [
    // De profil, elle recule avec eux à chaque coup. Elle plonge quand il décolle, se colle à eux tant qu'il est plié sur sa paume, et se retrouve derrière elle quand tout part.
    [
      [-9, { tour: 58, loin: 2.8, haut: 1, vers: 0.5, vise: 1.2, champ: 52, penche: -4 }],
      [0, { tour: 80, loin: 3, haut: 0.8, vers: 0.5, vise: 1.15, champ: 54, penche: 5, glisse: 60 }],
      [0.38, { tour: 116, loin: 3.5, haut: 0.5, vers: 0.45, vise: 1.2, champ: 58, penche: -6 }],
      [0.58, { tour: 78, loin: 3.4, haut: 0.3, vers: 0.55, vise: 1.45, champ: 60, penche: 6 }],
      [0.76, { tour: 100, loin: 3.5, haut: 0.45, vers: 0.5, vise: 0.85, champ: 50, penche: -6, glisse: -40 }],
      [0.975, { tour: 66, loin: 5, haut: 0.5, vers: 0.5, vise: 1.2, champ: 74, penche: 4, vif: 17 }],
      [1.1, { tour: 24, loin: 3.9, haut: 0.7, vers: 0.3, vise: 1.05, champ: 66, vif: 6 }],
    ],
    // Au ras du sol, elle lève les yeux sur la spirale, tourne avec elle, et recule quand tout retombe.
    [
      [-9, { tour: 60, loin: 2.8, haut: 0.7, vers: 0.5, vise: 1.2, champ: 54, penche: -5 }],
      [0, { tour: 82, loin: 3.4, haut: 0.35, vers: 0.5, vise: 1.5, champ: 62, penche: 7, glisse: 40 }],
      [0.17, { tour: 104, loin: 5, haut: 0.4, vers: 0.5, vise: 1, champ: 66, penche: -7, glisse: 40, monte: 0.35 }],
      [0.46, { tour: 112, loin: 3.1, haut: 1.5, vers: 0.3, vise: 0.6, champ: 62, penche: 10, glisse: -60, monte: 1 }],
      [0.8, { tour: 80, loin: 5, haut: 0.6, vers: 0.5, vise: 0.8, champ: 70, penche: -4, vif: 16 }],
      [1.08, { tour: 36, loin: 3.9, haut: 0.6, vers: 0.2, vise: 0.95, champ: 66, penche: 4, vif: 6 }],
    ],
    // D'en haut, elle voit tout le cercle, et tourne à l'envers d'eux. Elle plonge derrière elle avant que tout parte.
    [
      [-9, { tour: 58, loin: 2.8, haut: 0.8, vers: 0.5, vise: 1.1, champ: 54, penche: -4 }],
      [0, { tour: 82, loin: 3.1, haut: 0.4, vers: 0.5, vise: 0.95, champ: 58, penche: 7 }],
      [0.14, { tour: 66, loin: 3.9, haut: 1.9, vers: 0, vise: 0.7, champ: 64, penche: -6, glisse: -70 }],
      [0.88, { tour: -30, loin: 3.1, haut: 1.55, vers: 0.1, vise: 0.75, champ: 64, penche: 9, vif: 12 }],
      [1.04, { tour: -26, loin: 4.2, haut: 0.7, vers: 0.4, vise: 0.95, champ: 78, penche: -4, vif: 15 }],
      [1.2, { tour: -22, loin: 3.9, haut: 0.7, vers: 0.2, vise: 0.95, champ: 66, vif: 6 }],
    ],
  ],
  pieds: [
    // De côté, elle court avec lui, et la retrouve devant. Elle lève les yeux, se colle à elle tant que sa jambe est au ciel, et tombe avec le talon.
    [
      [-9, { tour: 56, loin: 2.9, haut: 0.8, vers: 0.5, vise: 1.2, champ: 54, penche: -4 }],
      [0, { tour: 84, loin: 3.4, haut: 0.6, vers: 0.5, vise: 1.2, champ: 62, penche: 6 }],
      [0.06, { tour: 96, loin: 5.4, haut: 0.7, vers: 0.5, vise: 1.1, champ: 72, penche: -5, vif: 14 }],
      [0.36, { tour: 110, loin: 3.8, haut: 0.35, vers: 0.4, vise: 0.8, champ: 66, penche: 7, vif: 14 }],
      [0.5, { tour: 78, loin: 4.6, haut: 0.4, vers: 0.5, vise: 1, champ: 68, penche: -6, monte: 0.4 }],
      [0.7, { tour: 94, loin: 2.7, haut: 0.25, vers: 0.25, vise: 1.15, champ: 62, penche: 9, glisse: -30, monte: 1 }],
      [0.92, { tour: 88, loin: 5.2, haut: 0.5, vers: 0.5, vise: 0.8, champ: 72, penche: -4, vif: 17 }],
      [1.14, { tour: 124, loin: 4, haut: 0.5, vers: 0.3, vise: 0.9, champ: 64, penche: 4, vif: 6 }],
    ],
    // Au ras du sol quand il décolle, puis de profil, à sa hauteur à elle, seule sur le ciel. Elle recule d'un coup quand il part.
    [
      [-9, { tour: 56, loin: 2.8, haut: 0.7, vers: 0.5, vise: 1.1, champ: 54, penche: -4 }],
      [0, { tour: 84, loin: 2.9, haut: 0.4, vers: 0.5, vise: 1.05, champ: 58, penche: 6 }],
      [0.2, { tour: 100, loin: 3.7, haut: 0.3, vers: 0.5, vise: 1.1, champ: 64, penche: -7, monte: 0.2 }],
      [0.44, { tour: 88, loin: 3.3, haut: 0.75, vers: 0.42, vise: 0.85, champ: 64, penche: 8, glisse: 24, monte: 1, vif: 12 }],
      [0.75, { tour: 62, loin: 5, haut: 0.5, vers: 0.5, vise: 0.8, champ: 76, penche: -4, vif: 17 }],
      [1, { tour: 30, loin: 4, haut: 0.7, vers: 0.25, vise: 1, champ: 66, penche: 3, vif: 6 }],
    ],
    // Elle monte avec eux, puis tombe au ras du sol derrière elle, et lève les yeux : le ciel s'ouvre au-dessus de sa tête.
    [
      [-9, { tour: 58, loin: 2.8, haut: 0.7, vers: 0.5, vise: 1.2, champ: 54, penche: -4 }],
      [0, { tour: 86, loin: 3, haut: 0.5, vers: 0.5, vise: 1.4, champ: 60, penche: 6, monte: 0.3 }],
      [0.24, { tour: 98, loin: 3.5, haut: 0.35, vers: 0.5, vise: 1, champ: 64, penche: -7, monte: 0.4 }],
      [0.46, { tour: 84, loin: 3.5, haut: 0.4, vers: 0.5, vise: 0.8, champ: 64, penche: 8, glisse: -50, monte: 0.85 }],
      [0.95, { tour: 20, loin: 4.2, haut: 0.35, vers: 0.5, vise: 1, champ: 80, penche: -4, vif: 11 }],
      [1.14, { tour: 14, loin: 4.9, haut: 0.3, vers: 0.42, vise: 0.8, champ: 84, penche: -2, auCiel: 1.5, vif: 8 }],
    ],
  ],
}

/** Elle va d'une place à la suivante sans jamais couper, à cette vivacité. Elle quitte le jeu et y revient à celles-ci. */
const [PASSE, ENTRE, SORT] = [9, 11, 5.5]
/** Une fois l'autre achevé, elle reste encore ce temps-là, en secondes. Le joueur repart : elle revient tout de suite, ou juste le temps de l'avoir vu éclater dans le ciel. */
const [RESTE, VOIT] = [0.7, 0.4]
/** Ce qu'elle regarde ne sort jamais de l'image : elle le suit à cette vivacité. */
const SUIT = 13
/** Elle est portée à l'épaule : elle flotte de tant, en mètres et en degrés. */
const FLOTTE = [0.022, 0.7] as const
/** Chaque choc la bouscule : elle penche d'un coup du côté où il part, en degrés, avance de tant vers eux, en mètres, et se remet à cette vivacité. Une grosse explosion la fait trembler de tant, en mètres, et de moins en moins vite. */
const [BASCULE, AVANCE, SE_REMET, TREMBLE, SE_CALME] = [7, 0.5, 8, 0.2, 6]
/** Elle garde cette distance devant un mur, et au moins celle-là quoi qu'il arrive. Au-dessus du sol, celle-ci. Et elle regarde aussi un peu à côté : l'écran a deux bords. En mètres. */
const [MARGE, AU_MOINS, AU_DESSUS, LARGEUR] = [0.28, 0.13, 0.14, 0.2]
/** Plus près d'eux que ça, on ne lirait plus rien, en mètres : elle monte alors d'autant pour chaque mètre qui lui manque. */
const [AU_PLUS_PRES, MONTE_DESSUS] = [1.7, 1.1]
/** Un mur est là où elle devait se mettre : elle essaie de tourner autour d'eux de tant de degrés, d'un côté ou de l'autre, et de monter de tant de mètres. Tourner de tant, ou monter de tant, coûte autant que perdre toute sa place. Et si l'un des deux cache l'autre, ça coûte ça en plus. */
const [TOURNE, SE_LEVE] = [[0, 18, 36, 56, 78, 102, 130, 160], [0, 0.9, 1.8, 2.7]] as const
const [TOUT_LE_TOUR, TOUT_EN_HAUT, CACHE] = [260, 5, 0.6]
/** Elle s'y range à cette vivacité. Gênée au point de n'avoir plus que cette part de sa place, elle en cherche une autre, mais pas avant ce temps, en secondes. */
const [SE_RANGE, GENEE, HESITE] = [10, 0.75, 0.3]
/** Achevé, il part au loin : elle ne le suit des yeux que jusque-là, en mètres, au sol et en hauteur. */
const [JUSQUE, ET_MONTE] = [3.4, 1.6]
/** Quelqu'un à moins que ça de sa ligne de vue les cacherait, et à cette distance d'elle il boucherait l'image, en mètres. */
const [GENE, FROLE] = [0.8, 2.1]

type Sol = { x: number; z: number }
const arrete = ({ element: { fin, role } }: Solide): boolean => !fin && role !== 'invisible' && role !== 'limite'

/** La caméra de ses coups de grâce. Portée à l'épaule, tout contre eux, et chaque coup la bouscule. Ensuite, elle revient derrière elle. */
export class MiseEnScene {
  private plans: Suite = []
  private rang = -1
  private enCours = false
  private depuisLaFin = Infinity
  /** La scène est finie, et elle fait déjà autre chose. */
  private repart = false
  private depuisLePlan = 0
  private temps = 0
  /** Le sens de la scène, et le côté d'où elle la filme : 1 à sa gauche, -1 à sa droite. */
  private axe = 0
  private cote = 1
  /** De 0 à 1 : à quel point elle a quitté le jeu. */
  private part = 0
  /** Là où elle en est, entre deux plans. */
  private readonly ici = { tour: 0, loin: 0, haut: 0, champ: 0, penche: 0 }
  private readonly centre = new THREE.Vector3()
  /** Ce qu'un choc lui fait : sa bascule, de -1 à 1, sa poussée, de 0 à 1, et ce qui tremble encore. */
  private bascule = 0
  private pousse = 0
  private tremble = 0
  /** De combien elle s'est rangée autour d'eux et vers le haut, parce qu'un mur prenait sa place. En radians, et en mètres. */
  private readonly ecart = new Ressort()
  private readonly leve = new Ressort()
  private readonly range = { ecart: 0, leve: 0 }
  private aChoisir = true
  private genee = false
  private depuisLeChoix = 0
  private readonly recul = new Recul()
  /** Les numéros de ceux qui ne se dessinent pas : ils boucheraient l'image. */
  private readonly caches = new Set<number>()

  constructor(private readonly terrain: Terrain) {}

  /** Une chorégraphie libre fournit ses plans et la position du partenaire. */
  choregraphier(plans: Suite): void {
    this.plans = plans
    this.enCours = true
    this.rang = -1
    this.part = 0
  }

  reagir(evenement: Evenement, vue: VueDuDeuxieme): void {
    if (!this.enCours && REPART.includes(evenement.nom)) this.repart = true
    if (evenement.nom === 'finisher') {
      const { avec, laquelle, dx, dz } = evenement
      this.plans = PLANS[avec][laquelle]!
      this.axe = Math.atan2(dx, dz)
      this.rang = -1
      this.enCours = true
      this.repart = false
      this.depuisLaFin = 0
      this.range.ecart = this.range.leve = this.bascule = this.pousse = this.tremble = 0
      this.recul.oublier()
      this.choisirSonCote(vue, SCENES[avec][laquelle]!, evenement.miroir)
    } else if (evenement.nom === 'finisher fini') this.enCours = false
    else if (evenement.nom === 'retour') {
      this.enCours = false
      this.part = 0
    } else if (evenement.nom === 'touché') {
      const { aGauche, coup: { poids } } = evenement
      this.bascule = (aGauche ? 1 : -1) * poids
      this.pousse = poids
    } else if (evenement.nom === 'explosion') this.tremble = Math.max(this.tremble, ['canon', 'cratère', 'bouquet'].includes(evenement.genre) ? 1 : 0.35)
  }

  /** Celui-là boucherait l'image. */
  cache(n: number): boolean {
    return this.caches.has(n)
  }

  /** À appeler une fois la caméra du jeu placée. `dt` : le temps du joueur. `bouge` : il demande déjà autre chose. */
  filmer(oeil: THREE.PerspectiveCamera, vue: VueDuDeuxieme, bouge: boolean, dt: number): void {
    if (!this.enCours) this.depuisLaFin += dt
    this.temps += dt
    const auCiel = this.plans[this.rang]?.[1].auCiel
    const reste = bouge || this.repart ? (auCiel ? VOIT : 0) : (auCiel ?? RESTE)
    const filme = this.enCours || this.depuisLaFin < reste
    const arrive = this.part < 0.001
    this.part = lisser(this.part, filme ? 1 : 0, filme ? ENTRE : SORT, dt)
    this.suivreLHorloge(vue, dt)
    if (this.part < 0.001 || this.rang < 0) return this.caches.clear()
    const [, plan] = this.plans[this.rang]!
    const lui = vue.mannequins[vue.victime] ?? vue.scene?.lui
    this.viser(vue, lui, plan)
    if (arrive) this.centre.copy(BUT)
    else if (filme) this.centre.lerp(BUT, 1 - Math.exp(-SUIT * dt))
    this.allerA(plan, arrive, dt)
    const pieds = (vue.scene?.y ?? vue.y) + (plan.monte ?? 0) * Math.max(0, BUT.y - plan.vise - (vue.scene?.y ?? vue.y))
    this.seRanger(plan, pieds, vue, lui, arrive, dt)
    this.placer(this.ici.tour + this.ecart.valeur, this.ici.loin - AVANCE * this.pousse, pieds + this.ici.haut + this.leve.valeur, PLACE)
    this.genee = this.libre(this.centre, PLACE) < Math.min(GENEE * this.ici.loin, PLACE.distanceTo(this.centre) - 0.05)
    this.rejoindre(oeil, vue, lui, dt)
    for (const quoi of ['bascule', 'pousse'] as const) this[quoi] = lisser(this[quoi], 0, SE_REMET, dt)
    this.tremble = lisser(this.tremble, 0, SE_CALME, dt)
  }

  /** Le plan de ce moment de la scène. */
  private suivreLHorloge({ scene }: VueDuDeuxieme, dt: number): void {
    this.depuisLePlan += dt
    if (!scene) return
    let rang = 0
    while (this.plans[rang + 1] && this.plans[rang + 1]![0] <= scene.temps) rang++
    if (rang === this.rang) return
    this.rang = rang
    this.depuisLePlan = 0
    this.aChoisir = true
  }

  /** Ce qu'elle regarde : entre eux deux, et jamais derrière un mur. Il part trop loin : elle ne le suit que des yeux. */
  private viser({ x, y, z }: VueDuDeuxieme, lui: Readonly<Record<'x' | 'y' | 'z', number>> | undefined, { vers, vise, auCiel }: Plan): void {
    if (!this.enCours && auCiel) return
    BUT.set(x, y + vise, z)
    if (lui) {
      AUTRE.set(lui.x - x, Math.min(lui.y - y, this.enCours ? Infinity : ET_MONTE), lui.z - z)
      const loin = Math.hypot(AUTRE.x, AUTRE.z)
      if (loin > JUSQUE) AUTRE.multiplyScalar(JUSQUE / loin)
      BUT.addScaledVector(AUTRE, vers)
    }
    this.retenir(MOI.set(x, y + 1, z), BUT)
  }

  private allerA(plan: Plan, arrive: boolean, dt: number): void {
    const { ici, cote } = this
    const { tour, glisse = 0, penche = 0, vif = PASSE } = plan
    const vers = cote * enRadians(tour + glisse * this.depuisLePlan)
    const part = arrive ? 1 : 1 - Math.exp(-vif * dt)
    ici.tour += angleCourt(vers - ici.tour) * part
    ici.loin = melanger(ici.loin, plan.loin, part)
    ici.haut = melanger(ici.haut, plan.haut, part)
    ici.champ = melanger(ici.champ, plan.champ, part)
    ici.penche = arrive ? 0 : melanger(ici.penche, penche * cote, part)
  }

  /** Un mur est là où elle devait se mettre : elle en fait le tour, ou passe au-dessus. */
  private seRanger(plan: Plan, pieds: number, vue: VueDuDeuxieme, lui: Sol | undefined, arrive: boolean, dt: number): void {
    const { range } = this
    this.depuisLeChoix += dt
    if (this.aChoisir || (this.genee && this.depuisLeChoix > HESITE)) this.choisirSaPlace(plan, pieds, vue, lui)
    if (arrive) {
      this.ecart.poser(range.ecart)
      this.leve.poser(range.leve)
    }
    this.ecart.avancer(range.ecart, SE_RANGE, dt)
    this.leve.avancer(range.leve, SE_RANGE, dt)
  }

  /** Elle va de la place du jeu à la sienne en tournant autour d'eux, et non au travers. */
  private rejoindre(oeil: THREE.PerspectiveCamera, vue: VueDuDeuxieme, lui: Sol | undefined, dt: number): void {
    const { centre, ici, temps } = this
    const part = palier(0, 1, this.part)
    DE.copy(oeil.position).sub(centre)
    VERS.copy(PLACE).sub(centre)
    const [rayon, angle] = [Math.hypot(DE.x, DE.z), Math.atan2(DE.x, DE.z)]
    const autour = angle + angleCourt(Math.atan2(VERS.x, VERS.z) - angle) * part
    const loin = melanger(rayon, Math.hypot(VERS.x, VERS.z), part)
    oeil.position.set(centre.x + Math.sin(autour) * loin, centre.y + melanger(DE.y, VERS.y, part), centre.z + Math.cos(autour) * loin)
    // À l'épaule : elle flotte un peu, et tremble quand tout explose.
    const [flotte, tourne] = FLOTTE
    const secoue = flotte + TREMBLE * this.tremble
    oeil.position.x += Math.sin(temps * 2.1) * flotte + Math.sin(temps * 71) * secoue * this.tremble
    oeil.position.y += Math.sin(temps * 2.9 + 1) * flotte + Math.sin(temps * 83) * secoue * this.tremble
    oeil.position.z += Math.sin(temps * 1.7 + 2) * flotte
    DE.copy(oeil.position)
    this.garderDehors(oeil.position, dt)
    // Un mur l'a poussée : elle regarde toujours au même endroit.
    CAMERA.position.copy(PLACE).add(oeil.position).sub(DE)
    CAMERA.lookAt(centre)
    CAMERA.rotateZ(enRadians(ici.penche + BASCULE * this.bascule * this.cote + Math.sin(temps * 2.4) * tourne))
    this.effacer(vue, lui, oeil.position)
    oeil.quaternion.slerp(CAMERA.quaternion, part)
    oeil.fov += (ici.champ - oeil.fov) * part
    oeil.updateProjectionMatrix()
    oeil.updateMatrixWorld()
  }

  /** Une place autour de ce qu'elle regarde : un angle, une distance, et une hauteur dans la ville. */
  private placer(tour: number, loin: number, haut: number, ou: THREE.Vector3): void {
    const angle = this.axe + Math.PI - tour
    ou.set(this.centre.x + Math.sin(angle) * loin, haut, this.centre.z + Math.cos(angle) * loin)
    ou.y = Math.max(ou.y, this.plancher(ou))
  }

  private plancher({ x, z }: Sol): number {
    return (this.terrain.sol(x, z, LARGEUR, this.centre.y)?.hauteur ?? -Infinity) + AU_DESSUS
  }

  /** Jusqu'où va le regard de `de` vers `a` avant un mur, en mètres. */
  private libre(de: THREE.Vector3, a: THREE.Vector3, marge = MARGE): number {
    RAYON.copy(a).sub(de)
    const loin = RAYON.length()
    if (loin < 0.01) return loin
    RAYON.divideScalar(loin)
    const plat = Math.hypot(RAYON.x, RAYON.z) || 1
    const [cx, cz] = [(RAYON.z / plat) * LARGEUR, (-RAYON.x / plat) * LARGEUR]
    const murs = [0, 1, -1].map((bord) => this.terrain.rayon(de.x + cx * bord, de.y, de.z + cz * bord, RAYON.x, RAYON.y, RAYON.z, loin + marge, arrete)?.distance ?? Infinity)
    return borner(Math.min(...murs) - marge, 0, loin)
  }

  /** Ramène `point` du bon côté du mur qui le sépare de `depuis`. */
  private retenir(depuis: THREE.Vector3, point: THREE.Vector3): void {
    const loin = depuis.distanceTo(point)
    const libre = this.libre(depuis, point, AU_MOINS)
    if (libre < loin) point.sub(depuis).multiplyScalar(libre / loin).add(depuis)
  }

  /** Elle ne traverse ni un mur, ni le sol. Vraiment coincée contre eux, elle passe au-dessus. */
  private garderDehors(la: THREE.Vector3, dt: number): void {
    const { centre } = this
    la.y = Math.max(la.y, this.plancher(la))
    const loin = la.distanceTo(centre)
    const permis = Math.min(this.recul.suivre(this.libre(centre, la), loin, dt), this.libre(centre, la, AU_MOINS))
    if (permis >= loin) return
    la.sub(centre).multiplyScalar(permis / loin).add(centre)
    if (permis < AU_PLUS_PRES) this.retenir(ESSAI.copy(la), la.setY(la.y + (AU_PLUS_PRES - permis) * MONTE_DESSUS))
  }

  /** La place où on les voit le mieux tous les deux, la plus proche de celle du plan. */
  private choisirSaPlace({ tour, glisse = 0, loin, haut }: Plan, pieds: number, vue: VueDuDeuxieme, lui: Sol | undefined): void {
    const { range } = this
    this.aChoisir = false
    this.depuisLeChoix = 0
    const vers = this.cote * enRadians(tour + glisse * this.depuisLePlan)
    let [meilleure, avant] = [-Infinity, { ...range }]
    for (const monte of SE_LEVE) {
      for (const de of TOURNE) {
        for (const cote of de === 0 ? [1] : [1, -1]) {
          const ecart = enRadians(de * cote) * this.cote
          this.placer(vers + ecart, loin, pieds + haut + monte, ESSAI)
          const place = Math.max(0.1, ESSAI.distanceTo(this.centre))
          let note = this.libre(this.centre, ESSAI) / place - de / TOUT_LE_TOUR - monte / TOUT_EN_HAUT
          if (lui && monte < 1) note -= CACHE * borner(1 - deCote(ESSAI, vue, lui) / GENE, 0, 1)
          // Autant rester là où elle est déjà.
          note -= (Math.abs(ecart - avant.ecart) / enRadians(TOUT_LE_TOUR) + Math.abs(monte - avant.leve) / TOUT_EN_HAUT) * 0.5
          if (note <= meilleure) continue
          meilleure = note
          range.ecart = ecart
          range.leve = monte
        }
      }
    }
  }

  /** Ceux qui sont tout contre elle, ou entre elle et l'un des deux. Une fois effacés, ils ne reviennent que bien à l'écart : ils ne clignotent pas. */
  private effacer({ x, z, mannequins, victime }: VueDuDeuxieme, lui: Sol | undefined, ici: THREE.Vector3): void {
    if (this.part < 0.05) return this.caches.clear()
    const suivi = lui && (this.enCours || Math.hypot(lui.x - x, lui.z - z) < JUSQUE) ? [{ x, z }, lui] : [{ x, z }]
    mannequins.forEach((autre, n) => {
      const marge = this.caches.has(n) ? 1.5 : 1
      const gene = n !== victime && (Math.hypot(autre.x - ici.x, autre.z - ici.z) < FROLE * marge || suivi.some((but) => devant(ici, autre, but, GENE * marge)))
      if (gene) this.caches.add(n)
      else this.caches.delete(n)
    })
  }

  /** Le côté où rien ne la gêne, tout au long de la scène : ni un mur, ni quelqu'un d'autre. À égalité, celui où on voit son bras qui frappe. */
  private choisirSonCote(vue: VueDuDeuxieme, { moi }: Partition, miroir: boolean): void {
    const { y, mannequins, victime } = vue
    const lui = mannequins[victime] ?? vue
    const [sin, cos] = [Math.sin(this.axe), Math.cos(this.axe)]
    const prefere = miroir ? 1 : -1
    const noter = (cote: number): number => this.plans.reduce((note, [quand, { tour, loin, haut }]) => {
      // Là où elle sera à ce moment-là.
      const [avance, gauche] = lire(moi.sol, quand) as [number, number]
      const ecarte = gauche * (miroir ? -1 : 1)
      const [x, z] = quand < -1 ? [vue.x, vue.z] : [lui.x + sin * avance + cos * ecarte, lui.z + cos * avance - sin * ecarte]
      const angle = this.axe + Math.PI - cote * enRadians(tour)
      const [dx, dz] = [Math.sin(angle), Math.cos(angle)]
      const mur = this.terrain.rayon(x, y + 1, z, dx, 0, dz, loin, arrete)
      const gene = mannequins.reduce((total, autre, n) => {
        if (n === victime || Math.abs(autre.y - y) > haut + 1) return total
        const devantElle = (autre.x - x) * dx + (autre.z - z) * dz
        const ecart = Math.abs((autre.x - x) * dz - (autre.z - z) * dx)
        return total + (devantElle > 0 && devantElle < loin + 0.5 ? borner(1.5 - ecart / GENE, 0, 1) * 0.6 : 0)
      }, 0)
      return note + (mur?.distance ?? loin) / loin - gene
    }, cote === prefere ? 0.4 : 0)
    this.cote = noter(1) >= noter(-1) ? 1 : -1
  }
}

/** `autre` est entre elle et `but`, à moins que ça de sa ligne de vue. */
function devant(ici: Sol, autre: Sol, but: Sol, ecart: number): boolean {
  const [bx, bz] = [but.x - ici.x, but.z - ici.z]
  const loin = Math.hypot(bx, bz) || 1
  const [ax, az] = [autre.x - ici.x, autre.z - ici.z]
  const long = (ax * bx + az * bz) / loin
  return long > 0 && long < loin - 0.4 && Math.abs(ax * bz - az * bx) / loin < ecart
}

/** De combien l'un s'écarte de la ligne qui va d'ici à l'autre, en mètres : le plus petit des deux. */
function deCote(ici: Sol, moi: Sol, lui: Sol): number {
  const croise = Math.abs((moi.x - ici.x) * (lui.z - ici.z) - (moi.z - ici.z) * (lui.x - ici.x))
  return croise / Math.max(Math.hypot(moi.x - ici.x, moi.z - ici.z), Math.hypot(lui.x - ici.x, lui.z - ici.z), 0.1)
}

const vecteur = () => new THREE.Vector3()
const [BUT, AUTRE, VERS, PLACE, DE, MOI, ESSAI, RAYON] = [vecteur(), vecteur(), vecteur(), vecteur(), vecteur(), vecteur(), vecteur(), vecteur()]
const CAMERA = new THREE.PerspectiveCamera()
