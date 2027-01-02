/**
 * L'arbre de ses sauts : neuf animations suffisent aux quatre sauts, à toutes les hauteurs et des deux pieds.
 * Il choisit la pose du corps entier d'après ce que fait le jeu ; le miroir, le calque de la charge et les mouvements de la chute
 * sont calculés par-dessus (`animations.ts`, `gestes.ts`, `corps-en-l-air.ts`). La hauteur vient du jeu.
 */
import { cote } from '../../../affichage/animations'
import { borner, melanger, palier } from '../../../commun/maths'
import type { Evenement } from '../simulation/evenements'
import { SUPER } from '../simulation/super-saut'
import type { VueDuDeuxieme } from './vue'

const IPS = 60
/** Au-dessus de cette vitesse, c'est un saut couru, en m/s. */
const COURU = 3
/** Sa charge se voit à partir d'ici : en dessous, c'est un appui bref. */
const VISIBLE = 0.15
/** Sous cette vitesse verticale, elle a passé le sommet et tombe, en m/s. */
const TOMBE = -2.3
/** Tombée d'un bord sans avoir sauté : en dessous de ce temps avant le sol, en secondes, ce n'est qu'une marche. */
const UNE_MARCHE = 0.3
/** Elle cherche le sol avec ses jambes ce temps-là avant de le toucher, en secondes. */
const CHERCHE_LE_SOL = 0.14

export const CHARGE = { entree: 'Charge place', tenue: 'Charge place tenue' } as const
const [DEPART, DEPART_COURU, EXPLOSION, SOMMET, CHUTE, RECEPTION, RECEPTION_COURUE] = ['Saut place depart', 'Saut elan depart', 'Charge place explosion', 'Saut place sommet', 'Saut place chute', 'Saut place reception', 'Saut elan reception'] as const
/** Celles qui partent d'un pied ou de l'autre : le jeu calcule leur miroir. */
const D_UN_PIED = [DEPART_COURU, SOMMET, CHUTE, RECEPTION_COURUE]
/** Le saut court sur place fait selon le protocole de Théo : ses quatre morceaux. */
const [G_DEPART, G_SOMMET, G_CHUTE, G_RECEPTION] = ['Saut guide depart', 'Saut guide sommet', 'Saut guide chute', 'Saut guide reception'] as const
/** Le saut couru fait selon le même protocole, depuis sa course : il part d'un pied ou de l'autre. */
const [C_DEPART, C_SOMMET, C_CHUTE, C_RECEPTION] = ['Saut guide course depart', 'Saut guide course sommet', 'Saut guide course chute', 'Saut guide course reception'] as const
const DU_GUIDE = [C_DEPART, C_SOMMET, C_CHUTE, C_RECEPTION]
export const GESTES_DE_SAUT: readonly string[] = [CHARGE.entree, CHARGE.tenue, DEPART, EXPLOSION, RECEPTION, ...D_UN_PIED, ...D_UN_PIED.map((nom) => cote(nom, true)), G_DEPART, G_SOMMET, G_CHUTE, G_RECEPTION, ...DU_GUIDE, ...DU_GUIDE.map((nom) => cote(nom, true))]

/** Son appel sur place, en images de son geste de départ : au plus bas, puis l'image où ses pointes quittent le sol. Il se joue à sa vitesse, en entier. */
const [AU_PLUS_BAS, DECOLLE] = [15, 20]
/** La charge prend la suite d'un appel depuis le bas : son entrée commence là où elle est aussi pliée, en secondes, et s'y fond en ce temps-là. */
const [CHARGE_DEJA_PLIEE, PASSE_A_LA_CHARGE] = [0.2, 0.12]
/** Son appel remplace ce qu'elle faisait en ce temps-là, et l'amorti d'un saut qu'elle enchaîne. En secondes. */
const [PREND_SON_APPEL, ENCHAINE_SON_APPEL] = [0.03, 0.08]

