import { borner, melanger } from '../../../../commun/maths'
import type { Mannequin } from '../../../../simulation/adversaires/mannequin'
import { MARCHE, RAYON_PIEDS } from '../../../../simulation/corps'
import { souffleDuCoup } from '../../../../simulation/physique/coups'
import type { Jeu, Mouvement } from '../jeu'
import { versLui } from './approche'
import { renverser } from './choc'
import type { Frappe } from './combat'
import type { Coup } from './coups'
import { PLAQUE, REPOUSSE, REPOUSSE_LOIN, SAISIT, TOMBE_AVEC } from './coups-en-vol'
import dessin from './emporte.json'

/** Moins haut que ça, ils ne font pas de tour. Et un tour pour tant de mètres, au moins un. */
const [SANS_TOUR, PAR_TOUR] = [1.4, 9]
/** Ils tombent de plus en plus vite : une droite serait à 1. */
const ACCELERE = 1.6
/** Il n'y a pas de sol sous eux avant tant de mètres : elle ne l'attrape pas. */
const TROP_HAUT = 60
/** Au milieu de chaque tour, et à la fin, sa main libre les pousse encore un peu, de cette force. */
const [POUSSE_ENCORE, UN_PEU] = [[0.45, 0.9], 0.4]
/** Pendu à sa main, il a les bras et les jambes qui traînent. */
const IL_PEND = 'Air cambre'

/** Elle le tient au col, et l'emmène au sol. */
export interface Emporte {
  readonly cible: Mannequin
  /** D'où ils tombent, jusqu'où, en combien de tours, et depuis combien de temps. Null : elle ne l'a pas encore. */
  chute: { readonly y: number; readonly sol: number; readonly tours: number; readonly duree: number; age: number } | null
  /** Combien de fois sa main libre les a poussés. */
  poussees: number
}

const AVANT_LE_SOL = PLAQUE.duree * PLAQUE.touche

/** Triangle gardé, tout contre lui là-haut : elle l'attrape au col, son autre main explose vers le ciel, et ils tombent en tournant. Juste avant le sol, elle passe au-dessus de lui et y abat sa paume. */
export const emporter: Mouvement = {
  nom: 'emporter',
  tient: true,
  coupe: true,
  intouchable: true,

  peutCommencer(jeu) {
    const { combat, reglages } = jeu.pouvoirs
    if (!combat.surLui || combat.tenu === null || combat.tenu < reglages.combat.lourd) return false
    const { frappe } = combat
    // Triangle bref est peut-être déjà parti : le garder le change en celui-ci, tant qu'il n'a pas porté.
    if (frappe && (frappe.arret > 0 || (frappe.touche ? frappe.place < frappe.coup.suite : ![REPOUSSE, REPOUSSE_LOIN].includes(frappe.coup)))) return false
    const lui = combat.contreLui(jeu)
    return lui !== null && leSol(jeu, lui.x, lui.y, lui.z) !== null
  },

  commencer(jeu) {
    const { corps, pouvoirs, pouvoirs: { combat, reglages } } = jeu
    const cible = combat.contreLui(jeu)!
    pouvoirs.neRienCharger()
    pouvoirs.elan = pouvoirs.frappe = null
    jeu.verrou = 0
    combat.demande = 0
    combat.tenu = null
    combat.surLui = false
    combat.emporte = { cible, chute: null, poussees: 0 }
    const { dx, dz, loin } = versLui(jeu, cible)
    const chemin = Math.hypot(Math.max(0, loin - SAISIT.distance), cible.y - corps.y)
    donner(jeu, SAISIT, { cible, dx, dz, touche: false, approche: Math.max(SAISIT.duree * SAISIT.touche, chemin / reglages.combat.elan) })
    // Il ne retombe pas pendant qu'elle tend la main.
    cible.suspendre(cible.y, 1)
    cible.vise = true
    combat.cible.retenir(cible)
    corps.quitterLeSol()
    jeu.signaler({ nom: 'coup', coup: SAISIT, aGauche: true })
  },

  finir({ pouvoirs: { combat } }) {
    const { emporte } = combat
    if (emporte) {
      emporte.cible.vise = false
      if (emporte.cible.etat === 'scène') emporte.cible.suspendre(emporte.cible.y, 0)
    }
    combat.frappe = combat.emporte = null
  },

  avancer(jeu, dt) {
    const { pouvoirs: { combat } } = jeu
    const frappe = combat.frappe!
    if (frappe.arret > 0) {
      frappe.arret -= dt
      return null
    }
    const { emporte } = combat
    if (!emporte) return seRecevoir(jeu, frappe, dt)
    jeu.garderLeSaut()
    if (!frappe.touche) tendreLaMain(jeu, frappe, dt)
    else if (!emporte.chute) lAttirer(jeu, frappe, emporte, dt)
    else tomber(jeu, emporte, emporte.chute, dt)
    return null
  },
}

