import { borner, melanger, palier } from '../../../../commun/maths'
import type { Mannequin } from '../../../../simulation/adversaires/mannequin'
import { MARCHE, RAYON_PIEDS } from '../../../../simulation/corps'
import type { Jeu } from '../jeu'
import type { Frappe, Place } from './combat'
import type { Coup, Souffle } from './coups'

/** Retenue par un mur, elle rattrape son retard au plus tant de fois plus vite. */
const RATTRAPE = 1.6
/** Elle s'élance d'un coup, puis arrive sur lui. */
const S_ELANCE = 0.8
/** Avant que son explosion la jette, elle n'a fait que cette part du chemin. */
const AVANT_LE_SOUFFLE = 0.3
/** Une explosion sous sa paume va l'arracher du sol : avant elle, elle s'est glissée sous lui de cette part du chemin. Celle qui la jette d'un mur, ou vers le bas, la trouve à peine partie. */
const [SE_GLISSE, A_PEINE] = [0.7, 0.05]
/** Ces explosions-là la jettent sur lui. */
const LA_JETTENT: readonly Souffle[] = ['jet', 'décolle', 'plonge']
/** Quand elle lui tourne autour, elle y est à cette part de son élan, et frappe ensuite. */
const TOURNEE = 0.82

/** De plus près que ça, elle tourne autour de lui autant que son coup le veut. En mètres. */
const TOURNE_ENTIER = 2

/** Vers lui, ou là où il pousse, ou là où il regarde. */
export function versLui({ corps, ordres }: Jeu, cible: Place | null): { dx: number; dz: number; loin: number } {
  if (cible) {
    const [ex, ez] = [cible.x - corps.x, cible.z - corps.z]
    const loin = Math.hypot(ex, ez)
    if (loin > 0.05) return { dx: ex / loin, dz: ez / loin, loin }
    return { dx: Math.sin(corps.cap), dz: Math.cos(corps.cap), loin }
  }
  const angle = ordres.force > 0.2 ? Math.atan2(ordres.x, ordres.z) : (ordres.regard ?? corps.cap)
  return { dx: Math.sin(angle), dz: Math.cos(angle), loin: 0 }
}

/** Où en est son geste quand elle est sur lui : au premier de ses coups. */
export const arrivee = ({ avant, touche }: Coup): number => avant?.[0]?.a ?? touche

/** Un bout de chemin vers lui, jusqu'à ce que son geste en soit à `a`. `encore` : elle vient déjà de le toucher. `souffle` : à ce moment-là, une explosion l'y jette. `lance` : voir `Frappe`. */
interface Trajet {
  readonly a: number
  readonly encore: boolean
  readonly souffle: number | null
  readonly lance: number | null
}

/** Ce qu'elle a fait de ce chemin, de 0 à 1, quand son geste en est là. Avant l'explosion, elle n'en a fait que `seule`. */
function parcouru({ a, encore, souffle, lance }: Trajet, ou: number, seule: number): number {
  if (lance !== null) return melanger((ou / a) ** 2, ou / a, lance)
  if (souffle === null) return encore ? 1 : borner(ou / a, 0, 1) ** S_ELANCE
  const jetee = borner((ou - souffle) / (a - souffle), 0, 1) ** S_ELANCE
  if (encore) return jetee
  return ou < souffle ? (seule * ou) / souffle : melanger(seule, 1, jetee)
}

/** La part de ce qu'il en reste qu'elle fait à ce pas. */
function ceQuElleFait(trajet: Trajet, avant: number, place: number, seule: number): number {
  const deja = parcouru(trajet, avant, seule)
  return deja < 1 ? (parcouru(trajet, place, seule) - deja) / (1 - deja) : 1
}

