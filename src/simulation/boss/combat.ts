import { borner, hasard } from '../../commun/maths'
import type { Element, Place } from '../../ville/elements'
import type { Jeu } from '../jeu'
import type { SorteDeChoc } from '../mouvements/encaisser'
import type { Terrain } from '../terrain'
import { Boss, type CoupDeBoss } from './boss'
import { dansLaBande, type Danger, estFigee, estFinie, front, type NouveauDanger, tempsAvant } from './dangers'
import { Clone } from './clone'
import { Encre, type Point2 } from './encre'
import { HAUTEUR, RESERVE, VOL, VoitureLancee } from './voiture-lancee'

/** Ce que coûte le final manqué : il ne lui reste que ça de vie. */
export const VIE_APRES_L_ECHEC = 9
/**
 * Un combat de boss : lui, sa vie, ses phases, ses grosses attaques, et le toit d'où l'on ne sort pas.
 * Tout ce qui suit sert à n'importe quel boss. Ce qu'un boss fait, lui, est dans son dossier : un `script` par phase.
 */

/** Ses attaques, écrites comme on les raconte : chaque `yield` attend le pas suivant, et reçoit sa durée en secondes. */
export type Script = Generator<void, void, number>

export interface PhaseDeBoss {
  /** Elle finit quand il ne lui reste plus que cette part de sa vie. */
  readonly jusqua: number
  /** Sa barre repart pleine, avec cette vie-là. Sans rien, il garde ce qui lui reste. */
  readonly vie?: number
  /** L'encre couvre le toit, sauf un rond : son milieu, et son rayon selon ce qui lui reste : tout, deux tiers, un tiers. */
  readonly encre?: { readonly centre: Point2; readonly rayons: readonly [number, number, number] }
  /** Tant de coups pris en garde, et il riposte : moins que d'habitude. */
  readonly riposteApres?: number
  script(combat: CombatDeBoss, jeu: Jeu): Script
  /** Ce qu'il fait quand on l'a assez tapé sans qu'il soit à découvert, à la place de ce qu'il faisait. Puis son combat reprend. */
  riposte?(combat: CombatDeBoss, jeu: Jeu): Script
}

/** Ses bras, quand une attaque les envoie loin : le geste qu'ils font, où il en est, et où va le bout de chacun, le gauche puis le droit. Null : ce bras-là reste en garde. */
export interface BrasDeBoss {
  readonly geste: string
  readonly place: number
  readonly vers: readonly [Point | null, Point | null]
}

interface Point {
  readonly x: number
  readonly y: number
  readonly z: number
}

export interface VoitureGaree {
  /** De son milieu à son nez, en mètres. */
  readonly demi: number
  readonly x: number
  readonly y: number
  readonly z: number
  readonly solides: readonly Element[]
}

export interface DefinitionDeBoss {
  readonly nom: string
  readonly vie: number
  /** Là où l'on se bat : d'un bord à l'autre, la hauteur du sol, et jusqu'où l'on peut monter au-dessus. En mètres. */
  readonly arene: {
    readonly x: readonly [number, number]
    readonly z: readonly [number, number]
    readonly y: number
    readonly haut: number
    /** Là où l'on peut se poser d'un bond : le toit des voitures. */
    readonly perchoirs?: readonly { readonly x: number; readonly y: number; readonly z: number }[]
    /** Les voitures qu'il peut jeter : où chacune est garée, et ce qu'on y cogne. */
    readonly voitures?: readonly VoitureGaree[]
    /** Le toit entier, plus grand que là où l'on se bat : son encre le couvre jusqu'à ses bords. `trou` : ce qui n'a pas de dalle. */
    readonly dalle?: { readonly x: readonly [number, number]; readonly z: readonly [number, number]; readonly trou?: { readonly x: readonly [number, number]; readonly z: readonly [number, number] } }
  }
  /** Vaincu, c'est par là qu'il s'enfuit, fondu dans son encre. */
  readonly fuite?: Point2
  /** Là où ils commencent. `cap` en degrés. */
  readonly heros: Place
  readonly boss: Place
  /** À ces parts de sa vie, il change. Sa barre les montre, même celles des phases qui ne sont pas encore écrites. */
  readonly seuils: readonly number[]
  readonly phases: readonly PhaseDeBoss[]
}

