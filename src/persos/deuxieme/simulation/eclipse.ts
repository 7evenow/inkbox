import { borner, enRadians, melanger } from '../../../commun/maths'
import { RAYON_PIEDS } from '../../../simulation/corps'
import { suivreLeSol } from '../../../simulation/mouvements/au-sol'
import type { Jeu, Mouvement } from './jeu'
import { type Etape, type Route, tracer } from './route'

/** Tant qu'il garde R2, ses mains se chargent : à fond, elle part toute seule. Un appui bref la fait quand même s'armer ce temps-là. Puis ses mains claquent en arrière pendant celui-ci. En secondes de jeu : au ralenti, c'est plus de trois fois plus long pour le joueur. */
export const [S_ARME, S_CHARGE, S_CLAQUE] = [0.09, 0.3, 0.055]
/** Un appui bref l'envoie à cette part de sa distance. */
const AU_MOINS = 0.3
/** La vitesse du jeu tant qu'elle s'arme, et jusqu'à quand au plus, au temps du joueur : son départ y met fin. */
const [LENT, TIENT] = [0.3, 1.5]
/** En s'armant, son élan d'avant s'use à cette vivacité. */
const FREINE = 9
/** Ce qu'il lève le regard, elle le monte un peu plus : la caméra ne va pas jusqu'à la verticale. Presque droit compte pour droit, et du sol elle ne pique pas. En l'air, il faut vraiment regarder en bas. En radians. */
const [PLUS_RAIDE, PRESQUE_DROIT, VERS_LE_BAS] = [1.5, 0.08, 0.36]
const [MONTE_AU_PLUS, PLONGE_AU_PLUS] = [enRadians(72), enRadians(60)]
/** Personne ne la voit passer : sa vitesse au départ, et à l'arrivée, en m/s, le long d'une route de cette longueur, en mètres. Une route plus longue va plus vite d'autant : par-dessus les toits, elle n'attend pas plus. */
const [PART, ARRIVE, POUR] = [330, 120, 80]
/** Ce qui lui reste de vitesse à la fin : au sol, en l'air, et vers le haut quand elle reparaît au-dessus des toits, en m/s. Il lui revient alors cette part de sa réserve : de quoi voler un peu. */
const [AU_SOL, EN_L_AIR, SAUTE, DE_QUOI_VOLER] = [16, 22, 7, 0.3]
/** Une hauteur gagnée en suivant le regard lui laisse au plus cette vitesse vers le haut, en m/s. */
const VERS_LE_CIEL = 15
/** Une route plus courte que ça ne compte pas, en mètres. */
const POUR_RIEN = 8
/** Elle se pose si le sol est à moins que ça sous elle, en mètres. */
const SE_POSE = 0.35

export interface Eclipse {
  phase: 'arme' | 'file'
  /** Depuis le début de cette phase, en secondes. */
  temps: number
  /** De 0 à 1 : ce qu'elle a chargé, et le moment où il l'a lâchée. Null : elle charge encore. */
  charge: number
  lachee: number | null
  /** Tracée au moment où elle part. */
  trajet: Trajet | null
}

/** Sa route, et où elle en est. */
interface Trajet extends Route {
  readonly depart: { readonly x: number; readonly z: number }
  readonly cap: number
  readonly pente: number
  /** Sa longueur, et ce qu'elle en a fait, en mètres. */
  readonly longueur: number
  fait: number
}

/** L1 et R2 : le temps ralentit, ses mains claquent en arrière, et elle n'est plus là : elle est déjà bien plus loin, d'autant plus qu'il a gardé R2, tout droit là où il regardait, par-dessus les toits s'il le faut. Elle ne touche personne, et rien ne la coince. */
export const eclipse: Mouvement = {
  nom: 'éclipse',
  tient: true,
  coupe: true,
  intouchable: true,

  peutCommencer: (jeu) => jeu.pouvoirs.speciaux.peut(jeu),

  commencer(jeu) {
    const { pouvoirs, pouvoirs: { speciaux } } = jeu
    pouvoirs.neRienCharger()
    pouvoirs.elan = pouvoirs.frappe = null
    pouvoirs.propulsionDemandee = 0
    pouvoirs.depuisPropulsion = 0
    jeu.verrou = 0
    speciaux.demande = false
    speciaux.eclipse = { phase: 'arme', temps: 0, charge: 0, lachee: null, trajet: null }
    speciaux.vider(jeu)
    jeu.signaler({ nom: 'ralenti', lent: LENT, tient: TIENT, revient: 0.05 })
  },

  finir({ pouvoirs: { speciaux } }) {
    speciaux.eclipse = null
  },

  avancer(jeu, dt) {
    const eclipse = jeu.pouvoirs.speciaux.eclipse!
    eclipse.temps += dt
    return eclipse.phase === 'arme' ? sArmer(jeu, eclipse, dt) : filer(jeu, eclipse.trajet!, dt)
  },
}

