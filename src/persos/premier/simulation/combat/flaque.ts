import { angleCourt, borner, melanger, palier } from '../../../../commun/maths'
import type { Effet } from '../../../../simulation/adversaires/effets'
import type { Mannequin } from '../../../../simulation/adversaires/mannequin'
import { MARCHE } from '../../../../simulation/corps'
import type { Terrain } from '../../../../simulation/terrain'
import type { Jeu } from '../jeu'
import { type Coup, FORT, type UsageDeLaFlaque } from './coups'
import { JAILLIT, REPAND, SURGIT, SURGIT_FINAL } from './coups-flaque'
import type { Forme } from './formes'

/** Ce que coûte la flaque, en gouttes : toute sa réserve. Dedans, ses pouvoirs ne coûtent plus rien. */
const COUTE = 2
/** Elle s'étale jusque-là, en mètres. */
export const RAYON = 9
/** Le temps qu'elle met à s'étaler, celui où elle reste, et celui où elle sèche. En secondes. */
export const [S_ETALE, RESTE, SECHE] = [0.45, 12, 0.7]
/** Les directions où l'on mesure jusqu'où elle peut couler, l'écart entre deux points, et la marche qu'elle ne passe pas. En mètres. */
export const RAYONS = 72
const [SONDE, MARCHE_AU_PLUS] = [0.25, 0.16]
/** Un pied à cette hauteur au-dessus d'elle est encore dedans, en mètres. */
const RAS_DU_SOL = 0.3
/** Un angle d'un radian compte autant que cette distance, quand il choisit qui viser. En mètres. */
const DE_TRAVERS = 6
/** Il pousse ailleurs que vers celui-là, de plus que cet angle, en radians : il veut s'en aller, pas le frapper. */
const AILLEURS = 1.1
/** Sous l'encre, il file entre ces deux parts de son geste, et sans personne à viser, jusqu'à cette distance, en mètres. */
export const [DISPARAIT, REPARAIT] = [0.36, 0.76]
const AU_LOIN = 6
/** Un attaquant qui allait frapper avant ce temps ne le trouve plus. En secondes. */
const PERD = 0.6
/** Son dernier coup date de moins que ça : il est encore sur la même cible. En secondes. */
const SUITE = 0.8
/** Son arme prend aussi ceux qui sont à cette distance de lui, en mètres. */
const TOUT_PRES = 1.3
/** Il y glisse plus vite, et s'y jette plus vite sur les autres : de tant de fois. */
const [GLISSE, S_ELANCE] = [1.4, 1.35]

/** À la lame, ils montent là-haut, et y restent assez longtemps pour qu'il les rejoigne. */
const SOULEVE: Effet = { genre: 'suspend', plie: false, pousse: 0, monte: 2.7, tourne: false }
const EN_L_AIR = 1.5
/** Aux tentacules, ils le tiennent en l'air, à portée de poing, puis le jettent par terre. */
const TIENT: Effet = { genre: 'suspend', plie: true, pousse: 0, monte: 0.95, tourne: false }
export const TENU = 1.9
const JETE: Effet = { genre: 'projette', plie: false, pousse: 0, monte: -17, releve: true }
/** Sans défense, il ne se relève pas. */
const EMPALE: Effet = { genre: 'projette', plie: false, pousse: 0, monte: 9.5, vol: 'culbute' }
const JETE_POUR_DE_BON: Effet = { genre: 'projette', plie: false, pousse: 0, monte: -17 }
/** L'encre les prend par les pieds : ils tressautent, sans tomber. */
const SURPRIS: Effet = { genre: 'encaisse', reaction: 'secousse', miroir: false, pousse: 0 }
const ARRET = 0.1

/** Une arme sortie de la flaque, sous quelqu'un. `depuis` : en secondes. */
export interface Jet {
  readonly genre: Exclude<Forme, 'normale'>
  readonly lui: Mannequin
  readonly x: number
  readonly y: number
  readonly z: number
  /** Vu du perso, où est l'autre. */
  readonly dx: number
  readonly dz: number
  /** Ses tentacules tiennent quelqu'un, et ce sera pour de bon. */
  tient: boolean
  readonly fini: boolean
  depuis: number
}

