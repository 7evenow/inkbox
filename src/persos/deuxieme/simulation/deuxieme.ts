import { angleCourt, borner, hasard, melanger, palier } from '../../../commun/maths'
import { Encaissement, type SorteDeChoc } from '../../../simulation/mouvements/encaisser'
import { MARCHE_EN_LAIR, RAYON } from '../../../simulation/corps'
import { tracerLePlongeon } from '../../../simulation/mouvements/obstacles'
import { composer } from '../../../simulation/mouvements/table'
import type { Souffle } from '../../../simulation/physique/monde'
import { type AFaire, Pouvoirs } from '../../../simulation/pouvoirs'
import type { ReglagesDuDeuxieme } from '../reglages'
import type { Mannequin } from '../../../simulation/adversaires/mannequin'
import { chercherUnBord } from './bord'
import type { Renvoi } from './renvois'
import { charge, chargeMurale } from './charge'
import { ChuteLibre } from './chute-libre'
import type { Bord } from './bord'
import { type Bond, bond, chercherQuelquUn } from './combat/bond'
import { Combat } from './combat/combat'
import { coup } from './combat/coup'
import { emporter } from './combat/emporter'
import { deflagration, pouvoirL1, SUR_L1 } from './combat/pouvoirs-l1'
import { encaisser } from './combat/encaisser'
import { esquive } from './combat/esquive'
import { type EsquiveLibre, esquiveLibre, lachePrise, passageBas } from './esquive-libre'
import { arreter, garde } from './combat/garde'
import { GRANDE_VRILLE, grandeEsquive, PARFAITE } from './combat/grande-esquive'
import { renvoiDeVoiture } from './combat/renvoi'
import { FRAPPE_APRES } from '../../../simulation/boss/encre'
import { VOL } from '../../../simulation/boss/voiture-lancee'
import { preparerLeRetour, saisieRetournee } from './combat/saisie'
import { finisher } from './combat/scene'
import type { Detour } from './detour'
import { type Elan, versUnBord } from './elan'
import type { Evenement, GenreDExplosion } from './evenements'
import type { Jeu } from './jeu'
import { propulsion } from './propulsion'
import { danse } from './danse'
import { eclipse } from './eclipse'
import { arc, rebond } from './rebond'
import { Speciaux } from './speciaux'
import { tirer, Tirs } from './tirs'
import { sautLache, superSaut, prete } from './super-saut'
import { chute } from '../../../simulation/mouvements/chute'
import { aPresser, arretDeFace, arretDuMoteur, arretParDerriere, arretParLeFlanc, demanderLArret, maniere, type Prise } from './voiture'
import { veutVoler, vol } from './vol'

/** Un appui un peu trop tôt compte quand même, ce temps-là, en secondes. */
const PATIENCE = 0.2
/** R1 a une marque sur celui qu'il vise, à partir de cette distance. Et la caméra garde sa cible en vue entre ces deux-là. En mètres. */
const [SE_MARQUE, EN_VUE] = [2.6, [1.2, 24]] as const
/** Pressée un peu avant d'être prête, sa propulsion part dès qu'elle l'est. */
const PRESQUE_PRETE = 0.2

/** Passer un obstacle en courant ne lui fait pas perdre la force de son saut : elle reprend de l'autre côté. */
const OBSTACLES = ['franchir', 'saut de chat', 'monter']

/** Tant qu'une explosion la frappe, elle garde cette part de son élan. Celle qui la relance en plein vol ne la retient pas : rien ne l'arrête en l'air. */
const FRAPPEE = 0.45
/** Une propulsion qui la relance dans le même sens ne casse pas son allure : elle en garde jusqu'à cette part. De pas du tout à tout à fait le même sens, entre ces deux cosinus. */
const [SUR_SA_LANCEE, MEME_SENS] = [0.95, [0.4, 0.9]] as const
/** Son souffle ne part pas à l'opposé de sa nouvelle route, mais de ce qu'il change : il annule d'abord cette part de sa vitesse d'avant. */
const ANNULE = 0.8

