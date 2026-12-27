import { angleCourt, borner, enRadians, palier } from '../../../commun/maths'
import type { Effet } from '../../../simulation/adversaires/effets'
import type { Mannequin } from '../../../simulation/adversaires/mannequin'
import { suivreLeSol } from '../../../simulation/mouvements/au-sol'
import { seRecevoir } from '../../../simulation/mouvements/en-lair'
import { secondSaut } from '../../../simulation/mouvements/second-saut'
import { coup } from './combat/coup'
import type { Jeu, Mouvement } from './jeu'
import { emporter, PERCUTE } from './speciaux'

/** Elle se tasse, les deux mains derrière elle, pendant ce temps-là. Contre un mur, ses jambes la reçoivent pendant celui-ci. En secondes. */
export const [SE_TASSE, AU_MUR] = [0.17, 0.15]
/** En se tassant, son élan d'avant s'use à cette vivacité. */
const FREINE = 9
/** Ce qu'il lève le regard, elle le monte un peu plus : la caméra ne va pas jusqu'à la verticale. Presque droit compte pour droit, et du sol elle ne pique pas. En l'air, il faut vraiment regarder en bas. En radians. */
const [PLUS_RAIDE, PRESQUE_DROIT, VERS_LE_BAS] = [1.5, 0.08, 0.36]
const [MONTE_AU_PLUS, PLONGE_AU_PLUS] = [enRadians(78), enRadians(65)]
/** En route, son regard la courbe encore un peu : au plus de tant, en radians par seconde. */
const COURBE = 1.5
/** À la fin, il lui reste cette part de sa vitesse. Quand elle se retrouve libre, elle ne va pas plus vite que ça, à plat et vers le haut, en m/s. */
const [S_USE, LIBRE, MONTE] = [0.62, 27, 15]
/** Elle emporte ceux qui passent à cette distance d'elle, et à cette hauteur. En mètres. Chacun la retient un instant, à cette part de sa vitesse. */
const [LARGE, HAUTE, RETIENT, RETENUE] = [1.45, 1.8, 0.04, 0.1]
/** Un mur plus en travers que ça l'arrête. Sinon, elle le longe. Plus bas que ça, en mètres, elle passe par-dessus, à cette vitesse en m/s. */
const [EN_TRAVERS, PAR_DESSUS, SAUTE] = [0.45, 1.25, 17]
/** Elle s'écrase au sol si elle y pique plus que ça, en radians : tout saute autour d'elle, jusque-là, en mètres. Sinon, elle file au ras. */
const [PIQUE, AUTOUR] = [0.4, 3.6]
/** Sans rien demander, le mur la renvoie : de cette vitesse vers là où elle rebondit, et de celle-ci vers le haut, en m/s. */
const [RENVOIE, HAUT] = [17, 13]
/** Pour repartir d'un mur, elle s'en écarte d'au moins ça. */
const S_ECARTE = 0.3
/** Ceux qui sont autour quand elle s'écrase. */
const SOUFFLE: Effet = { genre: 'projette', plie: false, pousse: 5, monte: 8, releve: true }

export interface Vol {
  phase: 'arme' | 'file' | 'mur'
  /** Temps depuis le début de cette phase, et combien elle dure, en secondes. */
  temps: number
  duree: number
  /** Sa route, de longueur 1. */
  x: number
  y: number
  z: number
  /** Le mur où elle est plantée. */
  nx: number
  nz: number
  /** Le temps que le dernier qu'elle a heurté la retient encore. */
  retient: number
  /** Combien de murs l'ont déjà relancée. */
  murs: number
  readonly emportes: Set<Mannequin>
}

