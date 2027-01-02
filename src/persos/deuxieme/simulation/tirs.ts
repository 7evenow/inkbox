import { angleCourt, borner, melanger } from '../../../commun/maths'
import { libre } from '../../../simulation/adversaires/adversaires'
import type { Effet } from '../../../simulation/adversaires/effets'
import type { Mannequin } from '../../../simulation/adversaires/mannequin'
import { MARCHE, RAYON_PIEDS } from '../../../simulation/corps'
import { suivreLeSol } from '../../../simulation/mouvements/au-sol'
import { seRecevoir } from '../../../simulation/mouvements/en-lair'
import { veutEsquiver } from './esquive-libre'
import { type Charge, charger, type Morceau } from './combat/charges'
import { ChoixDeDanse, type Danse, TIRS_PAR_COMBO, type TirDanse } from './combat/danses'
import { peutDanser, type Pas } from './danse'
import type { Jeu, Mouvement } from './jeu'

/**
 * Ses explosions à distance. Un appui : une petite part de sa main vers ce qu'elle regarde, sans l'arrêter.
 * Gardé : elle se campe, et elle en part une grosse.
 * Sur L2, tout se paie sur sa réserve de vol. Sur Triangle, c'est son attaque de base : rien ne se paie, et elle charge aussi en l'air.
 */

