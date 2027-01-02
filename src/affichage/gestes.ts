import * as THREE from 'three'
import { angleCourt, approcher, borner, lisser, melanger, palier } from '../commun/maths'
import type { Reglages } from '../reglages'
import { deLaBase, type Signal } from '../simulation/evenements'
import { CENTRE } from '../simulation/mouvements/barre'
import { Animations, type Melange, type Piste } from './animations'
import { Fardeau, RAMASSER, RENDRE } from './fardeau'
import { DU_PARKOUR, GestesDeParkour } from './gestes-parkour'
import { Mains } from './mains'
import type { InfosGeste } from './moule'
import type { Perso } from './perso'
import { Temoins } from './temoins'
import type { Vue } from './vue'

/** Les quatre allures, de l'arrêt au sprint : la vitesse du jeu à laquelle chacune se voit seule. */
const ALLURES = [
  { nom: 'Repos', vitesse: 0.2 },
  { nom: 'Marche', vitesse: 1.7 },
  { nom: 'Course', vitesse: 5.5 },
  { nom: 'Sprint', vitesse: 11.8 },
] as const

/**
 * Les moments clés d'un saut dans son animation, de 0 à 1 :
 * il quitte le sol, il est au sommet, il retombe, ses pieds touchent, il s'est relevé.
 */
export const SAUTS = {
  'Saut en course': { envol: 0.18, sommet: 0.45, descente: 0.66, touche: 0.77, fin: 0.97 },
  'Saut en course (miroir)': { envol: 0.18, sommet: 0.45, descente: 0.66, touche: 0.77, fin: 0.97 },
  Saut: { envol: 0.27, sommet: 0.45, descente: 0.6, touche: 0.69, fin: 0.96 },
} as const
type NomDeSaut = keyof typeof SAUTS

/**
 * Les figures du second saut. Il y entre déjà ramassé (`debut`), et en sort à l'endroit, les jambes vers le sol (`fin`).
 * Entre `envol` et `touche`, l'animation le ferait monter toute seule.
 */
const FIGURES = {
  Salto: { envol: 0.19, debut: 0.26, fin: 0.655, touche: 0.73 },
  'Salto arriere': { envol: 0.19, debut: 0.26, fin: 0.655, touche: 0.73 },
  Vrille: { envol: 0.19, debut: 0.26, fin: 0.68, touche: 0.76 },
  'Vrille (miroir)': { envol: 0.19, debut: 0.26, fin: 0.68, touche: 0.76 },
} as const
type NomDeFigure = keyof typeof FIGURES
/** Il a fini de tourner après ce temps, en secondes, et reprend sa pose de vol. */
const TOUR_COMPLET = 0.46
/** Un changement de direction plus grand que ça, en radians, se fait en vrille. À l'arrêt, il part en arrière. */
const VIRAGE = 0.9
const SUR_PLACE = 1.5

/**
 * Les moments clés de la roulade : il plonge, ses mains touchent, ses pieds se posent devant lui et la course le reprend.
 * La fin sert à sortir d'une glissade : il est accroupi, puis il repart, le pied gauche devant.
 */
export const ROULADE = { plongeon: 0.2, contact: 0.38, pieds: 0.745, accroupi: 0.84, depart: 1 }
/** Part de la roulade où il tourne. Le reste du temps, il est déjà en train de repartir. */
const TOUR = 0.8
/** Dans l'animation du saut sur place : il commence à plier les jambes, il est prêt à bondir, il est ramassé au plus bas. */
const RAMASSE = { debut: 0.09, pret: 0.15, fin: 0.2 }
/** De combien il se comprime, sa force au maximum. */
const COMPRESSION = 0.17
/** De combien il s'étire en quittant le sol. */
export const ETIREMENT = { simple: 1.9, super: 3.4 } as const

