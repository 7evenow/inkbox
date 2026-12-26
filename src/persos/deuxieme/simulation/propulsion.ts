import { angleCourt, borner, enRadians } from '../../../commun/maths'
import { barre } from '../../../simulation/mouvements/barre'
import { seRecevoir } from '../../../simulation/mouvements/en-lair'
import { poteau } from '../../../simulation/mouvements/poteau'
import type { Jeu, Mouvement } from './jeu'

/** Regard droit devant, elle part quand même un peu vers le haut : du sol, et en l'air. En radians. */
const [DU_SOL, EN_LAIR] = [0.26, 0.16]
/** Elle ne plonge que si le joueur regarde vraiment vers le bas. */
const VERS_LE_BAS = 0.42
/** Ce que lève le regard, elle le monte un peu plus : la caméra ne va pas jusqu'à la verticale. */
const PLUS_RAIDE = 1.5
const [PLONGE_AU_PLUS, MONTE_AU_PLUS] = [enRadians(60), enRadians(78)]
/** Ce qu'elle attrape au passage. */
const PRISES = [barre, poteau]

/** E : une explosion dans ses paumes la lance là où regarde le joueur. En l'air, une autre change sa route d'un coup. */
export const propulsion: Mouvement = {
  nom: 'propulsion',
  coupe: true,
  vol: true,

  peutCommencer: ({ pouvoirs, corps, terrain }) =>
    pouvoirs.propulsionDemandee > 0 && pouvoirs.explosions >= 1 && pouvoirs.depuisPropulsion >= pouvoirs.reglages.propulsion.attente && corps.peutSeRelever(terrain),

  commencer(jeu) {
    const { corps, pouvoirs } = jeu
    const { vitesse, hauteur } = pouvoirs.reglages.propulsion
    const [dx, dz] = direction(jeu)
    const pente = penteVoulue(jeu)
    const tour = corps.vitesse > 2 ? angleCourt(Math.atan2(dx, dz) - corps.direction) : 0
    if (PRISES.some(({ nom }) => nom === jeu.precedent)) jeu.depuisLacher = 0
    pouvoirs.propulsionDemandee = 0
    pouvoirs.explosions--
    pouvoirs.depuisPropulsion = 0
    pouvoirs.neRienCharger()
    // Un autre mur lui sert à nouveau, comme si elle avait touché le sol. Pas pour grimper sans fin au même.
    jeu.murCouru = null
    jeu.verrou = 0
    corps.quitterLeSol()
    corps.cap = Math.atan2(dx, dz)
    corps.filer(corps.cap, Math.cos(pente) * vitesse)
    corps.vy = Math.min(hauteur, Math.sin(pente) * vitesse)
    jeu.signaler({ nom: 'explosion', genre: 'propulsion', dx: dx * Math.cos(pente), dy: Math.sin(pente), dz: dz * Math.cos(pente), main: 0, force: 1, tour })
  },

  // Elle file tout droit un court instant, sans peser : c'est là qu'on sent la poussée.
  avancer(jeu, dt) {
    const { corps, terrain, pouvoirs, reglages } = jeu
    jeu.garderLeSaut()
    const { vy } = corps
    const choc = corps.voler(terrain, 0, reglages.saut.chuteMax, dt)
    if (choc !== null) return seRecevoir(jeu, choc)
    const prise = PRISES.find((mouvement) => mouvement.peutCommencer(jeu))
    if (prise) return prise.nom
    if (jeu.depuisDebut < pouvoirs.reglages.propulsion.duree) return null
    return vy > 0 ? 'envol' : 'chute'
  },
}

/** Là où il pousse, sinon là où il regarde. Contre un mur, elle le longe. */
function direction({ corps, ordres, appui, precedent }: Jeu): [number, number] {
  const regard = ordres.regard ?? corps.cap
  let [x, z] = ordres.force > 0 ? [ordres.x, ordres.z] : [Math.sin(regard), Math.cos(regard)]
  const versLeMur = -(x * appui.nx + z * appui.nz)
  if ((precedent === 'course murale' || precedent === 'charge murale') && versLeMur > 0) {
    x += appui.nx * versLeMur
    z += appui.nz * versLeMur
    const longueur = Math.hypot(x, z)
    // Droit dans le mur : elle s'en écarte.
    if (longueur < 0.1) return [appui.nx, appui.nz]
    return [x / longueur, z / longueur]
  }
  return [x, z]
}

function penteVoulue({ corps, ordres: { hausse } }: Jeu): number {
  if (hausse < -VERS_LE_BAS && !corps.auSol) return -Math.min(PLONGE_AU_PLUS, (-hausse - VERS_LE_BAS) * PLUS_RAIDE + 0.15)
  return borner(Math.max(0, hausse) * PLUS_RAIDE + (corps.auSol ? DU_SOL : EN_LAIR), 0, MONTE_AU_PLUS)
}