/** Gardée plus longtemps que ça, la touche la campe. Elle a tout chargé après cet autre temps, et garde la pose de son tir ce troisième. En secondes. */
export const [SE_CAMPE, A_FOND, SE_REMET] = [0.18, 0.75, 0.45]
/** La petite : son geste dure ça. Et l'explosion, petite ou grosse, ne part qu'une fois le bras tendu, après ce temps. En secondes. */
export const [GESTE, DETENTE] = [0.43, 0.1]
/** Ce qu'elles lui coûtent, en parts de sa réserve de vol : la petite, et la grosse à peine chargée puis à fond. */
export const [PETITE, GROSSE, TOUTE] = [0.2, 0.3, 0.55]
/** Un appui pendant un coup attend ce temps-là au plus. Et elle n'en jette pas deux plus vite que ça. En secondes. */
const [PATIENCE, ENTRE_DEUX] = [0.25, 0.22]
/** La petite et la grosse filent à cette vitesse, en m/s, et éclatent d'elles-mêmes après ces mètres-là. */
const [VITE, PORTEE] = [[75, 52], 34] as const
/** Là où elle éclate, elle souffle tout jusqu'à cette distance, en mètres : la petite, puis la grosse à peine chargée et à fond. */
const SOUFFLE = [1.6, [2.8, 5]] as const
/** La grosse écarte ceux qu'elle frôle à cette distance, à cette vitesse en m/s, et souffle les objets tous les tant de mètres, de cette force. */
const [FROLE, ECARTE, TOUS_LES, BALAIE] = [1.9, 4.5, 1.2, 11]
/** Ce que les voitures et les passants sentent d'elle, en fois son souffle. */
const [SECOUE, EFFRAIE] = [1.8, 3]
/** Ce qu'elle touche s'arrête net ce temps-là, en secondes : la petite, puis la grosse. */
const ARRET = [0.06, 0.1] as const
/** La grosse la fait glisser en arrière, à cette vitesse, en m/s. Ça s'éteint à cette vivacité, et jamais dans le vide : il lui faut du sol à cette distance, en mètres. */
const [GLISSE, S_ARRETE, DU_SOL] = [6.5, 7, 1.2]
/** Elle touche à cette distance de sa poitrine, à cette hauteur, en mètres. */
const [PRES, POITRINE] = [0.75, 1.1]
/** Sa main : à cette hauteur, devant elle et de côté, en mètres. */
const [HAUTEUR, DEVANT, DE_COTE] = [1.15, 0.45, 0.22]
/** Elle vise d'elle-même qui est en face : à cet angle au plus de son regard ou du sien, en radians, et jusqu'à cette distance, en mètres. */
const [EN_FACE, JUSQUE_LA] = [1.25, 32]
/** Entre deux qui sont en face, un radian d'écart compte autant que ces mètres-là, et celui qui n'est que devant elle, hors du regard, autant de radians de plus. */
const [DE_TRAVERS, HORS_DU_REGARD] = [20, 0.35]
/** Celui vers qui il pousse, à cet angle près, passe avant celui qu'il regarde. En radians. */
const POUSSE_VERS = 0.6
/** Campée, sa vitesse s'éteint à cette vivacité. */
const SE_PLANTE = 16
/** Une caisse ou une vitre à cette distance arrête la petite, en mètres. La grosse passe au travers. */
const AU_CONTACT = 0.2
/** En l'air, elle plane en chargeant : sa vitesse s'éteint à cette vivacité, et elle descend à celle-là. Puis la grosse la repousse, en arrière et vers le haut. En m/s. */
const [PLANE, DESCEND, RECULE, REMONTE] = [5, -0.8, 4.5, 3.5]
/** Sur quelqu'un qui n'a plus de vie, même une petite éclate comme une grosse chargée d'autant : c'est elle qui le finit. */
const ACHEVE = 0.5
/** En l'air, chaque petite le retient ce temps-là, en secondes, le soulève de tant, et jamais plus bas que ça, en mètres. Il garde cette part de son élan. */
const [RETIENT, SOULEVE, AU_MOINS_A, GARDE_SON_ELAN] = [0.65, 0.25, 1, 0.3]
/** Le dernier de ses quatre tirs touche l'autre et ce qui est juste à côté de lui, à cette distance en mètres, comme une grosse chargée d'autant. */
const FINALE = { rayon: 2.4, charge: 0.45 } as const
/** Chaque tir placé avant la grosse la fait plus grosse d'autant. */
const PAR_TIR = 0.22
/** Ses tours vont de plus en plus vite avec la charge, en fois leur dessin. Lâchée, elle finit le sien à cette autre vitesse : le tir part de la fin d'un tour. */
const [TOURNE, FINIT_SON_TOUR] = [[0.8, 1.5], 2] as const
/** Ses petites explosions, du premier tour au dernier. */
const RELANCE = [0.22, 0.36] as const
/** En dansant, elle peut repartir ce temps-là après l'explosion, au sol puis en l'air. En secondes. */
const REPART_APRES = [0.36, 0.26] as const
/** Son combo de tirs continue si le suivant vient avant ce temps-là, en secondes. */
const SE_SOUVIENT = 0.9
/** Ce qui l'occupe trop pour en jeter une. */
const PRISE_AILLEURS = ['pouvoir', 'déflagration', 'danse', 'saisie retournée', 'finisher', 'encaisser', 'éclipse', 'arrêt du moteur', 'arrêt de face', 'arrêt par derrière', 'arrêt par le flanc', 'coup']

/** Une de ses explosions, en route. */
export interface Projectile {
  x: number
  y: number
  z: number
  dx: number
  dy: number
  dz: number
  /** Le chemin fait, en mètres. */
  loin: number
  /** 0 : une petite. Au-dessus : une grosse, chargée d'autant, jusqu'à 1. */
  readonly charge: number
  readonly gros: boolean
  /** Combien de fois plus grosse, et jusqu'où elle souffle si ce n'est pas sa charge qui le dit, en mètres. */
  readonly ampleur: number
  readonly rayon?: number
  readonly cible: Mannequin | null
  /** Ceux qu'elle a déjà écartés de sa route, et où elle a soufflé les objets la dernière fois. */
  readonly froles: Set<Mannequin>
  balaye: number
}

/** Campée pour la grosse : ce qu'elle a chargé, de 0 à 1, le temps depuis qu'elle a lâché, ou null tant qu'elle vise encore, et si c'est parti. */
export interface Visee {
  charge: number
  lachee: number | null
  partie: boolean
  /** Elle la charge en tournant. Null : campée, sur L2. */
  danse: ChargeDansee | null
}