/** L1 et R1 : tassée, puis tirée d'un coup là où il regarde, comme un boulet. Elle emporte tout le monde, et un mur la renvoie. */
export const boulet: Mouvement = {
  nom: 'boulet',
  tient: true,
  coupe: true,
  intouchable: true,

  peutCommencer: (jeu) => jeu.pouvoirs.speciaux.peut(jeu, 'boulet'),

  commencer(jeu) {
    const { corps, pouvoirs, pouvoirs: { speciaux } } = jeu
    pouvoirs.neRienCharger()
    pouvoirs.elan = pouvoirs.frappe = null
    pouvoirs.propulsionDemandee = 0
    pouvoirs.depuisPropulsion = 0
    jeu.verrou = 0
    speciaux.demande = null
    speciaux.boulet = { phase: 'arme', temps: 0, duree: SE_TASSE, x: Math.sin(corps.cap), y: 0, z: Math.cos(corps.cap), nx: 0, nz: 0, retient: 0, murs: 0, emportes: new Set() }
    speciaux.vider(jeu)
  },

  finir({ pouvoirs: { speciaux } }) {
    speciaux.boulet = null
  },

  avancer(jeu, dt) {
    const vol = jeu.pouvoirs.speciaux.boulet!
    vol.temps += dt
    if (vol.phase === 'arme') return seTasser(jeu, vol, dt)
    return vol.phase === 'mur' ? tenirLeMur(jeu, vol, dt) : filer(jeu, vol, dt)
  },
}

/** Son élan d'avant s'use, et ses mains se chargent dans son dos. Puis tout part. */
function seTasser(jeu: Jeu, vol: Vol, dt: number): string | null {
  const { corps, terrain } = jeu
  const { cap } = viser(jeu)
  const reste = Math.exp(-FREINE * dt)
  corps.vx *= reste
  corps.vy *= reste
  corps.vz *= reste
  jeu.tournerVers(Math.sin(cap), Math.cos(cap), dt * 1.4)
  jeu.garderLeSaut()
  if (corps.auSol) suivreLeSol(jeu, dt)
  else if (corps.voler(terrain, 0, Infinity, dt) !== null) corps.quitterLeSol()
  if (vol.temps >= vol.duree) tirer(jeu, vol)
  return null
}

/** Là où il regarde. */
function viser({ corps, ordres }: Jeu): { cap: number; pente: number } {
  const { hausse } = ordres
  const cap = ordres.regard ?? corps.cap
  if (hausse > PRESQUE_DROIT) return { cap, pente: Math.min(MONTE_AU_PLUS, (hausse - PRESQUE_DROIT) * PLUS_RAIDE) }
  return { cap, pente: hausse < -VERS_LE_BAS && !corps.auSol ? -Math.min(PLONGE_AU_PLUS, (-hausse - VERS_LE_BAS) * PLUS_RAIDE + 0.35) : 0 }
}

/** L'explosion part de ses deux mains, et la voilà lancée. */
function tirer(jeu: Jeu, vol: Vol): void {
  const { corps, pouvoirs: { reglages: { speciaux } } } = jeu
  const { cap, pente } = viser(jeu)
  const plat = Math.cos(pente)
  Object.assign(vol, { phase: 'file', temps: 0, duree: speciaux.portee / (speciaux.vitesse * (0.5 + 0.5 * S_USE)), x: Math.sin(cap) * plat, y: Math.sin(pente), z: Math.cos(cap) * plat })
  if (vol.nx !== 0 || vol.nz !== 0) {
    // Droit dans le mur qu'elle quitte : elle repart de l'autre côté.
    const vers = vol.x * vol.nx + vol.z * vol.nz
    if (vers < S_ECARTE) {
      vol.x += vol.nx * (Math.max(S_ECARTE, -vers) - vers)
      vol.z += vol.nz * (Math.max(S_ECARTE, -vers) - vers)
      const loin = Math.hypot(vol.x, vol.y, vol.z)
      vol.x /= loin
      vol.y /= loin
      vol.z /= loin
    }
    vol.nx = vol.nz = 0
  }
  jeu.murCouru = jeu.murGrimpe = null
  corps.quitterLeSol()
  corps.cap = Math.atan2(vol.x, vol.z)
  jeu.pouvoirs.speciaux.vider(jeu)
  jeu.signaler({ nom: 'explosion', genre: 'boulet', dx: vol.x, dy: vol.y, dz: vol.z, force: 1, tour: 0 })
}

