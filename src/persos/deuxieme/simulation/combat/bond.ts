import { angleCourt, borner, palier } from '../../../../commun/maths'
import { libre } from '../../../../simulation/adversaires/adversaires'
import type { Mannequin } from '../../../../simulation/adversaires/mannequin'
import { MARCHE, RAYON_PIEDS } from '../../../../simulation/corps'
import { chercherUnBord } from '../bord'
import type { Jeu, Mouvement } from '../jeu'
import { versLui } from './approche'
import { enHaut } from './en-l-air'

/** Plus près, un coup y suffit. En mètres. */
const TROP_PRES = 2.2
/** Il pousse, ou regarde, vers lui à cet angle près, en radians. Un regard plus haut que ça cherche un toit. */
const [VERS_LUI, VERS_UN_TOIT] = [0.6, 0.24]
/** Il n'est pas plus haut ni plus bas qu'elle que ça, en mètres. */
const [PLUS_HAUT, PLUS_BAS] = [2.5, 9]
/** Celui qui vole, même bas, elle va le rattraper jusque-là, et avant les autres : il compte pour plus près de tant. En mètres. */
const [MEME_BAS, LA_HAUT, D_ABORD] = [0.25, 10, 4]
/** Elle arrive : il plane encore ce temps-là, et elle garde de quoi rester avec lui, à cette vitesse vers le haut. En secondes et en m/s. */
const [PLANE, ELLE_AUSSI] = [0.55, 3.6]
/** Rattrapé pendant qu'il montait, il monte encore de ce qu'il aurait fait en ce temps-là, en secondes. Trop bas, elle l'emmène au moins à cette hauteur, en mètres. */
const [MONTE_ENCORE, ASSEZ_HAUT] = [0.12, 1.3]
/** Celui dont elle s'occupe déjà, elle le rejoint où que la caméra regarde : jusque-là, aussi haut ou aussi bas, en mètres. En poussant, elle va encore sur lui à cet angle près, en radians. */
const [SA_CIBLE, SI_HAUT, ENCORE_VERS_LUI] = [32, 16, 1.05]
/** Il pousse au moins d'autant pour choisir quelqu'un d'autre, ou s'échapper. */
const FRANCHEMENT = 0.5
/** Face à un boss : jusqu'où R1 la jette sur lui, en mètres, et de combien il passe avant une voiture à regard égal, en radians. */
const [PORTEE_DEVANT_UN_BOSS, LUI_D_ABORD] = [32, 0.08]
/** Un radian d'écart compte autant que ces mètres-là. */
const DE_TRAVERS = 9
/** Elle s'arrête à cette distance de lui, le poing armé. En mètres. */
const CONTRE_LUI = 1.15
/** Son bond ne dure jamais moins, ni plus, en secondes. */
const [AU_MOINS, AU_PLUS] = [0.16, 0.42]
/** L'explosion la jette d'un coup, tant de fois plus vite qu'en moyenne, puis son élan s'use. */
const JETEE = 1.7
/** Un mur l'a retenue un instant : elle rattrape son chemin sans dépasser cette vitesse, en m/s. */
const RATTRAPE = 78
/** Au milieu, ses pieds passent à cette hauteur du sol, par mètre. */
const RASE = 0.045

/** Un bond d'explosion vers quelqu'un. */
export interface Bond {
  readonly cible: Mannequin
  readonly depuis: { readonly x: number; readonly y: number; readonly z: number }
  readonly duree: number
  readonly loin: number
  readonly aGauche: boolean
  age: number
}

/**
 * Celui sur qui R1 la jetterait. En plein combat, c'est celui dont elle s'occupe, sans regarder la caméra, sauf s'il pousse franchement ailleurs : vers un autre, ou pour s'échapper.
 * Sinon, celui qu'il regarde. Celui qui vole passe avant les autres. Null : personne, et R1 vise la ville.
 */
export function chercherQuelquUn(jeu: Jeu): Mannequin | null {
  if (jeu.boss) return leBoss(jeu)
  const { ordres, pouvoirs: { combat, reglages } } = jeu
  const versUnToit = ordres.hausse > VERS_UN_TOIT
  const { actuelle } = combat.cible
  return combat.cible.choisir(jeu, {
    ...{ deTravers: DE_TRAVERS, vers: VERS_LUI, versLaSienne: ENCORE_VERS_LUI, franchement: FRANCHEMENT, regard: VERS_LUI, contre: 0, garde: Infinity },
    ailleurs: actuelle ? 'personne' : 'regard',
    convient: (lui, loin, haut) => {
      if (lui.enLAir && lui.doitSeRelever) return false
      if (lui === actuelle) return reglages.combat.bond > 0 && loin <= Math.max(SA_CIBLE, reglages.combat.bond) && Math.abs(haut) <= SI_HAUT && (lui.enLAir || loin > CONTRE_LUI)
      const vole = enHaut(jeu, lui, MEME_BAS)
      if (!vole && (versUnToit || !lui.surSesPieds || loin < TROP_PRES)) return false
      return loin <= reglages.combat.bond && haut <= (vole ? LA_HAUT : PLUS_HAUT) && haut >= -PLUS_BAS
    },
    avantage: (lui) => (enHaut(jeu, lui, MEME_BAS) ? D_ABORD : 0),
  })
}