/** Où elle en est de son tir chargé. */
export interface ChargeDansee {
  readonly charge: Charge
  etape: 'entree' | 'tour' | 'tir'
  /** De 0 à 1, dans cette étape. */
  place: number
  lances: number
  /** Elle part de l'image exacte où finit son dernier tir. */
  readonly lie: boolean
}

/** La petite : le temps depuis le début de son geste, et si c'est parti. */
export interface Jet {
  age: number
  parti: boolean
}

export class Tirs {
  /** Le temps depuis un appui qui n'a encore rien lancé. Null : aucun. */
  attente: number | null = null
  /** La touche est encore enfoncée. */
  gardee = false
  /** Elle vient de Triangle : rien ne se paie. */
  gratuite = false
  visee: Visee | null = null
  jet: Jet | null = null
  volants: Projectile[] = []
  private depuis = Infinity
  /** La main qui jette, ou a jeté la dernière : 1 la gauche, -1 la droite. */
  main = -1
  /** Combien de tirs elle a déjà placés dans son combo, de 0 à 3. Triangle qui conclut Carré compte pour le premier. */
  rang = 0
  private depuisLeTir = Infinity
  /** Le combo qu'elle danse, celui de ses tirs où elle en est, et ce qui les choisit. */
  combo: Danse | null = null
  pas: Pas | null = null
  /** Le tir qu'elle quitte pour charger la grosse. */
  sortDe: Pas | null = null
  readonly choix = new ChoixDeDanse()

  oublier(): void {
    this.attente = this.visee = this.jet = this.sortDe = null
    this.volants = []
    this.depuis = Infinity
    this.recommencer()
  }

  /** Son combo de tirs est fini, ou perdu. */
  recommencer(): void {
    this.rang = 0
    this.combo = null
  }

  /** Triangle vient de conclure Carré : c'est le premier tir. */
  compterLeCoup(): void {
    this.recommencer()
    this.rang = 1
    this.depuisLeTir = 0
  }

  /** Un appui bref attend de partir. */
  get unAppui(): boolean {
    return this.attente !== null && !this.gardee
  }

  demander(jeu: Jeu, gratuite = false): void {
    if (this.visee) return
    this.gratuite = gratuite
    if (!assez(jeu, PETITE)) jeu.signaler({ nom: 'rien à exploser' })
    else {
      this.attente = 0
      this.gardee = true
    }
  }

  /** Il est temps de se camper : la touche est restée enfoncée. */
  get veutViser(): boolean {
    return this.attente !== null && this.gardee && this.attente >= SE_CAMPE
  }

  /** À chaque pas : un appui bref part tout de suite, sans rien arrêter. En l'air, sur L2, gardée ou non, il n'y a pas de quoi se camper. */
  avancer(jeu: Jeu, dt: number): void {
    this.depuis += dt
    this.suivreLeJet(jeu, dt)
    if (this.pas === null && this.visee === null && this.attente === null && jeu.mouvement !== 'coup') this.depuisLeTir += dt
    if (this.rang > 0 && this.depuisLeTir > SE_SOUVIENT) this.recommencer()
    if (this.attente === null) return
    this.attente += dt
    const enLAir = !this.gratuite && !jeu.corps.auSol && this.attente >= SE_CAMPE
    if (this.gardee && !enLAir) {
      // Occupée trop longtemps, elle l'oublie.
      if (this.attente > SE_CAMPE + PATIENCE && this.pas === null && PRISE_AILLEURS.includes(jeu.mouvement)) this.attente = null
      return
    }
    if (PRISE_AILLEURS.includes(jeu.mouvement) || peutDanser(jeu) || this.depuis < ENTRE_DEUX) {
      // Quand elle danse, un appui attend son tour : un seul, marteler n'accélère rien.
      if (this.attente > SE_CAMPE + PATIENCE && this.pas === null) this.attente = null
      return
    }
    this.attente = null
    this.main = choisirLaMain(jeu, this.main)
    this.jet = { age: 0, parti: false }
    this.depuis = 0
  }

