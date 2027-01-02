import type { Effet } from '../../../../simulation/adversaires/effets'
import type { Mannequin } from '../../../../simulation/adversaires/mannequin'
import { MARCHE, RAYON, RAYON_PIEDS } from '../../../../simulation/corps'
import { souffleDuCoup } from '../../../../simulation/physique/coups'
import type { Evenement, GenreDExplosion } from '../evenements'
import type { Jeu } from '../jeu'
import type { Frappe } from './combat'
import { type Coup, effetDe, type Souffle } from './coups'

/** Plus loin que ça de sa place, en mètres, elle le manque. */
const MANQUE = 0.8
/** Un petit coup d'avant le vrai : tout s'arrête à peine. Celui qui le jette dans un mur, ou le plie, pèse un peu plus. En secondes. */
const [ARRET_LEGER, ARRET_AVANT] = [0.03, 0.055]
/** Sans rien de plus, il le secoue à peine, et ne le repousse presque pas. */
const SECOUE = { reaction: 'secousse', pousse: 0.6 } as const
/** Il touche le mur : tout tremble, et il en revient à cette vitesse, sonné. En secondes et en m/s. */
const [ARRET_AU_MUR, REVIENT, CHOC] = [0.05, 5.5, 9]
/** Son poing lancé de côté : de combien vers l'avant, et en travers. Et à bout portant, sa paume explose de haut en bas. */
const [EN_TRAVERS, VERS_LE_BAS] = [[0.6, 0.8], [0.6, 0.8]] as const
/** Une main la pousse encore, ou un contre commence : son explosion n'a que cette part de sa force, et ne la cache pas. */
const UN_PEU = 0.5
/** Là-haut, elle le manque s'il est plus haut ou plus bas que prévu d'autant, en mètres. */
const TROP_BAS = 1.3
/** Il a le dos contre le mur quand son milieu en est à cette distance de plus que sa largeur. En mètres. */
const TOUT_CONTRE = 0.06

/** Ses explosions partent à leur moment. Pour une seule main, elle pousse du côté où elle tourne. */
export function exploser(jeu: Jeu, frappe: Frappe): void {
  const souffle = frappe.coup.souffles?.[frappe.explosions]
  if (!souffle || frappe.place < souffle.a - 1e-6) return
  frappe.explosions++
  signalerUnSouffle(jeu, souffle.genre, frappe)
}

/** Une explosion part : `dx`, `dz`, là où elle frappe. `plus` : ce qui change de ce que ce genre-là fait d'habitude. */
export function signalerUnSouffle(jeu: Jeu, souffle: Souffle, { dx, dz, aGauche }: Pick<Frappe, 'dx' | 'dz' | 'aGauche'>, plus: Partial<Pick<Extract<Evenement, { nom: 'explosion' }>, 'mains' | 'pied' | 'ou' | 'force'>> = {}): void {
  const cote = aGauche ? -1 : 1
  const { genre, ...vers } = {
    jet: { genre: 'jet', dx, dy: 0, dz },
    dessous: { genre: 'jet', dx: 0, dy: 1, dz: 0 },
    côté: { genre: 'main', dx: dz * cote, dy: 0, dz: -dx * cote },
    poing: { genre: 'poing', dx: 0, dy: -1, dz: 0 },
    fracas: { genre: 'fracas', dx: 0, dy: 1, dz: 0 },
    talon: { genre: 'talon', dx: 0, dy: 1, dz: 0 },
    encastre: { genre: 'encastre', dx: -dx, dy: 0, dz: -dz },
    décolle: { genre: 'décolle', dx: 0, dy: 1, dz: 0 },
    accélère: { genre: 'poing', dx: dx * EN_TRAVERS[0] + dz * cote * EN_TRAVERS[1], dy: 0, dz: dz * EN_TRAVERS[0] - dx * cote * EN_TRAVERS[1] },
    détone: { genre: 'détone', dx: -dx * VERS_LE_BAS[0], dy: VERS_LE_BAS[1], dz: -dz * VERS_LE_BAS[0] },
    plonge: { genre: 'jet', dx: 0, dy: -1, dz: 0 },
    soulève: { genre: 'détone', dx: 0, dy: -1, dz: 0 },
    pousse: { genre: 'poing', dx, dy: 0, dz, force: UN_PEU },
    pivote: { genre: 'poing', dx: -dz, dy: 0, dz: dx, force: UN_PEU, mains: [1] },
    heurt: { genre: 'poing', dx: -dx, dy: 0, dz: -dz, force: UN_PEU },
    redresse: { genre: 'décolle', dx: 0, dy: 1, dz: 0, force: UN_PEU },
    face: { genre: 'détone', dx: -dx, dy: 0, dz: -dz, force: 0.85 },
    'dans son dos': { genre: 'détone', dx: -dx, dy: 0, dz: -dz, force: UN_PEU },
    paumes: { genre: 'détone', dx: -dx, dy: 0, dz: -dz, force: UN_PEU },
    claque: { genre: 'claque', dx: 0, dy: -1, dz: 0 },
    canon: { genre: 'canon', dx: -dx, dy: 0, dz: -dz },
    météore: { genre: 'canon', dx: 0, dy: 1, dz: 0 },
    cratère: { genre: 'cratère', dx: 0, dy: 1, dz: 0 },
  }[souffle] as { genre: GenreDExplosion; dx: number; dy: number; dz: number; force?: number; mains?: readonly number[] }
  jeu.signaler({ nom: 'explosion', force: 1, ...vers, ...plus, genre, tour: 0 })
}

