import { borner } from '../../../commun/maths'
import { A_DECOUVERT } from '../../../simulation/boss/boss'
import { AVANT_LE_RETOUR, type BrasDeBoss, type CombatDeBoss, type DefinitionDeBoss, type Script } from '../../../simulation/boss/combat'
import { type Danger, estFinie, front } from '../../../simulation/boss/dangers'
import type { Jeu } from '../../../simulation/jeu'
import type { Clone } from '../../../simulation/boss/clone'
import { LEVEE } from '../../../simulation/boss/voiture-lancee'
import { MODELES } from '../../../simulation/rue/modeles'
import { CAGE, CAMIONNETTE, GAREES, SOLIDES_DES_GAREES, TOIT } from '../../../ville/grand-quartier/toit-du-parking'

/**
 * Lui, en boss, sur le toit du parking : « le traître ».
 * Sa première phase reprend là où la scène s'arrête : sa forme d'encre, et sa lame. À la seconde, ses bras deviennent des tentacules.
 * Ces deux-là vident sa barre. Il se relève alors dans sa dernière forme, la barre pleine : la lame d'un bras, un tentacule de l'autre,
 * l'encre qui gagne le toit, et les voitures qu'il jette.
 * Ses grosses attaques s'annoncent au sol, et le laissent à découvert ensuite.
 * Les gestes viennent de son modèle. Les temps, eux, sont les siens : ceux d'un boss, qu'on a le temps de voir venir.
 */

/** Jusqu'à cette distance, il donne ses coups de lame. Au-delà de la seconde, il frappe de loin. En mètres. */
const [PRES, LOIN] = [4.6, 10]
/** Entre deux attaques, il souffle entre ces deux temps, en secondes. */
const SOUFFLE = [0.55, 1.1] as const
/** À découvert, il le reste ce temps-là, en secondes : de quoi le rejoindre et le punir. */
const [OUVERT_DE_LOIN, OUVERT_DE_PRES] = [2.6, 2.3]
/** À la seconde phase, il se reprend plus vite et souffle à peine. */
const OUVERT_AUX_TENTACULES = 2
const PETIT_SOUFFLE = [0.15, 0.4] as const
/** Son cercle de pics : son rayon, en mètres. */
const CERCLE = 5.2
/** Il entre dans le sol, et en ressort, en ce temps, à cette profondeur. Entre les deux son encre file sous la dalle à cette allure, en m/s. */
const [S_ENFONCE, PROFOND, FILE_SOUS_LE_SOL] = [0.26, 1.9, 24]
/** La direction d'une grosse attaque se fige ce temps-là après son annonce, en secondes : la ligne au sol ne ment pas. */
const FIGE_APRES = 0.3
/** À la seconde phase, il monte sur ses échasses quand il ne lui reste que cette part de sa vie. */
const JUCHE_SOUS = 0.25
/** Sa course, sa marche, et son pas de côté quand il lui tourne autour, en m/s. */
const [COURT, MARCHE, TOURNE] = [6.2, 2.4, 1.7]
/** À la seconde phase, il court plus vite. */
const FILE = 7.5
/** Il reste à cette distance en lui tournant autour. */
const A_DISTANCE = 4
/** Sa ruée dépasse le perso de cette longueur, et s'arrête à cette distance d'un obstacle, en mètres. */
const [DEPASSE, AVANT_LE_MUR] = [5, 0.9]

/** Les trois coups de son enchaînement : le geste, où il touche, le temps avant qu'il parte, et ce qu'il coûte. Le dernier ne se pare pas. */
const ENCHAINEMENT: readonly Coup[] = [
  { geste: 'Lame taille', touche: 0.36, prepare: 0.66, degats: 9 },
  { geste: 'Lame revers', touche: 0.34, prepare: 0.48, degats: 9 },
  { geste: 'Lame fendoir', touche: 0.5, prepare: 0.82, degats: 16, imparable: true },
]

type Attaque = 'entaille' | 'vague' | 'pieux' | 'ruee' | 'cercle'
/** Ce qu'il préfère faire, de près, de plus loin, et de très loin. */
const ENVIES: readonly Readonly<Record<Attaque, number>>[] = [
  { entaille: 4, vague: 0.4, pieux: 0.8, ruee: 0.6, cercle: 1.6 },
  { entaille: 1.4, vague: 1.6, pieux: 2, ruee: 1.6, cercle: 0 },
  { entaille: 0, vague: 2, pieux: 1.2, ruee: 2, cercle: 0 },
]

/** Comment il se tient : la lame basse, puis ses tentacules. */
const garde = ({ phase }: CombatDeBoss) => (phase === 1 ? 'Garde tentacules' : 'Garde lame')

/** Il attend son moment : il revient vers lui, ou lui tourne autour, la lame basse. */
function* rodeur(combat: CombatDeBoss, jeu: Jeu, duree: number, jusqua = 0): Script {
  const { boss } = combat
  const sens = combat.tirage() < 0.5 ? -1 : 1
  for (let t = 0; t < duree; ) {
    const dt = yield
    t += dt
    if (boss.desarconne > 0) return
    const loin = combat.loin(jeu)
    if (loin < jusqua) return
    const [ex, ez] = [(jeu.corps.x - boss.x) / (loin || 1), (jeu.corps.z - boss.z) / (loin || 1)]
    const course = combat.phase > 0 ? FILE : COURT
    // Parti au bord, il revient au milieu avant de s'occuper d'elle, sauf s'il vient la frapper.
    const rentre = jusqua === 0 && horsDuMilieu(boss)
    const vers = rentre || loin > LOIN || jusqua > 0 ? course : loin > A_DISTANCE + 1.5 ? MARCHE : 0
    // À bonne distance, il lui tourne autour ; serré de près, il s'écarte en tournant.
    const recule = vers === 0 && loin < A_DISTANCE - 1.5 ? 0.7 : 0
    const versLeMilieu = Math.hypot(CENTRE.x - boss.x, CENTRE.z - boss.z) || 1
    const [mx, mz] = rentre
      ? [(CENTRE.x - boss.x) / versLeMilieu, (CENTRE.z - boss.z) / versLeMilieu]
      : vers > 0 ? [ex, ez] : [ez * sens - ex * recule, -ex * sens - ez * recule]
    // Une voiture en travers : il passe dessous et ressort au milieu.
    const long = Math.hypot(mx, mz) || 1
    if (jeu.terrain.rayon(boss.x, boss.y + 0.7, boss.z, mx / long, 0, mz / long, GENE)) {
      boss.vx = boss.vz = 0
      yield* sousLeSol(combat, jeu)
      return
    }
    // Il marche toujours dans le sens où il est tourné : de côté ou à reculons, ses pieds glisseraient.
    boss.viser({ x: boss.x + mx, z: boss.z + mz }, 9, dt)
    const allure = (vers || TOURNE) * Math.max(0, (Math.sin(boss.cap) * mx + Math.cos(boss.cap) * mz) / (Math.hypot(mx, mz) || 1))
    boss.vx = Math.sin(boss.cap) * allure
    boss.vz = Math.cos(boss.cap) * allure
    boss.montrer(vers === course ? (combat.phase === 1 ? 'Tentacules en course' : 'Lame en course') : 'Marche', 0)
  }
}

/** Un geste tenu ce temps-là, de `de` à `a`. `chaque` : à chaque pas. S'il est contré ou trompé, il l'abandonne. */
function* tenir(combat: CombatDeBoss, geste: string, duree: number, de = 0, a = 1, chaque?: (dt: number, part: number) => void): Script {
  const { boss } = combat
  for (let t = 0; t < duree; ) {
    const dt = yield
    t += dt
    if (boss.desarconne > 0) return
    const part = Math.min(1, t / duree)
    boss.montrer(geste, de + (a - de) * part)
    chaque?.(dt, part)
  }
}

