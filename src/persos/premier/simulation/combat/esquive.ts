import { angleCourt } from '../../../../commun/maths'
import type { Mannequin } from '../../../../simulation/adversaires/mannequin'
import { BIEN_JOUE } from '../../../../simulation/vie'
import type { Jeu, Mouvement } from '../jeu'
import { frapper } from './lasso'

/** Durée de chaque esquive, en secondes, comme dans animations_esquive.py. */
const DUREES = { cote: 0.42, arriere: 0.42, avant: 0.5 } as const
export const PARFAITE = 0.8
/** Dans la parfaite, il reste suspendu là, et le coup le traverse à ce moment, en secondes. */
export const TRAVERSE = 0.34
export type GenreDEsquive = keyof typeof DUREES

export interface Esquive {
  genre: GenreDEsquive
  /** Vers sa droite, plutôt que vers sa gauche. */
  miroir: boolean
  /** Celui qu'il ne quitte pas des yeux. */
  lui: Mannequin | null
  /** Sa direction, la distance à parcourir, et de combien il fait le tour de l'autre, à sa gauche s'il est positif. */
  dx: number
  dz: number
  loin: number
  autour: number
  /** Où en est son geste, de 0 à 1. */
  place: number
  parfaite: boolean
}

export const sansEsquive = (): Esquive => ({ genre: 'arriere', miroir: false, lui: null, dx: 0, dz: 1, loin: 0, autour: 0, place: 1, parfaite: false })

/** Il passe derrière celui vers lequel il pousse, à cet angle près, s'il est à cette distance : à tant de mètres de lui, en s'en écartant d'autant. */
const [VERS_LUI, PRES, DERRIERE, ECART] = [0.75, 3.6, 1.5, 1.3]
/** Trop loin pour passer derrière, il s'arrête à cette distance de lui. */
const DEVANT = 1.3
/** Au-delà de cet angle, il recule. */
const RECULE = 2.35
/** À partir de là, un coup, un saut ou une autre esquive peuvent partir ; puis la course. */
const [ENCHAINE, REPART] = [0.66, 0.84]
/** Celui qui allait frapper avant ce temps ne le suit plus : il frappe là où il était. En secondes. */
const PERD = 0.6
/** Quand il a attendu le dernier moment, tout le monde retient son souffle un instant, sauf lui. En secondes. */
const SOUFFLE = 0.16
/** Le coup lui arrive à cette hauteur, en mètres. */
const POITRINE = 1.2
/** Il se tourne vite, en nombre de fois son allure habituelle. */
const PIVOT = 2.4
/** Suspendu, il dérive à peine : cette part de son allure, jusqu'à ce moment. Puis il file, et ralentit jusqu'à celui-ci. */
const [DERIVE, FILE, FREINE] = [0.1, 0.44, 0.96]