/** Une fois touché, il est derrière elle : elle lui est passée dessous, ou c'est lui qui lui passe par-dessus. */
export const passeDerriere = ({ elance, parDessus }: Coup): boolean => parDessus === true || elance?.apres?.genre === 'dessous'

/** Trop loin, ou déjà par terre : elle le manque. */
function manque({ corps }: Jeu, cible: Mannequin, { distance, enLAir }: Pick<Coup, 'distance' | 'enLAir'>): boolean {
  if (enLAir ? !cible.debout || Math.abs(cible.y + enLAir.dessus - corps.y) > TROP_BAS : !cible.surSesPieds) return true
  return Math.hypot(cible.x - corps.x, cible.z - corps.z) > distance + MANQUE
}

/** Un de ses coups d'avant le vrai porte déjà. */
export function effleurer(jeu: Jeu, frappe: Frappe): void {
  const { coup: geste, cible, dx, dz } = frappe
  const un = geste.avant?.[frappe.avant]
  if (!un || frappe.place < un.a) return
  frappe.avant++
  jeu.souffler(souffleDuCoup(jeu.corps, dx, dz, { genre: 'encaisse', miroir: false, ...(un.fait ?? SECOUE) }))
  if (!cible || manque(jeu, cible, { ...geste, distance: un.distance ?? geste.distance })) return
  const aGauche = un.autre ? !frappe.aGauche : frappe.aGauche
  const pare = cible.etat === 'couvert' && !geste.derriere && !geste.elance
  frappe.arret = un.fait ? ARRET_AVANT : ARRET_LEGER
  const { reaction, pousse } = un.fait ?? SECOUE
  if (pare) cible.parer(dx, dz, frappe.arret, false)
  else if (geste.enLAir) cible.recevoir({ ...(geste.effet as Effet & { genre: 'suspend' }), pousse, monte: 0 }, dx, dz, frappe.arret, jeu.pouvoirs.reglages.combat.suspension)
  else cible.bousculer(reaction, aGauche, pousse, dx, dz, frappe.arret)
  if (!pare) jeu.pouvoirs.combat.jauge.gagner(jeu, 'leger')
  jeu.signaler({ nom: 'touché', coup: geste, aGauche, pare, leger: !un.fait, x: cible.x, y: cible.y + (un.hauteur ?? geste.hauteur), z: cible.z, dx, dz })
}

/** Envoyé dans le mur, il s'y écrase. Puis elle est déjà contre lui, ou il en revient vers elle. */
export function heurterLeMur(jeu: Jeu, frappe: Frappe): void {
  const { coup: { auMur }, cible, dx, dz } = frappe
  if (!auMur || !cible || frappe.avant === 0 || frappe.auMur || cible.arret > 0 || !cible.surSesPieds) return
  const { x, y, z } = cible
  if (!jeu.terrain.mur(x + dx * TOUT_CONTRE, z + dz * TOUT_CONTRE, RAYON, y + MARCHE, y + 1.6)) return
  frappe.auMur = true
  cible.bousculer('visage', frappe.aGauche, auMur === 'le suit' ? 0 : -REVIENT, dx, dz, ARRET_AU_MUR)
  jeu.signaler({ nom: 'mannequin écrasé', x, y, z, cap: Math.atan2(-dx, -dz), mur: true, choc: CHOC, sonne: true })
}

