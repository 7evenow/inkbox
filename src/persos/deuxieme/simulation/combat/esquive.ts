import { angleCourt, palier } from '../../../../commun/maths'
import type { Mannequin } from '../../../../simulation/adversaires/mannequin'
import { MARCHE, RAYON, RAYON_PIEDS } from '../../../../simulation/corps'
import { suivreLeSol } from '../../../../simulation/mouvements/au-sol'
import { BIEN_JOUE } from '../../../../simulation/vie'
import { versUnBord } from '../elan'
import type { Jeu, Mouvement } from '../jeu'
import { propulsion } from '../propulsion'
import { versLui } from './approche'
import { bond } from './bond'
import { DESSINEES, type GesteDEsquive } from './gestes-d-esquive'

/** Près de quelqu'un, elle ne le quitte pas : de côté elle tourne autour, presque couchée. Et derrière lui, dos contre lui. En arrière, d'une paume. Et vers celui qui est plus loin. Sans personne : `gestes-d-esquive.ts`. */
const DE_COTE: GesteDEsquive = { nom: 'Esquive cote', duree: 0.42, a: 0, libre: 0.6, deCote: true }
const EN_ARRIERE: GesteDEsquive = { nom: 'Esquive recul', duree: 0.42, a: 0, libre: 0.6 }
const EN_AVANT: GesteDEsquive = { nom: 'Esquive avant', duree: 0.4, a: 0, libre: 0.6, deux: true }
const AUTOUR: GesteDEsquive = { nom: 'Esquive tour', duree: 0.5, a: 0, libre: 0.7 }
/** Vues au tout dernier moment : à plat, en vrille ; en arrière, à plat ventre dans l'air ; et par-dessus lui, la tête en bas, une main sur son crâne. */
const EN_VRILLE: GesteDEsquive = { nom: 'Parfaite vrille', duree: 0.78, a: 0.03, libre: 0.66, deCote: true }
const RECUL_DE_CANON: GesteDEsquive = { nom: 'Parfaite recul', duree: 0.78, a: 0.07, libre: 0.64, deux: true }
const PAR_DESSUS: GesteDEsquive = { nom: 'Parfaite par-dessus', duree: 0.84, a: 0.04, libre: 0.74, deux: true }
export const TOUTES_LES_ESQUIVES: readonly GesteDEsquive[] = [...DESSINEES, DE_COTE, EN_ARRIERE, EN_AVANT, AUTOUR, EN_VRILLE, RECUL_DE_CANON, PAR_DESSUS]

/** Au dernier moment, le coup de l'autre arrive toujours ce temps-là après son départ, en secondes : il frappe dans l'explosion qu'elle a laissée. */
export const PASSE = 0.34
/** Elle pousse vers lui à cet angle près : elle passe derrière. Au-delà du second, elle recule. En radians. */
const [VERS_LUI, RECULE] = [0.75, 2.35]
/** Plus loin que ça, elle va seulement vers lui, et s'arrête à cette distance. Sinon, elle finit à tant derrière lui, après s'en être écartée de tant. En mètres. */
const [LOIN, DEVANT, DERRIERE, ECART] = [3.6, 1.3, 1.45, 0.85]
/** En tournant autour de lui, elle finit à portée de ses coups, à cette distance, ou s'en rapproche au plus d'autant. Elle fait au plus ce tour, en radians. Et elle ne recule que de cette part de son esquive. En mètres. */
const [A_PORTEE, SE_RAPPROCHE, UN_TOUR, RECULE_PEU] = [1.8, 2, 1.5, 0.6]
/** Celui qui ne s'est pas encore énervé compte aussi, d'aussi près, en mètres. */
const TOUT_PRES = 4
/** Sans rien pousser, elle va du côté le plus dégagé : ni mur, ni vide de plus que ça, ni quelqu'un d'autre à cette distance. En mètres. */
const [VIDE, QUELQU_UN] = [1, 2.2]
/** L'explosion la jette tant de fois plus vite qu'en moyenne, puis ses semelles raclent. Au dernier moment, elle va plus loin de cette part. */
const [JETEE, JETEE_FORT, PLUS_LOIN] = [1.65, 1.95, 1.25]
/** En passant autour, puis par-dessus lui, elle se retourne entre ces deux moments de son geste. */
const [ROULE, SE_RETOURNE] = [[0.08, 0.76], [0.34, 0.56]] as const
/** Quand son coup passe, elle a la main sur sa tête, à cette distance devant lui, en mètres. Elle retombe dans son dos à ce moment-là, en secondes, puis freine à cette vivacité. */
const [SA_TETE, RETOMBE, FREINE] = [0.3, 0.62, 9]
/** S'il pousse, la course repart d'ici. */
const REPART = 0.8
/** Celui qui allait frapper avant ce temps ne la suit plus : il frappe là où elle était. Et au dernier moment, tous les autres se figent autant. En secondes. */
const [PERD, SOUFFLE] = [0.6, 0.16]
/** Elle le garde à l'œil : elle se tourne vite, en nombre de fois son allure habituelle. */
const PIVOT = 2.4
/** Son poing arrive à cette hauteur, et à cette distance devant lui, en mètres. */
const [POITRINE, BRAS] = [1.25, 0.75]
/** La force de ce qui la jette, d'ordinaire et au dernier moment. */
const [FORCE, A_FOND] = [0.6, 0.9]
/** Ce qui l'emmène ailleurs dès qu'elle a esquivé. */
const RELANCES: readonly Mouvement[] = [bond, versUnBord, propulsion]

