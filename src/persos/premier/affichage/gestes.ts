import { Appuis } from '../../../affichage/appuis'
import { Pivot } from '../../../affichage/pivot'
import { type Vivacite, Vivant } from '../../../affichage/vivant'
import * as THREE from 'three'
import { FonduDesChocs, GESTES_DE_CHOC } from '../../../affichage/encaisses'
import { Calque, cote } from '../../../affichage/animations'
import { ETIREMENT, Gestes, SAUTS } from '../../../affichage/gestes'
import type { Perso } from '../../../affichage/perso'
import { lisser, melanger, palier } from '../../../commun/maths'
import type { Reglages } from '../../../reglages'
import { RETENU } from '../simulation/combat/combat'
import { COUPS, type NomDeCoup } from '../simulation/combat/coups'
import { TOUS_AU_FOUET } from '../simulation/combat/coups-au-fouet'
import { TOUS_ELANCES } from '../simulation/combat/coups-elances'
import { TOUS_DE_LA_FLAQUE } from '../simulation/combat/coups-flaque'
import { TOUS_A_LA_LAME, TOUS_AUX_TENTACULES } from '../simulation/combat/coups-formes'
import { CHARGES } from '../simulation/combat/coups-lourds'
import type { GenreDEsquive } from '../simulation/combat/esquive'
import { SCENES } from '../simulation/combat/finisher'
import type { Forme } from '../simulation/combat/formes'
import { TOUTES_LES_RIPOSTES } from '../simulation/combat/ripostes'
import type { Evenement } from '../simulation/evenements'
import { Epaules } from './epaules'
import { AU_FOUET, ParkourDuPremier } from './gestes-parkour'
import { Posture } from './posture'
import type { VueDuPremier } from './vue'

/** Dans l'animation du dash : le moment où il est à plat. Et le temps qu'il met à se redresser en sortant, en secondes. */
const DASH = { plat: 0.5, duree: 0.24 }
/** La course d'encre : ses jambes vont plus vite. */
const EN_ENCRE = { nom: 'Course encre', cadence: 1.45 }
/** Sur son rail d'encre, il se tient de profil comme sur une planche, une main tendue vers l'encre, et se penche dans les virages. */
const SUR_LE_RAIL = 'Rail'
/** Il plane couché en avant, un genou ramené, les bras en arrière : ses mains poussent l'encre. */
const EN_PLANANT = 'Planer'
/** Il change de geste de combat d'un coup, mais son corps garde son élan : le temps de s'y fondre, puis de se remettre à courir, en secondes. Le coude part déjà retourné, sans fondu. */
const [FONDU_DE_COUP, RETOUR_AU_CALME, SANS_FONDU] = [0.1, 0.2, 0]
/** Il se jette vers sa cible, puis se redresse pour frapper : ce fondu-là, en secondes. */
const SE_REDRESSE = 0.045
/** Ses esquives, l'ordinaire et la parfaite : l'animation part à sa gauche. Et le geste quand un coup le touche. */
const ESQUIVES: Record<GenreDEsquive, readonly [string, string]> = {
  cote: ['Esquive', 'Parfaite'],
  arriere: ['Esquive arriere', 'Parfaite arriere'],
  avant: ['Esquive avant', 'Parfaite avant'],
}
const quelleEsquive = ({ genre, miroir, parfaite }: VueDuPremier['esquive']): string => cote(ESQUIVES[genre][parfaite ? 1 : 0], miroir)
/** Il dévie un coup, avec ce qu'il a en main : à chaque riposte sa façon de l'armer. */
const CONTRES: Partial<Record<NomDeCoup, string>> = {
  'Riposte coude': 'Contre poing',
  'Riposte paumes': 'Contre poing voltige',
  'Riposte helice': 'Contre poing helices',
  'Riposte epaule': 'Contre lame',
  'Riposte croissant': 'Contre lame lune',
  'Riposte cercle': 'Contre lame iai',
  'Riposte belier': 'Contre tentacules',
  'Riposte arrache': 'Contre tentacules etau',
  'Riposte ras': 'Contre tentacules corolle',
}
/** Il se couvre, puis arrête un coup, en ce temps-là, en secondes. */
const GARDES: Readonly<Record<Forme, readonly [tient: string, bloque: string]>> = {
  normale: ['Garde haute poing', 'Bloque poing'],
  lame: ['Garde haute lame', 'Bloque lame'],
  tentacules: ['Garde haute tentacules', 'Bloque tentacules'],
}
const BLOQUE = 0.36
/** Tous ses gestes dans les scènes de finisher. */
const EN_SCENE = Object.values(SCENES).flat().flatMap(({ elan, moi }) => [elan.geste, ...moi.gestes].map(([, nom]) => nom))
/** Il lui reste ce chemin jusqu'à sa cible : il se jette d'abord vers elle à plat, comme pour un dash. En mètres. Sauf si ce coup est déjà un bond. */
const [PRES, LOIN] = [1.5, 3.5]
const BONDS: readonly string[] = ['Lame guillotine', 'Fronde', ...TOUS_ELANCES.map(({ nom }) => nom)]
/** Ce que fait son corps dans chaque forme : quand elle pousse, à l'arrêt, puis en courant, où seuls ses bras changent. */
const FORMES: Partial<Record<Forme, { pousse: string; garde: string; enCourse: string; bras: readonly ('G' | 'D')[] }>> = {
  lame: { pousse: 'Lame pousse', garde: 'Garde lame', enCourse: 'Lame en course', bras: ['D'] },
  tentacules: { pousse: 'Tentacules poussent', garde: 'Garde tentacules', enCourse: 'Tentacules en course', bras: ['G', 'D'] },
}
/** Les os d'un bras, de l'épaule au bout des doigts. */
const BRAS = /^(epaule|bras|deltoide|avantbras|main|doigts|bouts|pouce)(?=[GD]$)/
/** Ses bras prennent cette pose, puis la quittent, à cette vivacité. */
const CHANGE_DE_BRAS = 14
/** Après un coup, à l'arrêt, il reste en garde ce temps-là, puis se détend. En secondes. */
const [EN_GARDE, SE_DETEND] = [1.8, 2.5]
/** Couché par une scène de finisher, il se redresse à cette vivacité. */
const SE_RELEVE = 16