/** Au-dessus de cette vitesse, il saute d'un pied sur l'autre. En dessous, à pieds joints. */
const SAUT_COURU = 3
/** Temps avant de toucher le sol auquel il tend les jambes, ou plonge s'il va rouler. */
const PREPARATION = 0.13
export const PLONGEON = 0.2
/** Ses jambes rejoignent alors sa réception en ce temps-là, en secondes. */
const SE_RECOIT = 0.14
/** Il décolle dans son saut en ce temps-là, en secondes. Et son geste n'avance pas plus vite que ça, en parts par seconde : un saut court n'en montre pas tout. */
const [DECOLLE, VITE] = [0.16, 2.2]
/** Sans bouger pendant ce temps, il s'impatiente. */
const PATIENCE = 6
/** Il repart d'un demi-tour en poussant sur le pied qui freinait : le gauche, à ce moment de la foulée. */
const POUSSEE = 0.2

/**
 * Anime le perso à partir de ce que fait le jeu, sans jamais le modifier.
 * Les animations du modèle donnent la pose ; des ressorts ajoutent l'inclinaison, l'écrasement et le regard.
 *
 * Telle quelle, cette classe sait courir, sauter, glisser, rouler et s'agripper : la même chose pour tous.
 * Un perso qui a d'autres gestes l'étend dans son dossier. Il récrit surtout `choisir`, et s'y sert de `faire` et de `tenir`.
 */
export class Gestes {
  /** Ce que l'aide à l'écran montre de ses effets calculés. */
  readonly temoins = new Temoins()
  protected readonly animations: Animations
  protected readonly infos: Readonly<Record<string, InfosGeste>>
  protected readonly bascule = new THREE.Group()
  protected readonly inclinaison = new THREE.Group()
  protected readonly corps = new THREE.Group()
  private readonly parkour: GestesDeParkour
  protected readonly mains: Mains
  private readonly fardeau: Fardeau
  private readonly regard: { os: THREE.Object3D; part: number }[]

  /** Il tient une prise ou touche un mur : le parkour a choisi la pose. */
  protected enParkour = false
  /** Où en sont ses pas, de 0 à 1 : le pied gauche touche à 0, le droit à 0,5. */
  protected phase = 0
  /** Il est en plein saut, et le finira. */
  protected vole = false
  /** Le temps passé depuis sa figure en l'air, sa réception, son demi-tour, et la fin d'une glissade ou d'une roulade : il finit chacun de ces gestes. */
  protected depuisFigure = Infinity
  protected depuisReception = Infinity
  protected depuisDemiTour = Infinity
  protected depuisBas = Infinity
  private pose = false
  private saut: NomDeSaut = 'Saut'
  private figure: NomDeFigure = 'Salto'
  private ramasse = false
  /** Il vient de toucher le sol, et la roulade commence au pas suivant. */
  private vaRouler = false
  private immobile = 0
  /** Temps passé accroupi, sa force au maximum. */
  private pret = 0
  /** De 0 à 1 : il tient une prise ou suit un mur, son élan ne le penche plus. */
  private tenu = 0

  /** De combien il penche, à sa gauche et vers l'avant. */
  protected roulis = 0
  private tangage = 0
  private cote = 0
  /** De combien il tourne la tête, à sa gauche. */
  private coup = 0
  private avantCap = 0
  private avantVx = 0
  private avantVz = 0
  /** Écrasement : positif quand il se tasse, négatif quand il s'étire. */
  private tasse = 0
  /** De combien il se tasse, au plus, en chargeant un super saut. */
  protected readonly compression: number = COMPRESSION
  /** Un choc l'augmente, un élan la diminue. Voir `ETIREMENT`. */
  protected vitesseTasse = 0