/** `cap` : où elle est par rapport à lui. */
interface Tour {
  readonly x: number
  readonly z: number
  readonly cap: number
  readonly angle: number
  readonly de: number
  readonly a: number
}

export interface Esquive {
  readonly geste: GesteDEsquive
  /** Vers sa droite, plutôt que vers sa gauche. */
  readonly aDroite: boolean
  /** Celui qu'elle ne quitte pas des yeux. */
  readonly lui: Mannequin
  readonly parfaite: boolean
  /** Sa route, de longueur 1, jusqu'où elle va, et de combien elle s'en écarte en chemin, vers sa gauche si c'est positif. En mètres. */
  readonly dx: number
  readonly dz: number
  readonly loin: number
  readonly autour: number
  /** Elle tourne autour de lui : d'où, de quel angle, et de quelle distance à quelle distance de lui. Null : elle va tout droit. */
  readonly tour: Tour | null
  /** Elle finit derrière lui : où elle regarde avant de se retourner. Null : elle lui fait toujours face. */
  readonly demiTour: number | null
  /** Là où il sera quand son coup portera. */
  readonly la: Readonly<Record<'x' | 'z', number>>
  /** Où en est son geste, de 0 à 1. */
  place: number
  /** L'explosion qui la jette est partie. Puis : le coup de l'autre est passé. */
  jetee: boolean
  passee: boolean
}

/** Un combat, ou quelqu'un tout près qui n'a encore rien vu. */
const presDeLui = (jeu: Jeu): boolean => jeu.adversaires.menace.enCombat(jeu) || jeu.adversaires.menace.plusProche(jeu, TOUT_PRES) !== null

/** Ctrl, ou rond, près de quelqu'un : une paume explose et la jette hors du coup, autour de lui, là où il pousse, ou du côté dégagé. Rien ne la touche, et son enchaînement continue. */
export const esquive: Mouvement = {
  nom: 'esquive',
  tient: true,
  coupe: true,
  intouchable: true,

  peutCommencer: (jeu) => jeu.glisseDemandee > 0 && jeu.corps.auSol && jeu.corps.peutSeRelever(jeu.terrain) && presDeLui(jeu),

  commencer(jeu) {
    const { corps, adversaires: { menace, mannequins }, vie, pouvoirs, pouvoirs: { combat } } = jeu
    const { attaquant, reste } = menace
    const choisie = choisir(jeu)
    combat.esquive = { ...choisie, place: 0, jetee: false, passee: false }
    // Elle retombe armée du côté où elle est partie.
    combat.aGauche = !choisie.aDroite
    pouvoirs.neRienCharger()
    pouvoirs.elan = pouvoirs.frappe = null
    jeu.glisseDemandee = jeu.verrou = 0
    if (attaquant && reste <= PERD) {
      attaquant.perdu = true
      if (choisie.parfaite) {
        attaquant.trompe = true
        vie.gagner(BIEN_JOUE)
        combat.jauge.gagner(jeu, 'parfaite')
        for (const autre of mannequins) autre.arret = Math.max(autre.arret, autre === attaquant ? PASSE - reste : SOUFFLE)
      }
    }
    jeu.signaler({ nom: 'esquive', parfaite: choisie.parfaite, x: corps.x, y: corps.y + POITRINE, z: corps.z })
  },

  finir({ pouvoirs: { combat } }) {
    combat.esquive = null
  },

  avancer(jeu, dt) {
    const { corps, ordres, pouvoirs: { combat } } = jeu
    const elle = combat.esquive!
    const { geste, lui, parfaite, demiTour, aDroite } = elle
    const avant = elle.place
    elle.place = Math.min(1, avant + dt / geste.duree)
    combat.tenirLaSuite()
    if (!elle.jetee && elle.place >= geste.a) jeter(jeu, elle)
    if (geste === PAR_DESSUS) passerPardessus(jeu, elle, dt)
    else suivreSaRoute(jeu, elle, avant, dt)
    const [des, jusqua] = geste === PAR_DESSUS ? SE_RETOURNE : ROULE
    if (demiTour === null) jeu.tournerVers(lui.x - corps.x, lui.z - corps.z, dt * PIVOT)
    else if (elle.place < des) jeu.tournerVers(Math.sin(demiTour), Math.cos(demiTour), dt * PIVOT)
    else corps.cap = demiTour + (aDroite ? -Math.PI : Math.PI) * palier(des, jusqua, elle.place)
    const tombe = suivreLeSol(jeu, dt)
    if (tombe) return tombe
    if (parfaite && !elle.passee && elle.place * geste.duree >= PASSE) laisserPasser(jeu, elle)
    if (elle.place < geste.libre) return null
    if (combat.contrera || combat.demande > 0) return 'coup'
    const relance = RELANCES.find((mouvement) => mouvement.peutCommencer(jeu))
    if (relance) return relance.nom
    if (jeu.glisseDemandee > 0 && presDeLui(jeu)) return esquive.nom
    if (jeu.sautDemande > 0 && jeu.appuiNeuf) return 'saut'
    if (elle.place < (ordres.force > 0 ? REPART : 1)) return null
    if (ordres.force > 0) corps.filer(Math.atan2(ordres.x, ordres.z), Math.max(corps.vitesse, jeu.reglages.course.croisiere * 0.7 * ordres.force))
    return 'course'
  },
}