/** Après un coup reçu d'une grosse attaque, les autres passent au travers ce temps-là, en secondes. */
const GRACE = 0.9
/** Relevé, il lui reste ce temps-là avant qu'une grosse attaque le touche à nouveau, en secondes. */
const REMIS = 0.35
/** Une fois vaincu, le toit reste fermé ce temps-là, le temps qu'il s'en aille. En secondes. */
export const DEPART = 3.2
/** Tant de coups pris en garde, et il riposte. Un coup ordinaire compte pour un. */
export const RIPOSTE_APRES = 5
/** Un bras saisi, l'explosion met ce temps-là à partir, en secondes : le boss reste tendu jusque-là. */
export const AVANT_LE_RETOUR = 0.55
/** Autour du perso, dans le toit : ce qu'il lui faut avant le bord, en mètres. */
const BORD = 0.3
/** Ce qu'il laisse entre lui et elle quand l'encre la tient, en mètres. */
const PAS_DANS_ELLE = 2.2
/** Et ce qu'il lui faut à lui, plus large qu'elle. */
const BORD_DU_BOSS = 0.8
/** Sa voiture en plein vol : le rond où elle tombe, ce qu'elle coûte, au perso puis à lui renvoyée, et le temps qu'il en reste sonné. */
const [ECRASE, DEGATS_D_UNE_VOITURE, COUP_DE_VOITURE, ECRASE_LUI] = [2.8, 42, 13, 2.4]
/** Ce que coûte le tentacule qui frappe celui que l'encre tient. */
const DEGATS_DANS_L_ENCRE = 28
/** Renvoyé au sec, il y revient à cette distance au moins du bord de l'encre, en mètres. */
const LOIN_DE_L_ENCRE = 1.2
/** Une attaque qui la devance ne la croit jamais plus rapide que ça, en m/s. */
const AU_PLUS_VITE = 6.5

export class CombatDeBoss {
  readonly boss: Boss
  dangers: Danger[] = []
  /** Le rang de la phase en cours. */
  phase = 0
  /** Temps depuis le début de cette phase, et depuis qu'il a perdu. */
  temps = 0
  depuisLaFin: number | null = null
  /** De quoi varier ses attaques, sans les tirer au sort pour de vrai : deux combats identiques se ressemblent. */
  readonly tirage = hasard(97)
  private script: Script | null = null
  private grace = 0
  /** Elle a esquivé parfaitement depuis le début de son attaque : c'est ce qui le mettra à découvert. */
  parfaite = false
  private etaitOuvert = false
  /** Pour l'image : ses bras, ou null. */
  bras: BrasDeBoss | null = null
  /** Juché, ou pris dans un moment qu'on ne coupe pas : il ne riposte pas. */
  occupe = false
  /** Ce qu'il n'a plus à faire avant la fin de sa phase : ses scripts l'y notent. */
  readonly dejaFait = new Set<string>()
  /** L'encre qui gagne le toit, et la voiture en l'air, s'il y en a. */
  encre: Encre | null = null
  voiture: VoitureLancee | null = null
  /** Les voitures qui ne sont plus à leur place. */
  readonly jetees = new Set<number>()
  /** Le rond où sa voiture tombe. */
  cercleDeLaVoiture: Danger | null = null
  /** La fin mise en scène, pendant qu'elle se joue. */
  final: { readonly rangs: readonly number[] } | null = null
  /** Ses doubles. */
  clones: Clone[] = []
  /** Où il en est de sa dernière barre : 0, plus des deux tiers ; 1 ; 2, moins d'un tiers. */
  palier = 0
  /** Le ciel s'est couvert, et depuis quand le dernier éclair est tombé, en secondes. */
  orage = false
  foudre = Infinity
  private prochaineFoudre = 1
  /** Combien de fois il a rompu le corps à corps. */
  ruptures?: number
  /** La scène de sa dernière forme est déjà passée. */
  mue = false

