import { angleCourt, borner, enRadians, melanger, palier } from '../../../../commun/maths'
import type { Effet } from '../../../../simulation/adversaires/effets'
import type { Mannequin } from '../../../../simulation/adversaires/mannequin'
import { MARCHE, RAYON_PIEDS } from '../../../../simulation/corps'
import type { Jeu, Mouvement } from '../jeu'
import { signalerUnSouffle } from './choc'
import { type Coup, coup, recule } from './coups'
import { capDe, ouEst, placeDevant, placeEnHaut } from './placement'
import { type Contact, couvre, lesMains, lire, type Partition, sonGeste, sonMoment } from './partition'

/** Plus bas que ça, elle a les pieds par terre. En mètres. */
const AU_RAS = 0.02
/** Le milieu de son corps, en mètres. */
const POITRINE = 1.05
/** Il pousse ailleurs : elle repart à cette part de sa vitesse de croisière. */
const REPART = 0.8
/** Sur le choc, elle n'est jamais figée : son poids s'enfonce encore dans lui, à cette part de sa vitesse. */
const S_ENFONCE = 0.16
/** Ceux que l'un des deux croise à cette distance, en mètres, et ce qui leur arrive. */
const SUR_LEUR_ROUTE = 1.15
const BALAYE: Effet = { genre: 'projette', plie: true, pousse: 7, monte: 4.4, vol: 'culbute' }
/** Pris dans son tour : de combien ils partent loin d'elle, et dans le sens où elle tourne. */
const EN_TOURNANT = [0.6, 0.8] as const
const MIROIR = ' (miroir)'

/** Une scène en train de se jouer. */
export interface Scene {
  readonly partition: Partition
  readonly lui: Mannequin
  /** Son geste, décrit comme un coup : l'image et le son les traitent pareil. */
  readonly geste: Coup
  /** Tout se joue de l'autre côté. */
  readonly miroir: boolean
  /** Son horloge, en secondes : avant zéro, elle se jette sur lui, pendant tout ce temps. */
  temps: number
  readonly elan: number
  /** Là où il était, et le sens dans lequel elle le regardait, de longueur 1. */
  readonly x: number
  readonly y: number
  readonly z: number
  readonly dx: number
  readonly dz: number
  readonly depart: { readonly x: number; readonly y: number; readonly z: number; readonly cap: number; readonly capDeLui: number }
  /** Combien de chocs, d'explosions et de ralentis sont passés, et le rang du geste de l'autre. */
  chocs: number
  eclats: number
  ralentis: number
  rang: number
  /** Sous un plafond, tout ce qui est haut se tasse de cette part. Devant eux, un mur ou le vide les retient à cette distance, en mètres. */
  readonly tasse: number
  readonly devant: number
  /** Le temps que tout reste arrêté sur un choc, en secondes. */
  arret: number
  /** Le dernier a porté : elle finit son geste, et peut déjà repartir. */
  achevee: boolean
}

/** Son geste entier, avec tous ceux de ses chocs qu'elle donne elle-même. */
function sonCoup(partition: Partition): Coup {
  const donnes = partition.chocs.flatMap((choc) => (choc.membre && !choc.contre ? [{ a: sonMoment(partition, choc.quand), membre: choc.membre, ...(choc.autre && { autre: choc.autre }) }] : []))
  return { ...coup(partition.nom, 'main', [partition.arrive + partition.duree, 2], [1, 1.2], [0, 1], recule('secousse', 0)), avant: donnes }
}