  /** `siennes` : les animations que ce perso a en plus. `Parkour` : sa façon à lui de s'agripper, s'il en a une. `melange` : comment ses gestes se mélangent. */
  constructor(perso: Perso, siennes: readonly string[] = [], Parkour = GestesDeParkour, melange: Melange = {}) {
    this.mains = new Mains(perso)
    this.fardeau = new Fardeau(perso)
    // place > bascule > inclinaison > corps > modèle : chaque effet a son propre étage.
    perso.place.add(this.bascule)
    this.bascule.add(this.inclinaison)
    this.inclinaison.add(this.corps)
    this.corps.add(perso.modele)
    this.infos = perso.moule.infos
    const noms = [...ALLURES.map((allure) => allure.nom), 'Attente', 'Frein', 'Chute', 'Glissade', 'Roulade', ...Object.values(RAMASSER), ...Object.values(RENDRE), ...siennes, ...Object.keys(SAUTS), ...Object.keys(FIGURES), ...DU_PARKOUR]
    this.animations = new Animations(perso, noms, { ...SAUTS, ...FIGURES }, melange)
    this.parkour = new Parkour(this.animations, this.mains)
    this.regard = [
      { nom: 'torse', part: 0.45 },
      { nom: 'tete', part: 0.55 },
    ].map(({ nom, part }) => ({ os: perso.os(nom), part }))
  }

  /** Il entre en jeu, peut-être en pleine course : l'élan qu'il a déjà n'est pas un à-coup, et ne le penche pas. */
  entrer({ cap, vx, vz }: Pick<Vue, 'cap' | 'vx' | 'vz'>): void {
    this.avantCap = cap
    this.avantVx = vx
    this.avantVz = vz
  }

  /** Un saut ou une réception doit se voir dès l'image suivante. */
  reagir(evenement: Signal, vue: Vue): void {
    this.parkour.reagir(evenement, vue, this.phase)
    if (!deLaBase(evenement)) return
    switch (evenement.nom) {
      case 'saut':
        this.quitterLeSol(vue, 0)
        this.vitesseTasse -= ETIREMENT[evenement.genre]
        break
      case 'second saut':
        this.quitterLeSol(vue, 0.5)
        this.vitesseTasse -= ETIREMENT.simple
        this.commencerUneFigure(vue, evenement.tour)
        break
      case 'reception':
        this.depuisReception = 0
        this.vitesseTasse += borner(evenement.choc * 0.24, 0.6, 4.2)
        // Un saut trop court pour que ses jambes aient fini de chercher le sol : elles finissent en l'amortissant.
        if (this.vole && SAUTS[this.saut].touche - this.piste(this.saut).place > 0.02) this.animations.couper(SE_RECOIT)
        this.piste(this.saut).place = SAUTS[this.saut].touche
        this.vaRouler = evenement.amortie
        // Le saut couru retombe sur le pied droit, son miroir sur le gauche.
        this.phase = this.saut === 'Saut en course (miroir)' ? 0.02 : 0.52
        break
      case 'obstacle':
        this.vitesseTasse += 0.8
        break
      case 'glissade':
        this.vitesseTasse += 1.5
        break
      case 'rebond':
      case 'lancer':
        this.vitesseTasse -= ETIREMENT.simple
        this.depuisFigure = Infinity
        break
      case 'roulade':
        // La roulade avale le choc : il ne s'écrase pas, il tourne.
        this.depuisReception = Infinity
        this.vitesseTasse = Math.min(this.vitesseTasse, 0.8)
        this.piste('Roulade').place = ROULADE.contact
        break
      case 'retour':
        this.tasse = 0.16
        this.vitesseTasse = 0
        this.entrer({ cap: vue.cap, vx: 0, vz: 0 })
    }
  }

  /** Vrai si un pied vient de se poser, à cette image. */
  get piedPose(): boolean {
    return this.pose
  }

