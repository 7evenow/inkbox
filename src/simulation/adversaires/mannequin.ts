import { angleCourt, borner, enRadians } from '../../commun/maths'
import type { Mannequin as SaPlace } from '../../ville/elements'
import { MARCHE, MARCHE_EN_LAIR, RAYON, RAYON_PIEDS } from '../corps'
import type { Mur, Terrain } from '../terrain'
import { DEGATS, DEGATS_D_ENCRE, IMPARABLES, PLUS_FORT, PORTEE, REPOUSSE } from '../ennemis/armes'
import { A_DECOUVERT, cout, estUneFin, VIE } from '../ennemis/vie'
import type { Effet, Reaction, Vol } from './effets'

export type EtatDeMannequin =
  | 'garde'
  | 'encaisse'
  | 'attaque'
  /** Les bras devant lui : les coups ne lui font rien. Puis on lui a ouvert sa garde. */
  | 'couvert'
  | 'ouvert'
  | 'sonné'
  /** Un coup net l'a traversé : il tient encore debout. */
  | 'tranché'
  /** Une scène le tient : c'est elle qui le place, et choisit son geste. */
  | 'scène'
  /** Coupé en deux : ses moitiés tombent chacune de son côté. */
  | 'fendu'
  /** Le perso lui tient la tête. */
  | 'saisi'
  | 'tenu'
  | 'suspendu'
  | 'projeté'
  /** Ses jambes sont parties : il tombe. Contre un mur, il y reste collé et glisse jusqu'en bas. */
  | 'fauché'
  | 'plaqué'
  | 'écrasé'
  /** Il n'était que sonné : il se remet debout. */
  | 'relève'
  | 'défait'
  | 'revient'

/** Un coup le fait chanceler, puis il se remet en garde : en combien de temps, selon où il l'a pris, comme dans animations_reactions.py. En secondes. */
/** Pris dans le dos ou de côté, il ne se retourne pas d'un coup. De face, c'est à moins de cet angle, comme un cosinus. */
const DE_FACE = 0.45
/** Poussé dans le dos, il se rattrape d'un grand pas : ça lui prend ce temps-là. Il se retourne ensuite, à partir de ce moment. En secondes. */
const [DANS_LE_DOS, SE_RETOURNE] = [0.67, 0.3]
/** Ce que pèse un coup paré, comparé à un coup qui touche. Et un coup qui le soulève, ou qui le jette. */
const [PARE, SOULEVE, JETTE] = [0.4, 1.1, 1.3]
export const ENCAISSE: Readonly<Record<Reaction, number>> = { côté: 0.5, visage: 0.56, ventre: 0.6, tour: 0.62, dessus: 0.74, secousse: 0.34, fort: 0.84 }
/** Il reste couvert ce temps-là après le dernier coup paré. Sa garde ouverte, il est à découvert pendant ce temps. En secondes. */
const COUVERT = 1.4
export const OUVERT = 1.3
/** Il lâche prise tout seul après ce temps. */
const SAISI = 0.6
/** Tranché, il s'ouvre après ce temps, en secondes, et ça le jette en l'air, en arrière. */
const TRANCHE = 0.52
const S_OUVRE: Effet = { genre: 'projette', plie: false, pousse: -1.4, monte: 6, vol: 'vrille' }
const SILENCE = 0.16
/** Plus loin que ça de sa place, il est égaré. En mètres. */
const EGARE = 1.5
/** Fauché, il touche le sol après ce temps. Plaqué contre un mur, il y glisse pendant ce temps, à cette vitesse au plus. */
export const FAUCHE = 0.46
export const PLAQUE = 1
const GLISSE = 4
/** Son dos touche le mur quand son milieu en est à cette distance. Il n'y reste que si le sol n'est pas plus bas que ça. En mètres. */
const [EPAISSEUR, SOL_PROCHE] = [0.24, 2.5]
/** Coupé en deux, il se défait après ce temps, en secondes. */
export const FENDU = 0.85
/** Écrasé, il reste au sol ce temps-là avant de se défaire en encre, et se reforme en ce temps. */
const AU_SOL = 0.75
export const REVIENT = 0.7
/** Sonné sur le dos, il y reste ce temps-là, puis se relève en ce temps. À partir de cette part, il est assez debout pour prendre un coup. En secondes. */
export const [AU_TAPIS, RELEVE] = [1.3, 1]
const PRESQUE_DEBOUT = 0.85
/** Arrivé au sol plus vite que ça, à plat, il roule plus longtemps. En m/s et en secondes. */
const [ROULE_DES, ROULE] = [5, 1.1]
/** Son attaque : où elle touche dans son animation, comme `IMPACT` dans animations_combat.py, et le temps qu'il met ensuite à se reprendre. */
export const TOUCHE = 0.65
export const SE_REPREND = 0.5
/** Il s'élance à la fin de sa préparation, pendant ce temps, sur cette distance au plus, et vise à cette distance du perso. */
const [ELAN, BOND, ALLONGE] = [0.15, 3.4, 1.2]
/** Trompé, il vise plus près : son poing traverse le perso. Lui aussi peut alors lui passer au travers, pendant ce temps après le coup. En mètres et en secondes. */
const [AU_TRAVERS, LE_TRAVERSE] = [0.8, 0.4]
/** Trompé par une esquive parfaite, il titube pendant ce temps. */
const TITUBE = 1.8
/** Combien de temps il reste ainsi, sans rien d'autre pour l'en sortir. */
const DUREES = { couvert: COUVERT, ouvert: OUVERT, sonné: TITUBE, saisi: SAISI } as const
/** Il rejoint sa place en l'air avec cette vivacité, et sa poussée s'use à cette vitesse. */
const [MONTEE, USURE] = [9, 6]
/** Sur ses talons ou en roulant, il glisse plus loin. */
const GLISSADE = 3.4
const GRAVITE = 24
/** Plié en deux, il vole plus loin avant de retomber. */
const PLANE = 0.6
/** Les pieds pris dans l'encre, un coup ne le pousse plus que de cette part. */
const COLLE = 0.12
/** Il se tourne vers le perso, en radians par seconde : quand il attend, et quand un coup part. */
const [SUIT, PIVOT] = [3, 14]
/** Il ne s'occupe du perso que s'il est à cette distance. */
const ATTENTIF = 14
/** Un coup à mains nues porte à cette distance, avant ce qu'ajoute une arme. En mètres. */
const ATTEINT = 1.75
/** Le perso ne lui passe pas au travers : il le pousse. */
const LARGEUR = 0.55
const HAUTEUR = 1.6
/** Le tour complet que lui fait faire un coup de pied, en secondes. */
export const UN_TOUR = 0.42

