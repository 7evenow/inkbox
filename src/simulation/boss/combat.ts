import { borner, hasard } from '../../commun/maths'
import type { Place } from '../../ville/elements'
import type { Jeu } from '../jeu'
import type { SorteDeChoc } from '../mouvements/encaisser'
import { Boss, type CoupDeBoss } from './boss'
import { dansLaBande, type Danger, estFigee, estFinie, front, type NouveauDanger, tempsAvant } from './dangers'

/**
 * Un combat de boss : lui, sa vie, ses phases, ses grosses attaques, et le toit d'où l'on ne sort pas.
 * Tout ce qui suit sert à n'importe quel boss. Ce qu'un boss fait, lui, est dans son dossier : un `script` par phase.
 */

/** Ses attaques, écrites comme on les raconte : chaque `yield` attend le pas suivant, et reçoit sa durée en secondes. */
export type Script = Generator<void, void, number>

export interface PhaseDeBoss {
  /** Elle finit quand il ne lui reste plus que cette part de sa vie. */
  readonly jusqua: number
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
  }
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
/** Et ce qu'il lui faut à lui, plus large qu'elle. */
const BORD_DU_BOSS = 0.8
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

  constructor(readonly definition: DefinitionDeBoss) {
    const { x, y, z, cap } = definition.boss
    this.boss = new Boss(definition.vie, { x, y, z, cap })
  }

  get fini(): boolean {
    return this.depuisLaFin !== null && this.depuisLaFin >= DEPART
  }

  /** La phase reprend depuis son début : chacun à sa place. */
  recommencer(): void {
    this.dangers = []
    this.script = null
    this.temps = this.grace = 0
    this.depuisLaFin = null
    this.parfaite = this.etaitOuvert = false
    this.lacher()
    this.dejaFait.clear()
    this.boss.revenir()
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
    if (this.depuisLaFin !== null) {
      this.depuisLaFin += dt
      this.script?.next(dt)
      return
    }
    const { phases } = this.definition
    if (boss.pv <= boss.pvMax * phases[this.phase]!.jusqua + 1e-6) return this.finirLaPhase(jeu)
    jeu.adversaires.menace.reveiller(jeu)
    this.avancerLesDangers(jeu, dt)
    if (jeu.vie.aTerre !== null) return
    const phase = phases[this.phase]!
    // Assez tapé comme ça : il lâche ce qu'il faisait, et riposte. Pas au milieu d'une grosse attaque.
    if (phase.riposte && boss.encaisse >= RIPOSTE_APRES && !boss.ouvert && boss.debout && boss.desarconne <= 0 && this.dangers.length === 0 && !this.occupe) {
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

  private finirLaPhase(jeu: Jeu): void {
    const { boss } = this
    this.dangers = []
    this.lacher()
    jeu.adversaires.menace.renoncer()
    jeu.adversaires.menace.revenir()
    boss.pv = boss.pvMax * this.definition.phases[this.phase]!.jusqua
    const suivante = this.definition.phases[this.phase + 1]
    jeu.signaler({ nom: 'boss phase', phase: this.phase + 1, derniere: !suivante, x: boss.x, y: boss.y, z: boss.z })
    if (suivante) {
      this.phase++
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
    this.script = partir(boss)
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
    const { boss } = this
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
    danger.x = boss.x
    danger.z = boss.z
    // Un arc commence à côté d'elle, et la traverse.
    const depart = danger.genre === 'arc' ? (-(danger.sens ?? 1) * danger.long) / 2 : 0
    const angle = Math.atan2(ou.x - boss.x, ou.z - boss.z) + danger.ecart + depart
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
    this.grace = GRACE
    jeu.signaler({ nom: 'attaque', touche: true, dx, dz })
    jeu.vie.perdre((degats * jeu.reglages.adversaires.degats) / 100)
    jeu.pouvoirs.encaisser(jeu, dx, dz, force, sorte)
    if (jeu.vie.aTerre === null) return
    jeu.signaler({ nom: 'à terre' })
    jeu.adversaires.menace.renoncer()
    this.script = null
    this.lacher()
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
    const { boss } = this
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

/** Vaincu pour cette fois : il recule, et se laisse avaler par son encre. */
function* partir(boss: Boss): Script {
  for (let t = 0; ; ) {
    t += yield
    boss.montrer(t < 1 ? 'Encaisse' : 'Repos', t < 1 ? t : 0)
  }
}
