import type { Terrain } from '../terrain'

/** La hauteur de son regard : le corps, et la caméra derrière lui. En mètres. */
const REGARDS = [1.6, 4.5]

/** Un immeuble cache-t-il cet endroit ? C'est là que les gens et les voitures peuvent apparaître. */
export function cache(terrain: Terrain, corps: { x: number; y: number; z: number }, { x, z }: { x: number; z: number }): boolean {
  return REGARDS.every((haut) => {
    const [dx, dy, dz] = [x - corps.x, 1.2 - corps.y - haut, z - corps.z]
    const long = Math.hypot(dx, dy, dz)
    return terrain.rayon(corps.x, corps.y + haut, corps.z, dx / long, dy / long, dz / long, long, ({ element }) => !element.fin && element.role !== 'limite') !== null
  })
}
