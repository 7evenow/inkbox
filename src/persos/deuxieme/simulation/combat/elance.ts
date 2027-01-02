import { angleCourt } from '../../../../commun/maths'
import { libre } from '../../../../simulation/adversaires/adversaires'
import type { Mannequin } from '../../../../simulation/adversaires/mannequin'
import { MARCHE, RAYON_PIEDS } from '../../../../simulation/corps'
import type { Jeu } from '../jeu'
import type { Place } from './combat'
import { type Attaque, type Coup, effetDe } from './coups'
import { DU_MUR, EN_CHARGEANT, EN_GLISSANT, EN_TOMBANT } from './coups-elances'

/** De ces mouvements-là, son élan lui donne un coup à part, sur quelqu'un qui n'est pas plus loin que ça, ni plus haut ou plus bas, en mètres, ni à plus de cet angle de là où il pousse, en radians. */
interface Depart {
  readonly depuis: readonly string[]
  readonly coups: Readonly<Record<Attaque, Coup>>
  readonly portee: number
  readonly ecart: number
  readonly angle: number
}
const DEPARTS: readonly Depart[] = [
  { depuis: ['course murale', 'grimpe', 'contre le mur', 'suspendu', 'gouttière', 'charge murale'], coups: DU_MUR, portee: 15, ecart: Infinity, angle: Infinity },
  { depuis: ['glissade', 'esquive libre'], coups: EN_GLISSANT, portee: 8, ecart: 1.2, angle: 0.8 },
  { depuis: ['charge'], coups: EN_CHARGEANT, portee: 10, ecart: 1.5, angle: 0.7 },
]
/** Sa charge est lancée à partir de cette vitesse, en m/s. */
const LANCEE = 12
/** Libre en l'air, ou portée par ses explosions : de là, elle peut se laisser tomber. */
const EN_VOL = ['saut', 'second saut', 'chute', 'envol', 'arc', 'vol', 'super saut', 'saut lâché', 'propulsion']
/** Elle est au moins à cette hauteur, ne monte plus à cette vitesse, et trouve un sol avant cette profondeur. En mètres et en m/s. */
const [ASSEZ_HAUT, MONTE_ENCORE, SANS_FOND] = [2.4, 3, 60]
/** Tombée d'aussi haut, elle les achève. Celui qui est presque à sa hauteur, elle le frappe comme d'habitude. En mètres. */
const [TRES_HAUT, A_SA_HAUTEUR] = [7, 2]
/** En tombant, elle rejoint quelqu'un à cette distance, plus cette part de sa hauteur, et au plus à celle-ci. En mètres. */
const [A_COTE, PAR_METRE, AU_PLUS] = [3, 0.9, 12]
/** Le sol saute jusque-là, plus cette part de sa hauteur, et au plus jusqu'ici. En mètres. */
const [SAUTE, PLUS_LARGE, LARGE] = [2.4, 0.18, 4.6]
/** Sans personne, elle frappe le sol juste devant là où sa vitesse l'emmène en ce temps-là, en secondes. */
const DEVANT = 0.14
/** Un radian d'écart compte autant que ces mètres-là. */
const DE_TRAVERS = 3

/** Un coup que lui donne son élan, et sur qui. Sans personne, elle s'écrase là, au sol. */
export interface Elancee {
  readonly coup: Coup
  readonly lui: Mannequin | null
  readonly la: Place
}

/** Le coup que le mouvement qu'elle quitte lui donne, s'il y en a un. */
export function elancee(jeu: Jeu, depuis = jeu.mouvement): Elancee | null {
  const depart = DEPARTS.find((un) => un.depuis.includes(depuis))
  if (!depart) return EN_VOL.includes(depuis) ? enTombant(jeu) : null
  if (depuis === 'charge' && jeu.corps.vitesse < LANCEE) return null
  // Sur un mur, il pousse vers lui : c'est son regard qui dit vers qui elle saute.
  const pousse = depart.angle < Infinity
  const lui = chercher(jeu, pousse, depart.angle, (loin, bas) => Math.hypot(loin, bas) < depart.portee && Math.abs(bas) < depart.ecart)
  return lui && { coup: depart.coups[jeu.pouvoirs.combat.attaque], lui, la: lui }
}

/** En l'air, assez haut : elle se laisse tomber de tout son poids. */
function enTombant(jeu: Jeu): Elancee | null {
  const { corps, terrain, pouvoirs: { combat } } = jeu
  if (corps.auSol || corps.vy > MONTE_ENCORE) return null
  const haut = jeu.hauteurDuSol()
  if (haut < ASSEZ_HAUT || haut > SANS_FOND) return null
  const devant = combat.viser(jeu)
  if (devant && (devant.enLAir || corps.y - devant.y < A_SA_HAUTEUR)) return null
  const lui = chercher(jeu, true, Infinity, (loin, bas) => bas > A_SA_HAUTEUR && bas < SANS_FOND && loin < Math.min(AU_PLUS, A_COTE + bas * PAR_METRE))
  const choisi = EN_TOMBANT[combat.attaque]
  const loin = corps.vitesse * DEVANT + choisi.distance
  const [x, z] = [corps.x + Math.sin(corps.direction) * loin, corps.z + Math.cos(corps.direction) * loin]
  const sol = terrain.sol(x, z, RAYON_PIEDS, corps.y + MARCHE)
  if (!lui && !sol) return null
  const rayon = Math.min(LARGE, SAUTE + haut * PLUS_LARGE)
  const tue = haut > TRES_HAUT
  const auxAutres = effetDe({ ...choisi, effet: choisi.auxAutres! }, false, tue)
  return { coup: { ...choisi, rayon, effet: effetDe(choisi, false, tue), auxAutres }, lui, la: lui ?? { x, y: sol!.hauteur, z } }
}

/** Le plus proche, plutôt là où il pousse, ou là où il regarde. `convient` : à cette distance à plat, et de tant plus bas qu'elle. */
function chercher(jeu: Jeu, pousse: boolean, angleMax: number, convient: (loin: number, bas: number) => boolean): Mannequin | null {
  const { corps, ordres, adversaires } = jeu
  const vers = pousse && ordres.force > 0.2 ? Math.atan2(ordres.x, ordres.z) : (ordres.regard ?? corps.cap)
  let choix: Mannequin | null = null
  let meilleure = Infinity
  for (const lui of adversaires.mannequins) {
    const [ex, ez] = [lui.x - corps.x, lui.z - corps.z]
    const loin = Math.hypot(ex, ez)
    const angle = Math.abs(angleCourt(Math.atan2(ex, ez) - vers))
    if (!lui.surSesPieds || angle > angleMax || !convient(loin, corps.y - lui.y)) continue
    const note = loin + angle * Math.min(DE_TRAVERS, loin)
    if (note >= meilleure || !libre(jeu, lui)) continue
    choix = lui
    meilleure = note
  }
  return choix
}
