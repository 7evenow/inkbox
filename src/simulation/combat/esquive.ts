import { angleCourt } from '../../commun/maths'
import type { Jeu } from '../jeu'
import type { Mouvement } from '../mouvements/contrat'
import { frapper } from './lasso'

/** Durée de chaque esquive, en secondes, comme dans animations_combat.py. */
const DUREES = { cote: 0.54, arriere: 0.6, avant: 0.68 } as const
export type GenreDEsquive = keyof typeof DUREES

export interface Esquive {
  genre: GenreDEsquive
  /** Vers sa droite, plutôt que vers sa gauche. */
  miroir: boolean
  /** Sa direction, et la distance à parcourir. */
  dx: number
  dz: number
  loin: number
  /** D'où il est parti, et jusqu'où il monte. */
  y: number
  haut: number
  /** Où en est son geste, de 0 à 1. */
  place: number
  parfaite: boolean
}

export const sansEsquive = (): Esquive => ({ genre: 'arriere', miroir: false, dx: 0, dz: 1, loin: 0, y: 0, haut: 0, place: 1, parfaite: false })

/** Il passe par-dessus celui vers lequel il pousse, à cet angle près, s'il est à cette distance. Puis il se reçoit derrière lui, à tant de mètres. */
const [VERS_LUI, SAUTE, DERRIERE] = [0.75, 3.6, 1.5]
/** Au-delà de cet angle, il recule. */
const RECULE = 2.35
/** De combien il monte : par-dessus quelqu'un, ou dans le vide. En mètres. */
const [PAR_DESSUS, BAS] = [1.5, 0.35]
/** En passant par-dessus, il quitte le sol, puis le retrouve. Ensuite il se retourne vers lui. */
const [ENVOL, POSE] = [0.12, 0.84]
/** À partir de là, un coup, un saut ou une autre esquive peuvent partir ; puis la course. */
const [ENCHAINE, REPART] = [0.66, 0.84]
/** Tout le monde retient son souffle un instant, sauf lui, quand il a attendu le dernier moment. En secondes. */
const SOUFFLE = 0.16
/** Il se tourne vite, en nombre de fois son allure habituelle. */
const PIVOT = 1.6

/** Ctrl, ou B, dans un combat : il se jette hors d'atteinte, là où il pousse, ou en arrière. Rien ne le touche. */
export const esquive: Mouvement = {
  nom: 'esquive',
  tient: true,
  coupe: true,
  sec: true,
  intouchable: true,

  peutCommencer: (jeu) => jeu.glisseDemandee > 0 && jeu.corps.auSol && jeu.corps.peutSeRelever(jeu.terrain) && jeu.combat.menace.enCombat(jeu),

  commencer(jeu) {
    const { combat, reglages } = jeu
    const { menace } = combat
    jeu.glisseDemandee = 0
    jeu.verrou = 0
    combat.enchainement.depuis = Infinity
    const parfaite = menace.reste <= reglages.combat.parfaite
    if (parfaite) {
      menace.attaquant!.trompe = true
      for (const mannequin of combat.mannequins) mannequin.arret = Math.max(mannequin.arret, SOUFFLE)
    }
    combat.esquive = { ...choisir(jeu), y: jeu.corps.y, place: 0, parfaite }
    jeu.signaler({ nom: 'esquive', parfaite })
  },

  avancer(jeu, dt) {
    const { corps, combat, ordres } = jeu
    const { esquive } = combat
    const { genre, dx, dz, loin, haut, place, miroir } = esquive
    const duree = DUREES[genre]
    esquive.place = Math.min(1, place + dt / duree)

    // Son corps se place dans l'axe de son geste. Passé par-dessus, il fait demi-tour.
    const demiTour = genre === 'avant' && haut === PAR_DESSUS && place > ENCHAINE - 0.1
    const sens = genre === 'avant' ? 0 : genre === 'arriere' ? Math.PI : miroir ? Math.PI / 2 : -Math.PI / 2
    const cap = Math.atan2(dx, dz) + sens + (demiTour ? Math.PI : 0)
    jeu.tournerVers(Math.sin(cap), Math.cos(cap), dt * PIVOT)

    // Vif au départ, il finit sur sa lancée.
    corps.filer(Math.atan2(dx, dz), (loin / duree) * (1.45 - 0.9 * place))
    if (genre === 'avant') sauter(jeu, dt)
    else if (corps.auSol) corps.suivreLeSol(jeu.terrain, dt)
    if (!corps.auSol && genre !== 'avant') return 'chute'

    if (esquive.place < ENCHAINE || !corps.auSol) return esquive.place >= 1 ? 'chute' : null
    if (combat.demande > 0) return frapper(jeu)
    if (jeu.glisseDemandee > 0 && combat.menace.enCombat(jeu)) return 'esquive'
    if (jeu.sautDemande > 0 && jeu.appuiNeuf) return 'saut'
    if (esquive.place < (ordres.force > 0 ? REPART : 1)) return null
    if (ordres.force > 0) corps.filer(Math.atan2(ordres.x, ordres.z), corps.vitesse)
    return 'course'
  },
}

/** Là où il pousse, par rapport à celui qui le menace. */
function choisir(jeu: Jeu): Omit<Esquive, 'y' | 'place' | 'parfaite'> {
  const { corps, ordres, reglages, combat } = jeu
  const lui = combat.menace.attaquant ?? combat.menace.plusProche(jeu)!
  const [ex, ez] = [lui.x - corps.x, lui.z - corps.z]
  const vers = Math.atan2(ex, ez)
  const direction = ordres.force > 0.2 ? Math.atan2(ordres.x, ordres.z) : vers + Math.PI
  const ecart = angleCourt(direction - vers)
  const loin = reglages.combat.esquive
  if (Math.abs(ecart) < VERS_LUI) {
    const distance = Math.hypot(ex, ez)
    const dessus = distance < SAUTE
    // Par-dessus lui, il vise pile son dos.
    const ici = dessus ? vers : direction
    return { genre: 'avant', miroir: false, dx: Math.sin(ici), dz: Math.cos(ici), loin: dessus ? distance + DERRIERE : loin, haut: dessus ? PAR_DESSUS : BAS }
  }
  const genre = Math.abs(ecart) > RECULE ? 'arriere' : 'cote'
  // Un angle positif va vers sa gauche.
  return { genre, miroir: genre === 'cote' && ecart < 0, dx: Math.sin(direction), dz: Math.cos(direction), loin, haut: 0 }
}

/** Il s'envole en cloche, et retrouve le sol à la fin. */
function sauter(jeu: Jeu, dt: number): void {
  const { corps, terrain, combat } = jeu
  const { place, y, haut } = combat.esquive
  if (place < ENVOL || (corps.auSol && place > 0.5)) {
    corps.suivreLeSol(terrain, dt)
    return
  }
  const part = (place - ENVOL) / (POSE - ENVOL)
  corps.quitterLeSol()
  corps.vy = (y + haut * 4 * part * (1 - part) - corps.y) / dt
  corps.voler(terrain, 0, Infinity, dt)
  // Il a sauté d'un rebord : il finit sa cloche plus bas.
  if (part >= 1 && !corps.auSol) corps.vy = -6
}
