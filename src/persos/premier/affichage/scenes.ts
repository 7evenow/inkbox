import * as THREE from 'three'
import { angleCourt, borner, lisser } from '../../../commun/maths'
import type { Impact, Solide, Terrain } from '../../../simulation/terrain'
import { SCENES } from '../simulation/combat/finisher'
import type { Forme } from '../simulation/combat/formes'
import { lire, type Partition } from '../simulation/combat/partition'
import type { Evenement } from '../simulation/evenements'
import type { VueDuPremier } from './vue'

/** Une place de la caméra, autour de la ligne entre lui et sa victime, choisie au départ et gardée jusqu'au bout. */
interface Plan {
  /** Autour d'eux, en degrés : 0 derrière lui, 90 de profil, 180 derrière l'autre. Puis elle glisse de tant de degrés par seconde. */
  tour: number
  glisse: number
  /** À quelle distance, et à quelle hauteur au-dessus du sol, en mètres. */
  loin: number
  haut: number
  /** Ce qu'elle regarde : 0 lui, 1 l'autre. Et à quelle hauteur au-dessus de leurs pieds. */
  vers: number
  vise: number
  champ: number
  /** Penchée de tant de degrés. */
  penche: number
  /** Ils s'envolent : elle monte avec eux, de cette part de leur hauteur. À 0, elle reste au sol et lève les yeux. */
  monte: number
  /** À quelle vivacité elle y va. */
  vif: number
}
const plan = (tour: number, loin: number, haut: number, vers: number, vise: number, champ: number, penche = 0, glisse = 0, monte = 0, vif = PASSE): Plan => ({ tour, loin, haut, vers, vise, champ, penche, glisse, monte, vif })
/** À partir de quel moment de la scène, en secondes, et d'où elle la regarde. */
type Suite = readonly (readonly [quand: number, plan: Plan])[]

