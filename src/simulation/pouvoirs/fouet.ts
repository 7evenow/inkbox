import { approcher, borner } from '../../commun/maths'
import { MARCHE_EN_LAIR, RAYON } from '../corps'
import type { Jeu } from '../jeu'
import { barre } from '../mouvements/barre'
import type { Mouvement } from '../mouvements/contrat'
import { monter } from '../mouvements/en-lair'
import { poteau } from '../mouvements/poteau'
import { type Bord, chercherUnBord } from './bord'

/** Le temps que le fouet met à atteindre le bord : il garde son élan. En secondes. */
const LANCER = 0.06
/** La vitesse à laquelle il part au moins, et avec quelle force le fouet l'accélère. */
const DEPART = 9
const TRACTION = 130
/** Bloqué par quelque chose pendant ce temps-là, il lâche. Il avance alors de moins que cette part. */
const PATIENCE = 0.12
const BLOQUE = 0.35
const TROP_LONG = 2.5
/** En arrivant sur le bord sans rien demander : la part de vitesse qu'il garde, ses limites, et un petit bond pour passer dessus. */
const GARDE = 0.5
const [SORTIE_MIN, SORTIE_MAX] = [8, 12]
const PETIT_BOND = 2
/** Propulsé sans direction, il monte surtout. */
const SANS_DIRECTION = 0.4

/** Le fouet et ce qu'il tient. */
export interface Fouet extends Bord {
  /** Le côté de la main qui le tient : 1 la gauche, -1 la droite. */
  cote: number
  allure: number
  /** Temps qu'il lui reste avant d'arriver. */
  reste: number
  /** Espace est tombé au bon moment : il repartira du bord. */
  pret: boolean
  bloque: number
}

export const sansFouet = (): Fouet => ({ genre: 'bord', x: 0, y: 0, z: 0, nx: 0, nz: 1, piedsX: 0, piedsY: 0, piedsZ: 0, cote: 1, allure: 0, reste: 0, pret: false, bloque: 0 })

/** Ce qu'il attrape en arrivant. */
const PRISES = { barre, poteau }

/** E : un fouet d'encre part de sa main, s'enroule sur le bord qu'il regarde, et le tire dessus. */
export const fouet: Mouvement = {
  nom: 'fouet',
  tient: true,
  coupe: true,

  peutCommencer(jeu) {
    const { corps, terrain } = jeu
    if (jeu.fouetDemande <= 0 || jeu.lache || !corps.peutSeRelever(terrain)) return false
    // Au milieu d'un obstacle qu'il franchit, il attend d'en être sorti.
    if (terrain.mur(corps.x, corps.z, RAYON * 0.8, corps.y + MARCHE_EN_LAIR, corps.y + corps.debout)) return false
    return chercherUnBord(jeu) !== null
  },

  commencer(jeu) {
    const { corps, fouet: tenu } = jeu
    const bord = chercherUnBord(jeu)!
    const versLaGauche = (bord.x - corps.x) * Math.cos(corps.cap) - (bord.z - corps.z) * Math.sin(corps.cap)
    Object.assign(tenu, bord, { cote: versLaGauche > 0 ? 1 : -1, pret: false, bloque: 0 })
    const [dx, dy, dz, distance] = chemin(jeu)
    tenu.allure = Math.max(DEPART, corps.vx * dx + corps.vy * dy + corps.vz * dz)
    tenu.reste = LANCER + distance / jeu.reglages.grappins.traction
    corps.quitterLeSol()
    jeu.fouetDemande = 0
    jeu.appuiNeuf = false
    jeu.sautDemande = 0
    jeu.verrou = 0
    jeu.priseLachee = null
    jeu.murCouru = jeu.murGrimpe = null
    jeu.sautsEnLAir = jeu.reglages.saut.enLAir
    jeu.signaler({ nom: 'fouet', genre: 'accrochée' })
  },

  avancer(jeu, dt) {
    const { corps, fouet: tenu, terrain, reglages } = jeu
    const { traction, fenetre } = reglages.grappins
    if (jeu.lache || jeu.depuisDebut > TROP_LONG) return lacher(jeu)
    // Espace ne compte qu'à l'arrivée. Trop tôt, il ne se passe rien.
    if (jeu.appuiNeuf) {
      jeu.appuiNeuf = false
      jeu.sautDemande = 0
      if (tenu.reste < fenetre / 2) tenu.pret = true
    }
    if (tenu.genre !== 'bord' && PRISES[tenu.genre].peutCommencer(jeu)) return arriver(jeu, tenu.genre)

    const [dx, dy, dz, distance] = chemin(jeu)
    const tire = jeu.depuisDebut >= LANCER
    if (tire) {
      tenu.allure = approcher(tenu.allure, traction, TRACTION * dt)
      if (distance <= tenu.allure * dt) return tenu.genre === 'bord' ? arriver(jeu, null) : lacher(jeu)
      corps.vx = dx * tenu.allure
      corps.vy = dy * tenu.allure
      corps.vz = dz * tenu.allure
    }
    tenu.reste = distance / Math.max(tenu.allure, traction * 0.7) + Math.max(0, LANCER - jeu.depuisDebut)
    // Il frôle le sol sans s'y poser.
    if (corps.voler(terrain, 0, Infinity, dt) !== null) corps.quitterLeSol()
    if (tire) {
      const gagne = distance - chemin(jeu)[3]
      tenu.bloque = gagne < tenu.allure * dt * BLOQUE ? tenu.bloque + dt : 0
      if (tenu.bloque > PATIENCE) return lacher(jeu)
    }
    if (Math.hypot(dx, dz) > 0.1) jeu.tournerVers(dx, dz, dt)
    return null
  },
}

