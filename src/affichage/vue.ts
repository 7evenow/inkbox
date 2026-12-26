import { angleCourt, melanger } from '../commun/maths'
import { chercherQuelquUn } from '../persos/premier/simulation/combat/attraper'
import { type Contre, sansContre } from '../persos/premier/simulation/combat/contre'
import { DEJA_ARME, type NomDeCharge, type NomDeCoup } from '../persos/premier/simulation/combat/coups'
import { type Esquive, sansEsquive } from '../persos/premier/simulation/combat/esquive'
import type { Flaque, Jet } from '../persos/premier/simulation/combat/flaque'
import type { Forme } from '../persos/premier/simulation/combat/formes'
import { type Garde, sansGarde } from '../persos/premier/simulation/combat/garde'
import type { Onde } from '../persos/premier/simulation/combat/ondes'
import type { Jeu } from '../persos/premier/simulation/jeu'
import { chercherUnBord } from '../persos/premier/simulation/pouvoirs/bord'
import { sansTrait, type Trait } from '../persos/premier/simulation/pouvoirs/dash'
import { type Fouet, sansFouet } from '../persos/premier/simulation/pouvoirs/fouet'
import { vaCasser } from '../persos/premier/simulation/pouvoirs/jambes'
import { type Rail, sansRail } from '../persos/premier/simulation/pouvoirs/rail'
import type { Reaction, Vol } from '../simulation/adversaires/effets'
import { type EtatDeMannequin, type Mannequin, type Placement, SE_REPREND, TOUCHE } from '../simulation/adversaires/mannequin'
import { PAS } from '../simulation/horloge'
import { vaRouler } from '../simulation/mouvements/roulade'
import { type Appui, type PriseDeBarre, sansAppui } from '../simulation/prises'
import { sansTrajet, type Trajet } from '../simulation/trajet'

/** Ce que ses bras balaient autour de lui, et entre quelles hauteurs. */
const PORTEE_DES_BRAS = 0.85
const [BAS_DES_BRAS, HAUT_DES_BRAS] = [0.9, 1.3]
/** Il tend les mains vers une barre à cette distance de ses épaules, qui sont à cette hauteur. */
export const CHERCHE = 1.7
const EPAULES = 1.3

/** La face d'un mur : un de ses points, et la direction vers laquelle elle est tournée. */
export interface FaceDeMur {
  x: number
  z: number
  nx: number
  nz: number
}

/** Un mannequin, à l'instant de l'image. */
export interface VueDeMannequin {
  x: number
  y: number
  z: number
  cap: number
  etat: EtatDeMannequin
  depuis: number
  /** Il attaque : où en est son geste, de 0 à 1. */
  place: number
  depuisTour: number
  arret: number
  reaction: Reaction
  miroir: boolean
  plie: boolean
  vol: Vol | null
  roule: boolean
  /** Au sol, il n'est que sonné. */
  seReleve: boolean
  /** Laquelle de ses attaques il donne. */
  attaque: number
  /** Il touche ou touchait le sol quand il s'est défait. */
  auSol: boolean
  contreUnMur: boolean
  depuisPare: number
  /** Tenu par un tentacule, ou dans une scène, il se couche de ces angles : en avant, et à sa gauche. */
  penche: number
  roulis: number
  /** Son geste dans une scène, et où il en est, de 0 à 1. */
  geste: string
  placeDuGeste: number
  /** Étiré dans sa longueur, ou déchiré en deux : ses jambes sont ailleurs. `enPlace` : il se défait dans cette pose. */
  etire: number
  jambes: Readonly<Placement> | null
  enPlace: boolean
  /** Coupé en deux : vers où part sa première moitié. */
  coupe: Mannequin['coupe']
}

/** Un mannequin au pas d'avant. */
type Avant = Pick<Mannequin, 'x' | 'y' | 'z' | 'cap' | 'penche' | 'roulis' | 'etire' | 'jambes' | 'placeDuGeste' | 'depuis'>

