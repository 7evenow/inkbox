import { suivreLeSol } from '../../../simulation/mouvements/au-sol'
import { bond } from './combat/bond'
import { TRIANGLES } from './combat/coups-de-boxe'
import { type Danse, debout, TIRS_PAR_COMBO, type TirDanse } from './combat/danses'
import { versUnBord } from './elan'
import { esquiveLibre, veutEsquiver } from './esquive-libre'
import type { Jeu, Mouvement } from './jeu'
import { propulsion } from './propulsion'
import { tirer, viser } from './tirs'

/** Plus vite que ça, en m/s, ou s'il pousse, elle tire sans s'arrêter. Seul le dernier l'arrête. */
const [A_L_ARRET, POUSSE] = [1.5, 0.2]
/** Son tir est fini : il a déjà eu le temps de vivre, elle n'attend le suivant que ce temps-là, pour ne jamais se figer. En secondes. */
const ATTEND = 0.03
/** Elle commençait à se remettre debout : un appui dans ce temps-là la relance quand même dans la suite. En secondes. */
const SE_RAVISE = 0.16
/** Et si c'est pour charger, ce temps-ci : il faut d'abord savoir qu'il garde la touche. En secondes. */
const SE_RAVISE_POUR_CHARGER = 0.24
/** Triangle qui conclut a touché : le premier tir part dès ce temps-là, pour cueillir l'autre en vol. En secondes. */
const APRES_LE_COUP = 0.03
/** Le dernier tir la laisse repartir à cette part de son geste, et la sortie à celle-là. */
const [FIN_LIBRE, SORTIE_LIBRE] = [0.74, 0.55]
/** Sa vitesse s'éteint à cette vivacité, et elle se tourne tant de fois plus vite que d'ordinaire. */
const [SE_PLANTE, PIVOT] = [16, 1.8]
/** Elle ne recule que s'il y a du sol à cette distance derrière elle, en mètres. */
const DU_SOL = 1
/** Il pousse ailleurs : elle repart à cette part de sa vitesse de croisière. */
const REPART = 0.75
const RELANCES: readonly Mouvement[] = [bond, versUnBord, propulsion]

/** Le tir qu'elle danse. */
export interface Pas {
  readonly danse: Danse
  readonly tir: TirDanse
  readonly rang: number
  /** Il part de l'image exacte où finit celui d'avant. */
  readonly lie: boolean
  /** Où en est son geste, de 0 à 1, et le temps depuis qu'il est fini. */
  place: number
  finiDepuis: number
  parti: boolean
  /** Combien de ses petites explosions sont parties. */
  lances: number
  /** Elle se remet sur ses pieds. */
  sort: boolean
}

/** Un appui bref, au sol : un tir de son combo. En courant, il part sans l'arrêter (voir `Tirs`), sauf le dernier. */
export function peutDanser({ corps, ordres, mouvement, pouvoirs: { tirs, combat, reglages } }: Jeu): boolean {
  if (!tirs.gratuite || reglages.combat.boxe <= 0 || !corps.auSol) return false
  if (mouvement === danse.nom) return true
  if (mouvement === 'coup') {
    const { frappe } = combat
    return frappe !== null && frappe.touche && frappe.arret <= 0 && TRIANGLES.includes(frappe.coup) && (frappe.place - frappe.coup.touche) * frappe.coup.duree >= APRES_LE_COUP
  }
  return tirs.rang === TIRS_PAR_COMBO - 1 || (ordres.force < POUSSE && corps.vitesse < A_L_ARRET)
}

