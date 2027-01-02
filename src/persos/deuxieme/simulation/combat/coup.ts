import type { Mannequin } from '../../../../simulation/adversaires/mannequin'
import { MARCHE } from '../../../../simulation/corps'
import { suivreLeSol } from '../../../../simulation/mouvements/au-sol'
import { borner, melanger, palier } from '../../../../commun/maths'
import { versUnBord } from '../elan'
import type { Jeu, Mouvement } from '../jeu'
import { propulsion } from '../propulsion'
import { arrivee, contourner, cotoyer, foncer, seRetourner, versLui } from './approche'
import { effleurer, exploser, heurterLeMur, passeDerriere, toucher } from './choc'
import type { Frappe, Place } from './combat'
import { attendreLeCoup, choisirLeContre, guetter } from './contre'
import type { Coup } from './coups'
import { danse } from '../danse'
import { elancee } from './elance'
import { descend, rester } from './en-l-air'
import { esquiveLibre, veutEsquiver } from '../esquive-libre'
import { garde } from './garde'
import { garderSonElan, surSaLancee } from './lancee'
import { unAutre } from './situation'

/** Dans le vide, elle avance quand même d'un pas à chaque coup. En m/s. */
const UN_PAS = 3.2
/** Après avoir touché, elle le suit s'il recule : elle reste collée à lui. En m/s. */
const COLLEE = 3.4
/** Elle se tourne vers lui tant de fois plus vite que d'ordinaire. */
const PIVOT = 1.8
/** Il pousse ailleurs : elle repart à cette part de sa vitesse de croisière. */
const REPART = 0.75
/** Dans un enchaînement, le coup d'avant a déjà fait cette part de son geste. */
const DEJA_ARMEE = 0.09
/** Lancée, elle freine s'il est tout près, mais jamais jusqu'à s'arrêter : voir `Frappe.lance`. */
const FREINEE = 1.5
/** Tant que la touche est gardée, son coup reste armé, à cette part du chemin vers l'autre : il n'avance plus qu'à cette part de sa vitesse. Lâchée, il part. Gardée encore un peu, il devient lourd. */
const [ARMEE, RETENU] = [0.45, 0.3]
const AVANT_TRIANGLE = 0.08
/** Sur le choc, elle n'est jamais figée : son poids s'enfonce encore dans lui, à cette part de sa vitesse. */
const S_ENFONCE = 0.16
/** Ce qui la relance ailleurs dès que son coup a porté. */
const RELANCES: readonly Mouvement[] = [versUnBord, propulsion]

/** Carré ou triangle : elle se jette sur le plus proche, et le frappe. Sa touche de garde, pile quand un coup arrive : elle l'arrête, et le même geste finit l'autre. Chaque coup l'arme de l'autre côté pour le suivant. */
export const coup: Mouvement = {
  nom: 'coup',
  tient: true,
  coupe: true,

  peutCommencer(jeu) {
    const { corps, terrain, pouvoirs: { combat, tirs } } = jeu
    if (combat.contrera) return true
    // Un tir de sa danse part d'abord.
    if (tirs.pas && !tirs.pas.parti) return false
    if (combat.demande <= 0 || !corps.peutSeRelever(terrain)) return false
    // En l'air, ou emportée, il lui faut quelqu'un à atteindre, ou de quoi tomber.
    return combat.viser(jeu) !== null || (corps.auSol && !jeu.tient) || elancee(jeu) !== null
  },

  commencer(jeu) {
    const { pouvoirs, pouvoirs: { combat } } = jeu
    pouvoirs.neRienCharger()
    pouvoirs.elan = pouvoirs.frappe = null
    jeu.verrou = 0
    combat.demande = 0
    if (combat.contrera) return contrer(jeu)
    pouvoirs.tirs.recommencer()
    const elan = elancee(jeu, jeu.precedent)
    const cible = elan ? elan.lui : combat.viser(jeu)
    if (elan) combat.elancer()
    lancer(jeu, elan ? elan.coup : combat.veutLourd(jeu) ? combat.lourd(jeu, cible) : combat.suivant(jeu, cible), cible, elan?.la)
  },

  finir({ pouvoirs: { combat } }) {
    if (combat.frappe?.cible) combat.frappe.cible.vise = false
    combat.frappe = null
  },

  avancer(jeu, dt) {
    const { corps, adversaires: { menace }, pouvoirs: { combat } } = jeu
    const frappe = combat.frappe!
    // Un coup arrive, et elle l'a vu : elle laisse là le sien.
    if (combat.contrera) return coup.nom
    if (combat.seCouvre && corps.auSol && menace.attaquant) return garde.nom
    if (frappe.arret > 0) {
      frappe.arret -= dt
      frappe.place = Math.min(frappe.coup.suite, frappe.place + (S_ENFONCE * dt) / frappe.coup.duree)
      jeu.garderLeSaut()
      return null
    }
    // Personne à éviter : elle quitte quand même son coup, en esquivant. Sinon, son esquive passe devant d'elle-même.
    if (corps.auSol && veutEsquiver(jeu)) return esquiveLibre.nom
    if (frappe.attend !== null) return attendreLeCoup(jeu, frappe, dt)
    return frappe.touche ? finirSonGeste(jeu, frappe, dt) : allerFrapper(jeu, frappe, dt)
  },
}

