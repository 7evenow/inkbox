import * as THREE from 'three'
import { approcher, borner, palier } from '../commun/maths'
import type { Evenement } from '../simulation/jeu'
import type { Terrain } from '../simulation/terrain'
import { FiletsDeLaMain } from './filets-main'
import type { Gouttes } from './gouttes'
import { type Perso, SANS_ENCRE, uniformesFondu } from './perso'
import type { Rendu } from './rendu'
import { Ruban } from './ruban'
import type { Vue } from './vue'

/** Rails visibles en même temps : celui qu'il trace, et les précédents qui fondent. */
const RAILS = 3
/** Un point tous les tant de mètres, et le nombre gardé : au-delà, le début s'efface. */
const [ECART, POINTS] = [0.3, 160]
/** Le rail naît à cette distance devant lui, là où tombe l'encre de sa main. En mètres, en tant de tranches. */
const [DEVANT, TRANCHES_DEVANT] = [1.7, 12]
const TRANCHES = POINTS + TRANCHES_DEVANT
/** L'encre jaillit de sa main, puis le rail revient jusqu'à ses pieds : quand chacun finit, en secondes. */
const [JAILLIT, REJOINT] = [0.1, 0.22]
/** Il ferme la main : les derniers filets la quittent en ce temps-là. Le rail, lui, fond du début à la fin. */
const [QUITTE, FOND] = [0.16, 1.4]
/** En fondant, il s'affaisse d'autant, en mètres. */
const AFFAISSE = 0.6
/** Il passe au moins à cette hauteur du sol, là où il n'est encore que deviné. */
const AU_RAS = 0.2
/** Il passe par-dessus ce qui ne dépasse pas ses pieds de plus de ça, en montant au plus d'autant par mètre. */
const [ENJAMBE, MONTE] = [2, 0.6]
/** Temps entre deux gouttes, là où l'encre tombe, puis le long du rail qui fond. */
const [GICLE, GOUTTE] = [0.09, 0.06]
/** L'encre grimpe sur sa manche jusque-là, en mètres depuis le poignet, puis redescend. En secondes. */
const [SUR_LA_MANCHE, GRIMPE, REDESCEND] = [0.31, 0.3, 0.55]
/** Le creux de sa main, depuis le poignet, vers le bout des doigts. */
const PAUME = 0.05
/** De combien ils s'écartent de son corps, en mètres. */
const ECARTE = 0.55
/** Dessins par seconde. */
const CADENCE = 12

interface Trace {
  readonly ruban: Ruban
  readonly points: { place: THREE.Vector3; loin: number }[]
  poses: number
  etat: 'caché' | 'tracé' | 'fond'
  age: number
}

/** Le rail d'encre à l'image : de fins filets partent de sa main tendue, et deviennent devant lui le trait de pinceau sur lequel il glisse. */
export class RailDEncre {
  private readonly traces: Trace[]
  private readonly filets: FiletsDeLaMain
  private readonly mains: Record<'G' | 'D', { poignet: THREE.Object3D; coude: THREE.Object3D }>
  private readonly uniformes = { uImage: { value: 0 } }
  private courant = 0
  private attente = 0
  private temps = 0
  private main: 'G' | 'D' = 'G'
  /** Le milieu du trait, son chemin et sa largeur, tranche par tranche. */
  private readonly milieu = Array.from({ length: TRANCHES }, () => new THREE.Vector3())
  private readonly loin = new Float32Array(TRANCHES)
  private readonly force = new Float32Array(TRANCHES)
  /** Là où l'encre de sa main devient le rail, et d'où elle y arrive. */
  private readonly naissance = new THREE.Vector3()
  private readonly paume = new THREE.Vector3()
  private readonly vers = new THREE.Vector3()
  private readonly avant = new THREE.Vector3()

  constructor(
    rendu: Rendu,
    perso: Perso,
    private readonly gouttes: Gouttes,
    private readonly terrain: Terrain,
  ) {
    const bras = (cote: 'G' | 'D') => ({ poignet: perso.os(`main${cote}`), coude: perso.os(`avantbras${cote}`) })
    this.mains = { G: bras('G'), D: bras('D') }
    this.filets = new FiletsDeLaMain(rendu)
    this.traces = Array.from({ length: RAILS }, () => ({
      ruban: new Ruban(rendu, TRANCHES, this.uniformes),
      points: Array.from({ length: POINTS }, () => ({ place: new THREE.Vector3(), loin: 0 })),
      poses: 0,
      etat: 'caché',
      age: 0,
    }))
  }

  reagir(evenement: Evenement, vue: Vue): void {
    if (evenement.nom === 'retour') {
      for (const trace of this.traces) trace.etat = 'caché'
      uniformesFondu.uManche.value.set(SANS_ENCRE, SANS_ENCRE)
    }
    if (evenement.nom !== 'rail' || evenement.genre === 'fin') return
    this.courant = (this.courant + 1) % RAILS
    Object.assign(this.traces[this.courant]!, { etat: 'tracé', poses: 0, age: 0 })
    const sol = this.terrain.sol(vue.x, vue.z, 0.2, vue.y + 0.3)
    if (sol && sol.hauteur > vue.y - 0.6) this.gouttes.tacher([vue.x, sol.hauteur + 0.01, vue.z], [0, 1, 0], 5, 0.4)
  }