/** Ce que voit un mannequin du perso. */
export interface Vis {
  readonly x: number
  readonly y: number
  readonly z: number
}

/** Ce que fait quelqu'un de la bande tant qu'il est debout et que rien ne lui arrive. Un mannequin d'encre, lui, attend en garde. */
export type Humeur = 'traine' | 'marche' | 'court' | 'nargue' | 'combat' | 'empoigne' | 'vide' | 'fuit'
/** Il change d'allure avec cette vivacité. Il se tourne vers où il va à cette vitesse, en radians par seconde. */
const [ELANCE, TOURNE] = [8, 9]
/** À bout, un coup ordinaire l'achève aussi, passé ce temps, en secondes : personne ne le garde debout sans fin. */
const ASSEZ = 0.35
/** Tombé de plus haut que ça, il ne se relève pas, en mètres. */
const TROP_HAUT = 9
/** Disparu sans se défaire : il n'est plus là depuis longtemps, en secondes. */
const LONGTEMPS = 1e6

/** Où il est, et comment il est tourné, en radians. */
export interface Placement {
  x: number
  y: number
  z: number
  cap: number
  penche: number
  roulis: number
}

function frappeFort(arme: SaPlace['arme'], attaque: number): boolean {
  const lequel = arme && IMPARABLES[arme]
  return lequel !== undefined && attaque % lequel.sur === lequel.rang
}

/** Un adversaire : un mannequin d'encre, ou quelqu'un de la bande s'il a une arme. Il encaisse, vole, tombe, puis revient à sa place. Provoqué, il se défend : `Menace` décide quand, et `Bande` ce que font ses membres entre deux coups. */
export class Mannequin {
  x = 0
  y = 0
  z = 0
  vx = 0
  vy = 0
  vz = 0
  cap = 0
  etat: EtatDeMannequin = 'garde'
  /** Temps depuis le début de cet état. */
  depuis = 0
  /** Où il a pris le dernier coup, et si c'était de l'autre côté. */
  reaction: Reaction = 'côté'
  miroir = false
  /** D'où venait ce coup, vu de lui. */
  pris: 'devant' | 'derrière' | 'gauche' | 'droite' = 'devant'
  /** Le dernier coup qui l'a secoué : le combientième, vers où, et avec quelle force. */
  secoue = { n: 0, dx: 0, dz: 0, force: 0 }
  /** En l'air : plié en deux, plutôt que cambré. S'il tourne en volant, et s'il roule en arrivant au sol. */
  plie = false
  vol: Vol | null = null
  roule = false
  /** Renversé par une riposte : il se relèvera. */
  seReleve = false
  /** Temps depuis qu'il est de nouveau debout. */
  depuisReleve = Infinity
  /** Laquelle de ses attaques il donne : chacune son tour. */
  attaque = 0
  /** Le coup qu'il donne ne s'arrête pas : il faut l'esquiver. */
  get imparable(): boolean {
    return this.etat === 'attaque' && frappeFort(this.depart.arme, this.attaque)
  }

  /** Un boss : on ne le saisit pas, on ne le jette pas, on ne l'achève pas d'un coup. */
  get estUnBoss(): boolean {
    return false
  }

  /** Jusqu'où porte son coup, en mètres. */
  get allonge(): number {
    return ATTEINT + PORTEE[this.depart.arme ?? 'poings']
  }