  avancer(vue: Vue, reglages: Reglages, dt: number): void {
    this.pose = false
    this.animations.vider()
    this.mains.liberer()
    this.depuisReception += dt
    this.immobile = vue.mouvement === 'course' && vue.vitesse < 0.1 && vue.force === 0 ? this.immobile + dt : 0
    this.pret = vue.mouvement === 'accroupi' && vue.charge >= 1 ? this.pret + dt : 0
    this.enParkour = this.parkour.montrer(vue, reglages, dt)
    this.corps.position.x = Math.sin(vue.depuisDebut * 85) * 0.012 * this.trembler(vue)
    this.choisir(vue, reglages, dt)
    this.vaRouler = false
    this.ramasse = vue.auSol && vue.mouvement === 'accroupi'
    this.tenu = lisser(this.tenu, this.estTenu(vue) ? 1 : 0, 14, dt)
    this.animations.poser(this.fondu(vue, reglages), dt)
    this.completer(vue, dt)
    this.fardeau.poser(vue.porte, vue, dt)
    this.pencher(vue, reglages, dt)
    this.tasser(vue, reglages, dt)
    this.basculer(vue, dt)
    this.bascule.parent!.updateMatrixWorld(true)
    this.poserLesPieds(vue)
    this.mains.avancer(vue.murProche, dt)
  }

  // Ce qu'un perso peut changer.

  /** Choisit sa pose. Un perso montre d'abord ses propres gestes, et laisse le reste à la base. */
  protected choisir(vue: Vue, reglages: Reglages, dt: number): void {
    if (vue.remise) this.faire((vue.remise.donne ? RENDRE : RAMASSER)[vue.remise.quoi], vue.remise.place)
    else if (this.enParkour) this.suivreLeParkour()
    else if (!vue.auSol) this.voler(vue, reglages, dt)
    else if (vue.mouvement === 'glissade') this.glisser(dt)
    else if ((vue.mouvement === 'roulade' || this.vaRouler) && this.piste('Roulade').place < ROULADE.pieds) this.rouler(reglages, dt)
    else if (vue.mouvement === 'accroupi') this.seRamasser(vue, dt)
    else this.courir(vue, reglages, dt)
  }

  /** Son corps est à sa place : un perso peut corriger ses appuis. */
  protected poserLesPieds(_vue: Vue): void {}

  /** Vrai quand son élan ne doit pas le pencher. */
  protected estTenu(_vue: Vue): boolean {
    return this.enParkour
  }

  /** De 0 à 1 : toute sa force ramassée, il tremble. */
  protected trembler(_vue: Vue): number {
    return this.pret > 0 ? 1 : 0
  }

  /** Le temps que met une pose à en remplacer une autre, en secondes. */
  protected fondu(_vue: Vue, { perso }: Reglages): number {
    return perso.fondu
  }

  /** Sa pose est écrite : ce qui s'y ajoute, os par os. */
  protected completer(_vue: Vue, _dt: number): void {}

  /** Tout son corps tourne encore, d'un bloc, autour de son centre. */
  protected coucher(_tour: THREE.Quaternion, _vue: Vue, _dt: number): void {}

  /** Quelque chose le porte en l'air, sur cette pente, en radians : il s'y tient comme au sol. Null : rien. */
  protected porteSur(_vue: Vue): number | null {
    return null
  }

  // Ce dont un perso peut se servir dans `choisir`.

  /** Il fait ce geste, d'un bout à l'autre. `place` : où il en est, de 0 à 1. */
  protected faire(nom: string, place: number): void {
    const piste = this.piste(nom)
    piste.but = 1
    piste.place = place
    this.laisserLaCourse(0.6)
  }

  /** Il tient cette pose, qui tourne en boucle. `phase` : le pied dont il repartira. */
  protected tenir(nom: string, phase: number, dt: number): void {
    const piste = this.piste(nom)
    piste.but = 1
    piste.boucler(dt)
    this.laisserLaCourse(phase)
  }

  /** Il ne court plus, et ne finira ni son saut ni sa réception. */
  private laisserLaCourse(phase: number): void {
    this.vole = false
    this.phase = phase
    this.depuisReception = this.depuisDemiTour = this.depuisBas = this.depuisFigure = Infinity
  }

