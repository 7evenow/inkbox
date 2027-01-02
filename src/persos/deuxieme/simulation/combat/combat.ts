import type { Mannequin } from '../../../../simulation/adversaires/mannequin'
import type { Jeu } from '../jeu'
import { Cible } from './cible'
import { vaContrer } from './contre'
import { type Attaque, type Coup, leCoup, LONGUEUR, LOURDS, SEMELLE } from './coups'
import { type Combo, COUPS_PAR_COMBO, TRIANGLES, UPPERCUT_QUI_MONTE } from './coups-de-boxe'
import { TOUS_LES_CONTRES } from './coups-de-contre'
import { AU_SOL, LE_TRAVAILLE, VA_LE_CHERCHER } from './coups-en-l-air'
import { Arbre, type Chemin, depuisLeSol, REPOUSSE, REPOUSSE_LOIN } from './coups-en-vol'
import { enHaut } from './en-l-air'
import type { Emporte } from './emporter'
import type { Esquive } from './esquive'
import type { Garde } from './garde'
import type { GrandeEsquive } from './grande-esquive'
import type { Retour } from './saisie'
import { Jauge } from './jauge'
import { Melange } from './melange'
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
/** Quelqu'un à découvert compte pour plus près de tant, en mètres. */
const A_DECOUVERT = 1.5
/** Son combo est lancé : elle a touché quelqu'un il y a moins de tant, en secondes. */
const LANCEE = 1
/** Là-haut, Triangle se donne tout contre lui, jusqu'à cette distance, en mètres. Plus loin, c'est un tir. */
const TOUT_CONTRE = 2.6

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
  private readonly melange = new Melange()
  /** Celui de ses combos qu'elle donne. */
  private combo: Combo | null = null
  /** Le rang du prochain, là-haut. À zéro, elle n'y est pas encore. */
  private haut = 0
  /** Ses quatre coups là-haut, et ce qui les choisit. */
  private readonly arbre = new Arbre()
  private chemin: Chemin | null = null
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
  /** Elle l'emmène au sol avec elle. Null : elle ne tient personne. */
  emporte: Emporte | null = null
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

  demander(attaque: Attaque, surLui = false): void {
    this.attaque = attaque
    this.surLui = surLui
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
    return !this.conclut && !this.surLui && this.tenu !== null && this.tenu >= reglages.combat.lourd
  }

  /** Triangle, tout contre lui là-haut. */
  surLui = false

  /** Elle est là-haut avec lui, ou vient de l'y toucher, et il est encore contre elle : Triangle est pour lui, et non un tir. */
  contreLui(jeu: Jeu): Mannequin | null {
    const lui = this.cible.actuelle
    const { corps, pouvoirs: { reglages } } = jeu
    if (!lui || reglages.combat.boxe <= 0 || (lui.envol === 0 && corps.auSol) || lui.estUnBoss || !enHaut(jeu, lui)) return null
    return Math.hypot(lui.x - corps.x, lui.y - corps.y, lui.z - corps.z) <= TOUT_CONTRE ? lui : null
  }

  /** Triangle au milieu d'un de ses combos : il le conclut. */
  private get conclut(): boolean {
    return this.attaque === 'pieds' && this.enCombo
  }

  /** Elle est au milieu d'un de ses combos au sol. */
  get enCombo(): boolean {
    return this.combo !== null && this.rang > 0 && this.depuis <= ENCHAINE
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
    this.garde = this.esquive = this.vrille = this.renvoi = this.jauge.scene = this.emporte = null
    this.surLui = false
    this.haut = 0
    this.cible.oublier()
    this.recommencer()
  }

  /** L'enchaînement est perdu : le prochain coup en commence un autre. */
  recommencer(): void {
    if (this.rang > 0) this.numero++
    this.rang = 0
    this.combo = null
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
    this.cible.avancer(dt)
    this.depuisLaGarde += dt
    this.contrera = this.seCouvre = false
    this.depuis = this.frappe ? 0 : this.depuis + dt
  }

  /** Son coup lourd. Il finit l'enchaînement, et il faut relâcher la touche pour en donner un autre. En l'air, il renvoie l'autre au sol tout de suite. */
  lourd(jeu: Jeu, cible: Mannequin | null): Coup {
    this.tenu = null
    this.demande = 0
    this.recommencer()
    const vole = cible !== null && enHaut(jeu, cible)
    if (vole && this.boxe(jeu)) return this.ecraser()
    this.haut = 0
    if (this.boxe(jeu)) return UPPERCUT_QUI_MONTE
    return (vole ? AU_SOL : LOURDS)[this.attaque]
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
    if (this.conclut) {
      jeu.pouvoirs.tirs.compterLeCoup()
      return this.conclure()
    }
    if (attaque === 'pieds' && cible?.etat === 'couvert') return SEMELLE
    if (this.boxe(jeu)) return this.boxer(jeu, cible)
    // Il ne tient plus debout, ou sa garde est ouverte : ce coup-ci le finit.
    if (cible?.sansDefense) this.rang = LONGUEUR - 1
    const { rang, numero } = this
    const finit = ++this.rang >= LONGUEUR
    if (finit) this.recommencer()
    const place = cible && (finit ? pourFinir(jeu, cible, attaque) : selonSaPlace(jeu, cible, attaque, rang === 0))
    return place ?? leCoup(numero, attaque, rang)
  }

  /** Carré donne ses nouveaux coups. */
  private boxe({ pouvoirs: { reglages } }: Jeu): boolean {
    return this.attaque === 'poings' && reglages.combat.boxe > 0
  }

  /** Son nouveau combat : un de ses combos, du premier au dernier coup. */
  private boxer(jeu: Jeu, cible: Mannequin | null): Coup {
    if (this.rang === 0 || !this.combo) this.combo = this.melange.tirer(jeu.pouvoirs.reglages.combat.lequel)
    if (cible?.sansDefense || this.rang >= COUPS_PAR_COMBO) this.rang = COUPS_PAR_COMBO - 1
    const choisi = this.combo.coups[this.rang]!
    if (++this.rang >= COUPS_PAR_COMBO) this.recommencer()
    return choisi
  }

  /** Selon combien de coups elle a déjà donnés. */
  private conclure(): Coup {
    const choisi = TRIANGLES[this.rang - 1]!
    this.tenu = null
    this.recommencer()
    return choisi
  }

  /** Il est en l'air : elle va le chercher, le travaille, et le renvoie au sol. À bout, il n'attend pas : ce coup-ci l'y renvoie. */
  private laHaut(jeu: Jeu, cible: Mannequin): Coup {
    const { corps } = jeu
    const { attaque } = this
    this.recommencer()
    if (this.surLui) return cible.aBout || cible.envol >= COUPS_PAR_COMBO - 1 ? REPOUSSE_LOIN : REPOUSSE
    if (this.boxe(jeu)) {
      // Ses coups là-haut se comptent sur lui : le repousser et le rejoindre ne remet rien à zéro.
      this.haut = cible.envol
      const chemin = this.sonChemin()
      if (cible.aBout || this.haut >= chemin.length - 1) return this.ecraser()
      const choisi = chemin[this.haut]!
      return corps.auSol ? depuisLeSol(choisi) : choisi
    }
    if (cible.aBout || this.haut > LE_TRAVAILLE.length) {
      this.haut = 0
      return AU_SOL[attaque]
    }
    const dessous = corps.auSol || cible.y - corps.y > PLUS_HAUT_QU_ELLE
    if (this.haut === 0) this.haut = 1
    return dessous ? VA_LE_CHERCHER[attaque] : LE_TRAVAILLE[this.haut++ - 1]![attaque]
  }

  /** Ses quatre coups là-haut, choisis quand elle commence. */
  private sonChemin(): Chemin {
    if (this.haut === 0 || !this.chemin) this.chemin = this.arbre.tirer()
    return this.chemin
  }

  /** Le dernier de son chemin : il l'écrase au sol. */
  private ecraser(): Coup {
    const dernier = this.sonChemin().at(-1)!
    this.haut = 0
    this.chemin = null
    return dernier
  }

  /** Celui qu'elle va frapper, parmi ceux qu'elle peut atteindre : voir `Cible`. Une fois son combo lancé, elle va plus loin. `auSol` : seulement ceux qui sont sur leurs pieds. */
  viser(jeu: Jeu, portee = this.portee(jeu), auSol = false): Mannequin | null {
    return this.cible.choisir(jeu, {
      ...{ deTravers: DE_TRAVERS, vers: AILLEURS, regard: Infinity, contre: CONTRE_ELLE, ailleurs: 'personne', garde: Infinity },
      convient: (lui, loin, haut) => {
        const vole = enHaut(jeu, lui)
        return (lui.surSesPieds || (vole && !auSol)) && loin <= portee && haut <= (vole ? LA_HAUT : PLUS_HAUT) && haut >= -PLUS_BAS
      },
      avantage: (lui) => (lui.sansDefense ? A_DECOUVERT : 0) + (enHaut(jeu, lui) ? D_ABORD : 0),
    })
  }

  private portee({ pouvoirs: { reglages } }: Jeu): number {
    const { portee, porteeLancee } = reglages.combat
    return this.depuisTouche < LANCEE ? Math.max(portee, porteeLancee) : portee
  }

  /** Celui dont elle s'occupe : Carré, Triangle et R1 ont le même. */
  readonly cible = new Cible()
}