  /** Ce que coûte son coup, et de combien il repousse, en nombre de fois l'ordinaire. */
  get degats(): number {
    const { arme } = this.depart
    return (arme ? DEGATS[arme] : DEGATS_D_ENCRE) * (this.imparable ? PLUS_FORT : 1)
  }

  get repousse(): number {
    const { arme } = this.depart
    return (arme ? REPOUSSE[arme] : 1) * (this.imparable ? PLUS_FORT : 1)
  }

  /** Et le prochain ? */
  get prochainImparable(): boolean {
    return frappeFort(this.depart.arme, this.attaque + 1)
  }

  /** Temps depuis qu'un coup le fait tourner sur lui-même. */
  depuisTour = Infinity
  /** Ses pieds, ou son dos, touchent le sol. */
  auSol = true
  /** Tout s'arrête un instant quand un coup le touche. */
  arret = 0
  /** À quelle vitesse il vient de s'écraser, en m/s. */
  choc = 0
  /** Le temps que met son coup à partir, et s'il porte à ce pas. */
  prepare = 0
  tape = false
  /** Tranché, il s'ouvre après ce temps-là, et à ce pas. */
  private ouvreApres = TRANCHE
  ouvre = false
  /** Défait contre un mur : il se défait dans cette pose. */
  contreUnMur = false
  /** Lancé à bout de bras : ceux qu'il heurte partent avec lui. */
  lance = false
  /** C'est le perso qui vient de le jeter : il n'a encore heurté personne. */
  jete = false
  /** Temps depuis le dernier coup paré, et combien il en a paré depuis qu'il se couvre. */
  depuisPare = Infinity
  pares = 0
  /** Le perso a esquivé au dernier moment : son coup va l'emporter. */
  trompe = false
  /** Le perso a esquivé : il frappe là où il était. */
  perdu = false
  /** Ses pieds sont pris dans l'encre du perso : il ne peut plus s'élancer. Frappé, elle le retient : il s'envole, mais retombe sur place. */
  englue = false
  retenu = false
  /** Un coup part vers lui : il lui fait face. */
  vise = false
  /** Tenu en l'air, il se couche en arrière de cet angle, en radians. */
  penche = 0
  /** Dans une scène, il penche aussi à sa gauche. Son geste, et où il en est, de 0 à 1. */
  roulis = 0
  geste = ''
  placeDuGeste = 0
  /** Dans une scène, il s'étire dans sa longueur, de cette part. Déchiré en deux, ses jambes sont ailleurs. */
  etire = 1
  jambes: Placement | null = null
  /** Il se défait dans la pose où la scène l'a laissé. */
  enPlace = false
  /** Coupé en deux : vers où part sa première moitié, de longueur 1, et à quelle vitesse. L'autre part à l'opposé. `vole` : il était en l'air. */
  coupe: { x: number; y: number; z: number; ecarte: number; vole: boolean } | null = null
  /** Suspendu : à cette hauteur, et pendant ce temps. */
  private hauteur = 0
  private reste = 0
  /** Vers où il va s'élancer. */
  private elanX = 0
  private elanZ = 0

  /** De la bande : ce qui lui reste, et depuis combien de temps il n'a plus rien. Un mannequin d'encre n'en a pas : la fin d'un enchaînement l'achève toujours. */
  vie = Infinity
  private depuisABout = 0
  /** D'où il a commencé à tomber. */
  private sommet = 0
  /** Le coup qui l'achève l'a touché : plus rien ne le relance. */
  vaincu = false
  /** Combien de coups il a pris là-haut depuis qu'il a quitté le sol. Renvoyé au sol, il faut qu'il se relève avant d'y remonter. */
  envol = 0
  doitSeRelever = false

  /** Il en veut à quelqu'un d'autre que le perso : c'est lui qu'il regarde. */
  proie: Vis | null = null

  /** De la bande : ce qu'il fait debout, depuis combien de temps, et vers où il marche, en m/s. */
  humeur: Humeur = 'combat'
  depuisHumeur = 0
  allure: { x: number; z: number } | null = null

  constructor(public depart: SaPlace) {
    this.revenir()
  }

  /** Il peut être touché. */
  get debout(): boolean {
    return this.surSesPieds || (this.enLAir && !this.vaincu)
  }

  get surSesPieds(): boolean {
    return ['garde', 'encaisse', 'attaque', 'couvert', 'ouvert', 'sonné', 'saisi'].includes(this.etat) || (this.etat === 'relève' && this.depuis > RELEVE * PRESQUE_DEBOUT)
  }

  /** Il ne se relèvera pas : il éclate, ou il a déjà éclaté. */
  get fini(): boolean {
    return !this.seReleve && ['projeté', 'fauché', 'plaqué', 'écrasé', 'fendu', 'défait', 'revient'].includes(this.etat)
  }

  /** Sonné sur le dos, ou en train de se relever. */
  get auTapis(): boolean {
    return this.etat === 'relève' || (this.etat === 'écrasé' && this.seReleve)
  }

  /** Le prochain coup peut le finir. */
  get sansDefense(): boolean {
    return this.etat === 'sonné' || this.etat === 'ouvert' || (this.aBout && this.surSesPieds)
  }

