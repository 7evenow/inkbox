import { angleCourt, approcher, borner, melanger, palier } from '../../../../commun/maths'
import { libre } from '../../../../simulation/adversaires/adversaires'
import type { Effet } from '../../../../simulation/adversaires/effets'
import type { Mannequin } from '../../../../simulation/adversaires/mannequin'
import { MARCHE, RAYON_PIEDS } from '../../../../simulation/corps'
import { dirigerEnLair, seRecevoir } from '../../../../simulation/mouvements/en-lair'
import { souffleDuCoup } from '../../../../simulation/physique/coups'
import type { Jeu, Mouvement } from '../jeu'
import { lacher as lacherLeFouet } from './attraper'
import { nouvelleFrappe } from './combat'
import { BALAYAGE, COUDE, type Coup, DEJA_ARME, FORT, GENOU, type NomDeCoup } from './coups'
import { ecraserLeSol, elan, plonger } from './elan'
import { coupDeFlaque, enSElancant, verser, veutLaFlaque } from './flaque'
import { frapper } from './lasso'
import { TOUTES_LES_RIPOSTES } from './ripostes'

/** Dans le vide, il garde au moins cette allure en avant. En l'air, son premier coup le porte : il pèse cette part de son poids. */
const [ALLURE, LEGER] = [3.5, 0.25]
/** Après avoir touché, il avance encore un peu. En l'air, il suit sa cible. En m/s. */
const [DANS_LA_FOULEE, SUIT] = [2.4, 1.2]
/** Il pousse ailleurs : il repart en courant à cette part de sa vitesse de croisière. */
const RELANCE = 0.8
/** Il n'a pas la place de descendre plus que ça pour frapper au sol. */
const DESCEND = 6
/** Il se tourne vers sa cible à cette vitesse, en radians par seconde. */
const PIVOT = 30
/** Un mur l'a retardé : il rattrape sa cible au plus à tant de fois sa vitesse. Encore plus loin que ça d'elle, en mètres, il la manque. */
const [POINTE, MANQUE] = [1.6, 0.8]
/** Tiré par son fouet, à quel point il accélère : 1, il garde la même vitesse. */
const ARRACHEMENT = 1.25
/** Ces coups-là la poussent des deux pieds : il repart en arrière, à cette vitesse, jusqu'à ce qu'il se repose. */
const PIEDS_JOINTS: readonly NomDeCoup[] = ['Appui', 'Fronde', 'Fouet pieds']
const [RECULE, REPOSE] = [3.4, 0.88]
/** Il finit ces coups sans avancer : il tient l'autre, ou tourne sur un pied. */
const SUR_PLACE: readonly NomDeCoup[] = ['Chute poing', 'Chute lame', 'Chute massue', 'Genou', 'Roue', 'Rafale', 'Balayage', 'Tornade', 'Lame moisson', 'Lame eclair', 'Toupie', 'Pieux', 'Couronne', 'Harpon', 'Echasses', 'Paume', 'Cyclone', ...TOUTES_LES_RIPOSTES.map(({ nom }) => nom)]
/** Arrachée du sol par un tentacule, sa cible part doucement puis de plus en plus vite, et passe à cette hauteur, en mètres. */
const [TIRE, ARRACHE] = [1.7, 0.45]
/** Après le marteau, il redescend aussitôt, à cette vitesse. */
const REDESCEND = 5
/** Il enchaîne si le coup d'avant a fini il y a moins de ce temps, en secondes. */
const LIE = 0.05
/** Il retient un coup lourd : il s'arrête à cette vivacité, en m/s². Même lâché tout de suite, il se ramasse d'abord : il le charge de cette part. */
const [CAMPE, RAMASSE] = [40, 0.28]
/** Quand il recule en chargeant, il lui faut du sol à cette distance derrière lui, en mètres. */
const UN_PAS = 0.6
/** Plus loin que ça, ce que son coup lourd envoie devant lui fait seul le chemin. Un coup lourd vise jusque-là. En mètres. */
const [TOUT_SEUL, AU_LOIN] = [3.4, 14]
/** Sans personne dessous, ces coups-là finissent dans le sol. */
const DANS_LE_SOL: readonly NomDeCoup[] = ['Lame fendoir', 'Lame guillotine', 'Paume']
/** Un coup qui touche encore reprend ceux qui sont à cette hauteur au-dessus de lui, en mètres. */
const EN_L_AIR = 3