/** L'encre qu'il a répandue au sol. C'est son terrain : les autres y restent collés, lui y va plus vite, et son arme peut en sortir n'importe où. */
export class Flaque {
  x = 0
  y = 0
  z = 0
  /** Jusqu'où elle va, dans chaque direction, en mètres. */
  readonly bords = new Float32Array(RAYONS)
  depuis = Infinity
  readonly jets: Jet[] = []
  /** Celui sous qui son arme va sortir. */
  vise: Mannequin | null = null
  /** Il est dedans : celui qu'un de ses pouvoirs prendrait, là, tout de suite. */
  aPortee: Mannequin | null = null
  private sousLEncre = false
  /** D'où il a plongé, et où il va ressortir. */
  private readonly plongee = { deX: 0, deY: 0, deZ: 0, x: 0, z: 0, sorti: false }

  get la(): boolean {
    return this.depuis < S_ETALE + RESTE
  }

  /** De 0 à 1 : ce qu'elle couvre de sa place. */
  get etendue(): number {
    if (this.depuis >= S_ETALE + RESTE + SECHE) return 0
    return (1 - (1 - borner(this.depuis / S_ETALE, 0, 1)) ** 3) * (1 - palier(S_ETALE + RESTE, S_ETALE + RESTE + SECHE, this.depuis))
  }

  contient({ x, y, z }: { x: number; y: number; z: number }): boolean {
    if (!this.la || Math.abs(y - this.y) > MARCHE_AU_PLUS * 8) return false
    const [ex, ez] = [x - this.x, z - this.z]
    const loin = Math.hypot(ex, ez)
    return loin < RAYON && loin < this.bord(Math.atan2(ex, ez)) * this.etendue
  }

  /** Jusqu'où elle va dans cette direction, en radians. */
  bord(vers: number): number {
    const rang = ((vers / (Math.PI * 2) + 1) % 1) * RAYONS
    const [n, reste] = [Math.floor(rang), rang % 1]
    return melanger(this.bords[n % RAYONS]!, this.bords[(n + 1) % RAYONS]!, reste)
  }

  revenir(): void {
    this.depuis = Infinity
    this.jets.length = 0
    this.vise = this.aPortee = null
  }

  /** Il en répand une autre : la première sèche aussitôt. */
  repandre(jeu: Jeu): void {
    const { corps: { x, y, z }, terrain, adversaires } = jeu
    const { reglages } = jeu.pouvoirs
    this.lacher()
    Object.assign(this, { x, y, z, depuis: 0 })
    for (let n = 0; n < RAYONS; n++) this.bords[n] = couler(terrain, x, y, z, (n / RAYONS) * Math.PI * 2)
    for (const lui of adversaires.mannequins) {
      if (!lui.surSesPieds || lui.sansDefense || !this.aSaPlace(lui)) continue
      lui.recevoir(SURPRIS, 0, 0, 0, reglages.combat.suspension)
      lui.cap = Math.atan2(x - lui.x, z - lui.z)
    }
    adversaires.menace.reveiller(jeu)
    jeu.signaler({ nom: 'flaque', x, y, z })
  }

  /** Il y sera, une fois qu'elle sera étalée. */
  private aSaPlace({ x, y, z }: Mannequin): boolean {
    const [ex, ez] = [x - this.x, z - this.z]
    return Math.abs(y - this.y) < MARCHE_AU_PLUS * 8 && Math.hypot(ex, ez) < this.bord(Math.atan2(ex, ez))
  }

