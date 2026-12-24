import { approcher, borner, melanger, palier } from '../../commun/maths'
import { MARCHE, MARCHE_EN_LAIR, RAYON } from '../corps'
import type { Jeu } from '../jeu'
import { barre } from '../mouvements/barre'
import type { Mouvement } from '../mouvements/contrat'
import { monter } from '../mouvements/en-lair'
import { poteau } from '../mouvements/poteau'
import type { Terrain } from '../terrain'
import { type Bord, chercherUnBord } from './bord'

type Place = { x: number; y: number; z: number }

/** Le fouet atteint le bord, puis il tire dessus d'un coup de bras. En secondes. */
const LANCER = 0.07
const COUP_DE_BRAS = 0.15
/** Pendant ce temps, il garde un peu de son élan. En l'air, l'élastique le retient de tomber. Part perdue par seconde. */
const [RETIENT, SUSPEND] = [2.4, 12]
/** E gardé au sol : il recule pour tendre encore, à cette vitesse, et s'arrête avant le vide. */
const RECUL = 1.5
const AVANT_LE_VIDE = 0.5
const APPUI = 45
/** En tendant à fond, on entend tirer ce nombre de fois. */
const CRANS = 5
/** L'élastique lâche tout au départ, puis se détend : sa vitesse au départ et à l'arrivée. `PLUS` : bien tendu, ce qui s'y ajoute. */
const [AU_DEPART, A_L_ARRIVEE] = [1.4, 0.7]
const [PLUS_AU_DEPART, PLUS_A_L_ARRIVEE] = [0.5, 0.45]
/** Il part en cloche, d'autant plus haut que c'est loin. */
const CLOCHE = 0.16
const CLOCHE_MAX = 4.5
/** Vitesse à laquelle il revient sur sa cloche, et la distance sous laquelle il va droit au but. */
const REVIENT = 8
const TOUT_DROIT = 3
/** Bloqué par quelque chose pendant ce temps-là, il lâche. Il avance alors de moins que cette part. */
const PATIENCE = 0.12
const BLOQUE = 0.35
const TROP_LONG = 2.5
/** En arrivant sur le bord sans rien demander : la part de vitesse qu'il garde, ses limites, et un petit bond pour passer dessus. */
const GARDE = 0.5
const [SORTIE_MIN, SORTIE_MAX] = [8, 12]
const PETIT_BOND = 2
/** Bien tendu, il repart de là avec tout ça en plus, et la propulsion est plus forte d'autant. */
const [PLUS_VITE, PLUS_HAUT, PLUS_FORT] = [5, 4, 0.3]
/** Propulsé sans direction, il monte surtout. */
const SANS_DIRECTION = 0.4

/** Le fouet et ce qu'il tient. */
export interface Fouet extends Bord {
  /** Le côté de la main qui le tient : 1 la gauche, -1 la droite. */
  cote: number
  /** Il tire dessus, puis l'élastique l'emporte. */
  etape: 'tendu' | 'file'
  /** De 0 à 1 : le coup de bras, ce que tendre plus longtemps y ajoute, et le chemin déjà fait. */
  coup: number
  charge: number
  fait: number
  allure: number
  /** Temps qu'il lui reste avant d'arriver, une fois parti. */
  reste: number
  /** Le chemin en cloche : sa longueur, sa direction, et sa hauteur. */
  long: number
  dx: number
  dy: number
  dz: number
  cloche: number
  /** Espace est tombé au bon moment : il repartira du bord. */
  pret: boolean
  bloque: number
  depuisDepart: number
}

export const sansFouet = (): Fouet => ({
  ...{ genre: 'bord', x: 0, y: 0, z: 0, nx: 0, nz: 1, piedsX: 0, piedsY: 0, piedsZ: 0 },
  ...{ cote: 1, etape: 'tendu', coup: 0, charge: 0, fait: 0, allure: 0, reste: 0 },
  ...{ long: 1, dx: 0, dy: 0, dz: 1, cloche: 0, pret: false, bloque: 0, depuisDepart: 0 },
})

/** Ce qu'il attrape en arrivant. */
const PRISES = { barre, poteau }