/** Sa lame est restée là, il reprend son souffle : c'est le moment de le frapper. */
function* aDecouvert(combat: CombatDeBoss, geste: string, duree: number, place: number): Script {
  const { boss } = combat
  boss.ouvert = true
  yield* tenir(combat, geste, duree, place, 1, () => {
    boss.vx *= 0.9
    boss.vz *= 0.9
  })
  boss.ouvert = false
}

/** Contré, ou trompé : il titube. */
function* tituber(combat: CombatDeBoss): Script {
  const { boss } = combat
  if (boss.desarconne <= 0) return
  boss.ouvert = true
  const duree = boss.desarconne
  for (let t = 0; boss.desarconne > 0; ) {
    t += yield
    boss.montrer('Encaisse', Math.min(0.7, (t / duree) * 1.4))
    boss.vx *= 0.92
    boss.vz *= 0.92
  }
  boss.ouvert = false
}

/** Avant de frapper de loin : s'il a fini au bord, il repasse par son encre pour le faire du milieu. */
function* revenirAuMilieu(combat: CombatDeBoss, jeu: Jeu): Script {
  if (combat.boss.desarconne <= 0 && horsDuMilieu(combat.boss)) yield* sousLeSol(combat, jeu)
}

/** De près : deux coups de lame, puis un grand d'en haut, qu'on ne pare pas. */
function* entaille(combat: CombatDeBoss, jeu: Jeu): Script {
  yield* enchainer(combat, jeu, ENCHAINEMENT)
  yield* tenir(combat, 'Lame fendoir', 0.45, 0.95, 1)
}

interface Coup {
  readonly geste: string
  readonly touche: number
  readonly prepare: number
  readonly degats: number
  readonly imparable?: boolean
  readonly allonge?: number
  readonly bond?: number
  readonly reprise?: number
}

/** Il la rejoint, puis enchaîne ces coups. `chaque` : à chaque pas d'un coup, où il en est. */
function* enchainer(combat: CombatDeBoss, jeu: Jeu, coups: readonly Coup[], chaque?: (coup: Coup, place: number) => void, approche = 3.2): Script {
  const { boss } = combat
  yield* rodeur(combat, jeu, 2.4, approche)
  for (const coup of coups) {
    if (boss.desarconne > 0 || combat.loin(jeu) > 6.5) break
    boss.vx = boss.vz = 0
    const { prepare, degats, imparable, allonge, bond, reprise } = coup
    combat.entailler(jeu, { prepare, degats, imparable: imparable === true, ...(allonge !== undefined && { allonge }), ...(bond !== undefined && { bond }), ...(reprise !== undefined && { reprise }) })
    while (boss.etat === 'attaque') {
      yield
      const { depuis, prepare } = boss
      const place = depuis < prepare ? (coup.touche * depuis) / prepare : coup.touche + ((1 - coup.touche) * (depuis - prepare)) / 0.35
      boss.montrer(coup.geste, place)
      chaque?.(coup, Math.min(1, place))
    }
  }
  combat.bras = null
  boss.vx = boss.vz = 0
  // Contré ou trompé, il titube : c'est là qu'il est à découvert. Sinon il se reprend.
  yield* tituber(combat)
}

/** Sa lame se gorge d'encre, puis lance un croissant qui traverse tout le toit. Deux à la suite, parfois trois. */
function* vague(combat: CombatDeBoss, jeu: Jeu): Script {
  const { boss } = combat
  const combien = boss.pv < boss.pvMax * (combat.phase > 1 ? 1 : 0.775) && combat.tirage() < 0.5 ? 3 : 2
  boss.vx = boss.vz = 0
  for (let n = 0; n < combien; n++) {
    // Les suivants laissent juste le temps d'une autre esquive.
    const annonce = n === 0 ? 1.15 : 0.9
    const danger = combat.annoncer(jeu, { genre: 'vague', large: 3, haut: 2.4, degats: 14, force: 1.3, annonce, fige: annonce - FIGE_APRES, vite: 24 }, 60)
    const suivre = () => {
      boss.viser({ x: boss.x + danger.dx, z: boss.z + danger.dz }, 12, 1 / 60)
      danger.long = combat.jusquAuBord(danger.x, danger.z, danger.dx, danger.dz)
    }
    suivre()
    // Son geste part un peu avant : la lame passe au moment où le croissant la quitte.
    yield* tenir(combat, 'Charge croissant', annonce - 0.18, 0, 1, suivre)
    yield* tenir(combat, 'Lame croissant', 0.32, 0, 0.36, suivre)
  }
  yield* suite(combat, 'Lame croissant', 0.36)
}

/** Sa lame plantée dans le sol : trois rangées de pieux d'encre en éventail, puis deux autres entre les premières. */
function* pieux(combat: CombatDeBoss, jeu: Jeu): Script {
  const { boss } = combat
  boss.vx = boss.vz = 0
  for (const [n, ecarts] of [[-0.42, 0, 0.42], [-0.21, 0.21]].entries()) {
    const annonce = n === 0 ? 1.25 : 1
    const dangers = ecarts.map((ecart) => combat.annoncer(jeu, { genre: 'pieux', large: 1.8, haut: 2.8, degats: 16, force: 1.2, annonce, fige: annonce - FIGE_APRES, vite: 21, ecart }, 60))
    // Ses yeux suivent sa visée : figée, il ne se retourne plus.
    const [a, b] = [dangers[0]!, dangers.at(-1)!]
    const suivre = (dt: number) => {
      boss.viser({ x: boss.x + a.dx + b.dx, z: boss.z + a.dz + b.dz }, 8, dt)
      for (const danger of dangers) danger.long = combat.jusquAuBord(danger.x, danger.z, danger.dx, danger.dz)
    }
    suivre(1 / 60)
    yield* tenir(combat, 'Charge geyser', annonce - 0.2, 0, 1, suivre)
    yield* tenir(combat, 'Lame geyser', 0.35, 0, 0.42, suivre)
  }
  yield* suite(combat, 'Lame geyser', 0.42)
}

/** Ramassé, puis il traverse le toit d'un trait, et tranche tout sur son passage. */
function* ruee(combat: CombatDeBoss, jeu: Jeu): Script {
  const { boss } = combat
  boss.vx = boss.vz = 0
  const danger = combat.annoncer(jeu, { genre: 'ruee', large: 3, haut: 2.4, degats: 20, force: 1.7, annonce: 1.05, fige: 1.05 - FIGE_APRES, vite: 32 }, 1)
  const suivre = (dt: number) => {
    boss.viser({ x: boss.x + danger.dx, z: boss.z + danger.dz }, 14, dt)
    // Jusqu'au premier obstacle, et pas plus loin que le bord.
    const long = Math.min(combat.loin(jeu) + DEPASSE, combat.jusquAuBord(danger.x, danger.z, danger.dx, danger.dz) - 0.5)
    const mur = jeu.terrain.rayon(boss.x, boss.y + 0.7, boss.z, danger.dx, 0, danger.dz, long + AVANT_LE_MUR)
    danger.long = Math.max(0.5, mur ? mur.distance - AVANT_LE_MUR : long)
  }
  suivre(1 / 60)
  yield* tenir(combat, 'Charge guillotine', danger.annonce, 0, 1, suivre)
  // Il va avec le bout de sa bande : ce qui est dessiné au sol, c'est sa route.
  const { x, z, dx, dz, long } = danger
  while (!estFinie(danger) && boss.desarconne <= 0) {
    yield
    const fait = borner(front(danger), 0, long)
    boss.x = x + dx * fait
    boss.z = z + dz * fait
    boss.montrer('Lame ruee', 0.15 + 0.4 * (fait / long))
  }
  boss.vx = dx * 5
  boss.vz = dz * 5
  yield* suite(combat, 'Lame ruee', 0.55)
}

