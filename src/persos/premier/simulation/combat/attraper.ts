import { angleCourt, borner, melanger, palier } from '../../../../commun/maths'
import { libre } from '../../../../simulation/adversaires/adversaires'
import type { Mannequin } from '../../../../simulation/adversaires/mannequin'
import type { Jeu, Mouvement } from '../jeu'
import { sansFouet } from '../pouvoirs/fouet'
import { auBoutDuFouet } from './coups-au-fouet'
import { frapper } from './lasso'

/** Le fouet atteint le mannequin. En secondes. */
const LANCER = 0.09
/** Pour l'attirer, il prend d'abord appui et tend l'encre : l'autre n'a bougé que de tant de mètres quand part le coup de reins. En secondes. */
const [S_ARME, CEDE] = [0.17, 0.3]
/** Puis l'autre vole jusqu'à lui en ce temps, et tant de plus par mètre. Lourd, il démarre lentement : 1, il partirait tout de suite. */
const [VOLE, PAR_METRE, LOURD] = [0.24, 0.009, 1.2]
/** Il le lâche à cette distance de lui, en mètres. */
const DEVANT = 1.35
/**
 * Le joueur regarde à peu près vers lui : à cet angle près, de côté puis en hauteur, en radians. En plein combat, ou tout près, il n'a plus à viser.
 * Bien plus haut que ses adversaires, il regarde un bord : il veut partir.
 */
const [DE_COTE, AU_COMBAT, EN_HAUTEUR] = [0.4, 1.1, 0.5]
/** Il pousse le manche vers quelqu'un : à cet angle près, c'est lui. */
const IL_POUSSE = 0.7
/** Tout près, c'est à cette distance, en mètres. */
const PRES = 7
/** À quel point la distance compte, face à l'angle. Et celui qui est par terre passe après les autres. */
const [LOINTAIN, COUCHE] = [0.5, 1]
/** Il vise depuis ses yeux, vers la poitrine. */
const [YEUX, POITRINE] = [1.4, 1]
/** Plus bas que ça, en mètres, ses pieds touchent le sol. */
const RAS_DU_SOL = 0.3
/** Le coup de reins, dans leurs deux gestes, « Fouet attire » et « Ramene ». Comme dans animations_fouet.py. */
const COUP_DE_REINS = 0.34
/** Il monte un peu en venant, puis redescend : il pèse. */
const CLOCHE = 0.4
/** Il se tourne vers celui qui le tire, à cette vivacité. */
const FAIT_FACE = 16
/** En l'air, l'autre arrivé, il repart un peu vers le haut, à cette vitesse, en m/s. */
const PORTE = 3.4
/** Pendant ce temps, il ralentit. En l'air, il tombe à peine. Part perdue par seconde. */
const [RETIENT, SUSPEND] = [5, 12]

/** Celui que son fouet ramène ou va chercher, et d'où il l'a arraché. */
export interface Prise {
  readonly cible: Mannequin
  readonly x: number
  readonly y: number
  readonly z: number
  /** Le moment où il s'est mis à tirer. Null : le joueur peut encore lâcher la touche, et y aller lui-même. */
  tire: number | null
  /** Il était sans défense quand il l'a tiré. */
  ouvert?: boolean
}

/** Le mannequin que son fouet attraperait, ou null. En combat, ils passent avant le décor. */
export function chercherQuelquUn(jeu: Jeu): Mannequin | null {
  const { corps, ordres } = jeu
  const vise = ordres.force > 0.2 ? versLui(jeu, Math.atan2(ordres.x, ordres.z), IL_POUSSE) : null
  return vise ?? versLui(jeu, ordres.regard ?? corps.cap, AU_COMBAT)
}

