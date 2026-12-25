import type { Reglages } from '../reglages'
import type { Place, Ville } from '../ville/elements'
import { angleCourt, borner, enRadians } from '../commun/maths'
import { hauteurLibre } from './abords'
import { chercherQuelquUn } from './combat/attraper'
import { type Attaque, Combat } from './combat/combat'
import type { NomDeCoup } from './combat/coups'
import type { Forme } from './combat/formes'
import type { Ralenti } from './combat/partition'
import { Corps } from './corps'
import { PAS } from './horloge'
import { type Face, faceDe, memeFace } from './mouvements/au-mur'
import type { Mouvement } from './mouvements/contrat'
import { course } from './mouvements/course'
import { MOUVEMENTS } from './mouvements/table'
import { sansTrait, type Trait } from './pouvoirs/dash'
import { chercherUnBord } from './pouvoirs/bord'
import { Encre } from './pouvoirs/encre'
import { type Fouet, sansFouet } from './pouvoirs/fouet'
import { type Rail, sansRail } from './pouvoirs/rail'
import { Prises, sansAppui } from './prises'
import { Terrain } from './terrain'
import { sansTrajet, type Trajet } from './trajet'

/** Vitesse à laquelle il se tourne vers ce qu'il attrape, en radians par seconde. */
const PIVOT = 18
/** Un appui sur le dash reste valable ce temps-là, en secondes : de quoi en enchaîner deux. */
const PATIENCE = 0.2
/** Pressé un peu avant que son fouet soit prêt, il part dès qu'il l'est. */
const PRESQUE_PRET = 0.3

/** Ce que le joueur demande, quelle que soit la commande : clavier, doigts ou manette. */
export interface Ordres {
  /** Direction demandée dans la ville, de longueur 1. */
  x: number
  z: number
  /** De 0 (rien) à 1 (à fond). */
  force: number
  /** Où regarde le joueur, en radians, et de combien il lève les yeux, ou les baisse. Null : nulle part en particulier. */
  regard: number | null
  hausse: number
  sautGarde: boolean
  glisseGarde: boolean
  fouetGarde: boolean
  encreGardee: boolean
  railGarde: boolean
  frappeGardee: boolean
  armeGardee: boolean
  contreGarde: boolean
}

export type GenreDeSaut = 'simple' | 'super'
export type GenreDeGrappin = 'accrochée' | 'lâchée' | 'ratée' | 'pas prête'
export type GenreDePrise = 'mur' | 'rebord' | 'barre' | 'poteau' | 'gouttiere'

