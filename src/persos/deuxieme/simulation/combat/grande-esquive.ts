import { angleCourt, borner } from '../../../../commun/maths'
import { dansLaBande, type Danger } from '../../../../simulation/boss/dangers'
import { suivreLeSol } from '../../../../simulation/mouvements/au-sol'
import { BIEN_JOUE } from '../../../../simulation/vie'
import { versUnBord } from '../elan'
import type { Jeu, Mouvement } from '../jeu'
import { bond } from './bond'

/**
 * Sa grande vrille : face à la grosse attaque d'un boss, ses deux paumes explosent et la vrillent loin sur le côté.
 * Les esquives ordinaires n'y suffisent pas. Faite au dernier moment, le temps ralentit.
 * Face à un balayage, il n'y a pas de côté : elles la font vriller vers le haut, par-dessus.
 */

/** Son geste, le temps pendant lequel rien ne la touche, et à partir de quand elle peut repartir. En secondes. */
export const GRANDE_VRILLE = { nom: 'Grande vrille', duree: 0.82, intouchable: 0.55, libre: 0.62 } as const
/** Au dernier moment : l'attaque arrive avant ce temps, en secondes. */
export const PARFAITE = 0.5
/** Après elle, un instant avant de pouvoir recommencer. Sans ça, la touche suffirait à tout éviter. En secondes. */
export const REPOS_DE_VRILLE = 0.3
/** Jusqu'où elle monte par-dessus un balayage, en mètres, et la part de son geste au bout de laquelle elle est retombée. */
const [MONTE, RETOMBEE] = [2.8, 0.92]
/** Là-haut, elle garde un peu la main sur sa route, en m/s. */
const DERIVE = 3
/** La distance qu'elle franchit : la première qui la sort de tout. En mètres. */
const LOINS = [3.6, 4.6, 5.6] as const
/** Elle en a fait presque tout à cette part de son geste. */
const ARRIVEE = 0.72
/** Sa seconde explosion la relance à ce moment-là de son geste. */
const RELANCE = 0.3
/** À moins de ça du milieu d'un cercle, elle n'a pas de côté par où il serait plus court. En mètres. */
const AU_MILIEU = 0.4
/** La grosse attaque la menace à cette distance de sa bande près, en mètres. */
const PRES = 0.6
/** S'il pousse de côté d'au moins ça, c'est lui qui choisit. */
const IL_CHOISIT = 0.35
/** Sa poitrine, au-dessus de ses pieds, en mètres. */
const POITRINE = 1.1

export interface GrandeEsquive {
  /** Vers sa droite, plutôt que vers sa gauche. */
  readonly aDroite: boolean
  /** Sa route, de longueur 1, et jusqu'où elle va, en mètres. */
  readonly dx: number
  readonly dz: number
  readonly loin: number
  readonly parfaite: boolean
  /** Par-dessus, et non de côté : d'où elle est partie, en hauteur. Null : de côté. */
  readonly dEnBas: number | null
  /** Où en est son geste, de 0 à 1. */
  place: number
  relancee: boolean
}

