import * as THREE from 'three'
import { angleCourt, borner, lisser } from '../commun/maths'
import type { Forme } from '../simulation/combat/formes'
import type { Evenement } from '../simulation/jeu'
import type { Impact, Solide, Terrain } from '../simulation/terrain'
import type { Vue } from './vue'

/** Une place de la caméra, autour de la ligne entre lui et sa victime, choisie au départ et gardée jusqu'au bout. */
interface Plan {
  /** Autour d'eux, en degrés : 0 derrière lui, 90 de profil, 180 derrière l'autre. Puis elle glisse de tant de degrés par seconde. */
  tour: number
  glisse: number
  /** À quelle distance, et à quelle hauteur au-dessus du sol, en mètres. */
  loin: number
  haut: number
  /** Ce qu'elle regarde : 0 lui, 1 l'autre. Et à quelle hauteur. */
  vers: number
  vise: number
  champ: number
  /** Penchée de tant de degrés. */
  penche: number
}
const plan = (tour: number, loin: number, haut: number, vers: number, vise: number, champ: number, penche = 0, glisse = 0): Plan => ({ tour, loin, haut, vers, vise, champ, penche, glisse })

/** Un plan par coup, dans l'ordre de `SCENES`, dans `finisher.ts`. Le dernier dure jusqu'à ce qu'il ait fini. */
const PLANS: Readonly<Record<Forme, readonly (readonly Plan[])[]>> = {
  normale: [
    // Tout près de ses poings, puis au ras du sol : le dragon monte dans l'image.
    [plan(62, 2.5, 1.5, 0.6, 1.25, 50, -6, 14), plan(112, 2.3, 1.1, 0.6, 1.2, 50, 5), plan(98, 4, 0.3, 0.45, 1.55, 62, 8, -14)],
    // De profil, puis derrière l'autre : il lui passe par-dessus, vers elle.
    [plan(80, 2.7, 1.5, 0.5, 1.25, 52, -5), plan(104, 3, 0.8, 0.5, 1.3, 54, 4), plan(76, 4.1, 0.55, 0.5, 1.45, 58, -5, 20)],
    // Elle descend, puis tourne avec ses jambes.
    [plan(70, 2.3, 1.2, 0.6, 1.2, 50, 5), plan(96, 3, 0.6, 0.5, 1.3, 56, -6), plan(76, 4.3, 1.2, 0.4, 1.2, 58, 5, -18)],
  ],
  lame: [
    // Le long de la lame, puis d'en bas : l'autre au bout, contre le ciel.
    [plan(56, 2.8, 1.6, 0.6, 1.25, 50, -6, 18), plan(104, 4.3, 0.35, 0.45, 1.45, 60, 6, -8)],
    [plan(58, 3, 1.4, 0.5, 1.2, 52, -5), plan(98, 2.9, 1.2, 0.5, 1.2, 52, 5), plan(82, 4.4, 0.4, 0.5, 1.8, 62, -6, 12)],
    // Au ras du sol, elle ne bouge presque plus. Eux non plus.
    [plan(66, 3.2, 1.3, 0.5, 1.2, 52, 5), plan(46, 4.2, 0.6, 0.35, 1.1, 52, -7, -6)],
  ],
  tentacules: [
    [plan(64, 3.8, 1.5, 0.55, 1.2, 52, -5, 14), plan(112, 5, 0.4, 0.6, 1.9, 62, 6, -8)],
    [plan(74, 4, 0.8, 0.5, 1.4, 56, 5), plan(40, 3.4, 1.2, 0.7, 1.25, 56, -8, 16)],
    [plan(66, 4, 1.4, 0.5, 1.2, 54, -5), plan(118, 5.2, 2.2, 0.3, 1, 60, 6, -40)],
  ],
}

/** Puis il leur tourne le dos : elle passe devant lui, au ras du sol, et voit derrière lui ce qu'il en reste. */
const VICTOIRE = plan(22, 3, 0.7, 0.12, 1.08, 52, 4, -9)

/** Elle va d'un plan au suivant sans jamais couper, à cette vivacité. Elle part du jeu et y revient à celles-ci. */
const [PASSE, ENTRE, SORT] = [7.5, 9, 3.6]
/** La scène finie, elle regarde encore ce temps-là ce qu'il a fait, en secondes. Le joueur bouge : elle revient tout de suite. */
const RESTE = 0.35
/** Elle garde cette distance devant un mur, en mètres, et ne s'approche jamais plus que ça. */
const [MARGE, AU_PLUS_PRES] = [0.25, 1.4]
/** Quelqu'un à moins que ça de sa ligne de vue les cacherait, en mètres. */
const GENE = 0.8
/** Elle ne suit pas sa victime plus haut ni plus loin que ça, en mètres. */
const [MONTE, LOIN] = [1.5, 5]
/** Quelqu'un à cette distance d'elle boucherait l'image, en mètres. */
const FROLE = 1.5
/** Une place au sol. */
type Sol = { x: number; z: number }
const DEGRES = Math.PI / 180

const arrete = ({ element: { fin, role } }: Solide): boolean => !fin && role !== 'invisible' && role !== 'limite'

