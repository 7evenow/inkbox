import { angleCourt, borner, enRadians } from '../../../commun/maths'
import { barre } from '../../../simulation/mouvements/barre'
import { seRecevoir } from '../../../simulation/mouvements/en-lair'
import { poteau } from '../../../simulation/mouvements/poteau'
import type { Jeu, Mouvement } from './jeu'
import { POIDS, versOu, viser } from './viser'

/** Ce que lève le regard, elle le monte un peu plus : la caméra ne va pas jusqu'à la verticale. Un regard presque droit compte pour droit. */
const [PLUS_RAIDE, PRESQUE_DROIT] = [1.5, 0.12]
/** Elle ne plonge que si le joueur regarde vraiment vers le bas. */
const VERS_LE_BAS = 0.42
const [PLONGE_AU_PLUS, MONTE_AU_PLUS] = [enRadians(60), enRadians(80)]
/** Contre un mur, elle part presque tout droit vers le haut, s'il pousse vers lui. */
const [CONTRE_LUI, LE_LONG_DU_MUR] = [0.6, enRadians(76)]
/** En l'air, chaque explosion la monte moins que la précédente, mais arrête toujours sa chute. En m/s. */
const REMONTE = 2.5
/** Elle se pose sans perdre plus que ça de son élan, en m/s. */
const ELAN_GARDE = 24
/** Il pousse à l'opposé de sa route : elle y renonce. */
const RENONCE = -0.3
/** Ce qu'elle attrape au passage. */
const PRISES = [barre, poteau]

/** E : une explosion la lance. S'il regarde un toit, elle se pose dessus. Sinon, elle file loin devant. En l'air, elle peut recommencer. */
export const propulsion: Mouvement = {
  nom: 'propulsion',
  coupe: true,
  vol: true,

  peutCommencer: ({ pouvoirs, corps, terrain }) => pouvoirs.propulsionDemandee > 0 && pouvoirs.depuisPropulsion >= pouvoirs.reglages.propulsion.attente && corps.peutSeRelever(terrain),

  commencer(jeu) {
    const { corps, pouvoirs } = jeu
    const avant = corps.vitesse
    const cible = viser(jeu)
    const [angle, vite, haut] = cible ? [Math.atan2(cible.x - corps.x, cible.z - corps.z), cible.vite, cible.haut] : droitDevant(jeu)
    const tour = avant > 2 ? angleCourt(angle - corps.direction) : 0
    if (PRISES.some(({ nom }) => nom === jeu.precedent)) jeu.depuisLacher = 0
    pouvoirs.propulsionDemandee = 0
    pouvoirs.depuisPropulsion = 0
    pouvoirs.neRienCharger()
    pouvoirs.atterrissage = cible
    pouvoirs.elanAvant = Math.min(ELAN_GARDE, avant)
    pouvoirs.tirs++
    // Un autre mur lui sert à nouveau, comme si elle avait touché le sol.
    jeu.murCouru = null
    jeu.verrou = 0
    corps.quitterLeSol()
    corps.cap = angle
    corps.filer(angle, vite)
    corps.vy = haut
    const force = Math.hypot(vite, haut)
    jeu.signaler({ nom: 'explosion', genre: 'propulsion', dx: (Math.sin(angle) * vite) / force, dy: haut / force, dz: (Math.cos(angle) * vite) / force, main: 0, force: 1, tour })
  },

  avancer(jeu, dt) {
    const { corps, ordres, terrain, pouvoirs, reglages } = jeu
    const { atterrissage: cible, elanAvant } = pouvoirs
    // Elle file tout droit un court instant, sans peser : c'est là qu'on sent la poussée.
    const parti = jeu.depuisDebut >= pouvoirs.reglages.propulsion.duree
    if (!parti) jeu.garderLeSaut()
    const { direction } = corps
    const choc = corps.voler(terrain, cible ? POIDS : 0, reglages.saut.chuteMax, dt)
    if (choc !== null) {
      if (cible && ordres.force > 0) corps.filer(direction, Math.max(corps.vitesse, elanAvant))
      return seRecevoir(jeu, choc)
    }
    const prise = PRISES.find((mouvement) => mouvement.peutCommencer(jeu))
    if (prise) return prise.nom
    if (!parti) return null
    // Vers un toit, elle va au bout, sauf s'il demande autre chose ou si un mur l'arrête.
    const ailleurs = ordres.force > 0 && ordres.x * Math.sin(direction) + ordres.z * Math.cos(direction) < RENONCE
    if (cible && !corps.auMur && !ailleurs && !ordres.glisseGarde && jeu.sautDemande <= 0) return null
    return corps.vy > 0 ? 'envol' : 'chute'
  },

  finir({ pouvoirs }) {
    pouvoirs.atterrissage = null
  },
}

/** Aucun toit en vue : là où il pousse, à la hauteur où il regarde. L'angle, la vitesse en avant, et vers le haut. */
function droitDevant(jeu: Jeu): [number, number, number] {
  const { corps, ordres, pouvoirs, terrain } = jeu
  const { vitesse, hauteur, perte } = pouvoirs.reglages.propulsion
  const angle = longerLeMur(jeu, versOu(jeu))
  const hausse = ordres.hausse ?? 0
  const force = Math.max(vitesse, Math.min(vitesse * 1.2, corps.vitesse))
  const reste = corps.auSol ? 1 : (1 - perte / 100) ** pouvoirs.tirs
  const mur = terrain.mur(corps.x, corps.z, 1.1, corps.y + 1, corps.y + 1.6, (_, nx, nz) => Math.sin(angle) * nx + Math.cos(angle) * nz < -CONTRE_LUI)
  if (mur) return [angle, Math.cos(LE_LONG_DU_MUR) * force, Math.max(REMONTE, Math.sin(LE_LONG_DU_MUR) * force * 0.8 * reste)]
  if (hausse < -VERS_LE_BAS && !corps.auSol) {
    const pente = Math.min(PLONGE_AU_PLUS, (-hausse - VERS_LE_BAS) * PLUS_RAIDE + 0.15)
    return [angle, Math.cos(pente) * force, -Math.sin(pente) * force]
  }
  const pente = borner((hausse - PRESQUE_DROIT) * PLUS_RAIDE, 0, MONTE_AU_PLUS)
  return [angle, Math.cos(pente) * force, Math.max(REMONTE, Math.max(hauteur, Math.sin(pente) * force * 0.85) * reste)]
}

/** Quand elle court sur un mur, elle file le long. Droit dans le mur, elle s'en écarte. */
function longerLeMur({ appui, precedent }: Jeu, angle: number): number {
  if (precedent !== 'course murale' && precedent !== 'charge murale') return angle
  const versLui = -(Math.sin(angle) * appui.nx + Math.cos(angle) * appui.nz)
  if (versLui <= 0) return angle
  const [x, z] = [Math.sin(angle) + appui.nx * versLui, Math.cos(angle) + appui.nz * versLui]
  return Math.hypot(x, z) < 0.3 ? Math.atan2(appui.nx, appui.nz) : Math.atan2(x, z)
}
