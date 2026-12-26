import * as THREE from 'three'
import type { Camera } from '../../../affichage/camera'
import type { Loge } from '../../../affichage/loge'
import type { Perso } from '../../../affichage/perso'
import { hasard, lisser, palier } from '../../../commun/maths'
import type { Evenement } from '../simulation/evenements'
import { Eclats } from './eclats'
import { Paumes } from './paumes'
import type { VueDuDeuxieme } from './vue'

type Explosion = Extract<Evenement, { nom: 'explosion' }>

/** La lumière d'une explosion. */
const COULEUR = [1, 0.56, 0.16] as const
/** Ses lumières changent de force douze fois par seconde, comme dessinées à la main. */
const VACILLE = 12
/** Lancée, elle laisse derrière elle un chapelet de petites explosions ce temps-là, en secondes, une tous les tant, en mètres. */
const [TRAINE, TRAINE_DE_FUSEE, ESPACE] = [0.22, 0.5, 1]
/** Autant de traits filent autour d'elle quand elle est jetée, puis un tous les tant tant qu'elle dépasse cette vitesse, en mètres et en m/s. Ils naissent loin devant elle, en mètres. */
const [TRAITS, UN_TOUS_LES, TRES_VITE, DEVANT] = [12, 0.9, 27, 9]
/** Entre deux grands coups, ses paumes crépitent à cette cadence, en secondes. */
const CREPITE = 0.06
/** À quelle hauteur sont ses mains quand l'explosion la prend, et de combien elle est derrière elle. */
const [CENTRE, DERRIERE] = [0.8, 0.55]

interface Lueur {
  ou: THREE.Vector3
  portee: number
  force: number
  age: number
  duree: number
}

