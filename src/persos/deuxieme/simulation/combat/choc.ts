import type { Mannequin } from '../../../../simulation/adversaires/mannequin'
import { MARCHE, RAYON, RAYON_PIEDS } from '../../../../simulation/corps'
import type { GenreDExplosion } from '../evenements'
import type { Jeu } from '../jeu'
import type { Frappe } from './combat'
import { type Coup, effetDe } from './coups'

/** Plus loin que ça de sa place, en mètres, elle le manque. */
const MANQUE = 0.8
/** Un petit coup d'avant le vrai : tout s'arrête à peine. Celui qui le jette dans un mur, ou le plie, pèse un peu plus. En secondes. */
const [ARRET_LEGER, ARRET_AVANT] = [0.03, 0.055]
/** Sans rien de plus, il le secoue à peine, et ne le repousse presque pas. */
const SECOUE = { reaction: 'secousse', pousse: 0.6 } as const
/** Il touche le mur : tout tremble, et il en revient à cette vitesse, sonné. En secondes et en m/s. */
const [ARRET_AU_MUR, REVIENT, CHOC] = [0.05, 5.5, 9]
/** Il a le dos contre le mur quand son milieu en est à cette distance de plus que sa largeur. En mètres. */
const TOUT_CONTRE = 0.06

/** Ses explosions partent à leur moment. Pour une seule main, elle pousse du côté où elle tourne. */
export function exploser(jeu: Jeu, frappe: Frappe): void {
  const { coup: { souffles = [] }, dx, dz, aGauche, place } = frappe
  const souffle = souffles[frappe.explosions]
  if (!souffle || place < souffle.a - 1e-6) return
  frappe.explosions++
  const cote = aGauche ? -1 : 1
  const { genre, ...vers } = {
    jet: { genre: 'jet', dx, dy: 0, dz },
    dessous: { genre: 'jet', dx: 0, dy: 1, dz: 0 },
    côté: { genre: 'main', dx: dz * cote, dy: 0, dz: -dx * cote },
    poing: { genre: 'poing', dx: 0, dy: -1, dz: 0 },
    fracas: { genre: 'fracas', dx: 0, dy: 1, dz: 0 },
    talon: { genre: 'talon', dx: 0, dy: 1, dz: 0 },
    encastre: { genre: 'encastre', dx: -dx, dy: 0, dz: -dz },
  }[souffle.genre] as { genre: GenreDExplosion; dx: number; dy: number; dz: number }
  jeu.signaler({ nom: 'explosion', genre, ...vers, force: 1, tour: 0 })
}

/** Trop loin, ou déjà par terre : elle le manque. */
const manque = ({ corps }: Jeu, cible: Mannequin, distance: number): boolean => !cible.surSesPieds || Math.hypot(cible.x - corps.x, cible.z - corps.z) > distance + MANQUE

/** Un de ses coups d'avant le vrai porte déjà. */
export function effleurer(jeu: Jeu, frappe: Frappe): void {
  const { coup: geste, cible, dx, dz } = frappe
  const un = geste.avant?.[frappe.avant]
  if (!un || frappe.place < un.a) return
  frappe.avant++
  if (!cible || manque(jeu, cible, un.distance ?? geste.distance)) return
  const aGauche = un.autre ? !frappe.aGauche : frappe.aGauche
  const pare = cible.etat === 'couvert' && !geste.derriere
  frappe.arret = un.fait ? ARRET_AVANT : ARRET_LEGER
  const { reaction, pousse } = un.fait ?? SECOUE
  if (pare) cible.parer(dx, dz, frappe.arret, false)
  else cible.bousculer(reaction, aGauche, pousse, dx, dz, frappe.arret)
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
  if (geste.rayon) autour(jeu, frappe, geste.rayon)
  if (!cible) return
  corps.filer(Math.atan2(dx, dz), 0)
  corps.vy = 0
  const sol = terrain.sol(corps.x, corps.z, RAYON_PIEDS, corps.y + MARCHE)
  if (sol && sol.hauteur > corps.y - MARCHE) corps.prendrePied(sol)
  jeu.sommet = corps.y
  jeu.tempsEnLAir = 0
  if (manque(jeu, cible, geste.distance)) {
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
  } else {
    const { cap } = cible
    porter(geste, aGauche, cible, dx, dz, frappe.arret)
    // Pris dans le dos, il ne se retourne pas : il se cambre.
    if (geste.contourne && !cible.vaincu) cible.cap = cap
  }
  const { x, y, z } = cible
  jeu.signaler({ nom: 'touché', coup: geste, aGauche, pare, leger: false, x, y: y + geste.hauteur, z, dx, dz })
  if (!pare && cible.vaincu) adversaires.achever(jeu, cible, frappe.arret)
}

function porter(geste: Coup, aGauche: boolean, lui: Mannequin, dx: number, dz: number, arret: number): void {
  lui.recevoir(effetDe(geste, aGauche, lui.aBout), dx, dz, arret, 0)
  if (geste.renverse && lui.etat === 'projeté') lui.lance = lui.jete = true
}

/** Le sol saute sous elle : tous ceux qui sont autour volent aussi. */
function autour(jeu: Jeu, { coup: geste, aGauche, cible }: Frappe, rayon: number): void {
  const { corps, adversaires, pouvoirs: { reglages } } = jeu
  const arret = (geste.arret * reglages.combat.arret) / 100
  for (const lui of adversaires.mannequins) {
    const [ex, ez] = [lui.x - corps.x, lui.z - corps.z]
    const loin = Math.hypot(ex, ez) || 1
    if (lui === cible || !lui.surSesPieds || loin > rayon || Math.abs(lui.y - corps.y) > 1) continue
    porter(geste, aGauche, lui, ex / loin, ez / loin, arret)
    if (lui.vaincu) adversaires.achever(jeu, lui, arret)
  }
}
