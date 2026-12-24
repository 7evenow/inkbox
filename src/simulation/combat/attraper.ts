import { angleCourt, melanger, palier } from '../../commun/maths'
import type { Jeu } from '../jeu'
import type { Mouvement } from '../mouvements/contrat'
import { sansFouet } from '../pouvoirs/fouet'
import { libre } from './combat'
import { frapper } from './lasso'
import type { Mannequin } from './mannequin'

/** Le fouet atteint le mannequin, puis le tire jusqu'à lui. En secondes. */
const [LANCER, TIRER] = [0.09, 0.26]
/** Il le lâche à cette distance de lui. Plus près que ça, frapper suffit. */
const [DEVANT, PRES] = [1.35, 2.2]
/** Le joueur le regarde : à cet angle près, en radians, de côté puis en hauteur. */
const [DE_COTE, EN_HAUTEUR] = [0.24, 0.42]
/** Il vise depuis ses yeux, vers la poitrine. */
const [YEUX, POITRINE] = [1.4, 1]
/** Il monte un peu en venant, puis redescend. */
const CLOCHE = 0.5
/** Pendant ce temps, il ralentit. En l'air, il tombe à peine. Part perdue par seconde. */
const [RETIENT, SUSPEND] = [5, 12]

/** Le mannequin que son fouet attraperait, ou null. */
export function chercherQuelquUn(jeu: Jeu): Mannequin | null {
  const { corps, ordres, reglages, combat } = jeu
  const cap = ordres.regard ?? corps.cap
  let choix: Mannequin | null = null
  let meilleur = 1
  for (const mannequin of combat.mannequins) {
    if (!mannequin.debout) continue
    const [ex, ey, ez] = [mannequin.x - corps.x, mannequin.y + POITRINE - corps.y - YEUX, mannequin.z - corps.z]
    const plat = Math.hypot(ex, ez)
    if (plat < PRES || Math.hypot(plat, ey) > reglages.combat.fouet) continue
    const ecart = Math.hypot(angleCourt(Math.atan2(ex, ez) - cap) / DE_COTE, (Math.atan2(ey, plat) - ordres.hausse) / EN_HAUTEUR)
    if (ecart >= meilleur || !libre(jeu, mannequin)) continue
    choix = mannequin
    meilleur = ecart
  }
  return choix
}

/** E en regardant un mannequin : son fouet s'enroule autour de lui, et le ramène à portée de poing. */
export const attraper: Mouvement = {
  nom: 'attraper',
  tient: true,
  coupe: true,
  sec: true,

  peutCommencer: (jeu) => jeu.fouetDemande > 0 && jeu.corps.peutSeRelever(jeu.terrain) && chercherQuelquUn(jeu) !== null,

  commencer(jeu) {
    const { corps, combat, fouet } = jeu
    const cible = chercherQuelquUn(jeu)!
    combat.prise = { cible, x: cible.x, y: cible.y, z: cible.z }
    cible.vise = true
    combat.menace.reveiller(jeu)
    const versLaGauche = (cible.x - corps.x) * Math.cos(corps.cap) - (cible.z - corps.z) * Math.sin(corps.cap)
    Object.assign(fouet, sansFouet(), { genre: 'poteau', cote: versLaGauche > 0 ? 1 : -1 })
    enrouler(jeu, cible)
    jeu.fouetDemande = 0
    jeu.verrou = 0
    jeu.signaler({ nom: 'fouet', genre: 'accrochée' })
  },

  finir(jeu) {
    const { prise } = jeu.combat
    if (!prise) return
    prise.cible.vise = false
    prise.cible.poser(jeu.terrain, jeu.reglages.combat.suspension)
    jeu.combat.prise = null
    jeu.signaler({ nom: 'fouet', genre: 'lâchée' })
  },

  avancer(jeu, dt) {
    const { corps, terrain, fouet, combat } = jeu
    const { cible, x, y, z } = combat.prise!
    const [ex, ez] = [x - corps.x, z - corps.z]
    const loin = Math.hypot(ex, ez) || 1
    jeu.tournerVers(ex, ez, dt)
    ralentir(jeu, dt)
    const part = palier(0, 1, (jeu.depuisDebut - LANCER) / TIRER)
    fouet.coup = palier(LANCER * 0.5, LANCER + TIRER * 0.6, jeu.depuisDebut)
    if (part > 0) {
      const [butX, butZ] = [corps.x + (ex / loin) * DEVANT, corps.z + (ez / loin) * DEVANT]
      const haut = Math.max(corps.y, terrain.sol(butX, butZ, 0.2, corps.y + 1)?.hauteur ?? corps.y)
      cible.porter(melanger(x, butX, part), melanger(y, haut, part) + CLOCHE * Math.sin(Math.PI * part), melanger(z, butZ, part), dt)
    }
    enrouler(jeu, cible)
    if (part < 1) return null
    // Un coup déjà demandé part aussitôt.
    return combat.demande > 0 ? frapper(jeu) : corps.auSol ? 'course' : 'chute'
  },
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
