import { borner, melanger } from '../../../../commun/maths'
import type { Effet } from '../../../../simulation/adversaires/effets'
import { libre } from '../../../../simulation/adversaires/adversaires'
import type { Mannequin } from '../../../../simulation/adversaires/mannequin'
import { MARCHE, RAYON_PIEDS } from '../../../../simulation/corps'
import { suivreLeSol } from '../../../../simulation/mouvements/au-sol'
import { souffleDuCoup } from '../../../../simulation/physique/coups'
import type { Jeu, Mouvement } from '../jeu'
import { viser } from '../tirs'
import { versLui } from './approche'
import { prendre, renverser, toucher } from './choc'
import type { Frappe } from './combat'
import { type Coup, coup, type Membre } from './coups'
import { boxe } from './coups-de-boxe'

/** L1 gardé, et Carré, Triangle ou Rond. */
export type PouvoirL1 = 'impact' | 'canon' | 'déflagration'
export const SUR_L1: Readonly<Record<string, PouvoirL1 | undefined>> = { poings: 'impact', pieds: 'canon', glisse: 'déflagration' }

// Leurs dessins : `coups-poses/outils/pouvoirs_grands.py`. Les durées et les moments en viennent.
const pouvoir = (nom: string, membre: Membre, [duree, touche]: [number, number], [distance, hauteur]: [number, number], effet: Effet, plus: Partial<Coup>): Coup => ({ ...boxe('D', 0, 0, [], coup(nom, membre, [duree, touche], [distance, hauteur], [0.13, 1], effet)), lourd: true, suite: 0.78, ...plus })
/** Sa paume est sur lui, il ne peut plus rien : il se plie dessus pendant que tout se tasse derrière elle. Puis ça lui ressort dans le dos, et emporte tous ceux qui sont derrière. Sa garde n'y change rien. */
export const IMPACT = pouvoir('Boxe impact explosif', 'main', [0.95, 0.3684], [0.98, 1.1], { genre: 'projette', plie: true, pousse: 24, monte: 5, vol: 'culbute', releve: true }, { ouvre: true, renverse: true, grand: true })
/** Ses deux mains se rejoignent à sa hanche, et un rayon part devant elle. Elle le tient autant qu'elle peut. */
export const CANON = pouvoir('Boxe canon', 'main', [1.25, 0.2533], [0.9, 1], { genre: 'projette', plie: true, pousse: 16, monte: 4, releve: true }, { deux: true })
/** Elle décolle en boule, et s'ouvre : un dôme grandit autour d'elle, et tous ceux qu'il atteint s'envolent. */
export const DEFLAGRATION = pouvoir('Boxe deflagration', 'main', [0.95, 0.3158], [0.9, 1], { genre: 'projette', plie: false, pousse: 13, monte: 6, releve: true }, { deux: true, rayon: 6.5 })
const GESTES: Readonly<Record<PouvoirL1, Coup>> = { impact: IMPACT, canon: CANON, déflagration: DEFLAGRATION }
export const GESTES_L1: readonly string[] = Object.values(GESTES).map(({ nom }) => nom)

/** Sa paume se pose sur lui à ce moment du geste. */
const SE_POSE = 0.1404
/** Le rayon part de là, entre ses paumes : devant elle et à cette hauteur, en mètres. Et il vise à celle-ci. */
const [DEVANT, HAUTEUR, POITRINE] = [0.96, 0.92, 1.05]
/** Il la fait glisser d'autant en arrière, en mètres. Où elle en est à chacun de ces moments du geste, comme ses semelles dans le dessin. En l'air, il la repousse à ces vitesses, en arrière et vers le haut, en m/s. */
const [GLISSE, RECULE, REMONTE] = [2.5, 5.5, 3.8]
const RECUL = [[0.2533, 0], [0.32, 0.132], [0.36, 0.232], [0.4, 0.358], [0.48, 0.592], [0.56, 0.792], [0.64, 0.907], [0.72, 0.968], [0.8, 1], [1.01, 1]] as const
/** Ça monte à partir de ce moment du geste, et le temps ralentit d'autant jusqu'à ce que ça parte. */
const MONTE: Readonly<Record<PouvoirL1, number>> = { impact: 0.1404, canon: 0.08, déflagration: 0.193 }
const LENT = 0.5
/** Tout reste suspendu ce temps-là, en secondes, puis tout part. */
const SUSPENDU = 0.09
/** Ce qui part file à cette vitesse, en m/s, jusque-là et sur cette demi-largeur, en mètres. Le rayon tient jusqu'à ce moment du geste. */
const FILE: Readonly<Record<PouvoirL1, readonly [vitesse: number, portee: number, large: number]>> = { impact: [55, 9.5, 1.35], canon: [95, 26, 1.2], déflagration: [34, 6.5, 0] }
const LACHE = 0.614
/** Ce qui part bouscule les objets tous les tant de mètres. */
const TOUS_LES = 1.6
/** Les passants s'enfuient de plus loin que ça, d'autant de fois. */
const EFFRAIE = 2.5