/** Les deux se placent, et l'horloge part. */
export function preparer(jeu: Jeu, partition: Partition, lui: Mannequin, miroir: boolean): Scene {
  const { corps, pouvoirs: { reglages } } = jeu
  const { x, y, z } = lui
  const [ex, ez] = [x - corps.x, z - corps.z]
  const loin = Math.hypot(ex, ez)
  const [dx, dz] = loin > 0.05 ? [ex / loin, ez / loin] : [Math.sin(corps.cap), Math.cos(corps.cap)]
  const [arrivee] = partition.moi.sol[0]![1]
  const elan = Math.max(partition.arrive, Math.abs(loin + arrivee!) / reglages.combat.elan)
  return {
    ...{ partition, lui, miroir, geste: sonCoup(partition), temps: -elan, elan, x, y, z, dx, dz },
    depart: { x: corps.x, y: corps.y, z: corps.z, cap: corps.cap, capDeLui: lui.cap },
    ...{ chocs: 0, eclats: 0, ralentis: 0, rang: -1, arret: 0, achevee: false },
    tasse: placeEnHaut(jeu, partition, lui),
    devant: placeDevant(jeu, partition, lui, dx, dz),
  }
}

/** Un coup de grâce : une scène réglée à deux. Rien ne l'arrête jusqu'au choc qui l'achève ; ensuite, elle en sort comme elle veut. */
export const finisher: Mouvement = {
  nom: 'finisher',
  tient: true,
  coupe: true,
  intouchable: true,

  peutCommencer: () => false,

  commencer(jeu) {
    const { pouvoirs, pouvoirs: { combat } } = jeu
    pouvoirs.neRienCharger()
    pouvoirs.elan = pouvoirs.frappe = null
    pouvoirs.propulsionDemandee = 0
    combat.demande = 0
    combat.recommencer()
    combat.jauge.scene!.lui.vise = true
    jeu.verrou = 0
    jouer(combat.jauge.scene!)
  },

  finir(jeu) {
    const { terrain, pouvoirs: { combat, reglages } } = jeu
    const { scene } = combat.jauge
    if (!scene) return
    scene.lui.vise = false
    // Le vide l'a prise au milieu : elle le lâche.
    if (scene.lui.etat === 'scène') scene.lui.poser(terrain, reglages.combat.suspension)
    combat.jauge.ranger(jeu)
  },

  avancer(jeu, dt) {
    const { corps, ordres, reglages: { course }, pouvoirs: { combat } } = jeu
    const scene = combat.jauge.scene!
    const { partition } = scene
    scene.temps += scene.arret > 0 ? dt * S_ENFONCE : dt
    scene.arret -= dt
    placer(jeu, scene, dt)
    if (!scene.achevee) jouer(scene)
    balayer(jeu, scene)
    exploser(jeu, scene)
    const [quand, ralenti] = partition.ralentis?.[scene.ralentis] ?? [Infinity, null]
    if (ralenti && scene.temps >= quand) {
      scene.ralentis++
      jeu.signaler({ nom: 'ralenti', ...ralenti })
    }
    const choc = partition.chocs[scene.chocs]
    if (choc && scene.temps >= choc.quand) toucher(jeu, scene, choc)
    if (!scene.achevee) return null
    if (combat.demande > 0) return 'coup'
    if (jeu.sautDemande > 0 && jeu.appuiNeuf && corps.auSol) return 'saut'
    if (scene.temps < partition.duree && (scene.temps < partition.libre || ordres.force === 0)) return null
    if (!corps.auSol) return 'chute'
    if (ordres.force > 0) corps.filer(Math.atan2(ordres.x, ordres.z), course.croisiere * REPART * ordres.force)
    return 'course'
  },
}

