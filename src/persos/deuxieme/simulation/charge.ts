import { angleCourt, approcher, borner, enRadians } from '../../../commun/maths'
import { chercherMur } from '../../../simulation/abords'
import { RAYON } from '../../../simulation/corps'
import { pousseVers, vaVers } from '../../../simulation/mouvements/au-mur'
import { pivoter, routeVoulue, suivreLeSol } from '../../../simulation/mouvements/au-sol'
import type { Mur } from '../../../simulation/terrain'
import { contourner, suivreLeDetour } from './detour'
import type { GenreDExplosion } from './evenements'
import type { Jeu, Mouvement } from './jeu'
import { veutRemonter } from './vol'

/** Au-delà de cet angle, en degrés, elle repart dans l'autre sens : elle se retourne et dérape, freinée d'autant, en m/s², jusqu'à être presque arrêtée, en m/s. */
const [DEMI_TOUR, FREIN, ARRETEE] = [115, 125, 2]
/** La première explosion la jette tout de suite à cette part de sa vitesse. */
const JETEE = 0.8
/** Un plongeon l'a lancée plus vite que sa charge : au ras du sol, elle n'en perd que tant, en m/s². Sur un mur, bien plus. */
const [GARDE_SON_ELAN, SUR_UN_MUR] = [7, 26]
/** Un virage finit en douceur : elle rejoint sa route à cette vivacité, sans tourner plus vite que son réglage. */
const VIF = 11
/** Au sol, elle ne monte sur un mur que si elle pousse au moins autant vers lui. En vol, il lui faut presque foncer dedans : elle frôle les façades. Sinon, en l'air, il suffit de le longer. */
const [VERS_LE_MUR, EN_VOL, LE_LONG] = [0.3, 0.55, -0.35]
/** Elle rejoint un mur à cette distance, en plus de ce qu'elle parcourt pendant ce temps-là. Elle le tient d'un peu plus loin. */
const [PORTEE, AVANCE, TENUE] = [0.12, 0.02, 0.55]
const PORTEE_EN_LAIR = 0.45
/** Elle commence sur le mur au moins à cette vitesse. */
const ELAN_MIN = 9
/** Elle se plaque contre le mur, pour en suivre l'arrondi. Elle contourne ce qui en dépasse, vu d'aussi loin au-dessus de sa tête. */
const [PLAQUAGE, DEPASSE] = [3, 1]
const CONTRE = RAYON + 0.05
/** Sans direction, elle continue sur sa lancée ce temps-là, puis se décolle. */
const SURSIS = 0.2
/** Maj lâché en pleine montée, il lui reste au plus cette vitesse vers le haut. */
const RESTE = 11
/** À moins de ça, un plafond l'arrête. Elle se décolle alors, et ne revient qu'après ce temps. */
const [ARRETE, REVIENT] = [0.5, 0.3]

/** Au bout du mur, au-delà de cette vitesse vers le haut, une dernière explosion l'envoie en l'air. En m/s. */
const SE_JETTE = 6
/** Elle arrive face au mur au moins à cette vitesse, en m/s, et à cet angle près : un pied s'y pose. Le long du mur, jamais. */
const [VITE, DE_FACE] = [7, enRadians(50)]

