import { angleCourt, borner, palier } from '../../commun/maths'
import { MARCHE, RAYON_PIEDS } from '../corps'
import type { Jeu } from '../jeu'
import { sansTrait, type Trait } from '../pouvoirs/dash'
import { libre } from './combat'
import type { Coup } from './coups'
import { D_UN_A_L_AUTRE, PARTENT, PARTENT_POUR_DE_BON, TRAIT_DE_LAME } from './coups-speciaux'
import type { Mannequin } from './mannequin'

/** Ce qu'un coup spécial coûte, en gouttes d'encre. Avec une réserve plus petite, il la prend toute. */
const COUTE = 2
/** Le premier est à cette distance au plus, le suivant à celle-ci de lui, et pas plus haut ou plus bas que ça. En mètres. */
const [PREMIER, SUIVANT, HAUTEUR] = [9, 6.5, 1.3]
/** Il en frappe autant au plus. S'ils sont moins que ça, il repasse sur les mêmes, d'un autre côté : de cet angle, en radians. */
const [AU_PLUS, AU_MOINS, D_UN_AUTRE_COTE] = [6, 3, 2.3]
/** Un mètre de plus compte autant que cet angle avec là où il pousse, en radians. */
const DE_TRAVERS = 3
/** À la lame : il coupe jusqu'à cette distance de sa ligne, ressort à celle-ci derrière le dernier, et va au plus jusque-là. En mètres. */
const [LARGE, DERRIERE, LIGNE] = [1.7, 2.2, 13]
/** Ils s'envolent ce temps après qu'il est ressorti, en secondes. */
const SILENCE = 0.2
/** Frappé, l'autre a ce temps pour se tordre sous le coup, puis il se fige. En secondes. */
const SE_TORD = 0.07
/** Écart entre deux points de sa ligne, et la marche au plus entre les deux, en mètres. */
const [SONDE, PENTE] = [0.1, 0.35]
const TORSE = 1
/** Plus court que ça, il n'a pas besoin de bondir : on le voit faire son pas. En mètres. */
const ASSEZ = 0.8

/** Un de ceux qu'il va frapper. `dx`, `dz` : dans quel sens. */
interface Etape {
  lui: Mannequin
  coup: Coup
  dx: number
  dz: number
}
/** Celui-là est figé. `fini` : il était sans défense, il ne se relèvera pas. */
interface Fige {
  lui: Mannequin
  dx: number
  dz: number
  depuis: number
  fini: boolean
}
export interface Traversee {
  file: Etape[]
  figes: Fige[]
  /** Son coup en appelle un autre : ce n'est pas fini. */
  enchaine: boolean
  /** À la lame : ceux de sa ligne qu'il n'a pas encore passés, et le temps depuis qu'il est ressorti. */
  ligne: Mannequin[]
  depuis: number
}

/** Il le demande, il a assez d'encre, et quelqu'un est à portée. */
export function peutTraverser(jeu: Jeu): boolean {
  const { combat, corps } = jeu
  return combat.special && combat.traversee === null && aDeLEncre(jeu) && corps.auSol && !jeu.liquide && premier(jeu) !== null
}
const cout = ({ reglages }: Jeu): number => Math.min(COUTE, reglages.pouvoirs.gouttes)
export const aDeLEncre = (jeu: Jeu): boolean => jeu.encre.gouttes >= cout(jeu)

/** Le coup qui vient, et sur qui : le premier s'il commence, sinon le suivant de sa file. */
export function etapeSuivante(jeu: Jeu): Etape | null {
  const { combat } = jeu
  if (combat.traversee === null) {
    if (!peutTraverser(jeu)) return null
    jeu.encre.depenser(cout(jeu))
    combat.traversee = { file: combat.style === 'lame' ? enLigne(jeu) : enFile(jeu), figes: [], enchaine: false, ligne: [], depuis: 0 }
    combat.menace.renoncer()
    if (combat.style === 'lame') combat.traversee.ligne = surLaLigne(jeu, combat.traversee.file[0]!)
  }
  combat.special = false
  combat.traversee.enchaine = false
  return combat.traversee.file.shift() ?? null
}

