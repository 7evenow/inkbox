import { angleCourt, borner, hasard, palier, retenir } from '../../commun/maths'
import type { Rues } from '../../ville/elements'
import { boite } from '../../ville/formes'
import { ARRET, type Bras, type Carrefour, carrefours, croiser, entre, lelong } from '../../ville/reseau'
import type { Corps } from '../corps'
import { preparer, type Solide, type Terrain } from '../terrain'
import { cache } from './cachette'
import type { Axe, Feux } from './feux'
import { choisirUnModele, GABARIT, type Modele, MODELES, NOMS } from './modeles'

/** L'habitacle est plus étroit que la caisse. En mètres. */
const PLUS_ETROIT = 0.34
/** Vitesse en ligne droite et dans un virage, ce qu'elle gagne et ce qu'elle perd au plus par seconde. */
const [CROISIERE, VIRAGE, REPRISE, FREIN] = [9, 5, 3.4, 9]
/** En fuite : ses vitesses selon qu'il est sur ses talons, derrière, ou loin, et dans un virage. Ce qu'elle gagne et perd par seconde. */
const [TALONNEE, SUIVIE, SEUL, VIRE, ELAN, PILE] = [14.5, 13, 9.5, 8, 7, 13]
/** Elle double quand la route est prise à moins de ça, si l'autre voie est libre sur cette longueur. En mètres. */
const [DOUBLE, VOIE_LIBRE] = [24, 30]
/** Elle change de voie à cette vitesse, en part de la sienne. */
const DEPORTE = 0.36
/** Les autres la voient venir de ce temps, en secondes : ils freinent, et la laissent passer. */
const VOIENT_VENIR = 1.3
/** Elle finit sa course en travers de la rue, tournée de cet angle, en radians. */
const EN_TRAVERS = 0.62
/** Elle ne dérape pas si une autre est à moins de ça, et tout à fait s'il n'y en a pas à moins de ça. En mètres. */
const DERAPE = [5, 9] as const
/** L'écart qu'elle garde avec ce qui est devant elle. */
const ECART = 1.6
/** De chaque côté de sa route, elle évite ce qui est à moins de cette distance. */
const COTE = 1.55
/** Elle regarde jusque-là devant elle. */
const REGARD = 16
/** Entre deux points d'un trajet. */
const PAS = 0.5
/** Elle demande à passer le croisement à cette distance de sa ligne : assez tôt pour ne pas ralentir. */
const DEMANDE = 10
/** Deux trajets se coupent si deux voitures s'y frôleraient de plus près que ça. */
const CROISE = 2.7
/** Dans une file, d'une voiture à la suivante. */
const FILE = 6.8
/** Elle n'entre pas si la rue d'après est bouchée sur cette longueur. */
const PLACE = 8
/** Elles roulent autour de lui : au-delà, elles s'en vont. Elles reviennent entre ces distances, là où il ne les voit pas. En mètres. */
const [PARTIE, REVIENT, HORS_DE_VUE] = [165, 45, 145]
/** Un trajet commence et finit à cette distance du passage piéton d'à côté. */
const RELAIS = 2
/** Arrêtée par lui aussi longtemps, elle klaxonne. */
const PATIENCE = 1.3
/** Il retombe dessus : elle s'enfonce, et rebondit. */
const [RAIDEUR, AMORTI] = [170, 9]
/** Autant pour son nez, qui plonge ou se cabre plus mollement. */
const [RESSORT, SE_CALME] = [75, 6.5]

interface Point {
  x: number
  z: number
  cap: number
}

/** Une route d'un carrefour au suivant : la rue, le croisement, puis le début de la rue d'après. */
export interface Trajet {
  points: Point[]
  axe: Axe
  /** Le carrefour qu'il traverse. */
  noeud: number
  /** Ce qu'il faut de feu vert pour passer : aucun dans un simple tournant. */
  feux: boolean
  arret: number
  /** Le virage : entre ces deux distances, elle ralentit. */
  virage: readonly [de: number, a: number] | null
  /** La voie par où elle arrive, et celle par où elle s'en va. */
  entree: string
  sortie: string
  /** Elle vient du noir d'un porche. */
  duNoir: boolean
  /** De combien ses voies sont écartées du milieu de la rue. */
  voie: number
  /** Passé cette distance, elle a libéré le croisement. */
  libre: number
  /** Les trajets qui coupent le sien dans le croisement. */
  coupe: Set<Trajet>
  /** Ce qu'elle peut prendre ensuite. Rien : elle disparaît dans le noir. */
  suites: Trajet[]
}

