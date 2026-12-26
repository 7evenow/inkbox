import { borner, melanger, palier } from '../../../../commun/maths'
import type { Mannequin } from '../../../../simulation/adversaires/mannequin'
import { MARCHE, RAYON_PIEDS } from '../../../../simulation/corps'
import type { Jeu } from '../jeu'
import type { Frappe } from './combat'
import type { Coup } from './coups'

/** Retenue par un mur, elle rattrape son retard au plus tant de fois plus vite. */
const RATTRAPE = 1.6
/** Elle s'élance d'un coup, puis arrive sur lui. */
const S_ELANCE = 0.8
/** Avant que son explosion la jette, elle n'a fait que cette part du chemin. */
const AVANT_LE_SOUFFLE = 0.3
/** Quand elle lui tourne autour, elle y est à cette part de son élan, et frappe ensuite. */
const TOURNEE = 0.82

/** Vers lui, ou là où il pousse, ou là où il regarde. */
export function versLui({ corps, ordres }: Jeu, cible: Mannequin | null): { dx: number; dz: number; loin: number } {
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

/** Elle est sur lui pile à chacun de ses coups, à la bonne distance. Entre deux, elle reste collée à lui, ou attend qu'une explosion l'y rejette. `avant` : où en était son geste au pas d'avant. */
export function foncer(jeu: Jeu, frappe: Frappe, cible: Mannequin, avant: number, dt: number): void {
  const { corps, terrain, pouvoirs: { reglages } } = jeu
  const { coup: { avant: prepare = [], touche, distance, souffles = [] }, place, dx, dz } = frappe
  const moments = [...prepare.map((un) => ({ a: un.a, distance: un.distance ?? distance })), { a: touche, distance }]
  const n = moments.findIndex(({ a }) => avant < a)
  const but = moments[n]
  if (!but) return
  const depuis = moments[n - 1]
  const jet = souffles.find(({ genre, a }) => genre === 'jet' && a < but.a && a > (depuis?.a ?? 0))?.a
  if (depuis && jet !== undefined && place < jet) return
  const trajet = (ou: number): number => {
    if (jet === undefined) return depuis ? 1 : borner(ou / but.a, 0, 1) ** S_ELANCE
    const lancee = borner((ou - jet) / (but.a - jet), 0, 1) ** S_ELANCE
    if (depuis) return lancee
    return ou < jet ? (AVANT_LE_SOUFFLE * ou) / jet : melanger(AVANT_LE_SOUFFLE, 1, lancee)
  }
  const deja = trajet(avant)
  const part = deja < 1 ? (trajet(place) - deja) / (1 - deja) : 1
  const ecart = depuis && jet === undefined ? melanger(depuis.distance, but.distance, palier(depuis.a, but.a, place)) : but.distance
  const [butX, butZ] = [cible.x - dx * ecart, cible.z - dz * ecart]
  const butY = terrain.sol(butX, butZ, RAYON_PIEDS, cible.y + MARCHE)?.hauteur ?? cible.y
  const [ex, ey, ez] = [butX - corps.x, butY - corps.y, butZ - corps.z]
  const pas = Math.min(part, (reglages.combat.elan * RATTRAPE * dt) / (Math.hypot(ex, ey, ez) || 1))
  corps.porter(corps.x + ex * pas, corps.y + ey * pas, corps.z + ez * pas, dt)
  corps.sortirDesMurs(terrain)
  const ici = terrain.sol(corps.x, corps.z, RAYON_PIEDS, corps.y + MARCHE)?.hauteur
  if (ici !== undefined && ici > corps.y) corps.y = ici
}

/** Une explosion la fait passer derrière lui : la main droite la pousse vers sa gauche, et l'inverse. */
export function contourner(jeu: Jeu, frappe: Frappe, cible: Mannequin, dt: number): void {
  const { corps, terrain } = jeu
  const { coup: { touche, distance }, place, tour, aGauche } = frappe
  const part = palier(0, TOURNEE, place / touche)
  const angle = tour.angle + (aGauche ? 1 : -1) * Math.PI * part
  const loin = melanger(tour.loin, distance, borner(part * 2, 0, 1))
  const [x, z] = [cible.x + Math.sin(angle) * loin, cible.z + Math.cos(angle) * loin]
  const sol = terrain.sol(x, z, RAYON_PIEDS, corps.y + MARCHE)?.hauteur ?? corps.y
  corps.porter(x, Math.max(sol, corps.y - MARCHE), z, dt)
  corps.sortirDesMurs(terrain)
  Object.assign(frappe, { dx: -Math.sin(angle), dz: -Math.cos(angle) })
  corps.cap = Math.atan2(frappe.dx, frappe.dz)
}

/** Elle l'a frappé derrière elle : maintenant, elle se retourne, du côté du bras ou de la jambe qui l'a touché. */
export function seRetourner({ corps }: Jeu, { coup: { touche, suite }, place, dx, dz, aGauche }: Frappe): void {
  const reste = 1 - borner((place - touche) / (suite - touche), 0, 1)
  corps.cap = Math.atan2(dx, dz) + (aGauche ? -1 : 1) * Math.PI * reste
}