/** Le plus proche, plutôt là où il pousse. */
function premier(jeu: Jeu): Mannequin | null {
  const { combat, corps } = jeu
  const lui = combat.viser(jeu, PREMIER)
  return lui && lui.surSesPieds && Math.abs(lui.y - corps.y) < HAUTEUR ? lui : null
}

/** De l'un à l'autre, toujours le plus proche. */
function enFile(jeu: Jeu): Etape[] {
  const { combat, corps } = jeu
  const suite = [premier(jeu)!]
  while (suite.length < AU_PLUS) {
    const ici = suite.at(-1)!
    const loin = (lui: Mannequin): number => Math.hypot(lui.x - ici.x, lui.z - ici.z)
    const reste = combat.mannequins.filter((lui) => lui.surSesPieds && !suite.includes(lui) && loin(lui) < SUIVANT && Math.abs(lui.y - ici.y) < HAUTEUR && degage(jeu, ici, lui))
    if (reste.length === 0) break
    suite.push(reste.reduce((un, autre) => (loin(autre) < loin(un) ? autre : un)))
  }
  const nombre = Math.max(AU_MOINS, suite.length)
  const coups = D_UN_A_L_AUTRE[combat.style === 'tentacules' ? 'tentacules' : 'normale']
  let ou = { x: corps.x, z: corps.z }
  return Array.from({ length: nombre }, (_, n) => {
    const lui = suite[n % suite.length]!
    const seul = suite.length === 1 && n > 0
    const angle = Math.atan2(lui.x - ou.x, lui.z - ou.z) + (seul ? D_UN_AUTRE_COTE : 0)
    const choisi = n === nombre - 1 ? coups.at(-1)! : coups[n % (coups.length - 1)]!
    const [dx, dz] = [Math.sin(angle), Math.cos(angle)]
    ou = { x: lui.x - dx * choisi.distance, z: lui.z - dz * choisi.distance }
    return { lui, coup: choisi, dx, dz }
  })
}

/** Rien entre ces deux-là. */
function degage({ terrain }: Jeu, un: Mannequin, autre: Mannequin): boolean {
  const [ex, ey, ez] = [autre.x - un.x, autre.y - un.y, autre.z - un.z]
  const loin = Math.hypot(ex, ey, ez) || 1
  return terrain.rayon(un.x, un.y + TORSE, un.z, ex / loin, ey / loin, ez / loin, loin) === null
}

/** La ligne qui en coupe le plus, plutôt là où il pousse. */
function enLigne(jeu: Jeu): Etape[] {
  const { combat, corps, ordres } = jeu
  const vers = ordres.force > 0.2 ? Math.atan2(ordres.x, ordres.z) : Math.atan2(premier(jeu)!.x - corps.x, premier(jeu)!.z - corps.z)
  let choix: Etape | null = null
  let meilleure = -Infinity
  for (const lui of combat.mannequins) {
    const [ex, ez] = [lui.x - corps.x, lui.z - corps.z]
    const loin = Math.hypot(ex, ez)
    if (!lui.surSesPieds || loin < 0.05 || loin > PREMIER || Math.abs(lui.y - corps.y) > HAUTEUR || !libre(jeu, lui)) continue
    const etape = { lui, coup: TRAIT_DE_LAME, dx: ex / loin, dz: ez / loin }
    const travers = Math.abs(angleCourt(Math.atan2(ex, ez) - vers))
    if (ordres.force > 0.2 && travers > 1.1) continue
    const note = surLaLigne(jeu, etape).length * DE_TRAVERS - travers * DE_TRAVERS - loin * 0.1
    if (note <= meilleure) continue
    choix = etape
    meilleure = note
  }
  const lui = premier(jeu)!
  const loin = Math.hypot(lui.x - corps.x, lui.z - corps.z) || 1
  return [choix ?? { lui, coup: TRAIT_DE_LAME, dx: (lui.x - corps.x) / loin, dz: (lui.z - corps.z) / loin }]
}

