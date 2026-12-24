import { melanger, palier } from '../../commun/maths'
import type { Jeu } from '../jeu'
import type { Mouvement } from '../mouvements/contrat'
import type { Effet } from './coups'
import { ATTRAPE, GRAND_TOUR } from './coups-formes'
import type { Mannequin } from './mannequin'

/** Dans l'animation « Attrape » : le tentacule le tient, l'arrache du sol, le monte tout en haut, puis l'abat. Comme dans animations_formes.py et gestes.ts. */
const [TIENT, ARRACHE, EN_HAUT, ABAT] = [0.24, 0.33, 0.58, 0.6]
/** Tenu, il est ramené à la distance du coup entre ces deux moments. Il passe un peu derrière le perso, à cet angle, en radians. */
const [RAMENE, DEVANT, DERRIERE] = [0.28, 0.44, 1.95]
/** Touche gardée, il le tient au-dessus de lui entre ces deux moments, juste avant de bondir. */
const [RETIENT, LACHE] = [0.44, 0.455]
/** Tenu, il se couche en arrière de cette part de l'angle. */
const SE_COUCHE = 0.55
/** Écrasé, il emporte ceux qui sont à cette distance de lui, plus loin si le coup est chargé. En mètres. */
const [ONDE, GRANDE_ONDE] = [2.6, 4.2]
const EMPORTE: Effet = { genre: 'projette', plie: true, pousse: 7, monte: 4 }
/** Ses pieds décollent un peu du sol dès qu'il est tenu. */
const DECOLLE = 0.14

/** Pour finir au tentacule, ou touche gardée : il l'attrape de loin, l'arrache du sol, saute avec lui et l'écrase devant lui. */
export const ecrasement: Mouvement = {
  nom: 'écrasement',
  tient: true,
  coupe: true,
  sec: true,
  intouchable: true,

  // Pendant un coup, c'est le coup qui passe la main, une fois fini.
  peutCommencer: (jeu) => !jeu.tient && jeu.combat.demande > 0 && peutLEcraser(jeu),

  commencer(jeu) {
    const { corps, combat } = jeu
    const cible = combat.viser(jeu)!
    const [ex, ez] = [cible.x - corps.x, cible.z - corps.z]
    const loin = Math.hypot(ex, ez) || 1
    const [dx, dz] = [ex / loin, ez / loin]
    combat.demande = 0
    // Le même appui, gardé, le tiendra en l'air.
    combat.depuisAppui = Infinity
    combat.formes.sortir(jeu, true)
    combat.enchainement.recommencer()
    combat.menace.reveiller(jeu)
    combat.prise = { cible, x: cible.x, y: cible.y, z: cible.z }
    combat.frappe = { coup: ATTRAPE, cible, dx, dz, y: corps.y, distance: loin, approche: 0, porte: false, place: 0, touche: false, pare: false, arret: 0, charge: 0 }
    cible.vise = true
    corps.filer(corps.direction, 0)
    jeu.verrou = 0
    jeu.signaler({ nom: 'coup', coup: ATTRAPE.nom })
  },

  finir({ terrain, reglages, combat }) {
    combat.enchainement.depuis = Infinity
    if (!combat.prise) return
    const { cible } = combat.prise
    cible.vise = false
    if (cible.etat === 'tenu') cible.poser(terrain, reglages.combat.suspension)
    combat.prise = null
  },

  avancer(jeu, dt) {
    const { corps, terrain, combat } = jeu
    const { frappe, prise } = combat
    if (frappe.arret > 0) {
      frappe.arret -= dt
      return null
    }
    const retenu = prise !== null && frappe.place >= RETIENT && frappe.place < LACHE && combat.charger(jeu, dt)
    if (!retenu) frappe.place = Math.min(1, frappe.place + dt / ATTRAPE.duree)
    const { place } = frappe
    jeu.tournerVers(frappe.dx, frappe.dz, dt)
    corps.suivreLeSol(terrain, dt)
    if (!corps.auSol) return 'chute'
    if (prise && place > TIENT) porter(jeu, prise.cible, dt)
    if (prise && place >= ATTRAPE.touche) ecraser(jeu, prise.cible)
    if (place < ATTRAPE.suite) return null
    if (combat.demande > 0) return 'coup'
    return place >= 1 || jeu.ordres.force > 0 ? 'course' : null
  },
}

/** Ses tentacules peuvent finir celui qu'il vise, seul de son côté. Touche gardée, ils attrapent n'importe qui, même couvert. */
export function peutLEcraser(jeu: Jeu): boolean {
  const { corps, combat, terrain } = jeu
  if (combat.style !== 'tentacules' || !corps.auSol || !corps.peutSeRelever(terrain)) return false
  const cible = combat.viser(jeu)
  if (!cible) return false
  if (combat.veutAppuyerFort(jeu)) return cible.surSesPieds
  return cible.etat !== 'couvert' && combat.enchainement.finit(cible, 'tentacules') && !combat.autresAutour(jeu, cible, GRAND_TOUR)
}

/** Au bout du tentacule, il monte en arc jusque derrière le perso, puis redescend de plus en plus vite. */
function porter({ corps, combat: { frappe } }: Jeu, cible: Mannequin, dt: number): void {
  const { place, dx, dz, distance } = frappe
  const loin = melanger(distance, ATTRAPE.distance, palier(RAMENE, DEVANT, place))
  const chute = Math.min(1, Math.max(0, (place - ABAT) / (ATTRAPE.touche - ABAT)))
  const angle = DERRIERE * (palier(ARRACHE, EN_HAUT, place) - chute ** 1.9)
  const [devant, haut] = [Math.cos(angle) * loin, Math.max(0, Math.sin(angle) * loin) + DECOLLE * palier(TIENT, ARRACHE, place) * (1 - chute)]
  cible.porter(corps.x + dx * devant, corps.y + haut, corps.z + dz * devant, dt)
  cible.cap = Math.atan2(-dx, -dz)
  cible.penche = angle * SE_COUCHE
}

function ecraser(jeu: Jeu, cible: Mannequin): void {
  const { corps, combat, reglages } = jeu
  const { frappe } = combat
  const { dx, dz } = frappe
  const onde = frappe.charge >= 1 ? GRANDE_ONDE : ONDE
  combat.prise = null
  frappe.touche = true
  frappe.arret = (ATTRAPE.arret * reglages.combat.arret) / 100
  cible.vise = false
  cible.recevoir(ATTRAPE.effet, dx, dz, 0, 0)
  for (const autre of combat.mannequins) {
    const [ex, ez] = [autre.x - cible.x, autre.z - cible.z]
    const loin = Math.hypot(ex, ez) || 1
    if (autre === cible || !autre.surSesPieds || loin > onde || Math.abs(autre.y - corps.y) > 1) continue
    autre.recevoir(EMPORTE, ex / loin, ez / loin, frappe.arret, 0)
    jeu.signaler({ nom: 'mannequin heurté', x: autre.x, y: autre.y + 1, z: autre.z, dx: ex / loin, dz: ez / loin })
  }
  jeu.rendreLesSauts()
  jeu.signaler({ nom: 'touché', coup: ATTRAPE.nom, fort: true, dx, dz })
}