/** Frapper : il file vers le mannequin le plus proche, et chaque coup appelle le suivant. */
export const coup: Mouvement = {
  nom: 'coup',
  tient: true,
  coupe: true,
  sec: true,

  peutCommencer(jeu) {
    const { corps, terrain } = jeu
    const { combat } = jeu.pouvoirs
    if (combat.demande <= 0 || !corps.peutSeRelever(terrain)) return false
    // Emporté par une prise ou un pouvoir, il ne le lâche que pour frapper quelqu'un.
    return !jeu.tient || combat.viser(jeu) !== null || elan(jeu) !== null || veutLaFlaque(jeu)
  },

  commencer(jeu) {
    const { corps } = jeu
    const { combat } = jeu.pouvoirs
    // Son élan lui donne un coup à part. Emporté par une riposte ou par son fouet, le sien est déjà choisi.
    const encre = combat.riposte ? null : coupDeFlaque(jeu)
    const elance = combat.riposte || encre ? null : elan(jeu, jeu.precedent)
    const riposte = combat.riposte ?? encre ?? elance
    combat.riposte = null
    if (riposte) combat.enchainement.recommencer()
    const garde = !riposte && (combat.veutLeSoulever(jeu) || combat.veutAppuyerFort(jeu))
    const cible = riposte ? riposte.lui : combat.viser(jeu, garde && combat.style !== 'normale' ? AU_LOIN : undefined)
    const { dx, dz } = encre ?? versElle(jeu, cible) ?? { dx: Math.sin(corps.cap), dz: Math.cos(corps.cap) }
    const choisi = riposte ? riposte.coup : combat.enchainement.choisir(jeu, cible, combat.style, garde)
    const retenu = choisi.charge !== undefined
    combat.demande = 0
    if (garde || encre || elance) combat.depuisAppui = Infinity
    // Un coup lourd, lui, prend le temps de s'armer.
    const lie = combat.enchainement.depuis < LIE && !retenu
    combat.frappe = nouvelleFrappe({ coup: choisi, cible, dx, dz, y: corps.y, porte: combat.repose, lie, retenu })
    mesurer(jeu)
    if (combat.style === 'normale') combat.formes.rentrer(jeu, true)
    else combat.formes.sortir(jeu, true)
    combat.repose = false
    if (cible) prevenir(jeu, cible, choisi)
    // Il arrive de dos : l'animation part déjà tournée.
    if (choisi === COUDE) corps.cap = Math.atan2(dx, dz)
    if (cible) cible.vise = true
    else if (corps.auSol && !elance && !encre) corps.filer(Math.atan2(dx, dz), Math.max(ALLURE, corps.vitesse * 0.7))
    if (!corps.auSol || (cible && cible.enLAir)) corps.quitterLeSol()
    jeu.verrou = 0
    jeu.signaler({ nom: 'coup', coup: choisi.nom })
  },

  finir(jeu) {
    const { terrain } = jeu
    const { combat, reglages } = jeu.pouvoirs
    const { cible } = combat.frappe
    if (cible) cible.vise = false
    lacherLeFouet(jeu)
    // Interrompu pendant qu'il l'amène à lui, il le lâche.
    if (cible?.etat === 'tenu') cible.poser(terrain, reglages.combat.suspension)
    combat.enchainement.depuis = 0
  },

  avancer(jeu, dt) {
    const { corps } = jeu
    const { combat } = jeu.pouvoirs
    const { frappe } = combat
    if (frappe.arret > 0) {
      frappe.arret -= dt
      return null
    }
    // La touche reste enfoncée : ce coup devient celui qui envoie en l'air, ou en appelle un lourd.
    if (combat.veutLeSoulever(jeu) || (combat.special === 'plonge' && frappe.coup.flaque !== 'plonge')) return 'coup'
    if (combat.veutAppuyerFort(jeu)) return frapper(jeu)

    const { coup: geste, cible } = frappe
    const { touche, duree } = geste
    if (!frappe.touche) {
      if (retenir(jeu, dt)) return corps.auSol ? null : 'chute'
      if (geste.plonge) {
        jeu.tournerVers(frappe.dx, frappe.dz, dt)
        if (!plonger(jeu, dt)) return null
        frappe.place = touche
        ecraserLeSol(jeu)
        toucher(jeu)
        return null
      }
      const avant = frappe.place
      frappe.place = Math.min(touche, avant + (touche * dt) / frappe.approche)
      const plongeon = geste.flaque === 'plonge'
      if (plongeon) combat.flaque.filerDessous(jeu, frappe.place / touche, dt)
      else jeu.tournerVers(frappe.dx, frappe.dz, dt * (PIVOT / 18))
      const choc = cible || plongeon ? null : porter(jeu, dt)
      if (plongeon) corps.vy = 0
      else if (cible && geste.accroche) amener(jeu, cible, geste.accroche, dt)
      else if (cible) foncer(jeu, cible, avant, dt)
      if (choc !== null) return seRecevoir(jeu, choc)
      if (frappe.place >= touche - 1e-6) toucher(jeu)
      return null
    }

    frappe.place = Math.min(1, frappe.place + dt / duree)
    retoucher(jeu)
    const fini = frappe.place >= geste.suite
    if (combat.demande > 0 && fini) return frapper(jeu)
    // Dès que le coup a porté, un saut le relance où il veut.
    if (jeu.sautDemande > 0 && jeu.appuiNeuf) {
      if (corps.auSol) return 'saut'
      if (jeu.sautsEnLAir > 0) return 'second saut'
    }
    const choc = cible ? poursuivre(jeu, dt) : porter(jeu, dt)
    if (choc !== null) return seRecevoir(jeu, choc)
    if (fini && (corps.auSol ? jeu.ordres.force > 0 : !cible || geste.effet.genre === 'projette')) return sortir(jeu)
    return frappe.place >= 1 ? sortir(jeu) : null
  },
}

