import { melanger, palier } from '../../../commun/maths'
import { type ChocAVoir, chocAVoir } from '../../../affichage/encaisses'
import { Vue } from '../../../affichage/vue'
import { type Bord, chercherUnBord } from '../simulation/bord'
import type { Renvoi } from '../simulation/renvois'
import type { Frappe } from '../simulation/combat/combat'
import type { Coup } from '../simulation/combat/coups'
import type { GesteDEsquive } from '../simulation/combat/gestes-d-esquive'
import { AVANCE, ENCAISSE } from '../simulation/combat/garde'
import { couvre, lesMains, sonMoment } from '../simulation/combat/partition'
import type { Scene } from '../simulation/combat/scene'
import { type Lache, lequelDe, montee, type PouvoirL1 } from '../simulation/combat/pouvoirs-l1'
import { tempsDeChute } from '../../../simulation/mouvements/en-lair'
import { GESTE, type Projectile, SE_REMET } from '../simulation/tirs'
import type { Prise } from '../simulation/voiture'
import { type Eclipse, S_CLAQUE } from '../simulation/eclipse'
import type { Jeu } from '../simulation/jeu'
import { frappeDuPied } from '../simulation/super-saut'

/** Elle tend ses paumes entre ces deux moments avant le bord, l'explosion part en le touchant, et elle les baisse entre ces deux-là, après. En secondes. */
const [TEND_SES_PAUMES, LES_BAISSE] = [[0.22, 0.08], [0.34, 0.18]] as const

/** Tant qu'elle charge, son geste s'enroule jusque-là, de plus en plus lentement, en ce temps-là, en secondes de jeu : il ne s'arrête jamais. Lâché, il claque jusqu'au bout. */
const [S_ENROULE, EN] = [0.68, 0.075]
function placeDuGeste({ phase, temps, lachee }: Eclipse): number {
  if (phase === 'file') return 1
  const enroule = S_ENROULE * (1 - Math.exp(-(lachee ?? temps) / EN))
  return lachee === null ? enroule : melanger(enroule, 1, Math.min(1, (temps - lachee) / S_CLAQUE))
}

/** Elle garde les poings levés ce temps-là après un coup, en secondes, et tant qu'on lui en veut. */
const EN_GARDE = 2.2

/** Ce que l'image montre d'un coup de grâce. */
interface SceneAVoir {
  /** Son horloge, en secondes, et le sol où il a commencé. */
  readonly temps: number
  readonly y: number
  readonly lui: Readonly<Record<'x' | 'y' | 'z', number>>
  /** Tout revient dans ces mains-là, 1 la gauche et -1 la droite : à quel point, de 0 à 1. */
  readonly amasse: number
  readonly mains: readonly number[]
  /** Ses mains laissent un ruban de lumière. */
  readonly rubans: boolean
  /** Elle plonge en vrille : où elle en est, de 0 à 1. */
  readonly vrille: number
  /** Elle le fait tourner autour d'elle, à bout de bras. */
  readonly fronde: boolean
  /** Il monte dans le ciel comme une fusée. */
  readonly fusee: boolean
  readonly miroir: boolean
}

function aVoir({ temps, y, lui, miroir, partition: { amasse, rubans, vrille, fusee, lui: role } }: Scene): SceneAVoir {
  const entre = ([de, a]: readonly [number, number]): number => (temps >= de && temps < a ? (temps - de) / (a - de) : 0)
  return { temps, y, lui, amasse: amasse ? entre([amasse.de, amasse.a]) : 0, mains: lesMains(amasse?.mains, miroir), rubans: rubans !== undefined && entre(rubans) > 0, vrille: vrille ? entre(vrille) : 0, fronde: couvre(role.autour, temps), fusee: fusee !== undefined && entre(fusee) > 0, miroir }
}

