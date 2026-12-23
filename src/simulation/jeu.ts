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
  glisseGarde: boolean
}

export type GenreDeSaut = 'simple' | 'super'

/** Ce qui vient de se passer. Les effets et le son y réagissent, sans rien changer au jeu. */
export type Evenement =
  /** `bonds` : combien de sauts il vient d'enchaîner sans attendre. */
  | { nom: 'saut'; genre: GenreDeSaut; bonds: number }
  /** `amortie` : il va rouler, le choc se sent moins. */
  | { nom: 'reception'; choc: number; amortie: boolean }
  | { nom: 'glissade' }
  | { nom: 'roulade' }
  | { nom: 'retour' }

/** Tout l'état de la partie. Il avance seul : ni image, ni son, ni écran. */
export class Jeu {
  readonly corps = new Corps()
  readonly terrain: Terrain
  readonly ordres: Ordres = { x: 0, z: 0, force: 0, sautGarde: false, glisseGarde: false }
  temps = 0
  /** Temps depuis le début du mouvement en cours. */
  depuisDebut = 0
  /** Le mouvement d'avant. */
  precedent = ''
  /** De 0 à 1 : monte en courant, et porte la vitesse de croisière jusqu'à la vitesse lancée. */
  elan = 0
  /** Temps restant pendant lequel un appui sur Espace, ou sur Maj, compte encore. */
  sautDemande = 0
  glisseDemandee = 0
  /** Le dernier appui sur Espace n'a encore fait aucun saut. */
  appuiNeuf = false
  /** Temps depuis qu'il a quitté un bord sans sauter. */
  tempsDepuisLeBord = Infinity
  /** Temps depuis qu'il a touché le sol, et à quelle vitesse il l'a touché. */
  depuisReception = Infinity
  choc = 0
  /** Le vol en cours, ou le dernier : sa durée, et son point le plus haut. */
  tempsEnLAir = 0
  sommet = 0
  /** Sauts enchaînés sans attendre au sol. */
  bonds = 0
  /** De 0 à 1 : la force ramassée tant qu'Espace est gardé à l'arrêt. */
  charge = 0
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

  /** Vrai pendant le premier pas au sol après un vol. */
  get vientDeSeRecevoir(): boolean {
    return this.corps.auSol && this.depuisReception < 1.5 * PAS
  }

  /** De combien il est tombé depuis le plus haut point de son vol. */
  get hauteurDeChute(): number {
    return this.sommet - this.corps.y
  }

  /** Avance d'un pas de 1/120 s. */
  pas(): void {
    const { auSol } = this.corps
    this.prendreLaMain()
    const suivant = this.actuel.avancer(this, PAS)
    if (suivant) this.lancer(trouver(suivant))
    if (!this.actuel.bas) this.corps.seRelever(this.terrain)
    this.suivreLeVol(auSol)
    this.temps += PAS
    this.depuisDebut += PAS
    this.depuisReception += PAS
    this.tempsDepuisLeBord += PAS
    this.sautDemande -= PAS
    this.glisseDemandee -= PAS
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
    this.appuiNeuf = true
    this.sautDemande = Math.max(PAS, this.reglages.saut.tolAvant)
  }

  /** Un appui sur Maj : il reste valable un court instant, lui aussi. */
  demanderGlisse(): void {
    this.glisseDemandee = Math.max(PAS, this.reglages.glisse.tolerance)
  }

  /** Remet le perso au départ. */
  revenir(): void {
    const { x, y, z, cap } = this.ville.depart
    this.corps.placer(x, y, z, enRadians(cap))
    this.elan = this.charge = this.bonds = 0
    this.sautDemande = this.glisseDemandee = 0
    this.appuiNeuf = false
    this.tempsEnLAir = 0
    this.sommet = y
    this.tempsDepuisLeBord = this.depuisReception = Infinity
    this.lancer(course)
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

  /** `partaitDuSol` : il touchait le sol au début de ce pas. */
  private suivreLeVol(partaitDuSol: boolean): void {
    const { auSol, y } = this.corps
    if (auSol) return
    if (partaitDuSol) {
      this.tempsEnLAir = 0
      this.sommet = y
    }
    this.tempsEnLAir += PAS
    this.sommet = Math.max(this.sommet, y)
  }

  /** Un mouvement plus haut dans la table peut interrompre celui en cours. */
  private prendreLaMain(): void {
    for (const mouvement of MOUVEMENTS) {
      if (mouvement === this.actuel) return
      if (mouvement.peutCommencer(this)) return this.lancer(mouvement)
    }
  }

  private lancer(mouvement: Mouvement): void {
    this.precedent = this.actuel.nom
    this.actuel = mouvement
    this.depuisDebut = 0
    if (mouvement.bas) this.corps.seBaisser()
    mouvement.commencer(this)
  }
}

function trouver(nom: string): Mouvement {
  const mouvement = MOUVEMENTS.find((candidat) => candidat.nom === nom)
  if (!mouvement) throw new Error(`Mouvement inconnu : ${nom}`)
  return mouvement
}