/** Face à un boss, R1 suit le regard : lui si on le regarde, une voiture si on la regarde de plus près, rien sinon. */
function leBoss(jeu: Jeu): Mannequin | null {
  const { corps, ordres } = jeu
  const lui = jeu.boss!.boss
  const [ex, ey, ez] = [lui.x - corps.x, lui.y - corps.y, lui.z - corps.z]
  const loin = Math.hypot(ex, ez)
  if (!lui.debout || loin < TROP_PRES || loin > PORTEE_DEVANT_UN_BOSS || ey > LA_HAUT || !libre(jeu, lui)) return null
  const regard = ordres.regard ?? corps.cap
  const angle = Math.abs(angleCourt(Math.atan2(ex, ez) - regard))
  if (angle > VERS_LUI) return null
  const voiture = chercherUnBord(jeu)
  return voiture && Math.abs(angleCourt(Math.atan2(voiture.x - corps.x, voiture.z - corps.z) - regard)) < angle - LUI_D_ABORD ? null : lui
}

/** R1 vers quelqu'un : une seule main explose dans son dos, et la jette contre lui, ramassée, l'autre poing déjà armé. S'il vole, elle le rattrape en l'air. */
export const bond: Mouvement = {
  nom: 'bond',
  tient: true,
  coupe: true,
  intouchable: true,

  peutCommencer(jeu) {
    const { pouvoirs, pouvoirs: { combat } } = jeu
    // Un coup déjà parti porte d'abord.
    if (combat.frappe && (!combat.frappe.touche || combat.frappe.arret > 0)) return false
    return pouvoirs.peutExploser(jeu) && chercherQuelquUn(jeu) !== null
  },

  commencer(jeu) {
    const { corps, terrain, pouvoirs, pouvoirs: { combat, reglages } } = jeu
    const cible = chercherQuelquUn(jeu)!
    const { dx, dz, loin } = versLui(jeu, cible)
    const { x, y, z } = corps
    const chemin = Math.hypot(loin - CONTRE_LUI, cible.y - y)
    pouvoirs.neRienCharger()
    pouvoirs.elan = pouvoirs.frappe = null
    pouvoirs.propulsionDemandee = 0
    pouvoirs.depuisPropulsion = 0
    pouvoirs.bond = { cible, depuis: { x, y, z }, duree: borner(chemin / reglages.combat.vitesse, AU_MOINS, AU_PLUS), loin: chemin, aGauche: combat.aGauche, age: 0 }
    if (cible.enLAir) {
      const sol = terrain.sol(cible.x, cible.z, RAYON_PIEDS, cible.y + MARCHE)?.hauteur ?? -Infinity
      cible.suspendre(Math.max(sol + ASSEZ_HAUT, cible.y + borner(cible.vy * MONTE_ENCORE, 0, 1)), pouvoirs.bond.duree + PLANE)
    }
    combat.cible.retenir(cible)
    // Un mannequin d'encre rattrapé en vol peut encore se battre.
    if (!cible.humain) cible.vaincu = false
    cible.vise = true
    jeu.verrou = 0
    corps.quitterLeSol()
    jeu.signaler({ nom: 'explosion', genre: 'bond', dx, dy: 0, dz, force: 0.7, tour: 0 })
  },

  finir({ pouvoirs }) {
    if (pouvoirs.bond) pouvoirs.bond.cible.vise = false
    pouvoirs.bond = null
  },

  avancer(jeu, dt) {
    const { corps, terrain, pouvoirs, pouvoirs: { combat } } = jeu
    const { cible, depuis, duree, loin } = pouvoirs.bond!
    pouvoirs.bond!.age += dt
    const part = Math.min(1, pouvoirs.bond!.age / duree)
    const { dx, dz } = versLui(jeu, cible)
    const va = 1 - (1 - part) ** JETEE
    const but = { x: cible.x - dx * CONTRE_LUI, z: cible.z - dz * CONTRE_LUI }
    const sol = cible.enLAir ? cible.y : (terrain.sol(but.x, but.z, RAYON_PIEDS, cible.y + MARCHE)?.hauteur ?? cible.y)
    const rase = RASE * loin * Math.sin(Math.PI * va)
    const [ex, ey, ez] = [depuis.x + (but.x - depuis.x) * va - corps.x, depuis.y + (sol - depuis.y) * va + rase - corps.y, depuis.z + (but.z - depuis.z) * va - corps.z]
    const pas = part < 1 ? Math.min(1, (RATTRAPE * dt) / (Math.hypot(ex, ey, ez) || 1)) : 1
    corps.porter(corps.x + ex * pas, corps.y + ey * pas, corps.z + ez * pas, dt)
    corps.sortirDesMurs(terrain)
    const ici = terrain.sol(corps.x, corps.z, RAYON_PIEDS, corps.y + MARCHE)?.hauteur
    if (ici !== undefined && ici > corps.y) corps.y = ici
    jeu.tournerVers(dx, dz, dt * (1 + palier(0, 0.3, part)))
    // Un coup demandé en route part en arrivant.
    if (part < 1) {
      if (combat.demande > 0) combat.demande = Math.max(combat.demande, duree)
      return null
    }
    const pied = terrain.sol(corps.x, corps.z, RAYON_PIEDS, corps.y + MARCHE)
    if (pied && pied.hauteur > corps.y - MARCHE) corps.prendrePied(pied)
    corps.filer(Math.atan2(dx, dz), 0)
    corps.vy = cible.enLAir ? ELLE_AUSSI : 0
    jeu.sommet = corps.y
    jeu.tempsEnLAir = 0
    if (combat.demande > 0 && (corps.auSol || cible.enLAir)) return 'coup'
    return corps.auSol ? 'course' : 'chute'
  },
}