/** Ce qui vient de se passer. Les effets et le son y réagissent, sans rien changer au jeu. */
export type Evenement =
  /** `bonds` : combien de sauts il vient d'enchaîner sans attendre. */
  | { nom: 'saut'; genre: GenreDeSaut; bonds: number }
  /** `amortie` : il va rouler, le choc se sent moins. `casse` : ses jambes vont éclater. */
  | { nom: 'reception'; choc: number; amortie: boolean; casse: boolean }
  | { nom: 'glissade' }
  | { nom: 'roulade' }
  /** Tombé de trop haut, ses jambes éclatent en encre. Elles se refont ensuite. */
  | { nom: 'jambes brisées' }
  | { nom: 'obstacle'; genre: 'franchi' | 'plongeon' | 'monte' }
  | { nom: 'prise'; genre: GenreDePrise }
  /** Il saute encore, en l'air. `tour` : de combien il change de direction, en radians, positif vers sa gauche. */
  | { nom: 'second saut'; tour: number }
  /** Il repousse un mur des pieds. */
  | { nom: 'rebond' }
  /** Une barre ou un poteau le lance. */
  | { nom: 'lancer' }
  | { nom: 'dash' }
  /** Il se change en encre pour courir, puis redevient lui-même. */
  | { nom: 'course d’encre'; genre: 'départ' | 'mur' | 'envol' | 'fin' }
  /** Son fouet s'accroche à un bord, puis se détache. Ou bien il ne trouve rien à sa portée, ou il se reforme encore. */
  | { nom: 'fouet'; genre: GenreDeGrappin }
  /** Dans un combat, il en attire un : il l'arrache de là, puis l'autre arrive devant lui. Il va dans cette direction. `auSol` : ses pieds y touchent le sol. */
  | { nom: 'attiré'; genre: 'arraché' | 'arrivé'; auSol: boolean; x: number; y: number; z: number; dx: number; dz: number }
  /** E gardé : il tend encore, cran après cran. `force` : de 0 à 1. */
  | { nom: 'fouet tendu'; force: number }
  /** Son fouet l'envoie vers le bord. `force` : de 0 à 1, combien il l'a tendu en plus. `duSol` : il avait les pieds par terre. */
  | { nom: 'catapulte'; force: number; duSol: boolean }
  /** Il repart d'un bord, plus haut et plus vite. */
  | { nom: 'propulsion' }
  /** Un rail d'encre se dessine sous ses pieds, puis il le quitte. */
  | { nom: 'rail'; genre: 'départ' | 'fin' }
  /** Des jets d'encre partent de ses mains et le portent, puis s'arrêtent. */
  | { nom: 'planer'; genre: 'départ' | 'fin' }
  /** Un adversaire se prépare à frapper, puis son coup part, dans cette direction. */
  | { nom: 'menace' }
  | { nom: 'attaque'; touche: boolean; dx: number; dz: number }
  /** Il esquive. Parfaite : au dernier moment, l'autre en reste sonné, et là où son coup va passer. */
  | { nom: 'esquive'; parfaite: boolean; x: number; y: number; z: number }
  /** Il dévie le coup qui arrive, là où les deux se touchent. L'autre est dans cette direction. */
  | { nom: 'contre'; forme: Forme; x: number; y: number; z: number; dx: number; dz: number }
  /** Un coup s'arrête sur sa garde. Il allait dans cette direction. */
  | { nom: 'bloqué'; forme: Forme; dx: number; dz: number }
  /** Sa barre de finisher est pleine. Il en commence un, le combientième avec cette arme, sur celui qui est dans cette direction. Puis il est fini. */
  | { nom: 'finisher prêt' }
  | { nom: 'finisher'; forme: Forme; laquelle: number; dx: number; dz: number }
  | { nom: 'finisher fini' }
  /** Le temps ralentit un instant, comme le dit la scène. Et où est la victime. */
  | ({ nom: 'ralenti'; x: number; y: number; z: number } & Ralenti)
  /** Il en demande un, sans barre pleine ou sans personne à portée. */
  | { nom: 'finisher refusé' }
  /** Il donne un coup, puis le coup touche quelqu'un, dans cette direction. `rang` : la combientième touche d'une rafale. */
  /** `regle` : dans une scène, réglée d'avance. */
  | { nom: 'coup'; coup: NomDeCoup; regle?: true }
  | { nom: 'touché'; coup: NomDeCoup; fort: boolean; rang: number; dx: number; dz: number }
  /** L'autre a paré. `casse` : le coup gardé vient d'ouvrir sa garde. */
  | { nom: 'paré'; coup: NomDeCoup; casse: boolean; dx: number; dz: number }
  /** Son corps change : une lame, des tentacules, ou lui-même. `enFrappant` : dans le mouvement d'un coup. */
  | { nom: 'forme'; forme: Forme; enFrappant: boolean }
  /** Touche gardée : son coup lourd est chargé à fond. Puis il le lâche, à fond ou non. */
  | { nom: 'chargé' }
  | { nom: 'lâché'; coup: NomDeCoup; plein: boolean }
  /** Sa lame tombe, sans personne dessous. */
  | { nom: 'sol fendu' }
  /** Son encre s'étale au sol, autour de lui. Puis son arme en sort, sous quelqu'un. */
  | { nom: 'flaque'; x: number; y: number; z: number }
  | { nom: 'jaillit'; forme: Forme; x: number; y: number; z: number }
  /** Il plonge dans son encre au sol, puis il en sort. */
  | { nom: 'plongeon'; sort: boolean; x: number; y: number; z: number }
  /** Il s'est laissé tomber : le sol éclate sous lui, et tout le monde vole jusqu'à cette distance. */
  | { nom: 'sol écrasé'; coup: NomDeCoup; x: number; y: number; z: number; rayon: number }
  /** Ce qu'il a envoyé devant lui s'écrase contre un mur, tourné vers `nx`, `nz`. */
  | { nom: 'onde arrêtée'; x: number; y: number; z: number; nx: number; nz: number }
  /** Le coup qui l'achève, là où il touche. Tout s'arrête pendant `arret`, en secondes. `dernier` : plus personne ne tient debout. */
  | { nom: 'coup de grâce'; x: number; y: number; z: number; arret: number; dernier: boolean }
  /** Un autre mannequin est emporté : par un grand geste, ou par celui qu'il a lancé. */
  | { nom: 'mannequin heurté'; x: number; y: number; z: number; dx: number; dz: number; /** La lame l'a traversé : il ne s'ouvrira qu'après. */ net?: boolean; /** Il était sur son chemin : c'est son corps qui l'a percuté. */ percute?: true }
  /** Celui que sa lame avait traversé s'ouvre enfin. */
  | { nom: 'mannequin ouvert'; x: number; y: number; z: number }
  /** Un finisher le déchire en deux à la taille : le haut de son corps part vers là. */
  | { nom: 'mannequin déchiré'; x: number; y: number; z: number; dx: number; dz: number }
  /** Un poing géant se referme sur lui : il éclate. */
  | { nom: 'mannequin broyé'; x: number; y: number; z: number }
  /** Un poing géant l'envoie dans cette direction, comme un boulet de canon. */
  | { nom: 'mannequin envoyé'; x: number; y: number; z: number; dx: number; dz: number }
  /** Un mannequin s'écrase au sol à cette vitesse, ou contre un mur. Il est tourné vers `cap`. */
  | { nom: 'mannequin écrasé'; x: number; y: number; z: number; cap: number; mur: boolean; choc: number; sonne?: boolean }
  /** Le sol ou une prise lui a rendu de l'encre. */
  | { nom: 'encre' }
  /** Il demande un pouvoir, et n'a plus d'encre. */
  | { nom: 'à sec' }
  | { nom: 'retour' }