  /** À appeler une fois sa pose choisie : l'encre part de sa main. `main` : celle qu'il tend. */
  avancer(vue: Vue, main: 'G' | 'D', dt: number): void {
    this.temps += dt
    this.uniformes.uImage.value = Math.floor(this.temps * CADENCE)
    const trace = vue.mouvement === 'rail'
    if (trace) this.main = main
    this.traces.forEach((un, rang) => {
      if (un.etat === 'caché') return un.ruban.montrer(0)
      un.age += dt
      if (un.etat === 'tracé' && (rang !== this.courant || !trace)) {
        un.etat = 'fond'
        un.age = 0
      }
      if (un.etat === 'fond' && un.age > FOND) un.etat = 'caché'
      if (un.etat === 'tracé') this.retenir(un, vue)
      const tranches = un.etat === 'tracé' ? this.tracer(un, vue) : un.poses
      this.peindre(un, tranches)
    })
    this.filer(vue)
    this.noircir(trace, dt)
    this.goutter(vue, dt)
  }

  /** Retient par où il passe, un point à la fois. */
  private retenir(trace: Trace, { x, y, z }: Vue): void {
    ICI.set(x, y, z)
    const dernier = trace.points[trace.poses - 1]
    const ecart = dernier ? dernier.place.distanceTo(ICI) : 0
    if (dernier && ecart < ECART) return
    if (trace.poses === POINTS) {
      trace.points.push(trace.points.shift()!)
      trace.poses--
    }
    const point = trace.points[trace.poses++]!
    point.place.copy(ICI)
    point.loin = dernier ? dernier.loin + ecart : 0
  }

  /** Le rail déjà fait, puis ce qui se dessine devant lui. Renvoie le nombre de tranches. */
  private tracer({ points, poses, age }: Trace, vue: Vue): number {
    const { milieu, force, loin } = this
    // Il continue là où il tourne déjà.
    const { rail } = vue
    const pas = Math.min(DEVANT, Math.max(0, rail.reste)) / (TRANCHES_DEVANT - 1)
    let { cap, pente } = rail
    ICI.set(vue.x, vue.y, vue.z)
    const dernier = points[poses - 1]!
    const debut = dernier.loin + dernier.place.distanceTo(ICI)
    for (let i = 0; i < TRANCHES_DEVANT; i++) {
      milieu[poses + i]!.copy(ICI)
      loin[poses + i] = debut + i * pas
      const temps = (pas / Math.max(1, rail.allure)) * (1 - i / (TRANCHES_DEVANT - 1))
      cap += rail.virage * temps
      pente += rail.cambre * temps
      ICI.x += Math.sin(cap) * Math.cos(pente) * pas
      ICI.y += Math.sin(pente) * pas
      ICI.z += Math.cos(cap) * Math.cos(pente) * pas
      const sol = this.terrain.sol(ICI.x, ICI.z, 0.05, vue.y + ENJAMBE)
      if (sol && ICI.y < sol.hauteur + AU_RAS) {
        ICI.y = sol.hauteur + AU_RAS
        pente = Math.max(0, pente)
      }
    }
    // Devant un obstacle, il s'élève peu à peu, comme il va le faire.
    for (let i = TRANCHES_DEVANT - 2; i > 0; i--) {
      const [point, suivant] = [milieu[poses + i]!, milieu[poses + i + 1]!]
      const manque = suivant.y - point.y - pas * MONTE
      if (manque > 0) point.y += manque * palier(0, 0.4, i / (TRANCHES_DEVANT - 1))
    }
    // Il naît en pointe là où l'encre tombe, et revient d'un coup jusqu'à ses pieds.
    const revenu = 1 - palier(JAILLIT * 0.7, REJOINT, age)
    for (let i = 0; i < TRANCHES_DEVANT; i++) {
      const s = i / (TRANCHES_DEVANT - 1)
      force[poses + i] = Math.min(1, (1 - s) * 3.2) ** 0.7 * palier(revenu - 0.12, revenu + 0.12, s + (revenu === 0 ? 1 : 0))
    }
    for (let a = 0; a < poses; a++) {
      milieu[a]!.copy(points[a]!.place)
      loin[a] = points[a]!.loin
      force[a] = Math.min(1, loin[a]! / 0.9 + 0.1) * (revenu > 0 ? 0 : 1)
    }
    this.naissance.copy(milieu[poses + TRANCHES_DEVANT - 2]!)
    return poses + TRANCHES_DEVANT
  }