const leSol = ({ terrain }: Jeu, x: number, y: number, z: number): number | null => {
  const sol = terrain.sol(x, z, RAYON_PIEDS, y + MARCHE)
  return sol && y - sol.hauteur < TROP_HAUT ? sol.hauteur : null
}

/** Ce geste-là prend la suite. */
function donner({ corps, pouvoirs: { combat } }: Jeu, coup: Coup, { cible, dx, dz, touche, approche = 0 }: Pick<Frappe, 'cible' | 'dx' | 'dz' | 'touche'> & { approche?: number }): void {
  combat.frappe = {
    ...{ coup, aGauche: false, cible, but: cible ?? corps, dx, dz, debut: 0, place: 0, approche, touche, explosions: 0, avant: 0, auMur: false, arret: 0, attend: null, lance: null },
    ...{ tour: { angle: 0, loin: 0 }, elan: { x: 0, y: 0, z: 0 } },
  }
}

/** Sa gauche part vers son col, et elle avec. */
function tendreLaMain(jeu: Jeu, frappe: Frappe, dt: number): void {
  const { corps, terrain, pouvoirs: { combat, reglages } } = jeu
  const { dx, dz } = frappe
  const lui = frappe.cible!
  const avant = frappe.place
  frappe.place = Math.min(SAISIT.touche, avant + (SAISIT.touche * dt) / frappe.approche)
  const part = (frappe.place - avant) / (SAISIT.touche - avant)
  const vers = (ici: number, la: number): number => melanger(ici, la, part)
  corps.porter(vers(corps.x, lui.x - dx * SAISIT.distance), vers(corps.y, lui.y), vers(corps.z, lui.z - dz * SAISIT.distance), dt)
  corps.sortirDesMurs(terrain)
  corps.cap = Math.atan2(dx, dz)
  if (frappe.place < SAISIT.touche - 1e-6) return
  frappe.touche = true
  frappe.arret = (SAISIT.arret * reglages.combat.arret) / 100
  combat.depuisTouche = 0
  combat.jauge.gagner(jeu, 'leger')
  lui.offrir()
  tenir(jeu, lui, dessin.saisie.places, 0)
  jeu.signaler({ nom: 'touché', coup: SAISIT, aGauche: true, pare: false, leger: true, x: lui.x, y: lui.y + 1.3, z: lui.z, dx, dz })
}

/** Elle se hisse par-dessus lui, et sa droite explose vers le ciel. */
function lAttirer(jeu: Jeu, frappe: Frappe, emporte: Emporte, dt: number): void {
  const { corps } = jeu
  frappe.place = Math.min(1, frappe.place + dt / SAISIT.duree)
  corps.porter(corps.x, corps.y, corps.z, dt)
  tenir(jeu, emporte.cible, dessin.saisie.places, partDe(SAISIT.touche, frappe.place))
  if (emporte.poussees === 0 && frappe.place >= 0.75) pousserVersLeBas(jeu, emporte, 1)
  if (frappe.place < 1) return
  const sol = leSol(jeu, corps.x, corps.y, corps.z) ?? corps.y - 3
  const haut = corps.y - sol
  const tours = haut < SANS_TOUR ? 0 : Math.max(1, Math.round(haut / PAR_TOUR))
  emporte.chute = { y: corps.y, sol, tours, duree: tours * TOMBE_AVEC.duree + AVANT_LE_SOL, age: 0 }
  donner(jeu, tours ? TOMBE_AVEC : PLAQUE, { ...frappe, touche: true })
}

/** Ils tombent, de plus en plus vite. */
function tomber(jeu: Jeu, emporte: Emporte, chute: NonNullable<Emporte['chute']>, dt: number): void {
  const { corps, pouvoirs: { combat } } = jeu
  chute.age = Math.min(chute.duree, chute.age + dt)
  const { age, duree, tours, y, sol } = chute
  corps.porter(corps.x, melanger(y, sol, (age / duree) ** ACCELERE), corps.z, dt)
  jeu.sommet = corps.y
  jeu.tempsEnLAir = 0
  const enTournant = tours * TOMBE_AVEC.duree
  if (age < enTournant) {
    const tour = age / TOMBE_AVEC.duree
    combat.frappe!.place = tour % 1
    tenir(jeu, emporte.cible, dessin.chute.places, tour % 1)
    if (POUSSE_ENCORE.some((a) => Math.floor(tour) * 2 + POUSSE_ENCORE.indexOf(a) === emporte.poussees - 1 && tour % 1 >= a)) pousserVersLeBas(jeu, emporte, UN_PEU)
    return
  }
  if (combat.frappe!.coup !== PLAQUE) donner(jeu, PLAQUE, { ...combat.frappe!, touche: true })
  const part = (age - enTournant) / AVANT_LE_SOL
  combat.frappe!.place = PLAQUE.touche * part
  tenir(jeu, emporte.cible, dessin.plaque.places, part)
  if (age >= duree) plaquer(jeu, emporte.cible)
}

