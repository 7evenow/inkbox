import * as THREE from 'three'
import type { Camera } from '../../../affichage/camera'
import type { Loge } from '../../../affichage/loge'
import type { Perso } from '../../../affichage/perso'
import { hasard, lisser, palier } from '../../../commun/maths'
import type { Terrain } from '../../../simulation/terrain'
import type { Evenement } from '../simulation/evenements'
import type { Claquement } from './attentes'
import { mainsQuiPoussent } from './bras'
import type { Filee } from './filee'
import { Fronde } from './fronde'
import { Bouquet } from './bouquet'
import { Cyclone } from './cyclone'
import { Disparition } from './disparition'
import { AVANT_LE_RETOUR } from '../../../simulation/boss/combat'
import { A_BOUT_PORTANT, AU_RAS, D_UNE_MAIN, Gerbes, GRANDE, PETITE, DUREE_DE_L_ONDE } from './gerbes'
import { Paumes } from './paumes'
import { Sillage } from './sillage'
import type { VueDuDeuxieme } from './vue'

type Explosion = Extract<Evenement, { nom: 'explosion' }>
type Laissee = Extract<Evenement, { nom: 'laissée' }>
type Tir = Extract<Evenement, { nom: 'tir' }>
type Eclat = Extract<Evenement, { nom: 'tir éclate' }>
type Remontee = Extract<Evenement, { nom: 'saisie retournée éclate' }>

/** La lumière d'une explosion. */
const COULEUR = [1, 0.56, 0.16] as const
/** Ses lumières changent de force douze fois par seconde, comme dessinées à la main. */
const VACILLE = 12
/** Lancée, elle laisse derrière elle un chapelet serré ce temps-là, en secondes. */
const [TRAINE, TRAINE_DE_FUSEE] = [0.24, 0.55]
/** Quand elle arme son saut, ses paumes crépitent à cette cadence, en secondes. */
const CREPITE = 0.06
/** Une explosion lancée au loin laisse une étoile tous les tant de mètres. La petite, puis la grosse à peine chargée et à fond. */
/** Ses explosions à distance : le rayon de la flamme qui file, petite, puis grosse selon ce qu'elle a chargé, en mètres. Et ce qu'elle arrache derrière elle, tous les tant de mètres. */
const [BALLE, GROSSE_BALLE, TOUS_LES_METRES] = [0.34, [0.55, 0.95], 1.1] as const
/** La grosse part comme son coup de grâce, à cette échelle, de la moins chargée à la plus chargée. */
const COMME_A_BOUT_PORTANT = [0.34, 0.52] as const
/** Là où ses mains la portent sans arrêt, une seule lumière la suit, de cette force : dix qui se relaient clignoteraient. */
const ECLAIREE: Partial<Record<string, number>> = { charge: 0.42, 'charge murale': 0.42, vol: 0.42 }
/** À quelle hauteur sont ses mains quand l'explosion la prend, et de combien elle est derrière elle. */
const [CENTRE, DERRIERE] = [0.8, 0.55]
/** Une seule main pousse : l'explosion naît à cette distance d'elle. */
const DEVANT_SA_MAIN = 0.4
/** Pour la lancer, une main claque, puis l'autre ce temps-là après, en secondes. */
const BAM_BAM = 0.045
const BAS = new THREE.Vector3(0, -1, 0)
const DES_DEUX = [1, -1] as const

interface Lueur {
  ou: THREE.Vector3
  portee: number
  force: number
  age: number
  duree: number
}

/** Ses explosions, au moment où elle les déclenche, et la lumière qu'elles jettent sur la ville. Des étoiles, des éclats, de la flamme, de la fumée et de la lumière. */
export class Explosions {
  private readonly gerbes: Gerbes
  private readonly paumes: Paumes
  private readonly sillage: Sillage
  private readonly bouquet: Bouquet
  private readonly cyclone: Cyclone
  private readonly fronde: Fronde
  private readonly disparition: Disparition
  private readonly attente: (Explosion | Laissee | Tir | Eclat | Remontee)[] = []
  /** Le long d'un bras qu'elle retourne, celles qui éclateront encore : dans combien de temps, et où. */
  private readonly chaine: { dans: number; ou: THREE.Vector3; souffle: THREE.Vector3; taille: number }[] = []
  private readonly lueurs: Lueur[] = []
  private readonly tirage = hasard(47)
  private tenue = false
  /** La main qui a claqué la première, et l'autre, qui suit juste après. */
  private main = 1
  private seconde: { main: number; dans: number; taille: number; souffle: THREE.Vector3 } | null = null
  private crepite = 0
  private lueurDesMains = 0
  /** Jusqu'où chacune de ses explosions en route a déjà semé ses étoiles, en mètres. */
  private readonly semees = new WeakMap<object, number>()
  private temps = 0
  private revient = false

