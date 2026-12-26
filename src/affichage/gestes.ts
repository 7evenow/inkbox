import * as THREE from 'three'
import { angleCourt, approcher, borner, lisser, melanger, palier } from '../commun/maths'
import { Epaules } from '../persos/premier/affichage/epaules'
import { Posture } from '../persos/premier/affichage/posture'
import { RETENU } from '../persos/premier/simulation/combat/combat'
import { COUPS, type NomDeCoup } from '../persos/premier/simulation/combat/coups'
import { TOUS_AU_FOUET } from '../persos/premier/simulation/combat/coups-au-fouet'
import { TOUS_ELANCES } from '../persos/premier/simulation/combat/coups-elances'
import { TOUS_DE_LA_FLAQUE } from '../persos/premier/simulation/combat/coups-flaque'
import { TOUS_A_LA_LAME, TOUS_AUX_TENTACULES } from '../persos/premier/simulation/combat/coups-formes'
import { CHARGES } from '../persos/premier/simulation/combat/coups-lourds'
import { SONNE } from '../persos/premier/simulation/combat/encaisser'
import type { GenreDEsquive } from '../persos/premier/simulation/combat/esquive'
import { SCENES } from '../persos/premier/simulation/combat/finisher'
import type { Forme } from '../persos/premier/simulation/combat/formes'
import { TOUTES_LES_RIPOSTES } from '../persos/premier/simulation/combat/ripostes'
import type { Evenement } from '../persos/premier/simulation/evenements'
import type { Reglages } from '../reglages'
import { CENTRE } from '../simulation/mouvements/barre'
import { Animations, Calque, cote, type Piste } from './animations'
import { DU_PARKOUR, GestesDeParkour } from './gestes-parkour'
import { Mains } from './mains'
import type { InfosGeste, Perso } from './perso'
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
const SAUTS = {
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
/** Couché par une scène de finisher, il se redresse à cette vivacité. */
const SE_RELEVE = 16
/** Un changement de direction plus grand que ça, en radians, se fait en vrille. À l'arrêt, il part en arrière. */
const VIRAGE = 0.9
const SUR_PLACE = 1.5

/**
 * Les moments clés de la roulade : il plonge, ses mains touchent, ses pieds se posent devant lui et la course le reprend.
 * La fin sert à sortir d'une glissade : il est accroupi, puis il repart, le pied gauche devant.
 */
const ROULADE = { plongeon: 0.2, contact: 0.38, pieds: 0.745, accroupi: 0.84, depart: 1 }
/** Part de la roulade où il tourne. Le reste du temps, il est déjà en train de repartir. */
const TOUR = 0.8
/** Dans l'animation du saut sur place : il commence à plier les jambes, il est prêt à bondir, il est ramassé au plus bas. */
const RAMASSE = { debut: 0.09, pret: 0.15, fin: 0.2 }
/** De combien il se comprime, sa force au maximum. */
const COMPRESSION = 0.17
/** De combien il s'étire en quittant le sol. */
const ETIREMENT = { simple: 1.9, super: 3.4 } as const

/** Dans l'animation du dash : le moment où il est à plat. Et le temps qu'il met à se redresser en sortant, en secondes. */
const DASH = { plat: 0.5, duree: 0.24 }
/** La course d'encre : ses jambes vont plus vite. */
const EN_ENCRE = { nom: 'Course encre', cadence: 1.45 }
/** Sur son rail d'encre, il se tient de profil comme sur une planche, une main tendue vers l'encre, et se penche dans les virages. */
const SUR_LE_RAIL = 'Rail'
/** Il plane couché en avant, un genou ramené, les bras en arrière : ses mains poussent l'encre. */
const EN_PLANANT = 'Planer'
/** Il change de geste de combat d'un coup, mais son corps garde son élan : le temps de s'y fondre, puis de se remettre à courir, en secondes. Le coude part déjà retourné, sans fondu. */
const [FONDU_DE_COUP, RETOUR_AU_CALME, SANS_FONDU] = [0.1, 0.2, 0]
/** Il se jette vers sa cible, puis se redresse pour frapper : ce fondu-là, en secondes. */
const SE_REDRESSE = 0.045
/** Ses esquives, l'ordinaire et la parfaite : l'animation part à sa gauche. Et le geste quand un coup le touche. */
const ESQUIVES: Record<GenreDEsquive, readonly [string, string]> = {
  cote: ['Esquive', 'Parfaite'],
  arriere: ['Esquive arriere', 'Parfaite arriere'],
  avant: ['Esquive avant', 'Parfaite avant'],
}
const quelleEsquive = ({ genre, miroir, parfaite }: Vue['esquive']): string => cote(ESQUIVES[genre][parfaite ? 1 : 0], miroir)
const TOUCHE = 'Encaisse'
/** Il dévie un coup, avec ce qu'il a en main : à chaque riposte sa façon de l'armer. */
const CONTRES: Partial<Record<NomDeCoup, string>> = {
  'Riposte coude': 'Contre poing',
  'Riposte paumes': 'Contre poing voltige',
  'Riposte helice': 'Contre poing helices',
  'Riposte epaule': 'Contre lame',
  'Riposte croissant': 'Contre lame lune',
  'Riposte cercle': 'Contre lame iai',
  'Riposte belier': 'Contre tentacules',
  'Riposte arrache': 'Contre tentacules etau',
  'Riposte ras': 'Contre tentacules corolle',
}
/** Il se couvre, puis arrête un coup, en ce temps-là, en secondes. */
const GARDES: Readonly<Record<Forme, readonly [tient: string, bloque: string]>> = {
  normale: ['Garde haute poing', 'Bloque poing'],
  lame: ['Garde haute lame', 'Bloque lame'],
  tentacules: ['Garde haute tentacules', 'Bloque tentacules'],
}
const BLOQUE = 0.36
/** Les mouvements du combat : l'animation y fait tout, son élan ne le penche pas. */
const EN_COMBAT = ['coup', 'lasso', 'écrasement', 'finisher', 'esquive', 'contre', 'garde', 'encaisser']
/** Tous ses gestes dans les scènes de finisher. */
const EN_SCENE = Object.values(SCENES).flat().flatMap(({ elan, moi }) => [elan.geste, ...moi.gestes].map(([, nom]) => nom))
/** Il lui reste ce chemin jusqu'à sa cible : il se jette d'abord vers elle à plat, comme pour un dash. En mètres. Sauf si ce coup est déjà un bond. */
const [PRES, LOIN] = [1.5, 3.5]
const BONDS: readonly string[] = ['Lame guillotine', 'Fronde', ...TOUS_ELANCES.map(({ nom }) => nom)]
/** Ce que fait son corps dans chaque forme : quand elle pousse, à l'arrêt, puis en courant, où seuls ses bras changent. */
const FORMES: Partial<Record<Forme, { pousse: string; garde: string; enCourse: string; bras: readonly ('G' | 'D')[] }>> = {
  lame: { pousse: 'Lame pousse', garde: 'Garde lame', enCourse: 'Lame en course', bras: ['D'] },
  tentacules: { pousse: 'Tentacules poussent', garde: 'Garde tentacules', enCourse: 'Tentacules en course', bras: ['G', 'D'] },
}
/** Les os d'un bras, de l'épaule au bout des doigts. */
const BRAS = /^(epaule|bras|avantbras|main|doigts|bouts|pouce)(?=[GD]$)/
/** Ses bras prennent cette pose, puis la quittent, à cette vivacité. */
const CHANGE_DE_BRAS = 14
/** Après un coup, à l'arrêt, il reste en garde ce temps-là, puis se détend. En secondes. */
const [EN_GARDE, SE_DETEND] = [1.8, 2.5]
/** Au-dessus de cette vitesse, il saute d'un pied sur l'autre. En dessous, à pieds joints. */
const SAUT_COURU = 3
/** Temps avant de toucher le sol auquel il tend les jambes, ou plonge s'il va rouler. */
const PREPARATION = 0.13
const PLONGEON = 0.2
/** Sans bouger pendant ce temps, il s'impatiente. */
const PATIENCE = 6
/** Il repart d'un demi-tour en poussant sur le pied qui freinait : le gauche, à ce moment de la foulée. */
const POUSSEE = 0.2

/**
 * Anime le perso à partir de ce que fait le jeu, sans jamais le modifier.
 * Les animations du modèle donnent la pose ; des ressorts ajoutent l'inclinaison, l'écrasement et le regard.
 */
export class Gestes {
  private readonly animations: Animations
  private readonly parkour: GestesDeParkour
  private readonly mains: Mains
  private readonly posture = new Posture()
  private readonly infos: Record<string, InfosGeste>
  private readonly bascule = new THREE.Group()
  private readonly inclinaison = new THREE.Group()
  private readonly corps = new THREE.Group()
  private readonly regard: { os: THREE.Object3D; part: number }[]

  /** Où en sont ses pas, de 0 à 1 : le pied gauche touche à 0, le droit à 0,5. */
  private phase = 0
  private pose = false
  private saut: NomDeSaut = 'Saut'
  private vole = false
  private figure: NomDeFigure = 'Salto'
  /** Temps depuis le début de sa figure. */
  private depuisFigure = Infinity
  private depuisReception = Infinity
  private depuisDemiTour = Infinity
  /** Temps depuis la sortie d'un dash. */
  private depuisDash = Infinity
  /** Temps depuis son dernier coup, et s'il vient d'en lancer un autre. */
  private depuisCoup = Infinity
  private nouveauCoup = false
  private avantMouvement = ''
  /** Temps depuis la fin d'une glissade ou d'une roulade. */
  private depuisBas = Infinity
  private ramasse = false
  /** Il vient de toucher le sol, et la roulade commence au pas suivant. */
  private vaRouler = false
  private immobile = 0
  /** De combien il s'enfonce dans la flaque de ses jambes, en mètres, et de 0 à 1 à quel point elles manquent. */
  private enfonce = 0
  private brisees = 0
  /** Le pied droit devant, sur le rail : il change à chaque fois. */
  private droitier = false
  /** Le côté où sa tête part quand un coup le touche : il change à chaque fois. */
  private sonne = false
  /** Temps passé accroupi, sa force au maximum. */
  private pret = 0
  /** De 0 à 1 : il tient une prise ou suit un mur, son élan ne le penche plus. */
  private tenu = 0

  /** Sa forme pousse, à l'arrêt : l'animation, et où elle en est. */
  private pousse: { nom: string; place: number } | null = null
  /** Ses bras en courant, dans chaque forme : leur animation, où elle en est, et sa part. */
  private readonly calques: { forme: string; bras: readonly ('G' | 'D')[]; calque: Calque; place: number; part: number }[]
  private readonly epaules: Epaules
  private occupees = false
  private geste = { nom: 'Repos', place: 0 }

  /** De combien il penche, à sa gauche et vers l'avant. */
  private roulis = 0
  private tangage = 0
  private cote = 0
  /** De combien il tourne la tête, à sa gauche. */
  private coup = 0
  private avantCap = 0
  private avantVx = 0
  private avantVz = 0
  /** De combien une scène le couche. */
  private readonly couche = new THREE.Euler()
  /** Écrasement : positif quand il se tasse, négatif quand il s'étire. */
  private tasse = 0
  private vitesseTasse = 0

  constructor(perso: Perso) {
    this.mains = new Mains(perso)
    // place > bascule > inclinaison > corps > modèle : chaque effet a son propre étage.
    perso.place.add(this.bascule)
    this.bascule.add(this.inclinaison)
    this.inclinaison.add(this.corps)
    this.corps.add(perso.modele)
    this.infos = perso.infos
    const noms = [...ALLURES.map((allure) => allure.nom), 'Attente', 'Frein', 'Chute', 'Glissade', 'Roulade', 'Dash', 'Garde', ...[...COUPS, ...TOUS_A_LA_LAME, ...TOUS_AUX_TENTACULES, ...TOUTES_LES_RIPOSTES, ...TOUS_AU_FOUET, ...TOUS_ELANCES, ...TOUS_DE_LA_FLAQUE].map(({ nom }) => nom), ...EN_SCENE, ...CHARGES, ...Object.values(FORMES).flatMap(({ pousse, garde }) => [pousse, garde]), ...Object.values(ESQUIVES).flat().flatMap((nom) => [nom, cote(nom, true)]), ...Object.values(CONTRES), ...Object.values(GARDES).flat(), TOUCHE, cote(TOUCHE, true), EN_PLANANT, EN_ENCRE.nom, SUR_LE_RAIL, cote(SUR_LE_RAIL, true), ...Object.keys(SAUTS), ...Object.keys(FIGURES), ...DU_PARKOUR]
    this.animations = new Animations(perso, noms, { ...SAUTS, ...FIGURES })
    this.parkour = new GestesDeParkour(this.animations, this.mains)
    this.calques = Object.entries(FORMES).map(([forme, { enCourse, bras }]) => ({ forme, bras, calque: new Calque(perso, enCourse, (os) => BRAS.test(os) && bras.some((cote) => os.endsWith(cote))), place: 0, part: 0 }))
    this.epaules = new Epaules(perso)
    this.regard = [
      { nom: 'torse', part: 0.45 },
      { nom: 'tete', part: 0.55 },
    ].map(({ nom, part }) => ({ os: perso.os(nom), part }))
  }

  /** Un saut ou une réception doit se voir dès l'image suivante. */
  reagir(evenement: Evenement, vue: Vue): void {
    this.parkour.reagir(evenement, vue, this.phase)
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
        this.piste(this.saut).place = SAUTS[this.saut].touche
        this.vaRouler = evenement.amortie
        // Le saut couru retombe sur le pied droit, son miroir sur le gauche.
        this.phase = this.saut === 'Saut en course (miroir)' ? 0.02 : 0.52
        break
      case 'obstacle':
        this.vitesseTasse += 0.8
        break
      case 'jambes brisées':
        this.vitesseTasse += 2.5
        this.phase = 0.6
        break
      case 'glissade':
        this.vitesseTasse += 1.5
        break
      case 'catapulte':
        this.vitesseTasse -= melanger(ETIREMENT.simple, 1.5 * ETIREMENT.super, evenement.force)
        this.depuisFigure = Infinity
        break
      case 'propulsion':
        this.vitesseTasse -= ETIREMENT.super
        this.depuisFigure = Infinity
        break
      case 'rail':
        if (evenement.genre === 'fin') break
        this.droitier = !this.droitier
        this.vitesseTasse += 2.2
        break
      case 'forme':
        // À l'arrêt, tout son corps s'y met. En mouvement, elle pousse sans le ralentir.
        this.pousse = evenement.forme !== 'normale' && this.arrete(vue) ? { nom: FORMES[evenement.forme]!.pousse, place: 0 } : null
        break
      case 'coup':
      case 'lâché':
      case 'esquive':
      case 'bloqué':
        this.nouveauCoup = true
        break
      case 'attaque':
        if (!evenement.touche) break
        this.sonne = !this.sonne
        this.nouveauCoup = true
        break
      case 'planer':
        if (evenement.genre === 'départ') this.vitesseTasse += 1.8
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
        this.pousse = null
        this.tasse = 0.16
        this.vitesseTasse = 0
        this.avantCap = vue.cap
        this.avantVx = this.avantVz = 0
    }
  }

  /** La main qu'il tend devant lui sur le rail. */
  get mainDevant(): 'G' | 'D' {
    return this.droitier ? 'D' : 'G'
  }

  /** Ses mains servent à autre chose : sa lame ou ses tentacules lui rendent ses bras. */
  get mainsOccupees(): boolean {
    return this.occupees
  }

  /** Le geste que suivent sa lame ou ses tentacules, et où il en est, de 0 à 1. */
  get enCours(): Readonly<{ nom: string; place: number }> {
    return this.geste
  }

  /** Vrai si un pied vient de se poser, à cette image. */
  get piedPose(): boolean {
    return this.pose
  }

  /** Ses jambes ont éclaté : il s'enfonce d'autant dans leur flaque. `part` : de 0 à 1, ce qui en manque. */
  enfoncer(profondeur: number, part: number): void {
    this.enfonce = profondeur
    this.brisees = part
  }

  avancer(vue: Vue, reglages: Reglages, dt: number): void {
    this.pose = false
    this.animations.vider()
    this.mains.liberer()
    this.depuisReception += dt
    this.immobile = vue.mouvement === 'course' && vue.vitesse < 0.1 && vue.force === 0 ? this.immobile + dt : 0
    this.pret = vue.mouvement === 'accroupi' && vue.charge >= 1 ? this.pret + dt : 0
    const enParkour = this.parkour.montrer(vue, reglages, dt)
    this.occupees = enParkour || vue.liquide || ['planer', 'rail', 'dash'].includes(vue.mouvement)
    this.geste = { nom: '', place: 0 }
    if (!this.arrete(vue)) this.pousse = null
    // Toute sa force ramassée, il tremble.
    const tremble = this.pret > 0 ? 1 : this.parkour.effort ** 2
    this.corps.position.x = Math.sin(vue.depuisDebut * 85) * 0.012 * tremble
    this.depuisDash = vue.mouvement === 'dash' ? 0 : this.depuisDash + dt
    const seBat = EN_COMBAT.includes(vue.mouvement)
    this.enchainer(vue, seBat)
    this.depuisCoup = seBat ? 0 : this.depuisCoup + dt
    if (vue.mouvement === 'dash') this.filer()
    else if (vue.mouvement === 'coup' || vue.mouvement === 'finisher') this.frapper(vue)
    else if (vue.mouvement === 'écrasement' && vue.frappe.retenu) this.tenirLeGeste(vue.frappe.retenu, vue.frappe.charge / RETENU)
    else if (vue.mouvement === 'lasso' || vue.mouvement === 'écrasement') this.tenirLeGeste(vue.frappe.nom, vue.frappe.place)
    else if (vue.mouvement === 'esquive') this.tenirLeGeste(quelleEsquive(vue.esquive), vue.placeDEsquive)
    else if (vue.mouvement === 'contre') this.tenirLeGeste(CONTRES[vue.contre.riposte!.nom]!, vue.placeDuContre)
    else if (vue.mouvement === 'garde') this.seCouvrir(vue, dt)
    else if (vue.mouvement === 'encaisser') this.tenirLeGeste(cote(TOUCHE, this.sonne), Math.min(1, vue.depuisDebut / SONNE))
    else if (enParkour) this.suivreLeParkour()
    else if (vue.mouvement === 'rail') this.tenirLaPose(cote(SUR_LE_RAIL, this.droitier), 0.6, dt)
    else if (vue.mouvement === 'planer') this.tenirLaPose(EN_PLANANT, 0.1, dt)
    else if (vue.liquide && (vue.auSol || vue.surUnMur) && vue.mouvement !== 'glissade') this.couler(vue, reglages, dt)
    else if (!vue.auSol) this.voler(vue, reglages, dt)
    else if (vue.mouvement === 'glissade') this.glisser(dt)
    else if ((vue.mouvement === 'roulade' || this.vaRouler) && this.piste('Roulade').place < ROULADE.pieds) this.rouler(reglages, dt)
    else if (vue.mouvement === 'accroupi') this.seRamasser(vue, dt)
    else this.courir(vue, reglages, dt)
    if (!enParkour) this.sortirDuDash(dt)
    this.vaRouler = false
    this.ramasse = vue.auSol && vue.mouvement === 'accroupi'
    this.tenu = lisser(this.tenu, enParkour || seBat || vue.mouvement === 'mur d’encre' ? 1 : 0, 14, dt)
    this.animations.poser(seBat ? SE_REDRESSE : reglages.perso.fondu, dt)
    this.porterSaForme(vue, seBat || this.occupees, dt)
    this.pencher(vue, reglages, dt)
    this.tasser(vue, reglages, dt)
    this.posture.avancer(vue, dt)
    this.basculer(vue, dt)
    this.bascule.parent!.updateMatrixWorld(true)
    this.mains.avancer(vue.liquide ? null : vue.murProche, dt)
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
  private basculer({ scene }: Vue, dt: number): void {
    const { bascule, versLaGauche } = this.parkour
    const { quaternion, position } = this.bascule
    // Dans une scène de finisher, elle dit de combien. Ensuite, il se redresse.
    this.couche.x = scene ? scene.penche : lisser(this.couche.x, 0, SE_RELEVE, dt)
    this.couche.z = scene ? -scene.roulis : lisser(this.couche.z, 0, SE_RELEVE, dt)
    // Tout tourne autour du milieu de son corps, qui reste où il est.
    quaternion.setFromAxisAngle(A_GAUCHE, bascule).premultiply(this.posture.tour).premultiply(COUCHE.setFromEuler(this.couche))
    position.set(0, -CENTRE, 0).applyQuaternion(quaternion).add(this.posture.place)
    position.y += CENTRE
    this.inclinaison.position.y = -this.enfonce
    this.inclinaison.position.x = lisser(this.inclinaison.position.x, versLaGauche, 12, dt)
  }

  /** En encre, il court couché sur sa vitesse, juste avant de fondre dans la masse et juste après en être sorti. */
  private couler(vue: Vue, reglages: Reglages, dt: number): void {
    const { nom, cadence } = EN_ENCRE
    const piste = this.piste(nom)
    this.vole = false
    this.depuisReception = this.depuisDemiTour = this.depuisBas = Infinity
    const rythme = Math.min(reglages.perso.cadence, Math.hypot(vue.vitesse, vue.vy) / this.infos[nom]!.vitesse)
    this.phase = (this.phase + (cadence * rythme * dt) / piste.duree) % 1
    piste.but = 1
    piste.place = this.phase
  }

  private courir(vue: Vue, reglages: Reglages, dt: number): void {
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
    const allure = Math.max(vitesse, relance * ALLURES[2].vitesse)

    // Un mélange des deux allures voisines, les pieds en rythme.
    let cadence = 0
    ALLURES.forEach(({ nom, vitesse: ici }, i) => {
      const avant = ALLURES[i - 1]?.vitesse
      const apres = ALLURES[i + 1]?.vitesse
      const piste = this.piste(nom)
      if (allure < ici) piste.but = avant === undefined ? 1 : borner((allure - avant) / (ici - avant), 0, 1)
      else piste.but = apres === undefined ? 1 : borner((apres - allure) / (apres - ici), 0, 1)
      if (nom === 'Repos') return
      // Ses jambes suivent sa vitesse, jusqu'à une cadence limite : au-delà, ses bonds s'allongent.
      cadence += (piste.but * Math.min(reglages.perso.cadence, vitesse / this.infos[nom]!.vitesse)) / piste.duree
    })
    const avant = this.phase
    this.phase = (avant + cadence * dt) % 1
    this.pose = Math.floor(avant * 2) !== Math.floor(this.phase * 2) && vue.force > 0
    for (const nom of ['Marche', 'Course', 'Sprint']) this.piste(nom).place = this.phase
    this.piste('Repos').boucler(dt)

    // Il freine : le corps en arrière, tant qu'il glisse encore.
    if (demiTour) this.animations.remplacer('Frein', 1)
    else if (vue.force === 0) this.animations.remplacer('Frein', palier(0.4, 2, vitesse))
    this.piste('Frein').boucler(dt)

    this.animations.remplacer('Garde', palier(SE_DETEND, EN_GARDE, this.depuisCoup) * palier(2.4, 0.4, vitesse))
    this.piste('Garde').boucler(dt)
    this.tenirSaForme(vue, dt)
    this.attendre(vue)
    this.seRelever(vue, dt)
    this.seRefaire()
    this.sortirDuBas(vue, dt)
  }

  private arrete({ mouvement, auSol, vitesse, force }: Vue): boolean {
    return mouvement === 'course' && auSol && vitesse < 0.5 && force === 0
  }

  /** À l'arrêt, le poids de sa lame ou de ses tentacules change toute sa posture. */
  private tenirSaForme(vue: Vue, dt: number): void {
    const forme = FORMES[vue.forme]
    if (!forme) return
    this.animations.remplacer(forme.garde, palier(2.4, 0.4, vue.vitesse))
    this.piste(forme.garde).boucler(dt)
    this.geste = { nom: forme.garde, place: this.piste(forme.garde).place }
    if (!this.pousse) return
    const piste = this.piste(this.pousse.nom)
    piste.place = this.pousse.place
    this.geste = { ...this.pousse }
    this.animations.remplacer(this.pousse.nom, 1)
    this.pousse.place += dt / piste.duree
    if (this.pousse.place >= 1) this.pousse = null
  }

  /** En mouvement, ses jambes courent, sautent ou tournent comme d'habitude : seuls ses bras portent sa forme. */
  private porterSaForme({ forme, auSol, vitesse, mouvement }: Vue, pris: boolean, dt: number): void {
    const enMouvement = auSol && mouvement === 'course' ? palier(0.4, 2.4, vitesse) : 1
    for (const calque of this.calques) {
      calque.part = lisser(calque.part, calque.forme === forme && !pris ? enMouvement : 0, CHANGE_DE_BRAS, dt)
      calque.place = (calque.place + dt / calque.calque.duree) % 1
      if (calque.part <= 0.01) continue
      calque.calque.poser(calque.place, calque.part)
      this.epaules.retenir(calque.bras, calque.part)
    }
  }

  /** Un geste de combat en remplace un autre, ou il se remet à courir : le nouveau commence tout de suite, porté par l'élan de l'ancien. */
  private enchainer({ mouvement, frappe }: Vue, seBat: boolean): void {
    // Un contre n'annonce rien avant d'avoir dévié le coup, et une garde avant de l'avoir arrêté.
    const nouveau = this.nouveauCoup || (['contre', 'garde'].includes(mouvement) && this.avantMouvement !== mouvement)
    this.avantMouvement = mouvement
    if (seBat && nouveau) this.animations.couper(mouvement === 'coup' && frappe.nom === 'Coude' ? SANS_FONDU : FONDU_DE_COUP)
    else if (!seBat && this.depuisCoup === 0) this.animations.couper(RETOUR_AU_CALME)
    this.nouveauCoup = false
  }

  /** Il se jette en avant, à plat, les bras derrière lui. */
  private filer(): void {
    const piste = this.piste('Dash')
    piste.but = 1
    piste.place = DASH.plat
    this.vole = false
    this.phase = 0.6
    this.depuisReception = this.depuisDemiTour = this.depuisBas = Infinity
  }

  /** Le jeu dit où en est son geste : il touche à l'image exacte où le coup porte. Tant qu'il retient un coup lourd, c'est la charge qu'on voit. */
  private frapper({ frappe: { nom, place, touche, loin, retenu, charge } }: Vue): void {
    if (retenu) return this.tenirLeGeste(retenu, charge / RETENU)
    this.tenirLeGeste(nom, place)
    if (touche || BONDS.includes(nom)) return
    this.piste('Dash').place = DASH.plat
    this.animations.remplacer('Dash', palier(PRES, LOIN, loin))
  }

  /** `place` : où en est ce geste, de 0 à 1. */
  private tenirLeGeste(nom: string, place: number): void {
    const piste = this.piste(nom)
    piste.but = 1
    piste.place = place
    this.geste = { nom, place }
    this.vole = false
    this.phase = 0.6
    this.depuisReception = this.depuisDemiTour = this.depuisBas = this.depuisFigure = Infinity
  }

  /** Il ramène ses jambes sous lui, déjà en train de courir ou de voler. */
  private sortirDuDash(dt: number): void {
    if (this.depuisDash === 0 || this.depuisDash > DASH.duree) return
    const piste = this.piste('Dash')
    piste.place = Math.min(1, piste.place + ((1 - DASH.plat) * dt) / DASH.duree)
    this.animations.remplacer('Dash', palier(DASH.duree, 0.04, this.depuisDash))
  }

  /** Les bras levés, il respire. Un coup arrêté le tasse, puis il se redresse. */
  private seCouvrir({ garde: { forme, depuisLeChoc } }: Vue, dt: number): void {
    const [tient, bloque] = GARDES[forme]
    if (depuisLeChoc < BLOQUE) return this.tenirLeGeste(bloque, depuisLeChoc / BLOQUE)
    this.tenirLaPose(tient, 0.6, dt)
    this.geste = { nom: tient, place: this.piste(tient).place }
  }

  /** Porté par son encre, sur son rail ou par ses jets, il tient la pose. `phase` : le pied dont il repartira. */
  private tenirLaPose(nom: string, phase: number, dt: number): void {
    const piste = this.piste(nom)
    piste.but = 1
    piste.boucler(dt)
    this.vole = false
    this.phase = phase
    this.depuisReception = this.depuisDemiTour = this.depuisBas = this.depuisFigure = Infinity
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
  private attendre({ forme }: Vue): void {
    if (this.immobile < PATIENCE || forme !== 'normale') return
    const attente = this.piste('Attente')
    const depuis = (this.immobile - PATIENCE) % (PATIENCE + attente.duree)
    if (depuis > attente.duree) return
    attente.place = depuis / attente.duree
    this.animations.remplacer('Attente', 1)
  }

  /** La réception prolonge le saut : il plie les jambes, puis repart. */
  private seRelever(vue: Vue, dt: number): void {
    if (this.depuisReception > 0.6) return
    const piste = this.piste(this.saut)
    const enCourse = vue.vitesse > SAUT_COURU || vue.force > 0
    piste.place = Math.min(SAUTS[this.saut].fin, piste.place + (dt * (enCourse ? 1.25 : 1)) / piste.duree)
    // En courant, la course reprend presque tout de suite. À l'arrêt, il finit son geste.
    this.animations.remplacer(this.saut, enCourse ? palier(0.16, 0.03, this.depuisReception) : palier(0.42, 0.28, this.depuisReception))
  }

  /** Sans ses jambes, il se tient ramassé, puis se déplie à mesure qu'elles reviennent. */
  private seRefaire(): void {
    if (this.brisees <= 0) return
    this.piste('Saut').place = melanger(SAUTS.Saut.fin, SAUTS.Saut.touche, this.brisees)
    this.animations.remplacer('Saut', palier(0, 0.45, this.brisees))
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
    piste.place = approcher(piste.place, Math.max(piste.place, melanger(pose, touche, prepare)), 4.5 * dt)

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
    const surLeRail = vue.mouvement === 'rail'
    const versLeCote = Math.atan(this.cote * 0.0087) * (vue.auSol || surLeRail ? 1 : 0.55)
    const libre = 1 - this.tenu
    this.roulis = lisser(this.roulis, borner(versLeCote, -0.62, 0.62) * penche * libre, 13, dt)
    const pente = Math.atan(vue.montee)
    let versLavant = 0
    // Au ras du sol, il épouse la pente. Debout, il se penche dedans.
    if (surLeRail) versLavant = -vue.rail.pente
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
    const repos = vue.mouvement === 'accroupi' ? COMPRESSION * vue.charge : 0
    const etapes = Math.max(1, Math.ceil(dt * 240))
    for (let i = 0; i < etapes; i++) {
      this.vitesseTasse += (520 * (repos - this.tasse) - 26 * this.vitesseTasse) * (dt / etapes)
      this.tasse += this.vitesseTasse * (dt / etapes)
    }
    const force = borner(this.tasse * reglages.perso.souplesse, -0.25, 0.4)
    const large = 1 / Math.sqrt(1 - force)
    this.corps.scale.set(large, 1 - force, large)
  }

  private piste(nom: string): Piste {
    return this.animations.piste(nom)
  }
}

const A_GAUCHE = new THREE.Vector3(1, 0, 0)
const COUCHE = new THREE.Quaternion()