/** Une main qui la pousse de tant, en m/s, y met toute sa force. */
const A_FOND = 11
/** Lancée sans but, elle se dirige d'une main : à partir de cette vitesse en m/s, s'il pousse entre ces deux angles de sa route, de tant à chaque fois, en radians. Autant de fois par explosion, et une tous les tant, en secondes. */
const [ASSEZ_VITE, DE_COTE, TOURNE, FOIS, TOUS_LES] = [13, [0.5, 2.3], 0.65, 2, 0.24] as const
const EN_VOL_LIBRE = ['envol', 'chute', 'arc']
/** Ce qui la lance assez pour que son élan la porte ensuite, et là où il la porte encore. */
const L_EMPORTE = ['propulsion', 'vol', 'vers un bord', 'rebond', 'arc', 'charge murale']
const GARDE_SON_ELAN = [...L_EMPORTE, 'envol', 'chute', 'esquive libre']
/** Portée par son élan, elle retrouve son poids entre ces deux vitesses vers le bas, en m/s. */
const RETROUVE_SON_POIDS = [3, 20] as const

/** Le temps entre deux coups de ses paumes est tiré entre ces deux parts de sa moyenne. */
const SANS_RYTHME = [0.35, 1.65] as const

/** De sa plus petite explosion à la plus grande : jusqu'où elle pousse les objets, en mètres, et à quelle vitesse, en m/s. */
const [PORTEE_DU_SOUFFLE, FORCE_DU_SOUFFLE] = [[1.4, 3.6], [3, 14]] as const
/** Celles qui se suivent sans arrêt, en charge ou en vol, ne font que bousculer. */
const POUSSETTES: readonly GenreDExplosion[] = ['charge', 'vol', 'mur', 'appui', 'retient', 'main']

/** Une explosion la tient un instant avant de la jeter : le temps qui reste, sur combien, et la vitesse qui l'attend. */
export interface Frappe {
  reste: number
  readonly duree: number
  readonly angle: number
  readonly vite: number
  readonly haut: number
  /** Celle qui éclate en la jetant. Null : elle a déjà éclaté. */
  readonly explosion: Evenement | null
}

/** Ce que son cap était il y a autant de pas : 0,15 s. */
class CapDAvant {
  private readonly caps: number[] = []

  noter(cap: number): void {
    this.caps.push(cap)
    if (this.caps.length > 18) this.caps.shift()
  }

  get cap(): number {
    return this.caps[0] ?? 0
  }

  oublier(): void {
    this.caps.length = 0
  }
}