/** Ce qu'elle a lâché, tant que ça dure : d'où ça part, vers où, et jusqu'où c'est arrivé, en mètres. */
export interface Lache {
  readonly lequel: PouvoirL1
  x: number
  y: number
  z: number
  readonly dx: number
  readonly dy: number
  readonly dz: number
  front: number
  /** Un mur l'arrête. */
  bute: boolean
  pousse: number
  readonly pris: Set<Mannequin>
}
/** Avant de tirer, en l'air, son élan s'use à cette vivacité : elle flotte. */
const FLOTTE = 8
/** Ce qu'un pouvoir interrompt. Le reste finit d'abord. */
const INTERROMPT = ['coup', 'garde', 'danse', 'tirer', 'bond', 'esquive', 'esquive libre', 'déflagration', 'pouvoir']

/** Rien ne la retient, et elle a de quoi payer. */
function peut(jeu: Jeu, aussi: readonly string[]): boolean {
  const { corps, terrain, mouvement, pouvoirs: { combat: { frappe } } } = jeu
  if (!corps.peutSeRelever(terrain)) return false
  if (mouvement === 'pouvoir' || mouvement === 'déflagration') return frappe !== null && frappe.touche && frappe.arret <= 0 && frappe.place >= frappe.coup.suite
  // Un contre arrête d'abord le coup de l'autre.
  if (frappe?.coup.contre && !frappe.touche) return false
  return !jeu.tient || INTERROMPT.includes(mouvement) || aussi.includes(mouvement)
}

function commencer(jeu: Jeu, lequel: PouvoirL1): void {
  const { corps, pouvoirs, pouvoirs: { combat, speciaux, tirs, reglages } } = jeu
  const geste = GESTES[lequel]
  speciaux.payer(jeu)
  pouvoirs.neRienCharger()
  pouvoirs.elan = pouvoirs.frappe = null
  pouvoirs.propulsionDemandee = 0
  jeu.verrou = jeu.glisseDemandee = 0
  combat.demande = 0
  combat.tenu = null
  combat.surLui = combat.contrera = combat.seCouvre = false
  combat.recommencer()
  tirs.attente = null
  if (tirs.jet && !tirs.jet.parti) tirs.jet = null
  tirs.recommencer()
  const regard = lequel === 'canon' ? viser(jeu) : null
  const cible = lequel === 'impact' ? combat.viser(jeu, undefined, true) : (regard?.cible ?? null)
  const { dx, dz, loin } = regard && !cible ? { ...regard, loin: 0 } : versLui(jeu, lequel === 'déflagration' ? null : cible)
  const chemin = lequel === 'impact' && cible ? Math.max(0, loin - geste.distance) : 0
  combat.cible.retenir(cible)
  if (cible && lequel === 'impact') cible.vise = true
  combat.frappe = {
    ...{ coup: geste, aGauche: false, cible, but: cible ?? corps, dx, dz, debut: 0, place: 0, touche: false, explosions: 0, avant: 0, auMur: false, arret: 0, attend: null, lance: null },
    ...{ approche: Math.max(SE_POSE * geste.duree, chemin / reglages.combat.elan), tour: { angle: 0, loin }, elan: { x: 0, y: 0, z: 0 } },
  }
  speciaux.lache = null
  jeu.signaler({ nom: 'coup', coup: geste, aGauche: false })
}

