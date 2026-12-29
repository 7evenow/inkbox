import { angleCourt, borner, enRadians } from '../commun/maths'
import type { Reglages } from '../reglages'
import type { Place, Ville } from '../ville/elements'
import { hauteurLibre } from './abords'
import { Adversaires } from './adversaires/adversaires'
import { CombatDeBoss, type DefinitionDeBoss } from './boss/combat'
import { Corps } from './corps'
import { deLaBase, type Evenement, type Signal } from './evenements'
import { PAS } from './horloge'
import { Metro } from './metro'
import type { Souffle } from './physique/monde'
import { Physique } from './physique/physique'
import { type Face, faceDe, memeFace } from './mouvements/au-mur'
import type { Mouvement } from './mouvements/contrat'
import { course } from './mouvements/course'
import type { Pouvoirs } from './pouvoirs'
import { Prises, sansAppui } from './prises'
import { Rue } from './rue/rue'
import { Terrain } from './terrain'
import { sansTrajet, type Trajet } from './trajet'
import { Vie } from './vie'

/** Vitesse à laquelle il se tourne vers ce qu'il attrape, en radians par seconde. */
const PIVOT = 18
/** Il regarde s'il est en lieu sûr une fois par ce temps, en secondes. */
const RECONNAITRE = 0.4

/** Ce que le joueur demande, quel que soit le perso, et quelle que soit la commande : clavier, doigts ou manette. */
export interface Ordres {
  /** Direction demandée dans la ville, de longueur 1. */
  x: number
  z: number
  /** De 0 (rien) à 1 (à fond). */
  force: number
  /** Où regarde le joueur, en radians, et de combien il lève les yeux, ou les baisse. Null : nulle part en particulier. */
  regard: number | null
  hausse: number
  sautGarde: boolean
  glisseGarde: boolean
}

/**
 * Tout l'état de la partie. Il avance seul : ni image, ni son, ni écran.
 * Ici, il n'y a que ce que tous les persos partagent. Ce qui n'est qu'à l'un d'eux est dans `pouvoirs`, et vient de son dossier.
 * `P` : les pouvoirs du perso en jeu. `E` : les événements qui n'arrivent qu'à lui.
 */
export class Jeu<P extends Pouvoirs = Pouvoirs, E extends { nom: string } = never> {
  readonly corps = new Corps()
  readonly terrain: Terrain
  readonly prises: Prises
  readonly adversaires: Adversaires
  /** Ce qui vit dans la rue, s'il y en a une. */
  readonly rue: Rue | null
  /** Le métro qui passe dessous, s'il y en a un. */
  readonly metro: Metro | null
  /** Les objets qui tombent, roulent et cassent, s'il y en a. */
  readonly physique: Physique | null
  /** Ce qu'il lui reste avant d'être à terre. */
  readonly vie = new Vie()
  readonly ordres: Ordres = { x: 0, z: 0, force: 0, regard: null, hausse: 0, sautGarde: false, glisseGarde: false }
  /** Le combat de boss en cours, s'il y en a un. */
  boss: CombatDeBoss | null = null
  temps = 0
  /** Temps depuis le début du mouvement en cours. */
  depuisDebut = 0
  /** Le mouvement d'avant. */
  precedent = ''
  /** De 0 à 1 : monte en courant, et porte la vitesse de croisière jusqu'à la vitesse lancée. */
  elan = 0
  /** Temps restant pendant lequel un appui sur Espace, ou sur Ctrl, compte encore. */
  sautDemande = 0
  glisseDemandee = 0
  /** Le dernier appui sur Espace n'a encore fait aucun saut. */
  appuiNeuf = false
  /** Temps depuis qu'il a quitté un bord sans sauter. */
  tempsDepuisLeBord = Infinity
  /** Temps depuis qu'il a touché le sol, et à quelle vitesse il l'a touché. */
  depuisReception = Infinity
  choc = 0
  /** Le vol en cours, ou le dernier : sa durée, et là où il a fini de monter. */
  tempsEnLAir = 0
  sommet = 0
  /** Sauts enchaînés sans attendre au sol. */
  bonds = 0
  /** Sauts qu'il peut encore faire en l'air. */
  sautsEnLAir = 0
  /** De 0 à 1 : la force ramassée tant qu'Espace est gardé à l'arrêt. */
  charge = 0
  /** Ce qu'il touche ou tient, et le chemin qu'il suit au-dessus d'un obstacle. */
  readonly appui = sansAppui()
  trajet: Trajet = sansTrajet()
  /** Le dernier mur couru, et le dernier grimpé : il n'y retourne qu'après avoir touché autre chose. */
  murCouru: Face | null = null
  murGrimpe: Face | null = null
  /** Le dernier mur qui lui a rendu son second saut. */
  private murDuSaut: Face | null = null
  /** Il a repoussé un mur, et n'a rien touché depuis. */
  rebondit = false
  /** La dernière barre ou le dernier poteau, et depuis combien de temps il l'a lâché. */
  priseLachee: object | null = null
  depuisLacher = Infinity
  /** Temps restant pendant lequel il file droit, sans pouvoir se diriger. */
  verrou = 0
  private verrouMin = 0
  /** Là où il réapparaît s'il tombe dans le vide. */
  private reprise: Place & { fond?: number }
  /** Le dernier endroit tranquille où il s'est tenu : il y repart quand on l'a mis à terre. */
  private abri: Place
  private depuisLAbri = 0
  private readonly directionVerrouillee = { x: 0, z: 0 }
  private enCours: Mouvement = course
  private evenements: Signal[] = []