/** Tout ce qu'elle a de plus que la base : ses explosions, ce qu'elles lui font faire, et ses poings. */
export class Deuxieme extends Pouvoirs {
  /** Ce qui lui arrive quand un coup la touche. */
  readonly encaissement = new Encaissement()
  override readonly mouvements = composer({
    'saut de chat': [finisher, deflagration, encaisser, eclipse, arretDuMoteur, arretDeFace, arretParDerriere, arretParLeFlanc, renvoiDeVoiture, saisieRetournee, grandeEsquive, esquive, esquiveLibre, bond, pouvoirL1, emporter, coup, rebond, versUnBord, propulsion, danse, tirer, garde],
    hisser: [chargeMurale],
    'saut chargé': [superSaut, sautLache],
    chute: [arc, vol],
    'demi-tour': [charge],
  })
  /** Son corps à corps. Et son bond vers quelqu'un : null, elle n'y est pas. */
  readonly combat = new Combat()
  bond: Bond | null = null
  /** Son esquive sans adversaire. Null : elle n'y est pas. Et le temps depuis qu'elle a commencé la dernière, en secondes. */
  libre: EsquiveLibre | null = null
  depuisLEsquive = Infinity
  /** Son cap d'un court instant plus tôt. */
  readonly capDAvant = new CapDAvant()
  /** La voiture qu'elle arrête : null, aucune. Et le temps qu'un appui sur L1 compte encore pour ça, en secondes. */
  prise: Prise | null = null
  arretDemande = 0
  /** Ce que L1 ajoute à R2. */
  readonly speciaux = new Speciaux()
  /** Ses explosions à distance. */
  readonly tirs = new Tirs()
  /** Ses touches encore enfoncées. */
  readonly gardes = { charge: false, contre: false }
  /** Les explosions sans cible qu'il lui reste. Le sol et chaque prise les rendent. */
  boosts = 0
  /** Son vol vers un bord. Null : rien ne l'y emmène. */
  elan: Elan | null = null
  /** Temps depuis sa dernière grande vrille. */
  depuisLaVrille = Infinity
  /** Temps depuis qu'une explosion l'a posée sur un bord, et lequel. */
  depuisLeBord = Infinity
  bordTouche: Bord | null = null
  /** Une explosion la frappe, et va la jeter. Null : aucune. */
  frappe: Frappe | null = null
  /** Temps pendant lequel un appui sur la propulsion compte encore, et celui passé depuis la dernière. */
  propulsionDemandee = 0
  depuisPropulsion = Infinity
  /** Une explosion ou son vol l'a lancée, et elle n'a rien touché depuis : son élan la porte. */
  emportee = false
  /** Ce que le joueur fait de sa chute. */
  readonly chuteLibre = new ChuteLibre()
  /** Ce que ses mains ont encore pour voler, en secondes à plat. */
  resteDeVol = 0
  /** Maj vient d'être pressé, et n'a encore rien fait. */
  volNeuf = false
  /** Sa vitesse en touchant un bord, en m/s. */
  arrivait = 0
  /** Comment elle se renvoie du bord, dès qu'elle s'y prépare. */
  renvoi: Renvoi | null = null
  /** Espace, tombé dans la fenêtre du renvoi, est encore tenu : depuis quand, en secondes. Null : il est lâché, ou elle sait déjà qu'il est gardé. */
  croix: number | null = null
  /** Il l'a gardé assez longtemps : elle repart vers le haut. */
  croixGardee = false
  foulees = 0
  /** Vers où elle en repart. */
  repart = 0
  /** Son dernier vol vers un bord : vers où il allait, sa pente à l'arrivée, en radians, et combien il a duré, en secondes. */
  readonly venue = { cap: 0, pente: 0, duree: 1 }
  /** En vol, ses mains la poussent. Faux : elle plane entre deux à-coups. Et le temps avant d'en changer, en secondes. */
  portee = false
  tientEncore = 0
  /** Temps depuis qu'Espace est gardé au sol. Null : il ne l'est pas. */
  private ramassee: number | null = null
  /** Depuis l’appui sur Espace, et depuis qu’elle l’a lâché, en secondes : le temps de son appel avant un saut sur place. */
  private depuisLAppui = 0
  private depuisLeLacher = 0
  /** Le temps avant que ses deux mains claquent plus fort, en charge ou en vol, en secondes. */
  avantUnCoup = 0
  private readonly tirage = hasard(29)
  /** Combien de fois une main peut encore la tourner, avant la prochaine grande explosion, et le temps avant de pouvoir. */
  private mains = 0
  private reposDesMains = 0
  /** De quel côté sa dernière explosion l'a poussée un peu trop : 1 sa gauche, -1 sa droite. */
  cote = 1
  /** En charge, elle repart dans l'autre sens : elle glisse encore, et ses mains la freinent. */
  derape = false
  /** Le temps que son pied reste posé sur le mur, avant qu'elle reparte vers le haut. */
  appui = 0
  /** Sa route autour d'un store ou d'une corniche. Null : rien ne la gêne. */
  detour: Detour | null = null
  /** Temps passé sur un mur, en charge, sans rien demander. */
  sansDirection = 0
  /** Partie d'un super saut pris en courant : elle retombe sur ses pieds et repart, sans rouler. */
  private retombeDebout = false

  constructor(readonly reglages: ReglagesDuDeuxieme) {
    super()
  }

  /** Espace est gardé au sol, ou vient d'être lâché. */
  get seCharge(): boolean {
    return this.ramassee !== null
  }

  /** De 0 à 1 : la force de son super saut. */
  get charge(): number {
    return this.ramassee === null ? 0 : palier(0, this.reglages.superSaut.temps, this.ramassee)
  }

  /** Espace vient d’être pressé : elle se ramasse, et son appel commence. */
  private commencerLAppel(): void {
    this.ramassee = this.depuisLAppui = this.depuisLeLacher = 0
  }

  /** Son saut court sur place prend son élan avant de quitter le sol. Null : pas d’appel en cours. */
  get appel(): { depuis: number; lache: number } | null {
    return this.ramassee === null ? null : { depuis: this.depuisLAppui, lache: this.depuisLeLacher }
  }

  neRienCharger(): void {
    this.ramassee = null
  }

  /** Ses paumes crépitent sans arrêt, et parfois claquent plus fort : tous les `autour` à peu près, en secondes, mais sans rythme. Renvoie la force de ce coup, ou null. */
  claquer(autour: number, dt: number): number | null {
    this.avantUnCoup -= dt
    if (this.avantUnCoup > 0) return null
    this.avantUnCoup = autour * this.varier(...SANS_RYTHME)
    return this.varier(0.5, 1)
  }

  /** Entre ces deux valeurs, jamais deux fois la même. */
  varier(min: number, max: number): number {
    return melanger(min, max, this.tirage())
  }

  // Ses touches.

