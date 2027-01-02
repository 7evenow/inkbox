import { angleCourt, borner } from '../../../commun/maths'
import { barre } from '../../../simulation/mouvements/barre'
import { seRecevoir } from '../../../simulation/mouvements/en-lair'
import { poteau } from '../../../simulation/mouvements/poteau'
import { type Bord, chercherUnBord } from './bord'
import { gardeVers, type Jet, versLeBord } from './jet'
import type { Jeu, Mouvement } from './jeu'
import { AU_PLUS_TARD, choisirLeRenvoi, prendreCroix, SE_PREPARE, suivreCroix } from './renvois'
import { veutVoler } from './vol'

/** Elle passe le bord en montant encore un peu, entre ces deux vitesses, et jamais plus lentement que ça. Sans rien demander, elle ralentit jusqu'à la dernière pour pouvoir s'arrêter. En m/s. */
const [PASSE, SORTIE_MIN, SANS_RIEN] = [[0.5, 5], 12, 13] as const
/** Reprendre son vol en route, ou être arrêtée par quelque chose, lui rend la main. Elle garde son élan, jusqu'à ces vitesses à plat et en montée. */
const [LIBRE_MAX, MONTE_MAX] = [30, 15]
/** Quelque chose l'arrête : elle avance de moins que cette part de son allure pendant ce temps-là, en secondes. Son chemin était libre en partant : c'est rare. */
const [PATIENCE, BLOQUE] = [0.025, 0.4]
/** Tout près du bord, un choc veut dire qu'elle y est. En secondes. */
const Y_EST = 0.1
const PRISES = { barre, poteau }
/** Arrivée sur un toit de voiture, il lui reste au plus cet élan, en m/s. */
const SUR_PLACE = 1.5
/** Sans Espace, elle se pose toujours sur ce bord : il pousse ailleurs, elle part au plus de tant à côté, pour ne pas en tomber. Plus en arrière que ça, elle s'y pose seulement, à cette vitesse, et reste droite ce temps-là. En radians, m/s et secondes. */
const [A_COTE, EN_ARRIERE, SE_POSE, S_Y_TIENT] = [1.15, 1.9, 5, 0.25]

/** Sans Espace, ses deux paumes éclatent devant elle en passant le bord : c'est ce qui la ralentit. Moins fort s'il pousse : elle garde alors son allure. */
const [FREINE, FREINE_A_PEINE] = [0.5, 0.36]

/** Son vol vers le bord qu'elle a visé. */
export interface Elan {
  readonly bord: Bord
  readonly jet: Jet
  /** Combien dure ce vol, en secondes. */
  readonly duree: number
  /** Espace compte à partir de ce temps-là avant le bord, en secondes : plus longtemps quand elle vient de loin. */
  readonly fenetre: number
  /** Le temps qu'il lui reste avant d'y être. */
  reste: number
  bloque: number
  /** Espace est tombé en route : elle repartira du bord. */
  pret: boolean
}

/**
 * R1, en regardant un bord. Les règles, voulues par Théo : une seule explosion, et elle va toujours jusqu'au point. Le joystick n'y change rien :
 * il choisit seulement où elle repart du bord. Seul R2 l'annule, pour reprendre le vol. Espace juste avant le bord : elle en repart (`rebond.ts`), là où il pousse, ou vers le haut s'il le garde. Sans Espace, elle se freine de ses paumes.
 */