/** Ceux que sa lame rencontre en filant dans ce sens, du plus proche au plus lointain. */
function surLaLigne(jeu: Jeu, { dx, dz }: Etape): Mannequin[] {
  const { combat, corps } = jeu
  const devant = (lui: Mannequin): number => (lui.x - corps.x) * dx + (lui.z - corps.z) * dz
  return combat.mannequins
    .filter((lui) => {
      const avance = devant(lui)
      const cote = Math.abs((lui.x - corps.x) * dz - (lui.z - corps.z) * dx)
      return lui.surSesPieds && avance > -0.5 && avance < LIGNE - DERRIERE && cote < LARGE && Math.abs(lui.y - corps.y) < HAUTEUR && libre(jeu, lui)
    })
    .sort((un, autre) => devant(un) - devant(autre))
}

/** Le chemin de son bond, jusqu'à l'endroit d'où il frappe. À appeler une fois sa frappe choisie. */
export function prendreSonElan(jeu: Jeu): void {
  const { corps, combat } = jeu
  const { frappe, traversee } = combat
  const { cible, dx, dz, coup: { distance, dessus, bond, touche, duree } } = frappe
  if (!cible || !bond) return
  const dernier = traversee?.ligne.at(-1)
  const [butX, butZ] = dernier ? auDela(jeu, dernier, dx, dz) : [cible.x - dx * distance, cible.z - dz * distance]
  jeu.trait = tracer(jeu, butX, butZ, bond.haut, dernier ? 0 : dessus)
  frappe.distance = distance
  frappe.approche = Math.max(dernier ? 0 : duree * touche, bond.arme + jeu.trait.longueur / bond.vite)
  corps.filer(Math.atan2(dx, dz), 0)
}

/** Un peu après le dernier de sa ligne. */
function auDela({ corps }: Jeu, dernier: Mannequin, dx: number, dz: number): [number, number] {
  const loin = Math.min(LIGNE, (dernier.x - corps.x) * dx + (dernier.z - corps.z) * dz + DERRIERE)
  return [corps.x + dx * loin, corps.z + dz * loin]
}

/** Tout droit vers ce point, posé sur le sol, jusqu'au premier mur ou au bord du vide. `haut` : en arc, de tant de mètres. `dessus` : il y arrive plus haut que le sol. */
function tracer({ corps, terrain }: Jeu, butX: number, butZ: number, haut: number, dessus: number): Trait {
  const [ex, ez] = [butX - corps.x, butZ - corps.z]
  const total = Math.hypot(ex, ez)
  const [dx, dz] = total > 0.01 ? [ex / total, ez / total] : [Math.sin(corps.cap), Math.cos(corps.cap)]
  const avances = [0]
  const sols = [terrain.sol(corps.x, corps.z, RAYON_PIEDS, corps.y + MARCHE)?.hauteur ?? corps.y]
  for (let n = 1; n <= Math.round(total / SONDE); n++) {
    const [x, z] = [corps.x + dx * n * SONDE, corps.z + dz * n * SONDE]
    const sol = terrain.sol(x, z, RAYON_PIEDS, sols.at(-1)! + PENTE)
    if (!sol || sol.hauteur < sols.at(-1)! - PENTE || terrain.mur(x, z, RAYON_PIEDS, sol.hauteur + MARCHE, sol.hauteur + corps.debout)) break
    avances.push(n * SONDE)
    sols.push(sol.hauteur)
  }
  const depart = corps.y - sols[0]!
  const hauteurs = sols.map((sol, n) => {
    const part = sols.length > 1 ? n / (sols.length - 1) : 1
    return sol + depart * (1 - part) + dessus * part + haut * 4 * part * (1 - part) * borner(total / 4, 0, 1)
  })
  return { ...sansTrait(), x: corps.x, z: corps.z, dx, dz, longueur: avances.at(-1)!, avances, hauteurs }
}

