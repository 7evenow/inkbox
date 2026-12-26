import { angleCourt, melanger, palier } from '../../../../commun/maths'
import { libre } from '../../../../simulation/adversaires/adversaires'
import type { Mannequin } from '../../../../simulation/adversaires/mannequin'
import type { Jeu, Mouvement } from '../jeu'
import { sansFouet } from '../pouvoirs/fouet'
import { nouvelleFrappe } from './combat'
import { LASSO } from './coups'
import { peutLEcraser } from './ecrasement'
import { dansCetteSituation } from './enchainement'
import { veutLaFlaque } from './flaque'

/** Il en faut un autre à cette distance, pour le lui jeter dessus. En mètres. */
const [PRES, LOIN] = [2.6, 10]
/** Rien ne doit gêner le tour, à cette distance, à hauteur de poitrine. */
const [TOUR, POITRINE] = [2.9, 1]
/** Où sont ses mains pendant qu'il tourne : à cette part de l'animation, à cet angle, en degrés. Comme dans animations_coups.py. */
const MAINS = [[0, 0], [0.14, -34], [0.3, 50], [0.44, 160], [0.56, 262], [0.65, 330], [0.74, 380]] as const
/** L'autre suit ses mains avec un peu de retard, à cette vivacité, et vole à cette hauteur. */
const [SUIT, HAUT] = [11, 0.75]
/** Il décolle, puis tourne au bout de l'encre, entre ces deux parts de l'animation. */
const [DECOLLE, TENDU] = [0.1, 0.34]
/** Lâché, il file à cette vitesse, sous ce poids, et arrive à cette hauteur sur l'autre. */
const [FILE, POIDS, ARRIVE] = [17, 14.4, 0.2]

/** Il en finit un au fouet : il le fait tourner autour de lui, et le jette sur un autre. */
export const lasso: Mouvement = {
  nom: 'lasso',
  tient: true,
  coupe: true,
  sec: true,
  intouchable: true,

  // Pendant un coup, c'est le coup qui passe la main, une fois fini.
  peutCommencer: (jeu) => !jeu.tient && jeu.pouvoirs.combat.demande > 0 && peutLeJeter(jeu),

  commencer(jeu) {
    const { corps, adversaires } = jeu
    const { combat, fouet } = jeu.pouvoirs
    const cible = combat.viser(jeu)!
    const autre = unAutre(jeu, cible)!
    const [ex, ez] = [cible.x - corps.x, cible.z - corps.z]
    const depuis = Math.atan2(ex, ez)
    combat.demande = 0
    combat.formes.rentrer(jeu, true)
    combat.enchainement.auFouet()
    adversaires.menace.reveiller(jeu)
    combat.prise = { cible, x: cible.x, y: cible.y, z: cible.z, tire: 0 }
    combat.frappe = nouvelleFrappe({ coup: LASSO, cible, dx: Math.sin(depuis), dz: Math.cos(depuis), y: corps.y, distance: LASSO.distance })
    combat.tour = { autre, depuis, vers: angleCourt(Math.atan2(autre.x - corps.x, autre.z - corps.z) - depuis), angle: 0, loin: Math.hypot(ex, ez) }
    cible.vise = true
    corps.cap = depuis
    corps.filer(depuis, 0)
    Object.assign(fouet, sansFouet(), { genre: 'poteau', cote: 1 })
    enrouler(jeu, cible)
    jeu.verrou = 0
    jeu.signaler({ nom: 'coup', coup: LASSO.nom })
    jeu.signaler({ nom: 'fouet', genre: 'accrochée' })
  },

  finir(jeu) {
    const { prise, enchainement } = jeu.pouvoirs.combat
    enchainement.depuis = Infinity
    if (!prise) return
    prise.cible.vise = false
    prise.cible.poser(jeu.terrain, jeu.pouvoirs.reglages.combat.suspension)
    lacher(jeu)
  },

  avancer(jeu, dt) {
    const { corps, terrain } = jeu
    const { combat } = jeu.pouvoirs
    const { frappe, tour, prise } = combat
    frappe.place = Math.min(1, frappe.place + dt / LASSO.duree)
    const { place } = frappe
    corps.cap = tour.depuis + tour.vers * palier(0.14, 0.65, place)
    corps.filer(corps.cap, 0)
    corps.suivreLeSol(terrain, dt)
    if (!corps.auSol) return 'chute'
    if (prise) {
      emporter(jeu, prise.cible, dt)
      if (place >= LASSO.touche) jeter(jeu, prise.cible)
    }
    if (place < LASSO.suite) return null
    if (combat.demande > 0) return frapper(jeu)
    return place >= 1 || jeu.ordres.force > 0 ? 'course' : null
  },
}

