import { angleCourt, melanger, palier } from '../../../../commun/maths'
import type { Effet } from '../../../../simulation/adversaires/effets'
import type { Mannequin } from '../../../../simulation/adversaires/mannequin'
import { MARCHE, RAYON_PIEDS } from '../../../../simulation/corps'
import type { Jeu, Mouvement } from '../jeu'
import { type Frappe, nouvelleFrappe } from './combat'
import { ATTRAPE } from './coups-lourds'
import { veutLaFlaque } from './flaque'

/** Dans l'animation « Attrape » : ses tentacules le tiennent, l'arrachent du sol, puis le portent. Comme dans animations_lourds_tentacules.py et gestes.ts. */
const [TIENT, ARRACHE, PORTE] = [0.19, 0.27, 0.36]
/** Arraché du sol, il monte à cet angle devant le perso, en radians, et vient à la distance du coup à partir de ce moment-là. */
const [MONTE, RAMENE] = [0.6, 0.22]
/** Ses pieds décollent un peu du sol dès qu'il est tenu, en mètres. */
const DECOLLE = 0.14
/** Touche gardée, il le bat contre le sol chaque fois qu'il a chargé de tant : à sa droite, à sa gauche, et encore. Charger prend tant de fois plus longtemps qu'avec un autre coup. */
const [BAT, LENT] = [0.5, 1.35]
/** Tout s'arrête un instant à chaque choc, en secondes. Il emporte ceux qui sont à cette distance, en mètres. */
const [ARRET, AUTOUR] = [0.045, 1.9]
/** Écrasé pour finir, il emporte ceux qui sont à cette distance de lui, plus loin si le coup est chargé. En mètres. */
const [ONDE, GRANDE_ONDE] = [2.6, 4.2]
const EMPORTE: Effet = { genre: 'projette', plie: true, pousse: 7, monte: 4 }
/** Lancé vers le sol, il va de plus en plus vite. */
const S_ABAT = 1.55
/** Un mur le retient à cette distance. Il cherche le sol à cette hauteur. En mètres. */
const [EPAIS, POITRINE] = [0.35, 1]

/** Une direction autour du perso : à sa droite, vers le haut, devant lui. */
type Sens = readonly [droite: number, haut: number, devant: number]
const DEVANT: Sens = [0, 0, 1]
/** Entre deux chocs il passe au-dessus du perso. Avant le dernier, un peu derrière lui. */
const [AU_DESSUS, DERRIERE]: readonly [Sens, Sens] = [[0, 1.1, 0], [0, 1.9, -1.3]]
/** Le premier choc est à sa droite, le deuxième à sa gauche. */
const deCote = (choc: number): Sens => [choc % 2 === 0 ? 1 : -1, 0, 0]

/** Aux tentacules, touche gardée : il l'attrape de loin, l'arrache du sol, le bat contre le sol tant qu'il le tient, puis saute avec lui et l'écrase devant lui. */
export const ecrasement: Mouvement = {
  nom: 'écrasement',
  tient: true,
  coupe: true,
  sec: true,
  intouchable: true,

  // Pendant un coup, c'est le coup qui passe la main, une fois fini.
  peutCommencer: (jeu) => !jeu.tient && jeu.pouvoirs.combat.demande > 0 && peutLEcraser(jeu),

  commencer(jeu) {
    const { corps, adversaires } = jeu
    const { combat } = jeu.pouvoirs
    const cible = combat.viser(jeu)!
    const [ex, ez] = [cible.x - corps.x, cible.z - corps.z]
    const loin = Math.hypot(ex, ez) || 1
    const [dx, dz] = [ex / loin, ez / loin]
    combat.demande = 0
    // Le même appui, gardé, le tiendra en l'air.
    combat.depuisAppui = Infinity
    combat.formes.sortir(jeu, true)
    combat.enchainement.lourdParti(ATTRAPE, 'tentacules')
    adversaires.menace.reveiller(jeu)
    combat.prise = { cible, x: cible.x, y: cible.y, z: cible.z, tire: 0 }
    combat.frappe = nouvelleFrappe({ coup: ATTRAPE, cible, dx, dz, y: corps.y, distance: loin })
    cible.vise = true
    corps.filer(corps.direction, 0)
    jeu.verrou = 0
    jeu.signaler({ nom: 'coup', coup: ATTRAPE.nom })
  },

  finir({ terrain, pouvoirs: { reglages, combat } }) {
    combat.enchainement.depuis = Infinity
    if (!combat.prise) return
    const { cible } = combat.prise
    cible.vise = false
    if (cible.etat === 'tenu') cible.poser(terrain, reglages.combat.suspension)
    combat.prise = null
  },

  avancer(jeu, dt) {
    const { corps, terrain } = jeu
    const { combat } = jeu.pouvoirs
    const { frappe, prise } = combat
    if (frappe.arret > 0) {
      frappe.arret -= dt
      return null
    }
    jeu.tournerVers(frappe.dx, frappe.dz, dt)
    corps.suivreLeSol(terrain, dt)
    if (!corps.auSol) return 'chute'
    if (!prise || !battre(jeu, prise.cible, dt)) {
      frappe.place = Math.min(1, frappe.place + dt / ATTRAPE.duree)
      if (prise && frappe.place > TIENT) porter(jeu, prise.cible, dt)
      if (prise && frappe.place >= ATTRAPE.touche) ecraser(jeu, prise.cible)
    }
    if (frappe.place < ATTRAPE.suite) return null
    if (combat.demande > 0) return 'coup'
    return frappe.place >= 1 || jeu.ordres.force > 0 ? 'course' : null
  },
}

