import * as THREE from 'three'
import type { Camera } from '../../../affichage/camera'
import type { Loge } from '../../../affichage/loge'
import type { Perso } from '../../../affichage/perso'
import { hasard, lisser, palier } from '../../../commun/maths'
import type { Terrain } from '../../../simulation/terrain'
import type { Evenement } from '../simulation/evenements'
import { AU_RAS, D_UNE_MAIN, Gerbes, GRANDE, PETITE } from './gerbes'
import { Paumes } from './paumes'
import type { VueDuDeuxieme } from './vue'

type Explosion = Extract<Evenement, { nom: 'explosion' }>

/** La lumière d'une explosion. */
const COULEUR = [1, 0.56, 0.16] as const
/** Ses lumières changent de force douze fois par seconde, comme dessinées à la main. */
const VACILLE = 12
/** Lancée, elle laisse derrière elle un chapelet de petites explosions ce temps-là, en secondes, une tous les tant, en mètres. */
const [TRAINE, TRAINE_DE_FUSEE, ESPACE] = [0.24, 0.55, 1.15]
/** Autant de traits filent autour d'elle quand elle est jetée, puis un tous les tant tant qu'elle dépasse cette vitesse, en mètres et en m/s. Ils naissent loin devant elle, en mètres. */
const [TRAITS, UN_TOUS_LES, TRES_VITE, DEVANT] = [12, 0.9, 27, 9]
/** Entre deux grands coups, ses paumes crépitent à cette cadence, en secondes. */
const CREPITE = 0.06
/** À quelle hauteur sont ses mains quand l'explosion la prend, et de combien elle est derrière elle. */
const [CENTRE, DERRIERE] = [0.8, 0.55]
const BAS = new THREE.Vector3(0, -1, 0)

interface Lueur {
  ou: THREE.Vector3
  portee: number
  force: number
  age: number
  duree: number
}

/** Ses explosions, au moment où elle les déclenche, et la lumière qu'elles jettent sur la ville. Ça claque et c'est fini : ni flamme, ni fumée. */
export class Explosions {
  private readonly gerbes: Gerbes
  private readonly paumes: Paumes
  private readonly attente: Explosion[] = []
  private readonly lueurs: Lueur[] = []
  private readonly tirage = hasard(47)
  private traine = 0
  private tenue = false
  private avantUnTrait = 0
  private force = 1
  private prochaine = 0
  private main = 1
  private crepite = 0
  private lueurDesMains = 0
  private temps = 0

  constructor(
    private readonly loge: Loge,
    corps: Perso,
    terrain: Terrain,
  ) {
    this.gerbes = new Gerbes(loge, terrain)
    this.paumes = new Paumes(corps)
  }

  reagir(evenement: Evenement, camera: Camera): void {
    if (evenement.nom === 'retour') {
      this.gerbes.vider()
      this.attente.length = this.lueurs.length = 0
      this.traine = this.crepite = this.lueurDesMains = 0
    }
    if (evenement.nom !== 'explosion') return
    this.attente.push(evenement)
    if (evenement.genre === 'propulsion' || evenement.genre === 'relance') camera.secouer(0.7)
    else if (evenement.genre === 'rebond') camera.secouer(0.9)
    else if (evenement.genre === 'super saut') camera.secouer(0.55 + 0.45 * evenement.force)
    else if (evenement.genre === 'départ' || evenement.genre === 'appui') camera.secouer(0.35)
  }

  /** Une fois sa pose choisie : tout part de ses mains. */
  avancer(vue: VueDuDeuxieme, dt: number): void {
    this.temps += dt
    // D'abord le temps, puis les naissances : chacun apparaît là où il naît.
    this.gerbes.avancer(dt)
    for (const explosion of this.attente) this.eclater(explosion, vue)
    this.attente.length = 0
    // L'explosion vient de la lâcher : c'est là qu'elle part.
    if (this.tenue && vue.frappe === null) this.filer(vue, TRAITS, 0)
    this.tenue = vue.frappe !== null
    this.defiler(vue, dt)
    this.trainer(vue, dt)
    this.crepiter(vue, dt)
    this.eclairer(vue, dt)
  }

