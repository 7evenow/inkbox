import { angleCourt, approcher, borner, enRadians } from '../../../../commun/maths'
import { MARCHE_EN_LAIR, RAYON } from '../../../../simulation/corps'
import { barre } from '../../../../simulation/mouvements/barre'
import { decoller } from '../../../../simulation/mouvements/en-lair'
import { poteau } from '../../../../simulation/mouvements/poteau'
import type { Jeu, Mouvement } from '../jeu'

/** Regard à peu près droit, le rail reste à plat. Au-delà de cet écart, en radians, il suit le regard, amplifié d'autant. */
const [A_PLAT, AMPLIFIE] = [0.1, 1.5]
/** Il tourne d'autant plus vite que l'écart est grand, jusqu'à la limite du réglage : ses courbes restent rondes. Par seconde. */
const VIVACITE = 7
/** Il change de pente au plus vite de ça, en degrés par seconde. */
const BASCULE = 190
/** Pousser à l'opposé de sa route ne le retourne pas : au-delà de cet angle, en degrés, il freine. */
const [A_L_OPPOSE, FREINE] = [115, 9]
/** Ce qu'une pente à la verticale lui coûterait en montant, et lui donnerait en descendant, en m/s. */
const [COUTE, LANCE] = [9, 16]
/** Il rejoint son allure à cette vitesse, en m/s². Plus rapide, il n'en perd presque rien. */
const [RELANCE, USURE] = [22, 2]
const ALLURE_MIN = 8
/** La pente la plus raide, en radians : celle de sa chute quand il entre dans le rail, qui devient de la vitesse, ou celle d'un obstacle. */
const PLONGE = 0.9
/** Le rail passe au moins à cette hauteur du sol. Il monte par-dessus ce qui ne dépasse pas ses pieds de plus de ça, à cette vitesse au plus. */
const [GARDE, ENJAMBE, SOULEVE] = [0.32, 2, 9]
/** Il regarde le sol devant lui à ces moments-là, en secondes. */
const SONDES = [0.1, 0.17, 0.24, 0.31]
/** Arrêté par un mur pendant ce temps-là, il le lâche. Il avance alors de moins que cette part. */
const [PATIENCE, BLOQUE] = [0.06, 0.4]
/** En sautant du rail, il garde cette part de sa montée. */
const MONTEE_GARDEE = 0.6

/** Le rail en cours : il se trace sous ses pieds, là où il va. */
export interface Rail {
  /** Sa direction et sa pente, en radians, et ce qu'elles changent par seconde. */
  cap: number
  pente: number
  virage: number
  cambre: number
  /** Sa vitesse le long du rail. */
  allure: number
  /** Ce qu'il lui reste d'encre à étaler, en mètres. */
  reste: number
  bloque: number
}

export const sansRail = (): Rail => ({ cap: 0, pente: 0, virage: 0, cambre: 0, allure: 0, reste: 0, bloque: 0 })

/** Une goutte d'encre : tant que la touche est gardée, un rail se dessine devant lui, là où regarde le joueur, et il glisse dessus. */
export const rail: Mouvement = {
  nom: 'rail',
  tient: true,
  coupe: true,

  peutCommencer(jeu) {
    const { corps, terrain } = jeu
    if (jeu.pouvoirs.railDemande <= 0 || !jeu.pouvoirs.gardes.rail || jeu.lache || jeu.pouvoirs.encre.gouttes < 1 || !corps.peutSeRelever(terrain)) return false
    // Au milieu d'un obstacle qu'il franchit, il attend d'en être sorti.
    return !terrain.mur(corps.x, corps.z, RAYON * 0.8, corps.y + MARCHE_EN_LAIR, corps.y + corps.debout)
  },

  commencer(jeu) {
    const { corps } = jeu
    const { reglages, rail: trace } = jeu.pouvoirs
    const voulu = directionVoulue(jeu)
    // Presque arrêté, ou lancé dans l'autre sens, il part tout de suite du bon côté.
    const garde = corps.vitesse > 3 && Math.abs(angleCourt(voulu - corps.direction)) < enRadians(A_L_OPPOSE)
    const allure = Math.max(ALLURE_MIN, Math.hypot(corps.vitesse, corps.auSol ? 0 : corps.vy))
    const pente = corps.auSol ? 0 : borner(Math.atan2(corps.vy, Math.max(corps.vitesse, 1)), -PLONGE, enRadians(reglages.pouvoirs.railPente))
    Object.assign(trace, sansRail(), { cap: garde ? corps.direction : voulu, pente, allure, reste: reglages.pouvoirs.rail })
    jeu.pouvoirs.encre.depenser(1)
    jeu.pouvoirs.railDemande = 0
    jeu.verrou = 0
    jeu.bonds = 0
    jeu.elan = 1
    jeu.murCouru = jeu.murGrimpe = null
    jeu.rendreLesSauts()
    if (jeu.precedent === barre.nom || jeu.precedent === poteau.nom) jeu.depuisLacher = 0
    corps.quitterLeSol()
    jeu.signaler({ nom: 'rail', genre: 'départ' })
  },

  avancer(jeu, dt) {
    const { corps, terrain, reglages } = jeu
    const { rail: trace } = jeu.pouvoirs
    if (jeu.sautDemande > 0 && corps.peutSeRelever(terrain)) {
      jeu.signaler({ nom: 'rail', genre: 'fin' })
      decoller(jeu, reglages.saut.impulsion + MONTEE_GARDEE * Math.max(0, corps.vy), 'simple')
      return 'envol'
    }
    if (!jeu.pouvoirs.gardes.rail || jeu.lache || trace.reste <= 0) return quitter(jeu)

    orienter(jeu, dt)
    accelerer(jeu, dt)
    const { cap, pente, allure } = trace
    corps.filer(cap, allure * Math.cos(pente))
    corps.vy = Math.max(allure * Math.sin(pente), auDessusDuSol(jeu))
    const prevu = Math.hypot(corps.vitesse, corps.vy) * dt
    const { x, y, z } = corps
    if (corps.voler(terrain, 0, Infinity, dt) !== null) corps.quitterLeSol()

    const [dx, dy, dz] = [corps.x - x, corps.y - y, corps.z - z]
    const plat = Math.hypot(dx, dz)
    const avance = Math.hypot(plat, dy)
    trace.reste -= avance
    // Le sol le soulève, un mur ou un plafond le détourne : le rail épouse ce qu'il rencontre.
    if (avance > prevu * BLOQUE) {
      if (corps.auMur && plat > 1e-4) trace.cap = Math.atan2(dx, dz)
      if (plat > 1e-4) trace.pente = borner(Math.atan2(dy, plat), -PLONGE, PLONGE)
      trace.bloque = 0
    } else trace.bloque += dt
    jeu.tournerVers(Math.sin(trace.cap), Math.cos(trace.cap), dt)
    return trace.bloque > PATIENCE ? quitter(jeu) : null
  },
}