/** Où ces gestes quittent le sol, en images, et à quelle allure ils se jouent alors : l'appui d'avant ne se joue pas, le saut répond tout de suite. */
const ENVOL = { [DEPART]: [22, 1.45], [DEPART_COURU]: [10, 1], [EXPLOSION]: [1, 1], [G_DEPART]: [DECOLLE, 1], [C_DEPART]: [10, 1] } as const
/** La chute entre dans sa boucle à cette image, qui en dure tant. */
const [BOUCLE, TOUR] = [7, 30]
/** En courant, sa course la reprend à cette image de la réception. Puis où en est alors sa course, de 0 à 1 : à l'endroit, et en miroir. */
const REPART = 16
const REPRISE = [0.2, 0.7] as const
/** La réception du guide finit sur l'image 34 des 37 de sa course ; en miroir, une demi-foulée plus loin. */
const REPRISE_DU_GUIDE = [34 / 37, 15.5 / 37] as const

/** Le pied qui pousse est celui que la course a devant elle. */
const autrePied = (phase: number): boolean => phase >= 0.25 && phase < 0.75

/** Sans un vrai pas depuis sa réception, elle repart de l'autre jambe. Un pas se compte à partir de ce temps-là, en secondes. */
const UN_PAS = 0.1

/** Un départ répond d'un coup. Enchaîné, ses jambes et ses bras doivent d'abord se croiser : il leur en faut un peu plus. Et une réception prolonge ce que ses jambes cherchaient déjà. En secondes. */
const [D_UN_COUP, SE_CROISE, SE_POSE] = [0.07, 0.15, 0.13]
/** Parti de sa course : ses jambes décollent aussitôt avec le jeu, ses bras prennent ce temps-là pour changer. */
const SANS_A_COUP = 0.12
/** Son super saut part de n'importe quel moment de sa course : ses jambes ont ce temps-là pour se rejoindre, en secondes. */
const EXPLOSE_EN_COURANT = 0.12
/** Son départ laisse la main au calcul entre ces deux temps, et celui d'une explosion entre ceux-ci, en secondes. */
const LACHE_SON_DEPART = [0.03, 0.14] as const
const LACHE_L_EXPLOSION = [0.08, 0.28] as const
/** Son saut couru est dessiné pour retomber à la hauteur d'où il part. Plus bas, sa chute dure : le calcul la prend entre ces deux parts de sa vitesse de départ. */
const TOMBE_PLUS_BAS = [1.3, 2.1] as const
/** Une grande chute se paie : entre ces deux parts du choc d'un saut ordinaire, elle se relève de plus en plus lentement, jusqu'à tant de fois plus. Elle touche toujours aussi vite : rien ne ralentit avant ces deux moments de sa réception, en secondes. */
const [CHOC, PLUS_LENTE, EN_BAS] = [[1.35, 4], 2.6, [0.06, 0.11]] as const

interface Saut {
  etape: 'impulsion' | 'air' | 'sol'
  geste: keyof typeof ENVOL
  miroir: boolean
  couru: boolean
  /** Le temps que met son départ à remplacer ce qu'elle faisait, en secondes. */
  fondu: number
  /** Le temps passé dans cette étape, en secondes. */
  t: number
  /** En l'air : la vitesse verticale au début, où en est le passage du sommet, de 0 à 1, et depuis combien de temps elle tombe. */
  vy: number
  passe: number
  tombe: number
  /** Sa vitesse en quittant le sol, en m/s. */
  depart: number
  /** Sa réception : le choc, en parts de celui d'un saut ordinaire, et où elle en est du geste, en secondes. */
  choc?: number
  joue?: number
  /** L'image de son départ à laquelle elle en est. */
  image?: number
  /** Elle n'a pas sauté : le sol a fini sous elle. */
  tombee?: true
}

export interface Image {
  readonly nom: string
  /** De 0 à 1. */
  readonly place: number
  /** Le temps que met ce geste à remplacer le précédent, en secondes. */
  readonly fondu: number
  /** Un geste qui prend déjà une part de la pose. */
  readonly vers?: { readonly nom: string; readonly part: number }
}

