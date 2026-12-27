import { angleCourt, borner, palier } from '../../../commun/maths'
import { MARCHE, RAYON_PIEDS } from '../../../simulation/corps'
import { hautDuCapot, MODELES } from '../../../simulation/rue/modeles'
import type { Poursuite } from '../../../simulation/rue/poursuite'
import type { Voiture } from '../../../simulation/rue/voitures'
import type { Jeu, Mouvement } from './jeu'

/** L1, ou X, compte encore ce temps-là, en secondes. */
const PATIENCE = 0.3

// De face.
/** Elle se met devant si la voiture arrive sur elle avant ce temps, en secondes, si elle n'est pas plus à l'écart que ça, en mètres, et si elle va au moins à cette vitesse, en m/s. */
const [ARRIVE, A_COTE, ROULE] = [1.25, 4.2, 4]
/** Elle glisse jusque devant elle à cette vitesse, au plus, en m/s, et l'attend au moins ce temps-là, les mains tendues, en secondes. */
const [SE_PLACE, TEND_LES_MAINS] = [11, 0.22]
/** Les mains en arrière, elle en est là de ce moment. Elle les jette sur elle ce temps-là avant le choc, en secondes. */
const [ARMEE, SE_JETTE] = [0.5, 0.17]
/** Le pare-chocs s'arrête à cette distance d'elle, en mètres. */
const BRAS_TENDUS = 0.69
/** Elle met ce temps-là à l'arrêter, en secondes, et ses paumes éclatent tous les tant. En dessous de cette vitesse, tout part d'un coup, et plus rien ne bouge. En m/s. */
const [EN, TOUS_LES, D_UN_COUP] = [0.95, 0.105, 2.6]
/** Puis elle se relève, en ce temps-là, en secondes. */
const SE_RELEVE = 0.62

// Le moteur.
/** Elle se jette dessus entre ces distances, en mètres, si elle est vers là où il regarde ou pousse, à cet angle près. Plus haut que ce regard, il cherche un toit. En radians. */
const [TROP_PRES, PORTEE, VERS_ELLE, VERS_UN_TOIT] = [2.6, 27, 0.62, 0.3]
/** Son bond va à cette vitesse, en m/s, dure entre ces deux temps, en secondes, et passe à cette hauteur au-dessus du chemin, par mètre. */
const [BOND, DURE, MONTE] = [36, [0.24, 0.62], 0.11] as const
/** Accroupie sur le capot, elle s'accroche et arme ce temps-là, en secondes, à cette distance du nez, en mètres. */
const [S_ACCROCHE, DU_NEZ] = [0.34, 0.95]
/** Sa paume traverse le capot : le moteur la jette en l'air, à cette vitesse, et tant de fois plus vite que la voiture vers l'avant. Puis elle retombe, à cette gravité. En m/s et en m/s². */
const [SAUTE, PLUS_VITE, RETOMBE] = [8.6, 1.08, 19]
/** Du capot jusqu'au sol, à peu près, en secondes. */
const TOMBE = 0.98
/** Elle freine de tant, en dérapant, et son nez plonge de tant. En m/s² et en radians par seconde. */
const [CALE, PLONGE] = [10.5, 3.1]
/** Elle se reçoit face à elle, et glisse encore ce temps-là, en secondes. */
const SE_RECOIT = 0.5
/** Le temps se retient quand le moteur éclate : sa vitesse, et combien de temps, en secondes du joueur. */
const RETIENT = { lent: 0.32, tient: 0.2, revient: 0.22 }

/** Ce qu'elle fait d'une voiture. */
export interface Prise {
  readonly voiture: Voiture
  readonly comment: 'face' | 'moteur'
  phase: 'attend' | 'pousse' | 'arrête' | 'vole' | 'accroche' | 'saute' | 'reçoit'
  /** Depuis le début de cette phase, et ce qu'elle doit durer, en secondes. */
  temps: number
  duree: number
  /** D'où elle s'est jetée. Et la vitesse de la voiture quand elle l'a touchée, en m/s. */
  readonly depuis: { readonly x: number; readonly y: number; readonly z: number }
  vite: number
  /** De face, avant le choc : ses mains reculent pour frapper, de 0 à 1, puis elle les jette. */
  part: number
  /** La prochaine main qui éclate : 1 la gauche, -1 la droite. Et dans combien de temps. */
  main: number
  avant: number
}