  /** Son bras part devant : l'explosion naît quand il est tendu. À l'arrêt, elle se tourne vers qui elle vise. */
  private suivreLeJet(jeu: Jeu, dt: number): void {
    const { jet } = this
    if (!jet) return
    // Un coup la prend avant : rien ne part, et rien n'est dépensé.
    if (!jet.parti && PRISE_AILLEURS.includes(jeu.mouvement)) {
      this.jet = null
      return
    }
    jet.age += dt
    const { corps, ordres } = jeu
    if (corps.auSol && ordres.force < 0.2) {
      const { cible, dx, dz } = viser(jeu)
      jeu.tournerVers(cible ? cible.x - corps.x : dx, cible ? cible.z - corps.z : dz, dt)
    }
    if (!jet.parti && jet.age >= DETENTE) {
      jet.parti = true
      this.lancer(jeu, null)
    }
    if (jet.age >= GESTE) this.jet = null
  }

  /** La voilà partie de sa main. `charge` : de 0 à 1 pour la grosse, null pour la petite. `tir` : elle la danse, et elle part d'ailleurs. Le dernier de son combo est gros. */
  lancer(jeu: Jeu, charge: number | null, tir?: Pick<TirDanse, 'dOu'>): void {
    const { corps, pouvoirs } = jeu
    const { duree } = pouvoirs.reglages.vol
    // Trop peu en réserve pour une grosse : elle part moins chargée, ou petite.
    const permis = duree > 0 && !this.gratuite ? (pouvoirs.resteDeVol / duree - GROSSE) / (TOUTE - GROSSE) : 1
    const finale = tir !== undefined && charge === null && this.rang === TIRS_PAR_COMBO - 1
    const gros = finale || (charge !== null && permis >= -1e-6)
    const force = finale ? FINALE.charge : gros ? Math.min(charge!, Math.max(0, permis)) : 0
    const ampleur = gros && !finale ? 1 + PAR_TIR * this.rang : 1
    if (!assez(jeu, PETITE)) return jeu.signaler({ nom: 'rien à exploser' })
    if (!this.gratuite) {
      pouvoirs.resteDeVol = Math.max(0, pouvoirs.resteDeVol - duree * (gros ? GROSSE + (TOUTE - GROSSE) * force : PETITE))
      pouvoirs.speciaux.depenser()
    }
    this.depuis = this.depuisLeTir = 0
    if (gros || this.rang >= TIRS_PAR_COMBO - 1) this.recommencer()
    else this.rang++

    const { cible, dx: ax, dz: az } = viser(jeu)
    pouvoirs.combat.cible.retenir(cible)
    // La grosse part toujours de sa droite : c'est elle qui la charge.
    if (gros) this.main = -1
    const [cote, devant, haut] = tir?.dOu ?? [DE_COTE * this.main, DEVANT, HAUTEUR]
    const x = corps.x + Math.sin(corps.cap) * devant + Math.cos(corps.cap) * cote
    const z = corps.z + Math.cos(corps.cap) * devant - Math.sin(corps.cap) * cote
    const y = corps.y + haut
    let [dx, dy, dz] = [ax, 0, az]
    if (cible) [dx, dy, dz] = [cible.x - x, cible.y + POITRINE - y, cible.z - z]
    else dy = Math.tan(borner(jeu.ordres.hausse, -0.1, 0.8))
    const long = Math.hypot(dx, dy, dz) || 1
    const projectile: Projectile = { x, y, z, dx: dx / long, dy: dy / long, dz: dz / long, loin: 0, charge: force, gros, ampleur, ...(finale && { rayon: FINALE.rayon }), cible, froles: new Set(), balaye: 0 }
    this.volants.push(projectile)
    jeu.signaler({ nom: 'tir', gros, charge: force, ampleur, main: tir ? 0 : this.main, x, y, z, dx: projectile.dx, dy: projectile.dy, dz: projectile.dz })
  }

  /** Ce qu'elle a lancé avance, et éclate sur ce qu'il touche. */
  atteindre(jeu: Jeu, dt: number): void {
    if (this.volants.length === 0) return
    this.volants = this.volants.filter((tir) => avancerLeTir(jeu, tir, dt))
  }
}

