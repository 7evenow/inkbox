/** Le jeu calcule toujours 120 pas par seconde, quel que soit l'écran. */
export const PAS = 1 / 120
/** Au-delà, l'ordinateur a pris trop de retard : on ne cherche pas à le rattraper. */
const RETARD_MAX = 0.1

/** Découpe le temps qui passe en pas de calcul réguliers. */
export class Horloge {
  private reste = 0

  /**
   * Fait autant de pas qu'il en tient dans `dt`.
   * Renvoie où tombe l'image entre les deux derniers pas, de 0 à 1.
   */
  avancer(dt: number, pas: () => void): number {
    this.reste += Math.min(dt, RETARD_MAX)
    // La petite marge évite de sauter un pas pour une erreur d'arrondi.
    while (this.reste >= PAS - 1e-6) {
      pas()
      this.reste -= PAS
    }
    return Math.max(0, this.reste) / PAS
  }
}