/** Sa riposte : il ramasse son encre, puis des pics jaillissent tout autour de lui. Il faut en sortir. */
function* cercle(combat: CombatDeBoss, jeu: Jeu): Script {
  const { boss } = combat
  boss.vx = boss.vz = 0
  const danger = combat.annoncer(jeu, { genre: 'cercle', large: 0, haut: 2.6, degats: 14, force: 2, annonce: 0.85, fige: 0.85, vite: 45 }, CERCLE)
  yield* tenir(combat, 'Charge geyser', danger.annonce - 0.18, 0, 1, (dt) => boss.viser(jeu.corps, 6, dt))
  yield* tenir(combat, 'Lame geyser', 0.4, 0, 0.42)
  if (combat.parfaite) yield* punissable(combat, jeu, 'Lame geyser', 0.42, OUVERT_DE_PRES)
  else yield* repli(combat, jeu)
}

/** Après une grosse attaque : esquivée au dernier moment, il est à découvert. Sinon il se reprend vite. */
function* suite(combat: CombatDeBoss, geste: string, place: number): Script {
  // Ce qu'il a lancé court encore : on attend de savoir si elle l'a évité.
  for (let t = 0; t < 0.5; t += yield) combat.boss.montrer(geste, place)
  if (combat.parfaite) yield* punissable(combat, null, geste, place, combat.phase > 0 ? OUVERT_AUX_TENTACULES : OUVERT_DE_LOIN)
  else yield* tenir(combat, geste, 0.35, place, 1)
}

/** À découvert. S'il y a pris des coups, il se fond dans son encre ensuite, et repart à l'autre bout du toit. */
function* punissable(combat: CombatDeBoss, jeu: Jeu | null, geste: string, place: number, duree: number): Script {
  const avant = combat.boss.pv
  yield* aDecouvert(combat, geste, duree, place)
  combat.parfaite = false
  if (jeu && combat.boss.pv < avant) yield* repli(combat, jeu)
}

/** À distance d'elle sans partir au bout du toit : au milieu dès qu'elle en est assez loin, sinon un des coins du milieu. Tourné vers elle. */
function auLoin(combat: CombatDeBoss, { corps }: Jeu): void {
  const { boss } = combat
  const assezLoin = (p: { x: number; z: number }) => Math.hypot(p.x - corps.x, p.z - corps.z) >= ECART_DU_REPLI
  const coins = REPLIS.filter(assezLoin)
  const { x, z } = assezLoin(CENTRE) ? CENTRE : coins[Math.floor(combat.tirage() * coins.length)]!
  Object.assign(boss, { x, z, cap: Math.atan2(corps.x - x, corps.z - z), encaisse: 0 })
}

/** Il entre dans le sol, son encre file jusqu'au plus loin d'elle, et il en ressort. Rien ne l'atteint pendant ce temps. */
function* sousLeSol(combat: CombatDeBoss, jeu: Jeu, vers?: { x: number; z: number }): Script {
  const { boss } = combat
  const { y: sol } = combat.definition.arene
  combat.occupe = true
  boss.vx = boss.vz = 0
  boss.ouvert = false
  boss.hors = true
  for (let t = 0; t < S_ENFONCE; t += yield) {
    boss.y = sol - PROFOND * (t / S_ENFONCE) ** 2
    boss.montrer(garde(combat), 0)
  }
  const { x, z } = boss
  if (vers) Object.assign(boss, { x: vers.x, z: vers.z, encaisse: 0 })
  else auLoin(combat, jeu)
  const [ax, az] = [boss.x - x, boss.z - z]
  const long = Math.hypot(ax, az)
  const duree = borner(long / FILE_SOUS_LE_SOL, 0.35, 0.9)
  boss.fondu = true
  for (let t = 0; t < duree; ) {
    t += yield
    const part = Math.min(1, t / duree)
    const fait = part * part * (3 - 2 * part)
    // Elle serpente en chemin.
    const travers = long > 0 ? (Math.sin(fait * Math.PI * 3) * Math.sin(fait * Math.PI) * 1.2) / long : 0
    boss.x = x + ax * fait + az * travers
    boss.z = z + az * fait - ax * travers
    boss.y = sol - PROFOND
  }
  boss.fondu = false
  for (let t = 0; t < S_ENFONCE; ) {
    t += yield
    boss.y = sol - PROFOND * Math.max(0, 1 - t / S_ENFONCE) ** 2
    boss.viser(jeu.corps, 8, 1 / 60)
    boss.montrer(garde(combat), 0)
  }
  boss.y = sol
  boss.hors = false
  combat.occupe = false
}

/** Il se sauve sous le sol, et se retourne vers elle. */
function* repli(combat: CombatDeBoss, jeu: Jeu): Script {
  yield* sousLeSol(combat, jeu)
  yield* tenir(combat, garde(combat), 0.25, 0, 1, (dt) => combat.boss.viser(jeu.corps, 8, dt))
}

/** De près, à la phase 2 : quatre coups de fouet, puis les deux bras qui s'abattent, qu'on ne pare pas. Ses bras sont longs : il n'a pas à s'élancer. */
const [PORTEE, APPROCHE] = [4.6, 4.2]
const coupDeFouet = (geste: 'Fouette' | 'Fouette revers' | 'Claque', prepare: number) => ({
  geste,
  prepare,
  allonge: PORTEE,
  bond: 0,
  reprise: geste === 'Claque' ? 0.3 : 0.16,
  ...(geste === 'Claque' ? { touche: 0.38, degats: 24, imparable: true, bras: [true, true] as const } : geste === 'Fouette' ? { touche: 0.31, degats: 14, bras: [false, true] as const } : { touche: 0.3, degats: 14, bras: [true, false] as const }),
})
const FOUETS = [coupDeFouet('Fouette', 0.46), coupDeFouet('Fouette revers', 0.28), coupDeFouet('Fouette', 0.3), coupDeFouet('Fouette revers', 0.28), coupDeFouet('Claque', 0.6)]
/** Un balayage, centré sur elle : de combien il tourne, en radians, à quelle vitesse, et le temps soufflé après chacun, en secondes. */
const [ENVERGURE, BALAIE, REPREND] = [4.2, 13, 0.3]
/** Ses bras lancés : leur vitesse en m/s, le temps d'un lancer au suivant, et avant le dernier. Arrivés au bout, ils y restent tendus un instant, en secondes. */
const [VITE_DU_BRAS, D_UN_LANCER_A_L_AUTRE, AVANT_LE_DERNIER] = [70, 0.4, 0.75]
const RESTE_TENDU = 0.15
/** Les grands tentacules qui sortent du sol : leur rayon en mètres, le temps d'une frappe à la suivante, et l'avance qu'un sur quatre prend sur elle. */
const [SURGIT, D_UNE_FRAPPE_A_L_AUTRE, AU_DEVANT] = [1.6, 0.32, 0.55]
/** Les pieux qui la chassent : le rayon du cercle, en mètres, le temps d'un cercle au suivant, et l'avance qu'un sur deux prend sur elle, en secondes. */
const [SOUS_ELLE, L_UN_PUIS_L_AUTRE, DEVANT_ELLE] = [2.4, 0.45, 0.7]
/** Juché sur ses tentacules : à quelle hauteur, en mètres, combien de vagues de pics, et la vie qu'il faut lui prendre là-haut pour le faire tomber. */
const [ECHASSES_HAUT, VAGUES, A_FAIRE_TOMBER] = [2, 5, 1.4]
/** Sa saisie retournée : ce qu'il y perd, et le temps qu'il en reste sonné. */
const [RETOURNE, SONNE] = [14, 2.2]

interface Point {
  x: number
  y: number
  z: number
}

/** Le geste de ses bras, et où va le bout du gauche et du droit. */
const bras = (geste: string, place: number, gauche: Point | null, droit: Point | null): BrasDeBoss => ({ geste, place, vers: [gauche, droit] })
/** Sa poitrine à elle. */
const elle = ({ corps }: Jeu): Point => ({ x: corps.x, y: corps.y + 1.05, z: corps.z })
/** À bout de forces pour cette phase, il en rajoute à chaque attaque. */
const acharne = ({ boss }: CombatDeBoss) => boss.pv <= boss.pvMax * JUCHE_SOUS