/** Sa cible voit venir le coup : elle se couvre, ou se fait attraper. */
function prevenir(jeu: Jeu, cible: Mannequin, choisi: Coup): void {
  if (choisi === GENOU && cible.etat !== 'couvert') cible.saisir()
  else if (!choisi.casse && choisi !== COUDE && jeu.adversaires.menace.seCouvre(jeu, cible)) cible.seCouvrir()
}

/** Vers sa cible, ou là où veut le joueur. Null s'il est déjà sur elle. */
function versElle(jeu: Jeu, cible: Mannequin | null): { dx: number; dz: number } | null {
  const [ex, ez] = cible ? [cible.x - jeu.corps.x, cible.z - jeu.corps.z] : versOu(jeu)
  const loin = Math.hypot(ex, ez)
  return loin > 0.05 ? { dx: ex / loin, dz: ez / loin } : null
}

/** D'ici : à quelle distance d'elle son coup touchera, et le temps qu'il met à y arriver. */
function mesurer(jeu: Jeu): void {
  const { corps } = jeu
  const { reglages, combat: { frappe, style } } = jeu.pouvoirs
  const { cible, lie, coup: { distance, pres = distance, duree, touche, vite } } = frappe
  const loin = cible ? Math.hypot(cible.x - corps.x, cible.z - corps.z) : 0
  frappe.distance = borner(loin, pres, distance)
  const chemin = cible ? Math.hypot(Math.max(0, loin - frappe.distance), cible.y - corps.y) : 0
  // À mains nues, l'élan déjà pris est autant de temps gagné : sans ça, chaque coup enchaîné partirait au ralenti.
  const reste = lie && style === 'normale' ? 1 - DEJA_ARME : 1
  frappe.approche = Math.max(duree * touche * reste, chemin / (vite ?? reglages.combat.elan * enSElancant(jeu)))
}

/** Touche gardée, il retient son coup lourd, campé sur ses jambes. Il peut encore changer de cible. Vrai tant qu'il le retient. */
function retenir(jeu: Jeu, dt: number): boolean {
  const { corps, terrain } = jeu
  const { combat } = jeu.pouvoirs
  const { frappe } = combat
  if (!frappe.retenu) return false
  const { onde, loin, charge } = frappe.coup
  const cible = combat.viser(jeu, onde || loin ? AU_LOIN : undefined)
  if (frappe.cible) frappe.cible.vise = false
  if (cible) cible.vise = true
  Object.assign(frappe, { cible }, versElle(jeu, cible))
  const deja = frappe.charge
  if (!combat.charger(jeu, dt, RAMASSE)) {
    lacher(jeu)
    return false
  }
  jeu.tournerVers(frappe.dx, frappe.dz, dt)
  const recule = (charge!.recule ?? 0) * (palier(0, 1, frappe.charge) - palier(0, 1, deja))
  if (recule > 0 && duSolDerriere(jeu)) corps.filer(Math.atan2(-frappe.dx, -frappe.dz), recule / dt)
  else corps.filer(corps.direction, approcher(corps.vitesse, 0, CAMPE * dt))
  corps.suivreLeSol(terrain, dt)
  return true
}