/** Le mouvement qui répond à la touche : un coup, ou une fin au fouet ou au tentacule. */
export const frapper = (jeu: Jeu): string => (peutLeJeter(jeu) ? 'lasso' : peutLEcraser(jeu) ? 'écrasement' : 'coup')

function peutLeJeter(jeu: Jeu): boolean {
  const { corps, terrain } = jeu
  const { combat } = jeu.pouvoirs
  if (combat.style !== 'normale' || veutLaFlaque(jeu) || !corps.auSol || !corps.peutSeRelever(terrain) || !combat.enchainement.fouetPret) return false
  const cible = combat.viser(jeu)
  if (!cible || !combat.enchainement.finit(cible, 'normale') || Math.hypot(cible.x - corps.x, cible.z - corps.z) > PRES) return false
  return dansCetteSituation(jeu, cible) === null && unAutre(jeu, cible) !== null && laPlaceDeTourner(jeu)
}

/** Celui sur qui le jeter : le plus proche, sans rien entre eux. */
function unAutre(jeu: Jeu, cible: Mannequin): Mannequin | null {
  const { corps, adversaires } = jeu
  let choix: Mannequin | null = null
  let loin = LOIN
  for (const mannequin of adversaires.mannequins) {
    const distance = Math.hypot(mannequin.x - corps.x, mannequin.z - corps.z)
    if (mannequin === cible || !mannequin.surSesPieds || distance < PRES || distance >= loin || Math.abs(mannequin.y - corps.y) > 1 || !libre(jeu, mannequin)) continue
    choix = mannequin
    loin = distance
  }
  return choix
}

function laPlaceDeTourner({ corps, terrain }: Jeu): boolean {
  for (let n = 0; n < 8; n++) {
    const angle = (n * Math.PI) / 4
    if (terrain.rayon(corps.x, corps.y + POITRINE, corps.z, Math.sin(angle), 0, Math.cos(angle), TOUR)) return false
  }
  return true
}

/** Au bout de l'encre, il tourne un peu en retard sur les mains du perso. */
function emporter(jeu: Jeu, cible: Mannequin, dt: number): void {
  const { corps } = jeu
  const { combat: { frappe: { place }, tour } } = jeu.pouvoirs
  tour.angle += (Math.max(0, angleDesMains(place)) - tour.angle) * (1 - Math.exp(-SUIT * dt))
  const part = palier(DECOLLE, TENDU, place)
  const loin = melanger(tour.loin, LASSO.distance, part)
  const angle = corps.cap + tour.angle
  const haut = HAUT * part * (1 - 0.6 * palier(0.55, LASSO.touche, place))
  if (place > DECOLLE) cible.porter(corps.x + Math.sin(angle) * loin, corps.y + haut, corps.z + Math.cos(angle) * loin, dt)
  cible.cap = angle + Math.PI
  enrouler(jeu, cible)
}

function angleDesMains(place: number): number {
  const suivant = Math.max(1, MAINS.findIndex(([part]) => part >= place))
  const [[avant, de], [apres, vers]] = [MAINS[suivant - 1]!, MAINS[suivant]!]
  return (melanger(de, vers, Math.min(1, (place - avant) / (apres - avant))) * Math.PI) / 180
}

function jeter(jeu: Jeu, cible: Mannequin): void {
  const { combat } = jeu.pouvoirs
  const autre = combat.tour.autre!
  const [ex, ez] = [autre.x - cible.x, autre.z - cible.z]
  const loin = Math.hypot(ex, ez) || 1
  const temps = loin / FILE
  cible.vise = false
  cible.cap = Math.atan2(-ex, -ez)
  cible.lancer((ex / loin) * FILE, (POIDS * temps) / 2 + (autre.y + ARRIVE - cible.y) / temps, (ez / loin) * FILE)
  combat.frappe.touche = true
  lacher(jeu)
  jeu.rendreLesSauts()
}

function lacher(jeu: Jeu): void {
  jeu.pouvoirs.combat.prise = null
  jeu.signaler({ nom: 'fouet', genre: 'lâchée' })
}

function enrouler({ corps, pouvoirs: { fouet } }: Jeu, { x, y, z }: Mannequin): void {
  const loin = Math.hypot(corps.x - x, corps.z - z) || 1
  Object.assign(fouet, { x, y: y + POITRINE, z, nx: (corps.x - x) / loin, nz: (corps.z - z) / loin, coup: 1 })
}
