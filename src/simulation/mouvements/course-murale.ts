import { approcher, borner } from '../../commun/maths'
import type { Jeu } from '../jeu'
import type { Mur } from '../terrain'
import { DECOLLE, faceDe, memeFace, murAPortee, pousseVers, vaVers } from './au-mur'
import type { Mouvement } from './contrat'
import { seRecevoir } from './en-lair'

/** Il s'accroche au mur à cette distance, et le lâche un peu plus loin. */
const PORTEE = 0.25
const PORTEE_TENUE = 0.45
/** Il faut filer le long du mur, au moins à cette vitesse. */
const ALLURE_MIN = 3.6
/** Vitesse verticale au départ : ce qu'il reste du saut, et un coup de pied dans le mur. */
const [ELAN_MIN, ELAN_MAX] = [3.1, 6.4]
/** Après ce temps, ses pieds accrochent moins : il redescend plus vite. */
const ADHERENCE = 0.7
const POIDS_FATIGUE = 1.7
/** Il se plaque contre le mur, pour en suivre l'arrondi. */
const PLAQUAGE = 1.5
/** Il accélère un peu, comme en courant. */
const POUSSEE = 5
/** Un mur trop incliné sur sa route le fait lâcher. */
const FREINE = 0.6

/** En l'air, en filant le long d'un mur : il court dessus. */
export const courseMurale: Mouvement = {
  nom: 'course murale',
  tient: true,
  rend: true,
  mur: true,

  peutCommencer: (jeu) => murALonger(jeu) !== null,

  commencer(jeu) {
    const { corps, appui } = jeu
    const mur = murALonger(jeu)!
    jeu.murCouru = faceDe(jeu, mur)
    appui.nx = mur.x
    appui.nz = mur.z
    appui.allure = Math.max(vitesseLeLong(jeu, mur), jeu.reglages.parkour.allure)
    corps.vy = borner(corps.vy * 0.5 + 3, ELAN_MIN, ELAN_MAX)
    jeu.signaler({ nom: 'prise', genre: 'mur' })
  },

  avancer(jeu, dt) {
    const { corps, appui, terrain, reglages, depuisDebut } = jeu
    if (jeu.sautDemande > 0) return 'appui mural'
    const pousse = pousseVers(jeu, appui.nx, appui.nz)
    if (jeu.lache || pousse < -0.6 || depuisDebut > reglages.parkour.dureeMur) return 'chute'

    // Le mur à droite ou à gauche : il file du côté où il allait déjà.
    const sens = Math.sign(corps.vx * appui.nz - corps.vz * appui.nx) || 1
    const [tx, tz] = [appui.nz * sens, -appui.nx * sens]
    if (jeu.ordres.x * tx + jeu.ordres.z * tz < -0.5 && jeu.ordres.force > 0) return 'chute'
    appui.allure = approcher(appui.allure, Math.max(appui.allure, reglages.course.lancee), POUSSEE * dt)
    corps.vx = tx * appui.allure - appui.nx * PLAQUAGE
    corps.vz = tz * appui.allure - appui.nz * PLAQUAGE

    const poids = reglages.parkour.poidsMur * (depuisDebut > ADHERENCE ? POIDS_FATIGUE : 1)
    const choc = corps.voler(terrain, poids, reglages.saut.chuteMax, dt)
    if (choc !== null) return seRecevoir(jeu, choc)
    jeu.tournerVers(tx, tz, dt)
    if (corps.vx * tx + corps.vz * tz < appui.allure * FREINE) return 'chute'

    // Au bout du mur, il continue tout droit.
    const mur = murAPortee(jeu, PORTEE_TENUE, (nx, nz) => nx * appui.nx + nz * appui.nz > 0.7)
    if (!mur || mur.coin) return 'chute'
    appui.nx = mur.x
    appui.nz = mur.z
    jeu.murCouru = faceDe(jeu, mur)
    return null
  },
}

const vitesseLeLong = ({ corps }: Jeu, { x, z }: Mur): number => Math.abs(corps.vx * z - corps.vz * x)

function murALonger(jeu: Jeu): Mur | null {
  const { corps, ordres } = jeu
  if (corps.auSol || ordres.force === 0 || jeu.lache || jeu.verrou > 0) return null
  const mur = murAPortee(jeu, PORTEE)
  if (!mur || mur.coin || memeFace(jeu, jeu.murCouru, mur)) return null
  const { x, z } = mur
  // Droit dans le mur, il grimpe. À l'opposé, il s'en va.
  const pousse = pousseVers(jeu, x, z)
  if (pousse > 0.8 || pousse < -0.45 || vaVers(jeu, x, z) < -1) return null
  const avance = ordres.x * corps.vx + ordres.z * corps.vz > 0
  return avance && vitesseLeLong(jeu, mur) > ALLURE_MIN && jeu.hauteurDuSol() > DECOLLE ? mur : null
}
