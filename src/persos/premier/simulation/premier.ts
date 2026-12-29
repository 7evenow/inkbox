import type { Mannequin } from '../../../simulation/adversaires/mannequin'
import { Encaissement, type SorteDeChoc } from '../../../simulation/mouvements/encaisser'
import { PAS } from '../../../simulation/horloge'
import type { Souffle } from '../../../simulation/physique/monde'
import { Pouvoirs } from '../../../simulation/pouvoirs'
import type { ReglagesDuPremier } from '../reglages'
import { chercherQuelquUn } from './combat/attraper'
import { Combat } from './combat/combat'
import { enGlissant } from './combat/flaque'
import { arreter } from './combat/garde'
import type { Evenement } from './evenements'
import type { Jeu, Mouvement } from './jeu'
import { MOUVEMENTS } from './mouvements'
import { chercherUnBord } from './pouvoirs/bord'
import { sansTrait, type Trait } from './pouvoirs/dash'
import { Encre } from './pouvoirs/encre'
import { type Fouet, sansFouet } from './pouvoirs/fouet'
import { vaCasser } from './pouvoirs/jambes'
import { appuiGarde, appuiPourPlaner } from './pouvoirs/planer'
import { type Rail, sansRail } from './pouvoirs/rail'

/** Un appui sur le dash reste valable ce temps-là, en secondes : de quoi en enchaîner deux. */
const PATIENCE = 0.2
/** Pressé un peu avant que son fouet soit prêt, il part dès qu'il l'est. */
const PRESQUE_PRET = 0.3
/** Tombé de haut, il souffle tout autour de lui un peu plus loin que ceux qu'il touche, à cette vitesse, en m/s. */
const [PLUS_LOIN, SECOUSSE] = [1.4, 11]
/** En encre, il n'a presque plus de poids : il monte bien plus vite au-dessus des obstacles, en m/s. */
const MONTEE_EN_ENCRE = 20

/** Tout ce qu'il a de plus que la base : son encre, son dash, son fouet, son rail, ses jets, et sa façon de se battre. */
export class Premier extends Pouvoirs {
  /** Ce qui lui arrive quand un coup le touche. */
  readonly encaissement = new Encaissement()
  override readonly mouvements = MOUVEMENTS
  /** Ses touches encore enfoncées. */
  readonly gardes = { fouet: false, encre: false, rail: false, frappe: false, arme: false, contre: false }
  readonly encre = new Encre()
  readonly combat = new Combat()
  /** Temps restant pendant lequel un appui sur le dash compte encore, et celui passé depuis le dernier. */
  dashDemande = 0
  depuisDash = Infinity
  /** Le chemin de son dash. */
  trait: Trait = sansTrait()
  /** Le même temps pour le fouet, celui passé depuis qu'il l'a mené quelque part, et celui passé depuis qu'il ne l'emporte plus. */
  fouetDemande = 0
  depuisRebord = Infinity
  depuisFouet = Infinity
  /** Son fouet, et le bord où il l'emmène. */
  readonly fouet: Fouet = sansFouet()
  /** Le même temps pour le rail, et celui qu'il trace. */
  railDemande = 0
  readonly rail: Rail = sansRail()
  /** Il court en encre. Il le reste en l'air, tant que Maj est gardé. */
  liquide = false
  /** Temps passé sur un mur, en encre, sans rien demander. */
  sansDirection = 0
  /** Temps pendant lequel il peut encore planer, en secondes. */
  jets = 0

  constructor(readonly reglages: ReglagesDuPremier) {
    super()
  }

  /** De 0 à 1 : son fouet se reforme, après l'avoir emporté quelque part. Sur un adversaire, il n'attend jamais. */
  get fouetReforme(): number {
    const { attente } = this.reglages.grappins
    return attente > 0 ? Math.min(1, this.depuisFouet / attente) : 1
  }

  get fouetPret(): boolean {
    return this.fouetReforme === 1
  }

  // Ses touches.

  override presser(jeu: Jeu, action: string): boolean {
    switch (action) {
      // Garde tenue, dans son encre au sol, il y plonge. Sinon, il glisse comme tout le monde.
      case 'glisse':
        return this.combat.demanderPlongeon(jeu)
      case 'dash':
        this.dashDemande = PATIENCE
        this.signalerSiASec(jeu)
        return true
      case 'rail':
        this.railDemande = PATIENCE
        this.signalerSiASec(jeu)
        return true
      case 'fouet':
        this.demanderFouet(jeu)
        return true
      // Rapide et gardé, il envoie en l'air. Avec l'arme et gardé, c'est un coup lourd.
      case 'frappe':
        this.combat.demander(jeu, 'rapide')
        return true
      case 'arme':
        this.combat.demander(jeu, 'arme')
        return true
      case 'changer':
        this.combat.formes.changer()
        return true
      // Pile dans le jaune, il dévie le coup. Sinon, il se couvre, tant que la touche est gardée.
      case 'contre':
        this.combat.demanderContre(jeu)
        return true
      // Faux s'il n'a pas pu partir : la touche garde alors son autre rôle.
      case 'finisher':
        if (!this.combat.finisher.commencer(jeu)) return false
        jeu.lancer('finisher')
        return true
      // Seul la garder compte.
      case 'encre':
        return true
    }
    return false
  }

  override garder(action: string, oui: boolean): void {
    if (action in this.gardes) this.gardes[action as keyof typeof this.gardes] = oui
  }

