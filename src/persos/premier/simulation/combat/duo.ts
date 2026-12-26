import { angleCourt, borner, enRadians, melanger, palier } from '../../../../commun/maths'
import type { Effet } from '../../../../simulation/adversaires/effets'
import type { Mannequin, Placement } from '../../../../simulation/adversaires/mannequin'
import { MARCHE, RAYON_PIEDS } from '../../../../simulation/corps'
import type { Sol } from '../../../../simulation/terrain'
import type { Jeu, Mouvement } from '../jeu'
import { nouvelleFrappe } from './combat'
import { type Coup, coup, type NomDeCoup, recule } from './coups'
import { type Contact, type Geste, lire, lireLeGeste, type Partition, reprend, type Role } from './partition'

/** Un mur les retient à cette distance. On le cherche à hauteur de poitrine, et aussi de genou : un muret arrête celui qui court. En mètres. */
const [EPAIS, POITRINE, GENOU] = [0.4, 1, MARCHE + 0.05]
/** On cherche le bord du vide de proche en proche, tous les tant de mètres. */
const SONDE = 0.4
/** Un plafond doit laisser cette place au-dessus de leurs pieds, au plus haut de la scène. En mètres. */
const DESSOUS = 2
/** Plus bas que ça, il a les pieds par terre. En mètres. */
const AU_RAS = 0.02
/** Il pousse ailleurs : il repart en courant à cette part de sa vitesse de croisière. */
const RELANCE = 0.8
/** Lancé, il bouscule tous ceux qui sont à cette distance de lui, en mètres. */
const CHEMIN = 1.2
const BOUSCULE: Effet = { genre: 'projette', plie: true, pousse: 6.5, monte: 4.2, vol: 'vrille' }

/** Une scène en train de se jouer. */
export interface Duo {
  readonly partition: Partition
  readonly lui: Mannequin
  /** Son horloge, en secondes : avant zéro, il se jette vers elle, pendant tout ce temps. */
  temps: number
  readonly elan: number
  /** Là où était la victime, et le sens dans lequel le perso la regardait, de longueur 1. */
  readonly x: number
  readonly y: number
  readonly z: number
  readonly dx: number
  readonly dz: number
  /** D'où il part, et vers où la victime était tournée. */
  readonly depart: { readonly x: number; readonly y: number; readonly z: number; readonly cap: number; readonly capDeLui: number }
  /** Combien de temps forts et de ralentis sont passés, et le rang du geste de chacun. */
  contacts: number
  ralentis: number
  rang: number
  rangDeLui: number
  /** Sous un plafond, tout ce qui est haut se tasse de cette part. */
  readonly tasse: number
  /** La place libre devant la victime, en mètres : au-delà, un mur ou le vide les retient tous les deux. */
  readonly devant: number
  /** De combien le perso penche, en avant et à sa gauche, en radians. */
  penche: number
  roulis: number
  /** Le dernier a porté : il finit son geste, et peut déjà repartir. */
  acheve: boolean
}

/** Les deux se placent, et l'horloge part. */
export function preparer(jeu: Jeu, partition: Partition, lui: Mannequin): Duo {
  const { corps, terrain } = jeu
  const { reglages } = jeu.pouvoirs
  const [ex, ez] = [lui.x - corps.x, lui.z - corps.z]
  const loin = Math.hypot(ex, ez)
  const [dx, dz] = loin > 0.05 ? [ex / loin, ez / loin] : [Math.sin(corps.cap), Math.cos(corps.cap)]
  const [devant] = partition.moi.sol[0]![1]
  const elan = Math.max(partition.elan.duree, Math.abs(loin + devant!) / reglages.combat.elan)
  const plusHaut = Math.max(0.01, ...[...(partition.moi.haut ?? []), ...(partition.lui.haut ?? [])].map(([, [haut]]) => haut!))
  const place = terrain.plafond(lui.x, lui.z, RAYON_PIEDS, lui.y + DESSOUS) - lui.y - DESSOUS
  return {
    ...{ partition, lui, temps: -elan, elan, x: lui.x, y: lui.y, z: lui.z, dx, dz },
    depart: { x: corps.x, y: corps.y, z: corps.z, cap: corps.cap, capDeLui: lui.cap },
    ...{ contacts: 0, ralentis: 0, rang: -1, rangDeLui: -1, tasse: borner(place / plusHaut, 0.2, 1), penche: 0, roulis: 0, acheve: false },
    devant: placeDevant(jeu, partition, lui, dx, dz),
  }
}