/** Null : ce n'est pas un pouvoir. */
export const lequelDe = (geste: Coup): PouvoirL1 | null => (geste === IMPACT ? 'impact' : geste === CANON ? 'canon' : geste === DEFLAGRATION ? 'déflagration' : null)
/** À quel point il est monté, de 0 à 1, à ce moment du geste. */
export const montee = (lequel: PouvoirL1, place: number): number => borner((place - MONTE[lequel]) / (GESTES[lequel].touche - MONTE[lequel]), 0, 1)

function finir({ pouvoirs: { combat, speciaux } }: Jeu): void {
  speciaux.lache = null
  if (combat.frappe?.cible) combat.frappe.cible.vise = false
  combat.frappe = null
}

function avancer(jeu: Jeu, dt: number): string | null {
  const frappe = jeu.pouvoirs.combat.frappe!
  if (frappe.arret > 0) {
    frappe.arret -= dt
    jeu.garderLeSaut()
    if (frappe.arret <= 0) partir(jeu, frappe)
    return null
  }
  const { coup: geste, dx, dz } = frappe
  const avant = frappe.place
  const impact = geste === IMPACT
  // De loin, elle arrive sur lui la main tendue.
  const vite = impact && avant < SE_POSE ? SE_POSE / frappe.approche : 1 / geste.duree
  const arret = avant < SE_POSE && impact ? SE_POSE : avant < geste.touche ? geste.touche : 1
  frappe.place = Math.min(arret, avant + vite * dt)
  const monte = MONTE[lequelDe(geste)!]
  if (avant < monte && frappe.place >= monte) {
    jeu.signaler({ nom: 'ralenti', lent: LENT, tient: ((geste.touche - monte) * geste.duree) / LENT, revient: 0.02 })
    signaler(jeu, frappe, 'monte')
  }
  if (geste !== DEFLAGRATION) jeu.tournerVers(dx, dz, dt * 3)
  const tombe = impact ? avancerSurLui(jeu, frappe, avant, dt) : geste === CANON ? reculer(jeu, frappe, avant, dt) : surPlace(jeu, dt)
  if (tombe) return tombe
  filer(jeu, frappe, dt)
  if (!frappe.touche && frappe.place >= geste.touche - 1e-6) lacher(jeu, frappe)
  return frappe.touche && frappe.arret <= 0 ? laSuite(jeu, frappe) : null
}

function signaler(jeu: Jeu, { coup: geste, dx, dz }: Frappe, moment: 'monte' | 'claque' | 'part', dy = 0): void {
  const { x, y, z } = jeu.corps
  jeu.signaler({ nom: 'pouvoir', lequel: lequelDe(geste)!, moment, x, y, z, dx, dy, dz })
}

/** Ça claque, et tout reste suspendu un instant. */
function lacher(jeu: Jeu, frappe: Frappe): void {
  signaler(jeu, frappe, 'claque')
  if (frappe.coup === IMPACT) toucher(jeu, frappe)
  frappe.touche = true
  frappe.arret = Math.max(frappe.arret, SUSPENDU)
}

/** Puis tout part. */
function partir(jeu: Jeu, frappe: Frappe): void {
  const { corps, rue, pouvoirs: { speciaux } } = jeu
  const { coup: geste, cible } = frappe
  const lequel = lequelDe(geste)!
  let [dx, dy, dz] = [frappe.dx, 0, frappe.dz]
  if (lequel === 'canon') {
    const [ex, ey, ez] = cible?.debout ? [cible.x - corps.x - dx * DEVANT, cible.y + POITRINE - corps.y - HAUTEUR, cible.z - corps.z - dz * DEVANT] : [dx, Math.tan(borner(jeu.ordres.hausse, -0.1, 0.8)), dz]
    const long = Math.hypot(ex, ey, ez) || 1
    ;[dx, dy, dz] = [ex / long, ey / long, ez / long]
    if (!corps.auSol) Object.assign(corps, { vx: -dx * RECULE, vy: REMONTE, vz: -dz * RECULE })
  }
  const pris = new Set<Mannequin>(lequel === 'impact' && cible ? [cible] : [])
  speciaux.lache = { lequel, x: corps.x, y: corps.y, z: corps.z, dx, dy, dz, front: 0, bute: false, pousse: 0, pris }
  signaler(jeu, frappe, 'part', dy)
  const ici = { x: corps.x, y: corps.y + 1, z: corps.z }
  rue?.passants.effrayer(ici, FILE[lequel][1] * EFFRAIE)
  if (lequel === 'déflagration') {
    rue?.voitures.secouer(ici, geste.rayon!, 2)
    jeu.souffler(souffleDuCoup(corps, dx, dz, geste.effet, geste.rayon))
  }
  jeu.pouvoirs.combat.depuisTouche = 0
}

