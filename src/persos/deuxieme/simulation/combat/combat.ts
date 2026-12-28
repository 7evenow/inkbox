import { angleCourt } from '../../../../commun/maths'
import { libre } from '../../../../simulation/adversaires/adversaires'
import type { Mannequin } from '../../../../simulation/adversaires/mannequin'
import type { Jeu } from '../jeu'
import { vaContrer } from './contre'
import { type Attaque, type Coup, leCoup, LONGUEUR, LOURDS, SEMELLE } from './coups'
import { TOUS_LES_CONTRES } from './coups-de-contre'
import { AU_SOL, LE_TRAVAILLE, VA_LE_CHERCHER } from './coups-en-l-air'
import { enHaut } from './en-l-air'
import type { Esquive } from './esquive'
import type { Garde } from './garde'
import type { GrandeEsquive } from './grande-esquive'
import type { Retour } from './saisie'
import { Jauge } from './jauge'
import type { Renvoi } from './renvoi'
import { pourFinir, selonSaPlace } from './situation'

/** Un appui un peu trop tôt compte quand même, ce temps-là, en secondes. */
const PATIENCE = 0.24
/** Le coup suivant continue l'enchaînement s'il vient avant ce temps, en secondes. */
const ENCHAINE = 0.55
const LIE = 0.05
/** Elle n'atteint pas ceux qui sont plus haut, ou plus bas que ça, en mètres. */
const [PLUS_HAUT, PLUS_BAS] = [1.6, 4]
/** Celui qui est en l'air, elle va le chercher jusque-là, et avant les autres : il compte pour plus près de tant. S'il est au-dessus d'elle de plus que ça, elle y monte d'abord. En mètres. */
const [LA_HAUT, D_ABORD, PLUS_HAUT_QU_ELLE] = [9, 2.5, 1.3]
/** Un radian d'écart avec là où il pousse compte autant que ces mètres-là. */
const DE_TRAVERS = 3
/** S'il pousse ailleurs que vers quelqu'un, elle ne va pas le chercher, sauf s'il est contre elle. En radians et en mètres. */
const [AILLEURS, CONTRE_ELLE] = [1.2, 1.6]
/** Sans rien pousser, elle garde celui qu'elle frappe. Quelqu'un à découvert passe d'abord. En mètres. */
const [LE_MEME, A_DECOUVERT] = [2.5, 1.5]

export type Place = Readonly<Record<'x' | 'y' | 'z', number>>

/** Le coup qu'elle donne. */
export interface Frappe {
  readonly coup: Coup
  /** Elle le donne de la gauche. */
  readonly aGauche: boolean
  cible: Mannequin | null
  /** Où elle va le donner : sur lui, ou là, au sol. Et la vitesse qu'elle avait en partant, en m/s. */
  readonly but: Place
  readonly elan: Place
  /** Lancée au sol, elle ne repart pas de zéro : à 1, elle garde sa vitesse jusqu'à lui ; au-dessus, elle ralentit ; en dessous, elle accélère. Null : une explosion, ou un pas, la jette sur lui. */
  readonly lance: number | null
  /** Vers où, de longueur 1. */
  dx: number
  dz: number
  /** Où en est son geste, de 0 à 1, et le temps qu'il met à toucher, en secondes. */
  place: number
  debut: number
  approche: number
  touche: boolean
  /** Combien de ses explosions sont parties, et combien de ses coups d'avant le vrai. */
  explosions: number
  avant: number
  /** Il a déjà touché le mur. */
  auMur: boolean
  /** Quand elle lui tourne autour : d'où elle est partie, en radians autour de lui, et à quelle distance. */
  readonly tour: { readonly angle: number; readonly loin: number }
  /** Le temps que tout reste arrêté sur le choc, en secondes. */
  arret: number
  /** Elle contre : le temps avant que son geste ne rencontre le coup de l'autre, en secondes. Null : c'est fait, ou elle ne contre pas. */
  attend: number | null
}

