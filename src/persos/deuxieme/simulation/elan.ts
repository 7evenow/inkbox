import { borner } from '../../../commun/maths'
import { barre } from '../../../simulation/mouvements/barre'
import { seRecevoir } from '../../../simulation/mouvements/en-lair'
import { poteau } from '../../../simulation/mouvements/poteau'
import { secondSaut } from '../../../simulation/mouvements/second-saut'
import { type Bord, chercherUnBord } from './bord'
import type { Jeu, Mouvement } from './jeu'
import { appuiPourVoler } from './vol'

/** L'explosion la jette bien plus vite que son allure, puis l'air la freine : sur un vol entier, sa vitesse est divisée par e puissance ce nombre. */
const FREIN = 1.7
/** En passant le bord, elle ne monte plus que de cette part de son allure, et au plus à cette vitesse. */
const [MONTE_ENCORE, MONTE_AU_PLUS] = [0.4, 4]
/** Ce qui courbe son vol pour y arriver, entre ces deux valeurs, en m/s². */
const [PESE_MIN, PESE_MAX] = [6, 40]
/** Quelque chose l'arrêterait en chemin : elle passe par-dessus, en cloche. Sous un plafond, elle file presque droit. */
const DETOURS = [26, 3]
/** Le vol le plus court et le plus long, en secondes. */
const [VOL_MIN, VOL_MAX] = [0.3, 1.4]
/** Un vol au moins aussi long se fait en deux fois : à cette part de son temps, une autre explosion la relance. La suite va un peu moins vite, à cette part de son allure. */
const [LONG_VOL, RELANCE, ENSUITE] = [0.8, 0.36, 0.8]
/** Elle décolle toujours au moins à cette vitesse, et passe un peu au-dessus du bord. */
const [DECOLLE, MARGE] = [3.5, 0.25]
/** Elle pose le pied sur le bord sans tomber plus vite que ça, et en repart à une allure entre ces deux-là. */
const [POSE, SORTIE_MIN, SORTIE_MAX] = [-3, 11, 15]
/** Pousser ailleurs, sauter ou voler en route lui rend la main. Elle garde son élan, jusqu'à ces vitesses à plat et en montée. */
const [LIBRE_MAX, MONTE_MAX, PROTEGE] = [22, 15, 0.2]
/** Arrêtée par quelque chose pendant ce temps-là, elle abandonne. Elle avance alors de moins que cette part. */
const [PATIENCE, BLOQUE] = [0.1, 0.35]
const PRISES = { barre, poteau }

/** Son vol vers le bord qu'elle a visé. */
export interface Elan {
  readonly bord: Bord
  /** Sa durée, le frein de l'air, et ce qui la fait retomber. */
  readonly duree: number
  readonly frein: number
  readonly pese: number
  /** Le temps qu'il lui reste avant le bord, et ce qu'il en restera quand une autre explosion la relancera. À 0 : aucune. */
  reste: number
  readonly relance: number
  bloque: number
  /** Là où il poussait en partant. */
  readonly pousseX: number
  readonly pousseZ: number
  /** Espace est tombé au bon moment : elle repartira du bord. */
  pret: boolean
}

/** E, en regardant un bord : une explosion l'y porte d'un trait. */
export const versUnBord: Mouvement = {
  nom: 'vers un bord',
  coupe: true,
  tient: true,

  peutCommencer: (jeu) => jeu.pouvoirs.peutExploser(jeu) && chercherUnBord(jeu) !== null,

  commencer(jeu) {
    lancer(jeu, chercherUnBord(jeu)!, null)
    jeu.rendreLesSauts()
    jeu.tempsDepuisLeBord = Infinity
  },

  avancer(jeu, dt) {
    const { corps, terrain, pouvoirs } = jeu
    const elan = pouvoirs.elan!
    const { bord, duree, frein, pese } = elan
    pouvoirs.depuisPropulsion = 0
    if (pouvoirs.subir(jeu, dt)) return null
    if (jeu.lache) return reprendreLaMain(jeu)
    if (elan.reste <= elan.relance) {
      lancer(jeu, bord, elan)
      return null
    }
    // En approchant du bord, Espace est retenu : elle en repartira en le touchant. Avant, c'est un saut comme un autre.
    if (jeu.appuiNeuf && elan.reste < pouvoirs.reglages.propulsion.enAvance) {
      elan.pret = true
      jeu.appuiNeuf = false
      jeu.sautDemande = 0
    } else if (!elan.pret && pousseAilleurs(jeu, elan)) {
      return reprendreLaMain(jeu)
    } else if (secondSaut.peutCommencer(jeu)) {
      reprendreLaMain(jeu)
      return 'second saut'
    } else if (jeu.sautDemande <= 0 && appuiPourVoler(jeu)) {
      reprendreLaMain(jeu)
      return 'vol'
    }

    // Le frein de l'air, compté au milieu du pas : elle arrive exactement là où il faut.
    const reste = Math.exp(-frein * (elan.reste < duree ? dt : dt / 2))
    corps.vx *= reste
    corps.vz *= reste
    corps.vy = (corps.vy + pese / frein) * reste - pese / frein
    const { x, y, z } = corps
    const prevu = Math.hypot(corps.vitesse, corps.vy) * dt
    if (corps.vitesse > 0.5) jeu.tournerVers(corps.vx, corps.vz, dt)
    const choc = corps.voler(terrain, 0, Infinity, dt)
    elan.reste -= dt

    if (bord.genre !== 'bord' && PRISES[bord.genre].peutCommencer(jeu)) return arrivee(jeu, bord, elan.pret ? 'rebond' : bord.genre)
    if (elan.reste <= 0 || (choc !== null && elan.reste < PATIENCE)) return seposer(jeu, elan, choc)
    if (choc !== null) {
      if (elan.reste < duree * 0.35) return seRecevoir(jeu, choc)
      // Elle frôle le sol en partant, sans s'y poser.
      corps.quitterLeSol()
      corps.vy = Math.max(corps.vy, 0)
    }
    const avance = Math.hypot(corps.x - x, corps.y - y, corps.z - z)
    elan.bloque = avance < prevu * BLOQUE ? elan.bloque + dt : 0
    return elan.bloque > PATIENCE ? 'chute' : null
  },

  finir({ pouvoirs }) {
    pouvoirs.elan = pouvoirs.frappe = null
  },
}

