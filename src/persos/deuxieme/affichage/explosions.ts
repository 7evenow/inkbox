import * as THREE from 'three'
import type { Camera } from '../../../affichage/camera'
import type { Loge } from '../../../affichage/loge'
import type { Perso } from '../../../affichage/perso'
import { hasard, lisser, palier } from '../../../commun/maths'
import type { Evenement } from '../simulation/evenements'
import { Feu } from './feu'
import { Paumes } from './paumes'
import type { VueDuDeuxieme } from './vue'

type Explosion = Extract<Evenement, { nom: 'explosion' }>

/** La lumière du feu. */
const COULEUR = [1, 0.56, 0.16] as const
/** Ses lumières changent de force douze fois par seconde, comme dessinées à la main. */
const VACILLE = 12
/** Après une propulsion ou un super saut, ses paumes crachent encore ce temps-là, en secondes, une bouffée tous les tant, en mètres. */
const [TRAINE, TRAINE_DE_FUSEE, ESPACE] = [0.18, 0.42, 0.3]
/** En vol, le feu sort de ses mains au moins à cette vitesse, en m/s. */
const JET = 9
/** Quand elle arme son saut, une petite flamme toutes les tant dans chaque main. */
const CREPITE = 0.05
/** À quelle hauteur sont ses mains quand l'explosion la prend, et de combien elles sont en arrière et écartées. */
const [CENTRE, DERRIERE, ECART] = [0.8, 0.6, 0.3]

interface Lueur {
  ou: THREE.Vector3
  portee: number
  force: number
  age: number
  duree: number
}

/** Tout ce que ses explosions montrent : le feu, la fumée, ce qui claque autour, et la lumière qu'elles jettent sur la ville. */
export class Explosions {
  private readonly feu: Feu
  private readonly paumes: Paumes
  private readonly attente: Explosion[] = []
  private readonly lueurs: Lueur[] = []
  private readonly tirage = hasard(47)
  private traine = 0
  private prochaine = 0
  private crepite = 0
  private lueurDuVol = 0
  private temps = 0

  constructor(
    private readonly loge: Loge,
    corps: Perso,
  ) {
    this.feu = new Feu(loge)
    this.paumes = new Paumes(corps)
  }

  reagir(evenement: Evenement, camera: Camera): void {
    if (evenement.nom === 'retour') {
      this.feu.vider()
      this.attente.length = this.lueurs.length = 0
      this.traine = this.crepite = this.lueurDuVol = 0
    }
    if (evenement.nom !== 'explosion') return
    this.attente.push(evenement)
    if (evenement.genre === 'propulsion') camera.secouer(0.5)
    else if (evenement.genre === 'super saut') camera.secouer(0.55 + 0.45 * evenement.force)
    else if (evenement.genre === 'départ') camera.secouer(0.3)
  }

  /** Une fois sa pose choisie : le feu part de ses mains. */
  avancer(vue: VueDuDeuxieme, dt: number): void {
    this.temps += dt
    for (const explosion of this.attente) this.eclater(explosion, vue)
    this.attente.length = 0
    this.trainer(vue, dt)
    this.crepiter(vue, dt)
    this.feu.avancer(dt)
    this.eclairer(vue, dt)
  }

  private eclater(explosion: Explosion, vue: VueDuDeuxieme): void {
    SOUFFLE.set(-explosion.dx, -explosion.dy, -explosion.dz)
    switch (explosion.genre) {
      case 'propulsion':
        this.grande(vue, 1)
        this.traine = TRAINE
        break
      case 'départ':
        this.grande(vue, 0.72)
        break
      case 'super saut':
        this.fusee(vue, explosion.force)
        this.traine = TRAINE_DE_FUSEE * (0.4 + 0.6 * explosion.force)
        break
      case 'charge':
      case 'mur':
        this.coup(vue, explosion.main)
        break
      case 'vol':
        this.bouffeeDeVol(explosion.main)
        break
    }
  }