  /** Le parkour a choisi la pose : la course reprendra du pied sur lequel il retombe. */
  private suivreLeParkour(): void {
    const { retombe, piedPose } = this.parkour
    this.vole = false
    this.depuisReception = this.depuisDemiTour = this.depuisBas = Infinity
    this.pose = piedPose
    this.saut = retombe === 'G' ? 'Saut en course (miroir)' : 'Saut en course'
    this.phase = retombe === 'G' ? 0.14 : 0.64
  }

  /** Autour d'une barre, le corps tourne d'un bloc. Contre un mur, il s'en rapproche. */
  protected basculer(vue: Vue, dt: number): void {
    const { bascule, versLaGauche } = this.parkour
    const { quaternion, position } = this.bascule
    // Tout tourne autour du milieu de son corps, qui reste où il est.
    quaternion.setFromAxisAngle(A_GAUCHE, bascule)
    this.coucher(quaternion, vue, dt)
    position.set(0, -CENTRE, 0).applyQuaternion(quaternion)
    position.y += CENTRE
    this.inclinaison.position.x = lisser(this.inclinaison.position.x, versLaGauche, 12, dt)
  }

  /** La vitesse à laquelle cette allure se voit seule, chez ce perso. */
  private seule(i: number): number | undefined {
    const allure = ALLURES[i]
    return allure && (this.infos[allure.nom]!.seule ?? allure.vitesse)
  }

  /** Celle à partir de laquelle elle se voit déjà seule. */
  private seuleDes(i: number): number | undefined {
    const allure = ALLURES[i]
    return allure && (this.infos[allure.nom]!.seuleDes ?? this.seule(i))
  }

  protected courir(vue: Vue, reglages: Reglages, dt: number): void {
    const { vitesse } = vue
    const demiTour = vue.mouvement === 'demi-tour'
    this.vole = false
    if (demiTour) this.depuisDemiTour = 0
    else {
      if (this.depuisDemiTour === 0) this.phase = POUSSEE
      this.depuisDemiTour += dt
    }
    // Après un demi-tour, il se jette dans la course sans repasser par la marche.
    const relance = palier(0.3, 0.15, this.depuisDemiTour) * vue.force
    const allure = Math.max(vitesse, relance * this.seule(2)!, this.allureVisee(vue, dt))

    // Un mélange des deux allures voisines, les pieds en rythme.
    let cadence = 0
    ALLURES.forEach(({ nom }, i) => {
      // Une allure peut se voir seule de telle à telle vitesse : on ne mélange que ce qui se ressemble.
      const [avant, ici, fin, apres] = [this.seule(i - 1), this.seuleDes(i)!, this.seule(i)!, this.seuleDes(i + 1)]
      const piste = this.piste(nom)
      if (allure < ici) piste.but = avant === undefined ? 1 : borner((allure - avant) / (ici - avant), 0, 1)
      else piste.but = apres === undefined ? 1 : borner((apres - allure) / (apres - fin), 0, 1)
      if (nom === 'Repos') return
      // Ses jambes suivent sa vitesse, jusqu'à une cadence limite : au-delà, ses bonds s'allongent.
      cadence += (piste.but * borner(vitesse / this.infos[nom]!.vitesse, this.plancher(nom), reglages.perso.cadence)) / piste.duree
    })
    const avant = this.phase
    this.phase = (avant + cadence * this.rythme(cadence, vue, dt) * dt) % 1
    this.pose = Math.floor(avant * 2) !== Math.floor(this.phase * 2) && vue.force > 0
    for (const nom of ['Marche', 'Course', 'Sprint']) this.piste(nom).place = (this.phase + this.decalage(nom)) % 1
    this.piste('Repos').boucler(dt)

    this.freiner(vue, dt)

    this.attendre(vue, dt)
    this.seRelever(vue, dt)
    this.sortirDuBas(vue, dt)
  }