/** Il file vers le suivant. Vrai quand il y est. */
export function bondir(jeu: Jeu, dt: number): boolean {
  const { corps, combat, trait } = jeu
  const { frappe, traversee } = combat
  const { coup: { touche, bond }, approche } = frappe
  const parti = bond!.arme / approche
  const avant = frappe.place / touche
  frappe.place = Math.min(touche, frappe.place + (touche * dt) / approche)
  const part = borner((frappe.place / touche - parti) / (1 - parti), 0, 1)
  if (avant <= parti && part > 0 && trait.longueur > ASSEZ) jeu.signaler({ nom: 'bond', encre: bond!.encre, coup: frappe.coup.nom })
  // Aux tentacules, il part comme lancé par un élastique, et arrive sans ralentir.
  trait.fait = trait.longueur * (bond!.encre ? part : palier(0, 1, part) * 0.4 + part * 0.6)
  const rang = trait.fait / SONDE
  const [n, reste] = [Math.floor(rang), rang % 1]
  const y = trait.hauteurs[n]! * (1 - reste) + (trait.hauteurs[n + 1] ?? trait.hauteurs[n]!) * reste
  const [x, z] = [corps.x, corps.z]
  corps.porter(trait.x + trait.dx * trait.fait, y, trait.z + trait.dz * trait.fait, dt)
  corps.cap = Math.atan2(frappe.dx, frappe.dz)
  if (traversee) for (const lui of [...traversee.ligne]) if ((lui.x - x) * trait.dx + (lui.z - z) * trait.dz <= trait.fait - Math.hypot(x - trait.x, z - trait.z) || frappe.place >= touche) couper(jeu, lui)
  return frappe.place >= touche - 1e-6
}

/** Il vient de passer à côté de lui : le trait est là, mais il ne le sait pas encore. */
function couper(jeu: Jeu, lui: Mannequin): void {
  const { combat, reglages } = jeu
  const { frappe: { dx, dz, coup }, traversee } = combat
  traversee!.ligne.splice(traversee!.ligne.indexOf(lui), 1)
  figer(jeu, lui, dx, dz)
  lui.recevoir(coup.effet, dx, dz, 0, reglages.combat.suspension)
  jeu.signaler({ nom: 'mannequin heurté', x: lui.x, y: lui.y + TORSE, z: lui.z, dx, dz, net: true })
}

/** À appeler juste avant de le frapper : il ne bougera plus jusqu'au dernier coup. */
export function figer({ combat }: Jeu, lui: Mannequin, dx: number, dz: number): void {
  const { figes } = combat.traversee!
  const deja = figes.find((fige) => fige.lui === lui)
  if (deja) Object.assign(deja, { dx, dz, depuis: 0 })
  else figes.push({ lui, dx, dz, depuis: 0, fini: lui.sansDefense })
}

/** Ils restent dans leur pose. Vrai quand, à la lame, le silence est fini. */
export function tenirLesFiges({ combat }: Jeu, dt: number): boolean {
  const traversee = combat.traversee!
  for (const fige of traversee.figes) {
    fige.depuis += dt
    if (fige.depuis > SE_TORD) fige.lui.arret = Math.max(fige.lui.arret, 2 * dt)
  }
  if (combat.frappe.coup !== TRAIT_DE_LAME || !combat.frappe.touche) return false
  traversee.depuis += dt
  return traversee.depuis >= SILENCE
}

/** Ils partent tous d'un coup, chacun dans le sens où il l'a frappé. */
export function lacherLesFiges(jeu: Jeu): void {
  const { combat, reglages } = jeu
  const traversee = combat.traversee!
  const arret = combat.frappe.arret
  let acheve: Mannequin | null = null
  for (const { lui, dx, dz, fini } of traversee.figes.splice(0)) {
    if (!lui.debout) continue
    lui.recevoir(fini ? PARTENT_POUR_DE_BON : PARTENT, dx, dz, arret, reglages.combat.suspension)
    jeu.signaler({ nom: 'mannequin heurté', x: lui.x, y: lui.y + TORSE, z: lui.z, dx, dz })
    if (fini) acheve = lui
  }
  if (acheve) combat.achever(jeu, acheve, arret)
}