  override presser(jeu: Jeu, action: string): boolean {
    if (action === 'glisse' && lachePrise(jeu)) return true
    if (this.surL1(jeu, action)) return true
    switch (action) {
      case 'propulsion':
        this.demander(jeu)
        return true
      // La touche affichée au-dessus d’une voiture : à la manette, c’est celle des pieds.
      case 'arreter':
        if (this.repondreAuBoss(jeu)) return true
        if (maniere(jeu) === null) return false
        demanderLArret(jeu)
        return true
      case 'poings':
      case 'pieds':
        if (action === 'pieds' && this.repondreAuBoss(jeu)) return true
        if (action === 'pieds' && maniere(jeu) !== null) {
          demanderLArret(jeu)
          return true
        }
        // Triangle : un tir, sauf au milieu d'un combo de Carré, qu'il conclut.
        if (action === 'pieds' && this.reglages.combat.boxe > 0 && !this.combat.enCombo && !this.combat.contreLui(jeu)) this.tirs.demander(jeu, true)
        else this.combat.demander(action, action === 'pieds' && !this.combat.enCombo && this.combat.contreLui(jeu) !== null)
        return true
      // Pile quand un coup arrive, elle le contre. Sinon, elle se couvre, tant que la touche est gardée.
      case 'contre':
        this.combat.demanderLaGarde(jeu)
        if (this.combat.seCouvre && this.speciaux.surL1(jeu)) this.combat.seCouvre = false
        return true
      case 'finisher':
        if (!this.combat.jauge.commencer(jeu)) return false
        jeu.lancer(finisher.nom)
        return true
      // Au sol, seul la garder compte.
      case 'charge':
        this.volNeuf = true
        this.speciaux.surR2(jeu)
        return true
      case 'tir':
        this.tirs.demander(jeu)
        return true
      case 'saut':
        return this.seRamasser(jeu)
    }
    return false
  }

  /** L1 et une autre touche : un de ses pouvoirs. Une voiture ou un boss à arrêter passent avant. */
  private surL1(jeu: Jeu, action: string): boolean {
    const lequel = SUR_L1[action]
    if (!lequel || this.reglages.combat.boxe <= 0 || this.enScene) return false
    if (action === 'pieds' && this.repondreAuBoss(jeu)) return true
    if (action === 'pieds' && maniere(jeu) !== null) return false
    return this.speciaux.surUneTouche(jeu, lequel)
  }

  /** La même touche que pour arrêter une voiture : s'arracher à l'encre qui la tient, ou renvoyer celle qu'il lui jette. */
  private repondreAuBoss(jeu: Jeu): boolean {
    const { boss, mouvement, vie } = jeu
    if (!boss || vie.aTerre !== null || mouvement === encaisser.nom || mouvement === finisher.nom || mouvement === renvoiDeVoiture.nom) return false
    if (boss.arracher(jeu)) return true
    if (!boss.renvoyer(jeu)) return false
    jeu.lancer(renvoiDeVoiture.nom)
    return true
  }

  /** Vers où elle s'arrache à l'encre d'un boss. Null : elle ne s'arrache pas. */
  arrachement: number | null = null

  override eclater(jeu: Jeu, { x, y, z }: { x: number; y: number; z: number }, vers: { x: number; y: number; z: number }): void {
    jeu.signaler({ nom: 'saisie retournée éclate', x, y, z, vx: vers.x, vy: vers.y, vz: vers.z })
  }

  override voirVenir(jeu: Jeu): void {
    jeu.signaler({ nom: 'ralenti', lent: 0.45, tient: 0.55, revient: 0.15 })
  }

  override sArracher(jeu: Jeu, angle: number): void {
    this.arrachement = angle
    jeu.lancer(propulsion.nom)
  }

  /** Celui vers qui R1 l'enverrait, dès qu'elle se bat. Tout contre elle, la marque ne dirait rien de plus. */
  override vise(jeu: Jeu): Mannequin | null {
    if (jeu.boss || this.combat.cible.actuelle === null) return null
    const lui = chercherQuelquUn(jeu)
    return lui && Math.hypot(lui.x - jeu.corps.x, lui.y - jeu.corps.y, lui.z - jeu.corps.z) > SE_MARQUE ? lui : null
  }

  /** Celui dont elle s'occupe, tant qu'il n'est pas loin et que le joueur ne s'en va pas. */
  override garderEnVue({ boss, corps, ordres }: Jeu): Mannequin | null {
    const { actuelle } = this.combat.cible
    if (boss || !actuelle) return null
    const [ex, ez] = [actuelle.x - corps.x, actuelle.z - corps.z]
    const loin = Math.hypot(ex, ez)
    const sEnVa = ordres.force > 0.2 && ordres.x * ex + ordres.z * ez < 0
    return loin < EN_VUE[0] || loin > EN_VUE[1] || sEnVa ? null : actuelle
  }