export class ArbreDeSaut {
  private saut: Saut | null = null
  private reprise: number | null = null
  /** Entre son départ et sa réception, sa pose est calculée : voir `saut-calcule.ts`. Et à quel point, de 0 à 1, à cette image. */
  calcule = false
  calcul = 0
  /** À quelle vitesse retombe un saut ordinaire, en m/s. Et à quel point une grande chute la ralentit : 1, comme écrit ici. */
  ordinaire = 5
  releve = 1
  /** Son saut couru ordinaire garde son sommet et sa chute dessinés : sa grande foulée, les bras ouverts. */
  get dessine(): boolean {
    return this.saut !== null && this.saut.geste === C_DEPART && !this.saut.tombee
  }
  /** La jambe que son départ a lancée devant : vrai, la gauche. Null : elle est tombée sans sauter. */
  get devant(): boolean | null {
    return this.saut && !this.saut.tombee ? this.saut.geste !== C_DEPART || this.saut.miroir : null
  }
  /** Elle prenait son appel à l'image d'avant. */
  private enAppel = false
  /** Sa charge a pris la suite d'un appel. */
  private depuisLAppel = false
  /** Depuis combien de temps elle charge, en secondes. Null : elle ne charge pas. */
  private charge: number | null = null

  /** Son dernier saut couru partait en miroir, et depuis combien de temps elle a fini de s'en recevoir, en secondes. */
  private dernier = false
  private depuis = Infinity

  /** `duree` : celle d'un geste, en secondes. */
  constructor(private readonly duree: (nom: string) => number) {}

  get actif(): boolean {
    return this.saut !== null
  }

  /** Elle est en l'air, et rien d'autre que son saut ou sa chute ne la porte. */
  get enLAir(): boolean {
    return this.saut !== null && this.saut.etape !== 'sol'
  }

  /** Le geste de sa charge et où il en est, que ce soit pour tout son corps ou pour le haut seulement. */
  get chargeMontree(): { readonly nom: string; readonly place: number } | null {
    if (this.charge === null) return null
    const entree = this.duree(CHARGE.entree)
    if (this.charge < entree) return { nom: CHARGE.entree, place: this.charge / entree }
    return { nom: CHARGE.tenue, place: ((this.charge - entree) / this.duree(CHARGE.tenue)) % 1 }
  }

  oublier(): void {
    this.calcul = 0
    this.saut = this.reprise = this.charge = null
    this.enAppel = this.depuisLAppel = false
  }

  /** `phase` : où en était sa course, de 0 à 1. `gaucheDevant` : le pied gauche est devant dans la pose affichée. */
  signal(evenement: Evenement, vue: VueDuDeuxieme, phase: number, gaucheDevant: boolean): void {
    const { nom } = evenement
    if (nom === 'saut') {
      // Une direction coupe son appel : elle part en saut en course.
      const couru = vue.vitesse >= COURU || (this.enAppel && vue.force > 0)
      this.enAppel = false
      const enchaine = this.saut?.etape === 'sol' ? this.saut.couru : this.saut === null && this.depuis < UN_PAS
      const miroir = couru && (enchaine ? !this.dernier : autrePied(phase))
      if (couru) this.dernier = miroir
      this.depuis = Infinity
      this.charge = null
      this.saut = { etape: 'impulsion', geste: evenement.genre === 'super' ? EXPLOSION : couru ? C_DEPART : G_DEPART, miroir, couru, fondu: enchaine && couru ? SE_CROISE : couru ? (evenement.genre === 'super' ? EXPLOSE_EN_COURANT : SANS_A_COUP) : D_UN_COUP, t: 0, vy: vue.vy, depart: Math.max(1, vue.vy), passe: 0, tombe: 0 }
    } else if (nom === 'reception') {
      if (!this.enLAir) return
      // Sa réception vient de son élan à l'arrivée, pas de la façon dont elle a sauté. Et du pied qu'elle a devant elle.
      if (evenement.amortie) this.saut = null
      else this.saut = { ...this.saut!, etape: 'sol', couru: vue.vitesse >= COURU, miroir: gaucheDevant, t: 0, choc: evenement.choc / this.ordinaire, joue: 0 }
    } else if (nom === 'second saut' || nom === 'rebond' || nom === 'lancer' || nom === 'retour') this.oublier()
    else if (nom === 'explosion' && evenement.genre !== 'super saut' && evenement.genre !== 'jet') this.oublier()
  }

