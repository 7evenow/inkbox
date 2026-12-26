import type { Mannequin } from '../../../../simulation/adversaires/mannequin'
import { MARCHE, RAYON_PIEDS } from '../../../../simulation/corps'
import { suivreLeSol } from '../../../../simulation/mouvements/au-sol'
import { glissade } from '../../../../simulation/mouvements/glissade'
import { borner, melanger, palier } from '../../../../commun/maths'
import { versUnBord } from '../elan'
import type { Jeu, Mouvement } from '../jeu'
import { propulsion } from '../propulsion'
import type { GenreDExplosion } from '../evenements'
import type { Frappe } from './combat'
import { type Coup, effetDe } from './coups'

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
/** Dans un enchaînement, le coup d'avant a déjà fait cette part de son geste. */
const DEJA_ARMEE = 0.09
/** Quand elle lui tourne autour, elle y est à cette part de son élan, et frappe ensuite. */
const TOURNEE = 0.82
/** Tant que la touche est gardée, son coup reste armé, à cette part du chemin vers l'autre : il n'avance plus qu'à cette part de sa vitesse. Lâchée, il part. Gardée encore un peu, il devient lourd. */
const [ARMEE, RETENU] = [0.45, 0.3]
/** Sur le choc, elle n'est jamais figée : son poids s'enfonce encore dans lui, à cette part de sa vitesse. */
const S_ENFONCE = 0.16
/** Un petit coup d'avant le vrai : tout s'arrête à peine, en secondes, et il ne le repousse presque pas. */
const [ARRET_LEGER, SECOUE] = [0.03, { genre: 'encaisse', reaction: 'secousse', pousse: 0.6 }] as const
/** Avant que son explosion la jette, elle n'a fait que cette part du chemin. */
const AVANT_LE_SOUFFLE = 0.3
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
    const { pouvoirs, pouvoirs: { combat } } = jeu
    const cible = combat.viser(jeu)
    pouvoirs.neRienCharger()
    pouvoirs.elan = pouvoirs.frappe = null
    jeu.verrou = 0
    combat.demande = 0
    const { aGauche } = combat
    combat.aGauche = !aGauche
    lancer(jeu, combat.veutLourd(jeu) ? combat.lourd() : combat.suivant(cible), cible, aGauche)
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
      frappe.place = Math.min(frappe.coup.suite, frappe.place + (S_ENFONCE * dt) / frappe.coup.duree)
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
      const avant = frappe.place / arrivee(geste)
      if (!geste.lourd && combat.veutLourd(jeu)) {
        lancer(jeu, combat.lourd(), cible, frappe.aGauche)
        return null
      }
      const retenu = !geste.lourd && combat.tenu !== null && avant >= ARMEE ? RETENU : 1
      frappe.place = Math.min(geste.touche, frappe.place + (retenu * (geste.touche - frappe.debut) * dt) / frappe.approche)
      exploser(jeu, frappe)
      if (cible && geste.contourne) contourner(jeu, frappe, cible, dt)
      else if (cible) foncer(jeu, frappe, cible, avant, dt)
      else {
        const tombe = suivreLeSol(jeu, dt)
        if (tombe) return tombe
      }
      if (frappe.place >= geste.touche - 1e-6) toucher(jeu, frappe)
      else effleurer(jeu, frappe)
      return null
    }

    frappe.place = Math.min(1, frappe.place + dt / geste.duree)
    exploser(jeu, frappe)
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