  /** De combien cette allure est en avance sur sa foulée, de 0 à 1. */
  protected decalage(_nom: string): number {
    return 0
  }

  /** La cadence la plus lente de cette allure : plus bas, elle paraîtrait au ralenti. */
  protected plancher(_nom: string): number {
    return 0
  }

  /** L'allure où il va : un perso peut entrer dans sa course sans passer par la marche. En m/s. */
  protected allureVisee(_vue: Vue, _dt: number): number {
    return 0
  }

  /** De combien presser ou retenir sa foulée à ce moment-là. `cadence` : en foulées par seconde. */
  protected rythme(_cadence: number, _vue: Vue, _dt: number): number {
    return 1
  }

  /** Il freine : le corps en arrière, tant qu'il glisse encore. */
  protected freiner({ mouvement, force, vitesse }: Vue, dt: number): void {
    if (mouvement === 'demi-tour') this.animations.remplacer('Frein', 1)
    else if (force === 0) this.animations.remplacer('Frein', palier(0.4, 2, vitesse))
    this.piste('Frein').boucler(dt)
  }

  protected arrete({ mouvement, auSol, vitesse, force }: Vue): boolean {
    return mouvement === 'course' && auSol && vitesse < 0.5 && force === 0
  }

  /** Assis au ras du sol, une jambe devant. */
  private glisser(dt: number): void {
    const piste = this.piste('Glissade')
    piste.but = 1
    piste.boucler(dt)
    this.resterBas(ROULADE.accroupi)
  }

  /** Il passe sur le dos et retombe sur ses pieds, un peu avant que le jeu ne le remette à courir. */
  private rouler(reglages: Reglages, dt: number): void {
    const { contact, pieds } = ROULADE
    const piste = this.piste('Roulade')
    piste.but = 1
    this.resterBas(Math.min(pieds, piste.place + ((pieds - contact) * dt) / (reglages.glisse.dureeRoulade * TOUR)))
  }

  /** Il plie les jambes dès l'appui, puis se tasse à mesure que sa force monte. Une fois prêt, il tremble (voir `pret`). */
  private seRamasser(vue: Vue, dt: number): void {
    this.vole = false
    this.saut = 'Saut'
    const piste = this.piste('Saut')
    if (!this.ramasse) {
      piste.place = RAMASSE.debut
      this.vitesseTasse += 1.6
    }
    piste.but = 1
    piste.place = approcher(piste.place, melanger(RAMASSE.pret, RAMASSE.fin, palier(0, 0.8, vue.charge)), 0.9 * dt)
  }

  /** Prêt à se relever, pied gauche devant. `place` : d'où il repartira dans l'animation de la roulade. */
  private resterBas(place: number): void {
    this.vole = false
    this.depuisBas = 0
    this.phase = 0
    this.piste('Roulade').place = place
  }

  /** Il se relève en poussant sur ses jambes, déjà dans sa foulée. */
  private sortirDuBas(vue: Vue, dt: number): void {
    this.depuisBas += dt
    if (this.depuisBas > 0.35) return
    const piste = this.piste('Roulade')
    if (piste.place < ROULADE.accroupi) {
      // Après une roulade, son élan le remet debout d'un coup. S'il s'arrête là, il prend son temps.
      this.animations.remplacer('Roulade', palier(vue.force > 0 ? 0.1 : 0.32, 0, this.depuisBas))
      return
    }
    piste.place = Math.min(ROULADE.depart, piste.place + (1.2 * dt) / piste.duree)
    this.animations.remplacer('Roulade', palier(0.18, 0.04, this.depuisBas))
  }

  /** Au bout d'un moment sans bouger, il s'impatiente, puis se remet au repos. */
  protected attendre(_vue: Vue, _dt: number): void {
    if (this.immobile < PATIENCE) return
    const attente = this.piste('Attente')
    const depuis = (this.immobile - PATIENCE) % (PATIENCE + attente.duree)
    if (depuis > attente.duree) return
    attente.place = depuis / attente.duree
    this.animations.remplacer('Attente', 1)
  }

