import { angleCourt } from '../../../../commun/maths'
import { libre } from '../../../../simulation/adversaires/adversaires'
import type { Mannequin } from '../../../../simulation/adversaires/mannequin'
import type { Jeu } from '../jeu'
import type { Attaque, Coup } from './coups'
import { CONTRE_UN_MUR, DANS_SON_DOS, DE_LOIN, ENTOUREE } from './coups-de-situation'

/** Plus loin que ça, elle se jette sur lui. En mètres. */
const LOIN = 3.4
/** À plus de cet angle, et à cette distance au plus, il est dans son dos. En radians et en mètres. */
const [DERRIERE, PRES] = [2.1, 2.6]
/** Un mur à cette distance derrière lui, qui lui fait à peu près face, vu à ces hauteurs. */
const [MUR, DE_FACE, HAUTEURS] = [2.6, 0.7, [0.5, 1.4]] as const
/** Elle ricoche sur un autre à cette distance du premier. Ou il est assez près pour que le sol saute sous lui aussi. En mètres. */
const [A_COTE, AUTOUR] = [4.5, 3]

/** Comment elle entre dans le combat, ou se débarrasse de celui qu'elle a dans le dos. Null : il est devant elle, et tout près. */
export function selonSaPlace({ corps }: Jeu, cible: Mannequin, attaque: Attaque, premier: boolean): Coup | null {
  const [ex, ez] = [cible.x - corps.x, cible.z - corps.z]
  const loin = Math.hypot(ex, ez)
  if (corps.auSol && loin < PRES && Math.abs(angleCourt(Math.atan2(ex, ez) - corps.cap)) > DERRIERE) return DANS_SON_DOS[attaque]
  return premier && loin > LOIN ? DE_LOIN[attaque] : null
}

/** Pour en finir : ils sont plusieurs, ou il a un mur derrière lui. */
export function pourFinir(jeu: Jeu, cible: Mannequin, attaque: Attaque): Coup | null {
  const autour = ENTOUREE[attaque]
  if (unAutre(jeu, cible, autour.rayon ? AUTOUR : A_COTE)) return autour
  return murDerriere(jeu, cible) ? CONTRE_UN_MUR[attaque] : null
}

/** Le plus proche de lui encore debout, à cette distance au plus. */
export function unAutre(jeu: Jeu, lui: Mannequin, rayon = A_COTE): Mannequin | null {
  let choix: Mannequin | null = null
  for (const autre of jeu.adversaires.mannequins) {
    const loin = Math.hypot(autre.x - lui.x, autre.z - lui.z)
    if (autre === lui || !autre.surSesPieds || loin >= rayon || Math.abs(autre.y - lui.y) > 1 || !libre(jeu, autre)) continue
    choix = autre
    rayon = loin
  }
  return choix
}

function murDerriere({ corps, terrain }: Jeu, { x, y, z }: Mannequin): boolean {
  const loin = Math.hypot(x - corps.x, z - corps.z) || 1
  const [dx, dz] = [(x - corps.x) / loin, (z - corps.z) / loin]
  return HAUTEURS.every((haut) => {
    const impact = terrain.rayon(x, y + haut, z, dx, 0, dz, MUR, ({ element }) => element.role !== 'limite')
    return impact !== null && Math.abs(impact.nx * dx + impact.nz * dz) > DE_FACE
  })
}