/** Elle va d'un plan au suivant sans jamais couper, à cette vivacité. Elle part du jeu et y revient à celles-ci. */
const [PASSE, ENTRE, SORT] = [7.5, 9, 5.5]
/** Dans l'ordre de `SCENES`, dans `finisher.ts`. */
const PLANS: Readonly<Record<Forme, readonly Suite[]>> = {
  normale: [
    // D'en bas, elle les regarde s'envoler, tourne autour d'eux pendant qu'il le martèle, monte au-dessus, puis retombe au ras du sol juste avant l'impact.
    [
      [-9, plan(64, 2.9, 0.7, 0.55, 1.3, 54, -5)],
      [0.02, plan(84, 3.4, 0.35, 0.5, 1.3, 58, 6, 0, 0.75, 11)],
      [0.24, plan(62, 2.7, 0.1, 0.5, 1.35, 56, -7, 90, 0.9)],
      [0.68, plan(128, 3, 2.2, 0.4, 0.9, 62, -8, 30, 1, 11)],
      [1.01, plan(92, 4.5, 0.35, 0.6, 0.55, 66, 6, 0, 0, 20)],
      [1.16, plan(80, 5.4, 1.9, 0.5, 0.45, 68, 3, 0, 0, 10)],
    ],
    // Tout près de ses poings, puis au ras du sol : le dragon monte dans l'image.
    [[-9, plan(62, 2.5, 1.5, 0.6, 1.25, 50, -6, 14)], [0.58, plan(112, 2.3, 1.1, 0.6, 1.2, 50, 5)], [0.88, plan(98, 4, 0.3, 0.45, 1.55, 62, 8, -14)]],
    // Elle tombe au sol avec eux et file à côté de la tête qui laboure. Il le brandit : elle passe dessous. Puis elle est derrière son poing quand il part.
    [
      [-9, plan(66, 2.7, 1, 0.55, 1.3, 52, -5)],
      [0.02, plan(118, 3.4, 0.35, 0.5, 0.7, 62, 6, -40, 0, 11)],
      [0.48, plan(64, 3, 0.35, 0.55, 1.45, 60, -7, -20, 0, 10)],
      [0.62, plan(78, 4.2, 0.35, 0.45, 1.05, 66, 5, 0, 0, 13)],
      [0.87, plan(18, 4.4, 0.8, 0.3, 1.25, 72, 4, 0, 0, 9)],
    ],
  ],
  lame: [
    // Elle se cale sur celui qui est suspendu, et tourne à contresens. Puis elle s'effondre au sol pour voir la lame tomber.
    [
      [-9, plan(58, 3, 0.8, 0.55, 1.3, 54, -5)],
      [0.08, plan(104, 4.1, 0.4, 1, 1, 62, 6, -56, 0.6)],
      [0.97, plan(42, 3.2, 0.5, 0.3, 1.1, 62, -9, -14, 0.66, 11)],
      [1.25, plan(17, 3.8, 0.6, 0.4, 1.2, 66, 4, 0, 0, 18)],
    ],
    // De profil, au ras du sol : la lame grandit d'un bord de l'image à l'autre. Puis elle lève les yeux, et la regarde monter jusqu'au ciel.
    [
      [-9, plan(72, 2.8, 0.8, 0.55, 1.2, 54, -5)],
      [0.03, plan(122, 4, 0.4, 0.2, 1.05, 62, 6, 0, 0, 10)],
      [0.36, plan(138, 3.3, 0.35, 0.12, 0.95, 62, 7, 0, 0, 11)],
      [0.53, plan(74, 5.6, 0.3, 0.3, 2.4, 70, -5, 0, 0, 18)],
    ],
    // Tout contre lui, au ras du sol. Puis elle tourne autour d'eux pendant que le temps est figé, et s'écarte pour les voir tous s'ouvrir.
    [
      [-9, plan(104, 2.1, 0.45, 0, 0.75, 52, -7, 10)],
      [0.24, plan(66, 3.7, 0.8, 0.5, 1.1, 60, 7, 120, 0, 14)],
      [0.36, plan(118, 4.6, 0.5, 0.45, 1, 62, -4, -20, 0, 10)],
    ],
  ],
  tentacules: [
    // De face, au ras du sol : il s'abat d'un côté de l'image, puis de l'autre. Elle passe dessous quand il saute, et finit dans son dos.
    [
      [-9, plan(58, 3, 0.9, 0.55, 1.2, 54, -5)],
      [0.04, plan(150, 4.9, 0.45, 0.25, 1.5, 62, 5, 0, 0, 10)],
      [0.78, plan(74, 3.5, 0.4, 0.5, 1.4, 64, -7, -40, 0.5, 11)],
      [1.06, plan(48, 3.7, 0.3, 0.55, 1.1, 66, 7, 0, 0, 18)],
    ],
    // De profil pour le genou, puis dans son dos, au ras du sol : il le déchire au-dessus d'elle, et une moitié s'abat de chaque côté de l'image.
    [
      [-9, plan(60, 2.8, 0.9, 0.55, 1.2, 54, -5)],
      [0.02, plan(86, 2.7, 0.5, 0.45, 1.15, 56, 6, 0, 0, 10)],
      [0.21, plan(36, 3.9, 0.25, 0.45, 1.55, 64, -6, -10, 0.1, 10)],
      [0.6, plan(14, 5, 0.6, 0, 1.3, 66, 3, 0, 0, 15)],
    ],
    // Au ras du sol, elle lève les yeux vers le poing. Elle recule d'un coup quand tout éclate.
    [
      [-9, plan(62, 3, 0.8, 0.5, 1.2, 54, -5)],
      [0.02, plan(50, 3.2, 0.25, 0.7, 1.15, 60, -7, -20, 0.2, 10)],
      [0.44, plan(26, 5, 0.4, 0.5, 1.3, 68, 4, 0, 0.1, 18)],
    ],
  ],
}

/** Le rang de celles qu'on voit bien mieux de sa gauche : sa lame ou son poing géant y est tout entier dans l'image. Elle n'en change que si on l'y gêne plus que ça. */
const A_SA_GAUCHE: Readonly<Record<Forme, readonly number[]>> = { normale: [2], lame: [1], tentacules: [] }
const PREFERE = 1.2

/** Le dernier coup porté, elle le regarde encore ce temps-là, en secondes. Le joueur bouge : elle revient tout de suite derrière lui. */
const RESTE = 0.3
/** Ce qu'elle regarde ne sort jamais de l'image : elle le suit à cette vivacité. */
const VISE = 11
/** Elle garde cette distance devant un mur, en mètres, et ne s'approche jamais plus que ça. */
const [MARGE, AU_PLUS_PRES] = [0.25, 1.4]
/** Quelqu'un à moins que ça de sa ligne de vue les cacherait, en mètres. */
const GENE = 0.8
/** Une fois achevée, elle ne suit pas sa victime plus haut ni plus loin que ça, en mètres. */
const [MONTE, LOIN] = [1.5, 5]
/** Quelqu'un à cette distance d'elle boucherait l'image, en mètres. */
const FROLE = 2.1
/** Une place au sol. */
type Sol = { x: number; z: number }
const DEGRES = Math.PI / 180

const arrete = ({ element: { fin, role } }: Solide): boolean => !fin && role !== 'invisible' && role !== 'limite'

