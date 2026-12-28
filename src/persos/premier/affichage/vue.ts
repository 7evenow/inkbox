import { type FaceDeMur, Vue, type VueDeMannequin } from '../../../affichage/vue'
import { type ChocAVoir, chocAVoir } from '../../../affichage/encaisses'
import { melanger } from '../../../commun/maths'
import { chercherQuelquUn } from '../simulation/combat/attraper'
import { type Contre, sansContre } from '../simulation/combat/contre'
import { DEJA_ARME, type NomDeCharge, type NomDeCoup } from '../simulation/combat/coups'
import { type Esquive, sansEsquive } from '../simulation/combat/esquive'
import type { Flaque, Jet } from '../simulation/combat/flaque'
import type { Forme } from '../simulation/combat/formes'
import { type Garde, sansGarde } from '../simulation/combat/garde'
import type { Onde } from '../simulation/combat/ondes'
import type { Jeu } from '../simulation/jeu'
import { chercherUnBord } from '../simulation/pouvoirs/bord'
import { sansTrait, type Trait } from '../simulation/pouvoirs/dash'
import { type Fouet, sansFouet } from '../simulation/pouvoirs/fouet'
import { type Rail, sansRail } from '../simulation/pouvoirs/rail'

/** Le coup qu'il donne : où en est son geste, de 0 à 1, sa cible parmi les mannequins (-1 : aucune), et ce qu'il lui reste à parcourir jusqu'à elle. */
export interface VueDeCoup {
  nom: NomDeCoup
  place: number
  touche: boolean
  cible: number
  loin: number
  /** Ce qu'il fait tant qu'il retient un coup lourd, et combien il l'a chargé, touche gardée : à 1, à fond. */
  retenu: NomDeCharge | null
  charge: number
  /** Les moments du geste où il touche : plusieurs pour une rafale. */
  contacts: readonly number[]
}

/** La poitrine d'un mannequin, que vise son fouet. */
const POITRINE = 1
/** Les mouvements du combat. */
const EN_COMBAT = ['coup', 'lasso', 'écrasement', 'finisher', 'esquive', 'contre', 'garde', 'encaisser']
/** Son fouet est déjà pris : il ne vise plus rien. */
const FOUET_PRIS = ['fouet', 'catapulte', 'attraper', 'lasso', 'écrasement']

/** Ce que l'image montre de lui, en plus de ce que montre n'importe quel perso : ses pouvoirs, son combat, son territoire. */
export class VueDuPremier extends Vue {
  /** Le chemin de son dash, ou du dernier, et ce qu'il en a déjà parcouru. */
  trait: Readonly<Trait> = sansTrait()
  faitDuTrait = 0
  /** Son fouet, tant qu'il l'emmène quelque part, et ce qu'il attraperait d'ici : un mannequin, sinon un bord. */
  fouet: Readonly<Fouet> = sansFouet()
  vise: { x: number; y: number; z: number } | null = null
  /** De 0 à 1 : son fouet se reforme, il ne l'attrapera qu'à 1. Un mannequin n'attend jamais. */
  reforme = 1
  /** Le mannequin que tient son fouet, et son coup. */
  prise: VueDeMannequin | null = null
  frappe: VueDeCoup = { nom: 'Direct', place: 1, touche: false, cible: -1, loin: 0, retenu: null, charge: 0, contacts: [] }
  /** Ce que ses coups lourds ont envoyé devant lui, et ce que chacun a parcouru, en mètres. */
  ondes: readonly { onde: Readonly<Onde>; fait: number }[] = []
  /** Son encre au sol, ce qui en sort et sous qui, ceux qu'elle retient par les pieds, ceux qui sont debout dedans, et celui qu'il y prendrait. */
  flaque: Flaque | null = null
  jets: readonly { jet: Jet; lui: VueDeMannequin }[] = []
  retenus: readonly VueDeMannequin[] = []
  englues: readonly VueDeMannequin[] = []
  aPortee: VueDeMannequin | null = null
  /** L'arme sortie, ou lui-même. */
  forme: Forme = 'normale'
  /** Son esquive, ou la dernière, et où en est son geste. */
  esquive: Readonly<Esquive> = sansEsquive()
  placeDEsquive = 1
  /** Son contre, et où en est son geste. */
  contre: Readonly<Contre> = sansContre()
  placeDuContre = 1
  /** Ce avec quoi il se couvre, et le temps depuis le dernier coup arrêté. */
  garde: Readonly<Garde> = sansGarde()
  /** Le rail d'encre qu'il trace, tant qu'il glisse dessus. */
  rail: Readonly<Rail> = sansRail()
  /** Le finisher qu'il joue : son horloge, en secondes, et le sol où il a commencé. De combien le perso y penche, en avant et à sa gauche, en radians. */
  scene: { temps: number; y: number; penche: number; roulis: number } | null = null
  /** Il court en encre, ou vole sur cet élan. */
  liquide = false
  /** Il frappe, esquive, dévie, se couvre, ou vient d'être touché. */
  seBat = false