/**
 * E : un fouet d'encre part de sa main et s'enroule sur le bord qu'il regarde. Il tire dessus d'un coup de bras,
 * et l'élastique l'envoie en cloche jusqu'au bord. Au sol, E gardé tend encore : il part plus fort quand il le lâche.
 */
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
    Object.assign(tenu, sansFouet(), bord, { cote: versLaGauche > 0 ? 1 : -1, reste: Infinity })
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
    if (jeu.lache) return lacher(jeu)
    return jeu.fouet.etape === 'tendu' ? tendre(jeu, dt) : filer(jeu, dt)
  },
}

/** Le bras tire en arrière. Au sol, tant qu'E reste gardé, il recule et tend de plus en plus. */
function tendre(jeu: Jeu, dt: number): null {
  const { corps, fouet: tenu, terrain, reglages } = jeu
  const [dx, , dz] = chemin(jeu)
  const plat = Math.hypot(dx, dz) || 1
  const [ax, az] = [dx / plat, dz / plat]
  const temps = jeu.depuisDebut
  tenu.coup = palier(LANCER, LANCER + COUP_DE_BRAS, temps)
  jeu.appuiNeuf = false
  jeu.sautDemande = 0
  if (plat > 0.1) jeu.tournerVers(ax, az, dt)

  const garde = corps.auSol && jeu.ordres.fouetGarde
  const depuis = temps - LANCER - COUP_DE_BRAS
  if (corps.auSol) {
    if (garde && depuis > 0) {
      const avant = tenu.charge
      tenu.charge = Math.min(1, depuis / Math.max(0.01, reglages.grappins.tendre))
      if (Math.floor(tenu.charge * CRANS) > Math.floor(avant * CRANS)) jeu.signaler({ nom: 'fouet tendu', force: tenu.charge })
      const derriere = terrain.sol(corps.x - ax * AVANT_LE_VIDE, corps.z - az * AVANT_LE_VIDE, 0.05, corps.y + MARCHE)
      const libre = derriere && derriere.hauteur > corps.y - MARCHE
      const recul = libre ? RECUL * (1 - tenu.charge) : 0
      corps.vx = approcher(corps.vx, -ax * recul, APPUI * dt)
      corps.vz = approcher(corps.vz, -az * recul, APPUI * dt)
    } else ralentir(jeu, RETIENT, dt)
    corps.suivreLeSol(terrain, dt)
  } else {
    ralentir(jeu, RETIENT, dt)
    corps.vy *= Math.exp(-SUSPEND * dt)
    if (corps.voler(terrain, 0, Infinity, dt) !== null) corps.quitterLeSol()
  }
  if (depuis >= 0 && !garde) partir(jeu)
  return null
}

function ralentir({ corps }: Jeu, part: number, dt: number): void {
  const reste = Math.exp(-part * dt)
  corps.vx *= reste
  corps.vz *= reste
}

/** L'élastique lâche d'un coup. */
function partir(jeu: Jeu): void {
  const { corps, fouet: tenu, terrain } = jeu
  const [dx, dy, dz, distance] = chemin(jeu)
  Object.assign(tenu, { etape: 'file', dx, dy, dz, long: distance, coup: 1 })
  const haut = Math.min(CLOCHE_MAX, distance * CLOCHE) * (1 + 0.4 * tenu.charge)
  // Quelque chose au-dessus du chemin : il file tout droit.
  const [mx, my, mz] = [corps.x + (dx * distance) / 2, corps.y + (dy * distance) / 2 + haut, corps.z + (dz * distance) / 2]
  const libre = seVoient(terrain, corps, { x: mx, y: my, z: mz }) && seVoient(terrain, { x: mx, y: my, z: mz }, { x: tenu.piedsX, y: tenu.piedsY, z: tenu.piedsZ })
  tenu.cloche = libre ? haut : 0
  jeu.signaler({ nom: 'catapulte', force: tenu.charge, duSol: corps.auSol })
  corps.quitterLeSol()
  avancerLeTemps(jeu)
}

/** Rien ne le toucherait entre ces deux places, des pieds à la tête. */
function seVoient(terrain: Terrain, de: Place, vers: Place): boolean {
  const [ex, ey, ez] = [vers.x - de.x, vers.y - de.y, vers.z - de.z]
  const loin = Math.hypot(ex, ey, ez) || 1
  return [0.3, 1.8].every((haut) => terrain.rayon(de.x, de.y + haut, de.z, ex / loin, ey / loin, ez / loin, loin) === null)
}