/** Là où il pousse, par rapport à celui qui la menace. */
function choisir(jeu: Jeu): Omit<Esquive, 'place' | 'jetee' | 'passee'> {
  const { ordres, adversaires: { menace }, pouvoirs: { combat, reglages } } = jeu
  const lui = menace.attaquant ?? menace.plusProche(jeu)!
  const parfaite = menace.reste <= reglages.combat.parfaite
  const { dx, dz, loin: entreEux } = versLui(jeu, lui)
  const vers = Math.atan2(dx, dz)
  const route = ordres.force > 0.2 ? Math.atan2(ordres.x, ordres.z) : vers + Math.PI
  // Un angle positif va vers sa gauche.
  const angle = angleCourt(route - vers)
  const aDroite = angle < 0
  if (Math.abs(angle) < VERS_LUI && (parfaite || entreEux < LOIN)) {
    const geste = parfaite ? PAR_DESSUS : AUTOUR
    return { geste, aDroite, lui, la: lui.arrivee, parfaite, dx, dz, loin: entreEux + DERRIERE, autour: aDroite ? -ECART : ECART, demiTour: vers, tour: null }
  }
  const droit = { lui, la: lui, parfaite, dx: Math.sin(route), dz: Math.cos(route), autour: 0, demiTour: null, tour: null }
  const { esquive: loin } = reglages.combat
  if (Math.abs(angle) < VERS_LUI) return { ...droit, geste: EN_AVANT, aDroite: combat.aGauche, loin: Math.min(loin, entreEux - DEVANT) }
  const versLeCote = Math.abs(angle) < RECULE
  if (parfaite) return { ...droit, geste: versLeCote ? EN_VRILLE : RECUL_DE_CANON, aDroite: versLeCote ? aDroite : combat.aGauche, loin: loin * PLUS_LOIN }
  if (!versLeCote && ordres.force > 0.2) return { ...droit, geste: EN_ARRIERE, aDroite: combat.aGauche, loin: loin * RECULE_PEU }
  // Autour de lui : du côté où il pousse, ou du plus dégagé.
  const tourner = (versSaDroite: boolean): Tour => {
    const a = Math.max(A_PORTEE, entreEux - SE_RAPPROCHE)
    return { x: lui.x, z: lui.z, cap: vers + Math.PI, angle: Math.min(UN_TOUR, (2 * loin) / (entreEux + a)) * (versSaDroite ? 1 : -1), de: entreEux, a }
  }
  const [gene, autreGene] = versLeCote ? [0, 0] : [genee(jeu, tourner(combat.aGauche), lui), genee(jeu, tourner(!combat.aGauche), lui)]
  const parLa = versLeCote ? aDroite : autreGene < gene ? !combat.aGauche : combat.aGauche
  return { ...droit, geste: DE_COTE, aDroite: parLa, loin, tour: tourner(parLa), dx: parLa ? -dz : dz, dz: parLa ? dx : -dx }
}