  constructor(
    private readonly loge: Loge,
    corps: Perso,
    terrain: Terrain,
  ) {
    this.gerbes = new Gerbes(loge, terrain)
    this.paumes = new Paumes(corps)
    this.sillage = new Sillage(loge, this.gerbes, this.paumes)
    this.cyclone = new Cyclone(loge)
    this.fronde = new Fronde(loge)
    this.disparition = new Disparition(loge, corps, this.gerbes, this.paumes)
    this.bouquet = new Bouquet(this.gerbes, this.paumes, (...lueur) => this.luire(...lueur), (...lueur) => this.allumer(...lueur))
  }

  reagir(evenement: Evenement, camera: Camera): void {
    if (evenement.nom === 'retour') {
      this.gerbes.vider()
      this.sillage.oublier()
      this.cyclone.oublier()
      this.fronde.oublier()
      this.disparition.oublier()
      this.bouquet.oublier()
      this.attente.length = this.lueurs.length = this.chaine.length = 0
      this.crepite = this.lueurDesMains = 0
      this.seconde = null
    }
    if (evenement.nom === 'laissée') {
      this.attente.push(evenement)
      camera.secouer(0.9)
    }
    if (evenement.nom === 'revoilà') this.revient = true
    if (evenement.nom === 'tir') {
      this.attente.push(evenement)
      camera.secouer(evenement.gros ? 0.8 + 0.7 * evenement.charge : 0.15)
    }
    if (evenement.nom === 'tir éclate') {
      this.attente.push(evenement)
      camera.secouer(evenement.gros ? 0.9 + 0.5 * evenement.charge : 0.2)
    }
    if (evenement.nom === 'saisie retournée éclate') {
      this.attente.push(evenement)
      camera.secouer(1.9)
    }
    if (evenement.nom !== 'explosion') return
    this.attente.push(evenement)
    if (evenement.genre === 'éclipse') camera.secouer(1.4)
    else if (['canon', 'cratère', 'bouquet', 'arrête', 'moteur'].includes(evenement.genre)) camera.secouer(1.9)
    else if (evenement.genre === 'retient') camera.secouer(0.5 * evenement.force)
    else if (['fracas', 'talon', 'encastre', 'détone', 'claque', 'crâne'].includes(evenement.genre)) camera.secouer(1.1)
    else if (['propulsion', 'relance', 'décolle'].includes(evenement.genre)) camera.secouer(0.7)
    else if (evenement.genre === 'rebond') camera.secouer(0.9)
    else if (evenement.genre === 'main') camera.secouer(0.25)
    else if (evenement.genre === 'super saut') camera.secouer(0.55 + 0.45 * evenement.force)
    else if (['départ', 'frein', 'appui', 'bond', 'poing', 'jet', 'esquive'].includes(evenement.genre)) camera.secouer(0.35)
  }

  /** Une fois sa pose choisie : tout part de ses mains. `filee` : comment elle file, en charge. */
  avancer(vue: VueDuDeuxieme, filee: Filee, dt: number): void {
    this.temps += dt
    // D'abord le temps, puis les naissances : chacun apparaît là où il naît.
    this.gerbes.avancer(dt)
    for (const une of this.attente) {
      if (une.nom === 'laissée') this.laisser(une, vue)
      else if (une.nom === 'tir') this.jeter(une)
      else if (une.nom === 'tir éclate') this.eclaterAuLoin(une)
      else if (une.nom === 'saisie retournée éclate') this.remonter(une)
      else this.eclater(une, vue)
    }
    this.attente.length = 0
    if (this.seconde && (this.seconde.dans -= dt) <= 0) {
      SOUFFLE.copy(this.seconde.souffle)
      this.deSaMain(this.seconde.main, this.seconde.taille)
      this.seconde = null
    }
    // L'explosion vient de la lâcher : c'est là qu'elle part.
    if (this.tenue && vue.frappe === null) this.sillage.jeter(vue)
    this.tenue = vue.frappe !== null
    this.sillage.avancer(vue, filee, dt)
    this.bouquet.avancer(vue, dt)
    this.cyclone.avancer(vue, dt)
    this.fronde.avancer(vue, dt)
    if (this.revient) this.disparition.revenir(vue)
    this.revient = false
    this.disparition.avancer(vue, dt)
    this.armer(vue, dt)
    this.charger(vue, dt)
    this.tenir(vue, dt)
    this.enchainerLeLong(dt)
    this.filerAuLoin(vue, dt)
    this.eclairer(vue, dt)
  }