export interface Voiture {
  x: number
  z: number
  cap: number
  avant: Point
  vitesse: number
  trajet: Trajet
  suite: Trajet | null
  /** Le chemin parcouru, en mètres. */
  place: number
  /** Elle attend dans le noir avant d'entrer, en secondes. */
  attente: number
  /** Le croisement est à elle, jusqu'à ce qu'elle en sorte. */
  engagee: boolean
  /** Depuis combien de temps elle attend son tour devant, en secondes. */
  patiente: number
  modele: Modele
  /** De quoi choisir sa peinture, de 0 à 1. */
  couleur: number
  freine: boolean
  /** De combien elle est enfoncée sur ses roues. */
  enfonce: number
  rebond: number
  bloquee: number
  /** De combien son nez plonge, en radians, et à quelle vitesse. Négatif : il se cabre. */
  plonge: number
  bascule: number
  /** Son capot a sauté. */
  ouvert: boolean
  /** Elle s'enfuit : elle grille les feux et double tout le monde, jusqu'à ce qu'on l'arrête. */
  fuite: Fuite | null
  /** De combien elle s'écarte de sa voie, vers l'autre, et de combien elle dérape. En mètres et en radians. */
  decale: number
  travers: number
  solides: [Solide, Solide]
}

/** `reste` : le temps avant que son vrai propriétaire la reprenne. `fonce` : quelqu'un l'attend de face, et elle ne l'évitera pas. `frein` : ce qu'elle perd une fois arrêtée, en m/s². `derape` : à quel point elle finit en travers, de 0 à 1. */
export interface Fuite {
  arretee: boolean
  bloquee: number
  reste: number
  fonce: boolean
  frein: number
  derape: number
}

/** Quelqu'un sur sa route. `ecart` : elle passe plus près que d'habitude de celui qui la laisse passer. */
export interface Gene {
  x: number
  z: number
  ecart?: number
}

type Mobile = { -readonly [N in keyof Solide]: Solide[N] }

/** Celles du quartier, autour de lui. Elles roulent à droite, s'arrêtent au feu, et ne percutent jamais personne. */
export class Voitures {
  readonly toutes: Voiture[]
  private readonly trajets: Trajet[]
  private readonly tirage = hasard(97)

  constructor(lieu: Rues, private readonly terrain: Terrain) {
    this.trajets = trajetsDe(lieu)
    this.toutes = Array.from({ length: lieu.voitures }, (_, n) => {
      const trajet = this.trajets[n % this.trajets.length]!
      const depart = trajet.points[0]!
      const modele = NOMS[n % NOMS.length]!
      return { ...depart, avant: { ...depart }, vitesse: 0, trajet, suite: null, place: 0, attente: 0.01 + n * 0.05, engagee: false, patiente: 0, modele, couleur: 0, freine: false, enfonce: 0, rebond: 0, plonge: 0, bascule: 0, ouvert: false, bloquee: 0, fuite: null, decale: 0, travers: 0, solides: mouler(modele) }
    })
  }

  /** Celles qu'on peut toucher. */
  get solides(): Solide[] {
    return this.toutes.flatMap(({ attente, solides }) => (attente > 0 ? [] : solides))
  }

