import * as THREE from 'three'
import type { Loge } from '../../../affichage/loge'
import { attributVif, materiau } from '../../../affichage/materiau'
import EFFET from '../../../affichage/nuanceurs/effet.glsl?raw'
import ENCRE from '../../../affichage/nuanceurs/encre.glsl?raw'
import type { Perso } from '../../../affichage/perso'
import { borner, hasard, lisser, melanger, palier } from '../../../commun/maths'
import { TEINTES } from '../teintes'
import BANDE from './nuanceurs/bande.glsl?raw'
import ENCRE_DE_BANDE from './nuanceurs/bande-encre.frag.glsl?raw'
import COULEURS from './nuanceurs/bande.frag.glsl?raw'
import SOMMETS from './nuanceurs/bande.vert.glsl?raw'
import type { VueDuDeuxieme } from './vue'

/** Ce qui s'étire quand elle tourne : entre ces deux os, à cette part du chemin, de cette couleur, et sa demi-largeur, en mètres. */
const PARTIES = ['G', 'D'].flatMap((cote) => [
  { de: `cuisse${cote}`, a: `mollet${cote}`, ou: 0.8, teinte: 'Charbon', large: 0.13 },
  { de: `mollet${cote}`, a: `pied${cote}`, ou: 0.6, teinte: 'CharbonOmbre', large: 0.13 },
  { de: `mollet${cote}`, a: `pied${cote}`, ou: 1.1, teinte: 'Orange', large: 0.075 },
  { de: `bras${cote}`, a: `avantbras${cote}`, ou: 0.8, teinte: 'Charbon', large: 0.09 },
  { de: `avantbras${cote}`, a: `main${cote}`, ou: 0.6, teinte: 'CharbonOmbre', large: 0.07 },
  { de: `avantbras${cote}`, a: `main${cote}`, ou: 1.25, teinte: 'PeauBrune', large: 0.045 },
])
/**
 * Son visage, ses cheveux et son buste filent aussi, même sur l'axe : sinon on voit une figurine qui pivote.
 * Sur quel os, à quelle hauteur de lui et de combien devant (ou derrière), de quelle couleur, et sa demi-largeur, en mètres.
 */
const FONDU = [
  { os: 'tete', haut: 0.24, devant: 0.25, teinte: 'Sable', large: 0.05 },
  { os: 'tete', haut: 0.14, devant: 0.28, teinte: 'Sable', large: 0.06 },
  { os: 'tete', haut: 0.04, devant: 0.26, teinte: 'Sable', large: 0.06 },
  { os: 'tete', haut: -0.07, devant: 0.2, teinte: 'PeauBrune', large: 0.05 },
  { os: 'tete', haut: -0.16, devant: 0.17, teinte: 'PeauBrune', large: 0.04 },
  { os: 'tete', haut: 0.2, devant: -0.3, teinte: 'Sable', large: 0.08 },
  { os: 'tete', haut: 0.04, devant: -0.3, teinte: 'Sable', large: 0.09 },
  { os: 'torse', haut: 0.05, devant: 0.19, teinte: 'Orange', large: 0.02 },
  { os: 'torse', haut: -0.04, devant: 0.2, teinte: 'Charbon', large: 0.07 },
  { os: 'torse', haut: -0.17, devant: 0.2, teinte: 'CharbonOmbre', large: 0.07 },
  { os: 'torse', haut: -0.02, devant: -0.21, teinte: 'Charbon', large: 0.08 },
  { os: 'torse', haut: -0.17, devant: -0.21, teinte: 'CharbonOmbre', large: 0.07 },
  { os: 'bassin', haut: 0.01, devant: 0.19, teinte: 'Orange', large: 0.025 },
  { os: 'bassin', haut: -0.08, devant: 0.2, teinte: 'Charbon', large: 0.07 },
  { os: 'bassin', haut: -0.06, devant: -0.2, teinte: 'Charbon', large: 0.09 },
] as const
/** Leur bande commence un peu avant eux, pour les couvrir. En radians. */
const AVANT = 0.6
/** Plus près de l'axe que ça, rien ne s'étire. La bande passe un peu en dehors, et jamais plus près que le tissu de ses manches et de son pantalon. En mètres. */
const [SUR_L_AXE, EN_DEHORS, TISSU] = [0.07, 0.05, 0.21]
/** Elle s'étire sur le chemin fait en ce temps-là, en secondes, et jamais plus loin : en radians, puis en mètres. */
const [PENDANT, AU_PLUS, LONG] = [0.12, 3.5, 2.1]
/** Ça commence, puis c'est entier, à ces vitesses-là, en radians par seconde. */
const TOURNE = [8, 18] as const
/** À quel point ça se voit : dans ses combos, puis quand elle charge, du début à fond. */
const [EN_DANSANT, EN_CHARGEANT] = [0.6, [0.65, 1]] as const
/** Un tir part : tout s'efface d'un coup, de ce temps avant à ce temps après. En secondes. */
const NETTE = [-0.03, 0.12] as const
const [VIENT, S_EN_VA] = [22, 12]
/** Autour d'elle, tant de traits fins. Leur distance au début de la charge, puis à fond, en mètres, leur longueur en radians, et leur demi-largeur. */
const TRAITS = 9
const [LOIN, PRES, LONGUEURS, FIN] = [1.1, 0.62, [0.7, 1.7], [0.012, 0.022]] as const
const CREME = [1, 0.97, 0.88] as const
const TRANCHES = 16
const BANDES = PARTIES.length + FONDU.length + TRAITS

