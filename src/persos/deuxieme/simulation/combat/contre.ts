import { angleCourt, borner } from '../../../../commun/maths'
import type { Mannequin } from '../../../../simulation/adversaires/mannequin'
import { PAS } from '../../../../simulation/horloge'
import { BIEN_JOUE } from '../../../../simulation/vie'
import type { Jeu } from '../jeu'
import { versLui } from './approche'
import { exploser } from './choc'
import type { Combat, Frappe } from './combat'
import type { Coup } from './coups'
import { D_UN_COUP_D_EPAULE, D_UNE_CLAQUE, POING_CONTRE_POING, SANS_REGARDER } from './coups-de-contre'

/** Appuyer ce temps-là avant le jaune compte encore, en secondes. */
const EN_AVANCE = 0.08
/** Il est à cette distance d'elle au plus, et à sa hauteur à cela près, en mètres. */
const [PORTEE, HAUTEUR] = [7.5, 1.1]
/** Son geste met au moins ce temps-là à rencontrer le sien. Tout s'arrête autant quand ils se touchent. En secondes. */
const [AU_MOINS, ARRET] = [0.1, 0.1]
/** Au bout, il s'élance sur elle : elle prend alors la distance qu'il faut, au plus à cette vitesse. S'il est plus loin que ça, il ne l'atteindrait pas : elle va au-devant de lui. En secondes, en m/s et en mètres. */
const [S_ELANCE, PREND_SA_PLACE, VIENT_DE] = [0.15, 12, 4.4]
/** Pas encore reposée, elle redescend à cette vitesse, en m/s. */
const REDESCEND = 5
/** À plus de cet angle, il est dans son dos, en radians. */
const DANS_LE_DOS = 1.9
/** Leurs coups se rencontrent à cette part du chemin vers lui, et à cette hauteur, en mètres. */
const [ENTRE_EUX, POITRINE] = [0.5, 1.3]
/** Ceux qui vont partout. */
const DE_FACE: readonly Coup[] = [POING_CONTRE_POING, D_UNE_CLAQUE, D_UN_COUP_D_EPAULE]

/**
 * L'appui tombe pile pendant le signe jaune, sur celui qui l'attaque, où qu'il soit et quel que soit celui qu'elle frappait.
 * `depuis` : le temps depuis l'appui d'avant. Marteler la touche n'y arrive jamais : il faut l'avoir laissée un moment.
 */
export function vaContrer({ corps, terrain, adversaires, pouvoirs: { reglages } }: Jeu, depuis: number): boolean {
  const { contre, parfaite } = reglages.combat
  const { attaquant: lui, reste } = adversaires.menace
  if (contre <= 0 || depuis < contre || !lui || lui.trompe || lui.perdu || lui.imparable) return false
  if (reste > parfaite + EN_AVANCE || !corps.peutSeRelever(terrain)) return false
  return Math.hypot(lui.x - corps.x, lui.z - corps.z) < PORTEE && Math.abs(lui.y - corps.y) < HAUTEUR
}

/** Celui que la situation demande : ils sont plusieurs autour d'elle, ou il est dans son dos. Sinon, celui qu'elle n'a pas fait depuis le plus longtemps. Jamais deux fois le même de suite. */
export function choisirLeContre({ corps, adversaires }: Jeu, lui: Mannequin, combat: Combat): Coup {
  const autour = adversaires.mannequins.some((autre) => autre !== lui && autre.surSesPieds && Math.hypot(autre.x - corps.x, autre.z - corps.z) < D_UNE_CLAQUE.rayon! && Math.abs(autre.y - corps.y) < 1)
  const deDos = Math.abs(angleCourt(Math.atan2(lui.x - corps.x, lui.z - corps.z) - corps.cap)) > DANS_LE_DOS
  const voulu = deDos ? SANS_REGARDER : autour ? D_UNE_CLAQUE : null
  const choisi = voulu && voulu !== combat.contres.at(-1) ? voulu : combat.contres.find((un) => DE_FACE.includes(un))!
  combat.contres = [...combat.contres.filter((un) => un !== choisi), choisi]
  return choisi
}

/** Son geste part. Même figé par le coup qu'elle donnait, l'autre repart : les deux finissent ensemble. */
export function guetter({ corps }: Jeu, frappe: Frappe): void {
  const lui = frappe.cible!
  frappe.attend = Math.max(AU_MOINS, lui.avantLeCoup)
  lui.arret = frappe.attend - lui.avantLeCoup
  if (!corps.auSol) corps.vy = Math.min(corps.vy, -REDESCEND)
}

/** Son geste rencontre le coup de l'autre pile quand il arrive. Rend le mouvement qui suit, s'il y en a un. */
export function attendreLeCoup(jeu: Jeu, frappe: Frappe, dt: number): string | null {
  const { corps, terrain, reglages: { saut } } = jeu
  const { coup: { contre, derriere } } = frappe
  const lui = frappe.cible!
  // Quelqu'un d'autre l'a emporté entre-temps.
  if (lui.etat !== 'attaque') return 'course'
  const attend = frappe.attend!
  frappe.attend = attend - dt
  frappe.place += (contre!.a - frappe.place) * Math.min(1, dt / attend)
  // Là où il sera quand son coup arrivera.
  const { dx, dz, loin } = versLui(jeu, { x: lui.x + lui.vx * attend, y: lui.y, z: lui.z + lui.vz * attend })
  Object.assign(frappe, { dx, dz })
  const voulu = attend <= S_ELANCE ? contre!.loin : Math.min(loin, VIENT_DE)
  corps.filer(Math.atan2(dx, dz), borner((loin - voulu) / attend, -PREND_SA_PLACE, PREND_SA_PLACE))
  const face = derriere ? -1 : 1
  jeu.tournerVers(dx * face, dz * face, dt * 2)
  if (corps.auSol) corps.suivreLeSol(terrain, dt)
  else corps.voler(terrain, saut.chute, saut.chuteMax, dt)
  if (frappe.attend <= 0 || lui.avantLeCoup <= 1.5 * PAS) arreterSonCoup(jeu, frappe, lui)
  return null
}

/** Leurs deux coups se rencontrent : le sien s'arrête là, et sa garde s'ouvre. Le même geste continue, et va le chercher. */
function arreterSonCoup(jeu: Jeu, frappe: Frappe, lui: Mannequin): void {
  const { corps, adversaires, vie, pouvoirs: { combat } } = jeu
  const { coup, aGauche } = frappe
  const { dx, dz, loin } = versLui(jeu, lui)
  const { a } = coup.contre!
  Object.assign(frappe, { dx, dz, but: lui, attend: null, place: a, debut: a, approche: coup.duree * (coup.touche - a), arret: ARRET })
  combat.depuisTouche = 0
  adversaires.menace.reveiller(jeu)
  vie.gagner(BIEN_JOUE)
  combat.jauge.gagner(jeu, 'contre')
  lui.parer(dx, dz, ARRET, true)
  exploser(jeu, frappe)
  jeu.signaler({ nom: 'contre', coup, aGauche, x: corps.x + dx * loin * ENTRE_EUX, y: corps.y + POITRINE, z: corps.z + dz * loin * ENTRE_EUX, dx, dz })
}
