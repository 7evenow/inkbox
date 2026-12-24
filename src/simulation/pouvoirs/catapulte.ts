import type { Jeu } from '../jeu'
import { barre } from '../mouvements/barre'
import type { Mouvement } from '../mouvements/contrat'
import { monter, seRecevoir } from '../mouvements/en-lair'
import { poteau } from '../mouvements/poteau'
import { secondSaut } from '../mouvements/second-saut'
import type { Fouet } from './fouet'

/** Il part d'un coup, puis l'air le freine : sur un vol entier, sa vitesse est divisée par e puissance ce nombre. */
const FREIN = 1
/** Ce qui le fait retomber pendant ce vol. Sous un plafond, il file presque droit. En m/s². */
const [PESE, PESE_PEU] = [26, 3]
/** Le vol le plus court et le plus long, en secondes, et la vitesse à laquelle il peut encore monter en passant le bord. */
const [VOL_MIN, VOL_MAX, MONTE_ENCORE] = [0.3, 1.4, 4]
/** Il part toujours vers le haut, au moins à cette vitesse. */
const DECOLLE = 5
/** Il passe un peu au-dessus du bord. */
const MARGE = 0.25
/** Bien tendu : ce qui s'ajoute à sa vitesse, en part, et le bond qu'il prend sur le bord. */
const [PLUS_VITE, PLUS_HAUT] = [0.3, 6]
/** Sur le bord, il pose le pied : il ne tombe pas plus vite que ça, et avance au moins à cette allure. */
const [POSE, SORTIE_MIN] = [-3, 8]
/** Pousser ailleurs, ou sauter en route, lui rend la main. Il garde son élan, jusqu'à ces vitesses à plat et en montée. */
const [LIBRE_MAX, MONTE_MAX] = [22, 15]
const PROTEGE = 0.15
/** Arrêté par quelque chose pendant ce temps-là, il abandonne. Il avance alors de moins que cette part. */
const [PATIENCE, BLOQUE] = [0.1, 0.35]
/** Propulsé, bien tendu, il repart plus fort d'autant. */
const PLUS_FORT = 0.3
/** Propulsé sans direction, il monte surtout. */
const SANS_DIRECTION = 0.4