/** Une explosion la jette vers ce bord, d'où qu'elle soit. `avant` : elle y volait déjà, et ceci la relance. */
function lancer(jeu: Jeu, bord: Bord, avant: Elan | null): void {
  const { corps, ordres, pouvoirs } = jeu
  const { allure } = pouvoirs.reglages.propulsion
  const [ex, ey, ez] = [bord.piedsX - corps.x, bord.piedsY + MARGE - corps.y, bord.piedsZ - corps.z]
  let duree = Math.max(VOL_MIN, Math.hypot(ex, ey, ez) / (avant ? allure * ENSUITE : allure))
  const relance = !avant && duree > LONG_VOL
  // Au pied d'un mur, ou bien au-dessus du bord, son vol serait trop cassé : elle prend un peu plus de temps.
  while (duree < VOL_MAX && courbe(ey, duree) > PESE_MAX) duree *= 1.08
  const frein = FREIN / duree
  const parcouru = (1 - Math.exp(-FREIN)) / frein
  const pese = [courbe(ey, duree), ...DETOURS].find((essai) => passe(jeu, ex, ez, monte(ey, essai, duree), essai, frein, duree)) ?? DETOURS.at(-1)!
  pouvoirs.exploser(jeu, Math.atan2(ex, ez), Math.hypot(ex, ez) / parcouru, monte(ey, pese, duree), avant ? 'relance' : 'propulsion')
  const { pousseX, pousseZ, pret } = avant ?? { pousseX: ordres.x * ordres.force, pousseZ: ordres.z * ordres.force, pret: false }
  pouvoirs.elan = { bord, duree, frein, pese, reste: duree, relance: relance ? duree * (1 - RELANCE) : 0, bloque: 0, pousseX, pousseZ, pret }
}

/** Sa vitesse vers le haut en partant, pour être `haut` plus haut au bout de ce temps malgré ce qu'elle pèse. */
function monte(haut: number, pese: number, duree: number): number {
  const frein = FREIN / duree
  return ((haut + (pese * duree) / frein) * frein) / (1 - Math.exp(-FREIN)) - pese / frein
}

/** Ce qu'elle doit peser pour être `haut` plus haut au bout de ce temps, et y passer déjà presque à plat. Vers un bord plus bas, elle décolle quand même un peu. */
function courbe(haut: number, duree: number): number {
  const frein = FREIN / duree
  const parcouru = (1 - Math.exp(-FREIN)) / frein
  const ouvre = Math.exp(FREIN) - 1
  const encore = borner((MONTE_ENCORE * haut) / duree, 0, MONTE_AU_PLUS)
  const couche = (haut * frein - encore * ouvre) / (ouvre / frein - duree)
  const plonge = (frein * (DECOLLE * parcouru - haut)) / (duree - parcouru)
  return Math.max(PESE_MIN, couche, plonge)
}

/** Rien ne l'arrêterait en chemin, des pieds à la tête, si elle partait comme ça. */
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
function pousseAilleurs({ corps, ordres: { x, z, force }, depuisDebut }: Jeu, { pousseX, pousseZ }: Elan): boolean {
  if (force < 0.3 || depuisDebut < PROTEGE || corps.vitesse < 0.1) return false
  return (x * corps.vx + z * corps.vz) / corps.vitesse < 0.3 && x * pousseX + z * pousseZ < 0.7
}

function reprendreLaMain({ corps }: Jeu): string {
  if (corps.vitesse > LIBRE_MAX) corps.filer(corps.direction, LIBRE_MAX)
  corps.vy = Math.min(corps.vy, MONTE_MAX)
  return corps.vy > 0 ? 'envol' : 'chute'
}

function arrivee({ pouvoirs }: Jeu, bord: Bord, suite: string): string {
  pouvoirs.depuisLeBord = 0
  pouvoirs.bordTouche = bord
  return suite
}

/** Elle pose le pied sur le bord, et continue sur son élan. `choc` : elle touche déjà le sol. */
function seposer(jeu: Jeu, { bord, pret }: Elan, choc: number | null): string {
  const { corps } = jeu
  if (pret) return arrivee(jeu, bord, 'rebond')
  arrivee(jeu, bord, '')
  if (bord.genre !== 'bord') return 'chute'
  if (corps.vitesse < SORTIE_MIN) corps.filer(Math.atan2(-bord.nx, -bord.nz), SORTIE_MIN)
  else corps.filer(corps.direction, Math.min(corps.vitesse, SORTIE_MAX))
  if (choc !== null) return seRecevoir(jeu, choc)
  corps.quitterLeSol()
  corps.vy = borner(corps.vy, POSE, 0)
  return 'chute'
}