/** Le coup qu'il donne : où en est son geste, de 0 à 1, sa cible parmi les mannequins (-1 : aucune), et ce qu'il lui reste à parcourir jusqu'à elle. */
export interface VueDeCoup {
  nom: NomDeCoup
  place: number
  touche: boolean
  cible: number
  loin: number
  /** Ce qu'il fait tant qu'il retient un coup lourd, et combien il l'a chargé, touche gardée : à 1, à fond. */
  retenu: NomDeCharge | null
  charge: number
  /** Les moments du geste où il touche : plusieurs pour une rafale. */
  contacts: readonly number[]
}

/** Celui qui se prépare à le frapper, et s'il est temps d'esquiver. */
export interface VueDeMenace {
  x: number
  y: number
  z: number
  maintenant: boolean
}

/** La poitrine d'un mannequin, que vise son fouet. */
const POITRINE = 1

/**
 * Ce que l'image montre du jeu. Le jeu avance par pas réguliers ;
 * l'image tombe entre deux pas, et se place exactement à cet endroit.
 */
export class Vue {
  x = 0
  y = 0
  z = 0
  cap = 0
  vx = 0
  vy = 0
  vz = 0
  vitesse = 0
  auSol = true
  /** Le joueur demande-t-il à avancer ? De 0 à 1. */
  force = 0
  /** La direction demandée, en radians. */
  demande = 0
  /** Le nom du mouvement en cours, et depuis combien de temps il dure. */
  mouvement = 'course'
  depuisDebut = 0
  /** De combien il se fait petit : 1 en glissade ou en roulade. Accroupi, autant que sa force. */
  bas = 0
  /** De 0 à 1 : la force qu'il a ramassée, accroupi. */
  charge = 0
  /** Mètres gagnés par mètre parcouru, dans le sens de la course. */
  montee = 0
  /** Temps qu'il lui reste avant de toucher le sol, quand il retombe. */
  avantLeSol = Infinity
  /** Il va rouler en touchant le sol. */
  vaRouler = false
  /** Ce qu'il tient ou touche, et son angle autour d'une barre ou d'un poteau. */
  appui: Readonly<Appui> = sansAppui()
  angle = 0
  /** Le chemin qu'il suit au-dessus d'un obstacle, et ce qu'il en a déjà parcouru. */
  trajet: Readonly<Trajet> = sansTrajet()
  fait = 0
  /** Le chemin de son dash, ou du dernier, et ce qu'il en a déjà parcouru. */
  trait: Readonly<Trait> = sansTrait()
  faitDuTrait = 0
  /** Son fouet, tant qu'il l'emmène quelque part, et ce qu'il attraperait d'ici : un mannequin, sinon un bord. */
  fouet: Readonly<Fouet> = sansFouet()
  vise: { x: number; y: number; z: number } | null = null
  /** De 0 à 1 : son fouet se reforme, il ne l'attrapera qu'à 1. Un mannequin n'attend jamais. */
  reforme = 1
  /** Les mannequins, celui que tient son fouet, et son coup. */
  mannequins: readonly VueDeMannequin[] = []
  prise: VueDeMannequin | null = null
  frappe: VueDeCoup = { nom: 'Direct', place: 1, touche: false, cible: -1, loin: 0, retenu: null, charge: 0, contacts: [] }
  /** Ce que ses coups lourds ont envoyé devant lui, et ce que chacun a parcouru, en mètres. */
  ondes: readonly { onde: Readonly<Onde>; fait: number }[] = []
  /** Son encre au sol, ce qui en sort et sous qui, ceux qu'elle retient par les pieds, ceux qui sont debout dedans, et celui qu'il y prendrait. */
  flaque: Flaque | null = null
  jets: readonly { jet: Jet; lui: VueDeMannequin }[] = []
  retenus: readonly VueDeMannequin[] = []
  englues: readonly VueDeMannequin[] = []
  aPortee: VueDeMannequin | null = null
  /** L'arme sortie, ou lui-même. */
  forme: Forme = 'normale'
  /** Son esquive, ou la dernière, où en est son geste, et qui le menace. */
  esquive: Readonly<Esquive> = sansEsquive()
  placeDEsquive = 1
  /** Son contre, et où en est son geste. */
  contre: Readonly<Contre> = sansContre()
  placeDuContre = 1
  /** Ce avec quoi il se couvre, et le temps depuis le dernier coup arrêté. */
  garde: Readonly<Garde> = sansGarde()
  menace: VueDeMenace | null = null
  /** Le rail d'encre qu'il trace, tant qu'il glisse dessus. */
  rail: Readonly<Rail> = sansRail()
  /** La barre vers laquelle il vole. */
  barreVisee: PriseDeBarre | null = null
  /** Le finisher qu'il joue : son horloge, en secondes, et le sol où il a commencé. De combien le perso y penche, en avant et à sa gauche, en radians. */
  scene: { temps: number; y: number; penche: number; roulis: number } | null = null
  /** Il court sur un mur, le long ou vers le haut. */
  surUnMur = false
  /** Il court en encre, ou vole sur cet élan. */
  liquide = false
  /** Un mur à portée de bras : ses mains ne doivent pas passer au travers. */
  murProche: FaceDeMur | null = null