/** Maj gardé, au sol : ses explosions la portent juste au-dessus de lui, les bras en arrière. */
export const charge: Mouvement = {
  nom: 'charge',

  peutCommencer: (jeu) => jeu.corps.auSol && veutCharger(jeu) && jeu.ordres.force > 0,

  commencer(jeu) {
    const { corps, ordres, pouvoirs } = jeu
    const { vitesse, cadence } = pouvoirs.reglages.charge
    pouvoirs.derape = false
    // D'une réception ou d'un mur, elle est déjà lancée : ses mains claquent, sans plus.
    pouvoirs.avantUnCoup = 0
    if (corps.vitesse > vitesse * JETEE) return
    const { voulu } = routeVoulue(jeu)
    if (corps.vitesse > 5 && Math.abs(angleCourt(voulu - corps.direction)) > enRadians(DEMI_TOUR)) return
    pouvoirs.avantUnCoup = cadence
    const tour = angleCourt(voulu - corps.cap)
    corps.filer(voulu, Math.max(corps.vitesse, vitesse * JETEE * ordres.force))
    exploser(jeu, 'départ', auSol(voulu), 0.7, tour)
  },

  avancer(jeu, dt) {
    const { corps, ordres, pouvoirs } = jeu
    const { semis } = pouvoirs.speciaux
    if (!veutCharger(jeu) || (ordres.force === 0 && !semis)) return 'course'
    if (veutRemonter(jeu)) return 'vol'
    // En semant sa traînée, elle file droit même s'il ne pousse rien.
    const { voulu, force } = ordres.force === 0 ? { voulu: corps.direction, force: 1 } : routeVoulue(jeu)
    const { angle, vitesse } = piloter(jeu, { angle: corps.direction, vitesse: corps.vitesse }, voulu, force, auSol, GARDE_SON_ELAN, dt)
    corps.filer(angle, vitesse)
    // Quand elle dérape, elle regarde déjà là où elle repart.
    pivoter(jeu, vitesse > 1 && !pouvoirs.derape ? angle : voulu, dt)
    const coup = pouvoirs.derape ? null : pouvoirs.claquer(pouvoirs.reglages.charge.cadence, dt)
    if (coup !== null) exploser(jeu, 'charge', [Math.sin(angle) * 0.88, 0.47, Math.cos(angle) * 0.88], coup)
    // Maj lâché, elle est déjà lancée.
    jeu.elan = 1
    return suivreLeSol(jeu, dt)
  },
}

