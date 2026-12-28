import { borner } from '../../../commun/maths'
import type { CombatDeBoss, DefinitionDeBoss, Script } from '../../../simulation/boss/combat'
import { estFinie, front } from '../../../simulation/boss/dangers'
import type { Jeu } from '../../../simulation/jeu'
import { MODELES } from '../../../simulation/rue/modeles'
import { CAMIONNETTE, GAREES, TOIT } from '../../../ville/grand-quartier/toit-du-parking'

/**
 * Lui, en boss, sur le toit du parking : « le traître ».
 * Sa première phase reprend là où la scène s'arrête : sa forme d'encre, et sa lame. Ses grosses attaques s'annoncent au sol, et le laissent à découvert ensuite.
 * Les gestes viennent de son modèle. Les temps, eux, sont les siens : ceux d'un boss, qu'on a le temps de voir venir.
 */

/** Jusqu'à cette distance, il donne ses coups de lame. Au-delà de la seconde, il frappe de loin. En mètres. */
const [PRES, LOIN] = [4.6, 10]
/** Entre deux attaques, il souffle entre ces deux temps, en secondes. */
const SOUFFLE = [0.55, 1.1] as const
/** À découvert, il le reste ce temps-là, en secondes : de quoi le rejoindre et le punir. */
const [OUVERT_DE_LOIN, OUVERT_DE_PRES] = [2.6, 2.3]
/** Son cercle de pics : son rayon, en mètres. */
const CERCLE = 5.2
/** Fondu dans son encre, il reparaît au bout de ce temps-là, en secondes. */
const AILLEURS = 0.55
/** La direction d'une grosse attaque se fige ce temps-là après son annonce, en secondes : la ligne au sol ne ment pas. */
const FIGE_APRES = 0.3
/** Sa course, sa marche, et son pas de côté quand il lui tourne autour, en m/s. */
const [COURT, MARCHE, TOURNE] = [6.2, 2.4, 1.7]
/** Il reste à cette distance en lui tournant autour. */
const A_DISTANCE = 4
/** Sa ruée dépasse le perso de cette longueur, et s'arrête à cette distance d'un obstacle, en mètres. */
const [DEPASSE, AVANT_LE_MUR] = [5, 0.9]

/** Les trois coups de son enchaînement : le geste, où il touche, le temps avant qu'il parte, et ce qu'il coûte. Le dernier ne se pare pas. */
const ENCHAINEMENT = [
  { geste: 'Lame taille', touche: 0.36, prepare: 0.66, degats: 9 },
  { geste: 'Lame revers', touche: 0.34, prepare: 0.48, degats: 9 },
  { geste: 'Lame fendoir', touche: 0.5, prepare: 0.82, degats: 16, imparable: true },
] as const

type Attaque = 'entaille' | 'vague' | 'pieux' | 'ruee' | 'cercle'
/** Ce qu'il préfère faire, de près, de plus loin, et de très loin. */
const ENVIES: readonly Readonly<Record<Attaque, number>>[] = [
  { entaille: 4, vague: 0.4, pieux: 0.8, ruee: 0.6, cercle: 1.6 },
  { entaille: 1.4, vague: 1.6, pieux: 2, ruee: 1.6, cercle: 0 },
  { entaille: 0, vague: 2, pieux: 1.2, ruee: 2, cercle: 0 },
]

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
    boss.viser(jeu.corps, 7, dt)
    const [dx, dz] = [Math.sin(boss.cap), Math.cos(boss.cap)]
    const vers = loin > LOIN || jusqua > 0 ? COURT : loin > A_DISTANCE + 1.5 ? MARCHE : 0
    const cote = vers > 0 ? 0 : TOURNE * sens
    const recule = vers === 0 && loin < A_DISTANCE - 1.5 ? -1.2 : 0
    boss.vx = dx * (vers + recule) + dz * cote
    boss.vz = dz * (vers + recule) - dx * cote
    boss.montrer(vers === COURT ? 'Lame en course' : vers > 0 || cote !== 0 ? 'Marche' : 'Garde lame', 0)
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

/** De près : deux coups de lame, puis un grand d'en haut, qu'on ne pare pas. */
function* entaille(combat: CombatDeBoss, jeu: Jeu): Script {
  const { boss } = combat
  yield* rodeur(combat, jeu, 2.4, 3.2)
  for (const coup of ENCHAINEMENT) {
    if (boss.desarconne > 0 || combat.loin(jeu) > 6.5) break
    boss.vx = boss.vz = 0
    combat.entailler(jeu, { prepare: coup.prepare, degats: coup.degats, imparable: 'imparable' in coup })
    while (boss.etat === 'attaque') {
      yield
      const { depuis, prepare } = boss
      boss.montrer(coup.geste, depuis < prepare ? (coup.touche * depuis) / prepare : coup.touche + ((1 - coup.touche) * (depuis - prepare)) / 0.35)
    }
  }
  boss.vx = boss.vz = 0
  // Contré ou trompé, il titube : c'est là qu'il est à découvert. Sinon il se reprend.
  yield* tituber(combat)
  yield* tenir(combat, 'Lame fendoir', 0.45, 0.95, 1)
}