/** Ce que la vitesse et le poids font à son corps : voir `vivant.ts`. Il est plus tendu, plus discret. */
const VIVACITE: Vivacite = { vitesse: 0.8, amorti: 1, souffle: 0.8, tete: 1, regard: 1 }

/** Toutes ses animations, en plus de celles de la base. */
const LES_SIENNES = [
  'Dash', 'Garde',
  ...[...COUPS, ...TOUS_A_LA_LAME, ...TOUS_AUX_TENTACULES, ...TOUTES_LES_RIPOSTES, ...TOUS_AU_FOUET, ...TOUS_ELANCES, ...TOUS_DE_LA_FLAQUE].map(({ nom }) => nom),
  ...EN_SCENE, ...CHARGES,
  ...Object.values(FORMES).flatMap(({ pousse, garde }) => [pousse, garde]),
  ...Object.values(ESQUIVES).flat().flatMap((nom) => [nom, cote(nom, true)]),
  ...Object.values(CONTRES), ...Object.values(GARDES).flat(),
  ...GESTES_DE_CHOC, EN_PLANANT, EN_ENCRE.nom, SUR_LE_RAIL, cote(SUR_LE_RAIL, true),
  ...AU_FOUET,
]

/** Il bouge comme tout le monde, et il a ses propres gestes : ses pouvoirs, ses coups, ses esquives, et ce que ses armes font à son corps. */
export class GestesDuPremier extends Gestes {
  private readonly posture = new Posture()
  /** Ce que la vitesse, le poids, le terrain et les autres font à son corps, comme chez tous. Jamais pendant qu'il se bat ou qu'il est en encre. */
  private readonly vivant: Vivant
  private readonly appuis: Appuis
  private readonly pivote = new Pivot()
  private pivot = 0
  private aLui = false
  private dt = 0
  private reglages: Reglages | null = null
  private readonly epaules: Epaules
  /** Ses bras en courant, dans chaque forme : leur animation, où elle en est, et sa part. */
  private readonly calques: { forme: string; bras: readonly ('G' | 'D')[]; calque: Calque; place: number; part: number }[]
  /** Sa forme pousse, à l'arrêt : l'animation, et où elle en est. */
  private pousse: { nom: string; place: number } | null = null
  private occupees = false
  private geste = { nom: 'Repos', place: 0 }
  /** Temps depuis la sortie d'un dash. */
  private readonly chocs = new FonduDesChocs()
  private depuisDash = Infinity
  /** Temps depuis son dernier coup, et s'il vient d'en lancer un autre. */
  private depuisCoup = Infinity
  private nouveauCoup = false
  private avantMouvement = ''
  /** Le pied droit devant, sur le rail : il change à chaque fois. */
  private droitier = false
  /** Le côté où sa tête part quand un coup le touche : il change à chaque fois. */
  /** De combien il s'enfonce dans la flaque de ses jambes, en mètres, et de 0 à 1 à quel point elles manquent. */
  private enfonce = 0
  private brisees = 0
  /** De combien une scène le couche. */
  private readonly couche = new THREE.Euler()