  /** Son arme sort sous celui qu'il visait. */
  jaillir(jeu: Jeu, genre: Exclude<Forme, 'normale'>): void {
    const { corps, adversaires } = jeu
    const { combat, reglages } = jeu.pouvoirs
    const { vise } = this
    this.vise = null
    if (!vise?.debout || !this.contient(vise)) return
    const { x, y, z } = vise
    const eux = adversaires.mannequins.filter((lui) => lui === vise || (genre === 'lame' && lui.surSesPieds && this.contient(lui) && Math.hypot(lui.x - x, lui.z - z) < TOUT_PRES))
    const loin = Math.hypot(x - corps.x, z - corps.z) || 1
    const [dx, dz] = [(x - corps.x) / loin, (z - corps.z) / loin]
    const fini = vise.sansDefense
    for (const lui of eux) {
      const seul = lui.sansDefense
      lui.recevoir(genre === 'tentacules' ? TIENT : seul ? EMPALE : SOULEVE, dx, dz, ARRET, genre === 'tentacules' ? TENU + 1 : Math.max(EN_L_AIR, reglages.combat.suspension))
      jeu.signaler({ nom: 'mannequin heurté', x: lui.x, y: lui.y + 1, z: lui.z, dx: 0, dz: 0 })
      if (seul && genre === 'lame') adversaires.achever(jeu, lui, FORT)
    }
    this.jets.push({ genre, lui: vise, x, y, z, dx, dz, tient: genre === 'tentacules', fini, depuis: 0 })
    adversaires.menace.reveiller(jeu)
    combat.finisher.gagner(jeu, 'coup')
    jeu.signaler({ nom: 'jaillit', forme: genre, x, y, z })
  }

  avancer(jeu: Jeu, dt: number): void {
    this.depuis += dt
    if (jeu.mouvement !== 'coup') this.sousLEncre = false
    this.aPortee = dansSaFlaque(jeu) ? viser(jeu) : null
    for (const lui of jeu.adversaires.mannequins) {
      lui.englue = lui.surSesPieds && lui.y - this.y < RAS_DU_SOL + MARCHE && this.contient(lui)
      if (lui.auSol || !this.la) lui.retenu = false
    }
    for (let n = this.jets.length - 1; n >= 0; n--) {
      const jet = this.jets[n]!
      jet.depuis += dt
      // Un coup l'a emporté : ils n'ont plus personne.
      if (jet.tient && jet.lui.etat !== 'suspendu') jet.tient = false
      if (jet.tient && jet.depuis >= TENU) this.jeter(jeu, jet)
      if (jet.depuis > TENU + 1) this.jets.splice(n, 1)
    }
  }

  private jeter(jeu: Jeu, jet: Jet): void {
    const { lui, fini, dx, dz } = jet
    jet.tient = false
    lui.recevoir(fini ? JETE_POUR_DE_BON : JETE, dx, dz, 0, 0)
    if (fini) jeu.adversaires.achever(jeu, lui, ARRET)
  }

  /** Il est sous l'encre : on ne le voit pas, et il passe sous les murs. */
  get dessous(): boolean {
    return this.sousLEncre
  }

  /** Il se laisse avaler. Il ressortira dans le dos de `lui`, sinon là où il pousse, sans quitter son encre. */
  plonger(jeu: Jeu, lui: Mannequin | null): { dx: number; dz: number } {
    const { corps, ordres, terrain, adversaires: { menace } } = jeu
    const vers = lui ? Math.atan2(lui.x - corps.x, lui.z - corps.z) : ordres.force > 0.2 ? Math.atan2(ordres.x, ordres.z) : corps.cap
    const [dx, dz] = [Math.sin(vers), Math.cos(vers)]
    let loin = lui ? Math.hypot(lui.x - corps.x, lui.z - corps.z) + SURGIT.distance : AU_LOIN
    // Il lui faut du sol, et la place de s'y dresser.
    const sort = (d: number): boolean => {
      const [x, z] = [corps.x + dx * d, corps.z + dz * d]
      const sol = this.contient({ x, y: this.y, z }) ? terrain.sol(x, z, 0.05, this.y + 1) : null
      return sol !== null && !terrain.mur(x, z, 0.25, sol.hauteur + 0.3, sol.hauteur + 1.7)
    }
    // Dans son dos, l'encre s'arrête : il surgit devant lui.
    const devant = lui !== null && !sort(loin)
    if (lui && devant) loin = Math.max(0, loin - SURGIT.distance * 2)
    else while (loin > 0 && !sort(loin)) loin -= SONDE
    Object.assign(this.plongee, { deX: corps.x, deY: corps.y, deZ: corps.z, x: corps.x + dx * loin, z: corps.z + dz * loin, sorti: false })
    if (menace.reste <= PERD) menace.attaquant!.perdu = true
    jeu.signaler({ nom: 'plongeon', sort: false, x: corps.x, y: corps.y, z: corps.z })
    // Ressorti derrière lui, il lui fait face.
    const face = lui && !devant ? -1 : 1
    return { dx: dx * face, dz: dz * face }
  }