/** Tous les deux à leur place. Celui qui tourne autour de l'autre passe en second. */
function placer(jeu: Jeu, scene: Scene, dt: number): void {
  const { corps, terrain } = jeu
  const { temps, elan, depart, tasse, lui, partition } = scene
  const { haut, cap } = partition.moi
  const ici = ouEst(jeu, scene, 'moi')
  const enHaut = (haut ? lire(haut, temps)[0]! : 0) * tasse
  // Au bord du vide, elle reste où elle est.
  const sol = ici?.sol ?? terrain.sol(corps.x, corps.z, RAYON_PIEDS, scene.y + MARCHE)
  let [x, y, z] = [ici?.x ?? corps.x, (sol?.hauteur ?? scene.y) + enHaut, ici?.z ?? corps.z]
  corps.cap = capDe(scene, cap, 0)
  if (temps < 0) {
    const part = palier(-elan, 0, temps)
    ;[x, y, z] = [melanger(depart.x, x, part), melanger(depart.y, y, part), melanger(depart.z, z, part)]
    corps.cap = depart.cap + angleCourt(corps.cap - depart.cap) * palier(-elan, -elan * 0.5, temps)
  }
  corps.porter(x, y, z, dt)
  corps.sortirDesMurs(terrain)
  if (enHaut > AU_RAS || !sol || temps < 0) corps.quitterLeSol()
  else corps.prendrePied(sol)
  jeu.sommet = corps.y
  jeu.tempsEnLAir = 0
  if (scene.achevee) return
  const la = ouEst(jeu, scene, 'lui')
  const { lui: role } = partition
  const [penche, roulis] = role.bascule ? lire(role.bascule, temps) : [0, 0]
  lui.x = la?.x ?? lui.x
  lui.z = la?.z ?? lui.z
  lui.y = (la?.sol.hauteur ?? scene.y) + (role.haut ? lire(role.haut, temps)[0]! : 0) * tasse
  lui.cap = capDe(scene, role.cap, 180)
  if (temps < 0) lui.cap = depart.capDeLui + angleCourt(lui.cap - depart.capDeLui) * palier(-elan, -elan * 0.3, temps)
  lui.penche = enRadians(penche!)
  lui.roulis = enRadians(roulis!) * (scene.miroir ? -1 : 1)
}

/** Son geste à lui. Tant qu'elle ne l'a pas touché, il l'attend en garde. */
function jouer(scene: Scene): void {
  const { temps, lui, partition, miroir } = scene
  if (temps < 0) return lui.jouer('Garde', 0, false)
  const { rang, nom, place } = sonGeste(partition, temps)
  const deCote = nom.startsWith('Encaisse')
  lui.jouer(deCote && miroir ? (nom.endsWith(MIROIR) ? nom.slice(0, -MIROIR.length) : nom + MIROIR) : nom, place, rang !== scene.rang)
  scene.rang = rang
}

/** Ses explosions partent à leur moment, devant elle. À bout portant, là où l'autre s'en va. */
function exploser(jeu: Jeu, scene: Scene): void {
  const { partition: { eclats }, miroir, lui, y } = scene
  for (let un = eclats[scene.eclats]; un && scene.temps >= un.quand; un = eclats[++scene.eclats]) {
    const { genre, mains, pied, force } = un
    const cap = genre === 'canon' ? ilSEnVa(scene) : jeu.corps.cap
    signalerUnSouffle(jeu, genre, { dx: Math.sin(cap), dz: Math.cos(cap), aGauche: miroir }, { mains: lesMains(mains, miroir), ...(pied && { pied }), ...(genre === 'cratère' && { ou: { x: lui.x, y, z: lui.z } }), ...(force !== undefined && { force }) })
  }
}

/** Le sens dans lequel le dernier choc l'envoie, dans la ville. */
const ilSEnVa = ({ dx, dz, miroir, partition: { fin: { sens = 0 } } }: Scene): number => Math.atan2(dx, dz) + enRadians(sens) * (miroir ? -1 : 1)