/** Ses tentacules percent ses bras : il se couvre, se fond dans son encre, et reparaît au loin, changé. Rien ne l'atteint. */
function* transformation(combat: CombatDeBoss, jeu: Jeu): Script {
  const { boss } = combat
  combat.occupe = true
  boss.hors = true
  boss.ouvert = false
  boss.desarconne = boss.vx = boss.vz = 0
  yield* tenir(combat, 'Encaisse', 0.7, 0, 0.6)
  yield* sousLeSol(combat, jeu)
  combat.occupe = true
  boss.hors = true
  // Ils crèvent ses bras, se tressent, claquent au sol et se rétractent : son geste les mène tout seul.
  yield* tenir(combat, 'Tentacules poussent', 1.9, 0, 1, (dt) => boss.viser(jeu.corps, 6, dt))
  boss.hors = false
  combat.occupe = false
}

/** De près : cinq coups de tentacules. */
function* fouets(combat: CombatDeBoss, jeu: Jeu): Script {
  const montrer = (coup: Coup, place: number) => {
    const [gauche, droit] = FOUETS.find((un) => un.geste === coup.geste)!.bras
    const vers = elle(jeu)
    combat.bras = bras(coup.geste, place, gauche ? vers : null, droit ? vers : null)
  }
  yield* enchainer(combat, jeu, FOUETS, montrer, APPROCHE)
  yield* tenir(combat, 'Garde tentacules', 0.25, 0, 1)
}

/**
 * Des balayages qui claquent l'un après l'autre, d'un côté puis de l'autre, chacun centré sur elle ; et pour finir les deux bras à la fois,
 * qui se referment sur elle. Il n'y a pas de côté par où fuir : on saute, ou on vrille par-dessus.
 */
function* balayage(combat: CombatDeBoss, jeu: Jeu): Script {
  const { boss } = combat
  boss.vx = boss.vz = 0
  const combien = acharne(combat) ? 4 : 3
  const premier = combat.tirage() < 0.5 ? 1 : -1
  for (let n = 0; n <= combien && boss.desarconne <= 0; n++) {
    const dernier = n === combien
    const sens = n % 2 === 0 ? premier : -premier
    // Vers sa gauche avec le droit, ou l'inverse. Le dernier des deux.
    const geste = dernier ? 'Claque' : sens === 1 ? 'Fouette' : 'Fouette revers'
    const annonce = n === 0 || dernier ? 0.8 : 0.55
    if (dernier) combat.parfaite = false
    const arcs = (dernier ? [1, -1] : [sens]).map((cote) =>
      combat.annoncer(jeu, { genre: 'arc', large: combat.jusquAuCoin(), haut: 1.15, degats: 20, force: 1.6, annonce, fige: annonce - FIGE_APRES, vite: BALAIE, sens: cote }, ENVERGURE),
    )
    const tendre = () => {
      const bouts: [Point | null, Point | null] = [null, null]
      for (const arc of arcs) {
        const angle = Math.atan2(arc.dx, arc.dz) + arc.sens! * borner(front(arc), 0, arc.long)
        // Le gauche, puis le droit : vers sa gauche, c'est le droit qui passe.
        bouts[arc.sens === 1 ? 1 : 0] = { x: boss.x + Math.sin(angle) * arc.large, y: boss.y + 0.7, z: boss.z + Math.cos(angle) * arc.large }
      }
      const arme = dernier ? 'Boss tendus' : sens === 1 ? 'Boss tendu D' : 'Boss tendu G'
      combat.bras = bras(arme, 0, bouts[0], bouts[1])
    }
    yield* tenir(combat, geste, annonce, 0, 0.16, (dt) => {
      boss.viser(jeu.corps, 12, dt)
      tendre()
    })
    while (!arcs.every(estFinie) && boss.desarconne <= 0) {
      yield
      tendre()
      boss.montrer(geste, 0.16 + 0.34 * borner(front(arcs[0]!) / ENVERGURE, 0, 1))
    }
    if (!dernier) yield* tenir(combat, geste, REPREND, 0.5, 0.6)
  }
  combat.bras = null
  yield* suite(combat, 'Claque', 0.6)
}

/** Il ne vise pas sous elle en pleine vrille : retombée, elle n'aurait plus le temps d'en sortir. */
function* quElleRetombe(combat: CombatDeBoss, jeu: Jeu, geste: string, place: number): Script {
  while (jeu.pouvoirs.eviteLesGrosses(jeu) && combat.boss.desarconne <= 0) yield* tenir(combat, geste, 0.05, place, place)
}

/** Ses bras plongent dans le sol, et des pieux crèvent après elle, l'un sur elle, le suivant devant elle. Chacun reste où il est né : il faut bouger, et changer de route. */
function* sousElle(combat: CombatDeBoss, jeu: Jeu): Script {
  const { boss } = combat
  boss.vx = boss.vz = 0
  const combien = acharne(combat) ? 9 : 6
  for (let n = 0; n < combien && boss.desarconne <= 0; n++) {
    yield* quElleRetombe(combat, jeu, 'Pieux', 0.2)
    if (n === combien - 1) combat.parfaite = false
    combat.annoncer(jeu, { genre: 'cercle', sous: true, devance: n % 2 === 0 ? 0 : DEVANT_ELLE, large: 0, haut: 2.6, degats: 16, force: 1.3, annonce: 0.9, fige: 0.9, vite: 45 }, SOUS_ELLE)
    yield* tenir(combat, 'Pieux', L_UN_PUIS_L_AUTRE, n === 0 ? 0 : 0.2, 0.36, (dt) => boss.viser(jeu.corps, 8, dt))
  }
  yield* tenir(combat, 'Pieux', 0.55, 0.36, 0.55)
  yield* suite(combat, 'Pieux', 0.6)
}

/** Il lance ses bras de loin, l'un puis l'autre, à toute allure : le suivant s'annonce pendant que le premier vole. Chacun la suit, puis se fige. */
function* javelots(combat: CombatDeBoss, jeu: Jeu): Script {
  const { boss } = combat
  boss.vx = boss.vz = 0
  const combien = acharne(combat) ? 10 : 7
  /** Le dernier lancer de chaque bras, et quand il part, au temps de l'attaque. */
  const enVol: ({ danger: Danger; parti: number } | undefined)[] = []
  const revenu = ({ danger, parti }: { danger: Danger; parti: number }, t: number) => t > parti + danger.long / danger.vite + RESTE_TENDU
  let lances = 0
  for (let t = 0, prochain = 0, depuis = 0; (lances < combien || enVol.some((un) => un && !revenu(un, t))) && boss.desarconne <= 0; ) {
    // Ni un bras pendant sa vrille.
    if (lances < combien && t >= prochain && !jeu.pouvoirs.eviteLesGrosses(jeu)) {
      const dernier = lances === combien - 1
      if (dernier) combat.parfaite = false
      // Un sur trois vise où elle court.
      const danger = combat.annoncer(jeu, { genre: 'javelot', devance: lances % 3 === 2 ? 0.3 : 0, large: 1.5, haut: 2.4, degats: 16, force: 1.2, annonce: 0.5, fige: 0.28, vite: VITE_DU_BRAS }, 60)
      enVol[lances % 2] = { danger, parti: t + danger.annonce }
      prochain = t + (++lances === combien - 1 ? AVANT_LE_DERNIER : D_UN_LANCER_A_L_AUTRE)
      depuis = t
    }
    const dt = yield
    t += dt
    for (const un of enVol) if (un && !estFinie(un.danger)) un.danger.long = combat.jusquAuBord(un.danger.x, un.danger.z, un.danger.dx, un.danger.dz)
    const vise = enVol[(lances + 1) % 2]!.danger
    boss.viser({ x: boss.x + vise.dx, z: boss.z + vise.dz }, 18, dt)
    // Le droit, puis le gauche : le bout de celui qui est parti.
    const [droit, gauche] = [0, 1].map((cote) => {
      const un = enVol[cote]
      if (!un || t < un.parti || revenu(un, t)) return null
      const { danger, parti } = un
      const fait = borner((t - parti) * danger.vite, 1, danger.long)
      return { x: danger.x + danger.dx * fait, y: boss.y + 1.05, z: danger.z + danger.dz * fait }
    }) as [Point | null, Point | null]
    combat.bras = gauche || droit ? bras(gauche && droit ? 'Boss tendus' : droit ? 'Boss tendu D' : 'Boss tendu G', 0, gauche, droit) : null
    boss.montrer('Mitraille', 0.14 + 0.3 * borner((t - depuis) / D_UN_LANCER_A_L_AUTRE, 0, 1))
  }
  combat.bras = null
  yield* suite(combat, 'Mitraille', 0.6)
}