  constructor(readonly definition: DefinitionDeBoss) {
    const { x, y, z, cap } = definition.boss
    this.boss = new Boss(definition.vie, { x, y, z, cap })
  }

  get fini(): boolean {
    return this.depuisLaFin !== null && this.depuisLaFin >= DEPART
  }

  /** La phase reprend depuis son début : chacun à sa place. */
  recommencer(terrain: Terrain): void {
    this.rendre(terrain)
    this.encre = null
    this.dangers = []
    this.script = null
    this.temps = this.grace = 0
    this.depuisLaFin = null
    this.parfaite = this.etaitOuvert = false
    this.lacher()
    this.dejaFait.clear()
    this.boss.revenir()
    this.final = null
    this.palier = 0
    this.orage = false
  }

  /** Une scène vient de le montrer changer : le combat reprend de là, lui à cette place. */
  apresLaScene(x: number, z: number, cap: number): void {
    this.lacher()
    this.script = null
    this.dangers = []
    this.mue = true
    this.boss.poserLa(x, this.definition.arene.y, z, cap)
  }

  /** Les voitures retrouvent leur place. */
  rendre(terrain: Terrain): void {
    for (const rang of this.jetees) for (const solide of this.definition.arene.voitures![rang]!.solides) terrain.oter(solide, false)
    this.jetees.clear()
    this.voiture = this.cercleDeLaVoiture = null
  }

  /** Ses doubles s'en vont tous. */
  chasserLesClones(jeu: Jeu): void {
    for (const clone of this.clones) jeu.adversaires.congedier(clone)
    this.clones = []
  }

  /** Un double de plus, là. */
  dedoubler(jeu: Jeu, x: number, z: number): Clone {
    const clone = new Clone({ x, y: this.definition.arene.y, z, cap: 0 })
    jeu.adversaires.inviter(clone)
    this.clones.push(clone)
    jeu.signaler({ nom: 'boss clone', quoi: 'paraît', x, y: this.definition.arene.y, z })
    return clone
  }

  /** La fin : trois voitures, ou ce qu'il en reste. */
  lancerLeFinal(jeu: Jeu): boolean {
    const voitures = this.definition.arene.voitures ?? []
    const rangs = [...voitures.keys()]
      .filter((rang) => !this.jetees.has(rang))
      .sort((a, b) => Math.hypot(voitures[a]!.x - this.boss.x, voitures[a]!.z - this.boss.z) - Math.hypot(voitures[b]!.x - this.boss.x, voitures[b]!.z - this.boss.z))
      .slice(0, RESERVE)
    if (!rangs.length) return false
    this.dangers = []
    this.voiture = this.cercleDeLaVoiture = null
    jeu.adversaires.menace.renoncer()
    this.encre?.lacher()
    this.final = { rangs }
    // Elles quittent leur place : la scène les fait voler.
    for (const rang of rangs) this.arracherUneVoiture(jeu, rang)
    this.boss.plancher = this.boss.pv
    jeu.signaler({ nom: 'boss final', quoi: 'commence' })
    return true
  }

  /** Il arrache cette voiture de sa place, sans la jeter encore. */
  arracherUneVoiture(jeu: Jeu, rang: number): VoitureLancee {
    const garee = this.definition.arene.voitures![rang]!
    this.jetees.add(rang)
    for (const solide of garee.solides) jeu.terrain.oter(solide, true)
    jeu.signaler({ nom: 'boss voiture', quoi: 'soulevée', x: garee.x, y: garee.y + HAUTEUR, z: garee.z })
    return new VoitureLancee(rang, garee)
  }

  /** Celle-là s'est écrasée : on ne la montre plus. */
  oublierLaVoiture(voiture: VoitureLancee): void {
    voiture.finie = true
  }

  /** Toutes celles qui sont en l'air. */
  get enLAir(): VoitureLancee[] {
    return this.voiture ? [this.voiture] : []
  }

