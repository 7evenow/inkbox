import { angleCourt, approcher, borner, enRadians } from '../../../../commun/maths'
import { chercherMur } from '../../../../simulation/abords'
import { RAYON } from '../../../../simulation/corps'
import { pousseVers, vaVers } from '../../../../simulation/mouvements/au-mur'
import { pivoter, routeVoulue, suivreLeSol } from '../../../../simulation/mouvements/au-sol'
import type { Mur } from '../../../../simulation/terrain'
import type { Jeu, Mouvement } from '../jeu'

/** Pour repartir dans l'autre sens, il freine d'un coup, au-delà de cet angle, en degrés. En m/s². */
const [DEMI_TOUR, FREIN] = [110, 120]
/** Il quitte le sol pour le mur s'il pousse au moins autant vers lui. En l'air, il suffit de le longer. */
const [VERS_LE_MUR, LE_LONG] = [0.3, -0.35]
/** Il rejoint un mur à cette distance, en plus de ce qu'il parcourt pendant ce temps-là. Il le tient d'un peu plus loin. */
const [PORTEE, AVANCE, TENUE] = [0.12, 0.02, 0.55]
/** En l'air, il l'attrape de plus loin. */
const PORTEE_EN_LAIR = 0.45
/** Il commence sur le mur au moins à cette vitesse. */
const ELAN_MIN = 9
/** Il se plaque contre le mur, pour en suivre l'arrondi. Il contourne ce qui en dépasse, vu d'aussi loin au-dessus de sa tête. */
const [PLAQUAGE, DEPASSE] = [3, 1]
const CONTRE = RAYON + 0.05
/** Sans direction, il continue sur sa lancée ce temps-là, puis se décolle. */
const SURSIS = 0.2
/** Maj lâché en pleine montée, il lui reste au plus cette vitesse vers le haut. */
const RESTE = 11
/** À moins de ça, un plafond l'arrête. Il se décolle alors, et ne revient qu'après ce temps. */
const [ARRETE, REVIENT] = [0.5, 0.3]

/** Maj gardé, au sol : il se change en encre et file, bien plus vite qu'en courant. */
export const courseDEncre: Mouvement = {
  nom: 'course d’encre',
  encre: true,

  peutCommencer: (jeu) => jeu.corps.auSol && enEncre(jeu) && jeu.ordres.force > 0,

  commencer() {},

  avancer(jeu, dt) {
    const { corps } = jeu
    const { reglages } = jeu.pouvoirs
    if (!enEncre(jeu) || jeu.ordres.force === 0) return 'course'
    const { encre, encreDepart, encreVirage } = reglages.pouvoirs
    const { voulu, force } = routeVoulue(jeu)
    const depart = { angle: corps.direction, vitesse: corps.vitesse }
    const { angle, vitesse } = viser(depart, voulu, encre * force, encreDepart, encreVirage, dt)
    corps.filer(angle, vitesse)
    pivoter(jeu, vitesse > 1 ? angle : voulu, dt)
    // Redevenu lui-même, il est déjà lancé.
    jeu.elan = 1
    return suivreLeSol(jeu, dt)
  },
}

/** Maj gardé, contre un mur : il court dessus dans tous les sens, même droit vers le haut. Au bout, il s'envole sur son élan. */
export const murDEncre: Mouvement = {
  nom: 'mur d’encre',
  encre: true,
  tient: true,
  rend: true,
  mur: true,

  peutCommencer: (jeu) => murACourir(jeu) !== null,

  commencer(jeu) {
    const { corps } = jeu
    const mur = murACourir(jeu)!
    // Ce qui allait vers le mur part vers le haut : il ne perd rien de sa vitesse.
    const leLong = corps.vx * mur.z - corps.vz * mur.x
    const versLui = Math.max(0, vaVers(jeu, mur.x, mur.z))
    const vy = corps.auSol ? 0 : corps.vy
    prendre(jeu, mur, leLong, versLui + vy)
    if (corps.auSol) corps.quitterLeSol()
    jeu.murCouru = jeu.murGrimpe = null
    jeu.pouvoirs.sansDirection = 0
    jeu.signaler({ nom: 'course d’encre', genre: 'mur' })
  },

  avancer(jeu, dt) {
    const { corps, appui, ordres, terrain } = jeu
    const { reglages } = jeu.pouvoirs
    const { encre, encreDepart, encreVirage } = reglages.pouvoirs
    if (jeu.sautDemande > 0) return 'appui mural'
    if (!enEncre(jeu)) return decoller(jeu)
    if (jeu.pouvoirs.sansDirection > SURSIS) {
      jeu.verrouiller(REVIENT, REVIENT)
      return decoller(jeu)
    }

    // Vers le mur, il monte. À l'opposé, il descend. De côté, il file le long.
    let { nx, nz } = appui
    if (ordres.force > 0) {
      const voulu = Math.atan2(ordres.x * nz - ordres.z * nx, pousseVers(jeu, nx, nz))
      const { angle, vitesse } = viser({ angle: appui.angle, vitesse: appui.allure }, voulu, encre * ordres.force, encreDepart, encreVirage, dt)
      appui.angle = angle
      appui.allure = vitesse
    }
    const leLong = Math.sin(appui.angle) * appui.allure
    const monte = Math.cos(appui.angle) * appui.allure
    // Il finit de rejoindre le mur sur sa lancée, puis s'y plaque.
    const depasse = terrain.mur(corps.x, corps.z, CONTRE, corps.y + 0.4, corps.y + corps.hauteur + DEPASSE, (_, mx, mz) => mx * nx + mz * nz > 0.6)
    const versLeMur = depasse ? -Math.max(0, depasse.profondeur - 0.02) / dt : corps.auMur ? PLAQUAGE : appui.allure
    corps.vx = nz * leLong - nx * versLeMur
    corps.vz = -nx * leLong - nz * versLeMur
    corps.vy = monte
    const { x, z } = corps
    if (corps.voler(terrain, 0, Infinity, dt) !== null) return toucherLeSol(jeu, leLong, -monte)
    // Un plafond, ou un toit qui avance trop.
    const arrete = monte > ARRETE && corps.vy < ARRETE
    if (arrete) appui.allure = Math.abs(leLong)
    jeu.pouvoirs.sansDirection = ordres.force > 0 && !(arrete && appui.allure < 1) ? 0 : jeu.pouvoirs.sansDirection + dt

    // Un autre mur en travers de sa route : il passe dessus sans s'arrêter.
    const sens = Math.sign(leLong)
    const avance = ((corps.x - x) * nz - (corps.z - z) * nx) * sens
    const enTravers = avance < Math.abs(leLong) * dt * 0.5 ? chercherMur(terrain, corps, PORTEE, (mx, mz) => (mx * nz - mz * nx) * sens < -0.5) : null
    if (enTravers && !enTravers.coin) prendre(jeu, enTravers, 0, Math.hypot(leLong, monte))
    else {
      const mur = chercherMur(terrain, corps, TENUE, (mx, mz) => mx * nx + mz * nz > 0.6)
      if (!mur || mur.coin) return senvoler(jeu, leLong, monte)
      nx = appui.nx = mur.x
      nz = appui.nz = mur.z
    }
    // Droit vers le haut, il fait face au mur. Le long, il regarde où il va.
    const [versX, versZ] = [appui.nz * leLong - appui.nx * Math.abs(monte), -appui.nx * leLong - appui.nz * Math.abs(monte)]
    if (Math.hypot(versX, versZ) > 0.5) jeu.tournerVers(versX, versZ, dt)
    return null
  },
}

