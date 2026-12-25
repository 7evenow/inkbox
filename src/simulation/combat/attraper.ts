import { angleCourt, melanger, palier } from '../../commun/maths'
import type { Jeu } from '../jeu'
import type { Mouvement } from '../mouvements/contrat'
import { sansFouet } from '../pouvoirs/fouet'
import { libre } from './combat'
import { auBoutDuFouet } from './coups-au-fouet'
import { frapper } from './lasso'
import type { Mannequin } from './mannequin'

/** Le fouet atteint le mannequin, puis le tire jusqu'à lui. En secondes. */
const [LANCER, TIRER] = [0.09, 0.26]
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
/** Il monte un peu en venant, puis redescend. */
const CLOCHE = 0.5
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
  const { corps, ordres, reglages, combat } = jeu
  const portee = reglages.combat.fouet
  let choix: Mannequin | null = null
  let meilleure = Infinity
  for (const mannequin of combat.mannequins) {
    if (!mannequin.debout && !mannequin.auTapis) continue
    const [ex, ey, ez] = [mannequin.x - corps.x, mannequin.y + POITRINE - corps.y - YEUX, mannequin.z - corps.z]
    const plat = Math.hypot(ex, ez)
    const loin = Math.hypot(plat, ey)
    if (loin > portee || ordres.hausse - Math.atan2(ey, plat) > EN_HAUTEUR) continue
    const angle = Math.abs(angleCourt(Math.atan2(ex, ez) - cap))
    if (angle > (combat.menace.enColere || loin < PRES ? large : DE_COTE)) continue
    const note = angle + (LOINTAIN * loin) / portee + (mannequin.auTapis ? COUCHE : 0)
    if (note >= meilleure || !libre(jeu, mannequin)) continue
    choix = mannequin
    meilleure = note
  }
  return choix
}

/** Il donne un coup qui n'a pas encore porté : le fouet part juste après. S'il retient un coup lourd, il y renonce. */
const attendSonCoup = ({ mouvement, combat: { frappe } }: Jeu): boolean => mouvement === 'coup' && !frappe.retenu && (frappe.arret > 0 || (!frappe.touche && frappe.cible !== null))

/** Pressé pendant un coup, le fouet part dès que ce coup a porté. */
export function garderLeFouet(jeu: Jeu, dt: number): void {
  if (jeu.fouetDemande > 0 && attendSonCoup(jeu)) jeu.fouetDemande += dt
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

  peutCommencer: (jeu) => jeu.fouetDemande > 0 && !attendSonCoup(jeu) && jeu.corps.peutSeRelever(jeu.terrain) && chercherQuelquUn(jeu) !== null,

  commencer(jeu) {
    const { combat, fouet } = jeu
    const cible = chercherQuelquUn(jeu)!
    combat.prise = { cible, x: cible.x, y: cible.y, z: cible.z, tire: null }
    cible.vise = true
    combat.menace.reveiller(jeu)
    // Toujours de la main gauche : la droite frappe, ou tient la lame.
    Object.assign(fouet, sansFouet(), { genre: 'poteau', cote: 1 })
    enrouler(jeu, cible)
    jeu.fouetDemande = 0
    jeu.verrou = 0
    jeu.signaler({ nom: 'fouet', genre: 'accrochée' })
  },

  finir(jeu) {
    const { combat, terrain, reglages } = jeu
    const { prise } = combat
    if (!prise) return
    prise.cible.vise = false
    // Il part au bout de l'encre : elle tient jusqu'à ce qu'il touche.
    if (combat.riposte) return
    if (prise.tire !== null) prise.cible.poser(terrain, reglages.combat.suspension, prise.ouvert)
    lacher(jeu)
  },

  avancer(jeu, dt) {
    const { corps, terrain, fouet, combat, reglages, depuisDebut } = jeu
    const prise = combat.prise!
    const { cible } = prise
    const [ex, ez] = [prise.x - corps.x, prise.z - corps.z]
    const loin = Math.hypot(ex, ez) || 1
    jeu.tournerVers(ex, ez, dt)
    ralentir(jeu, dt)
    fouet.coup = palier(LANCER * 0.5, LANCER + TIRER * 0.6, depuisDebut)
    if (prise.tire === null) {
      enrouler(jeu, cible)
      if (depuisDebut < LANCER) return null
      cible.ligoter(reglages.combat.suspension)
      // Par terre, il ne peut que venir à lui.
      if (!jeu.ordres.fouetGarde && !cible.auTapis) return yAller(jeu, cible)
      if (depuisDebut < reglages.combat.attirer) return null
      Object.assign(prise, { x: cible.x, y: cible.y, z: cible.z, tire: depuisDebut, ouvert: cible.sansDefense })
    }
    const part = palier(0, 1, (depuisDebut - prise.tire!) / TIRER)
    const [butX, butZ] = [corps.x + (ex / loin) * DEVANT, corps.z + (ez / loin) * DEVANT]
    const haut = Math.max(corps.y, terrain.sol(butX, butZ, 0.2, corps.y + 1)?.hauteur ?? corps.y)
    cible.porter(melanger(prise.x, butX, part), melanger(prise.y, haut, part) + CLOCHE * Math.sin(Math.PI * part), melanger(prise.z, butZ, part), dt)
    enrouler(jeu, cible)
    if (part < 1) return null
    // Un coup déjà demandé part aussitôt.
    return combat.demande > 0 ? frapper(jeu) : corps.auSol ? 'course' : 'chute'
  },
}

/** Il se jette sur lui, avec ce qu'il a en main. */
function yAller({ combat }: Jeu, lui: Mannequin): string {
  const { formes } = combat
  combat.attaque = formes.actuelle === 'lame' ? 'arme' : 'rapide'
  combat.riposte = { coup: auBoutDuFouet(lui, combat.style, combat.vols++), lui }
  return 'coup'
}

/** L'encre se décroche. */
export function lacher(jeu: Jeu): void {
  if (!jeu.combat.prise) return
  jeu.combat.prise = null
  jeu.signaler({ nom: 'fouet', genre: 'lâchée' })
}

function enrouler({ fouet, corps }: Jeu, { x, y, z }: Mannequin): void {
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