/** Son geste arrête d'abord le coup de l'autre. */
function contrer(jeu: Jeu): void {
  const { adversaires, pouvoirs: { combat } } = jeu
  const lui = adversaires.menace.attaquant!
  combat.contrera = false
  lancer(jeu, choisirLeContre(jeu, lui, combat), lui)
  guetter(jeu, combat.frappe!)
}

function allerFrapper(jeu: Jeu, frappe: Frappe, dt: number): string | null {
  const { pouvoirs: { combat } } = jeu
  const { coup: geste, cible, place: avant } = frappe
  const libre = !geste.lourd && !geste.elance && !geste.contre
  if (libre && !geste.puis && combat.veutLourd(jeu)) {
    combat.aGauche = frappe.aGauche
    lancer(jeu, combat.lourd(jeu, cible), cible)
    return null
  }
  // Triangle contre lui, là-haut : rien n'explose avant de savoir s'il est bref ou gardé.
  const attend = combat.surLui && combat.tenu !== null && avant >= AVANT_TRIANGLE
  const retenu = attend ? 0 : libre && combat.tenu !== null && avant / arrivee(geste) >= ARMEE ? RETENU : 1
  frappe.place = Math.min(geste.touche, avant + (retenu * (geste.touche - frappe.debut) * dt) / frappe.approche)
  // Celui qui est dans son dos y reste, jusqu'à ce qu'elle l'ait touché.
  const face = geste.derriere ? -1 : 1
  jeu.tournerVers(frappe.dx * face, frappe.dz * face, dt * PIVOT)
  exploser(jeu, frappe)
  if (geste.elance && frappe.lance === null) garderSonElan(jeu, frappe, dt)
  if (cible && geste.contourne) contourner(jeu, frappe, cible, dt)
  else if (cible && geste.boxe?.tourne) cotoyer(jeu, frappe, cible, avant, dt)
  else if (cible || geste.elance) foncer(jeu, frappe, avant, dt)
  else {
    const tombe = suivreLeSol(jeu, dt)
    if (tombe) return tombe
  }
  heurterLeMur(jeu, frappe)
  if (frappe.place >= geste.touche - 1e-6) toucher(jeu, frappe)
  else effleurer(jeu, frappe)
  return null
}