  /** Elle part de sa paume, un anneau d'air devant : la petite claque, la grosse part comme son coup de grâce. */
  private jeter({ gros, charge, main, dx, dy, dz }: Tir): void {
    SOUFFLE.set(dx, dy, dz)
    if (gros) {
      const [petite, grande] = COMME_A_BOUT_PORTANT
      this.bouquet.tirer(this.paumes.trouver(main, MILIEU), SOUFFLE, petite + (grande - petite) * charge)
      return
    }
    this.deSaMain(main, 0.6)
    this.gerbes.etoiles.cercler(this.paumes.trouver(main, OU).addScaledVector(SOUFFLE, 0.6), SOUFFLE, 0.7, 0.24)
  }

  /** Là où elle arrive, elle éclate. Sur quelqu'un, le souffle le traverse ; contre un mur, il revient. Le sol en dessous en prend sa part. */
  private eclaterAuLoin({ gros, charge, touche, x, y, z, dx, dy, dz }: Eclat): void {
    OU.set(x, y, z)
    SOUFFLE.set(dx, dy, dz).multiplyScalar(touche ? 1 : -1)
    const taille = gros ? 1.3 + 0.9 * charge : 0.8
    this.gerbes.jaillir(GRANDE, OU, SOUFFLE, taille)
    this.gerbes.etoiles.cercler(OU, SOUFFLE, taille * 1.7, 0.3, { retard: 0.04 })
    if (gros) {
      this.gerbes.jaillir(A_BOUT_PORTANT, OU, SOUFFLE, taille * 0.28)
      this.gerbes.jaillir(AU_RAS, LA.set(x, y - 0.9, z), HAUT, taille)
    }
    this.gerbes.frapper(OU, BAS, taille * 1.2, gros ? 24 : 8)
    this.luire(OU, gros ? 14 : 7, gros ? 1.1 : 0.8, gros ? 0.5 : 0.28)
  }

  /** Sa paume sur le bras : tout y revient, comme avant son coup de grâce. */
  private tenir({ retour }: VueDuDeuxieme, dt: number): void {
    if (!retour || retour.age >= AVANT_LE_RETOUR) return
    const main = retour.aGauche ? 1 : -1
    const amasse = retour.age / AVANT_LE_RETOUR
    this.bouquet.recueillir([main], amasse, dt, 0.6 + 0.4 * amasse)
    this.gerbes.etoiles.naitre(this.paumes.trouver(main, OU), SUR_PLACE, (0.35 + 0.7 * amasse) * this.entre(0.85, 1.15), 0.045, { penche: this.entre(-0.25, 0.25), large: 0.9, creux: 0.46 }, { elan: ELAN.set(0, 0, 0) })
  }

  /** L'explosion remonte le long du bras, l'une après l'autre, et finit sur lui, énorme. */
  private remonter({ x, y, z, vx, vy, vz }: Remontee): void {
    OU.set(x, y, z)
    const vers = new THREE.Vector3(vx - x, vy - y, vz - z)
    const long = vers.length()
    vers.normalize()
    const combien = Math.max(1, Math.ceil(long / ENTRE_DEUX_MAILLONS))
    // On voit où ça va finir avant que ça y arrive.
    this.gerbes.annoncer(OU, LA.set(vx, vy, vz), combien * UN_MAILLON + 0.1)
    for (let i = 0; i < combien; i++) this.chaine.push({ dans: i * UN_MAILLON, ou: OU.clone().addScaledVector(vers, (long * i) / combien), souffle: vers, taille: 0.55 + (0.5 * i) / combien })
    this.chaine.push({ dans: combien * UN_MAILLON, ou: new THREE.Vector3(vx, vy, vz), souffle: vers, taille: 0 })
  }

