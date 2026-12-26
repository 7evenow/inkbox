import { borner } from '../../../../commun/maths'
import { barre } from '../../../../simulation/mouvements/barre'
import { seRecevoir } from '../../../../simulation/mouvements/en-lair'
import { poteau } from '../../../../simulation/mouvements/poteau'
import { secondSaut } from '../../../../simulation/mouvements/second-saut'
import type { Jeu, Mouvement } from '../jeu'
import { appuiGarde } from './planer'

/** Il part d'un coup, puis l'air le freine : sur un vol entier, sa vitesse est divisée par e puissance ce nombre. */
const FREIN = 0.8
/** En passant le bord, il ne monte plus que de cette part de son allure, et au plus à cette vitesse : le reste va vers l'avant. */
const [MONTE_ENCORE, MONTE_AU_PLUS] = [0.4, 4]
/** Ce qui courbe son vol pour y arriver, entre ces deux valeurs. En m/s². */
const [PESE_MIN, PESE_MAX] = [6, 40]
/** Quelque chose l'arrêterait en chemin : il passe par-dessus, en cloche. Sous un plafond, il file presque droit. */
const DETOURS = [26, 3]
/** Le vol le plus court et le plus long, en secondes. */
const [VOL_MIN, VOL_MAX] = [0.3, 1.4]
/** Il part toujours un peu vers le haut, au moins à cette vitesse. */
const DECOLLE = 3.5
/** Il passe un peu au-dessus du bord. */
const MARGE = 0.25
/** Bien tendu : ce qui s'ajoute à sa vitesse, en part, et le bond qu'il prend sur le bord. */
const [PLUS_VITE, PLUS_HAUT] = [0.3, 6]
/** Sur le bord, il pose le pied : il ne tombe pas plus vite que ça, et en repart à une allure entre ces deux-là, pour ne pas dépasser le toit. */
const [POSE, SORTIE_MIN, SORTIE_MAX] = [-3, 11, 15]
/** Pousser ailleurs, ou sauter en route, lui rend la main. Il garde son élan, jusqu'à ces vitesses à plat et en montée. */
const [LIBRE_MAX, MONTE_MAX] = [22, 15]
const PROTEGE = 0.15
/** Arrêté par quelque chose pendant ce temps-là, il abandonne. Il avance alors de moins que cette part. */
const [PATIENCE, BLOQUE] = [0.1, 0.35]
/** Propulsé, bien tendu, il repart plus fort d'autant. */
const PLUS_FORT = 0.3
/** Il se ramasse d'abord sur le bord, ce temps-là, et n'y garde que cette part de sa vitesse : le départ n'en claque que plus. */
const [SE_RAMASSE, RETENU] = [0.1, 0.3]

/** Ce qu'il attrape en arrivant. */
const PRISES = { barre, poteau }

/**
 * Le fouet vient de se décrocher : plus rien ne le tient, il vole sur son élan.
 * Cet élan suffit pour passer juste au-dessus du bord. En route, il peut sauter, dasher, relancer son fouet, ou pousser ailleurs.
 */