/** Sa réserve a de quoi payer cette part. */
function assez({ pouvoirs: { resteDeVol, tirs, reglages: { vol } } }: Jeu, part: number): boolean {
  return tirs.gratuite || resteDeVol >= vol.duree * part - 1e-6
}

/** La main du côté où elle vise. Droit devant, une fois l'une, une fois l'autre. */
function choisirLaMain(jeu: Jeu, avant: number): number {
  const { cible, dx, dz } = viser(jeu)
  const { corps } = jeu
  const cote = angleCourt((cible ? Math.atan2(cible.x - corps.x, cible.z - corps.z) : Math.atan2(dx, dz)) - corps.cap)
  return Math.abs(cote) > 0.35 ? Math.sign(cote) : -avant
}

/** Qui elle vise : voir `Cible`. Et la direction de son regard à plat. */
export function viser(jeu: Jeu): { cible: Mannequin | null; dx: number; dz: number } {
  const { corps, ordres } = jeu
  const regard = ordres.regard ?? corps.cap
  const [dx, dz] = [Math.sin(regard), Math.cos(regard)]
  const boss = jeu.boss?.boss
  const cible = jeu.pouvoirs.combat.cible.choisir(jeu, {
    ...{ deTravers: DE_TRAVERS, vers: POUSSE_VERS, regard: EN_FACE, contre: 0, ailleurs: 'cible', garde: Infinity, devant: HORS_DU_REGARD },
    convient: (lui, loin) => (!boss || lui === boss) && lui.debout && loin >= 0.8 && loin <= JUSQUE_LA,
  })
  return { cible, dx, dz }
}

/** Faux : elle a éclaté. */
function avancerLeTir(jeu: Jeu, tir: Projectile, dt: number): boolean {
  const { cible } = tir
  // Elle suit qui elle vise, tant qu'il est là.
  if (cible?.debout) {
    const [ex, ey, ez] = [cible.x - tir.x, cible.y + POITRINE - tir.y, cible.z - tir.z]
    const long = Math.hypot(ex, ey, ez) || 1
    ;[tir.dx, tir.dy, tir.dz] = [ex / long, ey / long, ez / long]
  }
  const pas = VITE[tir.gros ? 1 : 0] * dt
  const mur = jeu.terrain.rayon(tir.x, tir.y, tir.z, tir.dx, tir.dy, tir.dz, pas)
  const fait = mur ? mur.distance : pas
  const touche = surSaRoute(jeu, tir, fait)
  const avance = touche ? touche.avance : fait
  tir.x += tir.dx * avance
  tir.y += tir.dy * avance
  tir.z += tir.dz * avance
  tir.loin += avance
  if (tir.gros) balayer(jeu, tir, touche?.lui ?? null)
  if (!touche && !mur && tir.loin < PORTEE && (tir.gros || !jeu.physique?.touche(tir, AU_CONTACT))) return true
  eclater(jeu, tir, touche?.lui ?? null)
  return false
}

/** Le premier sur son chemin, à ce pas. */
function surSaRoute(jeu: Jeu, tir: Projectile, pas: number): { lui: Mannequin; avance: number } | null {
  const lui = jeu.boss?.boss
  let choix: { lui: Mannequin; avance: number } | null = null
  for (const un of lui ? [lui] : jeu.adversaires.mannequins) {
    if (!un.debout) continue
    const [ex, ey, ez] = [un.x - tir.x, un.y + POITRINE - tir.y, un.z - tir.z]
    const avance = borner(ex * tir.dx + ey * tir.dy + ez * tir.dz, 0, pas)
    if (Math.hypot(ex - tir.dx * avance, ey - tir.dy * avance, ez - tir.dz * avance) > PRES) continue
    if ((choix === null || avance < choix.avance) && libre(jeu, un)) choix = { lui: un, avance }
  }
  return choix
}