/** Où elle en est de son combat. */
export class Combat {
  frappe: Frappe | null = null
  /** L'attaque demandée, et le temps pendant lequel elle compte encore. */
  attaque: Attaque = 'poings'
  demande = 0
  /** Depuis combien de temps cette touche est gardée, en secondes. Null : elle est lâchée, ou a déjà servi à un coup lourd. */
  tenu: number | null = null
  private neuf = false
  /** Le prochain coup part de la gauche. */
  aGauche = false
  /** Le rang du prochain coup dans l'enchaînement, et lequel. */
  private rang = 0
  private numero = 0
  /** Le rang du prochain, là-haut. À zéro, elle n'y est pas encore. */
  private haut = 0
  /** Temps depuis la fin du dernier coup, et depuis le dernier qui a touché. */
  private depuis = Infinity
  depuisTouche = Infinity
  /** L'appui sur sa touche de garde arrive pile avec un coup : elle va le contrer. Sinon, elle se couvre. Et le temps depuis cet appui, en secondes. */
  contrera = false
  seCouvre = false
  private depuisLaGarde = Infinity
  /** Ses contres, du plus ancien au dernier qu'elle a fait. */
  contres: readonly Coup[] = TOUS_LES_CONTRES
  /** Sa garde. Null : elle ne se couvre pas. */
  garde: Garde | null = null
  /** Son esquive. Null : elle n'esquive pas. */
  esquive: Esquive | null = null
  /** Sa grande vrille, face à un boss. Null : elle n'en fait pas. */
  vrille: GrandeEsquive | null = null
  /** Le bras de boss qu'elle est en train de retourner. */
  retour: Retour | null = null
  /** La voiture qu'elle renvoie à un boss. */
  renvoi: Renvoi | null = null
  /** Ce qu'elle a gagné en se battant, et le coup de grâce que ça lui donne. */
  readonly jauge = new Jauge()

  demanderLaGarde(jeu: Jeu): void {
    this.contrera = vaContrer(jeu, this.depuisLaGarde)
    this.seCouvre = !this.contrera
    this.depuisLaGarde = 0
    // Un coup arrive : se couvrir passe avant celui qu'elle allait donner.
    if (jeu.adversaires.menace.attaquant) this.demande = 0
  }

  /** Ni un coup arrêté ni une esquive ne cassent son enchaînement. */
  tenirLaSuite(): void {
    this.depuis = 0
  }

  demander(attaque: Attaque): void {
    this.attaque = attaque
    this.demande = PATIENCE
    this.tenu = null
    this.neuf = true
  }

  /** À chaque image : la touche est encore enfoncée, ou ne l'est plus. */
  garder(attaque: Attaque, oui: boolean): void {
    if (attaque !== this.attaque) return
    if (!oui) this.tenu = null
    else if (this.neuf) this.tenu = 0
    this.neuf = false
  }

  /** Gardée assez longtemps : ce sera un coup lourd. */
  veutLourd({ pouvoirs: { reglages } }: Jeu): boolean {
    return this.tenu !== null && this.tenu >= reglages.combat.lourd
  }

  /** Elle sort à peine du coup d'avant : elle est déjà armée. */
  get lancee(): boolean {
    return this.depuis < LIE
  }

  oublier(): void {
    this.frappe = null
    this.demande = 0
    this.tenu = null
    this.depuis = this.depuisTouche = this.depuisLaGarde = Infinity
    this.contrera = this.seCouvre = false
    this.garde = this.esquive = this.vrille = this.renvoi = this.jauge.scene = null
    this.haut = 0
    this.recommencer()
  }

  /** L'enchaînement est perdu : le prochain coup en commence un autre. */
  recommencer(): void {
    if (this.rang > 0) this.numero++
    this.rang = 0
  }

  /** Son élan lui donne ce coup-là : il ne sera pas lourd, et l'enchaînement repart de zéro. */
  elancer(): void {
    this.tenu = null
    this.haut = 0
    this.recommencer()
  }