/** Il y a assez de place devant sa victime pour jouer celle-là en entier. */
export function aLaPlace(jeu: Jeu, partition: Partition, lui: Mannequin): boolean {
  const [ex, ez] = [lui.x - jeu.corps.x, lui.z - jeu.corps.z]
  const loin = Math.hypot(ex, ez) || 1
  return placeDevant(jeu, partition, lui, ex / loin, ez / loin) === Infinity
}

/** Jusqu'où ils peuvent aller droit devant, en mètres. Infini si rien ne les retient. */
function placeDevant({ terrain }: Jeu, { moi, lui: role }: Partition, { x, y, z }: Mannequin, dx: number, dz: number): number {
  const jusque = Math.max(...[...moi.sol, ...role.sol].map(([, [devant]]) => devant!))
  if (jusque <= 0) return Infinity
  const mur = Math.min(...[GENOU, POITRINE].map((haut) => terrain.rayon(x, y + haut, z, dx, 0, dz, jusque + EPAIS)?.distance ?? Infinity))
  const libre = Math.max(0, mur - EPAIS)
  for (let loin = 0; loin < Math.min(jusque, libre); loin += SONDE) {
    const sol = terrain.sol(x + dx * loin, z + dz * loin, RAYON_PIEDS, y + MARCHE)
    if (!sol || sol.hauteur < y - 2 * MARCHE) return Math.max(0, loin - SONDE)
  }
  return libre
}

/** Un finisher : une scène réglée à deux. Rien ne l'arrête jusqu'au coup qui achève ; ensuite, il en sort comme il veut. */
export const duo: Mouvement = {
  nom: 'finisher',
  tient: true,
  coupe: true,
  sec: true,
  intouchable: true,

  peutCommencer: () => false,

  commencer(jeu) {
    const { combat } = jeu.pouvoirs
    const { lui } = combat.finisher.duo!
    combat.demande = 0
    combat.depuisAppui = Infinity
    combat.enchainement.recommencer()
    if (combat.style === 'normale') combat.formes.rentrer(jeu, true)
    else combat.formes.sortir(jeu, true)
    lui.vise = true
    jeu.verrou = 0
    jouer(jeu)
  },

  finir(jeu) {
    const { terrain } = jeu
    const { combat, reglages } = jeu.pouvoirs
    const { duo } = combat.finisher
    if (!duo) return
    duo.lui.vise = false
    // Tombé dans le vide au milieu : il le lâche.
    if (duo.lui.etat === 'scène') duo.lui.poser(terrain, reglages.combat.suspension)
    combat.enchainement.depuis = 0
    combat.finisher.ranger(jeu)
  },

  avancer(jeu, dt) {
    const { corps } = jeu
    const { combat } = jeu.pouvoirs
    const { frappe } = combat
    const scene = combat.finisher.duo!
    if (frappe.arret > 0) {
      frappe.arret -= dt
      return null
    }
    scene.temps += dt
    mePlacer(jeu, scene, dt)
    if (!scene.acheve) lePlacer(jeu, scene)
    jouer(jeu)
    const [de, a] = scene.partition.fonce ?? [Infinity, 0]
    if (scene.temps >= de && scene.temps <= a) bousculer(jeu, scene)
    const [quand, ralenti] = scene.partition.ralentis?.[scene.ralentis] ?? [Infinity, null]
    if (ralenti && scene.temps >= quand) {
      scene.ralentis++
      jeu.signaler({ nom: 'ralenti', ...ralenti, x: scene.lui.x, y: scene.lui.y + POITRINE, z: scene.lui.z })
    }
    const contact = scene.partition.contacts[scene.contacts]
    if (contact && scene.temps >= contact.quand) toucher(jeu, scene, contact)
    if (!scene.acheve) return null
    if (combat.demande > 0) return 'coup'
    if (jeu.sautDemande > 0 && jeu.appuiNeuf && corps.auSol) return 'saut'
    const fini = scene.temps >= scene.partition.duree
    return fini || (scene.temps >= scene.partition.libre && jeu.ordres.force > 0) ? sortir(jeu) : null
  },
}