/** Ce qu'elle a lâché avance, et emporte ceux qu'il rencontre. */
function filer(jeu: Jeu, frappe: Frappe, dt: number): void {
  const { corps, terrain, pouvoirs: { speciaux, combat } } = jeu
  const { lache } = speciaux
  if (!lache) return
  const { lequel, pris, dx, dy, dz } = lache
  const [vitesse, portee, large] = FILE[lequel]
  const avant = pris.size
  if (lequel === 'déflagration') {
    lache.front = Math.min(portee, lache.front + vitesse * dt)
    renverser(jeu, frappe, lache.front, (lui) => libre(jeu, lui) && !pris.has(lui) && pris.add(lui) !== undefined)
  } else {
    if (lequel === 'canon') {
      // Le rayon reste entre ses mains, et il finit quand il lui échappe.
      if (frappe.place >= LACHE) {
        speciaux.lache = null
        return
      }
      Object.assign(lache, { x: corps.x, y: corps.y, z: corps.z })
    }
    const [x, y, z] = [lache.x + dx * DEVANT, lache.y + HAUTEUR, lache.z + dz * DEVANT]
    const mur = terrain.rayon(x, y, z, dx, dy, dz, portee)
    const voulu = lache.front + vitesse * dt
    lache.front = Math.min(mur?.distance ?? portee, voulu)
    lache.bute = mur !== null && voulu >= mur.distance
    for (const lui of jeu.adversaires.mannequins) {
      if (pris.has(lui) || !lui.debout) continue
      const [ex, ey, ez] = [lui.x - x, lui.y + POITRINE - y, lui.z - z]
      const devant = ex * dx + ey * dy + ez * dz
      if (devant < -0.6 || devant > lache.front + 0.3) continue
      const [cx, cz] = [ex - dx * devant, ez - dz * devant]
      if (Math.hypot(cx, ey - dy * devant, cz) > large || !libre(jeu, lui)) continue
      pris.add(lui)
      // Droit devant, et un peu du côté où il était.
      const [vx, vz] = [dx + cx * 0.3, dz + cz * 0.3]
      const long = Math.hypot(vx, vz) || 1
      prendre(jeu, frappe, lui, vx / long, vz / long)
    }
    for (; lache.pousse <= lache.front; lache.pousse += TOUS_LES) {
      const la = { x: x + dx * lache.pousse, y: y + dy * lache.pousse, z: z + dz * lache.pousse }
      jeu.souffler({ ...la, y: la.y - 0.4, rayon: large + 0.5, vitesse: 12, vers: [dx, 0.2, dz] })
      jeu.rue?.voitures.secouer(la, large, 1)
    }
  }
  // Un ou dix : sa mèche n'y gagne qu'un coup.
  if (avant === 0 && pris.size > 0) combat.jauge.gagner(jeu, 'coup')
}

/** Elle va jusqu'à lui, y pose sa paume, et n'en bouge plus. */
function avancerSurLui(jeu: Jeu, frappe: Frappe, avant: number, dt: number): string | null {
  const { corps, terrain } = jeu
  const { cible, coup: geste, dx, dz, place } = frappe
  if (cible && avant < SE_POSE) {
    const part = (place - avant) / (SE_POSE - avant)
    const [x, z] = [cible.x - dx * geste.distance, cible.z - dz * geste.distance]
    corps.porter(melanger(corps.x, x, part), corps.y, melanger(corps.z, z, part), dt)
    corps.sortirDesMurs(terrain)
    if (place >= SE_POSE) poserSaMain(jeu, cible)
  } else corps.filer(Math.atan2(dx, dz), !cible && avant < geste.touche ? 1.4 : 0)
  return auSol(jeu, dt, cible !== null && avant < SE_POSE)
}

