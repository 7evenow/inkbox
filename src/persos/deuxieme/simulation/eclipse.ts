import { borner, enRadians, melanger } from '../../../commun/maths'
import { RAYON_PIEDS } from '../../../simulation/corps'
import { suivreLeSol } from '../../../simulation/mouvements/au-sol'
import type { Jeu, Mouvement } from './jeu'
import { Route } from './route'

/** Ses mains s'allument, puis claquent en arrière, pendant ce temps-là. Au ralenti, c'est plus de trois fois plus long pour le joueur : à cette part de la vitesse du jeu. En secondes. */
export const S_ARME = 0.17
const LENT = 0.3
/** En s'armant, son élan d'avant s'use à cette vivacité. */
const FREINE = 9
/** Ce qu'il lève le regard, elle le monte un peu plus : la caméra ne va pas jusqu'à la verticale. Presque droit compte pour droit, et du sol elle ne pique pas. En l'air, il faut vraiment regarder en bas. En radians. */
const [PLUS_RAIDE, PRESQUE_DROIT, VERS_LE_BAS] = [1.5, 0.08, 0.36]
const [MONTE_AU_PLUS, PLONGE_AU_PLUS] = [enRadians(72), enRadians(60)]
/** Personne ne la voit passer : sa vitesse au départ, et à l'arrivée, en m/s. Elle regarde où elle va tous les tant, en mètres. */
const [PART, ARRIVE, UN_PAS] = [330, 120, 0.6]
/** Un mètre le long d'une façade ne lui en coûte que cette part. Si le toit n'est plus très loin, elle va jusqu'à lui, au plus de tant en plus, en mètres. */
const [EN_MONTANT, JUSQU_AU_TOIT] = [0.45, 16]
/** Ce qui lui reste de vitesse à la fin : au sol, en l'air, et vers le haut le long d'une façade, en m/s. */
const [AU_SOL, EN_L_AIR, VERS_LE_CIEL] = [16, 22, 15]
/** Elle se pose si le sol est à moins que ça sous elle, en mètres. */
const SE_POSE = 0.35

export interface Eclipse {
  phase: 'arme' | 'file'
  /** Depuis le début de cette phase, en secondes. */
  temps: number
  /** Ce qu'elle a encore à parcourir, et ce que la façade peut lui ajouter, en mètres. */
  reste: number
  enPlus: number
  route: Route | null
}

/** L1 et R2 : le temps ralentit, ses mains claquent en arrière, et elle n'est plus là : elle est déjà à l'autre bout de la rue. Elle ne touche personne, et rien ne la coince. */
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
    speciaux.eclipse = { phase: 'arme', temps: 0, reste: pouvoirs.reglages.speciaux.portee, enPlus: JUSQU_AU_TOIT, route: null }
    speciaux.vider(jeu)
    // Son départ y met fin.
    jeu.signaler({ nom: 'ralenti', lent: LENT, tient: 0.6, revient: 0.05 })
  },

  finir({ pouvoirs: { speciaux } }) {
    speciaux.eclipse = null
  },

  avancer(jeu, dt) {
    const eclipse = jeu.pouvoirs.speciaux.eclipse!
    eclipse.temps += dt
    return eclipse.phase === 'arme' ? sArmer(jeu, eclipse, dt) : filer(jeu, eclipse, eclipse.route!, dt)
  },
}

/** Son élan d'avant s'use. Puis tout part. */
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
  if (eclipse.temps >= S_ARME) partir(jeu, eclipse)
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
  const { corps, terrain } = jeu
  const { cap, pente } = viser(jeu)
  eclipse.phase = 'file'
  eclipse.temps = 0
  eclipse.route = new Route(terrain, cap, Math.tan(pente), corps.auSol && pente === 0)
  jeu.murCouru = jeu.murGrimpe = null
  corps.quitterLeSol()
  corps.cap = cap
  jeu.pouvoirs.speciaux.vider(jeu)
  jeu.signaler({ nom: 'explosion', genre: 'éclipse', dx: Math.sin(cap) * Math.cos(pente), dy: Math.sin(pente), dz: Math.cos(cap) * Math.cos(pente), force: 1, tour: 0 })
}

/** Elle avance de tout ce qu'elle parcourt en ce temps-là, petit bout par petit bout, et choisit sa route à chacun. */
function filer(jeu: Jeu, eclipse: Eclipse, route: Route, dt: number): string | null {
  const { corps, terrain, pouvoirs: { reglages: { speciaux } } } = jeu
  const vite = melanger(ARRIVE, PART, borner(eclipse.reste / speciaux.portee, 0, 1) ** 1.5)
  let encore = vite * dt
  while (encore > 0) {
    const pas = route.choisir(corps)
    if (!pas) return finir(jeu, 0, 0, false)
    if (eclipse.reste <= 0) {
      if (!pas.grimpe || eclipse.enPlus <= 0) return finir(jeu, pas.x, pas.z, pas.grimpe)
      eclipse.enPlus -= UN_PAS
    }
    const long = Math.hypot(pas.x, pas.y, pas.z)
    const temps = UN_PAS / vite
    corps.vx = (pas.x / long) * vite
    corps.vy = (pas.y / long) * vite
    corps.vz = (pas.z / long) * vite
    if (pas.x || pas.z) corps.cap = pas.grimpe ? route.cap : Math.atan2(pas.x, pas.z)
    if (corps.voler(terrain, 0, Infinity, temps) !== null) {
      // Elle frôle le sol, et continue le long de lui.
      corps.quitterLeSol()
      if (route.pente < 0) Object.assign(route, { pente: 0, auRas: true })
    } else if (route.pente > 0 && corps.vy === 0) route.pente = 0
    eclipse.reste -= pas.grimpe ? UN_PAS * EN_MONTANT : UN_PAS
    encore -= UN_PAS
  }
  return null
}

/** La revoilà. Elle garde de l'élan, à une allure où on la dirige. */
function finir(jeu: Jeu, x: number, z: number, grimpe: boolean): string {
  const { corps, terrain, pouvoirs, pouvoirs: { speciaux } } = jeu
  const loin = Math.hypot(x, z) || 1
  pouvoirs.depuisPropulsion = 0
  const sol = terrain.sol(corps.x, corps.z, RAYON_PIEDS, corps.y + SE_POSE)
  const pose = !grimpe && speciaux.eclipse!.route!.pente <= 0 && sol !== null && corps.y - sol.hauteur < SE_POSE
  const vite = grimpe ? 0 : pose ? AU_SOL : EN_L_AIR
  corps.vx = (x / loin) * vite
  corps.vz = (z / loin) * vite
  corps.vy = grimpe ? VERS_LE_CIEL : Math.min(VERS_LE_CIEL, Math.max(0, speciaux.eclipse!.route!.pente * vite))
  jeu.signaler({ nom: 'revoilà' })
  if (!pose) return corps.vy > 0 ? 'envol' : 'chute'
  corps.prendrePied(sol)
  return 'course'
}
