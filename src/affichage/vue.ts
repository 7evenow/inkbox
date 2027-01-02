import { angleCourt, melanger } from '../commun/maths'
import type { Reaction, Vol } from '../simulation/adversaires/effets'
import { type EtatDeMannequin, type Humeur, type Mannequin, type Placement, SE_REPREND, TOUCHE } from '../simulation/adversaires/mannequin'
import { PAS } from '../simulation/horloge'
import type { Jeu } from '../simulation/jeu'
import { tempsDeChute } from '../simulation/mouvements/en-lair'
import { vaRouler } from '../simulation/mouvements/roulade'
import { DONNE } from '../simulation/mouvements/donner'
import { RAMASSE } from '../simulation/mouvements/ramasser'
import type { Charge, Objet } from '../simulation/rue/remise'
import { type Appui, type PriseDeBarre, sansAppui } from '../simulation/prises'
import { sansTrajet, type Trajet } from '../simulation/trajet'

/** Ce que ses bras balaient autour de lui, et entre quelles hauteurs. */
const PORTEE_DES_BRAS = 0.85
const [BAS_DES_BRAS, HAUT_DES_BRAS] = [0.9, 1.3]
/** Il tend les mains vers une barre à cette distance de ses épaules, qui sont à cette hauteur. */
export const CHERCHE = 1.7
const EPAULES = 1.3
/** Un pied monte sur ce qui dépasse de moins que ça, en mètres. */
const MARCHE = 0.36

/** La face d'un mur : un de ses points, et la direction vers laquelle elle est tournée. */
export interface FaceDeMur {
  x: number
  z: number
  nx: number
  nz: number
}

/** Un coup arrive ; c'est le moment de l'esquiver ; ou il ne se pare pas. */
export type GenreDAlerte = 'coup' | 'maintenant' | 'imparable'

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
  /** D'où venait ce coup, vu de lui, combien de temps il le fait chanceler, et ce qui l'a secoué. */
  pris: Mannequin['pris']
  chancelle: number
  secoue: Mannequin['secoue']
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
  /** Tenu en l'air, ou dans une scène, il se couche de ces angles : en avant, et à sa gauche. */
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
  /** De la bande : ce qu'il fait debout, depuis quand, et à quelle vitesse il va devant lui et vers sa gauche, en m/s. */
  humeur: Humeur
  depuisHumeur: number
  avance: number
  cote: number
  /** Sa vitesse dans la ville, en m/s. */
  vx: number
  vy: number
  vz: number
  /** Il va frapper, et de quelle façon. `presse` : une esquive serait parfaite. */
  alerte: GenreDAlerte | null
  presse: boolean
}

/** Un mannequin au pas d'avant. */
type Avant = Pick<Mannequin, 'x' | 'y' | 'z' | 'cap' | 'penche' | 'roulis' | 'etire' | 'jambes' | 'placeDuGeste' | 'depuis'>

/** Celui qui se prépare à le frapper, et dans combien de temps son coup touche, en secondes. */
export interface VueDeMenace {
  x: number
  y: number
  z: number
  reste: number
}

