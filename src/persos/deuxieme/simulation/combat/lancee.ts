import { borner } from '../../../../commun/maths'
import type { Mannequin } from '../../../../simulation/adversaires/mannequin'
import { MARCHE, RAYON_PIEDS } from '../../../../simulation/corps'
import { suivreLeSol } from '../../../../simulation/mouvements/au-sol'
import type { Jeu } from '../jeu'
import { renverser } from './choc'
import type { Frappe, Place } from './combat'

/** Sur sa lancée, elle renverse ceux qui passent à cette distance d'elle, en mètres. */
const SUR_SA_ROUTE = 1.05
/** Debout sur lui, elle est à cette hauteur. Elle ne va plus loin que s'il y a encore du sol à cette distance devant. En mètres. */
const [SUR_LUI, DU_SOL] = [0.24, 0.8]
/** Elle lui monte dessus avec cette vivacité. */
const MONTE_DESSUS = 24
/** Elle en saute, et se repose devant lui en ce temps-là, à cette vitesse. En secondes et en m/s. */
const [DESCEND, SAUTE] = [0.12, 3.4]

/** Avant que son explosion la jette, elle continue sur l'élan qu'elle avait : rien ne l'arrête en chemin. Elle ne le dépasse pas pour autant. */
export function garderSonElan(jeu: Jeu, { coup: { souffles = [], distance }, place, elan, dx, dz, but }: Frappe, dt: number): void {
  const { corps, terrain } = jeu
  const reste = 1 - borner(place / (souffles[0]?.a ?? 0), 0, 1)
  if (reste <= 0) return
  const vers = elan.x * dx + elan.z * dz
  const loin = (but.x - corps.x) * dx + (but.z - corps.z) * dz - distance
  const freine = vers > 0 ? Math.min(1, Math.max(0, loin) / (vers * dt)) : 1
  corps.porter(corps.x + elan.x * reste * freine * dt, corps.y + elan.y * reste * dt, corps.z + elan.z * reste * freine * dt, dt)
  corps.sortirDesMurs(terrain)
}

/** Il ne l'a pas arrêtée : elle file, et renverse ceux qui sont sur sa route. Rend le mouvement qui suit, s'il y en a un. */
export function surSaLancee(jeu: Jeu, frappe: Frappe, dt: number): string | null {
  const { corps } = jeu
  const { coup: { touche, duree, elance }, cible, place, dx, dz } = frappe
  const { genre, loin, a } = elance!.apres!
  const surfe = genre === 'surfe'
  // Elle use son élan peu à peu : au bout, elle a fait tout ce chemin.
  const vite = ((2 * loin) / ((a - touche) * duree)) * (1 - borner((place - touche) / (a - touche), 0, 1))
  if (surfe && cible && place < a && surfer(jeu, frappe, cible, vite, dt)) return null
  // Passée dessous, elle lui fait déjà face : elle s'en va à reculons.
  const sens = genre === 'dessous' ? -1 : 1
  const saute = place < a + DESCEND / duree && duSolDevant(jeu, frappe, corps) ? SAUTE : 0
  corps.filer(Math.atan2(dx * sens, dz * sens), surfe ? saute : vite)
  if (genre === 'file') renverser(jeu, frappe, SUR_SA_ROUTE)
  return corps.auSol ? suivreLeSol(jeu, dt) : 'chute'
}

/** Il glisse sur le dos, et elle est debout dessus. Faux : il n'y a plus de sol devant lui. */
function surfer(jeu: Jeu, frappe: Frappe, lui: Mannequin, vite: number, dt: number): boolean {
  const { corps, terrain } = jeu
  const { dx, dz } = frappe
  if (lui.surSesPieds || !duSolDevant(jeu, frappe, lui)) return false
  Object.assign(lui, { vx: dx * vite, vz: dz * vite })
  // D'un bond, ses pieds passent de sa poitrine à dessous elle.
  const part = 1 - Math.exp(-MONTE_DESSUS * dt)
  const [x, z] = [corps.x + lui.vx * dt, corps.z + lui.vz * dt]
  corps.porter(x + (lui.x - x) * part, corps.y + (lui.y + SUR_LUI - corps.y) * part, z + (lui.z - z) * part, dt)
  corps.sortirDesMurs(terrain)
  jeu.sommet = corps.y
  jeu.tempsEnLAir = 0
  renverser(jeu, frappe, SUR_SA_ROUTE)
  return true
}

function duSolDevant({ terrain }: Jeu, { dx, dz }: Frappe, { x, y, z }: Place): boolean {
  const sol = terrain.sol(x + dx * DU_SOL, z + dz * DU_SOL, RAYON_PIEDS, y + MARCHE)
  return sol !== null && sol.hauteur > y - MARCHE
}