  override aPresser(jeu: Jeu): AFaire | null {
    const { boss, corps } = jeu
    const boutons = { manette: 3, clavier: 'F' }
    const prise = boss?.encre?.prise
    if (prise) return { x: corps.x, y: corps.y + 2.1, z: corps.z, ...boutons, reste: 1 - prise.depuis / FRAPPE_APRES }
    const voiture = boss?.voiture
    // Levée, elle prévient ; en l'air, c'est le moment.
    if (voiture && voiture.etat !== 'renvoyee') return { ...voiture.ou, ...boutons, reste: voiture.aPresser ? 1 - voiture.age / VOL : 1, attend: !voiture.aPresser }
    const ou = aPresser(jeu)
    return ou && { ...ou, manette: 3, clavier: 'F' }
  }

  override garder(action: string, oui: boolean): void {
    if (action === 'pieds' && this.tirs.gratuite) this.tirs.gardee = oui
    if (action === 'poings' || action === 'pieds') return this.combat.garder(action, oui)
    if (action === 'contre') this.gardes.contre = oui
    if (action === 'tir' && !this.tirs.gratuite) this.tirs.gardee = oui
    if (action !== 'charge') return
    this.gardes.charge = oui
    if (!oui) this.volNeuf = false
  }

  /** Au sol, Espace la fait se ramasser, et c'est en le lâchant qu'elle saute. Quand elle charge un tir, il l'annule tout de suite. Devant un obstacle, elle plonge par-dessus tout de suite, comme tout le monde. */
  private seRamasser(jeu: Jeu): boolean {
    const { corps, tempsDepuisLeBord, reglages } = jeu
    const auBord = !corps.auSol && tempsDepuisLeBord <= reglages.saut.tolApres
    // Elle vient de toucher le bord : c'est un rebond.
    if (this.depuisLeBord < this.reglages.propulsion.enRetard) return false
    if (this.reglages.superSaut.temps <= 0 || jeu.tient || jeu.mouvement === tirer.nom || (!corps.auSol && !auBord) || tracerLePlongeon(jeu)) return false
    this.commencerLAppel()
    jeu.appuiNeuf = true
    return true
  }

  /** Elle part vers le bord qu'il regarde. Sans bord, il lui faut encore une explosion d'avance. */
  private demander(jeu: Jeu): void {
    this.propulsionDemandee = PATIENCE
    const reste = (1 - this.recharge) * this.reglages.propulsion.attente
    if (reste > PRESQUE_PRETE || (this.boosts < 1 && chercherUnBord(jeu) === null && chercherQuelquUn(jeu) === null)) jeu.signaler({ nom: 'rien à exploser' })
    else this.propulsionDemandee += reste
  }

  /** De 0 à 1 : elle se remet de la précédente. */
  get recharge(): number {
    const { attente } = this.reglages.propulsion
    return attente > 0 ? Math.min(1, this.depuisPropulsion / attente) : 1
  }

  /** La part de son élan qu'elle garde en se ramassant, avant qu'une propulsion la jette par là. */
  garde({ corps }: Jeu, x: number, y: number, z: number): number {
    const allures = Math.hypot(corps.vx, corps.vy, corps.vz) * Math.hypot(x, y, z)
    return allures > 0 ? melanger(FRAPPEE, SUR_SA_LANCEE, palier(...MEME_SENS, (corps.vx * x + corps.vy * y + corps.vz * z) / allures)) : FRAPPEE
  }

  /** Il l'a demandé, elle est prête, et rien ne la gêne. */
  peutExploser({ corps, terrain }: Jeu): boolean {
    if (this.propulsionDemandee <= 0 || this.recharge < 1 || !corps.peutSeRelever(terrain)) return false
    // Au milieu d'un obstacle qu'elle franchit, elle attend d'en être sortie.
    return !terrain.mur(corps.x, corps.z, RAYON * 0.8, corps.y + MARCHE_EN_LAIR, corps.y + corps.debout)
  }