  /** Il ne tient plus que par miracle. */
  get aBout(): boolean {
    return this.vie <= 0
  }

  /** À mains nues, ils sont si solides qu'un coup ordinaire ne les arrête pas quand ils frappent. */
  private get solide(): boolean {
    return this.depart.arme === 'poings' && this.etat === 'attaque' && !this.aBout
  }

  get enLAir(): boolean {
    return this.etat === 'suspendu' || this.etat === 'projeté'
  }

  /** Le temps avant que son coup porte. Infini s'il n'attaque pas, ou s'il a déjà frappé. */
  get avantLeCoup(): number {
    return this.etat === 'attaque' && this.depuis < this.prepare ? this.prepare - this.depuis : Infinity
  }

  /** Il se prépare à frapper : là où il sera quand son coup portera. */
  get arrivee(): { x: number; z: number } {
    const elan = Math.min(ELAN, this.avantLeCoup)
    return { x: this.x + this.elanX * elan, z: this.z + this.elanZ * elan }
  }

  /** Il se prépare à frapper, pendant ce temps. */
  attaquer(prepare: number): void {
    this.allure = null
    this.prepare = prepare
    this.attaque++
    this.trompe = this.perdu = false
    this.passer('attaque')
  }

  /** Un coup qui en prépare un autre : il chancelle, ou part sur ses talons, mais ça ne l'achève pas. */
  bousculer(reaction: Reaction, miroir: boolean, pousse: number, dx: number, dz: number, arret: number): void {
    this.arret = this.solide ? Math.min(arret, 0.03) : arret
    if (this.solide) return this.secouer(dx, dz, 1)
    this.accuser(dx, dz, 1)
    Object.assign(this, { reaction, miroir, vx: dx * pousse, vz: dz * pousse, depuisTour: Infinity })
    this.passer('encaisse')
  }

  /** Il prend ce coup de là d'où il vient : de face, il fait face à celui qui frappe ; de dos ou de côté, il reste tourné comme il est. */
  private accuser(dx: number, dz: number, force: number): void {
    const vers = Math.atan2(-dx, -dz)
    const face = this.estUnBoss ? 1 : Math.cos(vers - this.cap)
    if (face > DE_FACE) this.cap = vers
    this.pris = face > DE_FACE ? 'devant' : face < -DE_FACE ? 'derrière' : Math.sin(vers - this.cap) > 0 ? 'gauche' : 'droite'
    this.secouer(dx, dz, force)
  }

  private secouer(dx: number, dz: number, force: number): void {
    this.secoue = { n: this.secoue.n + 1, dx, dz, force }
  }

  /** Combien de temps le dernier coup le fait chanceler. */
  get chancelle(): number {
    return this.pris === 'derrière' && this.reaction !== 'tour' ? Math.max(DANS_LE_DOS, ENCAISSE[this.reaction]) : ENCAISSE[this.reaction]
  }

  /** Un coup part vers lui : il lève sa garde. */
  seCouvrir(): void {
    this.depuisPare = Infinity
    this.pares = 0
    this.passer('couvert')
  }

  /** Il arrête le coup, et recule à peine. Le coup gardé, lui, ouvre sa garde. */
  parer(dx: number, dz: number, arret: number, casse: boolean): void {
    this.arret = arret
    this.vx = dx * 1.6
    this.vz = dz * 1.6
    this.cap = Math.atan2(-dx, -dz)
    this.secouer(dx, dz, casse ? 1 : PARE)
    this.depuisPare = 0
    this.pares++
    this.passer(casse ? 'ouvert' : 'couvert')
  }

  /** Le perso lui attrape la tête. */
  saisir(): void {
    if (this.surSesPieds) this.passer('saisi')
  }

  /** L'encre s'enroule autour de lui : il ne peut plus ni frapper, ni se couvrir, ni retomber. Sans défense, il le reste. */
  ligoter(suspension: number): void {
    if (this.enLAir) this.suspendre(this.y, suspension)
    else if (!this.sansDefense) this.saisir()
  }

  /** Une scène commence sur lui : il ne se défend plus, et elle l'emmène où elle veut. */
  offrir(): void {
    this.trompe = this.perdu = this.seReleve = false
    this.vx = this.vy = this.vz = this.arret = 0
    this.depuisTour = Infinity
    this.passer('scène')
  }

  /** Dans une scène, ce qu'il joue, et où il en est, de 0 à 1. */
  jouer(geste: string, place: number, nouveau: boolean): void {
    if (nouveau) this.depuis = 0
    this.geste = geste
    this.placeDuGeste = place
  }

  /** Un autre prend tout le monde de court : il ne frappe plus. */
  renoncer(): void {
    this.trompe = this.perdu = false
    if (this.etat === 'attaque') this.passer('garde')
  }

  /** Poussé loin de sa place, il y retourne quand personne ne regarde. */
  rentrer(): void {
    const { x, y, z } = this.depart
    if (this.etat === 'garde' && Math.hypot(this.x - x, this.y - y, this.z - z) > EGARE) this.revenir()
  }