  /** La réception prolonge le saut : il plie les jambes, puis repart. */
  protected seRelever(vue: Vue, dt: number): void {
    if (this.depuisReception > 0.6) return
    const piste = this.piste(this.saut)
    const enCourse = vue.vitesse > SAUT_COURU || vue.force > 0
    piste.place = Math.min(SAUTS[this.saut].fin, piste.place + (dt * (enCourse ? 1.25 : 1)) / piste.duree)
    // En courant, la course reprend presque tout de suite. À l'arrêt, il finit son geste.
    this.animations.remplacer(this.saut, enCourse ? palier(0.16, 0.03, this.depuisReception) : palier(0.42, 0.28, this.depuisReception))
  }

  /** `depart` : où commencer entre l'envol (0) et le sommet (1). */
  private quitterLeSol(vue: Vue, depart: number): void {
    this.vole = true
    this.depuisReception = this.depuisDemiTour = this.depuisBas = this.depuisFigure = Infinity
    if (vue.vitesse < SAUT_COURU || this.ramasse) this.saut = 'Saut'
    // Il part du pied qui touche le sol à ce moment-là.
    else this.saut = this.phase < 0.42 || this.phase > 0.92 ? 'Saut en course' : 'Saut en course (miroir)'
    const { envol, sommet } = SAUTS[this.saut]
    this.piste(this.saut).place = melanger(envol, sommet, depart)
    // Un saut se voit tout de suite, même avec un fondu long : chaque os y part avec l'élan qu'il avait.
    this.animations.couper(DECOLLE)
  }

  private voler(vue: Vue, reglages: Reglages, dt: number): void {
    if (!this.vole) this.quitterLeSol(vue, 0.7)
    const { envol, sommet, descente, touche } = SAUTS[this.saut]
    const piste = this.piste(this.saut)

    // La pose suit la vitesse verticale : groupé au sommet, puis les jambes tendues vers le sol.
    const elan = vue.vy / Math.max(1, reglages.saut.impulsion)
    const pose = elan > 0 ? melanger(sommet, envol + 0.05, Math.min(1, elan)) : melanger(sommet, descente, Math.min(1, -elan))
    const prepare = palier(PREPARATION, 0.02, vue.avantLeSol)
    // Elle ne revient jamais en arrière et ne saute aucune image.
    piste.place = approcher(piste.place, Math.max(piste.place, melanger(pose, touche, prepare)), VITE * dt)

    // Une longue chute a sa propre pose, les bras pliés près du corps.
    const longue = palier(9.5, 15, -vue.vy) * (1 - prepare)
    piste.but = 1 - longue
    this.piste('Chute').but = longue
    this.piste('Chute').boucler(dt)
    this.parkour.voler(vue, dt, (1 - longue) * (1 - prepare))
    this.tourner(dt)

    // S'il va rouler, il se jette en avant, les mains devant.
    if (vue.vaRouler) {
      this.piste('Roulade').place = melanger(ROULADE.plongeon, ROULADE.contact, palier(PLONGEON * 0.6, 0, vue.avantLeSol))
      this.animations.remplacer('Roulade', palier(PLONGEON, PLONGEON * 0.5, vue.avantLeSol))
    }
  }

  /** Tout droit, un salto. S'il change de direction, une vrille du même côté. `tour` : positif vers sa gauche. */
  private commencerUneFigure(vue: Vue, tour: number): void {
    if (Math.abs(tour) > VIRAGE) this.figure = tour > 0 ? 'Vrille' : 'Vrille (miroir)'
    else this.figure = vue.vitesse < SUR_PLACE ? 'Salto arriere' : 'Salto'
    this.depuisFigure = 0
  }