/** Maj gardé, contre un mur : un pied s'y pose, et elle repart vers le haut, ou dans tous les sens. Au bout, elle s'envole. */
export const chargeMurale: Mouvement = {
  nom: 'charge murale',
  tient: true,
  rend: true,
  mur: true,

  peutCommencer: (jeu) => murACharger(jeu) !== null,

  commencer(jeu) {
    const { appui, corps, pouvoirs } = jeu
    const mur = murACharger(jeu)!
    // Ce qui allait vers le mur part vers le haut : elle ne perd rien de sa vitesse.
    const leLong = corps.vx * mur.z - corps.vz * mur.x
    const versLui = Math.max(0, vaVers(jeu, mur.x, mur.z))
    prendre(jeu, mur, leLong, versLui + (corps.auSol ? 0 : corps.vy))
    if (corps.auSol) corps.quitterLeSol()
    jeu.murCouru = jeu.murGrimpe = null
    pouvoirs.sansDirection = 0
    pouvoirs.detour = null
    pouvoirs.derape = false
    pouvoirs.appui = versLui > VITE && Math.abs(appui.angle) < DE_FACE ? pouvoirs.reglages.charge.appui : 0
  },

  avancer(jeu, dt) {
    const { corps, appui, ordres, terrain, pouvoirs } = jeu
    if (jeu.sautDemande > 0) return 'appui mural'
    if (!veutCharger(jeu)) return decoller(jeu)
    if (pouvoirs.sansDirection > SURSIS) {
      jeu.verrouiller(REVIENT, REVIENT)
      return decoller(jeu)
    }

    if (pouvoirs.detour) {
      if (!suivreLeDetour(jeu, pouvoirs.detour, dt)) return null
      pouvoirs.detour = null
      corps.vy = appui.allure
    }

    // Un pied sur le mur, elle se ramasse un instant. Toute sa vitesse repart ensuite vers le haut.
    if (pouvoirs.appui > 0) {
      pouvoirs.appui -= dt
      corps.vx = -appui.nx * PLAQUAGE
      corps.vz = -appui.nz * PLAQUAGE
      corps.vy = 0
      // Partie du sol, elle le frôle encore : elle ne s'y repose pas.
      if (corps.voler(terrain, 0, Infinity, dt) !== null) corps.quitterLeSol()
      jeu.tournerVers(-appui.nx, -appui.nz, dt)
      if (pouvoirs.appui > 0) return null
      pouvoirs.avantUnCoup = pouvoirs.reglages.charge.cadence
      exploser(jeu, 'appui', [0, 1, 0], 0.8)
    }

    // Vers le mur, elle monte. À l'opposé, elle descend. De côté, elle file le long.
    let { nx, nz } = appui
    const surLeMur = (angle: number): Sens => [Math.sin(angle) * nz, Math.cos(angle), -Math.sin(angle) * nx]
    if (ordres.force > 0) {
      const voulu = Math.atan2(ordres.x * nz - ordres.z * nx, pousseVers(jeu, nx, nz))
      const { angle, vitesse } = piloter(jeu, { angle: appui.angle, vitesse: appui.allure }, voulu, ordres.force, surLeMur, SUR_UN_MUR, dt)
      appui.angle = angle
      appui.allure = vitesse
    }
    const leLong = Math.sin(appui.angle) * appui.allure
    const monte = Math.cos(appui.angle) * appui.allure
    const coup = pouvoirs.claquer(pouvoirs.reglages.charge.cadence, dt)
    if (coup !== null) exploser(jeu, 'mur', surLeMur(appui.angle), coup)
    // Elle finit de rejoindre le mur sur sa lancée, puis s'y plaque.
    const depasse = terrain.mur(corps.x, corps.z, CONTRE, corps.y + 0.4, corps.y + corps.hauteur + DEPASSE, (_, mx, mz) => mx * nx + mz * nz > 0.6)
    const versLeMur = depasse ? -Math.max(0, depasse.profondeur - 0.02) / dt : corps.auMur ? PLAQUAGE : appui.allure
    corps.vx = nz * leLong - nx * versLeMur
    corps.vz = -nx * leLong - nz * versLeMur
    corps.vy = monte
    const { x, z } = corps
    if (corps.voler(terrain, 0, Infinity, dt) !== null) return toucherLeSol(jeu, leLong, -monte)
    // Un plafond, ou un toit qui avance trop. Un store, une corniche : une explosion l'en écarte, et elle repasse par-dessus.
    const arrete = monte > ARRETE && corps.vy < ARRETE
    if (arrete && ordres.force > 0 && Math.cos(appui.angle) > 0.6) {
      pouvoirs.detour = contourner(jeu)
      if (pouvoirs.detour) {
        appui.angle = 0
        appui.allure = Math.max(monte, ELAN_MIN)
        exploser(jeu, 'appui', [nx * 0.8, 0.6, nz * 0.8], 0.8)
        return null
      }
    }
    if (arrete) appui.allure = Math.abs(leLong)
    pouvoirs.sansDirection = ordres.force > 0 && !(arrete && appui.allure < 1) ? 0 : pouvoirs.sansDirection + dt

    // Un autre mur en travers de sa route : elle passe dessus sans s'arrêter.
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
    // Droit vers le haut, elle fait face au mur. Le long, elle regarde où elle va.
    const [versX, versZ] = [appui.nz * leLong - appui.nx * Math.abs(monte), -appui.nx * leLong - appui.nz * Math.abs(monte)]
    if (Math.hypot(versX, versZ) > 0.5) jeu.tournerVers(versX, versZ, dt)
    return null
  },
}

const veutCharger = (jeu: Jeu): boolean => jeu.pouvoirs.fonce && !jeu.lache