/** Il peut reculer d'un pas sans tomber. */
function duSolDerriere({ corps, terrain, pouvoirs: { combat: { frappe } } }: Jeu): boolean {
  const sol = terrain.sol(corps.x - frappe.dx * UN_PAS, corps.z - frappe.dz * UN_PAS, RAYON_PIEDS, corps.y + MARCHE)
  return sol !== null && corps.y - sol.hauteur < MARCHE
}

/** Son coup lourd part pour de bon, à fond ou non. */
function lacher(jeu: Jeu): void {
  const { corps } = jeu
  const { combat } = jeu.pouvoirs
  const { frappe } = combat
  const { charge, ...leger } = frappe.coup
  const plein = frappe.charge >= 1
  frappe.retenu = false
  frappe.coup = plein ? charge!.plein : leger
  const { cible, dx, dz } = frappe
  if (cible && frappe.coup.onde && Math.hypot(cible.x - corps.x, cible.z - corps.z) > TOUT_SEUL) {
    cible.vise = false
    frappe.cible = null
  }
  if (!frappe.cible) corps.filer(Math.atan2(dx, dz), corps.vitesse)
  mesurer(jeu)
  jeu.signaler({ nom: 'lâché', coup: frappe.coup.nom, plein })
}

/** Personne à portée : là où il pousse, sinon là où regarde le joueur. */
function versOu({ ordres, corps }: Jeu): [number, number] {
  if (ordres.force > 0) return [ordres.x, ordres.z]
  const regard = ordres.regard ?? corps.cap
  return [Math.sin(regard), Math.cos(regard)]
}

/** Il file jusqu'à sa cible, et arrive pile quand son coup touche. `avant` : où en était son geste au pas d'avant. */
function foncer(jeu: Jeu, cible: Mannequin, avant: number, dt: number): void {
  const { corps, terrain } = jeu
  const { combat, reglages } = jeu.pouvoirs
  const { x, y, z } = corps
  const { dx, dz, coup: geste, place, distance } = combat.frappe
  const attend = geste.attend ?? 0
  // La part de ce qu'il lui reste à faire : un mur contourné en chemin ne le fait pas sauter d'un coup.
  // Au bout de son fouet, rien ne le ralentit : il arrive de plus en plus vite.
  const trajet = (ou: number) => (geste.vite ? borner(ou, 0, 1) ** ARRACHEMENT : palier(attend, 1, ou))
  const deja = trajet(avant / geste.touche)
  const part = deja < 1 ? (trajet(place / geste.touche) - deja) / (1 - deja) : 1
  const [butX, butZ] = [cible.x - dx * distance, cible.z - dz * distance]
  // Il peut retomber pendant qu'il le rejoint : le perso ne le suit pas sous le sol.
  const sol = terrain.sol(butX, butZ, RAYON_PIEDS, cible.y + MARCHE)?.hauteur
  const butY = cible.enLAir ? Math.max(cible.y + geste.dessus, sol ?? -Infinity) : (sol ?? cible.y)
  const [ex, ey, ez] = [butX - x, (geste.vite ? butY : Math.max(butY, combat.frappe.y - DESCEND)) - y, butZ - z]
  const pas = Math.min(part, ((geste.vite ?? reglages.combat.elan * enSElancant(jeu)) * POINTE * dt) / (Math.hypot(ex, ey, ez) || 1))
  corps.porter(x + ex * pas, y + ey * pas, z + ez * pas, dt)
  corps.sortirDesMurs(terrain)
  // Tombé un peu plus bas que le bord où est l'autre, il passe par-dessus, pas à travers.
  const ici = terrain.sol(corps.x, corps.z, RAYON_PIEDS, corps.y + MARCHE)?.hauteur
  if (ici !== undefined && ici > corps.y) corps.y = ici
}

/** Son tentacule l'a accrochée : elle vole jusqu'à lui, de plus en plus vite, et arrive pile quand son coup part. */
function amener({ corps, terrain, pouvoirs: { combat: { frappe } } }: Jeu, cible: Mannequin, accroche: number, dt: number): void {
  const { place, coup: { touche }, dx, dz, distance } = frappe
  corps.filer(corps.direction, 0)
  if (corps.auSol) corps.suivreLeSol(terrain, dt)
  if (place < accroche) {
    frappe.depuis = { x: cible.x, y: cible.y, z: cible.z }
    return
  }
  const { x, y, z } = frappe.depuis
  const part = (place - accroche) / (touche - accroche)
  const vient = part ** TIRE
  cible.porter(melanger(x, corps.x + dx * distance, vient), melanger(y, corps.y, vient) + ARRACHE * Math.sin(Math.PI * part), melanger(z, corps.z + dz * distance, vient), dt)
  cible.cap = Math.atan2(-dx, -dz)
}