/** La grosse passe : elle pousse de côté ceux qu'elle frôle, et les objets. */
function balayer(jeu: Jeu, tir: Projectile, touche: Mannequin | null): void {
  for (const lui of jeu.adversaires.mannequins) {
    if (lui === touche || lui === tir.cible || tir.froles.has(lui) || !lui.surSesPieds) continue
    const [ex, ey, ez] = [lui.x - tir.x, lui.y + POITRINE - tir.y, lui.z - tir.z]
    const devant = ex * tir.dx + ey * tir.dy + ez * tir.dz
    const [cx, cz] = [ex - tir.dx * devant, ez - tir.dz * devant]
    const loin = Math.hypot(cx, cz)
    if (Math.abs(devant) > 1 || loin > FROLE || Math.abs(ey) > FROLE) continue
    tir.froles.add(lui)
    // Pile sur sa route : d'un côté ou de l'autre.
    const [dx, dz] = loin > 0.05 ? [cx / loin, cz / loin] : [tir.dz, -tir.dx]
    lui.bousculer('côté', dx * tir.dz - dz * tir.dx > 0, ECARTE, dx, dz, 0)
  }
  if (tir.loin - tir.balaye < TOUS_LES) return
  tir.balaye = tir.loin
  jeu.souffler({ x: tir.x, y: tir.y - POITRINE / 2, z: tir.z, rayon: FROLE, vitesse: BALAIE })
}

/** Elle éclate : sur lui d'abord, puis sur tout ce qu'il y a autour. */
function eclater(jeu: Jeu, tir: Projectile, touche: Mannequin | null): void {
  const { x, y, z, dx, dy, dz } = tir
  const acheve = touche !== null && touche.aBout && !touche.estUnBoss
  const gros = tir.gros || acheve
  const charge = acheve ? Math.max(ACHEVE, tir.charge) : tir.charge
  const rayon = gros ? (tir.rayon ?? melanger(...SOUFFLE[1], charge) * tir.ampleur) : SOUFFLE[0]
  const long = Math.hypot(dx, dz) || 1
  if (touche) frapper(jeu, touche, gros, charge, 1, dx / long, dz / long, acheve)
  for (const lui of jeu.adversaires.mannequins) {
    const [ex, ey, ez] = [lui.x - x, lui.y + POITRINE - y, lui.z - z]
    const loin = Math.hypot(ex, ey, ez)
    if (lui === touche || !lui.debout || loin > rayon || cache(jeu, tir, lui, loin)) continue
    const plat = Math.hypot(ex, ez)
    // Du centre vers l'extérieur, et plus fort au milieu.
    const [vx, vz] = plat > 0.05 ? [ex / plat, ez / plat] : [dx / long, dz / long]
    if (gros) frapper(jeu, lui, true, charge, 1 - 0.6 * (loin / rayon), vx, vz, lui.aBout)
    else if (lui.surSesPieds) lui.bousculer('visage', false, 3, vx, vz, ARRET[0])
  }
  if (gros) {
    jeu.rue?.voitures.secouer(tir, rayon * SECOUE, 1 + charge)
    jeu.rue?.passants.effrayer(tir, rayon * EFFRAIE)
  }
  jeu.signaler({ nom: 'tir éclate', gros, charge, rayon, touche: touche !== null, x, y, z, dx, dy, dz })
}

/** Un mur le protège de ce souffle. */
function cache({ terrain }: Jeu, { x, y, z, dx, dy, dz }: Projectile, lui: Mannequin, loin: number): boolean {
  if (loin < 0.3) return false
  // Un peu en arrière de là où elle a touché : sinon, ce qu'elle a touché la cacherait de tout le monde.
  const [ox, oy, oz] = [x - dx * 0.2, y - dy * 0.2, z - dz * 0.2]
  const [ex, ey, ez] = [lui.x - ox, lui.y + POITRINE - oy, lui.z - oz]
  const vrai = Math.hypot(ex, ey, ez)
  return terrain.rayon(ox, oy, oz, ex / vrai, ey / vrai, ez / vrai, vrai) !== null
}