  avancer(dt: number): void {
    // Tant qu'il la garde, il l'attend toujours.
    if (this.tenu === null) this.demande -= dt
    else this.tenu += dt
    this.depuisTouche += dt
    this.depuisLaGarde += dt
    this.contrera = this.seCouvre = false
    this.depuis = this.frappe ? 0 : this.depuis + dt
  }

  /** Son coup lourd. Il finit l'enchaînement, et il faut relâcher la touche pour en donner un autre. En l'air, il renvoie l'autre au sol tout de suite. */
  lourd(jeu: Jeu, cible: Mannequin | null): Coup {
    this.tenu = null
    this.demande = 0
    this.haut = 0
    this.recommencer()
    return (cible && enHaut(jeu, cible) ? AU_SOL : LOURDS)[this.attaque]
  }

  /** Le coup qui suit : le joueur choisit la touche, et la situation choisit le coup. Contre une garde, un pied y passe. */
  suivant(jeu: Jeu, cible: Mannequin | null): Coup {
    const { attaque } = this
    if (this.depuis > ENCHAINE) {
      this.haut = 0
      this.recommencer()
    }
    if (cible && enHaut(jeu, cible)) return this.laHaut(jeu, cible)
    this.haut = 0
    if (attaque === 'pieds' && cible?.etat === 'couvert') return SEMELLE
    // Il ne tient plus debout, ou sa garde est ouverte : ce coup-ci le finit.
    if (cible?.sansDefense) this.rang = LONGUEUR - 1
    const { rang, numero } = this
    const finit = ++this.rang >= LONGUEUR
    if (finit) this.recommencer()
    const place = cible && (finit ? pourFinir(jeu, cible, attaque) : selonSaPlace(jeu, cible, attaque, rang === 0))
    return place ?? leCoup(numero, attaque, rang)
  }

  /** Il est en l'air : elle va le chercher, le travaille, et le renvoie au sol. À bout, il n'attend pas : ce coup-ci l'y renvoie. */
  private laHaut({ corps }: Jeu, cible: Mannequin): Coup {
    const { attaque } = this
    this.recommencer()
    if (cible.aBout || this.haut > LE_TRAVAILLE.length) {
      this.haut = 0
      return AU_SOL[attaque]
    }
    const dessous = corps.auSol || cible.y - corps.y > PLUS_HAUT_QU_ELLE
    if (this.haut === 0) this.haut = 1
    return dessous ? VA_LE_CHERCHER[attaque] : LE_TRAVAILLE[this.haut++ - 1]![attaque]
  }

  /** Celui qu'elle va frapper : le plus proche de là où il pousse. Sinon, de là où il regarde. */
  viser(jeu: Jeu, portee = jeu.pouvoirs.reglages.combat.portee): Mannequin | null {
    const { corps, ordres, adversaires } = jeu
    const pousse = ordres.force > 0.2
    const vers = pousse ? Math.atan2(ordres.x, ordres.z) : (ordres.regard ?? corps.cap)
    let choix: Mannequin | null = null
    let meilleure = Infinity
    for (const lui of adversaires.mannequins) {
      const vole = enHaut(jeu, lui)
      if (!lui.surSesPieds && !vole) continue
      const [ex, ey, ez] = [lui.x - corps.x, lui.y - corps.y, lui.z - corps.z]
      const loin = Math.hypot(ex, ez)
      if (loin > portee || ey > (vole ? LA_HAUT : PLUS_HAUT) || ey < -PLUS_BAS) continue
      const angle = Math.abs(angleCourt(Math.atan2(ex, ez) - vers))
      if (pousse && angle > AILLEURS && loin > CONTRE_ELLE) continue
      const garde = !pousse && this.depuis < ENCHAINE && lui === this.derniere
      const note = loin + angle * DE_TRAVERS - (garde ? LE_MEME : 0) - (lui.sansDefense ? A_DECOUVERT : 0) - (vole ? D_ABORD : 0)
      if (note >= meilleure || !libre(jeu, lui)) continue
      choix = lui
      meilleure = note
    }
    return choix
  }

  /** Celui qu'elle vient de frapper. */
  derniere: Mannequin | null = null
}