/** Ctrl, ou B, dans un combat : il se glisse hors d'atteinte, là où il pousse, ou en arrière. Rien ne le touche. */
export const esquive: Mouvement = {
  nom: 'esquive',
  tient: true,
  coupe: true,
  sec: true,
  intouchable: true,

  peutCommencer: (jeu) => jeu.glisseDemandee > 0 && jeu.corps.auSol && jeu.corps.peutSeRelever(jeu.terrain) && jeu.adversaires.menace.enCombat(jeu),

  commencer(jeu) {
    const { adversaires } = jeu
    const { combat, reglages } = jeu.pouvoirs
    const { menace } = adversaires
    jeu.glisseDemandee = 0
    jeu.verrou = 0
    combat.enchainement.depuis = Infinity
    const parfaite = menace.reste <= reglages.combat.parfaite
    combat.esquive = { ...choisir(jeu), place: 0, parfaite }
    if (menace.reste <= PERD) menace.attaquant!.perdu = !parfaite
    if (parfaite) {
      const attaquant = menace.attaquant!
      // Son coup attend que le perso soit suspendu : il arrive toujours au même moment du salto.
      const attend = TRAVERSE - menace.reste
      attaquant.trompe = true
      combat.finisher.gagner(jeu, 'parfaite')
      jeu.vie.gagner(BIEN_JOUE)
      for (const mannequin of adversaires.mannequins) mannequin.arret = Math.max(mannequin.arret, mannequin === attaquant ? attend : SOUFFLE)
    }
    jeu.signaler({ nom: 'esquive', parfaite, x: jeu.corps.x, y: jeu.corps.y + POITRINE, z: jeu.corps.z })
  },

  avancer(jeu, dt) {
    const { corps, ordres, adversaires } = jeu
    const { combat } = jeu.pouvoirs
    const { esquive } = combat
    const { genre, lui, dx, dz, loin, autour, place, parfaite } = esquive
    const duree = parfaite ? PARFAITE : DUREES[genre]
    esquive.place = Math.min(1, place + dt / duree)

    // Il ne le quitte pas des yeux.
    if (lui) jeu.tournerVers(lui.x - corps.x, lui.z - corps.z, dt * PIVOT)

    const vite = (loin / duree) * (parfaite ? allureDuSalto(place) : 1.45 - 0.9 * place)
    const tourne = ((Math.PI * autour) / duree) * Math.cos(Math.PI * place)
    const [vx, vz] = [dx * vite + dz * tourne, dz * vite - dx * tourne]
    corps.filer(Math.atan2(vx, vz), Math.hypot(vx, vz))
    if (corps.auSol) corps.suivreLeSol(jeu.terrain, dt)
    if (!corps.auSol) return 'chute'

    if (esquive.place < ENCHAINE) return null
    if (combat.demande > 0) return frapper(jeu)
    if (jeu.glisseDemandee > 0 && adversaires.menace.enCombat(jeu)) return 'esquive'
    if (jeu.sautDemande > 0 && jeu.appuiNeuf) return 'saut'
    if (esquive.place < (ordres.force > 0 ? REPART : 1)) return null
    if (ordres.force > 0) corps.filer(Math.atan2(ordres.x, ordres.z), corps.vitesse)
    return 'course'
  },
}

/** Il dérive tant qu'il est suspendu, puis il file. En nombre de fois son allure moyenne. */
function allureDuSalto(place: number): number {
  const file = Math.min(1, Math.max(0, (place - FILE) / (FREINE - FILE)))
  return DERIVE + (((1 - DERIVE) * Math.PI) / 2 / (FREINE - FILE)) * Math.sin(Math.PI * file)
}

/** Là où il pousse, par rapport à celui qui le menace. */
function choisir(jeu: Jeu): Omit<Esquive, 'place' | 'parfaite'> {
  const { corps, ordres, adversaires } = jeu
  const { reglages } = jeu.pouvoirs
  const lui = adversaires.menace.attaquant ?? adversaires.menace.plusProche(jeu)!
  const [ex, ez] = [lui.x - corps.x, lui.z - corps.z]
  const vers = Math.atan2(ex, ez)
  const direction = ordres.force > 0.2 ? Math.atan2(ordres.x, ordres.z) : vers + Math.PI
  // Un angle positif va vers sa gauche.
  const ecart = angleCourt(direction - vers)
  const loin = reglages.combat.esquive
  const droit = { lui, dx: Math.sin(direction), dz: Math.cos(direction), loin, autour: 0 }
  if (Math.abs(ecart) < VERS_LUI) {
    const distance = Math.hypot(ex, ez)
    const miroir = ecart < 0
    if (distance >= PRES) return { ...droit, genre: 'avant', miroir, loin: Math.min(loin, distance - DEVANT) }
    // Il vise pile son dos. En encre, il lui passe au travers.
    const passe = adversaires.menace.reste <= reglages.combat.parfaite
    return { lui, genre: 'avant', miroir, dx: ex / distance, dz: ez / distance, loin: distance + DERRIERE, autour: passe ? 0 : miroir ? -ECART : ECART }
  }
  const genre = Math.abs(ecart) > RECULE ? 'arriere' : 'cote'
  return { ...droit, genre, miroir: genre === 'cote' && ecart < 0 }
}