export const grandeEsquive: Mouvement = {
  nom: 'grande esquive',
  tient: true,
  coupe: true,

  peutCommencer: (jeu) =>
    jeu.glisseDemandee > 0 && jeu.boss !== null && jeu.pouvoirs.depuisLaVrille >= REPOS_DE_VRILLE && jeu.corps.peutSeRelever(jeu.terrain) && jeu.boss.menaceSur(jeu.corps.x, jeu.corps.z, PRES) !== null,

  commencer(jeu) {
    const { corps, vie, pouvoirs, pouvoirs: { combat } } = jeu
    const { danger, temps } = jeu.boss!.menaceSur(corps.x, corps.z, PRES)!
    const parfaite = temps <= PARFAITE
    const dEnBas = danger.genre === 'arc' ? corps.y : null
    const route = dEnBas === null ? choisir(jeu, danger) : { dx: 0, dz: 0, loin: 0, aDroite: danger.sens === 1 }
    combat.vrille = { ...route, parfaite, dEnBas, place: 0, relancee: false }
    if (dEnBas !== null) corps.quitterLeSol()
    combat.tenirLaSuite()
    combat.aGauche = !combat.vrille.aDroite
    pouvoirs.neRienCharger()
    pouvoirs.elan = pouvoirs.frappe = null
    pouvoirs.depuisLaVrille = 0
    jeu.glisseDemandee = jeu.verrou = 0
    if (parfaite) {
      jeu.boss!.saluer()
      vie.gagner(BIEN_JOUE)
      combat.jauge.gagner(jeu, 'parfaite')
    }
    const { dx, dz, aDroite } = combat.vrille
    jeu.signaler({ nom: 'grande esquive', parfaite, x: corps.x, y: corps.y + POITRINE, z: corps.z })
    jeu.signaler({ nom: 'explosion', genre: 'esquive', dx, dy: dEnBas === null ? 0 : 1, dz, force: 1, tour: 0, mains: dEnBas === null ? [aDroite ? 1 : -1] : [1, -1] })
  },

  finir({ pouvoirs }) {
    pouvoirs.combat.vrille = null
    pouvoirs.depuisLaVrille = 0
  },

  avancer(jeu, dt) {
    const { corps, ordres, pouvoirs, pouvoirs: { combat } } = jeu
    const elle = combat.vrille!
    const { dx, dz, loin } = elle
    const avant = elle.place
    elle.place = Math.min(1, avant + dt / GRANDE_VRILLE.duree)
    pouvoirs.depuisLaVrille = 0
    combat.tenirLaSuite()
    if (!elle.relancee && elle.place >= RELANCE) {
      elle.relancee = true
      jeu.signaler({ nom: 'explosion', genre: 'esquive', dx, dy: 0.3, dz, force: 0.8, tour: 0, mains: [1, -1] })
    }
    // Jetée d'un coup, puis ses semelles raclent.
    const fait = (part: number) => loin * (1 - (1 - borner(part / ARRIVEE, 0, 1)) ** 2.2)
    const vite = (fait(elle.place) - fait(avant)) / dt
    corps.filer(Math.atan2(dx * vite, dz * vite), vite)
    // Elle ne le quitte pas des yeux.
    const { x, z } = jeu.boss?.boss ?? corps
    jeu.tournerVers(x - corps.x, z - corps.z, dt * 2.4)
    if (elle.dEnBas !== null) {
      const haut = elle.dEnBas + MONTE * Math.sin(Math.PI * Math.min(1, elle.place / RETOMBEE)) ** 0.75
      const pousse = DERIVE * ordres.force
      corps.porter(corps.x + ordres.x * pousse * dt, haut, corps.z + ordres.z * pousse * dt, dt)
      corps.sortirDesMurs(jeu.terrain)
    } else if (corps.auSol) {
      const tombe = suivreLeSol(jeu, dt)
      if (tombe) return tombe
    } else {
      // En l'air, sa vrille la porte : elle ne tombe qu'après.
      corps.porter(corps.x + corps.vx * dt, corps.y, corps.z + corps.vz * dt, dt)
      corps.sortirDesMurs(jeu.terrain)
    }
    if (elle.place * GRANDE_VRILLE.duree < GRANDE_VRILLE.libre) return null
    if (combat.contrera || combat.demande > 0) return 'coup'
    const relance = [bond, versUnBord].find((mouvement) => mouvement.peutCommencer(jeu))
    if (relance) return relance.nom
    if (jeu.sautDemande > 0 && jeu.appuiNeuf) return 'saut'
    if (elle.place < (ordres.force > 0 ? 0.86 : 1)) return null
    if (!corps.auSol) return 'chute'
    if (ordres.force > 0) corps.filer(Math.atan2(ordres.x, ordres.z), jeu.reglages.course.croisiere * 0.7 * ordres.force)
    return 'course'
  },
}

/** Le côté où il pousse, sinon le plus court pour sortir. Et la première distance qui la mette hors de tout, sans rien à traverser. */
function choisir(jeu: Jeu, danger: Danger): Pick<GrandeEsquive, 'aDroite' | 'dx' | 'dz' | 'loin'> {
  const { corps, ordres, terrain } = jeu
  const combat = jeu.boss!
  const { x: [x0, x1], z: [z0, z1] } = combat.definition.arene
  // La gauche de l'attaque. D'un cercle ou d'un arc, on sort en s'éloignant de son milieu. En plein milieu, par le côté, face à lui.
  const rayon = Math.hypot(corps.x - danger.x, corps.z - danger.z)
  const rond = danger.genre === 'cercle' || danger.genre === 'arc'
  const face = Math.atan2(combat.boss.x - corps.x, combat.boss.z - corps.z)
  const [gx, gz] = !rond ? [danger.dz, -danger.dx] : rayon > AU_MILIEU ? [(corps.x - danger.x) / rayon, (corps.z - danger.z) / rayon] : [Math.cos(face), -Math.sin(face)]
  const pousse = ordres.force > 0.3 ? ordres.x * gx + ordres.z * gz : 0
  const voulu = Math.abs(pousse) > IL_CHOISIT ? Math.sign(pousse) : Math.sign((corps.x - danger.x) * gx + (corps.z - danger.z) * gz) || 1
  const libre = (cote: number, loin: number): boolean => {
    const [x, z] = [corps.x + gx * cote * loin, corps.z + gz * cote * loin]
    if (x < x0 + 0.6 || x > x1 - 0.6 || z < z0 + 0.6 || z > z1 - 0.6) return false
    // Ni dans l'encre qui gagne le toit.
    if (combat.encre?.contient(x, z)) return false
    // Un balayage couvre tout le toit : il n'y a nulle part où lui échapper.
    if (combat.dangers.some((autre) => autre.genre !== 'arc' && !autre.passee && dansLaBande(autre, x, z, 0.35) !== null)) return false
    return terrain.rayon(corps.x, corps.y + 0.8, corps.z, gx * cote, 0, gz * cote, loin + 0.4) === null
  }
  let choix = { cote: voulu, loin: LOINS[1] as number }
  const trouve = [voulu, -voulu].flatMap((cote) => LOINS.map((loin) => ({ cote, loin }))).find(({ cote, loin }) => libre(cote, loin))
  if (trouve) choix = trouve
  const [dx, dz] = [gx * choix.cote, gz * choix.cote]
  // À sa droite ou à sa gauche à elle, qui fait face au boss.
  const vers = Math.atan2(combat.boss.x - corps.x, combat.boss.z - corps.z)
  return { dx, dz, loin: choix.loin, aDroite: angleCourt(Math.atan2(dx, dz) - vers) < 0 }
}