  /** `gens` : ceux qu'il ne faut pas renverser. Renvoie celles qui klaxonnent. */
  avancer(corps: Corps, gens: readonly Gene[], feux: readonly Feux[], dt: number): Voiture[] {
    const klaxons: Voiture[] = []
    const enFuite = this.toutes.find(({ fuite }) => fuite)
    const place = enFuite && !enFuite.fuite!.arretee ? this.traverse(enFuite) : []
    for (const voiture of this.toutes) {
      voiture.avant = { x: voiture.x, z: voiture.z, cap: voiture.cap }
      if (voiture.attente > 0) {
        this.entrer(voiture, corps, dt)
        continue
      }
      if (voiture.fuite) {
        this.filer(voiture, corps, gens, dt)
        continue
      }
      if (Math.hypot(voiture.x - corps.x, voiture.z - corps.z) > PARTIE) {
        voiture.attente = 0.5 + this.tirage()
        continue
      }
      const devantLui = this.place(voiture, corps.y > -1 && corps.y < MODELES[voiture.modele].capot - 0.1 ? [corps] : [])
      const autres = this.toutes.filter((autre) => autre !== voiture && autre.attente <= 0 && surSaVoie(voiture, autre)).flatMap(long)
      const libre = Math.min(this.auCroisement(voiture, feux[voiture.trajet.noeud]!, dt), jusquAuSuivant(voiture), devantLui, this.place(voiture, gens), this.place(voiture, autres), this.place(voiture, place))
      const { virage } = voiture.trajet
      const tourne = virage !== null && voiture.place > virage[0] - 3 && voiture.place < virage[1]
      const voulue = Math.min(tourne ? VIRAGE : CROISIERE, Math.sqrt(Math.max(0, 2 * FREIN * 0.55 * (libre - ECART))))
      voiture.freine = voulue < voiture.vitesse - 0.3 || voiture.vitesse < 0.1
      voiture.vitesse += borner(voulue - voiture.vitesse, -FREIN * 1.6 * dt, REPRISE * dt)
      const surElle = this.porte(voiture, corps)
      // Après une fuite, elle se remet dans sa voie en roulant.
      voiture.decale -= borner(voiture.decale, -0.16 * voiture.vitesse * dt, 0.16 * voiture.vitesse * dt)
      voiture.travers -= borner(voiture.travers, -0.12 * voiture.vitesse * dt, 0.12 * voiture.vitesse * dt)
      this.suivre(voiture, dt)
      if (surElle) emporter(corps, voiture)
      this.osciller(voiture, dt)

      const gene = voiture.vitesse < 0.3 && devantLui < ECART + 1.5
      voiture.bloquee = gene ? voiture.bloquee + dt : 0
      if (voiture.bloquee > PATIENCE) {
        voiture.bloquee = -2.2
        klaxons.push(voiture)
      }
    }
    return klaxons
  }

  /** L'une d'elles prend la fuite, entre ces distances de lui, là où il ne la voit pas. */
  prendreLaFuite(corps: Corps, pres: number, loin: number, modele: Modele): Voiture | null {
    const possibles = this.toutes.filter((voiture) => {
      const ecart = Math.hypot(voiture.x - corps.x, voiture.z - corps.z)
      return voiture.attente <= 0 && ecart > pres && ecart < loin && voiture.trajet.suites.some(({ suites }) => suites.length > 0) && cache(this.terrain, corps, voiture)
    })
    const voiture = possibles[Math.floor(this.tirage() * possibles.length)]
    if (!voiture) return null
    Object.assign(voiture, { fuite: { arretee: false, bloquee: 0, reste: Infinity, fonce: false, frein: PILE, derape: 1 }, modele, solides: mouler(modele), suite: this.issue(voiture.trajet) })
    this.poser(voiture)
    return voiture
  }