  private avantX = 0
  private avantY = 0
  private avantZ = 0
  private avantCap = 0
  private avantVx = 0
  private avantVz = 0
  private avantTrajet: Readonly<Trajet> = this.trajet
  private avantFait = 0
  private avantTrait: Readonly<Trait> = this.trait
  private avantFaitDuTrait = 0
  private avantMannequins: Avant[] = []
  private avantScene = 0
  private avantPlace = 0
  private avantEsquive: Readonly<Esquive> = this.esquive
  private avantPlaceDEsquive = 1
  private avantContre: Readonly<Contre> = this.contre
  private avantPlaceDuContre = 1
  private avantFrappe: Jeu['pouvoirs']['combat']['frappe'] | null = null

  /** À appeler avant chaque pas de calcul. */
  retenir({ corps, trajet, adversaires, pouvoirs: { trait, combat } }: Jeu): void {
    this.avantX = corps.x
    this.avantY = corps.y + corps.retard
    this.avantZ = corps.z
    this.avantCap = corps.cap
    this.avantVx = corps.vx
    this.avantVz = corps.vz
    this.avantTrajet = trajet
    this.avantFait = trajet.fait
    this.avantTrait = trait
    this.avantFaitDuTrait = trait.fait
    this.avantMannequins = adversaires.mannequins.map(({ x, y, z, cap, penche, roulis, etire, jambes, placeDuGeste, depuis }) => ({ x, y, z, cap, penche, roulis, etire, jambes, placeDuGeste, depuis }))
    this.avantScene = combat.finisher.duo?.temps ?? 0
    this.avantEsquive = combat.esquive
    this.avantPlaceDEsquive = combat.esquive.place
    this.avantContre = combat.contre
    this.avantPlaceDuContre = combat.contre.place
    this.avantFrappe = combat.frappe
    this.avantPlace = combat.frappe.place
  }

  /** `part` : où tombe l'image entre les deux derniers pas, de 0 à 1. */
  placer(jeu: Jeu, part: number): void {
    const { corps, ordres } = jeu
    this.x = melanger(this.avantX, corps.x, part)
    this.y = melanger(this.avantY, corps.y + corps.retard, part)
    this.z = melanger(this.avantZ, corps.z, part)
    this.cap = this.avantCap + angleCourt(corps.cap - this.avantCap) * part
    this.vx = melanger(this.avantVx, corps.vx, part)
    this.vy = corps.vy
    this.vz = melanger(this.avantVz, corps.vz, part)
    this.vitesse = Math.hypot(this.vx, this.vz)
    this.auSol = corps.auSol
    this.force = ordres.force
    this.demande = Math.atan2(ordres.x, ordres.z)
    this.mouvement = jeu.mouvement
    this.surUnMur = ['course murale', 'grimpe', 'mur d’encre'].includes(jeu.mouvement)
    this.liquide = jeu.pouvoirs.liquide
    const manque = (1 - part) * PAS
    this.depuisDebut = Math.max(0, jeu.depuisDebut - manque)
    this.appui = jeu.appui
    this.angle = jeu.appui.angle - jeu.appui.rotation * manque
    this.trait = jeu.pouvoirs.trait
    this.faitDuTrait = melanger(jeu.pouvoirs.trait === this.avantTrait ? this.avantFaitDuTrait : 0, jeu.pouvoirs.trait.fait, part)
    this.fouet = jeu.pouvoirs.fouet
    this.rail = jeu.pouvoirs.rail
    this.vise = ['fouet', 'catapulte', 'attraper', 'lasso', 'écrasement'].includes(jeu.mouvement) ? null : this.viser(jeu)
    this.suivreLeCombat(jeu, part)
    this.trajet = jeu.trajet
    this.fait = melanger(jeu.trajet === this.avantTrajet ? this.avantFait : 0, jeu.trajet.fait, part)
    this.charge = jeu.charge
    if (!corps.auSol || !corps.bas) this.bas = 0
    else this.bas = jeu.mouvement === 'accroupi' ? jeu.charge : 1
    this.montee = corps.auSol && corps.vitesse > 0.1 ? corps.vy / corps.vitesse : 0
    this.prevoir(jeu)
    this.barreVisee = corps.auSol ? null : this.chercherUneBarre(jeu)
    this.murProche = this.chercherUnMur(jeu)
  }