/** Tout l'état de la partie. Il avance seul : ni image, ni son, ni écran. */
export class Jeu {
  readonly corps = new Corps()
  readonly terrain: Terrain
  readonly prises: Prises
  readonly ordres: Ordres = { x: 0, z: 0, force: 0, regard: null, hausse: 0, sautGarde: false, glisseGarde: false, fouetGarde: false, encreGardee: false, railGarde: false, frappeGardee: false, armeGardee: false, contreGarde: false }
  temps = 0
  /** Temps depuis le début du mouvement en cours. */
  depuisDebut = 0
  /** Le mouvement d'avant. */
  precedent = ''
  /** De 0 à 1 : monte en courant, et porte la vitesse de croisière jusqu'à la vitesse lancée. */
  elan = 0
  /** Temps restant pendant lequel un appui sur Espace, ou sur Ctrl, compte encore. */
  sautDemande = 0
  glisseDemandee = 0
  /** Le dernier appui sur Espace n'a encore fait aucun saut. */
  appuiNeuf = false
  /** Le même temps pour le dash, et celui passé depuis le dernier. */
  dashDemande = 0
  depuisDash = Infinity
  /** Le même temps pour le fouet, celui passé depuis qu'il l'a mené quelque part, et celui passé depuis qu'il ne l'emporte plus. */
  fouetDemande = 0
  depuisRebord = Infinity
  depuisFouet = Infinity
  /** Le même temps pour le rail. */
  railDemande = 0
  readonly encre = new Encre()
  /** Les mannequins, et ses coups. */
  readonly combat: Combat
  /** Il court en encre. Il le reste en l'air, tant que Maj est gardé. */
  liquide = false
  /** Temps depuis qu'il a quitté un bord sans sauter. */
  tempsDepuisLeBord = Infinity
  /** Temps depuis qu'il a touché le sol, et à quelle vitesse il l'a touché. */
  depuisReception = Infinity
  choc = 0
  /** Le vol en cours, ou le dernier : sa durée, et là où il a fini de monter. */
  tempsEnLAir = 0
  sommet = 0
  /** Sauts enchaînés sans attendre au sol. */
  bonds = 0
  /** Sauts qu'il peut encore faire en l'air. */
  sautsEnLAir = 0
  /** Temps pendant lequel il peut encore planer, en secondes. */
  jets = 0
  /** De 0 à 1 : la force ramassée tant qu'Espace est gardé à l'arrêt. */
  charge = 0
  /** Ce qu'il touche ou tient, et le chemin qu'il suit au-dessus d'un obstacle. */
  readonly appui = sansAppui()
  trajet: Trajet = sansTrajet()
  /** Le chemin de son dash. */
  trait: Trait = sansTrait()
  /** Son fouet, et le bord où il l'emmène. */
  readonly fouet: Fouet = sansFouet()
  /** Le rail d'encre qu'il trace. */
  readonly rail: Rail = sansRail()
  /** Le dernier mur couru, et le dernier grimpé : il n'y retourne qu'après avoir touché autre chose. */
  murCouru: Face | null = null
  murGrimpe: Face | null = null
  /** Le dernier mur qui lui a rendu son second saut. */
  private murDuSaut: Face | null = null
  /** Il a repoussé un mur, et n'a rien touché depuis. */
  rebondit = false
  /** La dernière barre ou le dernier poteau, et depuis combien de temps il l'a lâché. */
  priseLachee: object | null = null
  depuisLacher = Infinity
  /** Temps passé sur un mur, en encre, sans rien demander. */
  sansDirection = 0
  /** Temps restant pendant lequel il file droit, sans pouvoir se diriger. */
  verrou = 0
  private verrouMin = 0
  /** Là où il réapparaît s'il tombe dans le vide. */
  private reprise: Place & { fond?: number }
  private readonly directionVerrouillee = { x: 0, z: 0 }
  private actuel: Mouvement = course
  private evenements: Evenement[] = []