  /** Une grande explosion la frappe. Elle l'encaisse, puis part dans cette direction, à ces vitesses vers l'avant et vers le haut : voir `subir`. */
  exploser(jeu: Jeu, angle: number, vite: number, haut: number, genre: GenreDExplosion = 'propulsion', mains?: readonly number[], duree = this.reglages.propulsion.frappe, garde = FRAPPEE): void {
    const { corps } = jeu
    const tour = corps.vitesse > 2 ? angleCourt(angle - corps.direction) : 0
    this.propulsionDemandee = 0
    this.depuisPropulsion = 0
    this.neRienCharger()
    // Un autre mur lui sert à nouveau, comme si elle avait touché le sol.
    jeu.murCouru = jeu.murGrimpe = null
    jeu.verrou = 0
    corps.quitterLeSol()
    corps.cap = angle
    const [dx, dy, dz] = [Math.sin(angle) * vite - corps.vx * ANNULE, haut - corps.vy * ANNULE, Math.cos(angle) * vite - corps.vz * ANNULE]
    const force = Math.hypot(dx, dy, dz) || 1
    if (duree > 0) {
      corps.filer(corps.direction, corps.vitesse * garde)
      // Ramassée, elle glisse encore sur son élan, et tombe encore un peu : rien ne la fige en l'air.
      corps.vy = genre === 'propulsion' ? corps.vy * garde : 0
    }
    this.mains = FOIS
    this.reposDesMains = TOUS_LES
    const explosion = { nom: 'explosion', genre, dx: dx / force, dy: dy / force, dz: dz / force, force: 1, tour, ...(mains && { mains }) } as const
    // Sa propulsion se voit venir : elle se ramasse d'abord, et l'explosion n'éclate qu'en la jetant.
    const attend = genre === 'propulsion'
    this.frappe = { reste: duree, duree, angle, vite, haut, explosion: attend ? explosion : null }
    jeu.signaler(attend ? { nom: 'prête', dx: explosion.dx, dy: explosion.dy, dz: explosion.dz } : explosion)
  }

  /** En plein vol, une seule main la pousse : sa vitesse change d'un coup, sans que rien ne l'arrête. */
  pousserDUneMain(jeu: Jeu, { x, y, z }: { x: number; y: number; z: number }): void {
    const { corps } = jeu
    const [dx, dy, dz] = [x - corps.vx, y - corps.vy, z - corps.vz]
    const force = Math.hypot(dx, dy, dz)
    if (force < 0.5) return
    const tour = angleCourt(Math.atan2(x, z) - corps.direction)
    corps.filer(Math.atan2(x, z), Math.hypot(x, z))
    corps.vy = y
    jeu.signaler({ nom: 'explosion', genre: 'main', dx: dx / force, dy: dy / force, dz: dz / force, force: Math.min(1, force / A_FOND), tour })
  }

  /** Lancée sans but, il pousse ailleurs : une main la tourne vers là. */
  private devier(jeu: Jeu, dt: number): void {
    const { corps, ordres: { x, z, force } } = jeu
    this.reposDesMains -= dt
    if (this.mains < 1 || this.reposDesMains > 0 || force < 0.5 || !EN_VOL_LIBRE.includes(jeu.mouvement) || this.frappe || corps.vitesse < ASSEZ_VITE) return
    const tour = angleCourt(Math.atan2(x, z) - corps.direction)
    if (Math.abs(tour) < DE_COTE[0] || Math.abs(tour) > DE_COTE[1]) return
    this.mains--
    this.reposDesMains = TOUS_LES
    const angle = corps.direction + borner(tour, -TOURNE, TOURNE)
    this.pousserDUneMain(jeu, { x: Math.sin(angle) * corps.vitesse, y: corps.vy, z: Math.cos(angle) * corps.vitesse })
  }

  /** Lancée à cette vitesse, une de ses mains peut encore la tourner d'autant. */
  devieraDUneMain(vitesse: number, tour: number): boolean {
    return this.mains >= 1 && vitesse >= ASSEZ_VITE && Math.abs(tour) >= DE_COTE[0] && Math.abs(tour) <= DE_COTE[1]
  }

  /** Elle se ramasse avant sa propulsion, sur ce qu'il lui reste d'élan. Faux : l'explosion la jette. */
  seRamasserEnVol(jeu: Jeu, dt: number): boolean {
    if (!this.subir(jeu, dt)) return false
    if (jeu.corps.voler(jeu.terrain, 0, Infinity, dt) !== null) jeu.corps.quitterLeSol()
    return true
  }

  /** Vrai tant que l'explosion la tient. Puis elle la jette. */
  subir(jeu: Jeu, dt: number): boolean {
    const { corps } = jeu
    const { frappe } = this
    if (!frappe) return false
    frappe.reste -= dt
    if (frappe.reste > 0) return true
    this.frappe = null
    corps.filer(frappe.angle, frappe.vite)
    corps.vy = frappe.haut
    if (frappe.explosion) jeu.signaler(frappe.explosion)
    return false
  }