  private avantTrait: Readonly<Trait> = this.trait
  private avantFaitDuTrait = 0
  private avantScene = 0
  private avantPlace = 0
  private avantEsquive: Readonly<Esquive> = this.esquive
  private avantPlaceDEsquive = 1
  private avantContre: Readonly<Contre> = this.contre
  private avantPlaceDuContre = 1
  private avantFrappe: Jeu['pouvoirs']['combat']['frappe'] | null = null

  /** Ce qu'il montre du coup qu'il encaisse. Null : aucun. */
  choc: ChocAVoir | null = null

  override retenir(jeu: Jeu): void {
    super.retenir(jeu)
    this.choc = jeu.mouvement === 'encaisser' ? chocAVoir(jeu.pouvoirs.encaissement, jeu.corps.vy) : null
    const { trait, combat } = jeu.pouvoirs
    this.avantTrait = trait
    this.avantFaitDuTrait = trait.fait
    this.avantScene = combat.finisher.duo?.temps ?? 0
    this.avantEsquive = combat.esquive
    this.avantPlaceDEsquive = combat.esquive.place
    this.avantContre = combat.contre
    this.avantPlaceDuContre = combat.contre.place
    this.avantFrappe = combat.frappe
    this.avantPlace = combat.frappe.place
  }

  override placer(jeu: Jeu, part: number): void {
    super.placer(jeu, part)
    const { liquide, trait, fouet, rail } = jeu.pouvoirs
    this.surUnMur ||= jeu.mouvement === 'mur d’encre'
    this.liquide = liquide
    this.seBat = EN_COMBAT.includes(jeu.mouvement)
    this.trait = trait
    this.faitDuTrait = melanger(trait === this.avantTrait ? this.avantFaitDuTrait : 0, trait.fait, part)
    this.fouet = fouet
    this.rail = rail
    this.vise = FOUET_PRIS.includes(jeu.mouvement) ? null : this.viser(jeu)
    this.suivreLeCombat(jeu, part)
  }

  private viser(jeu: Jeu): { x: number; y: number; z: number } | null {
    const quelquUn = chercherQuelquUn(jeu)
    this.reforme = quelquUn ? 1 : jeu.pouvoirs.fouetReforme
    return quelquUn ? { x: quelquUn.x, y: quelquUn.y + POITRINE, z: quelquUn.z } : chercherUnBord(jeu)
  }

  private suivreLeCombat({ corps, adversaires: { mannequins }, pouvoirs: { combat: { frappe, prise, esquive, contre, garde, formes, ondes, flaque, finisher: { duo } } } }: Jeu, part: number): void {
    this.prise = prise && this.mannequins[mannequins.indexOf(prise.cible)]!
    this.esquive = esquive
    this.placeDEsquive = melanger(esquive === this.avantEsquive ? this.avantPlaceDEsquive : 0, esquive.place, part)
    this.contre = contre
    this.placeDuContre = melanger(contre === this.avantContre ? this.avantPlaceDuContre : 0, contre.place, part)
    this.garde = garde
    this.forme = formes.actuelle
    this.ondes = ondes.enRoute.map((onde) => ({ onde, fait: melanger(onde.avant, onde.fait, part) }))
    this.flaque = flaque
    this.jets = flaque.jets.map((jet) => ({ jet, lui: this.mannequins[mannequins.indexOf(jet.lui)]! }))
    this.retenus = this.mannequins.filter((_, n) => mannequins[n]!.retenu)
    this.englues = this.mannequins.filter((_, n) => mannequins[n]!.englue)
    this.aPortee = flaque.aPortee && this.mannequins[mannequins.indexOf(flaque.aPortee)]!
    const { coup, cible, touche, distance, retenu, charge, lie } = frappe
    // Dans une scène, ses gestes commencent en chemin.
    const place = melanger(frappe === this.avantFrappe ? this.avantPlace : duo ? frappe.place : 0, frappe.place, part)
    this.scene = duo && { temps: melanger(this.avantScene, duo.temps, part), y: duo.y, penche: duo.penche, roulis: duo.roulis }
    this.frappe = {
      nom: coup.nom,
      place: lie && place < coup.touche ? melanger(DEJA_ARME * coup.touche, coup.touche, place / coup.touche) : place,
      touche,
      cible: cible ? mannequins.indexOf(cible) : -1,
      loin: cible ? Math.hypot(cible.x - corps.x, cible.y - corps.y, cible.z - corps.z) - distance : 0,
      retenu: retenu ? coup.charge!.geste : null,
      charge,
      contacts: [coup.touche, ...(coup.encore ?? []).map(({ a }) => a)],
    }
  }

  /** En encre, ses mains passent où elles veulent. */
  protected override chercherUnMur(jeu: Jeu): FaceDeMur | null {
    return jeu.pouvoirs.liquide ? null : super.chercherUnMur(jeu)
  }
}