function finirSonGeste(jeu: Jeu, frappe: Frappe, dt: number): string | null {
  const { corps, ordres, pouvoirs, pouvoirs: { combat } } = jeu
  const { coup: geste } = frappe
  // Tant qu'elle descend sur lui, son geste attend le sol.
  frappe.place = Math.min(descend(jeu, frappe) ? geste.enLAir!.jusquAuSol! - 1e-3 : 1, frappe.place + dt / geste.duree)
  if (geste.derriere || passeDerriere(geste)) seRetourner(jeu, frappe)
  else jeu.tournerVers(frappe.dx, frappe.dz, dt * PIVOT)
  exploser(jeu, frappe)
  if (jeu.sautDemande > 0 && jeu.appuiNeuf) {
    if (corps.auSol) return 'saut'
    if (jeu.sautsEnLAir > 0) return 'second saut'
  }
  // Triangle a conclu : ses tirs prennent la suite, et cueillent l'autre en vol.
  if (danse.peutCommencer(jeu)) return danse.nom
  const relance = RELANCES.find((mouvement) => mouvement.peutCommencer(jeu))
  if (relance) return relance.nom
  const fini = frappe.place >= geste.suite
  const autre = fini && geste.puis && frappe.cible ? unAutre(jeu, frappe.cible) : null
  if (autre) {
    // Le dernier prend le plus gros.
    const reste = geste.puis!.puis && !unAutre(jeu, autre) ? geste.puis!.puis : geste.puis!
    lancer(jeu, reste, autre)
    return null
  }
  if (fini && combat.demande > 0 && coup.peutCommencer(jeu)) return 'coup'
  const suite = geste.enLAir ? rester(jeu, frappe, dt) : geste.elance?.apres ? surSaLancee(jeu, frappe, dt) : suivre(jeu, frappe, dt)
  if (suite) return suite
  if (!corps.auSol) return frappe.place >= 1 || (fini && pouvoirs.gardes.charge) ? 'chute' : null
  if (fini && ordres.force > 0) {
    corps.filer(Math.atan2(ordres.x, ordres.z), jeu.reglages.course.croisiere * REPART * ordres.force)
    return 'course'
  }
  return frappe.place >= 1 ? 'course' : null
}

/** Ce coup part, vers lui, vers cette place au sol, ou devant elle. Le suivant partira de l'autre côté. */
function lancer(jeu: Jeu, choisi: Coup, cible: Mannequin | null, la: Place | null = cible): void {
  const { corps, adversaires, pouvoirs: { combat, reglages } } = jeu
  const { dx, dz, loin } = versLui(jeu, la)
  const aGauche = choisi.boxe ? choisi.boxe.cote === 'G' : combat.aGauche
  const arrive = arrivee(choisi)
  const chemin = la ? Math.hypot(Math.max(0, loin - (choisi.avant?.[0]?.distance ?? choisi.distance)), la.y + (choisi.enLAir?.dessus ?? 0) - corps.y) : 0
  const place = combat.lancee && !choisi.boxe ? DEJA_ARMEE : 0
  const approche = Math.max(choisi.duree * (choisi.touche - place), ((chemin / (choisi.elance?.vitesse ?? reglages.combat.elan)) * (choisi.touche - place)) / (arrive - place))
  combat.aGauche = !aGauche
  if (combat.frappe?.cible) combat.frappe.cible.vise = false
  combat.frappe = {
    ...{ coup: choisi, aGauche, cible, but: la ?? corps, dx, dz, debut: place, place, approche, touche: false, explosions: 0, avant: 0, auMur: false, arret: 0, attend: null },
    ...{ tour: { angle: Math.atan2(-dx, -dz), loin }, elan: { x: corps.vx, y: corps.vy, z: corps.vz } },
    lance: choisi.elance && corps.auSol && chemin > 0 ? borner(((corps.vx * dx + corps.vz * dz) * approche) / chemin, 0, FREINEE) : null,
  }
  combat.cible.retenir(cible)
  if (cible) {
    if (!choisi.ouvre && !choisi.derriere && adversaires.menace.seCouvre(jeu, cible)) cible.seCouvrir()
    cible.vise = !choisi.contourne
    if (choisi.enLAir || Math.abs(cible.y - corps.y) > MARCHE) corps.quitterLeSol()
  } else if (la) corps.quitterLeSol()
  else corps.filer(Math.atan2(dx, dz), UN_PAS)
  jeu.signaler({ nom: 'coup', coup: choisi, aGauche })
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
