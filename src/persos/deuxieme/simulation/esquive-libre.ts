import { angleCourt } from '../../../commun/maths'
import { BAISSE, MARCHE, RAYON } from '../../../simulation/corps'
import { suivreLeSol } from '../../../simulation/mouvements/au-sol'
import { seRecevoir } from '../../../simulation/mouvements/en-lair'
import { VITESSE_DE_GLISSE } from '../../../simulation/mouvements/glissade'
import { bond } from './combat/bond'
import { deCote, EN_ARRIERE, EN_AVANT, type GesteDEsquive } from './combat/gestes-d-esquive'
import { versUnBord } from './elan'
import type { Jeu, Mouvement } from './jeu'
import { propulsion } from './propulsion'

/** D'où elle peut esquiver sans personne devant elle : en courant, en chargeant, ou libre en l'air. Accrochée quelque part, la même touche la fait lâcher. */
const DEPUIS = ['course', 'demi-tour', 'roulade', 'accroupi', 'glissade', 'charge', 'saut', 'second saut', 'envol', 'chute', 'arc', 'rebond', 'vol', 'super saut', 'saut lâché', 'esquive libre']
/** Il pousse devant elle à cet angle près. Au-delà du second, elle part à reculons. En radians. */
const [DEVANT, DERRIERE] = [0.75, 2.35]
/** En l'air, elle part plus loin de cette part, et encore de celle-ci par m/s. */
const [EN_L_AIR, LANCEE] = [1.35, 0.012]
/** Ce qui lui reste de son élan, s'il allait dans l'autre sens, et de côté au sol. */
const [RETENUE, DE_TRAVERS] = [0.35, 0.4]
/** L'explosion la porte : elle tombe de cette part de son poids. Pas si elle vient déjà d'esquiver, il y a moins de ce temps-là, en secondes. */
const [PORTE, ENCHAINE] = [0.4, 0.8]
/** Sa sortie garde sa direction si le joueur pousse à moins de cet angle, en radians. */
const SUR_SA_LANCEE = 1.2
/** La force de ce qui la jette. La vivacité avec laquelle elle retrouve son cap. S'il pousse, la course repart d'ici. */
const [FORCE, SE_TOURNE, REPART] = [0.6, 16, 0.8]
/** L'explosion donne toute sa poussée à ce moment de son geste : presque aussitôt, mais sans secousse. Et elle ne l'emmène pas plus vite que ça, en m/s. */
const [CULMINE, AU_PLUS_VITE] = [0.14, 48]
/** Elle cherche un passage bas jusque-là, et plus loin d'autant de secondes de sa course. Tous les tant. En mètres. */
const [VOIT, DE_COURSE, PAS_A_PAS] = [3.5, 0.4, 0.25]
/** Ce qui l'emmène ailleurs dès qu'elle a esquivé. */
const RELANCES: readonly Mouvement[] = [bond, versUnBord, propulsion]

/** Une esquive sans adversaire à quitter des yeux. */
export interface EsquiveLibre {
  readonly geste: GesteDEsquive
  readonly aDroite: boolean
  /** Sa route, de longueur 1, et jusqu'où l'explosion la pousse, en mètres. */
  readonly dx: number
  readonly dz: number
  readonly loin: number
  /** Son élan d'avant : elle le retrouve à la fin, sans rien y gagner. En m/s. */
  readonly vx: number
  readonly vz: number
  /** Où elle regarde. */
  readonly cap: number
  readonly legere: boolean
  place: number
}

export const veutEsquiver = (jeu: Jeu): boolean => jeu.glisseDemandee > 0 && jeu.corps.peutSeRelever(jeu.terrain) && !passageBas(jeu)

/** Accrochée quelque part, la touche de l'esquive ne fait que lâcher prise. */
export const lachePrise = (jeu: Jeu): boolean => jeu.tient && !jeu.corps.auSol && jeu.boss === null && jeu.pouvoirs.combat.frappe === null && !DEPUIS.includes(jeu.mouvement)

/** Devant elle, en courant, on ne passe que baissé. */
export function passageBas({ corps, ordres, terrain }: Jeu): boolean {
  if (!corps.auSol || corps.vitesse < VITESSE_DE_GLISSE) return false
  const route = ordres.force > 0 ? Math.atan2(ordres.x, ordres.z) : corps.direction
  const [dx, dz] = [Math.sin(route), Math.cos(route)]
  for (let d = 0; d <= VOIT + DE_COURSE * corps.vitesse; d += PAS_A_PAS) {
    const bouche = (haut: number) => terrain.mur(corps.x + dx * d, corps.z + dz * d, RAYON * 0.8, corps.y + MARCHE, corps.y + haut) !== null
    if (bouche(BAISSE)) return false
    if (bouche(1.7)) return true
  }
  return false
}

