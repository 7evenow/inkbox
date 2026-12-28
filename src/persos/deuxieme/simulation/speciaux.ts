import { MARCHE_EN_LAIR, RAYON } from '../../../simulation/corps'
import { PAS } from '../../../simulation/horloge'
import type { Eclipse } from './eclipse'
import type { Jeu } from './jeu'

/** Pressées presque ensemble, dans n'importe quel ordre : les deux touches comptent quand même, à ce temps près, en secondes. */
const ENSEMBLE = 0.12
/** Un appui un peu trop tôt compte encore ce temps-là, en secondes. */
const PATIENCE = 0.2
/** Il lui faut au moins cette part de sa réserve de vol, et ça la vide. Au sol, elle la retrouve en ce temps-là, en secondes. */
const [IL_FAUT, REVIENT] = [0.35, 1.1]
/** Après un tir, sa réserve ne revient qu'au sol, au bout d'un instant, et bien moins vite : on ne mitraille pas de loin. En secondes, pour l'instant puis pour toute la réserve. */
const [SOUFFLE_APRES_UN_TIR, REVIENT_APRES_UN_TIR] = [0.6, 6]

/** L1 gardé, et R2 : ses explosions à fond. Ça se paie avec toute sa réserve de vol. */
export class Speciaux {
  demande = false
  private patience = 0
  private depuisL1 = Infinity
  /** Null : elle est là, et bien là. */
  eclipse: Eclipse | null = null
  /** Elle a tout dépensé : le sol ne lui rend sa réserve que peu à peu. */
  private videe = false
  /** Depuis son dernier tir, en secondes. Null : sa réserve est revenue depuis. */
  private depuisTir: number | null = null

  oublier(): void {
    this.depuisTir = null
    this.demande = false
    this.eclipse = null
    this.patience = 0
    this.depuisL1 = Infinity
    this.videe = false
  }

  /** Vrai si elle en a de quoi. */
  assez({ pouvoirs: { resteDeVol, reglages: { vol } } }: Jeu): boolean {
    return resteDeVol >= vol.duree * IL_FAUT
  }

  /** R2 vient d'être pressé. Vrai si elle s'éclipse. */
  surR2(jeu: Jeu): boolean {
    return this.avecL1(jeu) && this.demander(jeu)
  }

  /** L1 est gardé, ou vient à peine d'être pressé. */
  private avecL1({ pouvoirs: { gardes } }: Jeu): boolean {
    return gardes.contre || this.depuisL1 < ENSEMBLE
  }

  /** L1 vient d'être pressé, sans rien à contrer. R2 est encore gardé : c'est l'autre moitié du geste. */
  surL1(jeu: Jeu): boolean {
    this.depuisL1 = 0
    return jeu.pouvoirs.gardes.charge && this.demander(jeu)
  }

  private demander(jeu: Jeu): boolean {
    if (this.eclipse) return true
    if (!this.assez(jeu)) {
      jeu.signaler({ nom: 'rien à exploser' })
      return false
    }
    this.demande = true
    this.patience = PATIENCE
    return true
  }

  /** Il l'a demandé, et rien ne la gêne. */
  peut(jeu: Jeu): boolean {
    const { corps, terrain } = jeu
    if (!this.demande || !this.assez(jeu) || !corps.peutSeRelever(terrain)) return false
    return !terrain.mur(corps.x, corps.z, RAYON * 0.8, corps.y + MARCHE_EN_LAIR, corps.y + corps.debout)
  }

  /** Elle dépense tout ce qui lui restait pour voler. */
  vider({ pouvoirs }: Jeu): void {
    this.videe = true
    pouvoirs.resteDeVol = 0
  }

  /** Elle vient de jeter une explosion au loin. */
  depenser(): void {
    this.depuisTir = 0
  }

  /** Un mur, ou une prise, lui rend tout d'un coup. */
  rendre({ pouvoirs }: Jeu): void {
    this.videe = false
    this.depuisTir = null
    pouvoirs.resteDeVol = pouvoirs.reglages.vol.duree
  }

  /** À chaque pas au sol. */
  rendreAuSol(jeu: Jeu): void {
    const { pouvoirs } = jeu
    const { duree } = pouvoirs.reglages.vol
    const { depuisTir } = this
    if (depuisTir !== null && depuisTir < SOUFFLE_APRES_UN_TIR) return
    const revient = depuisTir !== null ? REVIENT_APRES_UN_TIR : this.videe ? REVIENT : 0
    if (revient === 0 || pouvoirs.resteDeVol + (duree * PAS) / revient >= duree) return this.rendre(jeu)
    pouvoirs.resteDeVol += (duree * PAS) / revient
  }

  avancer(dt: number): void {
    this.depuisL1 += dt
    if (this.depuisTir !== null) this.depuisTir += dt
    this.patience -= dt
    if (this.patience <= 0) this.demande = false
  }
}