export const catapulte: Mouvement = {
  nom: 'catapulte',
  tient: true,

  peutCommencer: () => false,

  commencer(jeu) {
    const { corps, ordres } = jeu
    const { fouet, reglages } = jeu.pouvoirs
    const [ex, ey, ez] = [fouet.piedsX - corps.x, fouet.piedsY + MARGE - corps.y, fouet.piedsZ - corps.z]
    const allure = reglages.grappins.traction * (1 + PLUS_VITE * fouet.charge)
    let duree = Math.max(VOL_MIN, Math.hypot(ex, ey, ez) / allure)
    // Au pied d'un mur, ou bien au-dessus du bord, son vol serait trop cassé : il prend un peu plus de temps.
    while (duree < VOL_MAX && courbe(ey, duree) > PESE_MAX) duree *= 1.08
    const frein = FREIN / duree
    const parcouru = (1 - Math.exp(-FREIN)) / frein
    const courbes = [courbe(ey, duree), ...DETOURS]
    const pese = courbes.find((essai) => passe(jeu, ex, ez, monte(ey, essai, duree), essai, frein, duree)) ?? DETOURS.at(-1)!
    const auSol = corps.auSol
    corps.quitterLeSol()
    corps.vx = ex / parcouru
    corps.vz = ez / parcouru
    corps.vy = monte(ey, pese, duree)
    Object.assign(fouet, { duree, frein, pese, reste: duree, fait: 0, bloque: 0, pret: false })
    Object.assign(fouet, { pousseX: ordres.x * ordres.force, pousseZ: ordres.z * ordres.force })
    jeu.tempsDepuisLeBord = Infinity
    jeu.signaler({ nom: 'catapulte', force: fouet.charge, duSol: auSol })
  },

  avancer(jeu, dt) {
    const { corps, terrain } = jeu
    const { fouet, reglages } = jeu.pouvoirs
    const { duree, frein, pese } = fouet
    jeu.pouvoirs.depuisFouet = 0
    if (jeu.lache) return reprendreLaMain(jeu)
    // En approchant du bord, Espace est retenu : il en repartira en le touchant, là où il poussera alors. Avant, c'est un saut comme un autre.
    if (jeu.appuiNeuf && fouet.reste < reglages.grappins.enAvance) {
      fouet.pret = true
      jeu.appuiNeuf = false
      jeu.sautDemande = 0
    } else if (!fouet.pret && pousseAilleurs(jeu)) {
      return reprendreLaMain(jeu)
    } else if (secondSaut.peutCommencer(jeu)) {
      reprendreLaMain(jeu)
      return 'second saut'
    } else if (appuiGarde(jeu)) {
      reprendreLaMain(jeu)
      return 'planer'
    }

    // Le frein de l'air, compté au milieu du pas : il arrive exactement là où il faut.
    const temps = duree - fouet.reste
    const reste = Math.exp(-frein * (temps > 0 ? dt : dt / 2))
    corps.vx *= reste
    corps.vz *= reste
    corps.vy = (corps.vy + pese / frein) * reste - pese / frein
    const { x, y, z } = corps
    const prevu = Math.hypot(corps.vitesse, corps.vy) * dt
    if (corps.vitesse > 0.5) jeu.tournerVers(corps.vx, corps.vz, dt)
    const choc = corps.voler(terrain, 0, Infinity, dt)
    fouet.reste -= dt
    fouet.fait = Math.min(1, (1 - Math.exp(-frein * (temps + dt))) / (1 - Math.exp(-FREIN)))

    if (fouet.genre !== 'bord' && PRISES[fouet.genre].peutCommencer(jeu)) return fouet.pret ? repartir(jeu) : fouet.genre
    if (fouet.reste <= 0 || (choc !== null && fouet.reste < PATIENCE)) return arriver(jeu, choc)
    if (choc !== null) {
      if (fouet.fait > 0.6) return seRecevoir(jeu, choc)
      // Il frôle le sol en partant, sans s'y poser.
      corps.quitterLeSol()
      corps.vy = Math.max(corps.vy, 0)
    }
    const avance = Math.hypot(corps.x - x, corps.y - y, corps.z - z)
    fouet.bloque = avance < prevu * BLOQUE ? fouet.bloque + dt : 0
    return fouet.bloque > PATIENCE ? 'chute' : null
  },
}

/** Sa vitesse vers le haut en partant, pour être `haut` plus haut au bout de ce temps malgré ce qu'il pèse. */
function monte(haut: number, pese: number, duree: number): number {
  const frein = FREIN / duree
  return ((haut + (pese * duree) / frein) * frein) / (1 - Math.exp(-FREIN)) - pese / frein
}

/** Ce qu'il doit peser pour être `haut` plus haut au bout de ce temps, et y passer déjà presque à plat. Vers un bord plus bas, il décolle quand même un peu. */
function courbe(haut: number, duree: number): number {
  const frein = FREIN / duree
  const parcouru = (1 - Math.exp(-FREIN)) / frein
  const ouvre = Math.exp(FREIN) - 1
  const encore = borner((MONTE_ENCORE * haut) / duree, 0, MONTE_AU_PLUS)
  const couche = (haut * frein - encore * ouvre) / (ouvre / frein - duree)
  const plonge = (frein * (DECOLLE * parcouru - haut)) / (duree - parcouru)
  return Math.max(PESE_MIN, couche, plonge)
}

