import { borner, enRadians } from '../../../../commun/maths'
import type { Mannequin } from '../../../../simulation/adversaires/mannequin'
import { MARCHE, RAYON_PIEDS } from '../../../../simulation/corps'
import type { Sol } from '../../../../simulation/terrain'
import type { Jeu } from '../jeu'
import { couvre, type Etape, lire, type Partition } from './partition'
import type { Scene } from './scene'

/** Un mur les retient à cette distance. On le cherche à hauteur de poitrine, et aussi de genou : un muret arrête celui qui court. En mètres. */
const [EPAIS, POITRINE, GENOU] = [0.4, 1, MARCHE + 0.05]
/** On cherche le bord du vide de proche en proche, tous les tant de mètres, et la place autour d'elle dans autant de directions. */
const [SONDE, TOUT_AUTOUR] = [0.4, 12]
/** Un plafond doit laisser cette place au-dessus de leurs pieds, au plus haut de la scène, en mètres. Il ne les tasse jamais plus que ça. */
const [DESSOUS, AU_MOINS] = [2, 0.2]

/** Leur route la plus loin devant. */
const jusquOu = ({ moi, lui }: Partition): number => Math.max(...[...moi.sol, ...lui.sol].map(([, [devant]]) => devant!))

/** Jusqu'où ils peuvent aller droit devant, en mètres. Infini si rien ne les retient. */
export function placeDevant({ terrain }: Jeu, partition: Partition, { x, y, z }: Mannequin, dx: number, dz: number): number {
  const jusque = jusquOu(partition)
  if (jusque <= 0) return Infinity
  const mur = Math.min(...[GENOU, POITRINE].map((haut) => terrain.rayon(x, y + haut, z, dx, 0, dz, jusque + EPAIS)?.distance ?? Infinity))
  const libre = Math.max(0, mur - EPAIS)
  for (let loin = 0; loin < Math.min(jusque, libre); loin += SONDE) {
    const sol = terrain.sol(x + dx * loin, z + dz * loin, RAYON_PIEDS, y + MARCHE)
    if (!sol || sol.hauteur < y - 2 * MARCHE) return Math.max(0, loin - SONDE)
  }
  return libre
}

/** Sous un plafond, ce qui est haut se tasse de cette part. */
export function placeEnHaut({ terrain }: Jeu, { moi, lui: role }: Partition, { x, y, z }: Mannequin): number {
  const plusHaut = Math.max(0.01, ...[...(moi.haut ?? []), ...(role.haut ?? [])].map(([, [haut]]) => haut!))
  return borner((terrain.plafond(x, z, RAYON_PIEDS, y + DESSOUS) - y - DESSOUS) / plusHaut, AU_MOINS, 1)
}

/** Rien ne les gênera : ni devant, ni autour d'elle quand elle le fait tourner, ni au-dessus. */
export function aLaPlace(jeu: Jeu, partition: Partition, lui: Mannequin): boolean {
  const { corps, terrain } = jeu
  const [ex, ez] = [lui.x - corps.x, lui.z - corps.z]
  const loin = Math.hypot(ex, ez) || 1
  if (placeDevant(jeu, partition, lui, ex / loin, ez / loin) < Infinity || placeEnHaut(jeu, partition, lui) < 1) return false
  const { large } = partition
  if (large === undefined) return true
  return Array.from({ length: TOUT_AUTOUR }, (_, i) => (i / TOUT_AUTOUR) * 2 * Math.PI).every((angle) => {
    const [dx, dz] = [Math.sin(angle), Math.cos(angle)]
    const sol = terrain.sol(lui.x + dx * large, lui.z + dz * large, RAYON_PIEDS, lui.y + MARCHE)
    return sol !== null && sol.hauteur > lui.y - 2 * MARCHE && !terrain.rayon(lui.x, lui.y + POITRINE, lui.z, dx, 0, dz, large + EPAIS)
  })
}

/** Vers où ce corps est tourné dans la ville. `sinon` : ce que ça vaut sans rien, en degrés. */
export const capDe = ({ dx, dz, temps, miroir }: Scene, cap: readonly Etape[] | undefined, sinon: number): number => Math.atan2(dx, dz) + enRadians(cap ? lire(cap, temps)[0]! : sinon) * (miroir ? -1 : 1)

/** Sa place voulue : devant, et à gauche. */
function voulue({ partition, temps }: Scene, qui: 'moi' | 'lui'): readonly [devant: number, gauche: number] {
  const { sol, autour } = partition[qui]
  if (!couvre(autour, temps)) return lire(sol, temps) as [number, number]
  const [devant, gauche] = lire(partition[qui === 'moi' ? 'lui' : 'moi'].sol, temps) as [number, number]
  const [angle, loin] = lire(autour, temps) as [number, number]
  return [devant + Math.cos(enRadians(angle)) * loin, gauche + Math.sin(enRadians(angle)) * loin]
}

/** De la scène à la ville : là où est l'un des deux, retenu par les murs. Null s'il n'y a rien dessous. Quand le premier des deux est contre un mur, l'autre garde sa distance. */
export function ouEst({ terrain }: Jeu, scene: Scene, qui: 'moi' | 'lui'): { x: number; z: number; sol: Sol } | null {
  const { x, y, z, dx, dz, miroir } = scene
  const [ici, autre] = [voulue(scene, qui), voulue(scene, qui === 'moi' ? 'lui' : 'moi')]
  const devant = ici[0] - Math.max(0, Math.max(ici[0], autre[0]) - scene.devant)
  const gauche = ici[1] * (miroir ? -1 : 1)
  const [ex, ez] = [dx * devant + dz * gauche, dz * devant - dx * gauche]
  const loin = Math.hypot(ex, ez)
  const mur = loin > 0.05 ? terrain.rayon(x, y + POITRINE, z, ex / loin, 0, ez / loin, loin + EPAIS) : null
  const part = mur ? Math.max(0, mur.distance - EPAIS) / loin : 1
  const [la, ou] = [x + ex * part, z + ez * part]
  const sol = terrain.sol(la, ou, RAYON_PIEDS, y + MARCHE)
  return sol && sol.hauteur > y - 2 * MARCHE ? { x: la, z: ou, sol } : null
}