  /** Il file sous l'encre, murs compris. `ou` : où en est son plongeon, de 0 à 1. */
  filerDessous(jeu: Jeu, ou: number, dt: number): void {
    const { corps, terrain } = jeu
    const { combat: { frappe } } = jeu.pouvoirs
    const { deX, deY, deZ, x, z, sorti } = this.plongee
    const part = palier(DISPARAIT, REPARAIT, ou)
    this.sousLEncre = part > 0 && part < 1
    const [px, pz] = [melanger(deX, x, part), melanger(deZ, z, part)]
    const sol = terrain.sol(px, pz, 0.05, this.y + 1)?.hauteur
    corps.porter(px, part > 0 && sol !== undefined && Math.abs(sol - this.y) < 1.2 ? sol : corps.y, pz, dt)
    // Sous l'encre, rien ne montre qu'il file : ni la caméra ni ses gestes ne doivent s'emballer.
    corps.vx = corps.vy = corps.vz = 0
    if (part <= 0) corps.y = deY
    if (part > 0) corps.cap = Math.atan2(frappe.dx, frappe.dz)
    if (sorti || ou < REPARAIT) return
    this.plongee.sorti = true
    jeu.signaler({ nom: 'plongeon', sort: true, x: corps.x, y: corps.y, z: corps.z })
  }

  /** Elle s'en va : ceux que ses tentacules tenaient retombent. */
  private lacher(): void {
    for (const jet of this.jets) {
      if (jet.tient && jet.lui.etat === 'suspendu') jet.lui.recevoir(JETE, jet.dx, jet.dz, 0, 0)
      jet.tient = false
    }
  }
}

/** Jusqu'où l'encre coule dans cette direction : ni mur, ni marche, ni vide. Son bord n'est jamais tout à fait rond. */
function couler(terrain: Terrain, x: number, y: number, z: number, vers: number): number {
  const jusque = RAYON * (0.86 + 0.07 * Math.sin(vers * 3 + x) + 0.05 * Math.sin(vers * 7 + z * 2))
  const [dx, dz] = [Math.sin(vers), Math.cos(vers)]
  let haut = y
  for (let loin = SONDE; loin < jusque; loin += SONDE) {
    const [px, pz] = [x + dx * loin, z + dz * loin]
    const sol = terrain.sol(px, pz, 0.05, haut + MARCHE_AU_PLUS)
    if (!sol || haut - sol.hauteur > MARCHE_AU_PLUS || terrain.mur(px, pz, 0.05, sol.hauteur + 0.2, sol.hauteur + 0.5)) return loin - SONDE
    haut = sol.hauteur
  }
  return jusque
}

