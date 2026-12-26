import type { Arme, CoinTenu, Mannequin } from '../elements'
import { membres } from '../bandes'
import { Plan } from '../reseau'
import { enX, enZ, RESEAU } from './plan'

/** Les recoins où des bandes traînent, à l'écart des rues : au fond d'une ruelle, dans une cour. En `u` et `v`, avec leur nombre et vers où ils regardent. */
export const RECOINS: readonly { u: number; v: number; nombre: number; cap: number }[] = [
  // Du pont vers l'ouest.
  { u: -76, v: 26.5, nombre: 3, cap: 90 },
  { u: -109, v: -32, nombre: 4, cap: 90 },
  { u: -119.5, v: 47.5, nombre: 3, cap: 90 },
  { u: -56.5, v: 184, nombre: 4, cap: -90 },
  { u: -134.5, v: -119, nombre: 3, cap: 180 },
  { u: -157, v: 103, nombre: 4, cap: 22 },
  { u: -188.5, v: 19, nombre: 5, cap: 180 },
  { u: -206.5, v: -84.5, nombre: 4, cap: 180 },
  { u: -217, v: 98.5, nombre: 3, cap: 0 },
  { u: -277, v: -122, nombre: 2, cap: -90 },
  { u: -290.5, v: 2.5, nombre: 4, cap: 0 },
  { u: -295, v: -180.5, nombre: 3, cap: 90 },
  { u: -314.5, v: 146.5, nombre: 4, cap: 0 },
]
/** Les coins de rue qu'une bande tient, là où le trottoir est large. En `u` et `v`. Deux équipes se les partagent, chacune son tour : deux voisins doivent se suivre dans la liste. */
const TENUS = [[-49.3, 5], [-160.5, -52.5], [-149.9, 162.6], [-261.9, 153.4], [-343.8, 26.2], [-317.5, -163]] as const
export function coins(): CoinTenu[] {
  const plan = new Plan(RESEAU)
  return TENUS.map(([u, v]) => {
    const [x, z] = [enX(u), enZ(v)]
    const rue = plan.ecart(x, z)
    return { x, z, cap: Math.atan2(rue.x, rue.z) }
  })
}
/** Six par équipe, dont un costaud à mains nues. */
const EQUIPES: readonly (readonly Arme[])[] = [['poings', 'batte', 'couteau', 'poing américain', 'tuyau', 'couteau'], ['tuyau', 'poings', 'batte', 'couteau', 'poing américain', 'batte']]
export const equipesDesCoins = (): Mannequin[] => EQUIPES.flatMap((armes, n) => armes.map((arme) => ({ x: enX(-20), y: 0, z: enZ(0), cap: 0, groupe: 102 + n, surgit: n ? 'coin 2' : 'coin 1', arme })))

/** Leur premier numéro : ceux d'avant sont au quartier des combats. */
const PREMIERE = 10

export const bandes = (): Mannequin[] => RECOINS.flatMap(({ u, v, nombre, cap }, n) => membres({ x: enX(u), y: 0, z: enZ(v), nombre, large: 0.7 + nombre * 0.2, cap }, PREMIERE + n))