/** Toujours moins qu'au corps à corps. À un boss, une grosse à fond coûte ce que coûte une fin d'enchaînement. `part` : de 0 à 1, ce qu'il en prend. */
function frapper(jeu: Jeu, lui: Mannequin, gros: boolean, charge: number, part: number, dx: number, dz: number, acheve: boolean): void {
  const { adversaires } = jeu
  let effet: Effet = { genre: 'encaisse', reaction: 'visage', miroir: false, pousse: 4.5 }
  if (gros && lui.estUnBoss) effet = charge >= 0.99 ? { genre: 'tranche', pousse: 2 } : { genre: 'encaisse', reaction: 'fort', miroir: false, pousse: 2 }
  else if (gros) effet = { genre: 'projette', plie: true, pousse: (7 + 5 * charge) * part, monte: 2.6 + 2.4 * part, ...(!acheve && { releve: true }) }
  // Là-haut, une petite le retient : il ne retombe plus tant qu'elle continue.
  else if (lui.enLAir && !lui.estUnBoss) effet = { genre: 'suspend', plie: false, pousse: Math.max(1.5, Math.hypot(lui.vx, lui.vz) * GARDE_SON_ELAN), monte: Math.max(SOULEVE, AU_MOINS_A - hauteur(jeu, lui)), tourne: false }
  const arret = ARRET[gros ? 1 : 0]
  lui.recevoir(effet, dx, dz, lui.estUnBoss ? 0 : arret, RETIENT)
  if (!lui.estUnBoss && lui.vaincu) adversaires.achever(jeu, lui, arret)
}

const hauteur = ({ terrain }: Jeu, lui: Mannequin): number => lui.y - (terrain.sol(lui.x, lui.z, RAYON_PIEDS, lui.y + MARCHE)?.hauteur ?? -Infinity)

/** En l'air, ses paumes la retiennent le temps de charger. Une fois partie, elle retombe comme d'habitude. */
function planer(jeu: Jeu, { partie }: Visee, dt: number): void {
  const { corps, terrain, reglages: { saut } } = jeu
  const part = Math.exp(-PLANE * dt)
  corps.filer(corps.direction, corps.vitesse * part)
  if (!partie) corps.vy = DESCEND + (corps.vy - DESCEND) * part
  const choc = corps.voler(terrain, partie ? saut.chute : 0, saut.chuteMax, dt)
  jeu.sommet = Math.max(corps.y, partie ? jeu.sommet : corps.y)
  if (choc !== null) seRecevoir(jeu, choc)
}

/** Le coup la repousse : elle glisse sur ses appuis, sauf au bord du vide. */
function reculer(jeu: Jeu): void {
  const { corps, terrain } = jeu
  const [dx, dz] = [Math.sin(corps.cap), Math.cos(corps.cap)]
  const sol = terrain.sol(corps.x - dx * DU_SOL, corps.z - dz * DU_SOL, 0, corps.y + 0.3)
  if (!sol || sol.hauteur < corps.y - 0.4) return
  corps.vx = -dx * GLISSE
  corps.vz = -dz * GLISSE
}

/** La grosse la repousse : en l'air, elle remonte. */
function repousser(jeu: Jeu): void {
  const { corps } = jeu
  if (corps.auSol) return reculer(jeu)
  const { dx, dz } = viser(jeu)
  corps.vx -= dx * RECULE
  corps.vz -= dz * RECULE
  corps.vy = REMONTE
}