  /** Des deux mains : elle en ressort projetée. */
  private grande(vue: VueDuDeuxieme, taille: number): void {
    const { feu } = this
    feu.allumer()
    CENTRE_DU_FEU.set(vue.x, vue.y + CENTRE, vue.z).addScaledVector(SOUFFLE, DERRIERE)
    COTE.set(SOUFFLE.z, 0, -SOUFFLE.x)
    if (COTE.lengthSq() < 0.01) COTE.set(Math.cos(vue.cap), 0, -Math.sin(vue.cap))
    COTE.normalize()
    // Le coeur, gros et blanc, puis une couronne de boules qui s'ouvre autour du souffle.
    for (const cote of [1, -1]) {
      OU.copy(CENTRE_DU_FEU).addScaledVector(COTE, cote * ECART * taille)
      feu.bouffee(OU, this.lancer(3 * taille, 1.5), 0.42, 0.62 * taille, 1.1, cote > 0 ? 0 : 1)
    }
    for (let i = 0; i < 11; i++) {
      const angle = (i / 11) * Math.PI * 2 + this.entre(-0.25, 0.25)
      this.autour(angle)
      OU.copy(CENTRE_DU_FEU).addScaledVector(VERS, 0.3 * taille)
      VITESSE.copy(VERS).multiplyScalar(this.entre(4.5, 8.5) * taille).addScaledVector(SOUFFLE, this.entre(0.5, 6) * taille)
      feu.bouffee(OU, VITESSE, this.entre(0.42, 0.72), this.entre(0.26, 0.46) * taille, this.entre(0.72, 1), i % 3)
    }
    for (let i = 0; i < 4; i++) feu.bouffee(CENTRE_DU_FEU, this.lancer(this.entre(4, 11) * taille, 2.5), this.entre(0.6, 0.9), this.entre(0.3, 0.42) * taille, 0.62, i % 2)
    feu.eclat('étoile', CENTRE_DU_FEU, SOUFFLE, 0.13, 2.1 * taille)
    feu.eclat('cercle', CENTRE_DU_FEU, SOUFFLE, 0.26, 2 * taille)
    this.etinceler(CENTRE_DU_FEU, 9, 15 * taille, 0.5)
    this.luire(CENTRE_DU_FEU, 11 * taille, 1.15, 0.5)
  }

  /** Sous ses pieds : une colonne de feu, et la fumée qui roule tout autour au ras du sol. */
  private fusee(vue: VueDuDeuxieme, force: number): void {
    const { feu } = this
    const taille = 0.75 + 0.55 * force
    feu.allumer()
    CENTRE_DU_FEU.set(vue.x, vue.y + 0.25, vue.z)
    for (let i = 0; i < 16; i++) {
      const angle = (i / 16) * Math.PI * 2 + this.entre(-0.15, 0.15)
      VERS.set(Math.sin(angle), 0, Math.cos(angle))
      OU.copy(CENTRE_DU_FEU).addScaledVector(VERS, 0.4)
      VITESSE.copy(VERS).multiplyScalar(this.entre(9, 15) * taille).setY(this.entre(0.2, 1.6))
      feu.bouffee(OU, VITESSE, this.entre(0.6, 1.05), this.entre(0.34, 0.56) * taille, this.entre(0.55, 0.95), i % 3)
    }
    for (let i = 0; i < 6; i++) {
      OU.copy(CENTRE_DU_FEU).setY(vue.y + 0.1 + i * 0.13 * taille)
      VITESSE.set(this.entre(-2, 2), this.entre(0, 5), this.entre(-2, 2))
      feu.bouffee(OU, VITESSE, this.entre(0.45, 0.7), (0.62 - i * 0.06) * taille, 1.02, 3 + (i % 2))
    }
    SENS.set(0, 1, 0)
    feu.eclat('étoile', CENTRE_DU_FEU, SENS, 0.15, 3 * taille)
    feu.eclat('cercle', OU.copy(CENTRE_DU_FEU).setY(vue.y + 0.1), SENS, 0.42, 4.6 * taille)
    SOUFFLE.set(0, 0.5, 0)
    this.etinceler(CENTRE_DU_FEU, 14, 17 * taille, 0.7)
    this.luire(CENTRE_DU_FEU.setY(vue.y + 1), 15 * taille, 1.35, 0.7)
  }

  /** Une seule main, sec : un bond de sa charge. */
  private coup(vue: VueDuDeuxieme, main: number): void {
    const { feu } = this
    feu.allumer()
    this.paumes.trouver(main, CENTRE_DU_FEU).addScaledVector(SOUFFLE, 0.12)
    // Elle emporte un peu son feu avec elle, sinon il serait déjà loin derrière.
    ELAN.set(vue.vx, vue.vy, vue.vz).multiplyScalar(0.3)
    feu.bouffee(CENTRE_DU_FEU, this.lancer(2, 0.6).add(ELAN), 0.3, 0.33, 1.1)
    for (let i = 0; i < 4; i++) feu.bouffee(CENTRE_DU_FEU, this.lancer(this.entre(3, 8), 3).add(ELAN), this.entre(0.3, 0.52), this.entre(0.17, 0.27), this.entre(0.7, 0.95), i % 2)
    feu.eclat('étoile', CENTRE_DU_FEU, SOUFFLE, 0.09, 0.95)
    this.etinceler(CENTRE_DU_FEU, 3, 11, 0.35)
    this.luire(CENTRE_DU_FEU, 6, 0.8, 0.26)
  }