/** Ses bras frappent le sol coup sur coup, et à chaque fois un grand tentacule en jaillit sous elle : ils la poursuivent. */
function* surgissement(combat: CombatDeBoss, jeu: Jeu): Script {
  const { boss } = combat
  boss.vx = boss.vz = 0
  yield* tenir(combat, 'Claque', 0.35, 0, 0.3, (dt) => boss.viser(jeu.corps, 10, dt))
  const combien = acharne(combat) ? 15 : 11
  for (let n = 0; n < combien && boss.desarconne <= 0; n++) {
    yield* quElleRetombe(combat, jeu, 'Claque', 0.2)
    if (n === combien - 1) combat.parfaite = false
    combat.annoncer(jeu, { genre: 'cercle', sous: true, surgit: true, devance: n % 4 === 3 ? AU_DEVANT : 0, large: 0, haut: 3.2, degats: 16, force: 1.4, annonce: 0.65, fige: 0.65, vite: 45 }, SURGIT)
    yield* tenir(combat, 'Claque', D_UNE_FRAPPE_A_L_AUTRE, 0.2, 0.5, (dt) => boss.viser(jeu.corps, 8, dt))
  }
  yield* tenir(combat, 'Claque', 0.45, 0.5, 0.75)
  yield* suite(combat, 'Claque', 0.75)
}

/** Ce bras file le long de sa bande, jusqu'au bout. */
function* lancerUnBras(combat: CombatDeBoss, danger: Danger, droit: boolean, chaque: (part: number) => void): Script {
  const { boss } = combat
  while (!estFinie(danger) && boss.desarconne <= 0) {
    yield
    const fait = borner(front(danger), 1, danger.long)
    const bout = { x: danger.x + danger.dx * fait, y: boss.y + 1.05, z: danger.z + danger.dz * fait }
    combat.bras = bras(droit ? 'Boss tendu D' : 'Boss tendu G', 0, droit ? null : bout, droit ? bout : null)
    chaque(fait / danger.long)
  }
}

/** Il envoie un bras tout droit pour l'attraper. Esquivé au dernier moment, il reste tendu : elle le saisit, et son explosion le remonte jusqu'à lui. */
function* saisie(combat: CombatDeBoss, jeu: Jeu): Script {
  const { boss } = combat
  boss.vx = boss.vz = 0
  const annonce = 0.7
  const danger = combat.annoncer(jeu, { genre: 'saisie', large: 1.5, haut: 2.2, degats: 24, force: 1.9, annonce, fige: annonce - FIGE_APRES, vite: VITE_DU_BRAS }, 60)
  const suivre = (dt: number) => {
    boss.viser({ x: boss.x + danger.dx, z: boss.z + danger.dz }, 12, dt)
    danger.long = combat.jusquAuBord(danger.x, danger.z, danger.dx, danger.dz)
  }
  suivre(1 / 60)
  yield* tenir(combat, 'Harpon', annonce, 0, 0.2, suivre)
  yield* lancerUnBras(combat, danger, true, (part) => boss.montrer('Harpon', 0.2 + 0.1 * part))
  if (combat.parfaite && boss.desarconne <= 0 && (yield* retournee(combat, jeu, danger))) return
  combat.bras = null
  yield* tenir(combat, 'Harpon', 0.45, 0.42, 1)
}

/** Son bras est resté là : elle le saisit dès qu'elle le peut. Faux : elle ne l'a pas fait. */
function* retournee(combat: CombatDeBoss, jeu: Jeu, { x, z, dx, dz, long }: Danger): Generator<void, boolean, number> {
  const { boss } = combat
  const ligne = { x, y: boss.y + 1.05, z, dx, dz, long }
  for (let t = 0; !jeu.pouvoirs.retourner(jeu, ligne); ) {
    t += yield
    if (t > 0.9 || boss.desarconne > 0) return false
  }
  combat.occupe = true
  for (let t = 0; t < AVANT_LE_RETOUR; t += yield) boss.montrer('Harpon', 0.34)
  combat.bras = null
  combat.occupe = false
  combat.parfaite = false
  boss.foudroyer(RETOURNE, SONNE, -dx, -dz)
  return true
}

/** Sa riposte, et ce qu'il fait quand elle le serre : des pics tout autour de lui. */
function* couronne(combat: CombatDeBoss, jeu: Jeu): Script {
  const { boss } = combat
  boss.vx = boss.vz = 0
  const danger = combat.annoncer(jeu, { genre: 'cercle', large: 0, haut: 2.6, degats: 22, force: 2, annonce: 0.75, fige: 0.75, vite: 45 }, CERCLE)
  yield* tenir(combat, 'Couronne', danger.annonce, 0, 0.4, (dt) => boss.viser(jeu.corps, 6, dt))
  yield* tenir(combat, 'Couronne', 0.45, 0.4, 0.7)
  yield* suite(combat, 'Couronne', 0.7)
}

/**
 * Juché sur ses tentacules, hors d'atteinte des poings : des cercles de pics crèvent, sous elle et autour.
 * Ses explosions à distance, ou un bond jusqu'à lui, le font tomber. Sinon il redescend en écrasant tout sous lui.
 */
