import { borner, enRadians } from '../../../commun/maths'
import { barre } from '../../../simulation/mouvements/barre'
import { seRecevoir } from '../../../simulation/mouvements/en-lair'
import { poteau } from '../../../simulation/mouvements/poteau'
import { chercherUnBord } from './bord'
import type { Jeu, Mouvement } from './jeu'

/** Ce que lève le regard, elle le monte un peu plus : la caméra ne va pas jusqu'à la verticale. Un regard presque droit compte pour droit. */
const [PLUS_RAIDE, PRESQUE_DROIT] = [1.5, 0.12]
/** Elle ne plonge que si le joueur regarde vraiment vers le bas. */
const VERS_LE_BAS = 0.42
const [PLONGE_AU_PLUS, MONTE_AU_PLUS] = [enRadians(60), enRadians(80)]
/** Contre un mur, elle part presque tout droit vers le haut, s'il pousse vers lui. */
const [CONTRE_LUI, LE_LONG_DU_MUR] = [0.6, enRadians(76)]
/** Elle arrête toujours sa chute. En m/s. */
const REMONTE = 2.5
/** Ce qu'elle attrape au passage. */
const PRISES = [barre, poteau]

/** E sans aucun bord en vue : une explosion la relance là où il pousse. Elle n'en a qu'une, tant qu'elle n'a rien touché. */
export const propulsion: Mouvement = {
  nom: 'propulsion',
  coupe: true,
  vol: true,

  // Face à un boss, pas d'explosion sans but : R1 la mène à lui, ou sur une voiture.
  peutCommencer: (jeu) => jeu.boss === null && jeu.pouvoirs.boosts > 0 && jeu.pouvoirs.peutExploser(jeu) && chercherUnBord(jeu) === null,

  commencer(jeu) {
    const { pouvoirs } = jeu
    if (PRISES.some(({ nom }) => nom === jeu.precedent)) jeu.depuisLacher = 0
    const { arrachement } = pouvoirs
    pouvoirs.arrachement = null
    // S'arracher à l'encre ne lui coûte pas son explosion.
    if (arrachement !== null) return pouvoirs.exploser(jeu, arrachement, 9, 6)
    const [angle, vite, haut] = droitDevant(jeu)
    pouvoirs.exploser(jeu, angle, vite, haut, 'propulsion', undefined, pouvoirs.reglages.propulsion.appui, pouvoirs.garde(jeu, Math.sin(angle) * vite, haut, Math.cos(angle) * vite))
    pouvoirs.boosts--
  },

  avancer(jeu, dt) {
    const { corps, terrain, pouvoirs, reglages } = jeu
    if (pouvoirs.seRamasserEnVol(jeu, dt)) {
      jeu.garderLeSaut()
      return null
    }
    // Elle file tout droit un court instant, sans peser : c'est là qu'on sent la poussée.
    const { duree, appui } = pouvoirs.reglages.propulsion
    const parti = jeu.depuisDebut >= duree + appui
    if (!parti) jeu.garderLeSaut()
    const choc = corps.voler(terrain, 0, reglages.saut.chuteMax, dt)
    if (choc !== null) return seRecevoir(jeu, choc)
    const prise = PRISES.find((mouvement) => mouvement.peutCommencer(jeu))
    if (prise) return prise.nom
    if (!parti) return null
    if (corps.vy > 0) return 'envol'
    if (jeu.ordres.hausse < -VERS_LE_BAS) pouvoirs.chuteLibre.plonger()
    return 'chute'
  },

  finir({ pouvoirs }) {
    pouvoirs.frappe = null
  },
}

/** Là où il pousse, à la hauteur où il regarde. L'angle, la vitesse en avant, et vers le haut. */
function droitDevant(jeu: Jeu): [number, number, number] {
  const { corps, ordres, pouvoirs, terrain } = jeu
  const { vitesse, hauteur } = pouvoirs.reglages.propulsion
  const angle = longerLeMur(jeu, ordres.force > 0 ? Math.atan2(ordres.x, ordres.z) : (ordres.regard ?? corps.cap))
  const hausse = ordres.hausse ?? 0
  const force = Math.max(vitesse, Math.min(vitesse * 1.2, corps.vitesse))
  const mur = terrain.mur(corps.x, corps.z, 1.1, corps.y + 1, corps.y + 1.6, (_, nx, nz) => Math.sin(angle) * nx + Math.cos(angle) * nz < -CONTRE_LUI)
  if (mur) return [angle, Math.cos(LE_LONG_DU_MUR) * force, Math.max(REMONTE, Math.sin(LE_LONG_DU_MUR) * force * 0.8)]
  if (hausse < -VERS_LE_BAS && !corps.auSol) {
    const pente = Math.min(PLONGE_AU_PLUS, (-hausse - VERS_LE_BAS) * PLUS_RAIDE + 0.15)
    return [angle, Math.cos(pente) * force, -Math.sin(pente) * force]
  }
  const pente = borner((hausse - PRESQUE_DROIT) * PLUS_RAIDE, 0, MONTE_AU_PLUS)
  return [angle, Math.cos(pente) * force, Math.max(hauteur, Math.sin(pente) * force * 0.85)]
}

/** Quand elle court sur un mur, elle file le long. Droit dans le mur, elle s'en écarte. */
function longerLeMur({ appui, precedent }: Jeu, angle: number): number {
  if (precedent !== 'course murale' && precedent !== 'charge murale') return angle
  const versLui = -(Math.sin(angle) * appui.nx + Math.cos(angle) * appui.nz)
  if (versLui <= 0) return angle
  const [x, z] = [Math.sin(angle) + appui.nx * versLui, Math.cos(angle) + appui.nz * versLui]
  return Math.hypot(x, z) < 0.3 ? Math.atan2(appui.nx, appui.nz) : Math.atan2(x, z)
}