  /** Neuf, à sa place. */
  revenir(): void {
    const { x, y, z, cap } = this.depart
    Object.assign(this, { x, y, z, cap: enRadians(cap), vx: 0, vy: 0, vz: 0, arret: 0, vise: false, tape: false, ouvre: false, trompe: false, perdu: false, contreUnMur: false, seReleve: false, coupe: null, jambes: null, enPlace: false, roulis: 0, depuisReleve: Infinity, vaincu: false, envol: 0, doitSeRelever: false, vie: this.depart.arme ? VIE[this.depart.arme] : Infinity, lance: false, jete: false, depuisTour: Infinity, depuisPare: Infinity, englue: false, retenu: false })
    this.passer('garde')
    this.allure = null
    this.prendre(this.depart.arme ? 'traine' : 'combat')
    if (this.depart.surgit) this.disparaitre()
  }

  /** Quelqu'un de la bande, avec une arme, ou ses poings. */
  get humain(): boolean {
    return this.depart.arme !== undefined
  }

  /** Il ne pense plus qu'à s'enfuir. */
  get fuit(): boolean {
    return this.humeur === 'fuit'
  }

  /** Il n'est nulle part. */
  get absent(): boolean {
    return this.etat === 'défait' && this.depuis >= LONGTEMPS
  }

  /** Il change d'humeur. */
  prendre(humeur: Humeur): void {
    if (humeur === this.humeur) return
    this.humeur = humeur
    this.depuisHumeur = 0
  }

  /** Quelqu'un de la bande arrive là, sur ses jambes. */
  arriver(x: number, y: number, z: number, cap: number): void {
    this.revenir()
    Object.assign(this, { x, y, z, cap })
    this.passer('garde')
  }

  /** Sa place est là, désormais. `cap` en radians. */
  demenager(x: number, y: number, z: number, cap: number): void {
    this.depart = { ...this.depart, x, y, z, cap: (cap * 180) / Math.PI }
    this.arriver(x, y, z, cap)
  }

  /** Il se forme là, tourné vers `proie`. Pour ceux qui ne sont nulle part. */
  surgir(x: number, y: number, z: number, cap: number, proie: Vis): void {
    this.revenir()
    Object.assign(this, { x, y, z, cap, proie })
    this.passer('revient')
  }

  /** Il se défait sur place, et n'est plus là. */
  disparaitre(): void {
    this.proie = null
    this.allure = null
    this.seReleve = false
    this.passer('défait')
    // Personne ne le voit partir : lui n'est pas en encre, il ne se défait pas.
    if (this.humain) this.depuis = LONGTEMPS
  }

  /** Un coup le touche. `dx`, `dz` : sa direction. `suspension` : combien de temps il peut rester en l'air. */
  recevoir(coup: Effet, dx: number, dz: number, arret: number, suspension: number): void {
    const subi = this.subir(coup)
    // Il redescend : plus rien ne l'y retient.
    const effet: Effet = subi.genre === 'suspend' && this.doitSeRelever ? { genre: 'projette', plie: true, pousse: subi.pousse, monte: 2, releve: true } : subi
    this.arret = arret
    if (effet.genre === 'eclate') {
      this.enPlace = true
      this.arret = 0
      return this.passer('défait')
    }
    if (effet.genre === 'encaisse' && effet.reaction !== 'fort' && this.solide) {
      this.arret = Math.min(arret, 0.03)
      this.secouer(dx, dz, 1)
      return
    }
    // Déjà en l'air, l'encre le tient encore.
    this.retenu = this.englue || (this.retenu && this.enLAir)
    const pousse = effet.pousse * (this.retenu ? COLLE : 1)
    this.vx = dx * pousse
    this.vz = dz * pousse
    this.vy = 0
    if (effet.genre === 'encaisse' || effet.genre === 'projette' || effet.genre === 'fauche') this.accuser(dx, dz, effet.genre === 'encaisse' ? 1 : JETTE)
    else {
      this.cap = Math.atan2(-dx, -dz)
      this.secouer(dx, dz, SOULEVE)
    }
    this.depuisTour = Infinity
    this.vol = null
    this.seReleve = 'releve' in effet && effet.releve === true
    if (effet.genre === 'encaisse') {
      this.reaction = effet.reaction
      this.miroir = effet.miroir
      return this.passer('encaisse')
    }
    if (effet.genre === 'fauche') return this.passer('fauché')
    if (effet.genre === 'tranche') {
      this.ouvreApres = effet.apres ?? TRANCHE
      return this.passer('tranché')
    }
    if (effet.genre === 'fend') return this.seFendre(effet, dx, dz)
    this.plie = effet.plie
    if (effet.genre === 'projette') {
      this.vy = effet.monte
      this.vol = effet.vol ?? null
      return this.passer('projeté')
    }
    if (effet.tourne) this.depuisTour = 0
    this.suspendre(this.y + effet.monte, suspension)
  }