  /** La voiture qu'il prendrait : la plus proche de lui, tant qu'il en reste plus que celles de la fin. -1 : aucune. */
  prochaineVoiture(): number {
    const voitures = this.definition.arene.voitures ?? []
    if (voitures.length - this.jetees.size <= RESERVE) return -1
    let [choix, pres] = [-1, Infinity]
    for (const [rang, { x, z }] of voitures.entries()) {
      const loin = Math.hypot(x - this.boss.x, z - this.boss.z)
      if (!this.jetees.has(rang) && loin < pres) [choix, pres] = [rang, loin]
    }
    return choix
  }

  /** Il soulève cette voiture de sa place. */
  soulever(jeu: Jeu, rang: number): VoitureLancee {
    return (this.voiture = this.arracherUneVoiture(jeu, rang))
  }

  /** Il la jette : un rond dit où elle tombe. */
  jeter(jeu: Jeu): void {
    const { voiture } = this
    if (!voiture) return
    const cercle = this.annoncer(jeu, { genre: 'cercle', sous: true, large: 0, haut: 3, degats: DEGATS_D_UNE_VOITURE, force: 2, annonce: VOL, fige: VOL, vite: 60 }, ECRASE)
    this.cercleDeLaVoiture = cercle
    voiture.partir({ x: cercle.x, y: cercle.y + 0.2, z: cercle.z })
    jeu.pouvoirs.voirVenir(jeu, voiture.ou)
  }

  /** Il la lui renvoie, si elle est à portée de touche. */
  renvoyer(jeu: Jeu): boolean {
    const { voiture, boss } = this
    if (!voiture?.aPresser || !boss.debout) return false
    this.dangers = this.dangers.filter((danger) => danger !== this.cercleDeLaVoiture)
    voiture.renvoyer({ x: boss.x, y: boss.y + 0.4, z: boss.z })
    jeu.signaler({ nom: 'boss voiture', quoi: 'renvoyée', ...voiture.ou })
    return true
  }

  /** Où reposer le perso après un renvoi : au sec, près de lui. */
  reception(x: number, z: number): { x: number; y: number; z: number } {
    const { boss, definition: { arene: { x: [x0, x1], z: [z0, z1], y } } } = this
    const loin = Math.hypot(x - boss.x, z - boss.z) || 1
    const pres = { x: borner(boss.x + ((x - boss.x) / loin) * 2.4, x0 + 1, x1 - 1), z: borner(boss.z + ((z - boss.z) / loin) * 2.4, z0 + 1, z1 - 1) }
    return { ...(this.encre ? this.encre.auSec(pres.x, pres.z, LOIN_DE_L_ENCRE) : pres), y }
  }

  private avancerLaVoiture(jeu: Jeu, dt: number): void {
    const { voiture, boss } = this
    if (!voiture) return
    const arrivee = voiture.avancer(dt)
    if (voiture.etat === 'levee' || !arrivee) return
    this.voiture = null
    if (voiture.etat === 'vole') return jeu.signaler({ nom: 'boss voiture', quoi: 'écrasée', ...voiture.ou })
    jeu.signaler({ nom: 'boss voiture', quoi: 'encaissée', ...voiture.ou })
    const loin = Math.hypot(boss.x - jeu.corps.x, boss.z - jeu.corps.z) || 1
    this.dangers = []
    boss.foudroyer(COUP_DE_VOITURE, ECRASE_LUI, (boss.x - jeu.corps.x) / loin, (boss.z - jeu.corps.z) / loin)
  }

  private avancerLEncre(jeu: Jeu, dt: number): void {
    const phase = this.definition.phases[this.phase]!
    if (!phase.encre) return
    if (!this.encre) {
      this.encre = new Encre(this.definition.arene, phase.encre.centre, this.definition.arene.dalle)
      // Sa scène finie, le cercle est déjà tracé : le combat commence avec.
      if (this.mue) this.encre.rayon = this.encre.voulu = phase.encre.rayons[0]
    }
    const { encre, boss } = this
    const reste = boss.pv / boss.pvMax
    this.palier = Math.max(this.palier, reste > 2 / 3 ? 0 : reste > 1 / 3 ? 1 : 2)
    encre.voulu = phase.encre.rayons[this.palier]!
    // À partir du deuxième tiers, le ciel noircit et il pleut de l'encre.
    this.orage = this.palier > 0
    const { corps } = jeu
    const dit = encre.avancer(corps, jeu.vie.aTerre === null && !jeu.pouvoirs.eviteLesGrosses(jeu), dt)
    if (dit === 'agrippe') jeu.signaler({ nom: 'boss encre', quoi: 'agrippe', x: corps.x, y: corps.y, z: corps.z })
    if (dit !== 'frappe') return
    jeu.signaler({ nom: 'boss encre', quoi: 'frappe', x: corps.x, y: corps.y, z: corps.z })
    const sec = encre.auSec(corps.x, corps.z, 3)
    const loin = Math.hypot(sec.x - corps.x, sec.z - corps.z) || 1
    this.blesser(jeu, DEGATS_DANS_L_ENCRE, (sec.x - corps.x) / loin, (sec.z - corps.z) / loin, 1.2, 'envol')
  }