/** Elle est trop loin pour que son coup porte. */
const manque = ({ corps, pouvoirs: { combat: { frappe } } }: Jeu, cible: Mannequin): boolean => Math.hypot(cible.x - corps.x, cible.z - corps.z) > Math.abs(frappe.distance) + MANQUE

function toucher(jeu: Jeu): void {
  const { corps, terrain, adversaires } = jeu
  const { combat, reglages } = jeu.pouvoirs
  const { frappe } = combat
  const { coup: geste, dx, dz } = frappe
  let { cible } = frappe
  frappe.touche = true
  frappe.y = corps.y
  lacherLeFouet(jeu)
  jeu.souffler(souffleDuCoup(corps, dx, dz, geste.effet, geste.zone?.rayon))
  if (cible && manque(jeu, cible)) {
    cible.vise = false
    cible = frappe.cible = null
  }
  combat.ondes.lancer(jeu)
  verser(jeu)
  if (!cible) {
    if (geste.envole) corps.quitterLeSol()
    if (DANS_LE_SOL.includes(geste.nom)) jeu.signaler({ nom: 'sol fendu' })
    return
  }
  combat.repose = true
  adversaires.menace.reveiller(jeu)
  frappe.arret = (geste.arret * reglages.combat.arret) / 100
  frappe.pare = pareCeCoup(cible, geste)
  if (frappe.pare) combat.enchainement.recommencer()
  porterA(jeu, cible, dx, dz)
  if (geste.zone) balayer(jeu, cible, geste.zone)
  corps.filer(Math.atan2(dx, dz), 0)
  corps.vy = 0
  corps.sortirDesMurs(terrain)
  const monte = geste.envole && !frappe.pare
  const sol = monte || cible.enLAir && geste.dessus !== 0 ? null : terrain.sol(corps.x, corps.z, RAYON_PIEDS, corps.y + MARCHE)
  if (sol && sol.hauteur > corps.y - MARCHE) corps.prendrePied(sol)
  else corps.quitterLeSol()
  jeu.rendreLesSauts()
  jeu.sommet = corps.y
  jeu.tempsEnLAir = 0
  if (frappe.pare) jeu.signaler({ nom: 'paré', casse: geste.casse === true, dx, dz, coup: geste.nom })
  else {
    jeu.signaler({ nom: 'touché', coup: geste.nom, fort: geste.fort, rang: 0, dx, dz })
    combat.finisher.gagner(jeu, 'coup')
    if (cible.vaincu) adversaires.achever(jeu, cible, frappe.arret)
  }
}

/** Une rafale touche encore et encore, tant que sa cible est là. */
function retoucher(jeu: Jeu): void {
  const { adversaires } = jeu
  const { combat, reglages } = jeu.pouvoirs
  const { frappe } = combat
  const { coup: geste, cible, dx, dz } = frappe
  const suivant = geste.encore?.[frappe.encore]
  if (!suivant || frappe.place < suivant.a) return
  frappe.encore++
  jeu.souffler(souffleDuCoup(jeu.corps, dx, dz, suivant.effet, geste.zone?.rayon))
  if (!cible || frappe.pare || !cible.debout || manque(jeu, cible)) return
  frappe.arret = (suivant.arret * reglages.combat.arret) / 100
  porterA(jeu, cible, dx, dz, suivant.effet)
  if (geste.zone) balayer(jeu, cible, geste.zone, suivant.effet)
  jeu.signaler({ nom: 'touché', coup: geste.nom, fort: suivant.arret > FORT, rang: frappe.encore, dx, dz })
  combat.finisher.gagner(jeu, 'encore')
  if (cible.vaincu) adversaires.achever(jeu, cible, frappe.arret)
}

/** Sa garde arrête tout, sauf une jambe au ras du sol et un coup chargé à fond. Un coup gardé l'ouvre. */
const pareCeCoup = ({ etat }: Mannequin, geste: Coup): boolean => etat === 'couvert' && geste !== BALAYAGE && !geste.perce