/** La caméra d'un finisher : elle quitte le joueur, se place pour chaque temps fort, puis revient derrière lui. */
export class MiseEnScene {
  private plans: Suite = []
  private rang = -1
  /** Le sol où la scène a commencé. */
  private sol = 0
  private enCours = false
  private depuisLaFin = Infinity
  private depuisLePlan = 0
  /** Sa ligne, et le côté d'où elle filme : 1 à sa gauche, -1 à sa droite. */
  private axe = 0
  private cote = 1
  /** De 0 à 1 : à quel point elle a quitté le jeu. */
  private part = 0
  private tour = 0
  private loin = 0
  private haut = 0
  private penche = 0
  private champ = 0
  /** Libre jusque-là, avant un mur. */
  private libre = Infinity
  private readonly centre = new THREE.Vector3()
  /** Les numéros de ceux qui ne se dessinent pas. */
  private readonly caches = new Set<number>()

  constructor(private readonly terrain: Terrain) {}

  reagir(evenement: Evenement, vue: VueDuPremier): void {
    if (evenement.nom === 'finisher') {
      const { forme, laquelle, dx, dz } = evenement
      this.plans = PLANS[forme][laquelle]!
      this.axe = Math.atan2(dx, dz)
      this.rang = -1
      this.enCours = true
      this.depuisLaFin = 0
      this.choisirSonCote(vue, SCENES[forme][laquelle]!, A_SA_GAUCHE[forme].includes(laquelle) ? PREFERE : 0)
    } else if (evenement.nom === 'finisher fini') this.enCours = false
    else if (evenement.nom === 'retour') {
      this.enCours = false
      this.part = 0
    }
  }

  /** À appeler une fois la caméra du jeu placée. `dt` : le temps du joueur. `bouge` : il demande déjà autre chose. */
  filmer(oeil: THREE.PerspectiveCamera, vue: VueDuPremier, bouge: boolean, dt: number): void {
    if (!this.enCours) this.depuisLaFin += dt
    const filme = this.enCours || (this.depuisLaFin < RESTE && !bouge)
    const depart = this.part < 0.001
    this.part = lisser(this.part, filme ? 1 : 0, filme ? ENTRE : SORT, dt)
    this.suivreLHorloge(vue, dt)
    if (this.part < 0.001 || this.rang < 0) return this.caches.clear()
    const [, but] = this.plans[this.rang]!
    const lui = vue.mannequins[vue.frappe.cible]
    BUT.set(vue.x, vue.y + but.vise, vue.z)
    // Projeté très haut, il sort de l'image : elle ne perd pas l'autre.
    if (lui && this.suit(lui, vue)) BUT.lerp(AUTRE.set(lui.x, (this.enCours ? lui.y : Math.min(lui.y, vue.y + MONTE)) + but.vise, lui.z), but.vers)
    const vers = this.cote * (but.tour + but.glisse * this.depuisLePlan) * DEGRES
    const vif = depart ? Infinity : but.vif
    if (depart) this.centre.copy(BUT)
    else if (filme) this.centre.lerp(BUT, 1 - Math.exp(-VISE * dt))
    this.tour = depart ? vers : this.tour + angleCourt(vers - this.tour) * (1 - Math.exp(-vif * dt))
    this.loin = depart ? but.loin : lisser(this.loin, but.loin, but.vif, dt)
    this.haut = depart ? but.haut : lisser(this.haut, but.haut, but.vif, dt)
    this.champ = depart ? but.champ : lisser(this.champ, but.champ, but.vif, dt)
    this.penche = depart ? 0 : lisser(this.penche, but.penche * this.cote, but.vif, dt)

    const angle = this.axe + Math.PI - this.tour
    VERS.set(Math.sin(angle) * this.loin, this.sol + this.haut + but.monte * Math.max(0, BUT.y - but.vise - this.sol) - this.centre.y, Math.cos(angle) * this.loin)
    const loin = VERS.length()
    VERS.divideScalar(loin)
    const mur: Impact | null = this.terrain.rayon(this.centre.x, this.centre.y, this.centre.z, VERS.x, VERS.y, VERS.z, loin + MARGE, arrete)
    const libre = mur ? Math.max(AU_PLUS_PRES, mur.distance - MARGE) : loin
    this.libre = depart ? libre : Math.min(loin, libre < this.libre ? libre : lisser(Math.min(this.libre, loin), libre, PASSE, dt))
    PLACE.copy(this.centre).addScaledVector(VERS, this.libre)

    CAMERA.position.copy(PLACE)
    CAMERA.lookAt(this.centre)
    CAMERA.rotateZ(this.penche * DEGRES)
    const part = this.part * this.part * (3 - 2 * this.part)
    // Elle va d'une place à l'autre en tournant autour d'eux, et non au travers.
    DE.copy(oeil.position).sub(this.centre)
    VERS.copy(PLACE).sub(this.centre)
    const [rayon, angleDe] = [Math.hypot(DE.x, DE.z), Math.atan2(DE.x, DE.z)]
    const autour = angleDe + angleCourt(Math.atan2(VERS.x, VERS.z) - angleDe) * part
    const la = rayon + (Math.hypot(VERS.x, VERS.z) - rayon) * part
    oeil.position.set(this.centre.x + Math.sin(autour) * la, this.centre.y + DE.y + (VERS.y - DE.y) * part, this.centre.z + Math.cos(autour) * la)
    this.effacer(vue, oeil.position)
    oeil.quaternion.slerp(CAMERA.quaternion, part)
    oeil.fov += (this.champ - oeil.fov) * part
    oeil.updateProjectionMatrix()
    oeil.updateMatrixWorld()
  }