/** Celui qu'il vise dans sa flaque, où qu'il soit : là où il pousse, sinon là où regarde le joueur. `ailleurs` : s'il pousse plus loin de lui que cet angle, ce n'est pas lui. */
function viser({ corps, ordres, adversaires, pouvoirs: { combat } }: Jeu, ailleurs = Infinity): Mannequin | null {
  const vers = ordres.force > 0.2 ? Math.atan2(ordres.x, ordres.z) : (ordres.regard ?? corps.cap)
  const { cible } = combat.frappe
  // Il était déjà sur quelqu'un, et le joueur ne demande personne d'autre : il continue avec lui.
  if (cible?.surSesPieds && ordres.force <= 0.2 && combat.enchainement.depuis < SUITE && Math.hypot(cible.x - corps.x, cible.z - corps.z) < TOUT_PRES * 2 && combat.flaque.contient(cible)) return cible
  let choix: Mannequin | null = null
  let meilleure = Infinity
  for (const lui of adversaires.mannequins) {
    const [ex, ez] = [lui.x - corps.x, lui.z - corps.z]
    const loin = Math.hypot(ex, ez)
    if (!lui.surSesPieds || !combat.flaque.contient(lui)) continue
    const ecart = Math.abs(angleCourt(Math.atan2(ex, ez) - vers))
    if (ordres.force > 0.2 && ecart > ailleurs) continue
    const note = loin + ecart * DE_TRAVERS
    if (note >= meilleure) continue
    choix = lui
    meilleure = note
  }
  return choix
}

/** Il est debout dans son encre. */
const dansSaFlaque = ({ corps, pouvoirs: { combat: { flaque } } }: Jeu): boolean => corps.auSol && flaque.contient(corps)

/** La garde et un coup, rapide ou de l'arme : ce qu'il veut faire de son encre au sol, s'il le peut. L'arme n'en sort que s'il est dedans, avec quelqu'un. */
export function usageDuCoup(jeu: Jeu, attaque: 'rapide' | 'arme'): UsageDeLaFlaque | null {
  if (attaque === 'arme') return dansSaFlaque(jeu) && viser(jeu) ? 'jaillit' : null
  if (jeu.pouvoirs.encre.gouttes >= COUTE) return 'répand'
  jeu.signaler({ nom: 'à sec' })
  return null
}

/** La garde et l'esquive : dans son encre, il y plonge. */
export const peutPlonger = (jeu: Jeu): boolean => dansSaFlaque(jeu) && !jeu.pouvoirs.liquide && jeu.pouvoirs.combat.frappe.coup.flaque !== 'plonge'

/** Les pieds au sol, il va se servir de son encre. */
export const veutLaFlaque = ({ corps, pouvoirs: { combat: { special }, liquide } }: Jeu): boolean => special !== null && corps.auSol && !liquide

/** Il s'en sert. `dx`, `dz` : là où il frappe. */
export function coupDeFlaque(jeu: Jeu): { coup: Coup; lui: Mannequin | null; dx: number; dz: number } | null {
  if (!veutLaFlaque(jeu)) return null
  const { corps } = jeu
  const { combat } = jeu.pouvoirs
  const { special, flaque } = combat
  combat.special = null
  if (special === 'plonge') {
    const lui = viser(jeu, AILLEURS)
    return { coup: lui?.sansDefense ? SURGIT_FINAL : SURGIT, lui, ...flaque.plonger(jeu, lui) }
  }
  const lui = special === 'jaillit' ? viser(jeu) : null
  if (special === 'jaillit' && !lui) return null
  if (lui) corps.cap = Math.atan2(lui.x - corps.x, lui.z - corps.z)
  else jeu.pouvoirs.encre.depenser(COUTE)
  flaque.vise = lui
  return { coup: lui ? JAILLIT[combat.formes.arme] : REPAND, lui: null, dx: Math.sin(corps.cap), dz: Math.cos(corps.cap) }
}

/** Son geste est au plus bas : l'encre part. */
export function verser(jeu: Jeu): void {
  const { frappe: { coup }, flaque } = jeu.pouvoirs.combat
  if (coup.flaque === 'répand') flaque.repandre(jeu)
  else if (coup.flaque === 'jaillit') flaque.jaillir(jeu, coup === JAILLIT.lame ? 'lame' : 'tentacules')
}

/** Sur son encre, il court plus vite. */
export const enGlissant = ({ corps, pouvoirs: { combat: { flaque } } }: Jeu): number => (corps.auSol && flaque.contient(corps) ? GLISSE : 1)
/** Il se jette plus vite sur quelqu'un. */
export const enSElancant = ({ corps, pouvoirs: { combat: { flaque } } }: Jeu): number => (flaque.contient(corps) ? S_ELANCE : 1)
