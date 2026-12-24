import { angleCourt, approcher, borner, enRadians } from '../../commun/maths'
import { MARCHE_EN_LAIR, RAYON } from '../corps'
import type { Jeu } from '../jeu'
import type { Mouvement } from '../mouvements/contrat'
import { seRecevoir } from '../mouvements/en-lair'
import { chercherUneAccroche } from './accroche'

/** Relâchée plus tôt que ça, la mèche tire quand même un instant. En secondes. */
const AU_MOINS = 0.15
/** Il touche le sol en se balançant : pendant ce temps-là, la corde l'en arrache. */
const DECOLLAGE = 0.35
/** Depuis le sol, il bondit. */
const BOND = 5
/** La corde se tend : elle freine ce qui l'éloigne, et en fait de la vitesse le long de l'arc. En m/s². */
const TENSION = 170
/** Son poids quand il descend, puis quand il remonte : il garde ainsi son élan. En m/s². */
const [POIDS_EN_BAS, POIDS_EN_HAUT] = [27, 17]
/** S'il pousse vers l'avant, il accélère jusqu'à la vitesse du balancier. Au-delà, l'air le freine. */
const POUSSEE = 11
const FREIN = 1.1
/** Sans rien demander, il se calme peu à peu. */
const CALME = 0.5
/** À cet angle devant lui, la corde ne le tient plus. En radians. */
const TROP_HAUT = 1.45
/** Il demande à repartir en arrière au-delà de cet angle. */
const EN_ARRIERE = 1.9
/** Un mur ou un plafond qui mange plus que cette part de son avance le décroche. Sinon, il glisse le long. */
const BLOQUE = 0.4

/** La corde d'encre entre lui et ce qu'elle tient. */
export interface Corde {
  /** Là où elle est collée, et la direction vers laquelle cette surface est tournée. */
  x: number
  y: number
  z: number
  nx: number
  ny: number
  nz: number
  /** Le côté où elle est partie : 1 à sa gauche, -1 à sa droite. */
  cote: number
  /** Il se balance dans ce plan, autour d'un point qui reste droit devant lui. En radians. */
  cap: number
  longueur: number
  but: number
  /** Son angle sous ce point : négatif derrière, positif devant. */
  angle: number
  /** Sa vitesse le long de l'arc, vers l'avant, et celle qui l'éloigne du point. */
  allure: number
  eloigne: number
}

export const sansCorde = (): Corde => ({ x: 0, y: 0, z: 0, nx: 0, ny: 1, nz: 0, cote: 0, cap: 0, longueur: 1, but: 1, angle: 0, allure: 0, eloigne: 0 })

/** Clic gauche gardé : sa mèche se colle en hauteur, le tire et le balance. Il part lancé quand il la lâche. */
export const meche: Mouvement = {
  nom: 'mèche',
  tient: true,
  coupe: true,

  peutCommencer(jeu) {
    const { corps, terrain } = jeu
    if (jeu.mecheDemandee <= 0 || jeu.lache || !corps.peutSeRelever(terrain)) return false
    // Au milieu d'un obstacle qu'il franchit, elle attend qu'il en soit sorti.
    if (terrain.mur(corps.x, corps.z, RAYON * 0.8, corps.y + MARCHE_EN_LAIR, corps.y + corps.debout)) return false
    return chercherUneAccroche(jeu) !== null
  },

  commencer(jeu) {
    const { corps, corde } = jeu
    const accroche = chercherUneAccroche(jeu)!
    const { devant, haut } = accroche
    if (corps.auSol) {
      corps.vy = Math.max(corps.vy, BOND)
      corps.quitterLeSol()
    }
    // Il garde toute sa vitesse, et la direction où il allait déjà.
    const cap = corps.vitesse > 4 ? accroche.cap + borner(angleCourt(corps.direction - accroche.cap), -1, 1) : accroche.cap
    Object.assign(corde, accroche, { cap, longueur: Math.hypot(devant, haut), angle: -Math.atan2(devant, haut) })
    const [cos, sin] = [Math.cos(corde.angle), Math.sin(corde.angle)]
    corde.allure = corps.vitesse * cos + corps.vy * sin
    corde.eloigne = corps.vitesse * sin - corps.vy * cos
    jeu.mecheDemandee = 0
    jeu.verrou = 0
    // Il a touché autre chose : les murs lui servent à nouveau.
    jeu.murCouru = jeu.murGrimpe = null
    jeu.sautsEnLAir = jeu.reglages.saut.enLAir
    jeu.signaler({ nom: 'mèche', genre: 'accrochée' })
  },

  avancer(jeu, dt) {
    const { corps, corde, terrain, ordres, depuisDebut } = jeu
    if (jeu.lache) return 'chute'
    if (jeu.sautDemande > 0) return sauter(jeu)
    if (!ordres.mecheGardee && depuisDebut >= AU_MOINS) return lacher(jeu)

    tourner(jeu, dt)
    const [avant, dessous] = place(jeu)
    balancer(jeu, dt)
    const [apres, encore] = place(jeu)
    const [avance, monte] = [apres - avant, encore - dessous]
    const [fx, fz] = [Math.sin(corde.cap), Math.cos(corde.cap)]
    const { x, y, z } = corps
    corps.vx = (fx * avance) / dt
    corps.vz = (fz * avance) / dt
    corps.vy = monte / dt
    const choc = corps.voler(terrain, 0, Infinity, dt)
    if (choc !== null) {
      if (depuisDebut > DECOLLAGE) return seRecevoir(jeu, choc)
      corps.quitterLeSol()
    }
    const fait = (corps.x - x) * fx + (corps.z - z) * fz
    if (bloque(fait, avance) || (monte > 0 && bloque(corps.y - y, monte))) return 'chute'
    if (corps.auMur && corps.vitesse > 1) corde.cap = corps.direction + (avance < 0 ? Math.PI : 0)
    if (corps.vitesse > 1) jeu.tournerVers(corps.vx, corps.vz, dt)
    return Math.abs(corde.angle) > TROP_HAUT && corde.angle * corde.allure > 0 ? lacher(jeu) : null
  },
}