  private viser(jeu: Jeu): { x: number; y: number; z: number } | null {
    const quelquUn = chercherQuelquUn(jeu)
    this.reforme = quelquUn ? 1 : jeu.pouvoirs.fouetReforme
    return quelquUn ? { x: quelquUn.x, y: quelquUn.y + POITRINE, z: quelquUn.z } : chercherUnBord(jeu)
  }

  private suivreLeCombat({ corps, intouchable, adversaires: { mannequins, menace }, pouvoirs: { combat: { frappe, prise, esquive, contre, garde, formes, ondes, flaque, finisher: { duo } }, reglages } }: Jeu, part: number): void {
    this.mannequins = mannequins.map((mannequin, n) => this.placerUnMannequin(mannequin, this.avantMannequins[n] ?? mannequin, part))
    this.prise = prise && this.mannequins[mannequins.indexOf(prise.cible)]!
    this.esquive = esquive
    this.placeDEsquive = melanger(esquive === this.avantEsquive ? this.avantPlaceDEsquive : 0, esquive.place, part)
    this.contre = contre
    this.placeDuContre = melanger(contre === this.avantContre ? this.avantPlaceDuContre : 0, contre.place, part)
    this.garde = garde
    const quelquUn = menace.reste < Infinity && !intouchable && !menace.attaquant!.perdu ? this.mannequins[mannequins.indexOf(menace.attaquant!)]! : null
    this.menace = quelquUn && { x: quelquUn.x, y: quelquUn.y, z: quelquUn.z, maintenant: menace.reste <= reglages.combat.parfaite }
    this.forme = formes.actuelle
    this.ondes = ondes.enRoute.map((onde) => ({ onde, fait: melanger(onde.avant, onde.fait, part) }))
    this.flaque = flaque
    this.jets = flaque.jets.map((jet) => ({ jet, lui: this.mannequins[mannequins.indexOf(jet.lui)]! }))
    this.retenus = this.mannequins.filter((_, n) => mannequins[n]!.retenu)
    this.englues = this.mannequins.filter((_, n) => mannequins[n]!.englue)
    this.aPortee = flaque.aPortee && this.mannequins[mannequins.indexOf(flaque.aPortee)]!
    const { coup, cible, touche, distance, retenu, charge, lie } = frappe
    // Dans une scène, ses gestes commencent en chemin.
    const place = melanger(frappe === this.avantFrappe ? this.avantPlace : duo ? frappe.place : 0, frappe.place, part)
    this.scene = duo && { temps: melanger(this.avantScene, duo.temps, part), y: duo.y, penche: duo.penche, roulis: duo.roulis }
    this.frappe = {
      nom: coup.nom,
      place: lie && place < coup.touche ? melanger(DEJA_ARME * coup.touche, coup.touche, place / coup.touche) : place,
      touche,
      cible: cible ? mannequins.indexOf(cible) : -1,
      loin: cible ? Math.hypot(cible.x - corps.x, cible.y - corps.y, cible.z - corps.z) - distance : 0,
      retenu: retenu ? coup.charge!.geste : null,
      charge,
      contacts: [coup.touche, ...(coup.encore ?? []).map(({ a }) => a)],
    }
  }