  constructor(perso: Perso) {
    super(perso, LES_SIENNES, ParkourDuPremier, { justes: true })
    this.vivant = new Vivant(perso, VIVACITE, this.temoins)
    this.appuis = new Appuis(perso)
    this.calques = Object.entries(FORMES).map(([forme, { enCourse, bras }]) => ({ forme, bras, calque: new Calque(perso, enCourse, (os) => BRAS.test(os) && bras.some((cote) => os.endsWith(cote))), place: 0, part: 0 }))
    this.epaules = new Epaules(perso)
  }

  /** La main qu'il tend devant lui sur le rail. */
  get mainDevant(): 'G' | 'D' {
    return this.droitier ? 'D' : 'G'
  }

  /** Ses mains servent à autre chose : sa lame ou ses tentacules lui rendent ses bras. */
  get mainsOccupees(): boolean {
    return this.occupees
  }

  /** Le geste que suivent sa lame ou ses tentacules, et où il en est, de 0 à 1. */
  get enCours(): Readonly<{ nom: string; place: number }> {
    return this.geste
  }

  /** Ses jambes ont éclaté : il s'enfonce d'autant dans leur flaque. `part` : de 0 à 1, ce qui en manque. */
  enfoncer(profondeur: number, part: number): void {
    this.enfonce = profondeur
    this.brisees = part
  }

  override reagir(evenement: Evenement, vue: VueDuPremier): void {
    super.reagir(evenement, vue)
    if (evenement.nom === 'reception' && !evenement.amortie && !vue.liquide) {
      // Pendant qu'il se bat, ses réceptions restent celles de son combat validé : rien sous 7 m/s.
      if (vue.seBat || !this.reglages) this.vivant.plier(Math.max(0, evenement.choc - 7) * 0.011)
      else this.vivant.recevoir(evenement.choc, this.reglages)
    }
    if (evenement.nom === 'retour') {
      this.vivant.oublier()
      this.appuis.oublier()
    }
    switch (evenement.nom) {
      case 'jambes brisées':
        this.vitesseTasse += 2.5
        this.phase = 0.6
        break
      case 'catapulte':
        this.vitesseTasse -= melanger(ETIREMENT.simple, 1.5 * ETIREMENT.super, evenement.force)
        this.depuisFigure = Infinity
        break
      case 'propulsion':
        this.vitesseTasse -= ETIREMENT.super
        this.depuisFigure = Infinity
        break
      case 'rail':
        if (evenement.genre === 'fin') break
        this.droitier = !this.droitier
        this.vitesseTasse += 2.2
        break
      case 'planer':
        if (evenement.genre === 'départ') this.vitesseTasse += 1.8
        break
      case 'forme':
        // À l'arrêt, tout son corps s'y met. En mouvement, elle pousse sans le ralentir.
        this.pousse = evenement.forme !== 'normale' && this.arrete(vue) ? { nom: FORMES[evenement.forme]!.pousse, place: 0 } : null
        break
      case 'coup':
      case 'lâché':
      case 'esquive':
      case 'bloqué':
        this.nouveauCoup = true
        break
      case 'attaque':
        if (!evenement.touche) break
        this.nouveauCoup = true
        break
      case 'retour':
        this.pousse = null
    }
  }