  /** Pied au plancher : elle grille les feux, double par l'autre voie, et prend ses virages en dérapant. */
  private filer(voiture: Voiture, corps: Corps, gens: readonly Gene[], dt: number): void {
    const { trajet } = voiture
    const fuite = voiture.fuite!
    const eux = [...gens, ...(!fuite.fonce && corps.y > -1 && corps.y < MODELES[voiture.modele].capot - 0.1 ? [corps] : []), ...this.toutes.filter((autre) => autre !== voiture && autre.attente <= 0).flatMap(long)]
    const ecartee = 2 * trajet.voie
    const [ici, aCote] = [this.place(voiture, eux, 0, REGARD * 1.6, 4), this.place(voiture, eux, ecartee, VOIE_LIBRE + 4, 4)]
    const double = voiture.decale > ecartee / 2 ? aCote > 12 && ici < DOUBLE + 6 : ici < DOUBLE && aCote > VOIE_LIBRE
    const but = fuite.arretee || fuite.fonce ? voiture.decale : double ? ecartee : 0
    const pas = DEPORTE * voiture.vitesse * dt
    const bouge = borner(but - voiture.decale, -pas, pas)
    voiture.decale += bouge

    const loin = Math.hypot(voiture.x - corps.x, voiture.z - corps.z)
    const { virage } = trajet
    const tourne = virage !== null && voiture.place > virage[0] - 8 && voiture.place < virage[1]
    const libre = Math.min(this.place(voiture, eux, voiture.decale, REGARD * 1.6), Math.abs(but - voiture.decale) > 1 ? Infinity : but ? aCote : ici)
    const vite = tourne ? VIRE : loin < 16 ? TALONNEE : loin < 45 ? SUIVIE : SEUL
    const voulue = fuite.arretee ? 0 : Math.min(vite, Math.sqrt(Math.max(0, 2 * PILE * 0.8 * (libre - ECART))))
    voiture.freine = voulue < voiture.vitesse - 0.3 || voiture.vitesse < 0.1
    voiture.vitesse += borner(voulue - voiture.vitesse, -(fuite.arretee ? fuite.frein : PILE) * dt, ELAN * dt)
    fuite.bloquee = voiture.vitesse < 0.5 ? fuite.bloquee + dt : 0
    voiture.engagee = trajet.feux && voiture.place > trajet.arret - 14 && voiture.place < trajet.libre

    const surElle = this.porte(voiture, corps)
    const avant = voiture.cap - voiture.travers
    this.suivre(voiture, dt)
    // L'arrière chasse dans les virages. Pour finir, elle se met en travers.
    const tour = angleCourt(voiture.cap - voiture.travers - avant) / dt
    // Pas la place de déraper : elle passerait dans une autre.
    const serre = this.toutes.reduce((pres, autre) => (autre === voiture || autre.attente > 0 ? pres : Math.min(pres, Math.hypot(autre.x - voiture.x, autre.z - voiture.z))), Infinity)
    const voulu = palier(DERAPE[0], DERAPE[1], serre) * (fuite.arretee ? EN_TRAVERS * fuite.derape : borner(tour * 0.24, -0.42, 0.42) + (bouge / (pas || 1)) * 0.2)
    voiture.travers += (voulu - voiture.travers) * (1 - Math.exp(-(fuite.arretee ? 3.4 * Math.min(1, voiture.vitesse / 3) : 7) * dt))
    if (surElle) emporter(corps, voiture)
    this.osciller(voiture, dt)
    fuite.reste -= dt
    if (fuite.reste <= 0) this.rendre(voiture)
  }

  /** Elle redevient une voiture comme les autres. Le croisement n'est encore à elle que si elle est dedans. */
  rendre(voiture: Voiture): void {
    voiture.fuite = null
    voiture.ouvert = false
    voiture.engagee &&= voiture.place > voiture.trajet.arret
  }

  /** Là où celle qui s'enfuit va passer dans un instant. */
  private traverse(voiture: Voiture): Gene[] {
    const { place, trajet: { points }, suite, vitesse, decale } = voiture
    const [debut, fin] = [Math.floor(place / PAS), Math.floor((place + 3 + vitesse * VOIENT_VENIR) / PAS)]
    return Array.from({ length: Math.floor((fin - debut) / 3) + 1 }, (_, n) => {
      const i = debut + n * 3
      const { x, z, cap } = points[i] ?? suite?.points[i - points.length + 1] ?? points.at(-1)!
      return { x: x + Math.cos(cap) * decale, z: z - Math.sin(cap) * decale }
    })
  }

  /** En fuite, elle ne s'engouffre pas dans une impasse. */
  private issue(trajet: Trajet): Trajet | null {
    const libres = trajet.suites.filter((suite) => suite.suites.some(({ suites }) => suites.length > 0))
    return libres[Math.floor(this.tirage() * libres.length)] ?? this.choisir(trajet)
  }