  private placerUnMannequin(mannequin: Mannequin, avant: Avant, part: number): VueDeMannequin {
    const { etat, depuis, prepare, depuisTour, arret, reaction, miroir, plie, vol, roule, seReleve, attaque, auSol, contreUnMur, depuisPare, etire, jambes, enPlace, geste, placeDuGeste, coupe } = mannequin
    const place = depuis < prepare ? (TOUCHE * depuis) / prepare : Math.min(1, TOUCHE + ((1 - TOUCHE) * (depuis - prepare)) / SE_REPREND)
    return {
      ...entreDeux(avant, mannequin, part),
      etire: melanger(avant.etire, etire, part),
      jambes: jambes && entreDeux(avant.jambes ?? jambes, jambes, part),
      // Un nouveau geste vient de commencer : il ne vient pas de l'ancien.
      placeDuGeste: depuis < avant.depuis ? placeDuGeste : melanger(avant.placeDuGeste, placeDuGeste, part),
      ...{ etat, depuis, place, depuisTour, arret, reaction, miroir, plie, vol, roule, seReleve, attaque, auSol, contreUnMur, depuisPare, enPlace, geste, coupe },
    }
  }

  private chercherUnMur({ terrain }: Jeu): FaceDeMur | null {
    const { x, y, z } = this
    const mur = terrain.mur(x, z, PORTEE_DES_BRAS, y + HAUT_DES_BRAS, y + BAS_DES_BRAS, ({ element }) => !element.fin && element.role !== 'limite')
    if (!mur || mur.coin) return null
    const distance = PORTEE_DES_BRAS - mur.profondeur
    return { x: x - mur.x * distance, z: z - mur.z * distance, nx: mur.x, nz: mur.z }
  }

  /** Quand touchera-t-il le sol, et comment ? Il s'y prépare un peu avant. */
  private prevoir(jeu: Jeu): void {
    this.avantLeSol = Infinity
    this.vaRouler = false
    if (this.auSol || this.vy > -1) return
    const sol = jeu.terrain.sol(this.x, this.z, 0.2, this.y + 0.3)
    if (!sol) return
    const gravite = jeu.reglages.saut.chute
    const choc = Math.sqrt(this.vy ** 2 + 2 * gravite * Math.max(0, this.y - sol.hauteur))
    this.avantLeSol = (choc + this.vy) / gravite
    const hauteur = jeu.sommet - sol.hauteur
    this.vaRouler = !vaCasser(jeu, hauteur) && vaRouler(jeu, hauteur, this.avantLeSol)
  }

  /** La barre la plus proche devant lui : ses mains la cherchent avant de l'attraper. */
  private chercherUneBarre({ prises, priseLachee, corps }: Jeu): PriseDeBarre | null {
    let choix: PriseDeBarre | null = null
    let proche = CHERCHE
    for (const barre of prises.barres) {
      const [ex, ey, ez] = [barre.x - this.x, barre.y - this.y - EPAULES, barre.z - this.z]
      const leLong = ex * barre.axeX + ez * barre.axeZ
      const distance = Math.hypot(ex - leLong * barre.axeX, ey, ez - leLong * barre.axeZ)
      if (barre === priseLachee || distance > proche || Math.abs(leLong) > barre.demi) continue
      if (ex * corps.vx + ey * corps.vy + ez * corps.vz <= 0) continue
      choix = barre
      proche = distance
    }
    return choix
  }
}

function entreDeux(avant: Readonly<Placement>, apres: Readonly<Placement>, part: number): Placement {
  return {
    x: melanger(avant.x, apres.x, part),
    y: melanger(avant.y, apres.y, part),
    z: melanger(avant.z, apres.z, part),
    cap: avant.cap + angleCourt(apres.cap - avant.cap) * part,
    penche: melanger(avant.penche, apres.penche, part),
    roulis: melanger(avant.roulis, apres.roulis, part),
  }
}