/** Il a avancé bien moins que prévu. */
const bloque = (fait: number, prevu: number): boolean => Math.abs(prevu) > 1e-4 && fait / prevu < 1 - BLOQUE

/** Sa place par rapport au point du balancier : devant lui, et en hauteur. */
const place = ({ corde: { longueur, angle } }: Jeu): [number, number] => [Math.sin(angle) * longueur, -Math.cos(angle) * longueur]

/** Le plan du balancier tourne vers là où il pousse. S'il repart en arrière, il se retourne. */
function tourner({ corde, ordres, reglages }: Jeu, dt: number): void {
  if (ordres.force === 0) return
  const ecart = angleCourt(Math.atan2(ordres.x, ordres.z) - corde.cap)
  if (Math.abs(ecart) < EN_ARRIERE) {
    const limite = enRadians(reglages.grappins.virage) * ordres.force * dt
    corde.cap += borner(ecart, -limite, limite)
  } else if (corde.allure < 0) {
    corde.cap += Math.PI
    corde.angle *= -1
    corde.allure *= -1
  }
}

/** Un pendule dont la corde raccourcit. Elle est toujours tendue : ce qu'elle a perdu, elle ne le rend pas. */
function balancer({ corde, ordres, reglages }: Jeu, dt: number): void {
  const { tirage, vitesse } = reglages.grappins
  const [cos, sin] = [Math.cos(corde.angle), Math.sin(corde.angle)]
  const versLeBut = corde.longueur > corde.but
  const voulu = versLeBut ? -tirage : 0
  const dehors = (POIDS_EN_BAS * cos + corde.allure ** 2 / corde.longueur) * dt
  if (corde.eloigne + dehors > voulu) {
    const avant = corde.eloigne
    corde.eloigne = approcher(avant, voulu, TENSION * dt)
    // Ce que la corde retient devient de l'élan vers l'avant.
    const gagne = Math.max(0, avant ** 2 - corde.eloigne ** 2)
    if (avant > 0) corde.allure = Math.sqrt(corde.allure ** 2 + gagne) * (corde.allure < -2 ? -1 : 1)
  } else corde.eloigne += dehors

  const descend = corde.allure * sin < 0
  const demande = ordres.force > 0 ? Math.cos(Math.atan2(ordres.x, ordres.z) - corde.cap) * ordres.force : 0
  let force = -(descend || demande <= 0 ? POIDS_EN_BAS : POIDS_EN_HAUT) * sin - (corde.eloigne * corde.allure) / corde.longueur
  if (Math.abs(corde.allure) < vitesse || demande * corde.allure < 0) force += POUSSEE * demande
  else force -= FREIN * corde.allure
  if (ordres.force === 0) force -= CALME * corde.allure
  corde.allure += force * dt
  corde.angle += (corde.allure / corde.longueur) * dt
  corde.longueur = Math.max(1, corde.longueur + corde.eloigne * dt)
}

/** Il lâche : son élan l'emporte, un peu plus vite et un peu plus haut. */
function lacher(jeu: Jeu): string {
  const { corps, reglages } = jeu
  if (jeu.depuisDebut > 0.3) {
    const elan = 1 + reglages.grappins.elan / 100
    corps.vx *= elan
    corps.vz *= elan
    if (corps.vy > -2) corps.vy = corps.vy * elan + reglages.grappins.envol
  }
  jeu.signaler({ nom: 'mèche', genre: 'lâchée' })
  return corps.vy > 0 ? 'envol' : 'chute'
}

/** Espace : il se détache en sautant. */
function sauter(jeu: Jeu): string {
  const { corps, reglages } = jeu
  corps.vy = Math.max(corps.vy, 0) * 0.6 + reglages.saut.impulsion
  jeu.sautDemande = 0
  jeu.appuiNeuf = false
  jeu.signaler({ nom: 'mèche', genre: 'lâchée' })
  return 'envol'
}