/** Triangle, encore et encore : elle danse sur ses explosions. Chaque tir part de là où finit celui d'avant. */
export const danse: Mouvement = {
  nom: 'danse',
  tient: true,

  peutCommencer: (jeu) => jeu.pouvoirs.tirs.unAppui && (jeu.mouvement === 'coup' || !jeu.tient) && peutDanser(jeu) && jeu.corps.peutSeRelever(jeu.terrain),

  commencer(jeu) {
    const { pouvoirs, pouvoirs: { tirs } } = jeu
    pouvoirs.neRienCharger()
    pouvoirs.elan = pouvoirs.frappe = null
    jeu.verrou = 0
    tirs.jet = tirs.sortDe = null
    partir(jeu)
  },

  finir({ pouvoirs: { tirs } }) {
    tirs.pas = null
  },

  avancer(jeu, dt) {
    const { corps, ordres, pouvoirs: { combat, tirs }, adversaires: { menace } } = jeu
    const pas = tirs.pas!
    const { tir } = pas
    if (combat.contrera) return 'coup'
    if (combat.seCouvre && menace.attaquant) return 'garde'
    if (veutEsquiver(jeu)) return esquiveLibre.nom
    if (jeu.sautDemande > 0 && jeu.appuiNeuf) return 'saut'
    const relance = pas.parti ? RELANCES.find((mouvement) => mouvement.peutCommencer(jeu)) : undefined
    if (relance) return relance.nom

    const avant = pas.place
    pas.place = Math.min(1, avant + dt / (pas.sort ? tir.sortie!.duree : tir.duree))
    if (!pas.sort) danser(jeu, pas)
    if (!pas.parti) seTourner(jeu, dt)
    const reste = Math.exp(-SE_PLANTE * dt)
    corps.vx *= reste
    corps.vz *= reste
    if (!pas.sort && tir.recule > 0) reculer(jeu, (tir.recule * (pas.place - avant)) / dt)
    const tombe = suivreLeSol(jeu, dt)
    if (tombe) return tombe

    const dernier = pas.rang === TIRS_PAR_COMBO - 1
    const surPied = pas.sort || tir.sortie === null
    if (seRavise(pas, SE_RAVISE_POUR_CHARGER) && tirer.peutCommencer(jeu)) return charger(jeu, pas)
    if (seRavise(pas) && tirs.unAppui) {
      partir(jeu)
      return null
    }
    const finit = pas.place >= (pas.sort ? SORTIE_LIBRE : dernier ? FIN_LIBRE : 1)
    if (!finit) return null
    if (tirs.unAppui) {
      partir(jeu)
      return null
    }
    if (tirer.peutCommencer(jeu)) return charger(jeu, pas.sort || dernier ? null : pas)
    // Il tient la touche : on ne sait pas encore s'il charge.
    if (tirs.attente === null) pas.finiDepuis += dt
    else if (surPied) return null
    if (surPied && ordres.force > 0) {
      corps.filer(Math.atan2(ordres.x, ordres.z), jeu.reglages.course.croisiere * REPART * ordres.force)
      return 'course'
    }
    if (!pas.sort && !dernier && pas.finiDepuis < ATTEND && !tirs.veutViser) return null
    if (!surPied) {
      Object.assign(pas, { sort: true, place: 0 })
      return null
    }
    return pas.place >= 1 ? 'course' : null
  },
}

const seRavise = ({ sort, place, tir }: Pas, avant = SE_RAVISE): boolean => sort && place * tir.sortie!.duree < avant

/** Triangle gardé : elle charge depuis la pose où elle est, sans repasser par sa garde. */
function charger(jeu: Jeu, pas: Pas | null): string {
  jeu.pouvoirs.tirs.sortDe = pas
  return tirer.nom
}

/** Le tir suivant. Elle n'est plus dans l'élan du dernier : il en faut un qui parte debout. */
function partir(jeu: Jeu): void {
  const { pouvoirs: { tirs, reglages } } = jeu
  const { rang, pas } = tirs
  tirs.attente = null
  const suit = pas !== null && rang === pas.rang + 1 && (!pas.sort || seRavise(pas))
  const garde = tirs.combo !== null && rang > 0 && (suit || debout(tirs.combo, rang))
  const danse = garde ? tirs.combo! : tirs.choix.tirer(rang, reglages.combat.lequelTir)
  tirs.combo = danse
  tirs.pas = { danse, tir: danse[rang]!, rang, lie: suit && !pas.sort, place: 0, finiDepuis: 0, parti: false, lances: 0, sort: false }
  jeu.pouvoirs.combat.cible.retenir(viser(jeu).cible)
}

/** Ses petites explosions la lancent, puis le tir part. */
function danser(jeu: Jeu, pas: Pas): void {
  const { tir, rang } = pas
  for (let un = tir.lances[pas.lances]; un && pas.place >= un.a; un = tir.lances[++pas.lances]) jeu.signaler({ nom: 'petite explosion', ou: un.ou, taille: rang === TIRS_PAR_COMBO - 1 ? 0.45 : 0.32 })
  if (pas.parti || pas.place < tir.touche) return
  pas.parti = true
  jeu.pouvoirs.tirs.lancer(jeu, null, tir)
}

function seTourner(jeu: Jeu, dt: number): void {
  const { corps } = jeu
  const { cible, dx, dz } = viser(jeu)
  jeu.tournerVers(cible ? cible.x - corps.x : dx, cible ? cible.z - corps.z : dz, dt * PIVOT)
}

/** Sa vitesse, en m/s. Au bord du vide, elle reste sur place. */
function reculer({ corps, terrain }: Jeu, vite: number): void {
  const [dx, dz] = [Math.sin(corps.cap), Math.cos(corps.cap)]
  const sol = terrain.sol(corps.x - dx * DU_SOL, corps.z - dz * DU_SOL, 0, corps.y + 0.3)
  const la = sol !== null && sol.hauteur >= corps.y - 0.4
  corps.vx = la ? -dx * vite : 0
  corps.vz = la ? -dz * vite : 0
}