  /** Sa vie cachée baisse. Ce que ce coup lui fait vraiment : une fin d'enchaînement ne l'achève que s'il n'a plus rien, et s'il n'a plus rien, tout l'achève. */
  private subir(effet: Effet): Effet {
    if (!this.humain) {
      this.vaincu = estUneFin(effet)
      return effet
    }
    const deja = this.aBout && this.depuisABout > ASSEZ
    if (!this.aBout) this.depuisABout = 0
    this.vie -= cout(effet) * (this.etat === 'sonné' || this.etat === 'ouvert' ? A_DECOUVERT : 1)
    if (estUneFin(effet)) {
      this.vaincu = this.aBout
      return this.vaincu ? effet : ({ ...effet, releve: true } as Effet)
    }
    if (effet.genre === 'fend' || effet.genre === 'eclate') {
      this.vaincu = true
      return effet
    }
    this.vaincu = deja && (effet.genre === 'encaisse' || effet.genre === 'suspend')
    return this.vaincu ? { genre: 'projette', plie: true, pousse: Math.max(3, effet.pousse), monte: 3.2 } : effet
  }

  /** Une scène l'achève, quoi qu'il lui reste. */
  condamner(): void {
    if (this.humain) this.vie = 0
  }

  /** Il est coupé en deux, dans le plan de celui qui le regarde : 0 de haut en bas, 90 à plat. */
  private seFendre({ angle, monte, ecarte }: Effet & { genre: 'fend' }, dx: number, dz: number): void {
    const [sin, cos] = [Math.sin(enRadians(angle)), Math.cos(enRadians(angle))]
    this.vy = monte
    this.passer('fendu')
    this.coupe = { x: dz * cos, y: sin, z: -dx * cos, ecarte, vole: monte > 0 }
  }

  /** Celui qui le tirait le lâche à toute vitesse. */
  lancer(vx: number, vy: number, vz: number): void {
    const effet = this.subir({ genre: 'projette', plie: true, pousse: 0, monte: 0 })
    this.seReleve = 'releve' in effet
    Object.assign(this, { vx, vy, vz, plie: true, vol: 'vrille', lance: true, jete: true })
    this.passer('projeté')
  }

  /** Il reste en l'air à cette hauteur, pendant ce temps. */
  suspendre(hauteur: number, duree: number): void {
    this.hauteur = hauteur
    this.reste = duree
    this.passer('suspendu')
  }

  /** On le tire jusque-là. `arrache` : où en est son geste quand le perso l'attire, de 0 à 1. */
  porter(x: number, y: number, z: number, dt: number, arrache: number | null = null): void {
    this.vx = (x - this.x) / dt
    this.vz = (z - this.z) / dt
    Object.assign(this, { x, y, z, plie: true, vol: null })
    if (this.etat !== 'tenu') this.passer('tenu')
    this.geste = arrache === null ? 'Emporte' : 'Ramene'
    this.placeDuGeste = arrache ?? 0
  }

  /** Lâché devant lui, encore sonné. `ouvert` : il était déjà sans défense, et le reste. */
  poser(terrain: Terrain, suspension: number, ouvert = false): void {
    this.vx = this.vy = this.vz = 0
    const sol = terrain.sol(this.x, this.z, RAYON_PIEDS, this.y + MARCHE)
    if (sol && this.y - sol.hauteur < 0.6) {
      this.y = sol.hauteur
      this.miroir = false
      this.pris = 'devant'
      this.reaction = 'ventre'
      this.passer(ouvert ? 'ouvert' : 'encaisse')
    } else this.suspendre(this.y, suspension)
  }