function* echasses(combat: CombatDeBoss, jeu: Jeu): Script {
  const { boss } = combat
  const sol = boss.y
  combat.occupe = true
  boss.vx = boss.vz = 0
  // Ses deux bras sont plantés de chaque côté.
  const appuis = () => {
    const [cx, cz] = [Math.cos(boss.cap) * 1.7, -Math.sin(boss.cap) * 1.7]
    combat.bras = bras('Boss echasses', 0, { x: boss.x + cx, y: sol, z: boss.z + cz }, { x: boss.x - cx, y: sol, z: boss.z - cz })
  }
  yield* tenir(combat, 'Echasses', 0.7, 0.1, 0.34, (_, part) => {
    boss.y = sol + ECHASSES_HAUT * part * part * (3 - 2 * part)
    appuis()
  })
  let pris = 0
  let avant = boss.pv
  const tombe = () => pris >= A_FAIRE_TOMBER * A_DECOUVERT * 0.66
  const { x: [x0, x1], z: [z0, z1] } = combat.definition.arene
  for (let n = 0; n < VAGUES && !tombe(); n++) {
    combat.annoncer(jeu, { genre: 'cercle', sous: true, devance: n % 2 === 0 ? 0 : DEVANT_ELLE, large: 0, haut: 2.6, degats: 16, force: 1.3, annonce: 0.95, fige: 0.95, vite: 45 }, SOUS_ELLE)
    // Et deux autres autour, là où elle irait.
    const premier = combat.tirage() * Math.PI * 2
    for (let autre = 0; autre < 2; autre++) {
      const danger = combat.annoncer(jeu, { genre: 'cercle', sous: true, large: 0, haut: 2.6, degats: 16, force: 1.3, annonce: 1.2, fige: 1.2, vite: 45 }, SOUS_ELLE * 0.85)
      const angle = premier + autre * 2.3
      const loin = SOUS_ELLE + 1.6 + combat.tirage() * 1.5
      danger.x = borner(jeu.corps.x + Math.sin(angle) * loin, x0 + 1, x1 - 1)
      danger.z = borner(jeu.corps.z + Math.cos(angle) * loin, z0 + 1, z1 - 1)
    }
    for (let t = 0; t < 1.3 && !tombe(); ) {
      const dt = yield
      t += dt
      boss.viser(jeu.corps, 3, dt)
      boss.montrer('Echasses', 0.34)
      boss.y = sol + ECHASSES_HAUT
      appuis()
      // Chaque coup le déséquilibre.
      pris += Math.max(0, avant - boss.pv)
      avant = boss.pv
    }
  }
  const abattu = tombe()
  combat.bras = null
  if (abattu) {
    combat.dangers = []
    for (let t = 0; t < 0.35; t += yield) {
      boss.y = sol + ECHASSES_HAUT * (1 - (t / 0.35) ** 2)
      boss.montrer('Encaisse', 0.4)
    }
    boss.y = sol
    combat.occupe = false
    boss.desarconne = SONNE
    yield* tituber(combat)
    return
  }
  // Personne ne l'a fait tomber : il se laisse tomber lui-même.
  const danger = combat.annoncer(jeu, { genre: 'cercle', large: 0, haut: 2.6, degats: 24, force: 2, annonce: 0.95, fige: 0.95, vite: 45 }, CERCLE * 0.8)
  for (let t = 0; t < danger.annonce; t += yield) {
    const part = borner((t - danger.annonce + 0.3) / 0.3, 0, 1)
    boss.y = sol + ECHASSES_HAUT * (1 - part * part)
    boss.montrer('Echasses', 0.34 + 0.21 * part)
  }
  boss.y = sol
  combat.occupe = false
  yield* suite(combat, 'Echasses', 0.6)
}

type AttaqueAuxTentacules = 'fouets' | 'balayage' | 'sousElle' | 'surgissement' | 'javelots' | 'saisie' | 'couronne' | 'echasses'

const AUX_TENTACULES: Readonly<Record<AttaqueAuxTentacules, (combat: CombatDeBoss, jeu: Jeu) => Script>> = { fouets, balayage, sousElle, surgissement, javelots, saisie, couronne, echasses }

/** Ce qu'il préfère faire, de près, de plus loin, et de très loin. */
const ENVIES_AUX_TENTACULES: readonly Readonly<Partial<Record<AttaqueAuxTentacules, number>>>[] = [
  { fouets: 4, balayage: 1.2, couronne: 1.2, surgissement: 0.6 },
  { fouets: 1, balayage: 2, saisie: 1.6, sousElle: 0.8, surgissement: 1.6, javelots: 1.4 },
  { sousElle: 1, surgissement: 2, javelots: 2, saisie: 1.2 },
]

/** La seconde phase : les tentacules. Jamais plus de trois grosses attaques de suite : ensuite il vient au contact. */
function* tentacules(combat: CombatDeBoss, jeu: Jeu, riposte = false): Script {
  const { boss } = combat
  if (!riposte) yield* transformation(combat, jeu)
  let attaque: AttaqueAuxTentacules = riposte ? (combat.loin(jeu) < CERCLE ? 'couronne' : 'javelots') : 'balayage'
  let grosses = 0
  for (;;) {
    combat.parfaite = false
    combat.dejaFait.add(attaque)
    // De près, il va la chercher où elle est.
    if (attaque !== 'fouets') yield* revenirAuMilieu(combat, jeu)
    yield* AUX_TENTACULES[attaque](combat, jeu)
    combat.bras = null
    boss.ouvert = false
    yield* tituber(combat)
    yield* rodeur(combat, jeu, PETIT_SOUFFLE[0] + (PETIT_SOUFFLE[1] - PETIT_SOUFFLE[0]) * combat.tirage())
    yield* tituber(combat)
    grosses = attaque === 'fouets' ? 0 : grosses + 1
    // Il les montre toutes : la saisie tôt, et à mi-vie il monte sur ses échasses.
    if (!combat.dejaFait.has('echasses') && boss.pv <= boss.pvMax * JUCHE_SOUS) attaque = 'echasses'
    else if (grosses >= 3) attaque = 'fouets'
    else if (!combat.dejaFait.has('saisie')) attaque = 'saisie'
    else if (!combat.dejaFait.has('surgissement')) attaque = 'surgissement'
    else attaque = piocher(combat, jeu, ENVIES_AUX_TENTACULES, attaque)
  }
}

const ATTAQUES: Readonly<Record<Attaque, (combat: CombatDeBoss, jeu: Jeu) => Script>> = { entaille, vague, pieux, ruee, cercle }

/** Selon la distance, mais jamais deux fois la même de suite. */
function piocher<A extends string>(combat: CombatDeBoss, jeu: Jeu, selon: readonly Readonly<Partial<Record<A, number>>>[], derniere: A | null): A {
  const loin = combat.loin(jeu)
  const envies = (Object.entries(selon[loin < PRES ? 0 : loin < LOIN ? 1 : 2]!) as [A, number][]).filter(([nom, envie]) => nom !== derniere && envie > 0)
  let sort = combat.tirage() * envies.reduce((total, [, envie]) => total + envie, 0)
  return envies.find(([, envie]) => (sort -= envie) <= 0)?.[0] ?? envies[0]![0]
}

/** La première phase : la lame. */
function* lame(combat: CombatDeBoss, jeu: Jeu, riposte = false): Script {
  const { boss } = combat
  // Il la toise d'abord : elle a le temps de se mettre en place.
  if (!riposte) yield* tenir(combat, 'Garde lame', 1.4, 0, 1, (dt) => boss.viser(jeu.corps, 6, dt))
  // La première est toujours la même : on la voit venir de loin, et on apprend à lire le sol. Tapé, il riposte d'abord : de près, ses pics tout autour ; de loin, des croissants qui vont la chercher.
  let attaque: Attaque = riposte && combat.loin(jeu) < CERCLE ? 'cercle' : 'vague'
  for (;;) {
    combat.parfaite = false
    if (!['entaille', 'cercle'].includes(attaque)) yield* revenirAuMilieu(combat, jeu)
    yield* ATTAQUES[attaque](combat, jeu)
    boss.ouvert = false
    yield* tituber(combat)
    yield* rodeur(combat, jeu, SOUFFLE[0] + (SOUFFLE[1] - SOUFFLE[0]) * combat.tirage())
    yield* tituber(combat)
    attaque = piocher(combat, jeu, ENVIES, attaque)
  }
}

/** Il jette une voiture : son tentacule la prend, la soulève, et la rabat sur le perso. */
function* jet(combat: CombatDeBoss, jeu: Jeu): Script {
  const { boss } = combat
  const rang = combat.prochaineVoiture()
  if (rang < 0) return
  boss.vx = boss.vz = 0
  combat.occupe = true
  const voiture = combat.soulever(jeu, rang)
  const tenir_la = () => (combat.bras = bras('Boss tendu G', 0, { x: voiture.ou.x, y: voiture.ou.y + 0.6, z: voiture.ou.z }, null))
  yield* tenir(combat, 'Harpon', LEVEE, 0, 0.25, (dt) => {
    boss.viser(voiture.ou, 9, dt)
    tenir_la()
  })
  combat.jeter(jeu)
  yield* tenir(combat, 'Claque', 0.2, 0, 0.4, (dt) => boss.viser(jeu.corps, 14, dt))
  combat.bras = null
  // Le temps qu'elle arrive : renvoyée, elle le cueille, et il titube.
  while (combat.voiture && boss.desarconne <= 0) yield* tenir(combat, 'Claque', 0.05, 0.4, 0.4, (dt) => boss.viser(jeu.corps, 5, dt))
  combat.occupe = false
}