/** Sa vitesse à ce point du chemin, et le temps qu'il lui reste : elle baisse régulièrement avec la distance. */
function avancerLeTemps(jeu: Jeu): void {
  const { fouet: tenu, reglages } = jeu
  const { traction } = reglages.grappins
  const depart = traction * (AU_DEPART + PLUS_AU_DEPART * tenu.charge)
  const arrivee = traction * (A_L_ARRIVEE + PLUS_A_L_ARRIVEE * tenu.charge)
  const reste = chemin(jeu)[3]
  tenu.allure = melanger(arrivee, depart, Math.min(1, reste / tenu.long))
  tenu.reste = (tenu.long / (depart - arrivee)) * Math.log(tenu.allure / arrivee)
  tenu.fait = 1 - Math.min(1, reste / tenu.long)
}

function filer(jeu: Jeu, dt: number): string | null {
  const { corps, fouet: tenu, terrain, reglages } = jeu
  tenu.depuisDepart += dt
  if (tenu.depuisDepart > TROP_LONG) return lacher(jeu)
  // Espace ne compte qu'à l'arrivée. Trop tôt, il ne se passe rien.
  if (jeu.appuiNeuf) {
    jeu.appuiNeuf = false
    jeu.sautDemande = 0
    if (tenu.reste < reglages.grappins.fenetre / 2) tenu.pret = true
  }
  if (tenu.genre !== 'bord' && PRISES[tenu.genre].peutCommencer(jeu)) return arriver(jeu, tenu.genre)

  avancerLeTemps(jeu)
  const { allure } = tenu
  let [dx, dy, dz, distance] = chemin(jeu)
  if (distance <= allure * dt) return tenu.genre === 'bord' ? arriver(jeu, null) : lacher(jeu)
  if (distance > TOUT_DROIT && tenu.cloche > 0) {
    // Là où il devrait être sur sa cloche, et dans quel sens elle va à cet endroit.
    const part = borner((dx * tenu.dx + dy * tenu.dy + dz * tenu.dz) * (distance / tenu.long), 0, 1)
    const enLigne = part * tenu.long
    const dessus = 4 * tenu.cloche * part * (1 - part)
    const pente = (4 * tenu.cloche * (2 * part - 1)) / tenu.long
    const k = REVIENT / allure
    dx = tenu.dx + (tenu.piedsX - tenu.dx * enLigne - corps.x) * k
    dy = tenu.dy + pente + (tenu.piedsY - tenu.dy * enLigne + dessus - corps.y) * k
    dz = tenu.dz + (tenu.piedsZ - tenu.dz * enLigne - corps.z) * k
    const longueur = Math.hypot(dx, dy, dz) || 1
    dx /= longueur
    dy /= longueur
    dz /= longueur
  }
  corps.vx = dx * allure
  corps.vy = dy * allure
  corps.vz = dz * allure
  const { x, y, z } = corps
  // Il frôle le sol sans s'y poser.
  if (corps.voler(terrain, 0, Infinity, dt) !== null) corps.quitterLeSol()
  const avance = Math.hypot(corps.x - x, corps.y - y, corps.z - z)
  tenu.bloque = avance < allure * dt * BLOQUE ? tenu.bloque + dt : 0
  if (tenu.bloque > PATIENCE) return lacher(jeu)
  if (Math.hypot(dx, dz) > 0.1) jeu.tournerVers(dx, dz, dt)
  return null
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
  const { nx, nz, allure, charge } = tenu
  const entre = (x: number, z: number): boolean => x * nx + z * nz < -0.3
  let direction = Math.atan2(-nx, -nz)
  if (ordres.force > 0 && entre(ordres.x, ordres.z)) direction = Math.atan2(ordres.x, ordres.z)
  else if (corps.vitesse > 1 && entre(corps.vx / corps.vitesse, corps.vz / corps.vitesse)) direction = corps.direction
  corps.filer(direction, borner(allure * GARDE, SORTIE_MIN, SORTIE_MAX) + PLUS_VITE * charge)
  corps.vy = PETIT_BOND + PLUS_HAUT * charge
  jeu.verrouiller(0.12, 0.12)
  return 'chute'
}

function lacher(jeu: Jeu): string {
  jeu.signaler({ nom: 'fouet', genre: 'lâchée' })
  if (jeu.corps.auSol) return 'course'
  return jeu.corps.vy > 0 ? 'envol' : 'chute'
}