  /** Une explosion éclate là : celles qui sont à moins de `rayon` mètres se cabrent et retombent. */
  secouer({ x, z }: { x: number; z: number }, rayon: number, force: number): void {
    for (const voiture of this.toutes) {
      if (voiture.attente > 0) continue
      const [ex, ez] = [voiture.x - x, voiture.z - z]
      const part = force * (1 - Math.hypot(ex, ez) / rayon)
      if (part <= 0) continue
      voiture.rebond += 1.6 * part
      // Soufflée de face, elle se cabre ; de derrière, son nez plonge.
      voiture.bascule += (Math.sin(voiture.cap) * ex + Math.cos(voiture.cap) * ez < 0 ? -1.1 : 1.1) * part
    }
  }

  /** Il vient de tomber dessus, à cette vitesse. */
  enfoncer(corps: Corps, choc: number): Voiture | null {
    const voiture = this.toutes.find((une) => une.attente <= 0 && this.porte(une, corps))
    if (voiture) voiture.rebond -= Math.min(2.2, choc * 0.14)
    return voiture ?? null
  }

  /** Il est debout sur elle. */
  porte({ solides }: Voiture, { x, y, z, auSol }: Corps): boolean {
    return auSol && y > 0.5 && solides.some((solide) => Math.abs(y - solide.haut) < 0.08 && dedans(solide, x, z, 0.25))
  }

  private osciller(voiture: Voiture, dt: number): void {
    voiture.rebond += (-RAIDEUR * voiture.enfonce - AMORTI * voiture.rebond) * dt
    voiture.enfonce += voiture.rebond * dt
    voiture.bascule += (-RESSORT * voiture.plonge - SE_CALME * voiture.bascule) * dt
    voiture.plonge += voiture.bascule * dt
  }

  /** Partie trop loin de lui, elle revient ailleurs, là où il ne la voit pas arriver : au coin d'une rue, ou sous un porche. */
  private entrer(voiture: Voiture, corps: Corps, dt: number): void {
    voiture.attente -= dt
    if (voiture.attente > 0) return
    voiture.attente = 0.3
    for (let essai = 0; essai < 8; essai++) {
      const trajet = this.trajets[Math.floor(this.tirage() * this.trajets.length)]!
      // Trop près d'un feu, elle ne pourrait plus s'arrêter.
      if (trajet.feux && !trajet.duNoir && trajet.arret < 8) continue
      const place = trajet.duNoir ? 0 : Math.floor((this.tirage() * Math.max(0, trajet.arret - 6)) / PAS) * PAS
      const depart = trajet.points[place / PAS]!
      const loin = Math.hypot(depart.x - corps.x, depart.z - corps.z)
      if (loin < REVIENT || loin > PARTIE - 10) continue
      if (loin < HORS_DE_VUE && !trajet.duNoir && !cache(this.terrain, corps, depart)) continue
      if (this.toutes.some((autre) => autre !== voiture && autre.attente <= 0 && Math.hypot(autre.x - depart.x, autre.z - depart.z) < 13)) continue
      const modele = choisirUnModele(this.tirage())
      Object.assign(voiture, depart, { trajet, suite: this.choisir(trajet), place, attente: 0, engagee: false, patiente: 0, vitesse: CROISIERE * 0.8, bloquee: 0, fuite: null, decale: 0, travers: 0, plonge: 0, bascule: 0, ouvert: false, couleur: this.tirage(), modele, solides: mouler(modele) })
      voiture.avant = { ...depart }
      this.poser(voiture)
      return
    }
  }

  /** Au prochain carrefour, elle prendra par là. */
  private choisir({ suites }: Trajet): Trajet | null {
    return suites[Math.floor(this.tirage() * suites.length)] ?? null
  }