  constructor(
    readonly ville: Ville,
    readonly reglages: Reglages,
    private lesSiens: P,
  ) {
    this.terrain = new Terrain(ville.elements)
    this.prises = new Prises(ville.elements)
    this.prises.suivre(ville.depart.x, ville.depart.z)
    this.adversaires = new Adversaires(ville.mannequins)
    this.rue = ville.rues ? new Rue(ville.rues, this.terrain) : null
    this.metro = ville.metro ? new Metro(ville.metro) : null
    this.physique = ville.libre ? new Physique(ville.libre, this.terrain) : null
    this.reprise = this.abri = ville.depart
    this.revenir()
  }

  /** Tout ce qu'a le perso en jeu, et que les autres n'ont pas. `incarner` en change. */
  get pouvoirs(): P {
    return this.lesSiens
  }

  /** Le mouvement en cours, et son nom. */
  get actuel(): Mouvement {
    return this.enCours
  }

  get mouvement(): string {
    return this.enCours.nom
  }

  /** Un coup lui passe au travers, ou à côté. */
  get intouchable(): boolean {
    return this.enCours.intouchable === true || this.pouvoirs.intouchable(this)
  }

  /** Il tient une prise, ou un pouvoir l'emporte. */
  get tient(): boolean {
    return this.enCours.tient === true
  }

  /** Vrai pendant le premier pas au sol après un vol. */
  get vientDeSeRecevoir(): boolean {
    return this.corps.auSol && this.depuisReception < 1.5 * PAS
  }

  /** De combien il est tombé depuis qu'il a fini de monter. */
  get hauteurDeChute(): number {
    return this.sommet - this.corps.y
  }

  /** Ctrl gardé : il lâche ce qu'il tient, et n'attrape plus rien. */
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