  /** Avance d'un pas. Renvoie vrai s'il vient de s'écraser. `retour` : au bout de combien de temps il se reforme. */
  avancer(terrain: Terrain, perso: Vis, fond: number, retour: number, dt: number): boolean {
    this.tape = this.ouvre = false
    if (this.arret > 0) {
      this.arret -= dt
      return false
    }
    if (this.surSesPieds) {
      this.envol = 0
      this.doitSeRelever = false
    }
    this.depuis += dt
    this.depuisTour += dt
    this.depuisPare += dt
    this.depuisReleve += dt
    this.depuisHumeur += dt
    this.depuisABout += dt
    if (this.etat === 'garde' && this.humain) {
      this.vivre(terrain, perso, dt)
      return false
    }
    switch (this.etat) {
      case 'garde':
      case 'encaisse':
        if (this.etat === 'garde' || this.pris === 'devant' || this.depuis > SE_RETOURNE) this.regarder(perso, dt)
        if (this.etat === 'encaisse' && this.depuis >= this.chancelle) this.passer(this.aBout ? 'sonné' : 'garde')
        this.laisserPasser(perso)
        this.freiner(dt, this.etat === 'encaisse' && this.reaction === 'fort' ? GLISSADE : USURE)
        this.glisser(terrain, dt)
        this.suivreLeSol(terrain)
        return false
      case 'attaque':
        this.frapper(perso, dt)
        this.glisser(terrain, dt)
        this.suivreLeSol(terrain)
        return false
      case 'couvert':
      case 'saisi':
      case 'ouvert':
      case 'sonné':
        if (this.etat === 'couvert') this.regarder(perso, dt)
        if (this.depuis >= DUREES[this.etat]) this.passer('garde')
        this.laisserPasser(perso)
        this.freiner(dt)
        this.glisser(terrain, dt)
        this.suivreLeSol(terrain)
        return false
      case 'tranché':
        this.laisserPasser(perso)
        this.freiner(dt)
        this.glisser(terrain, dt)
        this.suivreLeSol(terrain)
        if (this.etat === 'tranché' && this.depuis >= this.ouvreApres) {
          this.recevoir(S_OUVRE, -Math.sin(this.cap), -Math.cos(this.cap), SILENCE, 0)
          this.ouvre = true
        }
        return false
      case 'suspendu':
        this.reste -= dt
        this.y += (this.hauteur - this.y) * (1 - Math.exp(-MONTEE * dt))
        this.freiner(dt)
        this.glisser(terrain, dt)
        if (this.reste <= 0) this.retomber()
        return false
      // Quelqu'un le porte, ou une scène.
      case 'tenu':
      case 'scène':
        return false
      case 'projeté':
        return this.voler(terrain, fond, dt)
      case 'fendu': {
        const haut = this.y
        this.vy -= GRAVITE * dt
        this.freiner(dt, GLISSADE)
        this.glisser(terrain, dt)
        this.y = Math.max(terrain.sol(this.x, this.z, RAYON_PIEDS, haut + MARCHE)?.hauteur ?? -Infinity, haut + this.vy * dt)
        if (this.depuis >= FENDU || this.y < fond) this.passer('défait')
        return false
      }
      case 'fauché':
        this.freiner(dt)
        this.glisser(terrain, dt)
        if (this.depuis < FAUCHE) return false
        this.choc = 6
        this.roule = false
        this.passer('écrasé')
        return true
      case 'plaqué':
        this.vy = Math.max(-GLISSE, this.vy - GRAVITE * dt)
        this.y = Math.max(terrain.sol(this.x, this.z, RAYON_PIEDS, this.y + MARCHE)?.hauteur ?? -Infinity, this.y + this.vy * dt)
        if (this.depuis >= PLAQUE) this.passer(this.seReleve ? 'relève' : 'défait')
        return false
      case 'écrasé':
        this.freiner(dt, this.roule ? GLISSADE : USURE)
        this.glisser(terrain, dt)
        if (this.seReleve) {
          if (this.depuis >= AU_TAPIS) this.passer('relève')
        } else if (this.depuis >= (this.roule ? ROULE : AU_SOL)) this.passer('défait')
        return false
      case 'relève':
        this.regarder(perso, dt)
        this.freiner(dt)
        this.glisser(terrain, dt)
        this.suivreLeSol(terrain)
        if (this.depuis < RELEVE) return false
        this.depuisReleve = 0
        this.passer('garde')
        return false
      case 'défait':
        if (this.depuis >= retour) {
          this.revenir()
          if (!this.humain) this.passer('revient')
        }
        return false
      case 'revient':
        if (this.depuis >= REVIENT) this.passer('garde')
        return false
    }
  }

  /** Plus rien ne le tient en l'air. Quelqu'un de la bande se relève s'il lui reste de quoi. */
  private retomber(): void {
    if (this.humain) {
      this.vaincu = this.aBout
      this.seReleve = !this.vaincu
    }
    this.passer('projeté')
  }

  protected passer(etat: EtatDeMannequin): void {
    this.etat = etat
    // Défait, il garde ce qu'il avait : écrasé au sol, ou éclaté contre un mur.
    if (etat !== 'défait') this.auSol = !this.enLAir
    this.depuis = 0
    this.etire = 1
    if (!this.enPlace) this.penche = this.roulis = 0
    if (etat === 'plaqué') this.contreUnMur = true
    if (etat === 'relève') this.contreUnMur = this.seReleve = false
  }

  /** Il suit le perso des yeux, puis s'élance là où il était à cet instant : après, bouger suffit pour l'éviter. */
  private frapper(perso: Vis, dt: number): void {
    const { depuis, prepare } = this
    if (depuis < prepare - ELAN) {
      this.vx = this.vz = 0
      if (this.perdu) return
      this.regarder(perso, dt, PIVOT)
      const loin = Math.hypot(perso.x - this.x, perso.z - this.z)
      const vite = borner(loin - (this.trompe ? AU_TRAVERS : ALLONGE + PORTEE[this.depart.arme ?? 'poings']), 0, this.englue ? 0 : BOND) / ELAN
      this.elanX = Math.sin(this.cap) * vite
      this.elanZ = Math.cos(this.cap) * vite
    } else if (depuis < prepare) {
      this.vx = this.elanX
      this.vz = this.elanZ
    } else {
      this.tape = depuis - dt < prepare
      if (this.tape) this.vx = this.vz = 0
      if (this.trompe && depuis >= prepare + 0.12) this.passer('sonné')
      else if (depuis >= prepare + SE_REPREND) this.passer('garde')
    }
  }