  /** S'arrache à l'encre qui le tient, d'une explosion sous ses pieds, vers le sec. */
  arracher(jeu: Jeu): boolean {
    const { encre } = this
    if (!encre?.prise) return false
    const { x, z } = jeu.corps
    encre.lacher()
    const sec = encre.auSec(x, z, 4)
    jeu.signaler({ nom: 'boss encre', quoi: 'arraché', x, y: jeu.corps.y, z })
    jeu.pouvoirs.sArracher(jeu, Math.atan2(sec.x - x, sec.z - z))
    return true
  }

  /** La grosse attaque qui arrive le plus tôt sur ce point, et dans combien de temps. Null : aucune ne l'attend là. */
  menaceSur(x: number, z: number, marge?: number): { danger: Danger; temps: number } | null {
    let choix: { danger: Danger; temps: number } | null = null
    for (const danger of this.dangers) {
      const temps = tempsAvant(danger, x, z, marge)
      if (temps < (choix?.temps ?? Infinity)) choix = { danger, temps }
    }
    return choix
  }

  /** Elle vient d'esquiver une grosse attaque au dernier moment. */
  saluer(): void {
    this.parfaite = true
  }

  /** Annonce une grosse attaque, de lui vers le perso, sur cette longueur. */
  annoncer(jeu: Jeu, nouveau: NouveauDanger, long: number): Danger {
    const { x, z } = this.boss
    // Ce qui est au sol est au sol, même quand lui n'y est pas.
    const { y } = this.definition.arene
    const danger: Danger = { ecart: 0, ...nouveau, x, y, z, dx: 0, dz: 1, long, age: 0, passee: false }
    this.parfaite &&= this.dangers.length > 0
    this.pointer(jeu, danger)
    // Sous le perso : même figé d'emblée, c'est là qu'il naît.
    this.dangers.push(danger)
    jeu.signaler({ nom: 'boss annonce', genre: danger.genre, x, y, z })
    return danger
  }

  /** Un coup de lame au corps à corps : il se pare, se contre et s'esquive comme ceux de la bande. */
  entailler(jeu: Jeu, coup: CoupDeBoss): void {
    jeu.adversaires.menace.attaquant = this.boss
    this.boss.entailler(coup)
    jeu.signaler({ nom: 'menace', imparable: this.boss.imparable })
  }

  /** La distance du perso, à plat, en mètres. */
  loin({ corps }: Jeu): number {
    return Math.hypot(corps.x - this.boss.x, corps.z - this.boss.z)
  }

  /** Jusqu'où va une bande partie de là, dans cette direction, avant le bord du toit. */
  jusquAuBord(x: number, z: number, dx: number, dz: number): number {
    const { x: [x0, x1], z: [z0, z1] } = this.definition.arene
    const enX = dx > 0 ? (x1 - x) / dx : dx < 0 ? (x0 - x) / dx : Infinity
    const enZ = dz > 0 ? (z1 - z) / dz : dz < 0 ? (z0 - z) / dz : Infinity
    return Math.max(1, Math.min(enX, enZ))
  }

