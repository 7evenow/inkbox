import { chercherObstacle, mesurerLePassage, type Obstacle, peutMonterDessus } from '../abords'
import { MARCHE_EN_LAIR, RAYON, RAYON_PIEDS } from '../corps'
import type { Jeu } from '../jeu'
import type { Trajet } from '../trajet'

/** Moins vite, il grimpe sur l'obstacle au lieu de passer par-dessus. */
const ALLURE_MIN = 4.4
/** Jusqu'où il regarde devant lui. */
const PORTEE = 3.4
/** Ses jambes se replient : ses pieds passent plus haut que là où le jeu les compte. */
const REPLI = 0.42
/** Il s'y prend au moins ce temps avant l'obstacle, et un peu plus s'il est haut. */
const ANTICIPATION = 0.145
const ANTICIPATION_PAR_METRE = 0.2
/** Il a fini de monter juste avant de toucher la face. */
const AVANT_LA_FACE = 0.16
/** La place qu'il lui faut au-dessus de l'obstacle, replié. */
const PLACE = 1.1
/** Épaisseur maximale : d'une main, puis en plongeant les deux mains devant. */
const EPAISSEUR = 2.6
const EPAISSEUR_PLONGEE = 4.2
const HAUTEUR_PLONGEE = 1.6
/** Derrière l'obstacle, le sol peut être plus bas de cette hauteur, pas plus. */
const VIDE = 3
/** Il arrive sur un obstacle épais à cette distance de sa face. */
const PIED_POSE = 0.4

/** Une direction, et la vitesse dans cette direction. */
interface Elan {
  dx: number
  dz: number
  vitesse: number
}

/** Là où il file, s'il pousse dans ce sens. */
function elanVoulu({ corps, ordres }: Jeu): Elan | null {
  const { vitesse } = corps
  if (ordres.force === 0 || vitesse < ALLURE_MIN) return null
  const dx = corps.vx / vitesse
  const dz = corps.vz / vitesse
  return ordres.x * dx + ordres.z * dz > 0.5 ? { dx, dz, vitesse } : null
}

/** L'obstacle qu'il va toucher, assez bas pour lui. En l'air, seulement s'il ne passe pas déjà par-dessus. */
function obstacleDevant(jeu: Jeu, { dx, dz, vitesse }: Elan, hauteurMax: number): Obstacle | null {
  const { corps, terrain, reglages } = jeu
  const obstacle = chercherObstacle(terrain, corps, dx, dz, PORTEE, hauteurMax)
  if (!obstacle || corps.auSol) return obstacle
  const delai = Math.max(0, obstacle.distance - RAYON) / vitesse
  const arrivee = corps.y + corps.vy * delai - (reglages.saut.montee * delai * delai) / 2
  return delai < 0.1 && arrivee < obstacle.dessus - MARCHE_EN_LAIR ? obstacle : null
}

/** `epaisseur` : ce qu'il a à traverser, ou l'infini s'il s'arrête dessus. */
function tracer(
  { corps }: Jeu,
  { dx, dz }: Elan,
  { distance, dessus }: Obstacle,
  epaisseur: number,
  chemin: Pick<Trajet, 'montee' | 'longueur' | 'sommet' | 'allure'>,
): Trajet {
  return {
    ...chemin,
    x: corps.x,
    y: corps.y,
    z: corps.z,
    dx,
    dz,
    montee: Math.max(0.12, chemin.montee),
    face: distance,
    fond: distance + epaisseur,
    dessus,
    fait: 0,
  }
}