  /** Chacune de ses explosions pousse les objets à l'opposé d'elle. Vers le sol, elle s'étale tout autour. */
  override souffleDe({ corps }: Jeu, evenement: Evenement): Souffle | null {
    // Un tir pousse ce qu'il y a là où il éclate, et plus loin dans le même sens.
    if (evenement.nom === 'tir éclate') {
      const { x, y, z, dx, dy, dz, gros, charge, rayon } = evenement
      // Le gros pousse tout autour de lui.
      if (gros) return { x, y: y - corps.hauteur / 2, z, rayon, vitesse: FORCE_DU_SOUFFLE[1] * (1 + 0.5 * charge) }
      return { x, y, z, rayon, vitesse: melanger(...FORCE_DU_SOUFFLE, 0.6), vers: [dx, Math.max(0, dy), dz] }
    }
    if (evenement.nom !== 'explosion') return null
    const { genre, dx, dy, dz, force, ou } = evenement
    const { x, y, z } = ou ?? { x: corps.x, y: corps.y + corps.hauteur / 2, z: corps.z }
    const part = force * (POUSSETTES.includes(genre) ? 0.45 : 1)
    const commun = { x, y, z, rayon: melanger(...PORTEE_DU_SOUFFLE, part), vitesse: melanger(...FORCE_DU_SOUFFLE, part) }
    return Math.hypot(dx, dz) < 0.4 && dy > 0 ? { ...commun, y: y - corps.hauteur / 2 } : { ...commun, vers: [-dx, Math.max(0, -dy), -dz] }
  }

  // Ce qui lui arrive.

  override revenir(): void {
    this.combat.jauge.revenir()
  }

  override aAcheve(jeu: Jeu): void {
    this.combat.jauge.gagner(jeu, 'acheve')
  }

  override poser(): void {
    this.boosts = this.reglages.propulsion.nombre
    this.elan = this.frappe = this.bordTouche = null
    this.speciaux.oublier()
    this.tirs.oublier()
    this.resteDeVol = this.reglages.vol.duree
    this.propulsionDemandee = 0
    this.depuisPropulsion = this.depuisLeBord = this.depuisLaVrille = this.depuisLEsquive = Infinity
    this.libre = null
    this.capDAvant.oublier()
    this.sansDirection = this.appui = this.avantUnCoup = 0
    this.chuteLibre.oublier()
    this.chuteLibre.rendre()
    this.derape = this.volNeuf = this.portee = this.emportee = false
    this.detour = null
    this.mains = 0
    this.bond = this.prise = null
    this.arretDemande = 0
    this.combat.oublier()
    this.retombeDebout = false
    this.neRienCharger()
  }

  partirEnCourant(): void {
    this.retombeDebout = true
  }

  override resteDebout(): boolean {
    return this.retombeDebout
  }

  override avancer(jeu: Jeu, dt: number): void {
    if (jeu.mouvement !== superSaut.nom && jeu.mouvement !== chute.nom && !jeu.vientDeSeRecevoir) this.retombeDebout = false
    const { corps, ordres, reglages: { saut } } = jeu
    if (corps.auSol || !GARDE_SON_ELAN.includes(jeu.mouvement)) this.emportee = false
    else if (L_EMPORTE.includes(jeu.mouvement)) this.emportee = true
    this.propulsionDemandee -= dt
    this.arretDemande -= dt
    this.depuisPropulsion += dt
    this.depuisLeBord += dt
    this.depuisLaVrille += dt
    this.depuisLEsquive += dt
    this.capDAvant.noter(corps.cap)
    this.combat.avancer(dt)
    this.speciaux.avancer(dt)
    this.tirs.avancer(jeu, dt)
    this.devier(jeu, dt)
    this.chuteLibre.avancer(jeu, dt)
    if (this.ramassee === null || OBSTACLES.includes(jeu.mouvement)) return
    if (jeu.tient || (!corps.auSol && jeu.tempsDepuisLeBord > saut.tolApres)) this.neRienCharger()
    else {
      this.depuisLAppui += dt
      if (ordres.sautGarde) this.ramassee += dt
      else this.depuisLeLacher += dt
    }
  }

  override atteindre(jeu: Jeu, dt: number): void {
    this.tirs.atteindre(jeu, dt)
  }

  override toucherLeSol(jeu: Jeu): void {
    this.volNeuf = false
    this.chuteLibre.rendre()
    this.speciaux.rendreAuSol(jeu)
    this.boosts = this.reglages.propulsion.nombre
    // Pressé juste avant de toucher le sol : elle se ramasse en l'atteignant.
    if (jeu.sautDemande > 0 && this.reglages.superSaut.temps > 0 && !jeu.tient) {
      jeu.sautDemande = 0
      this.commencerLAppel()
    }
  }