/** Ce coup part, vers lui ou devant elle. */
function lancer(jeu: Jeu, choisi: Coup, cible: Mannequin | null, aGauche: boolean): void {
  const { corps, adversaires, pouvoirs: { combat, reglages } } = jeu
  const { dx, dz, loin } = versLui(jeu, cible)
  const chemin = cible ? Math.hypot(Math.max(0, loin - choisi.distance), cible.y - corps.y) : 0
  const place = combat.lancee ? DEJA_ARMEE : 0
  const approche = Math.max(choisi.duree * (choisi.touche - place), ((chemin / reglages.combat.elan) * (choisi.touche - place)) / (arrivee(choisi) - place))
  combat.frappe = { coup: choisi, aGauche, cible, dx, dz, debut: place, place, approche, touche: false, explosions: 0, legers: 0, tour: { angle: Math.atan2(-dx, -dz), loin }, arret: 0 }
  combat.derniere = cible
  if (cible) {
    if (!choisi.ouvre && adversaires.menace.seCouvre(jeu, cible)) cible.seCouvrir()
    cible.vise = !choisi.contourne
    if (Math.abs(cible.y - corps.y) > MARCHE) corps.quitterLeSol()
  } else corps.filer(Math.atan2(dx, dz), UN_PAS)
  jeu.signaler({ nom: 'coup', coup: choisi, aGauche })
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

/** Où en est son geste quand elle est sur lui : au premier de ses coups. */
const arrivee = ({ avant, touche }: Coup): number => avant?.[0]?.a ?? touche

/** Elle arrive sur lui pile quand son coup touche. `avant` : où elle en était de son élan, de 0 à 1. */
function foncer(jeu: Jeu, { coup: geste, place, dx, dz }: Frappe, cible: Mannequin, avant: number, dt: number): void {
  const { corps, terrain, pouvoirs: { reglages } } = jeu
  const { distance, souffles } = geste
  const touche = arrivee(geste)
  const jet = souffles?.find(({ genre }) => genre === 'jet')
  const souffle = jet ? jet.a / touche : 1
  const trajet = (ou: number): number =>
    !jet ? borner(ou, 0, 1) ** S_ELANCE : ou < souffle ? (AVANT_LE_SOUFFLE * ou) / souffle : melanger(AVANT_LE_SOUFFLE, 1, borner((ou - souffle) / (1 - souffle), 0, 1) ** S_ELANCE)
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

/** Une explosion la fait passer derrière lui : la main droite la pousse vers sa gauche, et l'inverse. */
function contourner(jeu: Jeu, frappe: Frappe, cible: Mannequin, dt: number): void {
  const { corps, terrain } = jeu
  const { coup: { touche, distance }, place, tour, aGauche } = frappe
  const part = palier(0, TOURNEE, place / touche)
  const angle = tour.angle + (aGauche ? 1 : -1) * Math.PI * part
  const loin = melanger(tour.loin, distance, borner(part * 2, 0, 1))
  const [x, z] = [cible.x + Math.sin(angle) * loin, cible.z + Math.cos(angle) * loin]
  const sol = terrain.sol(x, z, RAYON_PIEDS, corps.y + MARCHE)?.hauteur ?? corps.y
  corps.porter(x, Math.max(sol, corps.y - MARCHE), z, dt)
  corps.sortirDesMurs(terrain)
  Object.assign(frappe, { dx: -Math.sin(angle), dz: -Math.cos(angle) })
  corps.cap = Math.atan2(frappe.dx, frappe.dz)
}

/** Ses explosions partent à leur moment. Pour une seule main, elle pousse du côté où elle tourne. */
function exploser(jeu: Jeu, frappe: Frappe): void {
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
  }[souffle.genre] as { genre: GenreDExplosion; dx: number; dy: number; dz: number }
  jeu.signaler({ nom: 'explosion', genre, ...vers, force: 1, tour: 0 })
}

/** Trop loin, ou déjà par terre : elle le manque. */
const manque = ({ corps }: Jeu, cible: Mannequin, { distance }: Coup): boolean => !cible.surSesPieds || Math.hypot(cible.x - corps.x, cible.z - corps.z) > distance + MANQUE

/** Un de ses petits coups d'avant le vrai porte déjà. */
function effleurer(jeu: Jeu, frappe: Frappe): void {
  const { coup: geste, cible, dx, dz } = frappe
  const leger = geste.avant?.[frappe.legers]
  if (!leger || frappe.place < leger.a) return
  frappe.legers++
  if (!cible || manque(jeu, cible, geste)) return
  const aGauche = leger.autre ? !frappe.aGauche : frappe.aGauche
  const pare = cible.etat === 'couvert'
  frappe.arret = ARRET_LEGER
  if (pare) cible.parer(dx, dz, frappe.arret, false)
  else cible.recevoir({ ...SECOUE, miroir: aGauche }, dx, dz, frappe.arret, 0)
  jeu.signaler({ nom: 'touché', coup: geste, aGauche, pare, leger: true, x: cible.x, y: cible.y + geste.hauteur, z: cible.z, dx, dz })
  if (!pare && cible.vaincu) jeu.adversaires.achever(jeu, cible, frappe.arret)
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
  if (manque(jeu, cible, geste)) {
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
    cible.recevoir(effetDe(geste, aGauche, cible.aBout), dx, dz, frappe.arret, 0)
    // Pris dans le dos, il ne se retourne pas : il se cambre.
    if (geste.contourne && !cible.vaincu) cible.cap = cap
    if (geste.renverse && cible.etat === 'projeté') cible.lance = cible.jete = true
  }
  const { x, y, z } = cible
  jeu.signaler({ nom: 'touché', coup: geste, aGauche, pare, leger: false, x, y: y + geste.hauteur, z, dx, dz })
  if (!pare && cible.vaincu) adversaires.achever(jeu, cible, frappe.arret)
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