  protected override choisir(vue: VueDuPremier, reglages: Reglages, dt: number): void {
    this.reglages = reglages
    this.dt = dt
    this.occupees = this.enParkour || vue.liquide || ['planer', 'rail', 'dash'].includes(vue.mouvement)
    this.geste = { nom: '', place: 0 }
    if (!this.arrete(vue)) this.pousse = null
    this.depuisDash = vue.mouvement === 'dash' ? 0 : this.depuisDash + dt
    this.enchainer(vue)
    this.depuisCoup = vue.seBat ? 0 : this.depuisCoup + dt
    this.chocs.passer(this.animations, vue.choc?.nom ?? null)
    if (vue.choc) this.faire(vue.choc.nom, vue.choc.place)
    else if (!this.faireLeSien(vue, reglages, dt)) super.choisir(vue, reglages, dt)
    if (!this.enParkour) this.sortirDuDash(dt)
  }

  /** Vrai si c'est un de ses gestes à lui. */
  private faireLeSien(vue: VueDuPremier, reglages: Reglages, dt: number): boolean {
    const { mouvement, frappe } = vue
    if (mouvement === 'dash') this.filer()
    else if (mouvement === 'coup' || mouvement === 'finisher') this.frapper(vue)
    else if (mouvement === 'écrasement' && frappe.retenu) this.faire(frappe.retenu, frappe.charge / RETENU)
    else if (mouvement === 'lasso' || mouvement === 'écrasement') this.faire(frappe.nom, frappe.place)
    else if (mouvement === 'esquive') this.faire(quelleEsquive(vue.esquive), vue.placeDEsquive)
    else if (mouvement === 'contre') this.faire(CONTRES[vue.contre.riposte!.nom]!, vue.placeDuContre)
    else if (mouvement === 'garde') this.seCouvrir(vue, dt)
    else if (mouvement === 'rail') this.tenir(cote(SUR_LE_RAIL, this.droitier), 0.6, dt)
    else if (mouvement === 'planer') this.tenir(EN_PLANANT, 0.1, dt)
    else if (!this.enParkour && vue.liquide && (vue.auSol || vue.surUnMur) && mouvement !== 'glissade') this.couler(vue, reglages, dt)
    else return false
    return true
  }

  protected override estTenu(vue: VueDuPremier): boolean {
    // Un coup qui l'emporte n'est pas un élan à lui : il ne s'y penche pas.
    return super.estTenu(vue) || vue.choc !== null || vue.seBat || vue.mouvement === 'mur d’encre'
  }

  /** Il tremble aussi quand il tend son fouet de toutes ses forces. */
  protected override trembler(vue: VueDuPremier): number {
    return super.trembler(vue) || (vue.mouvement === 'fouet' ? vue.fouet.charge ** 2 : 0)
  }

  protected override fondu(vue: VueDuPremier, reglages: Reglages): number {
    return vue.seBat ? SE_REDRESSE : super.fondu(vue, reglages)
  }

  protected override completer(vue: VueDuPremier, dt: number): void {
    this.porterSaForme(vue, vue.seBat || this.occupees, dt)
    this.posture.avancer(vue, dt)
    const sansArme = vue.forme === 'normale' && this.pousse === null
    this.aLui = sansArme && !vue.seBat && !this.occupees && vue.choc === null && vue.scene === null && !vue.liquide && this.brisees === 0 && this.depuisCoup > 1 && !['roulade', 'glissade', 'fouet'].includes(vue.mouvement)
    if (this.reglages) {
      this.vivant.avancer(vue, this.aLui ? 1 : 0, this.reglages, this.roulis, dt)
      this.vivant.froler(vue, this.mains, this.aLui && vue.mouvement === 'course' ? this.reglages.perso.frole / 100 : 0, this.reglages, dt)
    }
    this.pivot = this.pivote.avancer(vue.cap, this.aLui && vue.auSol && ['course', 'demi-tour'].includes(vue.mouvement), dt)
  }