  private peindre({ ruban, points, etat, age }: Trace, tranches: number): void {
    const { milieu, force, loin } = this
    const fond = etat === 'fond'
    if (fond) {
      const bout = points[tranches - 1]?.loin ?? 0
      for (let a = 0; a < tranches; a++) {
        milieu[a]!.copy(points[a]!.place)
        loin[a] = points[a]!.loin
        force[a] = Math.min(1, loin[a]! / 0.9 + 0.1, (bout - loin[a]!) / 1.2)
      }
    }
    for (let a = 0; a < tranches; a++) {
      const [avant, apres] = [milieu[Math.max(0, a - 1)]!, milieu[Math.min(tranches - 1, a + 1)]!]
      COTE.set(apres.z - avant.z, 0, avant.x - apres.x)
      if (COTE.lengthSq() < 1e-8) COTE.set(1, 0, 0)
      COTE.normalize()
      let sec = 0
      ICI.copy(milieu[a]!)
      if (fond) {
        sec = palier(0, 1, borner((age / FOND) * 1.8 - (0.8 * a) / Math.max(1, tranches - 1), 0, 1))
        ICI.y -= AFFAISSE * sec * sec
      }
      // Des pleins et des déliés : la main n'appuie jamais pareil.
      const plein = 0.86 + 0.16 * Math.sin(loin[a]! * 0.9) + 0.07 * Math.sin(loin[a]! * 2.3 + 1)
      ruban.poser(a, ICI, COTE, loin[a]!, force[a]! * plein, sec)
    }
    ruban.montrer(tranches)
  }

  /** Les filets, de sa paume à la naissance du rail. Quand il ferme la main, les derniers la quittent. */
  private filer(vue: Vue): void {
    const { etat, age } = this.traces[this.courant]!
    const file = etat === 'tracé'
    if (!file && (etat !== 'fond' || age > QUITTE)) return this.filets.cacher()
    if (file) {
      const { poignet, coude } = this.mains[this.main]
      ICI.setFromMatrixPosition(coude.matrixWorld)
      this.paume.setFromMatrixPosition(poignet.matrixWorld)
      this.vers.subVectors(this.paume, ICI).normalize()
      this.paume.addScaledVector(this.vers, PAUME)
      const longueur = this.paume.distanceTo(this.naissance)
      this.vers.multiplyScalar(longueur * 0.3).add(this.paume)
      const { cap, pente } = vue.rail
      this.avant.set(-Math.sin(cap) * Math.cos(pente), -Math.sin(pente), -Math.cos(cap) * Math.cos(pente)).multiplyScalar(longueur * 0.2).add(this.naissance)
      // Vus de dos, son corps les cacherait : ils tombent en arc du côté de sa main, puis reviennent sous lui.
      COTE.subVectors(this.paume, this.naissance)
      const cote = Math.sign(COTE.x * Math.cos(cap) - COTE.z * Math.sin(cap))
      for (const [point, part] of [[this.vers, 0.4], [this.avant, 1]] as const) {
        point.x += Math.cos(cap) * cote * ECARTE * part
        point.z -= Math.sin(cap) * cote * ECARTE * part
      }
    }
    const sortie = file ? palier(0, JAILLIT, age) : 1
    this.filets.tracer(this.paume, this.vers, this.avant, this.naissance, Math.max(0.02, sortie), file ? 0 : palier(0, QUITTE, age) * 0.98, this.temps)
  }

  /** Tant qu'il s'en sert, son pouvoir couvre sa main et grimpe sur sa manche. */
  private noircir(trace: boolean, dt: number): void {
    const { uManche, uCoule } = uniformesFondu
    const course = SUR_LA_MANCHE - SANS_ENCRE
    uCoule.value = this.temps
    for (const [axe, cote] of [['x', 'G'], ['y', 'D']] as const) {
      const monte = trace && cote === this.main
      uManche.value[axe] = approcher(uManche.value[axe], monte ? SUR_LA_MANCHE : SANS_ENCRE, (course * dt) / (monte ? GRIMPE : REDESCEND))
    }
  }

  private goutter(vue: Vue, dt: number): void {
    this.attente -= dt
    if (this.attente > 0) return
    if (vue.mouvement === 'rail') {
      this.attente = GICLE
      const { x, y, z } = this.naissance
      if (this.traces[this.courant]!.age > JAILLIT) this.gouttes.semer([x, y, z], [vue.vx * 0.8, vue.vy * 0.8 + 0.6, vue.vz * 0.8], -Infinity)
      return
    }
    const trace = this.traces.find(({ etat }) => etat === 'fond')
    if (!trace || trace.poses < 3) return
    this.attente = GOUTTE
    const { x, y, z } = trace.points[Math.floor(trace.poses * borner((trace.age / FOND) * 1.3 - 0.1, 0, 0.99))]!.place
    this.gouttes.semer([x, y - 0.35, z], [0, -1, 0], this.terrain.sol(x, z, 0.05, y)?.hauteur ?? -Infinity)
  }
}

const [ICI, COTE] = [new THREE.Vector3(), new THREE.Vector3()]
