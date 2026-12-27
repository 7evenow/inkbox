import type { Effet } from '../../../simulation/adversaires/effets'
import type { Mannequin } from '../../../simulation/adversaires/mannequin'
import { MARCHE_EN_LAIR, RAYON } from '../../../simulation/corps'
import { PAS } from '../../../simulation/horloge'
import type { Vol } from './boulet'
import { type Coup, coup } from './combat/coups'
import type { Jeu } from './jeu'
import type { Semis } from './trainee'

export type Special = 'boulet' | 'traînée'

/** Pressées presque ensemble, dans n'importe quel ordre : les deux touches comptent quand même, à ce temps près, en secondes. */
const ENSEMBLE = 0.12
/** Un appui un peu trop tôt compte encore ce temps-là. En plein boulet, il l'attend jusqu'au mur. En secondes. */
const [PATIENCE, JUSQU_AU_MUR] = [0.2, 0.7]
/** Il lui faut au moins cette part de sa réserve de vol, et ça la vide. Au sol, elle la retrouve en ce temps-là, en secondes. */
const [IL_FAUT, REVIENT] = [0.35, 1.1]

/** Ce que voit l'image quand elle en emporte un : ni un poing, ni un pied, tout son corps. */
export const PERCUTE: Coup = coup('Bond de rue', 'main', [0.5, 0.5], [1, 1.2], [0.05, 1], { genre: 'projette', plie: true, pousse: 12, monte: 5.6, vol: 'culbute', releve: true })

/** L1 gardé, et R1 ou R2 : ses explosions à fond. Les deux se paient avec toute sa réserve de vol. */
export class Speciaux {
  demande: Special | null = null
  private patience = 0
  private depuisLaPropulsion = Infinity
  private depuisL1 = Infinity
  /** Son boulet de canon. Null : elle n'y est pas. */
  boulet: Vol | null = null
  /** Sa traînée, tant qu'elle en sème. */
  semis: Semis | null = null
  /** Elle a tout dépensé : le sol ne lui rend sa réserve que peu à peu. */
  private videe = false

  oublier(): void {
    this.demande = this.boulet = this.semis = null
    this.patience = 0
    this.depuisLaPropulsion = this.depuisL1 = Infinity
    this.videe = false
  }

  /** Vrai si elle en a de quoi. */
  assez({ pouvoirs: { resteDeVol, reglages: { vol } } }: Jeu): boolean {
    return resteDeVol >= vol.duree * IL_FAUT
  }

  /** R1 vient d'être pressé. Vrai si c'est un boulet. */
  surR1(jeu: Jeu): boolean {
    this.depuisLaPropulsion = 0
    return this.avecL1(jeu) && this.demander(jeu, 'boulet')
  }

  /** R2 vient d'être pressé. Vrai si c'est une traînée. */
  surR2(jeu: Jeu): boolean {
    return this.avecL1(jeu) && this.demander(jeu, 'traînée')
  }

  /** L1 est gardé, ou vient à peine d'être pressé. */
  private avecL1({ pouvoirs: { gardes } }: Jeu): boolean {
    return gardes.contre || this.depuisL1 < ENSEMBLE
  }

  /** L1 vient d'être pressé, sans rien à contrer. R1 l'était à peine, ou R2 est encore gardé : c'est l'autre moitié du geste. */
  surL1(jeu: Jeu): boolean {
    this.depuisL1 = 0
    if (this.depuisLaPropulsion < ENSEMBLE) return this.demander(jeu, 'boulet')
    return jeu.pouvoirs.gardes.charge && this.demander(jeu, 'traînée')
  }

  private demander(jeu: Jeu, lequel: Special): boolean {
    if (this.boulet && lequel === 'boulet') {
      this.demande = lequel
      this.patience = JUSQU_AU_MUR
      return true
    }
    if (this.semis || this.boulet) return true
    if (!this.assez(jeu)) {
      jeu.signaler({ nom: 'rien à exploser' })
      return false
    }
    this.demande = lequel
    this.patience = PATIENCE
    return true
  }

  /** Il l'a demandé, et rien ne la gêne. */
  peut(jeu: Jeu, lequel: Special): boolean {
    const { corps, terrain } = jeu
    if (this.demande !== lequel || !this.assez(jeu) || !corps.peutSeRelever(terrain)) return false
    return !terrain.mur(corps.x, corps.z, RAYON * 0.8, corps.y + MARCHE_EN_LAIR, corps.y + corps.debout)
  }

  /** Elle dépense tout ce qui lui restait pour voler. */
  vider({ pouvoirs }: Jeu): void {
    this.videe = true
    pouvoirs.resteDeVol = 0
  }

  /** Un mur, ou une prise, lui rend tout d'un coup. Pas tant qu'elle sème : ce qu'elle a est déjà dépensé. */
  rendre({ pouvoirs }: Jeu): void {
    if (this.semis) return
    this.videe = false
    pouvoirs.resteDeVol = pouvoirs.reglages.vol.duree
  }

  /** À chaque pas au sol. */
  rendreAuSol(jeu: Jeu): void {
    const { pouvoirs } = jeu
    const { duree } = pouvoirs.reglages.vol
    if (this.semis) return
    if (!this.videe || pouvoirs.resteDeVol + (duree * PAS) / REVIENT >= duree) return this.rendre(jeu)
    pouvoirs.resteDeVol += (duree * PAS) / REVIENT
  }

  avancer(dt: number): void {
    this.depuisLaPropulsion += dt
    this.depuisL1 += dt
    this.patience -= dt
    if (this.patience <= 0) this.demande = null
  }
}

/** Il part avec elle, ou avec l'explosion. `dx`, `dz` : vers où, de longueur 1. */
export function emporter(jeu: Jeu, lui: Mannequin, dx: number, dz: number, effet: Effet, arret: number): void {
  const { adversaires, pouvoirs: { combat, reglages } } = jeu
  lui.recevoir(effet, dx, dz, arret, reglages.combat.suspension)
  combat.jauge.gagner(jeu, 'leger')
  combat.depuisTouche = 0
  adversaires.menace.reveiller(jeu)
  jeu.signaler({ nom: 'touché', coup: PERCUTE, aGauche: dx * Math.cos(jeu.corps.cap) - dz * Math.sin(jeu.corps.cap) > 0, pare: false, leger: false, x: lui.x, y: lui.y + PERCUTE.hauteur, z: lui.z, dx, dz })
  if (lui.vaincu) adversaires.achever(jeu, lui, arret)
}