  private enchainerLeLong(dt: number): void {
    for (let i = 0; i < this.chaine.length; i++) {
      const maillon = this.chaine[i]!
      if ((maillon.dans -= dt) > 0) continue
      this.chaine.splice(i--, 1)
      const { ou, souffle, taille } = maillon
      SOUFFLE.copy(souffle)
      if (taille > 0) {
        this.gerbes.jaillir(PETITE, ou, SOUFFLE, taille * 2)
        this.gerbes.etoiles.cercler(ou, SOUFFLE, taille * 1.4, 0.24)
        this.luire(ou, 7, 0.7, 0.22)
        continue
      }
      // Sur lui : tout ce qu'elle y a mis.
      this.gerbes.jaillir(GRANDE, ou, SOUFFLE, 2.1)
      this.gerbes.jaillir(A_BOUT_PORTANT, ou, SOUFFLE, 0.75)
      this.gerbes.jaillir(AU_RAS, LA.set(ou.x, ou.y - 1, ou.z), HAUT, 2.2)
      this.gerbes.frapper(ou, BAS, 2.6, 30)
      this.luire(ou, 18, 1.15, 0.55)
    }
  }

  /** En route : une flamme effilée et son étoile, et derrière elle des flammes, des traits, des lambeaux et de la fumée. */
  private filerAuLoin(vue: VueDuDeuxieme, dt: number): void {
    const { etoiles } = this.gerbes
    for (const tir of vue.tirs) {
      const { x, y, z, dx, dy, dz, gros, charge, loin } = tir
      const rayon = gros ? GROSSE_BALLE[0] + (GROSSE_BALLE[1] - GROSSE_BALLE[0]) * charge : BALLE
      SOUFFLE.set(dx, dy, dz)
      // Le temps suspendu, elle ne laisse rien de plus.
      if (dt > 0) {
        let deja = this.semees.get(tir) ?? 0
        for (; deja <= loin; deja += TOUS_LES_METRES) {
          const avant = loin - deja
          OU.set(x - dx * avant, y - dy * avant, z - dz * avant)
          const rang = Math.round(deja / TOUS_LES_METRES)
          etoiles.bouler(OU, SOUFFLE, rayon * 0.7, 0.2)
          LA.set(this.entre(-1, 1), this.entre(-1, 1), this.entre(-1, 1)).normalize().addScaledVector(SOUFFLE, -1.6).multiplyScalar(rayon * 2.2)
          etoiles.trait(OU, LA, rayon * 0.08, this.entre(0.14, 0.24))
          if (rang % 2 === 0) etoiles.dechirer(OU, LA, rayon * 0.4, this.entre(0.22, 0.32))
          // La première reste à sa main : la fumée ne la cache pas.
          if (rang % 3 === 2) etoiles.panache(OU, LA.copy(SOUFFLE).multiplyScalar(-rayon * 3.4), this.entre(0.4, 0.6))
          if (this.tirage() < 0.5) this.etinceler(OU, rayon, 0.3, ELAN.set(0, 0, 0))
        }
        this.semees.set(tir, deja)
        // Sa tête : la flamme étirée vers où elle va, et une étoile à quatre branches dedans.
        OU.set(x, y, z)
        etoiles.bouler(OU, SOUFFLE, rayon, 0.09)
        etoiles.naitre(OU, SUR_PLACE, rayon * 2.1, 0.045, { penche: this.entre(-0.6, 0.6), large: 0.9, creux: 0.5 }, { elan: ELAN.set(0, 0, 0) })
      }
      this.allumer(OU.set(x, y, z), gros ? 10 : 6, gros ? 1 : 0.65)
    }
  }

  /** Campée : tout revient dans sa main armée, comme avant son coup de grâce. Pleine, des anneaux la disent prête. */
  private charger(vue: VueDuDeuxieme, dt: number): void {
    const { visee } = vue
    if (!visee || visee.lachee !== null) return
    const { charge } = visee
    // Elle amasse : la ville s'éteint peu à peu autour d'elle.
    this.loge.assombrir(0.65 * charge)
    this.bouquet.recueillir(SA_DROITE, charge, dt, 0.55 + 0.35 * charge)
    // Et dans la paume, une étoile qui ne s'éteint pas tant qu'elle la tient.
    this.gerbes.etoiles.naitre(this.paumes.trouver(-1, OU), SUR_PLACE, (0.3 + 0.55 * charge) * this.entre(0.85, 1.15), 0.045, { penche: this.entre(-0.25, 0.25), large: 0.9, creux: 0.46 }, { elan: ELAN.set(0, 0, 0) })
    this.crepite -= dt
    if (charge < 1 || this.crepite > 0) return
    this.crepite = PRETE
    this.gerbes.etoiles.cercler(this.paumes.trouver(-1, OU), HAUT, 0.9, 0.3)
  }