/**
 * Elle tourne trop vite pour l'oeil : tout son corps s'étire en bandes à ses couleurs, d'autant plus qu'elle va vite, et des traits courbes l'entourent, plus serrés à mesure qu'elle charge.
 * L'axe et la vitesse se lisent sur son corps : debout, sur les mains ou en boule, c'est la même règle. Au départ du tir, elle redevient nette.
 */
export class Tournoiement {
  private readonly forme = new THREE.BufferGeometry()
  private readonly ou = new Float32Array(BANDES * TRANCHES * 2 * 3)
  private readonly sens = new Float32Array(BANDES * TRANCHES * 2 * 3)
  private readonly trait = new Float32Array(BANDES * TRANCHES * 2 * 4)
  private readonly teinte = new Float32Array(BANDES * TRANCHES * 2 * 4)
  private readonly parties: { de: THREE.Object3D; a: THREE.Object3D; ou: number; large: number; teinte: readonly number[]; bras: boolean }[]
  private readonly fondu: { os: THREE.Object3D; la: THREE.Vector3; large: number; teinte: readonly number[] }[]
  private readonly traits: { haut: number; phase: number; long: number; large: number; loin: number }[]
  private readonly torse: THREE.Object3D
  private readonly bassin: THREE.Object3D
  private readonly etait = new THREE.Quaternion()
  private readonly axe = new THREE.Vector3(0, 1, 0)
  private neuf = true
  /** De 0 à 1. Et de combien ses traits ont tourné. */
  force = 0
  private tourne = 0