  constructor(
    readonly ville: Ville,
    readonly reglages: Reglages,
  ) {
    this.terrain = new Terrain(ville.elements)
    this.prises = new Prises(ville.elements)
    this.combat = new Combat(ville.mannequins)
    this.reprise = ville.depart
    this.revenir()
  }

  get mouvement(): string {
    return this.actuel.nom
  }

  /** Un coup lui passe au travers, ou à côté. En encre, il n'a plus de corps. */
  get intouchable(): boolean {
    return this.actuel.intouchable === true || this.liquide || (this.mouvement === 'coup' && this.combat.frappe.coup.flaque === 'plonge') || this.combat.finisher.scene !== null
  }

  /** Il tient une prise, ou un pouvoir l'emporte. */
  get tient(): boolean {
    return this.actuel.tient === true
  }

  /** Vrai pendant le premier pas au sol après un vol. */
  get vientDeSeRecevoir(): boolean {
    return this.corps.auSol && this.depuisReception < 1.5 * PAS
  }

  /** De combien il est tombé depuis qu'il a fini de monter. */
  get hauteurDeChute(): number {
    return this.sommet - this.corps.y
  }

  /** Ctrl gardé : il lâche ce qu'il tient, et n'attrape plus rien. */
  get lache(): boolean {
    return this.ordres.glisseGarde
  }

  /** De 0 à 1 : son fouet se reforme, après l'avoir emporté quelque part. Sur un adversaire, il n'attend jamais. */
  get fouetReforme(): number {
    const { attente } = this.reglages.grappins
    return attente > 0 ? Math.min(1, this.depuisFouet / attente) : 1
  }