  private eclater(explosion: Explosion, vue: VueDuDeuxieme): void {
    SOUFFLE.set(-explosion.dx, -explosion.dy, -explosion.dz)
    // D'habitude, elle part de ce qui frappe : la gauche, la droite, ou les deux.
    const { aGauche, geste } = vue.coup ?? {}
    const mains = explosion.mains ?? (geste?.deux ? DES_DEUX : [aGauche ? 1 : -1])
    switch (explosion.genre) {
      case 'propulsion':
      case 'relance':
        // Bam, bam : une par main.
        this.main = -this.main
        this.deSaMain(this.main, 1.15)
        this.seconde = { main: -this.main, dans: BAM_BAM, taille: 1.15, souffle: SOUFFLE.clone() }
        this.sillage.lancer(TRAINE, 1)
        break
      case 'éclipse':
        this.disparition.partir(SOUFFLE.negate(), explosion.force)
        break
      case 'main':
        for (const main of mainsQuiPoussent(explosion.dx, explosion.dz, vue.cap)) this.deSaMain(main, 0.65 + 0.3 * explosion.force)
        break
      case 'bond':
        // Son poing libre reste armé : c'est l'autre main qui claque, derrière elle.
        this.deSaMain(vue.bond?.aGauche ? 1 : -1, 0.85)
        this.sillage.lancer(TRAINE * 0.6, 0.6)
        break
      case 'poing':
        // Au creux de la main qui frappe.
        for (const main of mains) this.deSaMain(main, 0.9 * explosion.force)
        break
      case 'fracas':
        this.paumes.trouver(1, OU).add(this.paumes.trouver(-1, LA)).multiplyScalar(0.5)
        this.dansLeSol(vue, 1)
        break
      case 'talon':
        // Tout le sol saute en couronne autour d'elle.
        this.paumes.duPied(aGauche ? 1 : -1, OU)
        this.dansLeSol(vue, 1.2)
        break
      case 'encastre':
        this.dansLeMur(vue)
        break
      case 'jet':
        // Ses deux mains, l'une juste après l'autre : c'est tout son corps qui part.
        this.deSaMain(1, 0.78)
        this.seconde = { main: -1, dans: BAM_BAM * 0.6, taille: 0.78, souffle: SOUFFLE.clone() }
        this.sillage.lancer(TRAINE * 0.7, 0.8)
        break
      case 'décolle':
        // Sa main libre est collée au sol, ou les deux : elle s'en arrache.
        this.sousLesMains(vue, explosion.mains ?? (geste?.deux ? DES_DEUX : [aGauche ? -1 : 1]), explosion.force)
        this.gerbes.jaillir(AU_RAS, OU.setY(vue.y + 0.15), HAUT, 0.95 * explosion.force)
        this.sillage.lancer(TRAINE, explosion.force)
        break
      case 'détone':
        // À bout portant, la paume sur lui : tout part vers le sol, et lui avec. Ou les deux paumes, et il décolle.
        for (const main of mains) this.deSaMain(main, (mains.length > 1 ? 0.85 : 1.5) * explosion.force)
        break
      case 'esquive':
        // La main du côté qu'elle quitte, ou les deux.
        for (const main of explosion.mains ?? (vue.esquive?.geste.deux ? DES_DEUX : [vue.esquive?.aDroite ? 1 : -1])) this.deSaMain(main, explosion.force)
        this.sillage.lancer(TRAINE, explosion.force)
        break
      case 'crâne':
        // Sa paume sur son crâne : tout part vers le sol, autour de lui.
        this.deSaMain(vue.esquive?.aDroite ? 1 : -1, 1.05)
        this.gerbes.jaillir(AU_RAS, OU.setY(vue.y + 0.2), HAUT, 0.9)
        this.sillage.lancer(TRAINE, 0.9)
        break
      case 'claque':
        // Entre ses deux paumes, et de là tout autour d'elle.
        this.paumes.trouver(1, OU).add(this.paumes.trouver(-1, LA)).multiplyScalar(0.5)
        this.gerbes.jaillir(AU_RAS, OU, HAUT, 1.35)
        this.gerbes.jaillir(GRANDE, OU, HAUT, 0.95)
        this.gerbes.frapper(OU, BAS, 1.8, 24)
        this.luire(OU, 13, 1.05, 0.45)
        break
      case 'canon':
        if (explosion.pied) this.bouquet.tirer(this.paumes.duPied(aGauche ? 1 : -1, OU), SOUFFLE)
        else for (const main of mains) this.bouquet.tirer(this.paumes.trouver(main, OU), SOUFFLE)
        this.sillage.lancer(TRAINE, 1)
        break
      case 'retient':
        // Entre sa paume et la tôle : de quoi la freiner, jamais de quoi l'arrêter.
        for (const main of mains) this.deSaMain(main, this.entre(0.75, 1) * explosion.force)
        break
      case 'arrête':
        for (const main of mains) this.bouquet.tirer(this.paumes.trouver(main, OU), SOUFFLE)
        this.gerbes.jaillir(AU_RAS, OU.set(vue.x, vue.y + 0.15, vue.z), HAUT, 1.5)
        break
      case 'moteur':
        // Tout ressort par le capot.
        this.paumes.trouver(-1, OU)
        this.gerbes.jaillir(GRANDE, OU, HAUT, 1.55)
        this.luire(OU, 16, 1.1, 0.5)
        this.gerbes.jaillir(AU_RAS, this.paumes.trouver(-1, OU), HAUT, 1.4)
        this.gerbes.frapper(OU, BAS, 1.9, 30)
        this.sillage.lancer(TRAINE, 1)
        break
      case 'cratère':
        if (explosion.ou) this.bouquet.creuser(OU.copy(explosion.ou as THREE.Vector3))
        break
      case 'bouquet':
        if (explosion.ou) this.bouquet.eclore(OU.copy(explosion.ou as THREE.Vector3))
        break
      case 'rebond':
        this.sousLesMains(vue, DES_DEUX)
        this.sillage.lancer(TRAINE * 1.4, 1.1)
        break
      case 'départ':
      case 'frein':
        this.grande(vue, 1.05)
        break
      case 'appui':
      case 'bout':
        this.grande(vue, 1.2)
        this.auMur(vue, 1.2)
        this.sillage.lancer(TRAINE * 0.7, 0.8)
        break
      case 'super saut':
        this.fusee(vue, explosion.force)
        this.sillage.lancer(TRAINE_DE_FUSEE * (0.4 + 0.6 * explosion.force), 1.3)
        break
      case 'charge':
      case 'mur':
      case 'vol':
        this.desDeuxMains(vue, 0.5 + 0.35 * explosion.force)
        break
    }
  }