  private eclater(explosion: Explosion, vue: VueDuDeuxieme): void {
    SOUFFLE.set(-explosion.dx, -explosion.dy, -explosion.dz)
    switch (explosion.genre) {
      case 'propulsion':
      case 'relance':
        this.grande(vue, 1.5)
        this.lancerLaTraine(TRAINE, 1)
        break
      case 'rebond':
        this.sousLesMains(vue)
        this.lancerLaTraine(TRAINE * 1.4, 1.1)
        break
      case 'départ':
        this.grande(vue, 1.05)
        break
      case 'appui':
      case 'bout':
        this.grande(vue, 1.2)
        this.auMur(vue, 1.2)
        this.lancerLaTraine(TRAINE * 0.7, 0.8)
        break
      case 'super saut':
        this.fusee(vue, explosion.force)
        this.lancerLaTraine(TRAINE_DE_FUSEE * (0.4 + 0.6 * explosion.force), 1.3)
        break
      case 'charge':
      case 'mur':
        this.coup(vue, explosion.main, 0.62)
        this.coup(vue, -explosion.main, 0.34)
        break
      case 'vol':
        this.pousser(vue, explosion.main)
        break
    }
  }

  /** Dans son dos. S'il y a un sol dessous ou un mur derrière, il en prend sa part. */
  private grande(vue: VueDuDeuxieme, taille: number): void {
    OU.set(vue.x, vue.y + CENTRE, vue.z).addScaledVector(SOUFFLE, DERRIERE)
    this.gerbes.jaillir(GRANDE, OU, SOUFFLE, taille)
    this.gerbes.frapper(OU, SOUFFLE, taille, 14)
    if (SOUFFLE.y > -0.7) this.gerbes.frapper(OU, BAS, taille, 12)
    this.luire(OU, 8 * taille, 1.2, 0.4)
  }

  /** Le mur qu'elle quitte. */
  private auMur(vue: VueDuDeuxieme, taille: number): void {
    LA.set(-vue.appui.nx, 0, -vue.appui.nz)
    if (LA.lengthSq() > 0.5) this.gerbes.frapper(OU.set(vue.x, vue.y + 0.4, vue.z), LA, taille, 12)
  }

  /** Elle a les deux mains sur le bord : tout part de là, au ras du toit, et un peu derrière elle. */
  private sousLesMains(vue: VueDuDeuxieme): void {
    this.paumes.trouver(1, OU).add(this.paumes.trouver(-1, LA)).multiplyScalar(0.5)
    OU.y += 0.25
    this.gerbes.jaillir(GRANDE, OU, SOUFFLE, 1.35)
    this.gerbes.frapper(OU, BAS, 1.75, 22)
    this.luire(LA.set(OU.x, vue.y + 0.7, OU.z), 13, 1.35, 0.45)
  }

  /** Sous ses pieds : tout le sol saute en couronne, en deux vagues. */
  private fusee(vue: VueDuDeuxieme, force: number): void {
    const taille = 1.5 + 1.1 * force
    OU.set(vue.x, vue.y + 0.3, vue.z)
    this.gerbes.frapper(OU, BAS, taille, 26)
    this.gerbes.jaillir(AU_RAS, LA.copy(OU).setY(vue.y + 0.2), HAUT, taille * 0.6)
    this.gerbes.jaillir(GRANDE, OU, HAUT, taille * 0.72)
    this.luire(LA.set(vue.x, vue.y + 1, vue.z), 9 * taille, 1.45, 0.55)
  }