  constructor(loge: Loge, corps: Perso) {
    const couleur = (nom: string): number[] => TEINTES[nom]!.clair.map((n) => n / 255)
    this.parties = PARTIES.map(({ de, a, ou, large, teinte }) => ({ ou, large, de: corps.os(de), a: corps.os(a), teinte: couleur(teinte), bras: /bras/.test(de) }))
    this.fondu = FONDU.map(({ os, haut, devant, teinte, large }) => {
      const range = corps.moule.inverse(os)
      return { os: corps.os(os), la: new THREE.Vector3().setFromMatrixPosition(range.clone().invert()).add(ICI.set(0, haut, devant)).applyMatrix4(range), large, teinte: couleur(teinte) }
    })
    this.torse = corps.os('torse')
    this.bassin = corps.os('bassin')
    const tirage = hasard(41)
    const entre = ([a, b]: readonly [number, number]): number => melanger(a, b, tirage())
    this.traits = Array.from({ length: TRAITS }, (_, i) => ({ haut: ((i + 0.5) / TRAITS) * 2 - 1, phase: tirage() * Math.PI * 2, long: entre(LONGUEURS), large: entre(FIN), loin: entre([0.85, 1.2]) }))
    const { forme } = this
    forme.setAttribute('position_', attributVif(this.ou, 3)).setAttribute('sens', attributVif(this.sens, 3)).setAttribute('trait', attributVif(this.trait, 4)).setAttribute('teinte', attributVif(this.teinte, 4))
    forme.setIndex(Array.from({ length: BANDES * TRANCHES }, (_, i) => i).filter((i) => i % TRANCHES !== TRANCHES - 1).flatMap((i) => [2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2])).setDrawRange(0, 0)
    const faces = { side: THREE.DoubleSide }
    loge.ajouter({ aplats: materiau(SOMMETS, [BANDE, COULEURS], {}, faces), encre: materiau(SOMMETS, [BANDE, ENCRE, EFFET, ENCRE_DE_BANDE], {}, faces) })(forme)
  }

  oublier(): void {
    this.neuf = true
    this.force = 0
    this.forme.setDrawRange(0, 0)
  }

  /** Une fois sa pose écrite. `dose` : ce que le joueur en règle. */
  avancer({ danse, visee }: VueDuDeuxieme, dose: number, dt: number): void {
    if (dt <= 0) return
    const vite = this.mesurer(dt)
    const charge = visee?.pied ? visee.charge : null
    const tire = danse === null || danse.tire || (danse.temps > NETTE[0] && danse.temps < NETTE[1])
    const but = tire || dose <= 0 ? 0 : palier(...TOURNE, vite) * (charge === null ? EN_DANSANT : melanger(...EN_CHARGEANT, charge))
    this.force = tire ? 0 : lisser(this.force, but, but > this.force ? VIENT : S_EN_VA, dt)
    this.tourne = (this.tourne + vite * dt) % (Math.PI * 2)
    if (this.force < 0.03) return this.forme.setDrawRange(0, 0)
    this.dessiner(vite, charge ?? 0, this.force * Math.min(1.5, dose))
  }

  /** Sa vitesse de rotation, en radians par seconde, et l'axe autour duquel elle tourne. */
  private mesurer(dt: number): number {
    this.torse.getWorldQuaternion(EST)
    TOUR.copy(EST).multiply(this.etait.invert())
    if (TOUR.w < 0) TOUR.set(-TOUR.x, -TOUR.y, -TOUR.z, -TOUR.w)
    this.etait.copy(EST)
    const sinus = Math.hypot(TOUR.x, TOUR.y, TOUR.z)
    if (this.neuf || sinus < 1e-4) {
      this.neuf = false
      return 0
    }
    AXE.set(TOUR.x, TOUR.y, TOUR.z).divideScalar(sinus)
    // Un axe qui bascule d'un coup suit sans sauter.
    if (this.force < 0.03 || this.axe.dot(AXE) < 0) this.axe.copy(AXE)
    else this.axe.lerp(AXE, 1 - Math.exp(-20 * dt)).normalize()
    return (2 * Math.atan2(sinus, TOUR.w)) / dt
  }