/** Elle est sur lui pile à chacun de ses coups, à la bonne distance. Entre deux, elle reste collée à lui, ou attend qu'une explosion l'y rejette. `avant` : où en était son geste au pas d'avant. */
export function foncer(jeu: Jeu, frappe: Frappe, avant: number, dt: number): void {
  const { corps, terrain, pouvoirs: { reglages } } = jeu
  const { coup: { avant: prepare = [], touche, distance, souffles = [], enLAir, elance }, but: lui, place, dx, dz, aGauche, lance } = frappe
  const moments = [...prepare.map((un) => ({ a: un.a, distance: un.distance ?? distance })), { a: touche, distance }]
  const n = moments.findIndex(({ a }) => avant < a)
  const but = moments[n]
  if (!but) return
  const depuis = moments[n - 1]
  const jet = souffles.find(({ genre, a }) => LA_JETTENT.includes(genre) && a < but.a && a > (depuis?.a ?? 0))
  if (depuis && jet && place < jet.a) return
  const trajet: Trajet = { a: but.a, encore: depuis !== undefined, souffle: jet?.a ?? null, lance: depuis ? null : lance }
  // Collée au sol, sa paume ne la fait monter qu'en explosant.
  const [seule, seuleEnHaut] = jet?.genre === 'décolle' ? [SE_GLISSE, 0] : elance ? [A_PEINE, A_PEINE] : [AVANT_LE_SOUFFLE, AVANT_LE_SOUFFLE]
  const saute = (ou: number): number => (enLAir?.saute ?? 0) * Math.sin(Math.PI * borner(ou / but.a, 0, 1))
  const ecart = depuis && !jet ? melanger(depuis.distance, but.distance, palier(depuis.a, but.a, place)) : but.distance
  // Lancée, elle passe à côté de lui, du côté opposé à son bras.
  const aCote = (elance?.ecart ?? 0) * (aGauche ? -1 : 1)
  const [butX, butZ] = [lui.x - dx * ecart + dz * aCote, lui.z - dz * ecart - dx * aCote]
  const sol = terrain.sol(butX, butZ, RAYON_PIEDS, lui.y + MARCHE)?.hauteur
  const butY = enLAir ? Math.max(lui.y + enLAir.dessus, sol ?? -Infinity) : (sol ?? lui.y)
  const [ex, ey, ez] = [butX - corps.x, butY + saute(avant) - corps.y, butZ - corps.z]
  const auPlus = ((elance?.vitesse ?? reglages.combat.elan) * RATTRAPE * dt) / (Math.hypot(ex, ey, ez) || 1)
  const [avance, monte] = [seule, seuleEnHaut].map((part) => Math.min(ceQuElleFait(trajet, avant, place, part), auPlus)) as [number, number]
  corps.porter(corps.x + ex * avance, corps.y + ey * monte + saute(place) - saute(avant), corps.z + ez * avance, dt)
  corps.sortirDesMurs(terrain)
  const ici = terrain.sol(corps.x, corps.z, RAYON_PIEDS, corps.y + MARCHE)?.hauteur
  if (ici !== undefined && ici > corps.y) corps.y = ici
}

/** Une explosion la fait passer derrière lui : la main droite la pousse vers sa gauche, et l'inverse. */
export function contourner(jeu: Jeu, frappe: Frappe, cible: Mannequin, dt: number): void {
  const { corps, terrain } = jeu
  const { coup: { touche, distance, enLAir }, place, tour, aGauche } = frappe
  const part = palier(0, TOURNEE, place / touche)
  const angle = tour.angle + (aGauche ? 1 : -1) * Math.PI * part
  const loin = melanger(tour.loin, distance, borner(part * 2, 0, 1))
  const [x, z] = [cible.x + Math.sin(angle) * loin, cible.z + Math.cos(angle) * loin]
  const sol = terrain.sol(x, z, RAYON_PIEDS, corps.y + MARCHE)?.hauteur ?? corps.y
  corps.porter(x, enLAir ? Math.max(sol, melanger(corps.y, cible.y + enLAir.dessus, part)) : Math.max(sol, corps.y - MARCHE), z, dt)
  corps.sortirDesMurs(terrain)
  Object.assign(frappe, { dx: -Math.sin(angle), dz: -Math.cos(angle) })
  corps.cap = Math.atan2(frappe.dx, frappe.dz)
}

/** En le rejoignant, elle passe autour de lui : elle le frappe d'un autre côté que celui d'où elle vient. De loin, elle tourne moins. Sans sol où arriver, ou sans place, elle va tout droit. */
export function cotoyer(jeu: Jeu, frappe: Frappe, cible: Mannequin, avant: number, dt: number): void {
  const { corps, terrain } = jeu
  const { coup: { touche, distance, boxe, enLAir }, place, debut, tour } = frappe
  const tourne = boxe!.tourne! * Math.min(1, TOURNE_ENTIER / tour.loin)
  const ou = (a: number): readonly [number, number] => {
    const part = palier(debut, touche, a)
    const angle = tour.angle + tourne * part
    const loin = melanger(tour.loin, distance, borner((a - debut) / (touche - debut), 0, 1) ** S_ELANCE)
    return [cible.x + Math.sin(angle) * loin, cible.z + Math.cos(angle) * loin]
  }
  const [finX, finZ] = ou(touche)
  const sol = terrain.sol(finX, finZ, RAYON_PIEDS, corps.y + MARCHE)?.hauteur
  const pose = corps.auSol && sol !== undefined && sol >= corps.y - MARCHE
  if ((!enLAir && !pose) || terrain.mur(finX, finZ, RAYON_PIEDS, corps.y + MARCHE, corps.y + 1.6)) return foncer(jeu, frappe, avant, dt)
  const [x, z] = ou(place)
  const ici = terrain.sol(x, z, RAYON_PIEDS, corps.y + MARCHE)?.hauteur ?? corps.y
  corps.porter(x, enLAir ? Math.max(ici === corps.y ? -Infinity : ici, melanger(corps.y, cible.y + enLAir.dessus, palier(debut, touche, place))) : ici, z, dt)
  corps.sortirDesMurs(terrain)
  const { dx, dz } = versLui(jeu, cible)
  Object.assign(frappe, { dx, dz })
}

/** Elle l'a frappé derrière elle : maintenant, elle se retourne, du côté du bras ou de la jambe qui l'a touché. */
export function seRetourner({ corps }: Jeu, { coup: { touche, suite }, place, dx, dz, aGauche }: Frappe): void {
  const reste = 1 - borner((place - touche) / (suite - touche), 0, 1)
  corps.cap = Math.atan2(dx, dz) + (aGauche ? -1 : 1) * Math.PI * reste
}