const poursuite = (jeu: Jeu): Poursuite | null => jeu.rue?.poursuite ?? null
const passer = (prise: Prise, phase: Prise['phase'], duree: number): void => void Object.assign(prise, { phase, duree, temps: 0 })
const commencer = (jeu: Jeu, voiture: Voiture, comment: Prise['comment'], phase: Prise['phase'], duree: number): void => {
  const { corps: { x, y, z }, pouvoirs } = jeu
  pouvoirs.neRienCharger()
  pouvoirs.elan = pouvoirs.frappe = null
  pouvoirs.propulsionDemandee = pouvoirs.arretDemande = 0
  pouvoirs.combat.demande = 0
  jeu.verrou = 0
  pouvoirs.prise = { voiture, comment, phase, temps: 0, duree, depuis: { x, y, z }, vite: voiture.vitesse, part: 0, main: 1, avant: 0 }
}

/** Le temps qu'un appui pour l'arrêter compte encore. */
export const demanderLArret = (jeu: Jeu): void => void (jeu.pouvoirs.arretDemande = PATIENCE)

// ---------------------------------------------------------------- De face

/** Celle qui arrive droit sur elle. */
function enFace(jeu: Jeu): Voiture | null {
  const { corps } = jeu
  const voiture = poursuite(jeu)?.lancee
  if (!voiture || voiture.vitesse < ROULE || Math.abs(corps.y) > 1) return null
  const { devant, cote } = placeDe(corps, voiture)
  const dans = (devant - MODELES[voiture.modele].long / 2 - BRAS_TENDUS) / voiture.vitesse
  return dans > 0 && dans < ARRIVE && Math.abs(cote) < Math.min(A_COTE, 1.2 + SE_PLACE * dans) ? voiture : null
}

/** Où il est, vu de la voiture : de combien devant son milieu, et de combien vers sa gauche. En mètres. */
function placeDe({ x, z }: { x: number; z: number }, voiture: Voiture): { devant: number; cote: number } {
  const [sin, cos] = [Math.sin(voiture.cap), Math.cos(voiture.cap)]
  const [dx, dz] = [x - voiture.x, z - voiture.z]
  return { devant: dx * sin + dz * cos, cote: dx * cos - dz * sin }
}

/** L1 devant une voiture qui fonce sur elle : les deux paumes sur le capot, elle recule avec elle, ses explosions la freinent, et la dernière l'arrête net. */
export const arretDeFace: Mouvement = {
  nom: 'arrêt de face',
  tient: true,
  coupe: true,
  intouchable: true,

  peutCommencer(jeu) {
    const { corps, terrain, pouvoirs: { gardes, arretDemande } } = jeu
    if (!corps.auSol || gardes.charge || (arretDemande <= 0 && !gardes.contre) || !corps.peutSeRelever(terrain)) return false
    return enFace(jeu) !== null
  },

  commencer(jeu) {
    const voiture = enFace(jeu)!
    commencer(jeu, voiture, 'face', 'attend', TEND_LES_MAINS)
    voiture.fuite!.fonce = true
  },

  finir({ pouvoirs }) {
    const fuite = pouvoirs.prise?.voiture.fuite
    if (fuite) fuite.fonce = false
    pouvoirs.prise = null
  },

  avancer(jeu, dt) {
    const { corps, pouvoirs } = jeu
    const prise = pouvoirs.prise!
    const { voiture } = prise
    prise.temps += dt
    const [sin, cos] = [Math.sin(voiture.cap), Math.cos(voiture.cap)]
    const contre = MODELES[voiture.modele].long / 2 + BRAS_TENDUS
    const { devant, cote } = placeDe(corps, voiture)
    if (prise.phase === 'attend') {
      // Elle a tourné avant d'arriver, ou quelqu'un l'a arrêtée.
      if (poursuite(jeu)?.lancee !== voiture || prise.temps > ARRIVE * 1.6 || devant < 0) return 'course'
      const glisse = borner(-cote, -SE_PLACE * dt, SE_PLACE * dt)
      const recule = Math.max(0, contre - devant)
      aller(jeu, corps.x + cos * glisse + sin * recule, corps.z - sin * glisse + cos * recule, dt)
      jeu.tournerVers(-sin, -cos, dt * 2.5)
      const dans = (devant - contre) / Math.max(1, voiture.vitesse)
      prise.part = Math.max(prise.part, Math.min(ARMEE, (prise.temps / TEND_LES_MAINS) * ARMEE), 1 - dans / SE_JETTE)
      if (devant > contre + voiture.vitesse * dt) return null
      prise.vite = voiture.vitesse
      passer(prise, 'pousse', EN)
      voiture.bascule += 1.5
      poursuite(jeu)!.arreter(jeu, voiture.vitesse / EN, 0)
      eclater(jeu, prise, 'retient', [1, -1], 1)
      return null
    }
    // Le pare-chocs contre ses paumes, elle recule avec lui.
    const but = { x: voiture.x + sin * contre, z: voiture.z + cos * contre }
    if (prise.phase === 'pousse') {
      aller(jeu, but.x, but.z, dt)
      corps.cap = Math.atan2(-sin, -cos)
      prise.avant -= dt
      if (voiture.vitesse > D_UN_COUP) {
        voiture.bascule += 7.5 * dt
        if (prise.avant <= 0) {
          prise.main = -prise.main
          eclater(jeu, prise, 'retient', [prise.main], 0.75)
        }
        return null
      }
      voiture.vitesse = 0
      voiture.bascule += 3.4
      voiture.rebond += 1.3
      passer(prise, 'arrête', SE_RELEVE)
      eclater(jeu, prise, 'arrête', [1, -1], 1)
      jeu.signaler({ nom: 'ralenti', ...RETIENT })
      return null
    }
    // La dernière la repousse d'un pas.
    const pas = 2.6 * (1 - palier(0, 0.3, prise.temps)) * dt
    aller(jeu, corps.x + sin * pas, corps.z + cos * pas, dt)
    return prise.temps < prise.duree ? null : 'course'
  },
}

