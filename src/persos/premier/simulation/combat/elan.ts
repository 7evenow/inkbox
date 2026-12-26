import { angleCourt, approcher } from '../../../../commun/maths'
import { libre } from '../../../../simulation/adversaires/adversaires'
import type { Mannequin } from '../../../../simulation/adversaires/mannequin'
import { MARCHE, RAYON_PIEDS } from '../../../../simulation/corps'
import type { Jeu } from '../jeu'
import type { Coup } from './coups'
import { CHUTES, DU_MUR, EN_ENCRE, EN_GLISSANT, pourDeBon } from './coups-elances'

/** Les mouvements d'où il s'élance, et jusqu'où il va chercher quelqu'un, en mètres. */
const SUR_UN_MUR = ['course murale', 'grimpe', 'contre le mur', 'mur d’encre', 'suspendu', 'gouttière']
const [LOIN_DU_MUR, LOIN_EN_GLISSANT, LOIN_EN_ENCRE] = [14, 7, 12]
/** Libre en l'air, ou emporté par un pouvoir : de là, il peut se laisser tomber. */
const EN_VOL = ['saut', 'second saut', 'chute', 'envol', 'planer', 'dash', 'fouet', 'catapulte', 'propulsion', 'fusée']
/** Il est au moins à cette hauteur, ne monte plus à cette vitesse, et trouve un sol avant cette profondeur : il peut plonger. */
const [ASSEZ_HAUT, MONTE_ENCORE, SANS_FOND] = [2.4, 2.5, 60]
/** Tombé d'aussi haut, il les achève. En mètres. */
const TRES_HAUT = 7
/** En plongeant, il rejoint quelqu'un à cette distance, plus cette part de sa hauteur, et au plus à celle-ci. */
const [A_COTE, PAR_METRE, AU_PLUS] = [2.5, 0.8, 10]
/** Celui qui est presque à sa hauteur, il le frappe comme d'habitude. */
const A_SA_HAUTEUR = 1.6
/** Un mètre de plus compte autant que cet angle, en radians. */
const DE_TRAVERS = 3
/** Il s'arme en l'air pendant ce temps, à peine porté, puis fond sur le sol à cette vitesse. Son geste en est à cette part de sa préparation. */
const [S_ARME, FREINE, FOND, ARME] = [0.15, 14, 32, 0.55]
/** Le choc emporte tout le monde jusqu'à cette distance en plus par mètre de chute, au plus à celle-ci. */
const [PLUS_LARGE, LARGE] = [0.16, 4.4]

/** Un coup élancé, et sur qui. Sans personne, il plonge sur le sol. */
export interface Elan {
  coup: Coup
  lui: Mannequin | null
}

/** Le coup que son mouvement `depuis` lui donne, s'il y en a un. À l'arme, il n'y a que la chute. */
export function elan(jeu: Jeu, depuis = jeu.mouvement): Elan | null {
  if (jeu.pouvoirs.combat.style === 'normale') {
    const trouve = SUR_UN_MUR.includes(depuis)
      ? sur(jeu, DU_MUR, LOIN_DU_MUR, Infinity)
      : depuis === 'glissade'
        ? sur(jeu, EN_GLISSANT, LOIN_EN_GLISSANT, 1)
        : depuis === 'course d’encre'
          ? sur(jeu, EN_ENCRE, LOIN_EN_ENCRE, 1.5)
          : null
    if (trouve) return trouve
  }
  return EN_VOL.includes(depuis) ? enChute(jeu) : null
}

/** Quelqu'un à portée de cet élan-là. `ecart` : pas plus haut ni plus bas que ça. */
function sur(jeu: Jeu, choisi: Coup, portee: number, ecart: number): Elan | null {
  const lui = chercher(jeu, portee, ecart)
  return lui && { lui, coup: lui.sansDefense ? pourDeBon(choisi) : choisi }
}

/** Le plus proche, plutôt là où il va. Sur un mur, il lui tourne le dos : la direction compte à peine. */
function chercher(jeu: Jeu, portee: number, ecart: number): Mannequin | null {
  const { corps, ordres, adversaires } = jeu
  const vers = ordres.force > 0.2 ? Math.atan2(ordres.x, ordres.z) : corps.cap
  const travers = ecart === Infinity ? 0 : DE_TRAVERS
  let choix: Mannequin | null = null
  let meilleure = Infinity
  for (const lui of adversaires.mannequins) {
    const [ex, ey, ez] = [lui.x - corps.x, lui.y - corps.y, lui.z - corps.z]
    if (!lui.surSesPieds || Math.hypot(ex, ey, ez) > portee || Math.abs(ey) > ecart) continue
    const angle = Math.abs(angleCourt(Math.atan2(ex, ez) - vers))
    if (travers > 0 && angle > 1) continue
    const note = Math.hypot(ex, ey, ez) + angle * travers
    if (note >= meilleure || !libre(jeu, lui)) continue
    choix = lui
    meilleure = note
  }
  return choix
}

