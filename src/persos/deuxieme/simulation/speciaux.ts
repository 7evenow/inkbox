import { MARCHE_EN_LAIR, RAYON } from '../../../simulation/corps'
import { PAS } from '../../../simulation/horloge'
import type { Lache, PouvoirL1 } from './combat/pouvoirs-l1'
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

/** Un pouvoir sur L1 coûte cette part de sa réserve. Au sol, elle la retrouve entière en ce temps-là, en secondes, et rien tant qu'il dure. Un appui trop tôt compte encore un peu. */
const [UN_POUVOIR, REVIENT_APRES_UN_POUVOIR, PATIENCE_DU_POUVOIR] = [1 / 2, 3, 0.3]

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
  /** Ce qu'il vient de demander sur L1. Null : rien. */
  pouvoir: PouvoirL1 | null = null
  private patienceDuPouvoir = 0
  /** Ce qu'un pouvoir vient de lâcher, tant que ça file. */
  lache: Lache | null = null
  /** Un pouvoir a entamé sa réserve, et elle n'est pas revenue depuis. */
  private entamee = false
  /** La dernière touche d'attaque ou d'esquive pressée, et depuis quand : L1 peut venir juste après. */
  private derniere: { lequel: PouvoirL1; depuis: number } | null = null

  oublier(): void {
    this.depuisTir = null
    this.demande = this.entamee = false
    this.eclipse = this.pouvoir = this.derniere = this.lache = null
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
    if (this.derniere && this.derniere.depuis < ENSEMBLE && this.demanderUnPouvoir(jeu, this.derniere.lequel)) return true
    return jeu.pouvoirs.gardes.charge && this.demander(jeu)
  }

  /** Carré, Triangle ou Rond vient d'être pressé. Vrai si c'est un pouvoir : la touche ne fait alors rien d'autre. */
  surUneTouche(jeu: Jeu, lequel: PouvoirL1): boolean {
    if (this.avecL1(jeu)) return this.demanderUnPouvoir(jeu, lequel)
    this.derniere = { lequel, depuis: 0 }
    return false
  }

  private demanderUnPouvoir(jeu: Jeu, lequel: PouvoirL1): boolean {
    this.derniere = null
    if (!jeu.corps.auSol && lequel !== 'canon') return false
    if (!this.peutPayer(jeu)) {
      jeu.signaler({ nom: 'rien à exploser' })
      return false
    }
    this.pouvoir = lequel
    this.patienceDuPouvoir = PATIENCE_DU_POUVOIR
    return true
  }

  peutPayer({ pouvoirs: { resteDeVol, reglages: { vol } } }: Jeu): boolean {
    return resteDeVol >= vol.duree * UN_POUVOIR - 1e-3
  }

  /** Il part : c'est payé, une seule fois. */
  payer({ pouvoirs }: Jeu): void {
    this.pouvoir = null
    this.entamee = true
    pouvoirs.resteDeVol = Math.max(0, pouvoirs.resteDeVol - pouvoirs.reglages.vol.duree * UN_POUVOIR)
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
    this.videe = this.entamee = false
    this.depuisTir = null
    pouvoirs.resteDeVol = pouvoirs.reglages.vol.duree
  }

  /** À chaque pas au sol. */
  rendreAuSol(jeu: Jeu): void {
    const { pouvoirs } = jeu
    const { duree } = pouvoirs.reglages.vol
    const { depuisTir } = this
    if (jeu.mouvement === 'pouvoir' || jeu.mouvement === 'déflagration') return
    if (depuisTir !== null && depuisTir < SOUFFLE_APRES_UN_TIR) return
    const revient = depuisTir !== null ? REVIENT_APRES_UN_TIR : this.entamee ? REVIENT_APRES_UN_POUVOIR : this.videe ? REVIENT : 0
    if (revient === 0 || pouvoirs.resteDeVol + (duree * PAS) / revient >= duree) return this.rendre(jeu)
    pouvoirs.resteDeVol += (duree * PAS) / revient
  }

  avancer(dt: number): void {
    this.depuisL1 += dt
    if (this.derniere) this.derniere.depuis += dt
    this.patienceDuPouvoir -= dt
    if (this.patienceDuPouvoir <= 0) this.pouvoir = null
    if (this.depuisTir !== null) this.depuisTir += dt
    this.patience -= dt
    if (this.patience <= 0) this.demande = false
  }
}