/** Le meilleur dans cette direction. `large` : à quel angle près, en plein combat. */
function versLui(jeu: Jeu, cap: number, large: number): Mannequin | null {
  const { corps, ordres, adversaires } = jeu
  const { reglages } = jeu.pouvoirs
  const portee = reglages.combat.fouet
  let choix: Mannequin | null = null
  let meilleure = Infinity
  for (const mannequin of adversaires.mannequins) {
    if (!mannequin.debout && !mannequin.auTapis) continue
    const [ex, ey, ez] = [mannequin.x - corps.x, mannequin.y + POITRINE - corps.y - YEUX, mannequin.z - corps.z]
    const plat = Math.hypot(ex, ez)
    const loin = Math.hypot(plat, ey)
    if (loin > portee || ordres.hausse - Math.atan2(ey, plat) > EN_HAUTEUR) continue
    const angle = Math.abs(angleCourt(Math.atan2(ex, ez) - cap))
    if (angle > (adversaires.menace.enColere || loin < PRES ? large : DE_COTE)) continue
    const note = angle + (LOINTAIN * loin) / portee + (mannequin.auTapis ? COUCHE : 0)
    if (note >= meilleure || !libre(jeu, mannequin)) continue
    choix = mannequin
    meilleure = note
  }
  return choix
}

/** Il donne un coup qui n'a pas encore porté : le fouet part juste après. S'il retient un coup lourd, il y renonce. */
const attendSonCoup = ({ mouvement, pouvoirs: { combat: { frappe } } }: Jeu): boolean => mouvement === 'coup' && !frappe.retenu && (frappe.arret > 0 || (!frappe.touche && frappe.cible !== null))

/** Pressé pendant un coup, le fouet part dès que ce coup a porté. */
export function garderLeFouet(jeu: Jeu, dt: number): void {
  if (jeu.pouvoirs.fouetDemande > 0 && attendSonCoup(jeu)) jeu.pouvoirs.fouetDemande += dt
}

/**
 * E vers un mannequin : son fouet s'enroule autour de lui. Un simple appui, et le perso se lance au bout de l'encre pour le frapper.
 * Touche gardée, il l'arrache du sol et le ramène à portée de poing.
 */
export const attraper: Mouvement = {
  nom: 'attraper',
  tient: true,
  coupe: true,
  sec: true,

  peutCommencer: (jeu) => jeu.pouvoirs.fouetDemande > 0 && !attendSonCoup(jeu) && jeu.corps.peutSeRelever(jeu.terrain) && chercherQuelquUn(jeu) !== null,

  commencer(jeu) {
    const { adversaires } = jeu
    const { combat, fouet } = jeu.pouvoirs
    const cible = chercherQuelquUn(jeu)!
    combat.prise = { cible, x: cible.x, y: cible.y, z: cible.z, tire: null }
    cible.vise = true
    adversaires.menace.reveiller(jeu)
    // Toujours de la main gauche : la droite frappe, ou tient la lame.
    Object.assign(fouet, sansFouet(), { genre: 'poteau', cote: 1 })
    enrouler(jeu, cible)
    jeu.pouvoirs.fouetDemande = 0
    jeu.verrou = 0
    jeu.signaler({ nom: 'fouet', genre: 'accrochée' })
  },

  finir(jeu) {
    const { terrain } = jeu
    const { combat, reglages } = jeu.pouvoirs
    const { prise } = combat
    if (!prise) return
    prise.cible.vise = false
    // Il part au bout de l'encre : elle tient jusqu'à ce qu'il touche.
    if (combat.riposte) return
    if (prise.tire !== null) prise.cible.poser(terrain, reglages.combat.suspension, prise.ouvert)
    lacher(jeu)
  },

  avancer(jeu, dt) {
    const { corps, terrain, depuisDebut } = jeu
    const { fouet, combat, reglages } = jeu.pouvoirs
    const prise = combat.prise!
    const { cible } = prise
    const [ex, ez] = [prise.x - corps.x, prise.z - corps.z]
    const loin = Math.hypot(ex, ez) || 1
    jeu.tournerVers(ex, ez, dt)
    ralentir(jeu, dt)
    fouet.coup = palier(LANCER * 0.5, LANCER + S_ARME, depuisDebut)
    if (prise.tire === null) {
      enrouler(jeu, cible)
      if (depuisDebut < LANCER) return null
      cible.ligoter(reglages.combat.suspension)
      // Par terre, il ne peut que venir à lui.
      if (!jeu.pouvoirs.gardes.fouet && !cible.auTapis) return yAller(jeu, cible)
      if (depuisDebut < reglages.combat.attirer) return null
      Object.assign(prise, { x: cible.x, y: cible.y, z: cible.z, tire: depuisDebut, ouvert: cible.sansDefense })
    }
    const depuis = depuisDebut - prise.tire!
    const vol = borner((depuis - S_ARME) / (VOLE + PAR_METRE * loin), 0, 1)
    if (vol > 0 && fouet.fait <= COUP_DE_REINS) signaler(jeu, cible, 'arraché')
    fouet.charge = vol > 0 ? 0 : palier(0, S_ARME, depuis)
    fouet.fait = vol > 0 ? melanger(COUP_DE_REINS, 1, vol) : COUP_DE_REINS * Math.min(1, depuis / S_ARME)
    // L'encre se tend et l'ébranle à peine, puis il décolle, et vient de plus en plus vite.
    const ebranle = Math.min(0.5, CEDE / loin) * palier(S_ARME * 0.5, S_ARME, depuis)
    const part = melanger(ebranle, 1, palier(0, 1, vol ** LOURD))
    const [butX, butZ] = [corps.x + (ex / loin) * DEVANT, corps.z + (ez / loin) * DEVANT]
    const haut = Math.max(corps.y, terrain.sol(butX, butZ, 0.2, corps.y + 1)?.hauteur ?? corps.y)
    cible.porter(melanger(prise.x, butX, part), melanger(prise.y, haut, part) + CLOCHE * Math.sin(Math.PI * vol ** LOURD), melanger(prise.z, butZ, part), dt, fouet.fait)
    cible.cap += angleCourt(Math.atan2(-ex, -ez) - cible.cap) * (1 - Math.exp(-FAIT_FACE * dt))
    enrouler(jeu, cible)
    if (vol < 1) return null
    signaler(jeu, cible, 'arrivé')
    // En l'air, l'élan le porte encore un instant à sa hauteur : il peut l'y frapper.
    if (!corps.auSol) corps.vy = Math.max(corps.vy, PORTE)
    // Un coup déjà demandé part aussitôt.
    return combat.demande > 0 ? frapper(jeu) : corps.auSol ? 'course' : 'chute'
  },
}