  /** Debout, il va où sa bande l'envoie, tourné vers sa route, ou vers le perso s'il est en garde. */
  private vivre(terrain: Terrain, perso: Vis, dt: number): void {
    const { allure, humeur } = this
    const part = 1 - Math.exp(-ELANCE * dt)
    this.vx += ((allure?.x ?? 0) - this.vx) * part
    this.vz += ((allure?.z ?? 0) - this.vz) * part
    const route = allure && humeur !== 'combat' && Math.hypot(allure.x, allure.z) > 0.2
    if (route) this.regarder({ x: this.x + allure.x, y: 0, z: this.z + allure.z }, dt, TOURNE)
    else this.regarder(perso, dt, humeur === 'traine' ? SUIT : this.vise ? PIVOT : TOURNE)
    if (humeur !== 'empoigne' && humeur !== 'vide' && humeur !== 'traine') this.laisserPasser(perso)
    this.glisser(terrain, dt)
    this.suivreLeSol(terrain)
  }

  private regarder({ x, z }: Vis, dt: number, vivacite = this.vise ? PIVOT : SUIT): void {
    const [ex, ez] = [x - this.x, z - this.z]
    const loin = Math.hypot(ex, ez)
    if (loin > ATTENTIF || loin < 0.05) return
    const vif = vivacite * dt
    this.cap += borner(angleCourt(Math.atan2(ex, ez) - this.cap), -vif, vif)
  }

  /** Le perso arrive sur lui : il s'écarte, sans jamais le ralentir. */
  private laisserPasser({ x, y, z }: Vis): void {
    const [ex, ez] = [this.x - x, this.z - z]
    const loin = Math.hypot(ex, ez)
    if (this.vise || (this.etat === 'sonné' && this.depuis < LE_TRAVERSE) || loin >= LARGEUR || Math.abs(y - this.y) > HAUTEUR) return
    const [dx, dz] = loin > 0.01 ? [ex / loin, ez / loin] : [1, 0]
    this.x = x + dx * LARGEUR
    this.z = z + dz * LARGEUR
  }

  private voler(terrain: Terrain, fond: number, dt: number): boolean {
    if (this.depuis <= dt * 1.5 || this.y > this.sommet) this.sommet = this.y
    this.vy -= GRAVITE * (this.plie ? PLANE : 1) * dt
    const vite = Math.hypot(this.vx, this.vz)
    const mur = this.glisser(terrain, dt)
    this.y += this.vy * dt
    if (this.y < fond) {
      this.seReleve = false
      this.passer('défait')
      return false
    }
    const sol = this.vy <= 0 ? terrain.sol(this.x, this.z, RAYON_PIEDS, this.y - this.vy * dt + MARCHE_EN_LAIR) : null
    const pose = sol !== null && sol.hauteur >= this.y
    if (pose) this.y = sol.hauteur
    // Projeté contre un mur, il y éclate.
    if (!pose && !(mur && vite > 5)) return false
    this.lance = this.jete = false
    this.choc = Math.hypot(vite, this.vy)
    this.roule = vite > ROULE_DES && this.vol !== null
    if (this.humain && this.sommet - this.y > TROP_HAUT) this.seReleve = false
    this.vx *= 0.8
    this.vz *= 0.8
    if (pose) this.passer('écrasé')
    else this.sePlaquer(terrain, mur!)
    return true
  }

  /** Le dos contre le mur, il glisse jusqu'au sol. S'il n'y a que le vide en dessous, il se défait sur place. */
  private sePlaquer(terrain: Terrain, mur: Mur): void {
    const sol = terrain.sol(this.x, this.z, RAYON_PIEDS, this.y + MARCHE)
    this.cap = Math.atan2(mur.x, mur.z)
    this.vx = this.vy = this.vz = 0
    if (!sol || this.y - sol.hauteur > SOL_PROCHE) {
      this.seReleve = false
      return this.passer('défait')
    }
    this.x -= mur.x * (RAYON - EPAISSEUR)
    this.z -= mur.z * (RAYON - EPAISSEUR)
    this.passer('plaqué')
  }

  private freiner(dt: number, usure = USURE): void {
    const reste = Math.exp(-usure * dt)
    this.vx *= reste
    this.vz *= reste
  }

  /** Avance à plat, et sort des murs. Renvoie celui qu'il a touché. */
  protected glisser(terrain: Terrain, dt: number): Mur | null {
    this.x += this.vx * dt
    this.z += this.vz * dt
    const mur = terrain.mur(this.x, this.z, RAYON, this.y + MARCHE, this.y + HAUTEUR)
    if (!mur) return null
    this.x += mur.x * mur.profondeur
    this.z += mur.z * mur.profondeur
    return mur
  }

  protected suivreLeSol(terrain: Terrain): void {
    const sol = terrain.sol(this.x, this.z, RAYON_PIEDS, this.y + MARCHE)
    if (sol && sol.hauteur > this.y - MARCHE) this.y = sol.hauteur
    else {
      this.plie = false
      this.vol = null
      this.vy = 0
      this.retomber()
    }
  }
}