/** Ce que l'image montre d'elle, en plus de ce qu'elle montre de tous. */
export class VueDuDeuxieme extends Vue {
  /** De 0 à 1 : la force de son super saut, tant qu'Espace est gardé au sol. */
  arme = 0
  /** Son appel avant un saut sur place : depuis l’appui, et depuis le lâcher, en secondes. Null : aucun. */
  appel: { depuis: number; lache: number } | null = null
  /** En charge, elle repart dans l'autre sens : elle glisse encore. */
  derape = false
  /** Un pied posé sur le mur : où elle en est, de 0 à 1. Null : elle ne s'y appuie pas. */
  appuyee: number | null = null
  /** Elle s'éclipse : elle s'arme, où en est son geste et ce qu'elle a chargé, de 0 à 1, ou elle file, et personne ne la voit. */
  eclipse: { readonly phase: Eclipse['phase']; readonly place: number; readonly charge: number } | null = null
  /** Ce qui lui reste de vol, de 0 à 1. Et si ses mains la poussent en ce moment. */
  vol = 0
  portee = false
  /** Le bord où l'enverrait sa propulsion, ou celui où elle vole. `duree` et `reste` : le temps de ce vol, et ce qu'il en reste, ou null si elle n'est pas partie. `relance` : une autre explosion l'attend au bout, et la fera tourner de tant, en radians. */
  vise: Bord | null = null
  duree: number | null = null
  reste: number | null = null
  /** Le dernier bord qu'elle a touché. */
  bordTouche: Bord | null = null
  /** Une explosion la tient avant de la jeter : où elle en est, de 0 à 1. Null : aucune. */
  frappe: number | null = null
  /** Dans combien de temps elle touchera ce qu'il y a sous elle, même si elle monte encore, en secondes. */
  retombeDans = Infinity
  /** Une explosion ou son vol l'a lancée : son élan la porte encore. */
  emportee = false
  /** Le joueur règle sa chute : à quel point elle pique, et se retient de ses paumes, de 0 à 1. Null : elle ne tombe pas ainsi. */
  chute: { readonly pique: number; readonly freine: number; readonly debout: boolean } | null = null
  /** Son vol lâché en montant finit par un salto : c'est réglé ainsi. */
  faitUnSalto = true
  /** Sa montée, son sommet et sa chute sont calculés : c'est réglé ainsi. */
  airCalcule = true
  /** Au ras du sol, elle lâche son saut chargé : où en est son coup de pied, de 0 à 1. */
  coupDePied = 0
  /** Espace est tombé au bon moment : elle en repartira. */
  retenu = false
  /** Ce qu'il reste avant le bord, en part de la fenêtre du renvoi : elle s'ouvre à 1. Null : aucun bord ne l'attend. */
  avantLeRenvoi: number | null = null
  /** Sans Espace, elle tend ses paumes devant elle pour se freiner au bord, de 0 à 1. */
  seFreine = 0
  /** Comment elle se renvoie du bord, et vers où. Null tant qu'elle ne s'y prépare pas. */
  seRenvoie: Renvoi | null = null
  repart = 0
  /** De 0 à 1 : sa propulsion est prête à 1. Et ce qu'il lui reste d'explosions sans cible. */
  recharge = 1
  boosts = 0
  /** Le coup qu'elle donne, de quel côté, où en est son geste, de 0 à 1, et où est celui qu'il vise. Null : aucun. */
  coup: { readonly geste: Coup; readonly aGauche: boolean; readonly place: number; readonly touche: boolean; readonly lui: Readonly<Record<'x' | 'z', number>> | null } | null = null
  /** Son pouvoir de L1 : lequel, à quel point il est monté, de 0 à 1, et ce qu'elle a lâché, tant que ça file. Null : aucun. */
  pouvoir: { readonly lequel: PouvoirL1; readonly monte: number; readonly claque: boolean; readonly place: number; readonly lache: Readonly<Lache> | null } | null = null
  /** Son coup de grâce. Son geste est dans `coup`. Null : aucun. */
  scene: SceneAVoir | null = null
  /** Celui qu'elle finit, ou vient de finir : son rang parmi les mannequins. -1 : personne. */
  victime = -1
  /** Son bond vers quelqu'un, et le coup qu'elle prend : où elle en est, de 0 à 1. Null : non. */
  bond: { readonly place: number; readonly aGauche: boolean } | null = null
  /** Ce qu'elle montre du coup qu'elle encaisse. Null : aucun. */
  choc: ChocAVoir | null = null
  /** Ses explosions à distance en route. La petite qu'elle jette : où en est son geste, de 0 à 1, et de quelle main. La grosse qu'elle charge : de 0 à 1, puis depuis combien elle l'a lâchée, de 0 à 1, ou null. */
  tirs: readonly Projectile[] = []
  jet: { readonly place: number; readonly aGauche: boolean } | null = null
  visee: { readonly charge: number; readonly lachee: number | null; /** Elle la charge en tournant, et c'est ce pied qui tirera : 1 le gauche, -1 le droit. Null : sa main droite. */ readonly pied: number | null } | null = null
  /** Sa grande vrille : vers quel côté, et où en est son geste, de 0 à 1. Null : elle n'en fait pas. */
  vrille: { readonly aDroite: boolean; readonly place: number } | null = null
  /** Elle retourne un bras de boss : depuis quand, et s'il est à sa gauche. La main qui le tient, c'est celle de ce côté. */
  retour: { readonly age: number; readonly aGauche: boolean } | null = null
  /** Elle renvoie une voiture à un boss : depuis quand. Null : non. */
  renvoi: { readonly age: number } | null = null
  /** Son esquive, vers quel côté, où en est son geste, de 0 à 1, et celui qu'elle évite, s'il y en a un. `demiTour` : voir `Esquive`. Null : elle n'esquive pas. */
  esquive: { readonly geste: GesteDEsquive; readonly aDroite: boolean; readonly place: number; readonly parfaite: boolean; readonly demiTour: number | null; readonly lui: Readonly<Record<'x' | 'z', number>> | null } | null = null
  /** Elle arrête une voiture : laquelle, quel geste, et où il en est, de 0 à 1. */
  prise: { readonly geste: string; readonly place: number; readonly voiture: Readonly<Record<'x' | 'z', number>> } | null = null
  /** Elle se couvre : où en est son pas, de 0 à 1, à quel point elle avance, et le coup qu'elle arrête, de 0 à 1, ou null. Et de quel côté il vient. Null : elle ne se couvre pas. */
  garde: { readonly pas: number; readonly avance: number; readonly choc: number | null; readonly aGauche: boolean } | null = null
  /** Le tir qu'elle danse, ou ce qui la remet sur ses pieds. `tire` : c'est le pied qui tire, au bout de sa charge. `dOu` : 1 il part de sa main gauche, -1 de la droite, 0 d'ailleurs. */
  danse: { readonly nom: string; readonly lie: boolean; readonly place: number; readonly temps: number; readonly dOu: number; readonly tire: boolean } | null = null
  /** Elle se bat, ou vient de le faire : à l'arrêt, elle garde les poings levés. */
  enGarde = false
  /** Elle se bat avec son nouveau combo, à l'essai : elle en a aussi la garde. */
  boxe = false