/** Elle y va, les pieds au sol, sans entrer dans un mur. */
function aller(jeu: Jeu, x: number, z: number, dt: number): void {
  const { corps, terrain } = jeu
  const sol = terrain.sol(x, z, RAYON_PIEDS, corps.y + MARCHE)
  corps.porter(x, sol && corps.y - sol.hauteur < 1 ? sol.hauteur : corps.y, z, dt)
  if (sol) corps.prendrePied(sol)
}

function eclater(jeu: Jeu, prise: Prise, genre: 'retient' | 'arrête', mains: readonly number[], force: number): void {
  const { cap } = prise.voiture
  prise.avant = TOUS_LES * jeu.pouvoirs.varier(0.75, 1.3)
  jeu.signaler({ nom: 'explosion', genre, dx: Math.sin(cap), dy: 0, dz: Math.cos(cap), force, tour: 0, mains })
}

// ---------------------------------------------------------------- Le moteur

/** Celle sur laquelle R1 la jetterait : celle qu'il regarde ou vers qui il pousse, ou celle qui la porte. */
export function chercherUnMoteur(jeu: Jeu): Voiture | null {
  const { corps, ordres } = jeu
  const voiture = poursuite(jeu)?.lancee
  if (!voiture) return null
  if (jeu.rue!.voitures.porte(voiture, corps)) return voiture
  const but = capot(voiture)
  const [dx, dy, dz] = [but.x - corps.x, but.y - corps.y, but.z - corps.z]
  const loin = Math.hypot(dx, dz)
  if (ordres.hausse > VERS_UN_TOIT || loin < TROP_PRES || Math.hypot(loin, dy) > PORTEE || dy > 5) return null
  const la = Math.atan2(dx, dz)
  const sens = [ordres.regard ?? corps.cap, ...(ordres.force > 0.2 ? [Math.atan2(ordres.x, ordres.z)] : [])]
  if (sens.every((un) => Math.abs(angleCourt(la - un)) > VERS_ELLE)) return null
  // Un mur entre elles deux.
  const long = Math.hypot(dx, dy, dz)
  const mur = jeu.terrain.rayon(corps.x, corps.y + 1, corps.z, dx / long, dy / long, dz / long, long - 2.5, ({ element: { fin, role } }) => !fin && role !== 'invisible' && role !== 'limite')
  return mur ? null : voiture
}

/** Là où elle s'accroupit, sur le capot. */
function capot({ x, z, cap, modele, enfonce }: Voiture): { x: number; y: number; z: number } {
  const devant = MODELES[modele].long / 2 - DU_NEZ
  return { x: x + Math.sin(cap) * devant, y: hautDuCapot(modele, devant) + enfonce, z: z + Math.cos(cap) * devant }
}

/** Elle est sur une voiture lancée : R1, ou un coup, va droit au moteur. */
const dessus = (jeu: Jeu): boolean => {
  const voiture = poursuite(jeu)?.lancee
  return voiture ? jeu.rue!.voitures.porte(voiture, jeu.corps) : false
}