/** Il reprend sa course sans temps mort. */
function sortir({ corps, ordres, reglages }: Jeu): string {
  if (!corps.auSol) return 'chute'
  if (ordres.force > 0) corps.filer(Math.atan2(ordres.x, ordres.z), reglages.course.croisiere * RELANCE * ordres.force)
  return 'course'
}

/** De la scène à la ville : un point du sol, retenu par les murs. Null s'il n'y a rien dessous. Quand le premier des deux est contre un mur, l'autre garde sa distance. */
function ouEst({ terrain }: Jeu, scene: Duo, [voulu, gauche]: readonly number[]): { x: number; z: number; sol: Sol } | null {
  const { x, y, z, dx, dz, temps, partition: { moi, lui } } = scene
  const devant = voulu! - Math.max(0, Math.max(lire(moi.sol, temps)[0]!, lire(lui.sol, temps)[0]!) - scene.devant)
  const [ex, ez] = [dx * devant + dz * gauche!, dz * devant - dx * gauche!]
  const loin = Math.hypot(ex, ez)
  const mur = loin > 0.05 ? terrain.rayon(x, y + POITRINE, z, ex / loin, 0, ez / loin, loin + EPAIS) : null
  const part = mur ? Math.max(0, mur.distance - EPAIS) / loin : 1
  const [ici, la] = [x + ex * part, z + ez * part]
  const sol = terrain.sol(ici, la, RAYON_PIEDS, y + MARCHE)
  return sol && sol.hauteur > y - 2 * MARCHE ? { x: ici, z: la, sol } : null
}

const capDe = ({ dx, dz }: Duo, { cap }: Role, quand: number): number => Math.atan2(dx, dz) + enRadians(cap ? lire(cap, quand)[0]! : 0)

function mePlacer(jeu: Jeu, scene: Duo, dt: number): void {
  const { corps, terrain } = jeu
  const { temps, elan, depart, tasse, partition: { moi } } = scene
  const haut = (moi.haut ? lire(moi.haut, temps)[0]! : 0) * tasse
  const ici = ouEst(jeu, scene, lire(moi.sol, temps))
  // Au bord du vide, il reste où il est.
  const sol = ici?.sol ?? terrain.sol(corps.x, corps.z, RAYON_PIEDS, scene.y + MARCHE)
  let [x, y, z] = [ici?.x ?? corps.x, (sol?.hauteur ?? scene.y) + haut, ici?.z ?? corps.z]
  const cap = capDe(scene, moi, temps)
  if (temps < 0) {
    const part = palier(-elan, 0, temps)
    ;[x, y, z] = [melanger(depart.x, x, part), melanger(depart.y, y, part), melanger(depart.z, z, part)]
    corps.cap = depart.cap + angleCourt(cap - depart.cap) * palier(-elan, -elan * 0.5, temps)
  } else corps.cap = cap
  const [penche, roulis] = moi.bascule ? lire(moi.bascule, temps) : [0, 0]
  Object.assign(scene, { penche: enRadians(penche!), roulis: enRadians(roulis!) })
  corps.porter(x, y, z, dt)
  corps.sortirDesMurs(terrain)
  corps.filer(corps.cap, 0)
  corps.vy = 0
  if (haut > AU_RAS || !sol || temps < 0) corps.quitterLeSol()
  else corps.prendrePied(sol)
}