/** En l'air, assez haut : il se laisse tomber de tout son poids. */
function enChute(jeu: Jeu): Elan | null {
  const { corps } = jeu
  const { combat } = jeu.pouvoirs
  if (corps.auSol || corps.vy > MONTE_ENCORE) return null
  const haut = jeu.hauteurDuSol()
  if (haut < ASSEZ_HAUT || haut > SANS_FOND) return null
  const devant = combat.viser(jeu)
  if (devant && (devant.enLAir || devant.y > corps.y - A_SA_HAUTEUR)) return null
  const choisi = CHUTES[combat.style]
  const rayon = Math.min(LARGE, choisi.zone!.rayon + haut * PLUS_LARGE)
  const large = { ...choisi, zone: { ...choisi.zone!, rayon } }
  return { coup: haut >= TRES_HAUT ? pourDeBon(large) : large, lui: dessous(jeu) }
}

/** Celui sur qui il peut tomber. */
function dessous(jeu: Jeu): Mannequin | null {
  const { corps, ordres, adversaires } = jeu
  const vers = ordres.force > 0.2 ? Math.atan2(ordres.x, ordres.z) : corps.direction
  let choix: Mannequin | null = null
  let meilleure = Infinity
  for (const lui of adversaires.mannequins) {
    const [ex, ez, bas] = [lui.x - corps.x, lui.z - corps.z, corps.y - lui.y]
    const loin = Math.hypot(ex, ez)
    if (!lui.surSesPieds || bas < A_SA_HAUTEUR || bas > SANS_FOND || loin > Math.min(AU_PLUS, A_COTE + bas * PAR_METRE)) continue
    const note = loin + Math.abs(angleCourt(Math.atan2(ex, ez) - vers)) * Math.min(1, loin / 2)
    if (note >= meilleure || !libre(jeu, lui)) continue
    choix = lui
    meilleure = note
  }
  return choix
}

/** Il s'arme, puis fond sur le sol, vers celui qu'il vise. Vrai quand il y est. */
export function plonger(jeu: Jeu, dt: number): boolean {
  const { corps, terrain } = jeu
  const { combat: { frappe } } = jeu.pouvoirs
  const { coup: { duree, touche }, cible, distance } = frappe
  const arme = touche * ARME
  if (frappe.place < arme) {
    frappe.place = Math.min(arme, frappe.place + (arme * dt) / S_ARME)
    corps.filer(corps.direction, approcher(corps.vitesse, 0, FREINE * dt))
    corps.vy = approcher(corps.vy, 0, FREINE * 4 * dt)
    return corps.voler(terrain, 0, Infinity, dt) !== null
  }
  if (cible) {
    const [ex, ez] = [cible.x - frappe.dx * distance - corps.x, cible.z - frappe.dz * distance - corps.z]
    const reste = Math.max(dt, (corps.y - cible.y) / FOND)
    corps.vx = ex / reste
    corps.vz = ez / reste
  } else corps.filer(corps.direction, approcher(corps.vitesse, 0, FREINE * dt))
  corps.vy = -FOND
  // Son bras ne part qu'au dernier instant, à sa vraie vitesse : avant, il reste armé.
  const bas = terrain.sol(corps.x, corps.z, RAYON_PIEDS, corps.y + MARCHE)?.hauteur ?? -Infinity
  frappe.place = Math.max(frappe.place, Math.min(touche, touche - (corps.y - bas) / FOND / duree))
  return corps.voler(terrain, 0, Infinity, dt) !== null
}

/** Il touche le sol : le plus proche prend le coup, les autres le souffle. */
export function ecraserLeSol(jeu: Jeu): void {
  const { corps, adversaires: { mannequins } } = jeu
  const { combat: { frappe } } = jeu.pouvoirs
  const { rayon } = frappe.coup.zone!
  if (frappe.cible) frappe.cible.vise = false
  frappe.cible = null
  let pres = rayon
  for (const lui of mannequins) {
    const loin = Math.hypot(lui.x - corps.x, lui.z - corps.z)
    if (!lui.surSesPieds || Math.abs(lui.y - corps.y) > 1 || loin >= pres || !libre(jeu, lui)) continue
    frappe.cible = lui
    pres = loin
  }
  const lui = frappe.cible
  if (lui) {
    if (lui.sansDefense) frappe.coup = pourDeBon(frappe.coup)
    lui.vise = true
    frappe.distance = pres
    if (pres > 0.05) Object.assign(frappe, { dx: (lui.x - corps.x) / pres, dz: (lui.z - corps.z) / pres })
  } else {
    corps.filer(corps.direction, 0)
    jeu.sommet = corps.y
    jeu.tempsEnLAir = 0
    jeu.rendreLesSauts()
  }
  jeu.signaler({ nom: 'sol écrasé', coup: frappe.coup.nom, x: corps.x, y: corps.y, z: corps.z, rayon })
}
