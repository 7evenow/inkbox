import { borner, palier } from '../../../commun/maths'
import { MARCHE, RAYON_PIEDS } from '../../../simulation/corps'
import { hautDuCapot, MODELES } from '../../../simulation/rue/modeles'
import type { Poursuite } from '../../../simulation/rue/poursuite'
import type { Voiture } from '../../../simulation/rue/voitures'
import type { Jeu, Mouvement } from './jeu'

/** La touche d’arrêt compte encore ce temps-là, en secondes. */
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
/** D’en haut, elle peut se jeter dessus jusqu’à cette distance, en mètres, à partir de cette hauteur. */
const [PORTEE, HAUTEUR] = [18, 1.3]
/** En dessous de cette distance, elle n’a pas à faire exploser son départ. En mètres. */
const TROP_PRES = 2.6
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

/** Comment elle peut l’arrêter d’où elle est : devant, au-dessus, derrière, ou sur le flanc. */
export type Maniere = 'face' | 'moteur' | 'arriere' | 'flanc'

/** Ce qu'elle fait d'une voiture. */
export interface Prise {
  readonly voiture: Voiture
  readonly comment: Maniere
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

// ---------------------------------------------------------------- D’où elle est

/** Derrière, elle la rattrape jusqu’à cette distance, et pas plus à l’écart que ça. En mètres. */
const [RATTRAPE, DERRIERE_A_COTE] = [15, 5]
/** Sur le côté, elle la frappe jusqu’à cette distance, et quand elle arrive, d’un peu plus loin devant. En mètres. */
const [FLANC, VIENT] = [8, 7]

/** La seule question : d’ici, comment l’arrêter ? Null : elle ne peut pas. Ce que la touche fait et ce qu’on voit au-dessus de la voiture s’en servent tous les deux. */
export function maniere(jeu: Jeu): Maniere | null {
  const { corps, pouvoirs } = jeu
  const voiture = poursuite(jeu)?.lancee
  if (!voiture || pouvoirs.prise || pouvoirs.enScene) return null
  if (jeu.rue!.voitures.porte(voiture, corps)) return 'moteur'
  if (corps.y > HAUTEUR && !corps.auSol) return enVue(jeu, voiture) ? 'moteur' : null
  if (corps.y > HAUTEUR || voiture.vitesse < ROULE) return null
  if (corps.auSol && !pouvoirs.gardes.charge && corps.peutSeRelever(jeu.terrain) && enFace(jeu)) return 'face'
  const { devant, cote } = placeDe(corps, voiture)
  const [demi, ecart] = [MODELES[voiture.modele].long / 2, Math.abs(cote)]
  const aCote = ecart > 1.1 && ecart < FLANC && devant > -demi - 0.5 && devant < demi + (ecart > 2.4 ? VIENT : 1)
  if (aCote) return sansMur(jeu, voiture) ? 'flanc' : null
  return devant < -demi && devant > -RATTRAPE && ecart < DERRIERE_A_COTE && sansMur(jeu, voiture) ? 'arriere' : null
}

/** Assez près du capot, et sans mur entre elles deux. */
function enVue(jeu: Jeu, voiture: Voiture): boolean {
  const { corps } = jeu
  const but = capot(voiture)
  return Math.hypot(but.x - corps.x, but.z - corps.z) < PORTEE && sansMur(jeu, voiture)
}

function sansMur(jeu: Jeu, voiture: Voiture): boolean {
  const { corps, terrain } = jeu
  const [dx, dy, dz] = [voiture.x - corps.x, 0.2 - corps.y, voiture.z - corps.z]
  const long = Math.hypot(dx, dy, dz)
  if (long < 3) return true
  return !terrain.rayon(corps.x, corps.y + 1, corps.z, dx / long, dy / long, dz / long, long - 2.5, ({ element: { fin, role } }) => !fin && role !== 'invisible' && role !== 'limite')
}

/** Là où la touche s’affiche : au-dessus de la voiture, quand elle peut l’arrêter. */
export function aPresser(jeu: Jeu): { x: number; y: number; z: number } | null {
  if (maniere(jeu) === null) return null
  const voiture = poursuite(jeu)!.lancee!
  return { x: voiture.x, y: MODELES[voiture.modele].toit + 0.75, z: voiture.z }
}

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

/** Devant une voiture qui fonce sur elle : les deux paumes sur le capot, elle recule avec elle, ses explosions la freinent, et la dernière l'arrête net. */
export const arretDeFace: Mouvement = {
  nom: 'arrêt de face',
  tient: true,
  coupe: true,
  intouchable: true,

  peutCommencer(jeu) {
    return jeu.pouvoirs.arretDemande > 0 && maniere(jeu) === 'face'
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
      eclater(jeu, prise, 'retient', [1, -1], 0.8)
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

/** `sens` : -1 quand le souffle doit partir vers l’avant de la voiture, pour la retenir par derrière. */
function eclater(jeu: Jeu, prise: Prise, genre: 'retient' | 'arrête', mains: readonly number[], force: number, sens = 1): void {
  const { cap } = prise.voiture
  prise.avant = TOUS_LES * jeu.pouvoirs.varier(0.75, 1.3)
  jeu.signaler({ nom: 'explosion', genre, dx: Math.sin(cap) * sens, dy: 0, dz: Math.cos(cap) * sens, force, tour: 0, mains })
}

// ---------------------------------------------------------------- Le moteur

/** Là où elle s'accroupit, sur le capot. */
function capot({ x, z, cap, modele, enfonce }: Voiture): { x: number; y: number; z: number } {
  const devant = MODELES[modele].long / 2 - DU_NEZ
  return { x: x + Math.sin(cap) * devant, y: hautDuCapot(modele, devant) + enfonce, z: z + Math.cos(cap) * devant }
}

/** Au-dessus d’une voiture lancée : une explosion la jette sur le capot. Elle s'y accroche, sa paume le traverse, et le moteur éclate. */
export const arretDuMoteur: Mouvement = {
  nom: 'arrêt du moteur',
  tient: true,
  coupe: true,
  intouchable: true,

  peutCommencer(jeu) {
    return jeu.pouvoirs.arretDemande > 0 && maniere(jeu) === 'moteur'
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

// ---------------------------------------------------------------- Par derrière

/** Elle la rattrape d’un bond qui dure entre ces deux temps, en secondes. Ses mains la tiennent à cette distance du pare-chocs, en mètres. Puis elle la retient ce temps-là. */
const [REJOINT, AGRIPPE_A, RETIENT_EN] = [[0.24, 0.5] as const, 0.42, 1.15]

/** Là où elle est par rapport à la voiture, à tant devant son milieu et tant à sa gauche. */
function pres({ x, z, cap }: Voiture, devant: number, cote: number): { x: number; z: number } {
  const [sin, cos] = [Math.sin(cap), Math.cos(cap)]
  return { x: x + sin * devant + cos * cote, z: z + cos * devant - sin * cote }
}

/** Derrière une voiture qui s’enfuit : elle bondit sur son arrière, l’agrippe, et se laisse traîner en faisant éclater ses paumes à contresens jusqu’à l’immobiliser. */
export const arretParDerriere: Mouvement = {
  nom: 'arrêt par derrière',
  tient: true,
  coupe: true,
  intouchable: true,

  peutCommencer(jeu) {
    return jeu.pouvoirs.arretDemande > 0 && maniere(jeu) === 'arriere'
  },

  commencer(jeu) {
    const { corps, pouvoirs } = jeu
    const voiture = poursuite(jeu)!.lancee!
    const loin = Math.hypot(voiture.x - corps.x, voiture.z - corps.z)
    commencer(jeu, voiture, 'arriere', 'vole', borner(loin / BOND, REJOINT[0], REJOINT[1]))
    pouvoirs.depuisPropulsion = 0
    corps.quitterLeSol()
    jeu.signaler({ nom: 'explosion', genre: 'main', dx: Math.sin(voiture.cap), dy: 0.2, dz: Math.cos(voiture.cap), force: 0, tour: 0 })
  },

  finir({ pouvoirs }) {
    pouvoirs.prise = null
  },

  avancer(jeu, dt) {
    const { corps, pouvoirs } = jeu
    const prise = pouvoirs.prise!
    const { voiture, depuis } = prise
    prise.temps += dt
    const part = Math.min(1, prise.temps / prise.duree)
    const [sin, cos] = [Math.sin(voiture.cap), Math.cos(voiture.cap)]
    const tient = pres(voiture, -(MODELES[voiture.modele].long / 2 + AGRIPPE_A), 0)
    if (prise.phase !== 'arrête' && poursuite(jeu)?.lancee !== voiture && prise.phase === 'vole') return 'course'
    if (prise.phase === 'vole') {
      corps.porter(depuis.x + (tient.x - depuis.x) * part, depuis.y * (1 - part) + Math.sin(Math.PI * part) * 0.9, depuis.z + (tient.z - depuis.z) * part, dt)
      jeu.tournerVers(sin, cos, dt * 2.5)
      if (part < 1) return null
      prise.vite = voiture.vitesse
      voiture.rebond -= 1.4
      voiture.bascule -= 1.6
      poursuite(jeu)!.arreter(jeu, voiture.vitesse / RETIENT_EN, 0)
      passer(prise, 'pousse', RETIENT_EN)
      eclater(jeu, prise, 'retient', [1, -1], 0.6, -1)
      return null
    }
    if (prise.phase === 'pousse') {
      aller(jeu, tient.x, tient.z, dt)
      corps.cap = voiture.cap
      prise.avant -= dt
      if (voiture.vitesse > D_UN_COUP) {
        if (prise.avant <= 0) {
          prise.main = -prise.main
          eclater(jeu, prise, 'retient', [prise.main], 0.4, -1)
        }
        return null
      }
      voiture.vitesse = 0
      voiture.bascule += 3
      voiture.rebond += 1.2
      passer(prise, 'arrête', SE_RELEVE)
      eclater(jeu, prise, 'retient', [1, -1], 0.55, -1)
      jeu.signaler({ nom: 'ralenti', ...RETIENT })
      return null
    }
    const pas = 2.2 * (1 - palier(0, 0.3, prise.temps)) * dt
    aller(jeu, corps.x - sin * pas, corps.z - cos * pas, dt)
    return prise.temps < prise.duree ? null : 'course'
  },
}

// ---------------------------------------------------------------- Sur le flanc

/** Elle arrive contre son flanc, à cette distance du milieu, en ce temps-là, et frappe. Puis elle se reprend. En mètres et en secondes. */
const [AU_FLANC, ARRIVE_AU_FLANC, APRES_LE_COUP] = [1.45, [0.16, 0.34] as const, 0.75]
/** Elle part alors en tête-à-queue : ce qu’elle perd, en m/s², et de combien elle se met en travers. */
const [PIVOTE_FREIN, PIVOTE] = [8, 2.3]

/** Sur le côté : elle fond sur son flanc et le frappe d’une paume, et l’explosion l’envoie en tête-à-queue. */
export const arretParLeFlanc: Mouvement = {
  nom: 'arrêt par le flanc',
  tient: true,
  coupe: true,
  intouchable: true,

  peutCommencer(jeu) {
    return jeu.pouvoirs.arretDemande > 0 && maniere(jeu) === 'flanc'
  },

  commencer(jeu) {
    const { corps, pouvoirs } = jeu
    const voiture = poursuite(jeu)!.lancee!
    const { cote } = placeDe(corps, voiture)
    commencer(jeu, voiture, 'flanc', 'vole', borner(Math.abs(cote) / BOND + 0.1, ARRIVE_AU_FLANC[0], ARRIVE_AU_FLANC[1]))
    // De quel côté d’elle : gardé jusqu’au bout.
    pouvoirs.prise!.main = Math.sign(cote) || 1
    pouvoirs.depuisPropulsion = 0
    corps.quitterLeSol()
    jeu.signaler({ nom: 'explosion', genre: 'main', dx: Math.sin(voiture.cap) * 0.4, dy: 0.2, dz: Math.cos(voiture.cap) * 0.4, force: 0, tour: 0 })
  },

  finir({ pouvoirs }) {
    pouvoirs.prise = null
  },

  avancer(jeu, dt) {
    const { corps, terrain, pouvoirs } = jeu
    const prise = pouvoirs.prise!
    const { voiture, depuis, main: cote } = prise
    prise.temps += dt
    const part = Math.min(1, prise.temps / prise.duree)
    if (prise.phase === 'vole') {
      if (poursuite(jeu)?.lancee !== voiture) return 'course'
      const but = pres(voiture, 0.2, cote * AU_FLANC)
      corps.porter(depuis.x + (but.x - depuis.x) * part, depuis.y * (1 - part) + Math.sin(Math.PI * part) * 0.5, depuis.z + (but.z - depuis.z) * part, dt)
      // Face à la tôle.
      jeu.tournerVers(voiture.x - corps.x, voiture.z - corps.z, dt * 3)
      if (part < 1) return null
      prise.vite = voiture.vitesse
      voiture.bascule += 1.8
      voiture.rebond -= 2
      poursuite(jeu)!.arreter(jeu, PIVOTE_FREIN, cote * PIVOTE)
      // La main qui est contre la tôle.
      jeu.signaler({ nom: 'explosion', genre: 'retient', dx: Math.cos(voiture.cap) * cote, dy: 0, dz: -Math.sin(voiture.cap) * cote, force: 0.8, tour: 0, mains: [-1] })
      jeu.signaler({ nom: 'ralenti', ...RETIENT })
      passer(prise, 'arrête', APRES_LE_COUP)
      // Le souffle la repousse.
      corps.vx = Math.cos(voiture.cap) * cote * 6
      corps.vz = -Math.sin(voiture.cap) * cote * 6
      return null
    }
    const reste = Math.exp(-6 * prise.temps)
    aller(jeu, corps.x + corps.vx * reste * dt, corps.z + corps.vz * reste * dt, dt)
    corps.sortirDesMurs(terrain)
    return prise.temps < prise.duree ? null : 'course'
  },
}