  /** Une main claque en plein vol, au milieu d'une figure. */
  claquer(vue: VueDuDeuxieme, main: number): void {
    ELAN.set(vue.vx, vue.vy, vue.vz)
    SOUFFLE.copy(ELAN).multiplyScalar(-1).normalize()
    this.paumes.trouver(main, OU).addScaledVector(SOUFFLE, 0.2)
    this.gerbes.jaillir(D_UNE_MAIN, OU, SOUFFLE, 0.75, ELAN.multiplyScalar(0.55))
    this.luire(OU, 7, 0.95, 0.28)
  }

  /** Un coup de sa charge, dans une main. Il l'accompagne un peu, sinon il serait déjà loin derrière. */
  private coup(vue: VueDuDeuxieme, main: number, taille: number): void {
    ELAN.set(vue.vx, vue.vy, vue.vz).multiplyScalar(0.6)
    this.paumes.trouver(main, OU).addScaledVector(SOUFFLE, 0.15)
    this.gerbes.jaillir(D_UNE_MAIN, OU, SOUFFLE, taille, ELAN)
    if (taille > 0.5) this.luire(LA.set(vue.x, vue.y + 0.5, vue.z).addScaledVector(SOUFFLE, 0.8), 6.5, 0.9, 0.24)
  }

  private pousser(vue: VueDuDeuxieme, main: number): void {
    ELAN.set(vue.vx, vue.vy, vue.vz).multiplyScalar(0.75)
    this.paumes.trouver(main, OU).addScaledVector(SOUFFLE, 0.1)
    this.gerbes.jaillir(PETITE, OU, SOUFFLE, 0.34, ELAN)
  }

  /** Elle est jetée : des traits restent en l'air tout autour de sa route, et filent de chaque côté de l'image. */
  private filer(vue: VueDuDeuxieme, nombre: number, devant: number): void {
    ELAN.set(vue.vx, vue.vy, vue.vz)
    const vite = ELAN.length()
    if (vite < 1) return
    SOUFFLE.copy(ELAN).divideScalar(-vite)
    COTE.set(SOUFFLE.z, 0, -SOUFFLE.x).normalize()
    TRAVERS.crossVectors(SOUFFLE, COTE)
    for (let i = 0; i < nombre; i++) {
      const angle = nombre > 1 ? (i / nombre) * Math.PI * 2 + this.entre(-0.25, 0.25) : this.entre(0, Math.PI * 2)
      const loin = this.entre(1.8, 4.6)
      OU.set(vue.x, vue.y + 1.1, vue.z).addScaledVector(COTE, Math.cos(angle) * loin).addScaledVector(TRAVERS, Math.sin(angle) * loin)
      OU.addScaledVector(SOUFFLE, -devant - this.entre(0, 7))
      this.gerbes.eclats.naitre('rayon', OU, LA.copy(SOUFFLE).multiplyScalar(this.entre(3.5, 7)), this.entre(0.16, 0.26), this.entre(0.022, 0.045))
    }
  }

  /** Tant qu'elle va très vite, d'autres traits viennent à sa rencontre. */
  private defiler(vue: VueDuDeuxieme, dt: number): void {
    const vite = Math.hypot(vue.vx, vue.vy, vue.vz)
    if (vue.frappe !== null || vite < TRES_VITE) return
    this.avantUnTrait -= vite * dt
    while (this.avantUnTrait <= 0) {
      this.avantUnTrait += UN_TOUS_LES
      this.filer(vue, 1, DEVANT)
    }
  }

  private lancerLaTraine(duree: number, force: number): void {
    this.traine = duree
    this.force = force
    this.prochaine = ESPACE
  }

  /** Lancée, une main puis l'autre claque encore : on suit sa route des yeux. */
  private trainer(vue: VueDuDeuxieme, dt: number): void {
    if (this.traine <= 0) return
    this.traine -= dt
    SOUFFLE.set(-vue.vx, -vue.vy, -vue.vz)
    this.prochaine -= SOUFFLE.length() * dt
    if (this.prochaine > 0) return
    this.prochaine = ESPACE
    this.main = -this.main
    SOUFFLE.normalize()
    this.paumes.trouver(this.main, OU).addScaledVector(SOUFFLE, 0.2)
    this.gerbes.jaillir(PETITE, OU, SOUFFLE, this.force * (0.3 + 0.35 * palier(0, 0.25, this.traine)))
  }