/** Il se relève dans sa dernière forme. */
function* derniereForme(combat: CombatDeBoss, jeu: Jeu): Script {
  const { boss } = combat
  combat.occupe = true
  boss.hors = true
  boss.ouvert = false
  boss.desarconne = boss.vx = boss.vz = 0
  yield* tenir(combat, 'Encaisse', 0.7, 0, 0.6)
  yield* sousLeSol(combat, jeu)
  combat.occupe = true
  boss.hors = true
  yield* tenir(combat, 'Couronne', 1.2, 0, 0.7, (dt) => boss.viser(jeu.corps, 6, dt))
  boss.hors = false
  combat.occupe = false
}

type AttaqueFinale = 'entaille' | 'vague' | 'pieux' | 'ruee' | 'surgissement' | 'sousElle' | 'couronne'

const FINALES: Readonly<Record<AttaqueFinale, (combat: CombatDeBoss, jeu: Jeu) => Script>> = { entaille: griffes, vague, pieux, ruee, surgissement, sousElle, couronne }

/** Les lames et ce qui sort du sol, mêlés : de près, de plus loin, et de très loin. */
const ENVIES_FINALES: readonly Readonly<Partial<Record<AttaqueFinale, number>>>[] = [
  { entaille: 4, couronne: 1, surgissement: 0.8, pieux: 0.8 },
  { entaille: 1.4, vague: 1.6, pieux: 1.4, ruee: 1.4, surgissement: 1.4, sousElle: 1 },
  { vague: 2, ruee: 2, surgissement: 1.6, sousElle: 1.2, pieux: 1 },
]

/** Le rond sec du toit, selon ce qui lui reste. */
const RONDS = [13, 10, 8] as const
/** Ses coups de la dernière phase : plus serrés, et plus lourds. */
const GRIFFES: readonly Coup[] = [
  { geste: 'Lame taille', touche: 0.36, prepare: 0.46, degats: 13, reprise: 0.16 },
  { geste: 'Lame revers', touche: 0.34, prepare: 0.3, degats: 13, reprise: 0.16 },
  { geste: 'Lame taille', touche: 0.36, prepare: 0.3, degats: 13, reprise: 0.16 },
  { geste: 'Lame fendoir', touche: 0.5, prepare: 0.62, degats: 24, imparable: true },
]
function* griffes(combat: CombatDeBoss, jeu: Jeu): Script {
  yield* enchainer(combat, jeu, GRIFFES)
  yield* tenir(combat, 'Lame fendoir', 0.25, 0.95, 1)
}

/** Serré de trop près : son encre éclate tout autour de lui, puis il se met hors de portée, sur ses échasses ou au loin dans son encre. */
function* rupture(combat: CombatDeBoss, jeu: Jeu): Script {
  const { boss } = combat
  boss.vx = boss.vz = 0
  boss.ouvert = false
  const danger = combat.annoncer(jeu, { genre: 'cercle', large: 0, haut: 2.6, degats: 20, force: 2.4, annonce: 0.5, fige: 0.5, vite: 45 }, CERCLE * 0.85)
  yield* tenir(combat, 'Couronne', danger.annonce, 0, 0.4)
  yield* tenir(combat, 'Couronne', 0.25, 0.4, 0.7)
  if (boss.desarconne > 0) return
  const fois = (combat.ruptures = (combat.ruptures ?? 0) + 1)
  if (fois % 2 === 1) yield* echasses(combat, jeu)
  else yield* dansSonEncre(combat, jeu)
}

/** Une fois l'anneau resserré : il file dans son encre, frappe de là-bas, puis ressort dans son dos. */
function* dansSonEncre(combat: CombatDeBoss, jeu: Jeu): Script {
  const { boss, encre } = combat
  if (!encre) return
  const { corps } = jeu
  const { x: cx, z: cz } = encre.centre
  // De l'autre côté d'elle, les pieds dans le noir.
  const loin = Math.atan2(cx - corps.x, cz - corps.z) + (combat.tirage() - 0.5) * 1.4
  yield* sousLeSol(combat, jeu, { x: cx + Math.sin(loin) * (encre.rayon + 2), z: cz + Math.cos(loin) * (encre.rayon + 2) })
  if (boss.desarconne > 0) return
  yield* (combat.tirage() < 0.5 ? vague : javelots)(combat, jeu)
  combat.bras = null
  if (boss.desarconne > 0) return
  const dos = corps.cap + Math.PI
  yield* sousLeSol(combat, jeu, encre.auSec(corps.x + Math.sin(dos) * 2.4, corps.z + Math.cos(dos) * 2.4, 0.8))
  yield* griffes(combat, jeu)
}

/** Ses doubles : combien, à quelle distance d'elle, et combien de fois il faut le toucher, lui. */
const [DOUBLES, AUTOUR_D_ELLE, A_TOUCHER] = [3, 5.5, 3]
/** Ils restent plantés ce temps-là entre deux salves : de quoi les frapper. Un crevé revient après celui-ci. En secondes. */
const [PLANTES, REVIENT] = [2.6, 1.4]

/** Il se dédouble : ils attaquent ensemble. Un double touché se défait, et il en refait. Seul l'éclair trahit le vrai. */
function* lesClones(combat: CombatDeBoss, jeu: Jeu): Script {
  const { boss } = combat
  const sol = combat.definition.arene.y
  combat.occupe = true
  boss.desarconne = boss.vx = boss.vz = 0
  boss.ouvert = false
  boss.plancher = boss.pvMax * GARDE_DU_FINAL
  const place = (i: number, tourne: number) => {
    const angle = tourne + (i / (DOUBLES + 1)) * Math.PI * 2
    const x = jeu.corps.x + Math.sin(angle) * AUTOUR_D_ELLE
    const z = jeu.corps.z + Math.cos(angle) * AUTOUR_D_ELLE
    return combat.encre ? combat.encre.auSec(x, z, 0.8) : { x, z }
  }
  let touches = 0
  let salve = 0
  while (touches < A_TOUCHER) {
    // Tous s'enfoncent, et ressortent autour d'elle, mêlés.
    boss.hors = true
    yield* tenir(combat, 'Couronne', 0.35, 0, 0.3)
    const tourne = combat.tirage() * Math.PI * 2
    const sienne = Math.floor(combat.tirage() * (DOUBLES + 1))
    combat.chasserLesClones(jeu)
    for (let i = 0; i <= DOUBLES; i++) {
      const { x, z } = place(i, tourne)
      if (i === sienne) Object.assign(boss, { x, z, y: sol })
      else combat.dedoubler(jeu, x, z)
    }
    boss.hors = false
    let avant = boss.pv
    let touche = false
    while (!touche) {
      const tous = [boss, ...combat.clones]
      // Plantés : chacun la regarde.
      for (let t = 0; t < PLANTES && !touche; ) {
        const dt = yield
        t += dt
        for (const un of tous) {
          if (un !== boss && (un as Clone).creve !== null) continue
          un.viser(jeu.corps, 8, dt)
          un.montrer('Garde lame', 0)
        }
        touche = boss.pv < avant - 0.01 || (boss.pv <= boss.plancher + 0.01 && boss.sursaut > 0)
        for (const clone of combat.clones) {
          if (clone.creve === null || (clone.creve += dt) < REVIENT) continue
          const angle = combat.tirage() * Math.PI * 2
          const { x, z } = place(0, angle)
          clone.creve = null
          Object.assign(clone, { x, z })
          jeu.signaler({ nom: 'boss clone', quoi: 'paraît', x, y: sol, z })
        }
      }
      if (touche) break
      // La salve : l'un après l'autre, chacun lance un croissant, puis tous fondent en même temps.
      const debout = tous.filter((un) => un === boss || (un as Clone).creve === null)
      const charge = salve++ % 2 === 1
      const dangers = debout.map((un, i) => {
        const annonce = 0.8 + i * 0.55
        return { un, danger: combat.annoncer(jeu, { genre: charge ? 'ruee' : 'vague', de: un, large: charge ? 2 : 2.4, haut: 2.4, degats: 16, force: 1.4, annonce, fige: annonce - 0.3, vite: 22 }, charge ? AUTOUR_D_ELLE * 2 : 40) }
      })
      const departs = debout.map(({ x, z }) => ({ x, z }))
      while (dangers.some(({ danger }) => combat.dangers.includes(danger))) {
        const dt = yield
        for (const [i, { un, danger }] of dangers.entries()) {
          if (un !== boss && (un as Clone).creve !== null) continue
          const fait = front(danger)
          if (fait < 0) {
            un.viser({ x: un.x + danger.dx, z: un.z + danger.dz }, 12, dt)
            un.montrer(charge ? 'Charge guillotine' : 'Charge croissant', borner(danger.age / danger.annonce, 0, 1))
          } else if (charge) {
            const loin = borner(fait, 0, danger.long)
            un.x = departs[i]!.x + danger.dx * loin
            un.z = departs[i]!.z + danger.dz * loin
            un.montrer('Lame ruee', 0.15 + 0.45 * (loin / danger.long))
          } else un.montrer('Lame croissant', borner(fait / 8, 0, 0.6))
        }
        touche ||= boss.pv < avant - 0.01
      }
      avant = Math.min(avant, boss.pv + (touche ? 1 : 0))
    }
    touches++
    combat.dangers = []
  }
  combat.chasserLesClones(jeu)
  combat.dejaFait.add('clones')
  boss.pv = boss.pvMax * GARDE_DU_FINAL
  combat.occupe = false
}