/** Touche gardée, ses tentacules attrapent n'importe qui, même couvert, quand c'est le tour de ce coup-là. */
export function peutLEcraser(jeu: Jeu): boolean {
  const { corps, terrain } = jeu
  const { combat } = jeu.pouvoirs
  if (combat.style !== 'tentacules' || !corps.auSol || !corps.peutSeRelever(terrain) || !combat.veutAppuyerFort(jeu) || veutLaFlaque(jeu)) return false
  const cible = combat.viser(jeu)
  return cible !== null && combat.enchainement.vaAttraper(jeu, cible)
}

/** Touche gardée, il le tient et le bat contre le sol. Vrai tant que ça dure. */
function battre(jeu: Jeu, cible: Mannequin, dt: number): boolean {
  const { corps } = jeu
  const { combat, reglages } = jeu.pouvoirs
  const { frappe } = combat
  if (frappe.place < PORTE || frappe.touche) return false
  const [avant, retenait] = [frappe.charge, frappe.retenu]
  // Il commence dès qu'il l'a arraché du sol. Une fois lâché, c'est fini : il ne reprend pas.
  const vientDeLArracher = frappe.place - dt / ATTRAPE.duree < PORTE
  frappe.retenu = (retenait || vientDeLArracher) && combat.charger(jeu, dt / LENT)
  if (!frappe.retenu) {
    if (retenait) lacher(jeu)
    return false
  }
  porter(jeu, cible, dt)
  if (Math.floor(frappe.charge / BAT) === Math.floor(avant / BAT)) return true
  frappe.arret = (ARRET * reglages.combat.arret) / 100
  const [x, z] = [cible.x - corps.x, cible.z - corps.z]
  jeu.signaler({ nom: 'mannequin écrasé', x: cible.x, y: cible.y, z: cible.z, cap: Math.atan2(-x, -z), mur: false, choc: 20 })
  renverser(jeu, cible, AUTOUR)
  return true
}

function lacher(jeu: Jeu): void {
  const { frappe } = jeu.pouvoirs.combat
  const plein = frappe.charge >= 1
  if (plein) frappe.coup = ATTRAPE.charge!.plein
  jeu.signaler({ nom: 'lâché', coup: ATTRAPE.nom, plein })
}