  private dessiner(vite: number, charge: number, force: number): void {
    const { axe, parties, fondu, traits } = this
    this.bassin.getWorldPosition(CENTRE).lerp(this.torse.getWorldPosition(ICI), 0.5)
    COTE.set(Math.abs(axe.x) < 0.8 ? 1 : 0, 0, Math.abs(axe.x) < 0.8 ? 0 : 1).cross(axe).normalize()
    DEVANT.crossVectors(axe, COTE)
    let n = 0
    // Sur les mains, ses bras la portent : ils ne font pas le tour.
    const surLesMains = Math.abs(axe.y) > 0.7 && this.torse.getWorldPosition(ICI).y < this.bassin.getWorldPosition(LA).y
    let [bas, haut] = [0, 0]
    for (const { de, a, ou, large, teinte, bras } of parties) {
      de.getWorldPosition(ICI)
      ICI.lerp(a.getWorldPosition(LA), ou).sub(CENTRE)
      const h = ICI.dot(axe)
      ;[bas, haut] = [Math.min(bas, h), Math.max(haut, h)]
      const [x, y] = [ICI.dot(COTE), ICI.dot(DEVANT)]
      const r = Math.hypot(x, y)
      if (r < SUR_L_AXE || (bras && surLesMains)) continue
      const long = Math.min(AU_PLUS, vite * PENDANT, LONG / r) * force
      this.courber(n++, Math.atan2(y, x), long, Math.max(TISSU, r + EN_DEHORS), h, large * borner(0.35 + force, 0, 1), teinte, 0, n * 0.137)
    }
    for (const { os, la, large, teinte } of fondu) {
      os.localToWorld(ICI.copy(la)).sub(CENTRE)
      const [h, x, y] = [ICI.dot(axe), ICI.dot(COTE), ICI.dot(DEVANT)]
      const r = Math.hypot(x, y)
      // Ce qui est tout près de l'axe n'a pas de côté : il reste caché par le reste.
      if (r < SUR_L_AXE) continue
      this.courber(n++, Math.atan2(y, x) + AVANT, AVANT + Math.min(AU_PLUS, vite * PENDANT, LONG / r) * force, r, h, large, teinte, 2 + Math.min(0.99, force), n * 0.137)
    }
    const loin = melanger(LOIN, PRES, charge)
    traits.forEach(({ haut: place, phase, long, large, loin: le }, i) => this.courber(n++, phase + this.tourne * (i % 2 ? 1 : 0.8), long * force, loin * le, melanger(bas, haut, place * 0.5 + 0.5) * 1.1, large * force, CREME, 1, phase))
    this.forme.setDrawRange(0, n * (TRANCHES - 1) * 6)
    for (const nom of ['position_', 'sens', 'trait', 'teinte']) this.forme.attributes[nom]!.needsUpdate = true
  }

  /** Une bande : elle part de cet angle et traîne derrière, à cette distance de l'axe et à cette hauteur le long de lui. */
  private courber(n: number, angle: number, long: number, r: number, h: number, large: number, teinte: readonly number[], genre: number, graine: number): void {
    for (let i = 0; i < TRANCHES; i++) {
      const s = i / (TRANCHES - 1)
      const [sin, cos] = [Math.sin(angle - long * s), Math.cos(angle - long * s)]
      ICI.copy(CENTRE).addScaledVector(this.axe, h).addScaledVector(COTE, r * cos).addScaledVector(DEVANT, r * sin)
      LA.set(0, 0, 0).addScaledVector(COTE, -sin).addScaledVector(DEVANT, cos)
      for (const cote of [0, 1]) {
        const k = (n * TRANCHES + i) * 2 + cote
        ICI.toArray(this.ou, k * 3)
        LA.toArray(this.sens, k * 3)
        this.trait.set([cote * 2 - 1, s, graine, genre === 0 ? large * (1 - 0.55 * s) : large], k * 4)
        this.teinte.set([teinte[0]!, teinte[1]!, teinte[2]!, genre], k * 4)
      }
    }
  }
}

const [EST, TOUR] = [new THREE.Quaternion(), new THREE.Quaternion()]
const [AXE, CENTRE, COTE, DEVANT, ICI, LA] = Array.from({ length: 6 }, () => new THREE.Vector3()) as [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3]