/** Là où elle est sur son tour, à cette part du chemin. */
function surSonTour({ x, z, cap, angle, de, a }: Tour, part: number): readonly [x: number, z: number] {
  const [ici, loin] = [cap + angle * part, de + (a - de) * part]
  return [x + Math.sin(ici) * loin, z + Math.cos(ici) * loin]
}

/** Ce qui la gênerait sur ce tour : un mur, le vide, ou quelqu'un d'autre à l'arrivée. */
function genee({ corps, terrain, adversaires }: Jeu, tour: Tour, lui: Mannequin): number {
  let gene = 0
  for (const part of [0.25, 0.5, 0.75, 1]) {
    const [x, z] = surSonTour(tour, part)
    const sol = terrain.sol(x, z, RAYON_PIEDS, corps.y + MARCHE)
    if (!sol || sol.hauteur < corps.y - VIDE) gene += 3
    if (terrain.mur(x, z, RAYON, corps.y + MARCHE, corps.y + 1.7) !== null) gene += 2
  }
  const [x, z] = surSonTour(tour, 1)
  for (const autre of adversaires.mannequins) if (autre !== lui && autre.surSesPieds && Math.hypot(autre.x - x, autre.y - corps.y, autre.z - z) < QUELQU_UN) gene += 1
  return gene
}

/** Sa paume explose, et l'emporte. */
function jeter(jeu: Jeu, elle: Esquive): void {
  elle.jetee = true
  const { geste, parfaite, dx, dz } = elle
  const versLeHaut = geste === PAR_DESSUS ? 1 : 0
  jeu.signaler({ nom: 'explosion', genre: 'esquive', dx: dx * (1 - versLeHaut), dy: versLeHaut, dz: dz * (1 - versLeHaut), force: parfaite && geste !== PAR_DESSUS ? A_FOND : FORCE, tour: 0 })
}

/** Jetée d'un coup, puis elle racle le sol. */
function suivreSaRoute({ corps }: Jeu, { parfaite, dx, dz, loin, autour, tour, place }: Esquive, avant: number, dt: number): void {
  const fort = parfaite ? JETEE_FORT : JETEE
  const fait = (p: number): number => fort * p - (fort - 1) * p * p
  if (tour) {
    const [[x, z], [ax, az]] = [surSonTour(tour, fait(place)), surSonTour(tour, fait(avant))]
    return corps.filer(Math.atan2(x - ax, z - az), Math.hypot(x - ax, z - az) / dt)
  }
  const la = (p: number): number => loin * fait(p)
  const aCote = (p: number): number => autour * Math.sin(Math.PI * p)
  const [devant, gauche] = [(la(place) - la(avant)) / dt, (aCote(place) - aCote(avant)) / dt]
  const [vx, vz] = [dx * devant + dz * gauche, dz * devant - dx * gauche]
  corps.filer(Math.atan2(vx, vz), Math.hypot(vx, vz))
}

/** Elle est sur sa tête pile quand son coup passe, puis retombe dans son dos. */
function passerPardessus({ corps }: Jeu, { geste, la, dx, dz, place }: Esquive, dt: number): void {
  const temps = place * geste.duree
  if (temps >= RETOMBE) return corps.filer(corps.direction, corps.vitesse * Math.exp(-FREINE * dt))
  const [plusLoin, reste] = temps < PASSE ? [-SA_TETE, PASSE - temps] : [DERRIERE, RETOMBE - temps]
  const [ex, ez] = [la.x + dx * plusLoin - corps.x, la.z + dz * plusLoin - corps.z]
  corps.filer(Math.atan2(ex, ez), Math.hypot(ex, ez) / (reste + dt))
}

/** Son coup arrive : il ne trouve que l'explosion qu'elle a laissée là, ou sa paume sur son crâne. */
function laisserPasser(jeu: Jeu, elle: Esquive): void {
  const { lui, geste } = elle
  elle.passee = true
  if (geste === PAR_DESSUS) return jeu.signaler({ nom: 'explosion', genre: 'crâne', dx: 0, dy: 1, dz: 0, force: 1, tour: 0 })
  const [dx, dz] = [Math.sin(lui.cap), Math.cos(lui.cap)]
  jeu.signaler({ nom: 'laissée', x: lui.x + dx * BRAS, y: lui.y + POITRINE, z: lui.z + dz * BRAS, dx, dz })
}