/** Il ne bouge plus, et sa garde ne lui sert à rien. */
function poserSaMain(jeu: Jeu, lui: Mannequin): void {
  const { corps } = jeu
  if (lui.estUnBoss || Math.hypot(lui.x - corps.x, lui.z - corps.z) > IMPACT.distance + 0.5 || !libre(jeu, lui)) return
  lui.saisir()
}

/** De combien elle a reculé à ce moment du geste, de 0 à 1. */
function recul(a: number): number {
  const i = RECUL.findIndex(([quand]) => quand > a)
  if (i <= 0) return i === 0 ? 0 : 1
  const [[de, avant], [vers, apres]] = [RECUL[i - 1]!, RECUL[i]!]
  return melanger(avant, apres, (a - de) / (vers - de))
}

/** Elle plante ses appuis, tire, et le recul l'emporte. */
function reculer(jeu: Jeu, frappe: Frappe, avant: number, dt: number): string | null {
  const { corps, terrain, reglages: { saut } } = jeu
  const { dx, dz, place } = frappe
  if (!corps.auSol) {
    if (!frappe.touche) {
      const reste = Math.exp(-FLOTTE * dt)
      Object.assign(corps, { vx: corps.vx * reste, vy: corps.vy * reste, vz: corps.vz * reste })
      jeu.garderLeSaut()
    }
    corps.voler(terrain, frappe.touche ? saut.chute : 0, saut.chuteMax, dt)
    return null
  }
  const pas = frappe.touche ? GLISSE * (recul(place) - recul(avant)) : 0
  if (pas > 0) {
    corps.porter(corps.x - dx * pas, corps.y, corps.z - dz * pas, dt)
    corps.sortirDesMurs(terrain)
    return auSol(jeu, dt, true)
  }
  return surPlace(jeu, dt)
}

function surPlace(jeu: Jeu, dt: number): string | null {
  jeu.corps.filer(jeu.corps.cap, 0)
  return suivreLeSol(jeu, dt)
}

/** `portee` : elle vient d'être déplacée, il reste à retrouver le sol. */
function auSol(jeu: Jeu, dt: number, portee: boolean): string | null {
  const { corps, terrain } = jeu
  if (!portee) return suivreLeSol(jeu, dt)
  const sol = terrain.sol(corps.x, corps.z, RAYON_PIEDS, corps.y + MARCHE)
  if (sol && sol.hauteur >= corps.y - MARCHE) {
    corps.prendrePied(sol)
    return null
  }
  corps.quitterLeSol()
  return 'chute'
}

function laSuite(jeu: Jeu, { place, coup: { suite } }: Frappe): string | null {
  const { corps, ordres, pouvoirs: { combat } } = jeu
  const fini = place >= suite
  if (fini && combat.demande > 0) return 'coup'
  if (!corps.auSol) return fini ? 'chute' : null
  return place >= 1 || (fini && ordres.force > 0) ? 'course' : null
}

/** L1 et Carré, ou L1 et Triangle. */
export const pouvoirL1: Mouvement = {
  nom: 'pouvoir',
  tient: true,
  coupe: true,
  intouchable: true,
  peutCommencer(jeu) {
    const { corps, pouvoirs: { speciaux } } = jeu
    const { pouvoir: voulu } = speciaux
    return (voulu === 'impact' || voulu === 'canon') && (corps.auSol || voulu === 'canon') && speciaux.peutPayer(jeu) && peut(jeu, [])
  },
  commencer: (jeu) => commencer(jeu, jeu.pouvoirs.speciaux.pouvoir!),
  finir,
  avancer,
}

/** L1 et Rond. Même en plein sous les coups, tant qu'elle a les pieds au sol : elle s'en dégage. */
export const deflagration: Mouvement = {
  nom: 'déflagration',
  tient: true,
  coupe: true,
  intouchable: true,
  peutCommencer: (jeu) => jeu.pouvoirs.speciaux.pouvoir === 'déflagration' && jeu.corps.auSol && jeu.pouvoirs.speciaux.peutPayer(jeu) && peut(jeu, ['encaisser']),
  commencer: (jeu) => commencer(jeu, 'déflagration'),
  finir,
  avancer,
}