/** Son coup porte. Il l'encaisse, ou le pare. */
export function toucher(jeu: Jeu, frappe: Frappe): void {
  const { corps, terrain, adversaires, pouvoirs: { combat, reglages } } = jeu
  const { coup: geste, dx, dz, aGauche, cible } = frappe
  frappe.touche = true
  // En tombant, c'est quand elle touche le sol qu'il saute.
  if (geste.rayon && !geste.enLAir) renverser(jeu, frappe, geste.rayon)
  jeu.souffler(souffleDuCoup(corps, dx, dz, geste.effet, geste.rayon))
  if (!cible) return
  const [arriere, haut] = geste.enLAir?.recul ?? [0, 0]
  corps.filer(Math.atan2(-dx, -dz), arriere)
  corps.vy = haut
  const sol = geste.enLAir ? null : terrain.sol(corps.x, corps.z, RAYON_PIEDS, corps.y + MARCHE)
  if (sol && sol.hauteur > corps.y - MARCHE) corps.prendrePied(sol)
  jeu.sommet = corps.y
  jeu.tempsEnLAir = 0
  if (manque(jeu, cible, geste)) {
    cible.vise = false
    frappe.cible = null
    return
  }
  frappe.arret = (geste.arret * reglages.combat.arret) / 100
  combat.depuisTouche = 0
  if (geste.enLAir) jeu.rendreLesSauts()
  adversaires.menace.reveiller(jeu)
  if (geste.enLAir && cible.enLAir) compterLaHaut(cible, geste)
  // Lancée, elle passe à travers une garde.
  const pare = cible.etat === 'couvert' && !geste.elance
  if (pare) {
    cible.parer(dx, dz, frappe.arret, geste.ouvre === true)
    combat.recommencer()
  } else {
    const { cap } = cible
    combat.jauge.gagner(jeu, 'coup')
    porter(jeu, geste, aGauche, cible, dx, dz, frappe.arret)
    // Pris dans le dos, il ne se retourne pas : il se cambre.
    if (geste.contourne && !cible.vaincu) cible.cap = cap
  }
  // Elle va se retourner.
  if (passeDerriere(geste)) Object.assign(frappe, { dx: -dx, dz: -dz })
  const { x, y, z } = cible
  jeu.signaler({ nom: 'touché', coup: geste, aGauche, pare, leger: false, x, y: y + geste.hauteur, z, dx, dz })
  if (!pare && cible.vaincu) adversaires.achever(jeu, cible, frappe.arret)
}

/** Un coup de plus là-haut. Celui qui le renvoie au sol est le dernier : il faudra qu'il se relève. */
function compterLaHaut(lui: Mannequin, { enLAir, effet }: Coup): void {
  lui.envol++
  if (effet.genre === 'projette' && !enLAir!.repousse) lui.doitSeRelever = true
}

function porter({ pouvoirs: { reglages } }: Jeu, geste: Coup, aGauche: boolean, lui: Mannequin, dx: number, dz: number, arret: number): void {
  // Un contre ouvre lui-même sa garde : il ne le tue pas pour autant.
  lui.recevoir(effetDe(geste, aGauche, lui.sansDefense && !geste.contre), dx, dz, arret, reglages.combat.suspension)
  if (geste.renverse && lui.etat === 'projeté') lui.lance = lui.jete = true
}

/** Tous ceux qui sont à cette distance d'elle y passent aussi. `atteint` : ce qui peut encore les en protéger. */
export function renverser(jeu: Jeu, frappe: Frappe, rayon: number, atteint: (lui: Mannequin) => boolean = () => true): void {
  const { corps, adversaires } = jeu
  const { cible } = frappe
  for (const lui of adversaires.mannequins) {
    const [ex, ez] = [lui.x - corps.x, lui.z - corps.z]
    const loin = Math.hypot(ex, ez) || 1
    if (lui === cible || !lui.surSesPieds || loin > rayon || Math.abs(lui.y - corps.y) > 1 || !atteint(lui)) continue
    prendre(jeu, frappe, lui, ex / loin, ez / loin)
  }
}

/** Un de plus y passe, poussé par là. */
export function prendre(jeu: Jeu, { coup, aGauche }: Frappe, lui: Mannequin, dx: number, dz: number): void {
  const geste = coup.auxAutres ? { ...coup, effet: coup.auxAutres } : coup
  const arret = (geste.arret * jeu.pouvoirs.reglages.combat.arret) / 100
  porter(jeu, geste, aGauche, lui, dx, dz, arret)
  jeu.signaler({ nom: 'touché', coup, aGauche, pare: false, leger: true, x: lui.x, y: lui.y + geste.hauteur, z: lui.z, dx, dz })
  if (lui.vaincu) jeu.adversaires.achever(jeu, lui, arret)
}