  get fouetPret(): boolean {
    return this.fouetReforme === 1
  }

  /** De combien il est au-dessus du sol. */
  hauteurDuSol(): number {
    return hauteurLibre(this.terrain, this.corps)
  }

  /** Tourne son regard vers une direction. */
  tournerVers(x: number, z: number, dt: number): void {
    const { corps } = this
    corps.cap += borner(angleCourt(Math.atan2(x, z) - corps.cap), -PIVOT * dt, PIVOT * dt)
  }

  /** Un appui sur Espace pendant un mouvement qu'on ne coupe pas : il attend la fin. */
  garderLeSaut(): void {
    if (this.sautDemande > 0) this.sautDemande = Math.max(this.sautDemande, 3 * PAS)
  }

  /** Il file droit, au moins `min` secondes. Ensuite, demander une autre direction suffit à reprendre la main. */
  verrouiller(min: number, max: number): void {
    this.verrou = max
    this.verrouMin = max - min
    this.directionVerrouillee.x = this.ordres.force > 0 ? this.ordres.x : 0
    this.directionVerrouillee.z = this.ordres.force > 0 ? this.ordres.z : 0
  }

  /** Avance d'un pas de 1/120 s. */
  pas(): void {
    const { auSol } = this.corps
    this.suivreLeVerrou()
    this.prendreLaMain()
    const suivant = this.actuel.avancer(this, PAS)
    if (suivant) this.lancer(trouver(suivant))
    if (!this.actuel.bas) this.corps.seRelever(this.terrain)
    this.suivreLEncre()
    this.suivreLeVol(auSol)
    this.laisserRevenirLEncre()
    this.combat.avancer(this, PAS)
    this.temps += PAS
    this.depuisDebut += PAS
    this.depuisReception += PAS
    this.tempsDepuisLeBord += PAS
    this.sautDemande -= PAS
    this.glisseDemandee -= PAS
    this.dashDemande -= PAS
    this.fouetDemande -= PAS
    this.railDemande -= PAS
    this.depuisRebord += PAS
    this.depuisFouet += PAS
    this.depuisDash += PAS
    this.depuisLacher += PAS
    this.suivreLaReprise()
    if (this.corps.y < (this.reprise.fond ?? this.ville.fond)) this.poser(this.reprise)
  }

  /** Direction demandée. Une longueur sous 0,05 ne compte pas, au-dessus de 1 elle compte pour 1. */
  diriger(x: number, z: number): void {
    const longueur = Math.hypot(x, z)
    if (longueur < 0.05) {
      this.ordres.force = 0
      return
    }
    this.ordres.x = x / longueur
    this.ordres.z = z / longueur
    this.ordres.force = Math.min(1, longueur)
  }

  /** Où regarde le joueur. `hausse` : 0 droit devant, positif vers le haut. En radians. */
  regarder(direction: number, hausse: number): void {
    this.ordres.regard = direction
    this.ordres.hausse = hausse
  }

  /** Un appui sur Espace : il reste valable un court instant, le temps de toucher le sol. */
  demanderSaut(): void {
    this.appuiNeuf = true
    this.sautDemande = Math.max(PAS, this.reglages.saut.tolAvant)
  }

  /** Un appui sur Ctrl : il reste valable un court instant, lui aussi. Garde tenue, dans son encre au sol, il y plonge. */
  demanderGlisse(): void {
    if (this.combat.demanderPlongeon(this)) return
    this.glisseDemandee = Math.max(PAS, this.reglages.glisse.tolerance)
  }

  /** Un appui sur le dash : il attend un instant, lui aussi. Il part tout de suite, sauf s'il en finit un autre. */
  demanderDash(): void {
    this.dashDemande = PATIENCE
    if (this.encre.gouttes < 1) this.signaler({ nom: 'à sec' })
  }