  /** Il part vers le bord que regarde le joueur, s'il y en a un. */
  private demanderFouet(jeu: Jeu): void {
    this.fouetDemande = PATIENCE
    if (chercherQuelquUn(jeu) !== null) return
    const reste = (1 - this.fouetReforme) * this.reglages.grappins.attente
    if (reste > PRESQUE_PRET) jeu.signaler({ nom: 'fouet', genre: 'pas prête' })
    else if (chercherUnBord(jeu) === null) jeu.signaler({ nom: 'fouet', genre: 'ratée' })
    else this.fouetDemande += reste
  }

  private signalerSiASec(jeu: Jeu): void {
    if (this.encre.gouttes < 1) jeu.signaler({ nom: 'à sec' })
  }

  // Ce qui lui arrive.

  override revenir(): void {
    this.combat.revenir()
  }

  override poser(): void {
    this.encre.remplir(this.reglages.pouvoirs.gouttes)
    this.dashDemande = this.fouetDemande = this.railDemande = 0
    this.depuisDash = this.depuisRebord = this.depuisFouet = Infinity
    this.liquide = false
  }

  override avancer(jeu: Jeu, dt: number): void {
    this.changerDeForme(jeu)
    const { gouttes, retour } = this.reglages.pouvoirs
    if (this.encre.revenir(PAS, jeu.corps.auSol, retour, gouttes)) jeu.signaler({ nom: 'encre' })
    this.combat.avancer(jeu, dt)
    this.dashDemande -= dt
    this.fouetDemande -= dt
    this.railDemande -= dt
    this.depuisRebord += dt
    this.depuisFouet += dt
    this.depuisDash += dt
  }

  /** Il se change en encre en courant, et redevient lui-même dès que Maj est lâché, ou quand il s'arrête au sol. */
  private changerDeForme(jeu: Jeu): void {
    // Un mouvement commun n'est ni l'un ni l'autre.
    const { encre, sec } = jeu.actuel as Mouvement
    const liquide = this.gardes.encre && !sec && (encre === true || (this.liquide && !(jeu.corps.auSol && jeu.ordres.force === 0)))
    if (liquide === this.liquide) return
    this.liquide = liquide
    jeu.signaler({ nom: 'course d’encre', genre: liquide ? 'départ' : 'fin' })
  }

  override atteindre(jeu: Jeu, dt: number): void {
    this.combat.ondes.avancer(jeu, dt)
  }

  override toucherLeSol(): void {
    this.encre.toucherLeSol()
  }

  override prendreAppui(jeu: Jeu): void {
    const { gouttes, rendue } = this.reglages.pouvoirs
    if (this.encre.gagner(rendue, gouttes, jeu.corps)) jeu.signaler({ nom: 'encre' })
  }

  override rendreLesSauts(): void {
    this.jets = this.reglages.planer.duree
  }

  override aAcheve(jeu: Jeu): void {
    this.combat.finisher.gagner(jeu, 'acheve')
  }

  /** Il recule, bascule, s'envole ou est fauché, selon le coup. */
  override encaisser(jeu: Jeu, dx: number, dz: number, force = 1, sorte?: SorteDeChoc): void {
    this.encaissement.preparer(jeu, dx, dz, force, sorte)
    jeu.lancer('encaisser')
  }

  // Ce qu'il change aux mouvements de la base.

  override allure(jeu: Jeu): number {
    return enGlissant(jeu)
  }

  override get freinAuDela(): number {
    return this.reglages.pouvoirs.encreFrein
  }

  override get monteeMax(): number {
    return this.liquide ? MONTEE_EN_ENCRE : super.monteeMax
  }

  override passeLesBords(jeu: Jeu): boolean {
    return this.liquide && jeu.corps.vy > 0
  }

  /** Maj gardé, il continue de courir en encre. */
  override resteDebout(): boolean {
    return this.gardes.encre
  }

  override retombeASaFacon(jeu: Jeu, hauteur: number): boolean {
    return vaCasser(jeu, hauteur)
  }

  override suiteDuSaut(jeu: Jeu): string | null {
    return appuiGarde(jeu) ? 'planer' : null
  }

  /** Espace encore enfoncé : il attend de savoir s'il veut planer. */
  override retientLeSecondSaut(jeu: Jeu): boolean {
    return appuiPourPlaner(jeu)
  }

  override souffleDe(_jeu: Jeu, evenement: Evenement): Souffle | null {
    // Son arme sort de sa flaque : ce qui est dessus saute en l'air.
    if (evenement.nom === 'jaillit') return { x: evenement.x, y: evenement.y, z: evenement.z, rayon: 1.6, vitesse: SECOUSSE }
    if (evenement.nom !== 'sol écrasé') return null
    const { x, y, z, rayon } = evenement
    return { x, y, z, rayon: rayon * PLUS_LOIN, vitesse: SECOUSSE }
  }

  // Face aux adversaires.

  override get seBat(): boolean {
    return true
  }

  override get enScene(): boolean {
    return this.combat.finisher.scene !== null
  }

  override get cible(): Mannequin | null {
    return this.combat.frappe.cible
  }

  /** En encre, il n'a plus de corps. Sous son encre au sol, on ne le trouve plus. */
  override intouchable(jeu: Jeu): boolean {
    return this.liquide || (jeu.mouvement === 'coup' && this.combat.frappe.coup.flaque === 'plonge') || this.enScene
  }

  override get parfaite(): number {
    return this.reglages.combat.parfaite
  }

  override pare(jeu: Jeu, dx: number, dz: number): boolean {
    if (jeu.mouvement !== 'garde') return false
    arreter(jeu, dx, dz)
    return true
  }
}