  /** À l'arrêt, elle en fait claquer de petites dans ses mains pour passer le temps : quelques étoiles, un peu de lumière, ni recul ni secousse. */
  amuser({ main, taille }: Claquement): void {
    if (main) this.paumes.trouver(main, OU).addScaledVector(HAUT, 0.07)
    else this.paumes.trouver(1, OU).add(this.paumes.trouver(-1, LA)).multiplyScalar(0.5)
    this.gerbes.jaillir(PETITE, OU, HAUT, taille)
    ELAN.set(0, 0, 0)
    for (let i = 0; i < 4 + 6 * taille; i++) this.etinceler(OU, 0.3 + taille, 0.3, ELAN)
    this.luire(OU, 2 + 5 * taille, 0.3 + 0.6 * taille, 0.25)
  }

  /** Elle n'est plus là : le poing de l'autre s'enfonce dans ce qu'elle y a laissé. */
  private laisser({ x, y, z, dx, dz }: Laissee, vue: VueDuDeuxieme): void {
    OU.set(x, y, z)
    this.gerbes.jaillir(GRANDE, OU, SOUFFLE.set(dx, 0, dz), 1.15)
    this.gerbes.jaillir(AU_RAS, LA.set(x, vue.y + 0.15, z), HAUT, 1)
    this.gerbes.frapper(OU, BAS, 1.5, 18)
    this.luire(OU, 11, 1.05, 0.45)
  }