  /** Un appui sur le fouet : il part vers le bord que regarde le joueur, s'il y en a un. */
  demanderFouet(): void {
    this.fouetDemande = PATIENCE
    if (chercherQuelquUn(this) !== null) return
    const reste = (1 - this.fouetReforme) * this.reglages.grappins.attente
    if (reste > PRESQUE_PRET) this.signaler({ nom: 'fouet', genre: 'pas prête' })
    else if (chercherUnBord(this) === null) this.signaler({ nom: 'fouet', genre: 'ratée' })
    else this.fouetDemande += reste
  }

  /** Un appui pour frapper : il attend la fin du coup en cours. Rapide et gardé, il envoie en l'air. Avec l'arme et gardé, c'est un coup lourd. */
  demanderFrappe(attaque: Attaque = 'rapide'): void {
    this.combat.demander(this, attaque)
  }

  /** Un appui sur la touche du contre : pile dans le jaune, il dévie le coup. Sinon, il se couvre, tant qu'elle est gardée. */
  demanderContre(): void {
    this.combat.demanderContre(this)
  }

  /** Un appui pour un finisher. Faux s'il n'a pas pu partir : la touche garde alors son autre rôle. */
  demanderFinisher(): boolean {
    if (!this.combat.finisher.commencer(this)) return false
    this.lancer(trouver('finisher'))
    return true
  }

  /** Un appui pour changer d'arme : l'autre sort aussitôt, ou dès la fin du coup en cours. */
  changerDArme(): void {
    this.combat.formes.changer()
  }

  /** Un coup le touche, dans cette direction : il lui fait face, et recule. */
  encaisser(dx: number, dz: number): void {
    this.corps.cap = Math.atan2(-dx, -dz)
    this.lancer(trouver('encaisser'))
  }

  /** Un appui sur le rail : il part tout de suite, là où regarde le joueur, et dure tant que la touche est gardée. */
  demanderRail(): void {
    this.railDemande = PATIENCE
    if (this.encre.gouttes < 1) this.signaler({ nom: 'à sec' })
  }

  /** Il peut à nouveau sauter en l'air et planer : les deux reviennent toujours ensemble. */
  rendreLesSauts(): void {
    this.sautsEnLAir = this.reglages.saut.enLAir
    this.jets = this.reglages.planer.duree
  }

  /** Remet le perso au départ, ou à celui du terrain où il est. */
  revenir(): void {
    this.reprise = this.ville.departs?.find(({ audela }) => this.corps.z > audela) ?? this.ville.depart
    this.combat.revenir()
    this.poser(this.reprise)
  }

  signaler(evenement: Evenement): void {
    this.evenements.push(evenement)
  }

  /** Donne les événements arrivés depuis la dernière fois, puis les oublie. */
  relever(): readonly Evenement[] {
    const nouveaux = this.evenements
    if (nouveaux.length > 0) this.evenements = []
    return nouveaux
  }

  /** Le pose à l'arrêt quelque part, comme neuf. */
  private poser({ x, y, z, cap }: Place): void {
    this.corps.placer(x, y, z, enRadians(cap))
    this.elan = this.charge = this.bonds = 0
    this.sautDemande = this.glisseDemandee = this.dashDemande = this.fouetDemande = this.railDemande = 0
    this.encre.remplir(this.reglages.pouvoirs.gouttes)
    this.appuiNeuf = false
    this.tempsEnLAir = 0
    this.sommet = y
    this.tempsDepuisLeBord = this.depuisReception = this.depuisLacher = this.depuisDash = this.depuisRebord = this.depuisFouet = Infinity
    this.priseLachee = null
    this.verrou = 0
    this.liquide = false
    this.toucherLeSol()
    this.lancer(course)
    this.signaler({ nom: 'retour' })
  }

  /** Debout près d'une reprise, il la garde pour sa prochaine chute. */
  private suivreLaReprise(): void {
    const { x, y, z, auSol } = this.corps
    if (!auSol) return
    for (const reprise of this.ville.reprises ?? []) {
      if (Math.abs(y - reprise.y) < 1.5 && Math.hypot(x - reprise.x, z - reprise.z) < reprise.rayon) this.reprise = reprise
    }
  }