/** La caméra d'un finisher : elle quitte le joueur, se place pour chaque coup, puis revient derrière lui. */
export class MiseEnScene {
  private plans: readonly Plan[] = []
  private rang = -1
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

  reagir(evenement: Evenement, vue: Vue): void {
    if (evenement.nom === 'finisher') {
      this.plans = PLANS[evenement.forme][evenement.laquelle]!
      this.axe = Math.atan2(evenement.dx, evenement.dz)
      this.rang = -1
      this.enCours = true
      this.depuisLaFin = 0
      this.cote = 0
    } else if (evenement.nom === 'coup' && this.enCours) {
      this.rang = Math.min(this.rang + 1, this.plans.length - 1)
      this.depuisLePlan = 0
      if (this.cote === 0) this.choisirSonCote(vue)
    } else if (evenement.nom === 'finisher fini') this.enCours = false
    else if (evenement.nom === 'retour') {
      this.enCours = false
      this.part = 0
    }
  }

  /** À appeler une fois la caméra du jeu placée. `dt` : le temps du joueur. `bouge` : il demande déjà autre chose. */
  filmer(oeil: THREE.PerspectiveCamera, vue: Vue, bouge: boolean, dt: number): void {
    if (!this.enCours) this.depuisLaFin += dt
    const pose = vue.mouvement === 'victoire'
    if (pose && this.depuisLaFin === dt) this.depuisLePlan = 0
    const filme = this.enCours || pose || (this.depuisLaFin < RESTE && !bouge)
    const depart = this.part < 0.001
    this.part = lisser(this.part, filme ? 1 : 0, filme ? ENTRE : SORT, dt)
    if (this.part < 0.001 || this.rang < 0) return this.caches.clear()
    this.depuisLePlan += dt
    const but = pose ? VICTOIRE : this.plans[this.rang]!
    const lui = vue.mannequins[vue.frappe.cible]
    // Lancé de l'autre côté, sa ligne a tourné avec lui.
    if (pose && lui && Math.hypot(lui.x - vue.x, lui.z - vue.z) > 0.8) this.axe += angleCourt(Math.atan2(lui.x - vue.x, lui.z - vue.z) - this.axe) * (1 - Math.exp(-PASSE * dt))
    BUT.set(vue.x, vue.y + but.vise, vue.z)
    // Très haut, elle le laisse sortir de l'image plutôt que de perdre l'autre.
    if (lui && this.suit(lui, vue)) BUT.lerp(AUTRE.set(lui.x, Math.min(lui.y, vue.y + MONTE) + but.vise, lui.z), but.vers)
    const vers = this.cote * (but.tour + but.glisse * this.depuisLePlan) * DEGRES
    const vif = depart ? Infinity : PASSE
    if (depart) this.centre.copy(BUT)
    else if (filme) this.centre.lerp(BUT, 1 - Math.exp(-PASSE * dt))
    this.tour = depart ? vers : this.tour + angleCourt(vers - this.tour) * (1 - Math.exp(-vif * dt))
    this.loin = depart ? but.loin : lisser(this.loin, but.loin, PASSE, dt)
    this.haut = depart ? but.haut : lisser(this.haut, but.haut, PASSE, dt)
    this.champ = depart ? but.champ : lisser(this.champ, but.champ, PASSE, dt)
    this.penche = depart ? 0 : lisser(this.penche, but.penche * this.cote, PASSE, dt)

    const angle = this.axe + Math.PI - this.tour
    VERS.set(Math.sin(angle) * this.loin, vue.y + this.haut - this.centre.y, Math.cos(angle) * this.loin)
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

  /** Celui-là, qui n'est pas sa victime, boucherait l'image. */
  cache(n: number): boolean {
    return this.caches.has(n)
  }

  /** Ceux qui sont tout contre elle, ou entre elle et l'un des deux. Une fois effacés, ils ne reviennent que bien à l'écart : ils ne clignotent pas. */
  private effacer({ x, z, mannequins, frappe }: Vue, ici: THREE.Vector3): void {
    if (this.part < 0.05) return this.caches.clear()
    const lui = mannequins[frappe.cible]
    mannequins.forEach((autre, n) => {
      const marge = this.caches.has(n) ? 1.5 : 1
      const gene = n !== frappe.cible && (Math.hypot(autre.x - ici.x, autre.z - ici.z) < FROLE * marge || devant(ici, autre, { x, z }, GENE * marge) || (lui !== undefined && this.suit(lui, { x, z }) && devant(ici, autre, lui, GENE * marge)))
      if (gene) this.caches.add(n)
      else this.caches.delete(n)
    })
  }

  /** Projetée au loin, sa victime sort de l'image : elle ne la poursuit pas. */
  private suit(lui: Sol, { x, z }: Sol): boolean {
    return Math.hypot(lui.x - x, lui.z - z) < LOIN
  }

  /** Le côté où rien ne la gêne : ni un mur, ni quelqu'un d'autre. À égalité, celui d'où le joueur les regarde déjà. */
  private choisirSonCote({ x, y, z, mannequins, frappe }: Vue): void {
    let [choix, meilleure] = [1, -Infinity]
    for (const cote of [1, -1]) {
      let note = 0
      for (const { tour, loin, haut } of this.plans) {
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