  /** À appeler une fois que tout le monde a bougé. */
  avancer(jeu: Jeu, dt: number): void {
    this.enfermer(jeu)
    // Tant qu'il est au tapis, et le temps de se remettre, les grosses attaques passent au travers.
    if (jeu.mouvement === 'encaisser') this.grace = Math.max(this.grace, REMIS)
    this.temps += dt
    this.grace -= dt
    const { boss } = this
    if (boss.touche) {
      jeu.signaler({ nom: 'boss touché', x: boss.x, y: boss.y + 1.3, z: boss.z, ...boss.touche })
      boss.touche = null
    }
    if (this.orage) {
      this.foudre += dt
      if ((this.prochaineFoudre -= dt) <= 0) {
        this.foudre = 0
        this.prochaineFoudre = this.clones.length ? 2.4 : 3.5 + this.tirage() * 3
        jeu.signaler({ nom: 'boss foudre', x: boss.x, y: boss.y, z: boss.z })
      }
    }
    if (this.depuisLaFin !== null) {
      this.depuisLaFin += dt
      // Son encre reflue avec lui.
      this.encre?.avancer(jeu.corps, false, dt)
      this.script?.next(dt)
      return
    }
    const { phases } = this.definition
    if (boss.pv <= boss.pvMax * phases[this.phase]!.jusqua + 1e-6) return this.finirLaPhase(jeu)
    jeu.adversaires.menace.reveiller(jeu)
    // Le final est une scène : le combat attend qu'elle dise comment il finit.
    if (this.final) return
    this.avancerLEncre(jeu, dt)
    this.avancerLaVoiture(jeu, dt)
    this.avancerLesDangers(jeu, dt)
    if (jeu.vie.aTerre !== null) return
    const phase = phases[this.phase]!
    // Assez tapé comme ça : il lâche ce qu'il faisait, et riposte. Pas au milieu d'une grosse attaque.
    if (phase.riposte && boss.encaisse >= (phase.riposteApres ?? RIPOSTE_APRES) && !boss.ouvert && boss.debout && boss.desarconne <= 0 && this.dangers.length === 0 && !this.occupe) {
      boss.encaisse = 0
      jeu.adversaires.menace.renoncer()
      this.lacher()
      this.script = phase.riposte(this, jeu)
      this.script.next()
    }
    if (this.script === null) {
      this.script = phase.script(this, jeu)
      this.script.next()
    }
    this.script.next(dt)
    if (boss.ouvert && !this.etaitOuvert) jeu.signaler({ nom: 'boss ouvert', x: boss.x, y: boss.y + 1.3, z: boss.z })
    if (boss.ouvert) boss.encaisse = 0
    this.etaitOuvert = boss.ouvert
  }

  /** La scène du final jouée : réussie, sa barre est vide ; manquée, il ne lui reste presque rien, à elle, et ça se finit à la main. */
  conclureLeFinal(jeu: Jeu, reussi: boolean): void {
    if (!this.final) return
    this.final = null
    this.boss.plancher = 0
    this.script = null
    jeu.signaler({ nom: 'boss final', quoi: reussi ? 'réussi' : 'raté' })
    if (reussi) this.boss.foudroyer(this.boss.pv, 2, 0, 0)
    else jeu.vie.perdre(Math.max(0, jeu.vie.points - VIE_APRES_L_ECHEC))
  }

  /** Une scène vient de le montrer s'enfuir : le combat est gagné, il n'y a plus rien à attendre. */
  sEstEnfui(jeu: Jeu): void {
    if (this.final) this.conclureLeFinal(jeu, true)
    if (this.depuisLaFin === null) this.finirLaPhase(jeu)
    this.depuisLaFin = DEPART
    this.boss.hors = true
  }