  /** Ses pieds suivent les marches et les pentes, et ses genoux plient après une chute. */
  protected override poserLesPieds(vue: VueDuPremier): void {
    this.corps.position.y = 0
    if (!this.aLui || !vue.auSol) return this.appuis.oublier()
    const { vivant = 100, terrain = 100 } = this.reglages?.perso ?? {}
    const plie = this.vivant.plie * (vivant / 100)
    this.corps.position.y -= plie
    this.corps.updateMatrixWorld(true)
    this.appuis.poser(this.corps, 0, { hauteur: vue.solSous, dose: terrain / 100, dt: this.dt })
  }

  protected override coucher(tour: THREE.Quaternion, { scene }: VueDuPremier, dt: number): void {
    // Dans une scène de finisher, elle dit de combien. Ensuite, il se redresse.
    this.couche.x = scene ? scene.penche : lisser(this.couche.x, 0, SE_RELEVE, dt)
    this.couche.z = scene ? -scene.roulis : lisser(this.couche.z, 0, SE_RELEVE, dt)
    if (Math.abs(this.pivot) > 1e-3) tour.premultiply(COUCHE.setFromAxisAngle(HAUT, this.pivot))
    tour.premultiply(this.posture.tour).premultiply(COUCHE.setFromEuler(this.couche))
  }

  protected override basculer(vue: VueDuPremier, dt: number): void {
    super.basculer(vue, dt)
    this.bascule.position.add(this.posture.place)
    this.inclinaison.position.y = -this.enfonce
  }

  protected override porteSur({ mouvement, rail }: VueDuPremier): number | null {
    return mouvement === 'rail' ? rail.pente : null
  }

  /** Après un coup, il reste en garde un moment. Et sa lame ou ses tentacules ne le laissent pas s'impatienter. */
  protected override attendre(vue: VueDuPremier, dt: number): void {
    this.animations.remplacer('Garde', palier(SE_DETEND, EN_GARDE, this.depuisCoup) * palier(2.4, 0.4, vue.vitesse))
    this.piste('Garde').boucler(dt)
    this.tenirSaForme(vue, dt)
    if (vue.forme === 'normale') super.attendre(vue, dt)
  }

  /** Sans ses jambes, il se tient ramassé, puis se déplie à mesure qu'elles reviennent. */
  protected override seRelever(vue: VueDuPremier, dt: number): void {
    super.seRelever(vue, dt)
    if (this.brisees <= 0) return
    this.piste('Saut').place = melanger(SAUTS.Saut.fin, SAUTS.Saut.touche, this.brisees)
    this.animations.remplacer('Saut', palier(0, 0.45, this.brisees))
  }

  /** Sa lame ou ses tentacules suivent le même geste. */
  protected override faire(nom: string, place: number): void {
    super.faire(nom, place)
    this.geste = { nom, place }
  }

  /** À l'arrêt, le poids de sa lame ou de ses tentacules change toute sa posture. */
  private tenirSaForme(vue: VueDuPremier, dt: number): void {
    const forme = FORMES[vue.forme]
    if (!forme) return
    this.animations.remplacer(forme.garde, palier(2.4, 0.4, vue.vitesse))
    this.piste(forme.garde).boucler(dt)
    this.geste = { nom: forme.garde, place: this.piste(forme.garde).place }
    if (!this.pousse) return
    const piste = this.piste(this.pousse.nom)
    piste.place = this.pousse.place
    this.geste = { ...this.pousse }
    this.animations.remplacer(this.pousse.nom, 1)
    this.pousse.place += dt / piste.duree
    if (this.pousse.place >= 1) this.pousse = null
  }