  private bouffeeDeVol(main: number): void {
    const { feu } = this
    feu.allumer()
    this.paumes.trouver(main, CENTRE_DU_FEU).addScaledVector(SOUFFLE, 0.1)
    feu.bouffee(CENTRE_DU_FEU, this.lancer(5, 0.8), 0.2, 0.2, 1.1, 0, 0.9)
    for (let i = 0; i < 2; i++) feu.bouffee(CENTRE_DU_FEU, this.lancer(this.entre(7, 12), 1.8), this.entre(0.28, 0.45), this.entre(0.11, 0.18), 0.85, i, 1)
    if (this.tirage() < 0.5) feu.eclat('étoile', CENTRE_DU_FEU, SOUFFLE, 0.07, 0.6)
    this.etinceler(CENTRE_DU_FEU, 1, 9, 0.3)
  }

  /** Lancée, ses paumes crachent encore : on suit sa route des yeux. */
  private trainer(vue: VueDuDeuxieme, dt: number): void {
    const vole = vue.mouvement === 'vol'
    if (this.traine <= 0 && !vole) return
    this.traine -= dt
    SOUFFLE.set(-vue.vx, -vue.vy, -vue.vz)
    // En vol, deux jets réguliers sous ses mains, que les explosions viennent gonfler.
    if (vole) SOUFFLE.multiplyScalar(0.4).add(SENS.set(0, -9, 0))
    const parcouru = Math.max(vole ? JET : 0, SOUFFLE.length()) * dt
    SOUFFLE.normalize()
    const reste = vole ? 0.42 : palier(-0.1, 0.3, this.traine)
    // Serrées, elles font un seul jet, même quand elle va très vite.
    for (this.prochaine -= parcouru; this.prochaine <= 0; this.prochaine += ESPACE) {
      for (const main of [1, -1]) {
        this.paumes.trouver(main, OU).addScaledVector(SOUFFLE, -this.prochaine * 0.9)
        this.feu.bouffee(OU, this.lancer(5, 0.7), this.entre(0.1, 0.17) + 0.16 * reste, (0.06 + 0.12 * reste) * this.entre(0.6, 1.25), this.entre(0.75, 1), main > 0 ? 0 : 1, 1.6)
      }
    }
  }

  /** Son super saut se prépare dans ses mains : plus il est fort, plus elles brûlent. */
  private crepiter(vue: VueDuDeuxieme, dt: number): void {
    if (!vue.auSol || vue.arme < 0.12) return
    this.crepite -= dt
    if (this.crepite > 0) return
    this.crepite = CREPITE
    this.feu.allumer()
    SOUFFLE.set(0, 1, 0)
    ELAN.set(vue.vx, 0, vue.vz)
    for (const main of [1, -1]) {
      this.paumes.trouver(main, OU)
      VITESSE.copy(ELAN).multiplyScalar(0.85)
      this.feu.bouffee(OU, VITESSE.setY(0.8), 0.17, 0.04 + 0.075 * vue.arme, 1.15, main > 0 ? 0 : 1)
      if (this.tirage() < vue.arme * 0.6) this.etinceler(OU, 1, 4 + 3 * vue.arme, 0.35, ELAN)
    }
  }

  private etinceler(ou: THREE.Vector3, nombre: number, vitesse: number, duree: number, elan?: THREE.Vector3): void {
    for (let i = 0; i < nombre; i++) {
      VITESSE.set(this.entre(-1, 1), this.entre(-0.4, 1), this.entre(-1, 1)).normalize().add(SOUFFLE).multiplyScalar(vitesse * this.entre(0.4, 0.85))
      if (elan) VITESSE.add(elan)
      this.feu.eclat('étincelle', ou, VITESSE, duree * this.entre(0.6, 1.2), this.entre(0.018, 0.034))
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
    this.lueurDuVol = lisser(this.lueurDuVol, but, 14, dt)
    if (this.lueurDuVol > 0.03) this.allumer(OU.set(vue.x, vue.y + 0.75, vue.z), 5.5, this.lueurDuVol * vacille)
  }

  private allumer({ x, y, z }: THREE.Vector3, portee: number, force: number): void {
    this.loge.luire({ x, y, z, portee, couleur: COULEUR, force })
  }

  /** Une vitesse dans le sens du souffle, avec autant de désordre autour. */
  private lancer(vitesse: number, desordre: number): THREE.Vector3 {
    return VITESSE.set(this.entre(-desordre, desordre), this.entre(-desordre, desordre), this.entre(-desordre, desordre)).addScaledVector(SOUFFLE, vitesse)
  }

  /** Une direction en travers du souffle. */
  private autour(angle: number): void {
    VERS.copy(COTE).multiplyScalar(Math.cos(angle)).addScaledVector(SENS.copy(SOUFFLE).cross(COTE), Math.sin(angle))
  }

  private entre(a: number, b: number): number {
    return a + (b - a) * this.tirage()
  }
}

const vecteur = () => new THREE.Vector3()
const [SOUFFLE, CENTRE_DU_FEU, COTE, OU, VERS, VITESSE, SENS, ELAN] = [vecteur(), vecteur(), vecteur(), vecteur(), vecteur(), vecteur(), vecteur(), vecteur()]