function toucher(jeu: Jeu, scene: Scene, { membre, autre, ciel, poids, arret, hauteur = POITRINE, souffle }: Contact): void {
  const { corps, terrain, adversaires, pouvoirs: { combat, reglages } } = jeu
  const { lui, partition, miroir, geste } = scene
  const dernier = ++scene.chocs === partition.chocs.length
  scene.arret = (arret * reglages.combat.arret) / 100
  combat.depuisTouche = 0
  const [ex, ez] = [lui.x - corps.x, lui.z - corps.z]
  const loin = Math.hypot(ex, ez)
  const [dx, dz] = loin > 0.3 ? [ex / loin, ez / loin] : [scene.dx, scene.dz]
  if (membre) jeu.signaler({ nom: 'touché', coup: { ...geste, poids }, aGauche: autre ? !miroir : miroir, pare: false, leger: false, x: lui.x, y: lui.y + hauteur, z: lui.z, dx, dz })
  else if (ciel) jeu.signaler({ nom: 'explosion', genre: 'bouquet', ou: { x: lui.x, y: lui.y, z: lui.z }, dx: 0, dy: 1, dz: 0, force: 1, tour: 0 })
  else jeu.signaler({ nom: 'mannequin écrasé', x: lui.x, y: lui.y, z: lui.z, cap: lui.cap, mur: false, choc: 26 * poids, sonne: false })
  if (souffle) emporter(jeu, lui, souffle.rayon, souffle.effet, scene.arret)
  if (!dernier) {
    lui.arret = scene.arret
    return
  }
  const { effet, boulet } = partition.fin
  const vers = ilSEnVa(scene)
  // Elle finit armée de l'autre côté.
  combat.aGauche = !miroir
  lui.vise = false
  lui.y = Math.max(lui.y, terrain.sol(lui.x, lui.z, RAYON_PIEDS, scene.y + MARCHE)?.hauteur ?? lui.y)
  lui.condamner()
  lui.recevoir(effet, Math.sin(vers), Math.cos(vers), scene.arret, 0)
  if (boulet && lui.etat === 'projeté') lui.lance = lui.jete = true
  jeu.rendreLesSauts()
  adversaires.achever(jeu, lui, scene.arret)
  combat.jauge.finir(jeu)
}

/** Tous ceux qui sont debout autour de lui partent avec. */
function emporter(jeu: Jeu, lui: Mannequin, rayon: number, effet: Effet, arret: number): void {
  for (const autre of jeu.adversaires.mannequins) {
    const [ex, ez] = [autre.x - lui.x, autre.z - lui.z]
    const loin = Math.hypot(ex, ez) || 1
    if (autre === lui || !autre.surSesPieds || loin > rayon || Math.abs(autre.y - jeu.corps.y) > 3.5) continue
    jeter(jeu, autre, effet, ex / loin, ez / loin, arret)
  }
}

/** Ceux que l'un des deux croise volent de côté. Quand elle le fait tourner, il les emporte dans son sens, et loin d'elle. */
function balayer(jeu: Jeu, { partition: { balaie: [de, a] = [Infinity, 0], lui: { autour } }, temps, lui, miroir, dx, dz }: Scene): void {
  if (temps < de || temps > a) return
  const { corps, adversaires } = jeu
  for (const autre of adversaires.mannequins) {
    if (autre === lui || !autre.surSesPieds) continue
    const qui = [corps, lui].find(({ x, y, z }) => Math.hypot(autre.x - x, autre.z - z) < SUR_LEUR_ROUTE && Math.abs(autre.y - y) < 1.5)
    if (!qui) continue
    if (couvre(autour, temps)) {
      const [rx, rz] = [autre.x - corps.x, autre.z - corps.z]
      const [loin, sens] = [Math.hypot(rx, rz) || 1, miroir ? -EN_TOURNANT[1] : EN_TOURNANT[1]]
      jeter(jeu, autre, BALAYE, (rx * EN_TOURNANT[0] + rz * sens) / loin, (rz * EN_TOURNANT[0] - rx * sens) / loin, 0)
      continue
    }
    const [ex, ez] = [autre.x - qui.x, autre.z - qui.z]
    const cote = borner(ex * dz - ez * dx, -1, 1) < 0 ? -0.9 : 0.9
    jeter(jeu, autre, BALAYE, dz * cote + dx * 0.44, dz * 0.44 - dx * cote, 0)
  }
}

function jeter(jeu: Jeu, autre: Mannequin, effet: Effet, dx: number, dz: number, arret: number): void {
  autre.recevoir(effet, dx, dz, arret, jeu.pouvoirs.reglages.combat.suspension)
  jeu.signaler({ nom: 'mannequin heurté', x: autre.x, y: autre.y + POITRINE, z: autre.z, dx, dz })
}