/** R1 vers une voiture lancée : une explosion la jette sur le capot. Elle s'y accroche, sa paume le traverse, et le moteur éclate. */
export const arretDuMoteur: Mouvement = {
  nom: 'arrêt du moteur',
  tient: true,
  coupe: true,
  intouchable: true,

  peutCommencer(jeu) {
    const { pouvoirs } = jeu
    if (pouvoirs.combat.demande > 0 && dessus(jeu)) return true
    return pouvoirs.peutExploser(jeu) && chercherUnMoteur(jeu) !== null
  },

  commencer(jeu) {
    const { corps, pouvoirs } = jeu
    const voiture = poursuite(jeu)!.lancee!
    const but = capot(voiture)
    const [dx, dy, dz] = [but.x - corps.x, but.y - corps.y, but.z - corps.z]
    const loin = Math.hypot(dx, dy, dz) || 1
    commencer(jeu, voiture, 'moteur', 'vole', borner(loin / BOND, DURE[0], DURE[1]))
    pouvoirs.depuisPropulsion = 0
    corps.quitterLeSol()
    if (loin > TROP_PRES) jeu.signaler({ nom: 'explosion', genre: 'jet', dx: dx / loin, dy: 0.25, dz: dz / loin, force: 1, tour: 0 })
  },

  finir({ pouvoirs }) {
    pouvoirs.prise = null
  },

  avancer(jeu, dt) {
    const { corps, terrain, pouvoirs } = jeu
    const prise = pouvoirs.prise!
    const { voiture, depuis } = prise
    prise.temps += dt
    const part = Math.min(1, prise.temps / prise.duree)
    if (prise.phase === 'vole' || prise.phase === 'accroche') {
      // Elle a disparu sous un porche, ou quelqu'un d'autre l'a arrêtée.
      if (poursuite(jeu)?.lancee !== voiture) {
        corps.vy = Math.max(corps.vy, 5)
        return 'envol'
      }
      const but = capot(voiture)
      if (prise.phase === 'vole') {
        const loin = Math.hypot(but.x - depuis.x, but.z - depuis.z)
        const arc = Math.max(0.35, MONTE * loin) * Math.sin(Math.PI * part)
        corps.porter(depuis.x + (but.x - depuis.x) * part, depuis.y + (but.y - depuis.y) * part + arc, depuis.z + (but.z - depuis.z) * part, dt)
        // Elle s'y pose face au pare-brise.
        const vers = part > 0.45 || loin < TROP_PRES ? voiture.cap + Math.PI : Math.atan2(but.x - corps.x, but.z - corps.z)
        jeu.tournerVers(Math.sin(vers), Math.cos(vers), dt * 1.6)
        if (part < 1) return null
        voiture.rebond -= 1.5
        voiture.bascule += 1.6
        passer(prise, 'accroche', S_ACCROCHE)
        return null
      }
      corps.porter(but.x, but.y, but.z, dt)
      corps.cap = voiture.cap + Math.PI
      if (part < 1) return null
      crever(jeu, prise)
      return null
    }
    if (prise.phase === 'saute') {
      const choc = corps.voler(terrain, RETOMBE, 40, dt)
      if (choc === null) return prise.temps < 2.5 ? null : 'chute'
      passer(prise, 'reçoit', SE_RECOIT)
      return null
    }
    const reste = Math.exp(-7 * dt)
    aller(jeu, corps.x + corps.vx * reste * dt, corps.z + corps.vz * reste * dt, dt)
    corps.sortirDesMurs(terrain)
    return prise.temps < prise.duree ? null : 'course'
  },
}

/** Sa paume traverse le capot : il saute, la voiture cale et dérape, et elle est jetée en l'air devant elle. */
function crever(jeu: Jeu, prise: Prise): void {
  const { corps } = jeu
  const { voiture } = prise
  prise.vite = voiture.vitesse
  voiture.ouvert = true
  voiture.bascule += PLONGE
  voiture.rebond -= 1.6
  poursuite(jeu)!.arreter(jeu, CALE, 1)
  jeu.signaler({ nom: 'explosion', genre: 'moteur', dx: 0, dy: 1, dz: 0, force: 1, tour: 0, mains: [-1] })
  jeu.signaler({ nom: 'ralenti', ...RETIENT })
  corps.filer(voiture.cap, prise.vite * PLUS_VITE)
  corps.vy = SAUTE
  corps.quitterLeSol()
  passer(prise, 'saute', TOMBE)
}
