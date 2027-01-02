import { borner } from '../../../../commun/maths'
import type { Mannequin } from '../../../../simulation/adversaires/mannequin'
import { MARCHE, RAYON_PIEDS } from '../../../../simulation/corps'
import { seRecevoir } from '../../../../simulation/mouvements/en-lair'
import { suivreLeSol } from '../../../../simulation/mouvements/au-sol'
import type { Jeu } from '../jeu'
import { exploser, renverser } from './choc'
import type { Frappe } from './combat'

/** Il est assez haut pour qu'elle aille le chercher, et ne file pas déjà vers le sol. En mètres et en m/s. */
const [ASSEZ_HAUT, VERS_LE_SOL] = [0.7, -12]
/** Elle suit celui qu'elle travaille là-haut, au plus à cette vitesse, et avec cette vivacité. En m/s. */
const [COLLEE, VIVE] = [4.5, 8]
/** Montée avec lui, elle ne le lâche pas : la même chose, bien plus vive. */
const [MONTE, TOUT_DE_SUITE] = [18, 40]
/** Debout sur lui, elle le touche à cette hauteur quand il est par terre. Elle s'y enfonce sur les derniers mètres. En mètres. */
const [SUR_LUI, S_ENFONCE] = [0.24, 2]
/** Sans personne sous elle, elle tombe à cette vitesse, en m/s. Le sol qui saute sous elle arrête tout ce temps-là, en secondes. */
const [TOMBE, ARRET_AU_SOL] = [17, 0.09]

/** Celui-là se frappe en l'air. `assez` : à cette hauteur au moins, en mètres. */
export function enHaut({ terrain }: Jeu, lui: Mannequin, assez = ASSEZ_HAUT): boolean {
  if (!lui.enLAir || !lui.debout || lui.doitSeRelever || lui.vy < VERS_LE_SOL) return false
  return lui.y - (terrain.sol(lui.x, lui.z, RAYON_PIEDS, lui.y + MARCHE)?.hauteur ?? -Infinity) > assez
}

/** Elle lui descend dessus : son geste attend le sol. */
export const descend = ({ corps }: Jeu, { coup: { enLAir } }: Frappe): boolean => enLAir?.jusquAuSol !== undefined && !corps.auSol

/** Son coup a porté là-haut : elle reste avec lui, descend sur lui jusqu'au sol, ou se laisse renvoyer par son explosion. Rend le mouvement qui suit, s'il y en a un. */
export function rester(jeu: Jeu, frappe: Frappe, dt: number): string | null {
  const { corps, terrain, reglages: { saut } } = jeu
  const { cible, dx, dz, coup: { distance, enLAir } } = frappe
  const { recul, jusquAuSol, dessus, avec } = enLAir!
  if (corps.auSol) {
    corps.filer(corps.direction, 0)
    return suivreLeSol(jeu, dt)
  }
  if (jusquAuSol !== undefined) return descendre(jeu, frappe, dessus, dt)
  let choc: number | null
  if (recul) choc = corps.voler(terrain, saut.chute, saut.chuteMax, dt)
  else {
    const suit = cible?.debout === true
    const loin = cible ? Math.hypot(cible.x - corps.x, cible.z - corps.z) : 0
    corps.filer(Math.atan2(dx, dz), suit ? borner((loin - distance) * VIVE, -COLLEE, COLLEE) : 0)
    corps.vy = suit ? (avec ? borner((cible.y - corps.y) * TOUT_DE_SUITE, -MONTE, MONTE) : borner((cible.y - corps.y) * VIVE, -COLLEE, COLLEE)) : 0
    choc = corps.voler(terrain, 0, Infinity, dt)
    jeu.sommet = corps.y
  }
  return choc === null ? null : seRecevoir(jeu, choc)
}

/** Sur lui, elle tombe avec lui. Au sol, elle s'y pose, et il saute sous eux. */
function descendre(jeu: Jeu, frappe: Frappe, dessus: number, dt: number): null {
  const { corps, terrain, pouvoirs: { reglages } } = jeu
  const { cible, dx, dz, coup: { distance, enLAir, rayon } } = frappe
  const avec = cible?.etat === 'projeté'
  const [x, z] = cible ? [cible.x - dx * distance, cible.z - dz * distance] : [corps.x, corps.z]
  const sol = terrain.sol(x, z, RAYON_PIEDS, corps.y + MARCHE)
  const bas = sol?.hauteur ?? -Infinity
  const but = avec ? cible.y + SUR_LUI + (dessus - SUR_LUI) * borner((cible.y - bas) / S_ENFONCE, 0, 1) : corps.y - TOMBE * dt
  corps.porter(x, Math.max(bas, but), z, dt)
  corps.sortirDesMurs(terrain)
  jeu.sommet = corps.y
  jeu.tempsEnLAir = 0
  if (sol && (avec ? cible.y : corps.y) <= bas + 0.02) {
    corps.prendrePied(sol)
    corps.filer(corps.direction, 0)
    frappe.place = Math.max(frappe.place, enLAir!.jusquAuSol!)
    exploser(jeu, frappe)
    if (rayon) {
      jeu.rendreLesSauts()
      renverser(jeu, frappe, rayon)
      frappe.arret = (ARRET_AU_SOL * reglages.combat.arret) / 100
    }
  }
  return null
}