function pousserVersLeBas(jeu: Jeu, emporte: Emporte, force: number): void {
  emporte.poussees++
  jeu.signaler({ nom: 'explosion', genre: 'poing', dx: 0, dy: -1, dz: 0, force, mains: [-1], tour: 0 })
}

/** Le sol : sa paume s'abat sur son torse, et tout ce qui est autour s'envole. */
function plaquer(jeu: Jeu, lui: Mannequin): void {
  const { corps, terrain, adversaires, pouvoirs: { combat, reglages } } = jeu
  const frappe = combat.frappe!
  const { dx, dz } = frappe
  const sol = terrain.sol(corps.x, corps.z, RAYON_PIEDS, corps.y + MARCHE)
  if (sol) corps.prendrePied(sol)
  corps.filer(corps.cap, 0)
  combat.emporte = null
  frappe.place = PLAQUE.touche
  frappe.arret = (PLAQUE.arret * reglages.combat.arret) / 100
  combat.depuisTouche = 0
  jeu.rendreLesSauts()
  jeu.souffler(souffleDuCoup(corps, dx, dz, PLAQUE.effet, PLAQUE.rayon))
  lui.vise = false
  lui.y = Math.max(lui.y, leSol(jeu, lui.x, corps.y + 1, lui.z) ?? corps.y)
  const { cap } = lui
  combat.jauge.gagner(jeu, 'coup')
  lui.recevoir(PLAQUE.effet, dx, dz, frappe.arret, 0)
  lui.cap = cap
  lui.envol++
  lui.doitSeRelever = true
  jeu.signaler({ nom: 'explosion', genre: 'fracas', dx: 0, dy: 1, dz: 0, force: 1, tour: 0 })
  jeu.signaler({ nom: 'touché', coup: PLAQUE, aGauche: false, pare: false, leger: false, x: lui.x, y: lui.y + PLAQUE.hauteur, z: lui.z, dx, dz })
  renverser(jeu, { ...frappe, cible: lui }, PLAQUE.rayon!)
  if (lui.vaincu) adversaires.achever(jeu, lui, frappe.arret)
}

/** Son explosion la renvoie en arrière, et elle retombe en garde. */
function seRecevoir(jeu: Jeu, frappe: Frappe, dt: number): string | null {
  const { corps, terrain, ordres, pouvoirs: { combat } } = jeu
  const { dx, dz } = frappe
  const recule = (place: number): number => lire(dessin.plaque.recule, (place - PLAQUE.touche) / (1 - PLAQUE.touche))
  const avant = recule(frappe.place)
  frappe.place = Math.min(1, frappe.place + dt / PLAQUE.duree)
  const pas = recule(frappe.place) - avant
  corps.porter(corps.x - dx * pas, corps.y, corps.z - dz * pas, dt)
  corps.sortirDesMurs(terrain)
  const sol = terrain.sol(corps.x, corps.z, RAYON_PIEDS, corps.y + MARCHE)
  if (!sol || sol.hauteur < corps.y - MARCHE) {
    corps.quitterLeSol()
    return 'chute'
  }
  corps.prendrePied(sol)
  const fini = frappe.place >= PLAQUE.suite
  if (fini && combat.demande > 0) return 'coup'
  if (fini && ordres.force > 0) return 'course'
  return frappe.place >= 1 ? 'course' : null
}

const partDe = (de: number, place: number): number => borner((place - de) / (1 - de), 0, 1)

/** Ce que dit le dessin à cet endroit, de 0 à 1. */
function lire(nombres: readonly number[], part: number): number {
  const ou = borner(part, 0, 1) * (nombres.length - 1)
  const i = Math.min(nombres.length - 2, Math.floor(ou))
  return melanger(nombres[i]!, nombres[i + 1]!, ou - i)
}

/** Il est là où sa main le tient. */
function tenir({ corps }: Jeu, lui: Mannequin, places: readonly (readonly number[])[], part: number): void {
  const [gauche, devant, haut, tourne, penche] = [0, 1, 2, 3, 4].map((n) => lire(places.map((une) => une[n]!), part)) as [number, number, number, number, number]
  const [sin, cos] = [Math.sin(corps.cap), Math.cos(corps.cap)]
  const rad = Math.PI / 180
  Object.assign(lui, { x: corps.x + gauche * cos + devant * sin, y: corps.y + haut, z: corps.z - gauche * sin + devant * cos, cap: corps.cap + Math.PI + tourne * rad, penche: penche * rad, roulis: 0, vx: corps.vx, vy: corps.vy, vz: corps.vz })
  lui.jouer(IL_PEND, 0.5, false)
}