/** Le coup arrive sur lui dans cette direction : il le pare, ou l'encaisse. */
function porterA({ pouvoirs: { combat: { frappe: { coup: geste, arret } }, reglages } }: Jeu, mannequin: Mannequin, dx: number, dz: number, effet: Effet = geste.effet): void {
  if (pareCeCoup(mannequin, geste)) return mannequin.parer(dx, dz, arret, geste.casse === true)
  const cote = geste.zone?.cote ?? 0
  const loin = Math.hypot(1, cote)
  mannequin.recevoir(effet, (dx + dz * cote) / loin, (dz - dx * cote) / loin, arret, reglages.combat.suspension)
}

/** Un grand geste touche aussi les autres. `encore` : ce n'est pas la première fois. */
function balayer(jeu: Jeu, cible: Mannequin, { rayon, angle, surElle }: NonNullable<Coup['zone']>, encore?: Effet): void {
  const { corps, adversaires } = jeu
  const { combat } = jeu.pouvoirs
  const milieu = surElle ? cible : corps
  const devant = Math.atan2(combat.frappe.dx, combat.frappe.dz)
  for (const autre of adversaires.mannequins) {
    const [ex, ez] = [autre.x - milieu.x, autre.z - milieu.z]
    const loin = Math.hypot(ex, ez) || 1
    // Ceux qu'il a déjà soulevés, il les reprend en l'air.
    if (autre === cible || !(encore ? autre.debout : autre.surSesPieds) || loin > rayon || Math.abs(autre.y - corps.y) > (encore ? EN_L_AIR : 1)) continue
    if (Math.abs(angleCourt(Math.atan2(ex, ez) - devant)) > angle || !libre(jeu, autre)) continue
    porterA(jeu, autre, ex / loin, ez / loin, encore)
    jeu.signaler({ nom: 'mannequin heurté', x: autre.x, y: autre.y + 1, z: autre.z, dx: ex / loin, dz: ez / loin })
  }
}

/** Le coup a porté : au sol il avance dans sa foulée, en l'air il reste avec sa cible. */
function poursuivre(jeu: Jeu, dt: number): number | null {
  const { corps, terrain } = jeu
  const { combat } = jeu.pouvoirs
  const { frappe } = combat
  const { coup: geste, dx, dz, place, y, pare } = frappe
  const direction = Math.atan2(dx, dz)
  if (geste.envole && !pare) {
    const part = Math.min(1, (place - geste.touche) / (1 - geste.touche) / 0.8)
    corps.vy = (y + geste.envole * (1 - (1 - part) ** 2.4) - corps.y) / dt
    corps.voler(terrain, 0, Infinity, dt)
    corps.quitterLeSol()
    jeu.sommet = corps.y
    return null
  }
  if (corps.auSol) {
    if (PIEDS_JOINTS.includes(geste.nom)) corps.filer(direction + Math.PI, place < REPOSE ? RECULE : 0)
    else corps.filer(direction, approcher(corps.vitesse, pare || SUR_PLACE.includes(geste.nom) ? 0 : DANS_LA_FOULEE, 20 * dt))
    corps.suivreLeSol(terrain, dt)
    return null
  }
  corps.filer(direction, geste.effet.genre === 'projette' ? 0 : SUIT)
  corps.vy = 0
  jeu.sommet = corps.y
  return corps.voler(terrain, 0, Infinity, dt)
}

/** Il frappe dans le vide sans s'arrêter. */
function porter(jeu: Jeu, dt: number): number | null {
  const { corps, terrain, reglages } = jeu
  const { combat } = jeu.pouvoirs
  const { coup: geste, touche, porte } = combat.frappe
  if (corps.auSol) {
    corps.filer(corps.direction, approcher(corps.vitesse, geste.plonge || geste.flaque ? 0 : ALLURE, 12 * dt))
    corps.suivreLeSol(terrain, dt)
    return null
  }
  if (geste.envole && touche && porte) return poursuivre(jeu, dt)
  dirigerEnLair(jeu, dt)
  return corps.voler(terrain, reglages.saut.chute * (porte ? LEGER : 1), reglages.saut.chuteMax, dt)
}

/** Il reprend sa course ou sa chute, sans temps mort. */
function sortir(jeu: Jeu): string {
  const { corps, ordres, reglages } = jeu
  const { combat } = jeu.pouvoirs
  if (corps.auSol) {
    if (ordres.force > 0) corps.filer(Math.atan2(ordres.x, ordres.z), Math.max(corps.vitesse, reglages.course.croisiere * RELANCE * ordres.force))
    return 'course'
  }
  if (combat.frappe.coup.effet.genre === 'projette') corps.vy = -REDESCEND
  return 'chute'
}