function filer(jeu: Jeu, vol: Vol, dt: number): string | null {
  const { corps, terrain, pouvoirs, pouvoirs: { combat, reglages: { speciaux } } } = jeu
  if (vol.retient > 0) vol.retient -= dt
  else courber(jeu, vol, dt)
  const part = borner(vol.temps / vol.duree, 0, 1)
  const vite = speciaux.vitesse * (1 - (1 - S_USE) * palier(0.25, 1, part)) * (vol.retient > 0 ? RETENUE : 1)
  if (vol.retient > 0) vol.temps -= dt
  corps.vx = vol.x * vite
  corps.vy = vol.y * vite
  corps.vz = vol.z * vite
  // Une voiture, un muret : elle passe par-dessus sans ralentir.
  const bas = terrain.mur(corps.x + vol.x * 0.5, corps.z + vol.z * 0.5, 0.4, corps.y + 0.3, corps.y + PAR_DESSUS)
  if (bas && !terrain.mur(corps.x + vol.x * 0.5, corps.z + vol.z * 0.5, 0.4, corps.y + PAR_DESSUS, corps.y + 1.7)) corps.vy = Math.max(corps.vy, SAUTE)
  jeu.tournerVers(vol.x, vol.z, dt)
  const choc = corps.voler(terrain, 0, Infinity, dt)
  emporterCeuxDeSaRoute(jeu, vol)
  if (choc !== null) {
    if (vol.y < -Math.sin(PIQUE)) return sEcraser(jeu, choc)
    // Elle frôle le sol, sans s'y poser.
    corps.quitterLeSol()
    remettreAPlat(vol)
  } else if (vol.y > 0 && corps.vy <= 0) remettreAPlat(vol)
  if (corps.auMur) {
    const enFace = -(vol.x * corps.murX + vol.z * corps.murZ)
    if (enFace > EN_TRAVERS * Math.hypot(vol.x, vol.z) && enFace > 0.15) return sePlanter(jeu, vol)
    if (enFace > 0) longer(vol, corps.murX, corps.murZ, enFace)
  }
  // Un coup demandé en route part dès que quelqu'un est à portée.
  if (combat.demande > 0 && coup.peutCommencer(jeu)) return libre(jeu, coup.nom)
  if (secondSaut.peutCommencer(jeu)) return libre(jeu, secondSaut.nom)
  if (part < 1) return null
  pouvoirs.depuisPropulsion = 0
  return libre(jeu, corps.vy > 0 ? 'envol' : 'chute')
}

/** Il tourne le regard : ses mains la dévient un peu. */
function courber(jeu: Jeu, vol: Vol, dt: number): void {
  if (jeu.ordres.regard === null) return
  const plat = Math.hypot(vol.x, vol.z)
  const cap = Math.atan2(vol.x, vol.z)
  const nouveau = cap + borner(angleCourt(jeu.ordres.regard - cap), -COURBE * dt, COURBE * dt)
  vol.x = Math.sin(nouveau) * plat
  vol.z = Math.cos(nouveau) * plat
}

function remettreAPlat(vol: Vol): void {
  const plat = Math.hypot(vol.x, vol.z) || 1
  vol.x /= plat
  vol.z /= plat
  vol.y = 0
}

function longer(vol: Vol, mx: number, mz: number, enFace: number): void {
  vol.x += mx * enFace
  vol.z += mz * enFace
  const loin = Math.hypot(vol.x, vol.y, vol.z) || 1
  vol.x /= loin
  vol.y /= loin
  vol.z /= loin
}