function lePlacer(jeu: Jeu, scene: Duo): void {
  const { lui, temps, elan, depart, partition: { lui: role, dechire } } = scene
  Object.assign(lui, ouIlEst(jeu, scene, role, lui))
  if (temps < 0) lui.cap = depart.capDeLui + angleCourt(lui.cap - depart.capDeLui) * palier(-elan, -elan * 0.3, temps)
  lui.etire = role.etire ? lire(role.etire, temps)[0]! : 1
  if (!dechire || temps < dechire.quand) return
  const jambes = ouIlEst(jeu, scene, dechire.jambes, lui.jambes ?? lui)
  const loin = Math.hypot(lui.x - jambes.x, lui.z - jambes.z)
  if (!lui.jambes) jeu.signaler({ nom: 'mannequin déchiré', x: lui.x, y: lui.y + POITRINE, z: lui.z, dx: loin > 0 ? (lui.x - jambes.x) / loin : Math.sin(lui.cap), dz: loin > 0 ? (lui.z - jambes.z) / loin : Math.cos(lui.cap) })
  lui.jambes = jambes
}

/** Sa place à cet instant, selon ce rôle. Au bord du vide, il garde celle d'avant. */
function ouIlEst(jeu: Jeu, scene: Duo, { sol, haut, cap, bascule }: Omit<Role, 'gestes'>, avant: Placement): Placement {
  const { temps, tasse, dx, dz } = scene
  const ici = ouEst(jeu, scene, lire(sol, temps))
  const [penche, roulis] = bascule ? lire(bascule, temps) : [0, 0]
  return {
    x: ici?.x ?? avant.x,
    y: (ici?.sol.hauteur ?? scene.y) + (haut ? lire(haut, temps)[0]! : 0) * tasse,
    z: ici?.z ?? avant.z,
    cap: Math.atan2(dx, dz) + enRadians(cap ? lire(cap, temps)[0]! : 180),
    penche: enRadians(penche!),
    roulis: enRadians(roulis!),
  }
}

/** Chacun joue son geste. Un nouveau s'annonce ; la suite du même, non. */
function jouer(jeu: Jeu): void {
  const { combat } = jeu.pouvoirs
  const scene = combat.finisher.duo!
  const { temps, elan, lui, partition } = scene
  const [, ...arrive] = partition.elan.geste
  const suite: readonly Geste<NomDeCoup>[] = [[-elan, ...arrive], ...partition.moi.gestes]
  const mien = lireLeGeste(suite, temps, partition.duree)
  if (mien.rang !== scene.rang) {
    scene.rang = mien.rang
    if (!reprend(suite, mien.rang)) {
      const [devant, gauche] = partition.moi.sol[0]![1]
      combat.frappe = nouvelleFrappe({ coup: leCoup(partition, suite, mien.rang, mien.nom), cible: lui, dx: scene.dx, dz: scene.dz, y: scene.y, distance: Math.hypot(devant!, gauche!) })
      jeu.signaler({ nom: 'coup', coup: mien.nom, regle: true })
    }
  }
  Object.assign(combat.frappe, { place: mien.place, touche: temps >= 0 })
  if (scene.acheve) return
  // Il ne l'a pas encore touché : il l'attend, en garde.
  if (temps < 0) return lui.jouer('Garde', 0, scene.rangDeLui !== -1)
  const sien = lireLeGeste(partition.lui.gestes, temps, partition.duree)
  const nouveau = sien.rang !== scene.rangDeLui && !reprend(partition.lui.gestes, sien.rang)
  scene.rangDeLui = sien.rang
  lui.jouer(sien.nom, sien.place, nouveau)
}

/** Ses gestes sont ceux d'un coup : l'image et le son les traitent pareil. `touche` : la part de l'animation où tombe son premier contact. Ceux qui ont l'éclat d'un autre coup n'en sont pas. */
function leCoup({ contacts, duree }: Partition, suite: readonly Geste<NomDeCoup>[], rang: number, nom: NomDeCoup): Coup {
  let fin = rang
  while (suite[fin + 1] && reprend(suite, fin + 1)) fin++
  const limite = suite[fin + 1]?.[0] ?? duree
  const [touche = 2, ...encore] = contacts.filter((contact) => contact.coup === nom && contact.quand >= suite[rang]![0] && contact.quand < limite).map(({ quand }) => lireLeGeste(suite, quand, duree).place)
  return { ...coup(nom, 1, touche, 1, [0, 0], 0, recule(0, 'secousse')), encore: encore.map((a) => ({ a, arret: 0, effet: recule(0, 'secousse') })) }
}

