import type { Mannequin } from '../../../../simulation/adversaires/mannequin'
import { MARCHE, RAYON_PIEDS } from '../../../../simulation/corps'
import { suivreLeSol } from '../../../../simulation/mouvements/au-sol'
import { glissade } from '../../../../simulation/mouvements/glissade'
import { borner, melanger, palier } from '../../../../commun/maths'
import { versUnBord } from '../elan'
import type { Jeu, Mouvement } from '../jeu'
import { propulsion } from '../propulsion'
import type { Frappe } from './combat'
import { acheve, effetDe } from './coups'

/** Dans le vide, elle avance quand même d'un pas à chaque coup. En m/s. */
const UN_PAS = 3.2
/** Après avoir touché, elle le suit s'il recule : elle reste collée à lui. En m/s. */
const COLLEE = 3.4
/** Elle se tourne vers lui tant de fois plus vite que d'ordinaire. */
const PIVOT = 1.8
/** Retenue par un mur, elle rattrape son retard au plus tant de fois plus vite. Encore plus loin que ça de lui, en mètres, elle le manque. */
const [RATTRAPE, MANQUE] = [1.6, 0.8]
/** Elle s'élance d'un coup, puis arrive sur lui. */
const S_ELANCE = 0.8
/** Il pousse ailleurs : elle repart à cette part de sa vitesse de croisière. */
const REPART = 0.75
/** Elle esquive en glissant là où il pousse, à cette vitesse, en m/s. */
const ESQUIVE = 8.4
/** Ce qui la relance ailleurs dès que son coup a porté. */
const RELANCES: readonly Mouvement[] = [versUnBord, propulsion]

/** Carré ou triangle : elle se jette sur le plus proche, et le frappe. Chaque coup l'arme de l'autre côté pour le suivant. */
export const coup: Mouvement = {
  nom: 'coup',
  tient: true,
  coupe: true,

  peutCommencer(jeu) {
    const { corps, terrain, pouvoirs: { combat } } = jeu
    if (combat.demande <= 0 || !corps.peutSeRelever(terrain)) return false
    // En l'air, ou emportée, il lui faut quelqu'un à atteindre.
    return combat.viser(jeu) !== null || (corps.auSol && !jeu.tient)
  },

  commencer(jeu) {
    const { corps, adversaires, pouvoirs, pouvoirs: { combat, reglages } } = jeu
    const cible = combat.viser(jeu)
    const choisi = combat.suivant(cible)
    const { dx, dz, loin } = versLui(jeu, cible)
    const chemin = cible ? Math.hypot(Math.max(0, loin - choisi.distance), cible.y - corps.y) : 0
    const approche = Math.max(choisi.duree * choisi.touche, chemin / reglages.combat.elan)
    combat.frappe = { coup: choisi, aGauche: combat.aGauche, cible, dx, dz, place: 0, approche, touche: false, arret: 0 }
    combat.derniere = cible
    combat.aGauche = !combat.aGauche
    combat.demande = 0
    pouvoirs.neRienCharger()
    pouvoirs.elan = pouvoirs.frappe = null
    jeu.verrou = 0
    if (cible) {
      if (!choisi.ouvre && adversaires.menace.seCouvre(jeu, cible)) cible.seCouvrir()
      cible.vise = true
      if (Math.abs(cible.y - corps.y) > MARCHE) corps.quitterLeSol()
    } else corps.filer(Math.atan2(dx, dz), UN_PAS)
    jeu.signaler({ nom: 'coup', coup: choisi, aGauche: combat.frappe.aGauche })
  },

  finir({ pouvoirs: { combat } }) {
    if (combat.frappe?.cible) combat.frappe.cible.vise = false
    combat.frappe = null
  },

  avancer(jeu, dt) {
    const { corps, ordres, pouvoirs: { combat } } = jeu
    const frappe = combat.frappe!
    if (frappe.arret > 0) {
      frappe.arret -= dt
      jeu.garderLeSaut()
      return null
    }
    // Une esquive part toujours, même au milieu d'un coup.
    if (corps.auSol && jeu.glisseDemandee > 0 && ordres.force > 0) {
      corps.filer(Math.atan2(ordres.x, ordres.z), ESQUIVE)
      return glissade.nom
    }
    jeu.tournerVers(frappe.dx, frappe.dz, dt * PIVOT)
    const { coup: geste, cible } = frappe

    if (!frappe.touche) {
      const avant = frappe.place / geste.touche
      frappe.place = Math.min(geste.touche, frappe.place + (geste.touche * dt) / frappe.approche)
      if (cible) foncer(jeu, frappe, cible, avant, dt)
      else {
        const tombe = suivreLeSol(jeu, dt)
        if (tombe) return tombe
      }
      if (frappe.place >= geste.touche - 1e-6) toucher(jeu, frappe)
      return null
    }

    frappe.place = Math.min(1, frappe.place + dt / geste.duree)
    if (jeu.sautDemande > 0 && jeu.appuiNeuf && corps.auSol) return 'saut'
    const relance = RELANCES.find((mouvement) => mouvement.peutCommencer(jeu))
    if (relance) return relance.nom
    const fini = frappe.place >= geste.suite
    if (fini && combat.demande > 0) return 'coup'
    const tombe = suivre(jeu, frappe, dt)
    if (tombe) return tombe
    if (fini && ordres.force > 0) {
      corps.filer(Math.atan2(ordres.x, ordres.z), jeu.reglages.course.croisiere * REPART * ordres.force)
      return 'course'
    }
    return frappe.place >= 1 ? 'course' : null
  },
}