  override placer(jeu: Jeu, part: number): void {
    super.placer(jeu, part)
    const { pouvoirs } = jeu
    const { charge, vol } = pouvoirs.reglages
    this.arme = pouvoirs.charge
    this.appel = pouvoirs.appel
    this.derape = pouvoirs.derape
    this.appuyee = jeu.mouvement === 'charge murale' && pouvoirs.appui > 0 ? 1 - pouvoirs.appui / charge.appui : null
    const { elan, frappe } = pouvoirs
    this.vise = elan?.bord ?? (jeu.mouvement === 'rebond' ? null : chercherUnBord(jeu))
    this.duree = elan && elan.duree
    this.reste = elan && elan.reste
    this.bordTouche = pouvoirs.bordTouche
    this.frappe = frappe && frappe.duree > 0 ? Math.min(1, 1 - frappe.reste / frappe.duree) : null
    this.retenu = elan?.pret === true
    this.avantLeRenvoi = elan && elan.reste / elan.fenetre
    this.seRenvoie = pouvoirs.renvoi
    const versUnBord = elan !== null && !elan.pret && elan.bord.genre === 'bord'
    const vientDeFreiner = pouvoirs.bordTouche?.genre === 'bord' && (jeu.mouvement === 'envol' || jeu.mouvement === 'chute')
    this.seFreine = versUnBord ? palier(...TEND_SES_PAUMES, elan.reste) : vientDeFreiner ? palier(...LES_BAISSE, pouvoirs.depuisLeBord) : 0
    this.repart = jeu.mouvement === 'vers un bord' ? (jeu.ordres.force > 0 ? Math.atan2(jeu.ordres.x, jeu.ordres.z) : jeu.corps.cap) : pouvoirs.repart
    this.recharge = elan ? 1 : pouvoirs.recharge
    this.boosts = pouvoirs.boosts
    this.portee = pouvoirs.portee
    const { eclipse } = pouvoirs.speciaux
    this.eclipse = eclipse && { phase: eclipse.phase, place: placeDuGeste(eclipse), charge: eclipse.charge }
    this.prise = pouvoirs.prise && saPrise(pouvoirs.prise)
    const { combat, bond } = pouvoirs
    const { jauge: { scene } } = combat
    this.scene = scene && aVoir(scene)
    if (scene) this.victime = jeu.adversaires.mannequins.indexOf(scene.lui)
    if (scene) this.coup = { geste: scene.geste, aGauche: scene.miroir, place: sonMoment(scene.partition, scene.temps < 0 ? -scene.partition.arrive * (scene.temps / -scene.elan) : scene.temps), touche: scene.temps >= 0, lui: scene.lui }
    else this.coup = combat.frappe && { geste: combat.frappe.coup, aGauche: combat.frappe.aGauche, place: saPlace(combat.frappe), touche: combat.frappe.touche, lui: combat.frappe.cible }
    const lequel = combat.frappe && lequelDe(combat.frappe.coup)
    this.pouvoir = lequel && { lequel, monte: montee(lequel, combat.frappe!.place), claque: combat.frappe!.touche, place: combat.frappe!.place, lache: pouvoirs.speciaux.lache }
    this.bond = bond && { place: Math.min(1, bond.age / bond.duree), aGauche: bond.aGauche }
    this.choc = jeu.mouvement === 'encaisser' ? chocAVoir(pouvoirs.encaissement, jeu.corps.vy) : null
    const { garde, esquive } = combat
    const { libre } = pouvoirs
    this.esquive = esquive ? { ...esquive } : libre && { geste: libre.geste, aDroite: libre.aDroite, place: libre.place, parfaite: false, demiTour: null, lui: null }
    if (this.esquive?.geste.rase) this.racle = this.auSol
    this.vrille = combat.vrille && { ...combat.vrille }
    this.renvoi = combat.renvoi && { age: combat.renvoi.age }
    this.retour = combat.retour && { age: combat.retour.age, aGauche: combat.retour.aGauche }
    const { visee, volants, jet, main, pas, rang } = pouvoirs.tirs
    this.danse = pas && { nom: pas.sort ? pas.tir.sortie!.nom : pas.tir.nom, lie: pas.sort || pas.lie, place: pas.place, temps: pas.sort ? Infinity : (pas.place - pas.tir.touche) * pas.tir.duree, dOu: pas.sort ? 0 : (MAIN_QUI_TIRE[pas.tir.nom] ?? 0), tire: false }
    const tourne = visee?.danse
    if (tourne) this.danse = { nom: tourne.charge[tourne.etape].nom, lie: tourne.lie || tourne.etape !== 'entree', place: Math.min(1, tourne.place), temps: Infinity, dOu: 0, tire: tourne.etape === 'tir' }
    this.tirs = volants
    this.jet = jet && { place: Math.min(1, jet.age / GESTE), aGauche: main === 1 }
    this.visee = visee && { charge: visee.charge, lachee: visee.lachee === null ? null : Math.min(1, visee.lachee / SE_REMET), pied: tourne ? (tourne.charge.pied === 'piedG' ? 1 : -1) : null }
    this.garde = garde && { pas: garde.pas, avance: Math.min(1, this.vitesse / AVANCE), choc: garde.depuisLeChoc < ENCAISSE ? garde.depuisLeChoc / ENCAISSE : null, aGauche: garde.aGauche }
    this.enGarde = rang > 0 || combat.depuisTouche < EN_GARDE || jeu.adversaires.menace.enCombat(jeu)
    this.boxe = pouvoirs.reglages.combat.boxe > 0
    this.vol = vol.duree > 0 ? Math.max(0, pouvoirs.resteDeVol / vol.duree) : 1
    const sol = this.auSol ? null : jeu.terrain.sol(this.x, this.z, 0.2, this.y + 0.3)
    this.retombeDans = sol ? tempsDeChute(jeu, this.vy, this.y - sol.hauteur) : Infinity
    this.emportee = pouvoirs.emportee
    const { chuteLibre } = pouvoirs
    this.chute = chuteLibre.active ? { pique: chuteLibre.pique, freine: chuteLibre.freine, debout: chuteLibre.redressee } : null
    this.airCalcule = pouvoirs.reglages.elan.pose === 0
    this.coupDePied = frappeDuPied(jeu)
    this.faitUnSalto = pouvoirs.reglages.elan.salto === 0
  }
}