  /** En charge, en vol, et quand elle arme son saut, ses paumes ne se taisent jamais. */
  private crepiter(vue: VueDuDeuxieme, dt: number): void {
    const { mouvement } = vue
    const arme = vue.auSol && vue.arme > 0.12
    const file = mouvement === 'charge' || mouvement === 'vol' || (mouvement === 'charge murale' && vue.appuyee === null)
    if (!arme && !file) return
    this.crepite -= dt
    if (this.crepite > 0) return
    this.crepite = CREPITE
    ELAN.set(vue.vx, vue.vy, vue.vz)
    SOUFFLE.copy(ELAN).multiplyScalar(-1)
    if (arme || mouvement === 'vol') SOUFFLE.set(0, -1, 0)
    SOUFFLE.normalize()
    const { eclats } = this.gerbes
    for (const main of [1, -1]) {
      this.paumes.trouver(main, OU).addScaledVector(SOUFFLE, 0.04)
      eclats.naitre('éclat', OU, SOUFFLE, 0.08, (arme ? 0.1 + 0.22 * vue.arme : 0.22) * this.entre(0.75, 1.25), { elan: ELAN })
      if (arme && this.tirage() < vue.arme * 0.6) this.etinceler(OU, 4 + 3 * vue.arme, 0.3, ELAN)
    }
  }

  private etinceler(ou: THREE.Vector3, vitesse: number, duree: number, elan: THREE.Vector3): void {
    LA.set(this.entre(-1, 1), this.entre(-0.4, 1), this.entre(-1, 1)).normalize().add(SOUFFLE).multiplyScalar(vitesse * this.entre(0.4, 0.85))
    this.gerbes.eclats.naitre('étincelle', ou, LA, duree * this.entre(0.6, 1.2), this.entre(0.018, 0.034), { elan })
  }

  private luire(ou: THREE.Vector3, portee: number, force: number, duree: number): void {
    this.lueurs.push({ ou: ou.clone(), portee, force, age: 0, duree })
  }

  private eclairer(vue: VueDuDeuxieme, dt: number): void {
    const vacille = 0.86 + 0.14 * Math.sin(Math.floor(this.temps * VACILLE) * 2.4)
    for (const lueur of this.lueurs) {
      const reste = 1 - lueur.age / lueur.duree
      this.allumer(lueur.ou, lueur.portee * (0.6 + 0.4 * reste), lueur.force * reste ** 1.4 * vacille)
      lueur.age += dt
    }
    for (let i = this.lueurs.length - 1; i >= 0; i--) if (this.lueurs[i]!.age >= this.lueurs[i]!.duree) this.lueurs.splice(i, 1)
    // En vol et quand elle arme son saut, une seule lumière la suit : dix qui se relaient clignoteraient.
    const but = vue.mouvement === 'vol' ? 0.7 : vue.auSol ? 0.55 * palier(0.12, 1, vue.arme) : 0
    this.lueurDesMains = lisser(this.lueurDesMains, but, 14, dt)
    if (this.lueurDesMains > 0.03) this.allumer(OU.set(vue.x, vue.y + 0.75, vue.z), 5.5, this.lueurDesMains * vacille)
  }

  private allumer({ x, y, z }: THREE.Vector3, portee: number, force: number): void {
    this.loge.luire({ x, y, z, portee, couleur: COULEUR, force })
  }

  private entre(a: number, b: number): number {
    return a + (b - a) * this.tirage()
  }
}

const vecteur = () => new THREE.Vector3()
const [SOUFFLE, COTE, TRAVERS, OU, LA, ELAN] = [vecteur(), vecteur(), vecteur(), vecteur(), vecteur(), vecteur()]
const HAUT = new THREE.Vector3(0, 1, 0)