/** Son élan d'avant s'use, ses mains se chargent. Il lâche, elles claquent, et tout part. */
function sArmer(jeu: Jeu, eclipse: Eclipse, dt: number): null {
  const { corps, terrain } = jeu
  const { cap } = viser(jeu)
  const reste = Math.exp(-FREINE * dt)
  corps.vx *= reste
  corps.vy *= reste
  corps.vz *= reste
  jeu.tournerVers(Math.sin(cap), Math.cos(cap), dt * 2)
  jeu.garderLeSaut()
  if (corps.auSol) suivreLeSol(jeu, dt)
  else if (corps.voler(terrain, 0, Infinity, dt) !== null) corps.quitterLeSol()
  if (eclipse.lachee === null) {
    eclipse.charge = borner((eclipse.temps - S_ARME) / (S_CHARGE - S_ARME), 0, 1)
    if (eclipse.charge >= 1 || (eclipse.temps >= S_ARME && !jeu.pouvoirs.gardes.charge)) eclipse.lachee = eclipse.temps
  } else if (eclipse.temps - eclipse.lachee >= S_CLAQUE) partir(jeu, eclipse)
  return null
}

/** Là où il regarde. */
function viser({ corps, ordres }: Jeu): { cap: number; pente: number } {
  const { hausse } = ordres
  const cap = ordres.regard ?? corps.cap
  if (hausse > PRESQUE_DROIT) return { cap, pente: Math.min(MONTE_AU_PLUS, (hausse - PRESQUE_DROIT) * PLUS_RAIDE) }
  return { cap, pente: hausse < -VERS_LE_BAS && !corps.auSol ? -Math.min(PLONGE_AU_PLUS, (-hausse - VERS_LE_BAS) * PLUS_RAIDE + 0.35) : 0 }
}

function partir(jeu: Jeu, eclipse: Eclipse): void {
  const { corps, terrain, pouvoirs: { speciaux, reglages: { speciaux: { portee } } } } = jeu
  const { cap, pente } = viser(jeu)
  eclipse.phase = 'file'
  eclipse.temps = 0
  const route = tracer(terrain, corps, { cap, pente: Math.tan(pente), auRas: corps.auSol && pente === 0, portee: portee * melanger(AU_MOINS, 1, eclipse.charge) * Math.cos(pente) })
  const longueur = route.etapes.reduce((somme, b, n) => somme + (n > 0 ? entre(route.etapes[n - 1]!, b) : 0), 0)
  // Tout la couvre, ou la ville s'arrête là : ça ne lui coûte rien.
  if (longueur < POUR_RIEN) speciaux.rendre(jeu)
  else speciaux.vider(jeu)
  eclipse.trajet = { ...route, depart: { x: corps.x, z: corps.z }, cap, pente, longueur, fait: 0 }
  jeu.murCouru = jeu.murGrimpe = null
  corps.quitterLeSol()
  corps.cap = cap
  jeu.signaler({ nom: 'explosion', genre: 'éclipse', dx: Math.sin(cap) * Math.cos(pente), dy: Math.sin(pente), dz: Math.cos(cap) * Math.cos(pente), force: eclipse.charge, tour: 0 })
}

const entre = (a: Etape, b: Etape): number => Math.hypot(b.loin - a.loin, b.haut - a.haut)

/** Elle suit sa route : rien ne l'y gêne, tout a été vu avant de partir. */
function filer(jeu: Jeu, trajet: Trajet, dt: number): string | null {
  const { longueur } = trajet
  const vite = melanger(ARRIVE, PART, borner(1 - trajet.fait / Math.max(1, longueur), 0, 1) ** 1.5) * Math.max(1, longueur / POUR)
  trajet.fait = Math.min(longueur, trajet.fait + vite * dt)
  const { loin, haut } = ici(trajet)
  const { depart, cap } = trajet
  jeu.corps.porter(depart.x + Math.sin(cap) * loin, haut, depart.z + Math.cos(cap) * loin, dt)
  return trajet.fait >= longueur ? finir(jeu, trajet) : null
}

/** Le point de sa route où elle en est. */
function ici({ etapes, fait }: Trajet): Etape {
  let reste = fait
  for (let n = 1; n < etapes.length; n++) {
    const [a, b] = [etapes[n - 1]!, etapes[n]!]
    const long = entre(a, b)
    if (reste <= long && long > 0) return { loin: melanger(a.loin, b.loin, reste / long), haut: melanger(a.haut, b.haut, reste / long) }
    reste -= long
  }
  return etapes.at(-1)!
}

/** La revoilà. Elle garde de l'élan, à une allure où on la dirige. */
function finir(jeu: Jeu, { cap, pente, enLAir }: Trajet): string {
  const { corps, terrain, pouvoirs } = jeu
  pouvoirs.depuisPropulsion = 0
  const sol = terrain.sol(corps.x, corps.z, RAYON_PIEDS, corps.y + SE_POSE)
  const pose = !enLAir && pente <= 0 && sol !== null && corps.y - sol.hauteur < SE_POSE
  const vite = pose ? AU_SOL : EN_L_AIR
  corps.vx = Math.sin(cap) * vite
  corps.vz = Math.cos(cap) * vite
  corps.vy = enLAir ? SAUTE : Math.min(VERS_LE_CIEL, Math.max(0, Math.tan(pente) * vite))
  if (enLAir) pouvoirs.resteDeVol = pouvoirs.reglages.vol.duree * DE_QUOI_VOLER
  jeu.signaler({ nom: 'revoilà' })
  if (!pose) return corps.vy > 0 ? 'envol' : 'chute'
  corps.prendrePied(sol)
  return 'course'
}
