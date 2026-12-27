import * as THREE from 'three'
import type { Loge } from '../../../affichage/loge'
import { hasard, palier } from '../../../commun/maths'
import type { Filee } from './filee'
import { DU_CHAPELET, type Gerbes, PETITE } from './gerbes'
import type { Paumes } from './paumes'
import { FIN, type Ruban, Trainee } from './trainee'
import type { VueDuDeuxieme } from './vue'

/** Là où ses mains la portent sans arrêt, la taille de chacune de leurs explosions, en mètres. */
const PORTEE: Partial<Record<string, number>> = { charge: 0.46, 'charge murale': 0.46, vol: 0.46 }
/** Entre deux explosions d'une même main, un temps tiré entre ces deux-là, en secondes : aucune ne bat la mesure, et elles ne se répondent pas. */
const UNE_TOUTES_LES = [0.055, 0.15] as const
/** Elles ne la suivent que de cette part de sa vitesse : elles restent en l'air derrière elle, une de chaque côté. */
const EMPORTEES = 0.3
/** Elles partent dans le sens de ses bras, et un peu à l'opposé de sa route. */
const [DU_BRAS, CONTRE_SA_ROUTE] = [0.8, 0.45]
/** En virage, la main du dehors pousse plus fort que l'autre, de tant. Lancée, les deux aussi. */
const [DU_DEHORS, A_FOND] = [0.45, 0.35]
/** Une grande explosion la lance : elle laisse un chapelet serré, une explosion tous les tant, en mètres. */
const ESPACE = 1.15
/** Autant de traits filent autour d'elle quand elle est jetée. Puis un tous les tant, en mètres, à partir de cette vitesse et tout à fait à celle-ci, en m/s. Ils naissent loin devant elle, en mètres. */
const [TRAITS, UN_TOUS_LES, TRES_VITE, DEVANT] = [16, 0.6, [17, 36], 9] as const

/** Ses mains laissent un ruban de lumière entre ces deux vitesses, de rien à sa pleine largeur, en m/s. */
const EN_RUBAN = [17, 32] as const
/** Dans un coup de grâce, il est bien plus large, et reste deux fois plus longtemps : toute sa route se dessine d'un coup. */
const LARGE: Ruban = { large: 0.17, reste: 0.52 }
/** Avec L1, un arc-en-ciel derrière chaque main, large et long : on voit toute sa route. */
const ARC: Ruban = { large: 0.15, reste: 0.5, irise: true }
/** Et des anneaux qu'elle traverse, un tous les tant, de cette taille à peu près. En mètres. */
const [ANNEAUX, TAILLE] = [4.6, 1.5]
const EN_L_AIR = ['propulsion', 'vers un bord', 'arc', 'envol', 'chute', 'super saut', 'vol']

/** Ce que ses mains laissent derrière elle : des explosions de chaque côté de sa route, et des traits qui filent autour. */
export class Sillage {
  /** Le temps avant la prochaine explosion de chaque main : 1 la gauche, -1 la droite. */
  private readonly mains = [
    { cote: 1, avant: 0 },
    { cote: -1, avant: 0 },
  ]
  private reste = 0
  /** Son arc-en-ciel reste encore ce temps-là. Et la route avant le prochain anneau. */
  private arc = 0
  private avantUnAnneau = 0
  private force = 1
  private prochaine = 0
  private main = 1
  private avantUnTrait = 0
  private readonly tirage = hasard(43)
  private readonly trainees: readonly { cote: number; trainee: Trainee }[]

  constructor(
    loge: Loge,
    private readonly gerbes: Gerbes,
    private readonly paumes: Paumes,
  ) {
    this.trainees = [1, -1].map((cote) => ({ cote, trainee: new Trainee(loge) }))
  }

  oublier(): void {
    this.reste = 0
    for (const { trainee } of this.trainees) trainee.oublier()
  }

  /** Une grande explosion vient de la lancer. `duree` : le temps qu'elle laisse un chapelet serré, en secondes. */
  lancer(duree: number, force: number): void {
    this.reste = duree
    this.force = force
    this.prochaine = ESPACE
  }

  avancer(vue: VueDuDeuxieme, filee: Filee, dt: number): void {
    ROUTE.set(vue.vx, vue.vy, vue.vz)
    const vite = ROUTE.length()
    if (vite > 1) ROUTE.divideScalar(vite)
    this.filer(vue, vite, dt)
    // En plongeant, ses mains se taisent : c'est son poids qui l'emporte.
    const taille = vue.appuyee === null && (vue.mouvement !== 'vol' || vue.portee) ? PORTEE[vue.mouvement] : undefined
    if (taille !== undefined) this.porter(taille, vite, filee, dt)
    if (vite <= 1) return
    this.trainer(vite, dt)
    this.traverser(vue, vite, dt)
    if (vue.frappe === null) this.defiler(vue, vite, dt)
  }

