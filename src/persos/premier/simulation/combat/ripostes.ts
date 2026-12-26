import { angleCourt } from '../../../../commun/maths'
import type { Effet } from '../../../../simulation/adversaires/effets'
import type { Mannequin } from '../../../../simulation/adversaires/mannequin'
import type { Jeu } from '../jeu'
import { AUTOUR, type Coup, coup } from './coups'
import { GRAND_TOUR } from './coups-formes'
import type { Forme } from './formes'

/** À plus de cet angle, celui qui attaque est dans son dos, en radians. */
const DANS_LE_DOS = 1.9

/** Une riposte ne tue jamais : elle le met sur le dos, sonné, et il se relève. Repoussé, soulevé, ou les jambes fauchées. */
const renverse = (pousse: number, monte: number): Effet => ({ genre: 'projette', plie: true, pousse, monte, releve: true })
const FAUCHE: Effet = { genre: 'fauche', pousse: 2.2, releve: true }

/** Ce qui suit un coup dévié. Les moments où elles touchent sont ceux de animations_ripostes.py. */
/** À mains nues : le coude dans le ventre, les deux paumes dans la poitrine, ou un tour en l'air, la jambe à plat. */
const COUDE = coup('Riposte coude', 0.6, 0.36, 0.72, [1.02, 0], 0.1, renverse(4, 2.2))
const PAUMES = coup('Riposte paumes', 0.62, 0.36, 0.72, [1.15, 0], 0.11, renverse(7, 2.4))
const HELICE: Coup = { ...coup('Riposte helice', 0.74, 0.42, 0.78, [1.05, 0], 0.09, renverse(4.5, 2.6)), zone: { rayon: 2.6, angle: AUTOUR, cote: 0.5 } }
/** À la lame : l'épaule d'abord, un croissant du sol vers le ciel, ou un cercle à hauteur de genoux. */
const EPAULE = coup('Riposte epaule', 0.6, 0.34, 0.72, [0.95, 0], 0.11, renverse(6, 2.2))
const CROISSANT: Coup = { ...coup('Riposte croissant', 0.64, 0.34, 0.74, [1.5, 0], 0.09, renverse(3, 4.6)), zone: { rayon: 2.5, angle: 0.8, cote: 0 } }
const CERCLE: Coup = { ...coup('Riposte cercle', 0.78, 0.3, 0.74, [1.6, 0], 0.09, FAUCHE), pres: 1.2, zone: { rayon: GRAND_TOUR, angle: AUTOUR, cote: 0 } }
/** Aux tentacules : tressés en bélier, jaillis du sol pour le retourner, ou un tour au ras du sol. */
const BELIER: Coup = { ...coup('Riposte belier', 0.7, 0.36, 0.72, [2.9, 0], 0.1, renverse(8, 2.4)), pres: 2, zone: { rayon: 5, angle: 0.3, cote: 0 } }
const ARRACHE: Coup = { ...coup('Riposte arrache', 0.72, 0.36, 0.72, [2.8, 0], 0.09, renverse(1.5, 6.4)), pres: 1.9 }
const RAS: Coup = { ...coup('Riposte ras', 0.78, 0.36, 0.76, [2.7, 0], 0.09, FAUCHE), pres: 1.5, zone: { rayon: 4.4, angle: AUTOUR, cote: 0 } }

/** Avec chacune : celle pour l'autre dans son dos, celle qui n'attend rien de spécial, et celle pour quand ils sont plusieurs. */
export const RIPOSTES: Readonly<Record<Forme, readonly [dos: Coup, seul: Coup, autour: Coup]>> = {
  normale: [PAUMES, COUDE, HELICE],
  lame: [EPAULE, CROISSANT, CERCLE],
  tentacules: [ARRACHE, BELIER, RAS],
}
export const TOUTES_LES_RIPOSTES: readonly Coup[] = Object.values(RIPOSTES).flat()

/** Laquelle vient : celle que demande la situation, sinon chacune son tour. Jamais deux fois la même de suite. */
export function choisirLaRiposte(jeu: Jeu, lui: Mannequin, forme: Forme, derniere: Coup | null): Coup {
  const { corps } = jeu
  const { combat } = jeu.pouvoirs
  const trio = RIPOSTES[forme]
  const deDos = Math.abs(angleCourt(Math.atan2(lui.x - corps.x, lui.z - corps.z) - corps.cap)) > DANS_LE_DOS
  const voulue = combat.autresAutour(jeu, lui, GRAND_TOUR) ? trio[2] : deDos ? trio[0] : null
  if (voulue && voulue !== derniere) return voulue
  return trio[((derniere ? trio.indexOf(derniere) : 0) + 1) % trio.length]!
}
