import type { Effet } from '../adversaires/effets'
import type { Souffle } from './monde'

/** Un poing arrive à cette distance devant lui, à cette hauteur, et pousse ce qui est à cette portée. En mètres. */
const [DEVANT, POITRINE, POING] = [0.85, 0.95, 1.15]
/** Écrasé vers le bas plus vite que ça, le coup part dans tous les sens au ras du sol. En m/s. */
const VERS_LE_SOL = -5

/** La vitesse que ce coup donne à un objet, en m/s : la même échelle que celle qu'il donne à quelqu'un. */
function force(effet: Effet): number {
  switch (effet.genre) {
    case 'encaisse':
      return 4 + effet.pousse * 0.9
    case 'suspend':
      return 6 + effet.pousse
    case 'projette':
      return Math.max(9, effet.pousse, Math.abs(effet.monte) * 0.7)
    case 'fauche':
      return 7
    case 'fend':
    case 'tranche':
      return 11
    case 'eclate':
      return 8
  }
}

/** Ce qu'un coup pousse là où il touche, même s'il ne touche personne. `dx`, `dz` : sa direction. `rayon` : tout ce qui est autour de lui y passe. */
export function souffleDuCoup({ x, y, z }: { x: number; y: number; z: number }, dx: number, dz: number, effet: Effet, rayon?: number): Souffle {
  const vitesse = force(effet)
  const monte = 'monte' in effet ? effet.monte : 0
  if (rayon !== undefined) return { x, y: y + POITRINE / 2, z, rayon, vitesse }
  const devant = { x: x + dx * DEVANT, z: z + dz * DEVANT }
  if (monte < VERS_LE_SOL) return { ...devant, y: y + 0.2, rayon: 2 * POING, vitesse }
  return { ...devant, y: y + POITRINE, rayon: POING, vitesse, vers: [dx, Math.max(0, monte) / 8, dz] }
}