  /** Dans son dos. */
  private grande(vue: VueDuDeuxieme, taille: number): void {
    this.claquer(OU.set(vue.x, vue.y + CENTRE, vue.z).addScaledVector(SOUFFLE, DERRIERE), taille)
  }

  /** Devant une de ses paumes : 1 la gauche, -1 la droite. */
  private deSaMain(main: number, taille: number): void {
    this.claquer(this.paumes.trouver(main, OU).addScaledVector(SOUFFLE, DEVANT_SA_MAIN * taille), taille)
  }

  /** S'il y a un sol dessous ou un mur derrière, il en prend sa part. */
  private claquer(ou: THREE.Vector3, taille: number): void {
    OU.copy(ou)
    this.gerbes.jaillir(GRANDE, OU, SOUFFLE, taille)
    this.gerbes.frapper(OU, SOUFFLE, taille, 14)
    if (SOUFFLE.y > -0.7) this.gerbes.frapper(OU, BAS, taille, 12)
    // Une petite éclaire moins : plusieurs de suite n'éblouissent pas.
    this.luire(OU, 8 * taille, 0.95 * palier(0, 0.8, taille), 0.4)
  }

  /** Le mur qu'elle quitte. */
  private auMur(vue: VueDuDeuxieme, taille: number): void {
    LA.set(-vue.appui.nx, 0, -vue.appui.nz)
    if (LA.lengthSq() > 0.5) this.gerbes.frapper(OU.set(vue.x, vue.y + 0.4, vue.z), LA, taille, 12)
  }

  /** Elle a les mains posées, sur un bord ou au sol : tout part de là, au ras du toit, et un peu derrière elle. */
  private sousLesMains(vue: VueDuDeuxieme, mains: readonly number[], force = 1): void {
    OU.set(0, 0.25, 0)
    for (const main of mains) OU.addScaledVector(this.paumes.trouver(main, LA), 1 / mains.length)
    this.gerbes.jaillir(GRANDE, OU, SOUFFLE, 1.35 * force)
    this.gerbes.frapper(OU, BAS, 1.75 * force, 22)
    this.luire(LA.set(OU.x, vue.y + 0.7, OU.z), 13 * force, 1.05, 0.45)
  }

  /** Ses poings ou son talon s'enfoncent dans le sol, là : il saute tout autour. */
  private dansLeSol(vue: VueDuDeuxieme, taille: number): void {
    OU.y = vue.y + 0.12
    this.gerbes.jaillir(AU_RAS, OU, HAUT, 1.5 * taille)
    this.gerbes.jaillir(GRANDE, OU, HAUT, 0.75 / taille)
    this.gerbes.frapper(LA.copy(OU).setY(vue.y + 0.4), BAS, 1.9, 26)
    this.luire(LA.set(OU.x, vue.y + 0.8, OU.z), 12 * taille, 1.05, 0.45)
  }

  /** Son poing l'enfonce dans le mur : le mur éclate derrière lui, et tout revient autour d'eux. */
  private dansLeMur(vue: VueDuDeuxieme): void {
    this.paumes.trouver(vue.coup?.aGauche ? 1 : -1, OU)
    LA.copy(SOUFFLE)
    this.gerbes.jaillir(GRANDE, OU, SOUFFLE, 0.6)
    this.gerbes.frapper(OU, LA, 1.7, 22)
    this.luire(LA.copy(OU).addScaledVector(SOUFFLE, -0.6), 12, 1.05, 0.45)
  }

  /** Sous ses pieds : tout le sol saute en couronne, en deux vagues. */
  private fusee(vue: VueDuDeuxieme, force: number): void {
    const taille = 1.5 + 1.1 * force
    OU.set(vue.x, vue.y + 0.3, vue.z)
    this.gerbes.frapper(OU, BAS, taille, 26)
    this.gerbes.jaillir(AU_RAS, LA.copy(OU).setY(vue.y + 0.2), HAUT, taille * 0.6)
    this.gerbes.jaillir(GRANDE, OU, HAUT, taille * 0.72)
    this.luire(LA.set(vue.x, vue.y + 1, vue.z), 9 * taille, 1.1, 0.55)
  }