  /** Avance d'un pas de 1/120 s : lui d'abord, puis les adversaires, puis ce qu'ils se font. */
  pas(): void {
    if (this.vie.avancer(PAS)) this.reprendre(this.boss?.definition.heros ?? this.abri)
    if (this.vie.aTerre !== null) this.ordres.force = this.sautDemande = this.glisseDemandee = 0
    this.prises.suivre(this.corps.x, this.corps.z)
    this.rue?.avancer(this, PAS)
    if (this.metro) {
      this.metro.avancer(this.corps, PAS)
      if (this.metro.touchables.length) this.terrain.mobiles = [...(this.rue?.eveillee ? this.rue.voitures.solides : []), ...this.metro.touchables]
      else if (!this.rue) this.terrain.mobiles = []
    }
    if (this.physique) {
      this.physique.avancer(this, PAS)
      const objets = this.physique.gene(this.corps)
      const autres = this.rue || this.metro ? this.terrain.mobiles : []
      this.terrain.mobiles = objets.length ? [...autres, ...objets] : autres
    }
    const { auSol } = this.corps
    this.suivreLeVerrou()
    this.prendreLaMain()
    const suivant = this.enCours.avancer(this, PAS)
    if (suivant) this.lancer(suivant)
    if (!this.enCours.bas) this.corps.seRelever(this.terrain)
    this.suivreLeVol(auSol)
    this.pouvoirs.avancer(this, PAS)
    this.adversaires.bouger(this, PAS)
    this.pouvoirs.atteindre(this, PAS)
    this.adversaires.repondre(this, PAS)
    if (this.boss) {
      this.boss.avancer(this, PAS)
      if (this.boss.fini) {
        this.quitterLeBoss()
        this.signaler({ nom: 'boss parti' })
      }
    }
    this.temps += PAS
    this.depuisDebut += PAS
    this.depuisReception += PAS
    this.tempsDepuisLeBord += PAS
    this.sautDemande -= PAS
    this.glisseDemandee -= PAS
    this.depuisLacher += PAS
    this.suivreLaReprise()
    if (this.corps.y < (this.reprise.fond ?? this.ville.fond)) this.poser(this.reprise)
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

  /** Où regarde le joueur. `hausse` : 0 droit devant, positif vers le haut. En radians. */
  regarder(direction: number, hausse: number): void {
    this.ordres.regard = direction
    this.ordres.hausse = hausse
  }

  /**
   * Une touche vient d'être pressée. Un appui reste valable un court instant : le temps de toucher le sol, pour un saut.
   * Le perso en jeu passe d'abord : il peut donner un autre sens à un saut ou à une glissade.
   * Faux si elle ne sert à rien pour lui, ou s'il n'en fait rien.
   */
  presser(action: string): boolean {
    if (this.vie.aTerre !== null) return false
    if (this.pouvoirs.presser(this, action)) return true
    if (action === 'saut') {
      this.appuiNeuf = true
      this.sautDemande = Math.max(PAS, this.reglages.saut.tolAvant)
    } else if (action === 'glisse') this.glisseDemandee = Math.max(PAS, this.reglages.glisse.tolerance)
    else return false
    return true
  }

  /** Une touche est enfoncée, ou ne l'est plus. À dire à chaque image. */
  garder(action: string, oui: boolean): void {
    if (action === 'saut') this.ordres.sautGarde = oui
    else if (action === 'glisse') this.ordres.glisseGarde = oui
    else this.pouvoirs.garder(action, oui)
  }

  /** Il peut à nouveau sauter en l'air. */
  rendreLesSauts(): void {
    this.sautsEnLAir = this.reglages.saut.enLAir
    this.pouvoirs.rendreLesSauts(this)
  }

  /** Un combat de boss commence : chacun à sa place, et plus moyen de partir. */
  defier(definition: DefinitionDeBoss): CombatDeBoss {
    this.quitterLeBoss()
    const combat = new CombatDeBoss(definition)
    this.adversaires.inviter(combat.boss)
    this.boss = combat
    this.vie.remonte = false
    this.reprendre(definition.heros)
    this.signaler({ nom: 'boss commence' })
    return combat
  }

  /** Le combat s'arrête là, gagné ou non. */
  quitterLeBoss(): void {
    if (!this.boss) return
    this.boss.rendre(this.terrain)
    this.adversaires.congedier(this.boss.boss)
    this.boss = null
    this.vie.remonte = true
  }

  /** Remet le perso au départ, ou à celui du terrain où il est. */
  revenir(): void {
    this.quitterLeBoss()
    this.reprise = this.ville.departs?.find(({ zone: { x, z } }) => this.corps.x > x[0] && this.corps.x < x[1] && this.corps.z > z[0] && this.corps.z < z[1]) ?? this.ville.depart
    this.reprendre(this.reprise)
  }

  /** Mis à terre, ou revenu au départ : tout le monde rentre chez soi, et il repart comme neuf. */
  private reprendre(ou: Place): void {
    this.vie.revenir()
    this.pouvoirs.revenir(this)
    this.adversaires.revenir()
    this.boss?.recommencer(this.terrain)
    this.rue?.oublier()
    this.physique?.revenir()
    this.poser(ou)
  }

  /**
   * Un autre perso prend sa place : au même endroit, avec le même élan, et rien de ce qu'avait le précédent.
   * Un mouvement que tous partagent continue. Un mouvement qui n'était qu'au précédent s'arrête net, avec la vitesse qu'il lui donnait.
   */
  incarner(pouvoirs: P): void {
    const partage = pouvoirs.mouvements.includes(this.enCours)
    if (!partage) {
      // Tant que le précédent est encore là : lui seul sait finir ce qu'il faisait.
      this.enCours.finir?.(this)
      this.enCours = course
    }
    // Ce que l'autre vient de signaler ne veut rien dire pour lui.
    this.evenements = this.evenements.filter(deLaBase)
    this.quitterLeBoss()
    this.adversaires.revenir()
    this.rue?.oublier()
    this.lesSiens = pouvoirs
    this.vie.revenir()
    pouvoirs.revenir(this)
    pouvoirs.poser(this)
    this.rendreLesSauts()
    if (!partage) this.reprendrePied()
  }

  signaler(evenement: Evenement | E): void {
    this.evenements.push(evenement)
    if (!this.physique?.eveillee) return
    const souffle = this.pouvoirs.souffleDe(this, evenement)
    if (souffle) this.souffler(souffle)
  }

  /** Un coup, une onde ou une explosion pousse les objets qui sont là. */
  souffler(souffle: Souffle): void {
    this.physique?.souffler(this, souffle)
  }

  /** Donne ce qui est arrivé depuis la dernière fois, puis l'oublie. Avec les événements du perso en jeu : seul son dossier les connaît. */
  relever(): readonly Signal[] {
    const nouveaux = this.evenements
    if (nouveaux.length > 0) this.evenements = []
    return nouveaux as Evenement[]
  }

  /** Passe tout de suite à ce mouvement, commun ou à lui. */
  lancer(nom: string): void {
    const mouvement = this.pouvoirs.mouvements.find((candidat) => candidat.nom === nom)
    if (!mouvement) throw new Error(`Ce perso n'a pas de mouvement « ${nom} »`)
    this.commencer(mouvement)
  }

  /** Le pose à l'arrêt quelque part, comme neuf. */
  private poser({ x, y, z, cap }: Place): void {
    this.corps.placer(x, y, z, enRadians(cap))
    this.elan = this.charge = this.bonds = 0
    this.sautDemande = this.glisseDemandee = 0
    this.appuiNeuf = false
    this.tempsEnLAir = 0
    this.sommet = y
    this.tempsDepuisLeBord = this.depuisReception = this.depuisLacher = Infinity
    this.priseLachee = null
    this.verrou = 0
    this.pouvoirs.poser(this)
    this.toucherLeSol()
    this.commencer(course)
    this.signaler({ nom: 'retour' })
  }

  /** Un pouvoir l'emportait, et il ne l'a plus : il court s'il a les pieds au sol, sinon il tombe. */
  private reprendrePied(): void {
    const { corps, reglages } = this
    corps.sortirDesMurs(this.terrain)
    corps.filer(corps.direction, Math.min(corps.vitesse, reglages.course.record))
    corps.vy = Math.min(corps.vy, reglages.saut.impulsion)
    this.verrou = this.charge = 0
    this.tempsEnLAir = 0
    this.sommet = corps.y
    this.lancer(!corps.auSol ? 'chute' : corps.peutSeRelever(this.terrain) ? 'course' : 'glissade')
  }

  /** Debout près d'une reprise, il la garde pour sa prochaine chute. */
  private suivreLaReprise(): void {
    const { x, y, z, auSol } = this.corps
    if (!auSol) return
    for (const reprise of this.ville.reprises ?? []) {
      if (Math.abs(y - reprise.y) < 1.5 && Math.hypot(x - reprise.x, z - reprise.z) < reprise.rayon) this.reprise = reprise
    }
    if (this.temps - this.depuisLAbri < RECONNAITRE) return
    this.depuisLAbri = this.temps
    if (this.adversaires.tranquille(this)) this.abri = { x, y, z, cap: (this.corps.cap * 180) / Math.PI }
  }

  /** `partaitDuSol` : il touchait le sol au début de ce pas. */
  private suivreLeVol(partaitDuSol: boolean): void {
    const { auSol, y } = this.corps
    if (auSol) return this.toucherLeSol()
    if (partaitDuSol || this.enCours.tient) {
      this.tempsEnLAir = 0
      this.sommet = y
    }
    this.tempsEnLAir += PAS
    // Dès qu'il remonte, l'ancienne chute est oubliée.
    if (this.corps.vy > 0 || y > this.sommet) this.sommet = y
  }

  /** Les pieds au sol, il retrouve son second saut, et tous les murs lui servent à nouveau. */
  private toucherLeSol(): void {
    this.rendreLesSauts()
    this.murCouru = this.murGrimpe = this.murDuSaut = null
    this.rebondit = false
    this.pouvoirs.toucherLeSol(this)
  }

  private suivreLeVerrou(): void {
    if (this.verrou <= 0) return
    this.verrou -= PAS
    const { x, z, force } = this.ordres
    const garde = force === 0 || x * this.directionVerrouillee.x + z * this.directionVerrouillee.z > 0.7
    if (this.verrou <= this.verrouMin && !garde) this.verrou = 0
  }

  /** Un mouvement plus haut dans la table peut interrompre celui en cours. S'il tient quelque chose, seul un pouvoir le peut. */
  private prendreLaMain(): void {
    if (this.pouvoirs.enScene || this.vie.aTerre !== null) return
    for (const mouvement of this.pouvoirs.mouvements) {
      if (mouvement === this.enCours || (this.enCours.tient && !mouvement.coupe)) return
      if (mouvement.peutCommencer(this)) return this.commencer(mouvement)
    }
  }

  private commencer(mouvement: Mouvement): void {
    this.precedent = this.enCours.nom
    this.enCours.finir?.(this)
    this.enCours = mouvement
    this.depuisDebut = 0
    if (mouvement.bas) this.corps.seBaisser()
    mouvement.commencer(this)
    if (!mouvement.rend) return
    this.pouvoirs.prendreAppui(this)
    this.retrouverLeSecondSaut(mouvement)
  }

  /** Un mur ne le rend pas deux fois de suite : sinon, il suffirait d'y revenir pour monter sans fin. */
  private retrouverLeSecondSaut({ mur }: Mouvement): void {
    if (mur) {
      const orientation = { x: this.appui.nx, z: this.appui.nz }
      if (memeFace(this, this.murDuSaut, orientation)) return
      this.murDuSaut = faceDe(this, orientation)
    }
    this.rendreLesSauts()
  }
}