  /** La course à reprendre, si un saut vient de finir. */
  finir(): number | null {
    const { reprise } = this
    this.reprise = null
    return reprise
  }

  /** Ce que fait tout son corps, ou rien : ses autres gestes ont alors la main. */
  jouer(vue: VueDuDeuxieme, dt: number, gaucheDevant: boolean): Image | null {
    this.depuis += dt
    this.calcul = 0
    // Un saut sur place se prépare : la touche pressée, à l'arrêt. Lâchée, une direction le fait partir en courant.
    const appel = vue.auSol && vue.vitesse < COURU && vue.appel !== null && (vue.force === 0 || vue.appel.lache === 0) ? vue.appel : null
    // Gardée, la charge prend la suite quand elle est au plus bas.
    // Lâchée avec de quoi faire un super saut, sa charge déjà montrée reste jusqu'au départ : elle ne se relève pas pour replier.
    const elan = appel !== null && (appel.lache > 0 ? this.charge === null || vue.arme <= SUPER : appel.depuis * IPS < AU_PLUS_BAS)
    if (vue.auSol && vue.arme > VISIBLE && !elan) {
      if (this.charge === null) this.depuisLAppel = this.enAppel
      this.charge = this.charge === null ? (this.depuisLAppel ? CHARGE_DEJA_PLIEE : 0) + dt : this.charge + dt
    } else this.charge = null
    if (this.charge !== null) {
      this.saut = null
      this.enAppel = false
      // En route, ses jambes restent à sa course : seul le haut de son corps se charge, par-dessus.
      return vue.mouvement === 'accroupi' ? { ...this.chargeMontree!, fondu: this.depuisLAppel ? PASSE_A_LA_CHARGE : 0.16 } : null
    }
    if (!this.saut && !vue.auSol && (vue.mouvement === 'chute' || (this.calcule && vue.mouvement === 'envol')) && (this.calcule || vue.vy < 0) && vue.retombeDans > UNE_MARCHE) this.saut = { etape: 'air', geste: vue.vitesse >= COURU ? C_DEPART : G_DEPART, miroir: gaucheDevant, couru: vue.vitesse >= COURU, fondu: D_UN_COUP, t: 0, vy: 1, depart: 1, passe: 0, tombe: 0, tombee: true }
    const { saut } = this
    // Son appel, avant que la charge se voie. Il coupe une réception : deux sauts s'enchaînent sans repasser par le repos.
    if (appel !== null && (!saut || saut.etape === 'sol')) {
      const enchaine = saut !== null
      this.saut = null
      this.enAppel = true
      return this.image(G_DEPART, Math.min(appel.depuis * IPS, appel.lache > 0 ? DECOLLE : AU_PLUS_BAS), enchaine ? ENCHAINE_SON_APPEL : PREND_SON_APPEL)
    }
    this.enAppel = false
    if (!saut) return null
    saut.t += dt
    if (saut.etape === 'sol') {
      const joue = saut.joue ?? 0
      const lente = saut.couru ? 0 : palier(...CHOC, saut.choc ?? 1) * this.releve
      saut.joue = joue + dt * melanger(1, 1 / (1 + PLUS_LENTE * lente), palier(...EN_BAS, joue))
      return this.atterrir(saut, vue)
    }
    const image = this.voler(saut, vue, dt)
    const part = palier(CHERCHE_LE_SOL, 0.02, vue.avantLeSol)
    if (vue.vy >= 0 || part <= 0) return image
    this.calcul *= 1 - part
    // La réception commence avant le contact : ses jambes vont chercher le sol.
    return { ...image, vers: { nom: vue.vitesse >= COURU ? cote(this.duGuide(saut) ? C_RECEPTION : RECEPTION_COURUE, gaucheDevant) : this.calcule || saut.geste === G_DEPART ? G_RECEPTION : RECEPTION, part } }
  }