/** Ce qu'il lui reste pour la toute fin. */
const GARDE_DU_FINAL = 0.15

/** La dernière phase : toutes ses armes, et toutes les tant d'attaques, une voiture. */
const ENTRE_DEUX_VOITURES = 2
/** À cette part de sa dernière barre, il se dédouble. */
const SEUIL_DES_CLONES = 0.34

function* finale(combat: CombatDeBoss, jeu: Jeu, riposte = false): Script {
  const { boss } = combat
  if (!riposte && !combat.mue) yield* derniereForme(combat, jeu)
  // Les coups seuls ne le mènent pas plus loin : d'abord ses doubles.
  if (!combat.dejaFait.has('clones')) boss.plancher = boss.pvMax * SEUIL_DES_CLONES
  if (riposte) yield* rupture(combat, jeu)
  let attaque: AttaqueFinale = 'vague'
  // La première voiture vient tout de suite : on apprend à la renvoyer.
  for (let depuis = riposte ? 0 : ENTRE_DEUX_VOITURES - 1; ; ) {
    if (!combat.dejaFait.has('clones') && boss.pv <= boss.pvMax * SEUIL_DES_CLONES + 0.01) {
      yield* lesClones(combat, jeu)
      // Et, dans la foulée, la fin.
      if (combat.lancerLeFinal(jeu)) yield
      continue
    }
    combat.parfaite = false
    if (!['entaille', 'couronne'].includes(attaque)) yield* revenirAuMilieu(combat, jeu)
    yield* FINALES[attaque](combat, jeu)
    combat.bras = null
    boss.ouvert = false
    yield* tituber(combat)
    yield* rodeur(combat, jeu, PETIT_SOUFFLE[0] + (PETIT_SOUFFLE[1] - PETIT_SOUFFLE[0]) * combat.tirage())
    yield* tituber(combat)
    if (++depuis >= ENTRE_DEUX_VOITURES && combat.prochaineVoiture() >= 0) {
      depuis = 0
      yield* revenirAuMilieu(combat, jeu)
      yield* jet(combat, jeu)
      // L'anneau resserré, il en enchaîne une deuxième.
      if (combat.palier > 0 && boss.desarconne <= 0) yield* jet(combat, jeu)
      yield* tituber(combat)
      yield* rodeur(combat, jeu, 0.4)
      if (combat.palier > 0 && boss.desarconne <= 0) yield* dansSonEncre(combat, jeu)
    }
    attaque = piocher(combat, jeu, ENVIES_FINALES, attaque)
  }
}

/**
 * Le milieu du toit, entre les rangées de voitures : c'est là qu'il se tient. Au-delà, il se coinçait derrière elles
 * et revenait en glissant le long des carrosseries (Théo, 28 décembre).
 */
const DU_MILIEU = { a: [-8, 8], b: [-8, 11] } as const
const CENTRE = { x: TOIT.x, z: TOIT.z + 1.5 }
const horsDuMilieu = ({ x, z }: { x: number; z: number }): boolean =>
  x < TOIT.x + DU_MILIEU.a[0] || x > TOIT.x + DU_MILIEU.a[1] || z < TOIT.z + DU_MILIEU.b[0] || z > TOIT.z + DU_MILIEU.b[1]
/** Là où il reparaît après s'être fondu : le milieu, et des coins autour. Au moins à cette distance d'elle, en mètres. */
const REPLIS = [[-6, -5], [-6, 8], [6, -5], [6, 8], [0, 10], [0, -7]].map(([a, b]) => ({ x: TOIT.x + a!, z: TOIT.z + b! }))
const ECART_DU_REPLI = 7
/** Une carrosserie à moins de ça devant lui : il passe par son encre au lieu de s'y frotter. En mètres. */
const GENE = 0.9

/** Le milieu du toit de chaque voiture garée là-haut. */
const PERCHOIRS = [CAMIONNETTE, ...GAREES].map(({ modele, a, b, cap }) => {
  const { toit, recul } = MODELES[modele]
  return { x: TOIT.x + a, y: TOIT.y + toit, z: TOIT.z + b + (cap === 0 ? -recul : recul) }
})

/** Le toit du parking, entre les deux rangées de voitures : on peut y grimper, mais pas en sortir. */
export const TRAITRE: DefinitionDeBoss = {
  nom: 'Le traître',
  vie: 160,
  arene: {
    x: [TOIT.x - 19.9, TOIT.x + 17],
    z: [TOIT.z - 16.5, TOIT.z + 20],
    y: TOIT.y,
    haut: 9,
    perchoirs: PERCHOIRS,
    // Jusqu'aux parapets du parking (voir `parking` dans `lieux.ts`), et la trémie de la rampe à l'est.
    dalle: {
      x: [TOIT.x - 20.25, TOIT.x + 22.25],
      z: [TOIT.z - 31.75, TOIT.z + 24.25],
      trou: { x: [TOIT.x + 17.1, TOIT.x + 22.5], z: [TOIT.z - 0.75, TOIT.z + 16.25] },
    },
    voitures: GAREES.map(({ modele, a, b }, i) => ({ demi: MODELES[modele].long / 2, x: TOIT.x + a, y: TOIT.y, z: TOIT.z + b, solides: SOLIDES_DES_GAREES[i]! })),
  },
  heros: { x: TOIT.x + 3, y: TOIT.y, z: TOIT.z, cap: -90 },
  boss: { x: TOIT.x - 5, y: TOIT.y, z: TOIT.z, cap: 90 },
  seuils: [1 / 2],
  // Par la cage d'escalier.
  fuite: { x: TOIT.x + CAGE.a, z: TOIT.z + CAGE.b },
  phases: [
    { jusqua: 1 / 2, script: lame, riposte: (combat, jeu) => lame(combat, jeu, true) },
    { jusqua: 0, script: tentacules, riposte: (combat, jeu) => tentacules(combat, jeu, true) },
    { jusqua: 0, vie: 100, encre: { centre: CENTRE, rayons: RONDS }, riposteApres: 4, script: finale, riposte: (combat, jeu) => finale(combat, jeu, true) },
  ],
}
