import { RAYON_PIEDS } from '../../../simulation/corps'
import { degage } from '../../../simulation/abords'
import type { Jeu } from './jeu'

/** Pendant qu'elle vole vers un bord, elle pèse toujours autant, en m/s² : c'est ce qui la pose pile dessus. */
export const POIDS = 34
/** Elle cherche dans ces directions autour de là où il va, en radians, du plus près au plus loin, un point tous les tant, en mètres. */
const [AUTOUR, PRES, PAS] = [[0, 0.09, -0.09, 0.2, -0.2], 5, 1]
/** Elle se pose à cette distance derrière le bord, et passe au moins d'autant au-dessus de lui. En mètres. */
const [DERRIERE, AU_DESSUS] = [1.4, 1.5]
/** Un bord vaut la peine s'il est plus haut qu'elle de tant, ou s'il y a un vide aussi profond avant lui. */
const [PLUS_HAUT, VIDE] = [2.5, 3]
/** Jusqu'où au-dessus et au-dessous d'elle. */
const [EN_HAUT, EN_BAS] = [20, 14]
/** Le joueur regarde vers ce bord, à cet angle près. */
const A_PEU_PRES = 0.42
/** Au-delà, elle partirait trop vite vers l'avant : elle monte plus haut à la place. En m/s. */
const TROP_VITE = 34
const YEUX = 1.5
/** Sa route est regardée en autant de points. */
const POINTS = 9

/** Là où l'explosion va la poser, et la vitesse qu'il lui faut au départ. */
export interface Cible {
  x: number
  y: number
  z: number
  /** Vers l'avant, puis vers le haut, en m/s. */
  vite: number
  haut: number
  /** Le bord lui-même, pour le montrer au joueur. */
  bord: { x: number; y: number; z: number }
}

/** La direction où il veut aller : là où il pousse, sinon là où il regarde. En radians. */
export const versOu = ({ corps, ordres }: Jeu): number => (ordres.force > 0 ? Math.atan2(ordres.x, ordres.z) : (ordres.regard ?? corps.cap))

/** Le toit ou la plateforme qu'il regarde, si une seule explosion peut l'y poser. */
export function viser(jeu: Jeu): Cible | null {
  const { corps, ordres, terrain, pouvoirs } = jeu
  const { portee } = pouvoirs.reglages.propulsion
  const vers = versOu(jeu)
  let choisie: Cible | null = null
  let meilleure = A_PEU_PRES
  for (const ecart of AUTOUR) {
    const [dx, dz] = [Math.sin(vers + ecart), Math.cos(vers + ecart)]
    const solA = (loin: number): number => terrain.sol(corps.x + dx * loin, corps.z + dz * loin, RAYON_PIEDS, corps.y + EN_HAUT)?.hauteur ?? -Infinity
    let avant = solA(PRES - PAS)
    let creux = Math.min(corps.y, avant)
    for (let loin = PRES; loin <= portee; loin += PAS) {
      const la = solA(loin)
      const monte = la > avant + 1
      avant = la
      const vautLaPeine = monte && la > corps.y - EN_BAS && (la > corps.y + PLUS_HAUT || creux < Math.min(la, corps.y) - VIDE)
      creux = Math.min(creux, la)
      if (!vautLaPeine) continue
      const note = Math.abs(ecart) + Math.abs(Math.atan2(la - corps.y - YEUX, loin) - (ordres.hausse ?? 0)) + loin * 0.003
      if (note >= meilleure) continue
      const cible = lancerVers(jeu, dx, dz, loin, la)
      if (!cible) continue
      choisie = cible
      meilleure = note
    }
  }
  return choisie
}

/** De quoi se poser derrière ce bord. Null si on n'y tient pas, ou si quelque chose barre la route. */
function lancerVers({ corps: { x, y, z, debout }, terrain }: Jeu, dx: number, dz: number, bord: number, dessus: number): Cible | null {
  const loin = bord + DERRIERE
  const [cx, cz] = [x + dx * loin, z + dz * loin]
  const sol = terrain.sol(cx, cz, RAYON_PIEDS, dessus + 1)
  if (!sol || Math.abs(sol.hauteur - dessus) > 0.5 || !degage(terrain, cx, cz, sol.hauteur + 0.15, debout - 0.15)) return null
  const h = sol.hauteur - y
  const sommet = Math.max(0, h) + AU_DESSUS
  let temps = (Math.sqrt(2 * POIDS * sommet) + Math.sqrt(2 * POIDS * (sommet - h))) / POIDS
  temps = Math.max(temps, loin / TROP_VITE)
  const haut = h / temps + (POIDS * temps) / 2
  const vite = loin / temps
  for (let i = 1; i < POINTS; i++) {
    const t = (temps * i) / POINTS
    if (!degage(terrain, x + dx * vite * t, z + dz * vite * t, y + haut * t - (POIDS * t * t) / 2, debout)) return null
  }
  return { x: cx, y: sol.hauteur, z: cz, vite, haut, bord: { x: x + dx * bord, y: dessus, z: z + dz * bord } }
}