/** Ceux de ses tirs dansés qui partent d'une main. */
const MAIN_QUI_TIRE: Readonly<Record<string, number>> = { 'Danse direct': -1, 'Toupie revers': 1, 'Mains paumes': -1 }

/** Où en est son geste à l'image. De loin, un nouveau coup s'arme pendant qu'elle va sur lui, puis part toujours aussi vite. */
function saPlace({ coup: { boxe, duree, touche }, place, debut, approche, touche: fait }: Frappe): number {
  if (!boxe || fait) return place
  const reste = (approche * (touche - place)) / (touche - debut)
  const part = (touche - boxe.arme) * duree
  return reste <= part ? touche - reste / duree : melanger(debut, boxe.arme, (approche - reste) / (approche - part))
}

/** De quelle part à quelle part de son geste va chaque moment : comme dans `voitures.py`. */
const MOMENTS: Readonly<Record<Prise['phase'], readonly [de: number, a: number]>> = { attend: [0, 0.18], pousse: [0.18, 0.62], arrête: [0.62, 1], vole: [0, 0.24], accroche: [0.24, 0.42], saute: [0.42, 0.82], reçoit: [0.82, 1] }

/** Retenue par derrière, ou frappée sur le flanc : ses gestes à eux. */
const AUTRES: Readonly<Partial<Record<Prise['comment'], Partial<Record<Prise['phase'], readonly [de: number, a: number]>>>>> = {
  arriere: { vole: [0, 0.2], pousse: [0.2, 0.66], arrête: [0.66, 1] },
  flanc: { vole: [0, 0.36], arrête: [0.36, 1] },
}
const GESTES: Readonly<Record<Prise['comment'], string>> = { face: 'Arrete une voiture', moteur: 'Creve le moteur', arriere: 'Retient une voiture', flanc: 'Frappe le flanc' }

function saPrise({ comment, phase, temps, duree, part: avant, vite, voiture }: Prise): NonNullable<VueDuDeuxieme['prise']> {
  const [de, a] = AUTRES[comment]?.[phase] ?? MOMENTS[phase]
  // Elle s'enfonce à mesure que la voiture ralentit.
  const part = phase === 'pousse' ? 1 - voiture.vitesse / Math.max(1, vite) : phase === 'attend' ? avant : temps / duree
  return { geste: GESTES[comment], place: de + (a - de) * Math.min(1, Math.max(0, part)), voiture }
}