  /** Ses deux mains, qui la portent sans arrêt, claquent plus fort. Le sol ou le mur qu'elle longe en garde la marque. */
  private desDeuxMains(vue: VueDuDeuxieme, taille: number): void {
    ELAN.set(vue.vx, vue.vy, vue.vz).multiplyScalar(0.5)
    MILIEU.set(0, 0, 0)
    for (const main of [1, -1]) {
      MILIEU.addScaledVector(this.paumes.trouver(main, OU), 0.5)
      this.gerbes.jaillir(D_UNE_MAIN, OU.addScaledVector(SOUFFLE, 0.15), SOUFFLE, taille, ELAN)
    }
    if (vue.mouvement === 'charge murale') this.auMur(vue, taille * 1.3)
    else this.gerbes.frapper(MILIEU, BAS, taille * 1.3, 5)
    this.luire(MILIEU, 7, 0.55, 0.22)
  }

  /** Elle arme son saut : ses paumes crépitent, de plus en plus fort. */
  private armer(vue: VueDuDeuxieme, dt: number): void {
    if (!vue.auSol || vue.arme <= 0.12) return
    this.crepite -= dt
    if (this.crepite > 0) return
    this.crepite = CREPITE
    ELAN.set(vue.vx, vue.vy, vue.vz)
    for (const main of [1, -1]) {
      this.paumes.trouver(main, OU).addScaledVector(BAS, 0.04)
      this.gerbes.etoiles.naitre(OU, SUR_PLACE, (0.2 + 0.4 * vue.arme) * this.entre(0.75, 1.25), 0.1, { penche: this.entre(-0.3, 0.3), large: 0.8, creux: 0.45 }, { elan: ELAN })
      if (this.tirage() < vue.arme * 0.6) this.etinceler(OU, 0.5 + 0.5 * vue.arme, 0.35, ELAN)
    }
  }

  private etinceler(ou: THREE.Vector3, loin: number, duree: number, elan: THREE.Vector3): void {
    LA.set(this.entre(-1, 1), this.entre(-0.4, 1), this.entre(-1, 1)).normalize().multiplyScalar(loin * this.entre(0.4, 1))
    this.gerbes.etoiles.naitre(ou, LA, this.entre(0.06, 0.16), duree * this.entre(0.6, 1.2), { penche: 0, large: 0.8, creux: 0.45 }, { elan })
  }

  private luire(ou: THREE.Vector3, portee: number, force: number, duree: number): void {
    this.lueurs.push({ ou: ou.clone(), portee, force, age: 0, duree })
  }

  private eclairer(vue: VueDuDeuxieme, dt: number): void {
    for (const { ou, rayon, age } of this.gerbes.ondes) {
      const part = age / DUREE_DE_L_ONDE
      if (part >= 0) this.loge.onder({ x: ou.x, y: ou.y, z: ou.z, rayon: rayon * (1 - (1 - part) ** 2.5), force: 1 - part })
    }
    const vacille = 0.86 + 0.14 * Math.sin(Math.floor(this.temps * VACILLE) * 2.4)
    for (const lueur of this.lueurs) {
      const reste = 1 - lueur.age / lueur.duree
      this.allumer(lueur.ou, lueur.portee * (0.6 + 0.4 * reste), lueur.force * reste ** 1.4 * vacille)
      lueur.age += dt
    }
    for (let i = this.lueurs.length - 1; i >= 0; i--) if (this.lueurs[i]!.age >= this.lueurs[i]!.duree) this.lueurs.splice(i, 1)
    const but = Math.max(vue.appuyee === null ? (ECLAIREE[vue.mouvement] ?? 0) : 0, vue.auSol ? 0.55 * palier(0.12, 1, vue.arme) : 0)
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
/** Le long d'un bras retourné : une explosion tous les tant de mètres, chacune ce temps-là après la précédente, en secondes. */
const [ENTRE_DEUX_MAILLONS, UN_MAILLON] = [1.3, 0.028]
/** La grosse, c'est de sa droite. */
const SA_DROITE = [-1]
/** Chargée à fond, un anneau tous les tant, en secondes. */
const PRETE = 0.28
const [SOUFFLE, OU, LA, ELAN, MILIEU] = [vecteur(), vecteur(), vecteur(), vecteur(), vecteur()]
const SUR_PLACE = new THREE.Vector3()
const HAUT = new THREE.Vector3(0, 1, 0)