/** Pente de son arrivée : au-dessus il monte vers le bord, en dessous il plonge dessus. En radians. */
const [PAR_DESSOUS, PAR_DESSUS] = [0.55, -0.16]
/** À plat, il file le long du bord plutôt que vers lui : le cosinus de l'angle, au plus. */
const EN_TRAVERS = 0.72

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
    const { corps, fouet, ordres, reglages } = jeu
    const [ex, ey, ez] = [fouet.piedsX - corps.x, fouet.piedsY + MARGE - corps.y, fouet.piedsZ - corps.z]
    const allure = reglages.grappins.traction * (1 + PLUS_VITE * fouet.charge)
    let duree = Math.max(VOL_MIN, Math.hypot(ex, ey, ez) / allure)
    // Presque à la verticale, il dépasserait trop le bord : il prend un peu plus de temps.
    while (duree < VOL_MAX && arriveA(monte(ey, PESE, duree), PESE, duree) > MONTE_ENCORE) duree *= 1.08
    const frein = FREIN / duree
    const parcouru = (1 - Math.exp(-FREIN)) / frein
    // Vers un bord plus bas, il décolle quand même franchement, et retombe plus vite.
    const plonge = (frein * (DECOLLE * parcouru - ey)) / (duree - parcouru)
    const lourd = Math.max(PESE, plonge)
    const pese = passe(jeu, ex, ez, monte(ey, lourd, duree), lourd, frein, duree) ? lourd : PESE_PEU
    const auSol = corps.auSol
    corps.quitterLeSol()
    corps.vx = ex / parcouru
    corps.vz = ez / parcouru
    corps.vy = monte(ey, pese, duree)
    Object.assign(fouet, { duree, frein, pese, reste: duree, fait: 0, bloque: 0, pret: false })
    Object.assign(fouet, { pousseX: ordres.x * ordres.force, pousseZ: ordres.z * ordres.force })
    Object.assign(fouet, commentIlArrive(jeu, ex, fouet.piedsY - corps.y, ez))
    jeu.tempsDepuisLeBord = Infinity
    jeu.signaler({ nom: 'catapulte', force: fouet.charge, duSol: auSol })
  },

  avancer(jeu, dt) {
    const { corps, fouet, terrain, reglages } = jeu
    const { duree, frein, pese } = fouet
    if (jeu.lache || pousseAilleurs(jeu)) return reprendreLaMain(jeu)
    // Près du bord, Espace l'en fera repartir. Avant, c'est un saut comme un autre.
    if (jeu.appuiNeuf && fouet.reste < reglages.grappins.fenetre / 2) {
      fouet.pret = true
      jeu.appuiNeuf = false
      jeu.sautDemande = 0
    } else if (secondSaut.peutCommencer(jeu)) {
      reprendreLaMain(jeu)
      return 'second saut'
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

/** Selon l'angle de son arrivée, il repartira du bord avec les mains, en plongeant, d'une main sur le côté, ou avec les pieds. */
function commentIlArrive({ fouet: { genre, nx, nz } }: Jeu, ex: number, ey: number, ez: number): Pick<Fouet, 'elan' | 'aGauche'> {
  const loin = Math.hypot(ex, ez)
  const pente = Math.atan2(ey, loin)
  const aGauche = ez * nx - ex * nz < 0
  if (genre === 'barre' || pente > PAR_DESSOUS) return { elan: 'mains', aGauche }
  if (genre === 'poteau') return { elan: 'cote', aGauche }
  if (pente < PAR_DESSUS) return { elan: 'ange', aGauche }
  return { elan: Math.abs(ex * nx + ez * nz) < loin * EN_TRAVERS ? 'cote' : 'pieds', aGauche }
}

/** Sa vitesse vers le haut en partant, pour être `haut` plus haut au bout de ce temps malgré ce qu'il pèse. */
function monte(haut: number, pese: number, duree: number): number {
  const frein = FREIN / duree
  return ((haut + (pese * duree) / frein) * frein) / (1 - Math.exp(-FREIN)) - pese / frein
}

/** Et sa vitesse vers le haut au bout de ce temps. */
function arriveA(vy: number, pese: number, duree: number): number {
  const limite = (pese * duree) / FREIN
  return (vy + limite) * Math.exp(-FREIN) - limite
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
function pousseAilleurs({ corps, ordres: { x, z, force }, fouet, depuisDebut }: Jeu): boolean {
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
  jeu.depuisRebord = 0
  return 'propulsion'
}

/** Il pose le pied sur le bord, et continue sur son élan. `choc` : il touche déjà le sol. */
function arriver(jeu: Jeu, choc: number | null): string {
  const { corps, fouet } = jeu
  jeu.depuisRebord = 0
  if (fouet.pret) return repartir(jeu)
  if (fouet.genre !== 'bord') return 'chute'
  if (corps.vitesse < SORTIE_MIN) corps.filer(Math.atan2(-fouet.nx, -fouet.nz), SORTIE_MIN)
  if (choc !== null && fouet.charge === 0) return seRecevoir(jeu, choc)
  corps.quitterLeSol()
  corps.vy = Math.max(corps.vy, POSE + (PLUS_HAUT - POSE) * fouet.charge)
  return corps.vy > 0 ? 'envol' : 'chute'
}

/** Espace au bon moment, juste avant ou juste après être arrivé : il repart du bord, plus haut et plus vite. */
export const propulsion: Mouvement = {
  nom: 'propulsion',
  coupe: true,

  peutCommencer: (jeu) => jeu.appuiNeuf && jeu.sautDemande > 0 && jeu.depuisRebord < jeu.reglages.grappins.fenetre / 2,

  commencer(jeu) {
    const { corps, ordres, reglages } = jeu
    const plus = 1 + PLUS_FORT * jeu.fouet.charge
    const [propulseVite, propulseHaut] = [reglages.grappins.propulseVite * plus, reglages.grappins.propulseHaut * plus]
    if (ordres.force > 0) corps.filer(Math.atan2(ordres.x, ordres.z), propulseVite * ordres.force)
    else corps.filer(corps.direction, Math.min(corps.vitesse, propulseVite) * SANS_DIRECTION)
    corps.vy = propulseHaut
    corps.quitterLeSol()
    jeu.depuisRebord = Infinity
    jeu.depuisLacher = 0
    jeu.sautDemande = 0
    jeu.appuiNeuf = false
    jeu.verrou = 0
    jeu.sautsEnLAir = reglages.saut.enLAir
    jeu.signaler({ nom: 'propulsion', elan: jeu.fouet.elan })
  },

  avancer: (jeu, dt) => monter(jeu, dt, true) ?? 'envol',
}