/** Tout ce que ses explosions montrent : les éclats, les rayons, les étincelles, et la lumière qu'elles jettent sur la ville. Ça claque et c'est fini : ni flamme, ni fumée. */
export class Explosions {
  private readonly eclats: Eclats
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
  ) {
    this.eclats = new Eclats(loge)
    this.paumes = new Paumes(corps)
  }

  reagir(evenement: Evenement, camera: Camera): void {
    if (evenement.nom === 'retour') {
      this.eclats.vider()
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
    this.eclats.avancer(dt)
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
        this.grande(vue, 1)
        this.lancerLaTraine(TRAINE, 1)
        break
      case 'rebond':
        this.sousLesMains(vue)
        this.lancerLaTraine(TRAINE * 1.4, 1.1)
        break
      case 'départ':
        this.grande(vue, 0.7)
        break
      case 'appui':
      case 'bout':
        this.grande(vue, 0.8)
        this.lancerLaTraine(TRAINE * 0.7, 0.8)
        break
      case 'super saut':
        this.fusee(vue, explosion.force)
        this.lancerLaTraine(TRAINE_DE_FUSEE * (0.4 + 0.6 * explosion.force), 1.2)
        break
      case 'charge':
      case 'mur':
        this.coup(vue, explosion.main, 1.35)
        this.coup(vue, -explosion.main, 0.55)
        break
      case 'vol':
        this.pousser(vue, explosion.main)
        break
    }
  }

  /** Dans son dos : une grande, et d'autres qui claquent autour d'elle l'une après l'autre. */
  private grande(vue: VueDuDeuxieme, taille: number): void {
    const { eclats } = this
    OU.set(vue.x, vue.y + CENTRE, vue.z).addScaledVector(SOUFFLE, DERRIERE)
    COTE.set(SOUFFLE.z, 0, -SOUFFLE.x)
    if (COTE.lengthSq() < 0.01) COTE.set(Math.cos(vue.cap), 0, -Math.sin(vue.cap))
    COTE.normalize()
    eclats.naitre('éclat', OU, SOUFFLE, 0.3, 2.1 * taille)
    eclats.naitre('cercle', OU, SOUFFLE, 0.26, 2.8 * taille)
    for (let i = 0; i < 6; i++) {
      this.autour((i / 6) * Math.PI * 2 + this.entre(-0.4, 0.4))
      LA.copy(OU).addScaledVector(VERS, this.entre(0.8, 1.6) * taille).addScaledVector(SOUFFLE, this.entre(0, 1.4) * taille)
      eclats.naitre('éclat', LA, SOUFFLE, this.entre(0.18, 0.28), this.entre(0.6, 1.1) * taille, { retard: 0.03 + i * 0.022 })
    }
    for (let i = 0; i < 18; i++) {
      this.autour(this.entre(0, Math.PI * 2))
      VERS.multiplyScalar(this.entre(0.2, 1.1)).add(SOUFFLE).normalize().multiplyScalar(this.entre(2.2, 6) * taille)
      eclats.naitre('rayon', OU, VERS, this.entre(0.2, 0.36), this.entre(0.035, 0.08) * taille)
    }
    this.etinceler(OU, 9, 15 * taille, 0.45)
    this.luire(OU, 11 * taille, 1.15, 0.36)
  }

  /** Elle a les deux mains sur le bord : tout part de là, au ras du toit, et un peu derrière elle. */
  private sousLesMains(vue: VueDuDeuxieme): void {
    const { eclats } = this
    this.paumes.trouver(1, OU).add(this.paumes.trouver(-1, LA)).multiplyScalar(0.5)
    HAUT.set(0, 1, 0)
    eclats.naitre('éclat', LA.copy(OU).addScaledVector(SOUFFLE, 0.35), SOUFFLE, 0.3, 2)
    eclats.naitre('cercle', OU, HAUT, 0.32, 3.4)
    eclats.naitre('cercle', OU, HAUT, 0.26, 2, { retard: 0.06 })
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2 + this.entre(-0.3, 0.3)
      const loin = this.entre(0.9, 1.6)
      LA.set(OU.x + Math.sin(angle) * loin, OU.y + this.entre(0.05, 0.35), OU.z + Math.cos(angle) * loin)
      eclats.naitre('éclat', LA, HAUT, this.entre(0.18, 0.28), this.entre(0.5, 0.9), { retard: 0.03 + this.entre(0, 0.06) })
    }
    for (let i = 0; i < 18; i++) {
      const angle = this.entre(0, Math.PI * 2)
      VERS.set(Math.sin(angle), this.entre(0.02, 0.5), Math.cos(angle)).addScaledVector(SOUFFLE, 0.7).normalize().multiplyScalar(this.entre(2.2, 5))
      eclats.naitre('rayon', OU, VERS, this.entre(0.22, 0.38), this.entre(0.04, 0.085))
    }
    this.etinceler(OU, 12, 16, 0.55)
    this.luire(LA.set(OU.x, vue.y + 0.7, OU.z), 13, 1.3, 0.42)
  }

  /** Une main claque en plein vol, au milieu d'une figure. */
  claquer(vue: VueDuDeuxieme, main: number): void {
    const { eclats } = this
    ELAN.set(vue.vx, vue.vy, vue.vz)
    SOUFFLE.copy(ELAN).multiplyScalar(-1).normalize()
    ELAN.multiplyScalar(0.55)
    const suivi = { elan: ELAN }
    this.paumes.trouver(main, OU).addScaledVector(SOUFFLE, 0.2)
    eclats.naitre('éclat', OU, SOUFFLE, 0.24, 1.05, suivi)
    eclats.naitre('cercle', OU, SOUFFLE, 0.2, 1.1, suivi)
    for (let i = 0; i < 7; i++) eclats.naitre('rayon', OU, this.lancer(this.entre(1.4, 3), 0.7), this.entre(0.16, 0.26), this.entre(0.03, 0.055), suivi)
    this.etinceler(OU, 5, 12, 0.4)
    this.luire(OU, 7, 0.9, 0.26)
  }

  /** Sous ses pieds : tout le sol claque en couronne, et des rayons partent de tous les côtés. */
  private fusee(vue: VueDuDeuxieme, force: number): void {
    const { eclats } = this
    const taille = 0.75 + 0.55 * force
    OU.set(vue.x, vue.y + 0.35, vue.z)
    HAUT.set(0, 1, 0)
    eclats.naitre('éclat', OU, HAUT, 0.3, 2.1 * taille)
    LA.copy(OU).setY(vue.y + 0.1)
    eclats.naitre('cercle', LA, HAUT, 0.4, 4.6 * taille)
    eclats.naitre('cercle', LA, HAUT, 0.3, 2.8 * taille, { retard: 0.07 })
    for (let couronne = 0; couronne < 2; couronne++) {
      const nombre = 7 + couronne * 3
      for (let i = 0; i < nombre; i++) {
        const angle = ((i + couronne / 2) / nombre) * Math.PI * 2 + this.entre(-0.2, 0.2)
        const loin = (1.2 + couronne * 1.3) * taille
        LA.set(OU.x + Math.sin(angle) * loin, vue.y + this.entre(0.15, 0.4), OU.z + Math.cos(angle) * loin)
        eclats.naitre('éclat', LA, HAUT, this.entre(0.2, 0.3), this.entre(0.6, 0.95) * taille * (1 - couronne * 0.25), { retard: 0.03 + couronne * 0.07 + this.entre(0, 0.04) })
      }
    }
    for (let i = 0; i < 22; i++) {
      const angle = this.entre(0, Math.PI * 2)
      VERS.set(Math.sin(angle), this.entre(0.05, 0.8), Math.cos(angle)).normalize().multiplyScalar(this.entre(2.4, 5.5) * taille)
      eclats.naitre('rayon', OU, VERS, this.entre(0.24, 0.42), this.entre(0.04, 0.09) * taille)
    }
    SOUFFLE.set(0, 0.5, 0)
    this.etinceler(OU, 14, 17 * taille, 0.7)
    this.luire(LA.set(vue.x, vue.y + 1, vue.z), 15 * taille, 1.35, 0.5)
  }

  /** Un coup de sa charge, dans une main : le grand dans celle qui la pousse, un petit dans l'autre. Il l'accompagne un peu, sinon il serait déjà loin derrière. */
  private coup(vue: VueDuDeuxieme, main: number, taille: number): void {
    const { eclats } = this
    ELAN.set(vue.vx, vue.vy, vue.vz).multiplyScalar(0.72)
    const suivi = { elan: ELAN }
    this.paumes.trouver(main, OU).addScaledVector(SOUFFLE, 0.2)
    eclats.naitre('éclat', OU, SOUFFLE, 0.22, 0.78 * taille, suivi)
    LA.copy(OU).addScaledVector(SOUFFLE, 0.5).add(this.lancer(0, 0.16))
    eclats.naitre('éclat', LA, SOUFFLE, 0.18, 0.5 * taille, { retard: 0.05, ...suivi })
    for (let i = 0; i < 6 * taille; i++) eclats.naitre('rayon', OU, this.lancer(this.entre(1.2, 2.4) * taille, 0.35), this.entre(0.14, 0.22), this.entre(0.022, 0.045), suivi)
    this.etinceler(OU, 2, 10, 0.3)
    if (taille > 1) this.luire(LA.set(vue.x, vue.y + 0.5, vue.z).addScaledVector(SOUFFLE, 0.8), 6.5, 0.85, 0.24)
  }

  private pousser(vue: VueDuDeuxieme, main: number): void {
    const { eclats } = this
    ELAN.set(vue.vx, vue.vy, vue.vz).multiplyScalar(0.8)
    const suivi = { elan: ELAN }
    this.paumes.trouver(main, OU).addScaledVector(SOUFFLE, 0.12)
    eclats.naitre('éclat', OU, SOUFFLE, 0.16, 0.42, suivi)
    for (let i = 0; i < 3; i++) eclats.naitre('rayon', OU, this.lancer(this.entre(0.9, 1.7), 0.3), this.entre(0.12, 0.18), this.entre(0.02, 0.035), suivi)
    this.etinceler(OU, 1, 9, 0.3)
  }

  /** Elle est jetée : des traits restent en l'air tout autour de sa route, et filent de chaque côté de l'image. */
  private filer(vue: VueDuDeuxieme, nombre: number, devant: number): void {
    ELAN.set(vue.vx, vue.vy, vue.vz)
    const vite = ELAN.length()
    if (vite < 1) return
    SOUFFLE.copy(ELAN).divideScalar(-vite)
    COTE.set(SOUFFLE.z, 0, -SOUFFLE.x).normalize()
    for (let i = 0; i < nombre; i++) {
      this.autour(nombre > 1 ? (i / nombre) * Math.PI * 2 + this.entre(-0.25, 0.25) : this.entre(0, Math.PI * 2))
      OU.set(vue.x, vue.y + 1.1, vue.z).addScaledVector(VERS, this.entre(1.8, 4.6)).addScaledVector(SOUFFLE, -devant - this.entre(0, 7))
      this.eclats.naitre('rayon', OU, LA.copy(SOUFFLE).multiplyScalar(this.entre(3.5, 7)), this.entre(0.16, 0.26), this.entre(0.022, 0.045))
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
    const taille = this.force * (0.2 + 0.3 * palier(0, 0.25, this.traine))
    this.paumes.trouver(this.main, OU).addScaledVector(SOUFFLE, 0.15)
    this.eclats.naitre('éclat', OU, SOUFFLE, 0.17, taille)
    this.eclats.naitre('rayon', OU, this.lancer(taille * 4, 0.3), 0.18, 0.03)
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
    for (const main of [1, -1]) {
      this.paumes.trouver(main, OU).addScaledVector(SOUFFLE, 0.04)
      this.eclats.naitre('éclat', OU, SOUFFLE, 0.08, (arme ? 0.1 + 0.22 * vue.arme : 0.22) * this.entre(0.75, 1.25), { elan: ELAN })
      if (arme && this.tirage() < vue.arme * 0.6) this.etinceler(OU, 1, 4 + 3 * vue.arme, 0.3, ELAN)
    }
  }

  private etinceler(ou: THREE.Vector3, nombre: number, vitesse: number, duree: number, elan?: THREE.Vector3): void {
    for (let i = 0; i < nombre; i++) {
      VERS.set(this.entre(-1, 1), this.entre(-0.4, 1), this.entre(-1, 1)).normalize().add(SOUFFLE).multiplyScalar(vitesse * this.entre(0.4, 0.85))
      this.eclats.naitre('étincelle', ou, VERS, duree * this.entre(0.6, 1.2), this.entre(0.018, 0.034), elan ? { elan } : {})
    }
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

  /** De quoi partir dans le sens du souffle, avec autant de désordre autour. */
  private lancer(loin: number, desordre: number): THREE.Vector3 {
    return VERS.set(this.entre(-desordre, desordre), this.entre(-desordre, desordre), this.entre(-desordre, desordre)).addScaledVector(SOUFFLE, loin)
  }

  /** Une direction en travers du souffle. */
  private autour(angle: number): void {
    VERS.copy(COTE).multiplyScalar(Math.cos(angle)).addScaledVector(TRAVERS.copy(SOUFFLE).cross(COTE), Math.sin(angle))
  }

  private entre(a: number, b: number): number {
    return a + (b - a) * this.tirage()
  }
}

const vecteur = () => new THREE.Vector3()
const [SOUFFLE, COTE, TRAVERS, HAUT, OU, LA, VERS, ELAN] = [vecteur(), vecteur(), vecteur(), vecteur(), vecteur(), vecteur(), vecteur(), vecteur()]