  /** Son élan la porte : elle pèse moins en montant et tout en haut, puis retrouve son poids à mesure qu'elle tombe. */
  override pesanteur(jeu: Jeu, voulue: number, vy = jeu.corps.vy): number {
    if (!this.emportee) return voulue
    return voulue * (1 - this.chuteLibre.porte(jeu, vy)) * melanger(1 - this.reglages.elan.leger / 100, 1, palier(...RETROUVE_SON_POIDS, -vy))
  }

  override usure(): number {
    return this.emportee ? 1 - Math.min(0.999, this.reglages.elan.garde / 100) : 1
  }

  /** D'un piqué, elle garde sa vitesse : rien ne la freine d'un coup quand elle le lâche. */
  override chuteAuPlus(jeu: Jeu): number {
    const { chuteMax } = jeu.reglages.saut
    if (this.chuteLibre.active) return Math.max(this.chuteLibre.chute(jeu), -jeu.corps.vy)
    return this.emportee ? Math.max(chuteMax, -jeu.corps.vy) : chuteMax
  }

  /** Une prise lui rend ses explosions sans cible, et tout son vol. */
  override rendreLesSauts(jeu: Jeu): void {
    if (jeu.corps.auSol) return
    this.boosts = this.reglages.propulsion.nombre
    this.chuteLibre.rendre()
    this.speciaux.rendre(jeu)
  }

  /** En charge, son élan l'emporte au-dessus des bords. */
  override passeLesBords(jeu: Jeu): boolean {
    return this.gardes.charge && !jeu.lache
  }

  override retientLeSaut(jeu: Jeu): boolean {
    return !prete(jeu)
  }

  override suiteDuSaut(jeu: Jeu): string | null {
    return veutVoler(jeu) ? vol.nom : null
  }

  // Face aux adversaires.

  override get seBat(): boolean {
    return true
  }

  override get cible(): Mannequin | null {
    return this.combat.jauge.scene?.lui ?? this.combat.frappe?.cible ?? this.bond?.cible ?? null
  }

  override get arreteLesVoitures(): boolean {
    return true
  }

  /** Elle ne glisse que pour passer sous quelque chose : partout ailleurs, la même touche la fait esquiver. */
  override peutGlisser(jeu: Jeu): boolean {
    return passageBas(jeu)
  }

  override passeEnGlissant(jeu: Jeu): boolean {
    return passageBas(jeu)
  }

  override get enScene(): boolean {
    return this.combat.jauge.enScene || this.combat.emporte !== null
  }

  override get parfaite(): number {
    return this.reglages.combat.parfaite
  }

  override get parfaiteDeLoin(): number {
    return PARFAITE
  }

  /** Quand elle contre, rien ne l'arrête avant qu'elle n'ait frappé. Et au début de sa grande vrille. */
  override intouchable(jeu: Jeu): boolean {
    if (this.eviteLesGrosses(jeu)) return true
    const { frappe } = this.combat
    return frappe?.coup.contre !== undefined && !frappe.touche
  }

  /** Elle attend que sa vrille la rende, et ne le saisit pas si un coup l'a prise. */
  override retourner(jeu: Jeu, bras: Parameters<typeof preparerLeRetour>[1]): boolean {
    const { mouvement } = jeu
    const vrille = this.combat.vrille
    if (mouvement === grandeEsquive.nom && vrille && vrille.place * GRANDE_VRILLE.duree < GRANDE_VRILLE.libre) return false
    if (mouvement === encaisser.nom || mouvement === finisher.nom || jeu.vie.aTerre !== null) return false
    this.combat.retour = preparerLeRetour(jeu, bras)
    jeu.lancer(saisieRetournee.nom)
    return true
  }

  override eviteLesGrosses({ mouvement, depuisDebut }: Jeu): boolean {
    return mouvement === renvoiDeVoiture.nom || (mouvement === grandeEsquive.nom && depuisDebut < GRANDE_VRILLE.intouchable)
  }

  override pare(jeu: Jeu, dx: number, dz: number): boolean {
    if (jeu.mouvement !== garde.nom) return false
    arreter(jeu, dx, dz)
    return true
  }

  /** Elle recule, bascule, s'envole ou est fauchée, selon le coup. */
  override encaisser(jeu: Jeu, dx: number, dz: number, force = 1, sorte?: SorteDeChoc): void {
    this.encaissement.preparer(jeu, dx, dz, force, sorte)
    jeu.lancer(encaisser.nom)
  }
}