/** Rien ne l'arrêterait en chemin, des pieds à la tête, s'il partait comme ça. */
function passe({ corps, terrain }: Jeu, ex: number, ez: number, vy: number, pese: number, frein: number, duree: number): boolean {
  let [x, y, z] = [corps.x, corps.y, corps.z]
  for (const part of [0.25, 0.5, 0.75]) {
    const parcouru = 1 - Math.exp(-FREIN * part)
    const avance = parcouru / (1 - Math.exp(-FREIN))
    const suite = [corps.x + ex * avance, corps.y + ((vy + pese / frein) * parcouru) / frein - (pese * part * duree) / frein, corps.z + ez * avance] as const
    const [dx, dy, dz] = [suite[0] - x, suite[1] - y, suite[2] - z]
    const loin = Math.hypot(dx, dy, dz) || 1
    if ([0.3, 1.8].some((haut) => terrain.rayon(x, y + haut, z, dx / loin, dy / loin, dz / loin, loin) !== null)) return false
    ;[x, y, z] = suite
  }
  return true
}

/** Il pousse à l'opposé de son vol, ou en travers, et ce n'est plus ce qu'il faisait en partant. */
function pousseAilleurs({ corps, ordres: { x, z, force }, depuisDebut, pouvoirs: { fouet } }: Jeu): boolean {
  if (force < 0.3 || depuisDebut < PROTEGE || corps.vitesse < 0.1) return false
  const versLeBord = (x * corps.vx + z * corps.vz) / corps.vitesse
  return versLeBord < 0.3 && x * fouet.pousseX + z * fouet.pousseZ < 0.7
}

function reprendreLaMain({ corps }: Jeu): string {
  if (corps.vitesse > LIBRE_MAX) corps.filer(corps.direction, LIBRE_MAX)
  corps.vy = Math.min(corps.vy, MONTE_MAX)
  return corps.vy > 0 ? 'envol' : 'chute'
}

function repartir(jeu: Jeu): string {
  jeu.pouvoirs.depuisRebord = 0
  return 'propulsion'
}

/** Il pose le pied sur le bord, et continue sur son élan. `choc` : il touche déjà le sol. */
function arriver(jeu: Jeu, choc: number | null): string {
  const { corps } = jeu
  const { fouet } = jeu.pouvoirs
  jeu.pouvoirs.depuisRebord = 0
  if (fouet.pret) return repartir(jeu)
  if (fouet.genre !== 'bord') return 'chute'
  if (corps.vitesse < SORTIE_MIN) corps.filer(Math.atan2(-fouet.nx, -fouet.nz), SORTIE_MIN)
  else if (fouet.charge === 0) corps.filer(corps.direction, Math.min(corps.vitesse, SORTIE_MAX))
  if (choc !== null && fouet.charge === 0) return seRecevoir(jeu, choc)
  corps.quitterLeSol()
  corps.vy = borner(corps.vy, POSE, 0) + (PLUS_HAUT - POSE) * fouet.charge
  return corps.vy > 0 ? 'envol' : 'chute'
}

/** Espace au bon moment, un peu avant ou juste après être arrivé : il se ramasse sur le bord, et part comme une fusée, voir `fusee`. */
export const propulsion: Mouvement = {
  nom: 'propulsion',
  tient: true,
  coupe: true,

  peutCommencer: (jeu) => jeu.appuiNeuf && jeu.sautDemande > 0 && jeu.pouvoirs.depuisRebord < jeu.pouvoirs.reglages.grappins.enRetard,

  commencer(jeu) {
    const { corps, ordres } = jeu
    // Là où il pousse. Sans direction, droit devant : là où le fouet l'emmenait.
    const direction = ordres.force > 0 ? Math.atan2(ordres.x, ordres.z) : corps.direction
    corps.filer(direction, corps.vitesse * RETENU)
    corps.vy = 0
    corps.quitterLeSol()
    jeu.pouvoirs.depuisRebord = Infinity
    jeu.depuisLacher = 0
    jeu.sautDemande = 0
    jeu.appuiNeuf = false
    jeu.verrou = 0
    jeu.rendreLesSauts()
  },

  avancer(jeu, dt) {
    const { corps, terrain } = jeu
    const { reglages } = jeu.pouvoirs
    jeu.tournerVers(corps.vx, corps.vz, dt)
    if (corps.voler(terrain, 0, Infinity, dt) !== null) corps.quitterLeSol()
    if (jeu.depuisDebut < SE_RAMASSE) return null
    const plus = 1 + PLUS_FORT * jeu.pouvoirs.fouet.charge
    corps.filer(corps.direction, reglages.grappins.propulseVite * plus)
    corps.vy = reglages.grappins.propulseHaut * plus
    jeu.signaler({ nom: 'propulsion' })
    return 'fusée'
  },
}