  private finirLaPhase(jeu: Jeu): void {
    const { boss } = this
    this.encre?.lacher()
    this.dangers = []
    this.lacher()
    this.chasserLesClones(jeu)
    jeu.adversaires.menace.renoncer()
    jeu.adversaires.menace.revenir()
    boss.pv = boss.pvMax * this.definition.phases[this.phase]!.jusqua
    const suivante = this.definition.phases[this.phase + 1]
    this.voiture = this.cercleDeLaVoiture = null
    jeu.signaler({ nom: 'boss phase', phase: this.phase + 1, derniere: !suivante, x: boss.x, y: boss.y, z: boss.z })
    if (suivante) {
      this.phase++
      if (suivante.vie) boss.pvMax = boss.pv = suivante.vie
      boss.pvDebut = boss.pv
      this.dejaFait.clear()
      this.script = null
      this.temps = 0
      return
    }
    // Il n'y a rien après, ou pas encore : il s'en va.
    this.depuisLaFin = 0
    boss.hors = true
    boss.ouvert = false
    boss.vx = boss.vz = 0
    if (this.encre) this.encre.voulu = 40
    this.orage = false
    this.script = partir(boss, this.definition.fuite, this.definition.arene.y)
    this.script.next()
  }

  /** Ce qu'il tenait est lâché : ses bras rentrent, et il redescend. */
  private lacher(): void {
    this.bras = null
    this.occupe = false
    this.boss.y = this.definition.boss.y
    this.boss.hors = this.boss.fondu = false
  }

  private avancerLesDangers(jeu: Jeu, dt: number): void {
    const { corps } = jeu
    for (const danger of this.dangers) {
      // Son départ est là où il en est : il suit le perso tant qu'il n'est pas figé.
      if (!estFigee(danger)) this.pointer(jeu, danger)
      const avant = front(danger)
      danger.age += dt
      if (danger.passee || front(danger) < 0) continue
      const loin = dansLaBande(danger, corps.x, corps.z)
      // Elle arrive sur lui à ce pas.
      if (loin === null || front(danger) < loin || avant > loin + 0.01 || corps.y > danger.y + danger.haut) continue
      danger.passee = true
      if (this.grace > 0 || jeu.pouvoirs.eviteLesGrosses(jeu)) continue
      this.frapperLePerso(jeu, danger)
    }
    this.dangers = this.dangers.filter((danger) => !estFinie(danger))
  }

  private pointer({ corps }: Jeu, danger: Danger): void {
    const source = danger.de ?? this.boss
    // Où elle est, ou là où son allure la mène, sans sortir du toit.
    const { x: [x0, x1], z: [z0, z1] } = this.definition.arene
    const allure = Math.hypot(corps.vx, corps.vz)
    const devant = (danger.devance ?? 0) * (allure > AU_PLUS_VITE ? AU_PLUS_VITE / allure : 1)
    const ou = { x: borner(corps.x + corps.vx * devant, x0, x1), z: borner(corps.z + corps.vz * devant, z0, z1) }
    if (danger.sous) {
      danger.x = ou.x
      danger.z = ou.z
      return
    }
    danger.x = source.x
    danger.z = source.z
    // Un arc commence à côté d'elle, et la traverse.
    const depart = danger.genre === 'arc' ? (-(danger.sens ?? 1) * danger.long) / 2 : 0
    const angle = Math.atan2(ou.x - source.x, ou.z - source.z) + danger.ecart + depart
    danger.dx = Math.sin(angle)
    danger.dz = Math.cos(angle)
  }

  /** La distance de lui au coin le plus loin du toit : jusque-là, un balayage n'épargne personne. */
  jusquAuCoin(): number {
    const { x: [x0, x1], z: [z0, z1] } = this.definition.arene
    return Math.hypot(Math.max(this.boss.x - x0, x1 - this.boss.x), Math.max(this.boss.z - z0, z1 - this.boss.z))
  }

  private frapperLePerso(jeu: Jeu, danger: Danger): void {
    const { degats, force } = danger
    const { dx, dz, sorte } = lancerEnLAir(jeu, danger)
    this.blesser(jeu, degats, dx, dz, force, sorte)
  }

  private blesser(jeu: Jeu, degats: number, dx: number, dz: number, force: number, sorte: SorteDeChoc): void {
    this.encre?.lacher()
    this.grace = GRACE
    jeu.signaler({ nom: 'attaque', touche: true, dx, dz })
    jeu.vie.perdre((degats * jeu.reglages.adversaires.degats) / 100)
    jeu.pouvoirs.encaisser(jeu, dx, dz, force, sorte)
    if (jeu.vie.aTerre === null) return
    jeu.signaler({ nom: 'à terre' })
    jeu.adversaires.menace.renoncer()
    this.script = null
    this.lacher()
    this.chasserLesClones(jeu)
  }

