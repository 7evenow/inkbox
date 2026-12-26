import type { CoinTenu } from '../../ville/elements'
import type { Mannequin } from '../adversaires/mannequin'
import type { Jeu } from '../jeu'
import { PLEINE } from '../vie'
import { bandeDe, equipe } from './equipe'
import { ecart } from './incident'

/** Ils y sont quand il arrive à cette distance, et plus personne au-delà de l'autre. On ne les voit pas de si loin. En mètres. */
const [ARRIVENT, REPARTENT] = [80, 104]
/** Ils se tiennent en cercle, à cette distance du milieu. En mètres. */
const CERCLE = 1.5
/** Deux équipes se partagent les coins : deux coins voisins n'ont jamais la même. */
const EQUIPES = ['coin 1', 'coin 2'] as const

/** Un coin de rue tenu par une bande. */
export interface Coin extends CoinTenu {
  readonly equipe: (typeof EQUIPES)[number]
  /** Ils y sont. */
  presents: boolean
  /** Depuis combien de temps il est libre, en secondes. Null : ils le tiennent. */
  libre: number | null
}

/** Les coins de rue que la bande tient. Les passants les évitent. Une fois tous ses ennemis battus ou en fuite, un coin est libre pour de bon. */
export class Coins {
  readonly tous: readonly Coin[]

  constructor(coins: readonly CoinTenu[]) {
    this.tous = coins.map((coin, n) => ({ ...coin, equipe: EQUIPES[n % EQUIPES.length]!, presents: false, libre: null }))
  }

  get liberes(): number {
    return this.tous.filter(({ libre }) => libre !== null).length
  }

  /** Là où les passants ne s'approchent pas. */
  get dangers(): readonly Coin[] {
    return this.tous.filter(({ presents, libre }) => presents && libre === null)
  }

  /** Tout le monde est rentré chez soi : ceux des coins encore tenus y reviennent, au complet. */
  oublier(): void {
    for (const coin of this.tous) coin.presents = false
  }

  avancer(jeu: Jeu, dt: number): void {
    for (const coin of this.tous) {
      const eux = equipe(jeu, coin.equipe)
      if (eux.length === 0) return
      if (coin.libre !== null) coin.libre += dt
      const loin = ecart(jeu.corps, coin)
      if (coin.presents) {
        if (loin > REPARTENT) {
          for (const lui of eux) lui.disparaitre()
          coin.presents = false
        } else if (coin.libre === null && eux.every((lui) => lui.fini || lui.fuit)) this.liberer(jeu, coin)
      } else if (coin.libre === null && loin < ARRIVENT) this.installer(jeu, coin, eux)
    }
  }

  private installer(jeu: Jeu, coin: Coin, eux: readonly Mannequin[]): void {
    coin.presents = true
    eux.forEach((lui, n) => {
      const angle = coin.cap + ((n + 0.5) / eux.length) * 2 * Math.PI
      const [x, z] = [coin.x + Math.sin(angle) * CERCLE, coin.z + Math.cos(angle) * CERCLE]
      lui.demenager(x, jeu.rue!.passants.hauteur(x, z), z, angle + Math.PI)
    })
    bandeDe(jeu, coin.equipe).demenager()
  }

  /** Il souffle un grand coup : sa vie remonte d'un coup. */
  private liberer(jeu: Jeu, coin: Coin): void {
    coin.libre = 0
    jeu.vie.gagner(PLEINE)
    jeu.signaler({ nom: 'libéré', x: coin.x, z: coin.z, combien: this.liberes, total: this.tous.length })
  }
}