/** Sa lame se gorge d'encre, puis lance un croissant qui traverse tout le toit. Deux à la suite, parfois trois. */
function* vague(combat: CombatDeBoss, jeu: Jeu): Script {
  const { boss } = combat
  const combien = boss.pv < boss.pvMax * 0.85 && combat.tirage() < 0.5 ? 3 : 2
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
  if (combat.parfaite) yield* punissable(combat, null, geste, place, OUVERT_DE_LOIN)
  else yield* tenir(combat, geste, 0.35, place, 1)
}

/** À découvert. S'il y a pris des coups, il se fond dans son encre ensuite, et repart à l'autre bout du toit. */
function* punissable(combat: CombatDeBoss, jeu: Jeu | null, geste: string, place: number, duree: number): Script {
  const avant = combat.boss.pv
  yield* aDecouvert(combat, geste, duree, place)
  combat.parfaite = false
  if (jeu && combat.boss.pv < avant) yield* repli(combat, jeu)
}

/** Il se fond dans son encre, et reparaît au plus loin d'elle. */
function* repli(combat: CombatDeBoss, jeu: Jeu): Script {
  const { boss } = combat
  boss.vx = boss.vz = 0
  boss.ouvert = false
  boss.fondu = true
  for (let t = 0; t < AILLEURS; t += yield) boss.montrer('Garde lame', 0)
  const { corps } = jeu
  const loin = (p: { x: number; z: number }) => Math.hypot(p.x - corps.x, p.z - corps.z)
  const { x, z } = [...REPLIS].sort((a, b) => loin(b) - loin(a))[0]!
  Object.assign(boss, { x, z, cap: Math.atan2(corps.x - x, corps.z - z), encaisse: 0 })
  boss.fondu = false
  yield* tenir(combat, 'Garde lame', 0.35, 0, 1, (dt) => boss.viser(jeu.corps, 8, dt))
}

const ATTAQUES: Readonly<Record<Attaque, (combat: CombatDeBoss, jeu: Jeu) => Script>> = { entaille, vague, pieux, ruee, cercle }

/** Selon la distance, mais jamais deux fois la même de suite. */
function choisir(combat: CombatDeBoss, jeu: Jeu, derniere: Attaque | null): Attaque {
  const loin = combat.loin(jeu)
  const envies = Object.entries(ENVIES[loin < PRES ? 0 : loin < LOIN ? 1 : 2]!).filter(([nom, envie]) => nom !== derniere && envie > 0) as [Attaque, number][]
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
    yield* ATTAQUES[attaque](combat, jeu)
    boss.ouvert = false
    yield* tituber(combat)
    yield* rodeur(combat, jeu, SOUFFLE[0] + (SOUFFLE[1] - SOUFFLE[0]) * combat.tirage())
    yield* tituber(combat)
    attaque = choisir(combat, jeu, attaque)
  }
}

/** Là où il reparaît après s'être fondu : des coins dégagés du toit. */
const REPLIS = [[-9, -7], [-9, 8], [6, -7], [6, 8], [-2, 11], [-2, -9]].map(([a, b]) => ({ x: TOIT.x + a!, z: TOIT.z + b! }))

/** Le milieu du toit de chaque voiture garée là-haut. */
const PERCHOIRS = [CAMIONNETTE, ...GAREES].map(({ modele, a, b, cap }) => {
  const { toit, recul } = MODELES[modele]
  return { x: TOIT.x + a, y: TOIT.y + toit, z: TOIT.z + b + (cap === 0 ? -recul : recul) }
})

/** Le toit du parking, entre les deux rangées de voitures : on peut y grimper, mais pas en sortir. */
export const TRAITRE: DefinitionDeBoss = {
  nom: 'Le traître',
  vie: 240,
  arene: { x: [TOIT.x - 20.3, TOIT.x + 17], z: [TOIT.z - 16.5, TOIT.z + 20], y: TOIT.y, haut: 9, perchoirs: PERCHOIRS },
  heros: { x: TOIT.x + 3, y: TOIT.y, z: TOIT.z, cap: -90 },
  boss: { x: TOIT.x - 5, y: TOIT.y, z: TOIT.z, cap: 90 },
  seuils: [2 / 3, 1 / 3],
  phases: [{ jusqua: 2 / 3, script: lame, riposte: (combat, jeu) => lame(combat, jeu, true) }],
}