function emporterCeuxDeSaRoute(jeu: Jeu, vol: Vol): void {
  const { corps, adversaires } = jeu
  for (const lui of adversaires.mannequins) {
    const [ex, ez] = [lui.x - corps.x, lui.z - corps.z]
    if (!lui.debout || vol.emportes.has(lui) || Math.hypot(ex, ez) > LARGE || Math.abs(lui.y - corps.y) > HAUTE) continue
    vol.emportes.add(lui)
    vol.retient = RETIENT
    // Devant elle, et un peu du côté où il était.
    const plat = Math.hypot(vol.x, vol.z) || 1
    const [dx, dz] = [vol.x / plat + ex * 0.45, vol.z / plat + ez * 0.45]
    const loin = Math.hypot(dx, dz) || 1
    emporter(jeu, lui, dx / loin, dz / loin, PERCUTE.effet, RETIENT)
  }
}

/** Ses pieds passent devant et la reçoivent contre le mur. Il lui rend toutes ses forces. */
function sePlanter(jeu: Jeu, vol: Vol): null {
  const { corps } = jeu
  Object.assign(vol, { phase: 'mur', temps: 0, duree: AU_MUR, nx: corps.murX, nz: corps.murZ })
  vol.murs++
  vol.emportes.clear()
  corps.vx = corps.vy = corps.vz = 0
  corps.cap = Math.atan2(-vol.nx, -vol.nz)
  jeu.pouvoirs.speciaux.rendre(jeu)
  jeu.rendreLesSauts()
  jeu.signaler({ nom: 'plantée', x: corps.x - vol.nx * RAYON_DU_CHOC, y: corps.y + 0.8, z: corps.z - vol.nz * RAYON_DU_CHOC, nx: vol.nx, nz: vol.nz })
  return null
}
const RAYON_DU_CHOC = 0.3

/** Ses jambes plient. L'appui d'après la tire ailleurs, sinon le mur la renvoie. */
function tenirLeMur(jeu: Jeu, vol: Vol, dt: number): string | null {
  const { corps, terrain, ordres, pouvoirs: { speciaux } } = jeu
  corps.vx = corps.vy = corps.vz = 0
  if (corps.voler(terrain, 0, Infinity, dt) !== null) corps.quitterLeSol()
  if (speciaux.demande === null && jeu.sautDemande > 0) jeu.garderLeSaut()
  if (vol.temps < vol.duree) return null
  if (speciaux.demande === 'boulet') {
    speciaux.demande = null
    tirer(jeu, vol)
    return null
  }
  // Là où il pousse, si ce n'est pas dans le mur. Sinon, elle rebondit comme une balle.
  const vers = vol.x * vol.nx + vol.z * vol.nz
  let [x, z] = [vol.x - 2 * vers * vol.nx, vol.z - 2 * vers * vol.nz]
  if (ordres.force > 0.3 && ordres.x * vol.nx + ordres.z * vol.nz > S_ECARTE) [x, z] = [ordres.x, ordres.z]
  jeu.sautDemande = 0
  jeu.pouvoirs.exploser(jeu, Math.atan2(x, z), RENVOIE, HAUT, 'relance')
  // Rien ne la retient : ses jambes ont déjà encaissé.
  jeu.pouvoirs.subir(jeu, dt)
  return 'envol'
}

/** Elle a piqué dans le sol : il éclate sous elle, et tout le monde saute autour. */
function sEcraser(jeu: Jeu, choc: number): string {
  const { corps, adversaires } = jeu
  jeu.signaler({ nom: 'explosion', genre: 'fracas', dx: 0, dy: 1, dz: 0, force: 1, tour: 0 })
  for (const lui of adversaires.mannequins) {
    const [ex, ez] = [lui.x - corps.x, lui.z - corps.z]
    const loin = Math.hypot(ex, ez) || 1
    if (lui.surSesPieds && loin < AUTOUR && Math.abs(lui.y - corps.y) < 1.2) emporter(jeu, lui, ex / loin, ez / loin, SOUFFLE, RETIENT)
  }
  corps.filer(corps.direction, Math.min(corps.vitesse, 9))
  return seRecevoir(jeu, choc)
}

/** Elle garde son élan, à une allure où on la dirige encore. */
function libre({ corps }: Jeu, suite: string): string {
  corps.filer(corps.direction, Math.min(corps.vitesse, LIBRE))
  corps.vy = Math.min(corps.vy, MONTE)
  return suite
}
