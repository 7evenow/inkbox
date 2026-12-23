import type { ReleveDeSaut } from '../simulation/mesures'
import { trouver } from './elements'

const nombre = (valeur: number, decimales: number): string =>
  valeur.toLocaleString('fr-FR', { minimumFractionDigits: decimales, maximumFractionDigits: decimales })

/** Les mesures, à l'écran pendant qu'on règle : la vitesse, le dernier saut et la fluidité. */
export class Releve {
  readonly racine = trouver('#releve')
  private readonly vitesse = trouver('[data-mesure="vitesse"]', this.racine)
  private readonly saut = trouver('[data-mesure="saut"]', this.racine)
  private readonly images = trouver('[data-mesure="images"]', this.racine)
  private montre: ReleveDeSaut | null = null
  private temps = 0
  private nombre = 0

  montrer(vitesse: number, saut: ReleveDeSaut | null, dt: number): void {
    ecrire(this.vitesse, nombre(vitesse, 1))
    if (saut && saut !== this.montre) {
      this.montre = saut
      ecrire(this.saut, `${nombre(saut.hauteur, 2)} m de haut, ${nombre(saut.longueur, 1)} m de long`)
    }
    this.temps += dt
    this.nombre++
    if (this.temps < 0.5) return
    ecrire(this.images, `${Math.round(this.nombre / this.temps)} images par seconde`)
    this.temps = this.nombre = 0
  }
}

/** Ne touche à la page que si le texte change. */
function ecrire(element: HTMLElement, texte: string): void {
  if (element.textContent !== texte) element.textContent = texte
}