  private tourner(dt: number): void {
    const fait = this.depuisFigure / TOUR_COMPLET
    if (fait > 1.08) return
    const { debut, fin } = FIGURES[this.figure]
    this.piste(this.figure).place = melanger(debut, fin, Math.min(1, fait))
    this.animations.remplacer(this.figure, palier(1.08, 0.78, fait))
    this.depuisFigure += dt
  }

  /** Il penche du côté où il accélère, au départ, au freinage et dans les virages, et il regarde où il va. */
  private pencher(vue: Vue, reglages: Reglages, dt: number): void {
    if (dt <= 0) return
    const { penche, buste } = reglages.perso
    const tour = angleCourt(vue.cap - this.avantCap)
    const cap = vue.cap - tour / 2
    const ax = (vue.vx - this.avantVx) / dt
    const az = (vue.vz - this.avantVz) / dt
    const devant = borner(ax * Math.sin(cap) + az * Math.cos(cap), -45, 45)
    const cote = borner(ax * Math.cos(cap) - az * Math.sin(cap), -100, 100)
    this.avantCap = vue.cap
    this.avantVx = vue.vx
    this.avantVz = vue.vz

    // Presque à l'arrêt, il ne prend pas de virage : il pivote, et reste penché du même côté de la ville.
    const enVirage = palier(1.5, 4, vue.vitesse)
    const pivot = tour * (1 - enVirage)
    const { tangage, roulis } = this
    this.tangage = tangage * Math.cos(pivot) + roulis * Math.sin(pivot)
    this.roulis = roulis * Math.cos(pivot) - tangage * Math.sin(pivot)

    this.cote = lisser(this.cote, cote * enVirage, 11, dt)
    const portee = this.porteSur(vue)
    const versLeCote = Math.atan(this.cote * 0.0087) * (vue.auSol || portee !== null ? 1 : 0.55)
    const libre = 1 - this.tenu
    this.roulis = lisser(this.roulis, borner(versLeCote, -0.62, 0.62) * penche * libre, 13, dt)
    const pente = Math.atan(vue.montee)
    let versLavant = 0
    // Au ras du sol, il épouse la pente. Debout, il se penche dedans.
    if (portee !== null) versLavant = -portee
    else if (vue.bas > 0) versLavant = -pente
    else if (vue.auSol) versLavant = borner(devant * 0.0072, -0.3, 0.3) * buste + pente * 0.35
    this.tangage = lisser(this.tangage, versLavant, devant > 0 ? 16 : 9, dt)
    this.inclinaison.rotation.set(this.tangage, 0, -this.roulis)

    // Sa tête part avant le corps : dans le virage, ou derrière lui avant un demi-tour.
    const envie = vue.mouvement === 'demi-tour' ? angleCourt(vue.demande - vue.cap) : (tour / dt) * 0.1 * enVirage
    this.coup = lisser(this.coup, borner(envie, -1.4, 1.4) * libre, 11, dt)
    for (const { os, part } of this.regard) os.rotateY(borner(this.coup, -0.75, 0.75) * part)
  }

  /** Un ressort qui rebondit un peu : il s'étire au saut et se tasse à la réception. Il se comprime avant un super saut. */
  private tasser(vue: Vue, reglages: Reglages, dt: number): void {
    const repos = vue.mouvement === 'accroupi' ? this.compression * vue.charge : 0
    const etapes = Math.max(1, Math.ceil(dt * 240))
    for (let i = 0; i < etapes; i++) {
      this.vitesseTasse += (520 * (repos - this.tasse) - 26 * this.vitesseTasse) * (dt / etapes)
      this.tasse += this.vitesseTasse * (dt / etapes)
    }
    const force = borner(this.tasse * reglages.perso.souplesse, -0.25, 0.4)
    const large = 1 / Math.sqrt(1 - force)
    this.corps.scale.set(large, 1 - force, large)
  }

  protected piste(nom: string): Piste {
    return this.animations.piste(nom)
  }
}

const A_GAUCHE = new THREE.Vector3(1, 0, 0)