  /** Lancée, chaque main laisse un ruban de lumière : ses vrilles et ses saltos se dessinent dans l'air. */
  private filer({ auSol, boulet, seme, frappe, mouvement, scene }: VueDuDeuxieme, vite: number, dt: number): void {
    const aFond = seme || boulet !== null
    const force = aFond ? palier(8, 26, vite) : scene ? +scene.rubans : auSol || frappe !== null || !EN_L_AIR.includes(mouvement) ? 0 : palier(...EN_RUBAN, vite)
    for (const { cote, trainee } of this.trainees) trainee.avancer(this.paumes.trouver(cote, OU), force, dt, scene ? LARGE : aFond || this.arc > 0 ? ARC : FIN)
    this.arc = aFond ? ARC.reste : this.arc - dt
  }

  /** Ses deux mains explosent sans arrêt, chacune à son rythme. */
  private porter(taille: number, vite: number, { vire, fond }: Filee, dt: number): void {
    ELAN.copy(ROUTE).multiplyScalar(vite * EMPORTEES)
    for (const main of this.mains) {
      main.avant -= dt
      if (main.avant > 0) continue
      main.avant = this.entre(...UNE_TOUTES_LES)
      const force = (1 - DU_DEHORS * vire * main.cote) * (1 + A_FOND * fond) * this.entre(0.75, 1.2)
      this.paumes.viser(main.cote, SOUFFLE).multiplyScalar(DU_BRAS).addScaledVector(ROUTE, -CONTRE_SA_ROUTE).normalize()
      this.paumes.trouver(main.cote, OU).addScaledVector(SOUFFLE, 0.12)
      this.gerbes.jaillir(DU_CHAPELET, OU, SOUFFLE, taille * force, ELAN)
    }
  }

  /** Lancée, une main puis l'autre claque encore : on suit sa route des yeux. */
  private trainer(vite: number, dt: number): void {
    if (this.reste <= 0) return
    this.reste -= dt
    this.prochaine -= vite * dt
    if (this.prochaine > 0) return
    this.prochaine = ESPACE
    this.main = -this.main
    SOUFFLE.copy(ROUTE).negate()
    this.paumes.trouver(this.main, OU).addScaledVector(SOUFFLE, 0.2)
    this.gerbes.jaillir(PETITE, OU, SOUFFLE, this.force * (0.3 + 0.35 * palier(0, 0.25, this.reste)))
  }

  /** À fond, l'air s'ouvre autour d'elle en anneaux. */
  private traverser({ boulet, seme, x, y, z }: VueDuDeuxieme, vite: number, dt: number): void {
    if (boulet?.phase !== 'file' && !seme) return
    this.avantUnAnneau -= vite * dt
    if (this.avantUnAnneau > 0) return
    this.avantUnAnneau = ANNEAUX * this.entre(0.8, 1.2)
    this.gerbes.etoiles.cercler(OU.set(x, y + 0.85, z), ROUTE, TAILLE * this.entre(0.8, 1.25) * (seme ? 0.75 : 1), 0.34)
  }

  /** Une explosion la jette : des traits restent en l'air tout autour de sa route, et filent de chaque côté de l'image. */
  jeter(vue: VueDuDeuxieme): void {
    ROUTE.set(vue.vx, vue.vy, vue.vz)
    if (ROUTE.length() > 1) this.tracer(vue, ROUTE.normalize(), TRAITS, 0)
  }

  /** Tant qu'elle va très vite, d'autres traits viennent à sa rencontre. */
  private defiler(vue: VueDuDeuxieme, vite: number, dt: number): void {
    this.avantUnTrait -= palier(...TRES_VITE, vite) * vite * dt
    while (this.avantUnTrait <= 0) {
      this.avantUnTrait += UN_TOUS_LES
      this.tracer(vue, ROUTE, 1, DEVANT)
    }
  }

  private tracer(vue: VueDuDeuxieme, route: THREE.Vector3, nombre: number, devant: number): void {
    COTE.set(-route.z, 0, route.x).normalize()
    TRAVERS.crossVectors(route, COTE)
    for (let i = 0; i < nombre; i++) {
      const angle = nombre > 1 ? (i / nombre) * Math.PI * 2 + this.entre(-0.25, 0.25) : this.entre(0, Math.PI * 2)
      const loin = this.entre(1.8, 4.6)
      OU.set(vue.x, vue.y + 1.1, vue.z).addScaledVector(COTE, Math.cos(angle) * loin).addScaledVector(TRAVERS, Math.sin(angle) * loin)
      OU.addScaledVector(route, devant + this.entre(0, 7))
      this.gerbes.rayons.naitre(OU, SOUFFLE.copy(route).multiplyScalar(-this.entre(3.5, 7)), this.entre(0.16, 0.26), this.entre(0.025, 0.06), this.gerbes.etoiles.irisees ? this.entre(0, 1) : -1)
    }
  }

  private entre(a: number, b: number): number {
    return a + (b - a) * this.tirage()
  }
}

const vecteur = () => new THREE.Vector3()
const [ROUTE, SOUFFLE, ELAN, OU, COTE, TRAVERS] = [vecteur(), vecteur(), vecteur(), vecteur(), vecteur(), vecteur()]