  private suivre(voiture: Voiture, dt: number): void {
    voiture.place += voiture.vitesse * dt
    const fin = (voiture.trajet.points.length - 1) * PAS
    if (voiture.place >= fin) {
      if (!voiture.suite) {
        voiture.attente = 1.5 + this.tirage() * 4
        return
      }
      voiture.place -= fin
      voiture.trajet = voiture.suite
      voiture.suite = voiture.fuite ? this.issue(voiture.trajet) : this.choisir(voiture.trajet)
      voiture.engagee = false
      voiture.patiente = 0
    }
    const { trajet: { points } } = voiture
    const rang = voiture.place / PAS
    const [un, deux] = [points[Math.floor(rang)]!, points[Math.floor(rang) + 1]!]
    const part = rang - Math.floor(rang)
    const cap = un.cap + angleCourt(deux.cap - un.cap) * part
    voiture.x = un.x + (deux.x - un.x) * part + Math.cos(cap) * voiture.decale
    voiture.z = un.z + (deux.z - un.z) * part - Math.sin(cap) * voiture.decale
    voiture.cap = cap + voiture.travers
    this.poser(voiture)
  }

  private poser({ x, z, cap, solides, modele }: Voiture): void {
    const [sin, cos] = [Math.sin(cap), Math.cos(cap)]
    solides.forEach((solide: Mobile, n) => {
      const recul = n * MODELES[modele].recul
      Object.assign(solide, { x: x - sin * recul, z: z - cos * recul, sin, cos })
    })
  }

  /**
   * Personne n'entre dans le croisement sans être sûr d'en sortir : au vert, et si aucune voiture qui s'y trouve ne coupe sa route.
   * Une fois dedans, elle ne s'arrête plus pour une autre. Deux voitures ne peuvent donc jamais s'y attendre l'une l'autre.
   */
  private auCroisement(voiture: Voiture, feux: Feux, dt: number): number {
    const { place, trajet: { arret, axe, libre, coupe, sortie } } = voiture
    if (!voiture.trajet.feux) return Infinity
    if (voiture.engagee) {
      if (place > libre) voiture.engagee = false
      return Infinity
    }
    const reste = arret - place
    if (place > libre) return Infinity
    if (reste < DEMANDE) {
      voiture.patiente += dt
      const gene = this.toutes.some((autre) => {
        if (autre.attente > 0 || !coupe.has(autre.trajet)) return false
        // Celle qui attend depuis plus longtemps passe la première.
        return autre.engagee || (autre.patiente > voiture.patiente && autre.place <= autre.trajet.arret && feux.couleur(autre.trajet.axe) === 'vert')
      })
      // Chacune son tour : celle de devant d'abord. Et la rue d'après doit avoir de la place.
      const bouche = !this.tientApres(voiture) || this.toutes.some((autre) => {
        if (autre === voiture || autre.attente > 0) return false
        if (autre.trajet.entree === sortie) return autre.vitesse < 4 && autre.place < PLACE
        return autre.trajet.entree === voiture.trajet.entree && autre.place > place && ((!autre.engagee && autre.place <= autre.trajet.arret + 0.5) || (autre.trajet.sortie === sortie && autre.vitesse < 4))
      })
      if (feux.couleur(axe) === 'vert' && !gene && !bouche) {
        voiture.engagee = true
        voiture.patiente = 0
        return Infinity
      }
    }
    return Math.max(0, reste) + ECART
  }

  /** Si toutes celles d'après s'arrêtaient au feu suivant, aurait-elle encore la place de sortir du croisement ? */
  private tientApres({ trajet: { sortie }, suite }: Voiture): boolean {
    if (!suite?.feux) return true
    const devant = this.toutes.filter(({ attente, engagee, place, trajet }) => attente <= 0 && ((trajet.entree === sortie && place <= trajet.arret + 1) || (trajet.sortie === sortie && (engagee || place > trajet.libre))))
    return devant.length * FILE <= suite.arret
  }