/** Là où il pousse, sinon là où regarde le joueur. */
function directionVoulue({ corps, ordres }: Jeu): number {
  return ordres.force > 0 ? Math.atan2(ordres.x, ordres.z) : (ordres.regard ?? corps.cap)
}

/** Le rail se courbe vers là où regarde le joueur, de côté comme en hauteur. */
function orienter(jeu: Jeu, dt: number): void {
  const { ordres } = jeu
  const { reglages, rail: trace } = jeu.pouvoirs
  const ecart = angleCourt(directionVoulue(jeu) - trace.cap)
  const oppose = Math.abs(ecart) > enRadians(A_L_OPPOSE)
  const virageMax = enRadians(reglages.pouvoirs.railVirage)
  trace.virage = oppose ? 0 : borner(ecart * VIVACITE, -virageMax, virageMax)
  trace.cap += trace.virage * dt
  if (oppose) trace.allure = Math.max(ALLURE_MIN, trace.allure - FREINE * dt)

  const penteMax = enRadians(reglages.pouvoirs.railPente)
  const hausse = Math.sign(ordres.hausse) * Math.max(0, Math.abs(ordres.hausse) - A_PLAT) * AMPLIFIE
  const pente = borner(hausse, -penteMax, penteMax)
  trace.cambre = borner((pente - trace.pente) * VIVACITE, -enRadians(BASCULE), enRadians(BASCULE))
  trace.pente += trace.cambre * dt
}

/** Il ralentit en montant, et prend de la vitesse en descendant. */
function accelerer({ pouvoirs: { reglages, rail: trace } }: Jeu, dt: number): void {
  const raide = Math.sin(trace.pente)
  const but = Math.max(ALLURE_MIN, reglages.pouvoirs.railVitesse - raide * (raide > 0 ? COUTE : LANCE))
  const force = trace.allure < but ? RELANCE : USURE + RELANCE * Math.max(0, raide)
  trace.allure = approcher(trace.allure, but, force * dt)
}

/** La vitesse vers le haut qu'il lui faut au moins, pour que le rail passe au-dessus du sol et des obstacles bas. */
function auDessusDuSol({ corps, terrain }: Jeu): number {
  let monte = -Infinity
  for (const devant of SONDES) {
    const sol = terrain.sol(corps.x + corps.vx * devant, corps.z + corps.vz * devant, RAYON, corps.y + ENJAMBE)
    if (sol) monte = Math.max(monte, (sol.hauteur + GARDE - corps.y) / devant)
  }
  return Math.min(SOULEVE, monte)
}

/** Le rail s'arrête là : il continue sur son élan, et peut encore sauter un court instant. */
function quitter(jeu: Jeu): string {
  jeu.signaler({ nom: 'rail', genre: 'fin' })
  if (jeu.corps.vy > 0) {
    jeu.tempsDepuisLeBord = Infinity
    return 'envol'
  }
  jeu.tempsDepuisLeBord = 0
  return 'chute'
}