/** Vers lui, ou là où il pousse, ou là où il regarde. */
export function versLui({ corps, ordres }: Jeu, cible: Mannequin | null): { dx: number; dz: number; loin: number } {
  if (cible) {
    const [ex, ez] = [cible.x - corps.x, cible.z - corps.z]
    const loin = Math.hypot(ex, ez)
    if (loin > 0.05) return { dx: ex / loin, dz: ez / loin, loin }
    return { dx: Math.sin(corps.cap), dz: Math.cos(corps.cap), loin }
  }
  const angle = ordres.force > 0.2 ? Math.atan2(ordres.x, ordres.z) : (ordres.regard ?? corps.cap)
  return { dx: Math.sin(angle), dz: Math.cos(angle), loin: 0 }
}

/** Elle arrive sur lui pile quand son coup touche. `avant` : où elle en était de son élan, de 0 à 1. */
function foncer(jeu: Jeu, { coup: { touche, distance }, place, dx, dz }: Frappe, cible: Mannequin, avant: number, dt: number): void {
  const { corps, terrain, pouvoirs: { reglages } } = jeu
  const trajet = (ou: number) => borner(ou, 0, 1) ** S_ELANCE
  const [deja, la] = [trajet(avant), trajet(place / touche)]
  const part = deja < 1 ? (la - deja) / (1 - deja) : 1
  const [butX, butZ] = [cible.x - dx * distance, cible.z - dz * distance]
  const butY = terrain.sol(butX, butZ, RAYON_PIEDS, cible.y + MARCHE)?.hauteur ?? cible.y
  const [ex, ey, ez] = [butX - corps.x, butY - corps.y, butZ - corps.z]
  const pas = Math.min(part, (reglages.combat.elan * RATTRAPE * dt) / (Math.hypot(ex, ey, ez) || 1))
  corps.porter(corps.x + ex * pas, corps.y + ey * pas, corps.z + ez * pas, dt)
  corps.sortirDesMurs(terrain)
  const ici = terrain.sol(corps.x, corps.z, RAYON_PIEDS, corps.y + MARCHE)?.hauteur
  if (ici !== undefined && ici > corps.y) corps.y = ici
}

/** Son coup porte. Il l'encaisse, ou le pare. */
function toucher(jeu: Jeu, frappe: Frappe): void {
  const { corps, terrain, adversaires, pouvoirs: { combat, reglages } } = jeu
  const { coup: geste, dx, dz, aGauche, cible } = frappe
  frappe.touche = true
  if (!cible) return
  corps.filer(Math.atan2(dx, dz), 0)
  corps.vy = 0
  const sol = terrain.sol(corps.x, corps.z, RAYON_PIEDS, corps.y + MARCHE)
  if (sol && sol.hauteur > corps.y - MARCHE) corps.prendrePied(sol)
  jeu.sommet = corps.y
  jeu.tempsEnLAir = 0
  if (!cible.surSesPieds || Math.hypot(cible.x - corps.x, cible.z - corps.z) > geste.distance + MANQUE) {
    cible.vise = false
    frappe.cible = null
    return
  }
  frappe.arret = (geste.arret * reglages.combat.arret) / 100
  combat.depuisTouche = 0
  adversaires.menace.reveiller(jeu)
  const pare = cible.etat === 'couvert'
  if (pare) {
    cible.parer(dx, dz, frappe.arret, geste.ouvre === true)
    combat.recommencer()
  } else cible.recevoir(effetDe(geste, aGauche), dx, dz, frappe.arret, 0)
  const { x, y, z } = cible
  jeu.signaler({ nom: 'touché', coup: geste, aGauche, pare, x, y: y + geste.hauteur, z, dx, dz })
  if (!pare && acheve(geste)) adversaires.achever(jeu, cible, frappe.arret)
}

/** Son geste se finit : elle reste contre lui s'il recule. Sans personne, elle finit son pas. */
function suivre(jeu: Jeu, { cible, coup: geste, place, dx, dz }: Frappe, dt: number): string | null {
  const { corps } = jeu
  const reste = 1 - palier(geste.touche, geste.suite, place)
  let vite = melanger(0, UN_PAS, reste)
  if (cible) {
    const loin = Math.hypot(cible.x - corps.x, cible.z - corps.z)
    vite = cible.surSesPieds ? borner((loin - geste.distance) * 9, 0, COLLEE) : 0
  }
  corps.filer(Math.atan2(dx, dz), vite)
  if (!corps.auSol) return 'chute'
  return suivreLeSol(jeu, dt)
}
