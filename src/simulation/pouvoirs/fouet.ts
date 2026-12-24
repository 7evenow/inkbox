import { approcher, palier } from '../../commun/maths'
import { MARCHE, MARCHE_EN_LAIR, RAYON } from '../corps'
import type { GenreDElan, Jeu } from '../jeu'
import type { Mouvement } from '../mouvements/contrat'
import { type Bord, chercherUnBord } from './bord'

/** Le fouet atteint le bord, puis il tire dessus d'un coup de bras. En secondes. */
const LANCER = 0.07
const COUP_DE_BRAS = 0.15
/** Pendant ce temps, il garde un peu de son élan. En l'air, l'élastique le retient de tomber. Part perdue par seconde. */
const [RETIENT, SUSPEND] = [2.4, 12]
/** E gardé au sol : il recule pour tendre encore, à cette vitesse, et s'arrête avant le vide. */
const RECUL = 1.5
const AVANT_LE_VIDE = 0.5
const APPUI = 45
/** En tendant à fond, on entend tirer ce nombre de fois. */
const CRANS = 5

/** Le fouet et ce qu'il tient. */
export interface Fouet extends Bord {
  /** Le côté de la main qui le tient : 1 la gauche, -1 la droite. */
  cote: number
  /** De 0 à 1 : le coup de bras, puis ce que tendre plus longtemps y ajoute. */
  coup: number
  charge: number
  /** Le vol qui suit : le chemin déjà fait, de 0 à 1, et le temps qu'il lui reste avant le bord. */
  fait: number
  reste: number
  /** Sa durée, le frein de l'air, et ce qui le fait retomber. */
  duree: number
  frein: number
  pese: number
  bloque: number
  /** Là où il poussait en partant. */
  pousseX: number
  pousseZ: number
  /** Espace est tombé au bon moment : il repartira du bord. */
  pret: boolean
  /** Comment il en repartirait, selon l'angle de son arrivée. `aGauche` : il longe un bord qui est à sa gauche. */
  elan: GenreDElan
  aGauche: boolean
}

export const sansFouet = (): Fouet => ({
  ...{ genre: 'bord', x: 0, y: 0, z: 0, nx: 0, nz: 1, piedsX: 0, piedsY: 0, piedsZ: 0 },
  ...{ cote: 1, coup: 0, charge: 0, fait: 0, reste: Infinity, duree: 1, frein: 1, pese: 0 },
  ...{ bloque: 0, pousseX: 0, pousseZ: 0, pret: false, elan: 'pieds', aGauche: true },
})

/**
 * E : un fouet d'encre part de sa main et s'enroule sur le bord qu'il regarde. Il tire dessus d'un coup de bras,
 * et le fouet se décroche : il s'envole sur son élan, voir `catapulte`. Au sol, E gardé tend encore : il part plus fort quand il le lâche.
 */
export const fouet: Mouvement = {
  nom: 'fouet',
  tient: true,
  coupe: true,

  peutCommencer(jeu) {
    const { corps, terrain } = jeu
    if (jeu.fouetDemande <= 0 || jeu.lache || !corps.peutSeRelever(terrain)) return false
    // Au milieu d'un obstacle qu'il franchit, il attend d'en être sorti.
    if (terrain.mur(corps.x, corps.z, RAYON * 0.8, corps.y + MARCHE_EN_LAIR, corps.y + corps.debout)) return false
    return chercherUnBord(jeu) !== null
  },

  commencer(jeu) {
    const { corps, fouet: tenu } = jeu
    const bord = chercherUnBord(jeu)!
    const versLaGauche = (bord.x - corps.x) * Math.cos(corps.cap) - (bord.z - corps.z) * Math.sin(corps.cap)
    Object.assign(tenu, sansFouet(), bord, { cote: versLaGauche > 0 ? 1 : -1 })
    jeu.fouetDemande = 0
    jeu.appuiNeuf = false
    jeu.sautDemande = 0
    jeu.verrou = 0
    jeu.priseLachee = null
    jeu.murCouru = jeu.murGrimpe = null
    jeu.sautsEnLAir = jeu.reglages.saut.enLAir
    jeu.signaler({ nom: 'fouet', genre: 'accrochée' })
  },

  avancer(jeu, dt) {
    const suite = jeu.lache ? lacher(jeu) : tendre(jeu, dt)
    if (suite) jeu.signaler({ nom: 'fouet', genre: 'lâchée' })
    return suite
  },
}

/** Le bras tire en arrière. Au sol, tant qu'E reste gardé, il recule et tend de plus en plus. */
function tendre(jeu: Jeu, dt: number): string | null {
  const { corps, fouet: tenu, terrain, reglages } = jeu
  const [dx, dz] = [tenu.piedsX - corps.x, tenu.piedsZ - corps.z]
  const plat = Math.hypot(dx, dz) || 1
  const [ax, az] = [dx / plat, dz / plat]
  const temps = jeu.depuisDebut
  tenu.coup = palier(LANCER, LANCER + COUP_DE_BRAS, temps)
  jeu.appuiNeuf = false
  jeu.sautDemande = 0
  if (plat > 0.1) jeu.tournerVers(ax, az, dt)

  const garde = corps.auSol && jeu.ordres.fouetGarde
  const depuis = temps - LANCER - COUP_DE_BRAS
  if (corps.auSol) {
    if (garde && depuis > 0) {
      const avant = tenu.charge
      tenu.charge = Math.min(1, depuis / Math.max(0.01, reglages.grappins.tendre))
      if (Math.floor(tenu.charge * CRANS) > Math.floor(avant * CRANS)) jeu.signaler({ nom: 'fouet tendu', force: tenu.charge })
      const derriere = terrain.sol(corps.x - ax * AVANT_LE_VIDE, corps.z - az * AVANT_LE_VIDE, 0.05, corps.y + MARCHE)
      const libre = derriere && derriere.hauteur > corps.y - MARCHE
      const recul = libre ? RECUL * (1 - tenu.charge) : 0
      corps.vx = approcher(corps.vx, -ax * recul, APPUI * dt)
      corps.vz = approcher(corps.vz, -az * recul, APPUI * dt)
    } else ralentir(jeu, RETIENT, dt)
    corps.suivreLeSol(terrain, dt)
  } else {
    ralentir(jeu, RETIENT, dt)
    corps.vy *= Math.exp(-SUSPEND * dt)
    if (corps.voler(terrain, 0, Infinity, dt) !== null) corps.quitterLeSol()
  }
  return depuis >= 0 && !garde ? 'catapulte' : null
}

function ralentir({ corps }: Jeu, part: number, dt: number): void {
  const reste = Math.exp(-part * dt)
  corps.vx *= reste
  corps.vz *= reste
}

function lacher({ corps }: Jeu): string {
  if (corps.auSol) return 'course'
  return corps.vy > 0 ? 'envol' : 'chute'
}