  /** L'image `image` du geste, ou la dernière s'il est plus court. */
  private image(nom: string, image: number, fondu: number): Image {
    return { nom, place: borner(image / IPS / this.duree(nom), 0, 0.999), fondu }
  }

  /** Ses réceptions du guide suivent des bras bas, comme ceux du calcul. Les autres les attendent levés. */
  private duGuide({ geste }: Saut): boolean {
    return this.calcule || geste !== EXPLOSION
  }

  private voler(saut: Saut, vue: VueDuDeuxieme, dt: number): Image {
    if (this.calcule && this.dessine) this.calcul = palier(saut.depart * TOMBE_PLUS_BAS[0], saut.depart * TOMBE_PLUS_BAS[1], -vue.vy)
    else if (this.calcule) this.calcul = saut.etape === 'impulsion' ? (saut.geste === EXPLOSION ? palier(...LACHE_L_EXPLOSION, saut.t) : palier(...LACHE_SON_DEPART, saut.t)) : 1
    if (saut.etape === 'impulsion') {
      const [envol, allure] = ENVOL[saut.geste]
      const image = envol + saut.t * IPS * allure
      saut.image = image
      // Finie, elle ne tient pas sa dernière pose : la suite l'emporte.
      if (vue.vy > -TOMBE && image < this.duree(saut.geste) * IPS) return this.image(saut.geste === C_DEPART ? cote(saut.geste, saut.miroir) : saut.geste, image, saut.fondu)
      Object.assign(saut, { etape: 'air', t: 0, vy: Math.max(1, vue.vy) })
    }
    // Calculée, il ne lui faut plus qu'une image fixe dessous : ses doigts et ses habits en viennent.
    // Après un saut, c'est son départ, qui finit sans être vu : rien ne saute de l'une à l'autre.
    if (this.calcule && !this.dessine) {
      if (saut.tombee) return this.image(G_DEPART, DECOLLE, 0.18)
      saut.image = (saut.image ?? ENVOL[saut.geste][0]) + dt * IPS * ENVOL[saut.geste][1]
      return this.image(saut.geste === C_DEPART ? cote(saut.geste, saut.miroir) : saut.geste, saut.image, saut.fondu)
    }
    // Du moment où l'impulsion la lâche jusqu'à sa chute, elle avance avec sa vitesse : jamais figée, jamais en arrière.
    saut.passe = Math.max(saut.passe, palier(saut.vy, TOMBE, vue.vy))
    const mien = saut.geste === G_DEPART
    const court = saut.geste === C_DEPART
    if (saut.passe < 1) return { nom: mien ? G_SOMMET : cote(court ? C_SOMMET : SOMMET, saut.miroir), place: saut.passe, fondu: 0.18 }
    saut.tombe += dt
    const image = saut.tombe * IPS
    return this.image(mien ? G_CHUTE : cote(court ? C_CHUTE : CHUTE, saut.miroir), image <= BOUCLE + TOUR ? image : BOUCLE + ((image - BOUCLE) % TOUR), 0.1)
  }

  private atterrir(saut: Saut, vue: VueDuDeuxieme): Image | null {
    const nom = saut.couru ? cote(this.duGuide(saut) ? C_RECEPTION : RECEPTION_COURUE, saut.miroir) : this.calcule || saut.geste === G_DEPART ? G_RECEPTION : RECEPTION
    // Repartir coupe une réception sur place aussitôt, et une courue un peu avant sa fin.
    const coupee = vue.force > 0 && saut.t > (saut.couru ? REPART / IPS : 0.1)
    if (coupee || saut.joue! >= this.duree(nom) || !vue.auSol) {
      if (saut.couru) {
        this.reprise = (this.duGuide(saut) ? REPRISE_DU_GUIDE : REPRISE)[saut.miroir ? 1 : 0]
        this.depuis = 0
      }
      this.saut = null
      return null
    }
    return this.image(nom, saut.joue! * IPS, SE_POSE)
  }
}