export const versUnBord: Mouvement = {
  nom: 'vers un bord',
  coupe: true,
  tient: true,

  peutCommencer: (jeu) => jeu.pouvoirs.peutExploser(jeu) && chercherUnBord(jeu) !== null,

  commencer(jeu) {
    const { corps, pouvoirs } = jeu
    const bord = chercherUnBord(jeu)!
    const { appui } = pouvoirs.reglages.propulsion
    const garde = gardeVers(jeu, bord)
    const jet = versLeBord(jeu, bord, appui * garde)
    const { x, y, z } = jet.elan
    pouvoirs.exploser(jeu, Math.atan2(x, z), Math.hypot(x, z), y, 'propulsion', undefined, appui, garde)
    pouvoirs.renvoi = pouvoirs.croix = null
    pouvoirs.croixGardee = false
    Object.assign(pouvoirs.venue, { cap: Math.atan2(x, z), duree: jet.duree })
    const { fenetre, partDuVol } = pouvoirs.reglages.propulsion
    pouvoirs.elan = { bord, jet, duree: jet.duree, fenetre: Math.max(fenetre, (jet.duree * partDuVol) / 100), reste: jet.duree, bloque: 0, pret: false }
    // R2 était déjà tenu : seul un nouvel appui lui fait reprendre son vol.
    pouvoirs.volNeuf = false
    corps.quitterLeSol()
    // L'appui qui l'a fait sauter n'est pas celui du renvoi.
    jeu.appuiNeuf = false
    jeu.rendreLesSauts()
    jeu.tempsDepuisLeBord = Infinity
  },

  avancer(jeu, dt) {
    const { corps, terrain, pouvoirs } = jeu
    const elan = pouvoirs.elan!
    const { bord, duree, jet } = elan
    pouvoirs.depuisPropulsion = 0
    suivreCroix(jeu, dt)
    // Espace ne compte que dans la fenêtre : tombé plus tôt, il est oublié, même s'il est encore tenu.
    if (jeu.appuiNeuf) {
      if (elan.reste < elan.fenetre) {
        elan.pret = true
        prendreCroix(jeu)
      }
      jeu.appuiNeuf = false
      jeu.sautDemande = 0
    }
    if (pouvoirs.seRamasserEnVol(jeu, dt)) return null
    if (pouvoirs.volNeuf && veutVoler(jeu)) {
      reprendreLaMain(jeu)
      return 'vol'
    }

    // Sa vitesse au milieu du pas : elle arrive exactement là où il faut.
    const depuis = duree - elan.reste
    jet.porter(corps, Math.max(0, depuis - dt / 2), depuis + dt / 2)
    pouvoirs.venue.pente = Math.atan2(corps.vy, corps.vitesse)
    if (elan.pret && elan.reste < (pouvoirs.croix === null ? SE_PREPARE : AU_PLUS_TARD)) pouvoirs.renvoi ??= choisirLeRenvoi(jeu)
    const { x, y, z } = corps
    if (corps.vitesse > 0.5) jeu.tournerVers(corps.vx, corps.vz, dt)
    const choc = corps.voler(terrain, 0, Infinity, dt)
    elan.reste -= dt

    if ((bord.genre === 'barre' || bord.genre === 'poteau') && PRISES[bord.genre].peutCommencer(jeu)) return arrivee(jeu, bord, elan.pret ? 'rebond' : bord.genre)
    if (elan.reste <= 0 || (choc !== null && elan.reste < Y_EST)) return seposer(jeu, elan, choc)
    if (choc !== null && elan.reste < duree * 0.35) return seRecevoir(jeu, choc)
    if (choc !== null) {
      // Elle frôle le sol en partant, sans s'y poser.
      corps.quitterLeSol()
      corps.vy = Math.max(corps.vy, 0)
    }
    const avance = Math.hypot(corps.x - x, corps.y - y, corps.z - z)
    elan.bloque = avance < jet.allure * BLOQUE * dt ? elan.bloque + dt : 0
    if (elan.bloque <= PATIENCE) return null
    // Elle ne reste jamais collée à ce qui l'arrête.
    return elan.reste < Y_EST ? seposer(jeu, elan, null) : reprendreLaMain(jeu)
  },

  finir({ pouvoirs }) {
    pouvoirs.elan = pouvoirs.frappe = null
  },
}

function reprendreLaMain({ corps }: Jeu): string {
  if (corps.vitesse > LIBRE_MAX) corps.filer(corps.direction, LIBRE_MAX)
  corps.vy = Math.min(corps.vy, MONTE_MAX)
  return corps.vy > 0 ? 'envol' : 'chute'
}

function arrivee({ pouvoirs }: Jeu, bord: Bord, suite: string): string {
  pouvoirs.depuisLeBord = 0
  // Elle y est : son élan ne la porte plus par-dessus.
  pouvoirs.emportee = false
  pouvoirs.bordTouche = bord
  return suite
}

/** Elle pose le pied sur le bord, et continue sur son élan, là où il pousse. `choc` : elle touche déjà le sol. */
function seposer(jeu: Jeu, { bord, pret }: Elan, choc: number | null): string {
  const { corps, ordres } = jeu
  // Sur le toit d'une voiture, elle s'arrête.
  if (bord.genre === 'dessus') {
    arrivee(jeu, bord, '')
    corps.filer(corps.direction, Math.min(corps.vitesse, SUR_PLACE))
    if (choc !== null) return seRecevoir(jeu, choc)
    corps.quitterLeSol()
    corps.vy = Math.min(corps.vy, 0)
    return 'chute'
  }
  if (pret) return arrivee(jeu, bord, 'rebond')
  arrivee(jeu, bord, '')
  if (bord.genre !== 'bord') return 'chute'
  const pousse = ordres.force > 0.3
  const [dx, dz] = [-Math.sin(corps.direction), -Math.cos(corps.direction)]
  jeu.signaler({ nom: 'explosion', genre: 'retient', dx, dy: 0, dz, force: pousse ? FREINE_A_PEINE : FREINE, tour: 0, mains: [1, -1] })
  const dedans = Math.atan2(-bord.nx, -bord.nz)
  const ecart = pousse ? angleCourt(Math.atan2(ordres.x, ordres.z) - dedans) : 0
  if (Math.abs(ecart) > EN_ARRIERE) {
    corps.filer(dedans, SE_POSE)
    jeu.verrouiller(S_Y_TIENT, S_Y_TIENT)
  } else {
    const cap = pousse ? dedans + borner(ecart, -A_COTE, A_COTE) : corps.vitesse < SORTIE_MIN ? dedans : corps.direction
    corps.filer(cap, Math.max(SORTIE_MIN, pousse ? corps.vitesse : Math.min(corps.vitesse, SANS_RIEN)))
  }
  if (choc !== null) return seRecevoir(jeu, choc)
  corps.quitterLeSol()
  corps.vy = borner(corps.vy, ...PASSE)
  return 'envol'
}
