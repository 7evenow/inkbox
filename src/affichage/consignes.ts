import type { Camera } from './camera'
import type { Vue } from './vue'

/** Les vivacités de tout le monde : pour se mettre à son allure, reculer, revenir derrière lui, et refermer le champ. */
export const VIVACITES = { suit: 15, recule: 3.4, revient: 2.6, champ: 6 } as const

/**
 * Ce qu'un perso demande à la caméra, en plus de le suivre. Telle quelle, cette classe ne demande rien : courir, sauter et s'agripper se filment pareil pour tous.
 * Un perso qui a des pouvoirs l'étend dans son dossier.
 */
export class Consignes {
  /** À quelle vivacité elle se met à son allure. Plus bas : elle reste d'abord sur place, et il prend de l'avance. */
  suit: number = VIVACITES.suit
  /** De combien elle lui colle, en part du réglage « Suivi », et la part de sa vitesse qu'elle prend. Plus bas : elle peine à le suivre, et il la distance d'autant plus qu'il va vite. Au-dessus de 1, en hauteur aussi : elle ne le quitte pas. */
  colle = 1
  accompagne = 1
  /** De 0 à 1 : à quel point elle anticipe sa montée ou sa chute. Null : seulement dans les grandes chutes. */
  emporte: number | null = null
  /** Ce qu'il gagne en hauteur compte aussi dans sa vitesse. */
  monte = false
  /** Il court droit vers le haut d'un mur : elle passe sous lui, un peu de côté. On voit où il va, et ses jambes. */
  facade = false
  /** La hauteur de son regard le dirige : elle ne la ramène pas toute seule à plat. */
  tientLeRegard = false
  /** Ce qu'il fait monte bien plus haut que lui : elle lève les yeux, et ne s'approche d'aucun choc. */
  grand = false
  /** De combien elle recule en plus, en mètres, et à quelle vivacité. Négatif : elle s'approche. */
  recule = 0
  reculeVite: number = VIVACITES.recule
  /** De quel angle elle tourne autour de lui, en radians, et à quelle vivacité. `Camera.sEcarter` aide à le choisir. */
  deCote = 0
  vaDeCote: number = VIVACITES.revient
  /** De combien le champ s'ouvre : à 1, d'un grand coup. Négatif : l'image se resserre. Et à quelle vivacité. */
  champ = 0
  champVite: number = VIVACITES.champ

  /** La part que la vitesse prend d'elle-même sur l'image (réglage « Dynamisme ») : 0 quand le perso met déjà la sienne en scène. */
  vitesseSentie = 1

  /** À chaque image, juste avant qu'elle bouge : c'est là qu'il demande. */
  donner(_vue: Vue, _camera: Camera, _dt: number): void {}

  /** Qui elle suit : lui, sauf s'il l'a laissée loin derrière, et qu'elle refait sa route. Appelé juste après `donner`. */
  suivre(vue: Vue, _dt: number): Vue {
    return vue
  }

  /** Il réapparaît ailleurs : ce qui précède ne compte plus. */
  oublier(): void {}
}