/** Espace au bon moment, juste avant ou juste après être arrivé : il repart du bord, plus haut et plus vite. */
export const propulsion: Mouvement = {
  nom: 'propulsion',
  coupe: true,

  peutCommencer: (jeu) => jeu.appuiNeuf && jeu.sautDemande > 0 && jeu.depuisRebord < jeu.reglages.grappins.fenetre / 2,

  commencer(jeu) {
    const { corps, ordres, reglages } = jeu
    const { propulseVite, propulseHaut } = reglages.grappins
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
    jeu.signaler({ nom: 'propulsion' })
  },

  avancer: (jeu, dt) => monter(jeu, dt, true) ?? 'envol',
}

/** La direction jusqu'à l'endroit où il arrive, et la distance. */
function chemin({ corps, fouet: { piedsX, piedsY, piedsZ } }: Jeu): [number, number, number, number] {
  const [ex, ey, ez] = [piedsX - corps.x, piedsY - corps.y, piedsZ - corps.z]
  const distance = Math.hypot(ex, ey, ez) || 1e-6
  return [ex / distance, ey / distance, ez / distance, distance]
}

/** `prise` : la barre ou le poteau qu'il attrape. Sinon, il passe par-dessus le bord et continue de courir. */
function arriver(jeu: Jeu, prise: string | null): string {
  const { corps, ordres, fouet: tenu } = jeu
  jeu.depuisRebord = 0
  jeu.signaler({ nom: 'fouet', genre: 'lâchée' })
  if (tenu.pret) return 'propulsion'
  if (prise) return prise
  const { nx, nz, allure } = tenu
  const entre = (x: number, z: number): boolean => x * nx + z * nz < -0.3
  let direction = Math.atan2(-nx, -nz)
  if (ordres.force > 0 && entre(ordres.x, ordres.z)) direction = Math.atan2(ordres.x, ordres.z)
  else if (corps.vitesse > 1 && entre(corps.vx / corps.vitesse, corps.vz / corps.vitesse)) direction = corps.direction
  corps.filer(direction, borner(allure * GARDE, SORTIE_MIN, SORTIE_MAX))
  corps.vy = PETIT_BOND
  jeu.verrouiller(0.12, 0.12)
  return 'chute'
}

function lacher(jeu: Jeu): string {
  jeu.signaler({ nom: 'fouet', genre: 'lâchée' })
  return jeu.corps.vy > 0 ? 'envol' : 'chute'
}
