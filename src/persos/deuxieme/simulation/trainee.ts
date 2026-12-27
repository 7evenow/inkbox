import type { Effet } from '../../../simulation/adversaires/effets'
import type { Mannequin } from '../../../simulation/adversaires/mannequin'
import { suivreLeSol } from '../../../simulation/mouvements/au-sol'
import type { Jeu, Mouvement } from './jeu'
import { emporter } from './speciaux'

/** Ses deux paumes claquent d'abord au sol, ou sous elle, pendant ce temps-là. En secondes. */
export const S_ELANCE = 0.15
/** Même d'un appui bref, elle va au moins jusque-là. En secondes. */
const AU_MOINS = 0.4
/** Une étincelle tous les tant, à gauche puis à droite de sa route, à cette distance. En mètres. */
const [ESPACE, ECART] = [2.1, 1.25]
/** Elle éclate ce temps-là après, en secondes, et souffle ceux qui sont à cette distance, en mètres. */
const [ECLATE, SOUFFLE] = [0.07, 2.5]
/** Au-dessus du vide, elle flotte à cette hauteur d'elle. Le sol plus proche que ça la reçoit. En mètres. */
const [A_LA_HANCHE, SOL_PROCHE] = [0.7, 1.6]
const SOULEVE: Effet = { genre: 'projette', plie: false, pousse: 5.5, monte: 8.5, vol: 'culbute', releve: true }
/** Tant qu'elle file ainsi, elle sème. */
const SEME = ['charge', 'charge murale', 'vol']
const EN_ROUTE = [...SEME, 'envol', 'chute', 'saut', 'second saut', 'appui mural']

interface Etincelle {
  readonly x: number
  readonly y: number
  readonly z: number
  dans: number
}

export interface Semis {
  /** Ce qui lui reste, et depuis quand elle sème, en secondes. */
  reste: number
  depuis: number
  /** Ce qu'elle doit encore parcourir avant la prochaine étincelle, et de quel côté elle tombera : 1 sa gauche. */
  avant: number
  cote: number
  x: number
  y: number
  z: number
  /** Une seule explosion emporte chacun. */
  readonly souffles: Set<Mannequin>
}

/** L1 et R2 : ses deux paumes claquent, et sa charge ou son vol part bien plus vite, en laissant des étincelles qui éclatent derrière elle. */
export const trainee: Mouvement = {
  nom: 'traînée',
  tient: true,
  coupe: true,
  intouchable: true,

  peutCommencer: (jeu) => jeu.pouvoirs.speciaux.peut(jeu, 'traînée'),

  commencer(jeu) {
    const { pouvoirs, pouvoirs: { speciaux } } = jeu
    pouvoirs.neRienCharger()
    pouvoirs.elan = pouvoirs.frappe = null
    pouvoirs.propulsionDemandee = 0
    jeu.verrou = 0
    speciaux.demande = null
  },

  avancer(jeu, dt) {
    const { corps, terrain, ordres, pouvoirs, pouvoirs: { speciaux, reglages } } = jeu
    const cap = ordres.force > 0 ? Math.atan2(ordres.x, ordres.z) : (ordres.regard ?? corps.cap)
    jeu.tournerVers(Math.sin(cap), Math.cos(cap), dt * 1.4)
    jeu.garderLeSaut()
    const reste = Math.exp(-5 * dt)
    corps.vx *= reste
    corps.vz *= reste
    if (corps.auSol) suivreLeSol(jeu, dt)
    else {
      corps.vy *= reste
      corps.voler(terrain, 0, Infinity, dt)
    }
    if (jeu.depuisDebut < S_ELANCE) return null
    const { x, y, z } = corps
    speciaux.semis = { reste: reglages.speciaux.duree, depuis: 0, avant: 0.6, cote: 1, x, y, z, souffles: new Set() }
    corps.cap = cap
    corps.filer(cap, reglages.speciaux.allure)
    corps.vy = 0
    pouvoirs.derape = false
    pouvoirs.avantUnCoup = 0.3
    jeu.signaler({ nom: 'explosion', genre: 'traînée', dx: Math.sin(cap), dy: 0, dz: Math.cos(cap), force: 1, tour: 0 })
    return corps.auSol ? 'charge' : 'vol'
  },
}

/** Elle sème : sa charge et son vol vont à son allure à elle, et ne s'arrêtent pas tout de suite. */
export const lancee = ({ semis }: { semis: Semis | null }): boolean => semis !== null && semis.depuis < AU_MOINS

/** Ce qu'elle a semé vit seul, même quand elle est déjà loin. */
export class Etincelles {
  readonly toutes: Etincelle[] = []

  oublier(): void {
    this.toutes.length = 0
  }

  avancer(jeu: Jeu, dt: number): void {
    const { pouvoirs, pouvoirs: { speciaux } } = jeu
    const { semis } = speciaux
    if (semis) {
      semis.reste -= dt
      semis.depuis += dt
      const { duree } = pouvoirs.reglages.speciaux
      pouvoirs.resteDeVol = Math.max(0, (semis.reste / duree) * pouvoirs.reglages.vol.duree)
      if (SEME.includes(jeu.mouvement)) this.semer(jeu, semis)
      if (semis.reste <= 0 || !pouvoirs.fonce || !EN_ROUTE.includes(jeu.mouvement)) {
        speciaux.semis = null
        speciaux.vider(jeu)
      }
    }
    for (const une of this.toutes) {
      une.dans -= dt
      if (une.dans <= 0) this.eclater(jeu, une, semis)
    }
    for (let i = this.toutes.length - 1; i >= 0; i--) if (this.toutes[i]!.dans <= 0) this.toutes.splice(i, 1)
  }

  private semer(jeu: Jeu, semis: Semis): void {
    const { corps, terrain } = jeu
    const [dx, dy, dz] = [corps.x - semis.x, corps.y - semis.y, corps.z - semis.z]
    semis.avant -= Math.hypot(dx, dy, dz)
    Object.assign(semis, { x: corps.x, y: corps.y, z: corps.z })
    if (semis.avant > 0) return
    semis.avant += ESPACE
    const auMur = jeu.mouvement === 'charge murale'
    // Contre un mur, à côté d'elle le long de lui. Sinon, de part et d'autre de sa route.
    const [cx, cz] = auMur ? [jeu.appui.nz, -jeu.appui.nx] : [Math.cos(corps.direction), -Math.sin(corps.direction)]
    const [x, z] = [corps.x + cx * ECART * semis.cote, corps.z + cz * ECART * semis.cote]
    semis.cote = -semis.cote
    const sol = auMur ? null : terrain.sol(x, z, 0.1, corps.y + 0.6)
    const y = sol && corps.y - sol.hauteur < SOL_PROCHE ? sol.hauteur + 0.12 : corps.y + A_LA_HANCHE
    this.toutes.push({ x, y, z, dans: ECLATE })
    jeu.signaler({ nom: 'étincelle', x, y, z, dans: ECLATE })
  }

  private eclater(jeu: Jeu, { x, y, z }: Etincelle, semis: Semis | null): void {
    jeu.signaler({ nom: 'éclate', x, y, z })
    for (const lui of jeu.adversaires.mannequins) {
      const [ex, ez] = [lui.x - x, lui.z - z]
      const loin = Math.hypot(ex, ez) || 1
      if (!lui.surSesPieds || semis?.souffles.has(lui) || loin > SOUFFLE || Math.abs(lui.y - y) > SOUFFLE) continue
      semis?.souffles.add(lui)
      emporter(jeu, lui, ex / loin, ez / loin, SOULEVE, 0.04)
    }
  }
}