/** Au bout des tentacules : il tourne autour du perso, tendu vers dehors, jusqu'au sol ou au mur. */
function porter({ corps, terrain, pouvoirs: { combat: { frappe } } }: Jeu, cible: Mannequin, dt: number): void {
  const { place, dx, dz, distance } = frappe
  const [[droite, haut, devant], face] = ouEstIl(frappe)
  const loin = melanger(distance, ATTRAPE.distance, palier(RAMENE, PORTE, place))
  const [ex, ez] = [dx * devant - dz * droite, dz * devant + dx * droite]
  const cote = Math.hypot(ex, ez)
  const mur = cote > 0.05 ? terrain.rayon(corps.x, corps.y + POITRINE, corps.z, ex / cote, 0, ez / cote, cote * loin + EPAIS) : null
  const large = mur ? Math.max(0, mur.distance - EPAIS) / cote : loin
  const [x, z] = [corps.x + ex * large, corps.z + ez * large]
  const y = corps.y + haut * loin + DECOLLE * palier(TIENT, ARRACHE, place) * (1 - palier(PORTE, ATTRAPE.touche, place))
  const sol = terrain.sol(x, z, RAYON_PIEDS, corps.y + MARCHE)?.hauteur ?? -Infinity
  cible.porter(x, Math.max(y, sol), z, dt)
  cible.cap = Math.atan2(dx, dz) + face
  // Debout tant qu'il n'est pas arraché, puis couché dans le prolongement des tentacules, la tête dehors.
  cible.penche = Math.atan2(devant * Math.cos(face) - droite * Math.sin(face), haut) * palier(ARRACHE, PORTE, place)
}

/** Sa direction autour du perso, et vers où il est tourné, en radians depuis le cap du perso. */
function ouEstIl({ place, charge, retenu }: Frappe): [Sens, number] {
  const leve = MONTE * palier(ARRACHE, PORTE, place)
  if (place < PORTE) return [[0, Math.sin(leve), Math.cos(leve)], -Math.PI]
  const choc = Math.floor(charge / BAT)
  const part = charge / BAT - choc
  const depart: Sens = choc === 0 ? [0, Math.sin(MONTE), Math.cos(MONTE)] : deCote(choc - 1)
  const tenu = parLeHaut(depart, AU_DESSUS, deCote(choc), part)
  const face = choc === 0 ? melanger(-Math.PI, -Math.PI / 2, palier(0, 1, part)) : -Math.PI / 2
  if (retenu) return [tenu, face]
  const fin = palier(0, 1, (place - PORTE) / (ATTRAPE.touche - PORTE))
  return [parLeHaut(tenu, DERRIERE, DEVANT, (place - PORTE) / (ATTRAPE.touche - PORTE)), face + angleCourt(-Math.PI - face) * fin]
}

/** D'une direction à l'autre, en passant par le haut, de plus en plus vite. */
function parLeHaut(de: Sens, haut: Sens, vers: Sens, part: number): Sens {
  const t = Math.min(1, Math.max(0, part)) ** S_ABAT
  const [a, b, c] = [(1 - t) ** 2, 2 * t * (1 - t), t * t]
  const [x, y, z] = [0, 1, 2].map((i) => a * de[i]! + b * haut[i]! + c * vers[i]!) as [number, number, number]
  const long = Math.hypot(x, y, z) || 1
  return [x / long, y / long, z / long]
}

function ecraser(jeu: Jeu, cible: Mannequin): void {
  const { adversaires } = jeu
  const { combat, reglages } = jeu.pouvoirs
  const { frappe } = combat
  const { coup, dx, dz } = frappe
  combat.prise = null
  frappe.touche = true
  frappe.arret = (coup.arret * reglages.combat.arret) / 100
  cible.vise = false
  cible.recevoir(coup.effet, dx, dz, 0, 0)
  renverser(jeu, cible, frappe.charge >= 1 ? GRANDE_ONDE : ONDE)
  jeu.rendreLesSauts()
  jeu.signaler({ nom: 'touché', coup: coup.nom, fort: true, rang: 0, dx, dz })
  adversaires.achever(jeu, cible, frappe.arret)
}

/** Le choc emporte tous ceux qui sont debout autour de là. */
function renverser(jeu: Jeu, cible: Mannequin, rayon: number): void {
  const { corps, adversaires } = jeu
  const { combat } = jeu.pouvoirs
  for (const autre of adversaires.mannequins) {
    const [ex, ez] = [autre.x - cible.x, autre.z - cible.z]
    const loin = Math.hypot(ex, ez) || 1
    if (autre === cible || !autre.surSesPieds || loin > rayon || Math.abs(autre.y - corps.y) > 1) continue
    autre.recevoir(EMPORTE, ex / loin, ez / loin, combat.frappe.arret, 0)
    jeu.signaler({ nom: 'mannequin heurté', x: autre.x, y: autre.y + 1, z: autre.z, dx: ex / loin, dz: ez / loin })
  }
}