/** Ctrl, ou rond, sans personne autour, ou en plein vol : une explosion la jette là où il pousse. Devant, derrière, à gauche ou à droite d'elle. */
export const esquiveLibre: Mouvement = {
  nom: 'esquive libre',
  coupe: true,
  intouchable: true,

  peutCommencer: (jeu) => DEPUIS.includes(jeu.mouvement) && jeu.mouvement !== 'esquive libre' && veutEsquiver(jeu),

  commencer(jeu) {
    const { corps, ordres, pouvoirs } = jeu
    // Il pousse, puis appuie : elle a déjà commencé à se tourner. C'est son cap d'un instant plus tôt qui dit où sont sa gauche et sa droite.
    const { cap } = pouvoirs.capDAvant
    const route = ordres.force > 0.2 ? Math.atan2(ordres.x, ordres.z) : cap + Math.PI
    const angle = angleCourt(route - cap)
    const geste = Math.abs(angle) < DEVANT ? EN_AVANT : Math.abs(angle) > DERRIERE ? EN_ARRIERE : deCote(jeu)
    const [dx, dz] = [Math.sin(route), Math.cos(route)]
    const [long, large] = [corps.vx * dx + corps.vz * dz, corps.vx * dz - corps.vz * dx]
    const [garde, travers] = [long < 0 ? long * RETENUE : long, large * (corps.auSol ? DE_TRAVERS : 1)]
    pouvoirs.libre = {
      geste, aDroite: geste.deCote ? angle < 0 : pouvoirs.combat.aGauche, dx, dz, cap: geste === EN_AVANT ? route : cap, place: 0,
      loin: pouvoirs.reglages.combat.esquive * (corps.auSol ? 1 : EN_L_AIR + LANCEE * corps.vitesse),
      vx: dx * garde + dz * travers, vz: dz * garde - dx * travers,
      legere: pouvoirs.depuisLEsquive > ENCHAINE,
    }
    pouvoirs.depuisLEsquive = 0
    pouvoirs.neRienCharger()
    pouvoirs.elan = pouvoirs.frappe = null
    jeu.glisseDemandee = jeu.verrou = 0
    jeu.signaler({ nom: 'esquive', parfaite: false, x: corps.x, y: corps.y + 1.25, z: corps.z })
    jeu.signaler({ nom: 'explosion', genre: 'esquive', dx, dy: 0, dz, force: FORCE, tour: 0 })
  },

  finir({ pouvoirs }) {
    pouvoirs.libre = null
  },

  avancer(jeu, dt) {
    const { corps, ordres, pouvoirs, reglages } = jeu
    const elle = pouvoirs.libre!
    const { geste, dx, dz, loin, vx, vz } = elle
    const auSol = corps.auSol
    elle.place = Math.min(1, elle.place + dt / geste.duree)
    // L'explosion la jette d'un coup, puis s'épuise.
    const pousse = ((2 * loin) / geste.duree) * Math.min(elle.place / CULMINE, (1 - elle.place) / (1 - CULMINE))
    const [x, z] = [vx + dx * pousse, vz + dz * pousse]
    // Déjà plus rapide que ça, en piqué surtout, elle garde son élan, sans rien y ajouter.
    const permis = Math.max(Math.hypot(vx, vz), Math.sqrt(Math.max(0, AU_PLUS_VITE ** 2 - corps.vy ** 2)))
    const trop = Math.max(1, Math.hypot(x, z) / permis)
    corps.vx = x / trop
    corps.vz = z / trop
    corps.cap += angleCourt(elle.cap - corps.cap) * (1 - Math.exp(-SE_TOURNE * dt))
    if (auSol) {
      const tombe = suivreLeSol(jeu, dt)
      if (tombe && geste.rase) return rendre(jeu, elle, tombe)
    } else {
      const poids = pouvoirs.pesanteur(jeu, reglages.saut.chute)
      const choc = corps.voler(jeu.terrain, elle.legere && corps.vy <= 0 ? poids * PORTE : poids, pouvoirs.chuteAuPlus(jeu), dt)
      if (choc !== null) return seRecevoir(jeu, choc)
    }
    // Un mur l'arrête net.
    if (corps.auMur && corps.murX * dx + corps.murZ * dz < -0.7) return corps.auSol ? 'course' : 'chute'
    if (elle.place < geste.libre) return null
    if (pouvoirs.combat.demande > 0 && corps.auSol) return rendre(jeu, elle, 'coup')
    const relance = RELANCES.find((mouvement) => mouvement.peutCommencer(jeu))
    if (relance) return rendre(jeu, elle, relance.nom)
    if (veutEsquiver(jeu)) return rendre(jeu, elle, esquiveLibre.nom)
    if (corps.auSol && jeu.sautDemande > 0 && jeu.appuiNeuf) return rendre(jeu, elle, 'saut')
    if (!corps.auSol) return elle.place < 1 ? null : rendre(jeu, elle, 'chute')
    if (elle.place < (ordres.force > 0 ? REPART : 1)) return null
    // Elle repart sur sa lancée, et sa course la tourne. S'il pousse vraiment ailleurs, elle y va tout de suite.
    const voulue = Math.atan2(ordres.x, ordres.z)
    if (ordres.force > 0) corps.filer(Math.abs(angleCourt(voulue - corps.direction)) < SUR_SA_LANCEE ? corps.direction : voulue, Math.max(Math.min(corps.vitesse, Math.hypot(vx, vz)), reglages.course.croisiere * 0.7 * ordres.force))
    return 'course'
  },
}

/** La poussée s'arrête là : elle repart avec son élan d'avant, ou l'allure de sa course. Sinon, d'esquive en esquive, elle irait toujours plus vite. */
function rendre({ corps, reglages }: Jeu, { vx, vz }: EsquiveLibre, suite: string): string {
  corps.filer(corps.direction, Math.min(corps.vitesse, Math.max(Math.hypot(vx, vz), reglages.course.croisiere)))
  return suite
}