  /** `partaitDuSol` : il touchait le sol au début de ce pas. */
  private suivreLeVol(partaitDuSol: boolean): void {
    const { auSol, y } = this.corps
    if (auSol) return this.toucherLeSol()
    if (partaitDuSol || this.actuel.tient) {
      this.tempsEnLAir = 0
      this.sommet = y
    }
    this.tempsEnLAir += PAS
    // Dès qu'il remonte, l'ancienne chute est oubliée.
    if (this.corps.vy > 0 || y > this.sommet) this.sommet = y
  }

  /** Les pieds au sol, il retrouve son second saut et ses jets, et tous les murs lui servent à nouveau. */
  private toucherLeSol(): void {
    this.rendreLesSauts()
    this.murCouru = this.murGrimpe = this.murDuSaut = null
    this.rebondit = false
    this.encre.toucherLeSol()
  }

  /** Il se change en encre en courant, et redevient lui-même dès que Maj est lâché, ou quand il s'arrête au sol. */
  private suivreLEncre(): void {
    const liquide = this.ordres.encreGardee && !this.actuel.sec && (this.actuel.encre === true || (this.liquide && !(this.corps.auSol && this.ordres.force === 0)))
    if (liquide === this.liquide) return
    this.liquide = liquide
    this.signaler({ nom: 'course d’encre', genre: liquide ? 'départ' : 'fin' })
  }

  private suivreLeVerrou(): void {
    if (this.verrou <= 0) return
    this.verrou -= PAS
    const { x, z, force } = this.ordres
    const garde = force === 0 || x * this.directionVerrouillee.x + z * this.directionVerrouillee.z > 0.7
    if (this.verrou <= this.verrouMin && !garde) this.verrou = 0
  }

  /** Un mouvement plus haut dans la table peut interrompre celui en cours. S'il tient quelque chose, seul un pouvoir le peut. */
  private prendreLaMain(): void {
    if (this.combat.finisher.scene) return
    for (const mouvement of MOUVEMENTS) {
      if (mouvement === this.actuel || (this.actuel.tient && !mouvement.coupe)) return
      if (mouvement.peutCommencer(this)) return this.lancer(mouvement)
    }
  }

  private lancer(mouvement: Mouvement): void {
    this.precedent = this.actuel.nom
    this.actuel.finir?.(this)
    this.actuel = mouvement
    this.depuisDebut = 0
    if (mouvement.bas) this.corps.seBaisser()
    mouvement.commencer(this)
    if (!mouvement.rend) return
    this.reprendreDeLEncre()
    this.retrouverLeSecondSaut(mouvement)
  }

  /** Un mur ne le rend pas deux fois de suite : sinon, il suffirait d'y revenir pour monter sans fin. */
  private retrouverLeSecondSaut({ mur }: Mouvement): void {
    if (mur) {
      const orientation = { x: this.appui.nx, z: this.appui.nz }
      if (memeFace(this, this.murDuSaut, orientation)) return
      this.murDuSaut = faceDe(this, orientation)
    }
    this.rendreLesSauts()
  }

  private laisserRevenirLEncre(): void {
    const { gouttes, retour } = this.reglages.pouvoirs
    if (this.encre.revenir(PAS, this.corps.auSol, retour, gouttes)) this.signaler({ nom: 'encre' })
  }

  private reprendreDeLEncre(): void {
    const { gouttes, rendue } = this.reglages.pouvoirs
    if (this.encre.gagner(rendue, gouttes, this.corps)) this.signaler({ nom: 'encre' })
  }
}

function trouver(nom: string): Mouvement {
  const mouvement = MOUVEMENTS.find((candidat) => candidat.nom === nom)
  if (!mouvement) throw new Error(`Mouvement inconnu : ${nom}`)
  return mouvement
}