  /** Des murs qu'on ne voit pas, tout autour, un plafond, et un sol : ni elle ni lui ne quittent le toit. */
  private enfermer({ corps }: Jeu): void {
    const { x: [x0, x1], z: [z0, z1], y, haut } = this.definition.arene
    const [x, z] = [borner(corps.x, x0 + BORD, x1 - BORD), borner(corps.z, z0 + BORD, z1 - BORD)]
    if (x !== corps.x) corps.vx = 0
    if (z !== corps.z) corps.vz = 0
    corps.x = x
    corps.z = z
    if (corps.y > y + haut) {
      corps.y = y + haut
      corps.vy = Math.min(corps.vy, 0)
    }
    // Un piqué contre un mur invisible pouvait passer à travers la dalle.
    if (corps.y < y) {
      corps.y = y
      corps.vy = Math.max(corps.vy, 0)
    }
    for (const clone of this.clones) {
      clone.x = borner(clone.x, x0 + BORD_DU_BOSS, x1 - BORD_DU_BOSS)
      clone.z = borner(clone.z, z0 + BORD_DU_BOSS, z1 - BORD_DU_BOSS)
    }
    const { boss } = this
    // Tenue par l'encre, il ne vient pas se coller à elle : on les verrait l'un dans l'autre.
    if (this.encre?.prise && boss.debout) {
      const [ex, ez] = [boss.x - corps.x, boss.z - corps.z]
      const d = Math.hypot(ex, ez)
      if (d < PAS_DANS_ELLE) Object.assign(boss, { x: corps.x + (d > 0 ? ex / d : 1) * PAS_DANS_ELLE, z: corps.z + (d > 0 ? ez / d : 0) * PAS_DANS_ELLE })
    }
    const [bx, bz] = [borner(boss.x, x0 + BORD_DU_BOSS, x1 - BORD_DU_BOSS), borner(boss.z, z0 + BORD_DU_BOSS, z1 - BORD_DU_BOSS)]
    if (bx !== boss.x) boss.vx = 0
    if (bz !== boss.z) boss.vz = 0
    boss.x = bx
    boss.z = bz
  }
}

/**
 * Ce qu'une grosse attaque fait à celui qu'elle touche, et vers où : les pics le soulèvent en l'écartant d'eux,
 * un balayage le fauche dans son sens, le reste le jette sur le dos.
 */
function lancerEnLAir({ corps }: Jeu, { genre, x, z, dx, dz, sens = 1 }: Danger): { dx: number; dz: number; sorte: SorteDeChoc } {
  if (genre === 'arc') {
    const rayon = Math.atan2(corps.x - x, corps.z - z) + (sens * Math.PI) / 2
    return { dx: Math.sin(rayon), dz: Math.cos(rayon), sorte: 'balayage' }
  }
  if (genre === 'cercle') {
    const loin = Math.hypot(corps.x - x, corps.z - z)
    // En plein sur la pointe : il repart en arrière.
    if (loin < 0.3) return { dx: -Math.sin(corps.cap), dz: -Math.cos(corps.cap), sorte: 'envol' }
    return { dx: (corps.x - x) / loin, dz: (corps.z - z) / loin, sorte: 'envol' }
  }
  return { dx, dz, sorte: genre === 'pieux' ? 'envol' : 'bascule' }
}

/** Vaincu pour cette fois : il recule, et se laisse avaler par son encre. Elle l'emporte vers sa sortie. */
function* partir(boss: Boss, fuite: Point2 | undefined, sol: number): Script {
  const { x, z } = boss
  for (let t = 0; ; ) {
    t += yield
    boss.montrer(t < 1 ? 'Encaisse' : 'Repos', t < 1 ? t : 0)
    if (!fuite || t < 1) continue
    const part = Math.min(1, (t - 1) / 1.8)
    boss.fondu = true
    boss.x = x + (fuite.x - x) * part * part
    boss.z = z + (fuite.z - z) * part * part
    boss.y = sol - 1.9
  }
}
