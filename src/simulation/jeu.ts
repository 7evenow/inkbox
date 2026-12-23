import type { Reglages } from '../reglages'
import type { Ville } from '../ville/elements'
import { enRadians } from '../commun/maths'
import { Corps } from './corps'
import type { Mouvement } from './mouvements/contrat'
import { course } from './mouvements/course'
import { MOUVEMENTS } from './mouvements/table'
import { Terrain } from './terrain'

/** Le jeu calcule toujours 120 pas par seconde, quel que soit l'écran. */
export const PAS = 1 / 120

/** Ce que le joueur demande, quelle que soit la commande : clavier, doigts ou manette. */
export interface Ordres {
  /** Direction demandée dans la ville, de longueur 1. */
  x: number
  z: number
  /** De 0 (rien) à 1 (à fond). */
  force: number
  sautGarde: boolean
}

/** Ce qui vient de se passer. Les effets et le son y réagissent, sans rien changer au jeu. */
export type Evenement = { nom: 'saut' } | { nom: 'reception'; choc: number } | { nom: 'retour' }

/** Tout l'état de la partie. Il avance seul : ni image, ni son, ni écran. */
export class Jeu {
  readonly corps = new Corps()
  readonly terrain: Terrain
  readonly ordres: Ordres = { x: 0, z: 0, force: 0, sautGarde: false }
  temps = 0
  /** De 0 à 1 : monte en courant, et porte la vitesse de croisière jusqu'à la vitesse lancée. */
  elan = 0
  /** Temps restant pendant lequel un appui sur Espace compte encore. */
  sautDemande = 0
  /** Temps depuis qu'il a quitté un bord sans sauter. */
  tempsDepuisLeBord = Infinity
  private actuel: Mouvement = course
  private evenements: Evenement[] = []

  constructor(
    readonly ville: Ville,
    readonly reglages: Reglages,
  ) {
    this.terrain = new Terrain(ville.elements)
    this.revenir()
  }

  get mouvement(): string {
    return this.actuel.nom
  }

  /** Avance d'un pas de 1/120 s. */
  pas(): void {
    this.prendreLaMain()
    const suivant = this.actuel.avancer(this, PAS)
    if (suivant) this.changer(suivant)
    this.temps += PAS
    this.sautDemande -= PAS
    this.tempsDepuisLeBord += PAS
    if (this.corps.y < this.ville.fond) this.revenir()
  }

  /** Direction demandée. Une longueur sous 0,05 ne compte pas, au-dessus de 1 elle compte pour 1. */
  diriger(x: number, z: number): void {
    const longueur = Math.hypot(x, z)
    if (longueur < 0.05) {
      this.ordres.force = 0
      return
    }
    this.ordres.x = x / longueur
    this.ordres.z = z / longueur
    this.ordres.force = Math.min(1, longueur)
  }

  /** Un appui sur Espace : il reste valable un court instant, le temps de toucher le sol. */
  demanderSaut(): void {
    this.sautDemande = Math.max(PAS, this.reglages.saut.tolAvant)
  }

  /** Remet le perso au départ. */
  revenir(): void {
    const { x, y, z, cap } = this.ville.depart
    this.corps.placer(x, y, z, enRadians(cap))
    this.elan = 0
    this.sautDemande = 0
    this.tempsDepuisLeBord = Infinity
    this.actuel = course
    this.signaler({ nom: 'retour' })
  }

  signaler(evenement: Evenement): void {
    this.evenements.push(evenement)
  }

  /** Donne les événements arrivés depuis la dernière fois, puis les oublie. */
  relever(): readonly Evenement[] {
    const nouveaux = this.evenements
    if (nouveaux.length > 0) this.evenements = []
    return nouveaux
  }

  /** Un mouvement plus haut dans la table peut interrompre celui en cours. */
  private prendreLaMain(): void {
    for (const mouvement of MOUVEMENTS) {
      if (mouvement === this.actuel) return
      if (!mouvement.peutCommencer(this)) continue
      this.actuel = mouvement
      mouvement.commencer(this)
      return
    }
  }

  private changer(nom: string): void {
    const suivant = MOUVEMENTS.find((mouvement) => mouvement.nom === nom)
    if (!suivant) throw new Error(`Mouvement inconnu : ${nom}`)
    this.actuel = suivant
    suivant.commencer(this)
  }
}