/** Le chemin pour passer par-dessus un obstacle, une main posée. Null s'il n'y a rien à franchir maintenant. */
export function tracerLeFranchissement(jeu: Jeu): Trajet | null {
  const { corps, reglages } = jeu
  const elan = elanVoulu(jeu)
  const obstacle = elan && obstacleDevant(jeu, elan, reglages.parkour.franchir)
  if (!obstacle) return null
  const { distance, dessus } = obstacle
  const sommet = Math.max(corps.y + (corps.auSol ? 0.2 : 0), dessus - REPLI)
  const anticipation = Math.max(ANTICIPATION, ANTICIPATION_PAR_METRE * (sommet - corps.y))
  if (distance > elan.vitesse * anticipation + AVANT_LA_FACE) return null
  const epaisseur = epaisseurAFranchir(jeu, elan, obstacle)
  if (epaisseur === null) return null
  const longueur = distance + epaisseur + RAYON
  const allure = Math.max(elan.vitesse, reglages.parkour.allure)
  return tracer(jeu, elan, obstacle, epaisseur, { montee: distance - AVANT_LA_FACE, longueur, sommet, allure })
}

/**
 * L'épaisseur de l'obstacle, ou null s'il ne peut pas passer par-dessus.
 * Il ne se jette pas tout seul dans le vide : il monte sur l'obstacle, et le joueur choisit.
 */
function epaisseurAFranchir({ corps, terrain }: Jeu, { dx, dz }: Elan, obstacle: Obstacle): number | null {
  const epaisseur = mesurerLePassage(terrain, corps, obstacle, dx, dz, EPAISSEUR, PLACE)
  if (epaisseur === null) return null
  const derriere = obstacle.distance + epaisseur + RAYON
  const sol = terrain.sol(corps.x + dx * derriere, corps.z + dz * derriere, RAYON_PIEDS, obstacle.dessus)
  return sol && sol.hauteur > corps.y - VIDE ? epaisseur : null
}

/** Espace pressé un peu tard, alors qu'il monte déjà : il a encore le temps de plonger. */
export const peutEncorePlonger = (jeu: Jeu): boolean =>
  jeu.sautDemande > 0 && jeu.trajet.fait < jeu.trajet.montee && tracerLePlongeon(jeu) !== null

/** Le chemin d'un plongeon par-dessus un obstacle, les deux mains posées loin devant. */
export function tracerLePlongeon(jeu: Jeu): Trajet | null {
  const { corps, terrain, reglages } = jeu
  const elan = elanVoulu(jeu)
  const obstacle = elan && chercherObstacle(terrain, corps, elan.dx, elan.dz, PORTEE, HAUTEUR_PLONGEE)
  if (!obstacle || obstacle.distance > elan.vitesse * 0.2 + 0.4) return null
  const { distance, dessus } = obstacle
  const epaisseur = mesurerLePassage(terrain, corps, obstacle, elan.dx, elan.dz, EPAISSEUR_PLONGEE, PLACE)
  if (epaisseur === null) return null
  const allure = Math.max(elan.vitesse * 1.04, reglages.parkour.allure)
  const sommet = Math.max(corps.y + 0.3, dessus - REPLI + 0.1)
  return tracer(jeu, elan, obstacle, epaisseur, { montee: distance - AVANT_LA_FACE, longueur: distance + epaisseur, sommet, allure })
}

/** Le chemin pour bondir sur un obstacle trop épais pour passer par-dessus. */
export function tracerLaMontee(jeu: Jeu): Trajet | null {
  const { corps, terrain, reglages } = jeu
  const elan = elanVoulu(jeu)
  const obstacle = elan && obstacleDevant(jeu, elan, reglages.parkour.franchir)
  if (!obstacle) return null
  const { distance, dessus } = obstacle
  if (distance > elan.vitesse * (0.12 + 0.11 * (dessus - corps.y)) + AVANT_LA_FACE) return null
  const { dx, dz } = elan
  if (!peutMonterDessus(terrain, corps, obstacle, dx, dz, PIED_POSE)) return null
  if (epaisseurAFranchir(jeu, elan, obstacle) !== null) return null
  const allure = Math.max(elan.vitesse * 0.94, 5.2)
  return tracer(jeu, elan, obstacle, Infinity, { montee: distance, longueur: distance + PIED_POSE, sommet: dessus, allure })
}