  /** En mouvement, ses jambes courent, sautent ou tournent comme d'habitude : seuls ses bras portent sa forme. */
  private porterSaForme({ forme, auSol, vitesse, mouvement }: VueDuPremier, pris: boolean, dt: number): void {
    const enMouvement = auSol && mouvement === 'course' ? palier(0.4, 2.4, vitesse) : 1
    for (const calque of this.calques) {
      calque.part = lisser(calque.part, calque.forme === forme && !pris ? enMouvement : 0, CHANGE_DE_BRAS, dt)
      calque.place = (calque.place + dt / calque.calque.duree) % 1
      if (calque.part <= 0.01) continue
      calque.calque.poser(calque.place, calque.part)
      this.epaules.retenir(calque.bras, calque.part)
    }
  }

  /** Un geste de combat en remplace un autre, ou il se remet à courir : le nouveau commence tout de suite, porté par l'élan de l'ancien. */
  private enchainer({ mouvement, frappe, seBat }: VueDuPremier): void {
    // Un contre n'annonce rien avant d'avoir dévié le coup, et une garde avant de l'avoir arrêté.
    const nouveau = this.nouveauCoup || (['contre', 'garde'].includes(mouvement) && this.avantMouvement !== mouvement)
    this.avantMouvement = mouvement
    if (seBat && nouveau) this.animations.couper(mouvement === 'coup' && frappe.nom === 'Coude' ? SANS_FONDU : FONDU_DE_COUP)
    else if (!seBat && this.depuisCoup === 0) this.animations.couper(RETOUR_AU_CALME)
    this.nouveauCoup = false
  }

  /** En encre, il court couché sur sa vitesse, juste avant de fondre dans la masse et juste après en être sorti. */
  private couler(vue: VueDuPremier, reglages: Reglages, dt: number): void {
    const { nom, cadence } = EN_ENCRE
    const piste = this.piste(nom)
    this.vole = false
    this.depuisReception = this.depuisDemiTour = this.depuisBas = Infinity
    const rythme = Math.min(reglages.perso.cadence, Math.hypot(vue.vitesse, vue.vy) / this.infos[nom]!.vitesse)
    this.phase = (this.phase + (cadence * rythme * dt) / piste.duree) % 1
    piste.but = 1
    piste.place = this.phase
  }

  /** Il se jette en avant, à plat, les bras derrière lui. */
  private filer(): void {
    const piste = this.piste('Dash')
    piste.but = 1
    piste.place = DASH.plat
    this.vole = false
    this.phase = 0.6
    this.depuisReception = this.depuisDemiTour = this.depuisBas = Infinity
  }

  /** Il ramène ses jambes sous lui, déjà en train de courir ou de voler. */
  private sortirDuDash(dt: number): void {
    if (this.depuisDash === 0 || this.depuisDash > DASH.duree) return
    const piste = this.piste('Dash')
    piste.place = Math.min(1, piste.place + ((1 - DASH.plat) * dt) / DASH.duree)
    this.animations.remplacer('Dash', palier(DASH.duree, 0.04, this.depuisDash))
  }

  /** Le jeu dit où en est son geste : il touche à l'image exacte où le coup porte. Tant qu'il retient un coup lourd, c'est la charge qu'on voit. */
  private frapper({ frappe: { nom, place, touche, loin, retenu, charge } }: VueDuPremier): void {
    if (retenu) return this.faire(retenu, charge / RETENU)
    this.faire(nom, place)
    if (touche || BONDS.includes(nom)) return
    this.piste('Dash').place = DASH.plat
    this.animations.remplacer('Dash', palier(PRES, LOIN, loin))
  }

  /** Les bras levés, il respire. Un coup arrêté le tasse, puis il se redresse. */
  private seCouvrir({ garde: { forme, depuisLeChoc } }: VueDuPremier, dt: number): void {
    const [tient, bloque] = GARDES[forme]
    if (depuisLeChoc < BLOQUE) return this.faire(bloque, depuisLeChoc / BLOQUE)
    this.tenir(tient, 0.6, dt)
    this.geste = { nom: tient, place: this.piste(tient).place }
  }
}

const COUCHE = new THREE.Quaternion()
const HAUT = new THREE.Vector3(0, 1, 0)