/** Campée, la grosse se charge entre ses mains. Elle part quand on lâche la touche. */
export const tirer: Mouvement = {
  nom: 'tir',

  peutCommencer(jeu) {
    const { corps, terrain, pouvoirs: { tirs } } = jeu
    return tirs.veutViser && (corps.auSol || tirs.gratuite) && (!jeu.tient || tirs.pas !== null) && corps.peutSeRelever(terrain) && assez(jeu, PETITE)
  },

  commencer(jeu) {
    const { pouvoirs, pouvoirs: { tirs } } = jeu
    pouvoirs.neRienCharger()
    jeu.verrou = 0
    tirs.attente = null
    tirs.jet = null
    const { sortDe } = tirs
    tirs.sortDe = null
    const danse = tirs.gratuite && pouvoirs.reglages.combat.boxe > 0
    tirs.visee = { charge: 0, lachee: null, partie: false, danse: danse ? { charge: charger(sortDe?.tir.nom ?? null, !jeu.corps.auSol), etape: 'entree', place: 0, lances: 0, lie: sortDe !== null && !sortDe.sort } : null }
  },

  finir({ pouvoirs: { tirs } }) {
    tirs.visee = null
  },

  avancer(jeu, dt) {
    const { corps, pouvoirs: { tirs } } = jeu
    const visee = tirs.visee!
    const enLAir = !corps.auSol
    if (enLAir) planer(jeu, visee, dt)
    else {
      const part = Math.exp(-(visee.partie ? S_ARRETE : SE_PLANTE) * dt)
      corps.vx *= part
      corps.vz *= part
      const tombe = suivreLeSol(jeu, dt)
      if (tombe) return tombe
    }
    const ensuite = enLAir ? 'chute' : 'course'
    if (visee.danse) return tourner(jeu, visee, visee.danse, dt) ? null : ensuite
    if (visee.lachee !== null) {
      visee.lachee += dt
      if (!visee.partie && visee.lachee >= DETENTE) {
        visee.partie = true
        tirs.lancer(jeu, visee.charge)
        repousser(jeu)
      }
      return visee.lachee < SE_REMET ? null : ensuite
    }
    // Elle renonce : un saut ou une esquive, et rien n'est dépensé.
    if (jeu.sautDemande > 0 || veutEsquiver(jeu)) return ensuite
    const { cible, dx, dz } = viser(jeu)
    jeu.tournerVers(cible ? cible.x - corps.x : dx, cible ? cible.z - corps.z : dz, dt)
    visee.charge = Math.min(1, visee.charge + dt / A_FOND)
    if (!tirs.gardee) visee.lachee = 0
    return null
  },
}

/** Elle tourne tant qu'il garde la touche, puis un pied tire au bout du tour. Faux : c'est fini, ou elle renonce. */
function tourner(jeu: Jeu, visee: Visee, danse: ChargeDansee, dt: number): boolean {
  const { corps, pouvoirs: { tirs } } = jeu
  const { charge: { entree, tour, tir }, etape } = danse
  if (jeu.sautDemande > 0 || veutEsquiver(jeu)) return false
  if (!visee.partie) {
    const { cible, dx, dz } = viser(jeu)
    jeu.tournerVers(cible ? cible.x - corps.x : dx, cible ? cible.z - corps.z : dz, dt)
  }
  if (visee.lachee === null) {
    visee.charge = Math.min(1, visee.charge + dt / A_FOND)
    if (!tirs.gardee) visee.lachee = 0
  } else visee.lachee += dt

  const geste: Morceau = etape === 'entree' ? entree : etape === 'tour' ? tour : tir
  const vite = etape !== 'tour' ? 1 : visee.lachee === null ? melanger(...TOURNE, visee.charge) : FINIT_SON_TOUR
  danse.place += (dt * vite) / geste.duree
  for (let un = geste.lances[danse.lances]; un && danse.place >= un.a; un = geste.lances[++danse.lances]) jeu.signaler({ nom: 'petite explosion', ou: un.ou, taille: melanger(...RELANCE, visee.charge) })
  if (etape !== 'tir') {
    if (danse.place < 1) return true
    const suite = visee.lachee === null ? 'tour' : 'tir'
    const reste = ((danse.place - 1) * geste.duree) / (suite === 'tour' ? tour : tir).duree
    Object.assign(danse, { etape: suite, place: reste, lances: 0 })
    return true
  }
  if (!visee.partie && danse.place >= tir.touche) {
    visee.partie = true
    tirs.lancer(jeu, visee.charge, tir)
    repousser(jeu)
  }
  const depuis = (danse.place - tir.touche) * tir.duree
  if (jeu.ordres.force > 0 || !corps.auSol) return depuis < REPART_APRES[corps.auSol ? 0 : 1]
  return danse.place < 1
}
