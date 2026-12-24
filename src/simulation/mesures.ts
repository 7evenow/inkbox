import { PAS } from './horloge'
import type { Jeu } from './jeu'

/** Les mouvements qui comptent comme un saut, et ceux qui le prolongent jusqu'au sol. */
const SAUTS = ['saut', 'saut chargé']
const EN_VOL = [...SAUTS, 'second saut', 'planer', 'chute']
/** Un point de la trace tous les 6 pas, soit 20 par seconde. */
const ECART_TRACE = 6

export interface ReleveDeSaut {
  /** Entre le départ et le sommet, en mètres. */
  hauteur: number
  /** Entre le départ et l'arrivée, à plat, en mètres. */
  longueur: number
  duree: number
  /** Positions des pieds : x, y, z, x, y, z… */
  trace: number[]
}

/** Mesure chaque saut, pour l'affichage et pour les tests. Ne change rien au jeu. */
export class Mesures {
  dernier: ReleveDeSaut | null = null
  private enCours: ReleveDeSaut | null = null
  private pas = 0
  /** Le dernier endroit où il touchait le sol. */
  private appui = [0, 0, 0] as [number, number, number]

  /** À appeler après chaque pas de calcul. */
  suivre(jeu: Jeu): void {
    const { x, y, z, auSol } = jeu.corps
    if (!this.enCours && SAUTS.includes(jeu.mouvement)) {
      this.enCours = { hauteur: 0, longueur: 0, duree: 0, trace: [...this.appui] }
      this.pas = 0
    }
    if (auSol) this.appui = [x, y, z]
    // Il s'est servi d'un mur, d'une barre ou d'un obstacle : ce n'est plus un simple saut.
    else if (!EN_VOL.includes(jeu.mouvement)) this.enCours = null
    if (!this.enCours) return

    const saut = this.enCours
    const [departX = 0, departY = 0, departZ = 0] = saut.trace
    this.pas++
    saut.duree = this.pas * PAS
    saut.hauteur = Math.max(saut.hauteur, y - departY)
    saut.longueur = Math.hypot(x - departX, z - departZ)
    if (auSol || this.pas % ECART_TRACE === 0) saut.trace.push(x, y, z)
    if (auSol) {
      this.dernier = saut
      this.enCours = null
    }
  }

  oublier(): void {
    this.enCours = null
  }
}
