import type { Reglages } from '../reglages'
import type { Ville } from '../ville/elements'
import { angleCourt, borner, enRadians } from '../commun/maths'
import { hauteurLibre } from './abords'
import { Corps } from './corps'
import type { Face } from './mouvements/au-mur'
import type { Mouvement } from './mouvements/contrat'
import { course } from './mouvements/course'
import { MOUVEMENTS } from './mouvements/table'
import { Prises, sansAppui } from './prises'
import { Terrain } from './terrain'
import { sansTrajet, type Trajet } from './trajet'

/** Le jeu calcule toujours 120 pas par seconde, quel que soit l'écran. */
export const PAS = 1 / 120
/** Vitesse à laquelle il se tourne vers ce qu'il attrape, en radians par seconde. */
const PIVOT = 18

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
export type GenreDePrise = 'mur' | 'rebord' | 'barre' | 'poteau' | 'gouttiere'

/** Ce qui vient de se passer. Les effets et le son y réagissent, sans rien changer au jeu. */
export type Evenement =
  /** `bonds` : combien de sauts il vient d'enchaîner sans attendre. */
  | { nom: 'saut'; genre: GenreDeSaut; bonds: number }
  /** `amortie` : il va rouler, le choc se sent moins. */
  | { nom: 'reception'; choc: number; amortie: boolean }
  | { nom: 'glissade' }
  | { nom: 'roulade' }
  | { nom: 'obstacle'; genre: 'franchi' | 'plongeon' | 'monte' }
  | { nom: 'prise'; genre: GenreDePrise }
  /** Il repousse un mur des pieds. */
  | { nom: 'rebond' }
  /** Une barre ou un poteau le lance. */
  | { nom: 'lancer' }
  | { nom: 'retour' }

/** Tout l'état de la partie. Il avance seul : ni image, ni son, ni écran. */
export class Jeu {
  readonly corps = new Corps()
  readonly terrain: Terrain
  readonly prises: Prises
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
  /** Ce qu'il touche ou tient, et le chemin qu'il suit au-dessus d'un obstacle. */
  readonly appui = sansAppui()
  trajet: Trajet = sansTrajet()
  /** Le dernier mur couru, et le dernier grimpé : il n'y retourne qu'après avoir touché autre chose. */
  murCouru: Face | null = null
  murGrimpe: Face | null = null
  /** Il a repoussé un mur, et n'a rien touché depuis. */
  rebondit = false
  /** La dernière barre ou le dernier poteau, et depuis combien de temps il l'a lâché. */
  priseLachee: object | null = null
  depuisLacher = Infinity
  /** Temps restant pendant lequel il file droit, sans pouvoir se diriger. */
  verrou = 0
  private verrouMin = 0
  private readonly directionVerrouillee = { x: 0, z: 0 }
  private actuel: Mouvement = course
  private evenements: Evenement[] = []

  constructor(
    readonly ville: Ville,
    readonly reglages: Reglages,
  ) {
    this.terrain = new Terrain(ville.elements)
    this.prises = new Prises(ville.elements)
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

  /** Maj gardé : il lâche ce qu'il tient, et n'attrape plus rien. */
  get lache(): boolean {
    return this.ordres.glisseGarde
  }

  /** De combien il est au-dessus du sol. */
  hauteurDuSol(): number {
    return hauteurLibre(this.terrain, this.corps)
  }

  /** Tourne son regard vers une direction. */
  tournerVers(x: number, z: number, dt: number): void {
    const { corps } = this
    corps.cap += borner(angleCourt(Math.atan2(x, z) - corps.cap), -PIVOT * dt, PIVOT * dt)
  }

  /** Un appui sur Espace pendant un mouvement qu'on ne coupe pas : il attend la fin. */
  garderLeSaut(): void {
    if (this.sautDemande > 0) this.sautDemande = Math.max(this.sautDemande, 3 * PAS)
  }

  /** Il file droit, au moins `min` secondes. Ensuite, demander une autre direction suffit à reprendre la main. */
  verrouiller(min: number, max: number): void {
    this.verrou = max
    this.verrouMin = max - min
    this.directionVerrouillee.x = this.ordres.force > 0 ? this.ordres.x : 0
    this.directionVerrouillee.z = this.ordres.force > 0 ? this.ordres.z : 0
  }

  /** Avance d'un pas de 1/120 s. */
  pas(): void {
    const { auSol } = this.corps
    this.suivreLeVerrou()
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
    this.depuisLacher += PAS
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
    this.tempsDepuisLeBord = this.depuisReception = this.depuisLacher = Infinity
    this.priseLachee = null
    this.verrou = 0
    this.oublierLesMurs()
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
    if (auSol) return this.oublierLesMurs()
    if (partaitDuSol || this.actuel.tient) {
      this.tempsEnLAir = 0
      this.sommet = y
    }
    this.tempsEnLAir += PAS
    this.sommet = Math.max(this.sommet, y)
  }

  private oublierLesMurs(): void {
    this.murCouru = this.murGrimpe = null
    this.rebondit = false
  }

  private suivreLeVerrou(): void {
    if (this.verrou <= 0) return
    this.verrou -= PAS
    const { x, z, force } = this.ordres
    const garde = force > 0 ? x * this.directionVerrouillee.x + z * this.directionVerrouillee.z > 0.7 : false
    if (this.verrou <= this.verrouMin && !garde) this.verrou = 0
  }

  /** Un mouvement plus haut dans la table peut interrompre celui en cours, sauf s'il tient quelque chose. */
  private prendreLaMain(): void {
    if (this.actuel.tient) return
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