function toucher(jeu: Jeu, scene: Duo, { coup, rang = 0, arret, fort, souffle, fracas, broie, canon }: Contact): void {
  const { corps, adversaires } = jeu
  const { combat, reglages } = jeu.pouvoirs
  const { lui, partition } = scene
  const dernier = ++scene.contacts === partition.contacts.length
  const pause = (arret * reglages.combat.arret) / 100
  combat.frappe.arret = pause
  const [ex, ez] = [lui.x - corps.x, lui.z - corps.z]
  const loin = Math.hypot(ex, ez)
  const [dx, dz] = loin > 0.3 ? [ex / loin, ez / loin] : [scene.dx, scene.dz]
  jeu.signaler({ nom: 'touché', coup, fort: fort === true, rang, dx, dz })
  if (fracas) for (const { x, z, cap } of lui.jambes ? [lui, lui.jambes] : [lui]) jeu.signaler({ nom: 'mannequin écrasé', x, y: scene.y, z, cap, mur: false, choc: fracas, sonne: false })
  if (broie) jeu.signaler({ nom: 'mannequin broyé', x: lui.x, y: lui.y + POITRINE, z: lui.z })
  if (canon) jeu.signaler({ nom: 'mannequin envoyé', x: lui.x, y: lui.y + POITRINE, z: lui.z, dx, dz })
  if (souffle) emporter(jeu, souffle.autourDeLui ? lui : corps, souffle.rayon, souffle.effet, lui, pause)
  if (!dernier) {
    lui.arret = pause
    return
  }
  const sens = Math.atan2(scene.dx, scene.dz) + enRadians(partition.fin.sens ?? 0)
  lui.vise = false
  if (partition.fin.effet.genre !== 'eclate') lui.y = Math.max(lui.y, jeu.terrain.sol(lui.x, lui.z, RAYON_PIEDS, scene.y + MARCHE)?.hauteur ?? lui.y)
  lui.condamner()
  lui.recevoir(partition.fin.effet, Math.sin(sens), Math.cos(sens), pause, 0)
  jeu.rendreLesSauts()
  adversaires.achever(jeu, lui, pause)
  combat.finisher.finir(jeu)
}

/** Ceux qui sont sur son chemin partent chacun de son côté. */
function bousculer(jeu: Jeu, { lui, dx, dz }: Duo): void {
  const { corps, adversaires } = jeu
  const { reglages } = jeu.pouvoirs
  for (const autre of adversaires.mannequins) {
    const [ex, ez] = [autre.x - corps.x, autre.z - corps.z]
    if (autre === lui || !autre.surSesPieds || Math.hypot(ex, ez) > CHEMIN || Math.abs(autre.y - corps.y) > 1.5) continue
    const cote = ex * dz - ez * dx < 0 ? -0.9 : 0.9
    const [vx, vz] = [dz * cote + dx * 0.44, dz * 0.44 - dx * cote]
    autre.recevoir(BOUSCULE, vx, vz, 0, reglages.combat.suspension)
    jeu.signaler({ nom: 'mannequin heurté', x: autre.x, y: autre.y + 1, z: autre.z, dx: vx, dz: vz, percute: true })
  }
}

/** Tous ceux qui sont debout autour de là partent avec. */
function emporter(jeu: Jeu, milieu: { x: number; y: number; z: number }, rayon: number, effet: Effet, lui: Mannequin, arret: number): void {
  const { adversaires } = jeu
  const { reglages } = jeu.pouvoirs
  for (const autre of adversaires.mannequins) {
    const [ex, ez] = [autre.x - milieu.x, autre.z - milieu.z]
    const loin = Math.hypot(ex, ez) || 1
    if (autre === lui || !autre.surSesPieds || loin > rayon || Math.abs(autre.y - jeu.corps.y) > 3.5) continue
    autre.recevoir(effet, ex / loin, ez / loin, arret, reglages.combat.suspension)
    jeu.signaler({ nom: 'mannequin heurté', x: autre.x, y: autre.y + 1, z: autre.z, dx: ex / loin, dz: ez / loin, net: effet.genre === 'tranche' })
  }
}