  /** La place libre sur sa route, avant le premier d'entre eux. `decale` : sur une voie d'à côté. `derriere` : même à sa hauteur, de cette longueur. */
  private place({ x, z, place, trajet: { points }, suite }: Voiture, eux: readonly Gene[], decale = 0, regard = REGARD, derriere = 0): number {
    const presents = eux.filter((lui) => Math.hypot(lui.x - x, lui.z - z) < regard + 3 + decale)
    if (presents.length === 0) return Infinity
    const debut = Math.floor((place + GABARIT.long / 2) / PAS)
    for (let i = Math.max(0, debut - Math.floor(derriere / PAS)); i < debut + regard / PAS; i++) {
      // Le dernier point d'un trajet est le premier du suivant.
      const point = points[i] ?? suite?.points[i - points.length + 1]
      if (!point) break
      const [px, pz] = decale ? [point.x + Math.cos(point.cap) * decale, point.z - Math.sin(point.cap) * decale] : [point.x, point.z]
      if (presents.some((lui) => Math.hypot(lui.x - px, lui.z - pz) < (lui.ecart ?? COTE))) return Math.max(0, (i - debut) * PAS)
    }
    return Infinity
  }

  /** Une voiture lui barre-t-elle le passage, là ? */
  occupe(x: number, z: number): boolean {
    return this.toutes.some(({ attente, solides: [caisse] }) => attente <= 0 && dedans(caisse, x, z, 0.35))
  }
}

/** Ce qu'on touche d'elle : sa caisse, et son habitacle posé dessus. */
function mouler(modele: Modele): [Solide, Solide] {
  const { long, large, capot, toit, cabine } = MODELES[modele]
  const solide = (bas: number, taille: [number, number, number]) => preparer(boite([0, bas, 0], taille, 'metal', { fin: true }))
  return [solide(0, [large, capot, long]), solide(capot, [large - PLUS_ETROIT, toit - capot, cabine])]
}

/** Quand deux carrefours se touchent presque, elle voit la ligne du suivant avant d'avoir fini celui-ci. */
function jusquAuSuivant({ place, trajet: { points }, suite }: Voiture): number {
  return suite?.feux ? (points.length - 1) * PAS - place + Math.max(0, suite.arret) + ECART : Infinity
}

/** L'autre est-elle sur la même voie qu'elle, ou sur celle d'après ? Au croisement, celles qui se coupent passent chacune leur tour : elles s'ignorent. */
function surSaVoie({ trajet }: Voiture, { trajet: autre, place }: Voiture): boolean {
  return autre.entree === trajet.entree || autre.entree === trajet.sortie || (autre.sortie === trajet.sortie && place > autre.arret)
}

/** Le long d'une voiture, les trois points que les autres évitent. */
const long = ({ x, z, cap }: Voiture): { x: number; z: number }[] => [-1.6, 0, 1.6].map((d) => ({ x: x + Math.sin(cap) * d, z: z + Math.cos(cap) * d }))

const dedans = ({ x, z, cos, sin, demiL, demiP }: Solide, px: number, pz: number, marge: number): boolean => {
  const [dx, dz] = [px - x, pz - z]
  return Math.abs(dx * cos - dz * sin) < demiL + marge && Math.abs(dx * sin + dz * cos) < demiP + marge
}

/** Debout sur elle, il avance et tourne avec elle. */
function emporter(corps: Corps, { x, z, cap, avant }: Voiture): void {
  const tour = angleCourt(cap - avant.cap)
  const [dx, dz] = [corps.x - avant.x, corps.z - avant.z]
  const [s, c] = [Math.sin(tour), Math.cos(tour)]
  corps.x = x + dx * c + dz * s
  corps.z = z - dx * s + dz * c
  corps.cap += tour
}