/**
 * Ce que l'image montre du jeu, quel que soit le perso. Le jeu avance par pas réguliers ;
 * l'image tombe entre deux pas, et se place exactement à cet endroit.
 * Un perso qui a des pouvoirs à montrer l'étend dans son dossier.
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
  /** Ce qu'il porte à quelqu'un. Et ce qu'il est en train de prendre, ou de donner : où en est son geste, de 0 à 1. */
  porte: Charge | null = null
  remise: { readonly quoi: Objet; readonly donne: boolean; readonly place: number } | null = null
  /** De combien il se fait petit : 1 en glissade ou en roulade. Accroupi, autant que sa force. */
  bas = 0
  /** Ses semelles raclent le sol : il glisse. */
  racle = false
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
  /** Les mannequins, et celui qui le menace. */
  mannequins: readonly VueDeMannequin[] = []
  /** Ce qui arrive sur le perso, et si c'est le moment d'esquiver : son indicateur au-dessus de sa tête. */
  alerte: { alerte: GenreDAlerte | null; presse: boolean } = { alerte: null, presse: false }
  menace: VueDeMenace | null = null
  /** La barre vers laquelle il vole. */
  barreVisee: PriseDeBarre | null = null
  /** Il court sur un mur, le long ou vers le haut. */
  surUnMur = false
  /** Un mur à portée de bras : ses mains ne doivent pas passer au travers. */
  murProche: FaceDeMur | null = null

  /** Le passant le plus proche. */
  croise: Readonly<Record<'x' | 'y' | 'z', number>> | null = null
  /** La hauteur du sol à cet endroit, à portée de pied. Null : rien où se poser. */
  solSous: (x: number, z: number) => number | null = () => null

  private avantX = 0
  private avantY = 0
  private avantZ = 0
  private avantCap = 0
  private avantVx = 0
  private avantVz = 0
  private avantTrajet: Readonly<Trajet> = this.trajet
  private avantFait = 0
  private avantMannequins: Avant[] = []

  /** À appeler avant chaque pas de calcul. */
  retenir({ corps, trajet, adversaires }: Jeu): void {
    this.avantX = corps.x
    this.avantY = corps.y + corps.retard
    this.avantZ = corps.z
    this.avantCap = corps.cap
    this.avantVx = corps.vx
    this.avantVz = corps.vz
    this.avantTrajet = trajet
    this.avantFait = trajet.fait
    this.avantMannequins = adversaires.mannequins.map(({ x, y, z, cap, penche, roulis, etire, jambes, placeDuGeste, depuis }) => ({ x, y, z, cap, penche, roulis, etire, jambes, placeDuGeste, depuis }))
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
    this.surUnMur = ['course murale', 'grimpe'].includes(jeu.mouvement)
    const manque = (1 - part) * PAS
    this.depuisDebut = Math.max(0, jeu.depuisDebut - manque)
    this.porte = jeu.rue?.charge ?? null
    const { quoi = null, a = null } = jeu.rue?.remise ?? {}
    this.remise = quoi && { quoi, donne: a !== null, place: Math.min(1, this.depuisDebut / (a ? DONNE.dure : { sac: RAMASSE.sac.dure, chat: RAMASSE.chat.dure })[quoi]) }
    this.appui = jeu.appui
    this.angle = jeu.appui.angle - jeu.appui.rotation * manque
    this.suivreLesMannequins(jeu, part)
    this.trajet = jeu.trajet
    this.fait = melanger(jeu.trajet === this.avantTrajet ? this.avantFait : 0, jeu.trajet.fait, part)
    this.charge = jeu.charge
    this.racle = jeu.mouvement === 'glissade'
    if (!corps.auSol || !corps.bas) this.bas = 0
    else this.bas = jeu.mouvement === 'accroupi' ? jeu.charge : 1
    this.montee = corps.auSol && corps.vitesse > 0.1 ? corps.vy / corps.vitesse : 0
    this.prevoir(jeu)
    this.croise = this.chercherUnPassant(jeu)
    this.solSous = (x, z) => jeu.terrain.sol(x, z, 0.02, this.y + MARCHE)?.hauteur ?? null
    this.barreVisee = corps.auSol ? null : this.chercherUneBarre(jeu)
    this.murProche = this.chercherUnMur(jeu)
  }

  private suivreLesMannequins(jeu: Jeu, part: number): void {
    const { intouchable, pouvoirs, adversaires: { mannequins, menace } } = jeu
    this.mannequins = mannequins.map((mannequin, n) => this.placerUnMannequin(mannequin, this.avantMannequins[n] ?? mannequin, pouvoirs.parfaite, part))
    const quelquUn = menace.reste < Infinity && !intouchable && !menace.attaquant!.perdu ? this.mannequins[mannequins.indexOf(menace.attaquant!)]! : null
    this.menace = quelquUn && { x: quelquUn.x, y: quelquUn.y, z: quelquUn.z, reste: menace.reste }
    this.alerte = this.alerter(jeu, quelquUn)
  }

  /** Le coup ou la grosse attaque qui l'atteindra le plus tôt. Une grosse attaque ne se pare pas : rouge, puis le jaune du moment. */
  private alerter({ intouchable, pouvoirs, corps, boss }: Jeu, quelquUn: VueDeMannequin | null): Vue['alerte'] {
    const grosse = intouchable ? null : (boss?.menaceSur(corps.x, corps.z) ?? null)
    if (grosse && grosse.temps < (this.menace?.reste ?? Infinity)) return { alerte: 'imparable', presse: grosse.temps <= pouvoirs.parfaiteDeLoin }
    return quelquUn ? { alerte: quelquUn.alerte, presse: quelquUn.presse } : { alerte: null, presse: false }
  }

  private placerUnMannequin(mannequin: Mannequin, avant: Avant, parfaite: number, part: number): VueDeMannequin {
    // Déjà esquivé, son coup ne menace plus personne.
    const menace = mannequin.avantLeCoup < Infinity && !mannequin.perdu && !mannequin.trompe
    const presse = menace && mannequin.avantLeCoup <= parfaite
    const { etat, depuis, prepare, depuisTour, arret, reaction, miroir, pris, chancelle, secoue, plie, vol, roule, seReleve, attaque, auSol, contreUnMur, depuisPare, etire, jambes, enPlace, geste, placeDuGeste, coupe, humeur, depuisHumeur, vx, vy, vz, cap } = mannequin
    const place = depuis < prepare ? (TOUCHE * depuis) / prepare : Math.min(1, TOUCHE + ((1 - TOUCHE) * (depuis - prepare)) / SE_REPREND)
    return {
      ...entreDeux(avant, mannequin, part),
      etire: melanger(avant.etire, etire, part),
      jambes: jambes && entreDeux(avant.jambes ?? jambes, jambes, part),
      // Un nouveau geste vient de commencer : il ne vient pas de l'ancien.
      placeDuGeste: depuis < avant.depuis ? placeDuGeste : melanger(avant.placeDuGeste, placeDuGeste, part),
      ...{ etat, depuis, place, depuisTour, arret, reaction, miroir, pris, chancelle, secoue, plie, vol, roule, seReleve, attaque, auSol, contreUnMur, depuisPare, enPlace, geste, coupe, humeur, depuisHumeur, vx, vy, vz },
      alerte: !menace ? null : mannequin.imparable ? 'imparable' : presse ? 'maintenant' : 'coup',
      presse,
      avance: vx * Math.sin(cap) + vz * Math.cos(cap),
      cote: vx * Math.cos(cap) - vz * Math.sin(cap),
    }
  }

  private chercherUnPassant({ rue }: Jeu): Vue['croise'] {
    let [qui, proche]: [Vue['croise'], number] = [null, 8]
    for (const passant of rue?.passants.tous ?? []) {
      const loin = Math.hypot(passant.x - this.x, passant.z - this.z)
      if (loin < proche && Math.abs(passant.y - this.y) < 2) [qui, proche] = [passant, loin]
    }
    return qui
  }

  protected chercherUnMur({ terrain }: Jeu): FaceDeMur | null {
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
    this.avantLeSol = tempsDeChute(jeu, this.vy, this.y - sol.hauteur)
    const hauteur = jeu.sommet - sol.hauteur
    this.vaRouler = !jeu.pouvoirs.retombeASaFacon(jeu, hauteur) && vaRouler(jeu, hauteur, this.avantLeSol)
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