  /** Le plan de ce moment de la scène. */
  private suivreLHorloge({ scene }: VueDuPremier, dt: number): void {
    this.depuisLePlan += dt
    if (!scene) return
    this.sol = scene.y
    let rang = 0
    while (rang + 1 < this.plans.length && this.plans[rang + 1]![0] <= scene.temps) rang++
    if (rang === this.rang) return
    this.rang = rang
    this.depuisLePlan = 0
  }

  /** Celui-là, qui n'est pas sa victime, boucherait l'image. */
  cache(n: number): boolean {
    return this.caches.has(n)
  }

  /** Ceux qui sont tout contre elle, ou entre elle et l'un des deux. Une fois effacés, ils ne reviennent que bien à l'écart : ils ne clignotent pas. */
  private effacer({ x, z, mannequins, frappe }: VueDuPremier, ici: THREE.Vector3): void {
    if (this.part < 0.05) return this.caches.clear()
    const lui = mannequins[frappe.cible]
    mannequins.forEach((autre, n) => {
      const marge = this.caches.has(n) ? 1.5 : 1
      const gene = n !== frappe.cible && (Math.hypot(autre.x - ici.x, autre.z - ici.z) < FROLE * marge || devant(ici, autre, { x, z }, GENE * marge) || (lui !== undefined && this.suit(lui, { x, z }) && devant(ici, autre, lui, GENE * marge)))
      if (gene) this.caches.add(n)
      else this.caches.delete(n)
    })
  }

  /** Projetée au loin par le dernier coup, sa victime sort de l'image : elle ne la poursuit pas. */
  private suit(lui: Sol, { x, z }: Sol): boolean {
    return this.enCours || Math.hypot(lui.x - x, lui.z - z) < LOIN
  }

  /** Le côté où rien ne la gêne, tout au long de la scène : ni un mur, ni quelqu'un d'autre. À égalité, celui d'où le joueur les regarde déjà. `aGauche` : de combien il vaut mieux être à sa gauche. */
  private choisirSonCote(vue: VueDuPremier, { moi }: Partition, aGauche: number): void {
    const { y, mannequins, frappe } = vue
    const lui = mannequins[frappe.cible] ?? vue
    const [sin, cos] = [Math.sin(this.axe), Math.cos(this.axe)]
    let [choix, meilleure] = [1, -Infinity]
    for (const cote of [1, -1]) {
      let note = cote > 0 ? aGauche : 0
      for (const [quand, { tour, loin, haut }] of this.plans) {
        // Là où il sera à ce moment-là.
        const [avance, ecarte] = lire(moi.sol, quand) as [number, number]
        const [x, z] = quand < 0 ? [vue.x, vue.z] : [lui.x + sin * avance + cos * ecarte, lui.z + cos * avance - sin * ecarte]
        const angle = this.axe + Math.PI - cote * tour * DEGRES
        const [dx, dz] = [Math.sin(angle), Math.cos(angle)]
        const mur = this.terrain.rayon(x, y + 1, z, dx, 0, dz, loin, arrete)
        note += Math.min(loin, mur?.distance ?? loin) / loin
        mannequins.forEach((autre, n) => {
          if (n === frappe.cible || Math.abs(autre.y - y) > haut + 1) return
          const devant = (autre.x - x) * dx + (autre.z - z) * dz
          const ecart = Math.abs((autre.x - x) * dz - (autre.z - z) * dx)
          note -= devant > 0 && devant < loin + 0.5 ? borner(1.5 - ecart / GENE, 0, 1) * 0.6 : 0
        })
      }
      if (note > meilleure + 0.01) [choix, meilleure] = [cote, note]
    }
    this.cote = choix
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

const [BUT, AUTRE, VERS, PLACE, DE] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
const CAMERA = new THREE.PerspectiveCamera()