/** Tous les trajets du quartier : à chaque carrefour, d'une rue à chacune des autres. */
export function tracer(lieux: readonly Carrefour[]): Trajet[] {
  const nom = (de: number, a: number): string => `${de} ${a}`
  /** Là où un trajet laisse la place au suivant : un peu après le carrefour, ou au fond du noir. */
  const relais = (bras: Bras): number => {
    const { bout, bras: autres } = lieux[bras.vers]!
    return bout ? bras.long : bras.long - autres.find(({ vers }) => vers === bras.noeud)!.recul - RELAIS
  }
  const trajets = lieux.flatMap(({ x, z, bras, feux }, noeud): Trajet[] => {
    const routes = bras.filter(({ troncon }) => !troncon.pieton)
    return routes.flatMap((de) =>
      routes.filter((a) => a !== de).map((a): Trajet => {
        const ici = { x, z }
        const [gauche, droite] = [de.troncon.voie, a.troncon.voie]
        const [loin, fin] = [relais(de), a.recul + RELAIS]
        const angle = entre(de, a)
        const [c1, c2] = croiser(angle, gauche, droite)
        const [u1, u2] = [Math.max(de.recul - 1.8, c1 + 2), Math.max(a.recul - 1.8, c2 + 2)]
        const [p0, p1, p2, p3] = [lelong(ici, de, loin, gauche), lelong(ici, de, u1, gauche), lelong(ici, a, u2, -droite), lelong(ici, a, lieux[a.vers]!.bout ? a.long : fin, -droite)]
        const brut: [number, number][] = []
        const ligne = (p: { x: number; z: number }, q: { x: number; z: number }) => {
          const n = Math.max(1, Math.round(Math.hypot(q.x - p.x, q.z - p.z) / 0.1))
          for (let i = 0; i < n; i++) brut.push([p.x + ((q.x - p.x) * i) / n, p.z + ((q.z - p.z) * i) / n])
        }
        ligne(p0, p1)
        // Le tournant part dans le sens de l'une, et arrive dans le sens de l'autre.
        const tire = Math.hypot(p2.x - p1.x, p2.z - p1.z) * 0.39
        const [q1, q2] = [lelong(p1, de, -tire, 0), lelong(p2, a, -tire, 0)]
        const debut = brut.length * 0.1
        for (let i = 0; i < 200; i++) {
          const t = i / 200
          const [a0, a1, a2, a3] = [(1 - t) ** 3, 3 * t * (1 - t) ** 2, 3 * t * t * (1 - t), t ** 3]
          brut.push([a0 * p1.x + a1 * q1.x + a2 * q2.x + a3 * p2.x, a0 * p1.z + a1 * q1.z + a2 * q2.z + a3 * p2.z])
        }
        ligne(p2, p3)
        brut.push([p3.x, p3.z])
        const points = espacer(brut).map(([px, pz], i, tous) => {
          const [p, q] = [tous[Math.max(0, i - 1)]!, tous[Math.min(tous.length - 1, i + 1)]!]
          return { x: px, z: pz, cap: Math.atan2(q[0] - p[0], q[1] - p[1]) }
        })
        const total = (points.length - 1) * PAS
        const apres = Math.hypot(p3.x - p2.x, p3.z - p2.z)
        const tourne = Math.abs(angle - Math.PI) > 0.45
        return {
          points,
          axe: de.axe,
          noeud,
          feux,
          arret: feux ? loin - de.recul - ARRET - GABARIT.long / 2 : 0,
          libre: feux ? total - apres + (a.recul + 1.4 - u2) + GABARIT.long / 2 : 0,
          coupe: new Set(),
          voie: gauche,
          virage: tourne ? [debut, total - apres] : null,
          entree: nom(de.vers, noeud),
          sortie: nom(noeud, a.vers),
          duNoir: lieux[de.vers]!.bout,
          suites: [],
        }
      }),
    )
  })
  const dedans = ({ points, arret, libre }: Trajet) => points.slice(Math.max(0, Math.floor(arret / PAS)), Math.ceil(libre / PAS))
  for (const un of trajets) {
    un.suites = trajets.filter(({ entree }) => entree === un.sortie)
    if (!un.feux) continue
    for (const autre of trajets) {
      if (un.noeud === autre.noeud && un.entree !== autre.entree && dedans(un).some((p) => dedans(autre).some((q) => Math.hypot(p.x - q.x, p.z - q.z) < CROISE))) un.coupe.add(autre)
    }
  }
  return trajets
}

/** Les mêmes points, tous à la même distance l'un de l'autre. */
function espacer(points: readonly [number, number][]): [number, number][] {
  const sortie: [number, number][] = [points[0]!]
  let reste = PAS
  for (let i = 1; i < points.length; i++) {
    reste -= Math.hypot(points[i]![0] - points[i - 1]![0], points[i]![1] - points[i - 1]![1])
    if (reste > 0) continue
    sortie.push(points[i]!)
    reste += PAS
  }
  return sortie
}

const trajetsDe = retenir((lieu: Rues) => tracer(carrefours(lieu)))