const enEncre = (jeu: Jeu): boolean => jeu.pouvoirs.gardes.encre && !jeu.lache

/** Où il va et à quelle vitesse, un pas plus tard. `voulu` : l'angle demandé. `virage` : en degrés par seconde. */
function viser({ angle, vitesse }: Cap, voulu: number, but: number, poussee: number, virage: number, dt: number): Cap {
  const ecart = angleCourt(voulu - angle)
  if (Math.abs(ecart) > enRadians(DEMI_TOUR) && vitesse > 0) {
    const reste = vitesse - FREIN * dt
    return reste > 0 ? { angle, vitesse: reste } : { angle: voulu, vitesse: 0 }
  }
  // Presque arrêté, il part tout de suite du bon côté.
  const tour = vitesse < 2 ? ecart : borner(ecart, -enRadians(virage) * dt, enRadians(virage) * dt)
  return { angle: angle + tour, vitesse: approcher(vitesse, but, poussee * dt) }
}

interface Cap {
  angle: number
  vitesse: number
}

/** Il pose les pieds sur ce mur. `appui.angle` : 0 droit vers le haut, positif vers sa gauche quand il lui fait face. */
function prendre({ appui }: Jeu, mur: Mur, leLong: number, monte: number): void {
  appui.nx = mur.x
  appui.nz = mur.z
  appui.angle = Math.atan2(leLong, monte)
  appui.allure = Math.max(ELAN_MIN, Math.hypot(leLong, monte))
  appui.rotation = 0
}

/** Il ne court plus en encre : la suite se fait comme d'habitude, sur ce qui lui reste d'élan. */
function decoller({ corps }: Jeu): string {
  corps.vy = Math.min(corps.vy, RESTE)
  return corps.vy > 0 ? 'envol' : 'chute'
}

/** Plus de mur sous ses pieds : il garde toute sa vitesse, vers le haut comme de côté. */
function senvoler(jeu: Jeu, leLong: number, monte: number): string {
  const { corps, appui } = jeu
  corps.vx = appui.nz * leLong
  corps.vz = -appui.nx * leLong
  corps.vy = monte
  jeu.tempsDepuisLeBord = Infinity
  jeu.signaler({ nom: 'course d’encre', genre: 'envol' })
  return monte > 0 ? 'envol' : 'chute'
}

/** Il redescend du mur en courant, et continue au sol sans choc. */
function toucherLeSol(jeu: Jeu, leLong: number, descend: number): string {
  const { corps, appui } = jeu
  corps.vx = appui.nz * leLong + appui.nx * Math.max(0, descend)
  corps.vz = -appui.nx * leLong + appui.nz * Math.max(0, descend)
  return 'course d’encre'
}

function murACourir(jeu: Jeu): Mur | null {
  const { corps, terrain, ordres } = jeu
  if (!enEncre(jeu) || ordres.force === 0 || jeu.verrou > 0 || (corps.auSol && jeu.sautDemande > 0)) return null
  const pousse = corps.auSol ? VERS_LE_MUR : LE_LONG
  const portee = Math.min(TENUE, (corps.auSol ? PORTEE : PORTEE_EN_LAIR) + corps.vitesse * AVANCE)
  const mur = chercherMur(terrain, corps, portee, (nx, nz) => pousseVers(jeu, nx, nz) > pousse && vaVers(jeu, nx, nz) > -2)
  return mur && !mur.coin ? mur : null
}