/** Il se jette sur lui, avec ce qu'il a en main. */
function yAller({ pouvoirs: { combat } }: Jeu, lui: Mannequin): string {
  const { formes } = combat
  combat.attaque = formes.actuelle === 'lame' ? 'arme' : 'rapide'
  combat.riposte = { coup: auBoutDuFouet(lui, combat.style, combat.vols++), lui }
  return 'coup'
}

/** Le coup de reins l'arrache du sol, puis il arrive devant lui. */
function signaler(jeu: Jeu, { x, y, z }: Mannequin, genre: 'arraché' | 'arrivé'): void {
  const { corps, terrain } = jeu
  const loin = Math.hypot(corps.x - x, corps.z - z) || 1
  const auSol = y - (terrain.sol(x, z, 0.2, y + 0.5)?.hauteur ?? -Infinity) < RAS_DU_SOL
  jeu.signaler({ nom: 'attiré', genre, auSol, x, y, z, dx: (corps.x - x) / loin, dz: (corps.z - z) / loin })
}

/** L'encre se décroche. */
export function lacher(jeu: Jeu): void {
  if (!jeu.pouvoirs.combat.prise) return
  jeu.pouvoirs.combat.prise = null
  jeu.signaler({ nom: 'fouet', genre: 'lâchée' })
}

function enrouler({ corps, pouvoirs: { fouet } }: Jeu, { x, y, z }: Mannequin): void {
  const loin = Math.hypot(corps.x - x, corps.z - z) || 1
  Object.assign(fouet, { x, y: y + POITRINE, z, nx: (corps.x - x) / loin, nz: (corps.z - z) / loin })
}

function ralentir({ corps, terrain }: Jeu, dt: number): void {
  const reste = Math.exp(-RETIENT * dt)
  corps.vx *= reste
  corps.vz *= reste
  if (corps.auSol) return void corps.suivreLeSol(terrain, dt)
  corps.vy *= Math.exp(-SUSPEND * dt)
  if (corps.voler(terrain, 0, Infinity, dt) !== null) corps.quitterLeSol()
}