/** Où elle va et à quelle vitesse, un pas plus tard. `voulu` : l'angle demandé. `sens` : ce que vaut un angle dans la ville. `freine` : ce qu'elle perd quand elle va déjà plus vite que sa charge, en m/s². */
function piloter(jeu: Jeu, { angle, vitesse }: Cap, voulu: number, force: number, sens: (angle: number) => Sens, freine: number, dt: number): Cap {
  const { pouvoirs } = jeu
  const { reglages, speciaux: { semis } } = pouvoirs
  const { charge } = reglages
  const allure = semis ? reglages.speciaux.allure : charge.vitesse
  const ecart = angleCourt(voulu - angle)
  if (Math.abs(ecart) > enRadians(DEMI_TOUR) && vitesse > ARRETEE) {
    // Déjà retournée, elle glisse encore : une explosion l'arrête, une autre la jette dans l'autre sens.
    if (!pouvoirs.derape) exploser(jeu, 'frein', sens(voulu), 0.7, ecart)
    pouvoirs.derape = true
    const reste = vitesse - FREIN * dt
    if (reste > ARRETEE) return { angle, vitesse: reste }
    pouvoirs.avantUnCoup = charge.cadence
    exploser(jeu, 'départ', sens(voulu), 0.8)
    pouvoirs.derape = false
    return { angle: voulu, vitesse: allure * JETEE * force }
  }
  pouvoirs.derape = false
  // Presque arrêtée, elle part tout de suite du bon côté.
  const tour = vitesse < ARRETEE ? ecart : borner(ecart * VIF, -enRadians(charge.virage), enRadians(charge.virage)) * dt
  return { angle: angle + tour, vitesse: approcher(vitesse, allure * force, (vitesse > allure && force > 0.9 ? freine : charge.depart) * dt) }
}

/** Une explosion de ses deux mains, qui la pousse dans ce sens. */
function exploser(jeu: Jeu, genre: GenreDExplosion, [dx, dy, dz]: Sens, force: number, tour = 0): void {
  jeu.signaler({ nom: 'explosion', genre, dx, dy, dz, force, tour })
}

/** Une direction dans la ville, de longueur 1. */
type Sens = readonly [number, number, number]
const auSol = (angle: number): Sens => [Math.sin(angle), 0, Math.cos(angle)]

interface Cap {
  angle: number
  vitesse: number
}

/** Elle prend appui sur ce mur. `appui.angle` : 0 droit vers le haut, positif vers sa gauche quand elle lui fait face. */
function prendre({ appui }: Jeu, mur: Mur, leLong: number, monte: number): void {
  appui.nx = mur.x
  appui.nz = mur.z
  appui.angle = Math.atan2(leLong, monte)
  appui.allure = Math.max(ELAN_MIN, Math.hypot(leLong, monte))
  appui.rotation = 0
}

/** Elle ne charge plus : la suite se fait comme d'habitude, sur ce qui lui reste d'élan. */
function decoller({ corps }: Jeu): string {
  corps.vy = Math.min(corps.vy, RESTE)
  return corps.vy > 0 ? 'envol' : 'chute'
}

/** Plus de mur : elle garde toute sa vitesse, vers le haut comme de côté. */
function senvoler(jeu: Jeu, leLong: number, monte: number): string {
  const { corps, appui } = jeu
  corps.vx = appui.nz * leLong
  corps.vz = -appui.nx * leLong
  corps.vy = monte
  jeu.tempsDepuisLeBord = Infinity
  if (monte > SE_JETTE) exploser(jeu, 'bout', [0, 1, 0], 0.7)
  return monte > 0 ? 'envol' : 'chute'
}

/** Elle redescend du mur, et continue au sol sans choc. */
function toucherLeSol({ corps, appui }: Jeu, leLong: number, descend: number): string {
  corps.vx = appui.nz * leLong + appui.nx * Math.max(0, descend)
  corps.vz = -appui.nx * leLong + appui.nz * Math.max(0, descend)
  return 'charge'
}

function murACharger(jeu: Jeu): Mur | null {
  const { corps, terrain, ordres } = jeu
  if (!veutCharger(jeu) || ordres.force === 0 || jeu.verrou > 0 || (corps.auSol && jeu.pouvoirs.seCharge)) return null
  const pousse = corps.auSol ? VERS_LE_MUR : jeu.mouvement === 'vol' ? EN_VOL : LE_LONG
  const portee = Math.min(TENUE, (corps.auSol ? PORTEE : PORTEE_EN_LAIR) + corps.vitesse * AVANCE)
  const mur = chercherMur(terrain, corps, portee, (nx, nz) => pousseVers(jeu, nx, nz) > pousse && vaVers(jeu, nx, nz) > -2)
  return mur && !mur.coin ? mur : null
}
